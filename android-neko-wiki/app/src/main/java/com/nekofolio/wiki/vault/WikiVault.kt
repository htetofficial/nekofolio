package com.nekofolio.wiki.vault

import android.content.Context
import com.nekofolio.wiki.model.GlossaryEntry
import com.nekofolio.wiki.model.OfflinePackInfo
import com.nekofolio.wiki.model.WikiArticle
import com.nekofolio.wiki.model.WikiCategory
import com.nekofolio.wiki.model.WikiFlashcard
import com.nekofolio.wiki.model.WikiInfoboxRow
import com.nekofolio.wiki.model.WikiSection
import com.nekofolio.wiki.model.WikiWiktionary
import com.nekofolio.wiki.model.WikiWordPart
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.text.Normalizer

class WikiVault(private val context: Context) {

    private val customFile = File(context.filesDir, "neko_wiki_custom.json")
    private val bookmarksFile = File(context.filesDir, "neko_wiki_bookmarks.json")
    private val liveArticlesFile = File(context.filesDir, "neko_wiki_live_articles.json")
    private val liveGlossaryFile = File(context.filesDir, "neko_wiki_live_glossary.json")

    var categories: List<WikiCategory> = emptyList()
        private set
    var packs: List<OfflinePackInfo> = emptyList()
        private set
    var glossaryCategories: Map<String, String> = linkedMapOf()
        private set
    var glossaryEntries: List<GlossaryEntry> = emptyList()
        private set
    var liveFeedVersion: String = ""
        private set

    private var seedArticles: List<WikiArticle> = emptyList()
    private val liveArticles = mutableListOf<WikiArticle>()
    private val customArticles = mutableListOf<WikiArticle>()
    val bookmarks = mutableSetOf<String>()

    init {
        loadSeed()
        loadLiveCache()
        loadCustomArticles()
        loadBookmarks()
    }

    companion object {
        private val LIVE_FEED_URLS = listOf(
            "https://raw.githubusercontent.com/htetofficial/nekofolio/main/public/wiki/live-feed.json",
            "https://htetofficial.github.io/nekofolio/wiki/live-feed.json",
        )
        private val WIKILINK_REGEX = Regex("\\[\\[([a-z0-9-]+)(?:\\|[^\\]]+)?\\]\\]", RegexOption.IGNORE_CASE)

        /** Neko Myanmar Standard (NMS-1.0) Canonical Syllable Normalizer */
        fun normalizeMyanmarNms(input: String): String {
            if (input.isEmpty()) return ""
            var s = Normalizer.normalize(input, Normalizer.Form.NFC)
            s = s.replace("မနြ်မာ", "မြန်မာ").replace("မန်ြမာ", "မြန်မာ").replace("ပည်ြထောင်စု", "ပြည်ထောင်စု")
            s = s.replace(Regex("\u1031([\u103B\u103C\u103D\u103E]+)"), "$1\u1031")
            s = s.replace("\u103C\u103B", "\u103B\u103C")
            s = s.replace(Regex("\u103D([\u103B\u103C])"), "$1\u103D")
            s = s.replace(Regex("\u103E([\u103B\u103C\u103D])"), "$1\u103E")
            s = s.replace("\u103A\u1037", "\u1037\u103A")
            s = s.replace(Regex("\u103A([\u103B-\u103E])"), "$1\u103A")
            s = s.replace("\u1036\u1037", "\u1037\u1036")
            return s
        }

        fun slugify(raw: String): String {
            val cleaned = raw.lowercase()
                .trim()
                .replace(Regex("[^a-z0-9\\s-]"), "")
                .replace(Regex("\\s+"), "-")
                .replace(Regex("-+"), "-")
                .trim('-')
            return if (cleaned.isNotEmpty()) cleaned else "custom-${System.currentTimeMillis()}"
        }
    }

    @Synchronized
    fun getAllArticles(): List<WikiArticle> {
        val merged = LinkedHashMap<String, WikiArticle>()
        for (a in seedArticles) merged[a.id] = a
        for (l in liveArticles) merged[l.id] = l.copy(isLive = true, isCustom = false)
        for (c in customArticles) merged[c.id] = c.copy(isCustom = true, isLive = false)
        return merged.values.sortedByDescending { it.isCustom }
    }

