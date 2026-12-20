import { NormalizeName } from './fzf/common';
import type { IFzfMatcher } from './fzf/common';
import { CustomFzfV2 } from './fzf_v2';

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

export interface FzfAmqAwesompleteOptions {
    list: string[];
    minChars?: number;
    maxItems?: number;
    autoFirst?: boolean;
    filter?: (text: string, input: string) => boolean;
    customFzf?: IFzfMatcher;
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
    customFzf: IFzfMatcher;
    currentQuery: string;
    suggestions: AwesompleteSuggestion[];
    once_disable_evaluate?: boolean;
    _onAwesompleteOpen?: () => void;
    item: (text: string, item_id: number) => HTMLLIElement;
    open: () => void;
    close: (reason?: { reason: string }) => void;
    evaluate: () => void;
    destroy?: () => void;
    replace?: (suggestion: AwesompleteSuggestion) => void;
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

    this.customFzf = o.customFzf ?? new CustomFzfV2(this.o.list);

    this.currentQuery = "";
    this.$ul = $(this.ul);
    if (scrollable) {
        const $input = $(input);
        const $awesompleteList = $input.parent().find('ul');
        $awesompleteList.perfectScrollbar({
            suppressScrollX: true,
        });

        const onOpen = () => {
            $awesompleteList.perfectScrollbar('update');
            $awesompleteList[0].scrollTop = 0;
        };
        this._onAwesompleteOpen = onOpen;
        $input.on('awesomplete-open', onOpen);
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

export function cleanupFzfAwesompleteListeners(instance: FzfAmqAwesompleteInstance): void {
    if (instance._onAwesompleteOpen) {
        $(instance.input).off('awesomplete-open', instance._onAwesompleteOpen);
        instance._onAwesompleteOpen = undefined;
    }
}
