import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    BONUS_AFTER_PREV_END,
    BONUS_AFTER_PREV_START,
    BONUS_BOUNDARY,
    BONUS_BOUNDARY_DELIMITER,
    BONUS_BOUNDARY_WHITE,
    BONUS_CAMEL_123,
    BONUS_FIRST_CHAR_MULTIPLIER,
    SCORE_MATCH,
    fuzzyMatchV1,
    fuzzyMatchV2,
    makeSlab,
    normalizeRune,
    strToRunes,
} from '../src/fzf/algo.ts';
import {
    ChunkCache,
    createChunkBitmap,
    isBitmapEmpty,
    setBitmapBit,
} from '../src/fzf/cache.ts';
import { CustomFzf } from '../src/fzf.ts';
import { CustomFzfV2 } from '../src/fzf_v2.ts';

describe('fzf algo (junegunn/fzf port)', () => {
    const slab = makeSlab();

    it('matches exact prefix at string start with BONUS_BOUNDARY_WHITE', () => {
        const res = fuzzyMatchV2(false, true, true, strToRunes('Naruto'), strToRunes('naruto'), true, slab);
        const expectedScore =
            SCORE_MATCH +
            BONUS_BOUNDARY_WHITE * BONUS_FIRST_CHAR_MULTIPLIER +
            5 * (SCORE_MATCH + BONUS_BOUNDARY_WHITE);
        assert.equal(res.start, 0);
        assert.equal(res.end, 6);
        assert.equal(res.score, expectedScore);
        assert.deepEqual([...res.positions].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);
    });

    it('ranks whitespace boundary > delimiter boundary > non-word boundary > camelCase', () => {
        const white = fuzzyMatchV2(false, true, true, strToRunes('aa bar'), strToRunes('bar'), false, slab);
        const delim = fuzzyMatchV2(false, true, true, strToRunes('aa/bar'), strToRunes('bar'), false, slab);
        const nonWord = fuzzyMatchV2(false, true, true, strToRunes('aa-bar'), strToRunes('bar'), false, slab);
        const camel = fuzzyMatchV2(false, true, true, strToRunes('aaBar'), strToRunes('bar'), false, slab);

        assert.ok(BONUS_BOUNDARY_WHITE > BONUS_BOUNDARY_DELIMITER);
        assert.ok(BONUS_BOUNDARY_DELIMITER > BONUS_BOUNDARY);
        assert.ok(BONUS_BOUNDARY > BONUS_CAMEL_123);

        assert.ok(white.score > delim.score);
        assert.ok(delim.score > nonWord.score);
        assert.ok(nonWord.score > camel.score);
    });

    it('finds optimal alignment instead of greedy first match (V2 Smith-Waterman)', () => {
        const res = fuzzyMatchV2(false, true, true, strToRunes('b_a_r bar'), strToRunes('bar'), true, slab);
        assert.equal(res.start, 6);
        assert.equal(res.end, 9);
        assert.deepEqual([...res.positions].sort((a, b) => a - b), [6, 7, 8]);
    });

    it('handles single-character queries and picks highest-bonus occurrence', () => {
        const res = fuzzyMatchV2(false, true, true, strToRunes('ab cd'), strToRunes('c'), true, slab);
        assert.equal(res.start, 3);
        assert.equal(res.end, 4);
        assert.equal(res.score, SCORE_MATCH + BONUS_BOUNDARY_WHITE * BONUS_FIRST_CHAR_MULTIPLIER);
        assert.deepEqual([...res.positions], [3]);
    });

    it('handles non-ASCII Unicode text (Japanese/CJK) without stripping dakuten', () => {
        const res = fuzzyMatchV2(false, true, true, strToRunes('進撃の巨人'), strToRunes('巨人'), true, slab);
        assert.equal(res.start, 3);
        assert.equal(res.end, 5);
        assert.deepEqual([...res.positions].sort((a, b) => a - b), [3, 4]);

        // Japanese dakuten/handakuten (が != か, ぱ != は) must not be stripped
        assert.equal(normalizeRune('が'.charCodeAt(0)), 'が'.charCodeAt(0));
        assert.equal(normalizeRune('ぱ'.charCodeAt(0)), 'ぱ'.charCodeAt(0));
        const noDakutenCross = fuzzyMatchV2(false, true, true, strToRunes('かがみ'), strToRunes('かか'), false, slab);
        assert.equal(noDakutenCross.start, -1);
    });

    it('normalizes uppercase and extended Latin diacritics (Ō, É, Ü, Ç, š, ž, ł, đ, ø, î, ã)', () => {
        const titles = [
            'Ōkami-san to Shichinin no Nakama-tachi',
            'Éclair',
            'Übel Blatt',
            'Garçon',
            'Łódź Story',
            'Đạo',
            'Škoda Život',
            'Naïve Résumé',
            'São Paulo',
            'Okami',
        ];
        const fzf = new CustomFzfV2(titles);

        assert.equal(fzf.find('okami-san')[0].item.name, 'Ōkami-san to Shichinin no Nakama-tachi');
        assert.equal(fzf.find('eclair')[0].item.name, 'Éclair');
        assert.equal(fzf.find('ubel')[0].item.name, 'Übel Blatt');
        assert.equal(fzf.find('garcon')[0].item.name, 'Garçon');
        assert.equal(fzf.find('lodz')[0].item.name, 'Łódź Story');
        assert.equal(fzf.find('dao')[0].item.name, 'Đạo');
        assert.equal(fzf.find('skoda zivot')[0].item.name, 'Škoda Život');
        assert.equal(fzf.find('naive resume')[0].item.name, 'Naïve Résumé');
        assert.equal(fzf.find('sao paulo')[0].item.name, 'São Paulo');

        // Diacritic query also matches plain ASCII title
        assert.equal(fzf.find('Ōkami')[0].item.name, 'Okami');
    });

    it('returns no match when pattern cannot be found', () => {
        const res = fuzzyMatchV2(false, true, true, strToRunes('Naruto'), strToRunes('xyz'), true, slab);
        assert.equal(res.start, -1);
        assert.equal(res.end, -1);
        assert.equal(res.score, 0);
        assert.equal(res.positions, null);
    });

    it('falls back to fuzzyMatchV1 when slab is too small', () => {
        const tinySlab = makeSlab(4, 4);
        const input = strToRunes('Ōkami-san');
        const pattern = strToRunes('okami');
        const viaV2Fallback = fuzzyMatchV2(false, true, true, input, pattern, true, tinySlab);
        const viaV1 = fuzzyMatchV1(false, true, true, input, pattern, true);
        assert.equal(viaV2Fallback.start, 0);
        assert.equal(viaV2Fallback.end, 5);
        assert.equal(viaV2Fallback.start, viaV1.start);
        assert.equal(viaV2Fallback.end, viaV1.end);
        assert.equal(viaV2Fallback.score, viaV1.score);
        assert.deepEqual([...viaV2Fallback.positions], [...viaV1.positions]);
    });

    it('applies positional bonuses (after prevStart and after prevEnd) in fuzzyMatchV2 and V1', () => {
        const input = strToRunes('bfoo afoo bbar');
        const single = strToRunes('b');

        // Without previous match, single-char 'b' picks earliest word-boundary at index 0
        const plain = fuzzyMatchV2(false, true, true, input, single, true, slab);
        assert.equal(plain.start, 0);

        // With previous match [5, 9) ("afoo"), 'b' should NOT early-exit at index 0;
        // it should pick 'bbar' at index 10 with both positional bonuses.
        const afterPrev = fuzzyMatchV2(false, true, true, input, single, true, slab, 5, 9);
        assert.equal(afterPrev.start, 10);
        assert.equal(afterPrev.end, 11);
        assert.equal(afterPrev.score, plain.score + BONUS_AFTER_PREV_START + BONUS_AFTER_PREV_END);
        assert.deepEqual([...afterPrev.positions], [10]);

        // Overlapping forward start (prevStart < pos < prevEnd) receives only BONUS_AFTER_PREV_START
        const overlapInput = strToRunes('a x b');
        const overlapBase = fuzzyMatchV2(false, true, true, overlapInput, strToRunes('x'), false, slab);
        const overlapAfterStart = fuzzyMatchV2(false, true, true, overlapInput, strToRunes('x'), false, slab, 0, 5);
        assert.equal(overlapAfterStart.score, overlapBase.score + BONUS_AFTER_PREV_START);

        // V1 fallback also applies both positional bonuses
        const v1Base = fuzzyMatchV1(false, true, true, strToRunes('afoo bfoo'), strToRunes('bfoo'), false);
        const v1After = fuzzyMatchV1(false, true, true, strToRunes('afoo bfoo'), strToRunes('bfoo'), false, 0, 4);
        assert.equal(v1After.score, v1Base.score + BONUS_AFTER_PREV_START + BONUS_AFTER_PREV_END);
    });

    it('ranks in-order multi-term matches higher and highlights in-order occurrences in CustomFzfV2', () => {
        const fzf = new CustomFzfV2(['bf af', 'afoo bfoo']);
        const res = fzf.find('a b');
        assert.equal(res[0].item.name, 'afoo bfoo');
        assert.equal(res[1].item.name, 'bf af');
        assert.equal(res[0].score - res[1].score, BONUS_AFTER_PREV_START + BONUS_AFTER_PREV_END);

        // Highlights the 'b' after 'a' in "Bfoo Afoo Bbar"
        const fzfDup = new CustomFzfV2(['Bfoo Afoo Bbar']);
        const dupRes = fzfDup.find('a b');
        assert.deepEqual([...dupRes[0].positions].sort((a, b) => a - b), [5, 10]);

        // 3-term monotonic ordering: A B C > A C B > C B A
        const fzf3 = new CustomFzfV2(['Cfoo Bfoo Afoo', 'Afoo Cfoo Bfoo', 'Afoo Bfoo Cfoo']);
        const res3 = fzf3.find('a b c');
        assert.deepEqual(
            res3.map((e) => e.item.name),
            ['Afoo Bfoo Cfoo', 'Afoo Cfoo Bfoo', 'Cfoo Bfoo Afoo']
        );
    });
});

