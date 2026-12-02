package com.nekofolio.keyboard.model

import android.content.Context
import org.json.JSONArray

class KeyboardPrefs(context: Context) {
    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    var themeId: String
        get() = prefs.getString("theme_id", "sakura_milk") ?: "sakura_milk"
        set(v) = prefs.edit().putString("theme_id", v).apply()

    var myanmarLayout: MyanmarLayoutType
        get() = MyanmarLayoutType.fromId(prefs.getString("myanmar_layout", MyanmarLayoutType.BAGAN_SMART.id))
        set(v) = prefs.edit().putString("myanmar_layout", v.id).apply()

    var keyShape: KeyShape
        get() = KeyShape.fromId(prefs.getString("key_shape", KeyShape.SQUIRCLE.id))
        set(v) = prefs.edit().putString("key_shape", v.id).apply()

    /** Continuous keyboard height percentage: 75% to 140% (default 100%) */
    var heightPercent: Int
        get() = prefs.getInt("height_percent", 100).coerceIn(75, 140)
        set(v) = prefs.edit().putInt("height_percent", v.coerceIn(75, 140)).apply()

    /** Continuous key label font size percentage: 80% to 135% (default 100%) */
    var fontScalePercent: Int
        get() = prefs.getInt("font_scale_percent", 100).coerceIn(80, 135)
        set(v) = prefs.edit().putInt("font_scale_percent", v.coerceIn(80, 135)).apply()

    /** Bottom gesture-bar comfort cushion in dp: 0 to 24 (default 6) */
    var bottomPaddingDp: Int
        get() = prefs.getInt("bottom_padding_dp", 6).coerceIn(0, 24)
        set(v) = prefs.edit().putInt("bottom_padding_dp", v.coerceIn(0, 24)).apply()

    var soundStyle: SoundStyle
        get() = SoundStyle.fromId(prefs.getString("sound_style", SoundStyle.SOFT_POP.id))
        set(v) = prefs.edit().putString("sound_style", v.id).apply()

    var hapticEnabled: Boolean
        get() = prefs.getBoolean("haptic_enabled", true)
        set(v) = prefs.edit().putBoolean("haptic_enabled", v).apply()

    var popupPreview: Boolean
        get() = prefs.getBoolean("popup_preview", true)
        set(v) = prefs.edit().putBoolean("popup_preview", v).apply()

    var showNumberRow: Boolean
        get() = prefs.getBoolean("show_number_row", true)
        set(v) = prefs.edit().putBoolean("show_number_row", v).apply()

    var oneHandedMode: OneHandedMode
        get() = OneHandedMode.fromId(prefs.getString("one_handed_mode", OneHandedMode.OFF.id))
        set(v) = prefs.edit().putString("one_handed_mode", v.id).apply()

    /** Enables smart visual-order reordering (ေ+အ+ာ+င+် -> အောင်, ြ+မ+င+် -> မြင်) */
    var myanmarSmartReorder: Boolean
        get() = prefs.getBoolean("myanmar_smart_reorder", true)
        set(v) = prefs.edit().putBoolean("myanmar_smart_reorder", v).apply()

    /** Flicking any key slightly upward types its Shift character! */
    var swipeUpForShift: Boolean
        get() = prefs.getBoolean("swipe_up_for_shift", true)
        set(v) = prefs.edit().putBoolean("swipe_up_for_shift", v).apply()

    /** Cute floating heart/sparkle particle burst when tapping keys */
    var cuteKeyBurst: Boolean
        get() = prefs.getBoolean("cute_key_burst", true)
        set(v) = prefs.edit().putBoolean("cute_key_burst", v).apply()

    var autoCap: Boolean
        get() = prefs.getBoolean("auto_cap", true)
        set(v) = prefs.edit().putBoolean("auto_cap", v).apply()

    var doubleSpacePeriod: Boolean
        get() = prefs.getBoolean("double_space_period", true)
        set(v) = prefs.edit().putBoolean("double_space_period", v).apply()

    /** "my" or "en" */
    var activeLang: String
        get() = prefs.getString("active_lang", "my") ?: "my"
        set(v) = prefs.edit().putString("active_lang", v).apply()

    /** Fancy English aesthetic font style id */
    var fancyFontId: String
        get() = prefs.getString("fancy_font_id", "normal") ?: "normal"
        set(v) = prefs.edit().putString("fancy_font_id", v).apply()

    var clipboardEnabled: Boolean
        get() = prefs.getBoolean("clipboard_enabled", true)
        set(v) = prefs.edit().putBoolean("clipboard_enabled", v).apply()

    var showCuteSparkles: Boolean
        get() = prefs.getBoolean("show_cute_sparkles", true)
        set(v) = prefs.edit().putBoolean("show_cute_sparkles", v).apply()

    fun getPersonalWords(): List<String> = readStringList("personal_words")

    fun addPersonalWord(word: String) {
        val clean = word.trim()
        if (clean.length < 2 || clean.length > 48) return
        val list = getPersonalWords().toMutableList()
        list.remove(clean)
        list.add(0, clean)
        writeStringList("personal_words", list.take(300))
    }

    fun removePersonalWord(word: String) {
        val list = getPersonalWords().toMutableList()
        list.remove(word)
        writeStringList("personal_words", list)
    }

    fun getClipboardHistory(): List<String> = readStringList("clipboard_history")

    fun pushClipboardItem(text: String) {
        if (!clipboardEnabled) return
        val clean = text.trim()
        if (clean.isEmpty() || clean.length > 500) return
        val list = getClipboardHistory().toMutableList()
        list.remove(clean)
        list.add(0, clean)
        writeStringList("clipboard_history", list.take(20))
    }

    fun clearClipboardHistory() {
        writeStringList("clipboard_history", emptyList())
    }

    fun getQuickSnippets(): List<String> {
        val stored = readStringList("quick_snippets")
        if (stored.isNotEmpty()) return stored
        return listOf(
            "မင်္ဂလာပါ 🌸",
            "ကျေးဇူးအများကြီးတင်ပါတယ် 💖",
            "ဟုတ်ကဲ့ရှင့် 🎀",
            "ခဏလေးနော် 🐾",
            "Have a lovely day! ✨",
            "(｡•̀ᴗ-)✧",
            "♡₊˚ 🦢・₊✧",
        )
    }

    fun addQuickSnippet(snippet: String) {
        val clean = snippet.trim()
        if (clean.isEmpty()) return
        val list = getQuickSnippets().toMutableList()
        list.remove(clean)
        list.add(0, clean)
        writeStringList("quick_snippets", list.take(28))
    }

    fun removeQuickSnippet(snippet: String) {
        val list = getQuickSnippets().toMutableList()
        list.remove(snippet)
        writeStringList("quick_snippets", list)
    }

    private fun readStringList(key: String): List<String> {
        val raw = prefs.getString(key, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { arr.optString(it).takeIf(String::isNotEmpty) }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun writeStringList(key: String, items: List<String>) {
        val arr = JSONArray()
        items.forEach { arr.put(it) }
        prefs.edit().putString(key, arr.toString()).apply()
    }

    companion object {
        const val PREFS_NAME = "neko_keyboard_prefs"
    }
}
