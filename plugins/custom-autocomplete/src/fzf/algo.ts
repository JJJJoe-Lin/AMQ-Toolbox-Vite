/**
 * TypeScript port of junegunn/fzf's matching algorithm (src/algo/algo.go & normalize.go).
 *
 * Scoring constants are exported so you can directly customize ranking behavior
 * without wrapping external libraries.
 */

export const SCORE_MATCH = 16;
export const SCORE_GAP_START = -3;
export const SCORE_GAP_EXTENSION = -1;

export const BONUS_BOUNDARY = SCORE_MATCH / 2; // 8
export const BONUS_NON_WORD = SCORE_MATCH / 2; // 8
export const BONUS_CAMEL_123 = BONUS_BOUNDARY + SCORE_GAP_EXTENSION; // 7
export const BONUS_CONSECUTIVE = -(SCORE_GAP_START + SCORE_GAP_EXTENSION); // 4
export const BONUS_BOUNDARY_WHITE = BONUS_BOUNDARY + 2; // 10
export const BONUS_BOUNDARY_DELIMITER = BONUS_BOUNDARY + 1; // 9
export const BONUS_FIRST_CHAR_MULTIPLIER = 2;
export const BONUS_AFTER_PREV_START = 2;
export const BONUS_AFTER_PREV_END = 4;
export const SCORE_NEXT_WORD_JUMP = -1;
export const SCORE_NEXT_WORD_JUMP_CONSECUTIVE = -3;
export const BONUS_TARGET_START = 2;

export const CHAR_WHITE = 0;
export const CHAR_NON_WORD = 1;
export const CHAR_DELIMITER = 2;
export const CHAR_LOWER = 3;
export const CHAR_UPPER = 4;
export const CHAR_LETTER = 5;
export const CHAR_NUMBER = 6;
const CHAR_CLASS_COUNT = 7;

const DELIMITER_CHARS = '/,:;|';

const MAX_ASCII = 0x7f;
const CAPITAL_A = 65; // 'A'
const CAPITAL_Z = 90; // 'Z'
const SMALL_A = 97; // 'a'
const SMALL_Z = 122; // 'z'
const DIGIT_0 = 48; // '0'
const DIGIT_9 = 57; // '9'

const ASCII_CHAR_CLASSES = new Uint8Array(MAX_ASCII + 1);
for (let c = 0; c <= MAX_ASCII; c++) {
    let cls = CHAR_NON_WORD;
    if (c >= SMALL_A && c <= SMALL_Z) {
        cls = CHAR_LOWER;
    } else if (c >= CAPITAL_A && c <= CAPITAL_Z) {
        cls = CHAR_UPPER;
    } else if (c >= DIGIT_0 && c <= DIGIT_9) {
        cls = CHAR_NUMBER;
    } else if (c === 32 || (c >= 9 && c <= 13)) {
        cls = CHAR_WHITE;
    } else if (DELIMITER_CHARS.includes(String.fromCharCode(c))) {
        cls = CHAR_DELIMITER;
    }
    ASCII_CHAR_CLASSES[c] = cls;
}

const SPECIAL_NORMALIZED_RUNES: Record<number, number> = {
    0x00d8: 0x004f, // Ø -> O
    0x00df: 0x0073, // ß -> s
    0x00f8: 0x006f, // ø -> o
    0x0110: 0x0044, // Đ -> D
    0x0111: 0x0064, // đ -> d
    0x0126: 0x0048, // Ħ -> H
    0x0127: 0x0068, // ħ -> h
    0x0131: 0x0069, // ı -> i
    0x0141: 0x004c, // Ł -> L
    0x0142: 0x006c, // ł -> l
    0x0166: 0x0054, // Ŧ -> T
    0x0167: 0x0074, // ŧ -> t
    0x017f: 0x0073, // ſ -> s
};

const normalizedRuneCache = new Map<number, number>();

