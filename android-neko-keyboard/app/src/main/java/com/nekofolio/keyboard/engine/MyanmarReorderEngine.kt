package com.nekofolio.keyboard.engine

/**
 * Smart Myanmar Unicode Reordering Engine for Neko Keyboard Android v1.2.0.
 *
 * Supports BOTH:
 * 1) Standard Logical Myanmar Unicode typing:
 *      အ + ေ + ာ + င + ်  =>  အောင်
 *      ပ + ေ + ါ            =>  ပေါ
 *      မ + ြ + င + ်       =>  မြင်
 * 2) Visual-Order / Handwriting / Zawgyi-style typing (auto-reorders cleanly into valid Unicode!):
 *      ပ + ါ + ေ + စ       =>  ပါစေ  (NEVER corrupted into ပေါစ!)
 *      လ + ာ + ြ + ပ + ီ   =>  လာပြီ (NEVER corrupted into လြာပီ!)
 *      ပ + ါ + ေ + ြ + ပ + ာ => ပါပြော
 *      န + ေ + ြ + ပ + ီ   =>  နေပြီ
 *      ေ + အ + ာ + င + ်  =>  အောင်
 *      ြ + မ + င + ်       =>  မြင်
 *      ေ + ရ + ွ + ှ       =>  ရွှေ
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

    private fun isPostConsonantMedial(ch: Char): Boolean =
        ch == MEDIAL_YA || ch == MEDIAL_WA || ch == MEDIAL_HA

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
     * computes how many chars before the cursor to replace so BOTH visual-order and logical typing
     * produce canonical Myanmar Unicode automatically.
     */
    fun computeEdit(beforeCursor: String, incoming: String, smartReorder: Boolean): CommitEdit {
        if (!smartReorder || incoming.isEmpty() || beforeCursor.isEmpty()) {
            return CommitEdit(0, incoming)
        }

        // Only reorder single-character Myanmar inputs (multi-char suggestions/alts commit directly)
        if (incoming.length == 1) {
            val ch = incoming[0]

            // SIL Myanmar3 Canonical Ligatures (sil_myanmar_my3.kmn lines 123-124):
            // 1) သြော + ် -> ဪ (\u102A)
            if (ch == ASAT && beforeCursor.endsWith("\u101E\u103C\u1031\u102C")) {
                return CommitEdit(4, "\u102A")
            }
            // 2) ဥ + ီ -> ဦ (\u1026)
            if (ch == '\u102E' && beforeCursor.endsWith("\u1025")) {
                return CommitEdit(1, "\u1026")
            }

            // Case 1: Consonant typed right after leading visual ေ, ြ, ေြ, or ြေ!
            // Example: ပါ + ေ + စ => ပါစေ, လာ + ြ + ပ + ီ => လာပြီ, ပါ + ေ + ြ + ပ + ာ => ပါပြော
            if (isConsonant(ch)) {
                val len = beforeCursor.length
                val last1 = beforeCursor[len - 1]
                val last2 = if (len >= 2) beforeCursor[len - 2] else '\u0000'
                val prevBeforeLast1 = if (len >= 2) beforeCursor[len - 2] else '\u0000'
                val prevBeforeLast2 = if (len >= 3) beforeCursor[len - 3] else '\u0000'

                // A leading visual ေ/ြ starts a new syllable whenever it is NOT immediately
                // attached to a preceding consonant, medial, or virama (e.g. start of line,
                // after space, or after a completed syllable ending in ါ/ာ/ိ/ီ/ု/ူ/ဲ/ံ/့/း/်/ေ!).
                val last2StartsCluster = !isConsonant(prevBeforeLast2) && !isMedial(prevBeforeLast2) && prevBeforeLast2 != VIRAMA
                val last1StartsCluster = !isConsonant(prevBeforeLast1) && !isMedial(prevBeforeLast1) && prevBeforeLast1 != VIRAMA

                // ေ + ြ + C  OR  ြ + ေ + C  =>  C + ြ + ေ  (e.g., ေ+ြ+မ => မြေ, ပါ+ေ+ြ+ပ+ာ => ပါပြော)
                if (len >= 2 && last2StartsCluster &&
                    ((last2 == E_VOWEL && last1 == MEDIAL_RA) || (last2 == MEDIAL_RA && last1 == E_VOWEL))
                ) {
                    return CommitEdit(2, "$ch$MEDIAL_RA$E_VOWEL")
                }

                // Standalone ေ + C => C + ေ  (e.g., ပါ+ေ+စ => ပါစေ, ေ+အ+ာ+င+် => အောင်!)
                if (last1 == E_VOWEL && last1StartsCluster) {
                    return CommitEdit(1, "$ch$E_VOWEL")
                }

                // Standalone ြ + C => C + ြ  (e.g., လာ+ြ+ပ+ီ => လာပြီ, နေ+ြ+ပ+ီ => နေပြီ!)
                if (last1 == MEDIAL_RA && last1StartsCluster) {
                    return CommitEdit(1, "$ch$MEDIAL_RA")
                }
            }

            // IMPORTANT: Leading visual marks ေ (1031) and ြ (103C) MUST NEVER be pulled backward
            // into a preceding syllable's vowels/tones/asat!
            // Example: ပါ + ေ MUST remain ပါေ (waiting for စ -> ပါစေ), NEVER พေါ!
            // Example: လာ + ြ MUST remain လာြ (waiting for ပ -> လာပြ), NEVER လြာ!
            if (ch == E_VOWEL || ch == MEDIAL_RA) {
                return CommitEdit(0, incoming)
            }

            // Case 2: Post-consonant medial (ျ/ွ/ှ) typed AFTER clean C (+ medial)* + ေ
            // Example: ေ + ခ + ျ + ာ => ချော, ေ + ရ + ွ + ှ => ရွှေ, မ + ေ + ွ + း => မွေး
            if (isPostConsonantMedial(ch) && beforeCursor.endsWith(E_VOWEL)) {
                val tail = extractCurrentSyllable(beforeCursor)
                if (isCleanConsonantPlusE(tail)) {
                    val reordered = normalizeSyllable(tail + ch)
                    if (reordered != tail + ch) {
                        return CommitEdit(tail.length, reordered)
                    }
                }
            }

            // Case 3: Canonical vowel/tone/medial ordering within the active Myanmar syllable
            // (Only for non-pre-base combining marks: ျ ွ ှ ိ ီ ု ူ ဲ ာ ါ ံ ် ့ း)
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

    /**
     * Returns true iff [syllable] is strictly `C (+ ္C)? + medial* + ေ`
     * with NO intervening vowels, tones, or asat before `ေ`.
     */
    private fun isCleanConsonantPlusE(syllable: String): Boolean {
        if (syllable.length < 2 || !isConsonant(syllable[0]) || syllable.last() != E_VOWEL) {
            return false
        }
        var idx = 1
        if (idx + 1 < syllable.length && syllable[idx] == VIRAMA && isConsonant(syllable[idx + 1])) {
            idx += 2
        }
        for (i in idx until syllable.length - 1) {
            if (!isMedial(syllable[i])) return false
        }
        return true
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
     * 7. Asat ် (103A)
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
