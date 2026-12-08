package com.nekofolio.keyboard.engine

enum class MyanmarAssistCategory { SPELLING, STYLE }

enum class MyanmarAssistPillar(val labelMy: String) {
    SPELLING("မြန်မာစာသတ်ပုံ"),
    FORMAL("Formal Writing"),
    REGISTER("စာစကား / စကားပြော"),
    HONORIFIC("Honorific (ဂါရဝသုံး)"),
    PUNCTUATION("ပုဒ်ဖြတ် / ပုဒ်ရပ်"),
    REDUNDANCY("စကားထပ်စစ်ဆေး"),
    INCLUSIVE("Inclusive Language"),
    ACADEMIC("Academic Writing"),
}

data class MyanmarWritingSuggestion(
    val category: MyanmarAssistCategory,
    val pillar: MyanmarAssistPillar,
    val original: String,
    val replacement: String,
    val reasonMy: String,
)

/**
 * 8-Pillar Non-Destructive Myanmar Writing Assistant:
 * Keeps SPELLING errors strictly separate from optional STYLE/GRAMMAR suggestions
 * so the keyboard never silently alters the author's tone.
 */
object MyanmarWritingAssistant {

    private data class Rule(
        val category: MyanmarAssistCategory,
        val pillar: MyanmarAssistPillar,
        val regex: Regex,
        val replacement: String,
        val reasonMy: String,
    )

    private val RULES = listOf(
        // Spelling fixes
        Rule(MyanmarAssistCategory.SPELLING, MyanmarAssistPillar.SPELLING, Regex("အကျိုးသက်ရောက်မှူ"), "အကျိုးသက်ရောက်မှု", "‘မှူ’ မဟုတ်ဘဲ ‘မှု’ (အကျိုးသက်ရောက်မှု) ဖြစ်ပါသည်"),
        Rule(MyanmarAssistCategory.SPELLING, MyanmarAssistPillar.SPELLING, Regex("ဝန်ဆောင်မှူ"), "ဝန်ဆောင်မှု", "‘မှူ’ အစား ‘မှု’ ဖြစ်ပါသည်"),
        Rule(MyanmarAssistCategory.SPELLING, MyanmarAssistPillar.SPELLING, Regex("([\u1000-\u102A])မှူ(?=\\s|။|၊|$)"), "$1မှု", "ကြိယာနာမ် ‘-မှု’ တွင် တစ်ချောင်းငင် (ု) သာ သုံးပါသည်"),
        // Formal Writing
        Rule(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.FORMAL, Regex("ပြောပြပေးပါ"), "ရှင်းလင်းဖော်ပြပေးပါ", "Formal Writing အတွက် ပိုမိုသင့်လျော်သော တရားဝင်အသုံး"),
        Rule(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.FORMAL, Regex("သိချင်ပါတယ်"), "သိရှိလိုပါသည်", "Formal Email/အစီရင်ခံစာများအတွက် ယဉ်ကျေးသောအသုံး"),
        Rule(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.FORMAL, Regex("ပို့လိုက်ပါတယ်"), "ပေးပို့အပ်ပါသည်", "တရားဝင် စာပို့ဆက်သွယ်ရေးအသုံး"),
        // Punctuation Checker
        Rule(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.PUNCTUATION, Regex("([\u1000-\u104F])\\s*\\.(?!\\d)"), "$1။", "မြန်မာစာကြောင်းအဆုံးတွင် ပုဒ်မကြီး (။) သုံးသင့်သည်"),
        Rule(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.PUNCTUATION, Regex("([\u1000-\u104F])\\s*,(?=\\s|$)"), "$1၊", "မြန်မာစာကြားဖြတ်ရာတွင် ပုဒ်ထီး (၊) သုံးသင့်သည်"),
        // Redundancy Checker
        Rule(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.REDUNDANCY, Regex("ပြန်လည်ပြီးတော့\\s*ထပ်မံ|ထပ်မံပြီး\\s*ပြန်လည်"), "ထပ်မံ", "‘ပြန်လည်’ နှင့် ‘ထပ်မံ’ ထပ်နေမှုကို ရှင်းလင်းစေသည်"),
        Rule(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.REDUNDANCY, Regex("အရမ်းကို\\s*အလွန်|အလွန်\\s*အရမ်း"), "အလွန်", "အဓိပ္ပာယ်တူ ထပ်နေသော စကားလုံးကို ကျစ်လျစ်စေသည်"),
        // Inclusive Language
        Rule(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.INCLUSIVE, Regex("ဒုက္ခိတ"), "မသန်စွမ်းသူ", "လူ့ဂုဏ်သိက္ခာကို လေးစားသော Inclusive အသုံး"),
        Rule(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.INCLUSIVE, Regex("ယောကျ်ားတိုင်း|မိန်းမတိုင်း"), "လူတိုင်း", "ကျား/မ ခွဲခြားကန့်သတ်မှုကင်းသော အသုံး"),
        // Academic Writing
        Rule(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.ACADEMIC, Regex("လေ့လာကြည့်တော့"), "လေ့လာသုံးသပ်ချက်အရ", "ပညာရပ်စာတမ်းသုံး စကားဆက်"),
        Rule(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.ACADEMIC, Regex("ပြောထားတယ်"), "ဖော်ပြတင်ပြထားသည်", "Academic literature ကိုးကားရာတွင် သုံးသောကြိယာ"),
    )