/**
 * Normalize Latin diacritics (e.g. É -> E, Ō -> O, ç -> c, ł -> l, ø -> o) while
 * leaving non-Latin scripts (such as Japanese kana/kanji including dakuten) intact.
 */
export function normalizeRune(rune: number): number {
    if (rune <= MAX_ASCII) {
        return rune;
    }
    const cached = normalizedRuneCache.get(rune);
    if (cached !== undefined) {
        return cached;
    }
    let result = SPECIAL_NORMALIZED_RUNES[rune];
    if (result === undefined) {
        const stripped = String.fromCharCode(rune).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (stripped.length === 1 && stripped.charCodeAt(0) <= MAX_ASCII) {
            result = stripped.charCodeAt(0);
        } else {
            result = rune;
        }
    }
    normalizedRuneCache.set(rune, result);
    return result;
}

function computeBonus(prevClass: number, currClass: number): number {
    if (currClass > CHAR_DELIMITER) {
        switch (prevClass) {
            case CHAR_WHITE:
                return BONUS_BOUNDARY_WHITE;
            case CHAR_DELIMITER:
                return BONUS_BOUNDARY_DELIMITER;
            case CHAR_NON_WORD:
                return BONUS_BOUNDARY;
        }
    }
    if (
        (prevClass === CHAR_LOWER && currClass === CHAR_UPPER) ||
        (prevClass !== CHAR_NUMBER && currClass === CHAR_NUMBER)
    ) {
        return BONUS_CAMEL_123;
    }
    if (currClass === CHAR_NON_WORD || currClass === CHAR_DELIMITER) {
        return BONUS_NON_WORD;
    }
    if (currClass === CHAR_WHITE) {
        return BONUS_BOUNDARY_WHITE;
    }
    return 0;
}

const BONUS_MATRIX = new Int16Array(CHAR_CLASS_COUNT * CHAR_CLASS_COUNT);
for (let prev = 0; prev < CHAR_CLASS_COUNT; prev++) {
    for (let curr = 0; curr < CHAR_CLASS_COUNT; curr++) {
        BONUS_MATRIX[prev * CHAR_CLASS_COUNT + curr] = computeBonus(prev, curr);
    }
}

export function bonusFor(prevClass: number, currClass: number): number {
    return BONUS_MATRIX[prevClass * CHAR_CLASS_COUNT + currClass];
}

function charClassOfNonAscii(rune: number): number {
    const ch = String.fromCodePoint(rune);
    if (/\s/.test(ch)) {
        return CHAR_WHITE;
    }
    if (ch !== ch.toUpperCase()) {
        return CHAR_LOWER;
    }
    if (ch !== ch.toLowerCase()) {
        return CHAR_UPPER;
    }
    if (/\p{Number}/u.test(ch)) {
        return CHAR_NUMBER;
    }
    if (/\p{Letter}/u.test(ch)) {
        return CHAR_LETTER;
    }
    return CHAR_NON_WORD;
}

export function charClassOf(rune: number): number {
    if (rune <= MAX_ASCII) {
        return ASCII_CHAR_CLASSES[rune];
    }
    return charClassOfNonAscii(rune);
}

export function strToRunes(str: string): Int32Array {
    const len = str.length;
    const runes = new Int32Array(len);
    for (let i = 0; i < len; i++) {
        runes[i] = str.charCodeAt(i);
    }
    return runes;
}

export function normalizePatternRunes(pattern: Int32Array, caseSensitive: boolean, normalize: boolean): Int32Array {
    if (!normalize && caseSensitive) {
        return pattern;
    }
    let needsCopy = false;
    for (let i = 0; i < pattern.length; i++) {
        const r = pattern[i];
        if ((normalize && r > MAX_ASCII) || (!caseSensitive && r >= CAPITAL_A && r <= CAPITAL_Z)) {
            needsCopy = true;
            break;
        }
    }
    if (!needsCopy) {
        return pattern;
    }
    const out = new Int32Array(pattern.length);
    for (let i = 0; i < pattern.length; i++) {
        let r = pattern[i];
        if (!caseSensitive) {
            r = toLowerRune(r);
        }
        if (normalize) {
            r = normalizeRune(r);
            if (!caseSensitive && r >= CAPITAL_A && r <= CAPITAL_Z) {
                r += 32;
            }
        }
        out[i] = r;
    }
    return out;
}

