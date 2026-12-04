/**
 * Contrôle des liens (A-08) : une vidéo YouTube est-elle encore là ?
 *
 * On interroge oEmbed (pas de clé d'API) : 200 → 'ok' ; 401, 403, 404 → 'dead'
 * (supprimée, privée ou intégration refusée) ; tout le reste (5xx, réseau, délai de
 * 8 s dépassé) → 'unknown', qui n'écrit rien. `fetchImpl` est injecté : aucun test
 * n'appelle YouTube.
 */

export const LINK_CHECK_TIMEOUT_MS = 8000;
const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const DEAD_STATUSES = new Set([401, 403, 404]);

/**
 * L'identifiant d'une vidéo YouTube dans une URL (mêmes formes que le client,
 * `src/utils/youtube.ts`) : watch?v=, youtu.be/, embed/, shorts/. null sinon.
 */
export function extractYouTubeId(url) {
  if (typeof url !== 'string') return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([^&\n?#/]+)/,
    /youtube\.com\/watch\?.*v=([^&\n?#]+)/
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && YOUTUBE_VIDEO_ID.test(match[1])) return match[1];
  }
  return null;
}

/** 'ok' | 'dead' | 'unknown' pour une vidéo. */
export async function checkYouTubeLink(videoId, fetchImpl = globalThis.fetch, { timeoutMs = LINK_CHECK_TIMEOUT_MS } = {}) {
  if (!YOUTUBE_VIDEO_ID.test(String(videoId))) return 'unknown';
  const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (response.status === 200) return 'ok';
    if (DEAD_STATUSES.has(response.status)) return 'dead';
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

/** Les clés des extraits morts, à exclure du jeu. */
export function deadKeysOf(checks) {
  return new Set(
    Object.entries(checks || {})
      .filter(([, entry]) => entry?.status === 'dead')
      .map(([key]) => key)
  );
}
