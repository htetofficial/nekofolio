package com.nekofolio.keyboard.engine

/**
 * Smart Myanmar Unicode Composition & Reordering Engine for Neko Keyboard Android.
 *
 * Implements canonical UTN #11 Myanmar Unicode composition + SIL Myanmar3 ligatures + Pāḷi stacking:
 * 1) Standard Logical Myanmar Unicode typing:
 *      အ + ေ + ာ + င + ်  =>  အောင်
 *      ပ + ေ + ါ            =>  ပေါ
 *      မ + ြ + င + ်       =>  မြင်
 * 2) Visual-Order & Transposed Coda Auto-Correction:
 *      ပ + ါ + ေ + စ       =>  ပါစေ  (NEVER corrupted into ပေါစ!)
 *      လ + ာ + ြ + ပ + ီ   =>  လာပြီ (NEVER corrupted into လြာပီ!)
 *      ေ + အ + ာ + င + ်  =>  အောင်
 *      ြ + မ + င + ်       =>  မြင်
 *      ေ + ရ + ွ + ှ       =>  ရွှေ
 *      မ + န + ြ + ်       =>  မြန်
 *      အ + ာ + င + ေ + ်  =>  အောင်
 *      ချ + စ + ိ + ်       =>  ချစ်
 * 3) Safe Double-Tap Asat Pāḷi Stacking (`် + ် -> ္`, `င + ် + ် -> င်္`) + word-end dangling-virama rescue.
 */
enum class MyanmarInputMode(val id: String, val labelMy: String) {
    HYBRID("hybrid", "Intelligent Hybrid (Default)"),
    VISUAL_CLDR("visual", "Visual Order (CLDR ◌ေ/◌ြ)"),
    STRICT_LOGICAL("logical", "Strict Logical (Unicode)"),
    ;

    companion object {
        fun fromId(id: String?): MyanmarInputMode = entries.firstOrNull { it.id == id } ?: HYBRID
    }
}

object MyanmarReorderEngine {

    private const val E_VOWEL = '\u1031' // ေ
    private const val MEDIAL_YA = '\u103B' // ျ
    private const val MEDIAL_RA = '\u103C' // ြ
    private const val MEDIAL_WA = '\u103D' // ွ
    private const val MEDIAL_HA = '\u103E' // ှ
    private const val VIRAMA = '\u1039' // ္
    private const val ASAT = '\u103A' // ်
    private const val KINZI_NGA = '\u1004' // င
    private const val KINZI_SEQ = "\u1004\u103A\u1039"

    private const val BASE_CHAR_CLASS = "\\u1000-\\u1021\\u1023-\\u102A\\u103F\\u104E\\u1050-\\u1055"
    private const val STACK_CHAR_CLASS = "\\u1000-\\u1021\\u103F\\u1050-\\u1055"

    private val TRAILING_SYLLABLE_RE = Regex(
        "(\\u1004\\u103A\\u1039)?[$BASE_CHAR_CLASS](?:[\\u102B-\\u103E]*\\u1039[$STACK_CHAR_CLASS])*[\\u102B-\\u103E]*$"
    )
    private val TRAILING_VIRAMA_HOIST_RE = Regex("[$BASE_CHAR_CLASS][\\u102B-\\u103E]+\\u1039$")
    private val DOUBLE_ASAT_STACK_RE = Regex("[$BASE_CHAR_CLASS][\\u103B-\\u103E]*\\u1031?\\u103A$")

    private val OPEN_RA_BASE_RE = Regex("^[\\u1000-\\u1002\\u1004\\u1015-\\u1019\\u101E]$")
    private val OPEN_YA_BASE_RE = Regex("^[\\u1000-\\u1002\\u1015-\\u1019\\u101C]$")
    private val OPEN_WA_BASE_RE = Regex("^[\\u1000-\\u1002\\u1004\\u1005\\u1006\\u1007\\u100A\\u1010-\\u1019\\u101B-\\u101E\\u101F\\u1021]$")

    private val CODA_MEDIAL_BEFORE_ASAT_RE = Regex(
        "([\\u1000-\\u1002\\u1004\\u1015-\\u1019\\u101E\\u101C\\u1010-\\u1013\\u101F\\u1021])" +
            "([\\u1000\\u1004\\u1005\\u100A\\u1010\\u1014\\u1015\\u1019\\u101A])" +
            "([\\u103B\\u103C\\u103D])$"
    )
    private val CODA_TRAP_E_BEFORE_ASAT_RE = Regex(
        "([\\u1000-\\u1021][\\u103B-\\u103E]*)([\\u102B\\u102C])([\\u1000\\u1004\\u1005\\u100A\\u1010\\u1014\\u1015\\u1019\\u101A])\\u1031$"
    )
    private val CODA_TRAP_IU_BEFORE_ASAT_RE = Regex(
        "([\\u1000-\\u1021][\\u103B-\\u103E]*)([\\u1000\\u1004\\u1005\\u100A\\u1010\\u1014\\u1015\\u1019\\u101A])([\\u102D\\u102F])$"
    )

