package com.nekofolio.keyboard.engine

/**
 * Smart Myanmar Unicode Reordering Engine for Neko Keyboard Android.
 *
 * Supports BOTH:
 * 1) Standard Logical Myanmar Unicode typing:
 *      အ + ေ + ာ + င + ်  =>  အောင်
 *      မ + ြ + င + ်       =>  မြင်
 * 2) Visual-Order / Handwriting typing (auto-reorders cleanly into valid Unicode!):
 *      ေ + အ + ာ + င + ်  =>  အောင်
 *      ြ + မ + င + ်       =>  မြင်
 *      ေ + ြ + မ           =>  မြေ
 *      ြ + ေ + မ           =>  မြေ
 */
object MyanmarReorderEngine {

    private const val E_VOWEL = '\u1031' // ေ
    private const val MEDIAL_YA = '\u103B' // ျ
    private const val MEDIAL_RA = '\u103C' // ြ
    private const val MEDIAL_WA = '\u103D' // ွ
    private const val MEDIAL_HA = '\u103E' // ှ
    private const val VIRAMA = '\u1039' // ္
    private const val ASAT = '\u103A' // ်
    private const val KINZI_NGA = '\u1004' // င

    fun isConsonant(ch: Char): Boolean {
        val cp = ch.code
        return (cp in 0x1000..0x1021) || cp == 0x103F || (cp in 0x1050..0x1055)
    }

    fun isMedial(ch: Char): Boolean = ch == MEDIAL_YA || ch == MEDIAL_RA || ch == MEDIAL_WA || ch == MEDIAL_HA

    fun isCombiningMark(ch: Char): Boolean {
        val cp = ch.code
        return (cp in 0x102B..0x103E) || cp == 0x1056 || cp == 0x1057
    }

    data class CommitEdit(
        val deleteBeforeCursor: Int,
        val textToCommit: String,
    )

