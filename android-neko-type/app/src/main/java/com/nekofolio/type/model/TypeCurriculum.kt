package com.nekofolio.type.model

data class TypeKeySpec(
    val ch: String,
    val shift: String = ch.uppercase(),
    val phys: String = ch,
    val finger: String = "l2",
    val home: Boolean = false
)

data class TypeLayoutSpec(
    val id: String,
    val name: String,
    val nameMy: String,
    val lang: String,
    val supportsPhysicalRemap: Boolean,
    val tipMy: String,
    val rows: List<List<TypeKeySpec>>
)

data class LessonVocabItem(
    val word: String,
    val ipa: String,
    val mmPron: String,
    val pos: String,
    val meaningMy: String,
    val example: String,
    val exampleMy: String,
    val writingTipMy: String
)

data class TypeLessonModule(
    val id: String,
    val track: String,
    val level: String,
    val title: String,
    val descMy: String,
    val items: List<LessonVocabItem>
)

data class WritingRuleCard(
    val title: String,
    val ruleMy: String,
    val bad: String,
    val good: String,
    val explainMy: String
)

data class WritingDrillItem(
    val promptMy: String,
    val target: String,
    val explain: String
)

data class PhonicsPair(
    val word: String,
    val ipa: String,
    val mmPron: String,
    val contrast: String,
    val meaningMy: String
)

data class PhonicsGroup(
    val symbol: String,
    val title: String,
    val howMy: String,
    val pairs: List<PhonicsPair>
)

data class HardwareOsProfile(
    val id: String,
    val label: String,
    val shiftLabel: String,
    val backLabel: String,
    val enterLabel: String,
    val bottomMods: String,
    val noteMy: String,
    val physAliases: Map<String, String> = emptyMap()
)

object TypeCurriculum {

    val FINGER_COLORS: Map<String, Int> = mapOf(
        "l5" to 0xFFEC4899.toInt(),
        "l4" to 0xFF8B5CF6.toInt(),
        "l3" to 0xFF3B82F6.toInt(),
        "l2" to 0xFF10B981.toInt(),
        "r2" to 0xFF14B8A6.toInt(),
        "r3" to 0xFF0EA5E9.toInt(),
        "r4" to 0xFFF59E0B.toInt(),
        "r5" to 0xFFF43F5E.toInt(),
    )

    val FINGER_NAMES_MY: Map<String, String> = mapOf(
        "l5" to "ဘယ်လက်သန်း (L-Pinky)",
        "l4" to "ဘယ်လက်သူကြွယ် (L-Ring)",
        "l3" to "ဘယ်လက်ခလယ် (L-Middle)",
        "l2" to "ဘယ်လက်ညှိုး (L-Index)",
        "r2" to "ညာလက်ညှိုး (R-Index)",
        "r3" to "ညာလက်ခလယ် (R-Middle)",
        "r4" to "ညာလက်သူကြွယ် (R-Ring)",
        "r5" to "ညာလက်သန်း (R-Pinky)",
    )

