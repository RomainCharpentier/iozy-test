import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  categoryKind,
  cleanVideoTitle,
  finalizeSuggestions,
  hintRevealsAnswer,
  wikidataMatchesKind,
} from './answerSuggest.js';

describe('Aide au nommage : genre d’après les catégories', () => {
  test('reconnaît les catégories par défaut et celles créées à la main', () => {
    assert.strictEqual(categoryKind(['animes']), 'anime');
    assert.strictEqual(categoryKind(['chansons']), 'song');
    assert.strictEqual(categoryKind(['jeux']), 'game');
    assert.strictEqual(categoryKind(['series']), 'series');
    assert.strictEqual(categoryKind(['films']), 'film');
    assert.strictEqual(categoryKind(['xyz', 'Musique des années 80']), 'song');
    assert.strictEqual(categoryKind([{ id: 'c1', name: 'Séries TV' }]), 'series');
    assert.strictEqual(categoryKind(['divers']), 'other');
  });
});

describe('Aide au nommage : nettoyage du titre de la vidéo', () => {
  const cases = [
    ['Naruto Shippuden Opening 16 | Silhouette by KANA-BOON', 'anime', 'Naruto Shippuden'],
    ['Shingeki no Kyojin Opening 1 Full', 'anime', 'Shingeki no Kyojin'],
    ['Breaking Bad - Opening Theme', 'series', 'Breaking Bad'],
    ['Inception - Bande annonce VF', 'film', 'Inception'],
    ['The Legend of Zelda: Breath of the Wild - Main Theme', 'game', 'The Legend of Zelda: Breath of the Wild'],
    ['Luis Fonsi - Despacito ft. Daddy Yankee', 'song', 'Luis Fonsi - Despacito'],
    ['Queen – Bohemian Rhapsody (Official Video Remastered)', 'song', 'Queen – Bohemian Rhapsody'],
    ['Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)', 'song', 'Rick Astley - Never Gonna Give You Up'],
    ['【MAD】Fullmetal Alchemist Brotherhood OP 1', 'anime', 'Fullmetal Alchemist Brotherhood'],
    ['「紫雲寺家の子供たち」ノンクレジットOP映像｜NACHERRY「ハニーレモン」', 'anime', '紫雲寺家の子供たち'],
    ['TVアニメ「ブラッククローバー」2nd Seasonノンクレジットオープニング｜Vickeblanka「Black Rover」', 'anime', 'ブラッククローバー'],
    ['劇場版『呪術廻戦 0』ノンクレジットOP', 'anime', '呪術廻戦 0'],
    ['Death Note - Opening Full 1『the WORLD』by NIGHTMARE - Lyrics', 'anime', 'Death Note'],
    ['Dragon Ball Z - 1989 Japanese Opening - Cha-La Head Cha-La - Remastered 1440p 60fps', 'anime', 'Dragon Ball Z'],
    ['Sailor Moon OP 1 ~ Classic - 1080p HD', 'anime', 'Sailor Moon'],
    ['One Piece OP 1 - We Are! Lyrics', 'anime', 'One Piece'],
  ];
  for (const [title, kind, expected] of cases) {
    test(`« ${title} » → « ${expected} »`, () => {
      assert.strictEqual(cleanVideoTitle(title, kind), expected);
    });
  }
});

describe('Aide au nommage : propositions finales', () => {
  test('un indice qui contient la réponse est retiré', () => {
    assert.strictEqual(hintRevealsAnswer('Saison 2 de Breaking Bad', 'Breaking Bad'), true);
    assert.strictEqual(hintRevealsAnswer('Anime · 2013 · WIT STUDIO', "L'Attaque des Titans"), false);
  });

  test('dédoublonne à l’accent et à la casse près, garde l’ordre, borne le nombre', () => {
    const out = finalizeSuggestions(
      [
        { answer: 'Pokémon', hint: 'Anime de 1997', source: 'IA' },
        { answer: 'pokemon', hint: 'autre', source: 'AniList' },
        { answer: '  ', source: 'Wikidata' },
        { answer: 'Digimon', hint: 'Digimon Adventure', source: 'Wikidata' },
        { answer: 'A' },
        { answer: 'B' },
        { answer: 'C' },
        { answer: 'D' },
      ],
      4
    );
    assert.deepStrictEqual(
      out.map((s) => [s.answer, s.hint]),
      [
        ['Pokémon', 'Anime de 1997'],
        ['Digimon', undefined],
        ['A', undefined],
        ['B', undefined],
      ]
    );
  });

  test('les descriptions Wikidata filtrent le genre', () => {
    assert.strictEqual(wikidataMatchesKind('série d’animation japonaise de 2013', 'anime'), true);
    assert.strictEqual(wikidataMatchesKind('jeu vidéo de 2016', 'anime'), false);
    assert.strictEqual(wikidataMatchesKind('série télévisée dramatique américaine', 'series'), true);
    assert.strictEqual(wikidataMatchesKind('film sorti en 2015', 'series'), false);
    assert.strictEqual(wikidataMatchesKind('n’importe quoi', 'other'), true);
  });
});