    private val PROTECTED_PRE_E_HEADS = setOf(
        'န', 'ရ', 'မ', 'င', 'လ', 'အ', 'ပ', 'သ', 'ခ', 'စ', 'တ', 'ဖ', 'ဝ', 'ဟ', 'ထ', 'ဒ', 'ည',
    )
    private val COMMON_TRAILING_E_PARTICLE_CONSONANTS = setOf(
        'လ', 'န', 'တ', 'ပ', 'မ', 'ရ', 'ခ', 'ဖ',
    )

    private fun isProtectedPreESyllableHead(c: Char): Boolean = c in PROTECTED_PRE_E_HEADS

    fun isConsonant(ch: Char): Boolean {
        val cp = ch.code
        return (cp in 0x1000..0x1021) || (cp in 0x1023..0x102A) || cp == 0x103F || cp == 0x104E || (cp in 0x1050..0x1055)
    }

    private fun isStackConsonant(ch: Char): Boolean {
        val cp = ch.code
        return (cp in 0x1000..0x1021) || cp == 0x103F || (cp in 0x1050..0x1055)
    }

    fun isMedial(ch: Char): Boolean = ch == MEDIAL_YA || ch == MEDIAL_RA || ch == MEDIAL_WA || ch == MEDIAL_HA

    private fun isPostConsonantMedial(ch: Char): Boolean =
        ch == MEDIAL_YA || ch == MEDIAL_WA || ch == MEDIAL_HA

    fun isCombiningMark(ch: Char): Boolean {
        val cp = ch.code
        return (cp in 0x102B..0x103E) || cp == 0x1056 || cp == 0x1057
    }

    data class CommitEdit(
        val deleteBeforeCursor: Int,
        val textToCommit: String,
        val nextPreBase: String = "",
        val keepBufferedOnly: Boolean = false,
    )

    /**
     * CLDR Pre-Base + 3-Mode Composition (`HYBRID`, `VISUAL_CLDR`, `STRICT_LOGICAL`):
     * In VISUAL_CLDR mode, typing ေ or ြ places them in temporary CLDR pre-base marker [preBase]
     * (`◌ေ` / `◌ြ`), guaranteeing `မြန်မာက` + `ေ` + `လ` NEVER collapses into `မြန်မာကေလ`.
     */
    fun computeEditWithMode(
        beforeCursor: String,
        preBase: String,
        incoming: String,
        mode: MyanmarInputMode,
    ): CommitEdit {
        if (incoming.length == 1) {
            val ch = incoming[0]
            val isPre = ch == E_VOWEL || ch == MEDIAL_RA
            if (isPre && (mode == MyanmarInputMode.VISUAL_CLDR || preBase.isNotEmpty())) {
                val nextBuf = if (preBase.contains(ch)) preBase else preBase + ch
                return CommitEdit(0, "", nextPreBase = nextBuf, keepBufferedOnly = true)
            }
            if (preBase.isNotEmpty()) {
                val orderedPre = buildString {
                    if (preBase.contains(MEDIAL_RA)) append(MEDIAL_RA)
                    if (preBase.contains(E_VOWEL)) append(E_VOWEL)
                }
                if (isConsonant(ch)) {
                    return CommitEdit(0, "$ch$orderedPre", nextPreBase = "", keepBufferedOnly = false)
                }
                // Non-consonant breaks buffer cleanly
                return CommitEdit(0, "$orderedPre$incoming", nextPreBase = "", keepBufferedOnly = false)
            }
        }
        return computeEdit(beforeCursor, incoming, smartReorder = mode != MyanmarInputMode.STRICT_LOGICAL)
    }