    val LAYOUTS: List<TypeLayoutSpec> = listOf(
        TypeLayoutSpec(
            id = "flow-en",
            name = "🌊 Neko Flow Duo EN",
            nameMy = "Neko Flow Duo · EN (EAISHRNOT)",
            lang = "en",
            supportsPhysicalRemap = true,
            tipMy = "အင်္ဂလိပ်စာလုံးအများဆုံး ၉ လုံး (E A I S H R N O T) ကို Home Row ပေါ်မှာ တန်းရိုက်နိုင်ပါတယ်။",
            rows = listOf(
                listOf(
                    TypeKeySpec("l", "L", "q", "l5"),
                    TypeKeySpec("d", "D", "w", "l4"),
                    TypeKeySpec("c", "C", "e", "l3"),
                    TypeKeySpec("u", "U", "r", "l2"),
                    TypeKeySpec("m", "M", "t", "l2"),
                    TypeKeySpec("f", "F", "y", "r2"),
                    TypeKeySpec("p", "P", "u", "r2"),
                    TypeKeySpec("g", "G", "i", "r3"),
                    TypeKeySpec("w", "W", "o", "r4"),
                    TypeKeySpec("y", "Y", "p", "r5"),
                ),
                listOf(
                    TypeKeySpec("e", "E", "a", "l5", true),
                    TypeKeySpec("a", "A", "s", "l4", true),
                    TypeKeySpec("i", "I", "d", "l3", true),
                    TypeKeySpec("s", "S", "f", "l2", true),
                    TypeKeySpec("h", "H", "g", "l2", true),
                    TypeKeySpec("r", "R", "h", "r2", true),
                    TypeKeySpec("n", "N", "j", "r2", true),
                    TypeKeySpec("o", "O", "k", "r3", true),
                    TypeKeySpec("t", "T", "l", "r4", true),
                ),
                listOf(
                    TypeKeySpec("b", "B", "z", "l5"),
                    TypeKeySpec("v", "V", "x", "l4"),
                    TypeKeySpec("k", "K", "c", "l3"),
                    TypeKeySpec("x", "X", "v", "l2"),
                    TypeKeySpec("j", "J", "b", "r2"),
                    TypeKeySpec("q", "Q", "n", "r2"),
                    TypeKeySpec("z", "Z", "m", "r3"),
                ),
            ),
        ),
        TypeLayoutSpec(
            id = "qwerty",
            name = "⌨️ QWERTY",
            nameMy = "English QWERTY",
            lang = "en",
            supportsPhysicalRemap = false,
            tipMy = "လက်ညှိုး ၂ ချောင်းကို F နှင့် J ပေါ်တင်ပြီး စာရိုက်လေ့ကျင့်ပါ။",
            rows = listOf(
                listOf(
                    TypeKeySpec("q", "Q", "q", "l5"),
                    TypeKeySpec("w", "W", "w", "l4"),
                    TypeKeySpec("e", "E", "e", "l3"),
                    TypeKeySpec("r", "R", "r", "l2"),
                    TypeKeySpec("t", "T", "t", "l2"),
                    TypeKeySpec("y", "Y", "y", "r2"),
                    TypeKeySpec("u", "U", "u", "r2"),
                    TypeKeySpec("i", "I", "i", "r3"),
                    TypeKeySpec("o", "O", "o", "r4"),
                    TypeKeySpec("p", "P", "p", "r5"),
                ),
                listOf(
                    TypeKeySpec("a", "A", "a", "l5"),
                    TypeKeySpec("s", "S", "s", "l4"),
                    TypeKeySpec("d", "D", "d", "l3"),
                    TypeKeySpec("f", "F", "f", "l2", true),
                    TypeKeySpec("g", "G", "g", "l2"),
                    TypeKeySpec("h", "H", "h", "r2"),
                    TypeKeySpec("j", "J", "j", "r2", true),
                    TypeKeySpec("k", "K", "k", "r3"),
                    TypeKeySpec("l", "L", "l", "r4"),
                ),
                listOf(
                    TypeKeySpec("z", "Z", "z", "l5"),
                    TypeKeySpec("x", "X", "x", "l4"),
                    TypeKeySpec("c", "C", "c", "l3"),
                    TypeKeySpec("v", "V", "v", "l2"),
                    TypeKeySpec("b", "B", "b", "l2"),
                    TypeKeySpec("n", "N", "n", "r2"),
                    TypeKeySpec("m", "M", "m", "r2"),
                ),
            ),
        ),
        TypeLayoutSpec(
            id = "flow-my",
            name = "🌊 Neko Flow မြန်မာ",
            nameMy = "Neko Flow Duo · မြန်မာ (Home Row 72.8%)",
            lang = "my",
            supportsPhysicalRemap = true,
            tipMy = "မြန်မာဗျည်းအများဆုံး ၉ လုံး (က င သ ပ စ ရ န မ တ) ကို Home Row ပေါ်မှာ တန်းရိုက်နိုင်ပါတယ်။",
            rows = listOf(
                listOf(
                    TypeKeySpec("အ", "ဧ", "q", "l5"),
                    TypeKeySpec("လ", "ဠ", "w", "l4"),
                    TypeKeySpec("ည", "ဉ", "e", "l3"),
                    TypeKeySpec("ခ", "ဃ", "r", "l2"),
                    TypeKeySpec("ယ", "ျ", "t", "l2"),
                    TypeKeySpec("ဖ", "ဗ", "y", "r2"),
                    TypeKeySpec("ထ", "ဌ", "u", "r2"),
                    TypeKeySpec("ဆ", "ဈ", "i", "r3"),
                    TypeKeySpec("ဘ", "ဨ", "o", "r4"),
                    TypeKeySpec("ဝ", "ွ", "p", "r5"),
                ),
                listOf(
                    TypeKeySpec("က", "္က", "a", "l5", true),
                    TypeKeySpec("င", "င်္", "s", "l4", true),
                    TypeKeySpec("သ", "ဿ", "d", "l3", true),
                    TypeKeySpec("ပ", "္ပ", "f", "l2", true),
                    TypeKeySpec("စ", "္စ", "g", "l2", true),
                    TypeKeySpec("ရ", "ြ", "h", "r2", true),
                    TypeKeySpec("န", "ဏ", "j", "r2", true),
                    TypeKeySpec("မ", "ှ", "k", "r3", true),
                    TypeKeySpec("တ", "ဋ", "l", "r4", true),
                ),
                listOf(
                    TypeKeySpec("ဒ", "ဓ", "z", "l5"),
                    TypeKeySpec("ဟ", "ဍ", "x", "l4"),
                    TypeKeySpec("ဂ", "ဃ", "c", "l3"),
                    TypeKeySpec("ဗ", "ဘ", "v", "l2"),
                    TypeKeySpec("ဇ", "ဈ", "b", "r2"),
                    TypeKeySpec("ဉ", "ဎ", "n", "r2"),
                    TypeKeySpec("ဏ", "ဿ", "m", "r3"),
                ),
                listOf(
                    TypeKeySpec("ေ", "ဲ", ";", "r5"),
                    TypeKeySpec("ာ", "ါ", "'", "r5"),
                    TypeKeySpec("ိ", "ီ", "[", "r4"),
                    TypeKeySpec("ု", "ူ", "]", "r5"),
                    TypeKeySpec("်", "္", "\\", "r5"),
                    TypeKeySpec("း", "ံ", "/", "r5"),
                    TypeKeySpec("ျ", "့", ",", "r3"),
                    TypeKeySpec("ြ", "၊", ".", "r4"),
                    TypeKeySpec("ွ", "။", "-", "r5"),
                    TypeKeySpec("ှ", "၌", "=", "r5"),
                ),
            ),
        ),
        TypeLayoutSpec(
            id = "myanmar3",
            name = "🇲🇲 Myanmar3 / Gboard",
            nameMy = "Gboard / Myanmar3 စံ",
            lang = "my",
            supportsPhysicalRemap = true,
            tipMy = "ဖုန်းနှင့် Desktop တွင် လူသုံးများသော Myanmar3 / Gboard စံ လက်ကွက်ဖြစ်ပါတယ်။",
            rows = listOf(
                listOf(
                    TypeKeySpec("ဆ", "ဈ", "q", "l5"),
                    TypeKeySpec("တ", "ဝ", "w", "l4"),
                    TypeKeySpec("န", "ဣ", "e", "l3"),
                    TypeKeySpec("မ", "၎", "r", "l2"),
                    TypeKeySpec("အ", "ဤ", "t", "l2"),
                    TypeKeySpec("ပ", "၌", "y", "r2"),
                    TypeKeySpec("က", "ဥ", "u", "r2"),
                    TypeKeySpec("င", "၍", "i", "r3"),
                    TypeKeySpec("သ", "ဿ", "o", "r4"),
                    TypeKeySpec("စ", "ဏ", "p", "r5"),
                ),
                listOf(
                    TypeKeySpec("ေ", "ဗ", "a", "l5"),
                    TypeKeySpec("ျ", "ှ", "s", "l4"),
                    TypeKeySpec("ိ", "ီ", "d", "l3"),
                    TypeKeySpec("်", "္", "f", "l2", true),
                    TypeKeySpec("ါ", "ွ", "g", "l2"),
                    TypeKeySpec("့", "ံ", "h", "r2"),
                    TypeKeySpec("ြ", "ဲ", "j", "r2", true),
                    TypeKeySpec("ု", "ဒ", "k", "r3"),
                    TypeKeySpec("ူ", "ဓ", "l", "r4"),
                    TypeKeySpec("း", "ဂ", ";", "r5"),
                ),
                listOf(
                    TypeKeySpec("ဖ", "ဇ", "z", "l5"),
                    TypeKeySpec("ထ", "ဌ", "x", "l4"),
                    TypeKeySpec("ခ", "ဃ", "c", "l3"),
                    TypeKeySpec("လ", "ဠ", "v", "l2"),
                    TypeKeySpec("ဘ", "ယ", "b", "r2"),
                    TypeKeySpec("ည", "ဉ", "n", "r2"),
                    TypeKeySpec("ာ", "ဦ", "m", "r3"),
                ),
            ),
        ),
    )

