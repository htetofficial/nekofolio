package com.nekofolio.mobile.data

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import com.nekofolio.mobile.model.BookBookmark
import com.nekofolio.mobile.model.BookChapter
import com.nekofolio.mobile.model.CheckItem
import com.nekofolio.mobile.model.DbColumn
import com.nekofolio.mobile.model.DbFieldType
import com.nekofolio.mobile.model.DbRow
import com.nekofolio.mobile.model.MobileBook
import com.nekofolio.mobile.model.MobileDatabase
import com.nekofolio.mobile.model.MobileDoc
import com.nekofolio.mobile.model.MobileFolder
import com.nekofolio.mobile.model.MobileNote
import com.nekofolio.mobile.model.MobileSettings
import com.nekofolio.mobile.model.MobileThemes
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.File
import java.io.InputStreamReader
import java.util.UUID
import java.util.zip.ZipInputStream

/**
 * Full Local-First Vault & File System for NekoMobile v1.1.0:
 * - Folders, Rich HTML/Markdown Documents, Sticky Notes & Checklists
 * - Structured Databases (Cards + Table + CSV/JSON Import & Export)
 * - Pocket E-Book Library (.epub spine-aware parser, .txt, .md, .html + Bookmarks + Page Memory)
 * - App Settings + Full Vault JSON Backup & Restore
 */
class MobileVaultRepository(private val context: Context) {

    private val prefs = context.getSharedPreferences("neko_mobile_prefs", Context.MODE_PRIVATE)
    private val foldersFile = File(context.filesDir, "folders.json")
    private val docsFile = File(context.filesDir, "docs.json")
    private val notesFile = File(context.filesDir, "notes.json")
    private val booksFile = File(context.filesDir, "books.json")
    private val databasesFile = File(context.filesDir, "databases.json")

    // ==================== SETTINGS ====================

    fun loadSettings(): MobileSettings {
        val seasonalAuto = prefs.getBoolean("seasonal_auto", true)
        val savedTheme = prefs.getString("theme_id", null)
        val effectiveTheme = savedTheme ?: MobileThemes.defaultThemeId()
        return MobileSettings(
            themeId = effectiveTheme,
            seasonalAuto = seasonalAuto,
            langMode = prefs.getString("lang_mode", "bi") ?: "bi",
            dailyWordGoal = prefs.getInt("daily_word_goal", 300).coerceIn(50, 5000),
            editorFontFamily = prefs.getString("editor_font_family", "pyidaungsu") ?: "pyidaungsu",
            editorFontSizeSp = prefs.getFloat("editor_font_size", 16.5f).coerceIn(13f, 26f),
            autoSave = prefs.getBoolean("auto_save", true),
            defaultExportExt = prefs.getString("default_export_ext", "md") ?: "md",
            readerPageFlipMode = prefs.getBoolean("reader_page_flip", true),
            readerTapToTurn = prefs.getBoolean("reader_tap_turn", true),
            readerKeepScreenOn = prefs.getBoolean("reader_keep_screen_on", true),
            readerThemeIdx = prefs.getInt("reader_theme_idx", 0).coerceIn(0, 4),
            readerFontFamily = prefs.getString("reader_font_family", "pyidaungsu") ?: "pyidaungsu",
            readerFontSizeSp = prefs.getFloat("reader_font_size", 18f).coerceIn(13f, 28f),
            readerLineSpacing = prefs.getFloat("reader_line_spacing", 1.55f).coerceIn(1.2f, 2.1f),
            readerMarginDp = prefs.getInt("reader_margin_dp", 22).coerceIn(10, 42),
            kbAutoSyncTheme = prefs.getBoolean("kb_auto_sync_theme", true),
            kbSyncPersonalWords = prefs.getBoolean("kb_sync_personal_words", true),
            activeKbLayoutId = prefs.getString("kb_layout_id", "gboard_standard") ?: "gboard_standard",
        )
    }

    fun saveSettings(s: MobileSettings) {
        prefs.edit()
            .putString("theme_id", s.themeId)
            .putBoolean("seasonal_auto", s.seasonalAuto)
            .putString("lang_mode", s.langMode)
            .putInt("daily_word_goal", s.dailyWordGoal)
            .putString("editor_font_family", s.editorFontFamily)
            .putFloat("editor_font_size", s.editorFontSizeSp)
            .putBoolean("auto_save", s.autoSave)
            .putString("default_export_ext", s.defaultExportExt)
            .putBoolean("reader_page_flip", s.readerPageFlipMode)
            .putBoolean("reader_tap_turn", s.readerTapToTurn)
            .putBoolean("reader_keep_screen_on", s.readerKeepScreenOn)
            .putInt("reader_theme_idx", s.readerThemeIdx)
            .putString("reader_font_family", s.readerFontFamily)
            .putFloat("reader_font_size", s.readerFontSizeSp)
            .putFloat("reader_line_spacing", s.readerLineSpacing)
            .putInt("reader_margin_dp", s.readerMarginDp)
            .putBoolean("kb_auto_sync_theme", s.kbAutoSyncTheme)
            .putBoolean("kb_sync_personal_words", s.kbSyncPersonalWords)
            .putString("kb_layout_id", s.activeKbLayoutId)
            .apply()
    }

