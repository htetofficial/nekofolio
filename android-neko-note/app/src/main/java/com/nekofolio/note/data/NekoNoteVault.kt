package com.nekofolio.note.data

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

class NekoNoteVault(private val context: Context) {
    private val vaultFile = File(context.filesDir, "nekonote_vault_v2.json")
    private val sketchesDir = File(context.filesDir, "sketches").apply { mkdirs() }
    private val prefs = context.getSharedPreferences("neko_note_prefs", Context.MODE_PRIVATE)

    val notes: MutableList<NekoNoteItem> = mutableListOf()
    val customFolders: MutableList<String> = mutableListOf()

    var themeId: String
        get() = prefs.getString("theme_id", "sakura") ?: "sakura"
        set(v) { prefs.edit().putString("theme_id", v).apply() }

    var fontSizeSp: Float
        get() = prefs.getFloat("font_size_sp", 16f)
        set(v) { prefs.edit().putFloat("font_size_sp", v.coerceIn(13f, 24f)).apply() }

    var gridView: Boolean
        get() = prefs.getBoolean("grid_view", true)
        set(v) { prefs.edit().putBoolean("grid_view", v).apply() }

    var usePyidaungsu: Boolean
        get() = prefs.getBoolean("use_pyidaungsu", true)
        set(v) { prefs.edit().putBoolean("use_pyidaungsu", v).apply() }

    init {
        load()
    }

    fun allFolders(): List<String> {
        val defaults = listOf("General", "Ideas", "Projects", "Study", "Reading Quotes", "Personal")
        val set = LinkedHashSet<String>()
        set.addAll(defaults)
        set.addAll(customFolders)
        for (n in notes) {
            if (!n.isTrashed() && n.folder.isNotBlank()) set.add(n.folder)
        }
        return set.toList()
    }

    fun allTags(): List<String> {
        val set = LinkedHashSet<String>()
        for (n in notes) {
            if (!n.isTrashed()) {
                for (t in n.tags) if (t.isNotBlank()) set.add(t)
            }
        }
        return set.toList().sorted()
    }

    fun addFolder(name: String) {
        val clean = name.trim()
        if (clean.isNotEmpty() && !customFolders.contains(clean)) {
            customFolders.add(clean)
            save()
        }
    }

    fun load() {
        notes.clear()
        customFolders.clear()
        if (!vaultFile.exists()) {
            seedStarterNotes()
            save()
            return
        }
        try {
            val obj = JSONObject(vaultFile.readText(Charsets.UTF_8))
            val nArr = obj.optJSONArray("notes")
            if (nArr != null) {
                for (i in 0 until nArr.length()) {
                    val no = nArr.optJSONObject(i) ?: continue
                    notes.add(NekoNoteItem.fromJson(no))
                }
            }
            val fArr = obj.optJSONArray("folders")
            if (fArr != null) {
                for (i in 0 until fArr.length()) {
                    val f = fArr.optString(i).trim()
                    if (f.isNotEmpty()) customFolders.add(f)
                }
            }
            if (notes.isEmpty()) {
                seedStarterNotes()
                save()
            }
        } catch (_: Exception) {
            seedStarterNotes()
            save()
        }
    }

    fun save() {
        val root = JSONObject()
        root.put("schema", "nekonote-v2")
        root.put("exportedAt", System.currentTimeMillis())
        val nArr = JSONArray()
        for (n in notes) nArr.put(n.toJson())
        root.put("notes", nArr)
        root.put("folders", JSONArray(customFolders))
        val tmp = File(context.filesDir, "nekonote_vault_v2.tmp")
        tmp.writeText(root.toString(2), Charsets.UTF_8)
        tmp.renameTo(vaultFile)
    }

    fun exportVaultJson(): String {
        val root = JSONObject()
        root.put("schema", "nekonote-v2")
        root.put("app", "Neko Note Alpha Nightly")
        root.put("exportedAt", System.currentTimeMillis())
        val nArr = JSONArray()
        for (n in notes) nArr.put(n.toJson())
        root.put("notes", nArr)
        root.put("folders", JSONArray(customFolders))
        return root.toString(2)
    }