    /**
     * Given the text immediately before the cursor (up to ~12 chars) and the newly typed string,
     * computes how many chars before the cursor to replace so visual-order typing becomes
     * canonical Myanmar Unicode automatically.
     */
    fun computeEdit(beforeCursor: String, incoming: String, smartReorder: Boolean): CommitEdit {
        if (!smartReorder || incoming.isEmpty() || beforeCursor.isEmpty()) {
            return CommitEdit(0, incoming)
        }

        // Only reorder single-character Myanmar inputs (multi-char suggestions/alts commit directly)
        if (incoming.length == 1) {
            val ch = incoming[0]

            // Case 1: Consonant typed right after leading visual ေ, ြ, ေြ, or ြေ!
            if (isConsonant(ch)) {
                val len = beforeCursor.length
                val last1 = beforeCursor[len - 1]
                val last2 = if (len >= 2) beforeCursor[len - 2] else '\u0000'
                val prevBeforeLast1 = if (len >= 2) beforeCursor[len - 2] else '\u0000'
                val prevBeforeLast2 = if (len >= 3) beforeCursor[len - 3] else '\u0000'

                // Avoid moving ေ/ြ if they already validly belong to a preceding consonant (unless standalone/after whitespace/punctuation)
                val last2StartsCluster = !isConsonant(prevBeforeLast2) && !isMedial(prevBeforeLast2) && prevBeforeLast2 != VIRAMA
                val last1StartsCluster = !isConsonant(prevBeforeLast1) && !isMedial(prevBeforeLast1) && prevBeforeLast1 != VIRAMA

                // ေ + ြ + C  OR  ြ + ေ + C  =>  C + ြ + ေ  (e.g., ေ + ြ + မ => မြေ)
                if (len >= 2 && last2StartsCluster &&
                    ((last2 == E_VOWEL && last1 == MEDIAL_RA) || (last2 == MEDIAL_RA && last1 == E_VOWEL))
                ) {
                    return CommitEdit(2, "$ch$MEDIAL_RA$E_VOWEL")
                }

                // Standalone ေ + C => C + ေ  (e.g., ေ + အ => အေ, then + ာ + င + ် => အောင်!)
                if (last1 == E_VOWEL && last1StartsCluster) {
                    return CommitEdit(1, "$ch$E_VOWEL")
                }

                // Standalone ြ + C => C + ြ  (e.g., ြ + မ => မြ, then + င + ် => မြင်!)
                if (last1 == MEDIAL_RA && last1StartsCluster) {
                    return CommitEdit(1, "$ch$MEDIAL_RA")
                }
            }

            // Case 2: Medial (ျ/ြ/ွ/ှ) typed AFTER ေ (e.g., ကေ + ြ -> ကြေ, မေ + ွ -> မွေ)
            if (isMedial(ch) && beforeCursor.endsWith(E_VOWEL)) {
                val tail = extractCurrentSyllable(beforeCursor)
                if (tail.isNotEmpty()) {
                    val reordered = normalizeSyllable(tail + ch)
                    if (reordered != tail + ch) {
                        return CommitEdit(tail.length, reordered)
                    }
                }
            }

            // Case 3: Canonical vowel/tone/medial ordering within the active Myanmar syllable
            if (isCombiningMark(ch)) {
                val tail = extractCurrentSyllable(beforeCursor)
                if (tail.isNotEmpty() && isConsonant(tail[0])) {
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

    private fun extractCurrentSyllable(beforeCursor: String): String {
        var i = beforeCursor.length - 1
        while (i >= 0 && isCombiningMark(beforeCursor[i])) {
            i--
        }
        if (i >= 0 && isConsonant(beforeCursor[i])) {
            // Check for stacked subscript consonant (C1 + ္ + C2)
            if (i >= 2 && beforeCursor[i - 1] == VIRAMA && isConsonant(beforeCursor[i - 2])) {
                i -= 2
            }
            return beforeCursor.substring(i)
        }
        return ""
    }

    /**
     * Canonical Myanmar Unicode UTN11 order inside a syllable after its base consonant:
     * 1. Base consonant (+ optional stacked ္ + C)
     * 2. Medials: ျ (103B) / ြ (103C) -> ွ (103D) -> ှ (103E)
     * 3. ေ (1031)
     * 4. Upper/Lower vowels: ိ/ီ/ဲ (102D,102E,1032) -> ု/ူ (102F,1030)
     * 5. Tall/short AA: ါ/ာ (102B,102C)
     * 6. Anusvara ံ (1036)
     * 7. Asat ် (103A) — only if right after consonant+vowel (like ော်)
     * 8. Tone marks: ့ (1037) -> း (1038)
     */
    fun normalizeSyllable(syllable: String): String {
        if (syllable.length < 2 || !isConsonant(syllable[0])) return syllable

        var idx = 1
        val base = StringBuilder().append(syllable[0])
        if (idx + 1 < syllable.length && syllable[idx] == VIRAMA && isConsonant(syllable[idx + 1])) {
            base.append(syllable[idx]).append(syllable[idx + 1])
            idx += 2
        }

        val marks = syllable.substring(idx)
        if (marks.length <= 1) return syllable

        // If kinzi (င + ် + ္) or already contains virama after base, leave untouched
        if (marks.contains(VIRAMA) || (syllable[0] == KINZI_NGA && marks.contains(ASAT))) {
            return syllable
        }

        val sorted = marks.toList().sortedBy { markOrder(it) }.joinToString("")
        return base.append(sorted).toString()
    }

    private fun markOrder(ch: Char): Int = when (ch) {
        MEDIAL_YA, MEDIAL_RA -> 10
        MEDIAL_WA -> 11
        MEDIAL_HA -> 12
        E_VOWEL -> 20
        '\u102D', '\u102E', '\u1032' -> 30 // ိ ီ ဲ
        '\u102F', '\u1030' -> 35 // ု ူ
        '\u102B', '\u102C' -> 40 // ါ ာ
        '\u1036' -> 50 // ံ
        ASAT -> 60 // ်
        '\u1037' -> 70 // ့
        '\u1038' -> 80 // း
        else -> 90
    }

    /**
     * Deletes 1 logical character (handling UTF-16 surrogate pairs for emojis like 🎀🌸💖 cleanly!).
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