export interface Slab {
    i16: Int16Array;
    i32: Int32Array;
}

export const SLAB_16_SIZE = 100 * 1024;
export const SLAB_32_SIZE = 2048;

export function makeSlab(size16 = SLAB_16_SIZE, size32 = SLAB_32_SIZE): Slab {
    return {
        i16: new Int16Array(size16),
        i32: new Int32Array(size32),
    };
}

export interface MatchResult {
    start: number;
    end: number;
    score: number;
    positions: Set<number> | null;
}

const NO_MATCH: MatchResult = { start: -1, end: -1, score: 0, positions: null };

function trySkipAscii(input: Int32Array, caseSensitive: boolean, pchar: number, from: number): number {
    const n = input.length;
    if (!caseSensitive && pchar >= SMALL_A && pchar <= SMALL_Z) {
        const upper = pchar - 32;
        for (let i = from; i < n; i++) {
            const c = input[i];
            if (c === pchar || c === upper) {
                return i;
            }
        }
        return -1;
    }
    for (let i = from; i < n; i++) {
        if (input[i] === pchar) {
            return i;
        }
    }
    return -1;
}

function asciiFuzzyIndex(input: Int32Array, pattern: Int32Array, caseSensitive: boolean): number {
    const n = input.length;
    for (let i = 0; i < n; i++) {
        if (input[i] > MAX_ASCII) {
            return 0;
        }
    }
    const m = pattern.length;
    for (let i = 0; i < m; i++) {
        if (pattern[i] > MAX_ASCII) {
            return -1;
        }
    }
    let firstIdx = 0;
    let idx = 0;
    for (let pidx = 0; pidx < m; pidx++) {
        idx = trySkipAscii(input, caseSensitive, pattern[pidx], idx);
        if (idx < 0) {
            return -1;
        }
        if (pidx === 0 && idx > 0) {
            firstIdx = idx - 1;
        }
        idx++;
    }
    return firstIdx;
}

function toLowerRune(rune: number): number {
    if (rune <= MAX_ASCII) {
        return rune >= CAPITAL_A && rune <= CAPITAL_Z ? rune + 32 : rune;
    }
    return String.fromCharCode(rune).toLowerCase().charCodeAt(0);
}

function transformRune(rune: number, caseSensitive: boolean, normalize: boolean): number {
    if (!caseSensitive) {
        rune = toLowerRune(rune);
    }
    if (normalize && rune > MAX_ASCII) {
        rune = normalizeRune(rune);
        if (!caseSensitive && rune >= CAPITAL_A && rune <= CAPITAL_Z) {
            rune += 32;
        }
    }
    return rune;
}

