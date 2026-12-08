/**
 * Myanmar & Bilingual Context-Aware N-gram Predictor
 *
 * Designed as a zero-bloat Statistical Language Model combining:
 *   - Native ICU Burmese Word Segmentation (`Intl.Segmenter("my")` via `segmentBilingualWords`)
 *   - Trigram `(prevPrevWord + " " + prevWord)` high-precision prediction tables
 *   - Suffix-aware / Case-marker-aware Burmese context frames (e.g. "မနက်ဖြန် ကျောင်းကို" -> "သွားမယ်", "လာမယ်", "မသွားဘူး")
 *   - Active Modular Mode context boosts (Seller, Student, Monastic, Office, Content Writer, Social)
 */

import { segmentBilingualWords, canonicalizeMyanmarUnicode } from "./myanmarSegmenter";

export const MYANMAR_TRIGRAMS: Record<string, string[]> = {
  // User-highlighted core everyday & time/place/verb frames
  "မနက်ဖြန် ကျောင်းကို": ["သွားမယ်", "လာမယ်", "မသွားဘူး", "တက်မယ်"],
  "မနက်ဖြန် ရုံးကို": ["သွားမယ်", "လာမယ်", "မသွားဘူး", "စောစောသွားမယ်"],
  "ဒီနေ့ ကျောင်းကို": ["သွားမယ်", "သွားခဲ့တယ်", "မသွားဘူး", "ရောက်နေတယ်"],
  "ဒီနေ့ ရုံးကို": ["သွားမယ်", "မသွားဘူး", "နောက်ကျမယ်", "ရောက်ပြီ"],
  "ထမင်း စား": ["ပြီးပြီလား", "ကြမယ်", "တော့မယ်", "လိုက်ဦးမယ်"],
  "နေကောင်း လား": ["ခင်ဗျာ", "ရှင့်", "နော်", "အစ်ကို"],
  "မင်္ဂလာ ပါ": ["ခင်ဗျာ", "ရှင့်", "မိတ်ဆွေ", "အားလုံး"],
  "ကျေးဇူး တင်ပါတယ်": ["ခင်ဗျာ", "ရှင့်", "နော်", "အများကြီး"],
  "ဘယ်လောက် လဲ": ["ခင်ဗျာ", "ရှင့်", "တစ်ခု", "စုစုပေါင်း"],
  "ဘယ်အချိန် လောက်": ["ရောက်မလဲ", "လာမလဲ", "အားလဲ", "ပြီးမလဲ"],
  "စာ ရေး": ["နေပါတယ်", "ပြီးပါပြီ", "ကြမယ်", "လေ့ကျင့်မယ်"],
  "စာ ဖတ်": ["နေပါတယ်", "ပြီးပါပြီ", "ကြမယ်", "ရတာကောင်းတယ်"],
  "အခု လေးတင်": ["ပြီးသွားတယ်", "ရောက်လာတယ်", "ပို့လိုက်တယ်", "ပြန်လာတယ်"],
  "အဆင် ပြေ": ["ပါတယ်", "ရဲ့လား", "သွားပါပြီ", "ပါစေ"],
  "မေး စရာ": ["ရှိလို့ပါ", "ရှိပါတယ်", "လေးရှိလို့", "မရှိတော့ပါ"],
  "မှာ ယူ": ["လိုပါတယ်", "ချင်ပါတယ်", "နိုင်ပါတယ်", "ပြီးပါပြီ"],
  "ပစ္စည်း လက်ကျန်": ["ရှိပါသေးတယ်", "ကုန်နေပါပြီ", "စစ်ပေးပါမယ်", "အသင့်ရှိပါတယ်"],
  "ငွေ လွှဲ": ["ပြီးပါပြီ", "ပေးပါမယ်", "လိုက်ပါမယ်", "ပြေစာပို့ပေးပါ"],
  "လေးစား စွာ": ["တင်ပြအပ်ပါသည်", "အကြောင်းကြားအပ်ပါသည်", "တောင်းဆိုအပ်ပါသည်", "ဖြင့်"],
  "အစည်းအဝေး တက်": ["နေပါတယ်", "ရောက်မယ်", "ပြီးသွားပြီ", "ဖို့ရှိတယ်"],
  "သုတေသန ပြုလုပ်": ["နေပါတယ်", "ခဲ့ပါသည်", "လျက်ရှိသည်", "သင့်ပါသည်"],
  "နမော တဿ": ["ဘဂဝတော", "အရဟတော", "သမ္မာသမ္ဗုဒ္ဓဿ"],
  "သဗ္ဗေ သတ္တာ": ["အဝေရာ", "ဟောန္တု", "သုခီ"],
  "tomorrow i": ["will", "am", "have", "need"],
  "i am": ["going", "writing", "working", "looking"],
  "thank you": ["so", "very", "for", "kindly"],
  "looking forward": ["to"],
};

