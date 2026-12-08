package com.nekofolio.keyboard.engine

enum class KeyboardModeId(
    val id: String,
    val icon: String,
    val nameEn: String,
    val nameMy: String,
    val taglineMy: String,
    val boostWords: List<String>,
) {
    SELLER(
        "seller", "🛍️", "Online Shop Seller", "အွန်လိုင်းဆိုင် မုဒ်",
        "၃၁၁+ အသင့်သုံးစာသား၊ တွက်စက်၊ ;shortcuts နှင့် ရှင့်/ခင်ဗျာ လေသံ",
        listOf("မင်္ဂလာပါ", "ဈေးနှုန်း", "အော်ဒါ", "လက်ကျန်ရှိ", "ပို့ခ"),
    ),
    CONTENT_WRITER(
        "content_writer", "✨", "Content Writer", "Content Writer မုဒ်",
        "ကီးဘုတ်အပြည့် + Fancy Fonts + မြန်မာသတ်ပုံ/စာဟန် နှင့် Hook များ",
        listOf("မိတ်ဆွေတို့", "မျှဝေပေး", "မှတ်ချက်", "အသေးစိတ်"),
    ),
    STUDENT(
        "student", "🎓", "Student Mode", "ကျောင်းသား မုဒ်",
        "သဒ္ဒါ၊ သင်္ချာ/ရူပဗေဒ ဖော်မြူလာ နှင့် Academic ဝေါဟာရများ",
        listOf("လေ့လာ", "သင်ခန်းစာ", "စာမေးပွဲ", "ဖော်မြူလာ", "ဥပမာ"),
    ),
    WRITER(
        "writer", "✒️", "Writer Mode", "စာရေးဆရာ မုဒ်",
        "သတ်ပုံ၊ ကြောင်းတူသံကွဲ (Synonyms) နှင့် စာဟန်ရွေးချယ်မှု",
        listOf("သို့သော်", "ထို့ကြောင့်", "မြတ်နိုး", "ခံစားချက်", "နိဂုံး"),
    ),
    RESEARCHER(
        "researcher", "🔬", "Researcher Mode", "သုတေသီ မုဒ်",
        "Academic ဝေါဟာရ နှင့် APA / MLA / IEEE ကိုးကားပုံစံများ",
        listOf("သုတေသန", "လေ့လာတွေ့ရှိ", "နည်းစနစ်", "သုံးသပ်ချက်", "ကိုးကား"),
    ),
    DEVELOPER(
        "developer", "💻", "Developer Mode", "Developer မုဒ်",
        "Code Symbols ({} [] => !== &&) နှင့် Programming Snippets",
        listOf("function", "const", "return", "async", "import"),
    ),
    LANGUAGE_LEARNER(
        "language_learner", "🌏", "Language Learner", "ဘာသာစကားသင် မုဒ်",
        "ဝေါဟာရ၊ အသံထွက် (IPA) နှင့် လှန်ကြည့်နိုင်သော Flashcards",
        listOf("meaning", "example", "ဝေါဟာရ", "အသံထွက်"),
    ),
    SOCIAL(
        "social", "💬", "Social Mode", "လူမှုကွန်ရက် မုဒ်",
        "Chat စကားစုများ၊ ချစ်စရာ Kaomoji နှင့် နှုတ်ခွန်းဆက်များ",
        listOf("ဟုတ်ကဲ့", "မင်္ဂလာနံနက်ခင်း", "နေကောင်းလား", "ကျေးဇူးပါ"),
    ),
    MONASTIC(
        "monastic", "☸️", "Monastic Mode", "ပါဠိ/သံဃာ မုဒ်",
        "ပါဠိ ပရိတ်/တရားဝေါဟာရ၊ ပါဌ်ဆင့် နှင့် Roman Diacritics",
        listOf("ဘဂဝါ", "ဓမ္မ", "သံဃာ", "နိဗ္ဗာန်", "မေတ္တာ"),
    ),
    OFFICE(
        "office", "💼", "Office Mode", "ရုံးသုံး မုဒ်",
        "Email၊ အစီရင်ခံစာ ပုံစံများ နှင့် ရုံးသုံး ယဉ်ကျေးမှုစကားစုများ",
        listOf("လေးစားစွာဖြင့်", "အကြောင်းကြား", "အစည်းအဝေး", "အစီရင်ခံစာ"),
    );

    companion object {
        fun fromId(id: String?): KeyboardModeId? = entries.firstOrNull { it.id == id }
    }
}

data class DomainSnippet(
    val label: String,
    val subLabel: String,
    val category: String,
    val text: String,
)

data class FlashcardItem(
    val front: String,
    val ipa: String,
    val backMy: String,
    val exampleEn: String,
    val level: String,
)

