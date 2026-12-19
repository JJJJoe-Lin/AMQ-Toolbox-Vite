export interface AnnAnimeInfo {
    jpTitle: string;
    twTitle: string;
    imageUrl: string;
}

export interface AnnCacheStorage {
    get(annId: number): AnnAnimeInfo | undefined;
    set(annId: number, info: AnnAnimeInfo): void;
}

function isValidAnnAnimeInfo(value: unknown): value is AnnAnimeInfo {
    if (!value || typeof value !== 'object') {
        return false;
    }
    const obj = value as Record<string, unknown>;
    return (
        typeof obj.jpTitle === 'string' &&
        typeof obj.twTitle === 'string' &&
        typeof obj.imageUrl === 'string'
    );
}

const ANN_API_PREFIX = 'https://cdn.animenewsnetwork.com/encyclopedia/api.xml?anime=';
const ANN_IMAGE_PREFIX = 'https://cdn.animenewsnetwork.com/images/encyc/';
const FETCH_TIMEOUT_MS = 5000;
const JAPANESE_SCRIPT_REGEX = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF65-\uFF9F]/;
const CJK_REGEX = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;

interface XmlElementLike {
    getAttribute(name: string): string | null;
    getElementsByTagName(name: string): ArrayLike<XmlElementLike>;
    textContent: string | null;
}

export interface XmlDocumentLike {
    getElementsByTagName(name: string): ArrayLike<XmlElementLike>;
}

export function parseAnnDocument(doc: XmlDocumentLike): AnnAnimeInfo {
    let jpTitle = '';
    let twTitle = '';
    let imageUrl = '';

    const infoElements = doc.getElementsByTagName('info');
    for (let i = 0; i < infoElements.length; ++i) {
        const info = infoElements[i];
        const type = info.getAttribute('type');

        if (type === 'Picture' && !imageUrl) {
            const src = info.getAttribute('src');
            if (src) {
                const filename = src.split('/').pop();
                if (filename) {
                    imageUrl = ANN_IMAGE_PREFIX + filename;
                }
            } else {
                const imgs = info.getElementsByTagName('img');
                if (imgs.length > 0) {
                    const lastSrc = imgs[imgs.length - 1].getAttribute('src');
                    if (lastSrc) {
                        imageUrl = lastSrc;
                    }
                }
            }
        } else if (type === 'Alternative title') {
            const lang = info.getAttribute('lang');
            const text = info.textContent?.trim() ?? '';
            if (!text) {
                continue;
            }
            if (lang === 'JA' && !jpTitle && JAPANESE_SCRIPT_REGEX.test(text)) {
                jpTitle = text;
            } else if (lang === 'ZH-TW' && !twTitle && CJK_REGEX.test(text)) {
                twTitle = text;
            }
        }
    }

    return { jpTitle, twTitle, imageUrl };
}

export function parseAnnXml(xmlText: string): AnnAnimeInfo {
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    return parseAnnDocument(doc);
}

export class AnnClient {
    private readonly storage: AnnCacheStorage;

    constructor(storage: AnnCacheStorage = new Map<number, AnnAnimeInfo>()) {
        this.storage = storage;
    }

    async getAnimeInfo(annId: number, signal?: AbortSignal): Promise<AnnAnimeInfo | null> {
        const cached = this.storage.get(annId);
        if (isValidAnnAnimeInfo(cached)) {
            return cached;
        }

        const controller = new AbortController();
        const onExternalAbort = () => controller.abort();
        if (signal) {
            if (signal.aborted) {
                return null;
            }
            signal.addEventListener('abort', onExternalAbort, { once: true });
        }

        const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
        try {
            const res = await fetch(ANN_API_PREFIX + annId, { signal: controller.signal });
            if (!res.ok) {
                console.warn(`[Anime Info] ANN API returned ${res.status} for annId=${annId}`);
                return null;
            }
            const xmlText = await res.text();
            const info = parseAnnXml(xmlText);
            this.storage.set(annId, info);
            return info;
        } catch (err) {
            if ((err as Error)?.name !== 'AbortError') {
                console.warn(`[Anime Info] Failed to fetch ANN data for annId=${annId}`, err);
            }
            return null;
        } finally {
            clearTimeout(timeoutId);
            signal?.removeEventListener('abort', onExternalAbort);
        }
    }
}
