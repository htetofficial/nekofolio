/**
 * Neko Phonetic IME — Hybrid Romanized Burmese (Myanglish) -> Myanmar Unicode Engine
 *
 * 7-Stage Offline Architecture:
 *   1. Input Normalizer (case-insensitive, folds diacritics & separators `' - ့`, supports numeric tones 1/2/3)
 *   2. Rule Engine (88 onsets x 78 rimes + 10 independent vowels + tall-AA formatting + NFC normalization)
 *   3. Dictionary Trie Engine (3,349+ Myanmar words/phrases, 7,541+ Myanglish aliases, 379 context pairs)
 *   4. Dynamic Programming Segmentation (splits unspaced Myanglish like `naykaunglar`, `sa yay nay tal`)
 *   5. Context-Aware Bigram Reranker (uses preceding Myanmar word before caret: `ထမင်း`+`sa`->`စား`, `ဗိုက်`+`sa`->`ဆာ`)
 *   6. Smart Mixed Mode (preserves English words, URLs, emails & acronyms in `ma net phyan meeting shi tal`)
 *   7. Personal Adaptive Learning (records user candidate selections & custom entries, paused in passwords)
 *
 * Data provenance: neko-myanglish-rule-engine-v0.1.0 + DatarrX (CC BY-SA 4.0) + ye-kyaw-thu/myRoman (Apache-2.0) + mya2rom (CC BY-SA 4.0).
 */

import rawBundle from "../assets/neko-myanglish-data.json" with { type: "json" };

export interface MyanglishEntry {
  text: string;
  aliases: string[];
  category?: string;
  priority?: number;
}

export interface MyanglishLearningEntry {
  input: string;
  text: string;
  count: number;
}

export type MyanglishCandidateSource =
  | "dictionary"
  | "custom"
  | "rule"
  | "segmented"
  | "prefix"
  | "raw";

export interface MyanglishCandidate {
  text: string;
  cost: number;
  source: MyanglishCandidateSource;
  key: string;
  segments: string[];
  completion?: string;
}

export type MyanglishTypingMode = "myanglish" | "mixed" | "live";

export interface MyanglishEngineOptions {
  limit?: number;
  beamWidth?: number;
  maxTokenLength?: number;
  allowRules?: boolean;
  allowSegmentation?: boolean;
  includeRules?: boolean;
  includeSegmented?: boolean;
  mode?: "myanglish" | "mixed";
  digits?: boolean;
  punctuation?: boolean;
  preserveWords?: string[];
  customEntries?: MyanglishEntry[];
  learning?: MyanglishLearningEntry[];
  /** Previous Myanmar text/word immediately before cursor for context-aware candidate ranking */
  prevMyanmarContext?: string;
}

interface RuleItem {
  aliases: string[];
  output: string;
  cost: number;
  group?: string;
}

interface RulesData {
  onsets: RuleItem[];
  rimes: RuleItem[];
  independent: RuleItem[];
  tallAaBases: string[];
  digits: Record<string, string>;
  punctuation: Record<string, string>;
  contextPairs: Array<[string, string, number]>;
}

interface BundleShape {
  version: string;
  stats: Record<string, number>;
  rules: RulesData;
  lexicon: MyanglishEntry[];
}

const bundle = rawBundle as unknown as BundleShape;
export const MYANGLISH_RULES: RulesData = bundle.rules;
export const MYANGLISH_LEXICON: MyanglishEntry[] = bundle.lexicon;
export const MYANGLISH_STATS = bundle.stats;

