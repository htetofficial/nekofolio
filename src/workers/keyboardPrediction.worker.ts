/**
 * Neko Multilingual Keyboard — Off-Main-Thread Prediction & Spelling Web Worker
 *
 * Architecture inspired by Keyman Lexical Models (https://github.com/keymanapp/lexical-models):
 * - Lightweight Prefix Trie for ultra-fast O(k) prefix completions
 * - Compact N-gram / Bigram Language Model for natural Next-Word Suggestions
 * - Myanmar Orthography & Spelling Auto-Correction map
 * - Local Opt-In Personal Dictionary & Frequency Blending (100% local, zero network!)
 *
 * Designed for low-RAM iPad & Android devices (< 60 KB heap overhead, < 1ms per keystroke).
 */

type LangId = "english" | "myanmar3" | "shan" | "sgaw-karen" | "geba-karen" | "mon";

interface TrieNode {
  children: Map<string, TrieNode>;
  word?: string;
  weight: number;
  isPersonal?: boolean;
}

export interface PredictionCandidate {
  text: string;
  kind: "spell" | "prefix" | "next" | "personal";
  replaceLen: number;
}

interface PredictRequest {
  type: "predict";
  reqId: number;
  lang: LangId;
  prefix: string;
  prevWord: string;
}

interface LoadPersonalRequest {
  type: "load-personal";
  entries: Array<{ lang: LangId; word: string; freq: number }>;
}

type WorkerMessage = PredictRequest | LoadPersonalRequest;

