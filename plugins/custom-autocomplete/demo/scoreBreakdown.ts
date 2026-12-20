import {
    BONUS_AFTER_PREV_END,
    BONUS_AFTER_PREV_START,
    BONUS_BOUNDARY,
    BONUS_BOUNDARY_DELIMITER,
    BONUS_BOUNDARY_WHITE,
    BONUS_CAMEL_123,
    BONUS_CONSECUTIVE,
    BONUS_FIRST_CHAR_MULTIPLIER,
    BONUS_NON_WORD,
    BONUS_TARGET_START,
    CHAR_DELIMITER,
    CHAR_LOWER,
    CHAR_NON_WORD,
    CHAR_NUMBER,
    CHAR_UPPER,
    CHAR_WHITE,
    SCORE_GAP_EXTENSION,
    SCORE_GAP_START,
    SCORE_MATCH,
    SCORE_NEXT_WORD_JUMP,
    SCORE_NEXT_WORD_JUMP_CONSECUTIVE,
    bonusFor,
    charClassOf,
    fuzzyMatchV2,
    makeSlab,
    normalizePatternRunes,
    strToRunes,
} from '../src/fzf/algo';
import { BuildTerms } from '../src/fzf/common';
import type { FzfItem } from '../src/fzf_v2';
import { SCORE_SCALE } from '../src/fzf_v2';

export interface ScorePart {
    label: string;
    value: number;
}

export interface BreakdownStep {
    kind: 'match' | 'gap';
    pos?: number;
    char?: string;
    gapText?: string;
    gapLen?: number;
    parts: ScorePart[];
    subtotal: number;
}

export interface TermBreakdown {
    term: string;
    score: number;
    replayedScore: number;
    start: number;
    end: number;
    prevStart: number;
    prevEnd: number;
    steps: BreakdownStep[];
}

export interface V2ScoreBreakdown {
    title: string;
    normalized: string;
    queryLen: number;
    rawTotal: number;
    scaledTotal: number;
    unmatched: number;
    lengthPenalty: number;
    finalScore: number;
    terms: TermBreakdown[];
}

const breakdownSlab = makeSlab();

function bonusLabel(prevClass: number, currClass: number): string {
    if (currClass > CHAR_DELIMITER) {
        switch (prevClass) {
            case CHAR_WHITE:
                return 'BONUS_BOUNDARY_WHITE';
            case CHAR_DELIMITER:
                return 'BONUS_BOUNDARY_DELIMITER';
            case CHAR_NON_WORD:
                return 'BONUS_BOUNDARY';
        }
    }
    if (
        (prevClass === CHAR_LOWER && currClass === CHAR_UPPER) ||
        (prevClass !== CHAR_NUMBER && currClass === CHAR_NUMBER)
    ) {
        return 'BONUS_CAMEL_123';
    }
    if (currClass === CHAR_NON_WORD || currClass === CHAR_DELIMITER) {
        return 'BONUS_NON_WORD';
    }
    if (currClass === CHAR_WHITE) {
        return 'BONUS_BOUNDARY_WHITE';
    }
    return '';
}

