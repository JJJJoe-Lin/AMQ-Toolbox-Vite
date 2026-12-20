export interface FzfItemBase {
    index: number;
    name: string;
    normalized: string;
    indexMap: number[] | null;
}

export interface FzfMatchEntry {
    item: FzfItemBase;
    positions: Set<number>;
    start: number;
    end: number;
    matched: number;
    score: number;
    basic_score: number;
    getNormScore(value: string): number;
}

export interface IFzfMatcher {
    find(value: string): FzfMatchEntry[];
    extendedFind(input: string, limit?: number): FzfMatchEntry[];
    dispose(): void;
}

const NORMALIZE_RULES = [
    { input: "ä@âàáạåā", output: "a" },
    { input: "ß", output: "b" },
    { input: "č", output: "c" },
    { input: "éêëèæē", output: "e" },
    { input: "í", output: "i" },
    { input: "ñ", output: "n" },
    { input: "ōóòöôøΦ", output: "o" },
    { input: "ūûúùüǖ", output: "u" },
    { input: "×", output: "x" },
    { input: "²", output: "2" },
    { input: "³", output: "3" },
    { input: "’", output: "'" },
    { input: "★☆·♥∽・〜†♪→␣", output: " " },
];

const RULE_MAP = new Map<string, string>();
for (const rule of NORMALIZE_RULES) {
    for (const c of rule.input) {
        RULE_MAP.set(c, rule.output);
    }
}

export function NormalizeNameWithMap(name: string): { normalized: string; indexMap: number[] | null } {
    let normalized = "";
    const indexMap: number[] = [];
    let prevWasSpace = false;
    for (let i = 0; i < name.length; ++i) {
        const mapped = RULE_MAP.get(name[i]) ?? name[i];
        if (/\s/.test(mapped)) {
            if (prevWasSpace) {
                continue;
            }
            normalized += ' ';
            indexMap.push(i);
            prevWasSpace = true;
        } else {
            normalized += mapped;
            indexMap.push(i);
            prevWasSpace = false;
        }
    }
    return {
        normalized,
        indexMap: normalized.length === name.length ? null : indexMap,
    };
}

export function NormalizeName(name: string): string {
    return NormalizeNameWithMap(name).normalized;
}

export function BuildTerms(input: string): string[] {
    input = input.trim();
    if (input.length === 0) {
        return [];
    }
    input = input.replace(/\\ /g, "\t");
    const terms = input.split(/ +/);
    for (let i = 0; i < terms.length; ++i) {
        terms[i] = terms[i].replace(/\t/g, " ");
    }
    return terms;
}
