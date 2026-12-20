import {
    Fzf,
    basicMatch,
} from 'fzf';
import type {
    FzfOptions,
    FzfResultItem,
    Selector,
} from 'fzf';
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
export type { FzfItemBase as FzfItem, FzfMatchEntry, IFzfMatcher };

function ToItemList<T>(fzf_entries: { item: T }[]): T[] {
    const items: T[] = [];
    for (const entry of fzf_entries) {
        items.push(entry.item);
    }
    return items;
}

class LegacyFinderResult implements FzfMatchEntry {
    item: FzfItemBase;
    positions: Set<number>;
    start: number;
    end: number;
    matched: number;
    score: number;
    basic_score: number;
    touched: boolean;

    constructor(item: FzfItemBase) {
        this.item = item;
        this.positions = new Set<number>();
        this.start = item.name.length;
        this.end = 0;
        this.matched = 0;
        this.score = 0;
        this.basic_score = 0;
        this.touched = false;
    }
    reset(): void {
        this.positions.clear();
        this.start = this.item.name.length;
        this.end = 0;
        this.matched = 0;
        this.score = 0;
        this.basic_score = 0;
        this.touched = false;
    }
    merge(result: FzfResultItem<FzfItemBase>): void {
        const indexMap = this.item.indexMap;
        for (const pos of result.positions) {
            this.positions.add(indexMap ? (indexMap[pos] ?? pos) : pos);
        }
        this.start = this.start < result.start ? this.start : result.start;
        this.end = this.end > result.end ? this.end : result.end;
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
        const score_match = 16;
        const bonus_first = 8;
        const bonus_consecutive = 8;
        const len = concat_value.length;
        return score_match * len + bonus_consecutive * (len - 1) + bonus_first * (token_count + 1);
    }
    #badScore(terms: string[]): number {
        const concat_value = terms.join('');
        const score_match = 16;
        const score_gap_start = -3;
        const len = concat_value.length;
        return score_match * len + score_gap_start * (len - 1);
    }
    #normScore(value: string, score: number): number {
        const terms = BuildTerms(value);
        const good_score = this.#goodScore(terms);
        const bad_score = this.#badScore(terms);
        return (score - bad_score) / (good_score - bad_score);
    }
}

class LegacyFinder {
    items: FzfItemBase[];
    selector: Selector<FzfItemBase>;
    filter_opt: FzfOptions<FzfItemBase>;
    filter: Fzf<FzfItemBase[]>;

    constructor(items: FzfItemBase[]) {
        this.items = items;
        this.selector = (item) => item.normalized;
        this.filter_opt = {
            casing: "case-insensitive",
            selector: this.selector,
            sort: false,
        };
        this.filter = new Fzf(items, this.filter_opt);
    }
    filt(value: string): FzfResultItem<FzfItemBase>[] {
        return this.filter.find(value);
    }
}

export class CustomFzf implements IFzfMatcher {
    default_finder: LegacyFinder;
    finder_map: Map<string, LegacyFinder>;
    default_entries: LegacyFinderResult[];
    private _dirty: LegacyFinderResult[] = [];
    private _indexTimer: ReturnType<typeof setTimeout> | null = null;
    private _disposed = false;

    constructor(itemList: string[]) {
        const fzfList: FzfItemBase[] = [];
        for (const [idx, item] of itemList.entries()) {
            const { normalized, indexMap } = NormalizeNameWithMap(item);
            fzfList.push({ index: idx, name: item, normalized, indexMap });
        }
        this.default_finder = new LegacyFinder(fzfList);

        // initialize the fzf map to pre-filter list to search, staggered one letter per tick
        this.finder_map = new Map<string, LegacyFinder>();
        // alphabet sorted by occurrence frequency.
        const alphabet = [...'qxzjvwfpbycldgkmhutrsnoiea'];
        let nextIdx = 0;
        const buildNext = (): void => {
            if (this._disposed || nextIdx >= alphabet.length) {
                this._indexTimer = null;
                return;
            }
            const a = alphabet[nextIdx++];
            const entries = this.default_finder.filt(a);
            const items = ToItemList(entries);
            this.finder_map.set(a, new LegacyFinder(items));
            if (nextIdx < alphabet.length) {
                this._indexTimer = setTimeout(buildNext, 0);
            } else {
                this._indexTimer = null;
            }
        };
        this._indexTimer = setTimeout(buildNext, 0);
        this.default_entries = fzfList.map((item) => new LegacyFinderResult(item));
    }
    dispose(): void {
        this._disposed = true;
        if (this._indexTimer !== null) {
            clearTimeout(this._indexTimer);
            this._indexTimer = null;
        }
    }
    getFinder(input: string): LegacyFinder {
        const lowerInput = input.toLowerCase();
        for (const [k, finder] of this.finder_map) {
            if (lowerInput.includes(k)) {
                return finder;
            }
        }
        return this.default_finder;
    }
    extendedFind(input: string, limit = 1000): LegacyFinderResult[] {
        const finder = this.getFinder(input);
        const terms = BuildTerms(input);
        if (terms.length == 0) {
            return [];
        }
        const entries = this.default_entries;
        for (const entry of this._dirty) {
            entry.reset();
        }
        this._dirty.length = 0;

        for (const term of terms) {
            const term_entries = finder.filt(term);
            for (const entry of term_entries) {
                const target = entries[entry.item.index];
                if (!target.touched) {
                    target.touched = true;
                    this._dirty.push(target);
                }
                target.merge(entry);
            }
        }
        const filtered_entries = this._dirty.filter((e) => e.matched == terms.length);
        filtered_entries.sort((a, b) => {
            if (a.score != b.score) {
                return b.score - a.score;
            }
            if (a.item.normalized.length != b.item.normalized.length) {
                return a.item.normalized.length - b.item.normalized.length;
            }
            return a.start - b.start;
        });
        return filtered_entries.slice(0, limit);
    }
    find(value: string): LegacyFinderResult[] {
        const terms = BuildTerms(value);
        const entries = this.extendedFind(value);
        if (!entries || entries.length === 0) {
            return [];
        }

        if (terms.length === 1) {
            for (const entry of entries) {
                entry.basic_score = entry.score;
            }
            return entries;
        }

        const itemList = ToItemList(entries);

        const basic_fzf = new Fzf(itemList, {
            casing: "case-insensitive",
            selector: (item) => item.normalized,
            match: basicMatch,
            sort: false,
        });
        const concat_value = terms.join('');
        const basic_entries = basic_fzf.find(concat_value);

        let e = 0, b = 0;
        for (; e < entries.length && b < basic_entries.length; ++e) {
            const entry = entries[e];
            const basic_entry = basic_entries[b];
            if (entry.item.name == basic_entry.item.name) {
                entry.basic_score = basic_entry.score;
                b += 1;
            } else {
                entry.basic_score = 0;
            }
        }
        if (b != basic_entries.length) {
            console.log("unmatched basic entries item");
        }

        entries.sort((a, b) => {
            if (a.score != b.score) {
                return b.score - a.score;
            }
            if (a.basic_score != b.basic_score) {
                return b.basic_score - a.basic_score;
            }
            if (a.item.normalized.length != b.item.normalized.length) {
                return a.item.normalized.length - b.item.normalized.length;
            }
            return a.start - b.start;
        });
        return entries;
    }
}