describe('ChunkCache', () => {
    it('stores and retrieves exact bitmaps per chunk', () => {
        const cache = new ChunkCache();
        const bm = createChunkBitmap();
        assert.equal(isBitmapEmpty(bm), true);

        setBitmapBit(bm, 0);
        setBitmapBit(bm, 65);
        setBitmapBit(bm, 127);
        assert.equal(isBitmapEmpty(bm), false);

        cache.add(0, 'sw', bm);
        assert.equal(cache.lookup(0, 'sw'), bm);
        assert.equal(cache.lookup(1, 'sw'), undefined);
    });

    it('finds longest cached prefix or suffix for incremental search', () => {
        const cache = new ChunkCache();
        const bmS = createChunkBitmap();
        const bmSw = createChunkBitmap();
        const bmOrd = createChunkBitmap();
        setBitmapBit(bmS, 1);
        setBitmapBit(bmSw, 2);
        setBitmapBit(bmOrd, 3);

        cache.add(0, 's', bmS);
        cache.add(0, 'sw', bmSw);
        cache.add(0, 'ord', bmOrd);

        assert.equal(cache.search(0, 'sword'), bmOrd);
        assert.equal(cache.search(0, 'swo'), bmSw);
        assert.equal(cache.search(0, 'xyz'), undefined);
    });

    it('evicts oldest keys per chunk when maxKeysPerChunk is exceeded', () => {
        const cache = new ChunkCache(2);
        cache.add(0, 'a', createChunkBitmap());
        cache.add(0, 'b', createChunkBitmap());
        cache.add(0, 'c', createChunkBitmap());

        assert.equal(cache.lookup(0, 'a'), undefined);
        assert.notEqual(cache.lookup(0, 'b'), undefined);
        assert.notEqual(cache.lookup(0, 'c'), undefined);
        assert.equal(cache.size, 2);
    });
});

describe('CustomFzf (original approach)', () => {
    it('implements IFzfMatcher and matches single/multi-term and diacritic titles', () => {
        const legacy = new CustomFzf([
            'Sword Art Online',
            'Sword Art Online II',
            'Ōkami-san',
            'Hunter × Hunter',
        ]);
        try {
            assert.equal(legacy.find('online sword')[0].item.name, 'Sword Art Online');
            assert.equal(legacy.find('okami')[0].item.name, 'Ōkami-san');
            assert.equal(legacy.find('hunter x hunter')[0].item.name, 'Hunter × Hunter');
            assert.deepEqual(legacy.find('   '), []);
        } finally {
            legacy.dispose();
        }
    });
});
