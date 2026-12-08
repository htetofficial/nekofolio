package com.nekofolio.keyboard.ime

import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.inputmethodservice.InputMethodService
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import android.text.InputType
import android.text.TextUtils
import android.util.Size
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InlineSuggestionsRequest
import android.view.inputmethod.InlineSuggestionsResponse
import android.view.inputmethod.InputMethodManager
import android.widget.FrameLayout
import android.widget.GridLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.inline.InlinePresentationSpec
import androidx.autofill.inline.UiVersions
import androidx.autofill.inline.v1.InlineSuggestionUi
import com.nekofolio.keyboard.engine.AdaptiveTouchCorrector
import com.nekofolio.keyboard.engine.AppContextEngine
import com.nekofolio.keyboard.engine.AppContextProfile
import com.nekofolio.keyboard.engine.AppSmartAction
import com.nekofolio.keyboard.engine.CuteSoundEngine
import com.nekofolio.keyboard.engine.EnglishGrammarEngine
import com.nekofolio.keyboard.engine.FancyFontStyle
import com.nekofolio.keyboard.engine.FancyTextEngine
import com.nekofolio.keyboard.engine.KeyboardModeId
import com.nekofolio.keyboard.engine.LexicalSuggestionEngine
import com.nekofolio.keyboard.engine.ModularModesEngine
import com.nekofolio.keyboard.engine.MyanglishCandidate
import com.nekofolio.keyboard.engine.MyanglishPhoneticEngine
import com.nekofolio.keyboard.engine.MyanmarAssistCategory
import com.nekofolio.keyboard.engine.MyanmarInputMode
import com.nekofolio.keyboard.engine.MyanmarReorderEngine
import com.nekofolio.keyboard.engine.MyanmarWritingAssistant
import com.nekofolio.keyboard.engine.NekoKeyboardExtras
import com.nekofolio.keyboard.engine.PaliUniversalEngine
import com.nekofolio.keyboard.engine.PopularAppKind
import com.nekofolio.keyboard.engine.SellerAssistantEngine
import com.nekofolio.keyboard.engine.SpeechAndVoiceEngine
import com.nekofolio.keyboard.engine.SuggestionItem
import com.nekofolio.keyboard.engine.ToolbarTierPreset
import com.nekofolio.keyboard.engine.VoiceCaptureMode
import com.nekofolio.keyboard.model.KeyAction
import com.nekofolio.keyboard.model.KeyboardLayouts
import com.nekofolio.keyboard.model.KeyboardPrefs
import com.nekofolio.keyboard.model.KeyboardTheme
import com.nekofolio.keyboard.model.MyanmarLayoutType
import com.nekofolio.keyboard.model.NekoThemes
import com.nekofolio.keyboard.model.OneHandedMode
import com.nekofolio.keyboard.ui.MainActivity
import kotlin.math.abs

/**
 * System-wide Android InputMethodService for Neko Keyboard v1.1.0 🐱🎀.
 * Features:
 * - 6 Complete Myanmar Layouts (0 missing characters — ဟ ရ ဝ ယ always present!)
 * - 83,000+ Offline Words Predictive Text (65,000 Myanmar + 4,500 bigrams + 18,000 English)
 * - 16 Girly Kawaii Pastel & Cozy Dark Themes + Live Peeking Mini Neko Mascot
 * - Live Height / Font Size / Bottom Padding Sliders right inside the keyboard
 * - Cursor & Text Editing Pad, Fancy Aesthetic English Fonts, Mini Calculator & Zawgyi→Unicode Fix!
 */
class NekoInputMethodService : InputMethodService(), NekoKeyboardView.Listener {

    private enum class KeyboardLayer { LETTERS, SYMBOLS, SYMBOLS_EXTRA }
    private enum class SubPanel {
        NONE,
        EMOJI,
        UNIVERSAL,
        DICTIONARY,
        VOICE,
        APP_TOOLS,
        GRAMMAR,
        LAYOUTS,
        SWITCHER,
        THEMES,
        CURSOR,
        FANCY_FONT,
        CALCULATOR,
        RESIZE,
        CLIPBOARD,
        GUIDE,
        SELLER,
        MODULAR_MODES,
        DOMAIN_MODE,
        CONTENT_WRITER,
        MY_WRITING_ASST,
        ALL_TOOLS,
        TRANSLATE,
        OCR,
        FANCY_VAULT,
    }

    private lateinit var prefs: KeyboardPrefs
    private lateinit var lexicalEngine: LexicalSuggestionEngine
    private lateinit var myanglishEngine: MyanglishPhoneticEngine
    private lateinit var voiceEngine: SpeechAndVoiceEngine
    private lateinit var adaptiveTouchCorrector: AdaptiveTouchCorrector
    private val soundEngine = CuteSoundEngine()
    private var clipboardManager: ClipboardManager? = null
    private var myanmarTypeface: Typeface = Typeface.DEFAULT

    private lateinit var rootLayout: LinearLayout
    private lateinit var toolbarRow: LinearLayout
    private var mascotView: MiniNekoMascotView? = null
    private lateinit var suggestionScroll: HorizontalScrollView
    private lateinit var suggestionContainer: LinearLayout
        private lateinit var appSmartScroll: HorizontalScrollView
        private lateinit var appSmartContainer: LinearLayout
        private lateinit var contentWriterStripHost: LinearLayout
        private lateinit var contentHost: FrameLayout
    private lateinit var keyboardView: NekoKeyboardView
    private lateinit var subPanelContainer: LinearLayout

    private var activeLang: String = "my"
    private var layer: KeyboardLayer = KeyboardLayer.LETTERS
    private var shiftState: ShiftState = ShiftState.OFF
    private var activePanel: SubPanel = SubPanel.NONE
    private var activeEmojiTab: Int = 0
    private var activeUniversalTab: Int = 0
    private var activeUnicodeBlockIdx: Int = 0
    private var activePaliTargetIdx: Int = 0
    private var lastSelectedUnicodeInfo: String = ""
    private var universalConverterInput: String = ""
    private var dictFilterPrefix: String = ""
    private var dictSearchBuffer: String = ""
    private var dictShowKeypad: Boolean = false
    private var emojiSearchQuery: String = ""
    private var emojiShowKeypad: Boolean = false
    private var emojiKeyboardSearchMode: Boolean = false
    private var preBaseBuffer: String = ""
    private var toolbarCustomizeMode: Boolean = false
    private var clipMultiSelectMode: Boolean = false
    private val selectedClipsForBatch = LinkedHashSet<String>()
    private var clipFilterMode: Int = 0 // 0=All, 1=Pinned, 2=Extracted Info
    private var editingClipSource: String? = null
    private var editingClipDraft: String = ""
    private var translateToMyanmar: Boolean = true
    private var translateCustomQuery: String = ""
    private var translateSourceCode: String = "auto"
    private var translateTargetCode: String = "en"
    private var liveTranslateResult: String = ""
    private var liveTranslateIsOnline: Boolean = false
    private var liveTranslatePending: Boolean = false
    private var liveTranslateLastKey: String = ""
    private var sellerInlineStripMode: Boolean = false
    private var paliLiveTypeStrip: Boolean = true
    private val mainHandler = Handler(Looper.getMainLooper())
    private var liveTranslateRunnable: Runnable? = null
    private var themeFilterTab: String = "all" // all | water | forest | glass | dark
    private var inlineAutofillViews: List<View> = emptyList()

    private fun isTabletScreen(): Boolean = resources.configuration.smallestScreenWidthDp >= 600
    private var sellerTab: Int = 0
    private var sellerCatId: String = "all"
    private var sellerCalcUnit: Long = 15000L
    private var sellerCalcQty: Int = 2
    private var sellerCalcDisc: Int = 10
    private var sellerCalcDeli: Long = 2500L
    private var sellerCalcPaid: Long = 0L
    private var sellerCalcField: Int = 0
    private var sellerPromoIdx: Int = 0
    private var activeGrammarTab: Int = 0
    private var grammarFilter: String = ""
    private var activeAppProfile: AppContextProfile = AppContextEngine.detect(null)
    private var selectedAppTabKind: PopularAppKind? = null
    private var activeDomainMode: KeyboardModeId = KeyboardModeId.STUDENT
    private var domainCatFilter: String = "all"
    private var flashcardIdx: Int = 0
    private var flashcardFlipped: Boolean = false
    private var myAssistLiterary: Boolean = true
    private var myAssistHonorific: String = "neutral"
    private var voiceCaptureMode: VoiceCaptureMode = VoiceCaptureMode.DICTATE_TYPE
    private var voiceStatusText: String = "Tap Mic to speak · 🔊 Tap Read Aloud to listen"
    private var voicePartialPreview: String = ""
    private var isPasswordField: Boolean = false
    private var lastShiftTapMs: Long = 0L
    private var lastSpaceTapMs: Long = 0L
    private var currentImeAction: Int = EditorInfo.IME_ACTION_NONE
    private var cursorSelectMode: Boolean = false
    private var calcExpression: String = ""
    private var calcPreview: String = "0"

    private var phoneticRawBuffer: String = ""
    private var phoneticEditorLen: Int = 0
    private var phoneticLastCommitRaw: String = ""
    private var phoneticLastCommitText: String = ""
    private var phoneticLastCommitCands: List<MyanglishCandidate> = emptyList()
    private val candidateNavActions = mutableListOf<() -> Unit>()
    private var candidateNavIdx: Int = -1