    private val CORE_LESSONS: List<TypeLessonModule> = listOf(
        TypeLessonModule(
            id = "flow-home-1",
            track = "flow",
            level = "A1 · Flow Home Row",
            title = "Home Row Foundation (EAISHRNOT)",
            descMy = "Neko Flow Duo ရဲ့ Home Row စာလုံး ၉ လုံးတည်းနဲ့ အင်္ဂလိပ်စကားလုံးများကို အသံထွက်နှင့်တကွ လေ့ကျင့်ပါ။",
            items = listOf(
                LessonVocabItem("eat", "/iːt/", "အိ(တ်)", "verb", "စားသည်", "Let us eat breakfast together.", "အတူတူ မနက်စာ စားကြရအောင်။", "Subject + verb 'eat' + object အစီအစဉ်ဖြင့် ရေးပါ။"),
                LessonVocabItem("tea", "/tiː/", "တီး", "noun", "လက်ဖက်ရည်", "She drinks hot green tea.", "သူမက လက်ဖက်ရည်ပူပူ သောက်တယ်။", "Tea သည် Uncountable noun ဖြစ်၍ 'a cup of tea' ဟုရေးပါ။"),
                LessonVocabItem("heart", "/hɑːrt/", "ဟာ(တ်)", "noun", "နှလုံးသား / စိတ်နှလုံး", "Learn English with your heart.", "စိတ်နှလုံးအပြည့်နဲ့ အင်္ဂလိပ်စာ လေ့လာပါ။", "ဤနေရာတွင် 'ear' ကို 'အာ' (/ɑːr/) ဟု ထွက်ပါသည်။"),
                LessonVocabItem("train", "/treɪn/", "ထရိန်း", "noun/verb", "ရထား / လေ့ကျင့်သည်", "I train my typing every morning.", "မနက်တိုင်း စာရိုက်လေ့ကျင့်တယ်။", "Train ကို Noun (ရထား) နှင့် Verb (လေ့ကျင့်သည်) ၂ မျိုးလုံး သုံးနိုင်သည်။"),
                LessonVocabItem("share", "/ʃer/", "ရှဲ(ရ်)", "verb", "မျှဝေသည်", "Please share this free app.", "ဒီအခမဲ့ App ကို မျှဝေပေးပါ။", "'sh' တွဲလျှင် 'ရှ' (/ʃ/) အသံထွက်ပါသည်။"),
                LessonVocabItem("earth", "/ɜːrθ/", "အာ့(သ်)", "noun", "ကမ္ဘာမြေ", "Protect our green earth.", "ကျွန်ုပ်တို့ရဲ့ ကမ္ဘာမြေကို ကာကွယ်ပါ။", "စာလုံးအဆုံး 'th' (/θ/) ကို လျှာဖျားသွားကြားညှပ်၍ ထွက်ပါ။"),
                LessonVocabItem("station", "/ˈsteɪ.ʃən/", "စတေး-ရှင်", "noun", "ဘူတာရုံ / စခန်း", "The train arrives at the station.", "ရထားက ဘူတာရုံကို ဆိုက်ရောက်တယ်။", "အဆုံး '-tion' တွေ့တိုင်း '-ရှင်' (/ʃən/) ဟု ဖတ်/ရေးပါ။"),
            ),
        ),
        TypeLessonModule(
            id = "daily-a1",
            track = "english",
            level = "A1 · Essential Vocab",
            title = "Daily Life & Silent Letters",
            descMy = "နေ့စဉ်သုံးနှင့် Silent Letters (အသံမထွက်သော အက္ခရာများ) ပါသော အင်္ဂလိပ်စကားလုံးများ။",
            items = listOf(
                LessonVocabItem("thank", "/θæŋk/", "သန့်(ခ်)", "verb", "ကျေးဇူးတင်သည်", "Thank you for helping me.", "ကူညီပေးတဲ့အတွက် ကျေးဇူးတင်ပါတယ်။", "'Thank you for + V-ing' ပုံစံသုံးပါ။"),
                LessonVocabItem("write", "/raɪt/", "ရိုက်(တ်)", "verb", "ရေးသားသည်", "Write a clear note in English.", "အင်္ဂလိပ်လို ရှင်းလင်းတဲ့မှတ်စု ရေးပါ။", "Silent 'W': 'wr-' တွင် 'w' ကို အသံမထွက်ပါ။"),
                LessonVocabItem("know", "/noʊ/", "နိုး", "verb", "သိသည်", "Do you know the correct spelling?", "စာလုံးပေါင်းအမှန်ကို သိပါသလား။", "Silent 'K': 'kn-' တွင် 'k' ကို အသံမထွက်ပါ။"),
                LessonVocabItem("listen", "/ˈlɪs.ən/", "လစ်-ဆန်", "verb", "နားထောင်သည်", "Listen carefully to the voice.", "အသံကို ဂရုတစိုက် နားထောင်ပါ။", "Silent 't'! 'listen' တွင် 't' မထွက်ပါ။"),
                LessonVocabItem("schedule", "/ˈskedʒ.uːl/", "စကက်-ဂျူး(လ်)", "noun/verb", "အချိန်ဇယား", "Please confirm our meeting schedule.", "အစည်းအဝေး အချိန်ဇယားကို အတည်ပြုပေးပါ။", "US တွင် 'sk'၊ UK တွင် 'sh' ထွက်ပြီး နှစ်မျိုးလုံး မှန်ပါတယ်။"),
                LessonVocabItem("definitely", "/ˈdef.ə.nət.li/", "ဒက်-ဖ-နတ်-လီ", "adverb", "သေချာပေါက်", "Daily practice will definitely help.", "နေ့တိုင်းလေ့ကျင့်မှုက သေချာပေါက် ကူညီပါမယ်။", "စာလုံးပေါင်း: de + finite + ly ('a' မပါပါ)။"),
            ),
        ),
        TypeLessonModule(
            id = "writing-grammar",
            track = "writing",
            level = "A2–B1 · Sentence Writing",
            title = "Sentence Structure & Grammar Coach",
            descMy = "အင်္ဂလိပ်ဝါကျ (SVO) ရေးသားနည်းနှင့် မြန်မာများ မှားတတ်သော Grammar အချက်များ။",
            items = listOf(
                LessonVocabItem("I agree with your idea.", "/aɪ əˈɡriː wɪð jʊr aɪˈdiː.ə/", "အိုင် အဂရီး ဝစ်(သ်) ယော်(ရ်) အိုင်ဒီးယား", "SVO Rule", "သင့်အကြံကို ကျွန်တော် သဘောတူပါတယ်။", "I completely agree with your plan.", "သင့်အစီအစဉ်ကို အပြည့်အဝ သဘောတူပါတယ်။", "⚠️ 'I am agree' ဟု မရေးရ! 'I agree' ဟုသာ ရေးပါ။"),
                LessonVocabItem("Could you explain this again?", "/kʊd juː ɪkˈspleɪn ðɪs əˈɡen/", "ခု(ဒ်) ယူ အိတ်(စ်)ပလိန်း ဒစ်(စ်) အဂိန်း", "Polite Request", "ဒါလေးကို နောက်တစ်ခေါက် ရှင်းပြပေးနိုင်မလား။", "Could you please check this file?", "ဒီဖိုင်လေး စစ်ပေးနိုင်မလား။", "'Can you' ထက် 'Could you' က ပိုယဉ်ကျေးပါတယ်။"),
                LessonVocabItem("Because it rained, we stayed home.", "/bɪˈkɔːz ɪt reɪnd wiː steɪd hoʊm/", "ဘီကော့(စ်) အစ်(တ်) ရိန်း(ဒ်)၊ ဝီ စတိတ်(ဒ်) ဟုမ်း", "Grammar", "မိုးရွာသောကြောင့် အိမ်မှာနေခဲ့တယ်။", "We stayed inside because of the rain.", "မိုးကြောင့် အိမ်ထဲမှာ နေခဲ့ကြတယ်။", "⚠️ 'Because ... so ...' တွဲမရေးရ! Because ပါရင် so ဖြုတ်ပါ။"),
                LessonVocabItem("However, we need more practice.", "/haʊˈev.ər wiː niːd mɔːr ˈpræk.tɪs/", "ဟောင်း-အဲဗား၊ ဝီ နီး(ဒ်) မော ပရက်-တစ်(စ်)", "Essay Connector", "သို့သော်လည်း ပိုမိုလေ့ကျင့်ဖို့ လိုပါတယ်။", "The lesson is short; however, it helps.", "သင်ခန်းစာတိုပေမဲ့ အကျိုးရှိတယ်။", "'However,' ပြီးလျှင် comma (,) အမြဲခံရေးပါ။"),
            ),
        ),
        TypeLessonModule(
            id = "flow-my-1",
            track = "myanmar",
            level = "မြန်မာ · Flow Home Row",
            title = "မြန်မာ Home Row (ကငသပစရနမတ)",
            descMy = "မြန်မာစာ ဗျည်းအများဆုံး Home Row ၉ လုံးနှင့် Unicode စီစဉ်ပုံမှန်အောင် လေ့ကျင့်ပါ။",
            items = listOf(
                LessonVocabItem("မင်္ဂလာပါ", "/mɪ̀ɴ.ɡə.là.bà/", "မင်-ဂ-လာ-ပါ", "greeting", "Hello / Mingalaba", "Hello, welcome to NekoType!", "မင်္ဂလာပါ၊ NekoType မှ ကြိုဆိုပါတယ်။", "မ + ိ + င + ် + ္ + ဂ + လ + ာ + ပ + ာ"),
                LessonVocabItem("စာရေးတယ်", "/sà.jé.dɛ̀/", "စာ-ရေး-တယ်", "phrase", "Writes / Writing", "She writes clearly every morning.", "သူမက မနက်တိုင်း စာရေးတယ်။", "'ရ' ရိုက်ပြီးမှ 'ေ' နောက်ကရိုက်ပါ။"),
                LessonVocabItem("တကယ်လေ", "/də.ɡɛ̀.lè/", "တ-ကယ်-လေ", "phrase", "Really!", "You can type fast, really!", "တကယ်လေ မြန်မြန်ရိုက်နိုင်ပါတယ်။", "CLDR Guard: 'တကယ်ေလ' မဖြစ်စေရန် 'လ' ပြီးမှ 'ေ' ရိုက်ပါ။"),
                LessonVocabItem("ပညာရေး", "/pjɪ̀ɴ.ɲà.jé/", "ပျင်-ညာ-ရေး", "noun", "Education", "Education builds our future.", "ပညာရေးက အနာဂတ်ကို တည်ဆောက်ပေးတယ်။", "ပ + ည + ာ + ရ + ေ + း"),
            ),
        ),
    )