object ModularModesEngine {

    val FLASHCARDS: List<FlashcardItem> = listOf(
        FlashcardItem("Perseverance", "/ˌpɜːr.səˈvɪr.əns/", "ဇွဲလုံ့လ ကြီးမားစွာ မဆုတ်မနစ် ကြိုးစားမှု", "Through steady perseverance, she mastered bilingual writing.", "B2"),
        FlashcardItem("Articulate", "/ɑːrˈtɪk.jə.lət/", "ရှင်းလင်းပြတ်သားစွာ ဖော်ပြပြောဆိုနိုင်သော", "He offered an articulate explanation.", "C1"),
        FlashcardItem("Consensus", "/kənˈsen.səs/", "အများသဘောတူညီချက် / ဘုံသဘောထား", "The team reached a clear consensus.", "B2"),
        FlashcardItem("Mitigate", "/ˈmɪt.ɪ.ɡeɪt/", "ပြင်းထန်မှု/ဆိုးကျိုးကို လျော့ပါးသက်သာစေသည်", "Strong checks mitigate privacy risks.", "C1"),
        FlashcardItem("Collaborate", "/kəˈlæb.ə.reɪt/", "ပူးပေါင်းဆောင်ရွက်သည်", "Designers and engineers collaborate closely.", "B1"),
    )

