package com.nekofolio.keyboard.engine

/**
 * Cute Aesthetic Unicode Font Styler for English captions/bios +
 * Quick Zawgyi-to-Unicode helper for pasted Myanmar text!
 */
enum class FancyFontStyle(val id: String, val preview: String, val label: String) {
    NORMAL("normal", "Abc", "Normal"),
    SCRIPT("script", "𝒜𝒷𝒸", "Cute Script"),
    BOLD_SCRIPT("bold_script", "𝓐𝓫𝓬", "Bold Script"),
    BOLD_SERIF("bold_serif", "𝐀𝐛𝐜", "Bold Serif"),
    ITALIC_SERIF("italic_serif", "𝐴𝑏𝑐", "Italic Serif"),
    BOLD_SANS("bold_sans", "𝗔𝗯𝗰", "Clean Bold"),
    FRAKTUR("fraktur", "𝔄𝔟𝔠", "Gothic"),
    BUBBLE("bubble", "ⓐⓑⓒ", "Bubble"),
    FULLWIDTH("fullwidth", "Ａｂｃ", "Aesthetic"),
    SMALL_CAPS("small_caps", "ᴀʙᴄ", "Small Caps"),
    MONOSPACE("monospace", "𝙰𝚋𝚌", "Typewriter");

    companion object {
        fun fromId(id: String?): FancyFontStyle = entries.firstOrNull { it.id == id } ?: NORMAL
    }
}

object FancyTextEngine {

    private val SMALL_CAPS_MAP = mapOf(
        'a' to "ᴀ", 'b' to "ʙ", 'c' to "ᴄ", 'd' to "ᴅ", 'e' to "ᴇ", 'f' to "ꜰ",
        'g' to "ɢ", 'h' to "ʜ", 'i' to "ɪ", 'j' to "ᴊ", 'k' to "ᴋ", 'l' to "ʟ",
        'm' to "ᴍ", 'n' to "ɴ", 'o' to "ᴏ", 'p' to "ᴘ", 'q' to "ǫ", 'r' to "ʀ",
        's' to "ꜱ", 't' to "ᴛ", 'u' to "ᴜ", 'v' to "ᴠ", 'w' to "ᴡ", 'x' to "x",
        'y' to "ʏ", 'z' to "ᴢ",
    )

    private val SCRIPT_UPPER = arrayOf(
        "𝒜", "ℬ", "𝒞", "𝒟", "ℰ", "ℱ", "𝒢", "ℋ", "ℐ", "𝒥", "𝒦", "ℒ", "ℳ",
        "𝒩", "𝒪", "𝒫", "𝒬", "ℛ", "𝒮", "𝒯", "𝒰", "𝒱", "𝒲", "𝒳", "𝒴", "𝒵",
    )
    private val SCRIPT_LOWER = arrayOf(
        "𝒶", "𝒷", "𝒸", "𝒹", "ℯ", "𝒻", "ℊ", "𝒽", "𝒾", "𝒿", "𝓀", "𝓁", "𝓂",
        "𝓃", "ℴ", "𝓅", "𝓆", "𝓇", "𝓈", "𝓉", "𝓊", "𝓋", "𝓌", "𝓍", "𝓎", "𝓏",
    )
    private val FRAKTUR_UPPER = arrayOf(
        "𝔄", "𝔅", "ℭ", "𝔇", "𝔈", "𝔉", "𝔊", "ℌ", "ℑ", "𝔍", "𝔎", "𝔏", "𝔐",
        "𝔑", "𝔒", "𝔓", "𝔔", "ℜ", "𝔖", "𝔗", "𝔘", "𝔙", "𝔚", "𝔛", "𝔜", "ℨ",
    )

    fun stylize(text: String, style: FancyFontStyle): String {
        if (style == FancyFontStyle.NORMAL || text.isEmpty()) return text
        val sb = StringBuilder(text.length * 2)
        for (ch in text) {
            sb.append(transformChar(ch, style))
        }
        return sb.toString()
    }