const MY_RE = /[\u1000-\u109F]/u;
const LATIN_KEY_RE = /^[a-z0-9]+$/;
const SAFE_MY_RE = /^[\u1000-\u109F\u200B\u0020]+$/u;
const TOKEN_RE =
  /(?:https?:\/\/|www\.)[^\s]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|[A-Za-z]+(?:[’'][A-Za-z]+)*[123]?|[0-9]+|\s+|[^\s]/gu;

const ENGLISH_PROTECTED = new Set(
  (
    "a an the i you he she it we they is are am was were be been being to of in on at for from with and or but not no yes " +
    "this that these those my your our their his her as by so if then than what when where who how why can could will would should " +
    "do does did done have has had hello hi thanks thank please okay ok meeting email app file software website computer internet " +
    "online offline data code coding keyboard phone test project team work school home office book read write love good night morning " +
    "day today tomorrow update download upload save open close new old document pdf word excel powerpoint neko github google apple " +
    "microsoft android windows macos linux ios ipad iphone api sdk ui ux ai chatgpt typescript javascript rust kotlin swift python video " +
    "audio call zoom link slide deck message report deadline version design review note sync cloud"
  ).split(" ")
);

const SOFT_ENGLISH = new Set("a i in on at an as by to or is no so he it we me my".split(" "));

export function normalizeMyanglishKey(s: string): string {
  return String(s)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[\s'’\-]/g, "");
}

function capInt(v: number | undefined, def: number, min: number, max: number): number {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.trunc(v))) : def;
}

interface TrieEntry {
  text: string;
  category: string;
  priority: number;
  key: string;
}

interface TrieNode {
  next: Map<string, TrieNode>;
  entries: TrieEntry[];
}

const makeNode = (): TrieNode => ({ next: new Map(), entries: [] });

function trieInsert(root: TrieNode, key: string, entry: TrieEntry) {
  let n = root;
  for (const c of key) {
    let child = n.next.get(c);
    if (!child) {
      child = makeNode();
      n.next.set(c, child);
    }
    n = child;
  }
  n.entries.push(entry);
}

function trieLookup(root: TrieNode, key: string): TrieNode | null {
  let n: TrieNode | undefined = root;
  for (const c of key) {
    n = n.next.get(c);
    if (!n) return null;
  }
  return n;
}

function uniqueCandidates(arr: MyanglishCandidate[], limit: number): MyanglishCandidate[] {
  const map = new Map<string, MyanglishCandidate>();
  for (const a of arr) {
    const old = map.get(a.text);
    if (!old || a.cost < old.cost) {
      map.set(a.text, a);
    }
  }
  return [...map.values()]
    .sort((a, b) => a.cost - b.cost || a.text.localeCompare(b.text, "en"))
    .slice(0, limit);
}

function formatOnsetRime(onset: string, rime: string): string {
  let suffix = rime;
  if (MYANGLISH_RULES.tallAaBases.includes(onset) && suffix.includes("ာ")) {
    suffix = suffix.replace(/ာ/g, "ါ");
  }
  return (onset + suffix).normalize("NFC");
}

const byOnset = new Map<string, RuleItem[]>();
const byRime = new Map<string, RuleItem[]>();
const byIndep = new Map<string, RuleItem[]>();

for (const [rows, targetMap] of [
  [MYANGLISH_RULES.onsets, byOnset],
  [MYANGLISH_RULES.rimes, byRime],
  [MYANGLISH_RULES.independent, byIndep],
] as Array<[RuleItem[], Map<string, RuleItem[]>]>) {
  for (const row of rows) {
    for (const alias of row.aliases) {
      let arr = targetMap.get(alias);
      if (!arr) {
        arr = [];
        targetMap.set(alias, arr);
      }
      arr.push(row);
    }
  }
}

const contextPairMap = new Map<string, number>(
  MYANGLISH_RULES.contextPairs.map(([a, b, score]) => [`${a}\0${b}`, score])
);

const TALL_SEGMENT_RE =
  /[\u1000-\u102A\u103F\u104E][\u102B-\u103E]*(?:\u1039[\u1000-\u1021][\u102B-\u103E]*)*[\u102B-\u1038\u103A]*/g;

function extractPrevMyanmarTokens(prevContext: string | undefined): string[] {
  if (!prevContext) return [];
  const trimmed = prevContext.trimEnd();
  if (!trimmed || !MY_RE.test(trimmed)) return [];
  const matches = trimmed.match(TALL_SEGMENT_RE) || [];
  if (matches.length === 0) return [];
  const tokens: string[] = [];
  const last1 = matches[matches.length - 1];
  if (last1) tokens.push(last1);
  if (matches.length >= 2) {
    tokens.push(matches.slice(-2).join(""));
  }
  const spaceWord = trimmed.split(/[\s\u200B]+/).pop();
  if (spaceWord && MY_RE.test(spaceWord) && !tokens.includes(spaceWord)) {
    tokens.push(spaceWord);
  }
  return tokens;
}

export class MyanglishPhoneticEngine {
  private root: TrieNode = makeNode();
  private learned = new Map<string, number>();
  private maxKey = 0;
  private defaults: Required<
    Pick<
      MyanglishEngineOptions,
      "limit" | "beamWidth" | "maxTokenLength" | "allowRules" | "allowSegmentation" | "mode" | "digits" | "punctuation"
    >
  >;

  constructor(options: MyanglishEngineOptions = {}) {
    this.defaults = {
      limit: capInt(options.limit, 8, 1, 100),
      beamWidth: capInt(options.beamWidth, 24, 2, 64),
      maxTokenLength: capInt(options.maxTokenLength, 96, 8, 128),
      allowRules: options.allowRules ?? true,
      allowSegmentation: options.allowSegmentation ?? true,
      mode: options.mode ?? "myanglish",
      digits: options.digits ?? false,
      punctuation: options.punctuation ?? false,
    };
    for (const entry of MYANGLISH_LEXICON) {
      this.addEntry(entry);
    }
    for (const custom of options.customEntries ?? []) {
      this.addEntry({ ...custom, priority: 10, category: "custom" });
    }
    if (options.learning) {
      this.importLearning(options.learning);
    }
  }

  addEntry({ text, aliases, category = "custom", priority = 10 }: MyanglishEntry): void {
    const clean = text.normalize("NFC");
    if (!clean || clean.length > 256 || !SAFE_MY_RE.test(clean) || !MY_RE.test(clean) || !Array.isArray(aliases)) {
      return;
    }
    const clampedPrio = capInt(priority, 9, 0, 10);
    for (const alias of aliases) {
      const key = normalizeMyanglishKey(alias);
      if (!key || !LATIN_KEY_RE.test(key) || key.length > 128) continue;
      trieInsert(this.root, key, { text: clean, category, priority: clampedPrio, key });
      if (key.length > this.maxKey) this.maxKey = key.length;
    }
  }

  learn(input: string, text: string): boolean {
    const k = normalizeMyanglishKey(input);
    const clean = text.normalize("NFC");
    if (!LATIN_KEY_RE.test(k) || k.length > 128 || !clean || clean.length > 256 || !SAFE_MY_RE.test(clean) || !MY_RE.test(clean)) {
      return false;
    }
    const key = `${k}\0${clean}`;
    this.learned.set(key, Math.min(40, (this.learned.get(key) ?? 0) + 1));
    return true;
  }

  exportLearning(): MyanglishLearningEntry[] {
    return [...this.learned.entries()].map(([k, count]) => {
      const [input, text] = k.split("\0");
      return { input, text, count };
    });
  }

  importLearning(rows: MyanglishLearningEntry[]): void {
    if (!Array.isArray(rows)) return;
    for (const r of rows.slice(0, 10000)) {
      if (!r || typeof r.input !== "string" || typeof r.text !== "string") continue;
      const key = normalizeMyanglishKey(r.input);
      const clean = r.text.normalize("NFC");
      if (LATIN_KEY_RE.test(key) && key.length <= 128 && SAFE_MY_RE.test(clean) && MY_RE.test(clean)) {
        this.learned.set(`${key}\0${clean}`, capInt(r.count, 1, 1, 40));
      }
    }
  }

  resetLearning(): void {
    this.learned.clear();
  }

  private getLearnedBoost(k: string, text: string): number {
    return Math.min(5, Math.log2(1 + (this.learned.get(`${k}\0${text}`) ?? 0)) * 1.5);
  }

  private getContextScore(prevTokens: string[], nextText: string): number {
    if (!prevTokens.length || !nextText) return 0;
    let best = 0;
    const nextFirstSyl = nextText.match(TALL_SEGMENT_RE)?.[0] || nextText;
    for (const prev of prevTokens) {
      const s1 = contextPairMap.get(`${prev}\0${nextText}`) ?? 0;
      const s2 = nextFirstSyl !== nextText ? (contextPairMap.get(`${prev}\0${nextFirstSyl}`) ?? 0) : 0;
      best = Math.max(best, s1, s2);
    }
    return best * 0.45;
  }

  private entriesToCandidates(node: TrieNode | null, k: string, prevTokens: string[] = []): MyanglishCandidate[] {
    if (!node) return [];
    return node.entries.map((x) => ({
      text: x.text,
      cost: Math.max(
        0.02,
        1 + (9 - x.priority) * 0.4 - this.getLearnedBoost(k, x.text) - this.getContextScore(prevTokens, x.text)
      ),
      source: x.category === "custom" ? "custom" : "dictionary",
      key: k,
      segments: [x.text],
    }));
  }

  exact(input: string, limit = 8, prevMyanmarContext?: string): MyanglishCandidate[] {
    const k = normalizeMyanglishKey(input);
    const prevTokens = extractPrevMyanmarTokens(prevMyanmarContext);
    return uniqueCandidates(
      this.entriesToCandidates(trieLookup(this.root, k), k, prevTokens),
      capInt(limit, 8, 1, 100)
    );
  }

  ruleCandidates(input: string, limit = 8, prevMyanmarContext?: string): MyanglishCandidate[] {
    const k = normalizeMyanglishKey(input);
    if (!LATIN_KEY_RE.test(k) || k.length > 18) return [];
    const prevTokens = extractPrevMyanmarTokens(prevMyanmarContext);
    const out: MyanglishCandidate[] = [];
    for (const r of byIndep.get(k) ?? []) {
      out.push({
        text: r.output,
        cost: 8 + r.cost - this.getContextScore(prevTokens, r.output),
        source: "rule",
        key: k,
        segments: [r.output],
      });
    }
    for (let split = 0; split < k.length; split++) {
      const left = k.slice(0, split);
      const right = k.slice(split);
      for (const a of byOnset.get(left) ?? []) {
        for (const b of byRime.get(right) ?? []) {
          const text = formatOnsetRime(a.output, b.output);
          out.push({
            text,
            cost: 8 + a.cost + b.cost - this.getContextScore(prevTokens, text),
            source: "rule",
            key: k,
            segments: [text],
          });
        }
      }
    }
    return uniqueCandidates(out, capInt(limit, 8, 1, 100));
  }

  private segment(key: string, beamWidth: number, maxTokenLength: number, prevTokens: string[]): MyanglishCandidate[] {
    const n = key.length;
    if (n < 2 || n > maxTokenLength) return [];
    const beams: MyanglishCandidate[][] = Array.from({ length: n + 1 }, () => []);
    beams[0] = [{ text: "", cost: 0, segments: [], source: "segmented", key }];

    for (let i = 0; i < n; i++) {
      if (!beams[i].length) continue;
      let node: TrieNode | undefined = this.root;
      for (let j = i; j < Math.min(n, i + this.maxKey); j++) {
        node = node.next.get(key[j]);
        if (!node) break;
        if (!node.entries.length) continue;
        const cands = uniqueCandidates(
          this.entriesToCandidates(node, key.slice(i, j + 1), i === 0 ? prevTokens : []),
          Math.min(beamWidth, 12)
        );
        for (const p of beams[i]) {
          const lastSeg = p.segments[p.segments.length - 1];
          for (const c of cands) {
            const ctxBonus = lastSeg ? (contextPairMap.get(`${lastSeg}\0${c.text}`) ?? 0) * 0.35 : 0;
            const cost = p.cost + c.cost + 1.2 - ctxBonus;
            beams[j + 1].push({
              text: p.text + c.text,
              cost,
              segments: [...p.segments, c.text],
              source: "segmented",
              key,
            });
          }
        }
        beams[j + 1] = uniqueCandidates(beams[j + 1], beamWidth);
      }
    }
    return beams[n].filter((x) => x.segments.length > 1);
  }

  candidates(input: string, opts: MyanglishEngineOptions = {}): MyanglishCandidate[] {
    const limit = capInt(opts.limit, this.defaults.limit, 1, 100);
    const beamWidth = capInt(opts.beamWidth, this.defaults.beamWidth, 2, 64);
    const maxTokenLength = capInt(opts.maxTokenLength, this.defaults.maxTokenLength, 8, 128);
    const allowRules = opts.allowRules ?? this.defaults.allowRules;
    const allowSegmentation = opts.allowSegmentation ?? this.defaults.allowSegmentation;

    const key = normalizeMyanglishKey(input);
    if (!key || !LATIN_KEY_RE.test(key) || key.length > maxTokenLength) return [];
    const prevTokens = extractPrevMyanmarTokens(opts.prevMyanmarContext);

    const exact = this.exact(key, limit, opts.prevMyanmarContext);
    const segmented =
      allowSegmentation && (!exact.length || opts.includeSegmented)
        ? this.segment(key, beamWidth, maxTokenLength, prevTokens)
        : [];
    const generated =
      allowRules && (!exact.length || opts.includeRules)
        ? this.ruleCandidates(key, limit, opts.prevMyanmarContext)
        : [];
    return uniqueCandidates([...exact, ...segmented, ...generated], limit);
  }

  prefix(input: string, opts: MyanglishEngineOptions = {}): MyanglishCandidate[] {
    const limit = capInt(opts.limit, this.defaults.limit, 1, 100);
    const maxTokenLength = capInt(opts.maxTokenLength, this.defaults.maxTokenLength, 8, 128);
    const key = normalizeMyanglishKey(input);
    if (!key || !LATIN_KEY_RE.test(key) || key.length > maxTokenLength) return [];
    const start = trieLookup(this.root, key);
    if (!start) return [];
    const prevTokens = extractPrevMyanmarTokens(opts.prevMyanmarContext);

    const queue: Array<[TrieNode, string]> = [[start, key]];
    const out: MyanglishCandidate[] = [];
    for (let i = 0; i < queue.length && i < 3500; i++) {
      const [n, k] = queue[i];
      for (const x of this.entriesToCandidates(n, k, prevTokens)) {
        out.push({
          ...x,
          cost: x.cost + (k.length - key.length) * 0.22,
          source: k === key ? x.source : "prefix",
          completion: k,
        });
      }
      if (k.length - key.length < 32) {
        for (const [c, child] of n.next) {
          queue.push([child, k + c]);
        }
      }
    }
    return uniqueCandidates(out, limit);
  }

  private isProtectedToken(s: string, mode: "myanglish" | "mixed", preserveWords?: string[]): boolean {
    if (/^(?:https?:\/\/|www\.)/i.test(s) || s.includes("@")) return true;
    if (mode !== "mixed") return false;
    const low = s.toLowerCase();
    if (ENGLISH_PROTECTED.has(low)) return true;
    if (preserveWords?.some((w) => w.toLowerCase() === low)) return true;
    return /^[A-Z]{2,}$/.test(s);
  }

  private convertLatinRun(words: string[], gaps: string[], opts: MyanglishEngineOptions): string {
    const n = words.length;
    const mode = opts.mode ?? this.defaults.mode;
    const beamWidth = capInt(opts.beamWidth, this.defaults.beamWidth, 2, 64);
    const limit = capInt(opts.limit, this.defaults.limit, 1, 100);
    const allowRules = opts.allowRules ?? this.defaults.allowRules;
    const allowSegmentation = opts.allowSegmentation ?? this.defaults.allowSegmentation;

    interface RunBeam {
      text: string;
      cost: number;
      segments: string[];
      lastMY: boolean;
    }
    const beams: RunBeam[][] = Array.from({ length: n + 1 }, () => []);
    beams[0] = [{ text: "", cost: 0, segments: [], lastMY: false }];

    for (let i = 0; i < n; i++) {
      const options: Array<{ text: string; cost: number; segments: string[]; end: number; isMY: boolean }> = [];
      const raw = words[i];
      const prot = this.isProtectedToken(raw, mode, opts.preserveWords);
      const single = prot
        ? []
        : this.candidates(raw, {
            ...opts,
            allowRules: allowRules && mode !== "mixed",
            allowSegmentation: allowSegmentation && mode !== "mixed",
          });
      options.push(...single.map((c) => ({ ...c, end: i + 1, isMY: true })), {
        text: raw,
        cost: prot ? 0 : 16,
        segments: [],
        end: i + 1,
        isMY: false,
      });

      let joined = "";
      for (let j = i; j < Math.min(n, i + 10); j++) {
        if (this.isProtectedToken(words[j], mode, opts.preserveWords) && !SOFT_ENGLISH.has(words[j].toLowerCase())) {
          break;
        }
        joined += normalizeMyanglishKey(words[j]);
        if (joined.length > this.maxKey) break;
        if (j === i) continue;
        options.push(
          ...this.exact(joined, limit, opts.prevMyanmarContext).map((c) => ({
            ...c,
            end: j + 1,
            isMY: true,
          }))
        );
      }

      for (const p of beams[i]) {
        const lastSeg = p.segments[p.segments.length - 1];
        for (const c of options) {
          const firstSeg = c.segments[0];
          const sep = i === 0 ? "" : p.lastMY && c.isMY ? "" : gaps[i - 1] ?? " ";
          const ctxScore =
            c.isMY && p.lastMY && lastSeg && firstSeg
              ? (contextPairMap.get(`${lastSeg}\0${firstSeg}`) ?? 0) * 0.35
              : 0;
          const cost = p.cost + c.cost + (c.isMY && p.lastMY ? 0.4 - ctxScore : 0);
          beams[c.end].push({
            text: p.text + sep + c.text,
            cost,
            segments: [...p.segments, ...c.segments],
            lastMY: c.isMY,
          });
        }
      }
      for (let j = i + 1; j <= Math.min(n, i + 10); j++) {
        if (beams[j].length > beamWidth) {
          beams[j].sort((a, b) => a.cost - b.cost);
          beams[j] = beams[j].slice(0, beamWidth);
        }
      }
    }
    return beams[n][0]?.text ?? words.join(" ");
  }

  convert(input: string, opts: MyanglishEngineOptions = {}): string {
    const s = String(input);
    const tokens = s.match(TOKEN_RE) ?? [];
    const digitsOn = opts.digits ?? this.defaults.digits;
    const punctOn = opts.punctuation ?? this.defaults.punctuation;
    let out = "";
    const isLatin = (t: string) => /^[A-Za-z]+(?:[’'][A-Za-z]+)*[123]?$/.test(t);

    for (let i = 0; i < tokens.length; ) {
      const t = tokens[i];
      if (isLatin(t)) {
        const words = [t];
        const gaps: string[] = [];
        let j = i + 1;
        while (j + 1 < tokens.length && /^[ \t]+$/.test(tokens[j]) && isLatin(tokens[j + 1])) {
          gaps.push(tokens[j]);
          words.push(tokens[j + 1]);
          j += 2;
        }
        for (let off = 0; off < words.length; off += 128) {
          if (off) out += gaps[off - 1] ?? " ";
          out += this.convertLatinRun(words.slice(off, off + 128), gaps.slice(off, off + 127), opts);
        }
        i = j;
        continue;
      }
      if (digitsOn && /^\d+$/.test(t)) {
        out += t.replace(/\d/g, (d) => MYANGLISH_RULES.digits[d] ?? d);
      } else if (punctOn && Object.prototype.hasOwnProperty.call(MYANGLISH_RULES.punctuation, t)) {
        out += MYANGLISH_RULES.punctuation[t] ?? t;
      } else if (t === "\u1037" && i + 2 < tokens.length && /^[ \t]+$/.test(tokens[i + 1]) && isLatin(tokens[i + 2])) {
        // Attach Aukmyit (`lu့ a khwint a yay`) without forcing a gap before the next Myanglish word
        out += t;
        i += 2;
        continue;
      } else {
        out += t;
      }
      i++;
    }
    return out;
  }

  compose(
    input: string,
    opts: MyanglishEngineOptions = {}
  ): { raw: string; preview: string; candidates: MyanglishCandidate[] } {
    const raw = String(input);
    const limit = capInt(opts.limit, this.defaults.limit, 1, 100);
    const hasSpaces = raw.trim().includes(" ");
    if (hasSpaces) {
      // Multi-word clause composition: show phrase conversion first + exact joined variants + raw fallback
      const converted = this.convert(raw, opts);
      const joined = this.candidates(raw, { ...opts, includeRules: false });
      const combined: MyanglishCandidate[] = [...joined];
      if (converted && converted !== raw) {
        combined.push({
          text: converted,
          cost: 0.75,
          source: "segmented",
          key: normalizeMyanglishKey(raw),
          segments: [converted],
        });
      }
      const cands = uniqueCandidates(combined, limit);
      return {
        raw,
        preview: cands[0]?.text ?? raw,
        candidates: cands,
      };
    }

    const candidates = uniqueCandidates(
      [...this.candidates(raw, opts), ...this.prefix(raw, opts)],
      limit
    );
    return {
      raw,
      preview: candidates[0]?.text ?? raw,
      candidates,
    };
  }
}

let sharedEngine: MyanglishPhoneticEngine | null = null;

export function getSharedMyanglishEngine(): MyanglishPhoneticEngine {
  if (!sharedEngine) {
    sharedEngine = new MyanglishPhoneticEngine();
  }
  return sharedEngine;
}