// --- 1. Compact Built-In Keyman-Style Lexical Vocabularies (Word, Base Weight) ---
const BASE_VOCAB: Record<LangId, Array<[string, number]>> = {
  myanmar3: [
    ["မင်္ဂလာပါ", 100], ["မင်္ဂလာ", 95], ["မြန်မာ", 98], ["မြန်မာနိုင်ငံ", 94], ["မြန်မာစာ", 92],
    ["မြန်မာစာပေ", 88], ["မြန်မာဘာသာ", 87], ["မြန်မာသက္ကရာဇ်", 84], ["ကျေးဇူးတင်ပါတယ်", 98],
    ["ကျေးဇူး", 94], ["ကျေးဇူးပြု၍", 90], ["ကျွန်တော်", 92], ["ကျွန်မ", 92], ["ခင်ဗျာ", 88],
    ["ရှင့်", 88], ["ပါတယ်", 90], ["ပါသည်", 92], ["ဖြစ်ပါသည်", 93], ["ရှိပါသည်", 91],
    ["လုပ်ဆောင်", 85], ["အသုံးပြု", 89], ["အသုံးပြုသူ", 84], ["စာအုပ်", 88], ["စာမူ", 86],
    ["စာပေ", 87], ["စာရေး", 85], ["စာရင်း", 84], ["စာမျက်နှာ", 83], ["စကားလုံး", 85],
    ["ဘာသာစကား", 89], ["ယဉ်ကျေးမှု", 87], ["တက္ကသိုလ်", 86], ["ကျောင်းသား", 85], ["ကျောင်းသူ", 84],
    ["ဆရာ", 86], ["ဆရာမ", 86], ["သုတေသန", 85], ["နည်းပညာ", 88], ["ကွန်ပျူတာ", 84],
    ["အချိန်", 87], ["အကြောင်း", 88], ["အတွက်", 93], ["အတွင်း", 84], ["အပြင်", 82],
    ["အထူးသဖြင့်", 84], ["အစီအစဉ်", 86], ["အခြေအနေ", 85], ["အချက်အလက်", 86], ["အရေးကြီး", 85],
    ["အဆင်ပြေ", 89], ["အောင်မြင်", 84], ["အားလုံး", 90], ["အနာဂတ်", 82], ["အဓိက", 85],
    ["ပြဿနာ", 86], ["ပြင်ဆင်", 85], ["ပြောင်းလဲ", 84], ["ပြုလုပ်", 87], ["ပြောကြား", 82],
    ["ပတ်ဝန်းကျင်", 83], ["ပညာရေး", 86], ["ပူးပေါင်း", 82], ["ပုံမှန်", 82], ["ပိုမို", 88],
    ["နိုင်ငံတော်", 84], ["နိုင်ငံတကာ", 83], ["နေ့စဉ်", 82], ["နေ့ကောင်း", 80], ["နားလည်", 84],
    ["သတင်း", 86], ["သတိထား", 82], ["သမိုင်း", 85], ["သဘာဝ", 83], ["သိမ်းဆည်း", 84],
    ["လူငယ်", 83], ["လူမှုရေး", 82], ["လိုအပ်", 86], ["လွယ်ကူ", 85], ["လက်ရှိ", 86],
    ["လျှောက်လွှာ", 80], ["တစ်ခု", 88], ["တစ်ယောက်", 82], ["တိုင်းရင်းသား", 86], ["တိုးတက်", 84],
    ["တည်ဆောက်", 82], ["ထည့်သွင်း", 85], ["ထုတ်ဝေ", 83], ["ထူးခြား", 81], ["ဒီနေ့", 88],
    ["ဒီဇိုင်း", 82], ["ရန်ကုန်", 86], ["မန္တလေး", 85], ["နေပြည်တော်", 82], ["တောင်ကြီး", 80],
    ["ကောင်းမွန်", 87], ["ကိုယ်ပိုင်", 85], ["ကူညီ", 84], ["ကြိုးစား", 84], ["ကြည့်ရှု", 83],
    ["ဝန်ဆောင်မှု", 82], ["ဟုတ်ကဲ့", 89], ["မဟုတ်ပါ", 84], ["ဘယ်လို", 86], ["ဘာကြောင့်", 83],
    ["၎င်း", 86], ["၌", 84], ["၍", 85], ["၏", 88], ["နှင့်", 94], ["တွင်", 93], ["မှ", 92],
    ["သို့", 91], ["ဖြင့်", 90], ["ကြောင့်", 89], ["သော်လည်း", 86], ["ထို့အပြင်", 85],
    ["ယခု", 87], ["စနစ်", 88], ["အသစ်", 87], ["အဟောင်း", 80], ["ကျပ်", 88], ["ပိဿာ", 82],
  ],
  english: [
    ["the", 100], ["that", 94], ["this", 93], ["thank", 92], ["thanks", 90], ["there", 89],
    ["their", 88], ["they", 91], ["these", 85], ["those", 84], ["through", 83], ["think", 85],
    ["about", 90], ["after", 87], ["again", 85], ["always", 86], ["also", 89], ["already", 84],
    ["and", 99], ["another", 84], ["any", 86], ["around", 83], ["application", 84], ["article", 83],
    ["because", 90], ["before", 87], ["between", 86], ["better", 86], ["book", 88], ["building", 83],
    ["chapter", 89], ["change", 85], ["check", 84], ["clear", 84], ["could", 89], ["create", 87],
    ["custom", 84], ["data", 85], ["design", 87], ["document", 91], ["draft", 85], ["dictionary", 84],
    ["editor", 88], ["english", 90], ["every", 86], ["example", 87], ["export", 85], ["experience", 84],
    ["feature", 86], ["file", 87], ["first", 88], ["floating", 83], ["font", 86], ["format", 87],
    ["from", 93], ["good", 90], ["great", 88], ["guide", 84], ["have", 95], ["hello", 91],
    ["help", 88], ["here", 89], ["history", 85], ["important", 87], ["improve", 85], ["include", 85],
    ["information", 86], ["input", 84], ["insert", 85], ["keyboard", 90], ["language", 90],
    ["layout", 87], ["learn", 85], ["letter", 83], ["light", 83], ["local", 87], ["make", 89],
    ["manuscript", 86], ["message", 84], ["method", 85], ["mobile", 83], ["model", 85], ["modern", 84],
    ["morning", 86], ["myanmar", 94], ["name", 86], ["need", 88], ["nekofolio", 92], ["next", 87],
    ["note", 85], ["number", 86], ["offline", 89], ["open", 86], ["option", 84], ["order", 85],
    ["other", 87], ["page", 89], ["paragraph", 84], ["people", 87], ["personal", 86], ["please", 92],
    ["possible", 84], ["predictive", 84], ["preview", 86], ["privacy", 86], ["project", 88],
    ["publish", 85], ["quick", 84], ["read", 86], ["ready", 85], ["really", 85], ["research", 87],
    ["result", 85], ["review", 86], ["right", 86], ["save", 88], ["school", 84], ["script", 85],
    ["search", 86], ["section", 84], ["select", 85], ["settings", 87], ["share", 84], ["sheet", 84],
    ["should", 88], ["simple", 85], ["size", 85], ["slide", 85], ["smart", 86], ["sound", 85],
    ["spelling", 85], ["split", 83], ["start", 86], ["story", 86], ["student", 85], ["studio", 88],
    ["style", 86], ["suggestion", 86], ["support", 87], ["system", 88], ["table", 86], ["tablet", 85],
    ["text", 89], ["time", 90], ["title", 86], ["today", 89], ["together", 85], ["tomorrow", 85],
    ["touch", 84], ["typing", 87], ["understand", 84], ["unicode", 91], ["update", 87], ["user", 87],
    ["using", 87], ["version", 86], ["very", 89], ["view", 85], ["want", 88], ["welcome", 88],
    ["what", 91], ["when", 90], ["where", 88], ["which", 89], ["while", 86], ["with", 95],
    ["without", 86], ["word", 90], ["work", 89], ["working", 86], ["would", 90], ["write", 88],
    ["writing", 89], ["year", 88], ["your", 94],
  ],
  shan: [
    ["မႂ်ႇသုင်", 100], ["ၶႃႈ", 96], ["ယူႇၶႃႈ", 94], ["ငိၼ်းၸူမ်း", 95], ["ၶွပ်ႈၸႂ်", 95],
    ["တႆး", 94], ["လိၵ်ႈတႆး", 96], ["မိူင်းတႆး", 93], ["ၵူၼ်း", 88], ["ႁဝ်း", 90],
    ["ၸဝ်ႈ", 88], ["ပီႈၼွင်ႉ", 87], ["လီ", 90], ["လီယူႇ", 88], ["မိူဝ်ႈၼႆႉ", 87],
    ["ဝၼ်းမိူဝ်ႈၼႆႉ", 86], ["ၵၢၼ်", 86], ["ႁဵတ်း", 87], ["ပပ်ႉ", 86], ["တႅမ်ႈ", 87],
    ["ၽႃႇသႃႇ", 88], ["ၵႂၢမ်းတႆး", 88], ["တူၼ်ႈတီး", 85], ["လႃႈသဵဝ်ႈ", 84], ["ၵဵင်းတုင်", 84],
  ],
  "sgaw-karen": [
    ["မုၢ်ဂီၤဂ့ၤ", 100], ["မုၢ်ဆါဂ့ၤ", 96], ["မုၢ်ဟါဂ့ၤ", 96], ["တၢ်ဘျုး", 98], ["တၢ်ဘျုးဒိၣ်မး", 95],
    ["ကညီ", 96], ["စှီၤကညီ", 95], ["လံာ်ကညီ", 94], ["ပှၤကညီ", 92], ["ယၤ", 90],
    ["နၤ", 90], ["ပဝဲ", 88], ["တၢ်ကစီၣ်", 88], ["တၢ်ကွဲး", 88], ["တၢ်မၤ", 87],
    ["ဂ့ၤ", 92], ["အါမး", 88], ["မုၢ်နံၤ", 86], ["ခဲအံၤ", 87], ["လံာ်", 89],
  ],
  "geba-karen": [
    ["ကညီ", 96], ["တၢ်ဘျုး", 95], ["ဂ့ၤ", 92], ["လံာ်", 90], ["မုၢ်ဂီၤ", 90],
    ["ပှၤ", 88], ["တၢ်", 92], ["ယၤ", 88], ["နၤ", 88], ["ခဲအံၤ", 86],
  ],
  mon: [
    ["မင်္ဂလာ", 98], ["မိပ်စိုတ်", 96], ["တင်ဂုဏ်", 96], ["တင်ဂုဏ်ဗွဲမလောန်", 94], ["မန်", 96],
    ["လိက်မန်", 96], ["ဘာသာမန်", 94], ["ဂကူမန်", 92], ["ဍုင်မန်", 92], ["အဲ", 90],
    ["ဗှ်ေ", 89], ["ပိုယ်", 89], ["ခိုဟ်", 91], ["တ္ၚဲဏအ်", 90], ["ကမၠောန်", 88],
    ["လိက်", 90], ["ချူလိက်", 89], ["ဗှ်လိက်", 88], ["မတ်မလီု", 86], ["ရးမည", 86],
  ],
};

