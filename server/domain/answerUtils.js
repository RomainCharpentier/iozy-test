/**
 * Utilitaires de domaine pour normaliser et comparer les réponses
 * Logique métier pure, aucune dépendance externe
 */

/**
 * Normalise une chaîne de caractères pour la comparaison :
 * - Supprime les accents
 * - Convertit en minuscules
 * - Supprime les espaces en début/fin
 * - Remplace les espaces multiples par un seul espace
 * - Supprime les caractères spéciaux non nécessaires
 */
export function normalizeAnswer(answer) {
    // Défensif : toute valeur non-string (nombre, objet, null…) donne une chaîne vide
    if (typeof answer !== 'string' || !answer) return '';
    
    return answer
        .trim()
        .replace(/\s+/g, ' ')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[!?.,;:()[\]{}"«»\u201C\u201D]/g, '')
        .replace(/[\u2018\u2019`\u00B4]/g, "'")
        .replace(/[–—]/g, '-')
        .trim();
}

/**
 * Distance de Levenshtein entre deux chaînes ; deux lettres voisines inversées
 * (« Naurto ») comptent pour une faute, pas deux
 */
function levenshteinDistance(str1, str2) {
    const len1 = str1.length;
    const len2 = str2.length;
    const matrix = [];

    for (let i = 0; i <= len1; i++) {
        matrix[i] = [i];
    }
    for (let j = 0; j <= len2; j++) {
        matrix[0][j] = j;
    }

    for (let i = 1; i <= len1; i++) {
        for (let j = 1; j <= len2; j++) {
            if (str1[i - 1] === str2[j - 1]) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j] + 1,
                    matrix[i][j - 1] + 1,
                    matrix[i - 1][j - 1] + 1
                );
                if (i > 1 && j > 1 && str1[i - 1] === str2[j - 2] && str1[i - 2] === str2[j - 1]) {
                    matrix[i][j] = Math.min(matrix[i][j], matrix[i - 2][j - 2] + 1);
                }
            }
        }
    }

    return matrix[len1][len2];
}

/** Lettres et chiffres seulement : « hunterxhunter » = « Hunter x Hunter » */
const lettersOnly = text => text.replace(/[^\p{L}\p{N}]/gu, '');

/** « Persona 4 » n'est pas « Persona 5 » mal tapé : deux numéros différents, deux œuvres */
function numbersDiffer(a, b) {
    const [x, y] = [a, b].map(text => withDigits(text).match(/\d+/g)?.join(' '));
    return Boolean(x && y) && x !== y;
}

/** Deux formes normalisées proches : égales aux espaces près, ou à une faute de frappe près */
function isClose(normalized1, normalized2) {
    if (!normalized1 || !normalized2) return false;
    if (normalized1 === normalized2) return true;
    const compact = lettersOnly(normalized1);
    if (compact && compact === lettersOnly(normalized2)) return true;
    if (numbersDiffer(normalized1, normalized2)) return false;

    const maxLength = Math.max(normalized1.length, normalized2.length);
    if (maxLength < 3) return false;

    const distance = levenshteinDistance(normalized1, normalized2);
    const maxDistance = maxLength <= 5 ? 1 : Math.max(1, Math.floor(maxLength * 0.1));
    return distance <= maxDistance;
}

// Article en tête, ignoré (A-02) : « Le Roi Lion » = « Roi Lion », « The Office » = « Office »
const LEADING_ARTICLE = /^(?:(?:le|la|les|the|a|an) |l' ?)/;

// Numéros romains, « v » et « x » seulement en fin de titre (« Hunter x Hunter » n'a pas de numéro)
const ROMAN = { ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 };
const withArabicNumbers = normalized =>
    normalized.replace(/\b(?:ii|iii|iv|vi|vii|viii|ix)\b|(?<= )[vx]$/g, numeral => ROMAN[numeral]);

const NUMBER_WORDS = {
    zero: 0, un: 1, une: 1, one: 1, deux: 2, two: 2, trois: 3, three: 3, quatre: 4, four: 4, cinq: 5, five: 5,
    six: 6, sept: 7, seven: 7, huit: 8, eight: 8, neuf: 9, nine: 9, dix: 10, ten: 10, cent: 100
};
/** « les sept nains » → « les 7 nains », en plus de la forme en lettres */
const withDigits = form =>
    form.replace(/[a-z]+/g, word => (Object.hasOwn(NUMBER_WORDS, word) ? NUMBER_WORDS[word] : word));

/** « & », « and » et « et » se valent ; l'article initial ne compte pas */
function canonical(normalized) {
    return normalized
        .replace(/\s*&\s*/g, ' et ')
        .replace(/\band\b/g, 'et')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(LEADING_ARTICLE, '')
        .trim();
}

/**
 * Ce qui accompagne un titre sans en faire partie : « (Remastered) », « [Live] »,
 * « feat. X ». Retiré pour une seconde comparaison.
 */
function withoutExtras(text) {
    return text
        .replace(/\s*[([][^)\]]*[)\]]/g, ' ')
        .replace(/\s+(?:feat\.?|ft\.|featuring)\s.*$/i, '')
        .trim();
}

/** Les formes d'une réponse à comparer : entière, puis sans ses ajouts */
function answerForms(answer) {
    if (typeof answer !== 'string' || !answer) return [];
    const forms = new Set();
    for (const text of [answer, withoutExtras(answer)]) {
        const normalized = withArabicNumbers(normalizeAnswer(text));
        if (!normalized) continue;
        forms.add(normalized);
        const canon = canonical(normalized);
        if (canon) forms.add(canon);
    }
    return [...forms];
}

/**
 * Compare deux réponses en les normalisant
 * Accepte les réponses si elles sont identiques ou très similaires, aux articles,
 * « & / et / and », nombres en lettres et ajouts entre parenthèses près (A-02). Un début de titre seul
 * (« Attack » pour « Attack on Titan ») reste refusé.
 */
export function compareAnswers(answer1, answer2) {
    const [forms1, forms2] = [answer1, answer2].map(answer => {
        const forms = answerForms(answer);
        return [...new Set([...forms, ...forms.map(withDigits)])];
    });
    // Une réponse vide (ou non-string) n'est jamais correcte
    if (forms1.length === 0 || forms2.length === 0) return false;
    // Tapé tel quel mais collé (« finalfantasyvii ») : le numéro romain ne s'y repère plus
    const [compact1, compact2] = [answer1, answer2].map(text => lettersOnly(normalizeAnswer(text)));
    if (compact1 && compact1 === compact2) return true;
    return forms1.some(a => forms2.some(b => isClose(a, b)));
}

/**
 * Sigles d'un titre de trois mots ou plus, avec et sans l'article initial :
 * « My Hero Academia » → « mha », « L'Attaque des Titans » → « ladt » et « adt ».
 */
function acronymsOf(expected) {
    const acronyms = new Set();
    for (const form of answerForms(expected)) {
        const words = form.split(/[\s-]+/).filter(word => /[a-z0-9]/.test(word));
        if (words.length >= 3) acronyms.add(words.map(word => word.match(/^\d+|[a-z0-9]/)[0]).join(''));
    }
    return acronyms;
}

/** Ce que le joueur a tapé, réduit à un sigle possible (« M.H.A », « m h a » → « mha ») */
function asAcronym(answer) {
    const compact = normalizeAnswer(answer).replace(/[\s.'-]/g, '');
    return /^[a-z0-9]{3,}$/.test(compact) ? compact : '';
}

/** Juste si la réponse vaut la réponse attendue, l'une des autres réponses acceptées ou leur sigle */
export function matchesAnswer(answer, question) {
    if (!question) return false;
    const accepted = [question.answer, ...(Array.isArray(question.aliases) ? question.aliases : [])]
        .filter(expected => typeof expected === 'string');
    if (accepted.some(expected => compareAnswers(answer, expected))) return true;
    // Sigle exact seulement : pas de faute de frappe tolérée sur trois lettres
    const typed = asAcronym(answer);
    return Boolean(typed) && accepted.some(expected => acronymsOf(expected).has(typed));
}

/**
 * Ce qui était accepté en plus de la réponse, à montrer une fois révélée : les autres
 * noms, puis les sigles (« Boku no Hero Academia », « MHA », « BNHA »).
 */
export function otherAcceptedAnswers(question) {
    if (typeof question?.answer !== 'string') return [];
    const bare = text => lettersOnly(normalizeAnswer(text));
    // « Psycho Pass » pour « Psycho-Pass » : le même nom, rien à montrer
    const aliases = (Array.isArray(question.aliases) ? question.aliases : [])
        .filter(alias => typeof alias === 'string' && bare(alias) !== bare(question.answer));
    const names = [question.answer, ...aliases];
    // Un sigle déjà écrit parmi les noms (« GTA ») ne se répète pas
    const written = new Set(names.map(asAcronym));
    const acronyms = new Set(names.flatMap(name => [...acronymsOf(name)]).filter(a => !written.has(a)));
    return [...aliases, ...[...acronyms].map(acronym => acronym.toUpperCase())];
}