function analyzeItemChars(runes: Int32Array): {
    B: Int16Array;
    BLabel: string[];
    W: Int16Array;
    WS: Int16Array;
} {
    const N = runes.length;
    const B = new Int16Array(N);
    const BLabel: string[] = new Array(N);
    const W = new Int16Array(N);
    const WS = new Int16Array(N);

    let prevClass = CHAR_WHITE;
    let wordCount = 0;
    let curWordId = -1;

    for (let pos = 0; pos < N; pos++) {
        const currClass = charClassOf(runes[pos]);
        B[pos] = bonusFor(prevClass, currClass);
        BLabel[pos] = bonusLabel(prevClass, currClass);

        if (currClass > CHAR_DELIMITER) {
            if (prevClass <= CHAR_DELIMITER || (currClass === CHAR_UPPER && prevClass !== CHAR_UPPER)) {
                curWordId = wordCount++;
                WS[pos] = 1;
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
    }

    return { B, BLabel, W, WS };
}

function explainTermMatch(
    normalized: string,
    runes: Int32Array,
    charInfo: ReturnType<typeof analyzeItemChars>,
    term: string,
    prevStart: number,
    prevEnd: number
): TermBreakdown {
    const pattern = normalizePatternRunes(strToRunes(term), false, true);
    const match = fuzzyMatchV2(false, true, true, runes, pattern, true, breakdownSlab, prevStart, prevEnd);
    const posList = match.positions ? [...match.positions].sort((a, b) => a - b) : [];
    const { B, BLabel, W, WS } = charInfo;

    const steps: BreakdownStep[] = [];
    let replayed = 0;
    let consecutive = 0;
    let firstBonus = 0;
    let firstBonusLabel = '';

    for (let k = 0; k < posList.length; k++) {
        const pos = posList[k];
        const ch = normalized[pos] ?? '';
        const b = B[pos];
        const bName = BLabel[pos];

        if (k === 0) {
            const parts: ScorePart[] = [{ label: 'SCORE_MATCH', value: SCORE_MATCH }];
            if (b > 0) {
                parts.push({
                    label: `${bName} ×${BONUS_FIRST_CHAR_MULTIPLIER}`,
                    value: b * BONUS_FIRST_CHAR_MULTIPLIER,
                });
            }
            if (pos === 0) {
                parts.push({ label: 'BONUS_TARGET_START', value: BONUS_TARGET_START });
            }
            if (prevStart >= 0 && pos > prevStart) {
                parts.push({ label: 'BONUS_AFTER_PREV_START', value: BONUS_AFTER_PREV_START });
            }
            if (prevEnd >= 0 && pos >= prevEnd) {
                parts.push({ label: 'BONUS_AFTER_PREV_END', value: BONUS_AFTER_PREV_END });
            }
            const subtotal = parts.reduce((sum, p) => sum + p.value, 0);
            replayed += subtotal;
            steps.push({ kind: 'match', pos, char: ch, parts, subtotal });
            consecutive = 1;
            firstBonus = b;
            firstBonusLabel = bName;
            continue;
        }

        const prevPos = posList[k - 1];
        if (pos === prevPos + 1) {
            // Consecutive match
            const parts: ScorePart[] = [{ label: 'SCORE_MATCH', value: SCORE_MATCH }];
            consecutive += 1;
            let effBonus = b;
            let effLabel = bName;

            if (b >= BONUS_BOUNDARY && b > firstBonus) {
                consecutive = 1;
                firstBonus = b;
                firstBonusLabel = bName;
            } else {
                if (BONUS_CONSECUTIVE > effBonus) {
                    effBonus = BONUS_CONSECUTIVE;
                    effLabel = 'BONUS_CONSECUTIVE';
                }
                if (firstBonus > effBonus) {
                    effBonus = firstBonus;
                    effLabel = `${firstBonusLabel || 'BONUS'} (consecutive)`;
                }
            }
            if (effBonus > 0) {
                parts.push({ label: effLabel, value: effBonus });
            }
            const subtotal = parts.reduce((sum, p) => sum + p.value, 0);
            replayed += subtotal;
            steps.push({ kind: 'match', pos, char: ch, parts, subtotal });
        } else {
            // Either a next-word / uppercase / delimiter jump OR a normal gap
            const ws = WS[pos];
            const w = W[pos];
            const jumpWord = ws === 1 ? w - 1 : w;
            const gapLen = pos - prevPos - 1;
            const rawGapCost = SCORE_GAP_START + (gapLen - 1) * SCORE_GAP_EXTENSION;
            const fromConsec = consecutive > 1;
            const jumpVal = fromConsec ? SCORE_NEXT_WORD_JUMP_CONSECUTIVE : SCORE_NEXT_WORD_JUMP;
            const isJump = ws !== 0 && jumpWord >= 0 && W[prevPos] === jumpWord && jumpVal > rawGapCost;

            const parts: ScorePart[] = [{ label: 'SCORE_MATCH', value: SCORE_MATCH }];
            if (b > 0) {
                parts.push({ label: bName, value: b });
            }

            if (isJump) {
                const jumpLabel = fromConsec
                    ? 'SCORE_NEXT_WORD_JUMP_CONSECUTIVE'
                    : 'SCORE_NEXT_WORD_JUMP';
                parts.push({ label: jumpLabel, value: jumpVal });
            } else {
                const gapParts: ScorePart[] = [{ label: 'SCORE_GAP_START', value: SCORE_GAP_START }];
                if (gapLen > 1) {
                    gapParts.push({
                        label: `SCORE_GAP_EXTENSION ×${gapLen - 1}`,
                        value: (gapLen - 1) * SCORE_GAP_EXTENSION,
                    });
                }
                const rawGapSubtotal = gapParts.reduce((sum, p) => sum + p.value, 0);
                let gapSubtotal = rawGapSubtotal;
                if (replayed + rawGapSubtotal < 0) {
                    const clampDelta = -(replayed + rawGapSubtotal);
                    gapParts.push({ label: 'Smith-Waterman floor (0)', value: clampDelta });
                    gapSubtotal = -replayed;
                }
                replayed += gapSubtotal;
                steps.push({
                    kind: 'gap',
                    gapLen,
                    gapText: normalized.slice(prevPos + 1, pos),
                    parts: gapParts,
                    subtotal: gapSubtotal,
                });
            }

            const subtotal = parts.reduce((sum, p) => sum + p.value, 0);
            replayed += subtotal;
            steps.push({ kind: 'match', pos, char: ch, parts, subtotal });
            consecutive = 1;
            firstBonus = b;
            firstBonusLabel = bName;
        }
    }

    return {
        term,
        score: match.score,
        replayedScore: replayed,
        start: match.start,
        end: match.end,
        prevStart,
        prevEnd,
        steps,
    };
}

export function explainV2Score(item: FzfItem, normalizedQuery: string): V2ScoreBreakdown {
    const terms = BuildTerms(normalizedQuery);
    const charInfo = analyzeItemChars(item.runes);

    const termBreakdowns: TermBreakdown[] = [];
    let prevStart = -1;
    let prevEnd = -1;
    let rawTotal = 0;
    let queryLen = 0;

    for (const term of terms) {
        queryLen += term.length;
        const tb = explainTermMatch(item.normalized, item.runes, charInfo, term, prevStart, prevEnd);
        termBreakdowns.push(tb);
        rawTotal += tb.score;
        prevStart = tb.start;
        prevEnd = tb.end;
    }

    const scaledTotal = rawTotal * SCORE_SCALE;
    const unmatched = Math.max(0, item.normalized.length - queryLen);
    const lengthPenalty = unmatched > 0 ? -unmatched : 0;
    const finalScore = scaledTotal > unmatched ? scaledTotal - unmatched : 1;

    return {
        title: item.name,
        normalized: item.normalized,
        queryLen,
        rawTotal,
        scaledTotal,
        unmatched,
        lengthPenalty,
        finalScore,
        terms: termBreakdowns,
    };
}
