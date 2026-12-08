package com.nekofolio.keyboard.model

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

class KeyboardPrefs(context: Context) {
    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    var themeId: String
        get() = prefs.getString("theme_id", "liquid_frosted") ?: "liquid_frosted"
        set(v) = prefs.edit().putString("theme_id", v).apply()

    var myanmarLayout: MyanmarLayoutType
        get() = MyanmarLayoutType.fromId(prefs.getString("myanmar_layout", MyanmarLayoutType.GBOARD_STANDARD.id))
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

    /** Use Frequency-First EAISHRNOT English mapping when Neko Flow Duo is active */
    var nekoFlowEnglishEnabled: Boolean
        get() = prefs.getBoolean("neko_flow_english_enabled", true)
        set(v) = prefs.edit().putBoolean("neko_flow_english_enabled", v).apply()

    var onboardingCompleted: Boolean
        get() = prefs.getBoolean("onboarding_completed_v22", false)
        set(v) = prefs.edit().putBoolean("onboarding_completed_v22", v).apply()

    var primaryUseProfile: String
        get() = prefs.getString("primary_use_profile", "everyday") ?: "everyday"
        set(v) = prefs.edit().putString("primary_use_profile", v).apply()

    var myanmarInputMode: com.nekofolio.keyboard.engine.MyanmarInputMode
        get() = com.nekofolio.keyboard.engine.MyanmarInputMode.fromId(
            prefs.getString("myanmar_input_mode", com.nekofolio.keyboard.engine.MyanmarInputMode.HYBRID.id)
        )
        set(v) = prefs.edit().putString("myanmar_input_mode", v.id).apply()

    var toolbarTier: com.nekofolio.keyboard.engine.ToolbarTierPreset
        get() = com.nekofolio.keyboard.engine.ToolbarTierPreset.fromId(
            prefs.getString("toolbar_tier", com.nekofolio.keyboard.engine.ToolbarTierPreset.STUDENT.id)
        )
        set(v) = prefs.edit().putString("toolbar_tier", v.id).apply()

    fun getCustomToolbarTools(): List<String> {
        val raw = prefs.getString("custom_toolbar_tools", null)
        if (raw == null) return toolbarTier.defaultTools
        val list = readStringList("custom_toolbar_tools")
        return list.ifEmpty { toolbarTier.defaultTools }
    }

    fun applyToolbarTier(tier: com.nekofolio.keyboard.engine.ToolbarTierPreset) {
        toolbarTier = tier
        writeStringList("custom_toolbar_tools", tier.defaultTools)
    }

    fun setCustomToolbarTools(tools: List<String>) {
        if (tools.isNotEmpty()) {
            writeStringList("custom_toolbar_tools", tools)
        }
    }

    fun toggleCustomToolbarTool(toolId: String): Boolean {
        val cur = getCustomToolbarTools().toMutableList()
        val added = if (cur.contains(toolId)) {
            if (cur.size > 1) cur.remove(toolId)
            false
        } else {
            cur.add(toolId)
            true
        }
        writeStringList("custom_toolbar_tools", cur)
        return added
    }

    var emojiSkinTone: String
        get() = prefs.getString("emoji_skin_tone", "") ?: ""
        set(v) = prefs.edit().putString("emoji_skin_tone", v).apply()

    var emojiGender: String
        get() = prefs.getString("emoji_gender", "neutral") ?: "neutral"
        set(v) = prefs.edit().putString("emoji_gender", v).apply()

    /** Saved Stylized Fancy Text Vault */
    fun getSavedFancyClips(): List<String> {
        val stored = readStringList("saved_fancy_clips")
        if (stored.isNotEmpty()) return stored
        return listOf("✨ 𝓝𝓮𝓴𝓸 𝓚𝓮𝔂𝓫𝓸𝓪𝓻𝓭 ✨", "【 𝐎𝐧𝐥𝐢𝐧𝐞 𝐒𝐡𝐨𝐩 · 𝐑𝐞𝐚𝐝𝐲 】", "♡ 𝐓𝐡𝐚𝐧𝐤 𝐲𝐨𝐮 𝐬𝐨 𝐦𝐮𝐜𝐡 ♡")
    }

