# AMQ Custom Autocomplete

Userscript plugin for [AMQ-Toolbox-Vite](../../README.md) that customizes Anime Music Quiz's answer autocomplete with fuzzy matching, multi-term search, acronym support, and input UX improvements.

## Options

| Option | Values | Description |
|---|---|---|
| **Match Algorithm** | `Origin(AMQ)` · `FZF (Original)` · `FZF (Custom)` | Switches between AMQ's built-in autocomplete, the original `fzf@0.5.2`-based engine (`CustomFzf`), and the custom native TypeScript engine (`CustomFzfV2`). |
| **Auto select the first matched answer** (`autoFirst`) | `true` / `false` | Automatically highlights the top suggestion in the dropdown. |
| **Can redo after select a answer** (`redo`) | `true` / `false` | Replaces input via `execCommand('insertText')` so `Ctrl-Z` can undo back to your previous text after picking a suggestion. |

## Project Structure

```text
plugins/custom-autocomplete/
├── src/
│   ├── main.ts                  # AMQ plugin registration, options, Awesomplete hooks
│   ├── FZF_AmqAwesomeplete.ts   # Awesomplete adapter, safe HTML <mark> highlight & HSL coloring
│   ├── fzf.ts                   # FZF (Original): CustomFzf backed by fzf@0.5.2
│   ├── fzf_v2.ts                # FZF (Custom): CustomFzfV2 orchestrating algo + ChunkCache
│   └── fzf/
│       ├── common.ts            # Shared interfaces (IFzfMatcher), NormalizeNameWithMap, BuildTerms
│       ├── algo.ts              # Custom Smith-Waterman fuzzy matcher (junegunn/fzf V2 port + extensions)
│       └── cache.ts             # Chunk-level bitmap cache (ChunkCache)
├── demo/                        # Side-by-side Vite demo comparing FZF (Original) vs FZF (Custom)
├── test/                        # Node test runner unit tests
├── vite.config.ts               # Userscript build config (outputs to script/)
└── vite.demo.config.ts          # Standalone demo web config (127.0.0.1:5174)
```

---

## Text Normalization & Query Parsing

Defined in [`src/fzf/common.ts`](./src/fzf/common.ts) and [`src/fzf/algo.ts`](./src/fzf/algo.ts):

1. **Symbol & whitespace normalization (`NormalizeNameWithMap`)**:
   - Maps common anime-title symbols and accents (e.g. `× → x`, `² → 2`, `³ → 3`, `’ → '`, `★☆·♥∽・〜†♪→␣ → space`) and collapses consecutive whitespace into a single space.
   - Records an `indexMap` when string length changes so match positions on the normalized string map back to exact character indices in the original title for `<mark>` highlighting.
2. **Unicode diacritic normalization (`normalizeRune`)**:
   - Strips Latin combining diacritics via NFD normalization plus special mappings (`Ø → O`, `Đ → D`, `Ł → L`, `ß → s`, etc.) so queries like `okami` match `Ōkami-san` and `garcon` matches `Garçon`.
   - Leaves non-Latin scripts (including Japanese kana dakuten/handakuten such as `が` vs `か`) intact.
3. **Multi-term parsing (`BuildTerms`)**:
   - Splits input on spaces into independent AND-ed terms (`"steins gate"` → `["steins", "gate"]`).
   - Supports escaped spaces (`"art\\ online"` → `["art online"]`) to match a literal space inside a single term.

---

## `FZF (Custom)` Algorithm (`CustomFzfV2`)