    /**
     * Given the text immediately before the cursor and the newly typed string,
     * computes how many chars before the cursor to replace so BOTH visual-order and logical typing
     * produce canonical Myanmar Unicode automatically.
     */
    fun computeEdit(beforeCursor: String, incoming: String, smartReorder: Boolean): CommitEdit {
        if (incoming.isEmpty() || beforeCursor.isEmpty()) {
            return CommitEdit(0, incoming)
        }

        if (incoming.length == 1) {
            val ch = incoming[0]

            // SIL Myanmar3 Canonical Ligatures:
            // 1) ဩ + ် -> ဪ (\u102A), and သြော (+ ်) -> ဪ (\u102A)
            if (ch == ASAT) {
                if (beforeCursor.endsWith("\u1029")) {
                    return CommitEdit(1, "\u102A")
                }
                val sylMatch = TRAILING_SYLLABLE_RE.find(beforeCursor)
                val tailNorm = sylMatch?.let { normalizeSyllable(it.value) }.orEmpty()
                if (tailNorm == "\u101E\u103C\u1031\u102C") {
                    return CommitEdit(sylMatch!!.value.length, "\u102A")
                }
            }
            // 2) ဥ + ီ -> ဦ (\u1026)
            if (ch == '\u102E' && beforeCursor.endsWith("\u1025")) {
                return CommitEdit(1, "\u1026")
            }

            // Safe Double-Tap Asat Pāḷi Stacking:
            // ် + ် directly after consonant (+ medials + optional trapped ေ) -> Virama (\u1039)!
            // Never triggers after vowels like မော် (`မ+ေ+ာ+်+် -> မော်`).
            if (ch == ASAT && beforeCursor.endsWith(ASAT)) {
                if (!DOUBLE_ASAT_STACK_RE.containsMatchIn(beforeCursor)) {
                    return CommitEdit(0, "")
                }
                return if (beforeCursor.endsWith("\u1004\u103A")) {
                    CommitEdit(0, VIRAMA.toString())
                } else {
                    CommitEdit(1, VIRAMA.toString())
                }
            }

            // Consonant arrival:
            if (isConsonant(ch)) {
                // Hoist stray marks trapped before Virama when closing consonant finishes stack (ဒေ္ + ဓ -> ဒ္ဓေ)
                if (TRAILING_VIRAMA_HOIST_RE.containsMatchIn(beforeCursor)) {
                    val sylMatch = TRAILING_SYLLABLE_RE.find(beforeCursor)
                    if (sylMatch != null) {
                        val hoisted = normalizeSyllable(sylMatch.value + ch)
                        return CommitEdit(sylMatch.value.length, hoisted)
                    }
                }

                // Visual leading ေ / ြ / ေြ / ြေ -> C + [ြ][ေ]
                if (smartReorder) {
                    val len = beforeCursor.length
                    val last1 = beforeCursor[len - 1]
                    val last2 = if (len >= 2) beforeCursor[len - 2] else '\u0000'
                    val prevBeforeLast1 = if (len >= 2) beforeCursor[len - 2] else '\u0000'
                    val prevBeforeLast2 = if (len >= 3) beforeCursor[len - 3] else '\u0000'

                    val last2StartsCluster = !isConsonant(prevBeforeLast2) && !isMedial(prevBeforeLast2) && prevBeforeLast2 != VIRAMA
                    val last1StartsCluster = !isConsonant(prevBeforeLast1) && !isMedial(prevBeforeLast1) && prevBeforeLast1 != VIRAMA

                    if (len >= 2 && last2StartsCluster &&
                        ((last2 == E_VOWEL && last1 == MEDIAL_RA) || (last2 == MEDIAL_RA && last1 == E_VOWEL))
                    ) {
                        return CommitEdit(2, "$ch$MEDIAL_RA$E_VOWEL")
                    }
                    if (last1 == E_VOWEL && last1StartsCluster) {
                        return CommitEdit(1, "$ch$E_VOWEL")
                    }
                    // Cross-syllable visual E-vowel rescue when typist types C1 + ေ + C2 in Hybrid mode
                    // e.g. `မြန်မာက` + `ေ` + `လ` -> `မြန်မာကလေ`, NEVER corrupting protected words like နေ/ရေ/အမေ/ငွေ/လေ!
                    if (last1 == E_VOWEL && !last1StartsCluster && !isProtectedPreESyllableHead(prevBeforeLast1) && ch in COMMON_TRAILING_E_PARTICLE_CONSONANTS) {
                        if (!MyanmarBoundaryGuard.isProtectedValidWord("$prevBeforeLast1$E_VOWEL$ch")) {
                            return CommitEdit(1, "$ch$E_VOWEL")
                        }
                    }
                    if (last1 == MEDIAL_RA && last1StartsCluster) {
                        return CommitEdit(1, "$ch$MEDIAL_RA")
                    }
                }
            }

            if (!smartReorder) {
                return CommitEdit(0, incoming)
            }

            // Do not pull leading visual ေ / ြ backward into a finished syllable's vowels/tones/asat!
            if (ch == E_VOWEL || ch == MEDIAL_RA) {
                return CommitEdit(0, incoming)
            }

            // Transposed Coda Rescue when Asat (်) arrives:
            // 1) `မနြ + ် -> မြန်`, `မငြ + ် -> မြင်`, `မတြ + ် -> မြတ်`, `ကညျ + ် -> ကျည်`
            if (ch == ASAT && beforeCursor.length >= 3) {
                val cm = CODA_MEDIAL_BEFORE_ASAT_RE.find(beforeCursor)
                if (cm != null) {
                    val prefixEnd = cm.range.first
                    val c1 = cm.groupValues[1]
                    val c2 = cm.groupValues[2]
                    val med = cm.groupValues[3]
                    val validC1ForMed = when (med) {
                        MEDIAL_RA.toString() -> OPEN_RA_BASE_RE.matches(c1)
                        MEDIAL_YA.toString() -> OPEN_YA_BASE_RE.matches(c1)
                        MEDIAL_WA.toString() -> OPEN_WA_BASE_RE.matches(c1)
                        else -> false
                    }
                    val hasPrecedingVirama = prefixEnd > 0 && beforeCursor[prefixEnd - 1] == VIRAMA
                    if (validC1ForMed && !hasPrecedingVirama) {
                        return CommitEdit(3, "$c1$med$c2$ASAT")
                    }
                }
                // 2) `အာငေ + ် -> အောင်`
                val ce = CODA_TRAP_E_BEFORE_ASAT_RE.find(beforeCursor)
                if (ce != null) {
                    val prefixEnd = ce.range.first
                    val hasPrecedingVirama = prefixEnd > 0 && beforeCursor[prefixEnd - 1] == VIRAMA
                    if (!hasPrecedingVirama) {
                        return CommitEdit(
                            ce.value.length,
                            "${ce.groupValues[1]}$E_VOWEL${ce.groupValues[2]}${ce.groupValues[3]}$ASAT",
                        )
                    }
                }
                // 3) `ချစိ + ် -> ချစ်`, `လပု + ် -> လုပ်`
                val ciu = CODA_TRAP_IU_BEFORE_ASAT_RE.find(beforeCursor)
                if (ciu != null) {
                    val prefixEnd = ciu.range.first
                    val hasPrecedingVirama = prefixEnd > 0 && beforeCursor[prefixEnd - 1] == VIRAMA
                    if (!hasPrecedingVirama) {
                        return CommitEdit(
                            ciu.value.length,
                            "${ciu.groupValues[1]}${ciu.groupValues[3]}${ciu.groupValues[2]}$ASAT",
                        )
                    }
                }
            }

            // Post-consonant medial (ျ/ွ/ှ) typed AFTER clean C (+ ္C)? + medial* + ေ
            if (isPostConsonantMedial(ch) && beforeCursor.endsWith(E_VOWEL)) {
                val tail = extractCurrentSyllable(beforeCursor)
                if (isCleanConsonantPlusE(tail)) {
                    val reordered = normalizeSyllable(tail + ch)
                    if (reordered != tail + ch) {
                        return CommitEdit(tail.length, reordered)
                    }
                }
            }

            // Canonical vowel/tone/medial UTN #11 ordering within active Myanmar syllable
            if (isCombiningMark(ch)) {
                val sylMatch = TRAILING_SYLLABLE_RE.find(beforeCursor)
                val tail = sylMatch?.value.orEmpty()
                if (tail.isNotEmpty() && (isConsonant(tail[0]) || tail.startsWith(KINZI_SEQ))) {
                    val combined = tail + ch
                    val normalized = normalizeSyllable(combined)
                    if (normalized != combined) {
                        return CommitEdit(tail.length, normalized)
                    }
                }
            }
        }

        return CommitEdit(0, incoming)
    }