    fun importVaultJson(jsonText: String): Int {
        val root = JSONObject(jsonText)
        val arr = root.optJSONArray("notes") ?: return 0
        var imported = 0
        val existingIds = notes.map { it.id }.toMutableSet()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            val item = NekoNoteItem.fromJson(obj)
            val safeId = if (existingIds.contains(item.id)) "${item.id}-imp-$i" else item.id
            existingIds.add(safeId)
            notes.add(0, item.copy(id = safeId))
            imported++
        }
        if (imported > 0) save()
        return imported
    }

    fun upsertNote(note: NekoNoteItem, saveRevision: Boolean = false) {
        note.updatedAt = System.currentTimeMillis()
        if (saveRevision && !note.locked) {
            val lastRev = note.revisions.firstOrNull()
            if (lastRev == null || lastRev.contentMarkdown != note.contentMarkdown || lastRev.title != note.title) {
                note.revisions.add(
                    0,
                    NoteRevision(
                        timestamp = note.updatedAt,
                        title = note.title,
                        plainPreview = note.plainText().take(90),
                        contentHtml = note.contentHtml,
                        contentMarkdown = note.contentMarkdown
                    )
                )
                while (note.revisions.size > 15) note.revisions.removeAt(note.revisions.lastIndex)
            }
        }
        val idx = notes.indexOfFirst { it.id == note.id }
        if (idx >= 0) notes[idx] = note else notes.add(0, note)
        sortNotes()
        save()
    }

    fun createNote(
        title: String = "မှတ်စုအသစ် · New Note",
        contentMarkdown: String = "",
        folder: String = "General",
        colorId: String = "sakura",
        checklistMode: Boolean = false,
        tags: List<String> = emptyList()
    ): NekoNoteItem {
        val now = System.currentTimeMillis()
        val item = NekoNoteItem(
            id = "note-${now.toString(36)}-${(100..999).random()}",
            title = title,
            contentMarkdown = contentMarkdown,
            contentHtml = "",
            folder = folder,
            tags = tags.toMutableList(),
            colorId = colorId,
            checklistMode = checklistMode,
            createdAt = now,
            updatedAt = now
        )
        notes.add(0, item)
        sortNotes()
        save()
        return item
    }

    fun moveToTrash(id: String) {
        notes.firstOrNull { it.id == id }?.let {
            it.trashedAt = System.currentTimeMillis()
            it.pinned = false
            save()
        }
    }

    fun restoreFromTrash(id: String) {
        notes.firstOrNull { it.id == id }?.let {
            it.trashedAt = 0L
            it.updatedAt = System.currentTimeMillis()
            sortNotes()
            save()
        }
    }

    fun deletePermanently(id: String) {
        val target = notes.firstOrNull { it.id == id }
        if (target != null && target.sketchFile.isNotBlank()) {
            File(sketchesDir, target.sketchFile).delete()
        }
        notes.removeAll { it.id == id }
        save()
    }

    fun backlinksFor(targetNote: NekoNoteItem): List<NekoNoteItem> {
        val key = targetNote.title.trim().lowercase()
        if (key.isEmpty()) return emptyList()
        return notes.filter { other ->
            other.id != targetNote.id &&
                !other.isTrashed() &&
                !other.locked &&
                other.extractWikiLinks().any { it.lowercase() == key }
        }
    }

    fun saveSketch(noteId: String, bitmap: Bitmap): String {
        val name = "sketch_${noteId.replace(Regex("[^a-zA-Z0-9_-]"), "_")}.png"
        val out = File(sketchesDir, name)
        FileOutputStream(out).use { fos ->
            bitmap.compress(Bitmap.CompressFormat.PNG, 95, fos)
        }
        return name
    }

    fun loadSketch(fileName: String): Bitmap? {
        if (fileName.isBlank()) return null
        val f = File(sketchesDir, fileName)
        if (!f.exists()) return null
        return BitmapFactory.decodeFile(f.absolutePath)
    }

    fun exportNoteMarkdown(note: NekoNoteItem): String {
        val sb = StringBuilder()
        sb.append("# ").append(note.title).append("\n\n")
        sb.append("Folder: ").append(note.folder).append("\n")
        if (note.tags.isNotEmpty()) sb.append("Tags: ").append(note.tags.joinToString(", ")).append("\n")
        if (note.dueDate.isNotBlank()) sb.append("Due: ").append(note.dueDate).append("\n")
        sb.append("\n").append(note.contentMarkdown).append("\n")
        return sb.toString()
    }

    fun exportNoteHtml(note: NekoNoteItem): String {
        val body = if (note.contentHtml.isNotBlank()) note.contentHtml
        else note.contentMarkdown
            .replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            .replace("\n", "<br/>")
        return """<!doctype html>
<html lang="my"><head><meta charset="utf-8"/><title>${note.title}</title>
<style>body{font-family:Pyidaungsu,sans-serif;max-width:720px;margin:2rem auto;padding:0 1rem;line-height:1.75;color:#18181b;}</style>
</head><body><h1>${note.title}</h1><div>$body</div></body></html>"""
    }

    /**
     * Broadcasts a quick snippet or theme sync to Neko Keyboard if installed.
     */
    fun pinSnippetToNekoKeyboard(note: NekoNoteItem): Boolean {
        return try {
            val snippet = "${note.title}: ${note.plainText().take(120)}"
            val intent = Intent("com.nekofolio.keyboard.ACTION_NEKO_SYNC").apply {
                setPackage("com.nekofolio.keyboard")
                putExtra("action", "add_snippet")
                putExtra("snippet", snippet)
            }
            context.sendBroadcast(intent)
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun sortNotes() {
        notes.sortWith(
            compareByDescending<NekoNoteItem> { it.pinned }
                .thenByDescending { it.updatedAt }
        )
    }

    private fun seedStarterNotes() {
        val now = System.currentTimeMillis()
        notes.add(
            NekoNoteItem(
                id = "note-welcome-nightly",
                title = "Welcome to Neko Note · မှတ်စုစာအုပ်",
                contentMarkdown = """- [x] 100% Offline, Free & Zero-Internet Permission (လုံးဝအခမဲ့ · အင်တာနက်မလို)
- [x] Live WYSIWYG Text Styles (Bold, Italic, H1–H3, Colors & Highlights)
- [x] Freehand Sketch & Handwriting Canvas (🎨 ပုံဆွဲ/လက်ရေးမှတ်စု)
- [x] [[Wiki-Links]] & Automatic Backlinks (မှတ်စုချိတ်ဆက်မှု)
- [ ] AES-256-GCM Per-Note PIN Lock (🔒 လျှို့ဝှက်မှတ်စု လော့ခ်ချရန်)
- [ ] Voice Dictation & 5 Smart Bilingual Templates (🎙️ အသံမှတ်စု & Template များ)

စမ်းကြည့်ရန် → [[Study & Ideas Hub]] ကို နှိပ်ပြီး ချိတ်ဆက်ထားသော မှတ်စုသို့ တိုက်ရိုက်သွားနိုင်ပါသည်။""",
                contentHtml = "",
                folder = "General",
                tags = mutableListOf("welcome", "nightly", "ecosystem"),
                colorId = "sakura",
                pinned = true,
                checklistMode = true,
                dueDate = "2026-12-05",
                createdAt = now - 60_000L,
                updatedAt = now
            )
        )
        notes.add(
            NekoNoteItem(
                id = "note-study-hub",
                title = "Study & Ideas Hub",
                contentMarkdown = """## 💡 အကြံဉာဏ်နှင့် စာလေ့လာမှတ်စု
- Backlink စနစ်ဖြင့် [[Welcome to Neko Note · မှတ်စုစာအုပ်]] နှင့် အပြန်အလှန် ချိတ်ဆက်ထားပါသည်။
- Tablet ဗားရှင်းတွင် ဘယ်ဘက် Sidebar + အလယ် Note List + ညာဘက် Live Editor & Split Sketch Canvas ကို တစ်ပြိုင်နက် သုံးနိုင်ပါသည်။
- .nekonote.json ဖိုင်ဖြင့် Desktop / Web NekoNote နှင့် အပြန်အလှန် Backup ကူးပြောင်းနိုင်ပါသည်။""",
                contentHtml = "",
                folder = "Ideas",
                tags = mutableListOf("ideas", "backlinks"),
                colorId = "matcha",
                pinned = false,
                checklistMode = false,
                createdAt = now - 120_000L,
                updatedAt = now - 30_000L
            )
        )
    }
}
