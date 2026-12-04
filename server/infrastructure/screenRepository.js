/**
 * Codes de jumelage des écrans de salon (N-03), en mémoire.
 *
 * Une télé ouvre `/ecran` et reçoit un code de 4 chiffres, valable 10 minutes,
 * que l'hôte tape dans son salon. Un code est oublié à la déconnexion de
 * l'écran, au jumelage, ou quand le même écran en demande un nouveau.
 */

import { randomInt } from 'node:crypto';

export const SCREEN_CODE_TTL_MS = 10 * 60 * 1000;

class ScreenRepository {
  constructor() {
    this.codes = new Map(); // Map<code, { socketId, expiresAt }>
    this.bySocket = new Map(); // Map<socketId, code>
    // Horloge injectable (tests : expiration simulée)
    this.now = () => Date.now();
  }

  /** Nouveau code pour ce socket (remplace le précédent) : `{ code, expiresAt }` */
  issue(socketId) {
    this.release(socketId);
    this.purgeExpired();
    let code = null;
    for (let attempt = 0; attempt < 50 && code === null; attempt++) {
      const candidate = String(randomInt(10000)).padStart(4, '0');
      if (!this.codes.has(candidate)) code = candidate;
    }
    if (code === null) {
      // Presque tout est pris : premier code libre
      for (let i = 0; i < 10000 && code === null; i++) {
        const candidate = String(i).padStart(4, '0');
        if (!this.codes.has(candidate)) code = candidate;
      }
    }
    if (code === null) throw new Error('Aucun code d’écran libre');
    const expiresAt = this.now() + SCREEN_CODE_TTL_MS;
    this.codes.set(code, { socketId, expiresAt });
    this.bySocket.set(socketId, code);
    return { code, expiresAt };
  }

  /** Consomme un code valide : renvoie le socketId de l'écran, sinon null */
  take(code) {
    const entry = this.codes.get(code);
    if (!entry) return null;
    this.codes.delete(code);
    this.bySocket.delete(entry.socketId);
    if (entry.expiresAt <= this.now()) return null;
    return entry.socketId;
  }

  /** Oublie le code en attente de ce socket (déconnexion, jumelage) */
  release(socketId) {
    const code = this.bySocket.get(socketId);
    if (code === undefined) return;
    this.bySocket.delete(socketId);
    if (this.codes.get(code)?.socketId === socketId) this.codes.delete(code);
  }

  purgeExpired() {
    const now = this.now();
    for (const [code, entry] of this.codes) {
      if (entry.expiresAt <= now) {
        this.codes.delete(code);
        this.bySocket.delete(entry.socketId);
      }
    }
  }

  clear() {
    this.codes.clear();
    this.bySocket.clear();
    this.now = () => Date.now();
  }
}

export const screenRepository = new ScreenRepository();
