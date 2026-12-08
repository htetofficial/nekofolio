/**
 * Neko Multilingual Keyboard — Comprehensive Searchable Emoji, Kaomoji & Symbol Catalog
 * 12 Categories · 650+ Items · Bilingual English & Burmese Keyword Search
 */

export interface EmojiItemDef {
  char: string;
  tags: string; // Space-separated English + Burmese search keywords
  skinToneSupport?: boolean;
  genderVariants?: { neutral: string; woman: string; man: string };
}

export type EmojiSkinTone = "" | "🏻" | "🏼" | "🏽" | "🏾" | "🏿";
export type EmojiGenderPref = "neutral" | "woman" | "man";

export const EMOJI_SKIN_TONE_OPTIONS: Array<{ id: EmojiSkinTone; preview: string; label: string }> = [
  { id: "", preview: "👋", label: "Default" },
  { id: "🏻", preview: "👋🏻", label: "Light" },
  { id: "🏼", preview: "👋🏼", label: "Med-Light" },
  { id: "🏽", preview: "👋🏽", label: "Medium" },
  { id: "🏾", preview: "👋🏾", label: "Med-Dark" },
  { id: "🏿", preview: "👋🏿", label: "Dark" },
];

export const EMOJI_GENDER_OPTIONS: Array<{ id: EmojiGenderPref; icon: string; label: string }> = [
  { id: "neutral", icon: "🧑", label: "Neutral" },
  { id: "woman", icon: "👩", label: "Woman" },
  { id: "man", icon: "👨", label: "Man" },
];

const SKIN_TONE_BASE_SET = new Set<string>([
  "👋", "🤚", "✋", "🖖", "👌", "🤌", "🤏", "✌️", "🤞", "🫰", "🤟", "🤘", "🤙",
  "👈", "👉", "👆", "👇", "☝️", "👍", "👎", "✊", "👊", "🤛", "🤜", "👏", "🙌",
  "🫶", "👐", "🤲", "🤝", "🙏", "✍️", "💅", "💪", "👶", "🧒", "👦", "👧",
  "🧑", "👩", "👨", "🧓", "👵", "👴", "🙋", "🙇", "💁", "🙅", "🙆", "🤷",
  "🤦", "🏃", "🚶", "💃", "🕺", "🧗", "🏋️", "🧘", "🛌", "🤰", "🤱", "👼",
  "🧑\u200D🎓", "👩\u200D🎓", "👨\u200D🎓",
  "🧑\u200D🏫", "👩\u200D🏫", "👨\u200D🏫",
  "🧑\u200D⚕️", "👩\u200D⚕️", "👨\u200D⚕️",
  "🧑\u200D💻", "👩\u200D💻", "👨\u200D💻",
  "🧑\u200D🍳", "👩\u200D🍳", "👨\u200D🍳",
  "🧑\u200D🎨", "👩\u200D🎨", "👨\u200D🎨",
  "👮", "🕵️", "💂", "🥷", "👷", "🫅", "👸", "🤴",
]);

