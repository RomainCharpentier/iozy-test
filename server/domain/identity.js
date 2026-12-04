/**
 * Domaine métier pur - Identité d'appareil et de compte (phase 7, Q-09).
 *
 * Le client garde un secret d'appareil (`deviceSecret`) ; le serveur n'en retient que
 * l'empreinte (`deviceKey`). Un compte du jeu ne laisse que l'empreinte de son id
 * (`accountKey`), jamais l'id ni l'e-mail. Ces clés ne sortent jamais du serveur.
 */
import { createHash } from 'node:crypto';

const DEVICE_SECRET_REGEX = /^[A-Za-z0-9_-]{16,128}$/;

function sha256hex(text) {
  return createHash('sha256').update(text).digest('hex');
}

/** Secret d'appareil : 16 à 128 caractères `[A-Za-z0-9_-]` */
export function isValidDeviceSecret(secret) {
  return typeof secret === 'string' && DEVICE_SECRET_REGEX.test(secret);
}

/** Un champ facultatif : absent (undefined, null) ou valide */
export function isOptionalDeviceSecret(secret) {
  return secret === undefined || secret === null || isValidDeviceSecret(secret);
}

/** Empreinte d'un secret d'appareil ; null si le secret est absent ou invalide */
export function deviceKeyOf(secret) {
  return isValidDeviceSecret(secret) ? sha256hex(`device:${secret}`) : null;
}

/** Empreinte d'un id de compte du jeu ; null sans id */
export function accountKeyOf(accountId) {
  if (accountId === undefined || accountId === null || accountId === '') return null;
  return sha256hex(`account:${accountId}`);
}
