package com.nekofolio.keyboard.engine

/**
 * Universal Myanmar Script, Monastic Pāḷi/Sanskrit, Roman Pāḷi, Velthuis,
 * Categorized Symbols, Ethnic Script Extensions, and Full Unicode Myanmar Explorer Engine.
 */
object PaliUniversalEngine {

    const val KINZI_SEQ = "\u1004\u103A\u1039" // င်္
    const val VIRAMA_MARK = "\u1039" // ◌္

    data class UnicodeBlockMeta(
        val id: String,
        val title: String,
        val rangeLabel: String,
        val start: Int,
        val end: Int,
    )

    data class UnicodeCharEntry(
        val cp: Int,
        val hex: String,
        val char: String,
        val display: String,
    )

    data class SanskritSpec(
        val char: String,
        val display: String,
        val unicode: String,
        val sound: String,
    )

    data class SymbolGroup(
        val id: String,
        val label: String,
        val items: List<String>,
    )

    data class EthnicGroup(
        val id: String,
        val label: String,
        val items: List<String>,
    )

    data class ControlKey(
        val label: String,
        val char: String,
        val desc: String,
    )

    val MYANMAR_UNICODE_BLOCKS: List<UnicodeBlockMeta> = listOf(
        UnicodeBlockMeta("myanmar", "Myanmar Core", "U+1000–109F", 0x1000, 0x109F),
        UnicodeBlockMeta("ext-a", "Extended-A", "U+AA60–AA7F", 0xAA60, 0xAA7F),
        UnicodeBlockMeta("ext-b", "Extended-B", "U+A9E0–A9FF", 0xA9E0, 0xA9FF),
        UnicodeBlockMeta("ext-c", "Extended-C", "U+116D0–116FF", 0x116D0, 0x116FF),
    )

    private fun isCombiningCodepoint(cp: Int): Boolean =
        (cp in 0x102B..0x103E) ||
            (cp in 0x1056..0x1059) ||
            (cp in 0x105E..0x1060) ||
            (cp in 0x1062..0x1064) ||
            (cp in 0x1067..0x106D) ||
            (cp in 0x1071..0x1074) ||
            (cp in 0x1082..0x108D) ||
            cp == 0x108F ||
            (cp in 0x109A..0x109D) ||
            cp == 0xAA7C ||
            cp == 0xA9E5 ||
            (cp in 0xA9FC..0xA9FE)

    private fun isAssignedCodepoint(cp: Int): Boolean =
        (cp in 0x1000..0x109F) ||
            (cp in 0xAA60..0xAA7F) ||
            (cp in 0xA9E0..0xA9FE) ||
            (cp in 0x116D0..0x116E3)

    fun getUnicodeBlockChars(block: UnicodeBlockMeta): List<UnicodeCharEntry> {
        val out = ArrayList<UnicodeCharEntry>()
        for (cp in block.start..block.end) {
            if (!isAssignedCodepoint(cp)) continue
            val ch = String(Character.toChars(cp))
            val mark = isCombiningCodepoint(cp)
            out.add(
                UnicodeCharEntry(
                    cp = cp,
                    hex = "U+" + cp.toString(16).uppercase().padStart(4, '0'),
                    char = ch,
                    display = if (mark) "\u25CC$ch" else ch,
                )
            )
        }
        return out
    }

    val PALI_IMPORTANT_CONSONANTS = listOf(
        "ဃ", "ဈ", "ဉ", "ည", "ဋ", "ဌ", "ဍ", "ဎ", "ဏ", "ဓ", "ဘ", "ဠ", "ဿ",
    )

    val PALI_VOWELS = listOf("အ", "ဣ", "ဤ", "ဥ", "ဦ", "ဧ", "ဩ", "ဪ")

