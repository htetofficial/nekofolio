package com.nekofolio.note.data

import android.graphics.Color
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

data class NoteRevision(
    val timestamp: Long,
    val title: String,
    val plainPreview: String,
    val contentHtml: String,
    val contentMarkdown: String
)

data class NekoNoteItem(
    val id: String,
    var title: String,
    var contentMarkdown: String,
    var contentHtml: String,
    var folder: String = "General",
    var tags: MutableList<String> = mutableListOf(),
    var colorId: String = "sakura",
    var pinned: Boolean = false,
    var archived: Boolean = false,
    var trashedAt: Long = 0L,
    var checklistMode: Boolean = false,
    var dueDate: String = "",
    var sketchFile: String = "",
    var locked: Boolean = false,
    var encryptedPayload: String = "",
    var revisions: MutableList<NoteRevision> = mutableListOf(),
    val createdAt: Long = System.currentTimeMillis(),
    var updatedAt: Long = System.currentTimeMillis()
) {
    fun isTrashed(): Boolean = trashedAt > 0L

    fun plainText(): String {
        if (locked) return "🔒 Locked note — enter PIN to unlock · လော့ခ်ချထားသော မှတ်စု"
        return contentMarkdown
            .replace(Regex("#+\\s*"), "")
            .replace(Regex("\\*\\*|__|~~|`"), "")
            .trim()
    }

    fun wordCount(): Int {
        if (locked) return 0
        val txt = plainText()
        if (txt.isBlank()) return 0
        return txt.split(Regex("\\s+")).count { it.isNotBlank() }
    }

    fun checklistProgress(): Pair<Int, Int> {
        if (locked) return 0 to 0
        var done = 0
        var total = 0
        val rx = Regex("^\\s*[-*]\\s*\\[([ xX])]\\s*(.*)$")
        for (line in contentMarkdown.lines()) {
            val m = rx.matchEntire(line)
            if (m != null) {
                total++
                if (m.groupValues[1].equals("x", ignoreCase = true)) done++
            }
        }
        return done to total
    }

    fun extractWikiLinks(): List<String> {
        if (locked) return emptyList()
        val rx = Regex("\\[\\[([^\\]|]+)(?:\\|[^\\]]+)?]]")
        return rx.findAll(contentMarkdown)
            .map { it.groupValues[1].trim() }
            .filter { it.isNotEmpty() }
            .distinct()
            .toList()
    }

    fun toJson(): JSONObject {
        val obj = JSONObject()
        obj.put("id", id)
        obj.put("title", title)
        obj.put("content", if (locked) "" else contentMarkdown)
        obj.put("contentHtml", if (locked) "" else contentHtml)
        obj.put("folder", folder)
        obj.put("tags", JSONArray(tags))
        obj.put("color", colorId)
        obj.put("pinned", pinned)
        obj.put("archived", archived)
        obj.put("trashedAt", trashedAt)
        obj.put("checklistMode", checklistMode)
        obj.put("dueDate", dueDate)
        obj.put("sketchFile", sketchFile)
        obj.put("locked", locked)
        obj.put("encryptedPayload", encryptedPayload)
        obj.put("createdAt", createdAt)
        obj.put("updatedAt", updatedAt)
        val revArr = JSONArray()
        for (r in revisions.take(15)) {
            revArr.put(
                JSONObject()
                    .put("timestamp", r.timestamp)
                    .put("title", r.title)
                    .put("plainPreview", r.plainPreview)
                    .put("contentHtml", r.contentHtml)
                    .put("contentMarkdown", r.contentMarkdown)
            )
        }
        obj.put("revisions", revArr)
        return obj
    }

    companion object {
        fun fromJson(obj: JSONObject): NekoNoteItem {
            val tagsList = mutableListOf<String>()
            val tArr = obj.optJSONArray("tags")
            if (tArr != null) {
                for (i in 0 until tArr.length()) {
                    val v = tArr.optString(i).trim()
                    if (v.isNotEmpty()) tagsList.add(v)
                }
            }
            val revs = mutableListOf<NoteRevision>()
            val rArr = obj.optJSONArray("revisions")
            if (rArr != null) {
                for (i in 0 until rArr.length()) {
                    val ro = rArr.optJSONObject(i) ?: continue
                    revs.add(
                        NoteRevision(
                            timestamp = ro.optLong("timestamp", 0L),
                            title = ro.optString("title", ""),
                            plainPreview = ro.optString("plainPreview", ""),
                            contentHtml = ro.optString("contentHtml", ""),
                            contentMarkdown = ro.optString("contentMarkdown", "")
                        )
                    )
                }
            }
            return NekoNoteItem(
                id = obj.optString("id", "note-${System.currentTimeMillis()}"),
                title = obj.optString("title", "Untitled Note"),
                contentMarkdown = obj.optString("content", ""),
                contentHtml = obj.optString("contentHtml", ""),
                folder = obj.optString("folder", "General").ifBlank { "General" },
                tags = tagsList,
                colorId = obj.optString("color", "default").ifBlank { "default" },
                pinned = obj.optBoolean("pinned", false),
                archived = obj.optBoolean("archived", false),
                trashedAt = obj.optLong("trashedAt", 0L),
                checklistMode = obj.optBoolean("checklistMode", false),
                dueDate = obj.optString("dueDate", ""),
                sketchFile = obj.optString("sketchFile", ""),
                locked = obj.optBoolean("locked", false),
                encryptedPayload = obj.optString("encryptedPayload", ""),
                revisions = revs,
                createdAt = obj.optLong("createdAt", System.currentTimeMillis()),
                updatedAt = obj.optLong("updatedAt", System.currentTimeMillis())
            )
        }
    }
}

