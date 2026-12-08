package com.nekofolio.keyboard.engine

/**
 * Myanmar Cross-Syllable Boundary Guard & Non-Destructive Repair Engine
 * Protects valid negative regression cases (နေမကောင်း, ရေသောက်ပါ, မြေကြီး, အမေက, ငွေကြေး, လေယာဉ်)
 * while offering clean 1-tap repair chips for cross-syllable E-vowel / Medial Ra misattachments.
 */
object MyanmarBoundaryGuard {

    data class RepairSuggestion(
        val wrong: String,
        val fixed: String,
        val reasonMy: String,
    )

    val NEGATIVE_SAFE_WORDS: Set<String> = setOf(
        "နေမကောင်း", "နေပူတယ်", "နေပါ", "နေလိုက်ပါ",
        "ရေသောက်ပါ", "ရေကူးတယ်", "မြေကြီး", "မြေပုံ",
        "ခြေထောက်", "အမေရိကန်", "အဖေက", "အမေက",
        "ငွေကြေး", "ငွေစု", "လေတိုက်တယ်", "လေယာဉ်",
        "လေထု", "လေ့လာခြင်း", "နေ", "ရေ", "မြေ",
        "ခြေ", "အမေ", "အဖေ", "ငွေ", "လေ",
    )

    private val DIRECT_FIXES: List<Triple<String, String, String>> = listOf(
        Triple("အျမဲ", "အမြဲ", "ရရစ်ဖြင့် ‘အမြဲ’"),
        Triple("အှမိန့်", "အမိန့်", "ပိုနေသော ဟထိုး ဖယ်ရှား"),
        Triple("အှနံ့", "အနံ့", "ပိုနေသော ဟထိုး ဖယ်ရှား"),
        Triple("အှရာ", "အရာ", "ပိုနေသော ဟထိုး ဖယ်ရှား"),
        Triple("အျမိုး", "အမျိုး", "ယပင့် နေရာမှန် → အမျိုး"),
        Triple("အျမား", "အများ", "ယပင့် နေရာမှန် → အများ"),
        Triple("အျချစ်", "အချစ်", "ယပင့် နေရာမှန် → အချစ်"),
        Triple("အျချိန်", "အချိန်", "ယပင့် နေရာမှန် → အချိန်"),
        Triple("အျချက်", "အချက်", "ယပင့် နေရာမှန် → အချက်"),
        Triple("အျကယ်", "အကျယ်", "ယပင့် နေရာမှန် → အကျယ်"),
        Triple("အျကိုး", "အကျိုး", "ယပင့် နေရာမှန် → အကျိုး"),
        Triple("အျကောင်း", "အကျောင်း", "ယပင့် နေရာမှန် → အကျောင်း"),
        Triple("အွခင့်", "အခွင့်", "ဝဆွဲ နေရာမှန် → အခွင့်"),
        Triple("အွခက်", "အခွက်", "ဝဆွဲ နေရာမှန် → အခွက်"),
        Triple("အှမန်", "အမှန်", "ဟထိုး နေရာမှန် → အမှန်"),
        Triple("အှမား", "အမှား", "ဟထိုး နေရာမှန် → အမှား"),
        Triple("အှမတ်", "အမှတ်", "ဟထိုး နေရာမှန် → အမှတ်"),
        Triple("အှမောင်", "အမှောင်", "ဟထိုး နေရာမှန် → အမှောင်"),
        Triple("အှမု", "အမှု", "ဟထိုး နေရာမှန် → အမှု"),
        Triple("အှနစ်", "အနှစ်", "ဟထိုး နေရာမှန် → အနှစ်"),
        Triple("အှရှည်", "အရှည်", "ဟထိုး နေရာမှန် → အရှည်"),
        Triple("အှရှိန်", "အရှိန်", "ဟထိုး နေရာမှန် → အရှိန်"),
        Triple("ေြမြမန်မာ", "မြေမြန်မာ", "သဝေထိုး/ရရစ် အစီအစဉ် → မြေမြန်မာ"),
        Triple("အြကေ်ာင်း", "အကြောင်း", "Unicode စံ → အကြောင်း"),
        Triple("အြကေညာ", "အကြေညာ", "Unicode စံ → အကြေညာ"),
        Triple("အေြကညာ", "အကြေညာ", "Unicode စံ → အကြေညာ"),
        Triple("မေန့က", "မနေ့က", "သဝေထိုး နောက်ဗျည်းသို့ → မနေ့က"),
        Triple("ေမွးနေ့", "မွေးနေ့", "Unicode စံ → မွေးနေ့"),
        Triple("ေရးသားခြင်း", "ရေးသားခြင်း", "Unicode စံ → ရေးသားခြင်း"),
        Triple("အေတြ့အကြုံ", "အတွေ့အကြုံ", "Unicode စံ → အတွေ့အကြုံ"),
    )