// --- 2. Compact Bigram / N-Gram Next-Word Transitions ---
const BIGRAM_NEXT: Record<LangId, Record<string, string[]>> = {
  myanmar3: {
    "မင်္ဂလာ": ["ပါ", "ခင်ဗျာ", "ရှင့်", "နေ့", "အချိန်"],
    "မင်္ဂလာပါ": ["ခင်ဗျာ", "ရှင့်", "အားလုံး", "ဒီနေ့"],
    "ကျေးဇူး": ["တင်ပါတယ်", "အများကြီး", "ပြု၍", "ပါ"],
    "ကျေးဇူးတင်ပါတယ်": ["ခင်ဗျာ", "ရှင့်", "အများကြီး"],
    "မြန်မာ": ["နိုင်ငံ", "စာပေ", "ဘာသာ", "သက္ကရာဇ်", "ယဉ်ကျေးမှု"],
    "မြန်မာနိုင်ငံ": ["တွင်", "၏", "တိုင်းရင်းသား", "သမိုင်း"],
    "ကျွန်တော်": ["တို့", "သည်", "က", "၏", "အနေဖြင့်"],
    "ကျွန်မ": ["တို့", "သည်", "က", "၏", "အနေဖြင့်"],
    "အသုံးပြု": ["သူ", "နိုင်ပါသည်", "ရန်", "ခြင်း", "မှု"],
    "စာရေး": ["ရန်", "ခြင်း", "သူ", "ဆရာ"],
    "ဘာသာစကား": ["များ", "နှင့်", "ကို", "အတွက်"],
    "တိုင်းရင်းသား": ["ဘာသာစကား", "လူမျိုးများ", "စာပေ", "ယဉ်ကျေးမှု"],
    "ဒီနေ့": ["အတွက်", "မှာ", "က", "ရာသီဥတု"],
    "အဆင်ပြေ": ["ပါတယ်", "ပါသည်", "အောင်", "စေရန်"],
    "ပိုမို": ["ကောင်းမွန်", "လွယ်ကူ", "မြန်ဆန်", "တိကျ"],
    "အရေးကြီး": ["သော", "ပါသည်", "အချက်", "စာဖိုင်"],
    "နည်းပညာ": ["နှင့်", "ခေတ်", "အသစ်", "ဆိုင်ရာ"],
    "ကိုယ်ပိုင်": ["အဘိဓာန်", "စတိုင်", "စာအုပ်", "လက်ရာ"],
    "ဟုတ်ကဲ့": ["ပါ", "ခင်ဗျာ", "ရှင့်", "ကျေးဇူးတင်ပါတယ်"],
    "သုတေသန": ["စာတမ်း", "အချက်အလက်", "ပြုလုပ်", "လုပ်ငန်း"],
  },
  english: {
    thank: ["you", "you very much", "you so much"],
    thanks: ["a lot", "for", "again"],
    good: ["morning", "evening", "afternoon", "work", "idea"],
    please: ["let", "check", "update", "save", "review"],
    myanmar: ["Unicode", "language", "literature", "fonts", "calendar"],
    this: ["is", "document", "version", "feature", "keyboard"],
    that: ["is", "was", "would", "can", "will"],
    with: ["the", "your", "full", "local", "smart"],
    for: ["the", "your", "more", "example", "offline"],
    in: ["the", "this", "Myanmar", "English", "order"],
    to: ["the", "make", "create", "save", "write"],
    we: ["can", "will", "have", "need", "are"],
    i: ["am", "have", "will", "want", "think"],
    you: ["can", "have", "will", "are", "need"],
    new: ["document", "chapter", "layout", "feature", "version"],
    unicode: ["order", "text", "standard", "fonts"],
    personal: ["dictionary", "layout", "notes", "words"],
  },
  shan: {
    "မႂ်ႇသုင်": ["ၶႃႈ", "ယူႇၶႃႈ", "ပီႈၼွင်ႉ", "တင်းသဵင်ႈ"],
    "ၶွပ်ႈၸႂ်": ["ယႂ်ႇၼမ်ၶႃႈ", "ၶႃႈ", "တႄႉတႄႉ"],
    "ငိၼ်းၸူမ်း": ["ၶႃႈ", "တႄႉတႄႉ", "ယႂ်ႇၼမ်"],
    "လိၵ်ႈတႆး": ["ႁဝ်း", "ၶႃႈ", "လီ"],
  },
  "sgaw-karen": {
    "မုၢ်ဂီၤဂ့ၤ": ["ကိးဂၤဒဲး", "သကိး", "နၤ"],
    "တၢ်ဘျုး": ["ဒိၣ်မး", "အါမး", "လီၤ"],
    "စှီၤကညီ": ["လံာ်", "ကလုာ်", "ကျိာ်"],
  },
  "geba-karen": {
    "တၢ်ဘျုး": ["ဒိၣ်မး", "အါမး"],
    "ကညီ": ["လံာ်", "ကျိာ်"],
  },
  mon: {
    "တင်ဂုဏ်": ["ဗွဲမလောန်", "ရအဴ", "ကွေဟ်ဟ်"],
    "မိပ်စိုတ်": ["ကွေဟ်ဟ်", "ဗွဲမလောန်"],
    "လိက်မန်": ["ပိုယ်", "ခိုဟ်", "ဘာသာမန်"],
  },
};