    fun addSavedFancyClip(text: String) {
        val clean = text.trim()
        if (clean.isEmpty()) return
        val list = getSavedFancyClips().toMutableList()
        list.remove(clean)
        list.add(0, clean)
        writeStringList("saved_fancy_clips", list.take(40))
    }

    fun removeSavedFancyClip(text: String) {
        val list = getSavedFancyClips().toMutableList()
        list.remove(text)
        writeStringList("saved_fancy_clips", list)
    }

    /** Favorite Dictionary Bookmarks (MainActivity Dictionary Explorer) */
    fun getFavoriteDictWords(): List<String> = readStringList("favorite_dict_words")

    fun toggleFavoriteDictWord(headword: String): Boolean {
        val clean = headword.trim()
        if (clean.isEmpty()) return false
        val list = getFavoriteDictWords().toMutableList()
        val added = if (list.contains(clean)) {
            list.remove(clean)
            false
        } else {
            list.add(0, clean)
            true
        }
        writeStringList("favorite_dict_words", list.take(150))
        return added
    }

    /** Pinned Clipboard History + Edit/Multi-Delete helpers */
    fun getPinnedClipboardItems(): List<String> = readStringList("pinned_clipboard_items")

    fun togglePinClipboardItem(text: String): Boolean {
        val clean = text.trim()
        if (clean.isEmpty()) return false
        val list = getPinnedClipboardItems().toMutableList()
        val pinned = if (list.contains(clean)) {
            list.remove(clean)
            false
        } else {
            list.add(0, clean)
            true
        }
        writeStringList("pinned_clipboard_items", list.take(24))
        return pinned
    }

    fun editClipboardHistoryItem(oldText: String, newText: String) {
        val cleanNew = newText.trim()
        if (cleanNew.isEmpty()) return
        val now = System.currentTimeMillis()
        val cur = getClipboardHistory().toMutableList()
        val idx = cur.indexOf(oldText)
        if (idx >= 0) cur[idx] = cleanNew else cur.add(0, cleanNew)
        val outArr = JSONArray()
        for (item in cur.take(20)) {
            outArr.put(JSONObject().apply { put("text", item); put("ts", now) })
        }
        prefs.edit().putString("clipboard_history_v2", outArr.toString()).apply()
        writeStringList("clipboard_history", cur.take(20))
        val pins = getPinnedClipboardItems().toMutableList()
        val pIdx = pins.indexOf(oldText)
        if (pIdx >= 0) {
            pins[pIdx] = cleanNew
            writeStringList("pinned_clipboard_items", pins)
        }
    }

    fun removeClipboardItems(items: Collection<String>) {
        if (items.isEmpty()) return
        val rem = items.toSet()
        val now = System.currentTimeMillis()
        val cur = getClipboardHistory().filterNot { it in rem }
        val outArr = JSONArray()
        for (item in cur.take(20)) {
            outArr.put(JSONObject().apply { put("text", item); put("ts", now) })
        }
        prefs.edit().putString("clipboard_history_v2", outArr.toString()).apply()
        writeStringList("clipboard_history", cur)
        val pins = getPinnedClipboardItems().filterNot { it in rem }
        writeStringList("pinned_clipboard_items", pins)
    }

    /** Enables smart visual-order reordering (ေ+အ+ာ+င+် -> အောင်, ြ+မ+င+် -> မြင်) */
    var myanmarSmartReorder: Boolean
        get() = prefs.getBoolean("myanmar_smart_reorder", true)
        set(v) = prefs.edit().putBoolean("myanmar_smart_reorder", v).apply()

    /** Real-time Myanmar + English autocorrect on Space */
    var autoCorrect: Boolean
        get() = prefs.getBoolean("auto_correct", true)
        set(v) = prefs.edit().putBoolean("auto_correct", v).apply()