    @Synchronized
    fun getArticleById(id: String): WikiArticle? {
        return customArticles.firstOrNull { it.id == id }?.copy(isCustom = true, isLive = false)
            ?: liveArticles.firstOrNull { it.id == id }?.copy(isLive = true, isCustom = false)
            ?: seedArticles.firstOrNull { it.id == id }
    }

    fun searchGlossary(query: String, categoryKey: String = "all"): List<GlossaryEntry> {
        val q = normalizeMyanmarNms(query).trim().lowercase()
        return glossaryEntries.filter { e ->
            (categoryKey == "all" || e.category == categoryKey) &&
                (q.isEmpty() ||
                    e.en.lowercase().contains(q) ||
                    normalizeMyanmarNms(e.my).lowercase().contains(q) ||
                    normalizeMyanmarNms(e.definition).lowercase().contains(q) ||
                    normalizeMyanmarNms(e.example).lowercase().contains(q))
        }
    }

    fun syncLiveFeedBlocking(): Pair<Boolean, String> {
        return try {
            val feedJson = fetchFirstJson(LIVE_FEED_URLS) ?: return Pair(false, "Offline (using local vault)")
            val version = feedJson.optString("feedVersion", "live")

            val artUrls = jsonArrayToList(feedJson.optJSONArray("articlesUrls")).filter { it.startsWith("http") }
            val glossUrls = jsonArrayToList(feedJson.optJSONArray("glossaryUrls")).filter { it.startsWith("http") }

            val artRoot = if (artUrls.isNotEmpty()) fetchFirstJson(artUrls) else null
            val glossRoot = if (glossUrls.isNotEmpty()) fetchFirstJson(glossUrls) else null

            synchronized(this) {
                if (artRoot != null) {
                    val arr = artRoot.optJSONArray("articles") ?: JSONArray()
                    val parsed = (0 until arr.length()).mapNotNull { idx ->
                        arr.optJSONObject(idx)?.let { parseArticle(it, isCustom = false, isLive = true) }
                    }.filter { it.id.isNotBlank() }
                    if (parsed.isNotEmpty()) {
                        liveArticles.clear()
                        liveArticles.addAll(parsed)
                        try {
                            liveArticlesFile.writeText(artRoot.toString(), Charsets.UTF_8)
                        } catch (_: Exception) {}
                    }
                }
                if (glossRoot != null && glossRoot.has("entries")) {
                    parseGlossaryRoot(glossRoot)
                    try {
                        liveGlossaryFile.writeText(glossRoot.toString(), Charsets.UTF_8)
                    } catch (_: Exception) {}
                }
                liveFeedVersion = version
            }
            Pair(true, "Synced v$version (${getAllArticles().size} articles · ${glossaryEntries.size} glossary)")
        } catch (_: Exception) {
            Pair(false, "Offline (using cached vault)")
        }
    }

    private fun fetchFirstJson(urls: List<String>): JSONObject? {
        for (rawUrl in urls) {
            var conn: HttpURLConnection? = null
            try {
                conn = (URL(rawUrl).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 6000
                    readTimeout = 8000
                    useCaches = false
                    requestMethod = "GET"
                    setRequestProperty("Accept", "application/json")
                }
                if (conn.responseCode in 200..299) {
                    val text = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                    return JSONObject(text)
                }
            } catch (_: Exception) {
            } finally {
                conn?.disconnect()
            }
        }
        return null
    }

    fun getCategory(id: String): WikiCategory? = categories.firstOrNull { it.id == id }

