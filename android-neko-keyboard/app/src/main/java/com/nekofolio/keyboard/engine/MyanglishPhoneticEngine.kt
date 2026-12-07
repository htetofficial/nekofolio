package com.nekofolio.keyboard.engine

import android.content.Context
import com.nekofolio.keyboard.model.KeyboardPrefs
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.text.Normalizer
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.zip.GZIPInputStream
import kotlin.math.ln
import kotlin.math.min

data class MyanglishCandidate(
    val text: String,
    val cost: Double,
    val source: String,
    val key: String,
    val segments: List<String>,
)

data class MyanglishComposeResult(
    val raw: String,
    val preview: String,
    val candidates: List<MyanglishCandidate>,
)

/**
 * Neko Phonetic IME — Hybrid Romanized Burmese (Myanglish) -> Myanmar Unicode Engine (Native Kotlin).
 * Loads `keyboard-models/neko_myanglish.json.gz` cleanly on a background thread:
 * - 3,349+ lexicon entries & 7,541+ phonetic aliases
 * - 88 onset x 78 rime fallback rules with tall-AA (ါ) & NFC normalization
 * - Dynamic programming segmentation + beam search
 * - Context-aware bigram ranking (using text before cursor: ထမင်း+sa -> စား, ဗိုက်+sa -> ဆာ)
 * - Smart Mixed English protection & Adaptive local user learning
 */
