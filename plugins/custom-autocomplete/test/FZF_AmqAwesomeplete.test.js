import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CustomFzfV2 as CustomFzf, SCORE_SCALE, SCORE_UNMATCHED_CHAR } from '../src/fzf_v2.ts';
import {
    FzfAmqAwesomplete,
    FzfEvaluate,
    cleanupFzfAwesompleteListeners,
} from '../src/FZF_AmqAwesomeplete.ts';

const SAMPLE_TITLES = [
    'Sword Art Online',
    'Sword Art Online II',
    'Sword Art Online: Alicization',
    'Attack on Titan',
    'Attack on Titan Season 2',
    'Attack on Titan: The Final Season',
    'Steins;Gate',
    'Steins;Gate 0',
    'Fate/stay night: Unlimited Blade Works',
    'Fate/Zero',
    'Fate/Grand Order: Absolute Demonic Front - Babylonia',
    'Fullmetal Alchemist',
    'Fullmetal Alchemist: Brotherhood',
    'Re:Zero kara Hajimeru Isekai Seikatsu',
    'Hunter × Hunter',
    'Yu☆Gi☆Oh!',
    'Natsume’s Book of Friends',
    'Pokémon',
    'Märchen Mädchen',
    'K-On!',
    'K-On!!',
    'Aria²',
    'Persona³',
    'Shirobako',
    '86: Eighty-Six',
    'Naruto',
    'Naruto: Shippuuden',
    'One Piece',
    'Bleach',
    'Bleach: Thousand-Year Blood War',
    'Death Note',
    'Code Geass: Lelouch of the Rebellion',
    'Code Geass: Lelouch of the Rebellion R2',
    'Cowboy Bebop',
    'Neon Genesis Evangelion',
    'Tengen Toppa Gurren Lagann',
    'Clannad',
    'Clannad: After Story',
    'Toradora!',
    'Angel Beats!',
    'Anohana: The Flower We Saw That Day',
    'Your Lie in April',
    'Violet Evergarden',
    'A Silent Voice',
    'Your Name.',
    'Spirited Away',
    'Princess Mononoke',
    'Howl’s Moving Castle',
    'My Hero Academia',
    'Demon Slayer: Kimetsu no Yaiba',
    'Jujutsu Kaisen',
    'Chainsaw Man',
    'Spy × Family',
    'Frieren: Beyond Journey’s End',
    'Bocchi the Rock!',
    'Oshi no Ko',
    'Kaguya-sama: Love is War',
    'Kaguya-sama: Love is War - Ultra Romantic',
    'Mob Psycho 100',
    'Mob Psycho 100 II',
    'One Punch Man',
    'Vinland Saga',
    'Berserk',
    'Monster',
    'Psycho-Pass',
    'Ghost in the Shell: Stand Alone Complex',
    'Samurai Champloo',
    'Mushishi',
    'Gintama',
    'Gintama°',
    'Haikyuu!!',
    'Kuroko’s Basketball',
    'Ping Pong the Animation',
    'March Comes in Like a Lion',
    'Chihayafuru',
    'Hibike! Euphonium',
    'Hyouka',
    'Nichijou',
    'Lucky☆Star',
    'The Melancholy of Haruhi Suzumiya',
    'Bakemonogatari',
    'Nisemonogatari',
    'Kizumonogatari',
    'Puella Magi Madoka★Magica',
    'Made in Abyss',
    'Shinsekai yori',
    'Erased',
    'The Promised Neverland',
    'Dr. Stone',
    'Overlord',
    'KonoSuba: God’s Blessing on This Wonderful World!',
    'No Game No Life',
    'That Time I Got Reincarnated as a Slime',
    'Mushoku Tensei: Jobless Reincarnation',
    'JoJo’s Bizarre Adventure',
    'JoJo’s Bizarre Adventure: Stardust Crusaders',
    'Gekkan Shoujo Nozaki-kun',
    'Baccano!',
    'Durarara!!',
    'Zankyou no Terror',
    'Quintessential Quintuplets',
    'D.Gray-man',
];