    fun search(query: String, categoryId: String = "all", scope: String = "all"): List<WikiArticle> {
        val normQ = normalizeMyanmarNms(query).trim().lowercase()
        var list = getAllArticles()
        if (scope == "custom") list = list.filter { it.isCustom }
        else if (scope == "bookmarks") list = list.filter { bookmarks.contains(it.id) }
        if (categoryId != "all") list = list.filter { it.category == categoryId }
        if (normQ.isEmpty()) return list

        return list.mapNotNull { art ->
            var score = 0
            if (normalizeMyanmarNms(art.titleMy).lowercase().contains(normQ)) score += 10
            if (art.titleEn.lowercase().contains(normQ)) score += 10
            if (art.id.contains(normQ)) score += 8
            if (art.tags.any { normalizeMyanmarNms(it).lowercase().contains(normQ) }) score += 6
            if (normalizeMyanmarNms(art.leadMy).lowercase().contains(normQ)) score += 4
            if (art.leadEn.lowercase().contains(normQ)) score += 4
            if (art.wiktionary?.term?.lowercase()?.contains(normQ) == true) score += 5
            if (art.sections.any {
                    normalizeMyanmarNms(it.bodyMy).lowercase().contains(normQ) ||
                        it.bodyEn.lowercase().contains(normQ)
                }
            ) score += 2
            if (score > 0) Pair(art, score) else null
        }.sortedByDescending { it.second }.map { it.first }
    }

    fun extractWikiLinks(art: WikiArticle): List<String> {
        val out = linkedSetOf<String>()
        out.addAll(art.links)
        val chunks = mutableListOf(art.leadMy, art.leadEn, art.simpleMy)
        art.sections.forEach {
            chunks.add(it.bodyMy)
            chunks.add(it.bodyEn)
        }
        chunks.forEach { text ->
            WIKILINK_REGEX.findAll(text).forEach { m ->
                out.add(m.groupValues[1].lowercase())
            }
        }
        out.remove(art.id)
        return out.toList()
    }

    fun computeBacklinks(targetId: String): List<WikiArticle> {
        return getAllArticles().filter { it.id != targetId && extractWikiLinks(it).contains(targetId) }
    }

    fun saveCustomArticle(article: WikiArticle, replaceOriginalId: String? = null): WikiArticle {
        val fixed = article.copy(
            titleMy = normalizeMyanmarNms(article.titleMy),
            leadMy = normalizeMyanmarNms(article.leadMy),
            simpleMy = normalizeMyanmarNms(article.simpleMy),
            sections = article.sections.map {
                it.copy(
                    headingMy = normalizeMyanmarNms(it.headingMy),
                    bodyMy = normalizeMyanmarNms(it.bodyMy)
                )
            },
            isCustom = true,
        )
        customArticles.removeAll { it.id == fixed.id || (!replaceOriginalId.isNullOrEmpty() && it.id == replaceOriginalId) }
        customArticles.add(0, fixed)
        persistCustomArticles()
        return fixed
    }

    fun deleteCustomArticle(id: String) {
        customArticles.removeAll { it.id == id }
        persistCustomArticles()
    }

    fun toggleBookmark(id: String): Boolean {
        val added = if (bookmarks.contains(id)) {
            bookmarks.remove(id)
            false
        } else {
            bookmarks.add(id)
            true
        }
        try {
            val arr = JSONArray()
            bookmarks.forEach { arr.put(it) }
            bookmarksFile.writeText(arr.toString())
        } catch (_: Exception) {}
        return added
    }

    fun buildMarkdown(art: WikiArticle): String {
        val sb = StringBuilder()
        sb.append("# ${art.titleMy} (${art.titleEn})\n\n")
        if (art.leadMy.isNotBlank()) sb.append("${art.leadMy}\n\n")
        if (art.leadEn.isNotBlank()) sb.append("${art.leadEn}\n\n")
        if (art.simpleMy.isNotBlank()) sb.append("**Simple Myanmar:** ${art.simpleMy}\n\n")
        art.sections.forEach { sec ->
            sb.append("## ${sec.headingMy.ifBlank { sec.headingEn }}\n")
            if (sec.bodyMy.isNotBlank()) sb.append("${sec.bodyMy}\n\n")
            if (sec.bodyEn.isNotBlank()) sb.append("${sec.bodyEn}\n\n")
        }
        if (art.citations.isNotEmpty()) {
            sb.append("## Citations\n")
            art.citations.forEachIndexed { i, c -> sb.append("${i + 1}. $c\n") }
        }
        return sb.toString()
    }

