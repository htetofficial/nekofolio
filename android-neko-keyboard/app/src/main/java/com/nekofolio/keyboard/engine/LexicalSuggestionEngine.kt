package com.nekofolio.keyboard.engine

import android.content.Context
import com.nekofolio.keyboard.model.KeyboardPrefs
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.util.concurrent.Executors
import java.util.zip.GZIPInputStream

/**
 * Offline Predictive Text & Next-Word Suggestion Engine powered by real bundled
 * Keyman lexical models (english.json.gz + myanmar3.json.gz) + user's Personal Dictionary.
 *
 * Loads asynchronously on a background thread so IME launch stays instantaneous (< 30 ms).
 */
class LexicalSuggestionEngine(
    private val context: Context,
    private val prefs: KeyboardPrefs,
) {
    private val executor = Executors.newSingleThreadExecutor()

    @Volatile
    private var enUnigrams: List<String> = DEFAULT_EN_STARTERS

    @Volatile
    private var myUnigrams: List<String> = DEFAULT_MY_STARTERS

    @Volatile
    private var myBigrams: Map<String, List<String>> = emptyMap()

    @Volatile
    private var loaded = false

    fun preloadAsync(onReady: (() -> Unit)? = null) {
        if (loaded) {
            onReady?.invoke()
            return
        }
        executor.execute {
            try {
                loadModel("keyboard-models/english.json.gz", isMyanmar = false)
                loadModel("keyboard-models/myanmar3.json.gz", isMyanmar = true)
                loaded = true
            } catch (_: Exception) {
                // Keep built-in fallback starters on unexpected IO errors
            }
            onReady?.invoke()
        }
    }

    private fun loadModel(assetPath: String, isMyanmar: Boolean) {
        context.assets.open(assetPath).use { raw ->
            GZIPInputStream(raw).use { gz ->
                BufferedReader(InputStreamReader(gz, Charsets.UTF_8)).use { br ->
                    val jsonText = br.readText()
                    val obj = JSONObject(jsonText)
                    val uniArr = obj.optJSONArray("unigrams")
                    if (uniArr != null) {
                        val words = ArrayList<String>(minOf(uniArr.length(), 15000))
                        val limit = minOf(uniArr.length(), 15000)
                        for (i in 0 until limit) {
                            val pair = uniArr.optJSONArray(i)
                            val w = pair?.optString(0)?.trim() ?: continue
                            if (w.isNotEmpty() && w != "။" && w != "၊") {
                                words.add(w)
                            }
                        }
                        if (isMyanmar) myUnigrams = words else enUnigrams = words
                    }

                    if (isMyanmar) {
                        val biObj = obj.optJSONObject("bigrams")
                        if (biObj != null) {
                            val map = HashMap<String, List<String>>(biObj.length())
                            val keys = biObj.keys()
                            while (keys.hasNext()) {
                                val k = keys.next()
                                val arr = biObj.optJSONArray(k) ?: continue
                                val nexts = ArrayList<String>(arr.length())
                                for (j in 0 until arr.length()) {
                                    val nw = arr.optString(j).trim()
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
    }

    /**
     * Returns up to 5 ranked suggestions based on the current typing token & previous word.
     */
    fun suggest(lang: String, beforeCursor: String, maxResults: Int = 5): List<String> {
        val isMy = lang == "my"
        val personal = prefs.getPersonalWords()

        if (beforeCursor.isEmpty() || beforeCursor.last().isWhitespace()) {
            val prevWord = extractPreviousWord(beforeCursor)
            val result = LinkedHashSet<String>()
            if (isMy && prevWord.isNotEmpty()) {
                myBigrams[prevWord]?.forEach { if (result.size < maxResults) result.add(it) }
            }
            if (!isMy && prevWord.isNotEmpty()) {
                EN_COMMON_NEXT[prevWord.lowercase()]?.forEach { if (result.size < maxResults) result.add(it) }
            }
            val starters = if (isMy) DEFAULT_MY_STARTERS else DEFAULT_EN_STARTERS
            for (s in starters) {
                if (result.size >= maxResults) break
                result.add(s)
            }
            return result.toList()
        }

        val currentToken = extractCurrentToken(beforeCursor, isMy)
        if (currentToken.isEmpty()) {
            return (if (isMy) DEFAULT_MY_STARTERS else DEFAULT_EN_STARTERS).take(maxResults)
        }

        val result = LinkedHashSet<String>()
        val lowerToken = currentToken.lowercase()

        // 1. Personal dictionary matches first
        for (pw in personal) {
            if (result.size >= maxResults) break
            val matches = if (isMy) pw.startsWith(currentToken) else pw.lowercase().startsWith(lowerToken)
            if (matches && pw != currentToken) result.add(pw)
        }

        // 2. Prefix search across Keyman unigram frequency list (already frequency-sorted!)
        val corpus = if (isMy) myUnigrams else enUnigrams
        for (w in corpus) {
            if (result.size >= maxResults) break
            val matches = if (isMy) {
                w.startsWith(currentToken) && w != currentToken
            } else {
                w.lowercase().startsWith(lowerToken) && !w.equals(currentToken, ignoreCase = true)
            }
            if (matches) {
                val formatted = if (!isMy && currentToken.first().isUpperCase()) {
                    w.replaceFirstChar { it.uppercase() }
                } else {
                    w
                }
                result.add(formatted)
            }
        }

        // 3. Myanmar next-word bigram fallback if exact token is a known Myanmar word
        if (isMy && result.size < maxResults) {
            myBigrams[currentToken]?.forEach {
                if (result.size < maxResults) result.add(it)
            }
        }

        return result.toList()
    }

    fun extractCurrentToken(beforeCursor: String, isMyanmar: Boolean): String {
        if (beforeCursor.isEmpty()) return ""
        var i = beforeCursor.length - 1
        while (i >= 0) {
            val ch = beforeCursor[i]
            val valid = if (isMyanmar) {
                ch.code in 0x1000..0x109F
            } else {
                ch.isLetter() || ch == '\''
            }
            if (!valid) break
            i--
        }
        return beforeCursor.substring(i + 1)
    }

    private fun extractPreviousWord(beforeCursor: String): String {
        val trimmed = beforeCursor.trimEnd()
        if (trimmed.isEmpty()) return ""
        var i = trimmed.length - 1
        while (i >= 0 && !trimmed[i].isWhitespace() && trimmed[i] != '။' && trimmed[i] != '၊') {
            i--
        }
        return trimmed.substring(i + 1)
    }

    companion object {
        private val DEFAULT_MY_STARTERS = listOf("မင်္ဂလာပါ", "ကျေးဇူး", "ဟုတ်ကဲ့", "ချစ်တယ်", "အဆင်ပြေ")
        private val DEFAULT_EN_STARTERS = listOf("I", "Thank", "Hello", "Love", "Good")

        private val EN_COMMON_NEXT = mapOf(
            "i" to listOf("am", "love", "will", "have", "think"),
            "thank" to listOf("you", "you!", "you💖"),
            "good" to listOf("morning", "night", "luck", "day"),
            "happy" to listOf("birthday", "holidays", "day", "new"),
            "how" to listOf("are", "is", "about", "much"),
            "are" to listOf("you", "we", "they"),
            "love" to listOf("you", "it", "this", "so"),
            "see" to listOf("you", "ya", "soon"),
        )
    }
}
