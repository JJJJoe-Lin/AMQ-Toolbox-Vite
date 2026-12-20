import { CustomFzf } from '../src/fzf';
import { CustomFzfV2, SCORE_SCALE } from '../src/fzf_v2';
import type { FinderResult } from '../src/fzf_v2';
import { NormalizeName } from '../src/fzf/common';
import type { FzfMatchEntry } from '../src/fzf/common';
import { explainV2Score } from './scoreBreakdown';
import type { V2ScoreBreakdown } from './scoreBreakdown';

const DEFAULT_DATA_URL = './data/amq-anime-list.json';
const V1_INDEX_TARGET = 26;

const datasetStatusEl = document.getElementById('dataset-status') as HTMLSpanElement;
const fileInputEl = document.getElementById('file-input') as HTMLInputElement;
const rebuildBtn = document.getElementById('rebuild-btn') as HTMLButtonElement;
const clearCacheBtn = document.getElementById('clear-cache-btn') as HTMLButtonElement;
const searchInputEl = document.getElementById('search-input') as HTMLInputElement;
const clearInputBtn = document.getElementById('clear-input-btn') as HTMLButtonElement;
const maxItemsEl = document.getElementById('max-items') as HTMLSelectElement;
const normalizedQueryEl = document.getElementById('normalized-query') as HTMLSpanElement;
const diffSummaryEl = document.getElementById('diff-summary') as HTMLSpanElement;

const v1InitEl = document.getElementById('v1-init') as HTMLSpanElement;
const v1TimeEl = document.getElementById('v1-time') as HTMLSpanElement;
const v1CountEl = document.getElementById('v1-count') as HTMLSpanElement;
const v1ExtraEl = document.getElementById('v1-extra') as HTMLSpanElement;
const v1ResultsEl = document.getElementById('v1-results') as HTMLUListElement;

const v2InitEl = document.getElementById('v2-init') as HTMLSpanElement;
const v2TimeEl = document.getElementById('v2-time') as HTMLSpanElement;
const v2CountEl = document.getElementById('v2-count') as HTMLSpanElement;
const v2ExtraEl = document.getElementById('v2-extra') as HTMLSpanElement;
const v2ResultsEl = document.getElementById('v2-results') as HTMLUListElement;
const popoverEl = document.getElementById('score-popover') as HTMLDivElement;

let animeList: string[] = [];
let fzfV1: CustomFzf | null = null;
let fzfV2: CustomFzfV2 | null = null;
let v1WarmupPollId: number | null = null;

let lastNormalizedQuery = '';
let shownV1Entries: FzfMatchEntry[] = [];
let shownV2Entries: FinderResult[] = [];
const v2BreakdownCache = new Map<number, V2ScoreBreakdown>();
let activeHoverKey = '';