    /** Velthuis shortcuts in Roman Pali layout (aa->ā, .t->ṭ, ~n->ñ) */
    var velthuisPali: Boolean
        get() = prefs.getBoolean("velthuis_pali", true)
        set(v) = prefs.edit().putBoolean("velthuis_pali", v).apply()

    /** Large Keyboard Mode for elderly / easy tapping */
    var largeMode: Boolean
        get() = prefs.getBoolean("large_mode", false)
        set(v) = prefs.edit().putBoolean("large_mode", v).apply()

    /** Show long-press alternate sub-characters directly on key caps */
    var showLongPressHints: Boolean
        get() = prefs.getBoolean("show_long_press_hints", true)
        set(v) = prefs.edit().putBoolean("show_long_press_hints", v).apply()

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

    /** Remembers last non-normal Fancy style for instant 1-tap Normal <-> Fancy toggling */
    var fancyLastStyleId: String
        get() = prefs.getString("fancy_last_style_id", "bold_serif") ?: "bold_serif"
        set(v) = prefs.edit().putString("fancy_last_style_id", v).apply()

    var clipboardEnabled: Boolean
        get() = prefs.getBoolean("clipboard_enabled", true)
        set(v) = prefs.edit().putBoolean("clipboard_enabled", v).apply()

    var showCuteSparkles: Boolean
        get() = prefs.getBoolean("show_cute_sparkles", true)
        set(v) = prefs.edit().putBoolean("show_cute_sparkles", v).apply()

    /** Myanglish Phonetic typing mode: "myanglish", "live", or "mixed" */
    var myanglishMode: String
        get() = prefs.getString("myanglish_mode", "myanglish") ?: "myanglish"
        set(v) = prefs.edit().putString("myanglish_mode", v).apply()

    /** Keep spaces inside active Myanglish composing clause ("min ko chit tal") */
    var myanglishClauseBuffer: Boolean
        get() = prefs.getBoolean("myanglish_clause_buffer", false)
        set(v) = prefs.edit().putBoolean("myanglish_clause_buffer", v).apply()

    /** Persisted adaptive Myanglish selection counts JSON (paused in passwords) */
    var myanglishLearningJson: String
        get() = prefs.getString("myanglish_learning_json", "[]") ?: "[]"
        set(v) = prefs.edit().putString("myanglish_learning_json", v).apply()

    /** Auto-speak each typed word aloud using Android TTS (helpful for learning & accessibility) */
    var speakTypedWords: Boolean
        get() = prefs.getBoolean("speak_typed_words", false)
        set(v) = prefs.edit().putBoolean("speak_typed_words", v).apply()

    /** Android TTS speed multiplier (0.75f, 1.0f, 1.25f) */
    var ttsSpeechRate: Float
        get() = prefs.getFloat("tts_speech_rate", 1.0f)
        set(v) = prefs.edit().putFloat("tts_speech_rate", v).apply()

    /** Voice Dictation language tag: "en-US" or "my-MM" */
    var voiceLangTag: String
        get() = prefs.getString("voice_lang_tag", "en-US") ?: "en-US"
        set(v) = prefs.edit().putString("voice_lang_tag", v).apply()

    /** Show Smart Contextual Quick Bar for Facebook, YouTube, Telegram, Chrome, etc. */
    var appSmartStripEnabled: Boolean
        get() = prefs.getBoolean("app_smart_strip_enabled", true)
        set(v) = prefs.edit().putBoolean("app_smart_strip_enabled", v).apply()

    fun getRecentDictSearches(): List<String> = readStringList("recent_dict_searches")

    fun addRecentDictSearch(q: String) {
        val clean = q.trim()
        if (clean.length < 2 || clean.length > 36) return
        val list = getRecentDictSearches().toMutableList()
        list.remove(clean)
        list.add(0, clean)
        writeStringList("recent_dict_searches", list.take(12))
    }

