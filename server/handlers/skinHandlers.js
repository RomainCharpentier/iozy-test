/**
 * Routes des skins de l'atelier (domain/customSkins.js) :
 *   GET    /api/skins                      la liste publique et les réglages (le client complète ses manifestes)
 *   POST   /api/skins                      enregistre un skin (compte admin)
 *   POST   /api/skins/chroma               enregistre un chroma, sans image (compte admin)
 *   PATCH  /api/skins/:avatar/:outfit      { name?, rarity?, hidden? } d'un skin, du jeu ou de l'atelier (compte admin)
 *   DELETE /api/skins/:avatar/:outfit      retire un skin de l'atelier (compte admin)
 *   POST   /api/skins/outfit               la tenue décrite en français → la partie « tenue » du
 *                                          prompt, en anglais (compte admin ; 503 sans IA)
 *   GET    /api/skins/files/:avatar/:outfit/:rev/:file  une image (cache d'un an)
 */
import path from 'path';
import { applyCustomSkins, checkChromaRequest, checkPaletteChange, checkSkinRequest, toPublicSkin } from '../domain/customSkins.js';
import { createSkinRepository } from '../infrastructure/skinRepository.js';
import { createSkinOutfitWriter } from '../infrastructure/aiSkinOutfit.js';
import { isAiNamingAvailable } from '../infrastructure/aiNamer.js';
import { accountOfRequest } from './accountHandlers.js';
import { isAdmin } from '../domain/account.js';

const SEGMENT_RE = /^[\w-]{1,40}$/;
const FILE_RE = /^[\w-]{1,40}\.(webp|png)$/;
const TEXT_MAX = { character: 40, colours: 200, accessories: 300, description: 1200 };

/**
 * @param repository   le stockage (injectable en test : dossier temporaire)
 * @param adminOf      le compte admin d'une requête, sinon null (injectable en test)
 * @param outfitWriter la rédaction par l'IA (injectable en test) ; par défaut seulement si le
 *                     serveur a des identifiants Anthropic
 */
