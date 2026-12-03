package com.nekofolio.mobile.data

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import com.nekofolio.mobile.model.BookChapter
import com.nekofolio.mobile.model.CheckItem
import com.nekofolio.mobile.model.MobileBook
import com.nekofolio.mobile.model.MobileDoc
import com.nekofolio.mobile.model.MobileNote
import com.nekofolio.mobile.model.MobileThemes
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.UUID
import java.util.zip.ZipInputStream

/**
 * 100% Offline Local Vault for NekoMobile (Documents, Notes/Checklists, Pocket EPUB/MD/TXT Books & Preferences).
 */
class MobileVaultRepository(private val context: Context) {

    private val prefs = context.getSharedPreferences("neko_mobile_prefs", Context.MODE_PRIVATE)
    private val docsFile = File(context.filesDir, "neko_mobile_docs.json")
    private val notesFile = File(context.filesDir, "neko_mobile_notes.json")
    private val booksFile = File(context.filesDir, "neko_mobile_books.json")

    var themeId: String
        get() = prefs.getString("theme_id", MobileThemes.defaultThemeId()) ?: MobileThemes.defaultThemeId()
        set(v) = prefs.edit().putString("theme_id", v).apply()

    var autoSyncKeyboardTheme: Boolean
        get() = prefs.getBoolean("auto_sync_kb_theme", true)
        set(v) = prefs.edit().putBoolean("auto_sync_kb_theme", v).apply()

    var syncedLayoutId: String
        get() = prefs.getString("synced_layout_id", "gboard_standard") ?: "gboard_standard"
        set(v) = prefs.edit().putString("synced_layout_id", v).apply()

    var readerFontSp: Float
        get() = prefs.getFloat("reader_font_sp", 17.5f).coerceIn(13f, 26f)
        set(v) = prefs.edit().putFloat("reader_font_sp", v.coerceIn(13f, 26f)).apply()

    var readerPaperMode: String
        get() = prefs.getString("reader_paper_mode", "paper") ?: "paper"
        set(v) = prefs.edit().putString("reader_paper_mode", v).apply()

    var dailyWordGoal: Int
        get() = prefs.getInt("daily_word_goal", 300).coerceIn(50, 5000)
        set(v) = prefs.edit().putInt("daily_word_goal", v.coerceIn(50, 5000)).apply()

    // ==================== DOCUMENTS ====================