    fun getRecentEmojis(): List<String> {
        val stored = readStringList("recent_emojis")
        if (stored.isNotEmpty()) return stored
        return listOf("😊", "❤️", "🙏", "🌸", "🎀", "✨", "👍", "😭", "🔥", "🎉", "🐱", "☕")
    }

    fun pushRecentEmoji(emoji: String) {
        val clean = emoji.trim()
        if (clean.isEmpty() || clean.length > 32) return
        val list = getRecentEmojis().toMutableList()
        list.remove(clean)
        list.add(0, clean)
        writeStringList("recent_emojis", list.take(36))
    }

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

    /** Personal next-word bigram learning (strictly disabled in password fields!) */
    fun getPersonalNextWords(prevWord: String): List<String> {
        val key = prevWord.trim().lowercase()
        if (key.isEmpty()) return emptyList()
        val raw = prefs.getString("personal_bigrams", null) ?: return emptyList()
        return try {
            val obj = JSONObject(raw)
            val arr = obj.optJSONArray(key) ?: return emptyList()
            (0 until arr.length()).mapNotNull { arr.optString(it).takeIf(String::isNotEmpty) }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun recordPersonalBigram(prevWord: String, nextWord: String) {
        val p = prevWord.trim().lowercase()
        val n = nextWord.trim()
        if (p.length < 1 || n.length < 1 || p.length > 32 || n.length > 32) return
        try {
            val raw = prefs.getString("personal_bigrams", null)
            val obj = if (raw != null) JSONObject(raw) else JSONObject()
            val arr = obj.optJSONArray(p)
            val list = ArrayList<String>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val v = arr.optString(i)
                    if (v.isNotEmpty()) list.add(v)
                }
            }
            list.remove(n)
            list.add(0, n)
            val outArr = JSONArray()
            list.take(6).forEach { outArr.put(it) }
            obj.put(p, outArr)
            // Keep store compact (~250 keys max)
            if (obj.length() > 260) {
                val firstKey = obj.keys().next()
                obj.remove(firstKey)
            }
            prefs.edit().putString("personal_bigrams", obj.toString()).apply()
        } catch (_: Exception) {
            // ignore
        }
    }

    /** Incognito Mode: pauses all personal word, bigram, touch & clipboard history learning */
    var incognitoMode: Boolean
        get() = prefs.getBoolean("incognito_mode", false)
        set(v) = prefs.edit().putBoolean("incognito_mode", v).apply()

    /** Adaptive Touch Correction based on per-key normalized tap offsets */
    var adaptiveTouchEnabled: Boolean
        get() = prefs.getBoolean("adaptive_touch_enabled", true)
        set(v) = prefs.edit().putBoolean("adaptive_touch_enabled", v).apply()

    /** Auto-delete clipboard history TTL in minutes (15, 60, 1440, or 0 for manual only) */
    var clipboardTtlMinutes: Int
        get() = prefs.getInt("clipboard_ttl_minutes", 1440)
        set(v) = prefs.edit().putInt("clipboard_ttl_minutes", v).apply()

    /** Serialized touch calibration stats JSON */
    var touchCalibrationJson: String
        get() = prefs.getString("touch_calibration_json", "") ?: ""
        set(v) = prefs.edit().putString("touch_calibration_json", v).apply()

    /** Modular Keyboard Modes pinned on toolbar */
    fun getEnabledModeIds(): List<String> {
        val raw = prefs.getString("enabled_modular_modes", null)
        if (raw == null) return listOf("seller", "content_writer")
        return readStringList("enabled_modular_modes")
    }

    fun toggleEnabledMode(modeId: String): Boolean {
        val cur = getEnabledModeIds().toMutableList()
        val added = if (cur.contains(modeId)) {
            cur.remove(modeId)
            false
        } else {
            cur.add(modeId)
            true
        }
        writeStringList("enabled_modular_modes", cur)
        return added
    }

    fun clearAllPersonalWords() {
        writeStringList("personal_words", emptyList())
    }