class MyanglishPhoneticEngine(
    private val context: Context,
    private val prefs: KeyboardPrefs,
) {
    private data class TrieEntry(
        val text: String,
        val category: String,
        val priority: Int,
        val key: String,
    )

    private class TrieNode {
        val next = HashMap<Char, TrieNode>()
        val entries = ArrayList<TrieEntry>()
    }

    private data class RuleItem(
        val output: String,
        val cost: Int,
    )

    private val executor = Executors.newSingleThreadExecutor()
    private val root = TrieNode()
    private var maxKeyLen = 0
    private val byOnset = HashMap<String, MutableList<RuleItem>>()
    private val byRime = HashMap<String, MutableList<RuleItem>>()
    private val byIndep = HashMap<String, MutableList<RuleItem>>()
    private val tallAaBases = HashSet<String>()
    private val digitsMap = HashMap<Char, Char>()
    private val punctMap = HashMap<String, String>()
    private val contextPairs = HashMap<String, Int>()
    private val learned = ConcurrentHashMap<String, Int>()

    @Volatile
    var loaded: Boolean = false
        private set

    @Volatile
    var entryCount: Int = 0
        private set

    companion object {
        private val COMBINING_DIACRITICS_RE = Regex("\\p{M}+")
        private val NON_ALNUM_RE = Regex("[^a-z0-9]")
        private val LATIN_KEY_RE = Regex("^[a-z0-9]+$")
        private val MY_RE = Regex("[\\u1000-\\u109F]")
        private val SAFE_MY_RE = Regex("^[\\u1000-\\u109F\\u200B ]+$")
        private val MY_SYLLABLE_RE = Regex(
            "[\\u1000-\\u102A\\u103F\\u104E][\\u102B-\\u103E]*(?:\\u1039[\\u1000-\\u1021][\\u102B-\\u103E]*)*[\\u102B-\\u1038\\u103A]*"
        )
        private val TOKEN_RE = Regex(
            "(?:https?://|www\\.)[^\\s]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}|[A-Za-z]+(?:['’][A-Za-z]+)*[123]?|[0-9]+|\\s+|[^\\s]"
        )
        private val ENGLISH_PROTECTED = (
            "a an the i you he she it we they is are am was were be been being to of in on at for from with and or but not no yes " +
                "this that these those my your our their his her as by so if then than what when where who how why can could will would should " +
                "do does did done have has had hello hi thanks thank please okay ok meeting email app file software website computer internet " +
                "online offline data code coding keyboard phone test project team work school home office book read write love good night morning " +
                "day today tomorrow update download upload save open close new old document pdf word excel powerpoint neko github google apple " +
                "microsoft android windows macos linux ios ipad iphone api sdk ui ux ai chatgpt typescript javascript rust kotlin swift python video " +
                "audio call zoom link slide deck message report deadline version design review note sync cloud"
            ).split(" ").toHashSet()
        private val SOFT_ENGLISH = setOf("a", "i", "in", "on", "at", "an", "as", "by", "to", "or", "is", "no", "so", "he", "it", "we", "me", "my")

        fun normalizeKey(raw: String): String {
            val nfd = Normalizer.normalize(raw, Normalizer.Form.NFD)
            val noMarks = COMBINING_DIACRITICS_RE.matcher(nfd).replaceAll("")
            return NON_ALNUM_RE.matcher(noMarks.lowercase()).replaceAll("")
        }
    }

    fun preloadAsync(onReady: (() -> Unit)? = null) {
        if (loaded) {
            onReady?.invoke()
            return
        }
        executor.execute {
            ensureLoaded()
            onReady?.invoke()
        }
    }

    @Synchronized
    fun ensureLoaded() {
        if (loaded) return
        try {
            val rawText = context.assets.open("keyboard-models/neko_myanglish.json.gz").use { raw ->
                GZIPInputStream(raw).use { gz ->
                    BufferedReader(InputStreamReader(gz, Charsets.UTF_8)).readText()
                }
            }
            val bundle = JSONObject(rawText)
            val rules = bundle.getJSONObject("rules")

            fun loadRuleGroup(key: String, target: HashMap<String, MutableList<RuleItem>>) {
                val arr = rules.optJSONArray(key) ?: return
                for (i in 0 until arr.length()) {
                    val obj = arr.getJSONObject(i)
                    val out = obj.getString("output")
                    val cost = obj.optInt("cost", 0)
                    val aliases = obj.getJSONArray("aliases")
                    for (j in 0 until aliases.length()) {
                        val a = aliases.getString(j)
                        target.getOrPut(a) { ArrayList(2) }.add(RuleItem(out, cost))
                    }
                }
            }
            loadRuleGroup("onsets", byOnset)
            loadRuleGroup("rimes", byRime)
            loadRuleGroup("independent", byIndep)

            rules.optJSONArray("tallAaBases")?.let { arr ->
                for (i in 0 until arr.length()) tallAaBases.add(arr.getString(i))
            }
            rules.optJSONObject("digits")?.let { obj ->
                val ks = obj.keys()
                while (ks.hasNext()) {
                    val k = ks.next()
                    val v = obj.optString(k)
                    if (k.length == 1 && v.length == 1) digitsMap[k[0]] = v[0]
                }
            }
            rules.optJSONObject("punctuation")?.let { obj ->
                val ks = obj.keys()
                while (ks.hasNext()) {
                    val k = ks.next()
                    punctMap[k] = obj.optString(k)
                }
            }
            rules.optJSONArray("contextPairs")?.let { arr ->
                for (i in 0 until arr.length()) {
                    val pair = arr.getJSONArray(i)
                    if (pair.length() >= 3) {
                        contextPairs["${pair.getString(0)}\u0000${pair.getString(1)}"] = pair.getInt(2)
                    }
                }
            }

            val lexArr = bundle.getJSONArray("lexicon")
            for (i in 0 until lexArr.length()) {
                val obj = lexArr.getJSONObject(i)
                val text = obj.getString("text")
                val cat = obj.optString("category", "dictionary")
                val prio = obj.optInt("priority", 7)
                val als = obj.getJSONArray("aliases")
                val aliasList = ArrayList<String>(als.length())
                for (j in 0 until als.length()) aliasList.add(als.getString(j))
                insertEntryLocked(text, aliasList, cat, prio)
                entryCount++
            }

            importLearningFromPrefs()
            loaded = true
        } catch (_: Exception) {
            // Leave gracefully unloaded on malformed asset
        }
    }

    private fun insertEntryLocked(text: String, aliases: List<String>, category: String, priority: Int) {
        val clean = Normalizer.normalize(text, Normalizer.Form.NFC)
        if (clean.isEmpty() || clean.length > 256 || !SAFE_MY_RE.matches(clean) || !MY_RE.containsMatchIn(clean)) return
        val prio = priority.coerceIn(0, 10)
        for (alias in aliases) {
            val k = normalizeKey(alias)
            if (k.isEmpty() || k.length > 128 || !LATIN_KEY_RE.matches(k)) continue
            var n = root
            for (ch in k) {
                n = n.next.getOrPut(ch) { TrieNode() }
            }
            n.entries.add(TrieEntry(clean, category, prio, k))
            if (k.length > maxKeyLen) maxKeyLen = k.length
        }
    }

    fun addCustomEntry(text: String, alias: String) {
        val clean = Normalizer.normalize(text.trim(), Normalizer.Form.NFC)
        val k = normalizeKey(alias)
        if (clean.isEmpty() || k.isEmpty()) return
        synchronized(this) {
            insertEntryLocked(clean, listOf(k), "custom", 10)
        }
        learn(k, clean)
    }

    fun learn(input: String, text: String) {
        val k = normalizeKey(input)
        val clean = Normalizer.normalize(text, Normalizer.Form.NFC)
        if (k.isEmpty() || k.length > 128 || !LATIN_KEY_RE.matches(k) || clean.isEmpty() || !MY_RE.containsMatchIn(clean)) return
        val pair = "$k\u0000$clean"
        learned[pair] = min(40, (learned[pair] ?: 0) + 1)
        saveLearningToPrefs()
    }

    fun resetLearning() {
        learned.clear()
        prefs.myanglishLearningJson = "[]"
    }

    private fun importLearningFromPrefs() {
        try {
            val arr = JSONArray(prefs.myanglishLearningJson)
            for (i in 0 until min(arr.length(), 1500)) {
                val obj = arr.optJSONObject(i) ?: continue
                val k = normalizeKey(obj.optString("i"))
                val txt = Normalizer.normalize(obj.optString("t"), Normalizer.Form.NFC)
                val cnt = obj.optInt("c", 1).coerceIn(1, 40)
                if (k.isNotEmpty() && txt.isNotEmpty() && MY_RE.containsMatchIn(txt)) {
                    learned["$k\u0000$txt"] = cnt
                }
            }
        } catch (_: Exception) {
            // ignore
        }
    }

    private fun saveLearningToPrefs() {
        try {
            val arr = JSONArray()
            learned.entries.take(1500).forEach { (k, c) ->
                val parts = k.split('\u0000')
                if (parts.size == 2) {
                    arr.put(JSONObject().apply {
                        put("i", parts[0])
                        put("t", parts[1])
                        put("c", c)
                    })
                }
            }
            prefs.myanglishLearningJson = arr.toString()
        } catch (_: Exception) {
            // ignore
        }
    }

    private fun lookup(key: String): TrieNode? {
        var n = root
        for (ch in key) {
            n = n.next[ch] ?: return null
        }
        return n
    }

    private fun extractPrevTokens(prevContext: String?): List<String> {
        if (prevContext.isNullOrBlank()) return emptyList()
        val trimmed = prevContext.trimEnd()
        if (!MY_RE.containsMatchIn(trimmed)) return emptyList()
        val matches = MY_SYLLABLE_RE.findAll(trimmed).map { it.value }.toList()
        if (matches.isEmpty()) return emptyList()
        val out = ArrayList<String>(3)
        out.add(matches.last())
        if (matches.size >= 2) out.add(matches[matches.size - 2] + matches.last())
        val spaceWord = trimmed.split(Regex("[\\s\\u200B]+")).lastOrNull()
        if (!spaceWord.isNullOrEmpty() && MY_RE.containsMatchIn(spaceWord) && !out.contains(spaceWord)) {
            out.add(spaceWord)
        }
        return out
    }

    private fun contextBoost(prevTokens: List<String>, nextText: String): Double {
        if (prevTokens.isEmpty() || nextText.isEmpty()) return 0.0
        var best = 0
        val nextFirst = MY_SYLLABLE_RE.find(nextText)?.value ?: nextText
        for (prev in prevTokens) {
            best = maxOf(best, contextPairs["$prev\u0000$nextText"] ?: 0)
            if (nextFirst != nextText) {
                best = maxOf(best, contextPairs["$prev\u0000$nextFirst"] ?: 0)
            }
        }
        return best * 0.45
    }

    private fun learnedBoost(k: String, text: String): Double {
        val cnt = learned["$k\u0000$text"] ?: 0
        if (cnt <= 0) return 0.0
        return min(5.0, (ln(1.0 + cnt) / ln(2.0)) * 1.5)
    }

    private fun entriesToCandidates(node: TrieNode?, k: String, prevTokens: List<String>): List<MyanglishCandidate> {
        if (node == null || node.entries.isEmpty()) return emptyList()
        return node.entries.map { e ->
            val cost = maxOf(
                0.02,
                1.0 + (9 - e.priority) * 0.4 - learnedBoost(k, e.text) - contextBoost(prevTokens, e.text)
            )
            MyanglishCandidate(
                text = e.text,
                cost = cost,
                source = if (e.category == "custom") "custom" else "dictionary",
                key = k,
                segments = listOf(e.text),
            )
        }
    }

    private fun uniqueCandidates(list: List<MyanglishCandidate>, limit: Int): List<MyanglishCandidate> {
        val bestByText = HashMap<String, MyanglishCandidate>(list.size)
        for (c in list) {
            val prev = bestByText[c.text]
            if (prev == null || c.cost < prev.cost) {
                bestByText[c.text] = c
            }
        }
        return bestByText.values
            .sortedWith(compareBy<MyanglishCandidate> { it.cost }.thenBy { it.text })
            .take(limit)
    }

    private fun formatOnsetRime(onset: String, rime: String): String {
        val suffix = if (onset in tallAaBases && rime.contains('ာ')) rime.replace('ာ', 'ါ') else rime
        return Normalizer.normalize(onset + suffix, Normalizer.Form.NFC)
    }

    fun exact(input: String, limit: Int = 8, prevContext: String? = null): List<MyanglishCandidate> {
        val k = normalizeKey(input)
        val prevTokens = extractPrevTokens(prevContext)
        return uniqueCandidates(entriesToCandidates(lookup(k), k, prevTokens), limit)
    }

    fun ruleCandidates(input: String, limit: Int = 8, prevContext: String? = null): List<MyanglishCandidate> {
        val k = normalizeKey(input)
        if (k.isEmpty() || k.length > 18 || !LATIN_KEY_RE.matches(k)) return emptyList()
        val prevTokens = extractPrevTokens(prevContext)
        val out = ArrayList<MyanglishCandidate>()
        for (r in byIndep[k].orEmpty()) {
            out.add(
                MyanglishCandidate(
                    text = r.output,
                    cost = 8.0 + r.cost - contextBoost(prevTokens, r.output),
                    source = "rule",
                    key = k,
                    segments = listOf(r.output),
                )
            )
        }
        for (split in 0 until k.length) {
            val left = k.substring(0, split)
            val right = k.substring(split)
            val onsets = byOnset[left] ?: continue
            val rimes = byRime[right] ?: continue
            for (a in onsets) {
                for (b in rimes) {
                    val outTxt = formatOnsetRime(a.output, b.output)
                    out.add(
                        MyanglishCandidate(
                            text = outTxt,
                            cost = 8.0 + a.cost + b.cost - contextBoost(prevTokens, outTxt),
                            source = "rule",
                            key = k,
                            segments = listOf(outTxt),
                        )
                    )
                }
            }
        }
        return uniqueCandidates(out, limit)
    }

    private fun segment(key: String, beamWidth: Int, prevTokens: List<String>): List<MyanglishCandidate> {
        val n = key.length
        if (n < 2 || n > 96) return emptyList()
        val beams = Array<MutableList<MyanglishCandidate>>(n + 1) { ArrayList() }
        beams[0].add(MyanglishCandidate("", 0.0, "segmented", key, emptyList()))

        for (i in 0 until n) {
            if (beams[i].isEmpty()) continue
            var node: TrieNode? = root
            val lim = min(n, i + maxKeyLen)
            for (j in i until lim) {
                node = node?.next?.get(key[j]) ?: break
                if (node.entries.isEmpty()) continue
                val sub = key.substring(i, j + 1)
                val cands = uniqueCandidates(
                    entriesToCandidates(node, sub, if (i == 0) prevTokens else emptyList()),
                    min(beamWidth, 12),
                )
                for (p in beams[i]) {
                    val lastSeg = p.segments.lastOrNull()
                    for (c in cands) {
                        val ctxBonus = if (lastSeg != null) (contextPairs["$lastSeg\u0000${c.text}"] ?: 0) * 0.35 else 0.0
                        val cost = p.cost + c.cost + 1.2 - ctxBonus
                        beams[j + 1].add(
                            MyanglishCandidate(
                                text = p.text + c.text,
                                cost = cost,
                                source = "segmented",
                                key = key,
                                segments = p.segments + c.text,
                            )
                        )
                    }
                }
                if (beams[j + 1].size > beamWidth) {
                    beams[j + 1] = uniqueCandidates(beams[j + 1], beamWidth).toMutableList()
                }
            }
        }
        return uniqueCandidates(beams[n].filter { it.segments.size > 1 }, beamWidth)
    }

    fun candidates(
        input: String,
        limit: Int = 8,
        prevContext: String? = null,
        allowRules: Boolean = true,
        allowSegmentation: Boolean = true,
    ): List<MyanglishCandidate> {
        if (!loaded) ensureLoaded()
        val k = normalizeKey(input)
        if (k.isEmpty() || k.length > 96 || !LATIN_KEY_RE.matches(k)) return emptyList()
        val prevTokens = extractPrevTokens(prevContext)
        val exact = exact(k, limit, prevContext)
        val segmented = if (allowSegmentation && exact.isEmpty()) segment(k, 20, prevTokens) else emptyList()
        val rules = if (allowRules && exact.isEmpty()) ruleCandidates(k, limit, prevContext) else emptyList()
        return uniqueCandidates(exact + segmented + rules, limit)
    }

    fun prefix(input: String, limit: Int = 6, prevContext: String? = null): List<MyanglishCandidate> {
        if (!loaded) ensureLoaded()
        val k = normalizeKey(input)
        if (k.isEmpty() || k.length > 48 || !LATIN_KEY_RE.matches(k)) return emptyList()
        val start = lookup(k) ?: return emptyList()
        val prevTokens = extractPrevTokens(prevContext)
        val queue = ArrayDeque<Pair<TrieNode, String>>()
        queue.add(start to k)
        val out = ArrayList<MyanglishCandidate>()
        var visits = 0
        while (queue.isNotEmpty() && visits < 2500) {
            visits++
            val (n, curKey) = queue.removeFirst()
            for (c in entriesToCandidates(n, curKey, prevTokens)) {
                out.add(
                    c.copy(
                        cost = c.cost + (curKey.length - k.length) * 0.22,
                        source = if (curKey == k) c.source else "prefix",
                    )
                )
            }
            if (curKey.length - k.length < 24) {
                for ((ch, child) in n.next) {
                    queue.add(child to (curKey + ch))
                }
            }
        }
        return uniqueCandidates(out, limit)
    }

    private fun isProtectedToken(s: String, mode: String): Boolean {
        if (s.startsWith("http://", true) || s.startsWith("https://", true) || s.startsWith("www.", true) || s.contains('@')) {
            return true
        }
        if (mode != "mixed") return false
        val low = s.lowercase()
        if (low in ENGLISH_PROTECTED) return true
        return s.length >= 2 && s.all { it in 'A'..'Z' }
    }

    private fun convertLatinRun(words: List<String>, gaps: List<String>, mode: String): String {
        val n = words.size
        data class RunBeam(val text: String, val cost: Double, val segments: List<String>, val lastMY: Boolean)
        val beams = Array<MutableList<RunBeam>>(n + 1) { ArrayList() }
        beams[0].add(RunBeam("", 0.0, emptyList(), false))

        for (i in 0 until n) {
            if (beams[i].isEmpty()) continue
            val raw = words[i]
            val prot = isProtectedToken(raw, mode)
            val single = if (prot) emptyList() else candidates(raw, limit = 6, allowRules = mode != "mixed", allowSegmentation = mode != "mixed")
            val options = ArrayList<TupleOption>()
            for (c in single) options.add(TupleOption(c.text, c.cost, c.segments, i + 1, true))
            options.add(TupleOption(raw, if (prot) 0.0 else 16.0, emptyList(), i + 1, false))

            val joinedSb = StringBuilder()
            for (j in i until min(n, i + 10)) {
                if (isProtectedToken(words[j], mode) && words[j].lowercase() !in SOFT_ENGLISH) break
                joinedSb.append(normalizeKey(words[j]))
                val joined = joinedSb.toString()
                if (joined.length > maxKeyLen) break
                if (j == i) continue
                for (c in exact(joined, 6)) {
                    options.add(TupleOption(c.text, c.cost, c.segments, j + 1, true))
                }
            }

            for (p in beams[i]) {
                val lastSeg = p.segments.lastOrNull()
                for (c in options) {
                    val firstSeg = c.segments.firstOrNull()
                    val sep = if (i == 0 || (p.lastMY && c.isMY)) "" else (gaps.getOrNull(i - 1) ?: " ")
                    val ctxBonus = if (c.isMY && p.lastMY && lastSeg != null && firstSeg != null) {
                        (contextPairs["$lastSeg\u0000$firstSeg"] ?: 0) * 0.35
                    } else 0.0
                    val cost = p.cost + c.cost + if (c.isMY && p.lastMY) 0.4 - ctxBonus else 0.0
                    beams[c.end].add(RunBeam(p.text + sep + c.text, cost, p.segments + c.segments, c.isMY))
                }
            }
            for (j in (i + 1)..min(n, i + 10)) {
                if (beams[j].size > 20) {
                    beams[j] = beams[j].sortedBy { it.cost }.take(20).toMutableList()
                }
            }
        }
        return beams[n].minByOrNull { it.cost }?.text ?: words.joinToString(" ")
    }

    private data class TupleOption(
        val text: String,
        val cost: Double,
        val segments: List<String>,
        val end: Int,
        val isMY: Boolean,
    )

    fun convert(input: String, mode: String = "myanglish"): String {
        if (!loaded) ensureLoaded()
        val tokens = TOKEN_RE.findAll(input).map { it.value }.toList()
        val latinTokenRe = Regex("^[A-Za-z]+(?:['’][A-Za-z]+)*[123]?$")
        val out = StringBuilder()
        var i = 0
        while (i < tokens.size) {
            val t = tokens[i]
            if (latinTokenRe.matches(t)) {
                val words = ArrayList<String>()
                val gaps = ArrayList<String>()
                words.add(t)
                var j = i + 1
                while (j + 1 < tokens.size && tokens[j].all { it == ' ' || it == '\t' } && latinTokenRe.matches(tokens[j + 1])) {
                    gaps.add(tokens[j])
                    words.add(tokens[j + 1])
                    j += 2
                }
                out.append(convertLatinRun(words, gaps, mode))
                i = j
            } else if (t == "\u1037" && i + 2 < tokens.size && tokens[i + 1].all { it == ' ' || it == '\t' } && latinTokenRe.matches(tokens[i + 2])) {
                out.append(t)
                i += 2
            } else {
                out.append(t)
                i++
            }
        }
        return out.toString()
    }

    fun compose(
        input: String,
        mode: String = "myanglish",
        prevMyanmarContext: String? = null,
        limit: Int = 8,
    ): MyanglishComposeResult {
        if (!loaded) ensureLoaded()
        val trimmed = input.trim()
        if (trimmed.contains(' ')) {
            val joined = candidates(trimmed, limit = limit, prevContext = prevMyanmarContext, allowRules = false)
            val converted = convert(trimmed, mode)
            val combined = ArrayList<MyanglishCandidate>(joined.size + 1)
            combined.addAll(joined)
            if (converted.isNotEmpty() && converted != trimmed) {
                combined.add(
                    MyanglishCandidate(
                        text = converted,
                        cost = 0.75,
                        source = "segmented",
                        key = normalizeKey(trimmed),
                        segments = listOf(converted),
                    )
                )
            }
            val finalCands = uniqueCandidates(combined, limit)
            return MyanglishComposeResult(input, finalCands.firstOrNull()?.text ?: input, finalCands)
        }
        val cands = uniqueCandidates(
            candidates(input, limit = limit, prevContext = prevMyanmarContext) +
                prefix(input, limit = limit, prevContext = prevMyanmarContext),
            limit,
        )
        return MyanglishComposeResult(input, cands.firstOrNull()?.text ?: input, cands)
    }
}
