package com.nekofolio.keyboard.engine

import android.content.Context
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.Executors

data class OfflineDictEntry(
    val headword: String,
    val ipa: String,
    val pos: String,
    val definition: String,
    val example: String,
    val source: String,
)

/**
 * High-Speed, Low-RAM Built-in Offline Dictionary Engine for Neko Keyboard Android!
 *
 * Improvements over v1.3:
 *  - Process-wide shared index (zero duplicate loading between IME service & Companion App)
 *  - 2-Phase fast startup: Pāḷi (12k) + Ornagai EN<->MY (111k) ready in ~300ms; WordNet (212k) follows in background
 *  - Bucketed first-letter lookup (up to 26x faster search, zero OOM from 320k+ eagerly allocated DTO objects)
 *  - Morphological stemmer ("running"->"run", "studied"->"study", "books"->"book") & 1-edit typo fallback
 *  - True Myanmar -> English reverse lookup across Ornagai & Pāḷi lexicons
 */
class OfflineDictionaryEngine(context: Context) {

    private val appContext: Context = context.applicationContext

    val totalEntryCount: Int
        get() = SharedStore.ornagaiCount + SharedStore.paliCount + SharedStore.wordnetCount

    val ornagaiEntryCount: Int get() = SharedStore.ornagaiCount
    val wordnetEntryCount: Int get() = SharedStore.wordnetCount
    val paliEntryCount: Int get() = SharedStore.paliCount

    val isPrimaryReady: Boolean
        get() = SharedStore.primaryLoaded

    val isSecondaryReady: Boolean
        get() = SharedStore.wordnetLoaded

    fun ensureLoaded() {
        SharedStore.ensurePrimaryLoaded(appContext)
        SharedStore.ensureSecondaryLoadedAsync(appContext)
    }

    fun ensureAllLoadedSync() {
        SharedStore.ensurePrimaryLoaded(appContext)
        SharedStore.ensureSecondaryLoadedSync(appContext)
    }

    fun preloadAsync(onReady: (() -> Unit)? = null) {
        if (onReady != null) {
            if (SharedStore.primaryLoaded && SharedStore.wordnetLoaded) {
                onReady()
            } else {
                if (SharedStore.primaryLoaded) onReady() else SharedStore.addListener(onReady)
                if (!SharedStore.wordnetLoaded) SharedStore.addSecondaryListener(onReady)
            }
        }
        SharedStore.startBackgroundLoad(appContext)
    }

    fun getAllEnglishHeadwords(): List<String> {
        SharedStore.ensurePrimaryLoaded(appContext)
        val set = LinkedHashSet<String>(90000)
        for (bucket in SharedStore.ornagaiBuckets.values) {
            for (raw in bucket) {
                val tab = raw.indexOf('\t')
                if (tab <= 1) continue
                val hw = raw.substring(0, tab).trim()
                if (hw.length in 2..24 && hw.all { it.isLetter() || it == '\'' || it == '-' }) {
                    set.add(hw)
                }
            }
        }
        for (raw in SharedStore.paliRawLines) {
            val tab = raw.indexOf('\t')
            if (tab > 1) {
                val hw = raw.substring(0, tab).trim()
                if (hw.length in 2..24) set.add(hw)
            }
        }
        return set.toList()
    }

    fun search(query: String, limit: Int = 24): List<OfflineDictEntry> {
        SharedStore.ensurePrimaryLoaded(appContext)
        val q = query.trim().lowercase()
        if (q.isEmpty()) return emptyList()

        val isMyanmarQuery = q.any { it.code in 0x1000..0x109F }
        if (isMyanmarQuery) {
            return searchMyanmar(q, limit)
        }

        val results = searchEnglishBuckets(q, limit)
        if (results.isNotEmpty()) return results

        // Morphological stem fallback (e.g. "running" -> "run", "happiness" -> "happy", "books" -> "book")
        for (stem in englishStemCandidates(q)) {
            val stemHits = searchEnglishBuckets(stem, limit)
            if (stemHits.isNotEmpty()) return stemHits
        }

        // Light 1-typo fuzzy recovery inside bucket q[0]
        if (q.length >= 4) {
            val bucket = SharedStore.ornagaiBuckets[q[0]] ?: emptyList()
            val fuzzy = ArrayList<OfflineDictEntry>(8)
            var checked = 0
            for (raw in bucket) {
                if (checked++ > 4500 || fuzzy.size >= 8) break
                val tab = raw.indexOf('\t')
                if (tab <= 2) continue
                val hw = raw.substring(0, tab)
                val hwLow = hw.lowercase()
                if (kotlin.math.abs(hwLow.length - q.length) <= 1 && isOneEditAway(hwLow, q)) {
                    parseRawLine(raw, "Ornagai EN→MY")?.let { fuzzy.add(it) }
                }
            }
            if (fuzzy.isNotEmpty()) return fuzzy
        }

        return emptyList()
    }

