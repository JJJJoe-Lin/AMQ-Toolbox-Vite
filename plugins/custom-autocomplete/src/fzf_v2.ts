import {
    BONUS_BOUNDARY_WHITE,
    DEFAULT_ALGO_SCORING,
    SCORE_GAP_START,
    SCORE_MATCH,
    fuzzyMatchV2,
    makeSlab,
    normalizePatternRunes,
    strToRunes,
} from './fzf/algo';
import type { AlgoScoringConfig, MatchResult, Slab } from './fzf/algo';
import {
    CHUNK_SIZE,
    CHUNK_WORDS,
    ChunkCache,
    createChunkBitmap,
    isBitmapEmpty,
    setBitmapBit,
} from './fzf/cache';
import {
    BuildTerms,
    NormalizeName,
    NormalizeNameWithMap,
} from './fzf/common';
import type {
    FzfItemBase,
    FzfMatchEntry,
    IFzfMatcher,
} from './fzf/common';

export { BuildTerms, NormalizeName, NormalizeNameWithMap };
export type { FzfMatchEntry, IFzfMatcher };

export const SCORE_SCALE = 10;
export const SCORE_UNMATCHED_CHAR = -0.2;
export const MIN_TERM_LEN_FOR_SKIP = 5;
export const LAZY_SKIP_NORM_THRESHOLD = 0.5;

export interface FzfV2ScoringConfig extends AlgoScoringConfig {
    scoreUnmatchedChar: number;
    minTermLenForSkip: number;
    lazySkipNormThreshold: number;
}

export const DEFAULT_V2_SCORING: FzfV2ScoringConfig = {
    ...DEFAULT_ALGO_SCORING,
    scoreUnmatchedChar: SCORE_UNMATCHED_CHAR,
    minTermLenForSkip: MIN_TERM_LEN_FOR_SKIP,
    lazySkipNormThreshold: LAZY_SKIP_NORM_THRESHOLD,
};

export function maxSkipsForTerm(termLen: number, minLen = MIN_TERM_LEN_FOR_SKIP): number {
    return termLen >= minLen ? 1 : 0;
}

export interface FzfItem extends FzfItemBase {
    runes: Int32Array;
}

export class FinderResult implements FzfMatchEntry {
    item: FzfItem;
    positions: Set<number>;
    start: number;
    end: number;
    lastStart: number;
    lastEnd: number;
    matched: number;
    score: number;
    basic_score: number;
    touched: boolean;
    private readonly scoring: FzfV2ScoringConfig;

    constructor(item: FzfItem, scoring: FzfV2ScoringConfig = DEFAULT_V2_SCORING) {
        this.item = item;
        this.scoring = scoring;
        this.positions = new Set<number>();
        this.start = item.name.length;
        this.end = 0;
        this.lastStart = -1;
        this.lastEnd = -1;
        this.matched = 0;
        this.score = 0;
        this.basic_score = 0;
        this.touched = false;
    }
    reset(): void {
        this.positions.clear();
        this.start = this.item.name.length;
        this.end = 0;
        this.lastStart = -1;
        this.lastEnd = -1;
        this.matched = 0;
        this.score = 0;
        this.basic_score = 0;
        this.touched = false;
    }
    merge(result: MatchResult): void {
        const indexMap = this.item.indexMap;
        if (result.positions !== null) {
            for (const pos of result.positions) {
                this.positions.add(indexMap ? (indexMap[pos] ?? pos) : pos);
            }
        }
        this.start = this.start < result.start ? this.start : result.start;
        this.end = this.end > result.end ? this.end : result.end;
        this.lastStart = result.start;
        this.lastEnd = result.end;
        this.score += result.score;
        if (result.score > 0) {
            this.matched += 1;
        }
    }
    getNormScore(value: string): number {
        return this.#normScore(value, this.score);
    }
    #goodScore(terms: string[]): number {
        const concat_value = terms.join('');
        const token_count = terms.length;
        const len = concat_value.length;
        const orderBonus = (token_count - 1) * (this.scoring.bonusAfterPrevStart + this.scoring.bonusAfterPrevEnd);
        return (
            (SCORE_MATCH * len +
                BONUS_BOUNDARY_WHITE * (len - 1) +
                BONUS_BOUNDARY_WHITE * (token_count + 1) +
                this.scoring.bonusTargetStart +
                orderBonus) *
            SCORE_SCALE
        );
    }
    #badScore(terms: string[]): number {
        const concat_value = terms.join('');
        const len = concat_value.length;
        return (SCORE_MATCH * len + SCORE_GAP_START * (len - 1)) * SCORE_SCALE;
    }
    #normScore(value: string, score: number): number {
        const terms = BuildTerms(value);
        const good_score = this.#goodScore(terms);
        const bad_score = this.#badScore(terms);
        return (score - bad_score) / (good_score - bad_score);
    }
}