function calculateScore(
    caseSensitive: boolean,
    normalize: boolean,
    input: Int32Array,
    pattern: Int32Array,
    sidx: number,
    eidx: number,
    withPos: boolean,
    prevStart = -1,
    prevEnd = -1
): MatchResult {
    let pidx = 0;
    let score = 0;
    let inGap = false;
    let consecutive = 0;
    let firstBonus = 0;
    const positions = withPos ? new Set<number>() : null;

    let prevClass = sidx > 0 ? charClassOf(input[sidx - 1]) : CHAR_WHITE;

    for (let idx = sidx; idx < eidx; idx++) {
        let rune = input[idx];
        const currClass = charClassOf(rune);
        rune = transformRune(rune, caseSensitive, normalize);
        if (rune === pattern[pidx]) {
            if (positions !== null) {
                positions.add(idx);
            }
            score += SCORE_MATCH;
            let bonus = bonusFor(prevClass, currClass);
            if (consecutive === 0) {
                firstBonus = bonus;
            } else {
                if (bonus >= BONUS_BOUNDARY && bonus > firstBonus) {
                    firstBonus = bonus;
                }
                bonus = Math.max(bonus, firstBonus, BONUS_CONSECUTIVE);
            }
            if (pidx === 0) {
                score += bonus * BONUS_FIRST_CHAR_MULTIPLIER;
                if (idx === 0) {
                    score += BONUS_TARGET_START;
                }
                if (prevStart >= 0 && idx > prevStart) {
                    score += BONUS_AFTER_PREV_START;
                }
                if (prevEnd >= 0 && idx >= prevEnd) {
                    score += BONUS_AFTER_PREV_END;
                }
            } else {
                score += bonus;
            }
            inGap = false;
            consecutive++;
            pidx++;
        } else {
            score += inGap ? SCORE_GAP_EXTENSION : SCORE_GAP_START;
            inGap = true;
            consecutive = 0;
            firstBonus = 0;
        }
        prevClass = currClass;
    }

    return { start: sidx, end: eidx, score, positions };
}

/**
 * Fallback linear-space fuzzy matcher (FuzzyMatchV1) used when N * M exceeds slab capacity.
 */
export function fuzzyMatchV1(
    caseSensitive: boolean,
    normalize: boolean,
    forward: boolean,
    input: Int32Array,
    pattern: Int32Array,
    withPos: boolean,
    prevStart = -1,
    prevEnd = -1
): MatchResult {
    const M = pattern.length;
    if (M === 0) {
        return { start: 0, end: 0, score: 0, positions: withPos ? new Set<number>() : null };
    }
    const normPattern = normalizePatternRunes(pattern, caseSensitive, normalize);
    if (asciiFuzzyIndex(input, normPattern, caseSensitive) < 0) {
        return NO_MATCH;
    }

    const N = input.length;
    let pidx = 0;
    let sidx = -1;
    let eidx = -1;

    for (let index = 0; index < N; index++) {
        const tidx = forward ? index : N - index - 1;
        const rune = transformRune(input[tidx], caseSensitive, normalize);
        const pchar = normPattern[forward ? pidx : M - pidx - 1];
        if (rune === pchar) {
            if (sidx < 0) {
                sidx = index;
            }
            pidx++;
            if (pidx === M) {
                eidx = index + 1;
                break;
            }
        }
    }

    if (sidx >= 0 && eidx >= 0) {
        pidx--;
        for (let index = eidx - 1; index >= sidx; index--) {
            const tidx = forward ? index : N - index - 1;
            const rune = transformRune(input[tidx], caseSensitive, normalize);
            const pchar = normPattern[forward ? pidx : M - pidx - 1];
            if (rune === pchar) {
                pidx--;
                if (pidx < 0) {
                    sidx = index;
                    break;
                }
            }
        }
        if (!forward) {
            const tmp = sidx;
            sidx = N - eidx;
            eidx = N - tmp;
        }
        return calculateScore(caseSensitive, normalize, input, normPattern, sidx, eidx, withPos, prevStart, prevEnd);
    }

    return NO_MATCH;
}

/**
 * Optimal Smith-Waterman fuzzy matcher (FuzzyMatchV2) ported from junegunn/fzf.
 */
