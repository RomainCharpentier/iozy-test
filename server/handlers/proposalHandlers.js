/**
 * Les sons proposés par les joueurs : leur auteur (un compte) les envoie, les suit et les retire ;
 * un éditeur (`writeGuard`) les ajoute à la banque ou les refuse.
 */
import { sameMedia } from '../domain/questionMedia.js';
import { PENDING_MAX, readProposal, toPublicProposal } from '../domain/proposals.js';
import { toPublicLook } from '../domain/progress.js';
import { listAccounts } from '../infrastructure/accountRepository.js';
import { loadCategories } from '../infrastructure/categoryRepository.js';
import { addProposal, loadProposals, settleProposal, withdrawProposal } from '../infrastructure/proposalRepository.js';
import { addQuestion, loadQuestions } from '../infrastructure/questionRepository.js';
import { accountOfRequest } from './accountHandlers.js';
import { sendCreateError, validateQuestion } from './questionHandlers.js';

const HANDLED = 'Cette proposition est déjà traitée.';
const REFUSALS = {
  known: 'Ce son est déjà proposé.',
  full: `${PENDING_MAX} propositions en attente au plus.`,
};

/** Une route d'auteur : 401 sans compte, 500 lisible sur une erreur inattendue */
const forAccount = handle => async (req, res) => {
  try {
    const account = await accountOfRequest(req);
    if (!account) return res.status(401).json({ error: 'Tu n’es pas connecté.' });
    res.set('Cache-Control', 'no-store');
    await handle(req, res, account);
  } catch (error) {
    console.error('Propositions :', error);
    res.status(500).json({ error: 'Les propositions ne répondent pas.' });
  }
};

/** GET /api/proposals/mine - les miennes, la plus récente d'abord */
export const getMyProposals = forAccount(async (req, res, account) => {
  const mine = (await loadProposals(Date.now(), { recent: true })).filter(p => p.accountId === account.id);
  res.json(mine.reverse().map(toPublicProposal));
});

/** POST /api/proposals/mine - `{ mediaUrl, answer, category, artist? }` */
export const createProposal = forAccount(async (req, res, account) => {
  if (!req.is('application/json')) return res.status(415).json({ error: 'Le corps de la requête doit être du JSON.' });
  const categories = await loadCategories({ recent: true });
  const { proposal, error, field } = readProposal(req.body ?? {}, categories.map(c => c.id));
  if (error) return res.status(400).json({ error, field });
  const bank = Object.values(await loadQuestions({ recent: true })).flat();
  if (bank.some(question => sameMedia(question, proposal))) {
    return res.status(409).json({ error: 'Ce son est déjà dans la bibliothèque.', field: 'mediaUrl' });
  }
  const added = await addProposal(account.id, proposal);
  if (added.error) return res.status(409).json({ error: REFUSALS[added.error] });
  res.status(201).json(toPublicProposal(added.proposal));
});

/** DELETE /api/proposals/mine/:id */
export const removeMyProposal = forAccount(async (req, res, account) => {
  if (!(await withdrawProposal(account.id, req.params.id))) return res.status(409).json({ error: HANDLED });
  res.status(204).end();
});

/** GET /api/proposals (éditeur) - celles qui attendent, la plus ancienne d'abord, avec leur auteur */
export async function getProposals(req, res) {
  try {
    res.set('Cache-Control', 'no-store');
    const pending = (await loadProposals(Date.now(), { recent: true })).filter(p => p.status === 'pending');
    // Un compte supprimé entre-temps : la proposition reste, sans auteur
    const accounts = new Map(pending.length ? (await listAccounts()).map(({ account }) => [account.id, account]) : []);
    res.json(pending.map(p => {
      const account = accounts.get(p.accountId);
      return {
        ...toPublicProposal(p),
        author: account ? { pseudo: account.pseudo, look: toPublicLook(account.look, { seed: account.id }) } : null,
      };
    }));
  } catch (error) {
    console.error('Propositions :', error);
    res.status(500).json({ error: 'Les propositions ne répondent pas.' });
  }
}

/** POST /api/proposals/:id/accept (éditeur) - `{ question }`, vérifiée et ajoutée comme par l'éditeur */
export async function acceptProposal(req, res) {
  try {
    const settled = await settleProposal(req.params.id, 'accepted', async proposal => {
      const { id: _id, ...given } = req.body?.question ?? {};
      // La vidéo est celle qui a été proposée, quoi qu'envoie la page
      const question = { ...given, type: 'video', mediaUrl: proposal.mediaUrl };
      const errors = validateQuestion(question);
      if (errors.length > 0) throw Object.assign(new Error('Erreurs de validation'), { details: errors });
      await addQuestion(question);
    });
    if (!settled) return res.status(409).json({ error: HANDLED });
    res.json(toPublicProposal(settled));
  } catch (error) {
    if (error.details) return res.status(400).json({ error: error.message, details: error.details });
    sendCreateError(res, error);
  }
}

/** POST /api/proposals/:id/refuse (éditeur) */
export async function refuseProposal(req, res) {
  try {
    const settled = await settleProposal(req.params.id, 'refused');
    if (!settled) return res.status(409).json({ error: HANDLED });
    res.json(toPublicProposal(settled));
  } catch (error) {
    console.error('Propositions :', error);
    res.status(500).json({ error: 'Les propositions ne répondent pas.' });
  }
}
