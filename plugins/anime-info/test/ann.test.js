import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { AnnClient, parseAnnDocument } from '../src/ann.ts';

function createMockInfo(attrs, textContent = '', children = []) {
    return {
        getAttribute: (name) => (name in attrs ? attrs[name] : null),
        getElementsByTagName: (tag) => (tag === 'img' ? children : []),
        textContent,
    };
}

function createMockDoc(infoElements) {
    return {
        getElementsByTagName: (tag) => (tag === 'info' ? infoElements : []),
    };
}

describe('parseAnnDocument', () => {
    it('extracts JP title, TW title, and full-size Picture URL, skipping Latin/romaji JA entries', () => {
        const doc = createMockDoc([
            createMockInfo({
                type: 'Picture',
                src: 'https://cdn.animenewsnetwork.com/thumbnails/fit200x200/encyc/A12345-67890.jpg',
            }),
            createMockInfo({ type: 'Alternative title', lang: 'JA' }, 'Shingeki no Kyojin'),
            createMockInfo({ type: 'Alternative title', lang: 'JA' }, '進撃の巨人'),
            createMockInfo({ type: 'Alternative title', lang: 'ZH-TW' }, '進擊的巨人'),
            createMockInfo({ type: 'Alternative title', lang: 'JA' }, 'しんげきのきょじん'),
        ]);

        assert.deepEqual(parseAnnDocument(doc), {
            jpTitle: '進撃の巨人',
            twTitle: '進擊的巨人',
            imageUrl: 'https://cdn.animenewsnetwork.com/images/encyc/A12345-67890.jpg',
        });
    });

    it('matches katakana/hiragana-only Japanese titles and ignores Latin-only JA titles', () => {
        const katakanaDoc = createMockDoc([
            createMockInfo({ type: 'Alternative title', lang: 'JA' }, 'Sword Art Online'),
            createMockInfo({ type: 'Alternative title', lang: 'JA' }, 'ソードアート・オンライン'),
        ]);
        assert.equal(parseAnnDocument(katakanaDoc).jpTitle, 'ソードアート・オンライン');

        const latinOnlyDoc = createMockDoc([
            createMockInfo({ type: 'Alternative title', lang: 'JA' }, 'Sword Art Online'),
        ]);
        assert.equal(parseAnnDocument(latinOnlyDoc).jpTitle, '');
    });

    it('falls back to child <img> src when Picture has no src attribute', () => {
        const doc = createMockDoc([
            createMockInfo({ type: 'Picture' }, '', [
                createMockInfo({ src: 'https://cdn.animenewsnetwork.com/thumbnails/small.jpg' }),
                createMockInfo({ src: 'https://cdn.animenewsnetwork.com/thumbnails/large.jpg' }),
            ]),
        ]);

        assert.deepEqual(parseAnnDocument(doc), {
            jpTitle: '',
            twTitle: '',
            imageUrl: 'https://cdn.animenewsnetwork.com/thumbnails/large.jpg',
        });
    });

    it('returns empty strings when no matching info elements exist', () => {
        const doc = createMockDoc([
            createMockInfo({ type: 'Genres' }, 'Action'),
        ]);

        assert.deepEqual(parseAnnDocument(doc), {
            jpTitle: '',
            twTitle: '',
            imageUrl: '',
        });
    });
});

describe('AnnClient', () => {
    let origFetch;
    let origDOMParser;

    beforeEach(() => {
        origFetch = globalThis.fetch;
        origDOMParser = globalThis.DOMParser;
    });

    afterEach(() => {
        globalThis.fetch = origFetch;
        if (origDOMParser === undefined) {
            delete globalThis.DOMParser;
        } else {
            globalThis.DOMParser = origDOMParser;
        }
    });

    it('fetches, parses, and caches ANN data by annId', async () => {
        let fetchCount = 0;
        globalThis.fetch = async (url) => {
            fetchCount++;
            assert.equal(url, 'https://cdn.animenewsnetwork.com/encyclopedia/api.xml?anime=42');
            return { ok: true, text: async () => '<ann/>' };
        };
        globalThis.DOMParser = class {
            parseFromString() {
                return createMockDoc([
                    createMockInfo({ type: 'Alternative title', lang: 'JA' }, 'テスト'),
                ]);
            }
        };

        const client = new AnnClient();
        const first = await client.getAnimeInfo(42);
        const second = await client.getAnimeInfo(42);

        assert.equal(fetchCount, 1);
        assert.deepEqual(first, { jpTitle: 'テスト', twTitle: '', imageUrl: '' });
        assert.deepEqual(second, first);
    });

    it('returns null when HTTP response is not ok and does not cache failures', async () => {
        let fetchCount = 0;
        globalThis.fetch = async () => {
            fetchCount++;
            return { ok: false, status: 503, text: async () => '' };
        };

        const client = new AnnClient();
        assert.equal(await client.getAnimeInfo(99), null);
        assert.equal(await client.getAnimeInfo(99), null);
        assert.equal(fetchCount, 2);
    });

    it('returns null immediately when external AbortSignal is already aborted', async () => {
        let fetchCalled = false;
        globalThis.fetch = async () => {
            fetchCalled = true;
            return { ok: true, text: async () => '' };
        };

        const controller = new AbortController();
        controller.abort();

        const client = new AnnClient();
        assert.equal(await client.getAnimeInfo(42, controller.signal), null);
        assert.equal(fetchCalled, false);
    });

    it('reads from and writes to persistent storage without refetching', async () => {
        const backingStore = new Map();
        const storage = {
            get: (id) => backingStore.get(id),
            set: (id, info) => backingStore.set(id, info),
        };

        let fetchCount = 0;
        globalThis.fetch = async () => {
            fetchCount++;
            return { ok: true, text: async () => '<ann/>' };
        };
        globalThis.DOMParser = class {
            parseFromString() {
                return createMockDoc([
                    createMockInfo({ type: 'Alternative title', lang: 'JA' }, '進撃の巨人'),
                ]);
            }
        };

        const client1 = new AnnClient(storage);
        const first = await client1.getAnimeInfo(14950);
        assert.equal(fetchCount, 1);
        assert.deepEqual(backingStore.get(14950), first);

        // Fresh client instance simulates a page reload
        const client2 = new AnnClient(storage);
        const second = await client2.getAnimeInfo(14950);
        assert.equal(fetchCount, 1);
        assert.deepEqual(second, first);
    });

    it('refetches if persistent storage contains invalid data', async () => {
        const backingStore = new Map([[7, { corrupted: true }]]);
        const storage = {
            get: (id) => backingStore.get(id),
            set: (id, info) => backingStore.set(id, info),
        };

        let fetchCount = 0;
        globalThis.fetch = async () => {
            fetchCount++;
            return { ok: true, text: async () => '<ann/>' };
        };
        globalThis.DOMParser = class {
            parseFromString() {
                return createMockDoc([
                    createMockInfo({ type: 'Alternative title', lang: 'JA' }, 'テスト'),
                ]);
            }
        };

        const client = new AnnClient(storage);
        const result = await client.getAnimeInfo(7);
        assert.equal(fetchCount, 1);
        assert.deepEqual(result, { jpTitle: 'テスト', twTitle: '', imageUrl: '' });
        assert.deepEqual(backingStore.get(7), result);
    });
});