    fun exportAllPackJson(): String {
        val root = JSONObject()
        root.put("schema", "nekowiki-pack-v1")
        root.put("exportedAt", System.currentTimeMillis())
        val arr = JSONArray()
        getAllArticles().forEach { arr.put(articleToJson(it)) }
        root.put("articles", arr)
        return root.toString(2)
    }

    fun importPackOrMarkdown(raw: String, filenameHint: String = ""): Int {
        val trimmed = raw.trim()
        if (filenameHint.endsWith(".md", ignoreCase = true) || trimmed.startsWith("#")) {
            val title = Regex("^#\\s+(.+)", RegexOption.MULTILINE).find(trimmed)?.groupValues?.getOrNull(1)?.trim()
                ?: filenameHint.removeSuffix(".md").ifBlank { "Imported Article" }
            val slug = slugify(title)
            saveCustomArticle(
                WikiArticle(
                    id = slug,
                    titleMy = normalizeMyanmarNms(title),
                    titleEn = title,
                    subtitleMy = "Markdown မှ ထည့်သွင်းထားသော ဆောင်းပါး",
                    subtitleEn = "Imported Markdown Article",
                    category = "education",
                    readingMinutes = 4,
                    difficulty = "Community",
                    offlinePackId = "custom",
                    tags = listOf("imported", "markdown"),
                    leadMy = normalizeMyanmarNms(trimmed.take(260)),
                    leadEn = "",
                    simpleMy = "",
                    wiktionary = null,
                    sections = listOf(WikiSection("၁။ အပြည့်အစုံ", "1. Content", normalizeMyanmarNms(trimmed), "")),
                    links = emptyList(),
                    citations = emptyList(),
                    flashcards = emptyList(),
                    isCustom = true,
                )
            )
            return 1
        }

        val arr = if (trimmed.startsWith("[")) JSONArray(trimmed) else JSONObject(trimmed).optJSONArray("articles") ?: JSONArray()
        var count = 0
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            val parsed = parseArticle(obj, isCustom = true)
            if (parsed.id.isNotBlank()) {
                saveCustomArticle(parsed)
                count++
            }
        }
        return count
    }

    private fun loadSeed() {
        val jsonStr = context.assets.open("neko_wiki_seed.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
        val root = JSONObject(jsonStr)

        val catArr = root.optJSONArray("categories") ?: JSONArray()
        val cats = mutableListOf<WikiCategory>()
        for (i in 0 until catArr.length()) {
            val o = catArr.getJSONObject(i)
            cats.add(
                WikiCategory(
                    id = o.optString("id"),
                    nameMy = o.optString("nameMy"),
                    nameEn = o.optString("nameEn"),
                    icon = o.optString("icon", "📚"),
                    colorHex = o.optString("color", "#0F766E"),
                    descMy = o.optString("descMy"),
                    descEn = o.optString("descEn"),
                )
            )
        }
        categories = cats

        val packArr = root.optJSONArray("offlinePacks") ?: JSONArray()
        val pkList = mutableListOf<OfflinePackInfo>()
        for (i in 0 until packArr.length()) {
            val o = packArr.getJSONObject(i)
            pkList.add(
                OfflinePackInfo(
                    id = o.optString("id"),
                    titleMy = o.optString("titleMy"),
                    titleEn = o.optString("titleEn"),
                    sizeLabel = o.optString("sizeLabel"),
                    articleIds = jsonArrayToList(o.optJSONArray("articleIds")),
                    descMy = o.optString("descMy"),
                )
            )
        }
        packs = pkList

        val artArr = root.optJSONArray("articles") ?: JSONArray()
        val arts = mutableListOf<WikiArticle>()
        for (i in 0 until artArr.length()) {
            arts.add(parseArticle(artArr.getJSONObject(i), isCustom = false, isLive = false))
        }
        seedArticles = arts

        root.optJSONObject("contemporaryGlossary")?.let { parseGlossaryRoot(it) }
    }

    private fun parseGlossaryRoot(root: JSONObject) {
        val catObj = root.optJSONObject("categories")
        if (catObj != null) {
            val map = linkedMapOf<String, String>()
            val keys = catObj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                map[k] = catObj.optString(k, k)
            }
            glossaryCategories = map
        }
        val entArr = root.optJSONArray("entries") ?: return
        val list = mutableListOf<GlossaryEntry>()
        for (i in 0 until entArr.length()) {
            val o = entArr.optJSONObject(i) ?: continue
            list.add(
                GlossaryEntry(
                    category = o.optString("category"),
                    en = o.optString("en"),
                    my = o.optString("my"),
                    definition = o.optString("definition"),
                    example = o.optString("example"),
                    linkedArticleId = o.optString("linkedArticleId"),
                )
            )
        }
        if (list.isNotEmpty()) {
            glossaryEntries = list
        }
    }

    private fun loadLiveCache() {
        if (liveArticlesFile.exists()) {
            try {
                val root = JSONObject(liveArticlesFile.readText(Charsets.UTF_8))
                val arr = root.optJSONArray("articles") ?: JSONArray()
                val parsed = (0 until arr.length()).mapNotNull { idx ->
                    arr.optJSONObject(idx)?.let { parseArticle(it, isCustom = false, isLive = true) }
                }.filter { it.id.isNotBlank() }
                if (parsed.isNotEmpty()) {
                    liveArticles.clear()
                    liveArticles.addAll(parsed)
                }
                liveFeedVersion = root.optString("feedVersion", liveFeedVersion)
            } catch (_: Exception) {}
        }
        if (liveGlossaryFile.exists()) {
            try {
                val root = JSONObject(liveGlossaryFile.readText(Charsets.UTF_8))
                parseGlossaryRoot(root)
            } catch (_: Exception) {}
        }
    }

    private fun loadCustomArticles() {
        if (!customFile.exists()) return
        try {
            val arr = JSONArray(customFile.readText(Charsets.UTF_8))
            customArticles.clear()
            for (i in 0 until arr.length()) {
                customArticles.add(parseArticle(arr.getJSONObject(i), isCustom = true))
            }
        } catch (_: Exception) {}
    }

    private fun persistCustomArticles() {
        try {
            val arr = JSONArray()
            customArticles.forEach { arr.put(articleToJson(it)) }
            customFile.writeText(arr.toString(2), Charsets.UTF_8)
        } catch (_: Exception) {}
    }

    private fun loadBookmarks() {
        if (!bookmarksFile.exists()) return
        try {
            val arr = JSONArray(bookmarksFile.readText(Charsets.UTF_8))
            bookmarks.clear()
            for (i in 0 until arr.length()) bookmarks.add(arr.getString(i))
        } catch (_: Exception) {}
    }

    private fun jsonArrayToList(arr: JSONArray?): List<String> {
        if (arr == null) return emptyList()
        return (0 until arr.length()).mapNotNull { arr.optString(it).takeIf { s -> s.isNotEmpty() } }
    }

    private fun parseArticle(o: JSONObject, isCustom: Boolean, isLive: Boolean = false): WikiArticle {
        val wObj = o.optJSONObject("wiktionary")
        val wikt = wObj?.let {
            val wpArr = it.optJSONArray("wordParts") ?: JSONArray()
            val wpList = (0 until wpArr.length()).mapNotNull { idx ->
                wpArr.optJSONObject(idx)?.let { wp ->
                    WikiWordPart(wp.optString("part"), wp.optString("meaningMy"), wp.optString("meaningEn"))
                }
            }
            WikiWiktionary(
                term = it.optString("term"),
                ipa = it.optString("ipa"),
                posMy = it.optString("posMy"),
                posEn = it.optString("posEn"),
                rootLanguage = it.optString("rootLanguage"),
                etymologyMy = it.optString("etymologyMy"),
                etymologyEn = it.optString("etymologyEn"),
                wordParts = wpList,
                synonymsMy = it.optString("synonymsMy"),
            )
        }

        val secArr = o.optJSONArray("sections") ?: JSONArray()
        val secs = (0 until secArr.length()).mapNotNull { idx ->
            secArr.optJSONObject(idx)?.let { s ->
                WikiSection(s.optString("headingMy"), s.optString("headingEn"), s.optString("bodyMy"), s.optString("bodyEn"))
            }
        }

        val fcArr = o.optJSONArray("flashcards") ?: JSONArray()
        val fcs = (0 until fcArr.length()).mapNotNull { idx ->
            fcArr.optJSONObject(idx)?.let { f ->
                WikiFlashcard(f.optString("qMy"), f.optString("qEn"), f.optString("aMy"), f.optString("aEn"))
            }
        }

        val ibArr = o.optJSONArray("infobox") ?: JSONArray()
        val infobox = (0 until ibArr.length()).mapNotNull { idx ->
            ibArr.optJSONObject(idx)?.let { row ->
                WikiInfoboxRow(row.optString("labelMy"), row.optString("labelEn"), row.optString("value"))
            }
        }

        return WikiArticle(
            id = o.optString("id"),
            titleMy = o.optString("titleMy"),
            titleEn = o.optString("titleEn"),
            subtitleMy = o.optString("subtitleMy"),
            subtitleEn = o.optString("subtitleEn"),
            category = o.optString("category", "social-science"),
            readingMinutes = o.optInt("readingMinutes", 4),
            difficulty = o.optString("difficulty", "General"),
            offlinePackId = o.optString("offlinePackId", "custom"),
            tags = jsonArrayToList(o.optJSONArray("tags")),
            leadMy = o.optString("leadMy"),
            leadEn = o.optString("leadEn"),
            simpleMy = o.optString("simpleMy"),
            wiktionary = wikt,
            sections = secs,
            links = jsonArrayToList(o.optJSONArray("links")),
            citations = jsonArrayToList(o.optJSONArray("citations")),
            flashcards = fcs,
            isCustom = isCustom || o.optBoolean("isCustom", false),
            infobox = infobox,
            isLive = isLive,
        )
    }

    private fun articleToJson(a: WikiArticle): JSONObject {
        val o = JSONObject()
        o.put("id", a.id)
        o.put("titleMy", a.titleMy)
        o.put("titleEn", a.titleEn)
        o.put("subtitleMy", a.subtitleMy)
        o.put("subtitleEn", a.subtitleEn)
        o.put("category", a.category)
        o.put("readingMinutes", a.readingMinutes)
        o.put("difficulty", a.difficulty)
        o.put("offlinePackId", a.offlinePackId)
        o.put("tags", JSONArray(a.tags))
        o.put("leadMy", a.leadMy)
        o.put("leadEn", a.leadEn)
        o.put("simpleMy", a.simpleMy)
        o.put("isCustom", a.isCustom)
        o.put("links", JSONArray(a.links))
        o.put("citations", JSONArray(a.citations))
        a.wiktionary?.let { w ->
            val wo = JSONObject()
            wo.put("term", w.term)
            wo.put("ipa", w.ipa)
            wo.put("posMy", w.posMy)
            wo.put("posEn", w.posEn)
            wo.put("rootLanguage", w.rootLanguage)
            wo.put("etymologyMy", w.etymologyMy)
            wo.put("etymologyEn", w.etymologyEn)
            wo.put("synonymsMy", w.synonymsMy)
            val wpa = JSONArray()
            w.wordParts.forEach { wp ->
                wpa.put(JSONObject().put("part", wp.part).put("meaningMy", wp.meaningMy).put("meaningEn", wp.meaningEn))
            }
            wo.put("wordParts", wpa)
            o.put("wiktionary", wo)
        }
        val sa = JSONArray()
        a.sections.forEach { s ->
            sa.put(
                JSONObject()
                    .put("headingMy", s.headingMy)
                    .put("headingEn", s.headingEn)
                    .put("bodyMy", s.bodyMy)
                    .put("bodyEn", s.bodyEn)
            )
        }
        o.put("sections", sa)
        return o
    }
}
