package com.nekofolio.keyboard.engine

import android.content.Context
import java.io.BufferedReader
import java.io.InputStreamReader
import java.util.zip.GZIPInputStream

/**
 * Universal Myanmar Script, Monastic Pāḷi/Sanskrit, Roman Pāḷi, Multi-Script PNFO Converter,
 * Ethnic Script Extensions, and Official Unicode Character Database Explorer Engine.
 */
object PaliUniversalEngine {

    const val KINZI_SEQ = "\u1004\u103A\u1039" // င်္
    const val VIRAMA_MARK = "\u1039" // ◌္

    enum class PaliTargetScript(val label: String) {
        MYANMAR("🇲🇲 မြန်မာ"),
        ROMAN("🔤 Roman"),
        DEVANAGARI("🇮🇳 Devanagari"),
        SINHALA("🇱🇰 Sinhala"),
        THAI("🇹🇭 Thai"),
        KHMER("🇰🇭 Khmer"),
    }

    data class UnicodeBlockMeta(
        val id: String,
        val ucdBlock: String,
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
        val name: String = "",
        val category: String = "",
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
        UnicodeBlockMeta("myanmar", "core", "Myanmar Core", "U+1000–109F", 0x1000, 0x109F),
        UnicodeBlockMeta("ext-a", "ext-a", "Extended-A", "U+AA60–AA7F", 0xAA60, 0xAA7F),
        UnicodeBlockMeta("ext-b", "ext-b", "Extended-B", "U+A9E0–A9FE", 0xA9E0, 0xA9FE),
        UnicodeBlockMeta("ext-c", "ext-c", "Extended-C", "U+116D0–116E3", 0x116D0, 0x116E3),
    )

    @Volatile
    private var ucdEntriesByBlock: Map<String, List<UnicodeCharEntry>> = emptyMap()

    fun ensureUnicodeLoaded(context: Context) {
        if (ucdEntriesByBlock.isNotEmpty()) return
        synchronized(this) {
            if (ucdEntriesByBlock.isNotEmpty()) return
            try {
                val map = HashMap<String, ArrayList<UnicodeCharEntry>>(4)
                context.assets.open("dictionaries/myanmar_ucd.tsv.gz").use { raw ->
                    GZIPInputStream(raw).use { gz ->
                        BufferedReader(InputStreamReader(gz, Charsets.UTF_8)).use { br ->
                            br.forEachLine { line ->
                                val parts = line.split('\t')
                                if (parts.size < 4) return@forEachLine
                                val hex = parts[0]
                                val name = parts[1]
                                val cat = parts[2]
                                val block = parts[3]
                                val cp = hex.toIntOrNull(16) ?: return@forEachLine
                                val ch = String(Character.toChars(cp))
                                val isMark = cat == "Mn" || cat == "Mc" || isCombiningCodepoint(cp)
                                map.getOrPut(block) { ArrayList(64) }.add(
                                    UnicodeCharEntry(
                                        cp = cp,
                                        hex = "U+$hex",
                                        char = ch,
                                        display = if (isMark) "\u25CC$ch" else ch,
                                        name = name,
                                        category = cat,
                                    )
                                )
                            }
                        }
                    }
                }
                if (map.isNotEmpty()) ucdEntriesByBlock = map
            } catch (_: Exception) {
                // fallback to algorithmic codepoint generation below
            }
        }
    }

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
        ucdEntriesByBlock[block.ucdBlock]?.let { if (it.isNotEmpty()) return it }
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