    val PALI_CONJUNCTS = listOf(
        "က္က", "က္ခ", "ဂ္ဂ", "ဂ္ဃ", "င္က", "င္ဂ", "စ္စ", "စ္ဆ", "ဇ္ဇ", "ဉ္စ",
        "ဉ္ဇ", "ည္ည", "ဋ္ဋ", "ဋ္ဌ", "ဍ္ဍ", "ဍ္ဎ", "ဏ္ဏ", "ဏ္ဍ", "တ္တ", "တ္ထ",
        "ဒ္ဒ", "ဒ္ဓ", "န္န", "န္တ", "န္ဒ", "ပ္ပ", "ပ္ဖ", "ဗ္ဗ", "ဗ္ဘ", "မ္မ",
        "မ္ပ", "မ္ဗ", "ယ္ယ", "လ္လ", "သ္သ", "ဟ္မ", "ဟ္န",
    )

    val PALI_KINZI_COMBOS = listOf(
        "င်္", "င်္က", "င်္ခ", "င်္ဂ", "င်္ဃ", "ကျ", "ကြ", "ကွ", "ကှ", "ကျွ", "ကြွ",
    )

    val SANSKRIT_CHARS = listOf(
        SanskritSpec("\u1050", "ၐ", "U+1050", "śa"),
        SanskritSpec("\u1051", "ၑ", "U+1051", "ṣa"),
        SanskritSpec("\u1052", "ၒ", "U+1052", "ṛ"),
        SanskritSpec("\u1053", "ၓ", "U+1053", "ṝ"),
        SanskritSpec("\u1054", "ၔ", "U+1054", "ḷ"),
        SanskritSpec("\u1055", "ၕ", "U+1055", "ḹ"),
        SanskritSpec("\u1056", "◌ၖ", "U+1056", "R"),
        SanskritSpec("\u1057", "◌ၗ", "U+1057", "RR"),
        SanskritSpec("\u1058", "◌ၘ", "U+1058", "L"),
        SanskritSpec("\u1059", "◌ၙ", "U+1059", "LL"),
    )

    val ROMAN_PALI_CHARS = listOf(
        "ā", "ī", "ū", "ṅ", "ñ", "ṭ", "ḍ", "ṇ", "ḷ", "ṃ", "ṁ",
        "Ā", "Ī", "Ū", "Ṅ", "Ñ", "Ṭ", "Ḍ", "Ṇ", "Ḷ", "Ṃ", "Ṁ",
        "ṛ", "ṝ", "ḹ", "ś", "ṣ", "ḥ", "Ṛ", "Ṝ", "Ḹ", "Ś", "Ṣ", "Ḥ",
    )

    val CONTROL_KEYS = listOf(
        ControlKey("ZWJ", "\u200D", "Zero Width Joiner"),
        ControlKey("ZWNJ", "\u200C", "Zero Width Non-Joiner"),
        ControlKey("NBSP", "\u00A0", "Non-Breaking Space"),
        ControlKey("ZWSP", "\u200B", "Zero Width Space"),
    )

    val CATEGORIZED_SYMBOLS = listOf(
        SymbolGroup("religious", "☸ ဘာသာရေး", listOf("☸", "卍", "卐", "ॐ", "࿗", "࿘")),
        SymbolGroup(
            "literary",
            "📖 စာပေ",
            listOf("‘", "’", "“", "”", "«", "»", "‹", "›", "…", "—", "–", "•", "※", "§", "¶", "†", "‡", "★", "☆", "၊", "။", "၌", "၍", "၎", "၎င်း", "၏"),
        ),
        SymbolGroup(
            "math",
            "∑ သင်္ချာ",
            listOf("+", "−", "×", "÷", "=", "≠", "≈", "±", "<", ">", "≤", "≥", "∞", "√", "∑", "∫", "π", "∆", "²", "³", "½", "¼", "¾"),
        ),
        SymbolGroup("arrows", "→ မြှား", listOf("←", "→", "↑", "↓", "↔", "↕", "⇒", "⇔", "➜")),
        SymbolGroup(
            "checks",
            "✓ အမှတ်အသား",
            listOf("✓", "✔", "✗", "✘", "☑", "☐", "☒", "○", "●", "□", "■", "◆", "◇"),
        ),
        SymbolGroup(
            "currency",
            "฿ ငွေကြေး",
            listOf("$", "¢", "€", "£", "¥", "฿", "₹", "₩", "₭", "₮", "₱", "₿", "ကျပ်", "%", "‰", "©", "®", "™"),
        ),
        SymbolGroup(
            "standard",
            "@ ပုံမှန်",
            listOf("!", "?", "@", "#", "&", "*", "_", "/", "\\", ":", ";", "(", ")", "[", "]", "{", "}", "|", "~"),
        ),
    )