describe('CustomFzf', () => {
    describe('initialization and edge cases', () => {
        it('handles an empty item list', () => {
            const fzf = new CustomFzf([]);
            assert.deepEqual(fzf.find('sword'), []);
            assert.deepEqual(fzf.extendedFind('sword'), []);
        });

        it('handles empty strings in the item list without crashing', () => {
            const fzf = new CustomFzf(['', 'Sword Art Online']);
            const emptyEntry = fzf.default_entries[0];
            assert.equal(emptyEntry.item.name, '');
            assert.equal(emptyEntry.item.normalized, '');

            const results = fzf.find('sword');
            assert.equal(results.length, 1);
            assert.equal(results[0].item.name, 'Sword Art Online');
        });

        it('returns empty array for empty or whitespace-only queries', () => {
            const fzf = new CustomFzf(SAMPLE_TITLES);
            assert.deepEqual(fzf.extendedFind(''), []);
            assert.deepEqual(fzf.extendedFind('   '), []);
            assert.deepEqual(fzf.find(''), []);
            assert.deepEqual(fzf.find('   \t  '), []);
        });
    });

    describe('name normalization', () => {
        const fzf = new CustomFzf(SAMPLE_TITLES);

        it('normalizes diacritics and accented characters', () => {
            assert.equal(fzf.find('pokemon')[0].item.name, 'Pokémon');
            assert.equal(fzf.find('marchen madchen')[0].item.name, 'Märchen Mädchen');
        });

        it('normalizes special symbols (×, ☆, ’, ², ³)', () => {
            assert.equal(fzf.find('hunter x hunter')[0].item.name, 'Hunter × Hunter');
            assert.equal(fzf.find('yu gi oh')[0].item.name, 'Yu☆Gi☆Oh!');
            assert.equal(fzf.find("natsume's book")[0].item.name, 'Natsume’s Book of Friends');
            assert.equal(fzf.find('aria2')[0].item.name, 'Aria²');
            assert.equal(fzf.find('persona3')[0].item.name, 'Persona³');
        });
    });

    describe('single-term and multi-term search', () => {
        const fzf = new CustomFzf(SAMPLE_TITLES);

        it('matches case-insensitively', () => {
            const lower = fzf.find('steins').map((e) => e.item.name);
            const mixed = fzf.find('StEiNs').map((e) => e.item.name);
            assert.deepEqual(lower, mixed);
            assert.equal(lower[0], 'Steins;Gate');
        });

        it('matches multi-term queries regardless of word order', () => {
            const results = fzf.find('online sword');
            assert.ok(results.length >= 2);
            assert.equal(results[0].item.name, 'Sword Art Online');
            assert.equal(results[1].item.name, 'Sword Art Online II');
        });

        it('requires all terms to match', () => {
            assert.deepEqual(fzf.find('sword zzzzz'), []);
        });

        it('supports escaped spaces as a single term', () => {
            const results = fzf.find('art\\ online');
            assert.ok(results.length >= 2);
            assert.equal(results[0].item.name, 'Sword Art Online');

            // Reversed phrase with escaped space should not match as contiguous phrase with space
            const singleFzf = new CustomFzf(['Sword Art Online']);
            const reversed = singleFzf.find('online\\ art');
            assert.deepEqual(reversed, []);
        });

        it('respects the limit parameter in extendedFind', () => {
            const results = fzf.extendedFind('a', 3);
            assert.equal(results.length, 3);
        });

        it('resets entry state cleanly across consecutive queries', () => {
            const first = fzf.find('online sword');
            assert.equal(first[0].item.name, 'Sword Art Online');
            assert.equal(first[0].matched, 2);
            const firstPositions = [...first[0].positions].sort((a, b) => a - b);

            const second = fzf.find('sword');
            assert.equal(second[0].item.name, 'Sword Art Online');
            assert.equal(second[0].matched, 1);
            assert.ok(second[0].score > 0);
            assert.deepEqual([...second[0].positions].sort((a, b) => a - b), [0, 1, 2, 3, 4]);
            assert.notDeepEqual([...second[0].positions].sort((a, b) => a - b), firstPositions);
        });
    });

    describe('sorting and tie-breaking', () => {
        it('prefers in-order matches via positional bonuses regardless of input order', () => {
            // "Alpha Beta" gets positional bonuses for matching "beta" after "alpha",
            // while "Beta Alpha" still matches out of order with a lower score.
            const fzfAB = new CustomFzf(['Alpha Beta', 'Beta Alpha']);
            const fzfBA = new CustomFzf(['Beta Alpha', 'Alpha Beta']);

            const resAB = fzfAB.find('alpha beta');
            const resBA = fzfBA.find('alpha beta');

            assert.equal(resAB[0].item.name, 'Alpha Beta');
            assert.equal(resBA[0].item.name, 'Alpha Beta');
            assert.ok(resAB[0].score > resAB[1].score);
            assert.ok(resBA[0].score > resBA[1].score);
        });

        it('prefers shorter normalized length via unmatched-character penalty', () => {
            const fzf = new CustomFzf(['Alpha One Two', 'Alpha One']);
            const res = fzf.find('alpha');
            const perCharPenalty = Math.round(-SCORE_UNMATCHED_CHAR * SCORE_SCALE);
            assert.ok(res[0].score > res[1].score);
            assert.equal(
                res[0].score - res[1].score,
                ('Alpha One Two'.length - 'Alpha One'.length) * perCharPenalty
            );
            assert.equal(res[0].item.name, 'Alpha One');
            assert.equal(res[1].item.name, 'Alpha One Two');
        });

        it('breaks ties by earlier start index when scores and lengths are equal', () => {
            const fzf = new CustomFzf(['xx foo y', 'x foo yy']);
            const res = fzf.find('foo');
            assert.equal(res[0].score, res[1].score);
            assert.equal(res[0].basic_score, res[1].basic_score);
            assert.equal(res[0].item.normalized.length, res[1].item.normalized.length);
            assert.equal(res[0].item.name, 'x foo yy');
            assert.equal(res[1].item.name, 'xx foo y');
        });
    });

    describe('chunk query cache', () => {
        it('caches incremental queries and returns identical results to a cold search', () => {
            const warm = new CustomFzf(SAMPLE_TITLES);
            const cold = new CustomFzf(SAMPLE_TITLES);

            // Simulate incremental typing: s -> sw -> swo -> swor -> sword
            warm.find('s');
            warm.find('sw');
            warm.find('swo');
            warm.find('swor');
            const warmRes = warm.find('sword').map((e) => ({ name: e.item.name, score: e.score }));
            const coldRes = cold.find('sword').map((e) => ({ name: e.item.name, score: e.score }));

            assert.deepEqual(warmRes, coldRes);
            assert.ok(warm.cache.size > 0);
            assert.ok(warm.cache.lookup(0, 'sword') !== undefined);

            // Backspace (exact hit) and suffix narrowing
            const warmSwo = warm.find('swo').map((e) => e.item.name);
            const coldSwo = new CustomFzf(SAMPLE_TITLES).find('swo').map((e) => e.item.name);
            assert.deepEqual(warmSwo, coldSwo);
        });

        it('clears cached bitmaps when dispose() is called', () => {
            const fzf = new CustomFzf(SAMPLE_TITLES);
            fzf.find('sword');
            fzf.find('sworxd');
            assert.ok(fzf.cache.size > 0);
            assert.ok(fzf.skipCache.size > 0);

            fzf.dispose();
            assert.equal(fzf.cache.size, 0);
            assert.equal(fzf.skipCache.size, 0);
        });
    });

    describe('highlight position mapping', () => {
        it('maps match positions back to original indices when multiple spaces collapse', () => {
            // "Yu☆☆Gi☆Oh!" -> normalized "Yu Gi Oh!" (two stars collapsed to one space)
            // Original indices: Y(0) u(1) ☆(2) ☆(3) G(4) i(5) ☆(6) O(7) h(8) !(9)
            const fzf = new CustomFzf(['Yu☆☆Gi☆Oh!']);
            const res = fzf.find('gi');
            assert.equal(res.length, 1);
            assert.deepEqual([...res[0].positions].sort((a, b) => a - b), [4, 5]);
        });
    });

    describe('FinderResult.getNormScore', () => {
        it('produces higher normalized scores for tighter matches', () => {
            const fzf = new CustomFzf(['Naruto', 'N---a---r---u---t---o']);
            const res = fzf.find('naruto');
            assert.equal(res[0].item.name, 'Naruto');
            const tight = res[0].getNormScore('naruto');
            const loose = res[1].getNormScore('naruto');
            assert.ok(Number.isFinite(tight));
            assert.ok(Number.isFinite(loose));
            assert.ok(tight > loose);
        });
    });
});