data class NotePalette(
    val id: String,
    val name: String,
    val bg: Int,
    val surface: Int,
    val surfaceSoft: Int,
    val primary: Int,
    val accent: Int,
    val text: Int,
    val muted: Int,
    val border: Int,
    val isDark: Boolean
)

object NoteThemes {
    val ALL = listOf(
        NotePalette(
            id = "sakura",
            name = "🌸 Sakura Paper",
            bg = Color.parseColor("#FFF8FA"),
            surface = Color.parseColor("#FFFFFF"),
            surfaceSoft = Color.parseColor("#FCE7F3"),
            primary = Color.parseColor("#DB2777"),
            accent = Color.parseColor("#0F766E"),
            text = Color.parseColor("#18181B"),
            muted = Color.parseColor("#6B7280"),
            border = Color.parseColor("#F3D1E2"),
            isDark = false
        ),
        NotePalette(
            id = "warm",
            name = "📜 Warm Cream",
            bg = Color.parseColor("#FBF8F1"),
            surface = Color.parseColor("#FFFFFF"),
            surfaceSoft = Color.parseColor("#F4ECDC"),
            primary = Color.parseColor("#B45309"),
            accent = Color.parseColor("#0F766E"),
            text = Color.parseColor("#1F2937"),
            muted = Color.parseColor("#6B6458"),
            border = Color.parseColor("#E7DEC8"),
            isDark = false
        ),
        NotePalette(
            id = "matcha",
            name = "🍵 Matcha Calm",
            bg = Color.parseColor("#F4FAF6"),
            surface = Color.parseColor("#FFFFFF"),
            surfaceSoft = Color.parseColor("#DCFCE7"),
            primary = Color.parseColor("#047857"),
            accent = Color.parseColor("#DB2777"),
            text = Color.parseColor("#132A1E"),
            muted = Color.parseColor("#4B6356"),
            border = Color.parseColor("#C7E8D4"),
            isDark = false
        ),
        NotePalette(
            id = "sky",
            name = "☁️ Sky Studio",
            bg = Color.parseColor("#F3F8FD"),
            surface = Color.parseColor("#FFFFFF"),
            surfaceSoft = Color.parseColor("#E0F2FE"),
            primary = Color.parseColor("#0369A1"),
            accent = Color.parseColor("#7C3AED"),
            text = Color.parseColor("#0F172A"),
            muted = Color.parseColor("#475569"),
            border = Color.parseColor("#CBDCEB"),
            isDark = false
        ),
        NotePalette(
            id = "night",
            name = "🌙 Midnight Ink",
            bg = Color.parseColor("#0F141F"),
            surface = Color.parseColor("#182032"),
            surfaceSoft = Color.parseColor("#232E47"),
            primary = Color.parseColor("#F472B6"),
            accent = Color.parseColor("#2DD4BF"),
            text = Color.parseColor("#F3F4F6"),
            muted = Color.parseColor("#9CA3AF"),
            border = Color.parseColor("#2D3A54"),
            isDark = true
        )
    )