    private val REGISTER_PAIRS = listOf(
        "သွားမှာပါ" to "သွားရောက်မည် ဖြစ်ပါသည်",
        "သွားမယ်" to "သွားမည်",
        "ဖြစ်တယ်" to "ဖြစ်သည်",
        "ရှိတယ်" to "ရှိသည်",
        "လုပ်နေတယ်" to "ဆောင်ရွက်လျက်ရှိသည်",
    )

    fun analyze(
        input: String,
        targetLiterary: Boolean = true,
        targetHonorific: String = "neutral",
    ): List<MyanmarWritingSuggestion> {
        if (input.isBlank()) return emptyList()
        val out = ArrayList<MyanmarWritingSuggestion>()
        val seen = HashSet<String>()

        fun add(s: MyanmarWritingSuggestion) {
            val k = "${s.category}:${s.original}->${s.replacement}"
            if (s.original != s.replacement && seen.add(k)) out.add(s)
        }

        // Visual-order check
        val reordered = MyanmarReorderEngine.autoFixMyanmarVisualOrder(input)
        if (reordered != input && input.length <= 48) {
            add(MyanmarWritingSuggestion(MyanmarAssistCategory.SPELLING, MyanmarAssistPillar.SPELLING, input, reordered, "Unicode စံအတိုင်း သဝေထိုး/ရရစ် အစီအစဉ် ပြင်ရန်"))
        }

        for (r in RULES) {
            val m = r.regex.find(input)
            if (m != null) {
                val repl = m.value.replace(r.regex, r.replacement)
                add(MyanmarWritingSuggestion(r.category, r.pillar, m.value, repl, r.reasonMy))
            }
        }

        for ((spoken, lit) in REGISTER_PAIRS) {
            if (targetLiterary && input.contains(spoken)) {
                add(MyanmarWritingSuggestion(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.REGISTER, spoken, lit, "စကားပြောမှ စာစကား/တရားဝင်ဟန်သို့ ရွေးချယ်ပြောင်းနိုင်သည်"))
            } else if (!targetLiterary && input.contains(lit)) {
                add(MyanmarWritingSuggestion(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.REGISTER, lit, spoken, "စာစကားမှ ရင်းနှီးသော စကားပြောဟန်သို့ ပြောင်းနိုင်သည်"))
            }
        }

        when (targetHonorific) {
            "male" -> if (input.contains("ရှင့်")) add(MyanmarWritingSuggestion(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.HONORIFIC, "ရှင့်", "ခင်ဗျာ", "‘ခင်ဗျာ’ ဂါရဝသုံးသို့ ပြောင်းရန်"))
            "female" -> if (input.contains("ခင်ဗျာ")) add(MyanmarWritingSuggestion(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.HONORIFIC, "ခင်ဗျာ", "ရှင့်", "‘ရှင့်’ ဂါရဝသုံးသို့ ပြောင်းရန်"))
            "monastic" -> Regex("ခင်ဗျာ|ရှင့်").find(input)?.let {
                add(MyanmarWritingSuggestion(MyanmarAssistCategory.STYLE, MyanmarAssistPillar.HONORIFIC, it.value, "ဘုရား", "ရဟန်းသံဃာသုံး ‘ဘုရား’ ဂါရဝသုံး"))
            }
        }

        return out
    }
}
