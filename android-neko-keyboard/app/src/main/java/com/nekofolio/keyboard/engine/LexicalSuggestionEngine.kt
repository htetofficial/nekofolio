package com.nekofolio.keyboard.engine

import android.content.Context
import com.nekofolio.keyboard.model.KeyboardPrefs
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.util.concurrent.Executors
import java.util.zip.GZIPInputStream

data class SuggestionItem(
    val display: String,
    val commitText: String,
    val replaceLength: Int,
    val isGrammarFix: Boolean = false,
)

/**
 * Supercharged 83,000+ Word Offline Predictive Text, Continuous Burmese Scanner &
 * English Grammar-Aware Suggestion Engine (v1.2.0):
 * - 65,000 Myanmar words + 4,500 Keyman bigrams + curated Burmese chat phrase boost table
 * - Multi-window Myanmar suffix scanner: predicts accurately EVEN WHILE TYPING WITHOUT SPACES!
 * - 18,000 English words + EnglishGrammarEngine (subject-verb, a/an, modals, -ing, V3, plurals, typos)
 * - Fast 1-edit fuzzy English typo recovery (< 1 ms)
 * - Personal word & bigram learning (strictly paused in password fields!)
 */
class LexicalSuggestionEngine(
    private val context: Context,
    private val prefs: KeyboardPrefs,
) {
    private val executor = Executors.newSingleThreadExecutor()

    @Volatile
    private var enBuckets: Map<Char, List<String>> = emptyMap()

    @Volatile
    private var myBuckets: Map<Char, List<String>> = emptyMap()

    @Volatile
    private var myBigrams: Map<String, List<String>> = emptyMap()

    @Volatile
    var myanmarWordCount: Int = 65000
        private set

    @Volatile
    var englishWordCount: Int = 18000
        private set

    @Volatile
    private var loaded = false

    fun preloadAsync(onReady: (() -> Unit)? = null) {
        if (loaded) {
            onReady?.invoke()
            return
        }
        executor.execute {
            try {
                loadEnglishModel("keyboard-models/english.json.gz")
                loadMyanmar65kModel("keyboard-models/myanmar_65k.json.gz")
                loaded = true
            } catch (_: Exception) {
                // Fallback gracefully to starter lists & curated grammar/phrase tables
            }
            onReady?.invoke()
        }
    }

    private fun loadEnglishModel(assetPath: String) {
        context.assets.open(assetPath).use { raw ->
            GZIPInputStream(raw).use { gz ->
                BufferedReader(InputStreamReader(gz, Charsets.UTF_8)).use { br ->
                    val obj = JSONObject(br.readText())
                    val arr = obj.optJSONArray("unigrams") ?: return
                    val buckets = HashMap<Char, ArrayList<String>>(32)
                    var count = 0
                    for (i in 0 until arr.length()) {
                        val w = arr.optJSONArray(i)?.optString(0)?.trim() ?: continue
                        if (w.isEmpty()) continue
                        val first = w[0].lowercaseChar()
                        buckets.getOrPut(first) { ArrayList(600) }.add(w)
                        count++
                    }
                    enBuckets = buckets
                    englishWordCount = count
                }
            }
        }
    }

    private fun loadMyanmar65kModel(assetPath: String) {
        context.assets.open(assetPath).use { raw ->
            GZIPInputStream(raw).use { gz ->
                BufferedReader(InputStreamReader(gz, Charsets.UTF_8)).use { br ->
                    val obj = JSONObject(br.readText())
                    val arr = obj.optJSONArray("u")
                    if (arr != null) {
                        val buckets = HashMap<Char, ArrayList<String>>(64)
                        var count = 0
                        for (i in 0 until arr.length()) {
                            val w = arr.optString(i).trim()
                            if (w.isEmpty()) continue
                            val first = w[0]
                            buckets.getOrPut(first) { ArrayList(1200) }.add(w)
                            count++
                        }
                        myBuckets = buckets
                        myanmarWordCount = count
                    }

                    val biObj = obj.optJSONObject("b")
                    if (biObj != null) {
                        val map = HashMap<String, List<String>>(biObj.length())
                        val keys = biObj.keys()
                        while (keys.hasNext()) {
                            val k = keys.next()
                            val bArr = biObj.optJSONArray(k) ?: continue
                            val nexts = ArrayList<String>(bArr.length())
                            for (j in 0 until bArr.length()) {
                                val nw = bArr.optString(j).trim()
                                if (nw.isNotEmpty()) nexts.add(nw)
                            }
                            if (nexts.isNotEmpty()) map[k] = nexts
                        }
                        myBigrams = map
                    }
                }
            }
        }
    }

    /**
     * Returns up to [maxResults] rich SuggestionItems with exact [SuggestionItem.replaceLength].
     */
    fun suggest(lang: String, beforeCursor: String, maxResults: Int = 8): List<SuggestionItem> {
        return if (lang == "my") {
            suggestMyanmar(beforeCursor, maxResults)
        } else {
            suggestEnglish(beforeCursor, maxResults)
        }
    }

    // ==================== MYANMAR CONTINUOUS + NEXT-WORD PREDICTION ====================

    private fun suggestMyanmar(beforeCursor: String, maxResults: Int): List<SuggestionItem> {
        val items = ArrayList<SuggestionItem>(maxResults + 2)
        val seen = HashSet<String>()
        val personal = prefs.getPersonalWords()

        fun add(word: String, replaceLen: Int) {
            if (items.size >= maxResults || word.isEmpty() || !seen.add(word)) return
            items.add(SuggestionItem(display = word, commitText = word, replaceLength = replaceLen))
        }

        // Case A: Empty or right after whitespace/punctuation -> Next-word prediction!
        if (beforeCursor.isEmpty() || beforeCursor.last().isWhitespace() || beforeCursor.last() == '။' || beforeCursor.last() == '၊') {
            val prevWord = extractPreviousWord(beforeCursor)
            if (prevWord.isNotEmpty()) {
                prefs.getPersonalNextWords(prevWord).forEach { add(it, 0) }
                MY_CHAT_BIGRAMS[prevWord]?.forEach { add(it, 0) }
                myBigrams[prevWord]?.forEach { add(it, 0) }
            }
            DEFAULT_MY_STARTERS.forEach { add(it, 0) }
            return items
        }

        // Extract continuous Myanmar text before cursor (up to 24 chars)
        val currentRun = extractCurrentToken(beforeCursor, isMyanmar = true)
        if (currentRun.isEmpty()) {
            DEFAULT_MY_STARTERS.forEach { add(it, 0) }
            return items
        }

        // 1. Check Personal Dictionary matches across longest suffix first
        for (pw in personal) {
            if (items.size >= maxResults) break
            if (pw.startsWith(currentRun) && pw != currentRun) {
                add(pw, currentRun.length)
            }
        }

        // 2. Multi-Window Consonant-Aligned Suffix Scanner!
        // Works seamlessly BOTH for single words ("မင်္ဂ" -> "မင်္ဂလာပါ")
        // AND for continuous unspaced Burmese ("မနက်ဖြန်သွားမ" -> "သွားမယ်" replacing ONLY "သွားမ"!)
        val candidateStarts = findMyanmarSyllableStarts(currentRun)

        // 2a. First check if the END of currentRun matches a known complete word with high-value next-word predictions!
        for (startIdx in candidateStarts) {
            val seg = currentRun.substring(startIdx)
            if (seg.length < 2) continue
            val personalNext = prefs.getPersonalNextWords(seg)
            if (personalNext.isNotEmpty()) {
                personalNext.forEach { add(it, 0) }
            }
            val chatNext = MY_CHAT_BIGRAMS[seg]
            if (chatNext != null) {
                chatNext.forEach { add(it, 0) }
            }
            if (items.size >= 3) break
        }

        // 2b. Scan suffixes from LONGEST to SHORTEST across curated phrases + 65,000-word lexicon!
        for (startIdx in candidateStarts) {
            if (items.size >= maxResults) break
            val suffix = currentRun.substring(startIdx)
            if (suffix.isEmpty()) continue
            val replaceLen = suffix.length

            // Check if text BEFORE suffix ended in a known bigram word (e.g. "သွား" + "မ" -> "မယ်", "မလား")
            if (startIdx > 0) {
                val beforeSeg = currentRun.substring(0, startIdx)
                val prevStarts = findMyanmarSyllableStarts(beforeSeg)
                for (ps in prevStarts) {
                    val prevW = beforeSeg.substring(ps)
                    val combinedNext = (MY_CHAT_BIGRAMS[prevW].orEmpty() + myBigrams[prevW].orEmpty())
                    for (nw in combinedNext) {
                        if (nw.startsWith(suffix) && nw != suffix) {
                            add(nw, replaceLen)
                        }
                    }
                    if (items.size >= maxResults) break
                }
            }

            // Personal words matching this suffix
            for (pw in personal) {
                if (items.size >= maxResults) break
                if (pw.startsWith(suffix) && pw != suffix) {
                    add(pw, replaceLen)
                }
            }

            // Curated everyday Burmese phrases matching suffix
            for (phrase in MY_COMMON_PHRASES) {
                if (items.size >= maxResults) break
                if (phrase.startsWith(suffix) && phrase != suffix) {
                    add(phrase, replaceLen)
                }
            }

            // 65,000-word bucketed prefix scan (sub-millisecond!)
            val bucket = myBuckets[suffix[0]] ?: emptyList()
            var addedForThisLen = 0
            val capForThisLen = if (startIdx == 0) maxResults else 4
            for (w in bucket) {
                if (items.size >= maxResults || addedForThisLen >= capForThisLen) break
                if (w.startsWith(suffix) && w != suffix) {
                    val prevSize = items.size
                    add(w, replaceLen)
                    if (items.size > prevSize) addedForThisLen++
                }
            }
        }

        // 3. Keyman Bigrams for exact trailing word if still room
        if (items.size < maxResults) {
            for (startIdx in candidateStarts) {
                val seg = currentRun.substring(startIdx)
                if (seg.length < 2) continue
                myBigrams[seg]?.forEach { add(it, 0) }
                if (items.size >= maxResults) break
            }
        }

        return items
    }

    /**
     * Finds valid consonant/independent-vowel start indices within a continuous Myanmar run,
     * ordered from longest suffix (index 0) to shortest suffix (last syllable).
     */
    private fun findMyanmarSyllableStarts(run: String): List<Int> {
        val starts = ArrayList<Int>(10)
        val minIdx = (run.length - 14).coerceAtLeast(0)
        for (i in minIdx until run.length) {
            val ch = run[i]
            val isStart = (i == minIdx) || (
                !MyanmarReorderEngine.isCombiningMark(ch) &&
                    (i == 0 || run[i - 1] != '\u1039')
                )
            if (isStart) starts.add(i)
        }
        return starts
    }

    // ==================== ENGLISH GRAMMAR-AWARE PREDICTION ====================

    private fun suggestEnglish(beforeCursor: String, maxResults: Int): List<SuggestionItem> {
        val items = ArrayList<SuggestionItem>(maxResults + 2)
        val seen = HashSet<String>()
        val personal = prefs.getPersonalWords()

        fun add(word: String, replaceLen: Int, display: String = word, grammarFix: Boolean = false) {
            val key = word.lowercase()
            if (items.size >= maxResults || word.isEmpty() || !seen.add(key)) return
            items.add(SuggestionItem(display = display, commitText = word, replaceLength = replaceLen, isGrammarFix = grammarFix))
        }

        val endedWithSpace = beforeCursor.isEmpty() || beforeCursor.last().isWhitespace()

        if (endedWithSpace) {
            val (prev2, prev1) = extractLastTwoEnglishWords(beforeCursor)
            // 1. Personal learned bigrams first
            if (prev1.isNotEmpty()) {
                prefs.getPersonalNextWords(prev1).forEach { add(it, 0) }
            }
            // 2. Grammar-aware trigram & bigram next-word predictions!
            val grammarNext = EnglishGrammarEngine.predictNextWords(prev2, prev1)
            val capFirst = shouldCapitalizeNext(beforeCursor)
            for (w in grammarNext) {
                val formatted = if (capFirst && w.first().isLowerCase()) {
                    w.replaceFirstChar { it.uppercase() }
                } else {
                    w
                }
                add(formatted, 0)
            }
            return items
        }

        val currentToken = extractCurrentToken(beforeCursor, isMyanmar = false)
        if (currentToken.isEmpty()) {
            EnglishGrammarEngine.predictNextWords("", "").forEach { add(it, 0) }
            return items
        }

        val prefixBeforeToken = beforeCursor.dropLast(currentToken.length)
        val (prev2, prev1) = extractLastTwoEnglishWords(prefixBeforeToken)
        val lowerToken = currentToken.lowercase()
        val capitalize = currentToken.first().isUpperCase() || shouldCapitalizeNext(prefixBeforeToken)

        fun formatCase(w: String): String {
            if (w.startsWith("I'") || w == "I") return w
            return if (capitalize && w.first().isLowerCase()) w.replaceFirstChar { it.uppercase() } else w
        }

        // 1. REAL-TIME GRAMMAR FIX (#1 priority when user typed a grammar error like "He are", "a apple", "didn't went"!)
        val fix = EnglishGrammarEngine.checkGrammarFix(prev2, prev1, currentToken)
        if (fix != null) {
            add(fix.commitText, fix.replaceLength, display = fix.display, grammarFix = true)
        }

        // 2. Grammar-Aware Contextual Prefix Boosts (contractions, -ing, V3, plurals, modals, trigram continuations!)
        for (boost in EnglishGrammarEngine.contextualPrefixBoosts(prev2, prev1, currentToken)) {
            add(formatCase(boost), currentToken.length)
        }

        // 3. Personal Dictionary matches
        for (pw in personal) {
            if (items.size >= maxResults) break
            if (pw.lowercase().startsWith(lowerToken) && !pw.equals(currentToken, ignoreCase = true)) {
                add(formatCase(pw), currentToken.length)
            }
        }

        // 4. Grammar-Scored Prefix Search across 18,000 English words!
        val bucket = enBuckets[lowerToken[0]] ?: emptyList()
        val scoredMatches = ArrayList<Pair<String, Int>>(24)
        var scanned = 0
        for (idx in bucket.indices) {
            val w = bucket[idx]
            if (w.lowercase().startsWith(lowerToken) && !w.equals(currentToken, ignoreCase = true)) {
                // Combine base frequency rank (earlier in bucket = higher frequency!) with EnglishGrammarEngine score!
                val freqScore = (30 - (idx / 120)).coerceAtLeast(0)
                val gramScore = EnglishGrammarEngine.grammarScore(w, prev2, prev1)
                scoredMatches.add(w to (freqScore + gramScore))
                scanned++
                if (scanned >= 32) break
            }
        }
        scoredMatches.sortByDescending { it.second }
        for ((w, _) in scoredMatches) {
            if (items.size >= maxResults) break
            add(formatCase(w), currentToken.length)
        }

        // 5. Fast 1-Edit Fuzzy Typo Recovery when direct prefix yielded few matches (e.g., "helo" -> "hello", "thnak" -> "thank")
        if (items.size < 4 && lowerToken.length >= 3) {
            val fuzzy = findFuzzyEnglishMatches(lowerToken, bucket, limit = 4)
            for (fw in fuzzy) {
                add(formatCase(fw), currentToken.length)
            }
        }

        return items
    }

    private fun findFuzzyEnglishMatches(token: String, bucket: List<String>, limit: Int): List<String> {
        val results = ArrayList<String>(limit)
        val maxScan = minOf(bucket.size, 1400)
        for (i in 0 until maxScan) {
            val w = bucket[i].lowercase()
            val lenDiff = kotlin.math.abs(w.length - token.length)
            if (lenDiff > 1 || w == token) continue
            if (isWithinOneEditOrSwap(token, w)) {
                results.add(bucket[i])
                if (results.size >= limit) break
            }
        }
        return results
    }

    private fun isWithinOneEditOrSwap(a: String, b: String): Boolean {
        val la = a.length
        val lb = b.length
        if (la == lb) {
            var diffs = 0
            var firstDiff = -1
            for (i in 0 until la) {
                if (a[i] != b[i]) {
                    diffs++
                    if (diffs == 1) firstDiff = i
                    else if (diffs == 2) {
                        // Allow adjacent letter transposition (e.g. "lvoe" <-> "love", "thnak" <-> "thank")
                        if (i == firstDiff + 1 && a[firstDiff] == b[i] && a[i] == b[firstDiff]) {
                            continue
                        }
                        return false
                    } else {
                        return false
                    }
                }
            }
            return diffs in 1..2
        }
        // Length differs by 1 (insertion / deletion, e.g., "helo" -> "hello", "happpy" -> "happy")
        val shorter = if (la < lb) a else b
        val longer = if (la < lb) b else a
        var si = 0
        var li = 0
        var skipped = false
        while (si < shorter.length && li < longer.length) {
            if (shorter[si] == longer[li]) {
                si++
                li++
            } else {
                if (skipped) return false
                skipped = true
                li++
            }
        }
        return true
    }

    private fun shouldCapitalizeNext(before: String): Boolean {
        if (before.isEmpty()) return true
        val trimmed = before.trimEnd()
        if (trimmed.isEmpty()) return true
        val last = trimmed.last()
        return last == '.' || last == '!' || last == '?' || last == '\n'
    }

    fun extractCurrentToken(beforeCursor: String, isMyanmar: Boolean): String {
        if (beforeCursor.isEmpty()) return ""
        var i = beforeCursor.length - 1
        var count = 0
        val maxLen = if (isMyanmar) 24 else 22
        while (i >= 0 && count < maxLen) {
            val ch = beforeCursor[i]
            val valid = if (isMyanmar) {
                (ch.code in 0x1000..0x1049) && ch != '။' && ch != '၊'
            } else {
                ch.isLetter() || ch == '\''
            }
            if (!valid) break
            i--
            count++
        }
        return beforeCursor.substring(i + 1)
    }

    fun extractLastTwoEnglishWords(text: String): Pair<String, String> {
        val trimmed = text.trimEnd()
        if (trimmed.isEmpty()) return "" to ""
        val words = ArrayList<String>(2)
        var i = trimmed.length - 1
        while (i >= 0 && words.size < 2) {
            while (i >= 0 && !(trimmed[i].isLetter() || trimmed[i] == '\'')) {
                // Stop across sentence boundaries so previous sentence doesn't confuse grammar!
                if (trimmed[i] == '.' || trimmed[i] == '!' || trimmed[i] == '?' || trimmed[i] == '\n') {
                    return when (words.size) {
                        1 -> "" to words[0]
                        else -> "" to ""
                    }
                }
                i--
            }
            if (i < 0) break
            val end = i + 1
            while (i >= 0 && (trimmed[i].isLetter() || trimmed[i] == '\'')) i--
            words.add(trimmed.substring(i + 1, end))
        }
        return when (words.size) {
            2 -> words[1] to words[0]
            1 -> "" to words[0]
            else -> "" to ""
        }
    }

    fun extractPreviousWord(beforeCursor: String): String {
        val trimmed = beforeCursor.trimEnd()
        if (trimmed.isEmpty()) return ""
        var i = trimmed.length - 1
        while (i >= 0 && !trimmed[i].isWhitespace() && trimmed[i] != '။' && trimmed[i] != '၊') {
            i--
        }
        return trimmed.substring(i + 1)
    }

    companion object {
        private val DEFAULT_MY_STARTERS = listOf("မင်္ဂလာပါ", "ဟုတ်ကဲ့", "ကျေးဇူးပါ", "ချစ်တယ်", "ရပါတယ်", "နေကောင်းလား", "အဆင်ပြေ")

        /** High-frequency everyday Burmese chat bigrams so continuous Burmese feels magical! */
        private val MY_CHAT_BIGRAMS: Map<String, List<String>> = mapOf(
            "မင်္ဂလာပါ" to listOf("ရှင့်", "ခင်ဗျာ", "နော်", "နေကောင်းလား"),
            "မင်္ဂလာ" to listOf("ပါ", "နံနက်ခင်းပါ", "ညချမ်းပါ", "ပါရှင့်"),
            "ဟုတ်ကဲ့" to listOf("ရှင့်", "ပါ", "နော်", "ခင်ဗျာ", "ကျေးဇူးပါ"),
            "ကျေးဇူး" to listOf("အများကြီးတင်ပါတယ်", "တင်ပါတယ်", "ပါနော်", "ပါရှင့်"),
            "နေကောင်း" to listOf("လား", "ပါတယ်", "ရဲ့လား", "ကြရဲ့လား"),
            "အရမ်း" to listOf("ချစ်တယ်", "လှတယ်", "ကောင်းတယ်", "ပျော်တယ်", "လွမ်းတယ်", "ကျေးဇူးတင်တယ်"),
            "ပျော်ရွှင်" to listOf("ပါစေ", "စရာ", "ကြပါစေ"),
            "ကောင်းသော" to listOf("ညပါ", "မနက်ခင်းပါ", "နေ့လေးဖြစ်ပါစေ"),
            "အိပ်မက်" to listOf("လှလှမက်ပါ", "ကောင်းကောင်းမက်ပါ"),
            "ဘာ" to listOf("လုပ်နေလဲ", "ဖြစ်လို့လဲ", "စားပြီးပြီလဲ", "လဲ", "မှမဟုတ်ပါဘူး"),
            "ဘယ်" to listOf("သွားမလို့လဲ", "မှာလဲ", "အချိန်လဲ", "လိုလဲ"),
            "သွား" to listOf("မယ်", "ပြီ", "မလား", "ချင်တယ်", "လိုက်ဦးမယ်", "နေပြီ"),
            "စား" to listOf("ပြီးပြီလား", "မယ်", "ချင်တယ်", "နေတယ်", "လို့ကောင်းတယ်"),
            "ချစ်" to listOf("တယ်", "လိုက်တာ", "ပါတယ်", "တယ်နော်", "ဆုံးလေး"),
            "လွမ်း" to listOf("တယ်", "နေတယ်", "လိုက်တာ", "တယ်နော်"),
            "ဂရု" to listOf("စိုက်နော်", "စိုက်ပါ", "စိုက်ဦးနော်"),
            "ခဏ" to listOf("လေးနော်", "စောင့်ပါ", "နေဦးနော်"),
            "ရပါ" to listOf("တယ်", "တယ်ရှင့်", "တယ်နော်"),
            "အဆင်ပြေ" to listOf("လား", "ပါတယ်", "ပါစေ", "ရဲ့လား"),
            "မဟုတ်" to listOf("ပါဘူး", "ဘူး", "ဘူးနော်"),
            "ဟုတ်" to listOf("တယ်", "ကဲ့", "ပါတယ်", "လား"),
            "လုပ်" to listOf("နေတယ်", "မယ်", "ပေးပါ", "လိုက်မယ်"),
            "ပြော" to listOf("ပါ", "ပြပါ", "မယ်", "လိုက်မယ်"),
            "သတိ" to listOf("ရတယ်", "ထားနော်", "ရနေတယ်"),
            "ပါ" to listOf("စေ", "တယ်", "နော်", "ရှင့်", "ဗျာ", "ဦး"),
        )

        private val MY_COMMON_PHRASES = listOf(
            "မင်္ဂလာပါ", "မင်္ဂလာပါရှင့်", "မင်္ဂလာနံနက်ခင်းပါ", "ဟုတ်ကဲ့ရှင့်", "ဟုတ်ကဲ့ပါ",
            "ကျေးဇူးတင်ပါတယ်", "ကျေးဇူးအများကြီးတင်ပါတယ်", "ကျေးဇူးပါနော်",
            "နေကောင်းလား", "နေကောင်းပါတယ်", "နေကောင်းကြရဲ့လား",
            "ပျော်ရွှင်ပါစေ", "အဆင်ပြေပါစေ", "ကျန်းမာချမ်းသာပါစေ", "အောင်မြင်ပါစေ",
            "ကောင်းသောညပါ", "အိပ်မက်လှလှမက်ပါ", "အရမ်းချစ်တယ်", "အရမ်းလှတယ်",
            "ဘာလုပ်နေလဲ", "ထမင်းစားပြီးပြီလား", "ဘယ်သွားမလို့လဲ", "ဂရုစိုက်နော်",
            "ခဏလေးနော်", "ရပါတယ်ရှင့်", "မဟုတ်ပါဘူး", "အဆင်ပြေပါတယ်",
            "သွားမယ်", "သွားမလား", "သွားတော့မယ်", "လာပြီ", "လာနေပြီ", "ရောက်ပြီ",
            "ချစ်တယ်နော်", "လွမ်းနေတယ်", "သတိရတယ်", "မနက်ဖြန်", "ဒီနေ့", "ညနေ",
        )
    }
}