    /**
     * Cleans up dangling Virama / Kinzi or trailing visual marks when Space, Enter, or punctuation is pressed.
     */
    fun flushAtWordEnd(beforeCursor: String, delimiter: String): CommitEdit {
        if (beforeCursor.endsWith(KINZI_SEQ)) {
            return CommitEdit(1, delimiter)
        }
        if (beforeCursor.endsWith(VIRAMA)) {
            return CommitEdit(1, "$ASAT$delimiter")
        }
        val sylMatch = TRAILING_SYLLABLE_RE.find(beforeCursor)
        if (sylMatch != null) {
            val syl = sylMatch.value
            // Rescue `ဓါေ` + Space -> `ဓေါ `
            if (syl.endsWith(E_VOWEL) && syl.length >= 2 && (syl[syl.length - 2] == '\u102B' || syl[syl.length - 2] == '\u102C')) {
                val norm = normalizeSyllable(syl)
                if (norm != syl) {
                    return CommitEdit(syl.length, "$norm$delimiter")
                }
            }
        }
        return CommitEdit(0, delimiter)
    }

    /**
     * Batch normalizer for visual-order & transposed coda slips anywhere in a Burmese string.
     */
    fun autoFixMyanmarVisualOrder(text: String): String {
        if (text.isEmpty()) return text
        return text
            .replace(Regex("\\u1031\\u103C([\\u1000-\\u1021\\u103F])"), "$1\u103C\u1031")
            .replace(Regex("\\u103C\\u1031([\\u1000-\\u1021\\u103F])"), "$1\u103C\u1031")
            .replace(Regex("\\u1031([\\u1000-\\u1021\\u103F])"), "$1\u1031")
            .replace(Regex("\\u103C([\\u1000-\\u1021\\u103F])"), "$1\u103C")
            .replace(
                Regex("([\\u1000-\\u1002\\u1004\\u1015-\\u1019\\u101E])([\\u1000\\u1004\\u1005\\u100A\\u1010\\u1014\\u1015\\u1019\\u101A\\u101C\\u101E])\\u103C\\u103A"),
                "$1\u103C$2\u103A",
            )
            .replace(
                Regex("([\\u1000-\\u1021][\\u103B-\\u103E]*)([\\u102B\\u102C])([\\u1000\\u1004\\u1005\\u100A\\u1010\\u1014\\u1015\\u1019\\u101A])\\u1031\\u103A"),
                "$1\u1031$2$3\u103A",
            )
    }