export const GENDER_VARIANT_MAP: Record<string, { neutral: string; woman: string; man: string }> = {
  "🧑": { neutral: "🧑", woman: "👩", man: "👨" },
  "👶": { neutral: "🧒", woman: "👧", man: "👦" },
  "🙋": { neutral: "🙋", woman: "🙋‍♀️", man: "🙋‍♂️" },
  "🙇": { neutral: "🙇", woman: "🙇‍♀️", man: "🙇‍♂️" },
  "💁": { neutral: "💁", woman: "💁‍♀️", man: "💁‍♂️" },
  "🙅": { neutral: "🙅", woman: "🙅‍♀️", man: "🙅‍♂️" },
  "🙆": { neutral: "🙆", woman: "🙆‍♀️", man: "🙆‍♂️" },
  "🤷": { neutral: "🤷", woman: "🤷‍♀️", man: "🤷‍♂️" },
  "🤦": { neutral: "🤦", woman: "🤦‍♀️", man: "🤦‍♂️" },
  "🏃": { neutral: "🏃", woman: "🏃‍♀️", man: "🏃‍♂️" },
  "🚶": { neutral: "🚶", woman: "🚶‍♀️", man: "🚶‍♂️" },
  "🧘": { neutral: "🧘", woman: "🧘‍♀️", man: "🧘‍♂️" },
  "🧑‍🎓": { neutral: "🧑‍🎓", woman: "👩‍🎓", man: "👨‍🎓" },
  "🧑‍🏫": { neutral: "🧑‍🏫", woman: "👩‍🏫", man: "👨‍🏫" },
  "🧑‍⚕️": { neutral: "🧑‍⚕️", woman: "👩‍⚕️", man: "👨‍⚕️" },
  "🧑‍💻": { neutral: "🧑‍💻", woman: "👩‍💻", man: "👨‍💻" },
  "🧑‍🍳": { neutral: "🧑‍🍳", woman: "👩‍🍳", man: "👨‍🍳" },
  "🧑‍🎨": { neutral: "🧑‍🎨", woman: "👩‍🎨", man: "👨‍🎨" },
  "👮": { neutral: "👮", woman: "👮‍♀️", man: "👮‍♂️" },
  "🕵️": { neutral: "🕵️", woman: "🕵️‍♀️", man: "🕵️‍♂️" },
  "👷": { neutral: "👷", woman: "👷‍♀️", man: "👷‍♂️" },
  "💃": { neutral: "🧑‍🤝‍🧑", woman: "💃", man: "🕺" },
  "🫅": { neutral: "🫅", woman: "👸", man: "🤴" },
};

export function applyEmojiVariations(
  baseChar: string,
  skinTone: EmojiSkinTone = "",
  genderPref: EmojiGenderPref = "neutral"
): string {
  let target = baseChar;
  const gv = GENDER_VARIANT_MAP[baseChar];
  if (gv) {
    target = gv[genderPref];
  }
  if (!skinTone) return target;
  // Insert skin tone after first base codepoint if it's a ZWJ sequence or supported emoji
  const firstCp = Array.from(target)[0];
  const rest = Array.from(target).slice(1).join("");
  if (SKIN_TONE_BASE_SET.has(baseChar) || SKIN_TONE_BASE_SET.has(firstCp) || SKIN_TONE_BASE_SET.has(target.replace(/\uFE0F/g, ""))) {
    const cleanFirst = firstCp === "\uFE0F" ? "" : firstCp;
    const cleanRest = rest.startsWith("\uFE0F") ? rest.slice(1) : rest;
    return `${cleanFirst}${skinTone}${cleanRest}`;
  }
  return target;
}

export interface EmojiCategoryDef {
  id: string;
  icon: string;
  titleEn: string;
  titleMy: string;
  tags: string;
  items: EmojiItemDef[];
}

function e(char: string, tags: string): EmojiItemDef {
  return { char, tags };
}

function expandGroup(chars: string[], sharedTags: string): EmojiItemDef[] {
  return chars.map((ch) => ({ char: ch, tags: sharedTags }));
}