    fun getAllPersonalBigrams(): List<Pair<String, String>> {
        val raw = prefs.getString("personal_bigrams", null) ?: return emptyList()
        return try {
            val obj = JSONObject(raw)
            val list = ArrayList<Pair<String, String>>()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val p = keys.next()
                val arr = obj.optJSONArray(p) ?: continue
                for (i in 0 until arr.length()) {
                    val w = arr.optString(i)
                    if (w.isNotEmpty()) list.add(p to w)
                }
            }
            list
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun removePersonalBigram(prevWord: String, nextWord: String) {
        val raw = prefs.getString("personal_bigrams", null) ?: return
        try {
            val obj = JSONObject(raw)
            val arr = obj.optJSONArray(prevWord) ?: return
            val kept = JSONArray()
            for (i in 0 until arr.length()) {
                val w = arr.optString(i)
                if (w != nextWord && w.isNotEmpty()) kept.put(w)
            }
            if (kept.length() == 0) obj.remove(prevWord) else obj.put(prevWord, kept)
            prefs.edit().putString("personal_bigrams", obj.toString()).apply()
        } catch (_: Exception) {
            // ignore
        }
    }

    fun clearAllPersonalBigrams() {
        prefs.edit().remove("personal_bigrams").apply()
    }

    fun getClipboardHistory(): List<String> {
        val rawV2 = prefs.getString("clipboard_history_v2", null)
        val ttlMs = if (clipboardTtlMinutes > 0) clipboardTtlMinutes * 60_000L else 0L
        val now = System.currentTimeMillis()
        if (rawV2 != null) {
            return try {
                val arr = JSONArray(rawV2)
                val out = ArrayList<String>()
                val kept = JSONArray()
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    val txt = obj.optString("text")
                    val ts = obj.optLong("ts", now)
                    if (txt.isEmpty()) continue
                    if (ttlMs > 0 && now - ts > ttlMs) continue
                    out.add(txt)
                    kept.put(obj)
                }
                if (kept.length() != arr.length()) {
                    prefs.edit().putString("clipboard_history_v2", kept.toString()).apply()
                }
                out
            } catch (_: Exception) {
                emptyList()
            }
        }
        return readStringList("clipboard_history")
    }

    /** Stores clip with TTL timestamp ONLY when NOT Incognito and NOT an OTP/password/token */
    fun pushClipboardItem(text: String): String? {
        if (!clipboardEnabled || incognitoMode) return "Paused"
        val clean = text.trim()
        if (clean.isEmpty() || clean.length > 500) return "Ignored"
        val secretReason = com.nekofolio.keyboard.engine.ModularModesEngine.detectSensitiveSecret(clean)
        if (secretReason != null) return secretReason
        val now = System.currentTimeMillis()
        val existing = getClipboardHistory().toMutableList()
        existing.remove(clean)
        existing.add(0, clean)
        val outArr = JSONArray()
        for (item in existing.take(20)) {
            outArr.put(JSONObject().apply { put("text", item); put("ts", now) })
        }
        prefs.edit().putString("clipboard_history_v2", outArr.toString()).apply()
        writeStringList("clipboard_history", existing.take(20))
        return null
    }