    val OS_REGIONS: List<HardwareOsProfile> = listOf(
        HardwareOsProfile(
            id = "win-us",
            label = "🪟 Windows · US ANSI",
            shiftLabel = "⇧ Shift",
            backLabel = "⌫ Backspace",
            enterLabel = "↵ Enter",
            bottomMods = "Ctrl · Win · Alt · [Space] · Alt · Ctrl",
            noteMy = "Windows US ANSI စံ ခလုတ်ပုံစံ"
        ),
        HardwareOsProfile(
            id = "mac-us",
            label = "🍎 Mac · US ANSI",
            shiftLabel = "⇧ shift",
            backLabel = "⌫ delete",
            enterLabel = "⏎ return",
            bottomMods = "fn · ⌃ Control · ⌥ Option · ⌘ Command · [Space] · ⌘ · ⌥",
            noteMy = "macOS US ANSI (⌘ Command · ⌥ Option · Delete · Return)"
        ),
        HardwareOsProfile(
            id = "uk-iso",
            label = "🇬🇧 UK / EU · ISO",
            shiftLabel = "⇧ Shift (ISO)",
            backLabel = "⌫ Backspace",
            enterLabel = "⏎ ISO Return",
            bottomMods = "Ctrl · Super · Alt · [Space] · AltGr · #~ · Ctrl",
            noteMy = "UK / European ISO စံ (AltGr · #~ · ISO Return)"
        ),
        HardwareOsProfile(
            id = "jp-jis",
            label = "🇯🇵 Japan · JIS",
            shiftLabel = "⇧ Shift",
            backLabel = "⌫ BS",
            enterLabel = "↵ Enter (JIS)",
            bottomMods = "Ctrl · Win · 無変換 · [Space] · 変換 · かな · _ろ",
            noteMy = "Japan JIS 109 (無変換 · 変換 · かな · ¥| · @ · :*)",
            physAliases = mapOf(":" to "'", "@" to "[", "^" to "=", "¥" to "\\")
        ),
        HardwareOsProfile(
            id = "generic-ime",
            label = "🌐 Phone / Native IME",
            shiftLabel = "⇧ Shift",
            backLabel = "⌫ Back",
            enterLabel = "↵ Next",
            bottomMods = "🌐 IME · Gboard / Neko Keyboard Direct Input",
            noteMy = "Android / Neko Keyboard IME ဖြင့် တိုက်ရိုက်ရိုက်ရန်"
        ),
    )