    val ETHNIC_GROUPS = listOf(
        EthnicGroup("mon", "မွန် (Mon)", listOf("ဨ", "ဳ", "ဴ", "ဵ", "ၚ", "ၛ", "ၜ", "ၝ", "ၞ", "ၟ", "ၠ")),
        EthnicGroup(
            "shan",
            "ရှမ်း (Shan + ဂဏန်း)",
            listOf(
                "ဢ", "ၵ", "ၶ", "ၷ", "ၸ", "ၹ", "ၺ", "ၻ", "ၼ", "ၽ", "ၾ", "ၿ", "ႀ", "ႁ",
                "ႂ", "ႃ", "ႄ", "ႅ", "ႆ", "ႇ", "ႈ", "ႉ", "ႊ", "ႋ", "ႌ", "ႍ", "႞", "႟",
                "႐", "႑", "႒", "႓", "႔", "႕", "႖", "႗", "႘", "႙",
            ),
        ),
        EthnicGroup("sgaw", "စကောကရင်", listOf("ၡ", "ၢ", "ၣ", "ၤ")),
        EthnicGroup("pwo", "ပိုးကရင်", listOf("ၥ", "ၦ", "ၧ", "ၨ", "ၩ", "ၪ", "ၫ", "ၬ", "ၭ", "ၮ", "ၯ", "ၰ")),
        EthnicGroup("pao", "ပအိုဝ်း & ကယား/ဂေဘား", listOf("ꩻ", "ၱ", "ၲ", "ၳ", "ၴ")),
        EthnicGroup("palaung", "ပလောင်", listOf("ႎ", "ႏ", "ꩾ", "ꩿ")),
        EthnicGroup(
            "khamti",
            "ခမ်းတီး",
            listOf("ꩠ", "ꩡ", "ꩢ", "ꩣ", "ꩤ", "ꩥ", "ꩦ", "ꩧ", "ꩨ", "ꩩ", "ꩪ", "ꩫ", "ꩬ", "ꩭ", "ꩮ", "ꩯ", "ꩰ", "ꩱ", "ꩲ", "ꩳ", "ꩴ", "ꩵ", "ꩶ", "ႚ", "ႛ"),
        ),
        EthnicGroup(
            "tai-laing",
            "တိုင်လိုင်",
            listOf("ꧧ", "ꧨ", "ꧩ", "ꧪ", "ꧫ", "ꧬ", "ꧭ", "ꧮ", "ꧯ", "ꧺ", "ꧻ", "ꧼ", "ꧽ", "ꧾ", "ꩼ", "ꩽ"),
        ),
        EthnicGroup("shan-pali", "Shan Pali", listOf("ꧠ", "ꧡ", "ꧢ", "ꧣ", "ꧤ", "ꧥ", "ꧦ")),
    )

    val PALI_SUGGESTION_WORDS = listOf(
        "နမော", "တဿ", "ဘဂဝတော", "အရဟတော", "သမ္မာသမ္ဗုဒ္ဓဿ",
        "ဗုဒ္ဓံ", "ဓမ္မံ", "သံဃံ", "သရဏံ", "ဂစ္ဆာမိ",
        "ဗုဒ္ဓ", "ဓမ္မ", "သံဃ", "နိဗ္ဗာန", "တိပိဋက",
        "မေတ္တာ", "ကရုဏာ", "မုဒိတာ", "ဥပေက္ခာ", "သာဓု",
        "ဘိက္ခု", "ပညာ", "သီလ", "သမာဓိ", "ဝိပဿနာ",
        "အနိစ္စ", "ဒုက္ခ", "အနတ္တ", "ပဋိစ္စသမုပ္ပါဒ", "သတိပဋ္ဌာန",
        "ဗောဇ္ဈင်္ဂ", "သင်္ခါရ", "ဝိညာဏ", "နာမရူပ", "ဖဿ",
        "ဝေဒနာ", "တဏှာ", "ဥပါဒါန", "ကုသလ", "အကုသလ",
        "စေတနာ", "သဒ္ဓါ", "ဝီရိယ", "ဟိရီ", "ဩတ္တပ္ပ",
    )