    private fun searchMyanmar(q: String, limit: Int): List<OfflineDictEntry> {
        val exact = ArrayList<OfflineDictEntry>(8)
        val hits = ArrayList<OfflineDictEntry>(limit)

        // 1. Pāḷi -> Myanmar matches first
        for (raw in SharedStore.paliRawLines) {
            if (exact.size + hits.size >= limit) break
            if (!raw.contains(q)) continue
            val parts = raw.split('\t')
            if (parts.size >= 2) {
                val ro = parts[0].trim()
                val mm = parts[1].trim()
                val entry = OfflineDictEntry(ro, "", "pāḷi", mm, "", "Pāḷi Lexicon")
                if (mm == q) exact.add(entry) else hits.add(entry)
            }
        }

        // 2. Reverse search inside Ornagai definitions
        for (bucket in SharedStore.ornagaiBuckets.values) {
            if (exact.size + hits.size >= limit) break
            for (raw in bucket) {
                if (exact.size + hits.size >= limit) break
                if (raw.contains(q)) {
                    parseRawLine(raw, "Ornagai MY↔EN")?.let { entry ->
                        if (entry.definition.trim() == q || entry.headword == q) {
                            exact.add(entry)
                        } else {
                            hits.add(entry)
                        }
                    }
                }
            }
        }

        return (exact + hits).take(limit)
    }

    private fun searchEnglishBuckets(q: String, limit: Int): List<OfflineDictEntry> {
        val exact = ArrayList<OfflineDictEntry>(8)
        val prefix = ArrayList<OfflineDictEntry>(limit)
        val contains = ArrayList<OfflineDictEntry>(8)

        fun scanBucket(list: List<String>?, sourceLabel: String, exactOnlyLimit: Int = 8) {
            if (list == null) return
            for (raw in list) {
                val tab = raw.indexOf('\t')
                if (tab <= 0) continue
                val hwLow = raw.substring(0, tab).trim().lowercase()
                when {
                    hwLow == q && exact.size < exactOnlyLimit -> parseRawLine(raw, sourceLabel)?.let { exact.add(it) }
                    hwLow.startsWith(q) && prefix.size < limit -> parseRawLine(raw, sourceLabel)?.let { prefix.add(it) }
                    q.length >= 3 && contains.size < 8 && exact.isEmpty() && hwLow.contains(q) -> {
                        parseRawLine(raw, sourceLabel)?.let { contains.add(it) }
                    }
                }
                if (exact.size >= exactOnlyLimit && exact.size + prefix.size >= limit) break
            }
        }

        val bucketKey = q[0]
        scanBucket(SharedStore.ornagaiBuckets[bucketKey], "Ornagai EN→MY", exactOnlyLimit = 6)

        // Check WordNet exact matches too so rich EN definitions appear even when Ornagai has prefix hits
        if (SharedStore.wordnetLoaded) {
            scanBucket(SharedStore.wordnetBuckets[bucketKey], "WordNet EN", exactOnlyLimit = 10)
        }

        // Also include matching Roman Pāḷi dictionary words (e.g., metta, dhamma, nibbana)
        if (exact.size + prefix.size < limit) {
            for (raw in SharedStore.paliRawLines) {
                val tab = raw.indexOf('\t')
                if (tab <= 0) continue
                val ro = raw.substring(0, tab).trim()
                val roLow = ro.lowercase()
                if (roLow == q || roLow.startsWith(q)) {
                    val mm = raw.substring(tab + 1).trim()
                    val e = OfflineDictEntry(ro, "", "pāḷi", mm, "", "Pāḷi 12k")
                    if (roLow == q) exact.add(e) else if (prefix.size < limit) prefix.add(e)
                }
            }
        }

        // Cross-bucket substring fallback (e.g. searching phrase/compound or inner word >= 4 chars)
        if (exact.isEmpty() && prefix.isEmpty() && contains.isEmpty() && q.length >= 4) {
            for (bucket in SharedStore.ornagaiBuckets.values) {
                if (contains.size >= limit) break
                for (raw in bucket) {
                    val tab = raw.indexOf('\t')
                    if (tab <= 0) continue
                    val hwLow = raw.substring(0, tab).lowercase()
                    if (hwLow.contains(q)) {
                        parseRawLine(raw, "Ornagai EN→MY")?.let { contains.add(it) }
                        if (contains.size >= limit) break
                    }
                }
            }
        }

        return (exact + prefix + contains).take(limit)
    }

    private fun englishStemCandidates(q: String): List<String> {
        val cands = ArrayList<String>(4)
        if (q.length > 4 && q.endsWith("ing")) {
            val base = q.dropLast(3)
            cands.add(base)
            cands.add("${base}e")
            if (base.length >= 3 && base.last() == base[base.length - 2]) {
                cands.add(base.dropLast(1))
            }
        } else if (q.length > 4 && q.endsWith("ied")) {
            cands.add("${q.dropLast(3)}y")
        } else if (q.length > 3 && q.endsWith("ed")) {
            val base = q.dropLast(2)
            cands.add(base)
            cands.add("${base}e")
        } else if (q.length > 4 && q.endsWith("ies")) {
            cands.add("${q.dropLast(3)}y")
        } else if (q.length > 3 && q.endsWith("es")) {
            cands.add(q.dropLast(2))
            cands.add(q.dropLast(1))
        } else if (q.length > 3 && q.endsWith("s") && !q.endsWith("ss")) {
            cands.add(q.dropLast(1))
        } else if (q.length > 5 && q.endsWith("ly")) {
            cands.add(q.dropLast(2))
        }
        return cands
    }

