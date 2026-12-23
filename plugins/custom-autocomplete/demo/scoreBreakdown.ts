import {
    BONUS_BOUNDARY,
    BONUS_CONSECUTIVE,
    BONUS_FIRST_CHAR_MULTIPLIER,
    CHAR_DELIMITER,
    CHAR_LOWER,
    CHAR_NON_WORD,
    CHAR_NUMBER,
    CHAR_UPPER,
    CHAR_WHITE,
    SCORE_GAP_EXTENSION,
    SCORE_GAP_START,
    SCORE_MATCH,
    bonusFor,
    charClassOf,
    fuzzyMatchV2,
    makeSlab,
    normalizePatternRunes,
    strToRunes,
} from '../src/fzf/algo';
import { BuildTerms } from '../src/fzf/common';
import type { FzfItem, FzfV2ScoringConfig } from '../src/fzf_v2';
import { DEFAULT_V2_SCORING, SCORE_SCALE, maxSkipsForTerm } from '../src/fzf_v2';

export interface ScorePart {
    label: string;
    value: number;
}

export interface BreakdownStep {
    kind: 'match' | 'gap' | 'skip';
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
    skippedCount: number;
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
    prevEnd: number,
    allowSkip: boolean,
    scoring: FzfV2ScoringConfig
): TermBreakdown {
    const pattern = normalizePatternRunes(strToRunes(term), false, true);
    const maxSkips = allowSkip ? maxSkipsForTerm(pattern.length, scoring.minTermLenForSkip) : 0;
    const match = fuzzyMatchV2(
        false,
        true,
        true,
        runes,
        pattern,
        true,
        breakdownSlab,
        prevStart,
        prevEnd,
        maxSkips,
        scoring
    );
    const posList = match.positions ? [...match.positions].sort((a, b) => a - b) : [];
    const skippedSet = new Set<number>(match.skipped ?? []);
    const { B, BLabel, W, WS } = charInfo;

    const steps: BreakdownStep[] = [];
    let replayed = 0;
    let consecutive = 0;
    let firstBonus = 0;
    let firstBonusLabel = '';
    let matchIdx = 0;
    let prevMatchedPos = -1;
    let skippedBeforeNext = false;
    let lastWasJump = false;

    for (let pIdx = 0; pIdx < term.length; pIdx++) {
        if (skippedSet.has(pIdx)) {
            const skipCh = term[pIdx] ?? '';
            replayed += scoring.scoreExtraChar;
            steps.push({
                kind: 'skip',
                pos: pIdx,
                char: skipCh,
                parts: [{ label: 'SCORE_EXTRA_CHAR', value: scoring.scoreExtraChar }],
                subtotal: scoring.scoreExtraChar,
            });
            consecutive = 0;
            firstBonus = 0;
            firstBonusLabel = '';
            skippedBeforeNext = true;
            lastWasJump = false;
            continue;
        }

        if (matchIdx >= posList.length) {
            break;
        }

        const pos = posList[matchIdx];
        const ch = normalized[pos] ?? '';
        const b = B[pos];
        const bName = BLabel[pos];

        if (matchIdx === 0) {
            const parts: ScorePart[] = [{ label: 'SCORE_MATCH', value: SCORE_MATCH }];
            if (b > 0) {
                parts.push({
                    label: `${bName} ×${BONUS_FIRST_CHAR_MULTIPLIER}`,
                    value: b * BONUS_FIRST_CHAR_MULTIPLIER,
                });
            }
            if (pos === 0 && scoring.bonusTargetStart !== 0) {
                parts.push({ label: 'BONUS_TARGET_START', value: scoring.bonusTargetStart });
            }
            if (prevStart >= 0 && pos > prevStart && scoring.bonusAfterPrevStart !== 0) {
                parts.push({ label: 'BONUS_AFTER_PREV_START', value: scoring.bonusAfterPrevStart });
            }
            if (prevEnd >= 0 && pos >= prevEnd && scoring.bonusAfterPrevEnd !== 0) {
                parts.push({ label: 'BONUS_AFTER_PREV_END', value: scoring.bonusAfterPrevEnd });
            }
            const subtotal = parts.reduce((sum, p) => sum + p.value, 0);
            replayed += subtotal;
            steps.push({ kind: 'match', pos, char: ch, parts, subtotal });
            consecutive = 1;
            firstBonus = b;
            firstBonusLabel = bName;
            prevMatchedPos = pos;
            matchIdx++;
            skippedBeforeNext = false;
            lastWasJump = false;
            continue;
        }

        if (pos === prevMatchedPos + 1) {
            const parts: ScorePart[] = [{ label: 'SCORE_MATCH', value: SCORE_MATCH }];
            consecutive += 1;
            let effBonus = b;
            let effLabel = bName;

            if (skippedBeforeNext) {
                // Immediately after a skipped query char, consecutive resets to 1 (no firstBonus propagation)
                consecutive = 1;
                firstBonus = b;
                firstBonusLabel = bName;
            } else if (b >= BONUS_BOUNDARY && b > firstBonus) {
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
            if (lastWasJump && WS[pos] === 0 && scoring.scoreConsecutiveAfterJump !== 0) {
                parts.push({ label: 'SCORE_CONSECUTIVE_AFTER_JUMP', value: scoring.scoreConsecutiveAfterJump });
            }
            const subtotal = parts.reduce((sum, p) => sum + p.value, 0);
            replayed += subtotal;
            steps.push({ kind: 'match', pos, char: ch, parts, subtotal });
            lastWasJump = false;
        } else {
            const ws = WS[pos];
            const w = W[pos];
            const jumpWord = ws === 1 ? w - 1 : w;
            const gapLen = pos - prevMatchedPos - 1;
            const rawGapCost = SCORE_GAP_START + (gapLen - 1) * SCORE_GAP_EXTENSION;
            const fromConsec = consecutive > 1;
            const extraConsec = consecutive > 2 ? consecutive - 2 : 0;
            const jumpVal = fromConsec
                ? scoring.scoreNextWordJumpConsecutive + extraConsec * scoring.scoreNextWordJumpConsecutiveExt
                : scoring.scoreNextWordJump;
            const isJump = ws !== 0 && jumpWord >= 0 && W[prevMatchedPos] === jumpWord && jumpVal > rawGapCost;

            const parts: ScorePart[] = [{ label: 'SCORE_MATCH', value: SCORE_MATCH }];
            if (b > 0) {
                parts.push({ label: bName, value: b });
            }

            if (isJump) {
                if (fromConsec) {
                    if (scoring.scoreNextWordJumpConsecutive !== 0) {
                        parts.push({
                            label: 'SCORE_NEXT_WORD_JUMP_CONSECUTIVE',
                            value: scoring.scoreNextWordJumpConsecutive,
                        });
                    }
                    if (extraConsec > 0 && scoring.scoreNextWordJumpConsecutiveExt !== 0) {
                        parts.push({
                            label: `SCORE_NEXT_WORD_JUMP_CONSECUTIVE_EXT ×${extraConsec}`,
                            value: extraConsec * scoring.scoreNextWordJumpConsecutiveExt,
                        });
                    }
                } else if (scoring.scoreNextWordJump !== 0) {
                    parts.push({ label: 'SCORE_NEXT_WORD_JUMP', value: scoring.scoreNextWordJump });
                } else {
                    parts.push({ label: 'SCORE_NEXT_WORD_JUMP', value: 0 });
                }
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
                    gapText: normalized.slice(prevMatchedPos + 1, pos),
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
            lastWasJump = isJump;
        }

        prevMatchedPos = pos;
        matchIdx++;
        skippedBeforeNext = false;
    }

    return {
        term,
        score: match.score,
        replayedScore: replayed,
        start: match.start,
        end: match.end,
        prevStart,
        prevEnd,
        skippedCount: skippedSet.size,
        steps,
    };
}

export function explainV2Score(
    item: FzfItem,
    normalizedQuery: string,
    allowSkip = true,
    scoring: FzfV2ScoringConfig = DEFAULT_V2_SCORING
): V2ScoreBreakdown {
    const terms = BuildTerms(normalizedQuery);
    const charInfo = analyzeItemChars(item.runes);

    const termBreakdowns: TermBreakdown[] = [];
    let prevStart = -1;
    let prevEnd = -1;
    let rawTotal = 0;
    let queryLen = 0;

    for (const term of terms) {
        queryLen += term.length;
        const tb = explainTermMatch(item.normalized, item.runes, charInfo, term, prevStart, prevEnd, allowSkip, scoring);
        termBreakdowns.push(tb);
        rawTotal += tb.score;
        prevStart = tb.start;
        prevEnd = tb.end;
    }

    const scaledTotal = rawTotal * SCORE_SCALE;
    const unmatched = Math.max(0, item.normalized.length - queryLen);
    const penaltyFactor = -scoring.scoreUnmatchedChar * SCORE_SCALE;
    const penaltyAbs = unmatched > 0 && penaltyFactor > 0 ? Math.round(unmatched * penaltyFactor) : 0;
    const lengthPenalty = -penaltyAbs;
    const finalScore = scaledTotal > penaltyAbs ? scaledTotal - penaltyAbs : 1;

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
