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
    BONUS_TARGET_START,
    SCORE_CONSECUTIVE_AFTER_JUMP,
    SCORE_EXTRA_CHAR,
    SCORE_MATCH,
    SCORE_NEXT_WORD_JUMP,
    SCORE_NEXT_WORD_JUMP_CONSECUTIVE,
    SCORE_NEXT_WORD_JUMP_CONSECUTIVE_EXT,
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
import { CustomFzfV2, SCORE_SCALE, SCORE_UNMATCHED_CHAR } from '../src/fzf_v2.ts';

describe('fzf algo (junegunn/fzf port)', () => {
    const slab = makeSlab();

    it('matches exact prefix at string start with BONUS_BOUNDARY_WHITE and BONUS_TARGET_START', () => {
        const res = fuzzyMatchV2(false, true, true, strToRunes('Naruto'), strToRunes('naruto'), true, slab);
        const expectedScore =
            SCORE_MATCH +
            BONUS_BOUNDARY_WHITE * BONUS_FIRST_CHAR_MULTIPLIER +
            BONUS_TARGET_START +
            5 * (SCORE_MATCH + BONUS_BOUNDARY_WHITE);
        assert.equal(res.start, 0);
        assert.equal(res.end, 6);
        assert.equal(res.score, expectedScore);
        assert.deepEqual([...res.positions].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);

        // Matching at index 0 outscores matching the same word later in the title by BONUS_TARGET_START
        const mid = fuzzyMatchV2(false, true, true, strToRunes('xx Naruto'), strToRunes('naruto'), false, slab);
        assert.equal(res.score - mid.score, BONUS_TARGET_START);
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
        // it should pick 'bbar' at index 10 with both positional bonuses (overcoming BONUS_TARGET_START at index 0).
        const afterPrev = fuzzyMatchV2(false, true, true, input, single, true, slab, 5, 9);
        assert.equal(afterPrev.start, 10);
        assert.equal(afterPrev.end, 11);
        assert.equal(
            afterPrev.score,
            plain.score - BONUS_TARGET_START + BONUS_AFTER_PREV_START + BONUS_AFTER_PREV_END
        );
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
        const perCharPenalty = Math.round(-SCORE_UNMATCHED_CHAR * SCORE_SCALE);
        assert.equal(res[0].item.name, 'afoo bfoo');
        assert.equal(res[1].item.name, 'bf af');
        assert.equal(
            res[0].score - res[1].score,
            (BONUS_AFTER_PREV_START + BONUS_AFTER_PREV_END) * SCORE_SCALE -
                ('afoo bfoo'.length - 'bf af'.length) * perCharPenalty
        );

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

    it('does not overwrite higher row-0 gap score on repeated lowercase first char (Attack on Titan)', () => {
        const withRepeat = fuzzyMatchV2(false, true, true, strToRunes('Attack on Titan'), strToRunes('aot'), true, slab);
        const withoutRepeat = fuzzyMatchV2(false, true, true, strToRunes('Attxck on Titan'), strToRunes('aot'), true, slab);

        assert.equal(withRepeat.score, withoutRepeat.score);
        assert.deepEqual([...withRepeat.positions].sort((a, b) => a - b), [0, 7, 10]);

        // Also holds when next-word jump does not apply (e.g. matching mid-word 'k' in "Attack")
        const akRepeat = fuzzyMatchV2(false, true, true, strToRunes('Attack'), strToRunes('ak'), true, slab);
        const akNoRepeat = fuzzyMatchV2(false, true, true, strToRunes('Attxck'), strToRunes('ak'), true, slab);
        assert.equal(akRepeat.score, akNoRepeat.score);
        assert.deepEqual([...akRepeat.positions].sort((a, b) => a - b), [0, 5]);
    });

    it('applies SCORE_NEXT_WORD_JUMP (-1) from non-consecutive and SCORE_NEXT_WORD_JUMP_CONSECUTIVE (-3) from consecutive matches', () => {
        // Pure acronyms jump from non-consecutive matches (C <= 1), paying SCORE_NEXT_WORD_JUMP (-1) per jump
        const dallos = fuzzyMatchV2(false, true, true, strToRunes('Dallos'), strToRunes('dal'), true, slab);
        const dal = fuzzyMatchV2(false, true, true, strToRunes('Date A Live'), strToRunes('dal'), true, slab);
        assert.equal(dal.score, dallos.score + 2 * SCORE_NEXT_WORD_JUMP);
        assert.deepEqual([...dal.positions].sort((a, b) => a - b), [0, 5, 7]);

        const mha = fuzzyMatchV2(false, true, true, strToRunes('My Hero Academia'), strToRunes('mha'), true, slab);
        assert.equal(mha.score, dallos.score + 2 * SCORE_NEXT_WORD_JUMP);
        assert.deepEqual([...mha.positions].sort((a, b) => a - b), [0, 3, 8]);

        // "afoo bfoo afoo" for "aba": 2 jumps from non-consecutive -> 2 * SCORE_NEXT_WORD_JUMP (-2)
        // "abfoo afoo" for "aba": 1 jump from consecutive (C=2) -> SCORE_NEXT_WORD_JUMP_CONSECUTIVE (-3)
        // "afoo bcfooooooooo" for "abc": 1 jump (-1) + consecutive after jump (-2) = -3 -> loses to "afoo bfoo cfoo" (-2)
        const pureAcronym = fuzzyMatchV2(false, true, true, strToRunes('afoo bfoo afoo'), strToRunes('aba'), true, slab);
        const mixedConsec = fuzzyMatchV2(false, true, true, strToRunes('abfoo afoo'), strToRunes('aba'), true, slab);
        assert.equal(pureAcronym.score, dallos.score + 2 * SCORE_NEXT_WORD_JUMP);
        assert.equal(mixedConsec.score, dallos.score + SCORE_NEXT_WORD_JUMP_CONSECUTIVE);
        assert.ok(pureAcronym.score > mixedConsec.score);
        assert.deepEqual([...pureAcronym.positions].sort((a, b) => a - b), [0, 5, 10]);

        const abcAcronym = fuzzyMatchV2(false, true, true, strToRunes('afoo bfoo cfoo'), strToRunes('abc'), true, slab);
        const abcJumpConsec = fuzzyMatchV2(false, true, true, strToRunes('afoo bcfooooooooo'), strToRunes('abc'), true, slab);
        assert.equal(abcJumpConsec.score, dallos.score + SCORE_NEXT_WORD_JUMP + SCORE_CONSECUTIVE_AFTER_JUMP);
        assert.ok(abcAcronym.score > abcJumpConsec.score);

        // Additional penalty when jumping out of a longer consecutive run (C > 2):
        // "afoo bfoo cfoo dfoo" (3 * -1 = -3) beats "abcfoo dfoo" (C=3 -> -3 + -1 = -4)
        const abcdContig = fuzzyMatchV2(false, true, true, strToRunes('abcdfoo'), strToRunes('abcd'), false, slab);
        const abcdAcronym = fuzzyMatchV2(false, true, true, strToRunes('afoo bfoo cfoo dfoo'), strToRunes('abcd'), false, slab);
        const abcdConsec3 = fuzzyMatchV2(false, true, true, strToRunes('abcfoo dfoo'), strToRunes('abcd'), false, slab);
        assert.equal(abcdAcronym.score, abcdContig.score + 3 * SCORE_NEXT_WORD_JUMP);
        assert.equal(
            abcdConsec3.score,
            abcdContig.score + SCORE_NEXT_WORD_JUMP_CONSECUTIVE + SCORE_NEXT_WORD_JUMP_CONSECUTIVE_EXT
        );
        assert.ok(abcdAcronym.score > abcdConsec3.score);

        // Jumping across a skipped word (word 0 -> word 2) still pays full gap penalty
        const adjacent = fuzzyMatchV2(false, true, true, strToRunes('Date Live'), strToRunes('dl'), false, slab);
        const skipped = fuzzyMatchV2(false, true, true, strToRunes('Date A Live'), strToRunes('dl'), false, slab);
        assert.ok(adjacent.score > skipped.score);

        // Exact backtracking when jumping from an earlier optimal match inside the same word
        const advStr = 'Ab' + 'x'.repeat(34) + 'ab Cfoo';
        const adv = fuzzyMatchV2(false, true, true, strToRunes(advStr), strToRunes('abc'), true, slab);
        assert.deepEqual([...adv.positions].sort((a, b) => a - b), [0, 1, advStr.indexOf('C')]);

        // Uppercase (CamelCase) word starts also get zero-penalty next-word jump
        const camelJump = fuzzyMatchV2(false, true, true, strToRunes('KonoSuba'), strToRunes('ks'), true, slab);
        const camelNoGap = fuzzyMatchV2(false, true, true, strToRunes('KoSuba'), strToRunes('ks'), true, slab);
        assert.equal(camelJump.score, camelNoGap.score);
        assert.deepEqual([...camelJump.positions].sort((a, b) => a - b), [0, 4]);

        // ALL-CAPS runs stay a single word (no free jump across consecutive uppercase letters)
        const allCaps = fuzzyMatchV2(false, true, true, strToRunes('GUNDAM'), strToRunes('gm'), false, slab);
        const allCapsShort = fuzzyMatchV2(false, true, true, strToRunes('GDM'), strToRunes('gm'), false, slab);
        assert.ok(allCapsShort.score > allCaps.score);

        // Delimiters get zero-penalty jump from the preceding word and can jump to the following word
        const delimJump = fuzzyMatchV2(false, true, true, strToRunes('Naruto: Shippuuden'), strToRunes('n:s'), true, slab);
        const delimShort = fuzzyMatchV2(false, true, true, strToRunes('Na: Shippuuden'), strToRunes('n:s'), true, slab);
        assert.equal(delimJump.score, delimShort.score);
        assert.deepEqual([...delimJump.positions].sort((a, b) => a - b), [0, 6, 8]);

        // Skipping a delimiter still allows a zero-penalty jump from word 0 to word 1
        const skipDelim = fuzzyMatchV2(false, true, true, strToRunes('Naruto: Shippuuden'), strToRunes('ns'), true, slab);
        const noDelim = fuzzyMatchV2(false, true, true, strToRunes('Naruto Shippuuden'), strToRunes('ns'), true, slab);
        assert.equal(skipDelim.score, noDelim.score);
        assert.deepEqual([...skipDelim.positions].sort((a, b) => a - b), [0, 8]);
    });

    it('applies fixed-point length penalty (SCORE_UNMATCHED_CHAR * SCORE_SCALE) in CustomFzfV2', () => {
        const shortTitle = 'Jujutsu Kaisen';
        const extra = ' '.repeat(1) + 'x'.repeat(25);
        const longTitle = shortTitle + extra;
        const fzf = new CustomFzfV2([longTitle, shortTitle]);
        const res = fzf.find('jjk');
        const perCharPenalty = Math.round(-SCORE_UNMATCHED_CHAR * SCORE_SCALE);
        assert.equal(res[0].item.name, shortTitle);
        assert.equal(res[1].item.name, longTitle);
        assert.equal(res[0].score - res[1].score, extra.length * perCharPenalty);
    });

    it('tolerates an extra character in query (middle, start, end, and transposition)', () => {
        // Middle extra char: "fooxbar" matches "foobar"
        const mid = fuzzyMatchV2(false, true, true, strToRunes('foobar'), strToRunes('fooxbar'), true, slab, -1, -1, 1);
        assert.equal(mid.start, 0);
        assert.equal(mid.end, 6);
        assert.deepEqual([...mid.positions].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);
        assert.deepEqual(mid.skipped, [3]);

        // Leading extra char: "xfoobar" matches "foobar" with exact SCORE_EXTRA_CHAR penalty
        const exact = fuzzyMatchV2(false, true, true, strToRunes('foobar'), strToRunes('foobar'), true, slab, -1, -1, 1);
        const lead = fuzzyMatchV2(false, true, true, strToRunes('foobar'), strToRunes('xfoobar'), true, slab, -1, -1, 1);
        assert.equal(lead.score, exact.score + SCORE_EXTRA_CHAR);
        assert.deepEqual([...lead.positions].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);
        assert.deepEqual(lead.skipped, [0]);

        // Trailing extra char: "foobarx" matches "foobar" with exact SCORE_EXTRA_CHAR penalty
        const trail = fuzzyMatchV2(false, true, true, strToRunes('foobar'), strToRunes('foobarx'), true, slab, -1, -1, 1);
        assert.equal(trail.score, exact.score + SCORE_EXTRA_CHAR);
        assert.deepEqual([...trail.positions].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);
        assert.deepEqual(trail.skipped, [6]);

        // Exact 0-skip match beats 1-skip match in fuzzyMatchV2
        const exactRes = fuzzyMatchV2(false, true, true, strToRunes('fooxbar'), strToRunes('fooxbar'), false, slab, -1, -1, 1);
        assert.ok(exactRes.score > mid.score);

        // Typo query with no exact match still finds target via CustomFzfV2 (including incremental typing)
        const fzfTypo = new CustomFzfV2(['foobar', 'Steins;Gate', 'Date A Live']);
        // Simulate typing f -> fo -> foo -> foox -> fooxb -> fooxba -> fooxbar (crossing skip threshold)
        fzfTypo.find('f');
        fzfTypo.find('fo');
        fzfTypo.find('foo');
        fzfTypo.find('foox');
        fzfTypo.find('fooxb');
        fzfTypo.find('fooxba');
        const typoRes = fzfTypo.find('fooxbar');
        assert.equal(typoRes.length, 1);
        assert.equal(typoRes[0].item.name, 'foobar');
        assert.deepEqual([...typoRes[0].positions].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);

        // Short queries (< MIN_TERM_LEN_FOR_SKIP) stay strict (0 skips)
        assert.deepEqual(fzfTypo.find('foox'), []);
    });

    it('runs 1-skip fallback lazily only when no exact match exists or top normScore < 0.5', () => {
        // Even a single strong exact match (normScore >= 0.5) stays on the fast 0-skip path
        const fzfStrong = new CustomFzfV2(['fooxbar', 'foobar']);
        const resStrong = fzfStrong.find('fooxbar');
        assert.equal(fzfStrong.lastUsedSkipFallback, false);
        assert.equal(fzfStrong.skipCache.size, 0);
        assert.equal(resStrong.length, 1);
        assert.equal(resStrong[0].item.name, 'fooxbar');

        // Zero exact matches triggers 1-skip fallback
        const fzfNone = new CustomFzfV2(['foobar', 'Steins;Gate']);
        const resNone = fzfNone.find('fooxbar');
        assert.equal(fzfNone.lastUsedSkipFallback, true);
        assert.equal(resNone.length, 1);
        assert.equal(resNone[0].item.name, 'foobar');

        // Weak scattered exact matches (normScore < 0.5) triggers 1-skip fallback
        const weakExact = Array.from(
            { length: 12 },
            (_, i) => `zfzzzzozzzzoxzzzbzzzzazzzzrzzzz${i}`
        );
        const fzfWeak = new CustomFzfV2([...weakExact, 'foobar']);
        const resWeak = fzfWeak.find('fooxbar');
        assert.equal(fzfWeak.lastUsedSkipFallback, true);
        assert.equal(resWeak[0].item.name, 'foobar');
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
