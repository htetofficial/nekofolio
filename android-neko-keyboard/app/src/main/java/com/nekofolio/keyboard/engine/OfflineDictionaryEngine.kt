package com.nekofolio.keyboard.engine

import android.content.Context
import java.io.BufferedReader
import java.io.InputStreamReader
import java.util.zip.GZIPInputStream

data class OfflineDictEntry(
    val headword: String,
    val ipa: String,
    val pos: String,
    val definition: String,
    val example: String,
    val source: String,
)

/**
 * 100% Built-in Offline Dictionary Engine inside Neko Keyboard APK!
 * Streams & searches:
 *  - `dictionaries/ornagai-en-my.tsv.gz` (English -> Myanmar Ornagai Dictionary)
 *  - `dictionaries/oewn-en.tsv.gz` (Open English WordNet Definitions & Examples)
 * Runs completely offline without internet, directly in Keyboard IME & Liquid Glass Companion App.
 */
class OfflineDictionaryEngine(private val context: Context) {

    @Volatile
    private var loaded: Boolean = false

    @Volatile
    private var ornagaiEntries: List<OfflineDictEntry> = emptyList()

    @Volatile
    private var wordnetEntries: List<OfflineDictEntry> = emptyList()

    var totalEntryCount: Int = 0
        private set

    fun ensureLoaded() {
        if (loaded) return
        synchronized(this) {
            if (loaded) return
            val ornagai = loadTsvAsset("dictionaries/ornagai-en-my.tsv.gz", "Ornagai EN→MY")
            val wordnet = loadTsvAsset("dictionaries/oewn-en.tsv.gz", "WordNet EN")
            ornagaiEntries = ornagai
            wordnetEntries = wordnet
            totalEntryCount = ornagai.size + wordnet.size
            loaded = true
        }
    }

    fun getAllEnglishHeadwords(): List<String> {
        ensureLoaded()
        val set = LinkedHashSet<String>(ornagaiEntries.size + 40000)
        for (e in ornagaiEntries) {
            if (e.headword.length in 2..24 && e.headword.all { it.isLetter() || it == '\'' || it == '-' }) {
                set.add(e.headword)
            }
        }
        var wnCount = 0
        for (e in wordnetEntries) {
            if (wnCount > 65000) break
            if (e.headword.length in 2..24 && !e.headword.contains(' ') && e.headword.all { it.isLetter() }) {
                set.add(e.headword)
                wnCount++
            }
        }
        return set.toList()
    }

    fun search(query: String, limit: Int = 24): List<OfflineDictEntry> {
        ensureLoaded()
        val q = query.trim().lowercase()
        if (q.isEmpty()) return emptyList()

        val isMyanmarQuery = q.any { it.code in 0x1000..0x109F }
        val exact = ArrayList<OfflineDictEntry>(8)
        val prefix = ArrayList<OfflineDictEntry>(limit)
        val bodyHit = ArrayList<OfflineDictEntry>(limit)

        fun scanList(list: List<OfflineDictEntry>, capScan: Int) {
            var checked = 0
            for (entry in list) {
                if (exact.size + prefix.size >= limit && !isMyanmarQuery) break
                if (checked++ >= capScan) break
                val hw = entry.headword.lowercase()
                if (!isMyanmarQuery) {
                    when {
                        hw == q -> exact.add(entry)
                        hw.startsWith(q) && prefix.size < limit -> prefix.add(entry)
                        bodyHit.size < 8 && q.length >= 4 && hw.contains(q) -> bodyHit.add(entry)
                    }
                } else {
                    if (entry.definition.contains(q) || entry.headword.contains(q)) {
                        if (exact.size + prefix.size < limit) prefix.add(entry)
                    }
                }
            }
        }

        scanList(ornagaiEntries, ornagaiEntries.size)
        if (exact.size + prefix.size < limit && !isMyanmarQuery) {
            scanList(wordnetEntries, wordnetEntries.size)
        }
        return (exact + prefix + bodyHit).take(limit)
    }

    private fun loadTsvAsset(assetPath: String, sourceLabel: String): List<OfflineDictEntry> {
        val out = ArrayList<OfflineDictEntry>(32000)
        try {
            context.assets.open(assetPath).use { raw ->
                GZIPInputStream(raw).use { gz ->
                    BufferedReader(InputStreamReader(gz, Charsets.UTF_8)).use { br ->
                        var line = br.readLine()
                        while (line != null) {
                            if (line.isNotEmpty()) {
                                val parts = line.split('\t')
                                if (parts.size >= 4) {
                                    val hw = parts[0].trim()
                                    if (hw.isNotEmpty()) {
                                        out.add(
                                            OfflineDictEntry(
                                                headword = hw,
                                                ipa = parts.getOrNull(1)?.trim().orEmpty(),
                                                pos = parts.getOrNull(2)?.trim().orEmpty(),
                                                definition = parts.getOrNull(3)?.trim().orEmpty(),
                                                example = parts.getOrNull(4)?.trim().orEmpty(),
                                                source = sourceLabel,
                                            )
                                        )
                                    }
                                }
                            }
                            line = br.readLine()
                        }
                    }
                }
            }
        } catch (_: Exception) {
            // graceful empty fallback
        }
        return out
    }
}