export const MYANMAR_CONTEXT_BIGRAMS: Record<string, string[]> = {
  "မနက်ဖြန်": ["ကျောင်းကို", "ရုံးကို", "မနက်", "တွေ့မယ်", "သွားမယ်"],
  "ဒီနေ့": ["မနက်", "ညနေ", "အလုပ်", "ကျောင်းကို", "အဆင်ပြေလား"],
  "ကျောင်းကို": ["သွားမယ်", "လာမယ်", "မသွားဘူး", "တက်မယ်", "ရောက်ပြီ"],
  "ရုံးကို": ["သွားမယ်", "လာမယ်", "မသွားဘူး", "ရောက်ပြီ", "ပြန်တော့မယ်"],
  "အိမ်ကို": ["ပြန်မယ်", "ရောက်ပြီ", "သွားမယ်", "လာခဲ့ပါ"],
  "ဆိုင်ကို": ["လာခဲ့ပါ", "သွားမယ်", "ရောက်ပြီ", "ဖွင့်ထားပါတယ်"],
  "ထမင်း": ["စားပြီးပြီလား", "စားမယ်", "ချက်နေတယ်", "ဆာနေပြီ"],
  "နေကောင်း": ["လား", "ပါတယ်", "ကြရဲ့လား", "ပါစေ"],
  "မင်္ဂလာ": ["ပါ", "နံနက်ခင်းပါ", "ညနေခင်းပါ", "ရှိပါစေ"],
  "ကျေးဇူး": ["တင်ပါတယ်", "ပြု၍", "အများကြီးတင်ပါတယ်", "ပါပဲ"],
  "ဘယ်လောက်": ["လဲ", "ကျလဲ", "ရှိလဲ", "ပေးရမလဲ"],
  "အဆင်": ["ပြေပါတယ်", "ပြေရဲ့လား", "ပြေသွားပါပြီ", "မပြေဘူး"],
  "စိတ်": ["ချပါ", "ဝင်စားပါတယ်", "ပူမနေပါနဲ့", "ရှည်ပါတယ်"],
  "အား": ["လုံး", "လပ်ချိန်", "ပေးပါ", "ရင်"],
  "ပစ္စည်း": ["ရှိပါသေးတယ်", "အသင့်ရှိ", "ပို့ပေးပါမယ်", "အရည်အသွေး"],
  "အော်ဒါ": ["တင်မယ်", "အတည်ပြုပါ", "လက်ခံရရှိပါပြီ", "ပို့ပေးပါ"],
  "ဈေး": ["နှုန်း", "သက်သာ", "လျှော့ပေး", "တန်တယ်"],
  "ပို့ခ": ["ဘယ်လောက်လဲ", "အခမဲ့", "၂၅၀၀ ကျပ်", "ပါပြီးသား"],
  "လေ့လာ": ["နေပါတယ်", "သုံးသပ်", "တွေ့ရှိချက်", "ကြည့်ရအောင်"],
  "သုတေသန": ["စာတမ်း", "နည်းစနစ်", "ပြုလုပ်", "အထောက်အထား"],
  "လေးစား": ["စွာဖြင့်", "အပ်ပါသော", "ပါတယ်", "တန်ဖိုးထား"],
  "အစီရင်ခံစာ": ["တင်ပြ", "ရေးသား", "အနှစ်ချုပ်", "ပေးပို့"],
  "နမော": ["တဿ"],
  "ဓမ္မ": ["စကြာ", "မိတ်ဆွေ", "တရား", "ပူဇာ"],
  "မေတ္တာ": ["ပို့", "ကရုဏာ", "ရပ်ခံ", "ထား"],
  "အကျိုး": ["သက်ရောက်မှု", "ကျေးဇူး", "ရှိပါတယ်", "အမြတ်"],
  "ပညာ": ["ရေး", "ရပ်", "သင်", "ရှင်"],
  "မြန်မာ": ["စာ", "နိုင်ငံ", "ဘာသာ", "သမိုင်း"],
  "သွား": ["မယ်", "လာမယ်", "မသွားဘူး", "ပြီးပြီ"],
  "လာ": ["မယ်", "ခဲ့ပါ", "ပြီ", "နေပြီ"],
  "ဖြစ်": ["ပါတယ်", "သည်", "နိုင်ပါတယ်", "သွားပြီ"],
  "ရှိ": ["ပါတယ်", "ပါသေးတယ်", "မရှိဘူး", "နေပါတယ်"],
  "လုပ်": ["မယ်", "နေတယ်", "ပြီးပြီ", "ပေးပါ"],
};