    private fun isCleanConsonantPlusE(syllable: String): Boolean {
        if (syllable.length < 2 || !isConsonant(syllable[0]) || syllable.last() != E_VOWEL) {
            return false
        }
        var idx = 1
        while (idx + 1 < syllable.length && syllable[idx] == VIRAMA && isStackConsonant(syllable[idx + 1])) {
            idx += 2
        }
        for (i in idx until syllable.length - 1) {
            if (!isMedial(syllable[i])) return false
        }
        return true
    }

    private fun extractCurrentSyllable(beforeCursor: String): String {
        val m = TRAILING_SYLLABLE_RE.find(beforeCursor)
        return m?.value ?: ""
    }

    /**
     * Canonical Myanmar Unicode UTN #11 order inside a syllable (supports Kinzi + multi-level stacks + mark dedup).
     */
    fun normalizeSyllable(syllable: String): String {
        if (syllable.length <= 1) return syllable

        var prefix = ""
        var body = syllable
        if (body.startsWith(KINZI_SEQ) && body.length > 3) {
            prefix = KINZI_SEQ
            body = body.substring(3)
        }
        if (body.isEmpty() || !isConsonant(body[0])) return syllable

        val baseParts = StringBuilder().append(body[0])
        val marksRaw = ArrayList<Char>(8)
        var i = 1
        while (i < body.length) {
            val ch = body[i]
            if (ch == VIRAMA && i + 1 < body.length && isStackConsonant(body[i + 1])) {
                baseParts.append(VIRAMA).append(body[i + 1])
                i += 2
                continue
            }
            if (markOrder(ch) >= 90) {
                return syllable
            }
            if (ch !in marksRaw) {
                marksRaw.add(ch)
            }
            i++
        }

        if (marksRaw.isEmpty()) return "$prefix$baseParts"
        val sorted = marksRaw.sortedBy { markOrder(it) }.joinToString("")
        return "$prefix$baseParts$sorted"
    }

    private fun markOrder(ch: Char): Int = when (ch) {
        MEDIAL_YA -> 10
        MEDIAL_RA -> 11
        MEDIAL_WA -> 12
        MEDIAL_HA -> 13
        E_VOWEL -> 20
        '\u102D', '\u102E', '\u1032' -> 30 // ိ ီ ဲ
        '\u102F', '\u1030' -> 35 // ု ူ
        '\u102B', '\u102C' -> 40 // ါ ာ
        '\u1036' -> 50 // ံ
        ASAT -> 60 // ်
        '\u1037' -> 70 // ့
        '\u1038' -> 80 // း
        else -> 99
    }

    /**
     * Deletes 1 logical character (or full surrogate pair / variation selector for emojis),
     * while peeling 1 combining mark on Myanmar syllables cleanly.
     */
    fun deleteCountForBackspace(beforeCursor: String): Int {
        if (beforeCursor.isEmpty()) return 1
        val last = beforeCursor.last()
        if (Character.isLowSurrogate(last) && beforeCursor.length >= 2) {
            return 2
        }
        return 1
    }
}