export class CustomFzfV2 implements IFzfMatcher {
    readonly items: FzfItem[];
    readonly default_entries: FinderResult[];
    readonly cache = new ChunkCache();
    readonly skipCache = new ChunkCache();
    readonly scoring: FzfV2ScoringConfig;
    lastUsedSkipFallback = false;
    private readonly chunkCount: number;
    private readonly slab: Slab = makeSlab();
    private readonly _dirty: FinderResult[] = [];

    constructor(itemList: string[], scoring?: Partial<FzfV2ScoringConfig>) {
        this.scoring = { ...DEFAULT_V2_SCORING, ...scoring };
        const items: FzfItem[] = new Array(itemList.length);
        const entries: FinderResult[] = new Array(itemList.length);
        for (let idx = 0; idx < itemList.length; idx++) {
            const name = itemList[idx];
            const { normalized, indexMap } = NormalizeNameWithMap(name);
            const item: FzfItem = {
                index: idx,
                name,
                normalized,
                indexMap,
                runes: strToRunes(normalized),
            };
            items[idx] = item;
            entries[idx] = new FinderResult(item, this.scoring);
        }
        this.items = items;
        this.default_entries = entries;
        this.chunkCount = Math.ceil(items.length / CHUNK_SIZE);
    }

    setScoringConfig(update: Partial<FzfV2ScoringConfig>): void {
        const prevMinLen = this.scoring.minTermLenForSkip;
        Object.assign(this.scoring, update);
        if (this.scoring.minTermLenForSkip !== prevMinLen) {
            this.skipCache.clear();
        }
    }

    dispose(): void {
        this.cache.clear();
        this.skipCache.clear();
    }

    clearCache(): void {
        this.cache.clear();
        this.skipCache.clear();
    }

    private matchTermInChunk(
        chunkIdx: number,
        termKey: string,
        pattern: Int32Array,
        candidateMask: Uint32Array | null,
        saveToCache: boolean,
        usePrevPos: boolean,
        maxSkips: number,
        targetCache: ChunkCache,
        outMask: Uint32Array
    ): boolean {
        outMask[0] = 0;
        outMask[1] = 0;
        outMask[2] = 0;
        outMask[3] = 0;

        const base = chunkIdx * CHUNK_SIZE;
        const chunkLen = Math.min(CHUNK_SIZE, this.items.length - base);
        let anyMatched = false;

        if (candidateMask !== null) {
            for (let w = 0; w < CHUNK_WORDS; w++) {
                let word = candidateMask[w];
                while (word !== 0) {
                    const lowBit = word & -word;
                    const bit = 31 - Math.clz32(lowBit);
                    const localIdx = (w << 5) | bit;
                    word ^= lowBit;
                    if (localIdx >= chunkLen) {
                        continue;
                    }
                    const itemIdx = base + localIdx;
                    let prevStart = -1;
                    let prevEnd = -1;
                    if (usePrevPos) {
                        const prev = this.default_entries[itemIdx];
                        prevStart = prev.lastStart;
                        prevEnd = prev.lastEnd;
                    }
                    const match = fuzzyMatchV2(
                        false,
                        true,
                        true,
                        this.items[itemIdx].runes,
                        pattern,
                        true,
                        this.slab,
                        prevStart,
                        prevEnd,
                        maxSkips,
                        this.scoring
                    );
                    if (match.start >= 0) {
                        setBitmapBit(outMask, localIdx);
                        anyMatched = true;
                        this.recordMatch(itemIdx, match);
                    }
                }
            }
        } else {
            for (let localIdx = 0; localIdx < chunkLen; localIdx++) {
                const itemIdx = base + localIdx;
                const match = fuzzyMatchV2(
                    false,
                    true,
                    true,
                    this.items[itemIdx].runes,
                    pattern,
                    true,
                    this.slab,
                    -1,
                    -1,
                    maxSkips,
                    this.scoring
                );
                if (match.start >= 0) {
                    setBitmapBit(outMask, localIdx);
                    anyMatched = true;
                    this.recordMatch(itemIdx, match);
                }
            }
        }

        if (saveToCache) {
            targetCache.add(chunkIdx, termKey, new Uint32Array(outMask));
        }
        return anyMatched;
    }

    private recordMatch(itemIdx: number, match: MatchResult): void {
        const target = this.default_entries[itemIdx];
        if (!target.touched) {
            target.touched = true;
            this._dirty.push(target);
        }
        target.merge(match);
    }