    fun byId(id: String): NotePalette = ALL.firstOrNull { it.id == id } ?: ALL.first()
}

object NoteCardColors {
    data class CardTint(val id: String, val label: String, val dot: Int, val lightBg: Int, val darkBg: Int)

    val ALL = listOf(
        CardTint("default", "Paper", Color.parseColor("#94A3B8"), Color.parseColor("#FFFFFF"), Color.parseColor("#182032")),
        CardTint("sakura", "Sakura", Color.parseColor("#EC4899"), Color.parseColor("#FFF0F6"), Color.parseColor("#2B1A29")),
        CardTint("gold", "Gold", Color.parseColor("#F59E0B"), Color.parseColor("#FFFBEB"), Color.parseColor("#2B2418")),
        CardTint("matcha", "Matcha", Color.parseColor("#10B981"), Color.parseColor("#ECFDF5"), Color.parseColor("#162A24")),
        CardTint("sky", "Sky", Color.parseColor("#0EA5E9"), Color.parseColor("#F0F9FF"), Color.parseColor("#162536")),
        CardTint("lavender", "Lavender", Color.parseColor("#8B5CF6"), Color.parseColor("#F5F3FF"), Color.parseColor("#231C38"))
    )

    fun byId(id: String): CardTint = ALL.firstOrNull { it.id == id } ?: ALL.first()
}

data class NoteTemplate(
    val id: String,
    val icon: String,
    val name: String,
    val defaultTitle: String,
    val folder: String,
    val colorId: String,
    val checklistMode: Boolean,
    val tags: List<String>,
    val body: String
)

