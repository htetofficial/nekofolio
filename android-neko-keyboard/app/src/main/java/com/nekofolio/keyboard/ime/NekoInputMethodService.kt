package com.nekofolio.keyboard.ime

import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.inputmethodservice.InputMethodService
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.text.InputType
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.FrameLayout
import android.widget.GridLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import com.nekofolio.keyboard.engine.CuteSoundEngine
import com.nekofolio.keyboard.engine.LexicalSuggestionEngine
import com.nekofolio.keyboard.engine.MyanmarReorderEngine
import com.nekofolio.keyboard.model.KeyAction
import com.nekofolio.keyboard.model.KeyboardLayouts
import com.nekofolio.keyboard.model.KeyboardPrefs
import com.nekofolio.keyboard.model.KeyboardTheme
import com.nekofolio.keyboard.model.NekoThemes
import com.nekofolio.keyboard.model.OneHandedMode
import com.nekofolio.keyboard.ui.MainActivity

/**
 * System-wide Android InputMethodService for Neko Keyboard 🐱🎀.
 * Works across Messenger, Telegram, Viber, Facebook, TikTok, Chrome, Notes & every Android app!
 */
class NekoInputMethodService : InputMethodService(), NekoKeyboardView.Listener {

    private enum class KeyboardLayer { LETTERS, SYMBOLS, SYMBOLS_EXTRA }
    private enum class SubPanel { NONE, EMOJI, THEMES, CLIPBOARD }

    private lateinit var prefs: KeyboardPrefs
    private lateinit var lexicalEngine: LexicalSuggestionEngine
    private val soundEngine = CuteSoundEngine()
    private var clipboardManager: ClipboardManager? = null
    private var myanmarTypeface: Typeface = Typeface.DEFAULT

    private lateinit var rootLayout: LinearLayout
    private lateinit var toolbarRow: LinearLayout
    private lateinit var suggestionScroll: HorizontalScrollView
    private lateinit var suggestionContainer: LinearLayout
    private lateinit var contentHost: FrameLayout
    private lateinit var keyboardView: NekoKeyboardView
    private lateinit var subPanelContainer: LinearLayout

    private var activeLang: String = "my"
    private var layer: KeyboardLayer = KeyboardLayer.LETTERS
    private var shiftState: ShiftState = ShiftState.OFF
    private var activePanel: SubPanel = SubPanel.NONE
    private var activeEmojiTab: Int = 0
    private var isPasswordField: Boolean = false
    private var lastShiftTapMs: Long = 0L
    private var lastSpaceTapMs: Long = 0L
    private var currentImeAction: Int = EditorInfo.IME_ACTION_NONE