// --- 3. Myanmar Spelling Auto-Correction & Common Typo Map ---
// Catches frequent Myanmar spelling errors, visual slips, and missing medials/asat
const MYANMAR_SPELL_FIXES: Record<string, string> = {
  "မဂ်လာ": "မင်္ဂလာ",
  "မဂ်လာပါ": "မင်္ဂလာပါ",
  "မင်ဂလာ": "မင်္ဂလာ",
  "ကြေးဇူး": "ကျေးဇူး",
  "ကြေးဇူးတင်": "ကျေးဇူးတင်ပါတယ်",
  "ပြသနာ": "ပြဿနာ",
  "ပြသာနာ": "ပြဿနာ",
  "အစီစဉ်": "အစီအစဉ်",
  "အစီစဥ်": "အစီအစဉ်",
  "ပတ်ဝန်ကျင်": "ပတ်ဝန်းကျင်",
  "တကသိုလ်": "တက္ကသိုလ်",
  "တက်ကသိုလ်": "တက္ကသိုလ်",
  "ယဥ်ကျေးမှု": "ယဉ်ကျေးမှု",
  "ယဉ်ကြေးမှု": "ယဉ်ကျေးမှု",
  "ကျောင်းသာ": "ကျောင်းသား",
  "ကွန်ပြူတာ": "ကွန်ပျူတာ",
  "အထူးသဖွင့်": "အထူးသဖြင့်",
  "သတိထာ": "သတိထား",
  "လျောက်လွှာ": "လျှောက်လွှာ",
  "နိင်ငံ": "နိုင်ငံ",
  "နိင်ငံတော်": "နိုင်ငံတော်",
  "မြန်မာနိင်ငံ": "မြန်မာနိုင်ငံ",
  "ဘာသာစကာ": "ဘာသာစကား",
  "အချက်လက်": "အချက်အလက်",
  "အခြေနေ": "အခြေအနေ",
  "သိမ်းဆည်": "သိမ်းဆည်း",
  "အသုံးပြ": "အသုံးပြု",
  "လုပ်ဆာင်": "လုပ်ဆောင်",
  "ပညာရေ": "ပညာရေး",
  "တိုင်းရင်းသာ": "တိုင်းရင်းသား",
  "သက္ကရာစ်": "သက္ကရာဇ်",
  "သက်ကရာဇ်": "သက္ကရာဇ်",
  "လဂင်း": "၎င်း",
  "၎င်": "၎င်း",
  "ဖြစ်ပါသည": "ဖြစ်ပါသည်",
  "ရှိပါသည": "ရှိပါသည်",
  "မန္တလေ": "မန္တလေး",
  "မန်တလေး": "မန္တလေး",
  "ရန်ကုန": "ရန်ကုန်",
};