    // ==================== FOLDERS ====================

    fun loadFolders(): MutableList<MobileFolder> {
        if (!foldersFile.exists()) {
            val defaults = mutableListOf(
                MobileFolder("writing", "စာမူများ · Stories", "✍️", "#FCE7F3"),
                MobileFolder("journal", "နေ့စဉ်မှတ်တမ်း · Journal", "🌸", "#EDE9FE"),
                MobileFolder("work", "ရုံးနှင့်ပရောဂျက် · Projects", "💼", "#E0F2FE"),
            )
            saveFolders(defaults)
            return defaults
        }
        return try {
            val arr = JSONArray(foldersFile.readText())
            MutableList(arr.length()) { i ->
                val o = arr.getJSONObject(i)
                MobileFolder(
                    id = o.optString("id", UUID.randomUUID().toString()),
                    name = o.optString("name", "Folder"),
                    emoji = o.optString("emoji", "📁"),
                    colorHex = o.optString("colorHex", "#FCE7F3"),
                    createdAtMs = o.optLong("createdAtMs", System.currentTimeMillis()),
                )
            }
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    fun saveFolders(folders: List<MobileFolder>) {
        val arr = JSONArray()
        folders.forEach { f ->
            arr.put(
                JSONObject().apply {
                    put("id", f.id)
                    put("name", f.name)
                    put("emoji", f.emoji)
                    put("colorHex", f.colorHex)
                    put("createdAtMs", f.createdAtMs)
                }
            )
        }
        foldersFile.writeText(arr.toString())
    }

    // ==================== DOCUMENTS ====================

    fun loadDocs(): MutableList<MobileDoc> {
        if (!docsFile.exists()) {
            val now = System.currentTimeMillis()
            val welcomeBody = "မင်္ဂလာပါ! 🐱📱\n\n" +
                "NekoMobile v1.1.0 သည် Desktop ကို ဖုန်းအတွက် ချုံ့ထားခြင်းမဟုတ်ဘဲ ဖုန်းအသုံးပြုသူများအတွက် သီးသန့် Mobile-First စနစ်ဖြင့် တည်ဆောက်ထားပါသည်။\n\n" +
                "✨ အသစ်ပါဝင်လာသည့် အစွမ်းထက် Feature များ —\n" +
                "• Neko Keyboard ဖြင့် စာရိုက်နေရင်း B / I / U / H1–H3 / Color / Highlight Style များ တိုက်ရိုက်သုံးနိုင်\n" +
                "• Desktop NekoFolio အတိုင်း Dictionary (Ornagai 50K+, WordNet 155K+) နှင့် Database များထည့်နိုင်\n" +
                "• စာရွက်လှန်ဖတ်ရသလို Page-Turn Ebook Reader (.epub / .txt / .md)\n" +
                "• File System (Folders + Import/Export .md/.html/.txt/.csv + Full Backup)"
            val starter = mutableListOf(
                MobileDoc(
                    id = "doc_welcome",
                    title = "NekoMobile v1.1.0 ကြိုဆိုပါတယ် 🌸",
                    body = welcomeBody,
                    htmlBody = "",
                    folderId = "writing",
                    updatedAtMs = now,
                    pinned = true,
                )
            )
            saveDocs(starter)
            return starter
        }
        return try {
            val arr = JSONArray(docsFile.readText())
            MutableList(arr.length()) { i ->
                val o = arr.getJSONObject(i)
                MobileDoc(
                    id = o.optString("id", UUID.randomUUID().toString()),
                    title = o.optString("title", "Untitled"),
                    body = o.optString("body", ""),
                    htmlBody = o.optString("htmlBody", ""),
                    folderId = o.optString("folderId", "root"),
                    updatedAtMs = o.optLong("updatedAtMs", System.currentTimeMillis()),
                    pinned = o.optBoolean("pinned", false),
                )
            }
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    fun saveDocs(docs: List<MobileDoc>) {
        val arr = JSONArray()
        docs.forEach { d ->
            arr.put(
                JSONObject().apply {
                    put("id", d.id)
                    put("title", d.title)
                    put("body", d.body)
                    put("htmlBody", d.htmlBody)
                    put("folderId", d.folderId)
                    put("updatedAtMs", d.updatedAtMs)
                    put("pinned", d.pinned)
                }
            )
        }
        docsFile.writeText(arr.toString())
    }

    // ==================== NOTES ====================

    fun loadNotes(): MutableList<MobileNote> {
        if (!notesFile.exists()) {
            val now = System.currentTimeMillis()
            val starter = mutableListOf(
                MobileNote(
                    id = "note_1",
                    title = "ဒီနေ့လုပ်စရာများ 🎀",
                    content = "NekoMobile v1.1.0 နှင့် Neko Keyboard ချိတ်ဆက်သုံးမယ်",
                    checks = mutableListOf(
                        CheckItem("Neko Keyboard ဖွင့်ပြီး Live Styles စမ်းမယ်", true),
                        CheckItem("Ornagai EN↔MM Dictionary ထည့်မယ်", false),
                        CheckItem("EPUB စာအုပ် စာရွက်လှန်ဖတ်ကြည့်မယ်", false),
                    ),
                    colorHex = "#FFF0F6",
                    folderId = "journal",
                    pinned = true,
                    updatedAtMs = now,
                ),
                MobileNote(
                    id = "note_2",
                    title = "အမြန်သုံး စကားစုများ ✨",
                    content = "မင်္ဂလာပါရှင့် 🌸 ကျေးဇူးအများကြီးတင်ပါတယ် 💖\n(Pin to Neko KB နှိပ်ပြီး Keyboard Snippets ထဲ တိုက်ရိုက်ပို့နိုင်!)",
                    checks = mutableListOf(),
                    colorHex = "#EEF9F0",
                    folderId = "root",
                    pinned = false,
                    updatedAtMs = now - 60000L,
                ),
            )
            saveNotes(starter)
            return starter
        }
        return try {
            val arr = JSONArray(notesFile.readText())
            MutableList(arr.length()) { i ->
                val o = arr.getJSONObject(i)
                val checksArr = o.optJSONArray("checks") ?: JSONArray()
                val checks = MutableList(checksArr.length()) { cIdx ->
                    val co = checksArr.getJSONObject(cIdx)
                    CheckItem(co.optString("text", ""), co.optBoolean("done", false))
                }
                MobileNote(
                    id = o.optString("id", UUID.randomUUID().toString()),
                    title = o.optString("title", ""),
                    content = o.optString("content", ""),
                    checks = checks,
                    colorHex = o.optString("colorHex", "#FFF0F6"),
                    folderId = o.optString("folderId", "root"),
                    pinned = o.optBoolean("pinned", false),
                    updatedAtMs = o.optLong("updatedAtMs", System.currentTimeMillis()),
                )
            }
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    fun saveNotes(notes: List<MobileNote>) {
        val arr = JSONArray()
        notes.forEach { n ->
            val checksArr = JSONArray()
            n.checks.forEach { c ->
                checksArr.put(JSONObject().apply {
                    put("text", c.text)
                    put("done", c.done)
                })
            }
            arr.put(
                JSONObject().apply {
                    put("id", n.id)
                    put("title", n.title)
                    put("content", n.content)
                    put("checks", checksArr)
                    put("colorHex", n.colorHex)
                    put("folderId", n.folderId)
                    put("pinned", n.pinned)
                    put("updatedAtMs", n.updatedAtMs)
                }
            )
        }
        notesFile.writeText(arr.toString())
    }

    // ==================== DATABASES (NEKOGRID MOBILE) ====================

    fun loadDatabases(): MutableList<MobileDatabase> {
        if (!databasesFile.exists()) {
            val now = System.currentTimeMillis()
            val starters = mutableListOf(
                MobileDatabase(
                    id = "db_reading",
                    name = "စာအုပ်မှတ်တမ်း · Reading Log",
                    emoji = "📚",
                    description = "ဖတ်နေသော စာအုပ်များနှင့် အမှတ်ပေးမှတ်တမ်း",
                    folderId = "writing",
                    columns = mutableListOf(
                        DbColumn("c_title", "စာအုပ်အမည် · Title", DbFieldType.TEXT),
                        DbColumn("c_author", "စာရေးသူ · Author", DbFieldType.TEXT),
                        DbColumn("c_status", "အခြေအနေ · Status", DbFieldType.SELECT, mutableListOf("Reading", "Finished", "Wishlist")),
                        DbColumn("c_rating", "အမှတ် · Rating", DbFieldType.RATING),
                        DbColumn("c_fav", "အကြိုက်ဆုံး · Fav", DbFieldType.CHECKBOX),
                    ),
                    rows = mutableListOf(
                        DbRow("r1", mutableMapOf("c_title" to "မေတ္တာဖြင့် နွေးထွေးသော ဆောင်းည", "c_author" to "Neko Stories", "c_status" to "Reading", "c_rating" to "5", "c_fav" to "true"), now),
                        DbRow("r2", mutableMapOf("c_title" to "Atomic Habits", "c_author" to "James Clear", "c_status" to "Finished", "c_rating" to "5", "c_fav" to "true"), now - 1000),
                        DbRow("r3", mutableMapOf("c_title" to "မြန်မာစာပေ အနုပညာ", "c_author" to "Classic Collection", "c_status" to "Wishlist", "c_rating" to "4", "c_fav" to "false"), now - 2000),
                    ),
                    updatedAtMs = now,
                ),
                MobileDatabase(
                    id = "db_characters",
                    name = "ဇာတ်ကောင်များ · Story Cast",
                    emoji = "🎭",
                    description = "ဝတ္ထုနှင့် ဇာတ်လမ်းအတွက် ဇာတ်ကောင်ဒေတာဘေ့စ်",
                    folderId = "writing",
                    columns = mutableListOf(
                        DbColumn("c_name", "အမည် · Name", DbFieldType.TEXT),
                        DbColumn("c_role", "အခန်းကဏ္ဍ · Role", DbFieldType.SELECT, mutableListOf("Lead", "Supporting", "Mentor", "Rival")),
                        DbColumn("c_age", "အသက် · Age", DbFieldType.NUMBER),
                        DbColumn("c_trait", "စရိုက် · Key Trait", DbFieldType.TEXT),
                    ),
                    rows = mutableListOf(
                        DbRow("rc1", mutableMapOf("c_name" to "မေသဇင် (May)", "c_role" to "Lead", "c_age" to "21", "c_trait" to "စာရေးဝါသနာပါပြီး ကြင်နာတတ်သူ"), now),
                        DbRow("rc2", mutableMapOf("c_name" to "မိုချီ (Mochi)", "c_role" to "Supporting", "c_age" to "3", "c_trait" to "အဖြူရောင်ကြောင်လေး · ကံကောင်းစေသူ"), now - 500),
                    ),
                    updatedAtMs = now - 5000,
                ),
                MobileDatabase(
                    id = "db_expenses",
                    name = "နေ့စဉ်အသုံးစရိတ် · Expense Tracker",
                    emoji = "💰",
                    description = "ဖုန်းထဲမှာတင် အလွယ်တကူ မှတ်နိုင်သော ငွေစာရင်း",
                    folderId = "work",
                    columns = mutableListOf(
                        DbColumn("c_item", "အကြောင်းအရာ · Item", DbFieldType.TEXT),
                        DbColumn("c_cat", "အမျိုးအစား · Category", DbFieldType.SELECT, mutableListOf("Food", "Coffee", "Books", "Transport", "Other")),
                        DbColumn("c_amt", "ပမာဏ (MMK)", DbFieldType.NUMBER),
                        DbColumn("c_date", "ရက်စွဲ · Date", DbFieldType.DATE),
                    ),
                    rows = mutableListOf(
                        DbRow("re1", mutableMapOf("c_item" to "Matcha Latte 🍵", "c_cat" to "Coffee", "c_amt" to "5500", "c_date" to "2026-12-03"), now),
                        DbRow("re2", mutableMapOf("c_item" to "Notebook & Pens", "c_cat" to "Books", "c_amt" to "8000", "c_date" to "2026-12-03"), now - 1000),
                    ),
                    updatedAtMs = now - 9000,
                ),
            )
            saveDatabases(starters)
            return starters
        }
        return try {
            val arr = JSONArray(databasesFile.readText())
            MutableList(arr.length()) { i -> parseDatabaseJson(arr.getJSONObject(i)) }
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    private fun parseDatabaseJson(o: JSONObject): MobileDatabase {
        val colsArr = o.optJSONArray("columns") ?: JSONArray()
        val cols = MutableList(colsArr.length()) { cIdx ->
            val co = colsArr.getJSONObject(cIdx)
            val optArr = co.optJSONArray("options") ?: JSONArray()
            val opts = MutableList(optArr.length()) { optArr.optString(it) }
            DbColumn(
                id = co.optString("id", "c_$cIdx"),
                name = co.optString("name", "Field"),
                type = DbFieldType.fromId(co.optString("type", "text")),
                options = opts,
            )
        }
        val rowsArr = o.optJSONArray("rows") ?: JSONArray()
        val rows = MutableList(rowsArr.length()) { rIdx ->
            val ro = rowsArr.getJSONObject(rIdx)
            val cellsObj = ro.optJSONObject("cells") ?: JSONObject()
            val map = mutableMapOf<String, String>()
            val keys = cellsObj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                map[k] = cellsObj.optString(k, "")
            }
            DbRow(
                id = ro.optString("id", "r_$rIdx"),
                cells = map,
                updatedAtMs = ro.optLong("updatedAtMs", System.currentTimeMillis()),
            )
        }
        return MobileDatabase(
            id = o.optString("id", UUID.randomUUID().toString()),
            name = o.optString("name", "Database"),
            emoji = o.optString("emoji", "🗃️"),
            description = o.optString("description", ""),
            folderId = o.optString("folderId", "root"),
            columns = cols,
            rows = rows,
            updatedAtMs = o.optLong("updatedAtMs", System.currentTimeMillis()),
        )
    }

    private fun databaseToJson(db: MobileDatabase): JSONObject {
        val colsArr = JSONArray()
        db.columns.forEach { c ->
            val optArr = JSONArray()
            c.options.forEach { optArr.put(it) }
            colsArr.put(JSONObject().apply {
                put("id", c.id)
                put("name", c.name)
                put("type", c.type.id)
                put("options", optArr)
            })
        }
        val rowsArr = JSONArray()
        db.rows.forEach { r ->
            val cellsObj = JSONObject()
            r.cells.forEach { (k, v) -> cellsObj.put(k, v) }
            rowsArr.put(JSONObject().apply {
                put("id", r.id)
                put("cells", cellsObj)
                put("updatedAtMs", r.updatedAtMs)
            })
        }
        return JSONObject().apply {
            put("id", db.id)
            put("name", db.name)
            put("emoji", db.emoji)
            put("description", db.description)
            put("folderId", db.folderId)
            put("columns", colsArr)
            put("rows", rowsArr)
            put("updatedAtMs", db.updatedAtMs)
        }
    }

    fun saveDatabases(dbs: List<MobileDatabase>) {
        val arr = JSONArray()
        dbs.forEach { arr.put(databaseToJson(it)) }
        databasesFile.writeText(arr.toString())
    }

    fun databaseToCsv(db: MobileDatabase): String {
        fun esc(v: String): String {
            val clean = v.replace("\"", "\"\"")
            return if (clean.contains(',') || clean.contains('"') || clean.contains('\n')) "\"$clean\"" else clean
        }
        val sb = StringBuilder()
        sb.append(db.columns.joinToString(",") { esc(it.name) }).append('\n')
        db.rows.forEach { row ->
            sb.append(db.columns.joinToString(",") { c -> esc(row.cells[c.id].orEmpty()) }).append('\n')
        }
        return sb.toString()
    }

    fun importCsvAsDatabase(uri: Uri): MobileDatabase? {
        val name = resolveFileName(uri).substringBeforeLast('.').ifBlank { "Imported CSV" }
        val lines = context.contentResolver.openInputStream(uri)?.use {
            BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readLines()
        }?.filter { it.isNotBlank() } ?: return null
        if (lines.isEmpty()) return null

        val headers = parseCsvRow(lines.first())
        if (headers.isEmpty()) return null
        val cols = headers.mapIndexed { idx, h ->
            DbColumn("col_$idx", h.trim().ifBlank { "Column ${idx + 1}" }, DbFieldType.TEXT)
        }.toMutableList()

        val rows = mutableListOf<DbRow>()
        for (i in 1 until lines.size) {
            val vals = parseCsvRow(lines[i])
            val map = mutableMapOf<String, String>()
            cols.forEachIndexed { cIdx, col ->
                map[col.id] = vals.getOrNull(cIdx)?.trim().orEmpty()
            }
            rows.add(DbRow("row_${System.currentTimeMillis()}_$i", map))
        }
        return MobileDatabase(
            id = "db_${System.currentTimeMillis()}",
            name = name,
            emoji = "📊",
            description = "Imported from CSV (${rows.size} rows)",
            columns = cols,
            rows = rows,
        )
    }

    private fun parseCsvRow(line: String): List<String> {
        val out = mutableListOf<String>()
        val cur = StringBuilder()
        var inQ = false
        var i = 0
        while (i < line.length) {
            val ch = line[i]
            when {
                ch == '"' -> {
                    if (inQ && i + 1 < line.length && line[i + 1] == '"') {
                        cur.append('"')
                        i++
                    } else inQ = !inQ
                }
                ch == ',' && !inQ -> {
                    out.add(cur.toString())
                    cur.clear()
                }
                else -> cur.append(ch)
            }
            i++
        }
        out.add(cur.toString())
        return out
    }

    // ==================== BOOKS (PAGE-TURN EBOOK READER) ====================

    fun loadBooks(): MutableList<MobileBook> {
        if (!booksFile.exists()) {
            val starter = mutableListOf(
                MobileBook(
                    id = "book_sample_mm",
                    title = "မေတ္တာဖြင့် နွေးထွေးသော ဆောင်းည",
                    author = "Neko Pocket Stories",
                    chapters = listOf(
                        BookChapter(
                            title = "အခန်း (၁) · ပန်းရောင် နှင်းပွင့်လေးများ",
                            content = "ဒီဇင်ဘာလ၏ ညနေခင်းလေးသည် အေးမြနူးညံ့နေ၏။ ပြတင်းပေါက်ဘေးက စားပွဲလေးပေါ်တွင် ကော်ဖီပူပူတစ်ခွက်နှင့် မှတ်စုစာအုပ်လေးတစ်အုပ် တင်ထားသည်။\n\n" +
                                "မေသည် ဖုန်းလေးကို လက်တစ်ဖက်တည်းဖြင့်ကိုင်ကာ NekoMobile ထဲတွင် နေ့စဉ်အတွေးလေးများကို ရေးမှတ်နေသည်။ စာမျက်နှာတစ်ရွက်ပြီးတစ်ရွက် ညာဘက်မှ ဘယ်ဘက်သို့ ပွတ်ဆွဲလှန်ဖတ်ရသည်မှာ စာအုပ်အစစ်တစ်အုပ်ကို ကိုင်ဖတ်နေရသကဲ့သို့ နွေးထွေးသက်သောင့်သက်သာ ရှိလှသည်။\n\n" +
                                "ညမီးရောင်ဖျော့ဖျော့အောက်တွင် အဖြူရောင်ကြောင်လေး မိုချီက စားပွဲထောင့်တွင် ကွေးကွေးလေးအိပ်ပျော်နေသည်။ အပြင်ဘက်တွင် ဆောင်းလေအေးအေးလေး တိုက်ခတ်နေသော်လည်း အခန်းထဲတွင်မူ စာအုပ်နံ့နှင့် ကော်ဖီနံ့လေးက စိတ်နှလုံးကို အေးချမ်းစေသည်။\n\n" +
                                "စာဖတ်ခြင်းသည် စိတ်ကိုအပန်းပြေစေရုံသာမက ကမ္ဘာသစ်တစ်ခုဆီသို့ ခဏတာ ခရီးထွက်ခွင့်ပေးသော အလှဆုံးလက်ဆောင်တစ်ခုပင် ဖြစ်တော့သည်။\n\n" +
                                "စာမျက်နှာအလယ်ကို တစ်ချက်နှိပ်လျှင် ဖတ်ရှုမှု Settings, Font Size, Paper/Sepia/Night Theme များ၊ Bookmark နှင့် Dictionary Lookup တို့ကို ချက်ချင်းဖွင့်သုံးနိုင်ပါသည်။"
                        ),
                        BookChapter(
                            title = "အခန်း (၂) · အိပ်မက်များကို မှတ်တမ်းတင်ခြင်း",
                            content = "နောက်တစ်နေ့ မနက်ခင်း နေရောင်ခြည်နုနုလေး အခန်းထဲဝင်လာချိန်တွင် မေသည် အကြိုက်ဆုံးစာကြောင်းလေးများကို Bookmark မှတ်ထားလိုက်သည်။\n\n" +
                                "ဖတ်နေရင်း မသိသော အင်္ဂလိပ်စကားလုံး သို့မဟုတ် မြန်မာဝေါဟာရတွေ့ပါက အပေါ်ဘားရှိ Dictionary ခလုတ်လေးနှိပ်ရုံဖြင့် အဘိဓာန်ချက်ချင်းရှာနိုင်သလို၊ ကြိုက်နှစ်သက်သော စာပိုဒ်ကိုလည်း Sticky Note ထဲ တိုက်ရိုက်သိမ်းဆည်းထားနိုင်သည်။\n\n" +
                                "သင့်ဖုန်းထဲရှိ မည်သည့် .epub, .txt သို့မဟုတ် .md စာအုပ်ကိုမဆို '+ Import Book' ခလုတ်နှိပ်၍ ထည့်သွင်းပြီး စာရွက်လှန်ဖတ်နိုင်ပါပြီ။ 🐱📚✨"
                        ),
                    ),
                ),
            )
            saveBooks(starter)
            return starter
        }
        return try {
            val arr = JSONArray(booksFile.readText())
            MutableList(arr.length()) { i ->
                val o = arr.getJSONObject(i)
                val chArr = o.optJSONArray("chapters") ?: JSONArray()
                val chapters = List(chArr.length()) { cIdx ->
                    val co = chArr.getJSONObject(cIdx)
                    BookChapter(co.optString("title", "Chapter ${cIdx + 1}"), co.optString("content", ""))
                }
                val bmArr = o.optJSONArray("bookmarks") ?: JSONArray()
                val bookmarks = MutableList(bmArr.length()) { bIdx ->
                    val bo = bmArr.getJSONObject(bIdx)
                    BookBookmark(
                        chapterIdx = bo.optInt("chapterIdx", 0),
                        pageIdx = bo.optInt("pageIdx", 0),
                        snippet = bo.optString("snippet", ""),
                        createdAtMs = bo.optLong("createdAtMs", System.currentTimeMillis()),
                    )
                }
                MobileBook(
                    id = o.optString("id", UUID.randomUUID().toString()),
                    title = o.optString("title", "Untitled Book"),
                    author = o.optString("author", "Unknown Author"),
                    chapters = chapters,
                    currentChapter = o.optInt("currentChapter", 0),
                    currentPage = o.optInt("currentPage", 0),
                    bookmarks = bookmarks,
                    importedAtMs = o.optLong("importedAtMs", System.currentTimeMillis()),
                )
            }
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    fun saveBooks(books: List<MobileBook>) {
        val arr = JSONArray()
        books.forEach { b ->
            val chArr = JSONArray()
            b.chapters.forEach { ch ->
                chArr.put(JSONObject().apply {
                    put("title", ch.title)
                    put("content", ch.content)
                })
            }
            val bmArr = JSONArray()
            b.bookmarks.forEach { bm ->
                bmArr.put(JSONObject().apply {
                    put("chapterIdx", bm.chapterIdx)
                    put("pageIdx", bm.pageIdx)
                    put("snippet", bm.snippet)
                    put("createdAtMs", bm.createdAtMs)
                })
            }
            arr.put(
                JSONObject().apply {
                    put("id", b.id)
                    put("title", b.title)
                    put("author", b.author)
                    put("chapters", chArr)
                    put("currentChapter", b.currentChapter)
                    put("currentPage", b.currentPage)
                    put("bookmarks", bmArr)
                    put("importedAtMs", b.importedAtMs)
                }
            )
        }
        booksFile.writeText(arr.toString())
    }

    // ==================== FILE IMPORT & EXPORT ====================

    fun resolveFileName(uri: Uri): String {
        return try {
            context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) c.getString(0) else null
            } ?: uri.lastPathSegment?.substringAfterLast('/') ?: "Imported File"
        } catch (_: Exception) {
            "Imported File"
        }
    }

    fun importDocumentFromUri(uri: Uri, folderId: String = "root"): MobileDoc? {
        val fileName = resolveFileName(uri)
        val title = fileName.substringBeforeLast('.').ifBlank { "Imported Document" }
        val text = context.contentResolver.openInputStream(uri)?.use {
            BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText()
        } ?: return null
        val isHtml = fileName.lowercase().endsWith(".html") || fileName.lowercase().endsWith(".htm")
        val plain = if (isHtml) stripHtmlToCleanParagraphs(text) else text
        return MobileDoc(
            id = "doc_${System.currentTimeMillis()}",
            title = title,
            body = plain,
            htmlBody = if (isHtml) text else "",
            folderId = folderId,
            updatedAtMs = System.currentTimeMillis(),
        )
    }

    fun importBookFromUri(uri: Uri): MobileBook? {
        val fileName = resolveFileName(uri)
        val cleanTitle = fileName.substringBeforeLast('.').ifBlank { "Imported Book" }
        val lower = fileName.lowercase()
        return if (lower.endsWith(".epub")) {
            parseEpub(uri, cleanTitle)
        } else {
            val raw = context.contentResolver.openInputStream(uri)?.use {
                BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText()
            } ?: return null
            val body = if (lower.endsWith(".html") || lower.endsWith(".htm")) stripHtmlToCleanParagraphs(raw) else raw
            val chapters = splitPlainTextIntoChapters(body, cleanTitle)
            MobileBook(
                id = "book_${System.currentTimeMillis()}",
                title = cleanTitle,
                author = "Imported File",
                chapters = chapters,
            )
        }
    }

    private fun parseEpub(uri: Uri, fallbackTitle: String): MobileBook? {
        val htmlFiles = LinkedHashMap<String, String>()
        var opfContent: String? = null
        var opfBaseDir = ""
        context.contentResolver.openInputStream(uri)?.use { input ->
            ZipInputStream(input).use { zis ->
                var entry = zis.nextEntry
                while (entry != null) {
                    val name = entry.name
                    val low = name.lowercase()
                    if (!entry.isDirectory) {
                        if (low.endsWith(".opf")) {
                            opfContent = zis.readBytes().toString(Charsets.UTF_8)
                            opfBaseDir = if (name.contains('/')) name.substringBeforeLast('/') + "/" else ""
                        } else if (low.endsWith(".xhtml") || low.endsWith(".html") || low.endsWith(".htm")) {
                            htmlFiles[name] = zis.readBytes().toString(Charsets.UTF_8)
                        }
                    }
                    entry = zis.nextEntry
                }
            }
        }
        if (htmlFiles.isEmpty()) return null

        var bookTitle = fallbackTitle
        var bookAuthor = "EPUB E-Book"
        val orderedKeys = mutableListOf<String>()

        opfContent?.let { opf ->
            Regex("<dc:title[^>]*>(.*?)</dc:title>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))
                .find(opf)?.groupValues?.getOrNull(1)?.trim()?.takeIf { it.isNotEmpty() }?.let {
                    bookTitle = decodeEntities(it)
                }
            Regex("<dc:creator[^>]*>(.*?)</dc:creator>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))
                .find(opf)?.groupValues?.getOrNull(1)?.trim()?.takeIf { it.isNotEmpty() }?.let {
                    bookAuthor = decodeEntities(it)
                }
            val idToHref = HashMap<String, String>()
            Regex("<item\\b([^>]*)/?>", RegexOption.IGNORE_CASE).findAll(opf).forEach { m ->
                val attrs = m.groupValues[1]
                val id = Regex("id\\s*=\\s*[\"']([^\"']+)[\"']", RegexOption.IGNORE_CASE).find(attrs)?.groupValues?.getOrNull(1)
                val href = Regex("href\\s*=\\s*[\"']([^\"']+)[\"']", RegexOption.IGNORE_CASE).find(attrs)?.groupValues?.getOrNull(1)
                if (id != null && href != null) {
                    idToHref[id] = opfBaseDir + href.substringBefore('#')
                }
            }
            Regex("<itemref\\b([^>]*)/?>", RegexOption.IGNORE_CASE).findAll(opf).forEach { m ->
                val idref = Regex("idref\\s*=\\s*[\"']([^\"']+)[\"']", RegexOption.IGNORE_CASE)
                    .find(m.groupValues[1])?.groupValues?.getOrNull(1)
                val path = idToHref[idref]
                if (path != null && htmlFiles.containsKey(path)) {
                    orderedKeys.add(path)
                }
            }
        }

        val finalKeys = if (orderedKeys.isNotEmpty()) orderedKeys else htmlFiles.keys.sorted()
        val chapters = mutableListOf<BookChapter>()
        finalKeys.forEachIndexed { idx, key ->
            val raw = htmlFiles[key] ?: return@forEachIndexed
            val titleMatch = Regex("<(?:h1|h2|title)[^>]*>(.*?)</(?:h1|h2|title)>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))
                .find(raw)?.groupValues?.getOrNull(1)?.let { stripHtmlToCleanParagraphs(it).trim() }
            val body = stripHtmlToCleanParagraphs(raw).trim()
            if (body.length > 15) {
                chapters.add(
                    BookChapter(
                        title = titleMatch?.takeIf { it.length in 2..90 } ?: "Chapter ${idx + 1}",
                        content = body,
                    )
                )
            }
        }
        if (chapters.isEmpty()) return null
        return MobileBook(
            id = "book_${System.currentTimeMillis()}",
            title = bookTitle,
            author = bookAuthor,
            chapters = chapters,
        )
    }

    private fun splitPlainTextIntoChapters(raw: String, fallbackTitle: String): List<BookChapter> {
        val text = raw.replace("\r\n", "\n").trim()
        if (text.length <= 6000) return listOf(BookChapter(fallbackTitle, text))
        val chunks = mutableListOf<BookChapter>()
        var idx = 0
        var part = 1
        while (idx < text.length) {
            val targetEnd = (idx + 5500).coerceAtMost(text.length)
            val cut = if (targetEnd < text.length) {
                val nl = text.lastIndexOf("\n\n", targetEnd)
                if (nl > idx + 1500) nl else targetEnd
            } else targetEnd
            chunks.add(BookChapter("Part $part", text.substring(idx, cut).trim()))
            idx = cut
            part++
        }
        return chunks
    }

    private fun stripHtmlToCleanParagraphs(html: String): String {
        val bodyOnly = Regex("<body[^>]*>(.*)</body>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))
            .find(html)?.groupValues?.getOrNull(1) ?: html
        return decodeEntities(
            bodyOnly
                .replace(Regex("<script[^>]*>.*?</script>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)), "")
                .replace(Regex("<style[^>]*>.*?</style>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)), "")
                .replace(Regex("<br\\s*/?>", RegexOption.IGNORE_CASE), "\n")
                .replace(Regex("</(p|div|h1|h2|h3|h4|li|blockquote|tr)>", RegexOption.IGNORE_CASE), "\n\n")
                .replace(Regex("<[^>]+>"), "")
                .replace(Regex("\n{3,}"), "\n\n")
                .trim()
        )
    }

    private fun decodeEntities(s: String): String = s
        .replace("&nbsp;", " ")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&rsquo;", "’")
        .replace("&lsquo;", "‘")
        .replace("&rdquo;", "”")
        .replace("&ldquo;", "“")
        .replace("&mdash;", "—")
        .replace("&hellip;", "…")

    // ==================== FULL VAULT BACKUP & RESTORE ====================

    fun exportFullBackupJson(): String {
        return JSONObject().apply {
            put("app", "NekoMobile")
            put("schemaVersion", 2)
            put("exportedAtMs", System.currentTimeMillis())
            put("folders", JSONArray(if (foldersFile.exists()) foldersFile.readText() else "[]"))
            put("docs", JSONArray(if (docsFile.exists()) docsFile.readText() else "[]"))
            put("notes", JSONArray(if (notesFile.exists()) notesFile.readText() else "[]"))
            put("databases", JSONArray(if (databasesFile.exists()) databasesFile.readText() else "[]"))
            put("books", JSONArray(if (booksFile.exists()) booksFile.readText() else "[]"))
        }.toString(2)
    }

    fun restoreFullBackupUri(uri: Uri): Boolean {
        return try {
            val raw = context.contentResolver.openInputStream(uri)?.use {
                BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText()
            } ?: return false
            val root = JSONObject(raw)
            if (root.optString("app") != "NekoMobile") return false
            root.optJSONArray("folders")?.let { foldersFile.writeText(it.toString()) }
            root.optJSONArray("docs")?.let { docsFile.writeText(it.toString()) }
            root.optJSONArray("notes")?.let { notesFile.writeText(it.toString()) }
            root.optJSONArray("databases")?.let { databasesFile.writeText(it.toString()) }
            root.optJSONArray("books")?.let { booksFile.writeText(it.toString()) }
            true
        } catch (_: Exception) {
            false
        }
    }

    fun writeTextToUri(uri: Uri, content: String): Boolean {
        return try {
            context.contentResolver.openOutputStream(uri, "wt")?.use { out ->
                out.write(content.toByteArray(Charsets.UTF_8))
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    fun getVaultStorageSummaryBytes(): Long {
        return listOf(foldersFile, docsFile, notesFile, booksFile, databasesFile)
            .filter { it.exists() }
            .sumOf { it.length() }
    }
}
