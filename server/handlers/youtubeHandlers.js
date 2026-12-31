/**
 * Gestionnaires d'API pour YouTube (playlists, etc.)
 */

import {
  parseIsoDuration,
  parseYouTubeLengthSeconds,
  parseYouTubeLoudness,
  parseYouTubeYear
} from '../domain/questionMedia.js';

const BROWSER_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_PLAYLIST_ID = /^[A-Za-z0-9_-]{2,64}$/;

/** Durée, niveau sonore et année de mise en ligne, lus sur la page publique ; null si YouTube la refuse */
async function readWatchPage(videoId) {
  const response = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
    headers: { 'User-Agent': BROWSER_USER_AGENT, 'Accept-Language': 'fr' },
    // L'import attend cette lecture avant d'ajouter l'extrait
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) {
    console.warn(`Page de la vidéo : YouTube a répondu ${response.status} pour ${videoId}`);
    return null;
  }
  const html = await response.text();
  return {
    duration: parseYouTubeLengthSeconds(html),
    loudness: parseYouTubeLoudness(html),
    year: parseYouTubeYear(html)
  };
}

/** Les mêmes par l'API officielle (sans le niveau sonore, qu'elle ne donne pas) ; null sans clé */
async function readDataApi(videoId) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return null;
  const response = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${videoId}`,
    // La clé dans un en-tête : une adresse finit dans les journaux
    { headers: { 'X-Goog-Api-Key': key }, signal: AbortSignal.timeout(10000) }
  );
  if (!response.ok) {
    // « 403 » seul ne dit pas quoi corriger : API éteinte, clé limitée, quota épuisé…
    const { error } = await response.json().catch(() => ({}));
    const reason = error?.details?.find(detail => detail.reason)?.reason ?? error?.errors?.[0]?.reason;
    console.warn(`API YouTube : réponse ${response.status} (${reason ?? 'sans raison'}) pour ${videoId}`);
    return null;
  }
  const video = (await response.json()).items?.[0];
  const year = Number(video?.snippet?.publishedAt?.slice(0, 4));
  return {
    duration: parseIsoDuration(video?.contentDetails?.duration),
    loudness: null,
    year: year || null
  };
}

/**
 * GET /api/youtube/duration/:videoId - Durée (secondes), niveau sonore (dB) et année de mise en
 * ligne d'une vidéo, pour l'éditeur. La durée sert à tirer un départ aléatoire qui laisse assez de
 * vidéo jusqu'à la fin du chrono. YouTube refuse sa page aux hébergeurs : l'API prend le relais.
 */
export async function getVideoDuration(req, res) {
  const { videoId } = req.params;
  if (typeof videoId !== 'string' || !YOUTUBE_VIDEO_ID.test(videoId)) {
    return res.status(400).json({ error: 'Identifiant de vidéo invalide' });
  }

  const attempt = read => read(videoId).catch(error => {
    console.error('Lecture de la vidéo :', error.message);
    return null;
  });
  const page = await attempt(readWatchPage);
  const info = page?.duration ? page : await attempt(readDataApi) ?? page;
  if (!info) return res.status(502).json({ error: 'Page YouTube inaccessible' });
  if (info.duration === null) {
    return res.status(404).json({ error: 'Durée introuvable pour cette vidéo' });
  }
  const { duration, loudness, year } = info;
  res.json({
    videoId,
    duration,
    ...(loudness !== null ? { loudness } : {}),
    ...(year !== null ? { year } : {})
  });
}

/**
 * GET /api/youtube/playlist/:playlistId - Récupère les vidéos d'une playlist YouTube
 */
export async function getPlaylistVideos(req, res) {
  try {
    const { playlistId } = req.params;

    if (typeof playlistId !== 'string' || !YOUTUBE_PLAYLIST_ID.test(playlistId)) {
      return res.status(400).json({ error: 'Identifiant de playlist invalide' });
    }

    // Solution: scraper la page HTML de la playlist (fonctionne côté serveur, pas de CORS)
    // Note: Pour une production plus robuste, utiliser l'API YouTube Data API avec une clé API
    const playlistUrl = `https://www.youtube.com/playlist?list=${playlistId}`;
    
    try {
      const response = await fetch(playlistUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        },
        signal: AbortSignal.timeout(15000)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: Failed to fetch playlist`);
      }

      const html = await response.text();
      
      // Extraire les IDs de vidéos depuis le HTML
      const videoIdRegex = /"videoId":"([^"]{11})"/g;
      const videoIds = [];
      let match;

      while ((match = videoIdRegex.exec(html)) !== null) {
        const videoId = match[1];
        if (!videoIds.includes(videoId) && videoId.length === 11) {
          videoIds.push(videoId);
        }
      }

      // Extraire les titres (approche simplifiée)
      const videoTitleRegex = /"title":{"runs":\[{"text":"([^"]+)"}/g;
      const videoTitles = [];
      while ((match = videoTitleRegex.exec(html)) !== null && videoTitles.length < videoIds.length) {
        videoTitles.push(match[1]);
      }

      // Créer la liste des vidéos (limité à 100 pour éviter les problèmes)
      const videos = videoIds.slice(0, 100).map((videoId, index) => ({
        videoId,
        title: videoTitles[index] || 'Sans titre'
      }));

      if (videos.length === 0) {
        return res.status(404).json({ error: 'Aucune vidéo trouvée dans la playlist. Assurez-vous que la playlist est publique.' });
      }

      res.json({ videos });
    } catch (error) {
      console.error('Error fetching playlist:', error);
      // Si le scraping échoue, suggérer d'utiliser l'API YouTube Data API
      res.status(500).json({
        error: 'Erreur lors de la récupération de la playlist',
        hint: 'Pour une solution plus robuste, utilisez l\'API YouTube Data API avec une clé API'
      });
    }
  } catch (error) {
    console.error('Error in getPlaylistVideos:', error);
    res.status(500).json({ error: 'Erreur serveur lors de la récupération de la playlist' });
  }
}