    fun snippetsFor(mode: KeyboardModeId): List<DomainSnippet> = when (mode) {
        KeyboardModeId.CONTENT_WRITER -> listOf(
            DomainSnippet("【 Title 】", "Bracket title", "Format", "【  】"),
            DomainSnippet("• Bullet", "List bullet", "Format", "• "),
            DomainSnippet("✅ Check", "Check item", "Format", "✅ "),
            DomainSnippet("★ Star", "Highlight", "Format", "★ "),
            DomainSnippet("❝ Quote ❞", "Quote block", "Format", "❝  ❞"),
            DomainSnippet("━━✦━━", "Luxury divider", "Format", "\n━━━━━━━━ ✦ ━━━━━━━━\n"),
            DomainSnippet("💡 Hook Opener", "မေးခွန်းဖွင့်နည်း", "Hooks", "💡 ဒီအချက်လေးကို သတိထားမိဖူးကြလား? နေ့စဉ်အလုပ်လုပ်တဲ့အခါ အသုံးဝင်မယ့် နည်းလမ်းကောင်း (၃) ခု 👇\n\n"),
            DomainSnippet("📌 CTA Save/Share", "Call to action", "CTA", "\n\n📌 နောက်မှပြန်ကြည့်ဖို့ Save လုပ်ပြီး သူငယ်ချင်းတွေကို Share မျှဝေပေးပါနော် ✨"),
            DomainSnippet("✅ 3 Checkpoints", "List template", "Format", "✅ အချက် ၁ — \n✅ အချက် ၂ — \n✅ အချက် ၃ — \n"),
            DomainSnippet("# Hashtags", "MM Content tags", "Tags", "\n#MyanmarContent #KnowledgeSharing #DigitalMyanmar #NekoKeyboard"),
        )
        KeyboardModeId.STUDENT -> listOf(
            DomainSnippet("∑ ∫ √ π Δ θ ≈ ≤ ≥", "Math symbols bar", "Math", "∑ "),
            DomainSnippet("x = (-b ± √(b²-4ac))/2a", "Quadratic Formula", "Formula", "x = (-b ± √(b² - 4ac)) / (2a)"),
            DomainSnippet("a² + b² = c²", "Pythagorean Theorem", "Geometry", "a² + b² = c²"),
            DomainSnippet("KE = ½mv²", "Kinetic Energy", "Physics", "KE = ½mv²"),
            DomainSnippet("PV = nRT", "Ideal Gas Law", "Chemistry", "PV = nRT"),
            DomainSnippet("Cond. Type 2 Grammar", "If + Past, would + V1", "Grammar", "If + Subject + Past Simple, Subject + would + V1"),
            DomainSnippet("အချုပ်အားဖြင့် ဆိုရသော်", "စာစီစာကုံး နိဂုံး", "Essay", "အချုပ်အားဖြင့် ဆိုရသော် အထက်တွင် ဖော်ပြခဲ့သည့် အကြောင်းအရာများအရ "),
        )
        KeyboardModeId.WRITER -> listOf(
            DomainSnippet("ထူးချွန်ပြောင်မြောက်သော", "Synonym: ကောင်းမွန်", "Synonyms", "ထူးချွန်ပြောင်မြောက်သော"),
            DomainSnippet("တင့်တယ်ကြည်နူးဖွယ်ရာ", "Synonym: လှပ", "Synonyms", "တင့်တယ်ကြည်နူးဖွယ်ရာ"),
            DomainSnippet("ပဓာနကျသော", "Synonym: အရေးကြီး", "Synonyms", "ပဓာနကျသော"),
            DomainSnippet("pivotal / paramount", "EN Formal Synonym", "Synonyms", "pivotal"),
            DomainSnippet("သို့ရာတွင် တစ်ဖက်မှ…", "Contrast connector", "Style", "သို့ရာတွင် တစ်ဖက်မှ ပြန်လည်သုံးသပ်ကြည့်ပါက "),
        )
        KeyboardModeId.RESEARCHER -> listOf(
            DomainSnippet("APA 7th Citation", "Author (Year). Title.", "Citations", "Author, A. A. (2026). Title of article. Journal Name, 12(1), 1–18. https://doi.org/10.xxxx/yyyy"),
            DomainSnippet("IEEE Citation", "[1] Author, \"Title,\" ...", "Citations", "[1] A. Author, \"Paper title,\" Journal Abbrev., vol. 10, pp. 45–52, 2026."),
            DomainSnippet("MLA 9th Citation", "Last, First. \"Title.\"", "Citations", "Last, First. \"Article Title.\" Journal Title, vol. 8, no. 2, 2026, pp. 10–25."),
            DomainSnippet("(et al., 2026, p < 0.05)", "In-text marker", "Symbols", "(et al., 2026, p < 0.05)"),
            DomainSnippet("ဤသုတေသနစာတမ်းသည်…", "MY Abstract Starter", "Abstract", "ဤသုတေသနစာတမ်းသည် [ခေါင်းစဉ်] ကို စနစ်တကျ လေ့လာဆန်းစစ်တင်ပြထားပါသည်။"),
        )
        KeyboardModeId.DEVELOPER -> listOf(
            DomainSnippet("{ }", "Braces", "Symbols", "{}"),
            DomainSnippet("=>", "Arrow fn", "Operators", " => "),
            DomainSnippet("!==", "Strict NEQ", "Operators", " !== "),
            DomainSnippet("===", "Strict EQ", "Operators", " === "),
            DomainSnippet("&& ||", "Logical AND", "Operators", " && "),
            DomainSnippet("-> ::", "Scope/Pointer", "Operators", " -> "),
            DomainSnippet("TS Async Fn", "TypeScript fetch", "Snippet", "async function load(url: string) {\n  const r = await fetch(url);\n  return r.json();\n}"),
            DomainSnippet("Git Conventional", "feat(scope): ...", "Git", "git commit -m \"feat(scope): summary\""),
            DomainSnippet("SQL Query", "SELECT ... WHERE ...", "SQL", "SELECT id, name FROM table_name WHERE active = TRUE LIMIT 50;"),
        )
        KeyboardModeId.LANGUAGE_LEARNER -> listOf(
            DomainSnippet("resilient /rɪˈzɪl.i.ənt/", "ကြံ့ခိုင်သော", "Vocab", "resilient (/rɪˈzɪl.i.ənt/) — ကြံ့ခိုင်သော"),
            DomainSnippet("pragmatic /præɡˈmæt.ɪk/", "လက်တွေ့ကျသော", "Vocab", "pragmatic (/præɡˈmæt.ɪk/) — လက်တွေ့ကျသော"),
            DomainSnippet("Could you clarify?", "ရှင်းပြနိုင်မလား", "Speaking", "Could you kindly clarify that point for me?"),
        )
        KeyboardModeId.SOCIAL -> listOf(
            DomainSnippet("(｡◕‿◕｡)", "Happy blush", "Kaomoji", "(｡◕‿◕｡)"),
            DomainSnippet("٩(◕‿◕｡)۶", "Cheerful", "Kaomoji", "٩(◕‿◕｡)۶"),
            DomainSnippet("(づ｡◕‿‿◕｡)づ", "Warm hug", "Kaomoji", "(づ｡◕‿‿◕｡)づ"),
            DomainSnippet("ʕ•ᴥ•ʔ", "Cute bear", "Kaomoji", "ʕ•ᴥ•ʔ"),
            DomainSnippet("မင်္ဂလာနံနက်ခင်း ☀️", "Morning greeting", "Chat", "မင်္ဂလာနံနက်ခင်းပါ ☀️ ဒီနေ့တစ်နေ့လုံး အဆင်ပြေပျော်ရွှင်ပါစေနော် 🍀✨"),
            DomainSnippet("ပျော်ရွှင်ဖွယ် မွေးနေ့ 🎂", "Birthday wish", "Wishes", "ပျော်ရွှင်ဖွယ် မွေးနေ့လေးဖြစ်ပါစေ 🎂🎉 ကျန်းမာချမ်းသာပါစေ 💖"),
        )
        KeyboardModeId.MONASTIC -> listOf(
            DomainSnippet("နမော တဿ…", "Namo tassa", "Chanting", "နမော တဿ ဘဂဝတော အရဟတော သမ္မာသမ္ဗုဒ္ဓဿ။"),
            DomainSnippet("ဗုဒ္ဓံ ဓမ္မံ သံဃံ…", "တိသရဏဂုံ", "Chanting", "ဗုဒ္ဓံ သရဏံ ဂစ္ဆာမိ၊ ဓမ္မံ သရဏံ ဂစ္ဆာမိ၊ သံဃံ သရဏံ ဂစ္ဆာမိ။"),
            DomainSnippet("သဗ္ဗေ သတ္တာ အဝေရာ…", "မေတ္တာပို့", "Chanting", "သဗ္ဗေ သတ္တာ အဝေရာ ဟောန္တု၊ အဗျာပဇ္ဇာ ဟောန္တု၊ အနီဃာ ဟောန္တု။"),
            DomainSnippet("ပဋိစ္စသမုပ္ပါဒ်", "Abhidhamma", "Terms", "ပဋိစ္စသမုပ္ပါဒ်"),
            DomainSnippet("သတိပဋ္ဌာန်", "Vipassanā", "Terms", "သတိပဋ္ဌာန်"),
            DomainSnippet("ā ī ū ṅ ñ ṭ ḍ ṇ ḷ ṃ", "Roman Pāḷi IAST", "IAST", "ā ī ū ṅ ñ ṭ ḍ ṇ ḷ ṃ"),
            DomainSnippet("သာဓု ဘုရား", "Monastic greeting", "Formal", "သာဓု… သာဓု… သာဓု… ကျန်းမာချမ်းသာတော်မူပါစေဘုရား။"),
        )
        KeyboardModeId.OFFICE -> listOf(
            DomainSnippet("MY Formal Email", "လေးစားအပ်ပါသော…", "Email", "လေးစားအပ်ပါသော [အမည်/ဌာန] ခင်ဗျာ/ရှင့်၊\n\nအထက်ပါကိစ္စနှင့် စပ်လျဉ်း၍ လေးစားစွာ အကြောင်းကြား တင်ပြအပ်ပါသည် —\n"),
            DomainSnippet("MY Closing", "လေးစားစွာဖြင့်", "Email", "\n\nလေးစားစွာဖြင့်၊\n[အမည်]\n[ရာထူး / ဌာန]"),
            DomainSnippet("အစီရင်ခံစာ ပုံစံ", "Monthly Report", "Report", "လုပ်ငန်းဆောင်ရွက်မှု အစီရင်ခံစာ\n၁။ ရည်ရွယ်ချက် — \n၂။ ပြီးစီးမှု အခြေအနေ — \n၃။ ဆက်လက်ဆောင်ရွက်မည့် အစီအစဉ် — "),
            DomainSnippet("EN Formal Follow-up", "Best regards, …", "Email", "Dear [Name],\n\nI hope this message finds you well. Please find attached the updated report for your review.\n\nBest regards,\n[Your Name]"),
        )
        KeyboardModeId.SELLER -> emptyList()
    }