    val ROMAN_PALI_STARTERS = listOf(
        "Namo", "tassa", "bhagavato", "arahato", "sammāsambuddhassa",
        "Buddha", "Dhamma", "Saṅgha", "Bhikkhu", "Paññā", "Mettā",
        "Nibbāna", "Tipiṭaka", "Anicca", "Dukkha", "Anattā",
        "Karuṇā", "Muditā", "Upekkhā", "Sīla", "Samādhi", "Vipassanā",
    )

    private val VELTHUIS_RULES = listOf(
        "aa" to "ā", "AA" to "Ā",
        "ii" to "ī", "II" to "Ī",
        "uu" to "ū", "UU" to "Ū",
        "\"n" to "ṅ", "\"N" to "Ṅ",
        "~n" to "ñ", "~N" to "Ñ",
        ".t" to "ṭ", ".T" to "Ṭ",
        ".d" to "ḍ", ".D" to "Ḍ",
        ".n" to "ṇ", ".N" to "Ṇ",
        ".l" to "ḷ", ".L" to "Ḷ",
        ".m" to "ṃ", ".M" to "Ṃ",
        ".s" to "ṣ", ".S" to "Ṣ",
        ".r" to "ṛ", ".R" to "Ṛ",
        ".h" to "ḥ", ".H" to "Ḥ",
    )

    fun applyVelthuisConversion(input: String): String {
        var out = input
        for ((pat, rep) in VELTHUIS_RULES) {
            if (out.contains(pat)) out = out.replace(pat, rep)
        }
        return out
    }

    private val EXACT_PALI_MAP = mapOf(
        "buddha" to "ဗုဒ္ဓ",
        "buddho" to "ဗုဒ္ဓေါ",
        "dhamma" to "ဓမ္မ",
        "dhammo" to "ဓမ္မော",
        "sangha" to "သံဃ",
        "saṅgha" to "သံဃ",
        "bhikkhu" to "ဘိက္ခု",
        "panna" to "ပညာ",
        "paññā" to "ပညာ",
        "pañña" to "ပညာ",
        "metta" to "မေတ္တာ",
        "mettā" to "မေတ္တာ",
        "nibbana" to "နိဗ္ဗာန",
        "nibbāna" to "နိဗ္ဗာန",
        "tipitaka" to "တိပိဋက",
        "tipiṭaka" to "တိပိဋက",
        "anicca" to "အနိစ္စ",
        "dukkha" to "ဒုက္ခ",
        "anatta" to "အနတ္တ",
        "anattā" to "အနတ္တ",
        "namo" to "နမော",
        "tassa" to "တဿ",
        "bhagavato" to "ဘဂဝတော",
        "arahato" to "အရဟတော",
        "sammasambuddhassa" to "သမ္မာသမ္ဗုဒ္ဓဿ",
        "sammāsambuddhassa" to "သမ္မာသမ္ဗုဒ္ဓဿ",
        "karuna" to "ကရုဏာ",
        "karuṇā" to "ကရုဏာ",
        "mudita" to "မုဒိတာ",
        "muditā" to "မုဒိတာ",
        "upekkha" to "ဥပေက္ခာ",
        "upekkhā" to "ဥပေက္ခာ",
        "sadhu" to "သာဓု",
        "sādhu" to "သာဓု",
    )

