/* Bilingual Offline Settings Search Engine (MiniSearch + English/Myanmar Synonyms)
 * Supports searching in English, Burmese (Unicode), and common synonyms:
 * e.g. "ဖောင့်" / "ဖောင့်" / "စာလုံး" -> Fonts; "ဘေးမျဉ်း" / "မျဉ်း" -> Margin Boundaries;
 *      "အရောင်" -> Theme; "ကြောင်" / "neko" -> Neko Companion; "အင်တာနက်" -> Offline!
 */
import MiniSearch from "minisearch";
import { SETTINGS_CATEGORIES, type SettingItemDef } from "../../services/settingsSchema";
import {
  findMainCategoryForSubId,
  type MainSettingsCategoryId,
} from "./settingsTaxonomy";

export interface IndexedSettingEntry {
  id: string;
  key: string;
  label: string;
  description: string;
  subCategoryId: string;
  subCategoryTitle: string;
  mainCategoryId: MainSettingsCategoryId;
  synonyms: string;
  item: SettingItemDef;
}

function normalizeBilingualText(text: string): string {
  // Canonicalize Myanmar Unicode dot-below (U+1037) + asat (U+103A) order so
  // both macOS/Keyman/Gboard/Frozen Keyboard spellings match identically!
  return text
    .normalize("NFC")
    .replace(/\u1037\u103A/g, "\u103A\u1037")
    .toLowerCase();
}

const DIRECT_KEY_SYNONYMS: Record<string, string> = {
  showTextBoundaries:
    "ဘေးမျဉ်း မျဉ်း ဘောင်မျဉ်း အပြာမျဉ်း margin boundary guide lines frame",
  fontFamily:
    "ဖောင့် စာလုံးပုံစံ မြန်မာဖောင့် default font family typography typeface",
  fontSize: "ဖောင့်အရွယ် စာလုံးအရွယ် font size pt scale",
  theme: "အလင်းအမှောင် dark mode light mode theme appearance",
  themeAccent: "အရောင် theme accent color palette pastel cute",
  startupBehavior: "စဖွင့် ဖွင့်ချိန် startup launch open",
  startPageMode: "စဖွင့် ကြိုဆို start page welcome home",
  welcomeScreenOnStartup: "စဖွင့် ကြိုဆို welcome screen startup",
  autoSaveIntervalSec:
    "အော့ဖ်လိုင်း အလိုအလျောက်သိမ်း autosave offline storage backup",
  backupVersionsKeep:
    "အော့ဖ်လိုင်း backup သိမ်းဆည်း offline storage recovery versions",
  showCuteCats: "ကြောင် ကြောင်လေး neko cat companion",
  cleanUiMode: "ရှင်းလင်း ရိုးရှင်း clean minimal ui",
};

const SYNONYM_RULES: [RegExp, string][] = [
  [/font|type|typography|size|family/i, "font typography typeface text size ဖောင့် စာလုံးပုံစံ စာလုံးအရွယ်"],
  [/theme|color|accent|dark|light|background|paper|pastel|cute/i, "theme color dark light appearance pastel အရောင် အလင်း အမှောင် ဒီဇိုင်း စက္ကူ"],
  [/startup|start|launch|welcome|home/i, "startup launch welcome home screen စဖွင့် ဖွင့်ချိန် ကြိုဆို"],
  [/margin|boundar|guide|ruler|line|indent|spacing/i, "margin boundary guide ruler line spacing indent ဘေးမျဉ်း မျဉ်း ဘေးကွက် ပေတံ စာကြောင်း"],
  [/neko|cat|sound|pet|companion/i, "neko cat mascot companion sound voice ကြောင် ကြောင်လေး အသံ"],
  [/offline|cache|storage|backup|save|autosave|recovery/i, "offline cache storage backup save autosave recovery အော့ဖ်လိုင်း အင်တာနက် အင်တာနက်မလို သိမ်းဆည်း backup သိုလှောင်"],
  [/myanmar|burmese|zawgyi|spell|grammar|dict|language/i, "myanmar burmese zawgyi spell grammar dictionary language မြန်မာ ဇော်ဂျီ စာလုံးပေါင်း အဘိဓာန် ဘာသာစကား"],
  [/ai|ollama|smollm|paraphrase|rewrite|assistant/i, "ai local model ollama smollm assistant rewrite ဉာဏ်ရည်တု"],
  [/speech|dictat|voice|tts|read aloud|mic/i, "speech dictate voice microphone tts read aloud အသံ စကားပြော စာရိုက်"],
  [/shortcut|key|hotkey|trackpad|macro/i, "shortcut hotkey keyboard trackpad gesture macro ဖြတ်လမ်း ကီးဘုတ်"],
  [/pdf|docx|epub|export|print|citation|page/i, "pdf docx epub export print citation book page စာအုပ် ထုတ်ယူ ပရင့် စာမျက်နှာ"],
  [/accessib|contrast|motion|dyslex|caret|focus|zoom|scale/i, "accessibility contrast reduced motion dyslexia focus zoom မျက်စိ အလင်းအမှောင်"],
  [/clean|minimal|zen|distraction/i, "clean minimal zen focus distraction simple ရှင်းလင်း ရိုးရှင်း"],
  [/reset|default|factory|safe mode|advanced|perf|developer/i, "reset default factory safe mode advanced performance developer ပြန်စ မူလ အဆင့်မြင့်"],
  [/about|update|dmg|support|donate|htet|version/i, "about update dmg support donate version credits အကြောင်း ဗားရှင်း အလှူ"],
];