    /**
     * Blocks OTP codes, passwords, private keys, API tokens, and card numbers
     * from ever entering Clipboard History.
     */
    fun detectSensitiveSecret(text: String): String? {
        val clean = text.trim()
        if (clean.isEmpty()) return null
        if (Regex("^(?:G-)?\\d{4,8}$", RegexOption.IGNORE_CASE).matches(clean)) return "OTP Code"
        if (clean.length <= 220 &&
            Regex("(?:otp|verification|one[- ]time|passcode|pin|cvv|စကားဝှက်|လျှို့ဝှက်နံပါတ်)", RegexOption.IGNORE_CASE).containsMatchIn(clean) &&
            Regex("\\b\\d{4,8}\\b").containsMatchIn(clean)
        ) return "OTP / Passcode"
        if (Regex("^(?:ghp_|github_pat_|sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{25,}|AKIA[0-9A-Z]{16}|Bearer\\s+[A-Za-z0-9._-]{16,}|eyJ[A-Za-z0-9_-]+\\.)", RegexOption.IGNORE_CASE).containsMatchIn(clean) ||
            clean.contains("-----BEGIN")
        ) return "API Secret / Token"
        if (Regex("(?:password|passwd|pwd)\\s*[:=]\\s*\\S+", RegexOption.IGNORE_CASE).containsMatchIn(clean)) return "Password String"
        val digits = clean.replace(Regex("[\\s-]"), "")
        if (Regex("^\\d{13,19}$").matches(digits)) return "Payment Card"
        return null
    }
}