const ENGLISH_SPELL_FIXES: Record<string, string> = {
  teh: "the",
  thier: "their",
  recieve: "receive",
  seperate: "separate",
  definately: "definitely",
  occured: "occurred",
  untill: "until",
  becuase: "because",
  langauge: "language",
  keybaord: "keyboard",
  documnet: "document",
  myanmr: "Myanmar",
  uncode: "Unicode",
  predicitve: "predictive",
  tahnk: "thank",
  pleaes: "please",
};

// --- 4. Prefix Trie Implementation ---
function makeNode(): TrieNode {
  return { children: new Map(), weight: 0 };
}

const tries: Record<LangId, TrieNode> = {
  english: makeNode(),
  myanmar3: makeNode(),
  shan: makeNode(),
  "sgaw-karen": makeNode(),
  "geba-karen": makeNode(),
  mon: makeNode(),
};

function insertWord(lang: LangId, word: string, weight: number, isPersonal = false): void {
  const root = tries[lang];
  if (!root || !word) return;
  const key = lang === "english" ? word.toLowerCase() : word;
  let node = root;
  for (let i = 0; i < key.length; i++) {
    const ch = key[i];
    let child = node.children.get(ch);
    if (!child) {
      child = makeNode();
      node.children.set(ch, child);
    }
    node = child;
  }
  node.word = word;
  node.weight = Math.max(node.weight, weight);
  if (isPersonal) node.isPersonal = true;
}