/**
 * Extracts clean trailing words (`prevPrevWord`, `prevWord`, `activePrefix`) from
 * text before the caret, using ICU `Intl.Segmenter("my")` so unspaced Myanmar phrases
 * such as "မနက်ဖြန်ကျောင်းကို " accurately resolve `["မနက်ဖြန်", "ကျောင်းကို"]`.
 */
export function extractContextWindow(
  textBeforeCaret: string,
  activeWordPrefix = ""
): { prevPrevWord: string; prevWord: string } {
  const normalized = canonicalizeMyanmarUnicode(textBeforeCaret || "");
  if (!normalized.trim()) {
    return { prevPrevWord: "", prevWord: "" };
  }

  let precedingText = normalized;
  if (activeWordPrefix && precedingText.endsWith(activeWordPrefix)) {
    precedingText = precedingText.slice(0, precedingText.length - activeWordPrefix.length);
  }
  precedingText = precedingText.trimEnd();
  if (!precedingText) return { prevPrevWord: "", prevWord: "" };

  // Keep only the active trailing sentence / clause (~120 chars) for O(1) speed
  const sentenceParts = precedingText.split(/[။.!?;\n]+/);
  const activeClause = (sentenceParts[sentenceParts.length - 1] || "").slice(-120).trim();
  if (!activeClause) return { prevPrevWord: "", prevWord: "" };

  const segmented = segmentBilingualWords(activeClause).filter((w) => w.length > 0);
  if (segmented.length === 0) return { prevPrevWord: "", prevWord: "" };

  // Handle common Burmese locative/object case particle splits ("ကျောင်း" + "ကို" -> also match "ကျောင်းကို")
  const prevWord = segmented[segmented.length - 1] || "";
  const rawPrev2 = segmented.length >= 2 ? segmented[segmented.length - 2] : "";
  const PARTICLE_JOIN = new Set(["ကို", "မှာ", "မှ", "တွင်", "၌", "သို့", "နှင့်", "ဖြင့်", "အား"]);

  if (PARTICLE_JOIN.has(prevWord) && rawPrev2) {
    const mergedPrev = rawPrev2 + prevWord;
    const prevPrevMerged = segmented.length >= 3 ? segmented[segmented.length - 3] : "";
    return { prevPrevWord: prevPrevMerged, prevWord: mergedPrev };
  }

  return {
    prevPrevWord: rawPrev2,
    prevWord,
  };
}

/**
 * Computes statistical N-gram next-word predictions (Trigram > Context Bigram).
 */
export function getContextualNextPredictions(
  prevPrevWord: string,
  prevWord: string,
  enabledModeBoostWords: string[] = []
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (w: string) => {
    if (!w || seen.has(w)) return;
    seen.add(w);
    out.push(w);
  };

  const p2 = canonicalizeMyanmarUnicode(prevPrevWord).trim();
  const p1 = canonicalizeMyanmarUnicode(prevWord).trim();
  const p2Lower = p2.toLowerCase();
  const p1Lower = p1.toLowerCase();

  // 1. Trigram hit (highest contextual precision)
  if (p2 && p1) {
    const triKey = `${p2} ${p1}`;
    const triKeyLower = `${p2Lower} ${p1Lower}`;
    const triHits = MYANMAR_TRIGRAMS[triKey] || MYANMAR_TRIGRAMS[triKeyLower];
    if (triHits) triHits.forEach(push);
  }

  // 2. Strip Burmese trailing particle on prevPrevWord if segmented with suffix
  if (p2 && p1 && out.length === 0) {
    for (const [k, vals] of Object.entries(MYANMAR_TRIGRAMS)) {
      if (k.endsWith(` ${p1}`) && (p2.endsWith(k.split(" ")[0]) || k.startsWith(`${p2} `))) {
        vals.forEach(push);
      }
    }
  }

  // 3. Context Bigram hit
  if (p1) {
    const biHits = MYANMAR_CONTEXT_BIGRAMS[p1] || MYANMAR_CONTEXT_BIGRAMS[p1Lower];
    if (biHits) biHits.forEach(push);
  }

  // 4. Domain-mode contextual boost when user hasn't typed much yet
  if (out.length < 4 && enabledModeBoostWords.length > 0 && !p1) {
    enabledModeBoostWords.slice(0, 4).forEach(push);
  }

  return out;
}