    private val density get() = resources.displayMetrics.density
    private fun dp(v: Float): Int = (v * density).toInt()

    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, _ ->
        if (::keyboardView.isInitialized) {
            applyThemeAndLayout()
        }
    }

    private val clipListener = ClipboardManager.OnPrimaryClipChangedListener {
        if (!prefs.clipboardEnabled || isPasswordField) return@OnPrimaryClipChangedListener
        try {
            val clip = clipboardManager?.primaryClip ?: return@OnPrimaryClipChangedListener
            val desc = clip.description
            val isSensitive = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                desc.extras?.getBoolean("android.content.extra.IS_SENSITIVE", false) == true
            if (isSensitive) return@OnPrimaryClipChangedListener
            if (clip.itemCount > 0) {
                val txt = clip.getItemAt(0).coerceToText(this)?.toString().orEmpty()
                if (txt.isNotBlank()) prefs.pushClipboardItem(txt)
            }
        } catch (_: Exception) {
            // ignore clipboard access restrictions
        }
    }

    override fun onCreate() {
        super.onCreate()
        prefs = KeyboardPrefs(this)
        activeLang = prefs.activeLang
        myanmarTypeface = try {
            Typeface.createFromAsset(assets, "fonts/Pyidaungsu-Regular.ttf")
        } catch (_: Exception) {
            Typeface.DEFAULT
        }
        lexicalEngine = LexicalSuggestionEngine(this, prefs)
        lexicalEngine.preloadAsync {
            if (::suggestionContainer.isInitialized) {
                suggestionContainer.post { refreshSuggestions() }
            }
        }
        getSharedPreferences(KeyboardPrefs.PREFS_NAME, Context.MODE_PRIVATE)
            .registerOnSharedPreferenceChangeListener(prefListener)
        clipboardManager = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        try {
            clipboardManager?.addPrimaryClipChangedListener(clipListener)
        } catch (_: Exception) {
            // ignore
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        getSharedPreferences(KeyboardPrefs.PREFS_NAME, Context.MODE_PRIVATE)
            .unregisterOnSharedPreferenceChangeListener(prefListener)
        try {
            clipboardManager?.removePrimaryClipChangedListener(clipListener)
        } catch (_: Exception) {
            // ignore
        }
    }

    override fun onCreateInputView(): View {
        rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            )
        }

        // 1. Cute Quick-Action Toolbar Strip (Emoji/Kaomoji, 12 Themes, Clipboard, 1-Hand, Settings)
        toolbarRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(5f), dp(8f), dp(3f))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(36f),
            )
        }
        rootLayout.addView(toolbarRow)

        // 2. Predictive Text & Next-Word Suggestion Strip
        suggestionContainer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(2f), dp(8f), dp(4f))
        }
        suggestionScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(36f),
            )
            addView(suggestionContainer)
        }
        rootLayout.addView(suggestionScroll)

        // 3. Keyboard / Sub-Panel Host
        contentHost = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            )
        }

        keyboardView = NekoKeyboardView(this).apply {
            listener = this@NekoInputMethodService
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            )
        }
        contentHost.addView(keyboardView)

        subPanelContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(236f),
            )
        }
        contentHost.addView(subPanelContainer)
        rootLayout.addView(contentHost)

        applyThemeAndLayout()
        return rootLayout
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        activeLang = prefs.activeLang
        activePanel = SubPanel.NONE
        layer = KeyboardLayer.LETTERS
        isPasswordField = detectPasswordField(info)
        currentImeAction = (info?.imeOptions ?: 0) and EditorInfo.IME_MASK_ACTION
        shiftState = if (activeLang == "en" && prefs.autoCap && !isPasswordField && shouldAutoCapitalize()) {
            ShiftState.ON
        } else {
            ShiftState.OFF
        }
        if (::keyboardView.isInitialized) {
            showSubPanel(SubPanel.NONE)
            applyThemeAndLayout()
            refreshSuggestions()
        }
    }

    private fun detectPasswordField(info: EditorInfo?): Boolean {
        val inputType = info?.inputType ?: return false
        val cls = inputType and InputType.TYPE_MASK_CLASS
        val variation = inputType and InputType.TYPE_MASK_VARIATION
        if (cls == InputType.TYPE_CLASS_TEXT) {
            return variation == InputType.TYPE_TEXT_VARIATION_PASSWORD ||
                variation == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD ||
                variation == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD
        }
        if (cls == InputType.TYPE_CLASS_NUMBER) {
            return variation == InputType.TYPE_NUMBER_VARIATION_PASSWORD
        }
        return false
    }

    private fun currentTheme(): KeyboardTheme = NekoThemes.byId(prefs.themeId)

    private fun enterActionLabel(): String = when (currentImeAction) {
        EditorInfo.IME_ACTION_SEARCH -> "🔍"
        EditorInfo.IME_ACTION_SEND -> "💌"
        EditorInfo.IME_ACTION_GO -> "Go"
        EditorInfo.IME_ACTION_NEXT -> "→"
        EditorInfo.IME_ACTION_DONE -> "✓"
        else -> "↵"
    }

    private fun applyThemeAndLayout() {
        val t = currentTheme()
        rootLayout.setBackgroundColor(t.toolbarBg)
        toolbarRow.setBackgroundColor(t.toolbarBg)
        suggestionScroll.setBackgroundColor(t.toolbarBg)

        keyboardView.applyConfig(
            newTheme = t,
            newShape = prefs.keyShape,
            newHeightLevel = prefs.heightLevel,
            newOneHanded = prefs.oneHandedMode,
            newPopupPreview = prefs.popupPreview,
            newShowSparkles = prefs.showCuteSparkles,
        )

        val isMy = activeLang == "my"
        val rows = when (layer) {
            KeyboardLayer.LETTERS -> if (isMy) {
                KeyboardLayouts.myanmarRows(prefs.showNumberRow)
            } else {
                KeyboardLayouts.englishRows(prefs.showNumberRow)
            }
            KeyboardLayer.SYMBOLS -> KeyboardLayouts.symbolRows(isMy)
            KeyboardLayer.SYMBOLS_EXTRA -> KeyboardLayouts.symbolExtraRows(isMy)
        }
        keyboardView.setRows(rows, shiftState, enterActionLabel())
        rebuildToolbar(t)
        refreshSuggestions()
    }

    private fun rebuildToolbar(t: KeyboardTheme) {
        toolbarRow.removeAllViews()

        // Cute Neko Brand Badge (tapping switches language!)
        val brandPill = TextView(this).apply {
            text = if (activeLang == "my") "${t.emoji} မြန်မာ" else "${t.emoji} EN"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(t.accentText)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
            gravity = Gravity.CENTER
            setPadding(dp(10f), dp(3f), dp(10f), dp(3f))
            background = pillDrawable(t.accentBg, dp(99f).toFloat())
            setOnClickListener {
                playFeedback(isSpecial = true)
                toggleLanguage()
            }
        }
        toolbarRow.addView(brandPill)

        val spacer = View(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, 1, 1f)
        }
        toolbarRow.addView(spacer)

        fun addToolBtn(icon: String, panel: SubPanel? = null, active: Boolean = false, onClick: () -> Unit) {
            val btn = TextView(this).apply {
                text = icon
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
                gravity = Gravity.CENTER
                setPadding(dp(9f), dp(2f), dp(9f), dp(2f))
                val isSelected = active || (panel != null && activePanel == panel)
                background = if (isSelected) pillDrawable(t.specialKeyBg, dp(10f).toFloat()) else null
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    dp(30f),
                ).apply { marginStart = dp(4f) }
                setOnClickListener {
                    playFeedback(isSpecial = true)
                    onClick()
                }
            }
            toolbarRow.addView(btn)
        }

        addToolBtn("🎀", SubPanel.EMOJI) {
            showSubPanel(if (activePanel == SubPanel.EMOJI) SubPanel.NONE else SubPanel.EMOJI)
        }
        addToolBtn("🎨", SubPanel.THEMES) {
            showSubPanel(if (activePanel == SubPanel.THEMES) SubPanel.NONE else SubPanel.THEMES)
        }
        addToolBtn("📋", SubPanel.CLIPBOARD) {
            showSubPanel(if (activePanel == SubPanel.CLIPBOARD) SubPanel.NONE else SubPanel.CLIPBOARD)
        }
        addToolBtn("✋", active = prefs.oneHandedMode != OneHandedMode.OFF) {
            prefs.oneHandedMode = when (prefs.oneHandedMode) {
                OneHandedMode.OFF -> OneHandedMode.RIGHT
                OneHandedMode.RIGHT -> OneHandedMode.LEFT
                OneHandedMode.LEFT -> OneHandedMode.OFF
            }
            applyThemeAndLayout()
        }
        addToolBtn("⚙️") {
            val intent = Intent(this, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
        }
    }

    private fun showSubPanel(panel: SubPanel) {
        activePanel = panel
        val t = currentTheme()
        rebuildToolbar(t)
        if (panel == SubPanel.NONE) {
            subPanelContainer.visibility = View.GONE
            keyboardView.visibility = View.VISIBLE
            return
        }
        keyboardView.visibility = View.GONE
        subPanelContainer.visibility = View.VISIBLE
        subPanelContainer.setBackgroundColor(t.bgTop)
        subPanelContainer.removeAllViews()

        when (panel) {
            SubPanel.EMOJI -> buildEmojiPanel(t)
            SubPanel.THEMES -> buildThemePickerPanel(t)
            SubPanel.CLIPBOARD -> buildClipboardPanel(t)
            SubPanel.NONE -> Unit
        }
    }

    private fun buildEmojiPanel(t: KeyboardTheme) {
        val tabBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(6f), dp(8f), dp(4f))
        }

        val backBtn = makeChipButton("⌨️", t.specialKeyBg, t.specialKeyText) {
            playFeedback(isSpecial = true)
            showSubPanel(SubPanel.NONE)
        }
        tabBar.addView(backBtn)

        val tabs = KeyboardLayouts.CUTE_EMOJI_TABS
        tabs.forEachIndexed { idx, tab ->
            val selected = idx == activeEmojiTab
            val chip = makeChipButton(
                "${tab.icon} ${tab.titleEn}",
                if (selected) t.accentBg else t.keyBg,
                if (selected) t.accentText else t.keyText,
            ) {
                playFeedback(isSpecial = true)
                activeEmojiTab = idx
                showSubPanel(SubPanel.EMOJI)
            }
            tabBar.addView(chip)
        }

        val delBtn = makeChipButton("⌫", t.specialKeyBg, t.specialKeyText) {
            onBackspaceTick(false)
        }
        tabBar.addView(delBtn)

        val tabScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            addView(tabBar)
        }
        subPanelContainer.addView(tabScroll)

        val currentTab = tabs[activeEmojiTab.coerceIn(tabs.indices)]
        val isKaomoji = currentTab.items.firstOrNull()?.length ?: 0 > 3
        val cols = if (isKaomoji) 2 else 8

        val grid = GridLayout(this).apply {
            columnCount = cols
            setPadding(dp(8f), dp(4f), dp(8f), dp(10f))
        }
        for (item in currentTab.items) {
            val cell = TextView(this).apply {
                text = item
                setTextSize(TypedValue.COMPLEX_UNIT_SP, if (isKaomoji) 13f else 22f)
                setTextColor(t.keyText)
                gravity = Gravity.CENTER
                setPadding(dp(6f), dp(8f), dp(6f), dp(8f))
                background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(3f), dp(3f), dp(3f), dp(3f))
                }
                setOnClickListener {
                    playFeedback(isSpecial = false)
                    currentInputConnection?.commitText(item, 1)
                }
            }
            grid.addView(cell)
        }

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            addView(grid)
        }
        subPanelContainer.addView(scroll)
    }

    private fun buildThemePickerPanel(t: KeyboardTheme) {
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(10f), dp(6f), dp(10f), dp(4f))
        }
        header.addView(
            makeChipButton("← Keyboard", t.specialKeyBg, t.specialKeyText) {
                playFeedback(isSpecial = true)
                showSubPanel(SubPanel.NONE)
            }
        )
        header.addView(
            TextView(this).apply {
                text = "  🎨 Girly Cute Themes (12)"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(t.keyText)
                paint.isFakeBoldText = true
            }
        )
        subPanelContainer.addView(header)

        val grid = GridLayout(this).apply {
            columnCount = 3
            setPadding(dp(8f), dp(4f), dp(8f), dp(10f))
        }
        for (item in NekoThemes.ALL) {
            val active = item.id == prefs.themeId
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(dp(6f), dp(8f), dp(6f), dp(8f))
                background = GradientDrawable(
                    GradientDrawable.Orientation.TOP_BOTTOM,
                    intArrayOf(item.bgTop, item.bgBottom),
                ).apply {
                    cornerRadius = dp(12f).toFloat()
                    setStroke(dp(if (active) 2.2f else 1f), if (active) item.accentBg else item.keyBorder)
                }
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(4f), dp(4f), dp(4f), dp(4f))
                }
                setOnClickListener {
                    playFeedback(isSpecial = true)
                    prefs.themeId = item.id
                    applyThemeAndLayout()
                    showSubPanel(SubPanel.THEMES)
                }
            }
            card.addView(
                TextView(this).apply {
                    text = "${item.emoji} ${item.nameEn}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                    setTextColor(item.keyText)
                    paint.isFakeBoldText = true
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                }
            )
            card.addView(
                TextView(this).apply {
                    text = if (active) "✓ Active" else item.nameMy
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 9.5f)
                    setTextColor(if (active) item.accentBg else item.hintText)
                    typeface = myanmarTypeface
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                }
            )
            grid.addView(card)
        }

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            addView(grid)
        }
        subPanelContainer.addView(scroll)
    }

    private fun buildClipboardPanel(t: KeyboardTheme) {
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(10f), dp(6f), dp(10f), dp(4f))
        }
        header.addView(
            makeChipButton("← Keyboard", t.specialKeyBg, t.specialKeyText) {
                playFeedback(isSpecial = true)
                showSubPanel(SubPanel.NONE)
            }
        )
        header.addView(
            makeChipButton("📋 Paste Now", t.accentBg, t.accentText) {
                playFeedback(isSpecial = false)
                pasteCurrentClipboard()
            }
        )
        header.addView(
            makeChipButton("🗑 Clear", t.keyBg, t.keyText) {
                playFeedback(isSpecial = true)
                prefs.clearClipboardHistory()
                showSubPanel(SubPanel.CLIPBOARD)
            }
        )
        subPanelContainer.addView(header)

        val list = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(10f))
        }

        // System current clip first
        val liveClip = try {
            clipboardManager?.primaryClip?.takeIf { it.itemCount > 0 }
                ?.getItemAt(0)?.coerceToText(this)?.toString()?.trim().orEmpty()
        } catch (_: Exception) {
            ""
        }
        val clips = LinkedHashSet<String>()
        if (liveClip.isNotEmpty() && prefs.clipboardEnabled) clips.add(liveClip)
        clips.addAll(prefs.getClipboardHistory())

        if (clips.isNotEmpty()) {
            list.addView(makeSectionLabel("📋 Recent Clipboard", t))
            for (c in clips) {
                list.addView(makeSnippetRow(c, t) {
                    playFeedback(isSpecial = false)
                    currentInputConnection?.commitText(c, 1)
                    showSubPanel(SubPanel.NONE)
                })
            }
        }

        list.addView(makeSectionLabel("🎀 Cute Quick Snippets (Tap to Insert)", t))
        for (s in prefs.getQuickSnippets()) {
            list.addView(makeSnippetRow(s, t) {
                playFeedback(isSpecial = false)
                currentInputConnection?.commitText(s, 1)
                showSubPanel(SubPanel.NONE)
            })
        }

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            addView(list)
        }
        subPanelContainer.addView(scroll)
    }

    private fun makeSectionLabel(text: String, t: KeyboardTheme): TextView = TextView(this).apply {
        this.text = text
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
        setTextColor(t.hintText)
        paint.isFakeBoldText = true
        setPadding(dp(2f), dp(6f), dp(2f), dp(4f))
    }

    private fun makeSnippetRow(text: String, t: KeyboardTheme, onClick: () -> Unit): TextView = TextView(this).apply {
        this.text = text
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        setTextColor(t.keyText)
        typeface = myanmarTypeface
        maxLines = 2
        ellipsize = TextUtils.TruncateAt.END
        setPadding(dp(12f), dp(9f), dp(12f), dp(9f))
        background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
        layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
        ).apply { bottomMargin = dp(6f) }
        setOnClickListener { onClick() }
    }

    private fun makeChipButton(label: String, bg: Int, fg: Int, onClick: () -> Unit): TextView = TextView(this).apply {
        text = label
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTextColor(fg)
        paint.isFakeBoldText = true
        gravity = Gravity.CENTER
        setPadding(dp(10f), dp(5f), dp(10f), dp(5f))
        background = pillDrawable(bg, dp(99f).toFloat())
        layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
        ).apply { marginEnd = dp(6f) }
        setOnClickListener { onClick() }
    }

    private fun pillDrawable(fill: Int, radiusPx: Float, stroke: Int? = null): GradientDrawable =
        GradientDrawable().apply {
            setColor(fill)
            cornerRadius = radiusPx
            if (stroke != null) setStroke(dp(1f), stroke)
        }

    private fun pasteCurrentClipboard() {
        val text = try {
            clipboardManager?.primaryClip?.takeIf { it.itemCount > 0 }
                ?.getItemAt(0)?.coerceToText(this)?.toString().orEmpty()
        } catch (_: Exception) {
            ""
        }
        if (text.isNotEmpty()) {
            currentInputConnection?.commitText(text, 1)
            showSubPanel(SubPanel.NONE)
        }
    }

    private fun refreshSuggestions() {
        if (!::suggestionContainer.isInitialized) return
        val t = currentTheme()
        suggestionContainer.removeAllViews()

        if (isPasswordField) {
            suggestionContainer.addView(
                TextView(this).apply {
                    text = "🔒 Private password field · Learning paused"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                    setTextColor(t.hintText)
                    setPadding(dp(6f), dp(4f), dp(6f), dp(4f))
                }
            )
            return
        }

        val before = currentInputConnection?.getTextBeforeCursor(40, 0)?.toString().orEmpty()
        val suggestions = lexicalEngine.suggest(activeLang, before, maxResults = 6)

        for ((idx, word) in suggestions.withIndex()) {
            val isTop = idx == 0
            val chip = TextView(this).apply {
                text = word
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setTextColor(if (isTop) t.accentBg else t.keyText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = isTop
                gravity = Gravity.CENTER
                setPadding(dp(12f), dp(4f), dp(12f), dp(4f))
                background = pillDrawable(
                    if (isTop) t.specialKeyBg else t.keyBg,
                    dp(99f).toFloat(),
                    t.keyBorder,
                )
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    dp(28f),
                ).apply { marginEnd = dp(6f) }
                setOnClickListener {
                    playFeedback(isSpecial = false)
                    applySuggestion(word)
                }
            }
            suggestionContainer.addView(chip)
        }
    }

    private fun applySuggestion(word: String) {
        val ic = currentInputConnection ?: return
        val before = ic.getTextBeforeCursor(40, 0)?.toString().orEmpty()
        val isMy = activeLang == "my"
        val currentToken = lexicalEngine.extractCurrentToken(before, isMy)
        ic.beginBatchEdit()
        if (currentToken.isNotEmpty() && !before.endsWith(" ")) {
            val shouldReplace = if (isMy) {
                word.startsWith(currentToken)
            } else {
                word.lowercase().startsWith(currentToken.lowercase())
            }
            if (shouldReplace) {
                ic.deleteSurroundingText(currentToken.length, 0)
            }
        }
        val suffix = if (isMy) "" else " "
        ic.commitText(word + suffix, 1)
        ic.endBatchEdit()
        if (!isPasswordField) prefs.addPersonalWord(word)
        updateAutoCap()
        refreshSuggestions()
    }

    private fun playFeedback(isSpecial: Boolean) {
        soundEngine.play(prefs.soundStyle, isSpecialKey = isSpecial)
        if (prefs.hapticEnabled) {
            try {
                @Suppress("DEPRECATION")
                val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
                if (vibrator != null && vibrator.hasVibrator()) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        vibrator.vibrate(VibrationEffect.createOneShot(if (isSpecial) 14L else 10L, 45))
                    } else {
                        @Suppress("DEPRECATION")
                        vibrator.vibrate(10L)
                    }
                }
            } catch (_: Exception) {
                // ignore
            }
        }
    }

    private fun toggleLanguage() {
        activeLang = if (activeLang == "my") "en" else "my"
        prefs.activeLang = activeLang
        layer = KeyboardLayer.LETTERS
        shiftState = if (activeLang == "en" && prefs.autoCap && !isPasswordField && shouldAutoCapitalize()) {
            ShiftState.ON
        } else {
            ShiftState.OFF
        }
        applyThemeAndLayout()
    }

    private fun shouldAutoCapitalize(): Boolean {
        val before = currentInputConnection?.getTextBeforeCursor(8, 0)?.toString().orEmpty()
        if (before.isEmpty()) return true
        val trimmed = before.trimEnd()
        if (trimmed.isEmpty()) return true
        val last = trimmed.last()
        return (last == '.' || last == '!' || last == '?' || last == '\n') && before.last().isWhitespace()
    }

    private fun updateAutoCap() {
        if (activeLang != "en" || layer != KeyboardLayer.LETTERS || shiftState == ShiftState.LOCKED) return
        val next = if (prefs.autoCap && !isPasswordField && shouldAutoCapitalize()) ShiftState.ON else ShiftState.OFF
        if (next != shiftState) {
            shiftState = next
            keyboardView.setShiftState(shiftState)
        }
    }

    // ==================== NekoKeyboardView.Listener ====================

    override fun onKeyCommit(text: String, isSpecial: Boolean) {
        val ic = currentInputConnection ?: return
        playFeedback(isSpecial)

        if (activeLang == "my" && layer == KeyboardLayer.LETTERS) {
            val before = ic.getTextBeforeCursor(14, 0)?.toString().orEmpty()
            val edit = MyanmarReorderEngine.computeEdit(before, text, prefs.myanmarSmartReorder)
            ic.beginBatchEdit()
            if (edit.deleteBeforeCursor > 0) {
                ic.deleteSurroundingText(edit.deleteBeforeCursor, 0)
            }
            ic.commitText(edit.textToCommit, 1)
            ic.endBatchEdit()
        } else {
            ic.commitText(text, 1)
        }

        // Auto-release single Shift after typing a character
        if (shiftState == ShiftState.ON) {
            shiftState = ShiftState.OFF
            keyboardView.setShiftState(shiftState)
        } else {
            updateAutoCap()
        }
        refreshSuggestions()
    }

    override fun onActionKey(action: KeyAction) {
        val ic = currentInputConnection
        playFeedback(isSpecial = true)
        when (action) {
            KeyAction.SHIFT -> {
                val now = System.currentTimeMillis()
                shiftState = when (shiftState) {
                    ShiftState.OFF -> ShiftState.ON
                    ShiftState.ON -> if (activeLang == "en" && now - lastShiftTapMs < 360L) {
                        ShiftState.LOCKED
                    } else {
                        ShiftState.OFF
                    }
                    ShiftState.LOCKED -> ShiftState.OFF
                }
                lastShiftTapMs = now
                keyboardView.setShiftState(shiftState)
            }

            KeyAction.SPACE -> {
                if (ic != null) {
                    val before = ic.getTextBeforeCursor(28, 0)?.toString().orEmpty()
                    // Learn word privately (never in password fields)
                    if (!isPasswordField) {
                        val tok = lexicalEngine.extractCurrentToken(before, activeLang == "my")
                        if (tok.length >= 2) prefs.addPersonalWord(tok)
                    }
                    val now = System.currentTimeMillis()
                    if (activeLang == "en" && prefs.doubleSpacePeriod &&
                        now - lastSpaceTapMs < 340L && before.endsWith(" ") && before.length >= 2 &&
                        before[before.length - 2].isLetterOrDigit()
                    ) {
                        ic.beginBatchEdit()
                        ic.deleteSurroundingText(1, 0)
                        ic.commitText(". ", 1)
                        ic.endBatchEdit()
                    } else {
                        ic.commitText(" ", 1)
                    }
                    lastSpaceTapMs = now
                }
                if (layer != KeyboardLayer.LETTERS) {
                    layer = KeyboardLayer.LETTERS
                    applyThemeAndLayout()
                } else {
                    updateAutoCap()
                    refreshSuggestions()
                }
            }

            KeyAction.ENTER -> {
                if (ic != null) {
                    val handled = when (currentImeAction) {
                        EditorInfo.IME_ACTION_SEARCH,
                        EditorInfo.IME_ACTION_SEND,
                        EditorInfo.IME_ACTION_GO,
                        EditorInfo.IME_ACTION_NEXT,
                        EditorInfo.IME_ACTION_DONE -> ic.performEditorAction(currentImeAction)
                        else -> false
                    }
                    if (!handled) {
                        ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ENTER))
                        ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_ENTER))
                    }
                }
                updateAutoCap()
                refreshSuggestions()
            }

            KeyAction.SWITCH_LANG -> toggleLanguage()

            KeyAction.MODE_SYMBOLS -> {
                layer = KeyboardLayer.SYMBOLS
                shiftState = ShiftState.OFF
                applyThemeAndLayout()
            }

            KeyAction.MODE_SYMBOLS_EXTRA -> {
                layer = KeyboardLayer.SYMBOLS_EXTRA
                shiftState = ShiftState.OFF
                applyThemeAndLayout()
            }

            KeyAction.MODE_LETTERS -> {
                layer = KeyboardLayer.LETTERS
                shiftState = ShiftState.OFF
                applyThemeAndLayout()
            }

            KeyAction.EMOJI_PANEL -> {
                showSubPanel(if (activePanel == SubPanel.EMOJI) SubPanel.NONE else SubPanel.EMOJI)
            }

            KeyAction.BACKSPACE, KeyAction.CHAR -> Unit
        }
    }

    override fun onBackspaceTick(fastBurst: Boolean) {
        val ic = currentInputConnection ?: return
        playFeedback(isSpecial = true)

        val selected = ic.getSelectedText(0)
        if (!selected.isNullOrEmpty()) {
            ic.commitText("", 1)
            refreshSuggestions()
            return
        }

        val before = ic.getTextBeforeCursor(20, 0)?.toString().orEmpty()
        if (before.isEmpty()) return

        if (fastBurst) {
            // Fast word-chunk delete while holding Backspace
            var count = 0
            var i = before.length - 1
            while (i >= 0 && before[i].isWhitespace()) {
                count++
                i--
            }
            while (i >= 0 && !before[i].isWhitespace() && count < 10) {
                count++
                i--
            }
            ic.deleteSurroundingText(maxOf(1, count), 0)
        } else {
            val delCount = MyanmarReorderEngine.deleteCountForBackspace(before)
            ic.deleteSurroundingText(delCount, 0)
        }
        updateAutoCap()
        refreshSuggestions()
    }

    override fun onSpaceCursorMove(delta: Int) {
        val ic = currentInputConnection ?: return
        val keyCode = if (delta > 0) KeyEvent.KEYCODE_DPAD_RIGHT else KeyEvent.KEYCODE_DPAD_LEFT
        val count = kotlin.math.abs(delta).coerceAtMost(4)
        for (i in 0 until count) {
            ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, keyCode))
            ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_UP, keyCode))
        }
        refreshSuggestions()
    }

    override fun onOneHandedSideAction(flip: Boolean, expand: Boolean) {
        playFeedback(isSpecial = true)
        if (expand) {
            prefs.oneHandedMode = OneHandedMode.OFF
        } else if (flip) {
            prefs.oneHandedMode = if (prefs.oneHandedMode == OneHandedMode.LEFT) {
                OneHandedMode.RIGHT
            } else {
                OneHandedMode.LEFT
            }
        }
        applyThemeAndLayout()
    }
}