    private fun transformChar(ch: Char, style: FancyFontStyle): String {
        val code = ch.code
        return when (style) {
            FancyFontStyle.NORMAL -> ch.toString()
            FancyFontStyle.SCRIPT -> when (ch) {
                in 'A'..'Z' -> SCRIPT_UPPER[code - 'A'.code]
                in 'a'..'z' -> SCRIPT_LOWER[code - 'a'.code]
                else -> ch.toString()
            }
            FancyFontStyle.BOLD_SCRIPT -> when (ch) {
                in 'A'..'Z' -> String(Character.toChars(0x1D4D0 + (code - 'A'.code)))
                in 'a'..'z' -> String(Character.toChars(0x1D4EA + (code - 'a'.code)))
                else -> ch.toString()
            }
            FancyFontStyle.BOLD_SERIF -> when (ch) {
                in 'A'..'Z' -> String(Character.toChars(0x1D400 + (code - 'A'.code)))
                in 'a'..'z' -> String(Character.toChars(0x1D41A + (code - 'a'.code)))
                in '0'..'9' -> String(Character.toChars(0x1D7CE + (code - '0'.code)))
                else -> ch.toString()
            }
            FancyFontStyle.ITALIC_SERIF -> when (ch) {
                'h' -> "ℎ"
                in 'A'..'Z' -> String(Character.toChars(0x1D434 + (code - 'A'.code)))
                in 'a'..'z' -> String(Character.toChars(0x1D44E + (code - 'a'.code)))
                else -> ch.toString()
            }
            FancyFontStyle.BOLD_SANS -> when (ch) {
                in 'A'..'Z' -> String(Character.toChars(0x1D5D4 + (code - 'A'.code)))
                in 'a'..'z' -> String(Character.toChars(0x1D5EE + (code - 'a'.code)))
                in '0'..'9' -> String(Character.toChars(0x1D7EC + (code - '0'.code)))
                else -> ch.toString()
            }
            FancyFontStyle.FRAKTUR -> when (ch) {
                in 'A'..'Z' -> FRAKTUR_UPPER[code - 'A'.code]
                in 'a'..'z' -> String(Character.toChars(0x1D51E + (code - 'a'.code)))
                else -> ch.toString()
            }
            FancyFontStyle.MONOSPACE -> when (ch) {
                in 'A'..'Z' -> String(Character.toChars(0x1D670 + (code - 'A'.code)))
                in 'a'..'z' -> String(Character.toChars(0x1D68A + (code - 'a'.code)))
                in '0'..'9' -> String(Character.toChars(0x1D7F6 + (code - '0'.code)))
                else -> ch.toString()
            }
            FancyFontStyle.BUBBLE -> when (ch) {
                in 'A'..'Z' -> String(Character.toChars(0x24B6 + (code - 'A'.code)))
                in 'a'..'z' -> String(Character.toChars(0x24D0 + (code - 'a'.code)))
                in '1'..'9' -> String(Character.toChars(0x2460 + (code - '1'.code)))
                '0' -> "⓪"
                else -> ch.toString()
            }
            FancyFontStyle.FULLWIDTH -> when (ch) {
                in '!'..'~' -> (0xFF01 + (code - '!'.code)).toChar().toString()
                else -> ch.toString()
            }
            FancyFontStyle.SMALL_CAPS -> when (ch) {
                in 'a'..'z' -> SMALL_CAPS_MAP[ch] ?: ch.toString()
                else -> ch.toString()
            }
        }
    }

    /**
     * Quick heuristic detector for legacy Zawgyi-encoded pasted snippets.
     */
    fun looksLikeZawgyi(text: String): Boolean {
        for (ch in text) {
            val cp = ch.code
            if (cp in 0x105A..0x1097 || cp == 0x1033 || cp == 0x1034) {
                return true
            }
        }
        return text.contains('\u1031') && Regex("\u1031[\u1000-\u1021]").containsMatchIn(text)
    }

    /**
     * Clean lightweight Zawgyi -> Myanmar Unicode normalizer for common pasted chat snippets.
     */
    fun quickZawgyiToUnicode(input: String): String {
        var s = input
        // Replace Zawgyi alternate glyphs
        s = s.replace('\u106A', '\u1009') // ဉ
            .replace('\u106B', '\u100A') // ည
            .replace('\u107E', '\u103C') // ြ variants
            .replace('\u107F', '\u103C')
            .replace('\u1080', '\u103C')
            .replace('\u1081', '\u103C')
            .replace('\u1082', '\u103C')
            .replace('\u1083', '\u103C')
            .replace('\u1084', '\u103C')
            .replace('\u1033', '\u102F') // ု
            .replace('\u1034', '\u1030') // ူ
            .replace('\u1094', '\u1037') // ့
            .replace('\u1095', '\u1037')
            .replace("\u108A", "\u103D\u103E") // ွှ
            .replace('\u1087', '\u103E') // ှ
            .replace("\u1088", "\u103E\u102F")
            .replace("\u1089", "\u103E\u1030")
            .replace("\u108B", "\u1004\u103A\u1039\u102D")
            .replace("\u108C", "\u1004\u103A\u1039\u102E")
            .replace("\u108D", "\u1004\u103A\u1039\u1036")
            .replace("\u1064", "\u1004\u103A\u1039")
            .replace("\u108E", "\u102D\u1036")
            .replace("\u105A", "\u102B\u103A") // ါ်
            .replace('\u1086', '\u103F') // ဿ
            .replace('\u108F', '\u1014') // န
            .replace('\u1090', '\u101B') // ရ
            .replace('\u106E', '\u100D') // ဍ
            .replace('\u106F', '\u100E') // ဎ
            .replace('\u1091', '\u100F') // ဏ
            .replace('\u1092', '\u100B') // ဋ
            .replace('\u1097', '\u100C') // ဌ
            .replace("\u104E", "\u104E\u1004\u103A\u1038")

        // Reorder visual ေ + ြ + Consonant -> Consonant + ြ + ေ
        s = Regex("\u1031\u103C([\u1000-\u1021])").replace(s) { "${it.groupValues[1]}\u103C\u1031" }
        s = Regex("\u103C\u1031([\u1000-\u1021])").replace(s) { "${it.groupValues[1]}\u103C\u1031" }
        // Reorder visual ေ + Consonant -> Consonant + ေ
        s = Regex("\u1031([\u1000-\u1021])").replace(s) { "${it.groupValues[1]}\u1031" }
        // Reorder visual ြ + Consonant -> Consonant + ြ
        s = Regex("\u103C([\u1000-\u1021])").replace(s) { "${it.groupValues[1]}\u103C" }
        return s
    }
}