    private fun isOneEditAway(a: String, b: String): Boolean {
        if (a == b) return true
        val la = a.length
        val lb = b.length
        if (la == lb) {
            var diffs = 0
            for (i in 0 until la) {
                if (a[i] != b[i] && ++diffs > 1) return false
            }
            return diffs == 1
        }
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

    private fun parseRawLine(raw: String, sourceLabel: String): OfflineDictEntry? {
        val parts = raw.split('\t')
        if (parts.size < 4) return null
        val hw = parts[0].trim()
        val def = parts[3].trim()
        if (hw.isEmpty() || def.isEmpty()) return null
        return OfflineDictEntry(
            headword = hw,
            ipa = parts.getOrNull(1)?.trim().orEmpty(),
            pos = parts.getOrNull(2)?.trim().orEmpty(),
            definition = def,
            example = parts.getOrNull(4)?.trim().orEmpty(),
            source = sourceLabel,
        )
    }

    private object SharedStore {
        private val loaderExecutor = Executors.newSingleThreadExecutor()
        private val listeners = CopyOnWriteArrayList<() -> Unit>()
        private val secondaryListeners = CopyOnWriteArrayList<() -> Unit>()

        @Volatile
        var primaryLoaded: Boolean = false
            private set

        @Volatile
        var wordnetLoaded: Boolean = false
            private set

        @Volatile
        var ornagaiCount: Int = 0
            private set

        @Volatile
        var wordnetCount: Int = 0
            private set

        @Volatile
        var paliCount: Int = 0
            private set

        val ornagaiBuckets = ConcurrentHashMap<Char, ArrayList<String>>(32)
        val wordnetBuckets = ConcurrentHashMap<Char, ArrayList<String>>(32)

        @Volatile
        var paliRawLines: List<String> = emptyList()
            private set

        fun addListener(cb: () -> Unit) {
            listeners.add(cb)
        }

        fun addSecondaryListener(cb: () -> Unit) {
            secondaryListeners.add(cb)
        }

        fun startBackgroundLoad(context: Context) {
            loaderExecutor.execute {
                ensurePrimaryLoaded(context)
                ensureSecondaryLoadedSync(context)
            }
        }

        fun ensurePrimaryLoaded(context: Context) {
            if (primaryLoaded) return
            synchronized(this) {
                if (primaryLoaded) return
                loadPali(context)
                loadBucketedTsv(context, "dictionaries/ornagai-en-my.tsv", ornagaiBuckets) { count ->
                    ornagaiCount = count
                }
                primaryLoaded = true
                val snapshot = listeners.toList()
                listeners.clear()
                snapshot.forEach {
                    try {
                        it()
                    } catch (_: Exception) {
                        // ignore listener error
                    }
                }
            }
        }

        fun ensureSecondaryLoadedAsync(context: Context) {
            if (wordnetLoaded) return
            loaderExecutor.execute { ensureSecondaryLoadedSync(context) }
        }

        fun ensureSecondaryLoadedSync(context: Context) {
            if (wordnetLoaded) return
            synchronized(wordnetBuckets) {
                if (wordnetLoaded) return
                loadBucketedTsv(context, "dictionaries/oewn-en.tsv", wordnetBuckets) { count ->
                    wordnetCount = count
                }
                wordnetLoaded = true
                val snapshot = secondaryListeners.toList()
                secondaryListeners.clear()
                snapshot.forEach {
                    try {
                        it()
                    } catch (_: Exception) {
                        // ignore listener error
                    }
                }
            }
        }

        private fun loadPali(context: Context) {
            try {
                val list = ArrayList<String>(12500)
                AssetDataOpener.openReader(context, "dictionaries/pali-words.tsv").use { br ->
                    var line = br.readLine()
                    while (line != null) {
                        if (line.indexOf('\t') > 0) {
                            list.add(line)
                        }
                        line = br.readLine()
                    }
                }
                paliRawLines = list
                paliCount = list.size
            } catch (_: Exception) {
                // ignore optional asset
            }
        }

        private fun loadBucketedTsv(
            context: Context,
            assetPath: String,
            targetBuckets: ConcurrentHashMap<Char, ArrayList<String>>,
            onCount: (Int) -> Unit,
        ) {
            var count = 0
            try {
                val localMap = HashMap<Char, ArrayList<String>>(32)
                AssetDataOpener.openReader(context, assetPath).use { br ->
                    var line = br.readLine()
                    while (line != null) {
                        val firstTab = line.indexOf('\t')
                        if (firstTab > 0) {
                            val key = line[0].lowercaseChar()
                            localMap.getOrPut(key) { ArrayList(2000) }.add(line)
                            count++
                        }
                        line = br.readLine()
                    }
                }
                targetBuckets.putAll(localMap)
                onCount(count)
            } catch (_: Exception) {
                onCount(count)
            }
        }
    }
}