export const NEKO_EMOJI_CATEGORIES: EmojiCategoryDef[] = [
  {
    id: "smileys",
    icon: "😊",
    titleEn: "Smileys & Moods",
    titleMy: "မျက်နှာအမူအရာ",
    tags: "face smile happy laugh cry love mood emotion ပြုံး ပျော် ငို ရယ် ချစ် စိတ်",
    items: [
      e("😀", "grin happy smile ပျော် ပြုံး"),
      e("😃", "big smile happy glad ဝမ်းသာ"),
      e("😄", "laugh happy joy ရယ်"),
      e("😁", "beam grin teeth"),
      e("😆", "laugh haha lol ဟား"),
      e("🥹", "tears joy touched ဝမ်းသာမျက်ရည်"),
      e("😅", "sweat nervous awkward"),
      e("😂", "lol crying laughing tears funny ရယ်ရတယ်"),
      e("🤣", "rofl hilarious laugh"),
      e("😊", "blush cute happy warm ချစ်စရာ ပြုံး"),
      e("😇", "angel innocent blessed halo"),
      e("🙂", "slightly smiling polite ok"),
      e("🙃", "upside down silly playful"),
      e("😉", "wink flirt playful မျက်စိမှိတ်"),
      e("😌", "relieved calm peaceful စိတ်အေး"),
      e("😍", "heart eyes love crush ချစ်"),
      e("🥰", "smiling hearts adore loving ချစ်ခင်"),
      e("😘", "kiss blow kiss love အနမ်း"),
      e("😗", "kissing lips"),
      e("😙", "kissing smiling"),
      e("😚", "kissing closed eyes"),
      e("😋", "yummy delicious tasty စားကောင်း"),
      e("😛", "tongue playful"),
      e("😜", "wink tongue silly"),
      e("🤪", "zany crazy goofy"),
      e("😝", "squint tongue haha"),
      e("🤑", "money rich dollar ပိုက်ဆံ"),
      e("🤗", "hug embrace warm ဖက်"),
      e("🤭", "giggle shy oops ရှက်"),
      e("🫢", "gasp surprised"),
      e("🫣", "peeking shy hide ချောင်း"),
      e("🤫", "shh quiet secret တိတ်တိတ်"),
      e("🤔", "think hmm wonder စဉ်းစား"),
      e("🫡", "salute respect"),
      e("🤐", "zipper quiet secret"),
      e("🤨", "raised eyebrow suspect"),
      e("😐", "neutral poker face"),
      e("😑", "expressionless blank"),
      e("😶", "speechless quiet"),
      e("🫥", "dotted invisible"),
      e("😏", "smirk cool"),
      e("😒", "unamused side eye"),
      e("🙄", "eye roll whatever"),
      e("😬", "grimace awkward eek"),
      e("😮‍💨", "exhale sigh tired"),
      e("🤥", "lying pinocchio"),
      e("🫠", "melting hot embarrassed"),
      e("😴", "sleep tired zzz အိပ်"),
      e("😪", "sleepy drowsy"),
      e("🤤", "drool hungry"),
      e("😵", "dizzy knocked out"),
      e("🤯", "mind blown shocked"),
      e("🥳", "party celebrate birthday ပွဲ မွေးနေ့"),
      e("🥸", "disguise glasses mustache"),
      e("😎", "cool sunglasses swag မိုက်"),
      e("🤓", "nerd smart geek glasses စာ"),
      e("🧐", "monocle inspect analyze"),
      e("😕", "confused unsure"),
      e("😟", "worried anxious စိတ်ပူ"),
      e("🙁", "frown sad"),
      e("☹️", "sad unhappy ဝမ်းနည်း"),
      e("😮", "open mouth wow"),
      e("😯", "hushed surprised"),
      e("😲", "astonished shocked"),
      e("😳", "flushed shy embarrassed ရှက်"),
      e("🥺", "pleading puppy eyes please သနား"),
      e("😦", "frowning shock"),
      e("😨", "fear scared ကြောက်"),
      e("😰", "anxious sweat nervous"),
      e("😥", "sad relief"),
      e("😢", "cry tear sad ငို ဝမ်းနည်း"),
      e("😭", "sobbing loud cry ငို"),
      e("😱", "scream horror shocked"),
      e("😖", "confounded"),
      e("😣", "persevere struggle"),
      e("😞", "disappointed sad"),
      e("😓", "downcast sweat"),
      e("😩", "weary exhausted ပင်ပန်း"),
      e("😫", "tired exhausted"),
      e("🥱", "yawn sleepy tired အိပ်ချင်"),
      e("😤", "triumph huff proud"),
      e("😡", "angry mad rage စိတ်ဆိုး"),
      e("😠", "angry mad"),
      e("🤬", "cursing furious"),
      e("😈", "devil mischievous purple"),
      e("💀", "skull dead lmao"),
      e("👻", "ghost boo halloween"),
      e("👽", "alien ufo space"),
      e("🤖", "robot ai bot tech"),
    ],
  },
  {
    id: "hearts-hands",
    icon: "💖",
    titleEn: "Hearts & Gestures",
    titleMy: "အသည်းနှင့် လက်ဟန်",
    tags: "heart love hand gesture please thanks ok thumbs အသည်း ချစ် မေတ္တာ လက်",
    items: [
      ...expandGroup(["❤️", "🩷", "🧡", "💛", "💚", "💙", "🩵", "💜", "🤎", "🖤", "🩶", "🤍", "💖", "💗", "💓", "💞", "💕", "💘", "💝", "❣️", "❤️‍🔥", "❤️‍🩹", "💔", "🫶", "💌", "💋", "💒"], "heart love affection romance ချစ် အသည်း မေတ္တာ"),
      e("🙏", "pray thanks please namaste mingalarpar ကျေးဇူး ဆုတောင်း"),
      e("👍", "thumbs up good ok like approve ကောင်း ကြိုက်"),
      e("👎", "thumbs down bad dislike"),
      e("👏", "clap applause congrats လက်ခုပ်"),
      e("🙌", "celebrate praise hooray"),
      e("🤝", "handshake deal agree ညှိနှိုင်း"),
      e("👌", "ok fine perfect အိုကေ"),
      e("🤌", "pinched chef kiss"),
      e("✌️", "peace victory two ငြိမ်းချမ်း"),
      e("🤞", "fingers crossed luck hope"),
      e("🫰", "finger heart korean love ချစ်"),
      e("🤟", "love you sign"),
      e("🤘", "rock on cool"),
      e("🤙", "call me chill"),
      e("👋", "wave hello bye bye မင်္ဂလာပါ နှုတ်ဆက်"),
      e("🤚", "raised back hand"),
      e("✋", "stop high five hand"),
      e("🖖", "vulcan salute"),
      e("✍️", "write pen note စာရေး"),
      e("💪", "strong muscle power gym အား"),
      e("🫂", "hug people embrace care"),
      ...expandGroup(["👆", "👇", "👈", "👉", "☝️", "🫵", "✊", "👊", "🤛", "🤜", "👏", "👐", "🤲"], "hand point arrow direction လက် ညွှန်"),
    ],
  },
  {
    id: "people-professions",
    icon: "🧑",
    titleEn: "People & Professions",
    titleMy: "လူနှင့် အလုပ်အကိုင်",
    tags: "person woman man girl boy student doctor developer teacher chef artist wave shrug လူ ကျောင်းသား ဆရာ ဆရာဝန် မိန်းကလေး ယောက်ျားလေး",
    items: [
      e("🧑", "person neutral adult face"),
      e("🧒", "child kid boy girl"),
      e("🙋", "raise hand question ask me"),
      e("🙇", "bow sorry thanks please"),
      e("💁", "tipping hand info help"),
      e("🙅", "no stop disagree"),
      e("🙆", "ok agree yes"),
      e("🤷", "shrug dunno idk"),
      e("🤦", "facepalm omg duh"),
      e("🏃", "run runner exercise"),
      e("🚶", "walk stroll"),
      e("🧘", "meditate yoga calm zen တရားထိုင်"),
      e("💃", "dance party celebrate"),
      e("🧑‍🎓", "student graduate study ကျောင်းသား ဘွဲ့"),
      e("🧑‍🏫", "teacher professor teach ဆရာ ဆရာမ"),
      e("🧑‍⚕️", "doctor nurse health ဆရာဝန် သူနာပြု"),
      e("🧑‍💻", "developer programmer coding tech ပရိုဂရမ်မာ"),
      e("🧑‍🍳", "chef cook food စားဖိုမှူး"),
      e("🧑‍🎨", "artist paint design ပန်းချီ"),
      e("👮", "police officer ရဲ"),
      e("👷", "builder worker engineer အင်ဂျင်နီယာ"),
      e("🫅", "royal crown prince princess မင်းသား မင်းသမီး"),
    ],
  },
  {
    id: "girly-cute",
    icon: "🎀",
    titleEn: "Kawaii & Cute",
    titleMy: "ချစ်စရာ Kawaii",
    tags: "cute girly kawaii ribbon sparkle pink flower crown ချစ်စရာ ဖဲကြိုး ပန်း",
    items: [
      ...expandGroup(["🎀", "🌸", "🪷", "🪻", "🌷", "🌺", "🌹", "🌼", "💐", "🦋", "🦢", "🕊️", "🐱", "🐾", "🐰", "🧸", "🩰", "🪞", "👑", "💎", "💍", "👛", "🛍️", "✨", "🌟", "💫", "🌙", "☁️", "🌈", "🫧", "🐚", "🎠", "🎡", "🎨", "🩰", "🍓", "🍒", "🍑", "🧁", "🍰", "🍡", "🧋", "🍵", "💌"], "cute girly kawaii pink pretty ချစ်စရာ လှပ"),
    ],
  },
  {
    id: "animals-nature",
    icon: "🐱",
    titleEn: "Animals & Nature",
    titleMy: "တိရစ္ဆာန်နှင့် သဘာဝ",
    tags: "cat dog animal pet tree sun moon weather rain flower ကြောင် ခွေး သဘာဝ ရာသီဥတု",
    items: [
      ...expandGroup(["🐱", "🐈", "🐈‍⬛", "🐶", "🐕", "🐩", "🐰", "🐇", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵", "🙈", "🙉", "🙊", "🐔", "🐧", "🐦", "🐣", "🦆", "🦅", "🦉", "🦇", "🐺", "🐴", "🦄", "🐝", "🦋", "🐞", "🐢", "🐍", "🦖", "🐙", "🐠", "🐟", "🐬", "🐳", "🐋", "🦈", "🐘", "🦒", "🐪", "🦘", "🦥", "🦚", "🦜", "🦩", "🦢", "🕊️"], "animal pet cat neko dog bird fish ကြောင် ခွေး တိရစ္ဆာန်"),
      ...expandGroup(["🌞", "☀️", "🌤️", "⛅", "🌥️", "☁️", "🌦️", "🌧️", "⛈️", "🌩️", "🌨️", "❄️", "☃️", "💨", "🌪️", "🌫️", "🌈", "☔", "⚡", "🔥", "💧", "🌊", "🌍", "🌎", "🌏", "🌑", "🌒", "🌓", "🌔", "🌕", "🌖", "🌗", "🌘", "🌙", "⭐", "🌟", "✨", "☄️"], "weather sun rain cloud moon star earth fire water နေ မိုး တိမ် လ ကြယ်"),
      ...expandGroup(["🌱", "🌿", "☘️", "🍀", "🎋", "🎍", "🍃", "🍂", "🍁", "🌾", "🌲", "🌳", "🌴", "🌵", "🌷", "🌸", "🌹", "🌺", "🌻", "🌼", "💐", "🪷", "🍄"], "plant tree leaf flower nature ပန်း သစ်ပင်"),
    ],
  },
  {
    id: "food-drink",
    icon: "🍰",
    titleEn: "Food & Cafe",
    titleMy: "အစားအစာနှင့် ကော်ဖီ",
    tags: "food drink eat fruit cake coffee tea rice noodles စား သောက် မုန့် ကော်ဖီ လက်ဖက်ရည် ထမင်း",
    items: [
      ...expandGroup(["🍏", "🍎", "🍐", "🍊", "🍋", "🍌", "🍉", "🍇", "🍓", "🫐", "🍈", "🍒", "🍑", "🥭", "🍍", "🥥", "🥝", "🍅", "🥑", "🥦", "🥬", "🌶️", "🌽", "🥕", "🧄", "🧅", "🥔"], "fruit vegetable healthy food အသီး အရွက်"),
      ...expandGroup(["🥐", "🥯", "🍞", "🥖", "🥨", "🧀", "🥚", "🍳", "🥞", "🧇", "🥓", "🍗", "🍖", "🍔", "🍟", "🍕", "🌭", "🥪", "🌮", "🌯", "🥗", "🍜", "🍝", "🍲", "🍛", "🍣", "🍱", "🥟", "🍤", "🍙", "🍚", "🍘"], "meal eat lunch dinner noodles rice curry ထမင်း ခေါက်ဆွဲ ဟင်း"),
      ...expandGroup(["🍦", "🍧", "🍨", "🍩", "🍪", "🎂", "🍰", "🧁", "🥧", "🍫", "🍬", "🍭", "🍮", "🍯", "🍼", "🥛", "☕", "🫖", "🍵", "🧋", "🧃", "🥤", "🍺", "🍻", "🥂", "🍷", "🍹", "🍾"], "dessert sweet cake ice cream coffee tea boba ကော်ဖီ မုန့် ကိတ်"),
    ],
  },
  {
    id: "activity-celebration",
    icon: "🎉",
    titleEn: "Party & Music",
    titleMy: "ပွဲတော်နှင့် ဂီတ",
    tags: "party celebrate music sport game art award trophy ပွဲ ဂီတ သီချင်း ကစား",
    items: [
      ...expandGroup(["🎉", "🎊", "🎈", "🎂", "🎁", "🎀", "🎆", "🎇", "🧨", "✨", "🎄", "🎃", "🎋", "🎏", "🏆", "🥇", "🥈", "🥉", "🏅", "🎖️", "⚽", "🏀", "🏈", "⚾", "🎾", "🏐", "🏸", "🏓", "🥊", "🎮", "🕹️", "🎲", "♟️", "🎯", "🎳", "🎵", "🎶", "🎼", "🎤", "🎧", "🎸", "🎹", "🥁", "🎺", "🎻", "🎬", "🎭", "🎨", "📸", "📷"], "party celebrate music song game sport art ပွဲ သီချင်း ကစား"),
    ],
  },
  {
    id: "travel-tech",
    icon: "🚀",
    titleEn: "Tech, Work & Travel",
    titleMy: "နည်းပညာ၊ ရုံးနှင့် ခရီး",
    tags: "tech laptop phone computer book work office car plane travel ဖုန်း ကွန်ပျူတာ စာအုပ် အလုပ် ခရီး",
    items: [
      ...expandGroup(["💻", "🖥️", "🖨️", "⌨️", "🖱️", "📱", "📲", "☎️", "📞", "🔋", "🔌", "💡", "🔦", "📡", "🛰️", "🚀", "🛸", "✈️", "🛫", "🛬", "🚁", "🚂", "🚆", "🚇", "🚌", "🚗", "🚕", "🚙", "🏎️", "🚲", "🛵", "🚢", "⛵", "⚓", "🗺️", "🧭", "🏔️", "🏖️", "🏝️", "🏙️"], "tech phone laptop computer rocket plane car travel ဖုန်း ကွန်ပျူတာ ခရီး"),
      ...expandGroup(["📚", "📖", "📝", "✏️", "✒️", "🖊️", "🖌️", "🖍️", "📒", "📔", "📕", "📗", "📘", "📙", "📓", "📑", "📄", "📃", "📋", "📌", "📍", "📎", "🔗", "📐", "📏", "✂️", "🔒", "🔓", "🔑", "🗝️", "🔍", "🔎", "📧", "📨", "📩", "📤", "📥", "📦", "📫", "📅", "📆", "⏰", "⏱️", "⏳", "💰", "💵", "💳", "🪙"], "work office study book write email time money lock စာအုပ် အလုပ် ပိုက်ဆံ အချိန်"),
    ],
  },
  {
    id: "spiritual-flags",
    icon: "🪷",
    titleEn: "Culture & Flags",
    titleMy: "ဘာသာရေးနှင့် နိုင်ငံအလံ",
    tags: "myanmar flag buddhism dharma lotus prayer peace religion မြန်မာ အလံ ဘုရား တရား ကြာပန်း",
    items: [
      ...expandGroup(["☸️", "☸", "🪷", "🙏", "🕯️", "🛕", "🕍", "🕌", "⛪", "⛩️", "📿", "🔔", "☮️", "☯️", "🕉️", "✝️", "☪️", "✡️", "🪔", "⚱️"], "buddhism dharma temple lotus prayer spiritual peace ဘုရား တရား သာသနာ"),
      ...expandGroup(["🇲🇲", "🇹🇭", "🇸🇬", "🇯🇵", "🇰🇷", "🇺🇸", "🇬🇧", "🇫🇷", "🇩🇪", "🇦🇺", "🇨🇦", "🇮🇳", "🇨🇳", "🇻🇳", "🇱🇦", "🇰🇭", "🇲🇾", "🇮🇩", "🇵🇭", "🇳🇿", "🇨🇭", "🏴‍☠️", "🏳️‍🌈", "🏳️"], "flag country myanmar asia world အလံ မြန်မာ နိုင်ငံ"),
    ],
  },
  {
    id: "kaomoji",
    icon: "ʕ•ᴥ•ʔ",
    titleEn: "Kaomoji",
    titleMy: "Kaomoji မျက်နှာ",
    tags: "kaomoji text face neko bear cute happy love shrug ချစ်စရာ",
    items: [
      ...expandGroup([
        "(｡•̀ᴗ-)✧", "(づ｡◕‿‿◕｡)づ", "ʕ •ᴥ•ʔ", "(⁎⁍̴̛ᴗ⁍̴̛⁎)",
        "(✿◠‿◠)", "(っ˘ω˘ς )", "(*ฅ́˘ฅ̀*)♡", "(｡♥‿♥｡)",
        "(=^･ω･^=)", "(=①ω①=)", "ฅ^•ﻌ•^ฅ", "( ˘ ³˘)♥",
        "꒰ঌ(ˊ˘ˋ )໒꒱", "(人 •͈ᴗ•͈)", "(´,,•ω•,,)♡", "(*≧ω≦*)",
        "(╥﹏╥)", "(っ´▽`)っ", "☆*:.｡.o(≧▽≦)o.｡.:*☆", "( ˶ˆᗜˆ˵ )",
        "(˶ᵔ ᵕ ᵔ˶)", "( ⸝⸝•ᴗ•⸝⸝ )੭⁾⁾", "૮ ˶ᵔ ᵕ ᵔ˶ ა", "˚₊‧꒰ა ☆ ໒꒱ ‧₊˚",
        "¯\\_(ツ)_/¯", "(╯°□°）╯︵ ┻━┻", "┬─┬ノ( º _ ºノ)", "(☞ﾟヮﾟ)☞",
        "☜(ﾟヮﾟ☜)", "(ง •̀_•́)ง", "(•̀ᴗ•́)و ̑̑", "(ಥ﹏ಥ)",
        "(つ✧ω✧)つ", "＼(＾O＾)／", "(｡◕‿◕｡)", "(●´ω｀●)",
      ], "kaomoji text face cute happy neko bear shrug"),
    ],
  },
  {
    id: "aesthetic",
    icon: "✨",
    titleEn: "Aesthetic & Dividers",
    titleMy: "အလှဆင် သင်္ကေတ",
    tags: "aesthetic sparkle divider star border flower heart decor အလှ ကြယ် ပန်း",
    items: [
      ...expandGroup([
        "♡₊˚ 🦢・₊✧", "˚ ༘♡ ⋆｡˚", "୨୧ ‧₊˚ ⋅", "⋆｡°✩",
        "✿ ₊˚⊹", "✧.*ೃ༄", "⋆ ˚｡⋆୨୧˚", "♡˗ˏ✎*ೃ˚",
        "•°. *࿐", "·˚ ༘₊· ͟͟͞͞꒰➳", "── ♡ ──", "｡ﾟ•┈୨♡୧┈•ﾟ｡",
        "⋆˙⟡♡⟡˙⋆", "︵‿︵୨˚̣̣̣͙୧‿︵‿", "꒰ 🎀 ꒱", "₊˚⊹♡ ⊹˚₊",
        "♡", "♥", "❥", "❦", "✿", "❀", "❁", "✦", "✧", "✩", "✪", "✫", "✬", "✭", "✮", "✯", "⋆", "˚", "ೃ", "༄", "୨୧", "━━━━━━", "══════", "• • •",
      ], "aesthetic sparkle divider line star heart decor"),
    ],
  },
  {
    id: "sweet-chat",
    icon: "💌",
    titleEn: "Myanmar & EN Chat",
    titleMy: "မြန်မာ/EN နှုတ်ဆက်စာ",
    tags: "myanmar burmese greeting phrase mingalarpar thank love night မင်္ဂလာပါ ကျေးဇူး ချစ်",
    items: [
      ...expandGroup([
        "မင်္ဂလာပါ 🌸", "နေကောင်းလား 😊", "ဟုတ်ကဲ့ရှင့် 🎀", "ဟုတ်ကဲ့ခင်ဗျ 🙏",
        "ကျေးဇူးအများကြီးတင်ပါတယ် 💖", "အရမ်းချစ်တယ် 🩷", "ဂရုစိုက်နော် 🌷",
        "ကောင်းသောညပါ 🌙✨", "အိပ်မက်လှလှမက်ပါ 🧸", "ခဏလေးနော် 🐾",
        "ရပါတယ်ရှင့် 🫧", "ပျော်ရွှင်ပါစေ 🦋", "အဆင်ပြေပါစေ 🍀",
        "မွေးနေ့မှာ ပျော်ရွှင်ပါစေ 🎂", "အောင်မြင်ပါစေ 🌟", "ဘေးကင်းပါစေ 🙏",
        "Good morning ☀️", "Good night 🌙✨", "Thank you so much 💖",
        "Miss you so much ♡", "Have a wonderful day 🌸", "Take care! 🌷",
      ], "myanmar burmese chat greeting mingalarpar thank love morning night"),
    ],
  },
  {
    id: "badges-math",
    icon: "🔢",
    titleEn: "Checks, Arrows & Math",
    titleMy: "အမှတ်အသားနှင့် မြှား",
    tags: "check cross arrow star number math symbol currency status အမှန် မြှား သင်္ကေတ",
    items: [
      ...expandGroup(["✅", "☑️", "✔️", "❌", "❎", "❓", "❔", "❗", "❕", "‼️", "⁉️", "⚠️", "🚫", "⛔", "💯", "🆕", "🆓", "🆙", "🆗", "🆘", "🔴", "🟠", "🟡", "🟢", "🔵", "🟣", "⚫", "⚪", "🔶", "🔷"], "check cross badge warning status color circle ok"),
      ...expandGroup(["⬆️", "↗️", "➡️", "↘️", "⬇️", "↙️", "⬅️", "↖️", "↕️", "↔️", "↩️", "↪️", "⤴️", "⤵️", "🔄", "🔁", "🔂", "▶️", "⏩", "⏮️", "⏸️", "⏹️", "⏺️", "➕", "➖", "✖️", "➗", "♾️", "™️", "©️", "®️", "💲", "€", "£", "¥", "₹", "฿"], "arrow direction math currency play repeat plus minus"),
    ],
  },
];

export function searchNekoEmojis(query: string): Array<EmojiItemDef & { categoryId: string }> {
  const q = query.trim().toLowerCase();
  const results: Array<EmojiItemDef & { categoryId: string }> = [];
  const seen = new Set<string>();
  for (const cat of NEKO_EMOJI_CATEGORIES) {
    const catMatch = q.length > 0 && (
      cat.titleEn.toLowerCase().includes(q) ||
      cat.titleMy.toLowerCase().includes(q) ||
      cat.tags.toLowerCase().includes(q)
    );
    for (const item of cat.items) {
      if (seen.has(item.char)) continue;
      if (!q || catMatch || item.tags.toLowerCase().includes(q) || item.char.includes(q)) {
        seen.add(item.char);
        results.push({ ...item, categoryId: cat.id });
        if (results.length >= 180) return results;
      }
    }
  }
  return results;
}