    fun clearClipboardHistory() {
        prefs.edit().remove("clipboard_history_v2").apply()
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
            "Namo tassa bhagavato arahato sammāsambuddhassa ☸",
            "Have a lovely day! ✨",
            "(｡•̀ᴗ-)✧",
            "♡₊˚ 🦢・₊✧",
        )
    }

    fun getCustomOverrides(layoutId: String): Map<String, Pair<String, String>> {
        val raw = prefs.getString("custom_overrides_$layoutId", null) ?: return emptyMap()
        return try {
            val obj = JSONObject(raw)
            val map = HashMap<String, Pair<String, String>>()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                val arr = obj.optJSONArray(k) ?: continue
                if (arr.length() >= 2) {
                    map[k] = arr.optString(0) to arr.optString(1)
                }
            }
            map
        } catch (_: Exception) {
            emptyMap()
        }
    }

    fun setCustomOverride(layoutId: String, keyLabel: String, out: String, shiftOut: String) {
        val raw = prefs.getString("custom_overrides_$layoutId", null)
        val obj = try { if (raw != null) JSONObject(raw) else JSONObject() } catch (_: Exception) { JSONObject() }
        val arr = JSONArray().apply { put(out); put(shiftOut) }
        obj.put(keyLabel, arr)
        prefs.edit().putString("custom_overrides_$layoutId", obj.toString()).apply()
    }

    fun clearCustomOverrides(layoutId: String) {
        prefs.edit().remove("custom_overrides_$layoutId").apply()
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

    // ==================== ONLINE SHOP SELLER MODE PROFILE ====================

    var sellerTone: String
        get() = prefs.getString("seller_tone", "female") ?: "female"
        set(value) = prefs.edit().putString("seller_tone", value).apply()

    var sellerShopName: String
        get() = prefs.getString("seller_shop_name", "") ?: ""
        set(value) = prefs.edit().putString("seller_shop_name", value).apply()

    var sellerPaymentAccounts: String
        get() = prefs.getString("seller_payment_accounts", "") ?: ""
        set(value) = prefs.edit().putString("seller_payment_accounts", value).apply()

    var sellerDefaultPrice: String
        get() = prefs.getString("seller_default_price", "15000") ?: "15000"
        set(value) = prefs.edit().putString("seller_default_price", value).apply()

    var sellerDefaultDeliFee: Long
        get() = prefs.getLong("seller_default_deli_fee", 2500L)
        set(value) = prefs.edit().putLong("seller_default_deli_fee", value).apply()

    var sellerDefaultDays: String
        get() = prefs.getString("seller_default_days", "2-3") ?: "2-3"
        set(value) = prefs.edit().putString("seller_default_days", value).apply()

    fun getSellerFavorites(): List<String> {
        val raw = prefs.getString("seller_favorites", null)
            ?: return listOf(
                "seller_greeting_001",
                "seller_pricing_001",
                "seller_stock_001",
                "seller_order_011",
                "seller_customer_info_001",
                "seller_payment_010",
            )
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { arr.optString(it).takeIf(String::isNotEmpty) }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun toggleSellerFavorite(templateId: String): Boolean {
        val cur = getSellerFavorites().toMutableList()
        val added: Boolean
        if (cur.contains(templateId)) {
            cur.remove(templateId)
            added = false
        } else {
            cur.add(0, templateId)
            added = true
        }
        writeStringList("seller_favorites", cur)
        return added
    }

    fun getSellerCustomShortcuts(): Map<String, String> {
        val raw = prefs.getString("seller_custom_shortcuts", null) ?: return emptyMap()
        return try {
            val obj = JSONObject(raw)
            val map = LinkedHashMap<String, String>()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                val v = obj.optString(k)
                if (k.isNotBlank() && v.isNotBlank()) map[k] = v
            }
            map
        } catch (_: Exception) {
            emptyMap()
        }
    }

    fun putSellerCustomShortcut(shortcut: String, expandedText: String) {
        val clean = shortcut.trim().lowercase().let { if (it.startsWith(";")) it else ";$it" }
        val txt = expandedText.trim()
        if (clean.length < 2 || txt.isEmpty()) return
        val cur = getSellerCustomShortcuts().toMutableMap()
        cur[clean] = txt
        val obj = JSONObject()
        cur.forEach { (k, v) -> obj.put(k, v) }
        prefs.edit().putString("seller_custom_shortcuts", obj.toString()).apply()
    }

    fun removeSellerCustomShortcut(shortcut: String) {
        val cur = getSellerCustomShortcuts().toMutableMap()
        cur.remove(shortcut)
        val obj = JSONObject()
        cur.forEach { (k, v) -> obj.put(k, v) }
        prefs.edit().putString("seller_custom_shortcuts", obj.toString()).apply()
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