function escapeHtml(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function highlightName(name: string, positions: Set<number>): string {
    let label = '';
    let inMark = false;
    for (let i = 0; i < name.length; ++i) {
        const matched = positions.has(i);
        if (matched && !inMark) {
            label += '<mark>';
            inMark = true;
        } else if (!matched && inMark) {
            label += '</mark>';
            inMark = false;
        }
        label += escapeHtml(name[i]);
    }
    if (inMark) {
        label += '</mark>';
    }
    return label;
}

function clamp01(val: number): number {
    if (!Number.isFinite(val)) {
        return 1;
    }
    return Math.max(0, Math.min(1, val));
}

function formatMs(ms: number): string {
    return `${ms.toFixed(2)} ms`;
}

function setDatasetStatus(text: string, variant: 'neutral' | 'ok' | 'error' = 'neutral'): void {
    datasetStatusEl.textContent = text;
    datasetStatusEl.className = 'badge';
    if (variant === 'ok') {
        datasetStatusEl.classList.add('badge-ok');
    } else if (variant === 'error') {
        datasetStatusEl.classList.add('badge-error');
    }
}

function stopWarmupPoll(): void {
    if (v1WarmupPollId !== null) {
        window.clearInterval(v1WarmupPollId);
        v1WarmupPollId = null;
    }
}

function updateEngineExtras(): void {
    if (fzfV1) {
        v1ExtraEl.textContent = `index: ${fzfV1.finder_map.size}/${V1_INDEX_TARGET}`;
    } else {
        v1ExtraEl.textContent = 'index: —';
    }
    if (fzfV2) {
        v2ExtraEl.textContent = `cache: ${fzfV2.cache.size}`;
    } else {
        v2ExtraEl.textContent = 'cache: —';
    }
}

function initEngines(list: string[]): void {
    stopWarmupPoll();
    fzfV1?.dispose();
    fzfV2?.dispose();

    animeList = list;

    const t1Start = performance.now();
    fzfV1 = new CustomFzf(animeList);
    const t1Elapsed = performance.now() - t1Start;

    const t2Start = performance.now();
    fzfV2 = new CustomFzfV2(animeList);
    const t2Elapsed = performance.now() - t2Start;

    v1InitEl.textContent = `init: ${formatMs(t1Elapsed)}`;
    v2InitEl.textContent = `init: ${formatMs(t2Elapsed)}`;
    updateEngineExtras();

    v1WarmupPollId = window.setInterval(() => {
        updateEngineExtras();
        if (!fzfV1 || fzfV1.finder_map.size >= V1_INDEX_TARGET) {
            stopWarmupPoll();
        }
    }, 80);

    runSearch();
}

function renderList(
    ul: HTMLUListElement,
    entries: FzfMatchEntry[],
    normalizedQuery: string,
    otherRanks: Map<string, number>,
    maxItems: number,
    scoreScale: number
): void {
    if (normalizedQuery.trim().length === 0) {
        ul.innerHTML = '<li class="empty-state">Type a query above to search.</li>';
        return;
    }
    if (entries.length === 0) {
        ul.innerHTML = '<li class="empty-state">No matches found.</li>';
        return;
    }

    const top = entries.slice(0, maxItems);
    const htmlParts: string[] = [];

    for (let i = 0; i < top.length; ++i) {
        const entry = top[i];
        const name = entry.item.name;
        const highlighted = highlightName(name, entry.positions);
        const normScore = clamp01(entry.getNormScore(normalizedQuery));
        const hue = Math.round(120 * normScore * normScore);

        const otherRank = otherRanks.get(name);
        let deltaBadge = '';
        if (otherRank === undefined) {
            deltaBadge = '<span class="rank-delta rank-only" title="Not in other engine\'s top N">only</span>';
        } else if (otherRank === i) {
            deltaBadge = '<span class="rank-delta rank-same" title="Same rank in both engines">=</span>';
        } else {
            const diff = otherRank - i;
            const label = diff > 0 ? `+${diff}` : `${diff}`;
            deltaBadge = `<span class="rank-delta rank-moved" title="Other engine rank #${otherRank + 1}">${label}</span>`;
        }

        const scoreText =
            scoreScale > 1
                ? `s:${(entry.score / scoreScale).toFixed(1)}`
                : `s:${entry.score} b:${entry.basic_score}`;

        htmlParts.push(
            `<li class="result-item" data-idx="${i}">` +
                `<span class="result-rank">#${i + 1}</span>` +
                `<span class="result-title" style="color:hsl(${hue}, 60%, 80%);">${highlighted}</span>` +
                `<span class="result-meta">` +
                    `<span>${scoreText}</span>` +
                    deltaBadge +
                `</span>` +
            `</li>`
        );
    }

    ul.innerHTML = htmlParts.join('');
}

function formatSigned(val: number): string {
    return val >= 0 ? `+${val}` : `${val}`;
}

function renderV2PopoverHtml(entry: FinderResult, normalizedQuery: string): string {
    let bd = v2BreakdownCache.get(entry.item.index);
    if (!bd) {
        bd = explainV2Score(entry.item, normalizedQuery);
        v2BreakdownCache.set(entry.item.index, bd);
    }
    const normPct = Math.round(clamp01(entry.getNormScore(normalizedQuery)) * 100);
    const termBlocks = bd.terms.map((t, idx) => {
        const prevInfo = t.prevStart >= 0 ? ` <span class="sp-part-name">(prev [${t.prevStart},${t.prevEnd}))</span>` : '';
        const diffNote =
            t.replayedScore !== t.score
                ? ` <span class="sp-part-name">(replay ${t.replayedScore})</span>`
                : '';
        const stepRows = t.steps
            .map((step) => {
                const partsHtml = step.parts
                    .map((p) => {
                        const cls = p.value >= 0 ? 'sp-pos-val' : 'sp-neg-val';
                        return `<span><span class="${cls}">${formatSigned(p.value)}</span> <span class="sp-part-name">${escapeHtml(p.label)}</span></span>`;
                    })
                    .join('');
                const subCls = step.subtotal >= 0 ? 'sp-pos-val' : 'sp-neg-val';
                if (step.kind === 'gap') {
                    const preview = (step.gapText ?? '').length > 10
                        ? `${(step.gapText ?? '').slice(0, 10)}…`
                        : (step.gapText ?? '');
                    return (
                        `<div class="sp-step sp-step-gap">` +
                            `<span class="sp-pos" title="${escapeHtml(step.gapText ?? '')}">gap(${step.gapLen})</span>` +
                            `<span class="sp-parts">${partsHtml} <span class="sp-part-name">"${escapeHtml(preview)}"</span></span>` +
                            `<span class="sp-sub ${subCls}">${formatSigned(step.subtotal)}</span>` +
                        `</div>`
                    );
                }
                const chDisplay = step.char === ' ' ? '␣' : (step.char ?? '');
                return (
                    `<div class="sp-step">` +
                        `<span class="sp-pos">[${step.pos}] '${escapeHtml(chDisplay)}'</span>` +
                        `<span class="sp-parts">${partsHtml}</span>` +
                        `<span class="sp-sub ${subCls}">${formatSigned(step.subtotal)}</span>` +
                    `</div>`
                );
            })
            .join('');

        return (
            `<div class="sp-term">` +
                `<div class="sp-term-head">` +
                    `<span>Term ${idx + 1}: "${escapeHtml(t.term)}"${prevInfo}</span>` +
                    `<span>${t.score}${diffNote}</span>` +
                `</div>` +
                `<div class="sp-steps">${stepRows}</div>` +
            `</div>`
        );
    });

    return (
        `<div class="sp-header">` +
            `<span class="sp-title">${escapeHtml(bd.title)}</span>` +
            `<span class="sp-score">${(bd.finalScore / SCORE_SCALE).toFixed(1)} (${normPct}%)</span>` +
        `</div>` +
        termBlocks.join('') +
        `<div class="sp-summary">` +
            `<div class="sp-summary-row">` +
                `<span>Raw total × ${SCORE_SCALE} (SCORE_SCALE)</span>` +
                `<span>${bd.rawTotal} × ${SCORE_SCALE} = ${bd.scaledTotal}</span>` +
            `</div>` +
            `<div class="sp-summary-row">` +
                `<span>Length penalty (${bd.normalized.length} − ${bd.queryLen} unmatched)</span>` +
                `<span class="${bd.lengthPenalty < 0 ? 'sp-neg-val' : ''}">${bd.lengthPenalty}</span>` +
            `</div>` +
            `<div class="sp-summary-row sp-summary-final">` +
                `<span>Final score</span>` +
                `<span>${bd.finalScore} (${(bd.finalScore / SCORE_SCALE).toFixed(1)})</span>` +
            `</div>` +
        `</div>`
    );
}

function renderV1PopoverHtml(entry: FzfMatchEntry, normalizedQuery: string): string {
    const normPct = Math.round(clamp01(entry.getNormScore(normalizedQuery)) * 100);
    const posList = [...entry.positions].sort((a, b) => a - b);
    return (
        `<div class="sp-header">` +
            `<span class="sp-title">${escapeHtml(entry.item.name)}</span>` +
            `<span class="sp-score">${entry.score} (${normPct}%)</span>` +
        `</div>` +
        `<div class="sp-summary" style="margin-top:0;padding-top:0;border-top:none;">` +
            `<div class="sp-summary-row"><span>Extended score (fzf@0.5.2)</span><span class="sp-pos-val">${entry.score}</span></div>` +
            `<div class="sp-summary-row"><span>Basic tiebreaker score</span><span>${entry.basic_score}</span></div>` +
            `<div class="sp-summary-row"><span>Matched span</span><span>[${entry.start}, ${entry.end}) (${posList.length} chars)</span></div>` +
            `<div class="sp-summary-row"><span>Normalized length</span><span>${entry.item.normalized.length}</span></div>` +
            `<div class="sp-note">Per-character constant breakdown is available on FZF (Custom V2) items.</div>` +
        `</div>`
    );
}

function positionPopover(anchorRect: DOMRect, preferLeft: boolean): void {
    const margin = 12;
    const popRect = popoverEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = preferLeft ? anchorRect.left - popRect.width - margin : anchorRect.right + margin;
    if (left < margin || left + popRect.width > vw - margin) {
        // Flip horizontally if there's more room on the other side, else place over/below row
        const altLeft = preferLeft ? anchorRect.right + margin : anchorRect.left - popRect.width - margin;
        if (altLeft >= margin && altLeft + popRect.width <= vw - margin) {
            left = altLeft;
        } else {
            left = Math.max(margin, Math.min(vw - popRect.width - margin, anchorRect.left + 24));
        }
    }

    let top = anchorRect.top;
    if (top + popRect.height > vh - margin) {
        top = Math.max(margin, vh - popRect.height - margin);
    }

    popoverEl.style.left = `${Math.round(left)}px`;
    popoverEl.style.top = `${Math.round(top)}px`;
}

function hidePopover(): void {
    activeHoverKey = '';
    popoverEl.hidden = true;
}

function attachHoverBreakdown(ul: HTMLUListElement, engine: 'v1' | 'v2'): void {
    ul.addEventListener('mouseover', (ev) => {
        const target = (ev.target as HTMLElement | null)?.closest<HTMLLIElement>('li.result-item');
        if (!target || !ul.contains(target)) {
            return;
        }
        const idx = Number.parseInt(target.dataset.idx ?? '', 10);
        if (!Number.isFinite(idx)) {
            return;
        }
        const key = `${engine}:${idx}`;
        if (key === activeHoverKey) {
            return;
        }
        activeHoverKey = key;

        if (engine === 'v2') {
            const entry = shownV2Entries[idx];
            if (!entry) return;
            popoverEl.innerHTML = renderV2PopoverHtml(entry, lastNormalizedQuery);
        } else {
            const entry = shownV1Entries[idx];
            if (!entry) return;
            popoverEl.innerHTML = renderV1PopoverHtml(entry, lastNormalizedQuery);
        }

        popoverEl.hidden = false;
        positionPopover(target.getBoundingClientRect(), engine === 'v2');
    });

    ul.addEventListener('mouseleave', () => {
        hidePopover();
    });
}

function runSearch(): void {
    const rawQuery = searchInputEl.value;
    clearInputBtn.hidden = rawQuery.length === 0;
    hidePopover();
    v2BreakdownCache.clear();

    if (!fzfV1 || !fzfV2) {
        return;
    }

    const maxItems = Number.parseInt(maxItemsEl.value, 10) || 25;
    const normalizedQuery = NormalizeName(rawQuery);
    lastNormalizedQuery = normalizedQuery;

    if (normalizedQuery !== rawQuery && rawQuery.trim().length > 0) {
        normalizedQueryEl.hidden = false;
        normalizedQueryEl.textContent = `Normalized: "${normalizedQuery}"`;
    } else {
        normalizedQueryEl.hidden = true;
    }

    if (normalizedQuery.trim().length === 0) {
        v1TimeEl.textContent = 'search: —';
        v1CountEl.textContent = 'matches: —';
        v2TimeEl.textContent = 'search: —';
        v2CountEl.textContent = 'matches: —';
        diffSummaryEl.className = 'badge';
        diffSummaryEl.textContent = 'Enter a query to compare';
        shownV1Entries = [];
        shownV2Entries = [];
        const emptyMap = new Map<string, number>();
        renderList(v1ResultsEl, [], '', emptyMap, maxItems, 1);
        renderList(v2ResultsEl, [], '', emptyMap, maxItems, SCORE_SCALE);
        updateEngineExtras();
        return;
    }

    const t1Start = performance.now();
    const resV1 = fzfV1.find(normalizedQuery);
    const t1Elapsed = performance.now() - t1Start;

    const t2Start = performance.now();
    const resV2 = fzfV2.find(normalizedQuery);
    const t2Elapsed = performance.now() - t2Start;

    const shownV1 = Math.min(resV1.length, maxItems);
    const shownV2 = Math.min(resV2.length, maxItems);
    shownV1Entries = resV1.slice(0, shownV1);
    shownV2Entries = resV2.slice(0, shownV2);

    v1TimeEl.textContent = `search: ${formatMs(t1Elapsed)}`;
    v1CountEl.textContent = `matches: ${shownV1} / ${resV1.length}`;
    v2TimeEl.textContent = `search: ${formatMs(t2Elapsed)}`;
    v2CountEl.textContent = `matches: ${shownV2} / ${resV2.length}`;
    updateEngineExtras();

    const v1TopRanks = new Map<string, number>();
    for (let i = 0; i < shownV1; ++i) {
        v1TopRanks.set(resV1[i].item.name, i);
    }
    const v2TopRanks = new Map<string, number>();
    for (let i = 0; i < shownV2; ++i) {
        v2TopRanks.set(resV2[i].item.name, i);
    }

    let diffCount = 0;
    const compareLen = Math.max(shownV1, shownV2);
    for (let i = 0; i < compareLen; ++i) {
        if (resV1[i]?.item.name !== resV2[i]?.item.name) {
            diffCount++;
        }
    }

    diffSummaryEl.className = 'badge';
    if (diffCount === 0 && resV1.length === resV2.length) {
        diffSummaryEl.classList.add('badge-ok');
        diffSummaryEl.textContent = `Top ${compareLen} identical (${resV1.length} total)`;
    } else if (diffCount === 0) {
        diffSummaryEl.classList.add('badge-diff');
        diffSummaryEl.textContent = `Top ${compareLen} identical (total: ${resV1.length} vs ${resV2.length})`;
    } else {
        diffSummaryEl.classList.add('badge-diff');
        diffSummaryEl.textContent = `${diffCount} position diff${diffCount === 1 ? '' : 's'} in top ${compareLen}`;
    }

    renderList(v1ResultsEl, resV1, normalizedQuery, v2TopRanks, maxItems, 1);
    renderList(v2ResultsEl, resV2, normalizedQuery, v1TopRanks, maxItems, SCORE_SCALE);
}

function parseAnimeList(data: unknown): string[] {
    if (!Array.isArray(data) || !data.every((item) => typeof item === 'string')) {
        throw new Error('JSON must be an array of strings');
    }
    return data;
}

async function loadDefaultList(): Promise<void> {
    try {
        const resp = await fetch(DEFAULT_DATA_URL);
        if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
        }
        const list = parseAnimeList(await resp.json());
        setDatasetStatus(`${list.length.toLocaleString()} titles loaded`, 'ok');
        initEngines(list);
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setDatasetStatus(`Could not load ${DEFAULT_DATA_URL} (${message}) — use "Load JSON…"`, 'error');
        v1ResultsEl.innerHTML = '<li class="empty-state">No dataset loaded. Click "Load JSON…" to select an anime list JSON file.</li>';
        v2ResultsEl.innerHTML = '<li class="empty-state">No dataset loaded. Click "Load JSON…" to select an anime list JSON file.</li>';
    }
}