export function fuzzyMatchV2(
    caseSensitive: boolean,
    normalize: boolean,
    forward: boolean,
    input: Int32Array,
    pattern: Int32Array,
    withPos: boolean,
    slab: Slab | null,
    prevStart = -1,
    prevEnd = -1
): MatchResult {
    const M = pattern.length;
    if (M === 0) {
        return { start: 0, end: 0, score: 0, positions: withPos ? new Set<number>() : null };
    }
    const N = input.length;
    if (N < M) {
        return NO_MATCH;
    }

    const normPattern = normalizePatternRunes(pattern, caseSensitive, normalize);

    // Fall back to V1 if DP matrix won't fit in slab
    const needed16 = 9 * N + 2 * N * M;
    if (slab !== null && needed16 > slab.i16.length) {
        return fuzzyMatchV1(caseSensitive, normalize, forward, input, normPattern, withPos, prevStart, prevEnd);
    }

    // Phase 0: Fast ASCII pre-check
    const idx = asciiFuzzyIndex(input, normPattern, caseSensitive);
    if (idx < 0) {
        return NO_MATCH;
    }

    // Allocate work buffers from slab (or fresh typed arrays if no slab provided)
    let H0: Int16Array;
    let C0: Int16Array;
    let B: Int16Array;
    let W: Int16Array;
    let WS: Int16Array;
    let prevWordScore: Int16Array;
    let prevWordCol: Int16Array;
    let curWordScore: Int16Array;
    let curWordCol: Int16Array;
    let F: Int32Array;
    let T: Int32Array;
    let offset16 = 0;

    if (slab !== null && slab.i16.length >= 9 * N && slab.i32.length >= M + N) {
        H0 = slab.i16.subarray(0, N);
        C0 = slab.i16.subarray(N, 2 * N);
        B = slab.i16.subarray(2 * N, 3 * N);
        W = slab.i16.subarray(3 * N, 4 * N);
        WS = slab.i16.subarray(4 * N, 5 * N);
        prevWordScore = slab.i16.subarray(5 * N, 6 * N);
        prevWordCol = slab.i16.subarray(6 * N, 7 * N);
        curWordScore = slab.i16.subarray(7 * N, 8 * N);
        curWordCol = slab.i16.subarray(8 * N, 9 * N);
        offset16 = 9 * N;
        F = slab.i32.subarray(0, M);
        T = slab.i32.subarray(M, M + N);
    } else {
        H0 = new Int16Array(N);
        C0 = new Int16Array(N);
        B = new Int16Array(N);
        W = new Int16Array(N);
        WS = new Int16Array(N);
        prevWordScore = new Int16Array(N);
        prevWordCol = new Int16Array(N);
        curWordScore = new Int16Array(N);
        curWordCol = new Int16Array(N);
        F = new Int32Array(M);
        T = new Int32Array(N);
    }

    // Phase 1: Single pass to compute bonuses, word IDs, lowercase/normalize T, first occurrences F, and row 0
    let maxScore = 0;
    let maxScorePos = 0;
    let pidx = 0;
    let lastIdx = 0;
    const pchar0 = normPattern[0];
    let pchar = pchar0;
    let prevH0 = 0;
    let prevClass = CHAR_WHITE;
    let inGap = false;
    let wordCount = 0;
    let curWordId = -1;

    for (let pos = idx; pos < N; pos++) {
        let ch = input[pos];
        let currClass: number;
        if (ch <= MAX_ASCII) {
            currClass = ASCII_CHAR_CLASSES[ch];
            if (!caseSensitive && currClass === CHAR_UPPER) {
                ch += 32;
            }
        } else {
            currClass = charClassOfNonAscii(ch);
            if (!caseSensitive && currClass === CHAR_UPPER) {
                ch = String.fromCharCode(ch).toLowerCase().charCodeAt(0);
            }
            if (normalize) {
                ch = normalizeRune(ch);
                if (!caseSensitive && ch >= CAPITAL_A && ch <= CAPITAL_Z) {
                    ch += 32;
                }
            }
        }
        T[pos] = ch;
        const bonus = BONUS_MATRIX[prevClass * CHAR_CLASS_COUNT + currClass];
        B[pos] = bonus;

        if (currClass > CHAR_DELIMITER) {
            if (prevClass <= CHAR_DELIMITER || (currClass === CHAR_UPPER && prevClass !== CHAR_UPPER)) {
                curWordId = wordCount++;
                WS[pos] = 1;
                prevWordScore[curWordId] = 0;
            } else {
                WS[pos] = 0;
            }
            W[pos] = curWordId;
        } else if (currClass === CHAR_DELIMITER && curWordId >= 0) {
            WS[pos] = 2;
            W[pos] = curWordId;
        } else {
            WS[pos] = 0;
            W[pos] = -1;
        }
        prevClass = currClass;

        if (ch === pchar) {
            if (pidx < M) {
                F[pidx] = pos;
                pidx++;
                pchar = normPattern[pidx < M ? pidx : M - 1];
            }
            lastIdx = pos;
        }

        const gapH0 = prevH0 + (inGap ? SCORE_GAP_EXTENSION : SCORE_GAP_START);
        const gapScore = gapH0 > 0 ? gapH0 : 0;

        if (ch === pchar0) {
            let score = SCORE_MATCH + bonus * BONUS_FIRST_CHAR_MULTIPLIER;
            if (pos === 0) {
                score += BONUS_TARGET_START;
            }
            if (prevStart >= 0 && pos > prevStart) {
                score += BONUS_AFTER_PREV_START;
            }
            if (prevEnd >= 0 && pos >= prevEnd) {
                score += BONUS_AFTER_PREV_END;
            }
            if (M === 1 && ((forward && score > maxScore) || (!forward && score >= maxScore))) {
                maxScore = score;
                maxScorePos = pos;
                if (
                    forward &&
                    bonus === BONUS_BOUNDARY_WHITE &&
                    (prevStart < 0 || pos > prevStart) &&
                    (prevEnd < 0 || pos >= prevEnd)
                ) {
                    break;
                }
            }
            if (score >= gapScore) {
                H0[pos] = score;
                C0[pos] = 1;
                inGap = false;
                const w = W[pos];
                if (w >= 0 && score > prevWordScore[w]) {
                    prevWordScore[w] = score;
                    prevWordCol[w] = pos;
                }
            } else {
                H0[pos] = gapScore;
                C0[pos] = 0;
                inGap = true;
            }
        } else {
            H0[pos] = gapScore;
            C0[pos] = 0;
            inGap = true;
        }
        prevH0 = H0[pos];
    }

    if (pidx !== M) {
        return NO_MATCH;
    }
    if (M === 1) {
        const positions = withPos ? new Set<number>([maxScorePos]) : null;
        return { start: maxScorePos, end: maxScorePos + 1, score: maxScore, positions };
    }

    // Phase 2: Fill Smith-Waterman DP matrix for rows 1..M-1
    const f0 = F[0];
    const width = lastIdx - f0 + 1;
    const matrixSize = width * M;

    let H: Int16Array;
    let C: Int16Array;
    if (slab !== null && offset16 + 2 * matrixSize <= slab.i16.length) {
        H = slab.i16.subarray(offset16, offset16 + matrixSize);
        C = slab.i16.subarray(offset16 + matrixSize, offset16 + 2 * matrixSize);
    } else {
        H = new Int16Array(matrixSize);
        C = new Int16Array(matrixSize);
    }

    // Copy row 0 into H[0..width-1] and C[0..width-1]
    for (let i = 0; i < width; i++) {
        H[i] = H0[f0 + i];
        C[i] = C0[f0 + i];
    }

    for (let rowIdx = 1; rowIdx < M; rowIdx++) {
        const f = F[rowIdx];
        const pcharRow = normPattern[rowIdx];
        const rowOffset = rowIdx * width;
        const prevRowOffset = rowOffset - width;
        let inGapRow = false;

        for (let w = 0; w < wordCount; w++) {
            curWordScore[w] = 0;
        }

        // Cell immediately to the left of column f has score 0
        H[rowOffset + f - f0 - 1] = 0;

        for (let col = f; col <= lastIdx; col++) {
            const j0 = col - f0;
            const curCell = rowOffset + j0;
            const diagCell = prevRowOffset + j0 - 1;

            let s1 = 0;
            let consecutive = 0;
            const s2: number = H[curCell - 1] + (inGapRow ? SCORE_GAP_EXTENSION : SCORE_GAP_START);

            if (T[col] === pcharRow) {
                s1 = H[diagCell] + SCORE_MATCH;
                let b = B[col];
                const prevConsec = C[diagCell] < 0 ? 1 : C[diagCell];
                consecutive = prevConsec + 1;
                if (consecutive > 1) {
                    const fb = B[col - consecutive + 1];
                    if (b >= BONUS_BOUNDARY && b > fb) {
                        consecutive = 1;
                    } else {
                        if (BONUS_CONSECUTIVE > b) b = BONUS_CONSECUTIVE;
                        if (fb > b) b = fb;
                    }
                }
                let matchScore = s1 + b;
                let jumpedFrom = -1;

                // Next-word-initial jump: SCORE_NEXT_WORD_JUMP (-1) when jumping from a non-consecutive
                // match (e.g. pure acronyms like "aba" -> "afoo bfoo afoo"), or
                // SCORE_NEXT_WORD_JUMP_CONSECUTIVE (-3) when jumping out of a consecutive run (e.g. "abfoo afoo").
                const w = W[col];
                const ws = WS[col];
                if (ws !== 0) {
                    const jumpWord = ws === 1 ? w - 1 : w;
                    if (jumpWord >= 0) {
                        const prevBest = prevWordScore[jumpWord];
                        const prevCol = prevWordCol[jumpWord];
                        if (prevBest > 0 && prevCol < col) {
                            const jumpPenalty =
                                C[prevRowOffset + prevCol - f0] > 1
                                    ? SCORE_NEXT_WORD_JUMP_CONSECUTIVE
                                    : SCORE_NEXT_WORD_JUMP;
                            const jumpScore = prevBest + SCORE_MATCH + B[col] + jumpPenalty;
                            if (jumpScore > matchScore) {
                                matchScore = jumpScore;
                                jumpedFrom = prevCol;
                            }
                        }
                    }
                }

                if (matchScore < s2) {
                    s1 += B[col];
                    consecutive = 0;
                } else {
                    s1 = matchScore;
                    if (jumpedFrom >= 0) {
                        consecutive = -(jumpedFrom + 1);
                    }
                    if (w >= 0 && matchScore > curWordScore[w]) {
                        curWordScore[w] = matchScore;
                        curWordCol[w] = col;
                    }
                }
            }

            C[curCell] = consecutive;
            inGapRow = s1 < s2;
            const best = s1 > s2 ? s1 : s2;
            const score = best > 0 ? best : 0;
            H[curCell] = score;

            if (rowIdx === M - 1 && ((forward && score > maxScore) || (!forward && score >= maxScore))) {
                maxScore = score;
                maxScorePos = col;
            }
        }

        const tmpScore = prevWordScore;
        prevWordScore = curWordScore;
        curWordScore = tmpScore;
        const tmpCol = prevWordCol;
        prevWordCol = curWordCol;
        curWordCol = tmpCol;
    }

    // Phase 3: Backtrack to recover start index and matched positions
    const positions = withPos ? new Set<number>() : null;
    let i = M - 1;
    let j = maxScorePos;
    let preferMatch = true;

    while (true) {
        const I = i * width;
        const j0 = j - f0;
        const s = H[I + j0];
        const s1 = i > 0 && j >= F[i] ? H[I - width + j0 - 1] : 0;
        const s2 = j > F[i] ? H[I + j0 - 1] : 0;

        if (s > s1 && (s > s2 || (s === s2 && preferMatch))) {
            if (positions !== null) {
                positions.add(j);
            }
            if (i === 0) {
                break;
            }
            const cVal = C[I + j0];
            if (cVal < 0) {
                i--;
                j = -cVal - 1;
                preferMatch = true;
                continue;
            }
            i--;
        }
        const nextRowIdx = I + width + j0 + 1;
        preferMatch = C[I + j0] > 1 || (nextRowIdx < matrixSize && C[nextRowIdx] > 0);
        j--;
    }

    return { start: j, end: maxScorePos + 1, score: maxScore, positions };
}
