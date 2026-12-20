import {
    BONUS_AFTER_PREV_END,
    BONUS_AFTER_PREV_START,
    BONUS_BOUNDARY_WHITE,
    BONUS_TARGET_START,
    SCORE_GAP_START,
    SCORE_MATCH,
    fuzzyMatchV2,
    makeSlab,
    normalizePatternRunes,
    strToRunes,
} from './fzf/algo';
import type { MatchResult, Slab } from './fzf/algo';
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

    constructor(item: FzfItem) {
        this.item = item;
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
        const orderBonus = (token_count - 1) * (BONUS_AFTER_PREV_START + BONUS_AFTER_PREV_END);
        return (
            (SCORE_MATCH * len +
                BONUS_BOUNDARY_WHITE * (len - 1) +
                BONUS_BOUNDARY_WHITE * (token_count + 1) +
                BONUS_TARGET_START +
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
    private readonly chunkCount: number;
    private readonly slab: Slab = makeSlab();
    private readonly _dirty: FinderResult[] = [];

    constructor(itemList: string[]) {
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
            entries[idx] = new FinderResult(item);
        }
        this.items = items;
        this.default_entries = entries;
        this.chunkCount = Math.ceil(items.length / CHUNK_SIZE);
    }

    dispose(): void {
        this.cache.clear();
    }

    private matchTermInChunk(
        chunkIdx: number,
        termKey: string,
        pattern: Int32Array,
        candidateMask: Uint32Array | null,
        saveToCache: boolean,
        usePrevPos: boolean,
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
                        prevEnd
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
                const match = fuzzyMatchV2(false, true, true, this.items[itemIdx].runes, pattern, true, this.slab);
                if (match.start >= 0) {
                    setBitmapBit(outMask, localIdx);
                    anyMatched = true;
                    this.recordMatch(itemIdx, match);
                }
            }
        }

        if (saveToCache) {
            this.cache.add(chunkIdx, termKey, new Uint32Array(outMask));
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

    /**
     * Multi-term fuzzy search using per-chunk bitmap caching (inspired by junegunn/fzf).
     * Every space-separated term must match; scores and highlight positions are merged.
     */
    extendedFind(input: string, limit = 1000): FinderResult[] {
        const terms = BuildTerms(input);
        if (terms.length === 0) {
            return [];
        }

        for (const entry of this._dirty) {
            entry.reset();
        }
        this._dirty.length = 0;

        const patterns = terms.map((t) => normalizePatternRunes(strToRunes(t), false, true));
        const cacheKeys = patterns.map((p) => String.fromCharCode(...p));

        const activeMask = createChunkBitmap();
        const nextMask = createChunkBitmap();
        const intersectMask = createChunkBitmap();

        for (let chunkIdx = 0; chunkIdx < this.chunkCount; chunkIdx++) {
            const term0 = cacheKeys[0];
            const exact0 = this.cache.lookup(chunkIdx, term0);
            const candidate0 = exact0 ?? this.cache.search(chunkIdx, term0) ?? null;
            if (candidate0 !== null && isBitmapEmpty(candidate0)) {
                if (exact0 === undefined) {
                    this.cache.add(chunkIdx, term0, createChunkBitmap());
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
                activeMask
            );
            if (!matched0) {
                continue;
            }

            for (let t = 1; t < cacheKeys.length; t++) {
                const termKey = cacheKeys[t];
                const cachedMask = this.cache.lookup(chunkIdx, termKey) ?? this.cache.search(chunkIdx, termKey);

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
        for (const entry of filtered_entries) {
            const scaled = entry.score * SCORE_SCALE;
            const unmatched = entry.item.normalized.length - queryLen;
            const penalty = unmatched > 0 ? unmatched : 0;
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
        return filtered_entries.slice(0, limit);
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