searchInputEl.addEventListener('input', runSearch);
maxItemsEl.addEventListener('change', runSearch);

clearInputBtn.addEventListener('click', () => {
    searchInputEl.value = '';
    searchInputEl.focus();
    runSearch();
});

rebuildBtn.addEventListener('click', () => {
    if (animeList.length > 0) {
        initEngines(animeList);
    }
});

clearCacheBtn.addEventListener('click', () => {
    if (fzfV2) {
        fzfV2.cache.clear();
        runSearch();
    }
});

fileInputEl.addEventListener('change', async () => {
    const file = fileInputEl.files?.[0];
    if (!file) {
        return;
    }
    try {
        const list = parseAnimeList(JSON.parse(await file.text()));
        setDatasetStatus(`${list.length.toLocaleString()} titles (${file.name})`, 'ok');
        initEngines(list);
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setDatasetStatus(`Invalid JSON: ${message}`, 'error');
    } finally {
        fileInputEl.value = '';
    }
});

document.querySelectorAll<HTMLButtonElement>('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
        searchInputEl.value = chip.dataset.query ?? '';
        searchInputEl.focus();
        runSearch();
    });
});

attachHoverBreakdown(v1ResultsEl, 'v1');
attachHoverBreakdown(v2ResultsEl, 'v2');

void loadDefaultList();
