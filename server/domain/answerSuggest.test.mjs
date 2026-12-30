import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  categoryKind,
  cleanVideoTitle,
  finalizeSuggestions,
  hintRevealsAnswer,
  sameWork,
  wikidataMatchesKind,
  workQueries,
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
    // Même règle que `fieldKindFor` (src/lib/questionFields.ts)
    assert.strictEqual(categoryKind(['dessins-animes']), 'series');
    assert.strictEqual(categoryKind(['films-animes']), 'film');
    assert.strictEqual(categoryKind(['disney']), 'film');
    assert.strictEqual(categoryKind(['animes-openings']), 'anime');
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
    ['Squeezie ft Joyca - Bye Bye', 'song', 'Squeezie - Bye Bye'],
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

describe('Aide au nommage : l’œuvre dont vient un morceau', () => {
  // Le titre de la vidéo est souvent celui du morceau : l'œuvre est citée plus loin
  const cases = [
    ['Embrasse-la (De "La Petite Sirène"/French Audio Only)', 'film', 'La Petite Sirène'],
    ['Que sais-je faire d\'autre? (De "Encanto: La fantastique famille Madrigal")', 'film', 'Encanto'],
    ['Alan Silvestri - The Avengers (From "The Avengers")', 'film', 'The Avengers'],
    ['Janelle Monáe - "What Is Love" from the RIO 2 Soundtrack [Official Audio]', 'film', 'RIO 2'],
    ['Britney Spears - Ooh La La (From The Smurfs 2) (Official Video)', 'film', 'The Smurfs 2'],
    ['Everybody Falls (Fall Guys Theme)', 'game', 'Fall Guys'],
    ['Ilan Eshkeri - The Way of the Ghost | Ghost of Tsushima (Music from the Video Game)', 'game', 'Ghost of Tsushima'],
    ['Jump Up, Super Star! (version courte) - Super Mario Odyssey (Nintendo Switch)', 'game', 'Super Mario Odyssey'],
    ['Générique de Jackie Chan', 'series', 'Jackie Chan'],
    ['Kaamelott musique generique livre V', 'series', 'Kaamelott'],
    ['La musique de Splatoon - Splattack! (Wii U)', 'game', 'Splatoon'],
    ['Coraline Soundtrack "End Credits"', 'film', 'Coraline'],
    ['krage - 「request」Anime Music Video 【TVアニメ「俺だけレベルアップな件」EDテーマ】', 'anime', '俺だけレベルアップな件'],
    ['TRUE「Sincerely」 MV Full Size 『ヴァイオレット・エヴァーガーデン』OP主題歌', 'anime', 'ヴァイオレット・エヴァーガーデン'],
    ['Naruto Shippuden Opening 16 | Silhouette by KANA-BOON', 'anime', 'Naruto Shippuden'],
  ];
  for (const [title, kind, expected] of cases) {
    test(`« ${title} » cherche « ${expected} »`, () => {
      const queries = workQueries(title, kind);
      assert.ok(queries.includes(expected), queries.join(' ; '));
      assert.ok(queries.length <= 3);
      assert.ok(!queries.some((query) => /^(le|la|officiel|main title)$/i.test(query)));
    });
  }
});

test('un titre sans rapport avec la recherche est reconnu', () => {
  assert.strictEqual(sameWork(['Mob Psycho 100', null], 'Mob Psycho 100 II'), true);
  assert.strictEqual(sameWork(['Kaijuu 8-gou', '怪獣8号'], '怪獣８号'), true);
  assert.strictEqual(sameWork(['Fullmetal Alchemist: Brotherhood'], 'Fullmetal Alchemist Brotherhood'), true);
  assert.strictEqual(sameWork(['Run Ra Run', 'RUN=DIM'], 'RUN! RUN! RUN!'), false);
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
