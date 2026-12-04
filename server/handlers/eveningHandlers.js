/**
 * Routes REST des soirées enregistrées (N-02, phase 7). Aucune n'est gardée par
 * writeGuard : ce sont les données des joueurs, protégées par le secret d'appareil, le
 * compte Iozy (cookie) ou l'uuid de la soirée, qui sert de lien.
 *
 * - POST  /api/evenings/mine  { deviceSecret? }        → { evenings: [résumé] }
 * - GET   /api/evenings/:id                            → fiche publique
 * - PATCH /api/evenings/:id   { title, deviceSecret? } → fiche publique (participant seul)
 * - POST  /api/evenings/erase { deviceSecret? }        → { erased: n }
 */
import { deviceKeyOf, isOptionalDeviceSecret, accountKeyOf } from '../domain/identity.js';
import { findMe, normalizeEveningTitle, toEveningSummary, toPublicEvening } from '../domain/evening.js';
import {
  EveningNotFoundError,
  eraseIdentity,
  findEvening,
  loadEvenings,
  updateEvening,
} from '../infrastructure/eveningRepository.js';
import { lookupAccount as defaultLookupAccount } from '../infrastructure/iozyAccount.js';

const NOT_FOUND = 'Soirée introuvable';

class ForbiddenError extends Error {}

/**
 * @param lookupAccount résout le compte Iozy d'un cookie (injectable en test)
 */
export function createEveningHandlers({ lookupAccount = defaultLookupAccount } = {}) {
  /** Corps JSON exigé (pas de formulaire d'un autre site) ; secret valide s'il est là */
  function readBody(req, res) {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Le corps de la requête doit être du JSON.' });
      return null;
    }
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    if (!isOptionalDeviceSecret(body.deviceSecret)) {
      res.status(400).json({ error: 'Secret d’appareil invalide.' });
      return null;
    }
    return body;
  }

  /** `{ deviceKey, accountKey }` de la requête (null chacun s'il manque) */
  async function identityOf(req, body) {
    const account = await lookupAccount(req.get('cookie')).catch(() => null);
    return {
      deviceKey: deviceKeyOf(body.deviceSecret),
      accountKey: account ? accountKeyOf(account.id) : null,
    };
  }

  async function mine(req, res) {
    const body = readBody(req, res);
    if (!body) return;
    try {
      const identity = await identityOf(req, body);
      if (!identity.deviceKey && !identity.accountKey) return res.json({ evenings: [] });
      const evenings = (await loadEvenings())
        .map(evening => ({ evening, me: findMe(evening, identity) }))
        .filter(({ me }) => me)
        .sort((a, b) => String(b.evening.updatedAt).localeCompare(String(a.evening.updatedAt)))
        .map(({ evening, me }) => toEveningSummary(evening, me));
      res.json({ evenings });
    } catch (error) {
      console.error('[soirées] Lecture impossible', error);
      res.status(500).json({ error: 'Soirées illisibles pour le moment' });
    }
  }

  async function get(req, res) {
    try {
      const evening = await findEvening(req.params.id);
      if (!evening) return res.status(404).json({ error: NOT_FOUND });
      res.json(toPublicEvening(evening));
    } catch (error) {
      console.error('[soirées] Lecture impossible', error);
      res.status(500).json({ error: 'Soirées illisibles pour le moment' });
    }
  }

  async function rename(req, res) {
    const body = readBody(req, res);
    if (!body) return;
    const title = normalizeEveningTitle(body.title);
    if (!title) return res.status(400).json({ error: 'Le titre doit faire de 1 à 60 caractères.' });
    try {
      const identity = await identityOf(req, body);
      const evening = await updateEvening(req.params.id, current => {
        if (!findMe(current, identity)) throw new ForbiddenError();
        return { ...current, title };
      });
      res.json(toPublicEvening(evening));
    } catch (error) {
      if (error instanceof EveningNotFoundError) return res.status(404).json({ error: NOT_FOUND });
      if (error instanceof ForbiddenError) {
        return res.status(403).json({ error: 'Seul un joueur de la soirée peut la renommer.' });
      }
      console.error('[soirées] Renommage impossible', error);
      res.status(500).json({ error: 'Soirées illisibles pour le moment' });
    }
  }

  async function erase(req, res) {
    const body = readBody(req, res);
    if (!body) return;
    try {
      const identity = await identityOf(req, body);
      if (!identity.deviceKey && !identity.accountKey) return res.json({ erased: 0 });
      res.json({ erased: await eraseIdentity(identity) });
    } catch (error) {
      console.error('[soirées] Effacement impossible', error);
      res.status(500).json({ error: 'Soirées illisibles pour le moment' });
    }
  }

  return { mine, get, rename, erase };
}
