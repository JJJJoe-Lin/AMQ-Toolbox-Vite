import { CustomFzf } from '../src/fzf';
import { CustomFzfV2, SCORE_SCALE } from '../src/fzf_v2';
import { NormalizeName } from '../src/fzf/common';
import type { FzfMatchEntry } from '../src/fzf/common';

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

let animeList: string[] = [];
let fzfV1: CustomFzf | null = null;
let fzfV2: CustomFzfV2 | null = null;
let v1WarmupPollId: number | null = null;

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
        const scoreTitle =
            scoreScale > 1
                ? `Fixed-point score (raw: ${entry.score})`
                : 'Total score / basic tiebreaker score';

        htmlParts.push(
            `<li class="result-item">` +
                `<span class="result-rank">#${i + 1}</span>` +
                `<span class="result-title" style="color:hsl(${hue}, 60%, 80%);">${highlighted}</span>` +
                `<span class="result-meta">` +
                    `<span title="${scoreTitle}">${scoreText}</span>` +
                    deltaBadge +
                `</span>` +
            `</li>`
        );
    }

    ul.innerHTML = htmlParts.join('');
}

function runSearch(): void {
    const rawQuery = searchInputEl.value;
    clearInputBtn.hidden = rawQuery.length === 0;

    if (!fzfV1 || !fzfV2) {
        return;
    }

    const maxItems = Number.parseInt(maxItemsEl.value, 10) || 25;
    const normalizedQuery = NormalizeName(rawQuery);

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

void loadDefaultList();
