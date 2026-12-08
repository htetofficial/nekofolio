package com.nekofolio.keyboard.engine

import android.content.Context
import android.icu.text.BreakIterator
import android.util.JsonReader
import android.util.JsonToken
import com.nekofolio.keyboard.model.KeyboardPrefs
import com.nekofolio.keyboard.model.MyanmarLayoutType
import org.json.JSONObject
import java.util.Locale
import java.util.concurrent.Executors

data class SuggestionItem(
    val display: String,
    val commitText: String,
    val replaceLength: Int,
    val isGrammarFix: Boolean = false,
    val isAutoCorrect: Boolean = false,
    val joinWithSpace: Boolean = false,
)

/**
 * Supercharged 150,000+ Word Built-in Offline Dictionary, Predictive Text, Continuous Burmese Scanner,
 * Autocorrect & English Grammar-Aware Suggestion Engine:
 * - Bundled Ornagai (EN->MY), Open English WordNet (OEWN), Keyman myWord 65k + bigrams, Pali, Mon, Shan, Karen!
 * - Real-time Myanmar + English Typo Autocorrect (visual-order, confusables, edit-distance 1, contractions)
 * - Personal word & bigram learning (strictly paused in password fields!)
 */
class LexicalSuggestionEngine(
    private val context: Context,
    private val prefs: KeyboardPrefs,
    val offlineDict: OfflineDictionaryEngine = OfflineDictionaryEngine(context),
) {
    private val executor = Executors.newSingleThreadExecutor()

    @Volatile
    private var enBuckets: Map<Char, List<String>> = emptyMap()

    @Volatile
    private var enVocabSet: Set<String> = emptySet()

    @Volatile
    private var myBuckets: Map<Char, List<String>> = emptyMap()

    @Volatile
    private var myVocabSet: Set<String> = emptySet()

    @Volatile
    private var myBigrams: Map<String, List<String>> = emptyMap()

    @Volatile
    var myanmarWordCount: Int = 65000
        private set

    @Volatile
    var englishWordCount: Int = 18000
        private set

    @Volatile
    var dictionaryEntryCount: Int = 0
        private set

    @Volatile
    private var loaded = false

    private data class Context102kEntry(
        val pred: String,
        val weight: Int,
        val domIdx: Int,
        val joinSpace: Boolean,
    )

    @Volatile
    private var context102kDomains: List<String> = emptyList()

    @Volatile
    private var context102kMap: Map<String, List<Context102kEntry>> = emptyMap()

    @Volatile
    private var paliRomanWords: List<String> = emptyList()

    @Volatile
    private var paliMyanmarWords: List<String> = emptyList()

    fun preloadAsync(onReady: (() -> Unit)? = null) {
        if (loaded) {
            onReady?.invoke()
            return
        }
        executor.execute {
            try {
                PaliUniversalEngine.ensureUnicodeLoaded(context)
                EnglishGrammarEngine.ensureLoaded(context)
                loadEnglishModel("keyboard-models/english.json")
                loadMyanmar65kModel("keyboard-models/myanmar_65k.json")
                loadContext102kModel("keyboard-models/myanmar_context_102k.json.gz")
                mergeExtraJsonModel("dictionaries/myanmar3.json")
                loadPaliWords("dictionaries/pali-words.tsv")
                offlineDict.ensureLoaded()
                SellerAssistantEngine.ensureLoaded(context)
                mergeEnglishHeadwords(offlineDict.getAllEnglishHeadwords())
                dictionaryEntryCount = offlineDict.totalEntryCount
                loaded = true
            } catch (_: Exception) {
                // Fallback gracefully to starter lists & curated grammar/phrase tables
            }
            onReady?.invoke()
        }
    }

    private fun loadContext102kModel(assetPath: String) {
        try {
            val domains = ArrayList<String>(32)
            val map = HashMap<String, List<Context102kEntry>>(22000)
            AssetDataOpener.openReader(context, assetPath).use { br ->
                JsonReader(br).use { jr ->
                    jr.beginObject()
                    while (jr.hasNext()) {
                        when (jr.nextName()) {
                            "domains" -> {
                                jr.beginArray()
                                while (jr.hasNext()) domains.add(jr.nextString())
                                jr.endArray()
                            }
                            "records" -> {
                                jr.beginObject()
                                while (jr.hasNext()) {
                                    val ctxKey = jr.nextName()
                                    val list = ArrayList<Context102kEntry>(6)
                                    jr.beginArray()
                                    while (jr.hasNext()) {
                                        jr.beginArray()
                                        var pred = ""
                                        var w = 50
                                        var d = 0
                                        var jCode = 1
                                        if (jr.hasNext() && jr.peek() == JsonToken.STRING) pred = jr.nextString() else jr.skipValue()
                                        if (jr.hasNext() && jr.peek() == JsonToken.NUMBER) w = jr.nextInt() else if (jr.hasNext()) jr.skipValue()
                                        if (jr.hasNext() && jr.peek() == JsonToken.NUMBER) d = jr.nextInt() else if (jr.hasNext()) jr.skipValue()
                                        if (jr.hasNext() && jr.peek() == JsonToken.NUMBER) jCode = jr.nextInt() else if (jr.hasNext()) jr.skipValue()
                                        while (jr.hasNext()) jr.skipValue()
                                        jr.endArray()
                                        if (pred.isNotEmpty()) list.add(Context102kEntry(pred, w, d, joinSpace = (jCode == 1)))
                                    }
                                    jr.endArray()
                                    if (list.isNotEmpty()) map[ctxKey] = list
                                }
                                jr.endObject()
                            }
                            else -> jr.skipValue()
                        }
                    }
                    jr.endObject()
                }
            }
            context102kDomains = domains
            context102kMap = map
        } catch (_: Exception) {
            // Optional fallback if asset missing
        }
    }

    private fun lookup102kLongestContext(
        beforeCursor: String,
        currentRun: String,
        activeModes: Set<String>,
        maxOut: Int = 5,
    ): List<SuggestionItem> {
        if (context102kMap.isEmpty()) return emptyList()
        val trailingSpace = beforeCursor.isEmpty() || beforeCursor.last().isWhitespace() || beforeCursor.last() == '။' || beforeCursor.last() == '၊'
        val scored = ArrayList<Pair<Int, SuggestionItem>>(maxOut * 2)
        val seen = HashSet<String>()

        // 1. Word-window scan (space-delimited + ICU tokenized words)
        val trimmedClause = beforeCursor.split('။', '\n').lastOrNull()?.trimEnd().orEmpty()
        val words = trimmedClause.split(Regex("\\s+")).filter { it.isNotEmpty() }
        val maxN = minOf(6, words.size)
        for (n in maxN downTo 1) {
            val phrase = words.takeLast(n).joinToString(" ")
            val list = context102kMap[phrase] ?: continue
            for (ent in list) {
                if (!seen.add(ent.pred)) continue
                val domName = context102kDomains.getOrNull(ent.domIdx) ?: ""
                val domBoost = if (domName.isNotEmpty() && domName in activeModes) 35 else 0
                val rank = ent.weight + (n * 22) + domBoost
                scored.add(
                    rank to SuggestionItem(
                        display = ent.pred,
                        commitText = ent.pred,
                        replaceLength = 0,
                        joinWithSpace = ent.joinSpace && !trailingSpace && beforeCursor.isNotEmpty(),
                    ),
                )
            }
        }

        // 2. Unspaced continuous Burmese context scan (handles BOTH exact end & partial prefix typing!)
        if (currentRun.isNotEmpty()) {
            val maxSplit = currentRun.length
            val minSplit = (currentRun.length - 18).coerceAtLeast(1)
            for (splitPos in maxSplit downTo minSplit) {
                val leftPart = currentRun.substring(0, splitPos)
                val typingPrefix = currentRun.substring(splitPos)
                // Check suffixes of leftPart as context keys (`မင်္ဂလာပါ`, `အော်ဒါ`, `ဒီနေ့`, ...)
                val subMin = (leftPart.length - 16).coerceAtLeast(0)
                for (ctxStart in subMin until leftPart.length) {
                    val ctxKey = leftPart.substring(ctxStart)
                    if (ctxKey.length < 2) continue
                    val list = context102kMap[ctxKey] ?: continue
                    for (ent in list) {
                        if (typingPrefix.isNotEmpty() && !ent.pred.startsWith(typingPrefix)) continue
                        if (!seen.add(ent.pred)) continue
                        val domName = context102kDomains.getOrNull(ent.domIdx) ?: ""
                        val domBoost = if (domName.isNotEmpty() && domName in activeModes) 35 else 0
                        val prefixBonus = if (typingPrefix.isNotEmpty()) 45 else 0
                        val rank = ent.weight + (ctxKey.length * 5) + domBoost + prefixBonus
                        scored.add(
                            rank to SuggestionItem(
                                display = ent.pred,
                                commitText = ent.pred,
                                replaceLength = typingPrefix.length,
                                joinWithSpace = typingPrefix.isEmpty() && ent.joinSpace && beforeCursor.isNotEmpty(),
                            ),
                        )
                    }
                }
            }
        }

        return scored.sortedByDescending { it.first }.take(maxOut).map { it.second }
    }

    private fun loadPaliWords(assetPath: String) {
        try {
            val roList = ArrayList<String>(12000)
            val mmList = ArrayList<String>(12000)
            AssetDataOpener.openReader(context, assetPath).use { br ->
                br.forEachLine { line ->
                    val parts = line.split('\t')
                    if (parts.size < 2) return@forEachLine
                    val ro = parts[0].trim()
                    val mm = parts[1].trim()
                    if (ro.isNotEmpty()) roList.add(ro)
                    if (mm.isNotEmpty()) mmList.add(mm)
                }
            }
            paliRomanWords = roList
            paliMyanmarWords = mmList
            if (mmList.isNotEmpty()) {
                val nextBuckets = HashMap<Char, ArrayList<String>>(64)
                val nextVocab = HashSet<String>(myVocabSet.size + mmList.size)
                for ((k, v) in myBuckets) nextBuckets[k] = ArrayList(v)
                nextVocab.addAll(myVocabSet)
                for (w in mmList) {
                    if (nextVocab.add(w)) {
                        nextBuckets.getOrPut(w[0]) { ArrayList(600) }.add(w)
                    }
                }
                myBuckets = nextBuckets
                myVocabSet = nextVocab
                myanmarWordCount = nextVocab.size
            }
        } catch (_: Exception) {
            // optional pali lexicon fallback
        }
    }

    private fun mergeEnglishHeadwords(headwords: List<String>) {
        if (headwords.isEmpty()) return
        val nextBuckets = HashMap<Char, ArrayList<String>>(32)
        val nextVocab = HashSet<String>(enVocabSet.size + headwords.size)
        for ((k, v) in enBuckets) {
            nextBuckets[k] = ArrayList(v)
        }
        nextVocab.addAll(enVocabSet)
        for (raw in headwords) {
            val w = raw.trim()
            if (w.length < 2) continue
            val low = w.lowercase()
            if (nextVocab.add(low)) {
                val first = low[0]
                if (first in 'a'..'z') {
                    nextBuckets.getOrPut(first) { ArrayList(1200) }.add(w)
                }
            }
        }
        enBuckets = nextBuckets
        enVocabSet = nextVocab
        englishWordCount = nextVocab.size
    }

    private fun mergeExtraJsonModel(assetPath: String) {
        try {
            val obj = JSONObject(AssetDataOpener.readText(context, assetPath))
            val nextBuckets = HashMap<Char, ArrayList<String>>(64)
            val nextVocab = HashSet<String>(myVocabSet.size + 25000)
            for ((k, v) in myBuckets) nextBuckets[k] = ArrayList(v)
            nextVocab.addAll(myVocabSet)

            for (pw in PaliUniversalEngine.PALI_SUGGESTION_WORDS) {
                if (nextVocab.add(pw)) {
                    nextBuckets.getOrPut(pw[0]) { ArrayList(400) }.add(0, pw)
                }
            }

            val uni = obj.optJSONArray("unigrams")
            if (uni != null) {
                for (i in 0 until uni.length()) {
                    val w = uni.optJSONArray(i)?.optString(0)?.trim() ?: continue
                    if (w.isNotEmpty() && nextVocab.add(w)) {
                        nextBuckets.getOrPut(w[0]) { ArrayList(1000) }.add(w)
                    }
                }
            }
            myBuckets = nextBuckets
            myVocabSet = nextVocab
            myanmarWordCount = nextVocab.size
        } catch (_: Exception) {
            // optional extra enrichment
        }
    }

    private fun loadEnglishModel(assetPath: String) {
        val obj = JSONObject(AssetDataOpener.readText(context, assetPath))
        val arr = obj.optJSONArray("unigrams") ?: return
        val buckets = HashMap<Char, ArrayList<String>>(32)
        val vocab = HashSet<String>(arr.length() + 1000)
        var count = 0
        for (i in 0 until arr.length()) {
            val w = arr.optJSONArray(i)?.optString(0)?.trim() ?: continue
            if (w.isEmpty()) continue
            val first = w[0].lowercaseChar()
            buckets.getOrPut(first) { ArrayList(600) }.add(w)
            vocab.add(w.lowercase())
            count++
        }
        enBuckets = buckets
        enVocabSet = vocab
        englishWordCount = count
    }

    private fun loadMyanmar65kModel(assetPath: String) {
        val obj = JSONObject(AssetDataOpener.readText(context, assetPath))
        val arr = obj.optJSONArray("u")
        if (arr != null) {
            val buckets = HashMap<Char, ArrayList<String>>(64)
            val vocab = HashSet<String>(arr.length() + 500)
            var count = 0
            for (i in 0 until arr.length()) {
                val w = arr.optString(i).trim()
                if (w.isEmpty()) continue
                val first = w[0]
                buckets.getOrPut(first) { ArrayList(1200) }.add(w)
                vocab.add(w)
                count++
            }
            myBuckets = buckets
            myVocabSet = vocab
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

    /**
     * Returns up to [maxResults] rich SuggestionItems with exact [SuggestionItem.replaceLength].
     */
    fun suggest(
        lang: String,
        beforeCursor: String,
        maxResults: Int = 8,
        includePersonal: Boolean = true,
    ): List<SuggestionItem> {
        return if (lang == "my") {
            suggestMyanmar(beforeCursor, maxResults, includePersonal)
        } else {
            suggestEnglish(beforeCursor, maxResults, includePersonal)
        }
    }

    // ==================== MYANMAR CONTINUOUS + CONTEXT N-GRAM PREDICTION ====================

    private fun extractMyanmarContextWindow(beforeCursor: String): Pair<String, String> {
        val trimmed = beforeCursor.trimEnd()
        if (trimmed.isEmpty()) return "" to ""
        val clause = trimmed.split('။', '\n').lastOrNull()?.takeLast(120)?.trim() ?: ""
        if (clause.isEmpty()) return "" to ""

        val tokens = ArrayList<String>(16)
        try {
            val it = BreakIterator.getWordInstance(Locale("my"))
            it.setText(clause)
            var start = it.first()
            var end = it.next()
            while (end != BreakIterator.DONE) {
                val seg = clause.substring(start, end).trim()
                if (seg.isNotEmpty() && seg.any { ch -> ch.isLetterOrDigit() || ch.code in 0x1000..0x104F }) {
                    tokens.add(seg)
                }
                start = end
                end = it.next()
            }
        } catch (_: Exception) {
            tokens.addAll(clause.split(Regex("\\s+")).filter { it.isNotBlank() })
        }

        if (tokens.isEmpty()) return "" to ""
        val last = tokens.last()
        val prev = if (tokens.size >= 2) tokens[tokens.size - 2] else ""
        if (last in MY_CASE_PARTICLES && prev.isNotEmpty()) {
            val mergedPrev = prev + last
            val prev2 = if (tokens.size >= 3) tokens[tokens.size - 3] else ""
            return prev2 to mergedPrev
        }
        return prev to last
    }

    private fun suggestMyanmar(
        beforeCursor: String,
        maxResults: Int,
        includePersonal: Boolean = true,
    ): List<SuggestionItem> {
        val items = ArrayList<SuggestionItem>(maxResults + 2)
        val seen = HashSet<String>()
        val personal = if (includePersonal) prefs.getPersonalWords() else emptyList()

        fun add(word: String, replaceLen: Int, display: String = word, autoCorrect: Boolean = false, joinSpace: Boolean = false) {
            if (items.size >= maxResults || word.isEmpty() || !seen.add(word)) return
            items.add(SuggestionItem(display = display, commitText = word, replaceLength = replaceLen, isAutoCorrect = autoCorrect, joinWithSpace = joinSpace))
        }

        // Cross-Syllable Boundary Repair chip (auto-fixes Myanmarကေလ -> မြန်မာကလေ cleanly!)
        if (prefs.myanmarInputMode != MyanmarInputMode.STRICT_LOGICAL && beforeCursor.isNotEmpty()) {
            val boundaryFix = MyanmarBoundaryGuard.detectRepair(beforeCursor, myVocabSet)
            if (boundaryFix != null) {
                add(boundaryFix.fixed, boundaryFix.wrong.length, display = "✨ ${boundaryFix.fixed}", autoCorrect = true)
            }
        }

        // Case A: Empty or right after whitespace/punctuation -> 102k Context + Trigram + Bigram Next-word prediction!
        if (beforeCursor.isEmpty() || beforeCursor.last().isWhitespace() || beforeCursor.last() == '။' || beforeCursor.last() == '၊') {
            val activeModes = prefs.getEnabledModeIds().toSet()
            for (c102 in lookup102kLongestContext(beforeCursor, "", activeModes, maxOut = 4)) {
                add(c102.commitText, 0, display = c102.display, joinSpace = c102.joinWithSpace)
            }
            val (prev2, prevWord) = extractMyanmarContextWindow(beforeCursor)
            if (prev2.isNotEmpty() && prevWord.isNotEmpty()) {
                MY_TRIGRAMS["$prev2 $prevWord"]?.forEach { add(it, 0) }
            }
            if (prevWord.isNotEmpty()) {
                if (includePersonal) prefs.getPersonalNextWords(prevWord).forEach { add(it, 0) }
                MY_CHAT_BIGRAMS[prevWord]?.forEach { add(it, 0) }
                myBigrams[prevWord]?.forEach { add(it, 0) }
            }
            if (prefs.myanmarLayout == MyanmarLayoutType.PALI_MONASTIC) {
                PaliUniversalEngine.PALI_SUGGESTION_WORDS.take(6).forEach { add(it, 0) }
            }
            // Boost enabled Modular Domain Mode starter vocabulary
            for (mId in prefs.getEnabledModeIds()) {
                KeyboardModeId.fromId(mId)?.boostWords?.take(2)?.forEach { add(it, 0) }
            }
            DEFAULT_MY_STARTERS.forEach { add(it, 0) }
            return items
        }

        // Case A2: Roman Pali mode -> instant Myanmar Pali transliteration + 12,000 Tipitaka Roman Pali matches!
        if (prefs.myanmarLayout == MyanmarLayoutType.ROMAN_PALI) {
            val romanTok = extractCurrentToken(beforeCursor, isMyanmar = false)
            if (romanTok.length >= 2) {
                val mmPali = PaliUniversalEngine.convertRomanPaliToMyanmar(romanTok)
                if (mmPali.isNotBlank() && mmPali != romanTok) {
                    add(mmPali, romanTok.length, display = "☸ $mmPali", autoCorrect = false)
                }
                val lowTok = PaliUniversalEngine.applyVelthuisConversion(romanTok).lowercase()
                for (pw in paliRomanWords) {
                    if (items.size >= maxResults) break
                    if (pw.lowercase().startsWith(lowTok) && pw.lowercase() != lowTok) {
                        add(pw, romanTok.length)
                    }
                }
                PaliUniversalEngine.ROMAN_PALI_STARTERS
                    .filter { it.lowercase().startsWith(lowTok) }
                    .forEach { add(it, romanTok.length) }
            } else {
                PaliUniversalEngine.ROMAN_PALI_STARTERS.take(6).forEach { add(it, 0) }
            }
        }

        // Extract continuous Myanmar text before cursor (up to 24 chars)
        val currentRun = extractCurrentToken(beforeCursor, isMyanmar = true)
        if (currentRun.isEmpty()) {
            DEFAULT_MY_STARTERS.forEach { add(it, 0) }
            return items
        }

        // 0. Real-Time Myanmar Typo & Visual-Order Autocorrect!
        val candidateStarts = findMyanmarSyllableStarts(currentRun)
        for (startIdx in candidateStarts) {
            val seg = currentRun.substring(startIdx)
            if (seg.length >= 2) {
                val fix = findMyanmarAutoCorrect(seg)
                if (fix != null) {
                    add(fix, seg.length, display = "✨ $fix", autoCorrect = true)
                    break
                }
            }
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

        // 2a. First check 102k Longest-Context + bigram predictions for trailing context!
        val activeModes = prefs.getEnabledModeIds().toSet()
        for (c102 in lookup102kLongestContext(beforeCursor, currentRun, activeModes, maxOut = 3)) {
            add(c102.commitText, 0, display = c102.display, joinSpace = c102.joinWithSpace)
        }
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

            // Online Shop Seller Myanmar word bank enrichment
            for (sw in SellerAssistantEngine.wordBankWords) {
                if (items.size >= maxResults) break
                if (sw.startsWith(suffix) && sw != suffix) {
                    add(sw, replaceLen)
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

    private fun suggestEnglish(
        beforeCursor: String,
        maxResults: Int,
        includePersonal: Boolean = true,
    ): List<SuggestionItem> {
        val items = ArrayList<SuggestionItem>(maxResults + 2)
        val seen = HashSet<String>()
        val personal = if (includePersonal) prefs.getPersonalWords() else emptyList()

        fun add(word: String, replaceLen: Int, display: String = word, grammarFix: Boolean = false, autoCorrect: Boolean = false) {
            val key = word.lowercase()
            if (items.size >= maxResults || word.isEmpty() || !seen.add(key)) return
            items.add(SuggestionItem(display = display, commitText = word, replaceLength = replaceLen, isGrammarFix = grammarFix, isAutoCorrect = autoCorrect))
        }

        val endedWithSpace = beforeCursor.isEmpty() || beforeCursor.last().isWhitespace()

        if (endedWithSpace) {
            for (hp in EnglishGrammarEngine.inspectHarperClause(beforeCursor).take(2)) {
                val rep = hp.suggestions.firstOrNull() ?: continue
                add(rep, hp.replaceLen, display = "📘 $rep", grammarFix = true, autoCorrect = (hp.category == "Spelling"))
            }
            val clauseFix = EnglishGrammarEngine.checkClauseFix(beforeCursor)
            if (clauseFix != null) {
                add(clauseFix.commitText, clauseFix.replaceLength, display = clauseFix.display, grammarFix = true, autoCorrect = true)
            }
            val (prev2, prev1) = extractLastTwoEnglishWords(beforeCursor)
            // 1. Personal learned bigrams first (respects Incognito!)
            if (includePersonal && prev1.isNotEmpty()) {
                prefs.getPersonalNextWords(prev1).forEach { add(it, 0) }
            }
            // 2. Contextual pattern completions (+ V-ing, + to V1, Collocations, Connectors)
            val ctxHint = EnglishGrammarEngine.contextualGrammarHint(beforeCursor)
            if (ctxHint != null) {
                for (comp in ctxHint.completions.take(4)) {
                    add(comp, 0)
                }
            }
            // 3. Grammar-aware trigram & bigram next-word predictions!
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

        // 1. REAL-TIME HARPER GRAMMAR FIX & TYPO AUTOCORRECT (#1 priority!)
        for (hp in EnglishGrammarEngine.inspectHarperClause(beforeCursor).take(2)) {
            val rep = hp.suggestions.firstOrNull() ?: continue
            add(rep, hp.replaceLen, display = "📘 $rep", grammarFix = true, autoCorrect = false)
        }
        val clauseFix = EnglishGrammarEngine.checkClauseFix(beforeCursor)
        if (clauseFix != null) {
            add(clauseFix.commitText, clauseFix.replaceLength, display = clauseFix.display, grammarFix = true, autoCorrect = true)
        }
        val fix = EnglishGrammarEngine.checkGrammarFix(prev2, prev1, currentToken)
        if (fix != null) {
            add(fix.commitText, fix.replaceLength, display = fix.display, grammarFix = true, autoCorrect = true)
        }
        val commonTypo = EN_COMMON_TYPOS[lowerToken]
        if (commonTypo != null) {
            val fixedOut = formatCase(commonTypo)
            add(fixedOut, currentToken.length, display = "✨ $fixedOut", autoCorrect = true)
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

        // 5. Fast 1-Edit Fuzzy Typo Recovery & Autocorrect when token isn't an exact valid English word
        if (lowerToken.length >= 3 && !enVocabSet.contains(lowerToken)) {
            val fuzzy = findFuzzyEnglishMatches(lowerToken, bucket, limit = 4)
            for ((fIdx, fw) in fuzzy.withIndex()) {
                val outFw = formatCase(fw)
                add(outFw, currentToken.length, display = if (fIdx == 0) "✨ $outFw" else outFw, autoCorrect = fIdx == 0)
            }
        }

        return items
    }

    private fun findMyanmarAutoCorrect(seg: String): String? {
        if (myVocabSet.contains(seg)) return null
        // 1. Accidental visual order
        val visual = seg
            .replace("\u1031\u103C([\u1000-\u1021])".toRegex(), "$1\u103C\u1031")
            .replace("\u103C\u1031([\u1000-\u1021])".toRegex(), "$1\u103C\u1031")
            .replace("\u1031([\u1000-\u1021])".toRegex(), "$1\u1031")
            .replace("\u103C([\u1000-\u1021])".toRegex(), "$1\u103C")
        if (visual != seg) return visual

        // 2. Common Kinzi / Double-Consonant typos
        if (seg.contains("ဂ်") && myVocabSet.contains(seg.replace("ဂ်", "င်္ဂ"))) return seg.replace("ဂ်", "င်္ဂ")
        if (seg.contains("သန") && myVocabSet.contains(seg.replace("သန", "ဿန"))) return seg.replace("သန", "ဿန")

        // 3. Confusable marks (ာ<->ါ, ျ<->ြ, ဉ<->ည, ့<->း, ိ<->ီ, ု<->ူ)
        for (i in seg.indices) {
            val alts = MY_CONFUSABLE_CHARS[seg[i]] ?: continue
            for (alt in alts) {
                val cand = seg.substring(0, i) + alt + seg.substring(i + 1)
                if (myVocabSet.contains(cand)) return cand
            }
        }
        return null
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

        private val MY_CONFUSABLE_CHARS: Map<Char, CharArray> = mapOf(
            'ာ' to charArrayOf('ါ'),
            'ါ' to charArrayOf('ာ'),
            'ျ' to charArrayOf('ြ'),
            'ြ' to charArrayOf('ျ'),
            'ဉ' to charArrayOf('ည'),
            'ည' to charArrayOf('ဉ'),
            '့' to charArrayOf('း', '်'),
            'း' to charArrayOf('့'),
            'ိ' to charArrayOf('ီ', 'ု'),
            'ီ' to charArrayOf('ိ', 'ူ'),
            'ု' to charArrayOf('ူ', 'ိ'),
            'ူ' to charArrayOf('ု', 'ီ'),
        )

        private val EN_COMMON_TYPOS: Map<String, String> = mapOf(
            "teh" to "the", "hte" to "the", "recieve" to "receive", "seperate" to "separate",
            "definately" to "definitely", "occured" to "occurred", "untill" to "until",
            "wich" to "which", "becuase" to "because", "accomodate" to "accommodate",
            "adress" to "address", "beleive" to "believe", "calender" to "calendar",
            "enviroment" to "environment", "goverment" to "government", "neccessary" to "necessary",
            "suprise" to "surprise", "tommorow" to "tomorrow", "im" to "I'm",
            "dont" to "don't", "cant" to "can't", "wont" to "won't", "didnt" to "didn't",
            "isnt" to "isn't", "arent" to "aren't", "ive" to "I've", "youve" to "you've",
        )

        private val MY_CASE_PARTICLES = setOf("ကို", "မှာ", "မှ", "တွင်", "၌", "သို့", "နှင့်", "ဖြင့်", "အား")

        private val MY_TRIGRAMS: Map<String, List<String>> = mapOf(
            "မနက်ဖြန် ကျောင်းကို" to listOf("သွားမယ်", "လာမယ်", "မသွားဘူး", "တက်မယ်"),
            "မနက်ဖြန် ရုံးကို" to listOf("သွားမယ်", "လာမယ်", "မသွားဘူး", "စောစောသွားမယ်"),
            "ဒီနေ့ ကျောင်းကို" to listOf("သွားမယ်", "သွားခဲ့တယ်", "မသွားဘူး", "ရောက်နေတယ်"),
            "ထမင်း စား" to listOf("ပြီးပြီလား", "ကြမယ်", "တော့မယ်", "လိုက်ဦးမယ်"),
            "နေကောင်း လား" to listOf("ခင်ဗျာ", "ရှင့်", "နော်", "အစ်ကို"),
            "ကျေးဇူး တင်ပါတယ်" to listOf("ခင်ဗျာ", "ရှင့်", "နော်", "အများကြီး"),
            "ပစ္စည်း လက်ကျန်" to listOf("ရှိပါသေးတယ်", "ကုန်နေပါပြီ", "စစ်ပေးပါမယ်"),
            "ငွေ လွှဲ" to listOf("ပြီးပါပြီ", "ပေးပါမယ်", "ပြေစာပို့ပေးပါ"),
            "လေးစား စွာ" to listOf("တင်ပြအပ်ပါသည်", "အကြောင်းကြားအပ်ပါသည်", "ဖြင့်"),
            "နမော တဿ" to listOf("ဘဂဝတော", "အရဟတော", "သမ္မာသမ္ဗုဒ္ဓဿ"),
        )

        /** High-frequency everyday Burmese chat bigrams + school/office frames */
        private val MY_CHAT_BIGRAMS: Map<String, List<String>> = mapOf(
            "မနက်ဖြန်" to listOf("ကျောင်းကို", "ရုံးကို", "မနက်", "တွေ့မယ်", "သွားမယ်"),
            "ကျောင်းကို" to listOf("သွားမယ်", "လာမယ်", "မသွားဘူး", "တက်မယ်", "ရောက်ပြီ"),
            "ရုံးကို" to listOf("သွားမယ်", "လာမယ်", "မသွားဘူး", "ရောက်ပြီ"),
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