    val DEVICE_PROFILES: List<Pair<String, String>> = listOf(
        "tablet" to "📱 Phone / Tablet Touch",
        "laptop" to "💻 Laptop Compact",
        "desktop" to "🖥️ External Desktop"
    )

    val NUMBER_ROWS: Map<String, List<TypeKeySpec>> = mapOf(
        "en" to listOf(
            TypeKeySpec("1", "!", "1", "l5"),
            TypeKeySpec("2", "@", "2", "l4"),
            TypeKeySpec("3", "#", "3", "l3"),
            TypeKeySpec("4", "\$", "4", "l2"),
            TypeKeySpec("5", "%", "5", "l2"),
            TypeKeySpec("6", "^", "6", "r2"),
            TypeKeySpec("7", "&", "7", "r2"),
            TypeKeySpec("8", "*", "8", "r3"),
            TypeKeySpec("9", "(", "9", "r4"),
            TypeKeySpec("0", ")", "0", "r5"),
        ),
        "my" to listOf(
            TypeKeySpec("၁", "1", "1", "l5"),
            TypeKeySpec("၂", "2", "2", "l4"),
            TypeKeySpec("၃", "3", "3", "l3"),
            TypeKeySpec("၄", "4", "4", "l2"),
            TypeKeySpec("၅", "5", "5", "l2"),
            TypeKeySpec("၆", "6", "6", "r2"),
            TypeKeySpec("၇", "7", "7", "r2"),
            TypeKeySpec("၈", "8", "8", "r3"),
            TypeKeySpec("၉", "9", "9", "r4"),
            TypeKeySpec("၀", "0", "0", "r5"),
        ),
    )