`CustomFzfV2` combines a TypeScript port of [`junegunn/fzf`'s](https://github.com/junegunn/fzf) Smith-Waterman `FuzzyMatchV2` algorithm and chunk bitmap cache with several ranking extensions tailored for anime titles.

### 1. Scoring Constants

| Constant | Value | Meaning |
|---|---:|---|
| `SCORE_MATCH` | `16` | Base score for each matched character |
| `SCORE_GAP_START` | `-3` | Penalty for starting a gap between matched characters |
| `SCORE_GAP_EXTENSION` | `-1` | Penalty for each additional character in a gap |
| `BONUS_BOUNDARY_WHITE` | `10` | Boundary after whitespace (or start of string) |
| `BONUS_BOUNDARY_DELIMITER` | `9` | Boundary after delimiter (`/ , : ; \|`) |
| `BONUS_BOUNDARY` | `8` | Boundary after non-word punctuation (`-`, `'`, `!`, etc.) |
| `BONUS_NON_WORD` | `8` | Matching a non-word or delimiter character itself |
| `BONUS_CAMEL_123` | `7` | `lower → UPPER` (CamelCase) or `non-digit → digit` transition |
| `BONUS_CONSECUTIVE` | `4` | Minimum bonus for consecutive matched characters |
| `BONUS_FIRST_CHAR_MULTIPLIER` | `2` | Multiplier applied to the first matched character's boundary bonus |
| `BONUS_TARGET_START` | `1` | Extra bonus when the match starts at index `0` of the title |
| `SCORE_NEXT_WORD_JUMP` | `-1` | Jump penalty when jumping to the next word from a non-consecutive match |
| `SCORE_NEXT_WORD_JUMP_CONSECUTIVE` | `-3` | Jump penalty when jumping to the next word out of a consecutive run (`C === 2`) |
| `SCORE_NEXT_WORD_JUMP_CONSECUTIVE_EXT` | `-1` | Additional jump penalty per extra consecutive char when `C > 2` (`-3 - (C - 2)`) |
| `SCORE_CONSECUTIVE_AFTER_JUMP` | `-2` | One-time penalty when matching a consecutive non-word-start char right after a jump |
| `BONUS_AFTER_PREV_START` | `2` | Multi-term positional bonus when term `t` starts after term `t - 1`'s `start` |
| `BONUS_AFTER_PREV_END` | `4` | Additional multi-term bonus when term `t` starts at or after term `t - 1`'s `end` |
| `SCORE_EXTRA_CHAR` | `-16` | Penalty for skipping an extra (unmatched) character in the query (`M >= 5`, up to 1 per term) |
| `SCORE_UNMATCHED_CHAR` | `-0.2` | Length penalty per unmatched character in the title (applied in fixed-point tenths) |
| `SCORE_SCALE` | `10` | Fixed-point scale factor applied in `CustomFzfV2` (`finalScore = rawScore * 10 - round(unmatched * 2)`) |

### 2. Single-Term Matching (`fuzzyMatchV2` in [`src/fzf/algo.ts`](./src/fzf/algo.ts))

Matching runs in four phases using a reusable pre-allocated `Slab` (`Int16Array` + `Int32Array`) for zero per-call heap allocations (falling back to linear-space `fuzzyMatchV1` if `9N + 2NM` exceeds slab capacity):

1. **Phase 0 — Fast ASCII pre-check (`asciiFuzzyIndex`)**:
   - Quickly rejects non-matching ASCII titles in a single scan and skips characters before the first possible match of `pattern[0]`.
2. **Phase 1 — Single-pass scan & Row 0 (`H0`, `C0`)**:
   - Computes per-character boundary bonus `B[pos]`, word ID `W[pos]`, and jump-target flags `WS[pos]`.
   - Computes first occurrence indices `F[0..M-1]` and last occurrence `lastIdx` of `pattern[M-1]`.
   - Populates Row 0 (`H0[pos]`) for `pattern[0]`, adding `BONUS_TARGET_START` at `pos === 0` and multi-term positional bonuses when `prevStart` / `prevEnd` are provided.
   - Records the best Row-0 match per word in `prevWordScore` / `prevWordCol`.
3. **Phase 2 — Smith-Waterman DP (`H`, `C`)**:
   - Fills rows `1..M-1` across `[F[rowIdx]..lastIdx]` comparing diagonal matches (`H[row - 1, col - 1] + SCORE_MATCH + bonus`), consecutive `firstBonus` propagation, next-word-initial jumps, and left gap extensions (`SCORE_GAP_START` / `SCORE_GAP_EXTENSION`).
   - Tracks `curWordScore` / `curWordCol` per word for the next row.
4. **Phase 3 — Exact Backtracking**:
   - Walks backward from `(M - 1, maxScorePos)` to collect `start` and matched `positions`.
   - Cells reached via a next-word jump encode their source column as `-(srcCol + 1)` in `C` (where normal consecutive counts are `>= 0`), allowing O(1) exact backtracking directly to `srcCol`.

### 3. Customizations Over Upstream `junegunn/fzf`

1. **Row-0 `max(score, gapScore)` fix**:
   - Upstream `fzf` unconditionally overwrites `H0[pos]` whenever `T[pos] === pattern[0]`, which causes a repeated lowercase occurrence of the first letter (e.g., the second `a` in **`A`**`tt`**`a`**`ck on Titan` for `"aot"`) to reset the carried word-start score from `31` down to `16`.
   - Keeping `gapScore` whenever `score < gapScore` preserves the higher word-start score.
2. **Target-start bonus (`BONUS_TARGET_START = +1`)**:
   - Rewards matches beginning at `pos === 0` so titles starting with the query outrank identical matches appearing later in a title.
3. **Next-word-initial, CamelCase, and delimiter jumps (acronym support)**:
   - Word starts (`WS[pos] = 1`) trigger on transitions from whitespace/punctuation/delimiters as well as CamelCase uppercase (`currClass === CHAR_UPPER && prevClass !== CHAR_UPPER`, keeping ALL-CAPS runs like `GUNDAM` as a single word).
   - Delimiters (`/ , : ; |`) are marked `WS[pos] = 2` attached to the preceding word (without incrementing `wordCount`), so queries can either jump through a delimiter (`s;g` → `Steins;Gate`, `f/s` → `Fate/stay night`, `n:s` → `Naruto: Shippuuden`) or skip over it (`ns` → `Naruto: Shippuuden`, `fmab` → `Fullmetal Alchemist: Brotherhood`).
   - When jumping from a **non-consecutive** match (`C <= 1`), the jump penalty is `SCORE_NEXT_WORD_JUMP` (`-1`) — keeping pure contiguous prefixes (`Dallos`) slightly ahead of pure word-initial acronyms (`Date A Live`) while still eliminating multi-character word gaps.
   - When jumping out of a **consecutive** run (`C > 1`), the jump incurs `SCORE_NEXT_WORD_JUMP_CONSECUTIVE` (`-3`) plus `SCORE_NEXT_WORD_JUMP_CONSECUTIVE_EXT` (`-1`) for each extra consecutive char beyond `2` (`-4` for `C = 3`, `-5` for `C = 4`, etc.), and matching a consecutive non-word-start character immediately after a jump incurs `SCORE_CONSECUTIVE_AFTER_JUMP` (`-2`). This keeps pure acronyms (`afoo bfoo cfoo` / `afoo bfoo cfoo dfoo`) ahead of mixed prefix+jump matches in both directions (`abfoo cfoo`, `afoo bcfoo`, `abcfoo dfoo`).
   - Skipping an entire word (e.g. word 0 → word 2) still pays normal gap penalties.
4. **In-DP multi-term positional bonuses**:
   - For multi-term queries (`"a b"`), `CustomFzfV2` passes the previous term's `(lastStart, lastEnd)` into `fuzzyMatchV2` for the next term.
   - Row 0 adds `+BONUS_AFTER_PREV_START` (`+2`) when `pos > prevStart` and `+BONUS_AFTER_PREV_END` (`+4`) when `pos >= prevEnd`.
   - Eliminates the need for a secondary concatenated matching pass, keeps `ChunkCache` valid, and ensures DP picks and highlights the in-order occurrence (e.g., `"a b"` on `"Bfoo Afoo Bbar"` highlights `Afoo` and `Bbar`).
5. **Fixed-point length penalty (`SCORE_SCALE = 10`, `SCORE_UNMATCHED_CHAR = -0.2`)**:
   - After all terms match, `CustomFzfV2` scales each entry's score to integer tenths and subtracts `Math.round(unmatched * (-SCORE_UNMATCHED_CHAR) * SCORE_SCALE)` (`2` tenths per unmatched char by default):
     ```ts
     entry.score = Math.max(1, rawScore * 10 - Math.round(Math.max(0, normalized.length - queryLen) * 2));
     ```
   - Equivalent to `-0.2` per unmatched character using exact integer arithmetic (no floating-point drift and no step cliffs).
6. **Lazy extra-character (insertion typo) fallback (`SCORE_EXTRA_CHAR = -16`, `MIN_TERM_LEN_FOR_SKIP = 5`)**:
   - `CustomFzfV2` always runs the fast 0-skip pass first (using `cache`).
   - Only when a term has length `>= 5` **and** there is no exact match or the top exact match has a normalized score `< 0.5` (`LAZY_SKIP_NORM_THRESHOLD`) does it lazily run a 1-skip fallback pass (`fuzzyMatchV2WithSkips` with `skipCache`).
   - Uses a fast `O(N)` 1-skip ASCII pre-check (`asciiFuzzyCheckWithSkips`), a 2-layer Smith-Waterman DP (`s = 0` exact, `s = 1` with 1 skipped query char), and an explicit parent action table `P` for exact backtracking.
   - Tolerates an extra character at the start (`xfoobar`), middle (`fooxbar`), or end (`foobarx`), as well as adjacent transpositions (`naurto` → `Naruto`), with zero speed overhead on clean queries and strict cache monotonicity across the `M < 5` / `M >= 5` threshold.

### 4. Chunk Bitmap Cache (`ChunkCache` in [`src/fzf/cache.ts`](./src/fzf/cache.ts))

- Items are grouped into fixed chunks of `CHUNK_SIZE = 128`, each represented by a `4 × Uint32Array` bitmap (16 bytes per cached key per chunk).
- Because fuzzy matching is monotonic under substring extension, typing incrementally (`s → sw → swo → sword`) or backspacing looks up the exact cached bitmap or the longest cached prefix/suffix (`cache.search`) and only runs `fuzzyMatchV2` on candidate bits still set in the bitmap.
- For multi-term queries, cached bitmaps of subsequent terms are bitwise-ANDed (`activeMask & cachedMask`) to prune non-matching candidates before running DP.
- Each chunk enforces a per-chunk LRU cap (`maxKeysPerChunk = 128`) and clears on `dispose()`.

### 5. Final Sorting & Highlight Coloring

Matched entries (`entry.matched === terms.length`) are sorted by:
1. `score` descending (higher fixed-point score first)
2. `item.normalized.length` ascending (shorter title first)
3. `start` ascending (earlier first matched character)

In [`FZF_AmqAwesomeplete.ts`](./src/FZF_AmqAwesomeplete.ts), `getNormScore(normalizedQuery)` normalizes the score into `[0, 1]` and maps it to a red-to-green HSL color (`hue = 120 * normScore²`), while adjacent matched character positions are merged into `<mark>` tags with HTML escaping.

---

## `FZF (Original)` vs `FZF (Custom)`

| Aspect | `FZF (Original)` (`src/fzf.ts`) | `FZF (Custom)` (`src/fzf_v2.ts`) |
|---|---|---|
| Matcher | `fzf@0.5.2` | Native TS `junegunn/fzf` V2 port + extensions |
| Caching | Staggered 26-letter pre-filter `finder_map` | Per-chunk `128`-item bitmap cache (`ChunkCache`) |
| Multi-term ordering | Secondary `basicMatch` pass on concatenated terms | In-DP positional bonuses (`+2` / `+4`) in single pass |
| Acronym matching | Standard gap penalties across words | Next-word / CamelCase / delimiter jump + Row-0 fix |
| Length preference | Tiebreaker only | Smooth fixed-point penalty (`score * 10 - unmatched`) |
| Unicode diacritics | Static `NORMALIZE_RULES` map | `NORMALIZE_RULES` + full NFD Latin `normalizeRune` |

---

## Development, Tests & Demo

Run from the repository root:

```bash
# Run unit tests (Node test runner)
npm -w plugins/custom-autocomplete test

# Typecheck and build userscript -> plugins/custom-autocomplete/script/custom-autocomplete.user.js
npm -w plugins/custom-autocomplete run build

# Launch side-by-side comparison demo web app at http://127.0.0.1:5174/
npm -w plugins/custom-autocomplete run demo

# Build demo bundle -> plugins/custom-autocomplete/demo/dist/ (git-ignored)
npm -w plugins/custom-autocomplete run demo:build
```

The demo automatically loads `demo/data/amq-anime-list.json` (git-ignored) if present, and also provides a **Load JSON…** button to test any JSON array of title strings.

---

## Third-Party Licenses

See [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md) for the MIT license notice for [junegunn/fzf](https://github.com/junegunn/fzf) and the BSD 3-Clause license notice for [fzf](https://github.com/ajitid/fzf-for-js).
