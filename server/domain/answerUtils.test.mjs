import { test } from 'node:test';
import assert from 'node:assert';
import { compareAnswers, matchesAnswer, otherAcceptedAnswers } from './answerUtils.js';

test('sigle exact d\'un titre de trois mots ou plus', () => {
  const mha = { answer: 'My Hero Academia' };
  assert.ok(matchesAnswer('MHA', mha));
  assert.ok(matchesAnswer('m.h.a', mha));
  assert.ok(matchesAnswer('adt', { answer: "L'Attaque des Titans" }), 'sans l\'article');
  assert.deepStrictEqual(
    otherAcceptedAnswers({ answer: 'My Hero Academia', aliases: ['Boku no Hero Academia'] }),
    ['Boku no Hero Academia'],
    'seulement les noms écrits : un sigle calculé compte juste, sans se montrer'
  );
  assert.deepStrictEqual(
    otherAcceptedAnswers({ answer: 'Grand Theft Auto', aliases: ['GTA'] }),
    ['GTA'],
    'un sigle écrit dans la banque se montre'
  );
  assert.deepStrictEqual(otherAcceptedAnswers({ answer: 'Naruto' }), []);
  assert.deepStrictEqual(otherAcceptedAnswers({ answer: 'Psycho-Pass', aliases: ['Psycho Pass'] }), []);
  assert.ok(matchesAnswer('bnha', { answer: 'My Hero Academia', aliases: ['Boku no Hero Academia'] }), 'sigle d\'un alias');
  assert.ok(!matchesAnswer('mh', mha), 'trop court');
  assert.ok(!matchesAnswer('mhx', mha), 'pas de faute tolérée');
  assert.ok(!matchesAnswer('op', { answer: 'One Piece' }), 'deux mots : pas de sigle');
});

test('les espaces oubliés ou en trop ne comptent pas', () => {
  assert.ok(matchesAnswer('hunterxhunter', { answer: 'Hunter x Hunter' }));
  assert.ok(matchesAnswer('yu gi oh', { answer: 'Yu-Gi-Oh!' }));
  assert.ok(matchesAnswer('nevergonnagiveyouup', { answer: 'Never Gonna Give You Up' }));
  assert.ok(!matchesAnswer('attackon', { answer: 'Attack on Titan' }), 'un début de titre reste refusé');
});

test('un autre numéro est une autre œuvre, pas une faute de frappe', () => {
  assert.ok(!matchesAnswer('Final Fantasy VIII', { answer: 'Final Fantasy VII' }));
  assert.ok(!matchesAnswer('Final Fantasy 8', { answer: 'Final Fantasy VII' }));
  assert.ok(!matchesAnswer('Persona 4', { answer: 'Persona 5' }));
  assert.ok(matchesAnswer('final fantasy 7', { answer: 'Final Fantasy VII' }), 'chiffres romains ou arabes');
  assert.ok(!matchesAnswer('Final Fantasy X', { answer: 'Final Fantasy VII' }));
  assert.ok(matchesAnswer('finalfantasyvii', { answer: 'Final Fantasy VII' }));
  assert.ok(matchesAnswer('ff10', { answer: 'Final Fantasy X' }));
  assert.ok(matchesAnswer('Terminator II', { answer: 'Terminator 2' }));
  // Un titre long laisse deux fautes : la suite n'est pas le premier opus mal tapé
  assert.ok(!matchesAnswer('La Reine des Neiges II', { answer: 'La Reine des Neiges' }));
  assert.ok(!matchesAnswer('Les Gardiens de la Galaxie', { answer: 'Les Gardiens de la Galaxie 2' }));
  assert.ok(matchesAnswer('La Reine des Neiges 1', { answer: 'La Reine des Neiges' }));
  assert.ok(matchesAnswer('Les Quatre Fantastiquess', { answer: 'Les Quatre Fantastiques' }));
  assert.ok(matchesAnswer('personna 5', { answer: 'Persona 5' }), 'la faute de frappe reste tolérée');
  assert.ok(matchesAnswer('seven', { answer: 'Se7en' }));
});

test('deux lettres voisines inversées ne font qu’une faute de frappe', () => {
  assert.equal(compareAnswers('Desapcito', 'Despacito'), true);
  assert.equal(compareAnswers('Naurto', 'Naruto'), true);
  assert.equal(compareAnswers('Luipn', 'Lupin'), true);
  // Deux inversions dans un titre court : trop loin
  assert.equal(compareAnswers('aNurot', 'Naruto'), false);
  // Un numéro inversé est un autre titre
  assert.equal(compareAnswers('FIFA 12', 'FIFA 21'), false);
});

test('un nombre se tape en chiffres ou en lettres', () => {
  assert.equal(compareAnswers('Blanche-Neige et les 7 nains', 'Blanche-Neige et les Sept Nains'), true);
  assert.equal(compareAnswers('7 deadly sins', 'Seven Deadly Sins'), true);
  assert.equal(compareAnswers('persona cinq', 'Persona 5'), true);
  assert.equal(compareAnswers('re zero', 'Re:0'), true);
  assert.equal(compareAnswers('terminator trois', 'Terminator 2'), false);
});

test('l’apostrophe courbe des téléphones vaut l’apostrophe droite', () => {
  assert.equal(compareAnswers("L'Azziza", "L'Aziza"), true);
  assert.equal(compareAnswers('L’Azziza', "L'Aziza"), true);
});

test('un autre nombre, même en lettres, est une autre réponse', () => {
  const nains = 'Blanche-Neige et les Sept Nains';
  for (const n of ['dix', 'six', 'huit', '10', '8']) {
    assert.equal(compareAnswers(`Blanche-Neige et les ${n} nains`, nains), false, n);
  }
  assert.equal(compareAnswers('Il était deux fois dans l’Ouest', "Il était une fois dans l'Ouest"), false);
  assert.equal(compareAnswers('Blanche neige et les sept nain', nains), true);
  assert.equal(compareAnswers('Il etait un fois dans l ouest', "Il était une fois dans l'Ouest"), true);
});