function rebuildAllTries(personal: Array<{ lang: LangId; word: string; freq: number }> = []): void {
  (Object.keys(BASE_VOCAB) as LangId[]).forEach((lang) => {
    tries[lang] = makeNode();
    for (const [w, weight] of BASE_VOCAB[lang]) {
      insertWord(lang, w, weight, false);
    }
  });
  for (const item of personal) {
    if (tries[item.lang] && item.word) {
      // Boost personal & frequent words cleanly above base vocabulary
      insertWord(item.lang, item.word, 110 + Math.min(200, item.freq * 6), true);
    }
  }
}

function searchPrefix(lang: LangId, prefix: string, limit = 5): Array<{ word: string; weight: number; isPersonal: boolean }> {
  const root = tries[lang];
  if (!root || !prefix) return [];
  const key = lang === "english" ? prefix.toLowerCase() : prefix;
  let node: TrieNode | undefined = root;
  for (let i = 0; i < key.length; i++) {
    node = node.children.get(key[i]);
    if (!node) return [];
  }
  const results: Array<{ word: string; weight: number; isPersonal: boolean }> = [];
  const stack: TrieNode[] = [node];
  let visited = 0;
  while (stack.length > 0 && visited < 420) {
    const cur = stack.pop()!;
    visited++;
    if (cur.word && cur.word !== prefix) {
      results.push({ word: cur.word, weight: cur.weight, isPersonal: Boolean(cur.isPersonal) });
    }
    for (const child of cur.children.values()) {
      stack.push(child);
    }
  }
  results.sort((a, b) => b.weight - a.weight);
  return results.slice(0, limit);
}

// Initialize base Trie immediately on worker boot
rebuildAllTries();