    private val density get() = resources.displayMetrics.density
    private fun dp(v: Float): Int = (v * density).toInt()

    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
        val skipRebuild = key == null ||
            key.startsWith("personal_words_") ||
            key.startsWith("personal_bigrams_") ||
            key == "recent_emojis" ||
            key.startsWith("clipboard_history") ||
            key == "pinned_clipboard_items" ||
            key == "seller_favorites" ||
            key == "fancy_last_style_id" ||
            key.startsWith("onboarding_") ||
            key == "primary_use_profile"
        if (!skipRebuild && ::keyboardView.isInitialized) {
            applyThemeAndLayout()
        }
    }

    private val clipListener = ClipboardManager.OnPrimaryClipChangedListener {
        if (!prefs.clipboardEnabled || prefs.incognitoMode || isPasswordField) return@OnPrimaryClipChangedListener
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
        adaptiveTouchCorrector = AdaptiveTouchCorrector(prefs)
        soundEngine.attachContext(this)
        activeLang = prefs.activeLang
        myanmarTypeface = try {
            Typeface.createFromAsset(assets, "fonts/Pyidaungsu-Regular.ttf")
        } catch (_: Exception) {
            Typeface.DEFAULT
        }
        lexicalEngine = LexicalSuggestionEngine(this, prefs)
        SellerAssistantEngine.ensureLoaded(this)
        lexicalEngine.preloadAsync {
            if (::suggestionContainer.isInitialized) {
                suggestionContainer.post { refreshSuggestions() }
            }
        }
        myanglishEngine = MyanglishPhoneticEngine(this, prefs)
        myanglishEngine.preloadAsync {
            if (::suggestionContainer.isInitialized) {
                suggestionContainer.post { refreshSuggestions() }
            }
        }
        voiceEngine = SpeechAndVoiceEngine(this).apply {
            ensureTtsInitialized()
            listener = object : SpeechAndVoiceEngine.Listener {
                override fun onVoiceReady(listening: Boolean, partialText: String) {
                    voicePartialPreview = partialText
                    voiceStatusText = if (listening) {
                        if (partialText.isNotEmpty()) "🎙️ \"$partialText\"" else "🎙️ Listening (${prefs.voiceLangTag})… Speak now"
                    } else {
                        "Processing speech…"
                    }
                    if (::subPanelContainer.isInitialized && activePanel == SubPanel.VOICE) {
                        subPanelContainer.post { showSubPanel(SubPanel.VOICE) }
                    }
                }

                override fun onVoiceResult(finalText: String, mode: VoiceCaptureMode) {
                    voicePartialPreview = ""
                    voiceStatusText = "✓ \"$finalText\""
                    if (::subPanelContainer.isInitialized) {
                        subPanelContainer.post { handleVoiceTranscript(finalText, mode) }
                    }
                }

                override fun onVoiceError(message: String, needsSystemPicker: Boolean) {
                    voicePartialPreview = ""
                    voiceStatusText = message
                    if (needsSystemPicker) {
                        launchSystemVoiceDialog(voiceCaptureMode)
                    } else if (::subPanelContainer.isInitialized && activePanel == SubPanel.VOICE) {
                        subPanelContainer.post { showSubPanel(SubPanel.VOICE) }
                    }
                }

                override fun onTtsStatusChanged(ready: Boolean) = Unit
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
        soundEngine.release()
        if (::voiceEngine.isInitialized) voiceEngine.shutdown()
        getSharedPreferences(KeyboardPrefs.PREFS_NAME, Context.MODE_PRIVATE)
            .unregisterOnSharedPreferenceChangeListener(prefListener)
        try {
            clipboardManager?.removePrimaryClipChangedListener(clipListener)
        } catch (_: Exception) {
            // ignore
        }
    }

    override fun onCreateInlineSuggestionsRequest(uiExtras: Bundle): InlineSuggestionsRequest? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null
        val stylesBuilder = UiVersions.newStylesBuilder()
        stylesBuilder.addStyle(InlineSuggestionUi.newStyleBuilder().build())
        val spec = InlinePresentationSpec.Builder(
            Size(dp(64f), dp(28f)),
            Size(dp(220f), dp(34f)),
        ).setStyle(stylesBuilder.build()).build()
        return InlineSuggestionsRequest.Builder(listOf(spec))
            .setMaxSuggestionCount(4)
            .build()
    }

    override fun onInlineSuggestionsResponse(response: InlineSuggestionsResponse): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return false
        val suggestions = response.inlineSuggestions
        if (suggestions.isEmpty()) {
            inlineAutofillViews = emptyList()
            if (::suggestionContainer.isInitialized) suggestionContainer.post { refreshSuggestions() }
            return true
        }
        val newViews = ArrayList<View>(suggestions.size)
        var pending = suggestions.size
        for (s in suggestions) {
            s.inflate(this, Size(ViewGroup.LayoutParams.WRAP_CONTENT, dp(32f)), mainExecutor) { v ->
                if (v != null) newViews.add(v)
                pending--
                if (pending <= 0) {
                    inlineAutofillViews = newViews
                    if (::suggestionContainer.isInitialized) suggestionContainer.post { refreshSuggestions() }
                }
            }
        }
        return true
    }

    override fun onCreateInputView(): View {
        rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            )
        }

        // 1. Minimalist Apple/Google Quick Tools Bar (Strictly 4-5 clear controls!)
        val barH = if (isTabletScreen()) dp(50f) else dp(44f)
        toolbarRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                barH,
            )
        }
        rootLayout.addView(toolbarRow)

        // 2. High-Speed 102k Context Predictive Text & Next-Word Strip
        suggestionContainer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(2f), dp(8f), dp(4f))
        }
        suggestionScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                if (isTabletScreen()) dp(44f) else dp(40f),
            )
            addView(suggestionContainer)
        }
        rootLayout.addView(suggestionScroll)

        // 2B. App-Aware Smart Quick Bar (Facebook, YouTube, Telegram, Chrome, etc.)
        appSmartContainer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(1f), dp(8f), dp(3f))
        }
        appSmartScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(30f),
            )
            addView(appSmartContainer)
        }
        rootLayout.addView(appSmartScroll)

        // 2C. Content Writer Strip Host (Sits cleanly ABOVE Full Keyboard when Content Writer Mode is active)
        contentWriterStripHost = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            )
        }
        rootLayout.addView(contentWriterStripHost)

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
                dp(256f),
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
        cursorSelectMode = false
        phoneticRawBuffer = ""
        phoneticEditorLen = 0
        phoneticLastCommitRaw = ""
        phoneticLastCommitText = ""
        phoneticLastCommitCands = emptyList()
        isPasswordField = detectPasswordField(info)
        activeAppProfile = AppContextEngine.detect(info)
        selectedAppTabKind = null
        currentImeAction = (info?.imeOptions ?: 0) and EditorInfo.IME_MASK_ACTION
        val pendingVoice = SpeechAndVoiceEngine.consumePendingResult()
        if (pendingVoice != null) {
            handleVoiceTranscript(pendingVoice.first, pendingVoice.second)
        }
        consumePendingOcr()
        syncPrimaryClipNow()
        preBaseBuffer = ""
        inlineAutofillViews = emptyList()
        shiftState = if (activeLang == "en" && prefs.autoCap && !isPasswordField && !activeAppProfile.isUriOrEmailField && shouldAutoCapitalize()) {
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

    override fun onWindowShown() {
        super.onWindowShown()
        consumePendingOcr()
        syncPrimaryClipNow()
        val pendingVoice = SpeechAndVoiceEngine.consumePendingResult()
        if (pendingVoice != null) {
            handleVoiceTranscript(pendingVoice.first, pendingVoice.second)
        }
    }

    private fun consumePendingOcr() {
        val pendingOcr = NekoKeyboardExtras.pendingOcrResult
        if (pendingOcr.isNotEmpty()) {
            val ic = currentInputConnection
            if (ic != null) {
                NekoKeyboardExtras.pendingOcrResult = ""
                ic.commitText(pendingOcr, 1)
                refreshSuggestions()
            }
        }
    }

    private fun syncPrimaryClipNow() {
        if (!prefs.clipboardEnabled || prefs.incognitoMode || isPasswordField) return
        try {
            val clip = clipboardManager?.primaryClip ?: return
            val desc = clip.description
            val isSensitive = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                desc?.extras?.getBoolean("android.content.extra.IS_SENSITIVE", false) == true
            if (isSensitive) return
            if (clip.itemCount > 0) {
                val txt = clip.getItemAt(0).coerceToText(this)?.toString().orEmpty()
                if (txt.isNotBlank()) {
                    prefs.pushClipboardItem(txt)
                }
            }
        } catch (_: Exception) {
            // Android 10+ background restriction before focus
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
        appSmartScroll.setBackgroundColor(t.toolbarBg)
        rebuildAppSmartStrip(t)

        val effectiveHeight = if (prefs.largeMode) maxOf(prefs.heightPercent, 124) else prefs.heightPercent
        val effectiveFontScale = if (prefs.largeMode) maxOf(prefs.fontScalePercent, 122) else prefs.fontScalePercent

        keyboardView.touchCorrector = adaptiveTouchCorrector
        keyboardView.learningPaused = isPasswordField || prefs.incognitoMode

        keyboardView.applyConfig(
            newTheme = t,
            newShape = prefs.keyShape,
            newHeightPercent = effectiveHeight,
            newFontScalePercent = effectiveFontScale,
            newBottomPaddingDp = prefs.bottomPaddingDp,
            newOneHanded = prefs.oneHandedMode,
            newPopupPreview = prefs.popupPreview,
            newShowSparkles = prefs.showCuteSparkles,
            newSwipeUpForShift = prefs.swipeUpForShift,
            newCuteKeyBurst = prefs.cuteKeyBurst,
            newShowLongPressHints = prefs.showLongPressHints,
        )

        val isMy = activeLang == "my"
        val layoutKey = if (isMy) prefs.myanmarLayout.id else "en"
        val customOverrides = prefs.getCustomOverrides(layoutKey)
        val useFlowEnglish = !isMy && prefs.myanmarLayout == MyanmarLayoutType.NEKO_FLOW_DUO && prefs.nekoFlowEnglishEnabled
        val activeFancy = FancyFontStyle.fromId(prefs.fancyFontId)
        val enSpaceBadge = when {
            activeFancy != FancyFontStyle.NORMAL && !isPasswordField ->
                if (useFlowEnglish) "🌊 EN · ${activeFancy.preview}" else "EN · ${activeFancy.preview} 🎀"
            useFlowEnglish -> "🌊 EN · Flow Duo"
            else -> "English 🎀"
        }

        val isForceRomanRows = (activePanel == SubPanel.UNIVERSAL && activeUniversalTab == 0 && paliLiveTypeStrip)
        val rows = when (layer) {
            KeyboardLayer.LETTERS -> if (isForceRomanRows) {
                KeyboardLayouts.myanmarRows(MyanmarLayoutType.ROMAN_PALI, prefs.showNumberRow, customOverrides)
            } else if (isMy) {
                KeyboardLayouts.myanmarRows(prefs.myanmarLayout, prefs.showNumberRow, customOverrides)
            } else if (useFlowEnglish) {
                KeyboardLayouts.applyOverrides(
                    KeyboardLayouts.nekoFlowEnglishRows(prefs.showNumberRow, enSpaceBadge),
                    customOverrides,
                )
            } else {
                KeyboardLayouts.applyOverrides(
                    KeyboardLayouts.englishRows(prefs.showNumberRow, enSpaceBadge),
                    customOverrides,
                )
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
        val isTab = isTabletScreen()

        // 1. Clean Language Pill (Tap to switch MY/EN, Long-press for all 9 layouts)
        val langPill = TextView(this).apply {
            text = if (activeLang == "my") {
                when (prefs.myanmarLayout) {
                    MyanmarLayoutType.PHONETIC_MYANGLISH -> "မြန်·Ph"
                    MyanmarLayoutType.ROMAN_PALI -> "Pāḷi"
                    MyanmarLayoutType.NEKO_FLOW_DUO -> "မြန်·Flow"
                    else -> "မြန်မာ"
                }
            } else {
                if (prefs.myanmarLayout == MyanmarLayoutType.NEKO_FLOW_DUO && prefs.nekoFlowEnglishEnabled) "EN·Flow" else "EN"
            }
            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (isTab) 14f else 12.8f)
            setTextColor(t.accentText)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
            gravity = Gravity.CENTER
            setPadding(dp(14f), dp(5f), dp(14f), dp(5f))
            background = pillDrawable(t.accentBg, dp(99f).toFloat())
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                if (isTab) dp(36f) else dp(32f),
            ).apply { marginEnd = dp(6f) }
            setOnClickListener {
                playFeedback(isSpecial = true)
                toggleLanguage()
            }
            setOnLongClickListener {
                playFeedback(isSpecial = true)
                toggleSubPanel(SubPanel.SWITCHER)
                true
            }
        }
        toolbarRow.addView(langPill)

        // Spacer + Strictly 4 Clean Large Action Icons (Total = 5 minimal toolbar controls!)
        fun addMinimalToolbarIcon(
            icon: String,
            panel: SubPanel? = null,
            active: Boolean = false,
            onClick: () -> Unit,
        ) {
            val isSelected = active || (panel != null && activePanel == panel)
            val btn = TextView(this).apply {
                text = icon
                setTextSize(TypedValue.COMPLEX_UNIT_SP, if (isTab) 21f else 19.5f)
                setTextColor(if (isSelected) t.accentBg else t.keyText)
                gravity = Gravity.CENTER
                background = if (isSelected) pillDrawable(t.specialKeyBg, dp(12f).toFloat(), t.accentBg) else null
                layoutParams = LinearLayout.LayoutParams(
                    0,
                    if (isTab) dp(40f) else dp(36f),
                    1f,
                ).apply { setMargins(dp(2f), 0, dp(2f), 0) }
                setOnClickListener {
                    playFeedback(isSpecial = true)
                    onClick()
                }
            }
            toolbarRow.addView(btn)
        }

        // Control #2: Gboard-Style All Features Menu (⊞)
        addMinimalToolbarIcon("⊞", SubPanel.ALL_TOOLS) {
            toggleSubPanel(SubPanel.ALL_TOOLS)
        }

        // Controls #3, #4, #5: Strictly 3 Primary Tier Quick Icons (zero crowding, large crisp tap targets)
        val shownTools = prefs.getCustomToolbarTools()
            .filter { it != "settings" }
            .distinct()
            .take(3)
        val fancyActive = FancyFontStyle.fromId(prefs.fancyFontId) != FancyFontStyle.NORMAL

        for (toolId in shownTools) {
            when (toolId) {
                "emoji" -> addMinimalToolbarIcon("😊", SubPanel.EMOJI) { toggleSubPanel(SubPanel.EMOJI) }
                "clipboard" -> addMinimalToolbarIcon("📋", SubPanel.CLIPBOARD) { toggleSubPanel(SubPanel.CLIPBOARD) }
                "translate" -> addMinimalToolbarIcon("🌍", SubPanel.TRANSLATE) { toggleSubPanel(SubPanel.TRANSLATE) }
                "ocr" -> addMinimalToolbarIcon("📷", SubPanel.OCR) { toggleSubPanel(SubPanel.OCR) }
                "calc" -> addMinimalToolbarIcon("🧮", SubPanel.CALCULATOR) { toggleSubPanel(SubPanel.CALCULATOR) }
                "pali" -> addMinimalToolbarIcon("☸️", SubPanel.UNIVERSAL) {
                    activeUniversalTab = 0
                    toggleSubPanel(SubPanel.UNIVERSAL)
                }
                "grammar" -> addMinimalToolbarIcon("📘", SubPanel.GRAMMAR) { toggleSubPanel(SubPanel.GRAMMAR) }
                "my_assist" -> addMinimalToolbarIcon("🪄", SubPanel.MY_WRITING_ASST) { toggleSubPanel(SubPanel.MY_WRITING_ASST) }
                "fancy" -> addMinimalToolbarIcon("✨", SubPanel.FANCY_FONT, active = fancyActive) { toggleSubPanel(SubPanel.FANCY_FONT) }
                "content_writer" -> addMinimalToolbarIcon("✍️", SubPanel.CONTENT_WRITER, active = fancyActive) { toggleSubPanel(SubPanel.CONTENT_WRITER) }
                "seller" -> addMinimalToolbarIcon("🛍️", SubPanel.SELLER) { toggleSubPanel(SubPanel.SELLER) }
                "modes" -> addMinimalToolbarIcon("🎯", SubPanel.MODULAR_MODES) { toggleSubPanel(SubPanel.MODULAR_MODES) }
                "dict" -> addMinimalToolbarIcon("📖", SubPanel.DICTIONARY) { toggleSubPanel(SubPanel.DICTIONARY) }
                "voice" -> addMinimalToolbarIcon("🎙️", SubPanel.VOICE) { toggleSubPanel(SubPanel.VOICE) }
                "themes" -> addMinimalToolbarIcon("🎨", SubPanel.THEMES) { toggleSubPanel(SubPanel.THEMES) }
                "incognito" -> addMinimalToolbarIcon("🕶️", active = prefs.incognitoMode) {
                    prefs.incognitoMode = !prefs.incognitoMode
                    applyThemeAndLayout()
                    refreshSuggestions()
                }
                else -> addMinimalToolbarIcon("😊", SubPanel.EMOJI) { toggleSubPanel(SubPanel.EMOJI) }
            }
        }
    }

    private fun openKeyboardMode(mode: KeyboardModeId) {
        when (mode) {
            KeyboardModeId.SELLER -> toggleSubPanel(SubPanel.SELLER)
            KeyboardModeId.CONTENT_WRITER -> toggleSubPanel(SubPanel.CONTENT_WRITER)
            else -> {
                domainCatFilter = "all"
                if (activePanel == SubPanel.DOMAIN_MODE && activeDomainMode == mode) {
                    showSubPanel(SubPanel.NONE)
                } else {
                    activeDomainMode = mode
                    showSubPanel(SubPanel.DOMAIN_MODE)
                }
            }
        }
    }

    private fun toggleSubPanel(panel: SubPanel) {
        showSubPanel(if (activePanel == panel) SubPanel.NONE else panel)
    }

    private fun applyFancyStyleChoice(style: FancyFontStyle) {
        if (style != FancyFontStyle.NORMAL) {
            prefs.fancyLastStyleId = style.id
            activeLang = "en"
            prefs.activeLang = "en"
        }
        prefs.fancyFontId = style.id
        applyThemeAndLayout()
    }

    private fun stylizeWordAtCursor(style: FancyFontStyle) {
        val ic = currentInputConnection ?: return
        val selected = ic.getSelectedText(0)?.toString().orEmpty()
        if (selected.isNotEmpty()) {
            ic.commitText(FancyTextEngine.stylize(selected, style), 1)
            refreshSuggestions()
            return
        }
        val before = ic.getTextBeforeCursor(48, 0)?.toString().orEmpty()
        val tok = lexicalEngine.extractCurrentToken(before, isMyanmar = false)
        if (tok.isNotEmpty()) {
            ic.beginBatchEdit()
            ic.deleteSurroundingText(tok.length, 0)
            ic.commitText(FancyTextEngine.stylize(tok, style), 1)
            ic.endBatchEdit()
            refreshSuggestions()
        }
    }

    private fun showSubPanel(panel: SubPanel) {
        activePanel = panel
        val t = currentTheme()
        rebuildToolbar(t)
        if (::contentWriterStripHost.isInitialized) {
            contentWriterStripHost.removeAllViews()
            contentWriterStripHost.visibility = View.GONE
        }
        if (panel == SubPanel.NONE) {
            emojiKeyboardSearchMode = false
            editingClipSource = null
            subPanelContainer.visibility = View.GONE
            keyboardView.visibility = View.VISIBLE
            applyThemeAndLayout()
            return
        }
        // Keep Neko's full main keyboard visible below sleek live strip for:
        // Emoji Search · Clipboard Inline Edit · Live Translate · Live Roman→Pāḷi · Fancy Text · Content Writer · Seller Strip!
        if ((panel == SubPanel.EMOJI && emojiKeyboardSearchMode) ||
            (panel == SubPanel.CLIPBOARD && editingClipSource != null) ||
            panel == SubPanel.TRANSLATE ||
            panel == SubPanel.FANCY_FONT ||
            panel == SubPanel.CONTENT_WRITER ||
            (panel == SubPanel.SELLER && sellerInlineStripMode) ||
            (panel == SubPanel.UNIVERSAL && activeUniversalTab == 0 && paliLiveTypeStrip)
        ) {
            contentWriterStripHost.visibility = View.VISIBLE
            contentWriterStripHost.setBackgroundColor(t.toolbarBg)
            subPanelContainer.visibility = View.GONE
            keyboardView.visibility = View.VISIBLE
            if (panel == SubPanel.UNIVERSAL) {
                applyThemeAndLayout()
            }
            when (panel) {
                SubPanel.EMOJI -> buildMainKeyboardEmojiSearchStrip(t)
                SubPanel.CLIPBOARD -> buildClipboardInlineEditStrip(t)
                SubPanel.TRANSLATE -> {
                    liveTranslateLastKey = ""
                    triggerLiveTranslateAndRebuild(t)
                }
                SubPanel.UNIVERSAL -> buildLivePaliConverterStrip(t)
                SubPanel.FANCY_FONT -> buildFancyTextStrip(t)
                SubPanel.CONTENT_WRITER -> buildContentWriterStrip(t)
                SubPanel.SELLER -> buildSellerInlineStrip(t)
                else -> Unit
            }
            return
        }
        // Generous Screen Space Management for Tools Panels on both Phones & Tablets!
        val minToolH = dp(if (isTabletScreen()) 375f else 320f)
        val maxSafeH = (resources.displayMetrics.heightPixels * 0.54f).toInt().coerceAtLeast(minToolH)
        val targetH = maxOf(minToolH, keyboardView.height + dp(56f)).coerceAtMost(maxSafeH)
        subPanelContainer.layoutParams = FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            targetH,
        )
        keyboardView.visibility = View.GONE
        subPanelContainer.visibility = View.VISIBLE
        subPanelContainer.setBackgroundColor(t.bgTop)
        subPanelContainer.removeAllViews()

        when (panel) {
            SubPanel.EMOJI -> buildEmojiPanel(t)
            SubPanel.UNIVERSAL -> buildUniversalPanel(t)
            SubPanel.DICTIONARY -> buildDictionaryPanel(t)
            SubPanel.VOICE -> buildVoicePanel(t)
            SubPanel.APP_TOOLS -> buildAppToolsPanel(t)
            SubPanel.GRAMMAR -> buildGrammarPanel(t)
            SubPanel.LAYOUTS -> buildLayoutsPanel(t)
            SubPanel.SWITCHER -> buildSwitcherPanel(t)
            SubPanel.THEMES -> buildThemePickerPanel(t)
            SubPanel.CURSOR -> buildCursorPadPanel(t)
            SubPanel.FANCY_FONT -> buildFancyFontPanel(t)
            SubPanel.CALCULATOR -> buildCalculatorPanel(t)
            SubPanel.RESIZE -> buildResizePanel(t)
            SubPanel.CLIPBOARD -> buildClipboardPanel(t)
            SubPanel.GUIDE -> buildGuidePanel(t)
            SubPanel.SELLER -> buildSellerPanel(t)
            SubPanel.MODULAR_MODES -> buildModularModesPanel(t)
            SubPanel.DOMAIN_MODE -> buildDomainModePanel(t)
            SubPanel.MY_WRITING_ASST -> buildMyanmarWritingAssistantPanel(t)
            SubPanel.ALL_TOOLS -> buildAllToolsPanel(t)
            SubPanel.TRANSLATE -> buildTranslatePanel(t)
            SubPanel.OCR -> buildOcrPanel(t)
            SubPanel.FANCY_VAULT -> buildFancyVaultPanel(t)
            SubPanel.CONTENT_WRITER, SubPanel.NONE -> Unit
        }
    }

    // ==================== SUB-PANEL 12: 📘 COMPLETE KEYBOARD GUIDE ====================

    // ==================== FOCUS WORKSPACES (REPLACES MODULAR MODES) ====================

    private fun buildModularModesPanel(t: KeyboardTheme) {
        val header = makePanelHeader("🎯 Focus Workspaces · လုပ်ငန်းမုဒ်ရွေးရန်", t)
        subPanelContainer.addView(header)

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(12f))
        }

        data class WorkspacePreset(
            val id: String,
            val icon: String,
            val title: String,
            val desc: String,
            val tier: ToolbarTierPreset,
            val tools: List<String>,
            val onActivate: () -> Unit,
        )

        val presets = listOf(
            WorkspacePreset(
                "everyday", "💬", "Everyday Chat", "Emoji · Clipboard · Translate",
                ToolbarTierPreset.SIMPLE, listOf("emoji", "clipboard", "translate"),
            ) { showSubPanel(SubPanel.NONE) },
            WorkspacePreset(
                "writer", "✍️", "Content Writer", "Fancy Bold · Hooks · Grammar",
                ToolbarTierPreset.STUDENT, listOf("content_writer", "fancy", "translate"),
            ) { showSubPanel(SubPanel.CONTENT_WRITER) },
            WorkspacePreset(
                "seller", "🛍️", "Online Seller", "Replies · Invoice Calc · Clipboard",
                ToolbarTierPreset.SELLER, listOf("seller", "clipboard", "calc"),
            ) { sellerInlineStripMode = true; showSubPanel(SubPanel.SELLER) },
            WorkspacePreset(
                "student", "🎓", "Student & Study", "Translate · Harper Grammar · Dict",
                ToolbarTierPreset.STUDENT, listOf("translate", "grammar", "dict"),
            ) { openKeyboardMode(KeyboardModeId.STUDENT) },
            WorkspacePreset(
                "monastic", "☸️", "Pāḷi & Monastic", "Roman Pāḷi · Dictionary · Conjuncts",
                ToolbarTierPreset.STUDENT, listOf("pali", "dict", "translate"),
            ) { activeUniversalTab = 0; paliLiveTypeStrip = true; showSubPanel(SubPanel.UNIVERSAL) },
            WorkspacePreset(
                "developer", "💻", "Dev & Office", "Code Snippets · Work Email · Calc",
                ToolbarTierPreset.ADVANCED, listOf("modes", "calc", "clipboard"),
            ) { openKeyboardMode(KeyboardModeId.DEVELOPER) },
        )

        val grid = GridLayout(this).apply {
            columnCount = if (isTabletScreen()) 3 else 2
        }
        val activeProfile = prefs.primaryUseProfile
        for (p in presets) {
            val active = activeProfile == p.id
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(10f), dp(9f), dp(10f), dp(9f))
                background = pillDrawable(
                    if (active) t.specialKeyBg else t.keyBg,
                    dp(12f).toFloat(),
                    if (active) t.accentBg else t.keyBorder,
                )
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(4f), dp(4f), dp(4f), dp(4f))
                }
                setOnClickListener {
                    playFeedback(isSpecial = true)
                    prefs.primaryUseProfile = p.id
                    prefs.toolbarTier = p.tier
                    prefs.setCustomToolbarTools(p.tools)
                    p.onActivate()
                }
            }
            card.addView(TextView(this).apply {
                text = "${p.icon} ${p.title}${if (active) " ✓" else ""}"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(if (active) t.accentBg else t.keyText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
            })
            card.addView(TextView(this).apply {
                text = p.desc
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                maxLines = 2
                setPadding(0, dp(2f), 0, 0)
            })
            grid.addView(card)
        }
        body.addView(grid)

        // Clean Utility Strip (Ergonomics, Privacy & Extra Snippet Packs)
        body.addView(makeSectionLabel("⚡ Quick Toggles & Snippet Packs", t))
        val utilRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        utilRow.addView(makeChipButton(
            if (prefs.oneHandedMode != OneHandedMode.OFF) "✋ 1-Hand: ON" else "✋ 1-Hand",
            if (prefs.oneHandedMode != OneHandedMode.OFF) t.accentBg else t.keyBg,
            if (prefs.oneHandedMode != OneHandedMode.OFF) t.accentText else t.keyText,
        ) {
            prefs.oneHandedMode = when (prefs.oneHandedMode) {
                OneHandedMode.OFF -> OneHandedMode.RIGHT
                OneHandedMode.RIGHT -> OneHandedMode.LEFT
                OneHandedMode.LEFT -> OneHandedMode.OFF
            }
            applyThemeAndLayout()
            showSubPanel(SubPanel.MODULAR_MODES)
        })
        utilRow.addView(makeChipButton(
            if (prefs.incognitoMode) "🕶️ Incognito: ON" else "🕶️ Incognito",
            if (prefs.incognitoMode) t.accentBg else t.keyBg,
            if (prefs.incognitoMode) t.accentText else t.keyText,
        ) {
            prefs.incognitoMode = !prefs.incognitoMode
            applyThemeAndLayout()
            refreshSuggestions()
            showSubPanel(SubPanel.MODULAR_MODES)
        })
        utilRow.addView(makeChipButton("📏 Resize", t.keyBg, t.keyText) { showSubPanel(SubPanel.RESIZE) })
        utilRow.addView(makeChipButton("✥ Cursor", t.keyBg, t.keyText) { showSubPanel(SubPanel.CURSOR) })
        utilRow.addView(makeChipButton("🔬 Research", t.keyBg, t.keyText) { openKeyboardMode(KeyboardModeId.RESEARCHER) })
        utilRow.addView(makeChipButton("💼 Office", t.keyBg, t.keyText) { openKeyboardMode(KeyboardModeId.OFFICE) })
        utilRow.addView(makeChipButton("🌏 Flashcards", t.keyBg, t.keyText) { openKeyboardMode(KeyboardModeId.LANGUAGE_LEARNER) })
        utilRow.addView(makeChipButton("📘 Guide", t.keyBg, t.keyText) { showSubPanel(SubPanel.GUIDE) })
        body.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(utilRow) })

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(body)
            }
        )
    }

    private fun buildDomainModePanel(t: KeyboardTheme) {
        val header = makePanelHeader("${activeDomainMode.icon} ${activeDomainMode.nameEn} · ${activeDomainMode.nameMy}", t)
        header.addView(makeChipButton("🎯 Workspaces", t.specialKeyBg, t.specialKeyText) {
            showSubPanel(SubPanel.MODULAR_MODES)
        })
        subPanelContainer.addView(header)

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(10f))
        }

        if (activeDomainMode == KeyboardModeId.LANGUAGE_LEARNER) {
            val card = ModularModesEngine.FLASHCARDS[flashcardIdx % ModularModesEngine.FLASHCARDS.size]
            val fcCard = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
                background = pillDrawable(t.specialKeyBg, dp(12f).toFloat(), t.accentBg)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8f) }
                setOnClickListener {
                    flashcardFlipped = !flashcardFlipped
                    showSubPanel(SubPanel.DOMAIN_MODE)
                }
            }
            fcCard.addView(TextView(this).apply {
                text = if (!flashcardFlipped) "${card.front}  (${card.ipa}) · Tap to flip" else "${card.backMy}\n${card.exampleEn}"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                gravity = Gravity.CENTER
            })
            body.addView(fcCard)
            val fcBtns = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(0, 0, 0, dp(6f)) }
            fcBtns.addView(makeChipButton("🔊 Pronounce", t.keyBg, t.keyText) {
                voiceEngine.speak(card.front, prefs.ttsSpeechRate)
            })
            fcBtns.addView(makeChipButton("Insert Word →", t.accentBg, t.accentText) {
                currentInputConnection?.commitText("${card.front} (${card.backMy}) ", 1)
                showSubPanel(SubPanel.NONE)
            })
            fcBtns.addView(makeChipButton("Next Card →", t.specialKeyBg, t.specialKeyText) {
                flashcardFlipped = false
                flashcardIdx = (flashcardIdx + 1) % ModularModesEngine.FLASHCARDS.size
                showSubPanel(SubPanel.DOMAIN_MODE)
            })
            body.addView(fcBtns)
        }

        val snippets = ModularModesEngine.snippetsFor(activeDomainMode)
        val cats = listOf("all") + snippets.map { it.category }.distinct()
        val catRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(0, 0, 0, dp(6f)) }
        for (c in cats) {
            val sel = domainCatFilter == c
            catRow.addView(makeChipButton(if (c == "all") "All" else c, if (sel) t.accentBg else t.keyBg, if (sel) t.accentText else t.keyText) {
                domainCatFilter = c
                showSubPanel(SubPanel.DOMAIN_MODE)
            })
        }
        body.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(catRow) })

        val filtered = if (domainCatFilter == "all") snippets else snippets.filter { it.category == domainCatFilter }
        for (snip in filtered) {
            body.addView(makeSnippetRow("${snip.label}  —  ${snip.subLabel}", t) {
                playFeedback(isSpecial = false)
                currentInputConnection?.commitText(snip.text, 1)
                showSubPanel(SubPanel.NONE)
            })
        }

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(body)
            }
        )
    }

    /**
     * Inline Fancy Text Bar sitting flush ABOVE the Full Keyboard:
     * - Master ON/OFF switch + 1-Tap Normal <-> Fancy toggle for mixed fast typing
     * - Large easy-to-tap font style pills + Word->Bold inline converter + Vault access
     */
    private fun makeBigFancyPill(label: String, active: Boolean, t: KeyboardTheme, onClick: () -> Unit): TextView =
        TextView(this).apply {
            text = label
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTextColor(if (active) t.accentText else t.keyText)
            typeface = myanmarTypeface
            paint.isFakeBoldText = active
            gravity = Gravity.CENTER
            minHeight = dp(38f)
            setPadding(dp(14f), dp(7f), dp(14f), dp(7f))
            background = pillDrawable(if (active) t.accentBg else t.keyBg, dp(12f).toFloat(), if (active) t.accentBg else t.keyBorder)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(38f)).apply { marginEnd = dp(6f) }
            setOnClickListener {
                playFeedback(isSpecial = true)
                onClick()
            }
        }

    private fun buildFancyTextStrip(t: KeyboardTheme) {
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(8f), dp(5f), dp(8f), dp(6f))
        }
        val activeFancy = FancyFontStyle.fromId(prefs.fancyFontId)
        val isFancyOn = activeFancy != FancyFontStyle.NORMAL
        val lastFancy = FancyFontStyle.fromId(prefs.fancyLastStyleId).let {
            if (it == FancyFontStyle.NORMAL) FancyFontStyle.BOLD_SERIF else it
        }

        // Row 1: Master Turn Off & Close | 1-Tap Quick Normal<->Fancy Switch | Word->Bold | Hide Bar | Vault
        val ctrlRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        ctrlRow.addView(makeChipButton("✕ Off & Close", t.specialKeyBg, t.specialKeyText) {
            playFeedback(isSpecial = true)
            applyFancyStyleChoice(FancyFontStyle.NORMAL)
            showSubPanel(SubPanel.NONE)
        })
        ctrlRow.addView(makeChipButton(
            if (isFancyOn) "✨ ${activeFancy.preview} ON ⇄ Normal" else "🅰️ Normal ⇄ ${lastFancy.preview}",
            if (isFancyOn) t.accentBg else t.keyBg,
            if (isFancyOn) t.accentText else t.keyText,
        ) {
            playFeedback(isSpecial = true)
            if (isFancyOn) applyFancyStyleChoice(FancyFontStyle.NORMAL) else applyFancyStyleChoice(lastFancy)
            buildFancyTextStrip(t)
        })
        ctrlRow.addView(makeChipButton("✨ Word→${lastFancy.preview}", t.specialKeyBg, t.specialKeyText) {
            playFeedback(isSpecial = true)
            stylizeWordAtCursor(if (isFancyOn) activeFancy else lastFancy)
        })
        ctrlRow.addView(makeChipButton("💎 Vault", t.keyBg, t.keyText) {
            showSubPanel(SubPanel.FANCY_VAULT)
        })
        ctrlRow.addView(makeChipButton("▼", t.keyBg, t.hintText) {
            showSubPanel(SubPanel.NONE)
        })
        bar.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(ctrlRow) })

        // Row 2: Large Touch-Friendly Font Pills (Normal + Bold options right upfront!)
        val orderedFonts = listOf(
            FancyFontStyle.NORMAL,
            FancyFontStyle.BOLD_SERIF,
            FancyFontStyle.BOLD_SANS,
            FancyFontStyle.ITALIC_SERIF,
            FancyFontStyle.BOLD_SCRIPT,
            FancyFontStyle.SCRIPT,
            FancyFontStyle.FRAKTUR,
            FancyFontStyle.BUBBLE,
            FancyFontStyle.MONOSPACE,
            FancyFontStyle.SMALL_CAPS,
            FancyFontStyle.FULLWIDTH,
        )
        val fontRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(5f), 0, 0)
        }
        for (fs in orderedFonts) {
            val sel = fs == activeFancy
            fontRow.addView(makeBigFancyPill("${fs.preview} ${fs.label}", sel, t) {
                applyFancyStyleChoice(fs)
                buildFancyTextStrip(t)
            })
        }
        bar.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(fontRow) })

        contentWriterStripHost.removeAllViews()
        contentWriterStripHost.addView(bar)
    }

    /**
     * Content Writer Mode Bar (Full Keyboard visible below + Fancy Text + Language Mix + Content Hooks!)
     */
    private fun buildContentWriterStrip(t: KeyboardTheme) {
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(8f), dp(5f), dp(8f), dp(6f))
        }
        val activeFancy = FancyFontStyle.fromId(prefs.fancyFontId)
        val isFancyOn = activeFancy != FancyFontStyle.NORMAL
        val lastFancy = FancyFontStyle.fromId(prefs.fancyLastStyleId).let {
            if (it == FancyFontStyle.NORMAL) FancyFontStyle.BOLD_SERIF else it
        }

        // Row 1: Off & Close | EN/MY Fast Mix | 1-Tap Fancy Toggle | Easy Fancy Styles | Word->Bold | Vault
        val fontRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        fontRow.addView(makeChipButton("✕ Off & Exit", t.specialKeyBg, t.specialKeyText) {
            playFeedback(isSpecial = true)
            applyFancyStyleChoice(FancyFontStyle.NORMAL)
            showSubPanel(SubPanel.NONE)
        })
        fontRow.addView(makeChipButton(
            if (activeLang == "en") "🌐 EN→မြန်" else "🌐 မြန်→EN",
            t.keyBg,
            t.accentBg,
        ) {
            playFeedback(isSpecial = true)
            toggleLanguage()
            buildContentWriterStrip(t)
        })
        fontRow.addView(makeBigFancyPill(
            if (isFancyOn) "✨ ${activeFancy.preview} ON ⇄ Normal" else "🅰️ Normal ⇄ ${lastFancy.preview}",
            isFancyOn,
            t,
        ) {
            if (isFancyOn) applyFancyStyleChoice(FancyFontStyle.NORMAL) else applyFancyStyleChoice(lastFancy)
            buildContentWriterStrip(t)
        })
        fontRow.addView(makeChipButton("✨ Word→Bold", t.specialKeyBg, t.specialKeyText) {
            playFeedback(isSpecial = true)
            stylizeWordAtCursor(if (isFancyOn) activeFancy else lastFancy)
        })
        val orderedFonts = listOf(
            FancyFontStyle.NORMAL,
            FancyFontStyle.BOLD_SERIF,
            FancyFontStyle.BOLD_SANS,
            FancyFontStyle.ITALIC_SERIF,
            FancyFontStyle.BOLD_SCRIPT,
            FancyFontStyle.SCRIPT,
            FancyFontStyle.MONOSPACE,
            FancyFontStyle.BUBBLE,
        )
        for (fs in orderedFonts) {
            val sel = fs == activeFancy
            fontRow.addView(makeBigFancyPill("${fs.preview} ${fs.label}", sel, t) {
                applyFancyStyleChoice(fs)
                buildContentWriterStrip(t)
            })
        }
        fontRow.addView(makeChipButton("💎 Vault", t.keyBg, t.keyText) {
            showSubPanel(SubPanel.FANCY_VAULT)
        })
        bar.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(fontRow) })

        // Row 2: Formatting Builders, Content Hooks, CTAs, MY Assist & ZG->Uni
        val hookRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(4f), 0, 0)
        }
        hookRow.addView(makeChipButton("✍️ MY Assist", t.specialKeyBg, t.specialKeyText) {
            showSubPanel(SubPanel.MY_WRITING_ASST)
        })
        hookRow.addView(makeChipButton("✨ ZG→Uni", t.keyBg, t.keyText) {
            pasteCurrentClipboard(convertZawgyi = true)
        })
        for (snip in ModularModesEngine.snippetsFor(KeyboardModeId.CONTENT_WRITER)) {
            hookRow.addView(makeChipButton(snip.label, t.keyBg, t.keyText) {
                playFeedback(isSpecial = false)
                currentInputConnection?.commitText(snip.text, 1)
            })
        }
        bar.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(hookRow) })

        contentWriterStripHost.removeAllViews()
        contentWriterStripHost.addView(bar)
    }

    private fun buildContentWriterStripUpdate(t: KeyboardTheme) {
        if (activePanel == SubPanel.CONTENT_WRITER && ::contentWriterStripHost.isInitialized) {
            buildContentWriterStrip(t)
        } else if (activePanel == SubPanel.FANCY_FONT && ::contentWriterStripHost.isInitialized) {
            buildFancyTextStrip(t)
        }
    }

    private fun buildMyanmarWritingAssistantPanel(t: KeyboardTheme) {
        val header = makePanelHeader("✍️ မြန်မာစာ သတ်ပုံနှင့် စာဟန် အကြံပြုစနစ်", t)
        header.addView(makeChipButton(if (myAssistLiterary) "📜 စာစကား" else "💬 စကားပြော", t.specialKeyBg, t.specialKeyText) {
            myAssistLiterary = !myAssistLiterary
            showSubPanel(SubPanel.MY_WRITING_ASST)
        })
        val honLbl = when (myAssistHonorific) { "male" -> "👨 ခင်ဗျာ"; "female" -> "👩 ရှင့်"; "monastic" -> "☸️ ဘုရား"; else -> "Neutral" }
        header.addView(makeChipButton(honLbl, t.keyBg, t.keyText) {
            myAssistHonorific = when (myAssistHonorific) { "neutral" -> "female"; "female" -> "male"; "male" -> "monastic"; else -> "neutral" }
            showSubPanel(SubPanel.MY_WRITING_ASST)
        })
        subPanelContainer.addView(header)

        val body = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(10f), dp(4f), dp(10f), dp(10f)) }
        val before = currentInputConnection?.getTextBeforeCursor(220, 0)?.toString().orEmpty()
        val suggestions = MyanmarWritingAssistant.analyze(before, myAssistLiterary, myAssistHonorific)
        val spells = suggestions.filter { it.category == MyanmarAssistCategory.SPELLING }
        val styles = suggestions.filter { it.category == MyanmarAssistCategory.STYLE }

        body.addView(makeSectionLabel("🔴 သတ်ပုံအမှား စစ်ဆေးချက် (${spells.size})", t))
        if (spells.isEmpty()) {
            body.addView(makeSectionLabel("✅ သတ်ပုံအမှား မတွေ့ရှိပါ", t))
        } else {
            for (s in spells) {
                body.addView(makeSnippetRow("${s.original} → ${s.replacement} (${s.reasonMy})", t) {
                    val ic = currentInputConnection ?: return@makeSnippetRow
                    if (before.endsWith(s.original)) {
                        ic.deleteSurroundingText(s.original.length, 0)
                        ic.commitText(s.replacement, 1)
                    } else {
                        ic.commitText(s.replacement, 1)
                    }
                    showSubPanel(SubPanel.NONE)
                })
            }
        }

        body.addView(makeSectionLabel("✨ စာဟန် / သဒ္ဒါ ရွေးချယ်စရာများ (Optional · ${styles.size})", t))
        if (styles.isEmpty()) {
            body.addView(makeSectionLabel("Formal, Punctuation (၊/။), Redundancy, Inclusive, Academic စာကြောင်းများ ရေးသားလျှင် အကြံပြုပေးပါမည်။", t))
        } else {
            for (s in styles) {
                body.addView(makeSnippetRow("[${s.pillar.labelMy}] ${s.original} → ${s.replacement}\n${s.reasonMy}", t) {
                    val ic = currentInputConnection ?: return@makeSnippetRow
                    if (before.endsWith(s.original)) {
                        ic.deleteSurroundingText(s.original.length, 0)
                        ic.commitText(s.replacement, 1)
                    } else {
                        ic.commitText(s.replacement, 1)
                    }
                    showSubPanel(SubPanel.NONE)
                })
            }
        }

        subPanelContainer.addView(ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            addView(body)
        })
    }

    private fun buildGuidePanel(t: KeyboardTheme) {
        val header = makePanelHeader("📘 Keyboard Guide · အသုံးပြုနည်း အပြည့်အစုံ", t)
        header.addView(
            makeChipButton("🔊 Test Sound", t.accentBg, t.accentText) {
                playFeedback(isSpecial = true)
            }
        )
        subPanelContainer.addView(header)

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12f), dp(4f), dp(12f), dp(12f))
        }
        val sections = listOf(
            "1️⃣ Phonetic Myanglish (💬 Ph / MY·Ph)" to
                "Toolbar ထဲက 💬 Ph ကို ၁ ချက်နှိပ်ပြီး mingalarpar, naykaunglar, chit tal လို့ English လိုရိုက်ကာ Space နှိပ်ရုံဖြင့် မြန်မာစာ ပြောင်းပေးသည်။\nModes: 💬 Phonetic (Space နှိပ်မှပြောင်း) · ⚡ Live (တိုက်ရိုက်) · 🌐 Mixed (EN+မြန်မာ) · 📝 Phrase ON (ဝါကျရှည်)",
            "2️⃣ UTN #11 Myanmar & ပါဌ်ဆင့် (◌္ / င်္)" to
                "f (်) ကို ၂ ချက် ဆက်နှိပ်လျှင် ◌္ Stacking ရသည် (မ+f+f+မ → မ္မ)။ င+f+f ဖြင့် ကင်းစီး င်္ ရသည်။ မနြ်မာ လို စာလုံးစီအမှားကို အလိုအလျောက် ပြင်ပေးသည်။",
            "3️⃣ Arrow Keys ဖြင့် စာလုံးရွေးခြင်း (Hardware/OTG)" to
                "Bluetooth/USB Hardware Keyboard တွင် ↓ သို့ → / ← နှိပ်၍ Suggestion Bar ထဲက စာလုံးရွေးပြီး Enter သို့ Space ဖြင့် ရိုက်ထည့်နိုင်သည်။",
            "4️⃣ Searchable Emojis (🎀 / 😊) & Switcher (🌐)" to
                "🎀 ထဲတွင် Search (🔍) ဖြင့် English / မြန်မာ စကားလုံး (heart, cat, ချစ်, ပန်း) ဖြင့် Emoji ၆၀၀+ ရှာနိုင်သည်။ Space ကြာကြာဖိ၍ Neko Layout များ၊ 🌐 ကြာကြာဖိ၍ Gboard/Samsung သို့ ပြောင်းနိုင်သည်။",
            "5️⃣ Built-in Offline Dictionary (📖 335,000+ Words)" to
                "Ornagai EN↔MY (111,232) + Pāḷi (12,000) + Open English WordNet (212,659) တို့ Offline အပြည့်အစုံ ပါဝင်သည်။",
        )
        for ((title, desc) in sections) {
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
                background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = dp(6f) }
            }
            card.addView(
                TextView(this).apply {
                    text = title
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                    setTextColor(t.accentBg)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                }
            )
            card.addView(
                TextView(this).apply {
                    text = desc
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.8f)
                    setTextColor(t.keyText)
                    typeface = myanmarTypeface
                    setPadding(0, dp(2f), 0, 0)
                }
            )
            body.addView(card)
        }

        // Phonetic Myanglish Quick Reference Tables (Tap any example to insert!)
        fun addGuideTable(title: String, rows: List<List<String>>, tapInsertLastCol: Boolean = false) {
            body.addView(makeSectionLabel(title, t))
            val table = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
                setPadding(dp(6f), dp(4f), dp(6f), dp(4f))
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = dp(8f) }
            }
            for ((rIdx, cols) in rows.withIndex()) {
                val rLayout = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    setPadding(dp(4f), dp(4f), dp(4f), dp(4f))
                    if (rIdx == 0) setBackgroundColor(t.specialKeyBg)
                    if (tapInsertLastCol && rIdx > 0 && cols.isNotEmpty()) {
                        setOnClickListener {
                            playFeedback(isSpecial = false)
                            currentInputConnection?.commitText(cols.last() + " ", 1)
                            showSubPanel(SubPanel.NONE)
                        }
                    }
                }
                for (cText in cols) {
                    rLayout.addView(
                        TextView(this).apply {
                            text = cText
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (rIdx == 0) 10.2f else 10.8f)
                            setTextColor(if (rIdx == 0) t.accentBg else t.keyText)
                            typeface = myanmarTypeface
                            paint.isFakeBoldText = rIdx == 0
                            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                        }
                    )
                }
                table.addView(rLayout)
            }
            body.addView(table)
        }

        addGuideTable(
            "📊 ဗျည်းဇယား (Consonants Onsets)",
            listOf(
                listOf("Myanglish", "မြန်မာ", "Myanglish", "မြန်မာ"),
                listOf("k / kh", "က / ခ", "t / ht / d", "တ / ထ / ဒ"),
                listOf("g / ng", "ဂ / င", "p / ph / b", "ပ / ဖ / ဗ-ဘ"),
                listOf("s, c / hs / z", "စ / ဆ / ဇ", "y, r / l / w", "ယ-ရ / လ / ဝ"),
                listOf("ny / n / m", "ည / န / မ", "th / h / a", "သ / ဟ / အ"),
                listOf("ky, ch / py / my", "ကျ-ချ / ပြ-ဖျ / မြ-မျ", "sh / hw", "ရှ / ဟွ-ဝှ"),
            )
        )
        addGuideTable(
            "📊 သရနှင့် အသတ်ဇယား (Vowels & Rhymes)",
            listOf(
                listOf("Input", "မြန်မာ", "Example", "Result"),
                listOf("-a / -ar, -aa", "အ / ာ-ါ", "ka / lar", "က / လာ"),
                listOf("-i, -ee / -u, -oo", "ိ-ီ / ု-ူ", "thi / thu", "သိ / သူ"),
                listOf("-ay, -e / -ae, -el", "ေ / ဲ-ယ်", "nay / tae", "နေ / တယ်"),
                listOf("-aw / -o, -oe", "ော / ို-ိုး", "pyaw / ko", "ပြော / ကို"),
                listOf("-in / -an, -am", "င် / န်-မ်", "min / lan", "မင် / လန်"),
                listOf("-at, -ut / -auk", "တ်-ပ် / ောက်", "chit / thout", "ချစ် / သောက်"),
                listOf("-aung / -aing", "ောင် / ိုင်", "kaung / naing", "ကောင်း / နိုင်"),
            )
        )
        addGuideTable(
            "📊 အသင့်သုံး ဥပမာများ (Tap to Type!)",
            listOf(
                listOf("Myanglish ရိုက်ပုံ", "မြန်မာ Output (နှိပ်၍ရိုက်ပါ)"),
                listOf("mingalarpar", "မင်္ဂလာပါ"),
                listOf("naykaunglar", "နေကောင်းလား"),
                listOf("kyayzutinpar", "ကျေးဇူးတင်ပါတယ်"),
                listOf("chit tal / chit tae", "ချစ်တယ်"),
                listOf("min ko chit tal", "မင်းကိုချစ်တယ်"),
                listOf("nga ma thi bu", "ငါမသိဘူး"),
                listOf("sa yay nay tal", "စာရေးနေတယ်"),
                listOf("myanmar naing ngan", "မြန်မာနိုင်ငံ"),
            ),
            tapInsertLastCol = true,
        )
        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(body)
            }
        )
    }

    // ==================== SUB-PANEL 13: 🛍️ ONLINE SHOP SELLER MODE ====================

    private fun buildSellerInlineStrip(t: KeyboardTheme) {
        SellerAssistantEngine.ensureLoaded(this)
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(8f), dp(5f), dp(8f), dp(5f))
        }
        val row1 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        row1.addView(makeChipButton("⊞ Full Seller", t.accentBg, t.accentText) {
            sellerInlineStripMode = false
            showSubPanel(SubPanel.SELLER)
        })
        row1.addView(makeChipButton("🧮 Calc", t.specialKeyBg, t.specialKeyText) {
            sellerInlineStripMode = false
            sellerTab = 1
            showSubPanel(SubPanel.SELLER)
        })
        val toneLabel = when (prefs.sellerTone) { "male" -> "👨 ခင်ဗျာ"; "neutral" -> "⚪ Neutral"; else -> "👩 ရှင့်" }
        row1.addView(makeChipButton(toneLabel, t.keyBg, t.keyText) {
            prefs.sellerTone = when (prefs.sellerTone) { "female" -> "male"; "male" -> "neutral"; else -> "female" }
            buildSellerInlineStrip(t)
        })
        row1.addView(makeChipButton("📋 Form", t.keyBg, t.keyText) {
            val formTxt = SellerAssistantEngine.renderText(SellerAssistantEngine.orderForm, prefs.sellerTone, prefs)
            currentInputConnection?.commitText(formTxt + "\n", 1)
        })
        row1.addView(makeChipButton("✕", t.keyBg, t.hintText) {
            sellerInlineStripMode = false
            showSubPanel(SubPanel.NONE)
        })
        wrap.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(row1) })

        val row2 = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(4f), 0, 0)
        }
        val favSet = prefs.getSellerFavorites().toSet()
        val quickItems = (SellerAssistantEngine.templates.filter { it.id in favSet } + SellerAssistantEngine.templates).distinctBy { it.id }.take(12)
        for (tpl in quickItems) {
            val rendered = SellerAssistantEngine.renderText(tpl.text, prefs.sellerTone, prefs)
            val shortLbl = (tpl.shortcut?.let { "$it · " } ?: "") + rendered.take(18) + if (rendered.length > 18) "…" else ""
            row2.addView(makeChipButton(shortLbl, t.keyBg, t.keyText) {
                playFeedback(isSpecial = false)
                currentInputConnection?.commitText(rendered + " ", 1)
                refreshSuggestions()
            })
        }
        wrap.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(row2) })

        contentWriterStripHost.removeAllViews()
        contentWriterStripHost.addView(wrap)
    }

    private fun buildSellerPanel(t: KeyboardTheme) {
        SellerAssistantEngine.ensureLoaded(this)
        val header = makePanelHeader("🛍️ Seller Mode · Online Shop", t)
        header.addView(
            makeChipButton("⌨️ w/ Keyboard", t.accentBg, t.accentText) {
                playFeedback(isSpecial = true)
                sellerInlineStripMode = true
                showSubPanel(SubPanel.SELLER)
            }
        )
        val tones = listOf("female" to "👩 ရှင့်", "male" to "👨 ခင်ဗျာ", "neutral" to "⚪")
        for ((toneId, label) in tones) {
            val active = prefs.sellerTone == toneId
            header.addView(
                makeChipButton(label, if (active) t.accentBg else t.specialKeyBg, if (active) t.accentText else t.specialKeyText) {
                    playFeedback(isSpecial = true)
                    prefs.sellerTone = toneId
                    showSubPanel(SubPanel.SELLER)
                }
            )
        }
        subPanelContainer.addView(header)

        // Sub-Tabs Row
        val tabBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(8f), dp(2f), dp(8f), dp(4f))
        }
        val tabs = listOf(
            "💬 Replies",
            "🧮 Calc",
            "⚡ ;Codes",
            "📋 Form",
            "📖 Vocab",
            "⭐ Fav (${prefs.getSellerFavorites().size})",
        )
        for ((idx, label) in tabs.withIndex()) {
            val active = sellerTab == idx
            tabBar.addView(
                makeChipButton(label, if (active) t.accentBg else t.keyBg, if (active) t.accentText else t.keyText) {
                    playFeedback(isSpecial = true)
                    sellerTab = idx
                    showSubPanel(SubPanel.SELLER)
                }
            )
        }
        subPanelContainer.addView(
            HorizontalScrollView(this).apply {
                isHorizontalScrollBarEnabled = false
                addView(tabBar)
            }
        )

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(12f))
        }

        fun commitSellerText(txt: String, appendSpace: Boolean = false) {
            playFeedback(isSpecial = false)
            mascotView?.pulseHappy()
            phoneticRawBuffer = ""
            phoneticEditorLen = 0
            currentInputConnection?.commitText(if (appendSpace) "$txt " else txt, 1)
            refreshSuggestions()
        }

        when (sellerTab) {
            0, 5 -> {
                val favOnly = sellerTab == 5
                if (!favOnly) {
                    val catRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                    catRow.addView(
                        makeChipButton("All", if (sellerCatId == "all") t.accentBg else t.keyBg, if (sellerCatId == "all") t.accentText else t.keyText) {
                            sellerCatId = "all"
                            showSubPanel(SubPanel.SELLER)
                        }
                    )
                    for (cat in SellerAssistantEngine.categories) {
                        val active = sellerCatId == cat.id
                        catRow.addView(
                            makeChipButton("${cat.icon} ${cat.labelEn}", if (active) t.accentBg else t.keyBg, if (active) t.accentText else t.keyText) {
                                sellerCatId = cat.id
                                showSubPanel(SubPanel.SELLER)
                            }
                        )
                    }
                    body.addView(
                        HorizontalScrollView(this).apply {
                            isHorizontalScrollBarEnabled = false
                            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(6f) }
                            addView(catRow)
                        }
                    )
                }
                val favSet = prefs.getSellerFavorites().toSet()
                val items = SellerAssistantEngine.filterTemplates(sellerCatId, "", prefs, favOnly).take(60)
                if (items.isEmpty()) {
                    body.addView(makeSectionLabel("No items yet — tap ☆ on any reply to save to Favorites!", t))
                }
                for (tpl in items) {
                    val isFav = favSet.contains(tpl.id)
                    val rendered = SellerAssistantEngine.renderText(tpl.text, prefs.sellerTone, prefs)
                    val row = LinearLayout(this).apply {
                        orientation = LinearLayout.HORIZONTAL
                        gravity = Gravity.CENTER_VERTICAL
                        setPadding(dp(8f), dp(6f), dp(6f), dp(6f))
                        background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
                        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(5f) }
                    }
                    val txtCol = LinearLayout(this).apply {
                        orientation = LinearLayout.VERTICAL
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) }
                        setOnClickListener { commitSellerText(rendered) }
                    }
                    if (!tpl.shortcut.isNullOrBlank()) {
                        txtCol.addView(
                            TextView(this).apply {
                                text = tpl.shortcut
                                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                                setTextColor(t.accentBg)
                                paint.isFakeBoldText = true
                            }
                        )
                    }
                    txtCol.addView(
                        TextView(this).apply {
                            text = rendered
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                            setTextColor(t.keyText)
                            typeface = myanmarTypeface
                        }
                    )
                    row.addView(txtCol)
                    row.addView(
                        makeChipButton(if (isFav) "⭐" else "☆", if (isFav) t.accentBg else t.specialKeyBg, if (isFav) t.accentText else t.specialKeyText) {
                            playFeedback(isSpecial = true)
                            prefs.toggleSellerFavorite(tpl.id)
                            showSubPanel(SubPanel.SELLER)
                        }
                    )
                    body.addView(row)
                }
            }

            1 -> {
                // Fast, Easy-to-Tap Seller Invoice Calculator (4-Col Big Numpad + In-Place Updates!)
                val fieldChips = ArrayList<TextView>(5)
                val fieldsRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                val invoiceTv = TextView(this).apply {
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(t.keyText)
                    typeface = myanmarTypeface
                    setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
                    background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(6f) }
                }
                val presetBar = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                val insertBtn = makeChipButton("➕ Insert Invoice", t.accentBg, t.accentText) { }

                fun updateInvoiceCalcInPlace() {
                    val fieldSpecs = listOf(
                        "Price: $sellerCalcUnit",
                        "Qty: $sellerCalcQty",
                        "Disc: $sellerCalcDisc%",
                        "Deli: $sellerCalcDeli",
                        "Paid: $sellerCalcPaid",
                    )
                    fieldChips.forEachIndexed { idx, chip ->
                        val act = idx == sellerCalcField
                        chip.text = fieldSpecs[idx]
                        chip.setTextColor(if (act) t.accentText else t.keyText)
                        chip.background = pillDrawable(if (act) t.accentBg else t.keyBg, dp(99f).toFloat())
                    }
                    val inv = SellerAssistantEngine.calculateInvoice(
                        unitPrice = sellerCalcUnit,
                        qty = sellerCalcQty,
                        discountPct = sellerCalcDisc,
                        deliveryFee = sellerCalcDeli,
                        paidAmount = sellerCalcPaid,
                        tone = prefs.sellerTone,
                        shopName = prefs.sellerShopName,
                        paymentAccounts = prefs.sellerPaymentAccounts,
                    )
                    invoiceTv.text = inv.formattedText
                    insertBtn.text = "➕ Insert (${inv.total} Ks)"
                    insertBtn.setOnClickListener { commitSellerText(inv.formattedText) }

                    presetBar.removeAllViews()
                    val presets: List<Pair<String, () -> Unit>> = when (sellerCalcField) {
                        0 -> listOf(
                            "+1k" to { sellerCalcUnit += 1000L },
                            "+5k" to { sellerCalcUnit += 5000L },
                            "+10k" to { sellerCalcUnit += 10000L },
                            "15k" to { sellerCalcUnit = 15000L },
                            "25k" to { sellerCalcUnit = 25000L },
                            "50k" to { sellerCalcUnit = 50000L },
                        )
                        1 -> listOf(
                            "+1" to { sellerCalcQty += 1 },
                            "1" to { sellerCalcQty = 1 },
                            "2" to { sellerCalcQty = 2 },
                            "3" to { sellerCalcQty = 3 },
                            "5" to { sellerCalcQty = 5 },
                            "10" to { sellerCalcQty = 10 },
                        )
                        2 -> listOf(
                            "0%" to { sellerCalcDisc = 0 },
                            "5%" to { sellerCalcDisc = 5 },
                            "10%" to { sellerCalcDisc = 10 },
                            "15%" to { sellerCalcDisc = 15 },
                            "20%" to { sellerCalcDisc = 20 },
                            "30%" to { sellerCalcDisc = 30 },
                        )
                        3 -> listOf(
                            "Free" to { sellerCalcDeli = 0L },
                            "2500" to { sellerCalcDeli = 2500L },
                            "3000" to { sellerCalcDeli = 3000L },
                            "3500" to { sellerCalcDeli = 3500L },
                            "5000" to { sellerCalcDeli = 5000L },
                        )
                        else -> listOf(
                            "0" to { sellerCalcPaid = 0L },
                            "Half 50%" to { sellerCalcPaid = inv.total / 2 },
                            "Full Paid" to { sellerCalcPaid = inv.total },
                        )
                    }
                    for ((lbl, fn) in presets) {
                        presetBar.addView(makeChipButton(lbl, t.specialKeyBg, t.specialKeyText) {
                            playFeedback(isSpecial = true)
                            fn()
                            updateInvoiceCalcInPlace()
                        })
                    }
                }

                for (fIdx in 0..4) {
                    val chip = makeChipButton("", t.keyBg, t.keyText) {
                        playFeedback(isSpecial = true)
                        sellerCalcField = fIdx
                        updateInvoiceCalcInPlace()
                    }
                    fieldChips.add(chip)
                    fieldsRow.addView(chip)
                }
                body.addView(
                    HorizontalScrollView(this).apply {
                        isHorizontalScrollBarEnabled = false
                        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(6f) }
                        addView(fieldsRow)
                    }
                )
                body.addView(invoiceTv)
                body.addView(
                    HorizontalScrollView(this).apply {
                        isHorizontalScrollBarEnabled = false
                        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(6f) }
                        addView(presetBar)
                    }
                )

                val numGrid = GridLayout(this).apply {
                    columnCount = 4
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(6f) }
                }
                val padButtons = listOf(
                    "7", "8", "9", "⌫",
                    "4", "5", "6", "C",
                    "1", "2", "3", "00",
                    "0", "000", "+1k", "Next→",
                )
                for (lbl in padButtons) {
                    val isCtrl = lbl in setOf("⌫", "C", "+1k", "Next→")
                    val btn = TextView(this).apply {
                        text = lbl
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, if (lbl.length >= 3) 13f else 16f)
                        setTextColor(if (lbl == "Next→") t.accentText else if (isCtrl) t.specialKeyText else t.keyText)
                        paint.isFakeBoldText = true
                        gravity = Gravity.CENTER
                        background = pillDrawable(
                            if (lbl == "Next→") t.accentBg else if (isCtrl) t.specialKeyBg else t.keyBg,
                            dp(10f).toFloat(),
                            t.keyBorder,
                        )
                        layoutParams = GridLayout.LayoutParams().apply {
                            width = 0
                            height = dp(38f)
                            columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                            setMargins(dp(3f), dp(3f), dp(3f), dp(3f))
                        }
                        setOnClickListener {
                            playFeedback(isSpecial = isCtrl)
                            when (lbl) {
                                "Next→" -> sellerCalcField = (sellerCalcField + 1) % 5
                                "+1k" -> when (sellerCalcField) {
                                    0 -> sellerCalcUnit += 1000L
                                    3 -> sellerCalcDeli += 1000L
                                    4 -> sellerCalcPaid += 1000L
                                    else -> sellerCalcUnit += 1000L
                                }
                                else -> {
                                    fun applyEdit(cur: Long): Long {
                                        val s = if (cur == 0L) "" else cur.toString()
                                        val ns = when (lbl) {
                                            "C" -> "0"
                                            "⌫" -> s.dropLast(1).ifEmpty { "0" }
                                            else -> (s + lbl).take(9)
                                        }
                                        return ns.toLongOrNull() ?: 0L
                                    }
                                    when (sellerCalcField) {
                                        0 -> sellerCalcUnit = applyEdit(sellerCalcUnit)
                                        1 -> sellerCalcQty = maxOf(1, applyEdit(sellerCalcQty.toLong()).toInt())
                                        2 -> sellerCalcDisc = applyEdit(sellerCalcDisc.toLong()).toInt().coerceIn(0, 100)
                                        3 -> sellerCalcDeli = applyEdit(sellerCalcDeli)
                                        4 -> sellerCalcPaid = applyEdit(sellerCalcPaid)
                                    }
                                }
                            }
                            updateInvoiceCalcInPlace()
                        }
                    }
                    numGrid.addView(btn)
                }
                body.addView(numGrid)

                val actRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                actRow.addView(insertBtn)
                actRow.addView(
                    makeChipButton("Reset", t.keyBg, t.keyText) {
                        sellerCalcUnit = 15000L
                        sellerCalcQty = 1
                        sellerCalcDisc = 0
                        sellerCalcDeli = prefs.sellerDefaultDeliFee
                        sellerCalcPaid = 0L
                        updateInvoiceCalcInPlace()
                    }
                )
                body.addView(actRow)
                updateInvoiceCalcInPlace()
            }

            2 -> {
                body.addView(makeSectionLabel("⚡ Type any ;code + Space in ANY app to expand!", t))
                for ((sc, txt) in prefs.getSellerCustomShortcuts()) {
                    val out = SellerAssistantEngine.adaptToneString(txt, prefs.sellerTone)
                    body.addView(makeSnippetRow("⚡ $sc → $out", t) { commitSellerText(out) })
                }
                for (sc in SellerAssistantEngine.shortcuts) {
                    val out = SellerAssistantEngine.renderText(sc.text, prefs.sellerTone, prefs)
                    body.addView(makeSnippetRow("${sc.shortcut} → $out", t) { commitSellerText(out) })
                }
            }

            3 -> {
                val formTxt = SellerAssistantEngine.renderText(SellerAssistantEngine.orderForm, prefs.sellerTone, prefs)
                body.addView(makeSectionLabel("📋 Complete Order Form", t))
                body.addView(makeSnippetRow(formTxt, t) { commitSellerText(formTxt) })

                if (prefs.sellerShopName.isNotBlank() || prefs.sellerPaymentAccounts.isNotBlank()) {
                    val payInfo = listOfNotNull(
                        prefs.sellerShopName.takeIf { it.isNotBlank() }?.let { "🏪 $it" },
                        prefs.sellerPaymentAccounts.takeIf { it.isNotBlank() }?.let { "💳 $it" },
                    ).joinToString("\n")
                    body.addView(makeSectionLabel("🏪 Shop & Payment Accounts", t))
                    body.addView(makeSnippetRow(payInfo, t) { commitSellerText(payInfo) })
                }

                body.addView(makeSectionLabel("📣 Promo Festival Caption (Tap Festival)", t))
                val festRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                for ((idx, fest) in SellerAssistantEngine.promoFestivals.withIndex()) {
                    val active = sellerPromoIdx == idx
                    festRow.addView(
                        makeChipButton(fest.first, if (active) t.accentBg else t.keyBg, if (active) t.accentText else t.keyText) {
                            sellerPromoIdx = idx
                            showSubPanel(SubPanel.SELLER)
                        }
                    )
                }
                body.addView(
                    HorizontalScrollView(this).apply {
                        isHorizontalScrollBarEnabled = false
                        addView(festRow)
                    }
                )
                val festLabel = SellerAssistantEngine.promoFestivals.getOrNull(sellerPromoIdx)?.first ?: ""
                val promo = SellerAssistantEngine.generatePromoCaption(
                    productName = "New Arrival Item",
                    priceStr = prefs.sellerDefaultPrice.ifBlank { "15,000" },
                    festivalLabel = festLabel,
                    tone = prefs.sellerTone,
                    shopName = prefs.sellerShopName,
                )
                body.addView(makeSnippetRow(promo, t) { commitSellerText(promo) })
            }

            4 -> {
                body.addView(makeSectionLabel("💳 Payment & Delivery Abbreviations", t))
                val payRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                for ((abbr, meaning) in SellerAssistantEngine.paymentAbbreviations) {
                    payRow.addView(
                        makeChipButton("$abbr ($meaning)", t.keyBg, t.keyText) {
                            commitSellerText("$abbr ($meaning)", appendSpace = true)
                        }
                    )
                }
                body.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(payRow) })

                body.addView(makeSectionLabel("🛍️ Shop · Fashion · Cosmetics Terms", t))
                for (v in (SellerAssistantEngine.shopVocabulary.take(20) + SellerAssistantEngine.fashionVocabulary.take(10) + SellerAssistantEngine.cosmeticsVocabulary.take(10))) {
                    body.addView(makeSnippetRow("${v.en} — ${v.my}", t) { commitSellerText(v.my, appendSpace = true) })
                }

                body.addView(makeSectionLabel("💬 Quick Word Banks", t))
                for (wb in SellerAssistantEngine.wordBanks) {
                    body.addView(makeSectionLabel(wb.category, t))
                    val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                    for (w in wb.words) {
                        row.addView(makeChipButton(w, t.keyBg, t.keyText) { commitSellerText(w, appendSpace = true) })
                    }
                    body.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(row) })
                }
            }
        }

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(body)
            }
        )
    }

    // ==================== SUB-PANEL 1: EMOJI, KAOMOJI, SYMBOLS & SEARCH ====================

    private fun buildEmojiPanel(t: KeyboardTheme) {
        val header = makePanelHeader("😊 Emojis · Skin · Gender", t)
        header.addView(
            makeChipButton("🔍 Type on Keys", if (emojiKeyboardSearchMode) t.accentBg else t.specialKeyBg, if (emojiKeyboardSearchMode) t.accentText else t.specialKeyText) {
                playFeedback(isSpecial = true)
                emojiKeyboardSearchMode = true
                showSubPanel(SubPanel.EMOJI)
            }
        )
        header.addView(
            makeChipButton("⌫", t.specialKeyBg, t.specialKeyText) {
                onBackspaceTick(false)
            }
        )
        subPanelContainer.addView(header)

        // Skin Tone & Gender Variation Selector Bar
        val varRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(2f), dp(8f), dp(3f))
        }
        for ((tone, preview) in KeyboardLayouts.EMOJI_SKIN_TONES) {
            val active = prefs.emojiSkinTone == tone
            varRow.addView(
                makeChipButton(preview, if (active) t.accentBg else t.keyBg, if (active) t.accentText else t.keyText) {
                    prefs.emojiSkinTone = tone
                    showSubPanel(SubPanel.EMOJI)
                }
            )
        }
        for ((gId, gIcon) in KeyboardLayouts.EMOJI_GENDERS) {
            val active = prefs.emojiGender == gId
            varRow.addView(
                makeChipButton(gIcon, if (active) t.accentBg else t.specialKeyBg, if (active) t.accentText else t.specialKeyText) {
                    prefs.emojiGender = gId
                    showSubPanel(SubPanel.EMOJI)
                }
            )
        }
        subPanelContainer.addView(
            HorizontalScrollView(this).apply {
                isHorizontalScrollBarEnabled = false
                addView(varRow)
            }
        )

        // Built-in instant search box + mini QWERTY keypad (works across English & Burmese keywords!)
        if (emojiShowKeypad || emojiSearchQuery.isNotEmpty()) {
            val searchRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(8f), dp(2f), dp(8f), dp(3f))
            }
            searchRow.addView(
                TextView(this).apply {
                    text = if (emojiSearchQuery.isEmpty()) "🔍 Search emoji (e.g. heart, cat, food)…" else "🔍 \"$emojiSearchQuery\""
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(if (emojiSearchQuery.isEmpty()) t.hintText else t.accentBg)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = emojiSearchQuery.isNotEmpty()
                    setPadding(dp(10f), dp(5f), dp(10f), dp(5f))
                    background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                        marginEnd = dp(6f)
                    }
                }
            )
            if (emojiSearchQuery.isNotEmpty()) {
                searchRow.addView(
                    makeChipButton("⌫", t.specialKeyBg, t.specialKeyText) {
                        emojiSearchQuery = emojiSearchQuery.dropLast(1)
                        showSubPanel(SubPanel.EMOJI)
                    }
                )
                searchRow.addView(
                    makeChipButton("✕", t.keyBg, t.keyText) {
                        emojiSearchQuery = ""
                        showSubPanel(SubPanel.EMOJI)
                    }
                )
            }
            subPanelContainer.addView(searchRow)

            // Quick Keyword Filter Chips
            val tagRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                setPadding(dp(8f), dp(1f), dp(8f), dp(3f))
            }
            for (tag in listOf("heart", "smile", "cat", "flower", "food", "party", "tech", "myanmar", "check", "arrow", "ချစ်", "ပန်း")) {
                val active = emojiSearchQuery.equals(tag, ignoreCase = true)
                tagRow.addView(
                    makeChipButton("#$tag", if (active) t.accentBg else t.keyBg, if (active) t.accentText else t.keyText) {
                        playFeedback(isSpecial = true)
                        emojiSearchQuery = if (active) "" else tag
                        showSubPanel(SubPanel.EMOJI)
                    }
                )
            }
            subPanelContainer.addView(
                HorizontalScrollView(this).apply {
                    isHorizontalScrollBarEnabled = false
                    addView(tagRow)
                }
            )

            if (emojiShowKeypad) {
                for (rowChars in listOf("qwertyuiop", "asdfghjkl", "zxcvbnm")) {
                    val rLayout = LinearLayout(this).apply {
                        orientation = LinearLayout.HORIZONTAL
                        setPadding(dp(6f), dp(1f), dp(6f), dp(2f))
                    }
                    for (ch in rowChars) {
                        rLayout.addView(
                            TextView(this).apply {
                                text = ch.toString()
                                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                                setTextColor(t.keyText)
                                gravity = Gravity.CENTER
                                setPadding(0, dp(3f), 0, dp(3f))
                                background = pillDrawable(t.keyBg, dp(7f).toFloat(), t.keyBorder)
                                layoutParams = LinearLayout.LayoutParams(0, dp(24f), 1f).apply {
                                    setMargins(dp(1.5f), 0, dp(1.5f), 0)
                                }
                                setOnClickListener {
                                    playFeedback(isSpecial = false)
                                    emojiSearchQuery += ch
                                    showSubPanel(SubPanel.EMOJI)
                                }
                            }
                        )
                    }
                    subPanelContainer.addView(rLayout)
                }
            }
        }

        val tabs = KeyboardLayouts.CUTE_EMOJI_TABS
        val tabBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(2f), dp(8f), dp(4f))
        }
        // Index -1 represents Recent Emojis!
        val recentSelected = emojiSearchQuery.isEmpty() && activeEmojiTab == -1
        tabBar.addView(
            makeChipButton(
                "🕒 Recent",
                if (recentSelected) t.accentBg else t.keyBg,
                if (recentSelected) t.accentText else t.keyText,
            ) {
                playFeedback(isSpecial = true)
                emojiSearchQuery = ""
                activeEmojiTab = -1
                showSubPanel(SubPanel.EMOJI)
            }
        )
        tabs.forEachIndexed { idx, tab ->
            val selected = emojiSearchQuery.isEmpty() && idx == activeEmojiTab
            tabBar.addView(
                makeChipButton(
                    "${tab.icon} ${tab.titleEn}",
                    if (selected) t.accentBg else t.keyBg,
                    if (selected) t.accentText else t.keyText,
                ) {
                    playFeedback(isSpecial = true)
                    emojiSearchQuery = ""
                    activeEmojiTab = idx
                    showSubPanel(SubPanel.EMOJI)
                }
            )
        }
        subPanelContainer.addView(
            HorizontalScrollView(this).apply {
                isHorizontalScrollBarEnabled = false
                addView(tabBar)
            }
        )

        val displayItems = when {
            emojiSearchQuery.isNotBlank() -> KeyboardLayouts.searchEmojis(emojiSearchQuery, limit = 120)
            activeEmojiTab == -1 -> prefs.getRecentEmojis()
            else -> tabs[activeEmojiTab.coerceIn(tabs.indices)].items
        }.map { KeyboardLayouts.applyEmojiVariation(it, prefs.emojiSkinTone, prefs.emojiGender) }
        val tablet = isTabletScreen()
        val isWideItem = displayItems.any { it.length > 3 }
        val cols = when {
            isWideItem && emojiSearchQuery.isBlank() -> if (tablet) 3 else 2
            isWideItem -> if (tablet) 5 else 4
            else -> if (tablet) 10 else 8
        }

        val grid = GridLayout(this).apply {
            columnCount = cols
            setPadding(dp(8f), dp(4f), dp(8f), dp(10f))
        }
        if (displayItems.isEmpty()) {
            grid.addView(
                TextView(this).apply {
                    text = "No matching emoji for \"$emojiSearchQuery\". Try: heart, smile, cat, flower, food, myanmar"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(t.hintText)
                    setPadding(dp(8f), dp(12f), dp(8f), dp(12f))
                }
            )
        } else {
            for (item in displayItems) {
                val cell = TextView(this).apply {
                    text = item
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, if (item.length > 3) 12.2f else 21f)
                    setTextColor(t.keyText)
                    typeface = myanmarTypeface
                    gravity = Gravity.CENTER
                    setPadding(dp(4f), dp(7f), dp(4f), dp(7f))
                    background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
                    layoutParams = GridLayout.LayoutParams().apply {
                        width = 0
                        height = ViewGroup.LayoutParams.WRAP_CONTENT
                        columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                        setMargins(dp(2.5f), dp(2.5f), dp(2.5f), dp(2.5f))
                    }
                    setOnClickListener {
                        playFeedback(isSpecial = false)
                        mascotView?.pulseHappy()
                        prefs.pushRecentEmoji(item)
                        currentInputConnection?.commitText(item, 1)
                    }
                }
                grid.addView(cell)
            }
        }

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(grid)
            }
        )
    }

    // ==================== SUB-PANEL 1B: ☸ UNIVERSAL PĀḶI / SYMBOLS / ETHNIC / UNICODE ====================

    private fun buildUniversalPanel(t: KeyboardTheme) {
        val tabBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(6f), dp(8f), dp(4f))
        }
        tabBar.addView(makeChipButton("← ⌨️", t.specialKeyBg, t.specialKeyText) {
            playFeedback(isSpecial = true)
            showSubPanel(SubPanel.NONE)
        })
        val tabs = listOf(
            "☸ ပါဠိ/Roman",
            "❖ သင်္ကေတ (၇)",
            "🗣️ တိုင်းရင်းသား",
            "🔤 Unicode (၄)",
        )
        tabs.forEachIndexed { idx, title ->
            val selected = idx == activeUniversalTab
            tabBar.addView(
                makeChipButton(
                    title,
                    if (selected) t.accentBg else t.keyBg,
                    if (selected) t.accentText else t.keyText,
                ) {
                    playFeedback(isSpecial = true)
                    activeUniversalTab = idx
                    showSubPanel(SubPanel.UNIVERSAL)
                }
            )
        }
        subPanelContainer.addView(
            HorizontalScrollView(this).apply {
                isHorizontalScrollBarEnabled = false
                addView(tabBar)
            }
        )

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(8f), dp(4f), dp(8f), dp(10f))
        }

        fun addChipFlowGrid(items: List<Pair<String, String>>, columns: Int) {
            val grid = GridLayout(this).apply {
                columnCount = columns
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = dp(6f) }
            }
            for ((display, commit) in items) {
                val cell = TextView(this).apply {
                    text = display
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, if (display.length > 3) 11.2f else 14f)
                    setTextColor(t.keyText)
                    typeface = myanmarTypeface
                    gravity = Gravity.CENTER
                    maxLines = if (display.contains('\n')) 2 else 1
                    setPadding(dp(4f), dp(7f), dp(4f), dp(7f))
                    background = pillDrawable(t.keyBg, dp(8f).toFloat(), t.keyBorder)
                    layoutParams = GridLayout.LayoutParams().apply {
                        width = 0
                        height = ViewGroup.LayoutParams.WRAP_CONTENT
                        columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                        setMargins(dp(2f), dp(2f), dp(2f), dp(2f))
                    }
                    setOnClickListener {
                        playFeedback(isSpecial = false)
                        mascotView?.pulseHappy()
                        currentInputConnection?.commitText(commit, 1)
                        refreshSuggestions()
                    }
                }
                grid.addView(cell)
            }
            body.addView(grid)
        }

        when (activeUniversalTab) {
            0 -> {
                val actionRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(0, dp(2f), 0, dp(4f))
                }
                actionRow.addView(makeChipButton("⌨️ Live Roman Type", t.accentBg, t.accentText) {
                    playFeedback(isSpecial = true)
                    paliLiveTypeStrip = true
                    showSubPanel(SubPanel.UNIVERSAL)
                })
                actionRow.addView(makeChipButton("◌္ ဆင့်", t.specialKeyBg, t.specialKeyText) {
                    playFeedback(isSpecial = false)
                    currentInputConnection?.commitText(PaliUniversalEngine.VIRAMA_MARK, 1)
                })
                actionRow.addView(makeChipButton("င်္ ကင်းစီး", t.specialKeyBg, t.specialKeyText) {
                    playFeedback(isSpecial = false)
                    currentInputConnection?.commitText(PaliUniversalEngine.KINZI_SEQ, 1)
                })
                val largeOn = prefs.largeMode
                actionRow.addView(
                    makeChipButton(
                        if (largeOn) "👵 ကြီးမား ON" else "👵 ကြီးမား OFF",
                        if (largeOn) t.accentBg else t.keyBg,
                        if (largeOn) t.accentText else t.keyText,
                    ) {
                        prefs.largeMode = !prefs.largeMode
                        applyThemeAndLayout()
                        showSubPanel(SubPanel.UNIVERSAL)
                    }
                )
                body.addView(
                    HorizontalScrollView(this).apply {
                        isHorizontalScrollBarEnabled = false
                        addView(actionRow)
                    }
                )

                val targetEnum = PaliUniversalEngine.PaliTargetScript.entries.getOrElse(activePaliTargetIdx) {
                    PaliUniversalEngine.PaliTargetScript.MYANMAR
                }
                val targetScriptBar = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                PaliUniversalEngine.PaliTargetScript.entries.forEachIndexed { idx, scriptOpt ->
                    val act = idx == activePaliTargetIdx
                    targetScriptBar.addView(
                        makeChipButton(
                            scriptOpt.label,
                            if (act) t.accentBg else t.keyBg,
                            if (act) t.accentText else t.keyText,
                        ) {
                            activePaliTargetIdx = idx
                            showSubPanel(SubPanel.UNIVERSAL)
                        }
                    )
                }
                body.addView(
                    HorizontalScrollView(this).apply {
                        isHorizontalScrollBarEnabled = false
                        layoutParams = LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.WRAP_CONTENT,
                        ).apply { bottomMargin = dp(4f) }
                        addView(targetScriptBar)
                    }
                )

                val before = currentInputConnection?.getTextBeforeCursor(40, 0)?.toString().orEmpty()
                val cursorRoman = lexicalEngine.extractCurrentToken(before, isMyanmar = false)
                val targetRoman = if (cursorRoman.isNotEmpty()) cursorRoman else universalConverterInput
                val convertedMm = if (targetRoman.isNotEmpty()) {
                    PaliUniversalEngine.convertPaliScript(targetRoman, targetEnum)
                } else ""

                val convBar = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(dp(8f), dp(6f), dp(8f), dp(6f))
                    background = pillDrawable(t.specialKeyBg, dp(10f).toFloat(), t.keyBorder)
                    layoutParams = LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                    ).apply { bottomMargin = dp(6f) }
                }
                convBar.addView(
                    TextView(this).apply {
                        text = if (convertedMm.isNotEmpty()) {
                            "🕉️ $targetRoman → $convertedMm"
                        } else {
                            "🕉️ Roman Pāḷi → မြန်မာပါဠိ (စကားလုံးရိုက်ပါ/နမူနာရွေးပါ)"
                        }
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                        setTextColor(t.keyText)
                        typeface = myanmarTypeface
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                    }
                )
                if (convertedMm.isNotEmpty()) {
                    convBar.addView(makeChipButton("ထည့် ✓", t.accentBg, t.accentText) {
                        val ic = currentInputConnection
                        if (ic != null) {
                            ic.beginBatchEdit()
                            if (cursorRoman.isNotEmpty()) {
                                ic.deleteSurroundingText(cursorRoman.length, 0)
                            }
                            ic.commitText(convertedMm, 1)
                            ic.endBatchEdit()
                            universalConverterInput = ""
                            refreshSuggestions()
                        }
                    })
                }
                body.addView(convBar)

                val sampleBar = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                for (sample in listOf("Buddha", "Dhamma", "Saṅgha", "Nibbāna", "Mettā", "Sīla", "Paññā")) {
                    sampleBar.addView(makeChipButton(sample, t.keyBg, t.keyText) {
                        universalConverterInput = sample
                        showSubPanel(SubPanel.UNIVERSAL)
                    })
                }
                body.addView(
                    HorizontalScrollView(this).apply {
                        isHorizontalScrollBarEnabled = false
                        layoutParams = LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.WRAP_CONTENT,
                        ).apply { bottomMargin = dp(4f) }
                        addView(sampleBar)
                    }
                )

                body.addView(makeSectionLabel("ပါဠိ အရေးကြီးဗျည်းများ & သီးခြားသရ", t))
                addChipFlowGrid(
                    (PaliUniversalEngine.PALI_IMPORTANT_CONSONANTS + PaliUniversalEngine.PALI_VOWELS)
                        .map { it to it },
                    columns = 7,
                )

                body.addView(makeSectionLabel("ပါဌ်ဆင့် ၃၇ မျိုး (တစ်ချက်နှိပ်ရိုက်ရန်)", t))
                addChipFlowGrid(PaliUniversalEngine.PALI_CONJUNCTS.map { it to it }, columns = 6)

                body.addView(makeSectionLabel("ကင်းစီးနှင့် ဗျည်းတွဲ", t))
                addChipFlowGrid(PaliUniversalEngine.PALI_KINZI_COMBOS.map { it to it }, columns = 6)

                body.addView(makeSectionLabel("Roman Pāḷi / IAST Diacritics", t))
                addChipFlowGrid(PaliUniversalEngine.ROMAN_PALI_CHARS.map { it to it }, columns = 8)

                body.addView(makeSectionLabel("သက္ကတ (Sanskrit U+1050–1059)", t))
                addChipFlowGrid(
                    PaliUniversalEngine.SANSKRIT_CHARS.map { "${it.display} (${it.sound})" to it.char },
                    columns = 3,
                )
            }

            1 -> {
                body.addView(makeSectionLabel("Control & Formatting Characters", t))
                addChipFlowGrid(PaliUniversalEngine.CONTROL_KEYS.map { it.label to it.char }, columns = 4)
                for (group in PaliUniversalEngine.CATEGORIZED_SYMBOLS) {
                    body.addView(makeSectionLabel(group.label, t))
                    addChipFlowGrid(group.items.map { it to it }, columns = 7)
                }
            }

            2 -> {
                for (group in PaliUniversalEngine.ETHNIC_GROUPS) {
                    body.addView(makeSectionLabel(group.label, t))
                    addChipFlowGrid(group.items.map { it to it }, columns = 7)
                }
            }

            3 -> {
                val blockBar = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                PaliUniversalEngine.MYANMAR_UNICODE_BLOCKS.forEachIndexed { bIdx, meta ->
                    val active = bIdx == activeUnicodeBlockIdx
                    blockBar.addView(
                        makeChipButton(
                            "${meta.title} (${meta.rangeLabel})",
                            if (active) t.accentBg else t.keyBg,
                            if (active) t.accentText else t.keyText,
                        ) {
                            activeUnicodeBlockIdx = bIdx
                            showSubPanel(SubPanel.UNIVERSAL)
                        }
                    )
                }
                body.addView(
                    HorizontalScrollView(this).apply {
                        isHorizontalScrollBarEnabled = false
                        layoutParams = LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.WRAP_CONTENT,
                        ).apply { bottomMargin = dp(6f) }
                        addView(blockBar)
                    }
                )
                PaliUniversalEngine.ensureUnicodeLoaded(this)
                val block = PaliUniversalEngine.MYANMAR_UNICODE_BLOCKS.getOrElse(activeUnicodeBlockIdx) {
                    PaliUniversalEngine.MYANMAR_UNICODE_BLOCKS.first()
                }
                val entries = PaliUniversalEngine.getUnicodeBlockChars(block)
                val headerLabel = if (lastSelectedUnicodeInfo.isNotEmpty()) {
                    "${block.title} · ${entries.size} · $lastSelectedUnicodeInfo"
                } else {
                    "${block.title} · ${entries.size} Unicode chars (UCD)"
                }
                body.addView(makeSectionLabel(headerLabel, t))
                val grid = GridLayout(this).apply {
                    columnCount = 6
                    layoutParams = LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                    ).apply { bottomMargin = dp(6f) }
                }
                for (entry in entries) {
                    val cell = TextView(this).apply {
                        text = "${entry.display}\n${entry.hex.removePrefix("U+")}"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
                        setTextColor(t.keyText)
                        typeface = myanmarTypeface
                        gravity = Gravity.CENTER
                        maxLines = 2
                        setPadding(dp(4f), dp(6f), dp(4f), dp(6f))
                        background = pillDrawable(t.keyBg, dp(8f).toFloat(), t.keyBorder)
                        layoutParams = GridLayout.LayoutParams().apply {
                            width = 0
                            height = ViewGroup.LayoutParams.WRAP_CONTENT
                            columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                            setMargins(dp(2f), dp(2f), dp(2f), dp(2f))
                        }
                        setOnClickListener {
                            playFeedback(isSpecial = false)
                            mascotView?.pulseHappy()
                            currentInputConnection?.commitText(entry.char, 1)
                            lastSelectedUnicodeInfo = "${entry.hex} ${entry.name}"
                            showSubPanel(SubPanel.UNIVERSAL)
                        }
                    }
                    grid.addView(cell)
                }
                body.addView(grid)
            }
        }

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(body)
            }
        )
    }

    // ==================== SUB-PANEL 1C: 📖 BUILT-IN OFFLINE ORNAGAI + WORDNET DICTIONARY ====================

    private fun buildDictionaryPanel(t: KeyboardTheme) {
        val offlineDict = lexicalEngine.offlineDict
        if (!offlineDict.isPrimaryReady) {
            offlineDict.preloadAsync {
                if (::subPanelContainer.isInitialized && activePanel == SubPanel.DICTIONARY) {
                    subPanelContainer.post { showSubPanel(SubPanel.DICTIONARY) }
                }
            }
        }

        val header = makePanelHeader(
            if (offlineDict.totalEntryCount > 0) "📖 Dict · ${offlineDict.totalEntryCount} words" else "📖 Offline Dictionary",
            t,
        )
        header.addView(
            makeChipButton("🎙️", t.specialKeyBg, t.specialKeyText) {
                playFeedback(isSpecial = true)
                startVoiceCapture(VoiceCaptureMode.DICTATE_DICTIONARY)
            }
        )
        header.addView(
            makeChipButton(if (dictShowKeypad) "🔍 Hide Keys" else "⌨️ Search", t.specialKeyBg, t.specialKeyText) {
                playFeedback(isSpecial = true)
                dictShowKeypad = !dictShowKeypad
                showSubPanel(SubPanel.DICTIONARY)
            }
        )
        header.addView(
            makeChipButton("App", t.accentBg, t.accentText) {
                val intent = Intent(this, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    putExtra("open_tab", 1)
                }
                startActivity(intent)
            }
        )
        subPanelContainer.addView(header)

        val before = currentInputConnection?.getTextBeforeCursor(40, 0)?.toString().orEmpty()
        val cursorWord = lexicalEngine.extractCurrentToken(before, isMyanmar = false).ifEmpty {
            lexicalEngine.extractCurrentToken(before, isMyanmar = true)
        }
        val query = when {
            dictSearchBuffer.isNotBlank() -> dictSearchBuffer
            cursorWord.isNotBlank() -> cursorWord
            dictFilterPrefix.isNotBlank() -> dictFilterPrefix
            else -> "happy"
        }

        // Interactive built-in Search Input Pill + Keypad inside IME Dictionary Panel
        if (dictShowKeypad) {
            val searchRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(8f), dp(2f), dp(8f), dp(4f))
            }
            searchRow.addView(
                TextView(this).apply {
                    text = if (dictSearchBuffer.isEmpty()) "🔍 Tap keys below to search…" else "🔍 $dictSearchBuffer"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                    setTextColor(if (dictSearchBuffer.isEmpty()) t.hintText else t.accentBg)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = dictSearchBuffer.isNotEmpty()
                    setPadding(dp(10f), dp(5f), dp(10f), dp(5f))
                    background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                        marginEnd = dp(6f)
                    }
                }
            )
            searchRow.addView(
                makeChipButton("⌫", t.specialKeyBg, t.specialKeyText) {
                    if (dictSearchBuffer.isNotEmpty()) {
                        dictSearchBuffer = dictSearchBuffer.dropLast(1)
                        showSubPanel(SubPanel.DICTIONARY)
                    }
                }
            )
            searchRow.addView(
                makeChipButton("✕", t.keyBg, t.keyText) {
                    dictSearchBuffer = ""
                    dictFilterPrefix = ""
                    showSubPanel(SubPanel.DICTIONARY)
                }
            )
            subPanelContainer.addView(searchRow)

            for (rowChars in listOf("qwertyuiop", "asdfghjkl", "zxcvbnm")) {
                val rLayout = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    setPadding(dp(6f), dp(1f), dp(6f), dp(2f))
                }
                for (ch in rowChars) {
                    rLayout.addView(
                        TextView(this).apply {
                            text = ch.toString()
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                            setTextColor(t.keyText)
                            gravity = Gravity.CENTER
                            setPadding(0, dp(4f), 0, dp(4f))
                            background = pillDrawable(t.keyBg, dp(7f).toFloat(), t.keyBorder)
                            layoutParams = LinearLayout.LayoutParams(0, dp(26f), 1f).apply {
                                setMargins(dp(1.5f), 0, dp(1.5f), 0)
                            }
                            setOnClickListener {
                                playFeedback(isSpecial = false)
                                dictSearchBuffer += ch
                                prefs.addRecentDictSearch(dictSearchBuffer)
                                showSubPanel(SubPanel.DICTIONARY)
                            }
                        }
                    )
                }
                subPanelContainer.addView(rLayout)
            }
        }

        val quickRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(8f), dp(2f), dp(8f), dp(4f))
        }
        val quickQueries = (prefs.getRecentDictSearches().take(4) + listOf(
            "happy", "love", "wisdom", "compassion", "metta", "peace", "မေတ္တာ", "ပညာ", "ကံ", "a", "b", "c", "m", "p", "s",
        )).distinct()
        for (q in quickQueries) {
            val active = query.equals(q, ignoreCase = true)
            quickRow.addView(
                makeChipButton(
                    q,
                    if (active) t.accentBg else t.keyBg,
                    if (active) t.accentText else t.keyText,
                ) {
                    dictSearchBuffer = q
                    dictFilterPrefix = q
                    showSubPanel(SubPanel.DICTIONARY)
                }
            )
        }
        subPanelContainer.addView(
            HorizontalScrollView(this).apply {
                isHorizontalScrollBarEnabled = false
                addView(quickRow)
            }
        )

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(10f))
        }
        body.addView(
            makeSectionLabel(
                if (!offlineDict.isPrimaryReady) "⏳ Loading Ornagai EN↔MY + Pāḷi…" else "Query: \"$query\" · Tap 🔊 to hear · Tap text to insert",
                t,
            )
        )

        val results = offlineDict.search(query, limit = 18)
        if (results.isEmpty()) {
            body.addView(
                makeSnippetRow(
                    if (!offlineDict.isPrimaryReady) "Loading built-in Ornagai & WordNet dictionaries…"
                    else "No match for \"$query\". Tap ⌨️ Search above or 🎙️ Mic to look up any word.",
                    t,
                ) {
                    dictShowKeypad = true
                    showSubPanel(SubPanel.DICTIONARY)
                }
            )
        } else {
            for (entry in results) {
                val card = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
                    background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
                    layoutParams = LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                    ).apply { bottomMargin = dp(6f) }
                }
                val topRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                }
                val metaParts = listOfNotNull(
                    entry.pos.takeIf { it.isNotBlank() },
                    entry.ipa.takeIf { it.isNotBlank() }?.let { "/$it/" },
                    entry.source,
                ).joinToString(" · ")
                topRow.addView(
                    TextView(this).apply {
                        text = "${entry.headword}  ${if (metaParts.isNotEmpty()) "($metaParts)" else ""}"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                        setTextColor(t.accentBg)
                        typeface = myanmarTypeface
                        paint.isFakeBoldText = true
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                    }
                )
                topRow.addView(makeChipButton("🔊", t.keyBg, t.keyText) {
                    playFeedback(isSpecial = true)
                    voiceEngine.speak("${entry.headword}. ${entry.example}".trimEnd('.'), prefs.ttsSpeechRate)
                })
                topRow.addView(makeChipButton("+ Word", t.specialKeyBg, t.specialKeyText) {
                    playFeedback(isSpecial = false)
                    currentInputConnection?.commitText("${entry.headword} ", 1)
                })
                card.addView(topRow)
                card.addView(
                    TextView(this).apply {
                        text = entry.definition
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                        setTextColor(t.keyText)
                        typeface = myanmarTypeface
                        maxLines = 3
                        ellipsize = TextUtils.TruncateAt.END
                        setPadding(0, dp(3f), 0, 0)
                        setOnClickListener {
                            playFeedback(isSpecial = false)
                            currentInputConnection?.commitText(entry.definition, 1)
                            showSubPanel(SubPanel.NONE)
                        }
                    }
                )
                body.addView(card)
            }
        }

        val words = prefs.getPersonalWords()
        val bigrams = prefs.getAllPersonalBigrams()
        if (words.isNotEmpty() || bigrams.isNotEmpty()) {
            val topPersRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
            topPersRow.addView(makeSectionLabel("📚 Personal Learned (${words.size} words · ${bigrams.size} bigrams) · Tap ✕ to delete", t).apply {
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            })
            topPersRow.addView(makeChipButton("🗑 Clear All", t.specialKeyBg, t.specialKeyText) {
                prefs.clearAllPersonalWords()
                prefs.clearAllPersonalBigrams()
                showSubPanel(SubPanel.DICTIONARY)
            })
            body.addView(topPersRow)

            val persFlow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            for (pw in words.take(20)) {
                persFlow.addView(makeChipButton("$pw ✕", t.keyBg, t.keyText) {
                    prefs.removePersonalWord(pw)
                    showSubPanel(SubPanel.DICTIONARY)
                })
            }
            for ((p, n) in bigrams.take(16)) {
                persFlow.addView(makeChipButton("$p→$n ✕", t.specialKeyBg, t.specialKeyText) {
                    prefs.removePersonalBigram(p, n)
                    showSubPanel(SubPanel.DICTIONARY)
                })
            }
            body.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(persFlow) })
        }

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(body)
            }
        )
    }

    // ==================== SUB-PANEL 1D: 🎙️ VOICE & SPEECH STUDIO (ANDROID STT + TTS) ====================

    private fun startVoiceCapture(mode: VoiceCaptureMode) {
        voiceCaptureMode = mode
        if (!voiceEngine.hasRecordAudioPermission()) {
            launchSystemVoiceDialog(mode)
            return
        }
        voiceStatusText = "🎙️ Starting Voice (${prefs.voiceLangTag})…"
        if (activePanel != SubPanel.VOICE) showSubPanel(SubPanel.VOICE) else showSubPanel(SubPanel.VOICE)
        voiceEngine.startInlineListening(prefs.voiceLangTag, mode)
    }

    private fun launchSystemVoiceDialog(mode: VoiceCaptureMode) {
        try {
            val intent = Intent(this, NekoVoiceDictationActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                putExtra(NekoVoiceDictationActivity.EXTRA_MODE, mode.name)
                putExtra(NekoVoiceDictationActivity.EXTRA_LANG_TAG, prefs.voiceLangTag)
            }
            startActivity(intent)
        } catch (_: Exception) {
            voiceStatusText = "Tap Main App ⚙️ to grant Mic permission for live Speech-to-Text"
            if (activePanel == SubPanel.VOICE) showSubPanel(SubPanel.VOICE)
        }
    }

    private fun handleVoiceTranscript(finalText: String, mode: VoiceCaptureMode) {
        val ic = currentInputConnection
        when (mode) {
            VoiceCaptureMode.DICTATE_DICTIONARY -> {
                val word = finalText.split(Regex("\\s+")).firstOrNull().orEmpty()
                if (word.isNotEmpty()) {
                    dictSearchBuffer = word
                    dictFilterPrefix = word
                    prefs.addRecentDictSearch(word)
                }
                showSubPanel(SubPanel.DICTIONARY)
            }
            VoiceCaptureMode.DICTATE_SEARCH -> {
                if (ic != null) {
                    ic.commitText(finalText, 1)
                    if (!ic.performEditorAction(EditorInfo.IME_ACTION_SEARCH)) {
                        ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ENTER))
                        ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_ENTER))
                    }
                }
                showSubPanel(SubPanel.NONE)
            }
            VoiceCaptureMode.DICTATE_TYPE,
            VoiceCaptureMode.DICTATE_GRAMMAR -> {
                if (ic != null) {
                    val before = ic.getTextBeforeCursor(2, 0)?.toString().orEmpty()
                    val needsLeadSpace = before.isNotEmpty() && !before.last().isWhitespace()
                    ic.commitText((if (needsLeadSpace) " " else "") + finalText, 1)
                }
                refreshSuggestions()
                if (activePanel == SubPanel.VOICE) showSubPanel(SubPanel.VOICE)
            }
        }
    }

    private fun readEditorTextAloud() {
        val ic = currentInputConnection ?: return
        val selected = ic.getSelectedText(0)?.toString().orEmpty().trim()
        val text = if (selected.isNotEmpty()) {
            selected
        } else {
            ic.getTextBeforeCursor(260, 0)?.toString().orEmpty().substringAfterLast('\n').trim()
        }
        if (text.isEmpty()) {
            voiceStatusText = "Nothing typed to read aloud yet"
            if (activePanel == SubPanel.VOICE) showSubPanel(SubPanel.VOICE)
            return
        }
        val ok = voiceEngine.speak(text, prefs.ttsSpeechRate)
        voiceStatusText = if (ok) {
            "🔊 Reading: \"${text.take(40)}${if (text.length > 40) "…" else ""}\""
        } else {
            "ℹ️ Device Android TTS language pack needed for Burmese speech"
        }
        if (activePanel == SubPanel.VOICE) showSubPanel(SubPanel.VOICE)
    }

    private fun buildVoicePanel(t: KeyboardTheme) {
        val header = makePanelHeader("🎙️ Voice & Speech Studio (Built-in STT + TTS)", t)
        header.addView(
            makeChipButton(
                if (prefs.voiceLangTag == "my-MM") "🇲🇲 မြန်မာ" else "🇺🇸 EN",
                t.accentBg,
                t.accentText,
            ) {
                playFeedback(isSpecial = true)
                prefs.voiceLangTag = if (prefs.voiceLangTag == "en-US") "my-MM" else "en-US"
                showSubPanel(SubPanel.VOICE)
            }
        )
        subPanelContainer.addView(header)

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(10f))
        }

        // 1. Speech-to-Text Action Card
        val modeRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        for (m in VoiceCaptureMode.entries) {
            val sel = voiceCaptureMode == m
            modeRow.addView(
                makeChipButton(m.badge, if (sel) t.accentBg else t.keyBg, if (sel) t.accentText else t.keyText) {
                    voiceCaptureMode = m
                    showSubPanel(SubPanel.VOICE)
                }
            )
        }
        body.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(modeRow) })

        val micBtnLabel = if (voiceEngine.isListening) {
            "⏹ Stop Listening… ${voicePartialPreview}"
        } else {
            "🎙️ Tap to Speak (${voiceCaptureMode.labelEn} · ${prefs.voiceLangTag})"
        }
        body.addView(
            makeChipButton(micBtnLabel, t.accentBg, t.accentText) {
                playFeedback(isSpecial = true)
                if (voiceEngine.isListening) {
                    voiceEngine.stopListening()
                    showSubPanel(SubPanel.VOICE)
                } else {
                    startVoiceCapture(voiceCaptureMode)
                }
            }.apply {
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { topMargin = dp(8f); bottomMargin = dp(6f) }
                setPadding(dp(12f), dp(11f), dp(12f), dp(11f))
            }
        )

        body.addView(makeSectionLabel(voiceEngine.getVoiceProcessingLabel(), t))
        body.addView(makeSectionLabel(voiceStatusText, t))

        // 2. Android Text-to-Speech Read Aloud & Speed Controls
        body.addView(makeSectionLabel("🔊 Android Text-to-Speech (Read Aloud & Pronunciation)", t))
        val ttsRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        ttsRow.addView(makeChipButton("🔊 Read Text", t.specialKeyBg, t.specialKeyText) {
            playFeedback(isSpecial = false)
            readEditorTextAloud()
        })
        ttsRow.addView(makeChipButton("⏹ Stop", t.keyBg, t.keyText) {
            voiceEngine.stopSpeaking()
            voiceStatusText = "⏹ Speech stopped"
            showSubPanel(SubPanel.VOICE)
        })
        for ((rate, label) in listOf(0.75f to "0.75x Slow", 1.0f to "1.0x", 1.25f to "1.25x")) {
            val sel = abs(prefs.ttsSpeechRate - rate) < 0.05f
            ttsRow.addView(makeChipButton(label, if (sel) t.accentBg else t.keyBg, if (sel) t.accentText else t.keyText) {
                prefs.ttsSpeechRate = rate
                showSubPanel(SubPanel.VOICE)
            })
        }
        body.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(ttsRow) })

        val speakTypedLabel = if (prefs.speakTypedWords) "🔊 Auto-Speak Typed Words: ON" else "🔇 Auto-Speak Typed Words: OFF"
        body.addView(
            makeChipButton(speakTypedLabel, if (prefs.speakTypedWords) t.specialKeyBg else t.keyBg, if (prefs.speakTypedWords) t.specialKeyText else t.keyText) {
                prefs.speakTypedWords = !prefs.speakTypedWords
                showSubPanel(SubPanel.VOICE)
            }.apply {
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { topMargin = dp(8f) }
            }
        )

        body.addView(
            makeSectionLabel(
                "Voice Commands: say \"comma\", \"period\", \"new line\", \"question mark\" or Burmese \"ပုဒ်မ\", \"စာကြောင်းသစ်\"",
                t,
            )
        )

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(body)
            }
        )
    }

    // ==================== SUB-PANEL 1E: 🚀 POPULAR APPS SMART HUB (FB / YT / TG / CHROME) ====================

    private fun rebuildAppSmartStrip(t: KeyboardTheme) {
        if (!::appSmartContainer.isInitialized) return
        appSmartContainer.removeAllViews()
        val show = prefs.appSmartStripEnabled && !isPasswordField &&
            (activeAppProfile.kind != PopularAppKind.GENERAL || activeAppProfile.isUriOrEmailField)
        if (!show) {
            appSmartScroll.visibility = View.GONE
            return
        }
        appSmartScroll.visibility = View.VISIBLE

        appSmartContainer.addView(
            TextView(this).apply {
                text = activeAppProfile.kind.badge
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                setTextColor(t.accentText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                gravity = Gravity.CENTER
                setPadding(dp(8f), dp(2f), dp(8f), dp(2f))
                background = pillDrawable(t.accentBg, dp(99f).toFloat())
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    dp(24f),
                ).apply { marginEnd = dp(5f) }
                setOnClickListener {
                    playFeedback(isSpecial = true)
                    toggleSubPanel(SubPanel.APP_TOOLS)
                }
            }
        )

        for (act in activeAppProfile.actions) {
            appSmartContainer.addView(
                TextView(this).apply {
                    text = act.label
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                    setTextColor(t.keyText)
                    typeface = myanmarTypeface
                    gravity = Gravity.CENTER
                    setPadding(dp(8f), dp(2f), dp(8f), dp(2f))
                    background = pillDrawable(t.keyBg, dp(99f).toFloat(), t.keyBorder)
                    layoutParams = LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        dp(24f),
                    ).apply { marginEnd = dp(4f) }
                    setOnClickListener {
                        playFeedback(isSpecial = false)
                        executeAppSmartAction(act)
                    }
                }
            )
        }
    }

    private fun executeAppSmartAction(action: AppSmartAction) {
        val ic = currentInputConnection
        when (action.command) {
            AppSmartAction.Command.INSERT -> {
                if (ic != null && action.insertText.isNotEmpty()) {
                    ic.commitText(action.insertText, 1)
                    refreshSuggestions()
                }
            }
            AppSmartAction.Command.WRAP_SELECTION -> {
                if (ic != null) {
                    val selected = ic.getSelectedText(0)?.toString().orEmpty()
                    if (selected.isNotEmpty()) {
                        ic.commitText("${action.wrapPrefix}$selected${action.wrapSuffix}", 1)
                    } else {
                        ic.commitText("${action.wrapPrefix}${action.wrapSuffix}", 1)
                    }
                }
            }
            AppSmartAction.Command.VOICE_SEARCH -> startVoiceCapture(VoiceCaptureMode.DICTATE_SEARCH)
            AppSmartAction.Command.VOICE_DICTATE -> startVoiceCapture(VoiceCaptureMode.DICTATE_TYPE)
            AppSmartAction.Command.READ_ALOUD -> readEditorTextAloud()
            AppSmartAction.Command.OPEN_GRAMMAR -> toggleSubPanel(SubPanel.GRAMMAR)
            AppSmartAction.Command.OPEN_DICTIONARY -> toggleSubPanel(SubPanel.DICTIONARY)
            AppSmartAction.Command.PASTE_CLIPBOARD -> pasteCurrentClipboard(convertZawgyi = false)
        }
    }

    private fun buildAppToolsPanel(t: KeyboardTheme) {
        val currentKind = selectedAppTabKind ?: activeAppProfile.kind
        val header = makePanelHeader("🚀 Smart App Suite · ${currentKind.badge}", t)
        header.addView(
            makeChipButton(
                if (prefs.appSmartStripEnabled) "Bar: ON" else "Bar: OFF",
                if (prefs.appSmartStripEnabled) t.accentBg else t.keyBg,
                if (prefs.appSmartStripEnabled) t.accentText else t.keyText,
            ) {
                prefs.appSmartStripEnabled = !prefs.appSmartStripEnabled
                rebuildAppSmartStrip(t)
                showSubPanel(SubPanel.APP_TOOLS)
            }
        )
        subPanelContainer.addView(header)

        val tabsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(8f), dp(2f), dp(8f), dp(4f))
        }
        for (kind in PopularAppKind.entries) {
            val sel = kind == currentKind
            tabsRow.addView(
                makeChipButton(kind.badge, if (sel) t.accentBg else t.keyBg, if (sel) t.accentText else t.keyText) {
                    selectedAppTabKind = kind
                    showSubPanel(SubPanel.APP_TOOLS)
                }
            )
        }
        subPanelContainer.addView(
            HorizontalScrollView(this).apply {
                isHorizontalScrollBarEnabled = false
                addView(tabsRow)
            }
        )

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(10f))
        }
        body.addView(
            makeSectionLabel(
                "Active App: ${activeAppProfile.kind.badge} · ${currentKind.titleMy}",
                t,
            )
        )

        val grid = GridLayout(this).apply { columnCount = 2 }
        val acts = if (currentKind == activeAppProfile.kind) {
            activeAppProfile.actions
        } else {
            AppContextEngine.actionsForKind(currentKind)
        }
        for (act in acts) {
            val tile = makeChipButton(act.label, t.keyBg, t.keyText) {
                playFeedback(isSpecial = false)
                executeAppSmartAction(act)
                if (act.command == AppSmartAction.Command.INSERT || act.command == AppSmartAction.Command.WRAP_SELECTION) {
                    showSubPanel(SubPanel.NONE)
                }
            }.apply {
                background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
                setPadding(dp(10f), dp(9f), dp(10f), dp(9f))
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(3f), dp(3f), dp(3f), dp(3f))
                }
            }
            grid.addView(tile)
        }
        body.addView(grid)

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(body)
            }
        )
    }

    // ==================== SUB-PANEL 2: ALL 8 MYANMAR & PĀḶI LAYOUTS LIVE PICKER ====================

    private fun buildLayoutsPanel(t: KeyboardTheme) {
        val header = makePanelHeader("🇲🇲 မြန်မာ & ပါဠိ Layout ${MyanmarLayoutType.entries.size} မျိုး", t)
        subPanelContainer.addView(header)

        val list = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(10f))
        }

        // Quick jump to Android System Keyboards (Gboard / Samsung / Other IMEs)
        list.addView(
            makeChipButton("📲 Switch Android Keyboard (Gboard / System IME)", t.accentBg, t.accentText) {
                playFeedback(isSpecial = true)
                openSystemInputMethodPicker()
            }.apply {
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = dp(8f) }
                setPadding(dp(12f), dp(9f), dp(12f), dp(9f))
            }
        )

        for (layout in MyanmarLayoutType.entries) {
            val active = layout == prefs.myanmarLayout
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(12f), dp(8f), dp(12f), dp(8f))
                background = GradientDrawable().apply {
                    setColor(if (active) t.specialKeyBg else t.keyBg)
                    cornerRadius = dp(12f).toFloat()
                    setStroke(dp(if (active) 2f else 1f), if (active) t.accentBg else t.keyBorder)
                }
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = dp(6f) }
                setOnClickListener {
                    playFeedback(isSpecial = true)
                    phoneticRawBuffer = ""
                    phoneticEditorLen = 0
                    phoneticLastCommitText = ""
                    currentInputConnection?.finishComposingText()
                    prefs.myanmarLayout = layout
                    activeLang = "my"
                    prefs.activeLang = "my"
                    layer = KeyboardLayer.LETTERS
                    applyThemeAndLayout()
                    showSubPanel(SubPanel.NONE)
                }
            }
            card.addView(
                TextView(this).apply {
                    text = "${layout.emoji} ${layout.nameMy}${if (active) "  ✓" else ""}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                    setTextColor(if (active) t.accentBg else t.keyText)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                }
            )
            card.addView(
                TextView(this).apply {
                    text = "${layout.descMy}\n${layout.previewKeys}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                    setTextColor(t.hintText)
                    typeface = myanmarTypeface
                    setPadding(0, dp(2f), 0, 0)
                }
            )
            list.addView(card)
        }

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(list)
            }
        )
    }

    // ==================== SUB-PANEL 2B: 🔄 LONG-PRESS KEYBOARD & SYSTEM IME SWITCHER ====================

    private fun openSystemInputMethodPicker() {
        flushPendingPhoneticTop()
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        if (imm != null) {
            try {
                imm.showInputMethodPicker()
                return
            } catch (_: Exception) {
                // fallback below
            }
        }
        try {
            val intent = Intent(Settings.ACTION_INPUT_METHOD_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
        } catch (_: Exception) {
            toggleSubPanel(SubPanel.SWITCHER)
        }
    }

    private fun buildSwitcherPanel(t: KeyboardTheme) {
        val header = makePanelHeader("🔄 Switch Keyboard · Keyboard ပြောင်းရန်", t)
        header.addView(
            makeChipButton("⚙️ IME Settings", t.keyBg, t.keyText) {
                playFeedback(isSpecial = true)
                try {
                    startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    // ignore
                }
            }
        )
        subPanelContainer.addView(header)

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(10f))
        }

        // 1. Primary Action: Switch back to Gboard / Samsung / other Android system keyboards!
        body.addView(
            makeChipButton("📲 Switch Android Keyboard (Gboard / Other IMEs)", t.accentBg, t.accentText) {
                playFeedback(isSpecial = true)
                openSystemInputMethodPicker()
            }.apply {
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = dp(8f) }
                setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
            }
        )

        body.addView(makeSectionLabel("Neko Keyboards · တစ်ချက်နှိပ်ပြီး ချက်ချင်းပြောင်းပါ", t))

        val grid = GridLayout(this).apply { columnCount = 2 }

        fun addSwitcherTile(title: String, subtitle: String, isActive: Boolean, onTap: () -> Unit) {
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
                background = GradientDrawable().apply {
                    setColor(if (isActive) t.specialKeyBg else t.keyBg)
                    cornerRadius = dp(12f).toFloat()
                    setStroke(dp(if (isActive) 2f else 1f), if (isActive) t.accentBg else t.keyBorder)
                }
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(3f), dp(3f), dp(3f), dp(3f))
                }
                setOnClickListener {
                    playFeedback(isSpecial = true)
                    onTap()
                }
            }
            card.addView(
                TextView(this).apply {
                    text = if (isActive) "$title ✓" else title
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(if (isActive) t.accentBg else t.keyText)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                }
            )
            card.addView(
                TextView(this).apply {
                    text = subtitle
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                    setTextColor(t.hintText)
                    typeface = myanmarTypeface
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                }
            )
            grid.addView(card)
        }

        addSwitcherTile("🇬🇧 English (QWERTY)", "Grammar + 421 Verbs", activeLang == "en") {
            flushPendingPhoneticTop()
            activeLang = "en"
            prefs.activeLang = "en"
            layer = KeyboardLayer.LETTERS
            applyThemeAndLayout()
            showSubPanel(SubPanel.NONE)
        }

        for (layout in MyanmarLayoutType.entries) {
            val active = activeLang == "my" && prefs.myanmarLayout == layout
            addSwitcherTile("${layout.emoji} ${layout.nameMy}", layout.previewKeys, active) {
                flushPendingPhoneticTop()
                prefs.myanmarLayout = layout
                activeLang = "my"
                prefs.activeLang = "my"
                layer = KeyboardLayer.LETTERS
                applyThemeAndLayout()
                showSubPanel(SubPanel.NONE)
            }
        }

        body.addView(grid)
        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(body)
            }
        )
    }

    // ==================== SUB-PANEL 2C: 📘 ENGLISH GRAMMAR STUDIO (481 PATTERNS · 421 VERBS) ====================

    private fun buildGrammarPanel(t: KeyboardTheme) {
        EnglishGrammarEngine.ensureLoaded(this)
        val header = makePanelHeader(
            "📘 Grammar · ${EnglishGrammarEngine.patternCount} Patterns · ${EnglishGrammarEngine.irregularVerbCount} Verbs",
            t,
        )
        subPanelContainer.addView(header)

        val tabBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(8f), dp(2f), dp(8f), dp(4f))
        }
        val tabTitles = listOf("🧩 Patterns (${EnglishGrammarEngine.patternCount})", "🔤 Irregular Verbs (${EnglishGrammarEngine.irregularVerbCount})")
        tabTitles.forEachIndexed { idx, label ->
            val sel = activeGrammarTab == idx
            tabBar.addView(
                makeChipButton(label, if (sel) t.accentBg else t.keyBg, if (sel) t.accentText else t.keyText) {
                    playFeedback(isSpecial = true)
                    activeGrammarTab = idx
                    grammarFilter = ""
                    showSubPanel(SubPanel.GRAMMAR)
                }
            )
        }
        subPanelContainer.addView(
            HorizontalScrollView(this).apply {
                isHorizontalScrollBarEnabled = false
                addView(tabBar)
            }
        )

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(10f))
        }

        val ic = currentInputConnection
        val beforeClause = ic?.getTextBeforeCursor(120, 0)?.toString().orEmpty()
        val liveFix = EnglishGrammarEngine.checkClauseFix(beforeClause)
        if (liveFix != null) {
            body.addView(
                makeChipButton("✨ Fix: ${liveFix.commitText} (${liveFix.reason})", t.accentBg, t.accentText) {
                    playFeedback(isSpecial = false)
                    ic?.beginBatchEdit()
                    if (liveFix.replaceLength > 0) ic?.deleteSurroundingText(liveFix.replaceLength, 0)
                    ic?.commitText("${liveFix.commitText} ", 1)
                    ic?.endBatchEdit()
                    showSubPanel(SubPanel.GRAMMAR)
                }.apply {
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        bottomMargin = dp(6f)
                    }
                }
            )
        }

        // Harper-Parity Live Lint Cards (Category Badges · Multi-Suggestions · Ignore Rule)
        val harperIssues = EnglishGrammarEngine.inspectHarperClause(beforeClause)
        for (issue in harperIssues) {
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
                background = pillDrawable(t.specialKeyBg, dp(10f).toFloat(), t.keyBorder)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    bottomMargin = dp(6f)
                }
            }
            card.addView(
                TextView(this).apply {
                    text = "[${issue.category}] ${issue.title} · \"${issue.wrongText}\""
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                    setTextColor(t.accentBg)
                    paint.isFakeBoldText = true
                }
            )
            card.addView(
                TextView(this).apply {
                    text = issue.message
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                    setTextColor(t.keyText)
                    setPadding(0, dp(2f), 0, dp(4f))
                }
            )
            val actRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            for (alt in issue.suggestions) {
                actRow.addView(
                    makeChipButton("✓ $alt", t.accentBg, t.accentText) {
                        playFeedback(isSpecial = false)
                        ic?.beginBatchEdit()
                        if (issue.replaceLen > 0) ic?.deleteSurroundingText(issue.replaceLen, 0)
                        ic?.commitText("$alt ", 1)
                        ic?.endBatchEdit()
                        refreshSuggestions()
                        showSubPanel(SubPanel.GRAMMAR)
                    }
                )
            }
            actRow.addView(
                makeChipButton("Ignore", t.keyBg, t.hintText) {
                    EnglishGrammarEngine.ignoredHarperRules.add(issue.id)
                    showSubPanel(SubPanel.GRAMMAR)
                }
            )
            card.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(actRow) })
            body.addView(card)
        }

        // UD Token inspector + Casual / Formal / Academic quick rewrite for current sentence
        val lastSentence = beforeClause.substringAfterLast('\n').trim()
        if (lastSentence.length >= 4) {
            val udTags = EnglishGrammarEngine.analyzeClauseUD(lastSentence)
            if (udTags.isNotEmpty()) {
                val udStrip = udTags.take(6).joinToString(" · ") { "${it.word}[${it.deprel}]" }
                body.addView(makeSectionLabel("🌳 UD Syntax: $udStrip", t))
            }
            val regRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                setPadding(0, dp(2f), 0, dp(6f))
            }
            for ((regId, regLabel) in listOf("casual" to "💬 Casual", "formal" to "💼 Formal", "academic" to "🎓 Academic")) {
                regRow.addView(
                    makeChipButton(regLabel, t.specialKeyBg, t.specialKeyText) {
                        val transformed = EnglishGrammarEngine.transformRegister(lastSentence, regId)
                        if (transformed != lastSentence && ic != null) {
                            playFeedback(isSpecial = false)
                            ic.beginBatchEdit()
                            ic.deleteSurroundingText(beforeClause.length - beforeClause.lastIndexOf(lastSentence), 0)
                            ic.commitText("$transformed ", 1)
                            ic.endBatchEdit()
                            showSubPanel(SubPanel.NONE)
                        }
                    }
                )
            }
            body.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(regRow) })
        }

        if (activeGrammarTab == 0) {
            val cats = listOf("all" to "All", "clause_core" to "Clause", "tense_aspect" to "Tense", "modal" to "Modals", "conditional" to "If", "academic" to "Academic")
            val filterRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            for ((catKey, catLabel) in cats) {
                val sel = (grammarFilter.ifEmpty { "all" }) == catKey
                filterRow.addView(
                    makeChipButton(catLabel, if (sel) t.accentBg else t.keyBg, if (sel) t.accentText else t.keyText) {
                        grammarFilter = if (catKey == "all") "" else catKey
                        showSubPanel(SubPanel.GRAMMAR)
                    }
                )
            }
            body.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(filterRow) })
            body.addView(makeSectionLabel("Tap any pattern example to insert:", t))

            val list = if (grammarFilter.isEmpty()) {
                EnglishGrammarEngine.patterns.take(36)
            } else {
                EnglishGrammarEngine.patterns.filter { it.category.contains(grammarFilter, ignoreCase = true) }.take(36)
            }
            for (p in list) {
                body.addView(
                    makeSnippetRow("${p.pattern}  →  ${p.example}", t) {
                        playFeedback(isSpecial = false)
                        currentInputConnection?.commitText("${p.example} ", 1)
                        showSubPanel(SubPanel.NONE)
                    }
                )
            }
        } else {
            val groups = listOf("" to "Top", "a-d" to "A–D", "e-k" to "E–K", "l-r" to "L–R", "s-w" to "S–W")
            val filterRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            for ((gKey, gLabel) in groups) {
                val sel = grammarFilter == gKey
                filterRow.addView(
                    makeChipButton(gLabel, if (sel) t.accentBg else t.keyBg, if (sel) t.accentText else t.keyText) {
                        grammarFilter = gKey
                        showSubPanel(SubPanel.GRAMMAR)
                    }
                )
            }
            body.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(filterRow) })
            body.addView(makeSectionLabel("V1 · V2 (Past) · V3 (Participle) · V-ing (Tap to insert):", t))

            val verbs = EnglishGrammarEngine.irregularVerbs.filter { v ->
                val c = v.v1.lowercase().firstOrNull() ?: 'a'
                when (grammarFilter) {
                    "a-d" -> c in 'a'..'d'
                    "e-k" -> c in 'e'..'k'
                    "l-r" -> c in 'l'..'r'
                    "s-w" -> c in 's'..'z'
                    else -> v.v1 in setOf("be", "begin", "break", "bring", "buy", "choose", "come", "do", "drink", "drive", "eat", "fall", "feel", "find", "fly", "forget", "get", "give", "go", "grow", "have", "hear", "keep", "know", "leave", "lose", "make", "meet", "pay", "put", "read", "run", "say", "see", "send", "sing", "sit", "sleep", "speak", "spend", "stand", "swim", "take", "teach", "tell", "think", "understand", "wake", "wear", "win", "write")
                }
            }.take(45)

            for (v in verbs) {
                val v2 = v.v2.joinToString("/")
                val v3 = v.v3.joinToString("/")
                body.addView(
                    makeSnippetRow("${v.v1}  ·  $v2  ·  $v3  (${v.v4})", t) {
                        playFeedback(isSpecial = false)
                        currentInputConnection?.commitText("${v.v1} ", 1)
                        showSubPanel(SubPanel.NONE)
                    }
                )
            }
        }

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(body)
            }
        )
    }

    // ==================== SUB-PANEL 3: 16 GIRLY CUTE THEMES PICKER ====================

    private fun buildThemePickerPanel(t: KeyboardTheme) {
        val header = makePanelHeader("🎨 Themes (${NekoThemes.ALL.size})", t)
        subPanelContainer.addView(header)

        val filterRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(8f), dp(2f), dp(8f), dp(4f))
        }
        for ((fId, fLbl) in listOf("all" to "All", "water" to "🌊 Water", "forest" to "🌲 Forest", "glass" to "✨ Glass", "dark" to "🌙 Dark")) {
            val sel = themeFilterTab == fId
            filterRow.addView(
                makeChipButton(fLbl, if (sel) t.accentBg else t.keyBg, if (sel) t.accentText else t.keyText) {
                    themeFilterTab = fId
                    showSubPanel(SubPanel.THEMES)
                }
            )
        }
        subPanelContainer.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(filterRow) })

        val filteredThemes = when (themeFilterTab) {
            "water" -> NekoThemes.ALL.filter { it.id.contains("water") || it.id.contains("ocean") || it.id.contains("dew") || it.id == "liquid_frosted" || it.id == "baby_sky_cloud" }
            "forest" -> NekoThemes.ALL.filter { it.id.contains("forest") || it.id.contains("bamboo") || it.id.contains("jade") || it.id == "matcha_milk" }
            "glass" -> NekoThemes.ALL.filter { it.isGlass }
            "dark" -> NekoThemes.ALL.filter { it.isDark }
            else -> NekoThemes.ALL
        }

        val grid = GridLayout(this).apply {
            columnCount = 3
            setPadding(dp(8f), dp(4f), dp(8f), dp(10f))
        }
        for (item in filteredThemes) {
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
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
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

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(grid)
            }
        )
    }

    // ==================== SUB-PANEL 4: LIVE KEYBOARD SIZE SLIDERS ====================

    private fun buildResizePanel(t: KeyboardTheme) {
        val header = makePanelHeader("📏 အရွယ်အစားချိန်ရန် · Live Resize", t)
        header.addView(
            makeChipButton("↺ Reset", t.keyBg, t.keyText) {
                playFeedback(isSpecial = true)
                prefs.heightPercent = 100
                prefs.fontScalePercent = 100
                prefs.bottomPaddingDp = 6
                applyThemeAndLayout()
                showSubPanel(SubPanel.RESIZE)
            }
        )
        subPanelContainer.addView(header)

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12f), dp(4f), dp(12f), dp(10f))
        }

        fun addLiveSlider(
            label: String,
            minVal: Int,
            maxVal: Int,
            currentVal: Int,
            unit: String,
            onChange: (Int) -> Unit,
        ) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(10f), dp(7f), dp(10f), dp(7f))
                background = pillDrawable(t.keyBg, dp(12f).toFloat(), t.keyBorder)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = dp(6f) }
            }
            val topLine = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            val titleTv = TextView(this).apply {
                text = label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
            val valueTv = TextView(this).apply {
                text = "$currentVal$unit"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.accentBg)
                paint.isFakeBoldText = true
            }
            topLine.addView(titleTv)
            topLine.addView(valueTv)
            row.addView(topLine)

            val seek = SeekBar(this).apply {
                max = maxVal - minVal
                progress = (currentVal - minVal).coerceIn(0, max)
                setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                    override fun onProgressChanged(sb: SeekBar?, p: Int, fromUser: Boolean) {
                        val v = minVal + p
                        valueTv.text = "$v$unit"
                        if (fromUser) {
                            onChange(v)
                            applyThemeAndLayout()
                        }
                    }

                    override fun onStartTrackingTouch(sb: SeekBar?) = Unit
                    override fun onStopTrackingTouch(sb: SeekBar?) {
                        playFeedback(isSpecial = false)
                    }
                })
            }
            row.addView(seek)
            body.addView(row)
        }

        addLiveSlider("📐 Keyboard အမြင့် (Height)", 75, 140, prefs.heightPercent, "%") {
            prefs.heightPercent = it
        }
        addLiveSlider("🔤 စာလုံးအရွယ်အစား (Key Font)", 80, 135, prefs.fontScalePercent, "%") {
            prefs.fontScalePercent = it
        }
        addLiveSlider("🧸 အောက်ခြေအကွာအဝေး (Bottom Space)", 0, 24, prefs.bottomPaddingDp, "dp") {
            prefs.bottomPaddingDp = it
        }

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(body)
            }
        )
    }

    // ==================== SUB-PANEL 5: CURSOR & TEXT EDITING PAD ====================

    private fun buildCursorPadPanel(t: KeyboardTheme) {
        val header = makePanelHeader("✥ Cursor & Text Edit Pad", t)
        subPanelContainer.addView(header)

        val grid = GridLayout(this).apply {
            columnCount = 4
            setPadding(dp(10f), dp(6f), dp(10f), dp(10f))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }

        fun sendDpad(keyCode: Int) {
            val ic = currentInputConnection ?: return
            val meta = if (cursorSelectMode) KeyEvent.META_SHIFT_ON else 0
            val now = System.currentTimeMillis()
            ic.sendKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_DOWN, keyCode, 0, meta))
            ic.sendKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_UP, keyCode, 0, meta))
            refreshSuggestions()
        }

        fun addPadBtn(label: String, highlighted: Boolean = false, accent: Boolean = false, onClick: () -> Unit) {
            val btn = TextView(this).apply {
                text = label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(
                    when {
                        accent -> t.accentText
                        highlighted -> t.accentBg
                        else -> t.keyText
                    }
                )
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                gravity = Gravity.CENTER
                background = pillDrawable(
                    when {
                        accent -> t.accentBg
                        highlighted -> t.specialKeyBg
                        else -> t.keyBg
                    },
                    dp(12f).toFloat(),
                    t.keyBorder,
                )
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = dp(44f)
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(4f), dp(4f), dp(4f), dp(4f))
                }
                setOnClickListener {
                    playFeedback(isSpecial = true)
                    onClick()
                }
            }
            grid.addView(btn)
        }

        // Row 1
        addPadBtn("⏮ Home", highlighted = true) { sendDpad(KeyEvent.KEYCODE_MOVE_HOME) }
        addPadBtn("▲") { sendDpad(KeyEvent.KEYCODE_DPAD_UP) }
        addPadBtn("⏭ End", highlighted = true) { sendDpad(KeyEvent.KEYCODE_MOVE_END) }
        addPadBtn("✂️ Cut") { currentInputConnection?.performContextMenuAction(android.R.id.cut) }

        // Row 2
        addPadBtn("◀") { sendDpad(KeyEvent.KEYCODE_DPAD_LEFT) }
        addPadBtn(if (cursorSelectMode) "✓ Select" else "Select", accent = cursorSelectMode, highlighted = !cursorSelectMode) {
            cursorSelectMode = !cursorSelectMode
            showSubPanel(SubPanel.CURSOR)
        }
        addPadBtn("▶") { sendDpad(KeyEvent.KEYCODE_DPAD_RIGHT) }
        addPadBtn("📄 Copy") { currentInputConnection?.performContextMenuAction(android.R.id.copy) }

        // Row 3
        addPadBtn("All") { currentInputConnection?.performContextMenuAction(android.R.id.selectAll) }
        addPadBtn("▼") { sendDpad(KeyEvent.KEYCODE_DPAD_DOWN) }
        addPadBtn("⌫ Del") { onBackspaceTick(false) }
        addPadBtn("📋 Paste", accent = true) {
            currentInputConnection?.performContextMenuAction(android.R.id.paste)
        }

        // Row 4
        addPadBtn("↩ Undo") {
            val ic = currentInputConnection ?: return@addPadBtn
            val now = System.currentTimeMillis()
            ic.sendKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_Z, 0, KeyEvent.META_CTRL_ON))
            ic.sendKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_Z, 0, KeyEvent.META_CTRL_ON))
        }
        addPadBtn("🌸 Clear") {
            val ic = currentInputConnection ?: return@addPadBtn
            ic.performContextMenuAction(android.R.id.selectAll)
            ic.commitText("", 1)
        }
        addPadBtn("Space") { currentInputConnection?.commitText(" ", 1) }
        addPadBtn("⌨️ Done", highlighted = true) { showSubPanel(SubPanel.NONE) }

        subPanelContainer.addView(grid)
    }

    // ==================== SUB-PANEL 6: FANCY AESTHETIC ENGLISH FONTS ====================

    private fun buildFancyFontPanel(t: KeyboardTheme) {
        val header = makePanelHeader("𝒜 Aesthetic English Fonts (Bio/Caption)", t)
        subPanelContainer.addView(header)

        val grid = GridLayout(this).apply {
            columnCount = 2
            setPadding(dp(10f), dp(6f), dp(10f), dp(10f))
        }

        val current = FancyFontStyle.fromId(prefs.fancyFontId)
        for (style in FancyFontStyle.entries) {
            val active = style == current
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(dp(10f), dp(10f), dp(10f), dp(10f))
                background = GradientDrawable().apply {
                    setColor(if (active) t.specialKeyBg else t.keyBg)
                    cornerRadius = dp(12f).toFloat()
                    setStroke(dp(if (active) 2f else 1f), if (active) t.accentBg else t.keyBorder)
                }
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(4f), dp(4f), dp(4f), dp(4f))
                }
                setOnClickListener {
                    playFeedback(isSpecial = true)
                    prefs.fancyFontId = style.id
                    if (style != FancyFontStyle.NORMAL) {
                        activeLang = "en"
                        prefs.activeLang = "en"
                    }
                    applyThemeAndLayout()
                    showSubPanel(SubPanel.NONE)
                }
            }
            card.addView(
                TextView(this).apply {
                    text = FancyTextEngine.stylize("Neko Cute", style)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                    setTextColor(if (active) t.accentBg else t.keyText)
                    gravity = Gravity.CENTER
                }
            )
            card.addView(
                TextView(this).apply {
                    text = "${style.label}${if (active) " ✓" else ""}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                    setTextColor(t.hintText)
                    setPadding(0, dp(2f), 0, 0)
                }
            )
            grid.addView(card)
        }

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(grid)
            }
        )
    }

    // ==================== SUB-PANEL 7: QUICK MINI CALCULATOR ====================

    private fun buildCalculatorPanel(t: KeyboardTheme) {
        val header = makePanelHeader("🧮 Calculator", t)
        val insertResBtn = makeChipButton("✨ Insert: $calcPreview", t.accentBg, t.accentText) {
            playFeedback(isSpecial = false)
            mascotView?.pulseHappy()
            val out = if (calcPreview != "Error") calcPreview else calcExpression
            if (out.isNotEmpty()) currentInputConnection?.commitText(out, 1)
            showSubPanel(SubPanel.NONE)
        }
        val insertEqBtn = makeChipButton("📄 Eq", t.specialKeyBg, t.specialKeyText) {
            playFeedback(isSpecial = false)
            val res = if (calcPreview != "Error") calcPreview else ""
            if (calcExpression.isNotEmpty() && res.isNotEmpty()) {
                currentInputConnection?.commitText("$calcExpression = $res", 1)
                showSubPanel(SubPanel.NONE)
            }
        }
        val toSellerBtn = makeChipButton("🛍️ → Inv", t.keyBg, t.keyText) {
            val num = calcPreview.replace(",", "").toDoubleOrNull()?.toLong()
            if (num != null && num > 0L) {
                sellerCalcUnit = num
                sellerTab = 1
                sellerInlineStripMode = false
                showSubPanel(SubPanel.SELLER)
            }
        }
        header.addView(insertEqBtn)
        header.addView(toSellerBtn)
        header.addView(insertResBtn)
        subPanelContainer.addView(header)

        // Display bar (updates in-place with zero lag!)
        val display = TextView(this).apply {
            text = if (calcExpression.isEmpty()) "0" else "$calcExpression  =  $calcPreview"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
            setTextColor(t.keyText)
            paint.isFakeBoldText = true
            gravity = Gravity.END or Gravity.CENTER_VERTICAL
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.START
            setPadding(dp(12f), dp(8f), dp(12f), dp(8f))
            background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(44f),
            ).apply {
                setMargins(dp(10f), dp(2f), dp(10f), dp(6f))
            }
        }
        subPanelContainer.addView(display)

        fun refreshCalcDisplayInPlace() {
            display.text = if (calcExpression.isEmpty()) "0" else "$calcExpression  =  $calcPreview"
            insertResBtn.text = "✨ Insert: $calcPreview"
        }

        val grid = GridLayout(this).apply {
            columnCount = 4
            setPadding(dp(10f), 0, dp(10f), dp(8f))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }

        val keys = listOf(
            "C", "CE", "⌫", "÷",
            "7", "8", "9", "×",
            "4", "5", "6", "-",
            "1", "2", "3", "+",
            "00", "0", "000", "=",
            "%", "(", ")", ".",
        )
        for (k in keys) {
            val isOp = k in setOf("÷", "×", "-", "+", "C", "CE", "⌫", "%", "(", ")", "=")
            val isDel = k == "⌫"
            val btn = TextView(this).apply {
                text = if (isDel) "⌫ Del" else k
                setTextSize(TypedValue.COMPLEX_UNIT_SP, if (isDel || k == "000") 13.5f else 16f)
                setTextColor(
                    when {
                        k == "=" -> t.accentText
                        isOp -> t.specialKeyText
                        else -> t.keyText
                    }
                )
                paint.isFakeBoldText = true
                gravity = Gravity.CENTER
                background = pillDrawable(
                    when {
                        k == "=" -> t.accentBg
                        isOp -> t.specialKeyBg
                        else -> t.keyBg
                    },
                    dp(10f).toFloat(),
                    t.keyBorder,
                )
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = dp(34f)
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(3f), dp(2.5f), dp(3f), dp(2.5f))
                }
                setOnClickListener {
                    playFeedback(isSpecial = isOp)
                    when (k) {
                        "C" -> {
                            calcExpression = ""
                            calcPreview = "0"
                        }
                        "CE" -> {
                            calcExpression = calcExpression.replace(Regex("[0-9.]+$"), "")
                            calcPreview = NekoKeyboardExtras.evaluateCalcSafe(calcExpression)
                        }
                        "⌫" -> {
                            if (calcExpression.isNotEmpty()) calcExpression = calcExpression.dropLast(1)
                            calcPreview = NekoKeyboardExtras.evaluateCalcSafe(calcExpression)
                        }
                        "=" -> {
                            val res = NekoKeyboardExtras.evaluateCalcSafe(calcExpression)
                            if (res != "Error" && calcExpression.isNotEmpty()) {
                                calcExpression = res.replace(",", "")
                                calcPreview = res
                            }
                        }
                        else -> {
                            calcExpression += k
                            calcPreview = NekoKeyboardExtras.evaluateCalcSafe(calcExpression)
                        }
                    }
                    refreshCalcDisplayInPlace()
                }
            }
            grid.addView(btn)
        }
        subPanelContainer.addView(grid)
    }

    private fun evaluateCalc(expr: String): String {
        val clean = expr.replace('×', '*').replace('÷', '/').trim()
        if (clean.isEmpty()) return "0"
        return try {
            val nums = ArrayList<Double>()
            val ops = ArrayList<Char>()
            var i = 0
            while (i < clean.length) {
                val ch = clean[i]
                if (ch.isDigit() || ch == '.' || (ch == '-' && (i == 0 || clean[i - 1] in "+-*/"))) {
                    val start = i
                    if (ch == '-') i++
                    while (i < clean.length && (clean[i].isDigit() || clean[i] == '.')) i++
                    nums.add(clean.substring(start, i).toDouble())
                } else if (ch in "+-*/") {
                    ops.add(ch)
                    i++
                } else {
                    i++
                }
            }
            if (nums.isEmpty()) return "0"
            while (ops.size >= nums.size && ops.isNotEmpty()) ops.removeAt(ops.lastIndex)

            // Pass 1: * and /
            var idx = 0
            while (idx < ops.size) {
                val op = ops[idx]
                if (op == '*' || op == '/') {
                    val a = nums[idx]
                    val b = nums[idx + 1]
                    if (op == '/' && abs(b) < 1e-12) return "Error"
                    nums[idx] = if (op == '*') a * b else a / b
                    nums.removeAt(idx + 1)
                    ops.removeAt(idx)
                } else {
                    idx++
                }
            }
            // Pass 2: + and -
            var acc = nums[0]
            for (k in ops.indices) {
                acc = if (ops[k] == '+') acc + nums[k + 1] else acc - nums[k + 1]
            }
            val rounded = acc.toLong()
            if (abs(acc - rounded.toDouble()) < 1e-9) {
                rounded.toString()
            } else {
                String.format(java.util.Locale.US, "%.4f", acc).trimEnd('0').trimEnd('.')
            }
        } catch (_: Exception) {
            "0"
        }
    }

    // ==================== SUB-PANEL 8: CLIPBOARD + ZAWGYI→UNICODE + SNIPPETS ====================

    private fun buildClipboardPanel(t: KeyboardTheme) {
        syncPrimaryClipNow()
        val header = makePanelHeader("📋 Clipboard · Auto-Sync ✓", t)
        header.addView(
            makeChipButton(if (clipMultiSelectMode) "✓ Multi" else "☑️ Multi", if (clipMultiSelectMode) t.accentBg else t.keyBg, if (clipMultiSelectMode) t.accentText else t.keyText) {
                clipMultiSelectMode = !clipMultiSelectMode
                selectedClipsForBatch.clear()
                showSubPanel(SubPanel.CLIPBOARD)
            }
        )
        header.addView(
            makeChipButton("📋 Paste", t.accentBg, t.accentText) {
                playFeedback(isSpecial = false)
                pasteCurrentClipboard(convertZawgyi = false)
            }
        )
        header.addView(
            makeChipButton("✨ ZG→Uni", t.specialKeyBg, t.specialKeyText) {
                playFeedback(isSpecial = false)
                pasteCurrentClipboard(convertZawgyi = true)
            }
        )
        header.addView(
            makeChipButton("🗑", t.keyBg, t.keyText) {
                playFeedback(isSpecial = true)
                prefs.clearClipboardHistory()
                selectedClipsForBatch.clear()
                showSubPanel(SubPanel.CLIPBOARD)
            }
        )
        subPanelContainer.addView(header)

        // Filter tabs + Sync / TTL / Save Current
        val filterRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(10f), dp(2f), dp(10f), dp(4f))
        }
        for ((idx, lbl) in listOf(0 to "All", 1 to "📌 Pinned", 2 to "✨ Extracted Info")) {
            val active = clipFilterMode == idx
            filterRow.addView(
                makeChipButton(lbl, if (active) t.accentBg else t.keyBg, if (active) t.accentText else t.keyText) {
                    clipFilterMode = idx
                    showSubPanel(SubPanel.CLIPBOARD)
                }
            )
        }
        filterRow.addView(
            makeChipButton("🔄 Sync", t.specialKeyBg, t.specialKeyText) {
                syncPrimaryClipNow()
                showSubPanel(SubPanel.CLIPBOARD)
            }
        )
        val selOrCursor = currentInputConnection?.getSelectedText(0)?.toString()?.trim().orEmpty()
        if (selOrCursor.isNotEmpty()) {
            filterRow.addView(
                makeChipButton("+ Pin Selection", t.accentBg, t.accentText) {
                    prefs.pushClipboardItem(selOrCursor)
                    prefs.togglePinClipboardItem(selOrCursor)
                    showSubPanel(SubPanel.CLIPBOARD)
                }
            )
        }
        val ttlLabel = when (prefs.clipboardTtlMinutes) { 0 -> "Keep: ∞"; 60 -> "Keep: 1h"; else -> "Keep: 24h" }
        filterRow.addView(
            makeChipButton(ttlLabel, t.keyBg, t.hintText) {
                prefs.clipboardTtlMinutes = when (prefs.clipboardTtlMinutes) {
                    1440 -> 0
                    0 -> 60
                    else -> 1440
                }
                showSubPanel(SubPanel.CLIPBOARD)
            }
        )
        if (clipMultiSelectMode && selectedClipsForBatch.isNotEmpty()) {
            filterRow.addView(
                makeChipButton("Merge Paste (${selectedClipsForBatch.size})", t.accentBg, t.accentText) {
                    val joined = selectedClipsForBatch.joinToString("\n")
                    currentInputConnection?.commitText(joined, 1)
                    clipMultiSelectMode = false
                    selectedClipsForBatch.clear()
                    showSubPanel(SubPanel.NONE)
                }
            )
            filterRow.addView(
                makeChipButton("Del (${selectedClipsForBatch.size})", t.specialKeyBg, t.specialKeyText) {
                    prefs.removeClipboardItems(selectedClipsForBatch)
                    selectedClipsForBatch.clear()
                    showSubPanel(SubPanel.CLIPBOARD)
                }
            )
        }
        subPanelContainer.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(filterRow) })

        val list = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(10f))
        }

        val livePrimaryClip = try { clipboardManager?.primaryClip } catch (_: Exception) { null }
        val liveClip = livePrimaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(this)?.toString()?.trim().orEmpty()
        val liveImgUri = livePrimaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.uri

        // Image / Screenshot Clipboard Support (when primaryClip holds an image URI!)
        if (liveImgUri != null && livePrimaryClip.description?.hasMimeType("image/*") == true) {
            val imgCard = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
                background = pillDrawable(t.specialKeyBg, dp(12f).toFloat(), t.keyBorder)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(6f) }
            }
            imgCard.addView(
                ImageView(this).apply {
                    try { setImageURI(liveImgUri) } catch (_: Exception) { }
                    layoutParams = LinearLayout.LayoutParams(dp(44f), dp(44f)).apply { marginEnd = dp(8f) }
                }
            )
            imgCard.addView(
                TextView(this).apply {
                    text = "🖼️ Screenshot / Image in Clipboard"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(t.specialKeyText)
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                }
            )
            imgCard.addView(
                makeChipButton("📷 OCR", t.accentBg, t.accentText) {
                    val intent = Intent(this@NekoInputMethodService, NekoOcrScanActivity::class.java).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    startActivity(intent)
                    showSubPanel(SubPanel.NONE)
                }
            )
            list.addView(imgCard)
        }

        if (liveClip.isNotEmpty() && FancyTextEngine.looksLikeZawgyi(liveClip)) {
            val converted = FancyTextEngine.quickZawgyiToUnicode(liveClip)
            list.addView(makeSectionLabel("✨ Zawgyi Detected! Tap to Paste Clean Unicode:", t))
            list.addView(makeSnippetRow(converted, t) {
                playFeedback(isSpecial = false)
                currentInputConnection?.commitText(converted, 1)
                showSubPanel(SubPanel.NONE)
            })
        }

        val clips = LinkedHashSet<String>()
        val pinnedSet = prefs.getPinnedClipboardItems().toSet()
        clips.addAll(prefs.getPinnedClipboardItems())
        if (liveClip.isNotEmpty() && prefs.clipboardEnabled) clips.add(liveClip)
        clips.addAll(prefs.getClipboardHistory())

        if (clipFilterMode == 2) {
            val extracted = NekoKeyboardExtras.extractClipboardEntities(clips.joinToString("\n"))
            if (extracted.isEmpty()) {
                list.addView(makeSectionLabel("No Phone, Email, URL, Amount or OTP detected yet.", t))
            } else {
                list.addView(makeSectionLabel("✨ 1-Tap Extracted Info:", t))
                for (ent in extracted) {
                    list.addView(makeSnippetRow("${ent.label}", t) {
                        playFeedback(isSpecial = false)
                        currentInputConnection?.commitText(ent.value, 1)
                        showSubPanel(SubPanel.NONE)
                    })
                }
            }
        } else {
            val shown = if (clipFilterMode == 1) clips.filter { it in pinnedSet } else clips.toList()
            for (c in shown) {
                val isPinned = c in pinnedSet
                val isBatchSel = c in selectedClipsForBatch
                val row = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(dp(8f), dp(6f), dp(8f), dp(6f))
                    background = pillDrawable(if (isBatchSel) t.specialKeyBg else t.keyBg, dp(10f).toFloat(), t.keyBorder)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(4f) }
                }
                row.addView(
                    TextView(this).apply {
                        text = "${if (isPinned) "📌 " else ""}$c"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
                        setTextColor(t.keyText)
                        typeface = myanmarTypeface
                        maxLines = 2
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(4f) }
                        setOnClickListener {
                            playFeedback(isSpecial = false)
                            if (clipMultiSelectMode) {
                                if (isBatchSel) selectedClipsForBatch.remove(c) else selectedClipsForBatch.add(c)
                                showSubPanel(SubPanel.CLIPBOARD)
                            } else {
                                currentInputConnection?.commitText(c, 1)
                                showSubPanel(SubPanel.NONE)
                            }
                        }
                    }
                )
                row.addView(
                    makeChipButton("✏️", t.keyBg, t.keyText) {
                        editingClipSource = c
                        editingClipDraft = c
                        showSubPanel(SubPanel.CLIPBOARD)
                    }
                )
                row.addView(
                    makeChipButton(if (isPinned) "📍" else "📌", if (isPinned) t.accentBg else t.keyBg, if (isPinned) t.accentText else t.keyText) {
                        prefs.togglePinClipboardItem(c)
                        showSubPanel(SubPanel.CLIPBOARD)
                    }
                )
                row.addView(
                    makeChipButton("🗑", t.keyBg, t.hintText) {
                        prefs.removeClipboardItems(listOf(c))
                        showSubPanel(SubPanel.CLIPBOARD)
                    }
                )
                list.addView(row)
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

        subPanelContainer.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(list)
            }
        )
    }

    // Main-Keyboard Search Bar + Horizontal Matching Emoji Strip right above main keyboard keys!
    private fun buildMainKeyboardEmojiSearchStrip(t: KeyboardTheme) {
        contentWriterStripHost.removeAllViews()
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(4f), dp(8f), dp(3f))
        }
        topBar.addView(
            makeChipButton("← Grid", t.specialKeyBg, t.specialKeyText) {
                emojiKeyboardSearchMode = false
                showSubPanel(SubPanel.EMOJI)
            }
        )
        topBar.addView(
            TextView(this).apply {
                text = if (emojiSearchQuery.isEmpty()) "🔍 Type on main keys (heart, cat, doctor, ချစ်)…" else "🔍 \"$emojiSearchQuery\""
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(if (emojiSearchQuery.isEmpty()) t.hintText else t.accentBg)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(6f) }
            }
        )
        if (emojiSearchQuery.isNotEmpty()) {
            topBar.addView(
                makeChipButton("✕", t.keyBg, t.keyText) {
                    emojiSearchQuery = ""
                    buildMainKeyboardEmojiSearchStrip(t)
                }
            )
        }
        topBar.addView(
            makeChipButton("Done", t.accentBg, t.accentText) {
                emojiKeyboardSearchMode = false
                showSubPanel(SubPanel.NONE)
            }
        )
        contentWriterStripHost.addView(topBar)

        val rawMatches = KeyboardLayouts.searchEmojis(emojiSearchQuery.ifBlank { "smile" }, limit = 36)
        val matches = rawMatches.map { KeyboardLayouts.applyEmojiVariation(it, prefs.emojiSkinTone, prefs.emojiGender) }
        val stripRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(8f), dp(2f), dp(8f), dp(6f))
        }
        for (em in matches) {
            stripRow.addView(
                TextView(this).apply {
                    text = em
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 21f)
                    gravity = Gravity.CENTER
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    background = pillDrawable(t.keyBg, dp(9f).toFloat(), t.keyBorder)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(38f)).apply { marginEnd = dp(4f) }
                    setOnClickListener {
                        playFeedback(isSpecial = false)
                        prefs.pushRecentEmoji(em)
                        currentInputConnection?.commitText(em, 1)
                    }
                }
            )
        }
        contentWriterStripHost.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(stripRow) })
    }

    // Inline Clipboard Edit Bar using Neko's Main Keyboard
    private fun buildClipboardInlineEditStrip(t: KeyboardTheme) {
        contentWriterStripHost.removeAllViews()
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(5f), dp(8f), dp(5f))
        }
        row.addView(
            TextView(this).apply {
                text = "✏️ $editingClipDraft"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                maxLines = 2
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) }
            }
        )
        row.addView(
            makeChipButton("Save", t.accentBg, t.accentText) {
                val orig = editingClipSource
                if (orig != null) prefs.editClipboardHistoryItem(orig, editingClipDraft)
                editingClipSource = null
                showSubPanel(SubPanel.CLIPBOARD)
            }
        )
        row.addView(
            makeChipButton("Cancel", t.keyBg, t.keyText) {
                editingClipSource = null
                showSubPanel(SubPanel.CLIPBOARD)
            }
        )
        contentWriterStripHost.addView(row)
    }

    // Real-Time Live Translate Strip (Crash/Recursion-Safe + Main Keyboard Visible Below)
    private fun triggerLiveTranslateAndRebuild(t: KeyboardTheme) {
        liveTranslateRunnable?.let { mainHandler.removeCallbacks(it) }
        val querySnapshot = translateCustomQuery.ifBlank {
            currentInputConnection?.getSelectedText(0)?.toString()?.trim().orEmpty().ifEmpty {
                currentInputConnection?.getTextBeforeCursor(80, 0)?.toString()?.trim()?.substringAfterLast('\n').orEmpty()
            }
        }
        if (querySnapshot.isBlank()) {
            liveTranslatePending = false
            liveTranslateResult = ""
            liveTranslateIsOnline = false
            liveTranslateLastKey = ""
            buildLiveTranslateStrip(t)
            return
        }
        val reqKey = "$translateSourceCode|$translateTargetCode|$querySnapshot"
        if (reqKey == liveTranslateLastKey && liveTranslateResult.isNotBlank()) {
            liveTranslatePending = false
            buildLiveTranslateStrip(t)
            return
        }
        liveTranslatePending = true
        buildLiveTranslateStrip(t)

        val runnable = Runnable {
            val reqSrc = translateSourceCode
            val reqTgt = translateTargetCode
            liveTranslateLastKey = reqKey
            NekoKeyboardExtras.translateLiveAsync(
                querySnapshot,
                reqSrc,
                reqTgt,
                lexicalEngine.offlineDict,
            ) { translated, isOnline ->
                mainHandler.post {
                    if (activePanel == SubPanel.TRANSLATE && translateSourceCode == reqSrc && translateTargetCode == reqTgt) {
                        liveTranslatePending = false
                        liveTranslateResult = translated
                        liveTranslateIsOnline = isOnline
                        buildLiveTranslateStrip(currentTheme())
                    }
                }
            }
        }
        liveTranslateRunnable = runnable
        mainHandler.postDelayed(runnable, 260L)
    }

    private fun buildLiveTranslateStrip(t: KeyboardTheme) {
        contentWriterStripHost.removeAllViews()
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(8f), dp(5f), dp(8f), dp(5f))
        }
        // Row 1: Source Language -> Swap -> Target Language + Close
        val langRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val srcLabel = NekoKeyboardExtras.TRANSLATE_LANGS.firstOrNull { it.first == translateSourceCode }?.second ?: translateSourceCode
        val tgtLabel = NekoKeyboardExtras.TRANSLATE_LANGS.firstOrNull { it.first == translateTargetCode }?.second ?: translateTargetCode
        langRow.addView(
            makeChipButton("From: $srcLabel", t.specialKeyBg, t.specialKeyText) {
                val list = NekoKeyboardExtras.TRANSLATE_LANGS
                val cur = list.indexOfFirst { it.first == translateSourceCode }.coerceAtLeast(0)
                translateSourceCode = list[(cur + 1) % list.size].first
                liveTranslateLastKey = ""
                triggerLiveTranslateAndRebuild(t)
            }
        )
        langRow.addView(
            makeChipButton("⇄", t.keyBg, t.keyText) {
                val oldSrc = if (translateSourceCode == "auto") "en" else translateSourceCode
                translateSourceCode = translateTargetCode
                translateTargetCode = oldSrc
                liveTranslateLastKey = ""
                triggerLiveTranslateAndRebuild(t)
            }
        )
        langRow.addView(
            makeChipButton("To: $tgtLabel", t.accentBg, t.accentText) {
                val list = NekoKeyboardExtras.TRANSLATE_LANGS.filter { it.first != "auto" }
                val cur = list.indexOfFirst { it.first == translateTargetCode }.coerceAtLeast(0)
                translateTargetCode = list[(cur + 1) % list.size].first
                liveTranslateLastKey = ""
                triggerLiveTranslateAndRebuild(t)
            }
        )
        langRow.addView(
            makeChipButton("✕", t.keyBg, t.hintText) {
                liveTranslateRunnable?.let { mainHandler.removeCallbacks(it) }
                liveTranslatePending = false
                showSubPanel(SubPanel.NONE)
            }
        )
        wrap.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(langRow) })

        // Row 2: Live Query & Result Preview + Instant Insert (NO recursive calls here!)
        val activeSrc = translateCustomQuery.ifBlank {
            currentInputConnection?.getSelectedText(0)?.toString()?.trim().orEmpty().ifEmpty {
                currentInputConnection?.getTextBeforeCursor(80, 0)?.toString()?.trim()?.substringAfterLast('\n').orEmpty()
            }
        }
        val resRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(4f), 0, 0)
        }
        val statusTag = if (liveTranslateIsOnline) "🌐 Live" else "📦 Offline"
        val previewMsg = when {
            activeSrc.isBlank() -> "🌍 Type below to translate ($srcLabel → $tgtLabel)…"
            liveTranslatePending -> "⏳ Translating: \"$activeSrc\"…"
            liveTranslateResult.isNotBlank() -> "$statusTag: $activeSrc → $liveTranslateResult"
            else -> "⏳ Ready: \"$activeSrc\""
        }
        resRow.addView(
            TextView(this).apply {
                text = previewMsg
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
                setTextColor(if (!liveTranslatePending && liveTranslateResult.isNotBlank()) t.keyText else t.hintText)
                typeface = myanmarTypeface
                maxLines = 2
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) }
            }
        )
        if (translateCustomQuery.isNotEmpty()) {
            resRow.addView(
                makeChipButton("Clear", t.keyBg, t.keyText) {
                    translateCustomQuery = ""
                    liveTranslateResult = ""
                    liveTranslateLastKey = ""
                    liveTranslatePending = false
                    triggerLiveTranslateAndRebuild(t)
                }
            )
        }
        if (liveTranslateResult.isNotBlank() && !liveTranslatePending) {
            resRow.addView(
                makeChipButton("✨ Insert", t.accentBg, t.accentText) {
                    playFeedback(isSpecial = false)
                    currentInputConnection?.commitText(liveTranslateResult + " ", 1)
                    translateCustomQuery = ""
                    liveTranslateResult = ""
                    liveTranslateLastKey = ""
                    showSubPanel(SubPanel.NONE)
                    refreshSuggestions()
                }
            )
        }
        wrap.addView(resRow)
        contentWriterStripHost.addView(wrap)
    }

    // Live Roman Pāḷi Converter Strip above Roman Pāḷi Keyboard
    private fun buildLivePaliConverterStrip(t: KeyboardTheme) {
        contentWriterStripHost.removeAllViews()
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(8f), dp(5f), dp(8f), dp(5f))
        }
        val targetEnum = PaliUniversalEngine.PaliTargetScript.entries.getOrElse(activePaliTargetIdx) {
            PaliUniversalEngine.PaliTargetScript.MYANMAR
        }
        val scriptRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        PaliUniversalEngine.PaliTargetScript.entries.forEachIndexed { idx, opt ->
            val act = idx == activePaliTargetIdx
            scriptRow.addView(
                makeChipButton(opt.label, if (act) t.accentBg else t.keyBg, if (act) t.accentText else t.keyText) {
                    activePaliTargetIdx = idx
                    buildLivePaliConverterStrip(t)
                }
            )
        }
        scriptRow.addView(
            makeChipButton("⊞ Conjuncts", t.specialKeyBg, t.specialKeyText) {
                paliLiveTypeStrip = false
                showSubPanel(SubPanel.UNIVERSAL)
            }
        )
        scriptRow.addView(
            makeChipButton("✕", t.keyBg, t.hintText) {
                showSubPanel(SubPanel.NONE)
            }
        )
        wrap.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(scriptRow) })

        val converted = if (universalConverterInput.isNotEmpty()) {
            PaliUniversalEngine.convertPaliScript(universalConverterInput, targetEnum)
        } else ""

        val outRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(4f), 0, 0)
        }
        outRow.addView(
            TextView(this).apply {
                text = if (converted.isNotEmpty()) {
                    "☸️ $universalConverterInput → $converted"
                } else {
                    "☸️ Type Roman Pāḷi below (e.g. buddho, dhamma, nibbaana) → ${targetEnum.label}"
                }
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
                setTextColor(if (converted.isNotEmpty()) t.keyText else t.hintText)
                typeface = myanmarTypeface
                maxLines = 2
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) }
            }
        )
        if (universalConverterInput.isNotEmpty()) {
            outRow.addView(
                makeChipButton("Clear", t.keyBg, t.keyText) {
                    universalConverterInput = ""
                    buildLivePaliConverterStrip(t)
                }
            )
            outRow.addView(
                makeChipButton("✨ Insert", t.accentBg, t.accentText) {
                    playFeedback(isSpecial = false)
                    currentInputConnection?.commitText(converted + " ", 1)
                    universalConverterInput = ""
                    buildLivePaliConverterStrip(t)
                    refreshSuggestions()
                }
            )
        }
        wrap.addView(outRow)
        contentWriterStripHost.addView(wrap)
    }

    // Gboard-Style All Features Screen + 4 Toolbar Tier Presets + Customize Pins
    private fun buildAllToolsPanel(t: KeyboardTheme) {
        val header = makePanelHeader("⊞ All Tools (First 3 Pinned → Minimal Bar)", t)
        header.addView(
            makeChipButton(if (toolbarCustomizeMode) "✓ Done" else "🎛️ Customize", if (toolbarCustomizeMode) t.accentBg else t.specialKeyBg, if (toolbarCustomizeMode) t.accentText else t.specialKeyText) {
                toolbarCustomizeMode = !toolbarCustomizeMode
                showSubPanel(SubPanel.ALL_TOOLS)
            }
        )
        subPanelContainer.addView(header)

        // Toolbar Tier Selector Row (Simple · Student · Seller · Advanced)
        val tierRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(8f), dp(2f), dp(8f), dp(4f))
        }
        for (tier in ToolbarTierPreset.entries) {
            val active = prefs.toolbarTier == tier
            tierRow.addView(
                makeChipButton("${tier.labelEn} (${tier.labelMy})", if (active) t.accentBg else t.keyBg, if (active) t.accentText else t.keyText) {
                    prefs.applyToolbarTier(tier)
                    rebuildToolbar(t)
                    showSubPanel(SubPanel.ALL_TOOLS)
                }
            )
        }
        subPanelContainer.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(tierRow) })

        val pinnedTools = prefs.getCustomToolbarTools().toSet()
        val grid = GridLayout(this).apply {
            columnCount = if (isTabletScreen()) 5 else 4
            setPadding(dp(8f), dp(4f), dp(8f), dp(10f))
        }
        for (tool in NekoKeyboardExtras.ALL_TOOLS) {
            val pinned = tool.id in pinnedTools
            val tile = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(dp(4f), dp(7f), dp(4f), dp(7f))
                background = pillDrawable(if (pinned) t.specialKeyBg else t.keyBg, dp(10f).toFloat(), if (pinned) t.accentBg else t.keyBorder)
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(3f), dp(3f), dp(3f), dp(3f))
                }
                setOnClickListener {
                    playFeedback(isSpecial = true)
                    if (toolbarCustomizeMode) {
                        prefs.toggleCustomToolbarTool(tool.id)
                        rebuildToolbar(t)
                        showSubPanel(SubPanel.ALL_TOOLS)
                    } else {
                        when (tool.id) {
                            "emoji" -> showSubPanel(SubPanel.EMOJI)
                            "clipboard" -> showSubPanel(SubPanel.CLIPBOARD)
                            "translate" -> showSubPanel(SubPanel.TRANSLATE)
                            "ocr" -> showSubPanel(SubPanel.OCR)
                            "calc" -> showSubPanel(SubPanel.CALCULATOR)
                            "pali" -> { activeUniversalTab = 0; paliLiveTypeStrip = true; showSubPanel(SubPanel.UNIVERSAL) }
                            "grammar" -> showSubPanel(SubPanel.GRAMMAR)
                            "my_assist" -> showSubPanel(SubPanel.MY_WRITING_ASST)
                            "fancy" -> showSubPanel(SubPanel.FANCY_FONT)
                            "content_writer" -> showSubPanel(SubPanel.CONTENT_WRITER)
                            "seller" -> showSubPanel(SubPanel.SELLER)
                            "modes" -> showSubPanel(SubPanel.MODULAR_MODES)
                            "dict" -> showSubPanel(SubPanel.DICTIONARY)
                            "voice" -> showSubPanel(SubPanel.VOICE)
                            "themes" -> showSubPanel(SubPanel.THEMES)
                            "incognito" -> {
                                prefs.incognitoMode = !prefs.incognitoMode
                                applyThemeAndLayout()
                                refreshSuggestions()
                                showSubPanel(SubPanel.NONE)
                            }
                            "settings" -> {
                                startActivity(Intent(this@NekoInputMethodService, MainActivity::class.java).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) })
                                showSubPanel(SubPanel.NONE)
                            }
                            "copy" -> {
                                val ic = currentInputConnection
                                val txt = ic?.getSelectedText(0)?.toString().orEmpty().ifEmpty { ic?.getTextBeforeCursor(200, 0)?.toString().orEmpty() }
                                if (txt.isNotBlank()) {
                                    clipboardManager?.setPrimaryClip(android.content.ClipData.newPlainText("Neko", txt))
                                    prefs.pushClipboardItem(txt)
                                }
                                showSubPanel(SubPanel.NONE)
                            }
                            "paste" -> pasteCurrentClipboard(convertZawgyi = false)
                        }
                    }
                }
            }
            tile.addView(TextView(this).apply { text = tool.icon; setTextSize(TypedValue.COMPLEX_UNIT_SP, 19f); gravity = Gravity.CENTER })
            tile.addView(
                TextView(this).apply {
                    text = if (toolbarCustomizeMode && pinned) "✓ ${tool.labelEn}" else tool.labelEn
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                    setTextColor(t.keyText)
                    gravity = Gravity.CENTER
                    maxLines = 1
                }
            )
            grid.addView(tile)
        }
        subPanelContainer.addView(ScrollView(this).apply { layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f); addView(grid) })
    }

    // Built-In Keyboard Translate (Offline Ornagai Dict + Google Translate App Intent)
    private fun buildTranslatePanel(t: KeyboardTheme) {
        val header = makePanelHeader("🌍 Keyboard Translate", t)
        header.addView(
            makeChipButton(if (translateToMyanmar) "EN → မြန်မာ" else "မြန်မာ → EN", t.accentBg, t.accentText) {
                translateToMyanmar = !translateToMyanmar
                showSubPanel(SubPanel.TRANSLATE)
            }
        )
        subPanelContainer.addView(header)

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(10f))
        }
        val ic = currentInputConnection
        val activeSrc = translateCustomQuery.ifBlank {
            ic?.getSelectedText(0)?.toString()?.trim().orEmpty().ifEmpty {
                ic?.getTextBeforeCursor(60, 0)?.toString()?.trim()?.substringAfterLast('\n').orEmpty()
            }
        }
        body.addView(makeSectionLabel("Source Text: ${activeSrc.ifBlank { "(type or select text first)" }}", t))

        val quickRes = NekoKeyboardExtras.translateQuick(activeSrc, translateToMyanmar, lexicalEngine.offlineDict)
        if (quickRes.isNotEmpty()) {
            body.addView(makeSectionLabel("📦 Instant Offline Match:", t))
            body.addView(makeSnippetRow(quickRes, t) {
                currentInputConnection?.commitText(quickRes, 1)
                showSubPanel(SubPanel.NONE)
            })
        }

        body.addView(
            makeChipButton("🌐 Translate in Google Translate App", t.accentBg, t.accentText) {
                try {
                    val trIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_TEXT, activeSrc)
                        setPackage("com.google.android.apps.translate")
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    startActivity(trIntent)
                } catch (_: Exception) {
                    val chooser = Intent.createChooser(
                        Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, activeSrc) },
                        "Translate with…",
                    ).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }
                    try { startActivity(chooser) } catch (_: Exception) { }
                }
            }.apply { layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(38f)).apply { topMargin = dp(6f) } }
        )

        body.addView(makeSectionLabel("💬 Quick Chat Phrases (Tap to Insert):", t))
        for (phrase in listOf("Hello! How much is this?" to "မင်္ဂလာပါ ဈေးဘယ်လောက်လဲရှင့်", "Thank you very much!" to "ကျေးဇူးအများကြီးတင်ပါတယ် 🙏", "Available in stock" to "ပစ္စည်းလက်ကျန်ရှိပါတယ် ✓")) {
            val out = if (translateToMyanmar) phrase.second else phrase.first
            body.addView(makeSnippetRow("${phrase.first} ↔ ${phrase.second}", t) {
                currentInputConnection?.commitText(out, 1)
                showSubPanel(SubPanel.NONE)
            })
        }
        subPanelContainer.addView(ScrollView(this).apply { layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f); addView(body) })
    }

    // Built-In Scan Text (OCR Image / Camera / System Lens Bridge)
    private fun buildOcrPanel(t: KeyboardTheme) {
        val header = makePanelHeader("📷 Scan Text (OCR)", t)
        subPanelContainer.addView(header)
        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(8f), dp(10f), dp(10f))
        }
        body.addView(
            makeSectionLabel("Pick a photo/screenshot or capture via Camera, then send text straight to your keyboard cursor.", t)
        )
        body.addView(
            makeChipButton("📷 Open Camera / Gallery / Lens Scanner", t.accentBg, t.accentText) {
                val intent = Intent(this, NekoOcrScanActivity::class.java).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }
                startActivity(intent)
                showSubPanel(SubPanel.NONE)
            }.apply { layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(42f)).apply { topMargin = dp(6f); bottomMargin = dp(8f) } }
        )
        body.addView(
            makeChipButton("📋 Paste Text Scanned to Clipboard", t.specialKeyBg, t.specialKeyText) {
                pasteCurrentClipboard(convertZawgyi = false)
            }
        )
        subPanelContainer.addView(body)
    }

    // Saved Fancy Text Vault inside Keyboard (Save & Reuse stylized texts anytime!)
    private fun buildFancyVaultPanel(t: KeyboardTheme) {
        val header = makePanelHeader("💎 Fancy Text Vault", t)
        val activeFancy = FancyFontStyle.fromId(prefs.fancyFontId)
        if (activeFancy != FancyFontStyle.NORMAL) {
            header.addView(
                makeChipButton("✕ Off Fancy", t.accentBg, t.accentText) {
                    applyFancyStyleChoice(FancyFontStyle.NORMAL)
                    showSubPanel(SubPanel.FANCY_VAULT)
                }
            )
        }
        header.addView(
            makeChipButton("✨ Font Bar", t.specialKeyBg, t.specialKeyText) {
                showSubPanel(SubPanel.FANCY_FONT)
            }
        )
        subPanelContainer.addView(header)

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(4f), dp(10f), dp(10f))
        }
        val liveText = currentInputConnection?.getSelectedText(0)?.toString()?.trim().orEmpty()
            .ifEmpty { prefs.getClipboardHistory().firstOrNull().orEmpty() }
        if (liveText.isNotEmpty()) {
            val styled = FancyTextEngine.stylize(liveText.take(64), if (activeFancy == FancyFontStyle.NORMAL) FancyFontStyle.BOLD_SERIF else activeFancy)
            body.addView(
                makeChipButton("💾 Save Stylized: \"$styled\"", t.accentBg, t.accentText) {
                    prefs.addSavedFancyClip(styled)
                    showSubPanel(SubPanel.FANCY_VAULT)
                }
            )
        }
        body.addView(makeSectionLabel("💎 Saved Fancy Snippets (Tap to Insert):", t))
        for (item in prefs.getSavedFancyClips()) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(8f), dp(6f), dp(8f), dp(6f))
                background = pillDrawable(t.keyBg, dp(10f).toFloat(), t.keyBorder)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(4f) }
            }
            row.addView(
                TextView(this).apply {
                    text = item
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    setTextColor(t.keyText)
                    typeface = myanmarTypeface
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                    setOnClickListener {
                        currentInputConnection?.commitText(item, 1)
                        showSubPanel(SubPanel.NONE)
                    }
                }
            )
            row.addView(
                makeChipButton("🗑", t.specialKeyBg, t.specialKeyText) {
                    prefs.removeSavedFancyClip(item)
                    showSubPanel(SubPanel.FANCY_VAULT)
                }
            )
            body.addView(row)
        }
        subPanelContainer.addView(ScrollView(this).apply { layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f); addView(body) })
    }

    private fun makePanelHeader(title: String, t: KeyboardTheme): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(dp(10f), dp(6f), dp(10f), dp(4f))
        addView(
            makeChipButton("← ⌨️", t.specialKeyBg, t.specialKeyText) {
                playFeedback(isSpecial = true)
                showSubPanel(SubPanel.NONE)
            }
        )
        addView(
            TextView(this@NekoInputMethodService).apply {
                text = title
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
        )
    }

    private fun makeSectionLabel(text: String, t: KeyboardTheme): TextView = TextView(this).apply {
        this.text = text
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
        setTextColor(t.hintText)
        typeface = myanmarTypeface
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
        typeface = myanmarTypeface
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

    private fun pasteCurrentClipboard(convertZawgyi: Boolean) {
        val sysClip = try {
            clipboardManager?.primaryClip?.takeIf { it.itemCount > 0 }
                ?.getItemAt(0)?.coerceToText(this)?.toString().orEmpty()
        } catch (_: Exception) {
            ""
        }
        val raw = sysClip.ifBlank { prefs.getClipboardHistory().firstOrNull().orEmpty() }
        if (raw.isNotEmpty()) {
            val out = if (convertZawgyi) FancyTextEngine.quickZawgyiToUnicode(raw) else raw
            currentInputConnection?.commitText(out, 1)
            showSubPanel(SubPanel.NONE)
            refreshSuggestions()
        } else {
            // Final fallback: ask host EditText to run native Android Paste (works even if OEM blocks IME clip read!)
            val handled = currentInputConnection?.performContextMenuAction(android.R.id.paste) == true
            if (handled) showSubPanel(SubPanel.NONE)
        }
    }

    // ==================== 83,000+ WORD PREDICTIVE SUGGESTIONS ====================

    private fun refreshSuggestions(preserveCandidateNav: Boolean = false) {
        if (!::suggestionContainer.isInitialized) return
        val t = currentTheme()
        if (!preserveCandidateNav) {
            candidateNavIdx = -1
        }
        candidateNavActions.clear()
        suggestionContainer.removeAllViews()

        // Android 11+ Native Autofill & Google Password Manager Inline Suggestions!
        for (afView in inlineAutofillViews) {
            (afView.parent as? ViewGroup)?.removeView(afView)
            suggestionContainer.addView(
                afView,
                LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(30f)).apply {
                    marginEnd = dp(6f)
                },
            )
        }

        // Visual CLDR Pre-Base Composing Pill (◌ေ / ◌ြ waiting for consonant!)
        if (preBaseBuffer.isNotEmpty()) {
            suggestionContainer.addView(
                makeChipButton("${preBaseBuffer}◌", t.accentBg, t.accentText) {
                    currentInputConnection?.commitText(preBaseBuffer, 1)
                    preBaseBuffer = ""
                    refreshSuggestions()
                }
            )
        }

        // Always-Visible 1-Tap Fancy Exit Pill whenever Fancy Text is ON (zero accidental stuck Fancy!)
        val activeFancyBanner = FancyFontStyle.fromId(prefs.fancyFontId)
        if (activeFancyBanner != FancyFontStyle.NORMAL && !isPasswordField) {
            suggestionContainer.addView(
                makeChipButton("✨ ${activeFancyBanner.preview} ON · Tap→Normal", t.accentBg, t.accentText) {
                    playFeedback(isSpecial = true)
                    applyFancyStyleChoice(FancyFontStyle.NORMAL)
                    buildContentWriterStripUpdate(currentTheme())
                }
            )
        }

        if (isPasswordField || prefs.incognitoMode) {
            suggestionContainer.addView(
                TextView(this).apply {
                    text = if (isPasswordField) "🔒 Private password field · Learning paused" else "🕶️ Incognito Mode · Learning & Clipboard paused"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                    setTextColor(t.hintText)
                    setPadding(dp(6f), dp(4f), dp(6f), dp(4f))
                }
            )
            if (isPasswordField) return
        }

        val before = currentInputConnection?.getTextBeforeCursor(120, 0)?.toString().orEmpty()

        // Live Online Shop ;shortcut preview chips (e.g. ;mg -> မင်္ဂလာပါရှင့်။) + {date}/{time}
        if (!isPasswordField) {
            val scMatches = SellerAssistantEngine.suggestShortcuts(before, prefs, limit = 4)
            for (sc in scMatches) {
                val resolvedExpanded = NekoKeyboardExtras.expandDynamicVariables(sc.expanded, prefs.sellerShopName)
                suggestionContainer.addView(
                    makeChipButton(
                        "⚡ ${sc.shortcut} → ${resolvedExpanded.take(16)}",
                        t.accentBg,
                        t.accentText,
                    ) {
                        val ic = currentInputConnection ?: return@makeChipButton
                        playFeedback(isSpecial = false)
                        phoneticRawBuffer = ""
                        phoneticEditorLen = 0
                        ic.beginBatchEdit()
                        if (sc.replaceLen > 0) ic.deleteSurroundingText(sc.replaceLen, 0)
                        ic.commitText(resolvedExpanded + " ", 1)
                        ic.endBatchEdit()
                        refreshSuggestions()
                    }
                )
            }
            // Instant Extracted Clipboard OTP / Phone 1-tap suggestion when present!
            if (before.length <= 2) {
                val latestClip = prefs.getClipboardHistory().firstOrNull().orEmpty()
                val firstEnt = NekoKeyboardExtras.extractClipboardEntities(latestClip).firstOrNull()
                if (firstEnt != null && (firstEnt.kind == "otp" || firstEnt.kind == "phone")) {
                    suggestionContainer.addView(
                        makeChipButton("📋 ${firstEnt.label}", t.specialKeyBg, t.specialKeyText) {
                            currentInputConnection?.commitText(firstEnt.value, 1)
                            refreshSuggestions()
                        }
                    )
                }
            }
        }

        if (activeLang == "my" && prefs.myanmarLayout == MyanmarLayoutType.PHONETIC_MYANGLISH && layer == KeyboardLayer.LETTERS) {
            refreshPhoneticSuggestions(t, before)
            return
        }

        if (activeLang == "en") {
            val ctxHint = EnglishGrammarEngine.contextualGrammarHint(before)
            if (ctxHint != null) {
                suggestionContainer.addView(
                    TextView(this).apply {
                        text = "📘 ${ctxHint.badge}"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
                        setTextColor(t.accentText)
                        paint.isFakeBoldText = true
                        gravity = Gravity.CENTER
                        setPadding(dp(9f), dp(4f), dp(9f), dp(4f))
                        background = pillDrawable(t.accentBg, dp(99f).toFloat())
                        layoutParams = LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.WRAP_CONTENT,
                            dp(28f),
                        ).apply { marginEnd = dp(6f) }
                        setOnClickListener {
                            playFeedback(isSpecial = true)
                            toggleSubPanel(SubPanel.GRAMMAR)
                        }
                    }
                )
            }
        }

        val suggestions = lexicalEngine.suggest(activeLang, before, maxResults = 8, includePersonal = !prefs.incognitoMode && !isPasswordField)

        for ((idx, item) in suggestions.withIndex()) {
            val isNavSelected = idx == candidateNavIdx
            val isTop = idx == 0
            val isHighlight = isNavSelected || item.isGrammarFix || item.isAutoCorrect
            val action: () -> Unit = {
                playFeedback(isSpecial = false)
                mascotView?.pulseHappy()
                candidateNavIdx = -1
                applySuggestion(item)
            }
            candidateNavActions.add(action)
            val chip = TextView(this).apply {
                text = if (item.isAutoCorrect && !item.display.startsWith("✨")) {
                    "✨ ${item.display}"
                } else {
                    item.display
                }
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setTextColor(
                    when {
                        isHighlight -> t.accentText
                        isTop -> t.accentBg
                        else -> t.keyText
                    }
                )
                typeface = myanmarTypeface
                paint.isFakeBoldText = isTop || isHighlight
                gravity = Gravity.CENTER
                setPadding(dp(12f), dp(4f), dp(12f), dp(4f))
                background = pillDrawable(
                    when {
                        isHighlight -> t.accentBg
                        isTop -> t.specialKeyBg
                        else -> t.keyBg
                    },
                    dp(99f).toFloat(),
                    if (isNavSelected) t.accentText else if (isHighlight) null else t.keyBorder,
                )
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    dp(28f),
                ).apply { marginEnd = dp(6f) }
                setOnClickListener { action() }
            }
            suggestionContainer.addView(chip)
        }
    }

    private fun applySuggestion(item: SuggestionItem) {
        val ic = currentInputConnection ?: return
        val before = ic.getTextBeforeCursor(56, 0)?.toString().orEmpty()
        val isMy = activeLang == "my"

        // Learn personal bigram from preceding word (never in password fields or Incognito Mode!)
        if (!isPasswordField && !prefs.incognitoMode) {
            val prefixBeforeReplaced = if (item.replaceLength > 0 && before.length >= item.replaceLength) {
                before.dropLast(item.replaceLength)
            } else {
                before
            }
            val prevWord = if (isMy) {
                lexicalEngine.extractPreviousWord(prefixBeforeReplaced)
            } else {
                lexicalEngine.extractLastTwoEnglishWords(prefixBeforeReplaced).second
            }
            if (prevWord.isNotEmpty() && !item.commitText.contains(' ')) {
                prefs.recordPersonalBigram(prevWord, item.commitText)
            }
            if (!item.commitText.contains(' ')) {
                prefs.addPersonalWord(item.commitText)
            }
        }

        preBaseBuffer = ""
        ic.beginBatchEdit()
        if (item.replaceLength > 0) {
            ic.deleteSurroundingText(item.replaceLength, 0)
        }
        val fancy = if (!isMy && !isPasswordField) {
            FancyTextEngine.stylize(item.commitText, FancyFontStyle.fromId(prefs.fancyFontId))
        } else {
            item.commitText
        }
        val leadSpace = if (item.joinWithSpace && before.isNotEmpty() && !before.last().isWhitespace()) " " else ""
        val suffix = if (isMy) "" else " "
        ic.commitText(leadSpace + fancy + suffix, 1)
        ic.endBatchEdit()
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
                        vibrator.vibrate(VibrationEffect.createOneShot(if (isSpecial) 13L else 9L, 45))
                    } else {
                        @Suppress("DEPRECATION")
                        vibrator.vibrate(9L)
                    }
                }
            } catch (_: Exception) {
                // ignore
            }
        }
    }

    private fun isPhoneticMyanglishActive(): Boolean =
        activeLang == "my" &&
            layer == KeyboardLayer.LETTERS &&
            prefs.myanmarLayout == MyanmarLayoutType.PHONETIC_MYANGLISH &&
            !isPasswordField

    private fun refreshPhoneticSuggestions(t: KeyboardTheme, before: String) {
        val modeLabel = when (prefs.myanglishMode) {
            "live" -> "⚡ Live"
            "mixed" -> "🌐 Mixed"
            else -> "💬 Phonetic"
        }
        suggestionContainer.addView(
            makeChipButton(modeLabel, t.specialKeyBg, t.specialKeyText) {
                playFeedback(isSpecial = true)
                prefs.myanglishMode = when (prefs.myanglishMode) {
                    "myanglish" -> "live"
                    "live" -> "mixed"
                    else -> "myanglish"
                }
                if (phoneticRawBuffer.isNotEmpty()) {
                    val ic = currentInputConnection
                    val comp = myanglishEngine.compose(phoneticRawBuffer.trimEnd(), prefs.myanglishMode, before.dropLast(minOf(before.length, phoneticEditorLen)))
                    val preview = if (prefs.myanglishMode == "live" && comp.preview.isNotEmpty()) comp.preview else phoneticRawBuffer
                    ic?.setComposingText(preview, 1)
                    phoneticEditorLen = preview.length
                }
                refreshSuggestions()
            }
        )

        if (phoneticRawBuffer.isNotEmpty()) {
            val prevCtx = if (before.length >= phoneticEditorLen) before.dropLast(phoneticEditorLen) else ""
            val comp = myanglishEngine.compose(phoneticRawBuffer.trimEnd(), prefs.myanglishMode, prevCtx, limit = 8)

            for ((idx, cand) in comp.candidates.withIndex()) {
                val isNavSelected = idx == candidateNavIdx
                val isTop = idx == 0
                val isActive = isNavSelected || (candidateNavIdx < 0 && isTop)
                val action: () -> Unit = {
                    candidateNavIdx = -1
                    commitPhoneticCandidate(cand.text, isRawAscii = cand.source == "raw")
                }
                candidateNavActions.add(action)
                suggestionContainer.addView(
                    makeChipButton(
                        if (isTop) "✨ ${cand.text}" else cand.text,
                        if (isActive) t.accentBg else t.keyBg,
                        if (isActive) t.accentText else t.keyText,
                        action,
                    )
                )
            }
            val rawIdx = comp.candidates.size
            val rawAction: () -> Unit = {
                candidateNavIdx = -1
                commitPhoneticCandidate(phoneticRawBuffer.trimEnd(), isRawAscii = true)
            }
            candidateNavActions.add(rawAction)
            val isRawSelected = candidateNavIdx == rawIdx
            suggestionContainer.addView(
                makeChipButton(
                    "${phoneticRawBuffer.trimEnd()} (EN)",
                    if (isRawSelected) t.accentBg else t.keyBg,
                    if (isRawSelected) t.accentText else t.hintText,
                    rawAction,
                )
            )
            return
        }

        if (phoneticLastCommitText.isNotEmpty() && before.endsWith(phoneticLastCommitText) && phoneticLastCommitCands.size > 1) {
            for ((idx, cand) in phoneticLastCommitCands.take(6).withIndex()) {
                val isSelected = idx == candidateNavIdx || (candidateNavIdx < 0 && cand.text == phoneticLastCommitText)
                val action: () -> Unit = {
                    candidateNavIdx = -1
                    swapLastPhoneticCommit(cand.text)
                }
                candidateNavActions.add(action)
                suggestionContainer.addView(
                    makeChipButton(
                        cand.text,
                        if (isSelected) t.accentBg else t.keyBg,
                        if (isSelected) t.accentText else t.keyText,
                        action,
                    )
                )
            }
            return
        }

        suggestionContainer.addView(
            makeChipButton(
                if (prefs.myanglishClauseBuffer) "📝 Phrase ON" else "📝 Phrase OFF",
                if (prefs.myanglishClauseBuffer) t.accentBg else t.keyBg,
                if (prefs.myanglishClauseBuffer) t.accentText else t.keyText,
            ) {
                playFeedback(isSpecial = true)
                prefs.myanglishClauseBuffer = !prefs.myanglishClauseBuffer
                refreshSuggestions()
            }
        )
        suggestionContainer.addView(
            makeChipButton("✨ Bulk Convert", t.keyBg, t.accentBg) {
                bulkConvertBeforeCursor()
            }
        )
        suggestionContainer.addView(
            makeChipButton("📖 Guide", t.specialKeyBg, t.specialKeyText) {
                playFeedback(isSpecial = true)
                toggleSubPanel(SubPanel.GUIDE)
            }
        )
    }

    private fun commitPhoneticCandidate(text: String, isRawAscii: Boolean = false, trailingChar: String = "") {
        val ic = currentInputConnection ?: return
        playFeedback(isSpecial = false)
        mascotView?.pulseHappy()
        val rawClean = phoneticRawBuffer.trimEnd()
        val isAsciiOut = isRawAscii || (text.isNotEmpty() && text[0] in 'A'..'z')
        val sep = if (trailingChar.isEmpty() && (isAsciiOut || prefs.myanglishClauseBuffer)) " " else trailingChar
        ic.beginBatchEdit()
        ic.commitText(text + sep, 1)
        ic.endBatchEdit()

        if (!isAsciiOut && !isPasswordField && !prefs.incognitoMode && rawClean.isNotEmpty()) {
            myanglishEngine.learn(rawClean, text)
            val prevCtx = ic.getTextBeforeCursor(56, 0)?.toString().orEmpty()
            val comp = myanglishEngine.compose(rawClean, prefs.myanglishMode, prevCtx.dropLast(minOf(prevCtx.length, (text + sep).length)), limit = 6)
            phoneticLastCommitRaw = rawClean
            phoneticLastCommitText = text
            phoneticLastCommitCands = comp.candidates
        } else {
            phoneticLastCommitRaw = ""
            phoneticLastCommitText = ""
            phoneticLastCommitCands = emptyList()
        }
        phoneticRawBuffer = ""
        phoneticEditorLen = 0
        refreshSuggestions()
    }

    private fun swapLastPhoneticCommit(nextText: String) {
        val ic = currentInputConnection ?: return
        val before = ic.getTextBeforeCursor(64, 0)?.toString().orEmpty()
        if (phoneticLastCommitText.isEmpty() || !before.endsWith(phoneticLastCommitText)) return
        playFeedback(isSpecial = false)
        ic.beginBatchEdit()
        ic.deleteSurroundingText(phoneticLastCommitText.length, 0)
        ic.commitText(nextText, 1)
        ic.endBatchEdit()
        if (!isPasswordField && !prefs.incognitoMode && phoneticLastCommitRaw.isNotEmpty()) {
            myanglishEngine.learn(phoneticLastCommitRaw, nextText)
        }
        phoneticLastCommitText = nextText
        refreshSuggestions()
    }

    private fun bulkConvertBeforeCursor() {
        val ic = currentInputConnection ?: return
        val before = ic.getTextBeforeCursor(160, 0)?.toString().orEmpty()
        val m = Regex("[A-Za-z0-9\\s'’\\-.,!?]+$").find(before) ?: return
        val slice = m.value
        if (!Regex("[A-Za-z]{2,}").containsMatchIn(slice)) return
        val converted = myanglishEngine.convert(slice, prefs.myanglishMode)
        if (converted.isNotEmpty() && converted != slice) {
            playFeedback(isSpecial = false)
            ic.beginBatchEdit()
            ic.deleteSurroundingText(slice.length, 0)
            ic.commitText(converted, 1)
            ic.endBatchEdit()
            refreshSuggestions()
        }
    }

    private fun flushPendingPhoneticTop(trailingChar: String = "") {
        val ic = currentInputConnection ?: return
        if (!isPhoneticMyanglishActive() || phoneticRawBuffer.isEmpty()) return
        val before = ic.getTextBeforeCursor(64, 0)?.toString().orEmpty()
        val prevCtx = if (before.length >= phoneticEditorLen) before.dropLast(phoneticEditorLen) else ""
        val comp = myanglishEngine.compose(phoneticRawBuffer.trimEnd(), prefs.myanglishMode, prevCtx)
        val best = comp.candidates.firstOrNull()
        commitPhoneticCandidate(best?.text ?: phoneticRawBuffer.trimEnd(), isRawAscii = best?.source == "raw", trailingChar = trailingChar)
    }

    private fun toggleLanguage() {
        if (phoneticRawBuffer.isNotEmpty()) {
            currentInputConnection?.commitText(phoneticRawBuffer, 1)
        } else {
            currentInputConnection?.finishComposingText()
        }
        phoneticRawBuffer = ""
        phoneticEditorLen = 0
        phoneticLastCommitText = ""
        activeLang = if (activeLang == "my") "en" else "my"
        prefs.activeLang = activeLang
        layer = KeyboardLayer.LETTERS
        shiftState = if (activeLang == "en" && prefs.autoCap && !isPasswordField && !activeAppProfile.isUriOrEmailField && shouldAutoCapitalize()) {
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
        val next = if (prefs.autoCap && !isPasswordField && !activeAppProfile.isUriOrEmailField && shouldAutoCapitalize()) ShiftState.ON else ShiftState.OFF
        if (next != shiftState) {
            shiftState = next
            keyboardView.setShiftState(shiftState)
        }
    }

    // ==================== NekoKeyboardView.Listener ====================

    override fun onKeyCommit(text: String, isSpecial: Boolean) {
        val ic = currentInputConnection
        playFeedback(isSpecial)
        mascotView?.pulseHappy()

        // Main-Keyboard Search Capture for Emoji Picker
        if (activePanel == SubPanel.EMOJI && emojiKeyboardSearchMode) {
            emojiSearchQuery = (emojiSearchQuery + text).take(48)
            buildMainKeyboardEmojiSearchStrip(currentTheme())
            return
        }
        // Main-Keyboard Edit Capture for Clipboard Manager
        if (activePanel == SubPanel.CLIPBOARD && editingClipSource != null) {
            editingClipDraft += text
            buildClipboardInlineEditStrip(currentTheme())
            return
        }
        // Live Translate Capture
        if (activePanel == SubPanel.TRANSLATE) {
            translateCustomQuery = (translateCustomQuery + text).take(200)
            triggerLiveTranslateAndRebuild(currentTheme())
            return
        }
        // Live Roman Pāḷi Converter Capture
        if (activePanel == SubPanel.UNIVERSAL && activeUniversalTab == 0 && paliLiveTypeStrip) {
            val nextRaw = universalConverterInput + text
            universalConverterInput = if (prefs.velthuisPali) {
                PaliUniversalEngine.applyVelthuisConversion(nextRaw)
            } else {
                nextRaw
            }
            buildLivePaliConverterStrip(currentTheme())
            return
        }
        if (ic == null) return

        if (activeLang == "my" && layer == KeyboardLayer.LETTERS) {
            if (prefs.myanmarLayout == MyanmarLayoutType.PHONETIC_MYANGLISH && !isPasswordField) {
                val beforePre = ic.getTextBeforeCursor(32, 0)?.toString().orEmpty()
                val isSellerShortcutTyping =
                    phoneticRawBuffer.isEmpty() &&
                        (text == ";" || (Regex(";[a-zA-Z0-9_]*$").containsMatchIn(beforePre) && text.length == 1 && (text[0].isLetterOrDigit() || text == "_")))
                val isContinue =
                    !isSellerShortcutTyping &&
                        ((text.length == 1 && (text[0] in 'a'..'z' || text[0] in 'A'..'Z' || text == "'" || text == "’" || text == "-")) ||
                            (phoneticRawBuffer.isNotEmpty() && (text == "1" || text == "2" || text == "3")))
                if (isContinue) {
                    val before = ic.getTextBeforeCursor(64, 0)?.toString().orEmpty()
                    val prevCtx = if (before.length >= phoneticEditorLen) before.dropLast(phoneticEditorLen) else ""
                    phoneticRawBuffer += text
                    val comp = myanglishEngine.compose(phoneticRawBuffer.trimEnd(), prefs.myanglishMode, prevCtx)
                    val preview = if (prefs.myanglishMode == "live" && comp.preview.isNotEmpty()) comp.preview else phoneticRawBuffer
                    ic.setComposingText(preview, 1)
                    phoneticEditorLen = preview.length
                    phoneticLastCommitText = ""
                } else {
                    if (phoneticRawBuffer.isNotEmpty()) {
                        flushPendingPhoneticTop(trailingChar = text)
                    } else {
                        phoneticLastCommitText = ""
                        ic.commitText(text, 1)
                    }
                }
            } else if (prefs.myanmarLayout == MyanmarLayoutType.ROMAN_PALI) {
                if (prefs.velthuisPali && !isPasswordField) {
                    val before = ic.getTextBeforeCursor(4, 0)?.toString().orEmpty()
                    val combined = before + text
                    val converted = PaliUniversalEngine.applyVelthuisConversion(combined)
                    if (converted != combined && before.isNotEmpty()) {
                        // Replace just the trailing Velthuis sequence cleanly
                        val commonPrefix = before.commonPrefixWith(converted).length
                        val delLen = before.length - commonPrefix
                        val commitTail = converted.substring(commonPrefix)
                        ic.beginBatchEdit()
                        if (delLen > 0) ic.deleteSurroundingText(delLen, 0)
                        ic.commitText(commitTail, 1)
                        ic.endBatchEdit()
                    } else {
                        ic.commitText(text, 1)
                    }
                } else {
                    ic.commitText(text, 1)
                }
            } else {
                val before = ic.getTextBeforeCursor(14, 0)?.toString().orEmpty()
                val effMode = when {
                    prefs.myanmarLayout == MyanmarLayoutType.ZAWGYI_FEEL -> MyanmarInputMode.VISUAL_CLDR
                    !prefs.myanmarSmartReorder -> MyanmarInputMode.STRICT_LOGICAL
                    else -> prefs.myanmarInputMode
                }
                val edit = MyanmarReorderEngine.computeEditWithMode(before, preBaseBuffer, text, effMode)
                preBaseBuffer = edit.nextPreBase
                if (!edit.keepBufferedOnly) {
                    ic.beginBatchEdit()
                    if (edit.deleteBeforeCursor > 0) {
                        ic.deleteSurroundingText(edit.deleteBeforeCursor, 0)
                    }
                    if (edit.textToCommit.isNotEmpty()) {
                        ic.commitText(edit.textToCommit, 1)
                    }
                    ic.endBatchEdit()
                }
            }
        } else {
            val out = if (activeLang == "en" && layer == KeyboardLayer.LETTERS && !isPasswordField) {
                FancyTextEngine.stylize(text, FancyFontStyle.fromId(prefs.fancyFontId))
            } else {
                text
            }
            ic.commitText(out, 1)
        }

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
                    ShiftState.ON -> if (now - lastShiftTapMs < 360L) {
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
                if (activePanel == SubPanel.EMOJI && emojiKeyboardSearchMode) {
                    emojiSearchQuery += " "
                    buildMainKeyboardEmojiSearchStrip(currentTheme())
                    return
                }
                if (activePanel == SubPanel.CLIPBOARD && editingClipSource != null) {
                    editingClipDraft += " "
                    buildClipboardInlineEditStrip(currentTheme())
                    return
                }
                if (activePanel == SubPanel.TRANSLATE) {
                    translateCustomQuery += " "
                    triggerLiveTranslateAndRebuild(currentTheme())
                    return
                }
                if (activePanel == SubPanel.UNIVERSAL && activeUniversalTab == 0 && paliLiveTypeStrip) {
                    universalConverterInput += " "
                    buildLivePaliConverterStrip(currentTheme())
                    return
                }
                if (preBaseBuffer.isNotEmpty() && ic != null) {
                    ic.commitText(preBaseBuffer, 1)
                    preBaseBuffer = ""
                }
                if (ic != null && !isPasswordField) {
                    val beforeSc = ic.getTextBeforeCursor(40, 0)?.toString().orEmpty()
                    val scHit = SellerAssistantEngine.matchShortcutAtEnd(beforeSc, prefs)
                    if (scHit != null) {
                        phoneticRawBuffer = ""
                        phoneticEditorLen = 0
                        val resolved = NekoKeyboardExtras.expandDynamicVariables(scHit.expanded, prefs.sellerShopName)
                        ic.beginBatchEdit()
                        ic.deleteSurroundingText(scHit.replaceLen, 0)
                        ic.commitText(resolved + " ", 1)
                        ic.endBatchEdit()
                        refreshSuggestions()
                        return
                    }
                }
                if (ic != null && isPhoneticMyanglishActive() && phoneticRawBuffer.isNotEmpty()) {
                    if (prefs.myanglishClauseBuffer && !phoneticRawBuffer.endsWith(" ") && phoneticRawBuffer.length < 48) {
                        val before = ic.getTextBeforeCursor(64, 0)?.toString().orEmpty()
                        val prevCtx = if (before.length >= phoneticEditorLen) before.dropLast(phoneticEditorLen) else ""
                        phoneticRawBuffer += " "
                        val comp = myanglishEngine.compose(phoneticRawBuffer.trimEnd(), prefs.myanglishMode, prevCtx)
                        val preview = if (prefs.myanglishMode == "live" && comp.preview.isNotEmpty()) comp.preview else phoneticRawBuffer
                        ic.setComposingText(preview, 1)
                        phoneticEditorLen = preview.length
                        refreshSuggestions()
                    } else {
                        flushPendingPhoneticTop()
                    }
                } else if (ic != null) {
                    phoneticLastCommitText = ""
                    val before = ic.getTextBeforeCursor(40, 0)?.toString().orEmpty()
                    val isMy = activeLang == "my"
                    val tok = lexicalEngine.extractCurrentToken(before, isMy)
                    if (!isPasswordField && !prefs.incognitoMode && tok.length >= 2) {
                        prefs.addPersonalWord(tok)
                        val prevBefore = before.dropLast(tok.length)
                        val prevW = if (isMy) {
                            lexicalEngine.extractPreviousWord(prevBefore)
                        } else {
                            lexicalEngine.extractLastTwoEnglishWords(prevBefore).second
                        }
                        if (prevW.isNotEmpty()) prefs.recordPersonalBigram(prevW, tok)
                    }
                    val now = System.currentTimeMillis()
                    if (prefs.speakTypedWords && !isPasswordField && tok.length >= 2) {
                        voiceEngine.speak(tok, prefs.ttsSpeechRate)
                    }
                    val disableAutoText = isPasswordField || activeAppProfile.isUriOrEmailField
                    val topAutoFix = if (prefs.autoCorrect && !disableAutoText && tok.length >= 2) {
                        lexicalEngine.suggest(activeLang, before, maxResults = 1)
                            .firstOrNull()
                            ?.takeIf { (it.isAutoCorrect || it.isGrammarFix) && it.replaceLength > 0 && it.replaceLength <= before.length }
                    } else {
                        null
                    }
                    if (!isMy && prefs.autoCap && !disableAutoText && tok == "i" &&
                        (before.length == 1 || before[before.length - 2].isWhitespace())
                    ) {
                        // English grammar: standalone pronoun "i" -> "I "
                        ic.beginBatchEdit()
                        ic.deleteSurroundingText(1, 0)
                        ic.commitText("I ", 1)
                        ic.endBatchEdit()
                    } else if (!isMy && prefs.doubleSpacePeriod && !disableAutoText &&
                        now - lastSpaceTapMs < 340L && before.endsWith(" ") && before.length >= 2 &&
                        before[before.length - 2].isLetterOrDigit()
                    ) {
                        ic.beginBatchEdit()
                        ic.deleteSurroundingText(1, 0)
                        ic.commitText(". ", 1)
                        ic.endBatchEdit()
                    } else if (topAutoFix != null) {
                        val fixOut = if (!isMy) {
                            FancyTextEngine.stylize(topAutoFix.commitText, FancyFontStyle.fromId(prefs.fancyFontId))
                        } else {
                            topAutoFix.commitText
                        }
                        ic.beginBatchEdit()
                        ic.deleteSurroundingText(topAutoFix.replaceLength, 0)
                        ic.commitText("$fixOut ", 1)
                        ic.endBatchEdit()
                    } else {
                        if (isMy && prefs.myanmarLayout != MyanmarLayoutType.ROMAN_PALI) {
                            val endEdit = MyanmarReorderEngine.flushAtWordEnd(before, " ")
                            if (endEdit.deleteBeforeCursor > 0) {
                                ic.beginBatchEdit()
                                ic.deleteSurroundingText(endEdit.deleteBeforeCursor, 0)
                                ic.commitText(endEdit.textToCommit, 1)
                                ic.endBatchEdit()
                            } else {
                                ic.commitText(" ", 1)
                            }
                        } else {
                            ic.commitText(" ", 1)
                        }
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
                if (activePanel == SubPanel.EMOJI && emojiKeyboardSearchMode) {
                    emojiKeyboardSearchMode = false
                    showSubPanel(SubPanel.NONE)
                    return
                }
                if (activePanel == SubPanel.CLIPBOARD && editingClipSource != null) {
                    val orig = editingClipSource
                    if (orig != null) prefs.editClipboardHistoryItem(orig, editingClipDraft)
                    editingClipSource = null
                    showSubPanel(SubPanel.CLIPBOARD)
                    return
                }
                if (activePanel == SubPanel.TRANSLATE) {
                    val commitOut = liveTranslateResult.ifBlank { translateCustomQuery }
                    if (commitOut.isNotBlank()) {
                        ic?.commitText(commitOut + " ", 1)
                    }
                    translateCustomQuery = ""
                    liveTranslateResult = ""
                    showSubPanel(SubPanel.NONE)
                    refreshSuggestions()
                    return
                }
                if (activePanel == SubPanel.UNIVERSAL && activeUniversalTab == 0 && paliLiveTypeStrip) {
                    if (universalConverterInput.isNotBlank()) {
                        val targetEnum = PaliUniversalEngine.PaliTargetScript.entries.getOrElse(activePaliTargetIdx) {
                            PaliUniversalEngine.PaliTargetScript.MYANMAR
                        }
                        val out = PaliUniversalEngine.convertPaliScript(universalConverterInput, targetEnum)
                        ic?.commitText(out + " ", 1)
                        universalConverterInput = ""
                        buildLivePaliConverterStrip(currentTheme())
                        refreshSuggestions()
                    } else {
                        showSubPanel(SubPanel.NONE)
                    }
                    return
                }
                mascotView?.pulseHappy()
                if (preBaseBuffer.isNotEmpty() && ic != null) {
                    ic.commitText(preBaseBuffer, 1)
                    preBaseBuffer = ""
                }
                if (ic != null) {
                    flushPendingPhoneticTop()
                    if (activeLang == "my" && !isPhoneticMyanglishActive() && prefs.myanmarLayout != MyanmarLayoutType.ROMAN_PALI) {
                        val before = ic.getTextBeforeCursor(20, 0)?.toString().orEmpty()
                        val endEdit = MyanmarReorderEngine.flushAtWordEnd(before, "")
                        if (endEdit.deleteBeforeCursor > 0) {
                            ic.beginBatchEdit()
                            ic.deleteSurroundingText(endEdit.deleteBeforeCursor, 0)
                            if (endEdit.textToCommit.isNotEmpty()) ic.commitText(endEdit.textToCommit, 1)
                            ic.endBatchEdit()
                        }
                    }
                }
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
                if (ic != null) flushPendingPhoneticTop()
                layer = KeyboardLayer.SYMBOLS
                shiftState = ShiftState.OFF
                applyThemeAndLayout()
            }

            KeyAction.MODE_SYMBOLS_EXTRA -> {
                if (ic != null) flushPendingPhoneticTop()
                layer = KeyboardLayer.SYMBOLS_EXTRA
                shiftState = ShiftState.OFF
                applyThemeAndLayout()
            }

            KeyAction.MODE_LETTERS -> {
                layer = KeyboardLayer.LETTERS
                shiftState = ShiftState.OFF
                applyThemeAndLayout()
            }

            KeyAction.EMOJI_PANEL -> toggleSubPanel(SubPanel.EMOJI)

            KeyAction.BACKSPACE, KeyAction.CHAR -> Unit
        }
    }

    override fun onBackspaceTick(fastBurst: Boolean) {
        val ic = currentInputConnection
        playFeedback(isSpecial = true)

        if (activePanel == SubPanel.EMOJI && emojiKeyboardSearchMode) {
            if (emojiSearchQuery.isNotEmpty()) {
                emojiSearchQuery = emojiSearchQuery.dropLast(1)
                buildMainKeyboardEmojiSearchStrip(currentTheme())
            }
            return
        }
        if (activePanel == SubPanel.CLIPBOARD && editingClipSource != null) {
            if (editingClipDraft.isNotEmpty()) {
                editingClipDraft = editingClipDraft.dropLast(1)
                buildClipboardInlineEditStrip(currentTheme())
            }
            return
        }
        if (activePanel == SubPanel.TRANSLATE) {
            if (translateCustomQuery.isNotEmpty()) {
                translateCustomQuery = translateCustomQuery.dropLast(1)
                triggerLiveTranslateAndRebuild(currentTheme())
            }
            return
        }
        if (activePanel == SubPanel.UNIVERSAL && activeUniversalTab == 0 && paliLiveTypeStrip) {
            if (universalConverterInput.isNotEmpty()) {
                universalConverterInput = universalConverterInput.dropLast(1)
                buildLivePaliConverterStrip(currentTheme())
            }
            return
        }
        if (preBaseBuffer.isNotEmpty()) {
            preBaseBuffer = preBaseBuffer.dropLast(1)
            refreshSuggestions()
            return
        }
        if (ic == null) return

        if (isPhoneticMyanglishActive() && phoneticRawBuffer.isNotEmpty() && !fastBurst) {
            phoneticRawBuffer = phoneticRawBuffer.dropLast(1)
            if (phoneticRawBuffer.isEmpty()) {
                ic.setComposingText("", 1)
                ic.finishComposingText()
                phoneticEditorLen = 0
            } else {
                val before = ic.getTextBeforeCursor(64, 0)?.toString().orEmpty()
                val prevCtx = if (before.length >= phoneticEditorLen) before.dropLast(phoneticEditorLen) else ""
                val comp = myanglishEngine.compose(phoneticRawBuffer.trimEnd(), prefs.myanglishMode, prevCtx)
                val preview = if (prefs.myanglishMode == "live" && comp.preview.isNotEmpty()) comp.preview else phoneticRawBuffer
                ic.setComposingText(preview, 1)
                phoneticEditorLen = preview.length
            }
            refreshSuggestions()
            return
        }
        if (phoneticRawBuffer.isNotEmpty()) {
            ic.finishComposingText()
            phoneticRawBuffer = ""
            phoneticEditorLen = 0
        }
        phoneticLastCommitText = ""

        val selected = ic.getSelectedText(0)
        if (!selected.isNullOrEmpty()) {
            ic.commitText("", 1)
            refreshSuggestions()
            return
        }

        val before = ic.getTextBeforeCursor(20, 0)?.toString().orEmpty()
        if (before.isEmpty()) return

        if (fastBurst) {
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
        val count = abs(delta).coerceAtMost(4)
        for (i in 0 until count) {
            ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, keyCode))
            ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_UP, keyCode))
        }
        refreshSuggestions()
    }

    override fun onSpaceLongPress() {
        playFeedback(isSpecial = true)
        mascotView?.pulseHappy()
        toggleSubPanel(SubPanel.SWITCHER)
    }

    override fun onSwitchLangLongPress() {
        playFeedback(isSpecial = true)
        mascotView?.pulseHappy()
        openSystemInputMethodPicker()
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

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (candidateNavActions.isNotEmpty()) {
            val count = candidateNavActions.size
            val phoneticComposing = isPhoneticMyanglishActive() && phoneticRawBuffer.isNotEmpty()
            when (keyCode) {
                KeyEvent.KEYCODE_DPAD_DOWN -> {
                    candidateNavIdx = if (candidateNavIdx < 0) 0 else (candidateNavIdx + 1) % count
                    playFeedback(isSpecial = true)
                    refreshSuggestions(preserveCandidateNav = true)
                    return true
                }
                KeyEvent.KEYCODE_DPAD_RIGHT -> {
                    if (candidateNavIdx >= 0 || phoneticComposing) {
                        candidateNavIdx = if (candidateNavIdx < 0) {
                            if (count > 1) 1 else 0
                        } else {
                            (candidateNavIdx + 1) % count
                        }
                        playFeedback(isSpecial = true)
                        refreshSuggestions(preserveCandidateNav = true)
                        return true
                    }
                }
                KeyEvent.KEYCODE_DPAD_LEFT -> {
                    if (candidateNavIdx >= 0 || phoneticComposing) {
                        candidateNavIdx = if (candidateNavIdx < 0) {
                            count - 1
                        } else {
                            (candidateNavIdx - 1 + count) % count
                        }
                        playFeedback(isSpecial = true)
                        refreshSuggestions(preserveCandidateNav = true)
                        return true
                    }
                }
                KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_ESCAPE -> {
                    if (candidateNavIdx >= 0) {
                        candidateNavIdx = -1
                        refreshSuggestions(preserveCandidateNav = true)
                        return true
                    }
                }
                KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_NUMPAD_ENTER, KeyEvent.KEYCODE_TAB, KeyEvent.KEYCODE_SPACE -> {
                    if (candidateNavIdx in candidateNavActions.indices && (keyCode != KeyEvent.KEYCODE_SPACE || phoneticComposing)) {
                        candidateNavActions[candidateNavIdx].invoke()
                        return true
                    }
                }
            }
        }
        // Physical / Desktop / USB / Bluetooth Hardware Key Mapping for Neko Flow Duo
        if (event != null &&
            prefs.myanmarLayout == MyanmarLayoutType.NEKO_FLOW_DUO &&
            (event.metaState and (KeyEvent.META_CTRL_ON or KeyEvent.META_ALT_ON or KeyEvent.META_META_ON)) == 0
        ) {
            val shifted = event.isShiftPressed
            if (activeLang == "my") {
                val flowMy = when (keyCode) {
                    KeyEvent.KEYCODE_Q -> if (shifted) "ဧ" else "အ"
                    KeyEvent.KEYCODE_W -> if (shifted) "ဠ" else "လ"
                    KeyEvent.KEYCODE_E -> if (shifted) "ဉ" else "ည"
                    KeyEvent.KEYCODE_R -> if (shifted) "ဃ" else "ခ"
                    KeyEvent.KEYCODE_T -> if (shifted) "ျ" else "ယ"
                    KeyEvent.KEYCODE_Y -> if (shifted) "ဗ" else "ဖ"
                    KeyEvent.KEYCODE_U -> if (shifted) "ဌ" else "ထ"
                    KeyEvent.KEYCODE_I -> if (shifted) "ဈ" else "ဆ"
                    KeyEvent.KEYCODE_O -> if (shifted) "ဨ" else "ဘ"
                    KeyEvent.KEYCODE_P -> if (shifted) "ွ" else "ဝ"
                    KeyEvent.KEYCODE_A -> if (shifted) "္က" else "က"
                    KeyEvent.KEYCODE_S -> if (shifted) "င်္" else "င"
                    KeyEvent.KEYCODE_D -> if (shifted) "ဿ" else "သ"
                    KeyEvent.KEYCODE_F -> if (shifted) "္ပ" else "ပ"
                    KeyEvent.KEYCODE_G -> if (shifted) "္စ" else "စ"
                    KeyEvent.KEYCODE_H -> if (shifted) "ြ" else "ရ"
                    KeyEvent.KEYCODE_J -> if (shifted) "ဏ" else "န"
                    KeyEvent.KEYCODE_K -> if (shifted) "ှ" else "မ"
                    KeyEvent.KEYCODE_L -> if (shifted) "ဋ" else "တ"
                    KeyEvent.KEYCODE_Z -> if (shifted) "ဓ" else "ဒ"
                    KeyEvent.KEYCODE_X -> if (shifted) "ှ" else "ဟ"
                    KeyEvent.KEYCODE_C -> if (shifted) "ဃ" else "ဂ"
                    KeyEvent.KEYCODE_V -> if (shifted) "ဘ" else "ဗ"
                    KeyEvent.KEYCODE_B -> if (shifted) "ဈ" else "ဇ"
                    KeyEvent.KEYCODE_N -> if (shifted) "ဋ" else "ဉ"
                    KeyEvent.KEYCODE_M -> if (shifted) "ဿ" else "ဏ"
                    // Physical Sign & Vowel Layer (; ' [ ] \ / , . - =)
                    KeyEvent.KEYCODE_SEMICOLON -> if (shifted) "ဲ" else "ေ"
                    KeyEvent.KEYCODE_APOSTROPHE -> if (shifted) "ါ" else "ာ"
                    KeyEvent.KEYCODE_LEFT_BRACKET -> if (shifted) "ီ" else "ိ"
                    KeyEvent.KEYCODE_RIGHT_BRACKET -> if (shifted) "ူ" else "ု"
                    KeyEvent.KEYCODE_BACKSLASH -> if (shifted) "္" else "်"
                    KeyEvent.KEYCODE_SLASH -> if (shifted) "ံ" else "း"
                    KeyEvent.KEYCODE_COMMA -> if (shifted) "၊" else "ျ"
                    KeyEvent.KEYCODE_PERIOD -> if (shifted) "။" else "ြ"
                    KeyEvent.KEYCODE_MINUS -> if (shifted) "့" else "ွ"
                    KeyEvent.KEYCODE_EQUALS -> if (shifted) "၌" else "ှ"
                    else -> null
                }
                if (flowMy != null) {
                    onKeyCommit(flowMy, isSpecial = false)
                    return true
                }
            } else if (prefs.nekoFlowEnglishEnabled && keyCode in KeyEvent.KEYCODE_A..KeyEvent.KEYCODE_Z) {
                val flowEn = when (keyCode) {
                    KeyEvent.KEYCODE_Q -> "l"
                    KeyEvent.KEYCODE_W -> "d"
                    KeyEvent.KEYCODE_E -> "c"
                    KeyEvent.KEYCODE_R -> "u"
                    KeyEvent.KEYCODE_T -> "m"
                    KeyEvent.KEYCODE_Y -> "f"
                    KeyEvent.KEYCODE_U -> "p"
                    KeyEvent.KEYCODE_I -> "g"
                    KeyEvent.KEYCODE_O -> "w"
                    KeyEvent.KEYCODE_P -> "y"
                    KeyEvent.KEYCODE_A -> "e"
                    KeyEvent.KEYCODE_S -> "a"
                    KeyEvent.KEYCODE_D -> "i"
                    KeyEvent.KEYCODE_F -> "s"
                    KeyEvent.KEYCODE_G -> "h"
                    KeyEvent.KEYCODE_H -> "r"
                    KeyEvent.KEYCODE_J -> "n"
                    KeyEvent.KEYCODE_K -> "o"
                    KeyEvent.KEYCODE_L -> "t"
                    KeyEvent.KEYCODE_Z -> "b"
                    KeyEvent.KEYCODE_X -> "v"
                    KeyEvent.KEYCODE_C -> "k"
                    KeyEvent.KEYCODE_V -> "x"
                    KeyEvent.KEYCODE_B -> "j"
                    KeyEvent.KEYCODE_N -> "q"
                    KeyEvent.KEYCODE_M -> "z"
                    else -> null
                }
                if (flowEn != null) {
                    val out = if (shifted) flowEn.uppercase() else flowEn
                    onKeyCommit(out, isSpecial = false)
                    return true
                }
            }
            if (keyCode == KeyEvent.KEYCODE_SPACE) {
                onActionKey(KeyAction.SPACE)
                return true
            }
            if (keyCode == KeyEvent.KEYCODE_DEL) {
                onBackspaceTick(fastBurst = false)
                return true
            }
        }
        // Route external / emulator / Bluetooth physical keyboard A-Z keys into Phonetic Myanglish when active
        if (event != null && isPhoneticMyanglishActive() &&
            (event.metaState and (KeyEvent.META_CTRL_ON or KeyEvent.META_ALT_ON or KeyEvent.META_META_ON)) == 0
        ) {
            if (keyCode in KeyEvent.KEYCODE_A..KeyEvent.KEYCODE_Z) {
                val u = event.unicodeChar
                val ch = if (u > 0) u.toChar().toString() else ('a' + (keyCode - KeyEvent.KEYCODE_A)).toString()
                onKeyCommit(ch, isSpecial = false)
                return true
            }
            if (keyCode == KeyEvent.KEYCODE_APOSTROPHE) {
                onKeyCommit("'", isSpecial = false)
                return true
            }
            if (keyCode == KeyEvent.KEYCODE_MINUS) {
                onKeyCommit("-", isSpecial = false)
                return true
            }
            if (keyCode == KeyEvent.KEYCODE_DEL && phoneticRawBuffer.isNotEmpty()) {
                onBackspaceTick(fastBurst = false)
                return true
            }
            if (keyCode == KeyEvent.KEYCODE_SPACE && phoneticRawBuffer.isNotEmpty()) {
                onActionKey(KeyAction.SPACE)
                return true
            }
            if ((keyCode == KeyEvent.KEYCODE_ENTER || keyCode == KeyEvent.KEYCODE_NUMPAD_ENTER) && phoneticRawBuffer.isNotEmpty()) {
                onActionKey(KeyAction.ENTER)
                return true
            }
        }
        return super.onKeyDown(keyCode, event)
    }
}