describe('FzfAmqAwesomplete and FzfEvaluate', () => {
    const savedGlobals = {};

    function createMockElement(tag) {
        const el = {
            tagName: tag.toUpperCase(),
            innerHTML: '',
            textContent: '',
            children: [],
            attributes: {},
            scrollTop: 100,
            setAttribute(k, v) {
                this.attributes[k] = v;
            },
            getAttribute(k) {
                return k in this.attributes ? this.attributes[k] : null;
            },
            get firstChild() {
                return this.children[0] ?? null;
            },
            insertBefore(node, ref) {
                const idx = ref ? this.children.indexOf(ref) : -1;
                if (idx === -1) {
                    this.children.push(node);
                } else {
                    this.children.splice(idx, 0, node);
                }
                return node;
            },
        };
        return el;
    }

    let spinnerClasses;
    let scrollbarCalls;
    let inputListeners;

    beforeEach(() => {
        for (const key of ['Awesomplete', 'Suggestion', '$', 'document']) {
            savedGlobals[key] = globalThis[key];
        }

        spinnerClasses = new Set(['hide']);
        scrollbarCalls = [];
        inputListeners = new Map();

        globalThis.document = {
            createElement: (tag) => createMockElement(tag),
        };

        globalThis.Suggestion = function Suggestion(data) {
            this.label = data[0];
            this.value = data[1];
        };

        globalThis.Awesomplete = function Awesomplete(input, o) {
            this.input = input;
            this.minChars = o.minChars ?? 1;
            this.maxItems = o.maxItems ?? 10;
            this.autoFirst = o.autoFirst ?? false;
            this.count = 7;
            this.ul = createMockElement('ul');
            this.status = { textContent: '' };
            this.opened = 0;
            this.closed = [];
        };

        globalThis.$ = (target) => {
            if (target === '#qpAnswerInputLoadingContainer') {
                return {
                    removeClass(cls) {
                        spinnerClasses.delete(cls);
                    },
                    addClass(cls) {
                        spinnerClasses.add(cls);
                    },
                };
            }
            if (target && target.tagName === 'UL') {
                return {
                    0: target,
                    children(selector) {
                        return {
                            remove() {
                                if (selector === 'li') {
                                    target.children = target.children.filter((c) => c.tagName !== 'LI');
                                }
                            },
                        };
                    },
                    perfectScrollbar(arg) {
                        scrollbarCalls.push(arg);
                    },
                };
            }
            // Input wrapper
            const ulEl = target._ul;
            return {
                parent() {
                    return {
                        find(sel) {
                            assert.equal(sel, 'ul');
                            return globalThis.$(ulEl);
                        },
                    };
                },
                on(event, cb) {
                    inputListeners.set(event, cb);
                },
                off(event, cb) {
                    if (inputListeners.get(event) === cb) {
                        inputListeners.delete(event);
                    }
                },
            };
        };
    });

    afterEach(() => {
        for (const [key, val] of Object.entries(savedGlobals)) {
            if (val === undefined) {
                delete globalThis[key];
            } else {
                globalThis[key] = val;
            }
        }
    });

    function createAwesompleteSubclass() {
        function AmqAwesomeplete() {}
        AmqAwesomeplete.prototype.open = function () {
            this.opened += 1;
        };
        AmqAwesomeplete.prototype.close = function (reason) {
            this.closed.push(reason);
        };

        // Mirror main.ts prototype setup
        const FzfCtor = FzfAmqAwesomplete;
        FzfCtor.prototype = Object.create(AmqAwesomeplete.prototype);
        FzfCtor.prototype.constructor = FzfAmqAwesomplete;
        FzfCtor.prototype.evaluate = FzfEvaluate;
        return { AmqAwesomeplete, FzfCtor };
    }

    it('initializes properties, reuses customFzf, wires scrollbar, and builds <li> items', () => {
        const { AmqAwesomeplete, FzfCtor } = createAwesompleteSubclass();
        const sharedFzf = new CustomFzf(SAMPLE_TITLES);
        const ul = createMockElement('ul');
        const input = { value: '', _ul: ul };
        const options = { list: SAMPLE_TITLES, minChars: 1, maxItems: 5, customFzf: sharedFzf };

        const instance = new FzfCtor(input, options, true);

        assert.ok(instance instanceof AmqAwesomeplete);
        assert.equal(options.autoFirst, true);
        assert.equal(options.filter('Sword Art Online', '  art  '), true);
        assert.equal(options.filter('Sword Art Online', 'titan'), false);
        assert.equal(instance.customFzf, sharedFzf);
        assert.equal(instance.searchId, 0);
        assert.equal(instance.currentSubList, null);
        assert.equal(instance.currentQuery, '');

        // Scrollbar initialization + awesomplete-open hook
        assert.deepEqual(scrollbarCalls, [{ suppressScrollX: true }]);
        assert.ok(inputListeners.has('awesomplete-open'));
        ul.scrollTop = 250;
        inputListeners.get('awesomplete-open')();
        assert.deepEqual(scrollbarCalls, [{ suppressScrollX: true }, 'update']);
        assert.equal(ul.scrollTop, 0);

        // item() helper builds expected <li> element
        const li = instance.item('<span>Test</span>', 3);
        assert.equal(li.tagName, 'LI');
        assert.equal(li.innerHTML, '<span>Test</span>');
        assert.equal(li.attributes.role, 'option');
        assert.equal(li.attributes['aria-selected'], 'false');
        assert.equal(li.attributes.id, 'awesomplete_list_7_item_3');
    });

    it('skips scrollbar setup when scrollable is false and constructs its own CustomFzf if omitted', () => {
        const { FzfCtor } = createAwesompleteSubclass();
        const input = { value: '', _ul: createMockElement('ul') };
        const instance = new FzfCtor(input, { list: ['Naruto'], minChars: 1, maxItems: 5 }, false);

        assert.ok(instance.customFzf instanceof CustomFzf);
        assert.deepEqual(scrollbarCalls, []);
        assert.equal(inputListeners.size, 0);
    });

    it('evaluates matching input, highlights matched characters, respects maxItems, and opens list', () => {
        const { FzfCtor } = createAwesompleteSubclass();
        const input = { value: 'SAO', _ul: createMockElement('ul') };
        const instance = new FzfCtor(
            input,
            { list: SAMPLE_TITLES, minChars: 1, maxItems: 1 },
            false
        );

        instance.evaluate();

        assert.equal(instance.searchId, 1);
        assert.equal(instance.index, -1);
        assert.equal(instance.suggestions.length, 1);
        assert.equal(instance.suggestions[0].value, 'Sword Art Online');
        assert.ok(instance.suggestions[0].label.includes('<mark>S</mark>'));
        assert.ok(instance.suggestions[0].label.includes('<mark>A</mark>'));
        assert.ok(instance.suggestions[0].label.includes('<mark>O</mark>'));
        assert.match(instance.suggestions[0].label, /^<span style="color:hsl\([^)]+, 60%, 80%\);">/);
        assert.equal(instance.ul.children.length, 1);
        assert.equal(instance.opened, 1);
        assert.equal(instance.closed.length, 0);
        assert.equal(instance.status.textContent, '1 results found');
        assert.ok(spinnerClasses.has('hide'));
    });

    it('clears stale <li> items and preserves suggestion ranking order in ul.children', () => {
        const { FzfCtor } = createAwesompleteSubclass();
        const input = { value: 'sword', _ul: createMockElement('ul') };
        const instance = new FzfCtor(
            input,
            { list: SAMPLE_TITLES, minChars: 1, maxItems: 5 },
            false
        );

        // Seed a stale <li> before evaluate
        instance.ul.children.push(createMockElement('li'));
        instance.evaluate();

        assert.ok(instance.suggestions.length >= 2);
        assert.equal(instance.ul.children.length, instance.suggestions.length);
        assert.equal(instance.ul.children[0].attributes.id, 'awesomplete_list_7_item_0');
        assert.equal(instance.ul.children[1].attributes.id, 'awesomplete_list_7_item_1');
        assert.equal(instance.ul.children[0].innerHTML, instance.suggestions[0].label);
        assert.equal(instance.ul.children[1].innerHTML, instance.suggestions[1].label);
        assert.equal(instance.suggestions[0].value, 'Sword Art Online');
        assert.equal(instance.suggestions[1].value, 'Sword Art Online II');
    });

    it('normalizes input before searching in FzfEvaluate', () => {
        const { FzfCtor } = createAwesompleteSubclass();
        const input = { value: 'Poké', _ul: createMockElement('ul') };
        const instance = new FzfCtor(
            input,
            { list: ['Pokemon', 'Digimon'], minChars: 1, maxItems: 5 },
            false
        );

        instance.evaluate();

        assert.equal(instance.suggestions.length, 1);
        assert.equal(instance.suggestions[0].value, 'Pokemon');
    });

    it('closes with nomatches when input is shorter than minChars', () => {
        const { FzfCtor } = createAwesompleteSubclass();
        const input = { value: 'a', _ul: createMockElement('ul') };
        const instance = new FzfCtor(
            input,
            { list: SAMPLE_TITLES, minChars: 2, maxItems: 5 },
            false
        );

        instance.evaluate();

        assert.equal(instance.searchId, 0);
        assert.deepEqual(instance.closed, [{ reason: 'nomatches' }]);
        assert.equal(instance.status.textContent, 'No results found');
    });

    it('closes with nomatches when there are no matches or whitespace-only input', () => {
        const { FzfCtor } = createAwesompleteSubclass();
        const input = { value: '   ', _ul: createMockElement('ul') };
        const instance = new FzfCtor(
            input,
            { list: SAMPLE_TITLES, minChars: 1, maxItems: 5 },
            false
        );

        instance.evaluate();

        assert.equal(instance.ul.children.length, 0);
        assert.equal(instance.opened, 0);
        assert.deepEqual(instance.closed, [{ reason: 'nomatches' }]);
        assert.equal(instance.status.textContent, 'No results found');
        assert.ok(spinnerClasses.has('hide'));
    });

    it('skips evaluation once when once_disable_evaluate is set', () => {
        const { FzfCtor } = createAwesompleteSubclass();
        const input = { value: 'sword', _ul: createMockElement('ul') };
        const instance = new FzfCtor(
            input,
            { list: SAMPLE_TITLES, minChars: 1, maxItems: 5 },
            false
        );

        instance.once_disable_evaluate = true;
        instance.evaluate();

        assert.equal(instance.once_disable_evaluate, false);
        assert.equal(instance.searchId, 0);
        assert.equal(instance.opened, 0);

        // Next call evaluates normally
        instance.evaluate();
        assert.equal(instance.searchId, 1);
        assert.equal(instance.opened, 1);
    });

    it('merges adjacent <mark> tags and escapes HTML special characters in titles', () => {
        const { FzfCtor } = createAwesompleteSubclass();
        const input = { value: 'inf', _ul: createMockElement('ul') };
        const instance = new FzfCtor(
            input,
            { list: ['<Infinite Dendrogram>', 'Love & Lies'], minChars: 1, maxItems: 5 },
            false
        );

        instance.evaluate();

        assert.equal(instance.suggestions.length, 1);
        assert.equal(instance.suggestions[0].value, '<Infinite Dendrogram>');
        assert.ok(instance.suggestions[0].label.includes('&lt;<mark>Inf</mark>inite Dendrogram&gt;'));
        assert.ok(!instance.suggestions[0].label.includes('<Infinite'));

        // Also verify '&' escaping
        input.value = 'love';
        instance.evaluate();
        assert.equal(instance.suggestions[0].value, 'Love & Lies');
        assert.ok(instance.suggestions[0].label.includes('<mark>Love</mark> &amp; Lies'));
    });

    it('highlights original characters accurately when consecutive symbols collapse', () => {
        const { FzfCtor } = createAwesompleteSubclass();
        const input = { value: 'gi', _ul: createMockElement('ul') };
        const instance = new FzfCtor(
            input,
            { list: ['Yu☆☆Gi☆Oh!'], minChars: 1, maxItems: 5 },
            false
        );

        instance.evaluate();

        assert.equal(instance.suggestions.length, 1);
        assert.ok(instance.suggestions[0].label.includes('Yu☆☆<mark>Gi</mark>☆Oh!'));
    });

    it('escapes regex metacharacters in fallback o.filter without throwing', () => {
        const { FzfCtor } = createAwesompleteSubclass();
        const input = { value: '', _ul: createMockElement('ul') };
        const options = { list: ['Fate/stay [UBW] (TV)'], minChars: 1, maxItems: 5 };
        new FzfCtor(input, options, false);

        assert.equal(options.filter('Fate/stay [UBW] (TV)', '[UBW]'), true);
        assert.equal(options.filter('Fate/stay [UBW] (TV)', '(TV)'), true);
        assert.equal(options.filter('Fate/stay [UBW] (TV)', '[missing]'), false);
    });

    it('unbinds awesomplete-open listener via cleanupFzfAwesompleteListeners', () => {
        const { FzfCtor } = createAwesompleteSubclass();
        const input = { value: '', _ul: createMockElement('ul') };
        const instance = new FzfCtor(input, { list: ['Naruto'], minChars: 1, maxItems: 5 }, true);

        assert.ok(inputListeners.has('awesomplete-open'));
        cleanupFzfAwesompleteListeners(instance);
        assert.equal(inputListeners.has('awesomplete-open'), false);
    });
});