self.onmessage = (ev: MessageEvent<WorkerMessage>) => {
  const msg = ev.data;
  if (!msg) return;

  if (msg.type === "load-personal") {
    rebuildAllTries(msg.entries || []);
    return;
  }

  if (msg.type === "predict") {
    const { reqId, lang, prefix, prevWord } = msg;
    const out: PredictionCandidate[] = [];
    const seen = new Set<string>();
    const pushUnique = (cand: PredictionCandidate) => {
      if (!cand.text || seen.has(cand.text)) return;
      seen.add(cand.text);
      out.push(cand);
    };

    const cleanPrefix = (prefix || "").trim();
    const cleanPrev = (prevWord || "").trim();

    if (cleanPrefix) {
      // 1. Check Myanmar / English Spelling Auto-Correction first!
      if (lang === "myanmar3") {
        const directFix = MYANMAR_SPELL_FIXES[cleanPrefix];
        if (directFix) {
          pushUnique({ text: directFix, kind: "spell", replaceLen: cleanPrefix.length });
        } else {
          // Prefix-match spelling mistake dictionary (e.g. typing "ပြသန" suggests "ပြဿနာ")
          for (const [typo, fix] of Object.entries(MYANMAR_SPELL_FIXES)) {
            if (typo.startsWith(cleanPrefix) && cleanPrefix.length >= 2 && fix !== cleanPrefix) {
              pushUnique({ text: fix, kind: "spell", replaceLen: cleanPrefix.length });
              break;
            }
          }
        }
      } else if (lang === "english") {
        const lower = cleanPrefix.toLowerCase();
        const engFix = ENGLISH_SPELL_FIXES[lower];
        if (engFix) {
          const cased =
            cleanPrefix[0] === cleanPrefix[0].toUpperCase()
              ? engFix[0].toUpperCase() + engFix.slice(1)
              : engFix;
          pushUnique({ text: cased, kind: "spell", replaceLen: cleanPrefix.length });
        }
      }

      // 2. Trie Prefix Completions (includes blended opt-in personal words!)
      const matches = searchPrefix(lang, cleanPrefix, 6);
      for (const m of matches) {
        let wordOut = m.word;
        if (lang === "english" && cleanPrefix[0] && cleanPrefix[0] === cleanPrefix[0].toUpperCase()) {
          wordOut = wordOut[0].toUpperCase() + wordOut.slice(1);
        }
        pushUnique({
          text: wordOut,
          kind: m.isPersonal ? "personal" : "prefix",
          replaceLen: cleanPrefix.length,
        });
      }
    } else if (cleanPrev) {
      // 3. Bigram / N-gram Next-Word Suggestions after Space or completed word!
      const map = BIGRAM_NEXT[lang] || {};
      const lookupKey = lang === "english" ? cleanPrev.toLowerCase() : cleanPrev;
      const nexts = map[lookupKey];
      if (nexts) {
        for (const w of nexts) {
          pushUnique({ text: w, kind: "next", replaceLen: 0 });
        }
      }
    }

    // 4. Fallback starter high-frequency suggestions when empty so bar is always helpful
    if (out.length < 4 && !cleanPrefix) {
      const defaults =
        lang === "myanmar3"
          ? ["မင်္ဂလာပါ", "ကျေးဇူးတင်ပါတယ်", "မြန်မာ", "ဖြစ်ပါသည်", "အဆင်ပြေ"]
          : lang === "english"
          ? ["The", "Thank you", "Please", "Myanmar", "Unicode"]
          : lang === "shan"
          ? ["မႂ်ႇသုင်", "ၶွပ်ႈၸႂ်", "လိၵ်ႈတႆး", "ၶႃႈ"]
          : lang === "sgaw-karen"
          ? ["မုၢ်ဂီၤဂ့ၤ", "တၢ်ဘျုး", "စှီၤကညီ", "ဂ့ၤ"]
          : lang === "mon"
          ? ["မင်္ဂလာ", "တင်ဂုဏ်", "မိပ်စိုတ်", "လိက်မန်"]
          : ["ကညီ", "တၢ်ဘျုး", "ဂ့ၤ", "လံာ်"];
      for (const w of defaults) {
        if (out.length >= 5) break;
        pushUnique({ text: w, kind: "next", replaceLen: 0 });
      }
    }

    self.postMessage({
      type: "predictions",
      reqId,
      candidates: out.slice(0, 6),
    });
  }
};
