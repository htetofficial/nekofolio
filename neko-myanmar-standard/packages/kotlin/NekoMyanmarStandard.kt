package org.neko.myanmar.standard

/**
 * Neko Myanmar Standard (NMS-1.0) — Single-File Kotlin SDK
 *
 * Drop-in zero-dependency engine for Android IMEs, TextWatchers, JetPack Compose,
 * and Kotlin Multiplatform apps enforcing UTN #11 canonical Unicode order,
 * visual-order auto-fix, and coda-medial rescue (e.g. "မနြ်မာ" -> "မြန်မာ").
 *
 * License: Apache-2.0
 */
object NekoMyanmarStandard {
    const val VERSION = "1.0.0"

    private val CONSONANT_RE = Regex("^[\u1000-\u1021\u1023-\u102A\u103F\u104E\u1050-\u1055]$")
    private val VISUAL_E_RE = Regex("\u1031([\u1000-\u1021\u103F])")
    private val VISUAL_RA_RE = Regex("\u103C([\u1000-\u1021\u103F])")
    private val VISUAL_ERA_RE = Regex("\u1031\u103C([\u1000-\u1021\u103F])")
    private val VISUAL_RAE_RE = Regex("\u103C\u1031([\u1000-\u1021\u103F])")
    private val CODA_RA_RE = Regex("([\u1000-\u1002\u1004\u1015-\u1019\u101E])([\u1000\u1004\u1005\u100A\u1010\u1014\u1015\u1019\u101A\u101C\u101E])\u103C\u103A")

    fun markOrder(cp: Int): Int = when (cp) {
        0x103B -> 10
        0x103C -> 11
        0x103D -> 12
        0x103E -> 13
        0x1031 -> 20
        0x102D, 0x102E, 0x1032 -> 30
        0x102F, 0x1030 -> 35
        0x102B, 0x102C -> 40
        0x1036 -> 50
        0x103A -> 60
        0x1037 -> 70
        0x1038 -> 80
        else -> 99
    }

    fun normalizeSyllable(syllable: String): String {
        if (syllable.length <= 1) return syllable
        var prefix = ""
        var body = syllable
        if (body.startsWith("\u1004\u103A\u1039") && body.length > 3) {
            prefix = "\u1004\u103A\u1039"
            body = body.substring(3)
        }
        val baseBuilder = StringBuilder().append(body[0])
        val marks = mutableListOf<Int>()
        var i = 1
        while (i < body.length) {
            val cp = body[i].code
            if (cp == 0x1039 && i + 1 < body.length && CONSONANT_RE.matches(body[i + 1].toString())) {
                baseBuilder.append('\u1039').append(body[i + 1])
                i += 2
                continue
            }
            if (markOrder(cp) == 99) return syllable
            if (!marks.contains(cp)) marks.add(cp)
            i++
        }
        if (marks.isEmpty()) return prefix + baseBuilder.toString()
        marks.sortBy { markOrder(it) }
        val out = StringBuilder(prefix).append(baseBuilder)
        for (m in marks) out.append(m.toChar())
        return out.toString()
    }

    fun autoFixVisualOrder(text: String): String {
        if (text.isEmpty()) return text
        var res = text
        res = VISUAL_ERA_RE.replace(res, "$1\u103C\u1031")
        res = VISUAL_RAE_RE.replace(res, "$1\u103C\u1031")
        res = VISUAL_E_RE.replace(res, "$1\u1031")
        res = VISUAL_RA_RE.replace(res, "$1\u103C")
        res = CODA_RA_RE.replace(res, "$1\u103C$2\u103A")
        return res
    }
}