object NoteTemplates {
    val ALL = listOf(
        NoteTemplate(
            id = "daily",
            icon = "☀️",
            name = "Daily Journal · နေ့စဉ်ဒိုင်ယာရီ",
            defaultTitle = "Daily Journal · နေ့စဉ်မှတ်တမ်း",
            folder = "Personal",
            colorId = "gold",
            checklistMode = true,
            tags = listOf("daily", "journal"),
            body = "## ☀️ ယနေ့ အဓိကရည်မှန်းချက် (Top 3 Priorities)\n- [ ] Priority 1\n- [ ] Priority 2\n- [ ] Priority 3\n\n## 💭 မှတ်သားဖွယ်ရာနှင့် ကျေးဇူးတင်စရာ\n- ယနေ့ ပြီးမြောက်ခဲ့သောအရာ:\n- ချိတ်ဆက်မှတ်စု: [[Welcome to Neko Note]]"
        ),
        NoteTemplate(
            id = "cornell",
            icon = "🎓",
            name = "Cornell Study Notes · စာလေ့လာမှတ်စု",
            defaultTitle = "Study Notes · သင်ခန်းစာမှတ်စု",
            folder = "Study",
            colorId = "sky",
            checklistMode = false,
            tags = listOf("study", "cornell"),
            body = "## 📚 ဘာသာရပ် / ခေါင်းစဉ် (Topic)\n- ရက်စွဲ & အခန်း:\n\n## 🔑 အဓိကမေးခွန်းများ (Key Cues)\n- ဘာကြောင့် အရေးကြီးတာလဲ?\n\n## 📝 အသေးစိတ်မှတ်စု (Detailed Notes)\n- \n\n## ✨ အနှစ်ချုပ် (Summary)\n- "
        ),
        NoteTemplate(
            id = "meeting",
            icon = "🤝",
            name = "Meeting Minutes · အစည်းအဝေးမှတ်တမ်း",
            defaultTitle = "Meeting Notes · အစည်းအဝေးမှတ်တမ်း",
            folder = "Projects",
            colorId = "matcha",
            checklistMode = true,
            tags = listOf("meeting", "work"),
            body = "## 🤝 တက်ရောက်သူများ & အကြောင်းအရာ\n- Attendees:\n- Goal:\n\n## 📌 ဆွေးနွေးချက်များ (Discussion)\n- \n\n## ✅ ဆက်လက်လုပ်ဆောင်ရန် (Action Items)\n- [ ] Task 1 (@Owner)\n- [ ] Task 2 (@Owner)"
        ),
        NoteTemplate(
            id = "book",
            icon = "📖",
            name = "Book Quote & Review · စာအုပ်မှတ်စု",
            defaultTitle = "Book Notes · စာအုပ်မှတ်စု",
            folder = "Reading Quotes",
            colorId = "lavender",
            checklistMode = false,
            tags = listOf("book", "quote"),
            body = "## 📖 စာအုပ်အမည် & စာရေးသူ\n- Title:\n- Author:\n\n## 💬 နှစ်သက်သော စာသားကောက်နုတ်ချက် (Quotes)\n> \"\"\n\n## 💡 ကိုယ်ပိုင်အတွေးအမြင် (Reflections)\n- "
        ),
        NoteTemplate(
            id = "checklist",
            icon = "✅",
            name = "Task Checklist · လုပ်ဆောင်ရန်စာရင်း",
            defaultTitle = "Checklist · လုပ်ဆောင်ရန်စာရင်း",
            folder = "General",
            colorId = "sakura",
            checklistMode = true,
            tags = listOf("todo"),
            body = "- [ ] ပထမဆုံး လုပ်ဆောင်ရန်\n- [ ] ဒုတိယ လုပ်ဆောင်ရန်\n- [ ] တတိယ လုပ်ဆောင်ရန်"
        )
    )
}

/**
 * Local AES-256-GCM Note Lock Crypto (PBKDF2-HMAC-SHA256 60,000 iterations).
 * Keeps locked note content encrypted at rest inside the local JSON vault.
 */
object NoteLockCrypto {
    private const val ITERATIONS = 60_000
    private const val KEY_BITS = 256

    fun encrypt(pin: String, markdown: String, html: String): String {
        val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
        val iv = ByteArray(12).also { SecureRandom().nextBytes(it) }
        val key = deriveKey(pin, salt)
        val payload = JSONObject()
            .put("markdown", markdown)
            .put("html", html)
            .toString()
            .toByteArray(Charsets.UTF_8)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key, GCMParameterSpec(128, iv))
        val ct = cipher.doFinal(payload)
        return JSONObject()
            .put("v", 1)
            .put("salt", Base64.encodeToString(salt, Base64.NO_WRAP))
            .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
            .put("ct", Base64.encodeToString(ct, Base64.NO_WRAP))
            .toString()
    }

    fun decrypt(pin: String, encryptedJson: String): Pair<String, String>? {
        return try {
            val obj = JSONObject(encryptedJson)
            val salt = Base64.decode(obj.getString("salt"), Base64.NO_WRAP)
            val iv = Base64.decode(obj.getString("iv"), Base64.NO_WRAP)
            val ct = Base64.decode(obj.getString("ct"), Base64.NO_WRAP)
            val key = deriveKey(pin, salt)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, iv))
            val plain = String(cipher.doFinal(ct), Charsets.UTF_8)
            val pObj = JSONObject(plain)
            pObj.optString("markdown", "") to pObj.optString("html", "")
        } catch (_: Exception) {
            null
        }
    }

    private fun deriveKey(pin: String, salt: ByteArray): SecretKeySpec {
        val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        val spec = PBEKeySpec(pin.toCharArray(), salt, ITERATIONS, KEY_BITS)
        val bytes = factory.generateSecret(spec).encoded
        return SecretKeySpec(bytes, "AES")
    }
}