    private val PNFO_CONSONANTS = listOf(
        // [roman, myanmar, devanagari, sinhala, thai, khmer]
        listOf("kh", "ခ", "ख", "ඛ", "ข", "ខ"),
        listOf("gh", "ဃ", "घ", "ඝ", "ฆ", "ឃ"),
        listOf("ch", "ဆ", "छ", "ඡ", "ฉ", "ឆ"),
        listOf("jh", "ဈ", "झ", "ඣ", "ฌ", "ឈ"),
        listOf("ṭh", "ဌ", "ठ", "ඨ", "ฐ", "ឋ"),
        listOf("ḍh", "ဎ", "ढ", "ඪ", "ฒ", "ឍ"),
        listOf("th", "ထ", "थ", "ථ", "ถ", "ថ"),
        listOf("dh", "ဓ", "ध", "ධ", "ธ", "ធ"),
        listOf("ph", "ဖ", "फ", "ඵ", "ผ", "ផ"),
        listOf("bh", "ဘ", "भ", "භ", "ภ", "ភ"),
        listOf("k", "က", "क", "ක", "ก", "ក"),
        listOf("g", "ဂ", "ग", "ග", "ค", "គ"),
        listOf("ṅ", "င", "ङ", "ඞ", "ง", "ង"),
        listOf("c", "စ", "च", "ච", "จ", "ច"),
        listOf("j", "ဇ", "ज", "ජ", "ช", "ជ"),
        listOf("ñ", "ဉ", "ञ", "ඤ", "ญ", "ញ"),
        listOf("ṭ", "ဋ", "ट", "ට", "ฏ", "ដ"),
        listOf("ḍ", "ဍ", "ड", "ඩ", "ฑ", "ឌ"),
        listOf("ṇ", "ဏ", "ण", "ණ", "ณ", "ណ"),
        listOf("t", "တ", "त", "ත", "ต", "ត"),
        listOf("d", "ဒ", "द", "ද", "ท", "ទ"),
        listOf("n", "န", "न", "න", "น", "ន"),
        listOf("p", "ပ", "प", "ප", "ป", "ប"),
        listOf("b", "ဗ", "ब", "බ", "พ", "ព"),
        listOf("m", "မ", "म", "ම", "ม", "ម"),
        listOf("y", "ယ", "य", "ය", "ย", "យ"),
        listOf("r", "ရ", "र", "ර", "ร", "រ"),
        listOf("l", "လ", "ल", "ල", "ล", "ល"),
        listOf("ḷ", "ဠ", "ळ", "ළ", "ฬ", "ឡ"),
        listOf("v", "ဝ", "व", "ව", "ว", "វ"),
        listOf("w", "ဝ", "व", "ව", "ว", "វ"),
        listOf("s", "သ", "स", "ස", "ส", "ស"),
        listOf("h", "ဟ", "ह", "හ", "ห", "ហ"),
    )

    private val PNFO_INDEP_VOWELS = listOf(
        // [roman, myanmar, devanagari, sinhala, thai, khmer]
        listOf("ā", "အာ", "आ", "ආ", "อา", "អា"),
        listOf("ī", "ဤ", "ई", "ඊ", "อี", "ឦ"),
        listOf("ū", "ဦ", "ऊ", "ඌ", "อู", "ឩ"),
        listOf("a", "အ", "अ", "අ", "อ", "អ"),
        listOf("i", "ဣ", "इ", "ඉ", "อิ", "ឥ"),
        listOf("u", "ဥ", "उ", "උ", "อุ", "ឧ"),
        listOf("e", "ဧ", "ए", "එ", "อเ", "ឯ"),
        listOf("o", "ဩ", "ओ", "ඔ", "อโ", "ឱ"),
    )

    private val PNFO_DEP_VOWELS = listOf(
        // [roman, myanmar, devanagari, sinhala, thai_pre_swap, khmer]
        listOf("ā", "ာ", "ा", "ා", "า", "ា"),
        listOf("ī", "ီ", "ी", "ී", "\u0E35", "ី"),
        listOf("ū", "ူ", "ू", "ූ", "\u0E39", "ូ"),
        listOf("a", "", "", "", "", ""),
        listOf("i", "ိ", "ि", "ි", "\u0E34", "ិ"),
        listOf("u", "ု", "ु", "ු", "\u0E38", "ុ"),
        listOf("e", "ေ", "े", "ෙ", "เ", "េ"),
        listOf("o", "ော", "ो", "ො", "โ", "ោ"),
    )

    private fun targetScriptCol(target: PaliTargetScript): Int = when (target) {
        PaliTargetScript.MYANMAR -> 1
        PaliTargetScript.DEVANAGARI -> 2
        PaliTargetScript.SINHALA -> 3
        PaliTargetScript.THAI -> 4
        PaliTargetScript.KHMER -> 5
        PaliTargetScript.ROMAN -> 0
    }

    private fun viramaForTarget(target: PaliTargetScript): String = when (target) {
        PaliTargetScript.MYANMAR -> "\u1039"
        PaliTargetScript.DEVANAGARI -> "्"
        PaliTargetScript.SINHALA -> "්"
        PaliTargetScript.THAI -> "\u0E3A"
        PaliTargetScript.KHMER -> "្"
        PaliTargetScript.ROMAN -> ""
    }