    private runSearchPass(
        terms: string[],
        patterns: Int32Array[],
        cacheKeys: string[],
        useSkips: boolean
    ): FinderResult[] {
        for (const entry of this._dirty) {
            entry.reset();
        }
        this._dirty.length = 0;

        const activeMask = createChunkBitmap();
        const nextMask = createChunkBitmap();
        const intersectMask = createChunkBitmap();

        for (let chunkIdx = 0; chunkIdx < this.chunkCount; chunkIdx++) {
            const term0 = cacheKeys[0];
            const skips0 = useSkips ? maxSkipsForTerm(patterns[0].length, this.scoring.minTermLenForSkip) : 0;
            const cache0 = skips0 > 0 ? this.skipCache : this.cache;
            const exact0 = cache0.lookup(chunkIdx, term0);
            const candidate0 = exact0 ?? cache0.search(chunkIdx, term0) ?? null;
            if (candidate0 !== null && isBitmapEmpty(candidate0)) {
                if (exact0 === undefined) {
                    cache0.add(chunkIdx, term0, createChunkBitmap());
                }
                continue;
            }

            const matched0 = this.matchTermInChunk(
                chunkIdx,
                term0,
                patterns[0],
                candidate0,
                exact0 === undefined,
                false,
                skips0,
                cache0,
                activeMask
            );
            if (!matched0) {
                continue;
            }

            for (let t = 1; t < cacheKeys.length; t++) {
                const termKey = cacheKeys[t];
                const skipsT = useSkips ? maxSkipsForTerm(patterns[t].length, this.scoring.minTermLenForSkip) : 0;
                const cacheT = skipsT > 0 ? this.skipCache : this.cache;
                const cachedMask = cacheT.lookup(chunkIdx, termKey) ?? cacheT.search(chunkIdx, termKey);

                let maskToUse = activeMask;
                if (cachedMask !== undefined) {
                    intersectMask[0] = activeMask[0] & cachedMask[0];
                    intersectMask[1] = activeMask[1] & cachedMask[1];
                    intersectMask[2] = activeMask[2] & cachedMask[2];
                    intersectMask[3] = activeMask[3] & cachedMask[3];
                    if (isBitmapEmpty(intersectMask)) {
                        break;
                    }
                    maskToUse = intersectMask;
                }

                const matchedT = this.matchTermInChunk(
                    chunkIdx,
                    termKey,
                    patterns[t],
                    maskToUse,
                    false,
                    true,
                    skipsT,
                    cacheT,
                    nextMask
                );
                if (!matchedT) {
                    break;
                }
                activeMask[0] = nextMask[0];
                activeMask[1] = nextMask[1];
                activeMask[2] = nextMask[2];
                activeMask[3] = nextMask[3];
            }
        }

        const filtered_entries = this._dirty.filter((e) => e.matched === terms.length);
        let queryLen = 0;
        for (const term of terms) {
            queryLen += term.length;
        }
        const penaltyFactor = -this.scoring.scoreUnmatchedChar * SCORE_SCALE;
        for (const entry of filtered_entries) {
            const scaled = entry.score * SCORE_SCALE;
            const unmatched = entry.item.normalized.length - queryLen;
            const penalty = unmatched > 0 && penaltyFactor > 0 ? Math.round(unmatched * penaltyFactor) : 0;
            entry.score = scaled > penalty ? scaled - penalty : 1;
        }
        filtered_entries.sort((a, b) => {
            if (a.score !== b.score) {
                return b.score - a.score;
            }
            if (a.item.normalized.length !== b.item.normalized.length) {
                return a.item.normalized.length - b.item.normalized.length;
            }
            return a.start - b.start;
        });
        return filtered_entries;
    }

    /**
     * Multi-term fuzzy search using per-chunk bitmap caching (inspired by junegunn/fzf).
     * Runs a fast 0-skip pass first, and lazily falls back to 1-skip typo tolerance only when
     * no exact match exists or the top exact match's normalized score is below LAZY_SKIP_NORM_THRESHOLD.
     */
    extendedFind(input: string, limit = 1000): FinderResult[] {
        this.lastUsedSkipFallback = false;
        const terms = BuildTerms(input);
        if (terms.length === 0) {
            return [];
        }

        const patterns = terms.map((t) => normalizePatternRunes(strToRunes(t), false, true));
        const cacheKeys = patterns.map((p) => String.fromCharCode(...p));

        const exactEntries = this.runSearchPass(terms, patterns, cacheKeys, false);

        let hasSkipEligibleTerm = false;
        for (const p of patterns) {
            if (maxSkipsForTerm(p.length, this.scoring.minTermLenForSkip) > 0) {
                hasSkipEligibleTerm = true;
                break;
            }
        }

        if (
            hasSkipEligibleTerm &&
            (exactEntries.length === 0 ||
                exactEntries[0].getNormScore(input) < this.scoring.lazySkipNormThreshold)
        ) {
            this.lastUsedSkipFallback = true;
            const skipEntries = this.runSearchPass(terms, patterns, cacheKeys, true);
            return skipEntries.slice(0, limit);
        }

        return exactEntries.slice(0, limit);
    }

    /**
     * Full search: runs multi-term matching with positional order bonuses applied
     * directly inside fuzzyMatchV2 (no secondary concatenated pass required).
     */
    find(value: string): FinderResult[] {
        const entries = this.extendedFind(value);
        for (const entry of entries) {
            entry.basic_score = entry.score;
        }
        return entries;
    }
}