    private val CONS_LIST = listOf(
        "kh" to "ခ", "gh" to "ဃ", "ch" to "ဆ", "jh" to "ဈ",
        "ṭh" to "ဌ", "ḍh" to "ဎ", "th" to "ထ", "dh" to "ဓ",
        "ph" to "ဖ", "bh" to "ဘ",
        "ṅ" to "င", "ñ" to "ဉ", "ṭ" to "ဋ", "ḍ" to "ဍ",
        "ṇ" to "ဏ", "ḷ" to "ဠ", "ś" to "ၐ", "ṣ" to "ၑ",
        "k" to "က", "g" to "ဂ", "c" to "စ", "j" to "ဇ",
        "t" to "တ", "d" to "ဒ", "n" to "န",
        "p" to "ပ", "b" to "ဗ", "m" to "မ",
        "y" to "ယ", "r" to "ရ", "l" to "လ", "v" to "ဝ", "w" to "ဝ",
        "s" to "သ", "h" to "ဟ",
    )

    private val INDEP_VOWELS = listOf(
        "ā" to "အာ", "ī" to "ဤ", "ū" to "ဦ", "a" to "အ",
        "i" to "ဣ", "u" to "ဥ", "e" to "ဧ", "o" to "ဩ",
    )

    private val DEP_VOWELS = listOf(
        "ā" to "ာ", "ī" to "ီ", "ū" to "ူ", "a" to "",
        "i" to "ိ", "u" to "ု", "e" to "ေ", "o" to "ော",
    )

    private val TALL_AA_BASES = setOf('ခ', 'ဂ', 'င', 'ဒ', 'ပ', 'ဝ')

    fun convertRomanPaliToMyanmar(raw: String): String {
        val sb = StringBuilder()
        val words = Regex("\\s+|[.,;!?()]+").splitToTokens(raw)
        for (tok in words) {
            if (tok.isBlank() || tok.length == 1 && !tok[0].isLetter()) {
                sb.append(tok)
                continue
            }
            val lower = applyVelthuisConversion(tok).lowercase()
            val exact = EXACT_PALI_MAP[lower]
            if (exact != null) {
                sb.append(exact)
                continue
            }
            val out = StringBuilder()
            var i = 0
            var prevWasCons = false
            while (i < lower.length) {
                val ch = lower[i]
                if (ch == 'ṃ' || ch == 'ṁ') {
                    out.append('\u1036')
                    prevWasCons = false
                    i++
                    continue
                }
                val cons = CONS_LIST.firstOrNull { lower.startsWith(it.first, i) }
                if (cons != null) {
                    if (prevWasCons) {
                        if (out.isNotEmpty() && out.last() == 'ဉ' && cons.second == "ဉ") {
                            out.setCharAt(out.length - 1, 'ည')
                            i += cons.first.length
                            prevWasCons = true
                            continue
                        }
                        out.append('\u1039')
                    }
                    out.append(cons.second)
                    i += cons.first.length
                    prevWasCons = true
                    continue
                }
                if (prevWasCons) {
                    val dv = DEP_VOWELS.firstOrNull { lower.startsWith(it.first, i) }
                    if (dv != null) {
                        val lastC = out.lastOrNull()
                        val useTall = lastC != null && lastC in TALL_AA_BASES
                        when (dv.second) {
                            "ာ" -> out.append(if (useTall) "ါ" else "ာ")
                            "ော" -> out.append(if (useTall) "ေါ" else "ော")
                            else -> out.append(dv.second)
                        }
                        i += dv.first.length
                        prevWasCons = false
                        continue
                    }
                } else {
                    val iv = INDEP_VOWELS.firstOrNull { lower.startsWith(it.first, i) }
                    if (iv != null) {
                        out.append(iv.second)
                        i += iv.first.length
                        prevWasCons = false
                        continue
                    }
                }
                out.append(tok.getOrNull(i) ?: ch)
                prevWasCons = false
                i++
            }
            sb.append(out.toString())
        }
        return sb.toString()
    }

    private fun Regex.splitToTokens(input: String): List<String> {
        val result = ArrayList<String>()
        var last = 0
        for (m in findAll(input)) {
            if (m.range.first > last) result.add(input.substring(last, m.range.first))
            result.add(m.value)
            last = m.range.last + 1
        }
        if (last < input.length) result.add(input.substring(last))
        return result
    }
}
