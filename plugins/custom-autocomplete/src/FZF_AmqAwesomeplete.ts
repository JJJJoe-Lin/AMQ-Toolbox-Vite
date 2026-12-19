import {
    Fzf,
    basicMatch,
} from 'fzf';
import type {
    FzfOptions,
    FzfResultItem,
    Selector,
} from 'fzf';

declare global {
    interface JQuery {
        perfectScrollbar(options?: { suppressScrollX?: boolean } | string): JQuery;
    }
}

export interface AwesompleteSuggestion {
    label: string;
    value: string;
}

declare var Awesomplete: (
    this: FzfAmqAwesompleteInstance,
    input: HTMLInputElement,
    o: FzfAmqAwesompleteOptions
) => void;

declare var Suggestion: new (data: [string, string]) => AwesompleteSuggestion;

export interface FzfItem {
    index: number;
    name: string;
    normalized: string;
    indexMap: number[] | null;
}

export interface FzfAmqAwesompleteOptions {
    list: string[];
    minChars?: number;
    maxItems?: number;
    autoFirst?: boolean;
    filter?: (text: string, input: string) => boolean;
    customFzf?: CustomFzf;
}

export interface FzfAmqAwesompleteInstance {
    input: HTMLInputElement;
    ul: HTMLUListElement;
    $ul: JQuery;
    status: HTMLElement;
    count: number;
    minChars: number;
    maxItems: number;
    index: number;
    autoFirst: boolean;
    searchId: number;
    currentSubList: unknown;
    o: FzfAmqAwesompleteOptions;
    customFzf: CustomFzf;
    currentQuery: string;
    suggestions: AwesompleteSuggestion[];
    once_disable_evaluate?: boolean;
    item: (text: string, item_id: number) => HTMLLIElement;
    open: () => void;
    close: (reason?: { reason: string }) => void;
    evaluate: () => void;
    replace?: (suggestion: AwesompleteSuggestion) => void;
}

const NORMALIZE_RULES = [
    { input: "ä@âàáạåā", output: "a" },
    { input: "ß", output: "b" },
    { input: "č", output: "c" },
    { input: "éêëèæē", output: "e" },
    { input: "í", output: "i" },
    { input: "ñ", output: "n" },
    { input: "ōóòöôøΦ", output: "o" },
    { input: "ūûúùüǖ", output: "u" },
    { input: "×", output: "x" },
    { input: "²", output: "2" },
    { input: "³", output: "3" },
    { input: "’", output: "'" },
    { input: "★☆·♥∽・〜†♪→␣", output: " " },
];

const RULE_MAP = new Map<string, string>();
for (const rule of NORMALIZE_RULES) {
    for (const c of rule.input) {
        RULE_MAP.set(c, rule.output);
    }
}

function NormalizeNameWithMap(name: string): { normalized: string; indexMap: number[] | null } {
    let normalized = "";
    const indexMap: number[] = [];
    let prevWasSpace = false;
    for (let i = 0; i < name.length; ++i) {
        const mapped = RULE_MAP.get(name[i]) ?? name[i];
        if (/\s/.test(mapped)) {
            if (prevWasSpace) {
                continue;
            }
            normalized += ' ';
            indexMap.push(i);
            prevWasSpace = true;
        } else {
            normalized += mapped;
            indexMap.push(i);
            prevWasSpace = false;
        }
    }
    return {
        normalized,
        indexMap: normalized.length === name.length ? null : indexMap,
    };
}

function NormalizeName(name: string): string {
    return NormalizeNameWithMap(name).normalized;
}