function computeBilingualSynonyms(item: SettingItemDef, subTitle: string): string {
  const hay = `${item.key} ${item.label} ${item.description} ${subTitle}`;
  const extras: string[] = [];
  if (DIRECT_KEY_SYNONYMS[item.key]) {
    extras.push(DIRECT_KEY_SYNONYMS[item.key]);
  }
  for (const [re, syn] of SYNONYM_RULES) {
    if (re.test(hay)) extras.push(syn);
  }
  return normalizeBilingualText(extras.join(" "));
}

let cachedIndex: MiniSearch<IndexedSettingEntry> | null = null;
let cachedEntries: IndexedSettingEntry[] = [];

function ensureSettingsSearchIndex(): {
  index: MiniSearch<IndexedSettingEntry>;
  entries: IndexedSettingEntry[];
} {
  if (cachedIndex) return { index: cachedIndex, entries: cachedEntries };

  const entries: IndexedSettingEntry[] = [];
  for (const cat of SETTINGS_CATEGORIES) {
    const cleanTitle = cat.title.replace(/^\d+\.\s*/, "");
    const mainCategoryId = findMainCategoryForSubId(cat.id);
    for (const item of cat.items) {
      entries.push({
        id: `${cat.id}:${item.key}`,
        key: item.key,
        label: item.label,
        description: item.description,
        subCategoryId: cat.id,
        subCategoryTitle: cleanTitle,
        mainCategoryId,
        synonyms: computeBilingualSynonyms(item, cleanTitle),
        item,
      });
    }
  }

  const index = new MiniSearch<IndexedSettingEntry>({
    fields: ["label", "description", "subCategoryTitle", "synonyms", "key"],
    storeFields: ["id"],
    searchOptions: {
      boost: { label: 3, synonyms: 2.2, subCategoryTitle: 1.5 },
      prefix: true,
      fuzzy: 0.2,
    },
    // Preserve & canonicalize Myanmar Unicode characters during tokenization
    tokenize: (text) =>
      normalizeBilingualText(text)
        .split(/[\s/·,.;:()[\]{}]+/)
        .filter((t) => t.length > 0),
  });
  index.addAll(entries);

  cachedIndex = index;
  cachedEntries = entries;
  return { index, entries };
}

export function getAllIndexedSettings(): IndexedSettingEntry[] {
  return ensureSettingsSearchIndex().entries;
}

export function searchSettingsBilingual(rawQuery: string): IndexedSettingEntry[] {
  const q = normalizeBilingualText(rawQuery.trim());
  const { index, entries } = ensureSettingsSearchIndex();
  if (!q) return entries;

  const byId = new Map(entries.map((e) => [e.id, e]));
  const seen = new Set<string>();
  const out: IndexedSettingEntry[] = [];

  // Prioritize flagship exact-key bilingual matches first (e.g. "ဘေးမျဉ်း" -> showTextBoundaries)
  for (const e of entries) {
    const direct = DIRECT_KEY_SYNONYMS[e.key];
    if (direct && normalizeBilingualText(direct).includes(q)) {
      seen.add(e.id);
      out.push(e);
    }
  }

  const results = index.search(q);
  for (const hit of results) {
    const entry = byId.get(String(hit.id));
    if (entry && !seen.has(entry.id)) {
      seen.add(entry.id);
      out.push(entry);
    }
  }

  // Substring fallback (essential for unsegmented Burmese queries like "စာလုံးပေါင်း" or "ဘေးမျဉ်း")
  if (out.length < 25) {
    for (const e of entries) {
      if (seen.has(e.id)) continue;
      if (
        normalizeBilingualText(e.label).includes(q) ||
        normalizeBilingualText(e.description).includes(q) ||
        e.synonyms.includes(q) ||
        normalizeBilingualText(e.subCategoryTitle).includes(q) ||
        e.key.toLowerCase().includes(q)
      ) {
        seen.add(e.id);
        out.push(e);
      }
    }
  }

  return out;
}