    val LESSONS: List<TypeLessonModule> =
        CORE_LESSONS + TypePracticePacks.FLOW_DUO_PACKS + TypePracticePacks.QWERTY_PACKS + TypePracticePacks.MYANMAR_PACKS

    val WRITING_RULES: List<WritingRuleCard> = listOf(
        WritingRuleCard(
            title = "1. English Word Order (SVO) vs မြန်မာ (SOV)",
            ruleMy = "မြန်မာမှာ Verb က နောက်ဆုံးမှာနေပေမဲ့ အင်္ဂလိပ်မှာ Subject + Verb + Object အစီအစဉ်နဲ့ အမြဲရေးပါ။",
            bad = "I everyday English study.",
            good = "I study English every day.",
            explainMy = "'study English' (Verb + Object) ကို တွဲရေးပြီး အချိန်ပြစကားကို ဝါကျအဆုံးမှာ ထားပါ။",
        ),
        WritingRuleCard(
            title = "2. No 'am/is/are' before a base Verb",
            ruleMy = "Present Simple ဝါကျတွေမှာ Verb (agree, go, like, know) ရှေ့ 'am/is/are' ထည့်မရေးရပါ။",
            bad = "I am agree with you.",
            good = "I agree with you.",
            explainMy = "He/She/It ဖြစ်မှ Verb နောက် '-s/-es' ထည့်ပေးရုံပါပဲ။",
        ),
        WritingRuleCard(
            title = "3. Never pair 'Because' + 'So'",
            ruleMy = "မြန်မာလို '…သောကြောင့် …ဒါကြောင့်' လို့ ပြောတတ်ပေမဲ့ အင်္ဂလိပ်မှာ 'Because' ပါရင် 'so' ဖြုတ်ရပါတယ်။",
            bad = "Because I was busy, so I didn't call.",
            good = "Because I was busy, I didn't call.",
            explainMy = "Because clause ပြီးလျှင် comma (,) ခံပြီး main clause တိုက်ရိုက်ဆက်ပါ။",
        ),
    )