export function createSkinHandlers({
  repository = createSkinRepository(),
  adminOf = async req => {
    const me = await accountOfRequest(req);
    return isAdmin(me) ? me : null;
  },
  outfitWriter = isAiNamingAvailable() ? createSkinOutfitWriter() : null,
} = {}) {
  // Les palettes des skins doivent exister avant qu'un compte soit lu (sinon `normalizeOwned`
  // les oublierait) : index.js attend `ready` avant d'écouter. Illisible = le serveur ne démarre pas.
  const ready = repository.read().then(({ skins, overrides }) => applyCustomSkins(skins, overrides));

  /** L'atelier est réservé aux admins (la page comme les écritures) */
  async function requireAdmin(req, res, next) {
    try {
      if (await adminOf(req)) return next();
    } catch (error) {
      console.error('[skins] compte illisible', error);
    }
    res.status(403).json({ error: 'Réservé aux administrateurs.' });
  }

  async function writeOutfit(req, res) {
    if (!outfitWriter) {
      return res.status(503).json({ error: 'Traduction indisponible : le serveur n’a pas d’accès à l’IA. Écris la tenue en anglais.' });
    }
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const input = {};
    for (const [key, max] of Object.entries(TEXT_MAX)) {
      const value = typeof body[key] === 'string' ? body[key].trim() : '';
      if (!value || value.length > max) {
        return res.status(400).json({ error: key === 'description' ? `Décris la tenue (${max} caractères au plus).` : 'Demande invalide.' });
      }
      input[key] = value;
    }
    input.freeAccessories = body.freeAccessories === true;
    // modifier un skin existant : son nom, et la description dit seulement ce qui change
    if (body.currentOutfit !== undefined) {
      const current = typeof body.currentOutfit === 'string' ? body.currentOutfit.trim() : '';
      if (!current || current.length > 40) return res.status(400).json({ error: 'Demande invalide.' });
      input.currentOutfit = current;
    }
    try {
      const written = await outfitWriter(input);
      if (!written) return res.status(422).json({ error: 'L’IA n’a pas pu écrire cette tenue : reformule-la.' });
      res.json(written);
    } catch (error) {
      console.error('[skins] rédaction impossible', error);
      res.status(502).json({ error: 'L’IA ne répond pas pour l’instant : réessaie, ou écris la tenue en anglais.' });
    }
  }

  async function list(req, res) {
    try {
      const { skins, overrides = {} } = await repository.read({ recent: true });
      // Tout avatar attend cette liste : montrée du cache, relue derrière (serveur endormi)
      res.set('Cache-Control', 'public, max-age=0, stale-while-revalidate=2592000');
      res.json({ skins: skins.map(toPublicSkin), overrides });
    } catch (error) {
      console.error('[skins] lecture impossible', error);
      res.status(500).json({ error: 'Skins illisibles.' });
    }
  }

  async function save(req, res) {
    const checked = checkSkinRequest(req.body);
    if (checked.error) return res.status(400).json({ error: checked.error });
    const { skin, files } = checked;
    try {
      const { entry, skins, overrides } = await repository.save(skin.avatar, skin.outfit, files, previous =>
        // refaire la planche d'un skin de l'atelier : il garde sa sorte, son nom et sa rareté
        previous?.kind === 'new' ? { ...skin, kind: 'new', name: previous.name, rarity: previous.rarity } : skin
      );
      applyCustomSkins(skins, overrides);
      res.status(201).json({ skin: toPublicSkin(entry) });
    } catch (error) {
      console.error('[skins] écriture impossible', error);
      res.status(500).json({ error: 'Le skin n’a pas pu être enregistré.' });
    }
  }

  async function saveChroma(req, res) {
    const { chroma, error } = checkChromaRequest(req.body);
    if (error) return res.status(400).json({ error });
    try {
      const { entry, skins, overrides } = await repository.save(chroma.avatar, chroma.outfit, [], () => chroma);
      applyCustomSkins(skins, overrides);
      res.status(201).json({ skin: toPublicSkin(entry) });
    } catch (e) {
      console.error('[skins] écriture impossible', e);
      res.status(500).json({ error: 'Le chroma n’a pas pu être enregistré.' });
    }
  }

  async function update(req, res) {
    const { avatar, outfit } = req.params;
    const { change, error } = checkPaletteChange(avatar, outfit, req.body);
    if (error) return res.status(400).json({ error });
    try {
      const { skins, overrides } = await repository.override(`${avatar}:${outfit}`, change);
      applyCustomSkins(skins, overrides);
      res.status(204).end();
    } catch (e) {
      console.error('[skins] écriture impossible', e);
      res.status(500).json({ error: 'Le skin n’a pas pu être modifié.' });
    }
  }

  async function remove(req, res) {
    try {
      const done = await repository.remove(req.params.avatar, req.params.outfit);
      if (!done) return res.status(404).json({ error: 'Ce skin n’est pas dans l’atelier.' });
      applyCustomSkins(done.skins, done.overrides);
      res.status(204).end();
    } catch (error) {
      console.error('[skins] retrait impossible', error);
      res.status(500).json({ error: 'Le skin n’a pas pu être retiré.' });
    }
  }

  /** Une image d'une révision : jamais réécrite, donc cache d'un an */
  async function image(req, res) {
    const { avatar, outfit, rev, file } = req.params;
    if (![avatar, outfit, rev].every(s => SEGMENT_RE.test(s)) || !FILE_RE.test(file)) return res.status(404).end();
    try {
      // Une adresse inventée s'arrête au registre : chaque image lue est une commande Redis
      const { skins } = await repository.read({ recent: true });
      const known = skins.find(s => s.avatar === avatar && s.outfit === outfit && s.rev === rev);
      if (!Object.values(known?.files ?? {}).includes(file)) return res.status(404).end();
      const bytes = await repository.readImage(avatar, outfit, rev, file);
      if (!bytes) return res.status(404).end();
      res.type(path.extname(file)).set('Cache-Control', 'public, max-age=31536000, immutable').send(bytes);
    } catch (error) {
      console.error('[skins] image illisible', error);
      res.status(500).end();
    }
  }

  return { ready, requireAdmin, writeOutfit, list, save, saveChroma, update, remove, image };
}
