/**
 * Chunk-level query bitmap cache inspired by junegunn/fzf (src/cache.go).
 *
 * Each chunk holds up to CHUNK_SIZE (128) items represented as a 4 x uint32 bitmap.
 * For incremental queries (typing or backspacing), `search()` finds the longest cached
 * prefix or suffix so matching only inspects the already-narrowed candidate subset.
 */

export const CHUNK_SIZE = 128;
export const CHUNK_WORDS = CHUNK_SIZE / 32; // 4 x 32-bit words

export function createChunkBitmap(): Uint32Array {
    return new Uint32Array(CHUNK_WORDS);
}

export function setBitmapBit(bitmap: Uint32Array, index: number): void {
    bitmap[index >>> 5] |= 1 << (index & 31);
}

export function isBitmapEmpty(bitmap: Uint32Array): boolean {
    return (bitmap[0] | bitmap[1] | bitmap[2] | bitmap[3]) === 0;
}

export class ChunkCache {
    private readonly chunks = new Map<number, Map<string, Uint32Array>>();
    private readonly maxKeysPerChunk: number;

    constructor(maxKeysPerChunk = 128) {
        this.maxKeysPerChunk = maxKeysPerChunk;
    }

    lookup(chunkIdx: number, key: string): Uint32Array | undefined {
        return this.chunks.get(chunkIdx)?.get(key);
    }

    /**
     * Find the cached bitmap for the longest prefix or suffix of `key`.
     * Because fuzzy matching is monotonic under substring extension, any item matching
     * `key` is guaranteed to match every prefix and suffix of `key`.
     */
    search(chunkIdx: number, key: string): Uint32Array | undefined {
        const chunkMap = this.chunks.get(chunkIdx);
        if (!chunkMap || key.length <= 1) {
            return undefined;
        }
        for (let len = key.length - 1; len >= 1; len--) {
            const prefix = chunkMap.get(key.slice(0, len));
            if (prefix !== undefined) {
                return prefix;
            }
            const suffix = chunkMap.get(key.slice(key.length - len));
            if (suffix !== undefined) {
                return suffix;
            }
        }
        return undefined;
    }

    add(chunkIdx: number, key: string, bitmap: Uint32Array): void {
        if (key.length === 0) {
            return;
        }
        let chunkMap = this.chunks.get(chunkIdx);
        if (!chunkMap) {
            chunkMap = new Map<string, Uint32Array>();
            this.chunks.set(chunkIdx, chunkMap);
        }
        if (chunkMap.has(key)) {
            chunkMap.delete(key);
        } else if (chunkMap.size >= this.maxKeysPerChunk) {
            const oldestKey = chunkMap.keys().next().value;
            if (oldestKey !== undefined) {
                chunkMap.delete(oldestKey);
            }
        }
        chunkMap.set(key, bitmap);
    }

    clear(): void {
        this.chunks.clear();
    }

    get size(): number {
        let total = 0;
        for (const chunkMap of this.chunks.values()) {
            total += chunkMap.size;
        }
        return total;
    }
}