    val WRITING_DRILLS: List<WritingDrillItem> = listOf(
        WritingDrillItem(
            promptMy = "ကျွန်တော် သင့်အကြံကို သဘောတူပါတယ်။ (Hint: agree ရှေ့ am မထည့်ရ)",
            target = "I agree with your idea.",
            explain = "Use 'I agree with...' instead of 'I am agree'.",
        ),
        WritingDrillItem(
            promptMy = "ကျေးဇူးပြု၍ ဒီဖိုင်လေး စစ်ပေးနိုင်မလား။ (Polite Request)",
            target = "Could you please check this file?",
            explain = "'Could you please + verb' sounds polite and professional.",
        ),
        WritingDrillItem(
            promptMy = "နေ့တိုင်း လေ့ကျင့်ခြင်းက အင်္ဂလိပ်စာကို တိုးတက်စေတယ်။",
            target = "Daily practice improves my English.",
            explain = "Singular subject 'Daily practice' takes 'improves'.",
        ),
    )

    val PHONICS_LAB: List<PhonicsGroup> = listOf(
        PhonicsGroup(
            symbol = "th  /θ/",
            title = "Voiceless 'th' — လျှာဖျားသွားကြားညှပ် လေသံ",
            howMy = "လျှာဖျားလေးကို သွားကြားညှပ်ပြီး အသံကြိုးမတုန်ဘဲ လေမှုတ်ထုတ်ပါ ('တ' သို့ 'ဆ' သံ မဖြစ်စေရ)။",
            pairs = listOf(
                PhonicsPair("think", "/θɪŋk/", "သင့်(ခ်)", "vs sink /sɪŋk/", "စဉ်းစားသည်"),
                PhonicsPair("thank", "/θæŋk/", "သန့်(ခ်)", "vs tank /tæŋk/", "ကျေးဇူးတင်သည်"),
                PhonicsPair("three", "/θriː/", "သရီး", "vs tree /triː/", "သုံး (၃)"),
            ),
        ),
        PhonicsGroup(
            symbol = "v /v/ vs w /w/",
            title = "'V' နှင့် 'W' အသံကွဲပြားချက်",
            howMy = "'V' ကို အပေါ်သွားဖြင့် အောက်နှုတ်ခမ်းကိုက်၍ တုန်ခါသံထွက်ပါ။ 'W' ကို နှုတ်ခမ်းဝိုင်း၍ 'ဝ' ထွက်ပါ။",
            pairs = listOf(
                PhonicsPair("very", "/ˈver.i/", "ဗယ်-ရီ", "vs wary /ˈwer.i/", "အလွန်"),
                PhonicsPair("vine", "/vaɪn/", "ဗိုင်း(န်)", "vs wine /waɪn/", "နွယ်ပင်"),
            ),
        ),
        PhonicsGroup(
            symbol = "-ed /t · d · ɪd/",
            title = "Past Tense '-ed' အသံထွက် ၃ မျိုး",
            howMy = "t/d နောက် '-အစ်(ဒ်)' (/ɪd/), p/k/s/f/sh/ch နောက် '-တ' (/t/), ကျန်အသံနောက် '-ဒ' (/d/) ထွက်ပါ။",
            pairs = listOf(
                PhonicsPair("wanted", "/ˈwɑːn.tɪd/", "ဝမ်း-တစ်(ဒ်)", "Rule: after t/d → /ɪd/", "လိုချင်ခဲ့သည်"),
                PhonicsPair("worked", "/wɜːrkt/", "ဝါ့(ခ်-တ်)", "Rule: after k → /t/", "အလုပ်လုပ်ခဲ့သည်"),
                PhonicsPair("learned", "/lɜːrnd/", "လန်း(ဒ်)", "Rule: after n → /d/", "သင်ယူခဲ့သည်"),
            ),
        ),
    )
}