    private val PHRASE_PATTERNS: List<Triple<Regex, String, String>> = listOf(
        Triple(Regex("ကေလ(?=$|[\\s။၊])"), "ကလေ", "‘ကေလ’ → ‘ကလေ’"),
        Triple(Regex("ကေလး"), "ကလေး", "‘ကေလး’ → ‘ကလေး’"),
        Triple(Regex("တယ်ေလ"), "တယ်လေ", "‘တယ်ေလ’ → ‘တယ်လေ’"),
        Triple(Regex("တာေလ"), "တာလေ", "‘တာေလ’ → ‘တာလေ’"),
        Triple(Regex("ဘူးေလ"), "ဘူးလေ", "‘ဘူးေလ’ → ‘ဘူးလေ’"),
        Triple(Regex("ပါေလ"), "ပါလေ", "‘ပါေလ’ → ‘ပါလေ’"),
        Triple(Regex("တာေပါ့"), "တာပေါ့", "‘တာေပါ့’ → ‘တာပေါ့’"),
        Triple(Regex("ကေန"), "ကနေ", "‘ကေန’ → ‘ကနေ’"),
        Triple(Regex("အခုေန"), "အခုနေ", "‘အခုေန’ → ‘အခုနေ’"),
        Triple(Regex("ေနတယ်"), "နေတယ်", "‘ေနတယ်’ → ‘နေတယ်’"),
        Triple(Regex("ေနလဲ"), "နေလဲ", "‘ေနလဲ’ → ‘နေလဲ’"),
        Triple(Regex("နားေထာင်"), "နားထောင်", "‘နားေထာင်’ → ‘နားထောင်’"),
        Triple(Regex("ေတွ(?=$|[\\s။၊]|ဘူး|ပါ|က|ကို|မှာ)"), "တွေ", "‘ေတွ’ → ‘တွေ’"),
        Triple(Regex("ေတာ့"), "တော့", "‘ေတာ့’ → ‘တော့’"),
        Triple(Regex("ေပး"), "ပေး", "‘ေပး’ → ‘ပေး’"),
        Triple(Regex("(?:စာ|နိုင်ငံ|ပညာ|လူမှု|စီးပွား|ကျန်းမာ|တရား|အုပ်ချုပ်|လွတ်မြောက်|တန်းတူ|ငြိမ်းချမ်း)ေရး"), "", "‘-ေရး’ → ‘-ရေး’"),
        Triple(Regex("အေရးကြီး|အေရးအရာ"), "", "‘အေရး’ → ‘အရေး’"),
        Triple(Regex("အေမ$"), "အမေ", "‘အေမ’ → ‘အမေ’"),
        Triple(Regex("အေဖ$"), "အဖေ", "‘အေဖ’ → ‘အဖေ’"),
        Triple(Regex("ဒီေန့|နောက်ေန့|တစ်ေန့"), "", "‘-ေန့’ → ‘-နေ့’"),
        Triple(Regex("ေပြာ"), "ပြော", "‘ေပြာ’ → ‘ပြော’"),
        Triple(Regex("အေတွး"), "အတွေး", "‘အေတွး’ → ‘အတွေး’"),
        Triple(Regex("အေဖြ"), "အဖြေ", "‘အေဖြ’ → ‘အဖြေ’"),
        Triple(Regex("အေခြ"), "အခြေ", "‘အေခြ’ → ‘အခြေ’"),
        Triple(Regex("အေလ့အကျင့်"), "အလေ့အကျင့်", "‘အေလ့’ → ‘အလေ့’"),
        Triple(Regex("အေနအထား"), "အနေအထား", "‘အေန’ → ‘အနေ’"),
        Triple(Regex("(?:\\u1031\\u103C|\\u103C\\u1031)([\\u1000-\\u1002\\u1004\\u1015-\\u1019\\u101E])"), "$1\u103C\u1031", "ေ+ြ နေရာမှန်သို့"),
        Triple(Regex("\\u103C([\\u1000-\\u1002\\u1004\\u1015-\\u1019\\u101E\\u1001])"), "$1\u103C", "ရရစ် နေရာမှန်သို့"),
    )

    fun isProtectedValidWord(token: String): Boolean {
        val clean = token.trim()
        if (clean.isEmpty()) return false
        return NEGATIVE_SAFE_WORDS.any { w -> clean == w || (w.length >= 3 && clean.endsWith(w)) }
    }

    fun detectRepair(beforeCursor: String, vocab: Set<String> = emptySet()): RepairSuggestion? {
        val tailMatch = Regex("[\\u1000-\\u1055]+$").find(beforeCursor) ?: return null
        val token = tailMatch.value
        if (token.length < 2 || isProtectedValidWord(token)) return null
        if (token in vocab && !Regex("\\u103C[\\u1000-\\u1021]|\\u1031\\u103C").containsMatchIn(token)) {
            return null
        }

        for ((wrong, right, reason) in DIRECT_FIXES) {
            if (token.endsWith(wrong)) {
                return RepairSuggestion(wrong, right, reason)
            }
        }

        for ((regex, repl, reason) in PHRASE_PATTERNS) {
            val m = regex.find(token)
            if (m != null) {
                val repStr = if (repl.isNotEmpty()) m.value.replace(regex, repl) else m.value.replace("ေရ", "ရေ").replace("ေန", "နေ")
                val fixed = token.substring(0, m.range.first) + repStr + token.substring(m.range.last + 1)
                if (fixed != token) {
                    return RepairSuggestion(token, fixed, reason)
                }
            }
        }
        return null
    }
}
