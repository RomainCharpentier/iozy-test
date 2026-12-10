/**
 * Repository pour la gestion des profils de joueurs (storage.js : disque ou Redis)
 */
import path from 'path';
import { DATA_DIR } from './dataFile.js';
import { readJsonFile, writeJsonFile } from './jsonFile.js';

const PROFILES_FILE = path.join(DATA_DIR, 'profiles.json');

/**
 * Charge les profils (format : { playerId: profile, ... }). Illisible = erreur : avant,
 * un fichier corrompu valait {} et la prochaine écriture effaçait tous les profils.
 */
export function loadProfiles() {
  return readJsonFile(PROFILES_FILE, {
    empty: () => ({}),
    isValid: data => !!data && typeof data === 'object' && !Array.isArray(data),
    label: 'Fichier des profils',
  });
}

/**
 * Sauvegarde les profils
 */
export async function saveProfiles(profiles) {
  await writeJsonFile(PROFILES_FILE, profiles);
  return true;
}

/**
 * Récupère un profil par son playerId
 */
export async function getProfile(playerId) {
  const profiles = await loadProfiles();
  return profiles[playerId] || null;
}

/**
 * Crée ou met à jour un profil
 */
export async function saveProfile(profile) {
  const profiles = await loadProfiles();
  
  if (!profile.playerId) {
    throw new Error('playerId est requis');
  }
  
  // Ajouter/mettre à jour les timestamps
  const existingProfile = profiles[profile.playerId];
  const now = new Date().toISOString();
  
  const updatedProfile = {
    ...profile,
    updatedAt: now,
    createdAt: existingProfile?.createdAt || now
  };
  
  profiles[profile.playerId] = updatedProfile;
  await saveProfiles(profiles);
  
  return updatedProfile;
}

/**
 * Supprime un profil
 */
export async function deleteProfile(playerId) {
  const profiles = await loadProfiles();
  
  if (profiles[playerId]) {
    delete profiles[playerId];
    await saveProfiles(profiles);
    return true;
  }
  
  return false;
}