    fun loadDocs(): MutableList<MobileDoc> {
        if (!docsFile.exists()) {
            val seed = mutableListOf(
                MobileDoc(
                    id = UUID.randomUUID().toString(),
                    title = "မင်္ဂလာပါ NekoMobile 🌸",
                    body = "NekoMobile သည် Desktop/Tablet ကို ဖုန်းအတွက် ချုံ့ထားခြင်းမဟုတ်ဘဲ ဖုန်းလက်တစ်ဖက်ဖြင့် အသက်သာဆုံး စာရေး၊ မှတ်စုရေး၊ စာအုပ်ဖတ်နိုင်ရန် သီးသန့်ဖန်တီးထားသော Mobile-First App ဖြစ်ပါသည်။\n\n" +
                        "• Neko Keyboard နှင့် တိုက်ရိုက်ချိတ်ဆက်ထား၍ Theme နှင့် မြန်မာ Layout ၆ မျိုးကို တစ်ချက်နှိပ် Sync လုပ်နိုင်ပါသည်။\n" +
                        "• အောက်ဘက် Format ဘားလေးက Keyboard အပေါ်မှာတင် ရှိနေ၍ လက်မတစ်ချောင်းတည်းဖြင့် H1, Bold, List, Share နှင့် Pin to KB လုပ်နိုင်ပါသည်။\n\n" +
                        "ပျော်ရွှင်ဖွယ် စာရေးသားမှုဖြစ်ပါစေ 🐱🎀",
                    updatedAtMs = System.currentTimeMillis(),
                    pinned = true,
                ),
            )
            saveDocs(seed)
            return seed
        }
        return try {
            val arr = JSONArray(docsFile.readText())
            val out = mutableListOf<MobileDoc>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                out.add(
                    MobileDoc(
                        id = o.optString("id", UUID.randomUUID().toString()),
                        title = o.optString("title", "Untitled"),
                        body = o.optString("body", ""),
                        updatedAtMs = o.optLong("updatedAtMs", System.currentTimeMillis()),
                        pinned = o.optBoolean("pinned", false),
                    )
                )
            }
            out.sortedWith(compareByDescending<MobileDoc> { it.pinned }.thenByDescending { it.updatedAtMs }).toMutableList()
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    fun saveDocs(docs: List<MobileDoc>) {
        val arr = JSONArray()
        for (d in docs) {
            arr.put(
                JSONObject().apply {
                    put("id", d.id)
                    put("title", d.title)
                    put("body", d.body)
                    put("updatedAtMs", d.updatedAtMs)
                    put("pinned", d.pinned)
                }
            )
        }
        docsFile.writeText(arr.toString())
    }

    // ==================== STICKY NOTES & CHECKLISTS ====================

    fun loadNotes(): MutableList<MobileNote> {
        if (!notesFile.exists()) {
            val seed = mutableListOf(
                MobileNote(
                    id = UUID.randomUUID().toString(),
                    title = "🎀 ဒီနေ့လုပ်စရာ Checklist",
                    content = "",
                    checks = mutableListOf(
                        CheckItem("Neko Keyboard ချိတ်ဆက်ပြီး Gboard Layout စမ်းမယ်", true),
                        CheckItem("NekoMobile မှာ စာတိုလေးတစ်ပုဒ်ရေးမယ်", false),
                        CheckItem("ကြိုက်တဲ့စာသားကို Keyboard Snippets ထဲ Pin မယ်", false),
                    ),
                    colorHex = "#FFF0F6",
                    pinned = true,
                ),
                MobileNote(
                    id = UUID.randomUUID().toString(),
                    title = "💌 အမြန်သုံး မြန်မာစာတိုများ",
                    content = "မင်္ဂလာပါရှင့် 🌸 အဆင်ပြေပျော်ရွှင်ပါစေနော် 💖",
                    checks = mutableListOf(),
                    colorHex = "#ECFDF5",
                    pinned = false,
                ),
            )
            saveNotes(seed)
            return seed
        }
        return try {
            val arr = JSONArray(notesFile.readText())
            val out = mutableListOf<MobileNote>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                val checksArr = o.optJSONArray("checks") ?: JSONArray()
                val checks = mutableListOf<CheckItem>()
                for (j in 0 until checksArr.length()) {
                    val co = checksArr.getJSONObject(j)
                    checks.add(CheckItem(co.optString("text", ""), co.optBoolean("done", false)))
                }
                out.add(
                    MobileNote(
                        id = o.optString("id", UUID.randomUUID().toString()),
                        title = o.optString("title", ""),
                        content = o.optString("content", ""),
                        checks = checks,
                        colorHex = o.optString("colorHex", "#FFF0F6"),
                        pinned = o.optBoolean("pinned", false),
                        updatedAtMs = o.optLong("updatedAtMs", System.currentTimeMillis()),
                    )
                )
            }
            out.sortedWith(compareByDescending<MobileNote> { it.pinned }.thenByDescending { it.updatedAtMs }).toMutableList()
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    fun saveNotes(notes: List<MobileNote>) {
        val arr = JSONArray()
        for (n in notes) {
            val cArr = JSONArray()
            for (c in n.checks) {
                cArr.put(JSONObject().put("text", c.text).put("done", c.done))
            }
            arr.put(
                JSONObject().apply {
                    put("id", n.id)
                    put("title", n.title)
                    put("content", n.content)
                    put("checks", cArr)
                    put("colorHex", n.colorHex)
                    put("pinned", n.pinned)
                    put("updatedAtMs", n.updatedAtMs)
                }
            )
        }
        notesFile.writeText(arr.toString())
    }

    // ==================== POCKET MOBILE READER (EPUB / MD / TXT) ====================

    fun loadBooks(): MutableList<MobileBook> {
        if (!booksFile.exists()) {
            val starter = mutableListOf(
                MobileBook(
                    id = "starter-guide-book",
                    title = "NekoMobile Pocket Guide",
                    author = "Neko Ecosystem 🐱",
                    chapters = listOf(
                        BookChapter(
                            "အခန်း (၁) — Mobile-First စာဖတ်ခြင်းနှင့် ရေးသားခြင်း",
                            "NekoMobile ၏ Pocket Reader သည် ဖုန်းမျက်နှာပြင်အတွက် သီးသန့်ဒီဇိုင်းထုတ်ထားပါသည်။\n\n" +
                                "သင့်ဖုန်းထဲရှိ .epub, .txt သို့မဟုတ် .md စာအုပ်ဖိုင်များကို အပေါ်ရှိ '+ Import Book' ခလုတ်မှတစ်ဆင့် တိုက်ရိုက်ဖွင့်ဖတ်နိုင်ပါသည်။\n\n" +
                                "မျက်စိမညောင်းစေရန် Paper, Sepia, Rose နှင့် Night Mode ၄ မျိုး နှင့် ဖောင့်အကြီးအသေး A-/A+ ကို လက်မတစ်ချောင်းတည်းဖြင့် ချိန်နိုင်ပါသည်။",
                        ),
                        BookChapter(
                            "Chapter 2 — Connected with Neko Keyboard",
                            "NekoMobile works hand-in-hand with Neko Keyboard (v1.2.1):\n\n" +
                                "• Switch your pastel theme in the Neko KB tab and both NekoMobile and Neko Keyboard update together.\n" +
                                "• Tap 'Pin to KB' on any Note or Book Quote to send it straight into Neko Keyboard's 📋 Quick Snippets tray for 1-tap use in Messenger, Telegram & Viber.\n" +
                                "• All your writing, notes, and books stay 100% private and offline on your phone.",
                        ),
                    ),
                )
            )
            saveBooks(starter)
            return starter
        }
        return try {
            val arr = JSONArray(booksFile.readText())
            val out = mutableListOf<MobileBook>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                val chArr = o.optJSONArray("chapters") ?: JSONArray()
                val chapters = mutableListOf<BookChapter>()
                for (j in 0 until chArr.length()) {
                    val co = chArr.getJSONObject(j)
                    chapters.add(BookChapter(co.optString("title", "Chapter ${j + 1}"), co.optString("content", "")))
                }
                if (chapters.isNotEmpty()) {
                    out.add(
                        MobileBook(
                            id = o.optString("id", UUID.randomUUID().toString()),
                            title = o.optString("title", "Untitled Book"),
                            author = o.optString("author", "Imported"),
                            chapters = chapters,
                            currentChapter = o.optInt("currentChapter", 0).coerceIn(0, chapters.lastIndex),
                            importedAtMs = o.optLong("importedAtMs", System.currentTimeMillis()),
                        )
                    )
                }
            }
            out
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    fun saveBooks(books: List<MobileBook>) {
        val arr = JSONArray()
        for (b in books) {
            val cArr = JSONArray()
            for (ch in b.chapters) {
                cArr.put(JSONObject().put("title", ch.title).put("content", ch.content))
            }
            arr.put(
                JSONObject().apply {
                    put("id", b.id)
                    put("title", b.title)
                    put("author", b.author)
                    put("chapters", cArr)
                    put("currentChapter", b.currentChapter)
                    put("importedAtMs", b.importedAtMs)
                }
            )
        }
        booksFile.writeText(arr.toString())
    }

    /**
     * Imports a real .epub, .md, or .txt book directly from Android's Storage Access Framework URI!
     */
    fun importBookFromUri(uri: Uri): MobileBook? {
        val displayName = resolveDisplayName(uri) ?: "Imported Book"
        val lower = displayName.lowercase()
        val cleanTitle = displayName.substringBeforeLast('.')

        return try {
            if (lower.endsWith(".epub")) {
                val rawChapters = ArrayList<Pair<String, String>>()
                context.contentResolver.openInputStream(uri)?.use { input ->
                    ZipInputStream(input).use { zis ->
                        var entry = zis.nextEntry
                        var safetyEntries = 0
                        while (entry != null && safetyEntries < 200) {
                            safetyEntries++
                            val name = entry.name.lowercase()
                            if (!entry.isDirectory && (name.endsWith(".xhtml") || name.endsWith(".html") || name.endsWith(".htm")) &&
                                !name.contains("nav") && !name.contains("toc")
                            ) {
                                val htmlBytes = zis.readBytes()
                                if (htmlBytes.size <= 1_500_000) {
                                    val html = String(htmlBytes, Charsets.UTF_8)
                                    val plain = stripHtmlToParagraphs(html)
                                    if (plain.length >= 40) {
                                        val hTitle = Regex("<(?:h1|h2|title)[^>]*>(.*?)</(?:h1|h2|title)>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))
                                            .find(html)?.groupValues?.getOrNull(1)
                                            ?.replace(Regex("<[^>]+>"), "")?.trim()
                                            ?.takeIf { it.isNotEmpty() && it.length < 80 }
                                            ?: "Chapter ${rawChapters.size + 1}"
                                        rawChapters.add(entry.name to "$hTitle\n\n$plain")
                                    }
                                }
                            }
                            zis.closeEntry()
                            entry = zis.nextEntry
                        }
                    }
                }
                rawChapters.sortBy { it.first }
                if (rawChapters.isEmpty()) return null
                val chapters = rawChapters.mapIndexed { idx, (_, text) ->
                    val firstLine = text.lineSequence().firstOrNull()?.trim().orEmpty().ifEmpty { "Chapter ${idx + 1}" }
                    val rest = text.substringAfter("\n\n", text)
                    BookChapter(firstLine, rest)
                }
                MobileBook(UUID.randomUUID().toString(), cleanTitle, "EPUB Book", chapters)
            } else {
                val text = context.contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
                    ?.trim().orEmpty()
                if (text.isEmpty()) return null
                // Split long plain text into comfortable mobile chapters (~3,500 chars each)
                val chunks = text.chunked(3500)
                val chapters = chunks.mapIndexed { i, chunk ->
                    BookChapter(if (chunks.size == 1) cleanTitle else "Part ${i + 1} / ${chunks.size}", chunk)
                }
                MobileBook(UUID.randomUUID().toString(), cleanTitle, "Imported Document", chapters)
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun resolveDisplayName(uri: Uri): String? {
        return try {
            context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) c.getString(0) else null
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun stripHtmlToParagraphs(html: String): String {
        return html
            .replace(Regex("<(script|style)[^>]*>.*?</\\1>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)), "")
            .replace(Regex("</(p|div|h1|h2|h3|h4|li|br)[^>]*>", RegexOption.IGNORE_CASE), "\n\n")
            .replace(Regex("<br\\s*/?>", RegexOption.IGNORE_CASE), "\n")
            .replace(Regex("<[^>]+>"), "")
            .replace("&nbsp;", " ")
            .replace("&amp;", "&")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&quot;", "\"")
            .replace("&#39;", "'")
            .replace(Regex("[ \\t]+"), " ")
            .replace(Regex("\\n{3,}"), "\n\n")
            .trim()
    }
}