function EscapeHtml(str: string): string {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function HighlightName(name: string, positions: Set<number>): string {
    let label = "";
    let inMark = false;
    for (let j = 0; j < name.length; ++j) {
        const matched = positions.has(j);
        if (matched && !inMark) {
            label += "<mark>";
            inMark = true;
        } else if (!matched && inMark) {
            label += "</mark>";
            inMark = false;
        }
        label += EscapeHtml(name[j]);
    }
    if (inMark) {
        label += "</mark>";
    }
    return label;
}

function ToItemList<T>(fzf_entries: { item: T }[]): T[] {
    const items: T[] = [];
    for (const entry of fzf_entries) {
        items.push(entry.item);
    }
    return items;
}

function BuildTerms(input: string): string[] {
    input = input.trim();
    if (input.length === 0) {
        return [];
    }
    input = input.replace(/\\ /g, "\t");
    const terms = input.split(/ +/);
    for (let i = 0; i < terms.length; ++i) {
        terms[i] = terms[i].replace(/\t/g, " ");
    }
    return terms;
}

export class FinderResult {
    item: FzfItem;
    positions: Set<number>;
    start: number;
    end: number;
    matched: number;
    score: number;
    basic_score: number;
    touched: boolean;

    constructor(item: FzfItem) {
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
    merge(result: FzfResultItem<FzfItem>): void {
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

class Finder {
    items: FzfItem[];
    selector: Selector<FzfItem>;
    filter_opt: FzfOptions<FzfItem>;
    filter: Fzf<FzfItem[]>;

    constructor(items: FzfItem[]) {
        this.items = items;
        this.selector = (item) => item.normalized;
        this.filter_opt = {
            casing: "case-insensitive",
            selector: this.selector,
            sort: false,
        };
        this.filter = new Fzf(items, this.filter_opt);
    }
    filt(value: string): FzfResultItem<FzfItem>[] {
        return this.filter.find(value);
    }
}

export class CustomFzf {
    default_finder: Finder;
    finder_map: Map<string, Finder>;
    default_entries: FinderResult[];
    private _dirty: FinderResult[] = [];
    private _indexTimer: ReturnType<typeof setTimeout> | null = null;
    private _disposed = false;

    constructor(itemList: string[]) {
        const fzfList: FzfItem[] = [];
        for (const [idx, item] of itemList.entries()) {
            const { normalized, indexMap } = NormalizeNameWithMap(item);
            fzfList.push({ index: idx, name: item, normalized, indexMap });
        }
        this.default_finder = new Finder(fzfList);

        // initialize the fzf map to pre-filter list to search, staggered one letter per tick
        this.finder_map = new Map<string, Finder>();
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
            this.finder_map.set(a, new Finder(items));
            if (nextIdx < alphabet.length) {
                this._indexTimer = setTimeout(buildNext, 0);
            } else {
                this._indexTimer = null;
            }
        };
        this._indexTimer = setTimeout(buildNext, 0);
        this.default_entries = fzfList.map((item) => new FinderResult(item));
    }
    dispose(): void {
        this._disposed = true;
        if (this._indexTimer !== null) {
            clearTimeout(this._indexTimer);
            this._indexTimer = null;
        }
    }
    getFinder(input: string): Finder {
        // find suitable finder to search
        const lowerInput = input.toLowerCase();
        for (const [k, finder] of this.finder_map) {
            if (lowerInput.includes(k)) {
                return finder;
            }
        }
        return this.default_finder;
    }
    // Customized extended search. There are some features inside original
    // extended search that we would like to remove. Also, this helps further
    // customize.
    extendedFind(input: string, limit = 1000): FinderResult[] {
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
    find(value: string): FinderResult[] {
        const terms = BuildTerms(value);
        const entries = this.extendedFind(value);
        if (!entries || entries.length === 0) {
            return [];
        }

        // For single-term queries, extendedFind already scored with basicMatch on the exact term
        if (terms.length === 1) {
            for (const entry of entries) {
                entry.basic_score = entry.score;
            }
            return entries;
        }

        const itemList = ToItemList(entries);

        // add basic match score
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

        // sort by extended match score and basic match score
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

export function FzfAmqAwesomplete(
    this: FzfAmqAwesompleteInstance,
    input: HTMLInputElement,
    o: FzfAmqAwesompleteOptions,
    scrollable?: boolean
): void {
    console.log("AmqAwesomeplete init");
    o.autoFirst = true;

    o.filter = (text: string, input: string) => {
        const escaped = input.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return RegExp(escaped, "i").test(text);
    };
    Awesomplete.call(this, input, o);
    this.searchId = 0;
    this.currentSubList = null;
    this.o = o;

    this.customFzf = o.customFzf ?? new CustomFzf(this.o.list);

    this.currentQuery = "";
    this.$ul = $(this.ul);
    if (scrollable) {
        const $input = $(input);
        const $awesompleteList = $input.parent().find('ul');
        $awesompleteList.perfectScrollbar({
            suppressScrollX: true,
        });

        $input.on('awesomplete-open', () => {
            $awesompleteList.perfectScrollbar('update');
            $awesompleteList[0].scrollTop = 0;
        });
    }

    const create = function <K extends keyof HTMLElementTagNameMap>(
        tag: K,
        attrs: Record<string, string>
    ): HTMLElementTagNameMap[K] {
        const element = document.createElement(tag);
        for (const i in attrs) {
            const val = attrs[i];
            if (i in element) {
                (element as unknown as Record<string, unknown>)[i] = val;
            } else {
                element.setAttribute(i, val);
            }
        }
        return element;
    };

    this.item = function (this: FzfAmqAwesompleteInstance, text: string, item_id: number): HTMLLIElement {
        const html = text;
        const element = create("li", {
            innerHTML: html,
            "role": "option",
            "aria-selected": "false",
            "id": "awesomplete_list_" + this.count + "_item_" + item_id,
        });
        return element;
    };
}

export function FzfEvaluate(this: FzfAmqAwesompleteInstance): void {
    if (this.once_disable_evaluate) {
        this.once_disable_evaluate = false;
        return;
    }

    const me = this;
    const value = this.input.value;
    if (value.length < this.minChars) {
        this.close({ reason: "nomatches" });
        this.status.textContent = "No results found";
        return;
    }

    this.searchId++;
    $("#qpAnswerInputLoadingContainer").removeClass("hide");
    this.index = -1;
    // Populate list with options that match
    this.$ul.children('li').remove();

    const handlePassedSuggestions = (me: FzfAmqAwesompleteInstance): void => {
        this.suggestions = this.suggestions.slice(0, this.maxItems);
        for (let i = this.suggestions.length - 1; i >= 0; i--) {
            const suggestion = this.suggestions[i].label;
            me.ul.insertBefore(me.item(suggestion, i), me.ul.firstChild);
        }
        if (this.ul.children.length === 0) {
            this.status.textContent = "No results found";
            this.close({ reason: "nomatches" });
        } else {
            this.open();
            this.status.textContent = this.ul.children.length + " results found";
        }
        $("#qpAnswerInputLoadingContainer").addClass("hide");
    };

    // fzf search
    const normalizedValue = NormalizeName(value);
    const startTime = Date.now();
    const entries = this.customFzf.find(normalizedValue);
    const timeTaken = Date.now() - startTime;
    if (timeTaken > 100) {
        console.log("fzf search took long time:", timeTaken, "ms");
    }

    // fill the suggestions
    const fzf_suggestions: AwesompleteSuggestion[] = [];
    for (let i = 0; i < entries.length && i < this.maxItems; ++i) {
        const entry = entries[i];
        const name = entry.item.name;
        const label = HighlightName(name, entry.positions);
        let norm_score = entry.getNormScore(normalizedValue);
        norm_score = Math.min(1, norm_score);
        norm_score = Math.max(0, norm_score);
        const color_hue = 120 * (norm_score * norm_score);
        const html = '<span style="color:hsl(' + color_hue + ', 60%, 80%);">' + label + "</span>";
        const suggestion = new Suggestion([html, name]);
        fzf_suggestions.push(suggestion);
    }
    this.suggestions = fzf_suggestions;
    handlePassedSuggestions(me);
}
