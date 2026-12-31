/**
 * Freins par adresse ou par connexion, en mémoire (une seule instance, comme les salons).
 */

/** Compte les passages par clé sur une fenêtre fixe ; à l'appelant de comparer à son plafond */
export function createCounter({ windowMs, now = Date.now }) {
  const seen = new Map(); // clé → { count, until }
  let sweepAt = now() + windowMs;

  /** Un passage de plus : rend leur nombre dans la fenêtre en cours */
  function hit(key) {
    const at = now();
    if (at >= sweepAt) {
      for (const [k, entry] of seen) if (entry.until <= at) seen.delete(k);
      sweepAt = at + windowMs;
    }
    let entry = seen.get(key);
    if (!entry || entry.until <= at) seen.set(key, (entry = { count: 0, until: at + windowMs }));
    return ++entry.count;
  }

  /** Ce passage-là ne compte pas (connexion réussie) */
  function undo(key) {
    const entry = seen.get(key);
    if (entry?.count > 0) entry.count -= 1;
  }

  return { hit, undo, size: () => seen.size };
}

const PRIVATE_IP = /^(::ffff:)?(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|^(::1$|f[cd]|fe80)/i;

/**
 * L'adresse du joueur. Chez Render, Cloudflare la pose dans `CF-Connecting-IP` (et l'écrase si un
 * client l'envoie). Ailleurs cet en-tête ne prouve rien : la dernière adresse publique de
 * `X-Forwarded-For`, en remontant nos proxys privés, comme `trust proxy` d'Express.
 */
export function clientIp(headers, address, env = process.env) {
  if (env.RENDER && headers?.['cf-connecting-ip']) return headers['cf-connecting-ip'];
  const chain = [...String(headers?.['x-forwarded-for'] ?? '').split(','), address ?? ''].map(ip => ip.trim()).filter(Boolean);
  // `address` publique : c'est le joueur, ce qu'il écrit dans l'en-tête ne compte pas
  return chain.findLast(ip => !PRIVATE_IP.test(ip)) ?? chain[0] ?? 'inconnue';
}