    private fun nigghahitaForTarget(target: PaliTargetScript): String = when (target) {
        PaliTargetScript.MYANMAR -> "\u1036"
        PaliTargetScript.DEVANAGARI -> "ं"
        PaliTargetScript.SINHALA -> "ං"
        PaliTargetScript.THAI -> "\u0E4D"
        PaliTargetScript.KHMER -> "ំ"
        PaliTargetScript.ROMAN -> "ṃ"
    }

    /** Path Nirvana Foundation UTN #11 beautify_mymr with fixed `$1$2\u102b` (so buddho -> ဗုဒ္ဓေါ!). */
    private fun beautifyMyanmarPali(input: String): String {
        var text = input
        text = text.replace(Regex("[,;]"), "၊")
        text = text.replace(Regex("[\u2026\u0964\u0965]+"), "။")
        text = text.replace("ဉ\u1039ဉ", "ည")
        text = text.replace("သ\u1039သ", "ဿ")
        text = text.replace(Regex("င\u1039([\u1000-\u1020])"), "င\u103A\u1039$1")
        text = text.replace("\u1039ယ", "ျ")
        text = text.replace("\u1039ရ", "ြ")
        text = text.replace("\u1039ဝ", "ွ")
        text = text.replace("\u1039ဟ", "ှ")
        text = text.replace(Regex("([ခဂငဒပဝ]ေ?)\u102c"), "$1\u102b")
        text = text.replace(Regex("(က္ခ|န္ဒ|ပ္ပ|မ္ပ)(ေ?)\u102b"), "$1$2\u102c")
        text = text.replace(Regex("(ဒ္ဓ|ဒွ)(ေ?)\u102c"), "$1$2\u102b")
        return text
    }

    fun convertPaliScript(raw: String, target: PaliTargetScript): String {
        val velthuis = applyVelthuisConversion(raw)
        if (target == PaliTargetScript.ROMAN) return velthuis
        val col = targetScriptCol(target)
        val virama = viramaForTarget(target)
        val nig = nigghahitaForTarget(target)
        val sb = StringBuilder()
        val words = Regex("\\s+|[.,;!?()]+").splitToTokens(velthuis)
        for (tok in words) {
            if (tok.isBlank() || (tok.length == 1 && !tok[0].isLetter())) {
                sb.append(tok)
                continue
            }
            val lower = tok.lowercase()
            val out = StringBuilder()
            var i = 0
            var prevWasCons = false
            while (i < lower.length) {
                val ch = lower[i]
                if (ch == 'ṃ' || ch == 'ṁ') {
                    out.append(nig)
                    prevWasCons = false
                    i++
                    continue
                }
                val cons = PNFO_CONSONANTS.firstOrNull { lower.startsWith(it[0], i) }
                if (cons != null) {
                    if (prevWasCons) out.append(virama)
                    out.append(cons[col])
                    i += cons[0].length
                    prevWasCons = true
                    continue
                }
                if (prevWasCons) {
                    val dv = PNFO_DEP_VOWELS.firstOrNull { lower.startsWith(it[0], i) }
                    if (dv != null) {
                        out.append(dv[col])
                        i += dv[0].length
                        prevWasCons = false
                        continue
                    }
                } else {
                    val iv = PNFO_INDEP_VOWELS.firstOrNull { lower.startsWith(it[0], i) }
                    if (iv != null) {
                        out.append(iv[col])
                        i += iv[0].length
                        prevWasCons = false
                        continue
                    }
                }
                if (prevWasCons && !ch.isLetter()) out.append(virama)
                out.append(tok.getOrNull(i) ?: ch)
                prevWasCons = false
                i++
            }
            if (prevWasCons) out.append(virama)
            sb.append(out.toString())
        }
        var res = sb.toString()
        if (target == PaliTargetScript.MYANMAR) {
            res = beautifyMyanmarPali(res)
        } else if (target == PaliTargetScript.THAI) {
            res = res.replace(Regex("([\u0E01-\u0E2E])([\u0E40\u0E42])"), "$2$1")
                .replace("\u0E34\u0E4D", "\u0E36")
        }
        return res
    }

    fun convertRomanPaliToMyanmar(raw: String): String = convertPaliScript(raw, PaliTargetScript.MYANMAR)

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
