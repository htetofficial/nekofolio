package com.nekofolio.keyboard.ui

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.RenderEffect
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.speech.RecognizerIntent
import android.text.Editable
import android.text.TextUtils
import android.text.TextWatcher
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.GridLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.SwitchCompat
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.graphics.ColorUtils
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.nekofolio.keyboard.R
import com.nekofolio.keyboard.engine.CuteSoundEngine
import com.nekofolio.keyboard.engine.MyanmarInputMode
import com.nekofolio.keyboard.engine.OfflineDictEntry
import com.nekofolio.keyboard.engine.OfflineDictionaryEngine
import com.nekofolio.keyboard.engine.PaliUniversalEngine
import com.nekofolio.keyboard.engine.SellerAssistantEngine
import com.nekofolio.keyboard.engine.SpeechAndVoiceEngine
import com.nekofolio.keyboard.engine.ToolbarTierPreset
import com.nekofolio.keyboard.model.KeyShape
import com.nekofolio.keyboard.model.KeyboardPrefs
import com.nekofolio.keyboard.model.KeyboardTheme
import com.nekofolio.keyboard.model.MyanmarLayoutType
import com.nekofolio.keyboard.model.NekoThemes
import com.nekofolio.keyboard.model.OneHandedMode
import com.nekofolio.keyboard.model.SoundStyle
import java.util.concurrent.Executors

/**
 * Apple Design + Liquid Glass + Material 3 Companion App for Neko Keyboard v1.3.1 🐱🎀
 * Features:
 * - Frosted translucent Liquid Glass surfaces with 1dp specular rims & ambient blurred radial glow orbs
 * - Apple iOS Inset Grouped settings rows with rounded-square icon badges & continuous sliders
 * - 100% Built-in Offline Ornagai EN→MY + Open English WordNet Dictionary + Roman Pāḷi Converter
 * - 8 Complete Myanmar & Pāḷi Layouts (Pāḷi Monastic, Roman Pāḷi IAST+Velthuis, Gboard, Smart, etc.)
 * - Elderly Large Keyboard Mode, Auto-Correct, Custom Key Remapper, 16 Themes & Quick Snippets!
 */
class MainActivity : AppCompatActivity() {

    private lateinit var prefs: KeyboardPrefs
    private lateinit var offlineDict: OfflineDictionaryEngine
    private lateinit var voiceEngine: SpeechAndVoiceEngine
    private val dictExecutor = Executors.newSingleThreadExecutor()
    private val soundEngine = CuteSoundEngine()
    private var myanmarTypeface: Typeface = Typeface.DEFAULT

    private lateinit var rootFrame: FrameLayout
    private lateinit var ambientBgView: AmbientLiquidBackgroundView
    private lateinit var scrollView: ScrollView
    private lateinit var rootContainer: LinearLayout
    private lateinit var bottomDockWrapper: FrameLayout

    private var activeTab: Int = 0
    private var designThemeFilter: String = "all"
    private var showHomeGuideDrawer: Boolean = false
    private var showHomeSellerDrawer: Boolean = false
    private var onboardingPage: Int = 0
    private var onboardingStepProfile: String = "everyday"
    private var onboardingStepLayout: MyanmarLayoutType = MyanmarLayoutType.GBOARD_STANDARD
    private var onboardingStepInputMode: MyanmarInputMode = MyanmarInputMode.HYBRID
    private var onboardingStepTier: ToolbarTierPreset = ToolbarTierPreset.SIMPLE
    private var onboardingStepTools: List<String> = ToolbarTierPreset.SIMPLE.defaultTools
    private var dictQuery: String = "happy"
    private var dictSearchInputRef: EditText? = null
    private var dictResults: List<OfflineDictEntry> = emptyList()
    private var dictLoadedCount: Int = 0
    private var dictResultsContainer: LinearLayout? = null
    private var dictFilterSource: String = "all" // all | ornagai | wordnet | pali | saved
    private var paliConverterExpanded: Boolean = false
    private var paliScratchInput: String = "Buddho dhammo saṅgho"
    private var paliTargetScript: PaliUniversalEngine.PaliTargetScript =
        PaliUniversalEngine.PaliTargetScript.MYANMAR

    private var insetTopPx: Int = 0
    private var insetBottomPx: Int = 0
    private var insetLeftPx: Int = 0
    private var insetRightPx: Int = 0

    private val density get() = resources.displayMetrics.density
    private fun dp(v: Float): Int = (v * density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        prefs = KeyboardPrefs(this)
        soundEngine.attachContext(this)
        SellerAssistantEngine.ensureLoaded(this)
        offlineDict = OfflineDictionaryEngine(this)
        voiceEngine = SpeechAndVoiceEngine(this).apply { ensureTtsInitialized() }
        myanmarTypeface = try {
            Typeface.createFromAsset(assets, "fonts/Pyidaungsu-Regular.ttf")
        } catch (_: Exception) {
            Typeface.DEFAULT
        }

        val initialTab = intent?.getIntExtra("open_tab", 0) ?: 0
        if (initialTab in 0..3) activeTab = initialTab

        rootFrame = FrameLayout(this)
        ambientBgView = AmbientLiquidBackgroundView().apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                setRenderEffect(RenderEffect.createBlurEffect(48f, 48f, Shader.TileMode.CLAMP))
            }
        }
        rootFrame.addView(ambientBgView)

        scrollView = ScrollView(this).apply {
            isFillViewport = true
            clipToPadding = false
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
        }
        rootContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(18f), dp(16f), dp(104f))
        }
        scrollView.addView(rootContainer)
        rootFrame.addView(scrollView)

        bottomDockWrapper = FrameLayout(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM,
            )
        }
        rootFrame.addView(bottomDockWrapper)
        setContentView(rootFrame)

        ViewCompat.setOnApplyWindowInsetsListener(rootFrame) { _, insets ->
            val sys = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            insetTopPx = sys.top
            insetLeftPx = sys.left
            insetRightPx = sys.right
            insetBottomPx = maxOf(sys.bottom, ime.bottom)
            applySafeInsets()
            insets
        }
        ViewCompat.requestApplyInsets(rootFrame)

        warmUpDictionaryAsync()
        renderAll()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val tab = intent.getIntExtra("open_tab", -1)
        if (tab in 0..3) {
            activeTab = tab
            renderAll()
        }
    }

    override fun onResume() {
        super.onResume()
        renderAll()
    }

    override fun onDestroy() {
        super.onDestroy()
        soundEngine.release()
        if (::voiceEngine.isInitialized) voiceEngine.shutdown()
        dictExecutor.shutdownNow()
    }

    @Suppress("DEPRECATION")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == 4099 && resultCode == RESULT_OK) {
            val spoken = data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                ?.firstOrNull()?.trim().orEmpty()
            if (spoken.isNotEmpty()) {
                val word = spoken.split(Regex("\\s+")).firstOrNull().orEmpty()
                if (word.isNotEmpty()) {
                    dictQuery = word
                    prefs.addRecentDictSearch(word)
                    dictSearchInputRef?.setText(word)
                    dictSearchInputRef?.setSelection(word.length)
                }
            }
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 401) {
            renderAll()
        }
    }

    private fun warmUpDictionaryAsync() {
        offlineDict.preloadAsync {
            dictLoadedCount = offlineDict.totalEntryCount
            if (dictQuery.isNotBlank()) {
                dictResults = offlineDict.search(dictQuery, 24)
            }
            runOnUiThread {
                if (activeTab == 1) renderAll()
            }
        }
    }

    private fun applySafeInsets() {
        rootContainer.setPadding(
            dp(16f) + insetLeftPx,
            dp(14f) + insetTopPx,
            dp(16f) + insetRightPx,
            dp(106f) + insetBottomPx,
        )
        bottomDockWrapper.setPadding(
            dp(16f) + insetLeftPx,
            0,
            dp(16f) + insetRightPx,
            dp(12f) + insetBottomPx,
        )
    }

    private fun isImeEnabled(): Boolean {
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager ?: return false
        return imm.enabledInputMethodList.any { it.packageName == packageName }
    }

    private fun isImeSelected(): Boolean {
        val current = Settings.Secure.getString(contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD).orEmpty()
        return current.startsWith("$packageName/")
    }

    private fun renderAll() {
        val t = NekoThemes.byId(prefs.themeId)
        val enabled = isImeEnabled()
        val selected = isImeSelected()

        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = !t.isDark
            isAppearanceLightNavigationBars = !t.isDark
        }
        applySafeInsets()
        ambientBgView.setTheme(t)

        rootContainer.removeAllViews()
        dictResultsContainer = null

        if (!prefs.onboardingCompleted) {
            bottomDockWrapper.visibility = View.GONE
            renderMinimalOnboardingFlow(t, enabled, selected)
            return
        }
        bottomDockWrapper.visibility = View.VISIBLE

        when (activeTab) {
            0 -> renderHomeTab(t, enabled, selected)
            1 -> renderDictionaryTab(t)
            2 -> renderLayoutsTab(t)
            3 -> renderDesignTab(t)
        }

        rootContainer.addView(
            TextView(this).apply {
                text = "🎀 Neko Keyboard v2.3.0 · Apple/Google Minimal Design\nNeko Flow Duo 🌊 · Water & Forest Themes 🌲 · ML Kit OCR 📷 · Auto-Sync Clipboard 📋"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                gravity = Gravity.CENTER
                setPadding(dp(8f), dp(10f), dp(8f), dp(4f))
            }
        )

        renderBottomGlassNavBar(t)
    }

    // ==================== FIRST-RUN 3-STEP GUIDED ONBOARDING & MODE PICKER ====================

    private fun renderMinimalOnboardingFlow(t: KeyboardTheme, enabled: Boolean, selected: Boolean) {
        val topRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(4f), dp(4f), dp(4f), dp(6f))
        }
        topRow.addView(
            TextView(this).apply {
                text = "🎀 Neko Keyboard"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
                setTextColor(t.keyText)
                paint.isFakeBoldText = true
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
        )
        topRow.addView(
            TextView(this).apply {
                text = "Step ${onboardingPage + 1} / 3"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.hintText)
                paint.isFakeBoldText = true
                setPadding(0, 0, dp(10f), 0)
            }
        )
        topRow.addView(
            TextView(this).apply {
                text = "Skip"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(t.accentBg)
                paint.isFakeBoldText = true
                setPadding(dp(12f), dp(6f), dp(12f), dp(6f))
                background = roundedBg(t.specialKeyBg, 99f)
                setOnClickListener {
                    soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                    prefs.onboardingCompleted = true
                    renderAll()
                }
            }
        )
        rootContainer.addView(topRow)

        // Clean Apple Step Indicator Bar
        val stepBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(4f), 0, dp(4f), dp(12f))
        }
        for (i in 0..2) {
            val doneOrActive = i <= onboardingPage
            stepBar.addView(
                View(this).apply {
                    background = roundedBg(if (doneOrActive) t.accentBg else ColorUtils.setAlphaComponent(t.keyBorder, 180), 99f)
                    layoutParams = LinearLayout.LayoutParams(0, dp(5f), 1f).apply {
                        if (i < 2) marginEnd = dp(6f)
                    }
                }
            )
        }
        rootContainer.addView(stepBar)

        fun finishOnboardingAndSave() {
            soundEngine.play(prefs.soundStyle, isSpecialKey = true)
            prefs.primaryUseProfile = onboardingStepProfile
            prefs.myanmarInputMode = onboardingStepInputMode
            prefs.myanmarLayout = onboardingStepLayout
            prefs.applyToolbarTier(onboardingStepTier)
            prefs.setCustomToolbarTools(onboardingStepTools)
            prefs.activeLang = "my"
            prefs.onboardingCompleted = true
            showHomeSellerDrawer = onboardingStepProfile == "seller"
            renderAll()
            Toast.makeText(this, "Setup Completed · Neko Keyboard Ready ✨", Toast.LENGTH_SHORT).show()
        }

        when (onboardingPage) {
            0 -> {
                val q1Card = makeGlassCard(t)
                q1Card.addView(makeAppleSectionHeader("🎯", "၁။ ဘာအဓိကသုံးမှာလဲ? (Main Purpose)", t))
                q1Card.addView(
                    TextView(this).apply {
                        text = "အသုံးများမည့် ပုံစံကိုရွေးပါ — Toolbar ခလုတ် ၄–၅ ခုနှင့် စာရိုက်အကူအညီများကို အလိုအလျောက် ရှင်းလင်းစွာ ပြင်ဆင်ပေးပါမည်။"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                        setTextColor(t.hintText)
                        typeface = myanmarTypeface
                        setPadding(0, 0, 0, dp(10f))
                    }
                )

                data class UseOpt(
                    val id: String,
                    val title: String,
                    val desc: String,
                    val tier: ToolbarTierPreset,
                    val layout: MyanmarLayoutType,
                    val tools: List<String>,
                    val iconsPreview: String,
                )
                val useOpts = listOf(
                    UseOpt("everyday", "💬 Everyday Chat", "သာမန်စာရိုက် · Emoji · Clipboard · Translate", ToolbarTierPreset.SIMPLE, MyanmarLayoutType.GBOARD_STANDARD, listOf("emoji", "clipboard", "translate"), "😊  📋  🌍"),
                    UseOpt("writer", "✍️ Content Writer", "Fancy Bold · Post Format · Hooks · Translate", ToolbarTierPreset.STUDENT, MyanmarLayoutType.GBOARD_STANDARD, listOf("content_writer", "fancy", "translate"), "✍️  ✨  🌍"),
                    UseOpt("seller", "🛍️ Online Seller", "Quick Replies · ;codes · Invoice Calculator", ToolbarTierPreset.SELLER, MyanmarLayoutType.GBOARD_STANDARD, listOf("seller", "clipboard", "calc"), "🛍️  📋  🧮"),
                    UseOpt("student", "🎓 Student & Study", "Live Translate · Harper Grammar · Dictionary", ToolbarTierPreset.STUDENT, MyanmarLayoutType.GBOARD_STANDARD, listOf("translate", "grammar", "dict"), "🌍  📘  📖"),
                    UseOpt("monastic", "☸️ Pāḷi & Monastic", "ပါဌ်ဆင့် · ကင်းစီး · Roman Pāḷi Typing", ToolbarTierPreset.STUDENT, MyanmarLayoutType.PALI_MONASTIC, listOf("pali", "dict", "translate"), "☸️  📖  🌍"),
                    UseOpt("developer", "💻 Developer & Pro", "Code Snippets · Calculator · Workspaces", ToolbarTierPreset.ADVANCED, MyanmarLayoutType.GBOARD_STANDARD, listOf("modes", "calc", "clipboard"), "🎯  🧮  📋"),
                )

                val grid = GridLayout(this).apply { columnCount = 2 }
                var selectedPreviewIcons = "😊  📋  🌍"
                for (opt in useOpts) {
                    val active = onboardingStepProfile == opt.id
                    if (active) selectedPreviewIcons = opt.iconsPreview
                    val tile = LinearLayout(this).apply {
                        orientation = LinearLayout.VERTICAL
                        setPadding(dp(11f), dp(11f), dp(11f), dp(11f))
                        background = roundedBg(
                            if (active) t.accentBg else innerFillColor(t),
                            16f,
                            if (active) t.accentBg else ColorUtils.setAlphaComponent(t.keyBorder, 190),
                        )
                        layoutParams = GridLayout.LayoutParams().apply {
                            width = 0
                            height = ViewGroup.LayoutParams.WRAP_CONTENT
                            columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                            setMargins(dp(4f), dp(4f), dp(4f), dp(4f))
                        }
                        setOnClickListener {
                            soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                            onboardingStepProfile = opt.id
                            onboardingStepTier = opt.tier
                            onboardingStepLayout = opt.layout
                            onboardingStepTools = opt.tools
                            renderAll()
                        }
                    }
                    tile.addView(
                        TextView(this).apply {
                            text = opt.title
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.6f)
                            setTextColor(if (active) t.accentText else t.keyText)
                            typeface = myanmarTypeface
                            paint.isFakeBoldText = true
                        }
                    )
                    tile.addView(
                        TextView(this).apply {
                            text = opt.desc
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.6f)
                            setTextColor(if (active) t.accentText else t.hintText)
                            typeface = myanmarTypeface
                            setPadding(0, dp(3f), 0, 0)
                        }
                    )
                    grid.addView(tile)
                }
                q1Card.addView(grid)

                // Visual 5-control minimal toolbar preview
                q1Card.addView(
                    TextView(this).apply {
                        text = "✨ Toolbar Preview:   [မြန်မာ]   ⊞   $selectedPreviewIcons"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                        setTextColor(t.keyText)
                        typeface = myanmarTypeface
                        gravity = Gravity.CENTER
                        setPadding(dp(12f), dp(9f), dp(12f), dp(9f))
                        background = innerGlassWellBg(t)
                        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                            topMargin = dp(10f)
                        }
                    }
                )

                q1Card.addView(
                    makeActionButton("Next: Choose Default Mode & Layout →", t.accentBg, t.accentText) {
                        soundEngine.play(prefs.soundStyle, isSpecialKey = true)
                        onboardingPage = 1
                        scrollView.scrollTo(0, 0)
                        renderAll()
                    }.apply {
                        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48f)).apply {
                            topMargin = dp(12f)
                        }
                    }
                )
                rootContainer.addView(q1Card)
            }

            1 -> {
                val q2Card = makeGlassCard(t)
                q2Card.addView(makeAppleSectionHeader("🎛️", "၂။ Default Mode, Layout & အရွယ်အစား", t))

                fun addChipSection(caption: String, subtitle: String, items: List<Triple<String, Boolean, () -> Unit>>) {
                    q2Card.addView(
                        TextView(this).apply {
                            text = caption
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                            setTextColor(t.keyText)
                            typeface = myanmarTypeface
                            paint.isFakeBoldText = true
                            setPadding(0, dp(8f), 0, dp(2f))
                        }
                    )
                    if (subtitle.isNotEmpty()) {
                        q2Card.addView(
                            TextView(this).apply {
                                text = subtitle
                                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.6f)
                                setTextColor(t.hintText)
                                typeface = myanmarTypeface
                                setPadding(0, 0, 0, dp(5f))
                            }
                        )
                    }
                    val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                    for ((lbl, sel, act) in items) {
                        row.addView(
                            TextView(this).apply {
                                text = lbl
                                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                                setTextColor(if (sel) t.accentText else t.keyText)
                                typeface = myanmarTypeface
                                paint.isFakeBoldText = sel
                                setPadding(dp(13f), dp(8f), dp(13f), dp(8f))
                                background = roundedBg(if (sel) t.accentBg else t.specialKeyBg, 99f)
                                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                                    marginEnd = dp(6f)
                                }
                                setOnClickListener {
                                    soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                                    act()
                                }
                            }
                        )
                    }
                    q2Card.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(row) })
                }

                addChipSection(
                    "Default Myanmar Typing Engine",
                    "မြန်မာစာ ◌ေ/◌ြ စာလုံးစီနည်း (Visual CLDR သို့ Hybrid အကြံပြုပါသည်)",
                    MyanmarInputMode.entries.map { m ->
                        Triple(m.labelMy, onboardingStepInputMode == m) {
                            onboardingStepInputMode = m
                            renderAll()
                        }
                    },
                )

                addChipSection(
                    "Default Myanmar / Pāḷi Layout",
                    "Gboard (အများသုံး) သို့ Myanglish (အင်္ဂလိပ်လိုရိုက် မြန်မာထွက်)",
                    listOf(
                        MyanmarLayoutType.GBOARD_STANDARD,
                        MyanmarLayoutType.NEKO_FLOW_DUO,
                        MyanmarLayoutType.BAGAN_SMART,
                        MyanmarLayoutType.PHONETIC_MYANGLISH,
                        MyanmarLayoutType.PALI_MONASTIC,
                        MyanmarLayoutType.ROMAN_PALI,
                    ).map { lay ->
                        Triple("${lay.emoji} ${lay.nameEn}", onboardingStepLayout == lay) {
                            onboardingStepLayout = lay
                            renderAll()
                        }
                    },
                )

                addChipSection(
                    "Toolbar Preset Mode (4–5 Clean Icons)",
                    "ပေါ်နေမည့် အဓိက Tool ခလုတ် အစုအဝေး",
                    ToolbarTierPreset.entries.map { tier ->
                        Triple("${tier.labelEn} (${tier.labelMy})", onboardingStepTier == tier) {
                            onboardingStepTier = tier
                            onboardingStepTools = tier.defaultTools
                            renderAll()
                        }
                    },
                )

                q2Card.addView(makeAppleDivider(t))
                q2Card.addView(
                    makeAppleSwitchRow("👵", "#F59E0B", "Large Keys · ခလုတ်ကြီးစနစ်", "ခလုတ်နှင့် စာလုံးများကို ပိုမိုကြီးမားရှင်းလင်းစွာ ပြပေးမည်", prefs.largeMode, t) {
                        prefs.largeMode = it
                    }
                )
                q2Card.addView(
                    makeAppleSwitchRow("🔊", "#10B981", "Typing Sound · နှိပ်သံဖွင့်မည်", "ခလုတ်နှိပ်တိုင်း ချိုသာသော Pop အသံလေး ထွက်မည်", prefs.soundStyle != SoundStyle.SILENT, t) { on ->
                        prefs.soundStyle = if (on) SoundStyle.SOFT_POP else SoundStyle.SILENT
                    }
                )

                val navRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(12f) }
                }
                navRow.addView(
                    makeActionButton("← Back", t.specialKeyBg, t.specialKeyText) {
                        onboardingPage = 0
                        scrollView.scrollTo(0, 0)
                        renderAll()
                    }.apply {
                        layoutParams = LinearLayout.LayoutParams(0, dp(46f), 0.9f).apply { marginEnd = dp(8f) }
                    }
                )
                navRow.addView(
                    makeActionButton("Next: Enable Keyboard →", t.accentBg, t.accentText) {
                        onboardingPage = 2
                        scrollView.scrollTo(0, 0)
                        renderAll()
                    }.apply {
                        layoutParams = LinearLayout.LayoutParams(0, dp(46f), 1.6f)
                    }
                )
                q2Card.addView(navRow)
                rootContainer.addView(q2Card)
            }

            else -> {
                rootContainer.addView(buildSetupCard(t, enabled, selected))
                rootContainer.addView(buildTestBoxCard(t))

                val readyCard = makeGlassCard(t)
                readyCard.addView(makeAppleSectionHeader("✨", "၃။ အသင့်ဖြစ်ပါပြီ (Quick Beginner Guide)", t))
                readyCard.addView(
                    TextView(this).apply {
                        text = "• 🌐 Language: [မြန်မာ] / [EN] ခလုတ်ကိုနှိပ်ပြီး ဘာသာပြောင်းပါ\n• ✨ Fancy Text: ⊞ → ✨ Fancy Text မှ 𝐁𝐨𝐥𝐝 ⇄ Normal ၁ ချက်နှိပ်ရုံဖြင့် ရောရိုက်နိုင်ပါသည်\n• 🌍 Live Translate: ⊞ → 🌍 Translate ဖြင့် တိုက်ရိုက်ဘာသာပြန်နိုင်ပါသည်"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                        setTextColor(t.keyText)
                        typeface = myanmarTypeface
                        setPadding(0, 0, 0, dp(10f))
                    }
                )
                val navRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                navRow.addView(
                    makeActionButton("← Back", t.specialKeyBg, t.specialKeyText) {
                        onboardingPage = 1
                        scrollView.scrollTo(0, 0)
                        renderAll()
                    }.apply {
                        layoutParams = LinearLayout.LayoutParams(0, dp(46f), 0.9f).apply { marginEnd = dp(8f) }
                    }
                )
                navRow.addView(
                    makeActionButton("✨ Start Using Neko", t.accentBg, t.accentText) {
                        finishOnboardingAndSave()
                    }.apply {
                        layoutParams = LinearLayout.LayoutParams(0, dp(46f), 1.6f)
                    }
                )
                readyCard.addView(navRow)
                rootContainer.addView(readyCard)
            }
        }
    }

    // ==================== TAB 0: MINIMALIST HOME (APPLE / GOOGLE CLARITY) ====================

    private fun renderHomeTab(t: KeyboardTheme, enabled: Boolean, selected: Boolean) {
        rootContainer.addView(buildHeroCard(t, enabled, selected))
        rootContainer.addView(buildSetupCard(t, enabled, selected))
        rootContainer.addView(buildTestBoxCard(t))
        rootContainer.addView(buildActiveProfileModeCard(t))
        rootContainer.addView(buildQuickSettingsGroupedCard(t))
        rootContainer.addView(buildCollapsibleExtrasCard(t))
    }

    private fun buildActiveProfileModeCard(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("🎛️", "Active Mode & Quick Switcher", t))

        val profLabel = when (prefs.primaryUseProfile) {
            "student" -> "🎓 Student"
            "seller" -> "🛍️ Online Shop"
            "writer" -> "✍️ Writer"
            "monastic" -> "☸️ Pāḷi Monastic"
            "developer" -> "💻 Developer"
            else -> "💬 Everyday Chat"
        }
        card.addView(
            TextView(this).apply {
                text = "Focus: $profLabel · Layout: ${prefs.myanmarLayout.nameEn} · Mode: ${prefs.myanmarInputMode.labelMy}"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(8f))
            }
        )

        val tierRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        for (tier in ToolbarTierPreset.entries) {
            val active = prefs.toolbarTier == tier
            tierRow.addView(
                TextView(this).apply {
                    text = "${tier.labelEn}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
                    setTextColor(if (active) t.accentText else t.keyText)
                    paint.isFakeBoldText = active
                    setPadding(dp(11f), dp(6f), dp(11f), dp(6f))
                    background = roundedBg(if (active) t.accentBg else t.specialKeyBg, 99f)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        marginEnd = dp(6f)
                    }
                    setOnClickListener {
                        soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                        prefs.applyToolbarTier(tier)
                        renderAll()
                    }
                }
            )
        }
        card.addView(HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(10f) }
            addView(tierRow)
        })

        val btnRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        btnRow.addView(
            makeActionButton("⌨️ Change Layout / Engine", t.specialKeyBg, t.specialKeyText) {
                activeTab = 2
                scrollView.scrollTo(0, 0)
                renderAll()
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(40f), 1.2f).apply { marginEnd = dp(8f) }
            }
        )
        btnRow.addView(
            makeActionButton("🪄 Re-run Setup", t.accentBg, t.accentText) {
                onboardingPage = 0
                onboardingStepProfile = prefs.primaryUseProfile
                onboardingStepLayout = prefs.myanmarLayout
                onboardingStepInputMode = prefs.myanmarInputMode
                onboardingStepTier = prefs.toolbarTier
                onboardingStepTools = prefs.getCustomToolbarTools()
                prefs.onboardingCompleted = false
                scrollView.scrollTo(0, 0)
                renderAll()
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(40f), 1f)
            }
        )
        card.addView(btnRow)
        return card
    }

    private fun buildCollapsibleExtrasCard(t: KeyboardTheme): View {
        val wrap = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("📘", "Quick Guides & Shop Profile (Expandable)", t))
        card.addView(
            TextView(this).apply {
                text = "Beginner များအတွက် စာရိုက်နည်းအကျဉ်းနှင့် Online Shop ဆိုင်ပိုင်ရှင် Settings များကို လိုအပ်မှ ဖွင့်ကြည့်နိုင်ပါသည်။"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(8f))
            }
        )
        val toggleRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        toggleRow.addView(
            makeActionButton(
                if (showHomeGuideDrawer) "▲ Hide Guide" else "📘 Typing Guide",
                if (showHomeGuideDrawer) t.accentBg else t.specialKeyBg,
                if (showHomeGuideDrawer) t.accentText else t.specialKeyText,
            ) {
                showHomeGuideDrawer = !showHomeGuideDrawer
                renderAll()
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(40f), 1f).apply { marginEnd = dp(8f) }
            }
        )
        toggleRow.addView(
            makeActionButton(
                if (showHomeSellerDrawer) "▲ Hide Shop" else "🛍️ Seller Shop",
                if (showHomeSellerDrawer) t.accentBg else t.specialKeyBg,
                if (showHomeSellerDrawer) t.accentText else t.specialKeyText,
            ) {
                showHomeSellerDrawer = !showHomeSellerDrawer
                renderAll()
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(40f), 1f)
            }
        )
        card.addView(toggleRow)
        wrap.addView(card)

        if (showHomeSellerDrawer) {
            wrap.addView(buildSellerProfileCard(t))
        }
        if (showHomeGuideDrawer) {
            wrap.addView(buildKeyboardGuideCard(t))
            wrap.addView(buildPhoneticGuideCard(t))
            wrap.addView(buildDeveloperNoticeCard(t))
        }
        return wrap
    }

    private fun buildHeroCard(t: KeyboardTheme, enabled: Boolean, selected: Boolean): View {
        val card = makeGlassCard(t)
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val iconImg = ImageView(this).apply {
            setImageResource(R.drawable.neko_hero_icon)
            scaleType = ImageView.ScaleType.CENTER_CROP
            clipToOutline = true
            background = GradientDrawable().apply {
                cornerRadius = dp(22f).toFloat()
                setColor(t.specialKeyBg)
                setStroke(dp(1f), ColorUtils.setAlphaComponent(Color.WHITE, if (t.isDark) 55 else 190))
            }
            elevation = dp(4f).toFloat()
            layoutParams = LinearLayout.LayoutParams(dp(72f), dp(72f)).apply {
                marginEnd = dp(14f)
            }
        }
        row.addView(iconImg)

        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        col.addView(
            TextView(this).apply {
                text = "Neko Keyboard ${t.emoji}🎀"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 21f)
                setTextColor(t.keyText)
                paint.isFakeBoldText = true
            }
        )
        col.addView(
            TextView(this).apply {
                text = "v2.3.0 · Neko Flow Duo 🌊 · Water & Forest 🎨 · ML Kit OCR 📷 · Clipboard 📋"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, dp(2f), 0, dp(7f))
            }
        )
        val statusText = when {
            selected -> "✨ Active & Ready · ${prefs.myanmarLayout.nameMy}"
            enabled -> "🌸 Enabled · Tap Step 2 Below"
            else -> "🎀 2 Quick Steps to Activate"
        }
        col.addView(
            TextView(this).apply {
                text = statusText
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
                setTextColor(if (selected) Color.WHITE else t.accentText)
                paint.isFakeBoldText = true
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
                setPadding(dp(11f), dp(5f), dp(11f), dp(5f))
                background = roundedBg(if (selected) Color.parseColor("#10B981") else t.accentBg, 99f)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            }
        )
        row.addView(col)
        card.addView(row)

        val statTint = ColorUtils.setAlphaComponent(t.specialKeyBg, if (t.isDark) 170 else 210)
        card.addView(
            TextView(this).apply {
                val dictLabel = if (dictLoadedCount > 0) "${dictLoadedCount}+ Dictionary" else "335k+ Offline Dict"
                text = "✨ Simple 4–5 Icon Toolbar · 102k Myanmar Context · $dictLabel"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.3f)
                setTextColor(t.specialKeyText)
                typeface = myanmarTypeface
                setPadding(dp(11f), dp(8f), dp(11f), dp(8f))
                background = roundedBg(statTint, 14f, ColorUtils.setAlphaComponent(Color.WHITE, if (t.isDark) 36 else 140))
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { topMargin = dp(12f) }
            }
        )
        return card
    }

    private fun buildPhoneticGuideCard(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("💬", "Phonetic (Myanglish) စာရိုက်နည်း ဇယားများ", t))
        card.addView(
            TextView(this).apply {
                text = "English QWERTY ဖြင့် မြန်မာအသံထွက်အတိုင်း ရိုက်ရုံဖြင့် မြန်မာစာ ပြောင်းပေးပါသည်။ Keyboard Toolbar ထဲက 「💬 Ph」 ကို ၁ ချက်နှိပ်ရုံဖြင့် ချက်ချင်းသုံးနိုင်ပါပြီ!"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(8f))
            }
        )

        val isPh = prefs.activeLang == "my" && prefs.myanmarLayout == MyanmarLayoutType.PHONETIC_MYANGLISH
        card.addView(
            makeActionButton(
                if (isPh) "✓ Myanglish Phonetic Active Now (💬 Ph)" else "💬 Turn On Phonetic (Myanglish) Now",
                t.accentBg,
                t.accentText,
            ) {
                soundEngine.play(prefs.soundStyle, isSpecialKey = true)
                prefs.myanmarLayout = MyanmarLayoutType.PHONETIC_MYANGLISH
                prefs.activeLang = "my"
                renderAll()
                Toast.makeText(this, "Myanglish Phonetic (💬 Ph) Activated ✓", Toast.LENGTH_SHORT).show()
            }.apply {
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    dp(42f),
                ).apply { bottomMargin = dp(10f) }
            }
        )

        fun renderCompactTable(caption: String, rows: List<List<String>>) {
            card.addView(
                TextView(this).apply {
                    text = caption
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(t.accentBg)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                    setPadding(0, dp(4f), 0, dp(4f))
                }
            )
            val box = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = innerGlassWellBg(t)
                setPadding(dp(8f), dp(6f), dp(8f), dp(6f))
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = dp(8f) }
            }
            for ((rIdx, cols) in rows.withIndex()) {
                val r = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    setPadding(dp(4f), dp(4f), dp(4f), dp(4f))
                    if (rIdx == 0) setBackgroundColor(t.specialKeyBg)
                }
                for (c in cols) {
                    r.addView(
                        TextView(this).apply {
                            text = c
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (rIdx == 0) 10.6f else 11.2f)
                            setTextColor(if (rIdx == 0) t.accentBg else t.keyText)
                            typeface = myanmarTypeface
                            paint.isFakeBoldText = rIdx == 0
                            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                        }
                    )
                }
                box.addView(r)
            }
            card.addView(box)
        }

        renderCompactTable(
            "၁။ ဗျည်းအစ ဇယား (Consonant Onsets)",
            listOf(
                listOf("Myanglish", "မြန်မာ", "Myanglish", "မြန်မာ"),
                listOf("k / kh / g", "က / ခ / ဂ", "t / ht / d", "တ / ထ / ဒ"),
                listOf("ng / ny / n", "င / ည / န", "p / ph / b", "ပ / ဖ / ဗ-ဘ"),
                listOf("s, c / hs / z", "စ / ဆ / ဇ", "y, r / l / w", "ယ-ရ / လ / ဝ"),
                listOf("th / h / a", "သ / ဟ / အ", "ky, ch / sh", "ကျ-ချ / ရှ"),
            )
        )
        renderCompactTable(
            "၂။ သရနှင့် အသတ် ဇယား (Vowels & Rhymes)",
            listOf(
                listOf("Ending", "Unicode", "Example", "Output"),
                listOf("-a / -ar, -aa", "အ / ာ-ါ", "mingalarpar", "မင်္ဂလာပါ"),
                listOf("-i, -ee / -u, -oo", "ိ-ီ / ု-ူ", "ma thi bu", "မသိဘူး"),
                listOf("-ay, -e / -ae", "ေ / ဲ-ယ်", "nay / chit tae", "နေ / ချစ်တယ်"),
                listOf("-aw / -o, -oe", "ော / ို-ိုး", "pyaw / min ko", "ပြော / မင်းကို"),
                listOf("-auk / -aung / -aing", "ောက် / ောင် / ိုင်", "kaung / naing", "ကောင်း / နိုင်"),
            )
        )
        renderCompactTable(
            "၃။ နေ့စဉ်သုံး ဝါကျ ဥပမာများ (Tap Keyboard to Practice)",
            listOf(
                listOf("Type in English QWERTY", "Myanmar Result"),
                listOf("mingalarpar", "မင်္ဂလာပါ"),
                listOf("naykaunglar", "နေကောင်းလား"),
                listOf("kyayzutinpar / kyayzu", "ကျေးဇူးတင်ပါတယ် / ကျေးဇူး"),
                listOf("chit tal / chit tae / chittal", "ချစ်တယ်"),
                listOf("nga ma thi bu / sa yay nay tal", "ငါမသိဘူး / စာရေးနေတယ်"),
                listOf("myanmar naing ngan / di mo ka ya si", "မြန်မာနိုင်ငံ / ဒီမိုကရေစီ"),
            )
        )
        return card
    }

    private fun buildSellerProfileCard(t: KeyboardTheme): View {
        SellerAssistantEngine.ensureLoaded(this)
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("🛍️", "Online Shop Seller Mode · ဆိုင်ပိုင်ရှင် Settings & Calc", t))
        card.addView(
            TextView(this).apply {
                text = "FB Shop / TikTok / Telegram / Viber ရောင်းချသူများအတွက် Keyboard ထဲရှိ 🛍️ ခလုတ် (သို့) ;mg + Space ရိုက်၍ 311+ Replies, Calculator, Order Form များကို Offline အသုံးပြုနိုင်ပါသည်။"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(8f))
            }
        )

        // Tone Selector
        val toneRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8f) }
        }
        val toneSpecs = listOf("female" to "👩 ရှင့်", "male" to "👨 ခင်ဗျာ", "neutral" to "⚪ Neutral")
        for ((idx, spec) in toneSpecs.withIndex()) {
            val active = prefs.sellerTone == spec.first
            toneRow.addView(
                makeActionButton(
                    spec.second,
                    if (active) t.accentBg else t.specialKeyBg,
                    if (active) t.accentText else t.specialKeyText,
                ) {
                    prefs.sellerTone = spec.first
                    Toast.makeText(this, "Seller Tone: ${spec.second}", Toast.LENGTH_SHORT).show()
                    renderAll()
                }.apply {
                    layoutParams = LinearLayout.LayoutParams(0, dp(36f), 1f).apply {
                        if (idx < toneSpecs.lastIndex) marginEnd = dp(6f)
                    }
                }
            )
        }
        card.addView(toneRow)

        // Shop Profile Inputs
        val shopInput = EditText(this).apply {
            hint = "Shop Name (ဆိုင်နာမည်)"
            setText(prefs.sellerShopName)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(t.keyText)
            setHintTextColor(t.hintText)
            typeface = myanmarTypeface
            isSingleLine = true
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            background = innerGlassWellBg(t)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(40f)).apply { bottomMargin = dp(6f) }
        }
        val payInput = EditText(this).apply {
            hint = "KPay / WavePay Account Line (ငွေလွှဲရန်)"
            setText(prefs.sellerPaymentAccounts)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(t.keyText)
            setHintTextColor(t.hintText)
            typeface = myanmarTypeface
            isSingleLine = true
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            background = innerGlassWellBg(t)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(40f)).apply { bottomMargin = dp(6f) }
        }
        val deliInput = EditText(this).apply {
            hint = "Default Delivery Fee (e.g. 2500)"
            setText(prefs.sellerDefaultDeliFee.toString())
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(t.keyText)
            setHintTextColor(t.hintText)
            isSingleLine = true
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            background = innerGlassWellBg(t)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(40f)).apply { bottomMargin = dp(8f) }
        }
        card.addView(shopInput)
        card.addView(payInput)
        card.addView(deliInput)

        val saveSampleInvoice = SellerAssistantEngine.calculateInvoice(
            unitPrice = 15000L,
            qty = 2,
            discountPct = 10,
            deliveryFee = prefs.sellerDefaultDeliFee,
            paidAmount = 0L,
            tone = prefs.sellerTone,
            shopName = prefs.sellerShopName,
            paymentAccounts = prefs.sellerPaymentAccounts,
        )

        card.addView(
            TextView(this).apply {
                text = "🧾 Sample Invoice Preview:\n${saveSampleInvoice.formattedText}"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
                background = innerGlassWellBg(t)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8f) }
            }
        )

        val actRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        actRow.addView(
            makeActionButton("✓ Save Shop Profile", t.accentBg, t.accentText) {
                prefs.sellerShopName = shopInput.text.toString().trim()
                prefs.sellerPaymentAccounts = payInput.text.toString().trim()
                prefs.sellerDefaultDeliFee = deliInput.text.toString().trim().toLongOrNull() ?: 2500L
                Toast.makeText(this, "Seller Shop Profile Saved 🛍️", Toast.LENGTH_SHORT).show()
                renderAll()
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(38f), 1.3f).apply { marginEnd = dp(8f) }
            }
        )
        actRow.addView(
            makeActionButton("📋 Copy Invoice", t.specialKeyBg, t.specialKeyText) {
                copyToClipboard(saveSampleInvoice.formattedText)
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(38f), 1f)
            }
        )
        card.addView(actRow)
        return card
    }

    private fun buildKeyboardGuideCard(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("📘", "Complete Keyboard Guide · အသုံးပြုနည်း အပြည့်အစုံ", t))
        card.addView(
            TextView(this).apply {
                text = """
                    1️⃣ Phonetic Myanglish (💬 MY·Ph): mingalarpar, naykaunglar, chit tal လို့ English လို ရိုက်ပြီး Space နှိပ်ရုံဖြင့် မြန်မာစာ ပြောင်းပေးသည်။ Bulk Convert ဖြင့် စာပိုဒ်လိုက် ပြောင်းနိုင်သည်။

                    2️⃣ UTN #11 Myanmar & ပါဌ်ဆင့် (◌္ / င်္): f (်) ကို ၂ ချက် ဆက်နှိပ်လျှင် ◌္ Stacking (မ+f+f+မ → မ္မ) ရပြီး င+f+f ဖြင့် င်္ ရသည်။ "မနြ်မာ → မြန်မာ" လို စာလုံးစီအမှားကို အလိုအလျောက် ပြင်ပေးသည်။

                    3️⃣ Arrow Keys ဖြင့် စာလုံးရွေးနည်း: Bluetooth/USB Hardware Keyboard တွင် ↓ သို့ → / ← နှိပ်၍ Suggestion Bar ထဲက စာလုံးရွေးပြီး Enter / Space ဖြင့် ရိုက်ထည့်နိုင်သည်။

                    4️⃣ Space & 🌐 ကြာကြာဖိ၍ ပြောင်းခြင်း: Space ကို ဖိထားလျှင် Neko Layout များပြောင်းနိုင်ပြီး 🌐 ကို ဖိထားလျှင် Gboard/Samsung စသော Android Keyboard များသို့ ပြောင်းနိုင်သည်။

                    5️⃣ Audio Engine Fixed (🔊): Android SoundPool WAV synthesizer (USAGE_MEDIA) ကြောင့် Sound ON ထားလျှင် တိကျချိုသာသော Typing Sound အမြဲထွက်သည်။

                    6️⃣ Neko Myanmar Standard: Developer များနှင့် Community အတွက် Open Specification + JS/Kotlin SDK ကို GitHub (htetofficial/nekofolio) တွင် ထုတ်ပေးထားသည်။
                """.trimIndent()
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(10f))
            }
        )
        val btnRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        btnRow.addView(
            makeActionButton("🔊 Test Key Sound", t.accentBg, t.accentText) {
                soundEngine.play(
                    if (prefs.soundStyle == SoundStyle.SILENT) SoundStyle.SOFT_POP else prefs.soundStyle,
                    isSpecialKey = true,
                )
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(40f), 1f).apply { marginEnd = dp(8f) }
            }
        )
        btnRow.addView(
            makeActionButton("🚀 Neko Myanmar Std", t.specialKeyBg, t.specialKeyText) {
                try {
                    startActivity(
                        Intent(
                            Intent.ACTION_VIEW,
                            Uri.parse("https://github.com/htetofficial/nekofolio/tree/main/neko-myanmar-standard"),
                        )
                    )
                } catch (_: Exception) {
                    copyToClipboard("https://github.com/htetofficial/nekofolio/tree/main/neko-myanmar-standard")
                }
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(40f), 1f)
            }
        )
        card.addView(btnRow)
        return card
    }

    private fun buildDeveloperNoticeCard(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("📢", "Developer Notice & Community", t))
        card.addView(
            TextView(this).apply {
                text = "Developer အနေဖြင့် ဆောင်းပါးရေးသားမှုများနှင့် ပညာရေးပြင်ဆင်မှုများကြောင့် feature အသစ်တိုးချဲ့ခြင်းကို ခဏယာယီရပ်နားထားမည်ဖြစ်ပါသည်။\n\nApp Community တည်ဆောက်ခြင်းနှင့် သုံးစွဲသူရှာဖွေခြင်းကို ဆက်လက်လုပ်ဆောင်နေပါမည်။ Error / Bug များတွေ့ရှိပါက Email သို့ ဆက်သွယ်ပြောကြားနိုင်ပါသည် (htethtet2025ideahub@gmail.com)။\n\nTemporary Notice: Feature updates are paused temporarily while focusing on writing & study preparations. Community building & bug support remain active."
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.6f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(10f))
            }
        )
        val btnRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        btnRow.addView(
            makeActionButton("✉️ Report Bug (Email)", t.accentBg, t.accentText) {
                try {
                    val intent = Intent(Intent.ACTION_SENDTO).apply {
                        data = Uri.parse("mailto:htethtet2025ideahub@gmail.com")
                        putExtra(Intent.EXTRA_SUBJECT, "Neko Keyboard Android v2.2.0 Feedback / Bug Report")
                    }
                    startActivity(intent)
                } catch (_: Exception) {
                    copyToClipboard("htethtet2025ideahub@gmail.com")
                }
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(40f), 1f).apply { marginEnd = dp(8f) }
            }
        )
        btnRow.addView(
            makeActionButton("🌐 Community & GitHub", t.specialKeyBg, t.specialKeyText) {
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://github.com/htetofficial/nekofolio")))
                } catch (_: Exception) {
                    copyToClipboard("https://github.com/htetofficial/nekofolio")
                }
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(40f), 1f)
            }
        )
        card.addView(btnRow)
        return card
    }

    private fun buildSetupCard(t: KeyboardTheme, enabled: Boolean, selected: Boolean): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("🪄", "Quick Setup · Keyboard ဖွင့်နည်း", t))
        card.addView(
            TextView(this).apply {
                text = "၂ မိနစ်အတွင်း စတင်နိုင်ရန် အောက်ပါ ခလုတ် ၂ ခုကို အစဉ်လိုက် နှိပ်ပါ။"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(12f))
            }
        )

        val btnRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val step1 = makeActionButton(
            label = if (enabled) "✓ 1. Enabled" else "1. Enable Keyboard",
            bg = if (enabled) t.specialKeyBg else t.accentBg,
            fg = if (enabled) t.specialKeyText else t.accentText,
        ) {
            soundEngine.play(prefs.soundStyle, isSpecialKey = true)
            startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(44f), 1f).apply { marginEnd = dp(8f) }
        }

        val step2 = makeActionButton(
            label = if (selected) "✓ 2. Active!" else "2. Switch to Neko",
            bg = if (selected) Color.parseColor("#10B981") else t.accentBg,
            fg = Color.WHITE,
        ) {
            soundEngine.play(prefs.soundStyle, isSpecialKey = true)
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            imm?.showInputMethodPicker()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(44f), 1f)
        }

        btnRow.addView(step1)
        btnRow.addView(step2)
        card.addView(btnRow)
        return card
    }

    private fun buildTestBoxCard(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("💬", "Try Neko Keyboard · စမ်းရိုက်ကြည့်ပါ", t))
        val edit = EditText(this).apply {
            hint = "စမ်းရိုက်ပါ → ပ+ါ+ေ+စ=ပါစေ · ☸ ပါဌ်ဆင့် · teh→the · Buddhaa→Buddhā"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.8f)
            setTextColor(t.keyText)
            setHintTextColor(t.hintText)
            typeface = myanmarTypeface
            minLines = 2
            gravity = Gravity.TOP or Gravity.START
            setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
            background = innerGlassWellBg(t)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            )
        }
        card.addView(edit)
        return card
    }

    private fun buildQuickSettingsGroupedCard(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("⚙️", "Smart Typing & Accessibility", t))

        card.addView(makeAppleSwitchRow("✨", "#EC4899", "Smart Autocorrect (Spacebar Fix)", "Space နှိပ်လိုက်သည်နှင့် English & မြန်မာစာလုံးပေါင်းမှားများကို အလိုအလျောက်ပြင်ပေးမည်", prefs.autoCorrect, t) {
            prefs.autoCorrect = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("👵", "#F59E0B", "Large & Clear Mode · ခလုတ်ကြီးစနစ်", "သက်ကြီးရွယ်အိုများနှင့် မျက်စိအားနည်းသူများအတွက် ခလုတ်နှင့်စာလုံး ကြီးကြီးပြမည်", prefs.largeMode, t) {
            prefs.largeMode = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("👁️", "#8B5CF6", "Show Long-Press Hints · ဖိနှိပ်အက္ခရာပြ", "ခလုတ်တိုင်း၏ ထောင့်တွင် ဖိနှိပ်ပါကပေါ်မည့် ပါဌ်ဆင့် / သင်္ကေတများကို အမြဲပြမည်", prefs.showLongPressHints, t) {
            prefs.showLongPressHints = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("🕉️", "#06B6D4", "Velthuis Roman Pāḷi Shortcuts", "Roman Pāḷi ရိုက်စဉ် aa→ā, \"n→ṅ, ~n→ñ, .t→ṭ အလိုအလျောက်ပြောင်းမည်", prefs.velthuisPali, t) {
            prefs.velthuisPali = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("✍️", "#10B981", "Myanmar Smart Reorder", "ပ+ါ+ေ+စ → ပါစေ · ေ+အ+ာ+င+် → အောင် စနစ်တကျစီပေးမည်", prefs.myanmarSmartReorder, t) {
            prefs.myanmarSmartReorder = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("🔢", "#3B82F6", "Number Row Always Visible", "အပေါ်ဆုံး ဂဏန်းတန်း (၁-၀ / 1-0 & @) အမြဲပြမည်", prefs.showNumberRow, t) {
            prefs.showNumberRow = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("🚀", "#0EA5E9", "Popular Apps Smart Bar (FB / YT / TG / Chrome)", "Facebook, YouTube, Telegram, Chrome, TikTok တို့အတွက် အထူးခလုတ်များ အလိုအလျောက်ပြမည်", prefs.appSmartStripEnabled, t) {
            prefs.appSmartStripEnabled = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("🔊", "#F43F5E", "Auto-Speak Typed Words (Android TTS)", "စာလုံးတစ်လုံးရိုက်ပြီး Space နှိပ်တိုင်း Android အသံထွက်ဖြင့် ဖတ်ပြပေးမည်", prefs.speakTypedWords, t) {
            prefs.speakTypedWords = it
        })

        val micGranted = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        val voiceRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(10f), 0, 0)
        }
        voiceRow.addView(
            makeActionButton(
                label = if (micGranted) "✓ Mic Permission Ready (🎙️)" else "🎙️ Grant Mic for Inline STT",
                bg = if (micGranted) t.specialKeyBg else t.accentBg,
                fg = if (micGranted) t.specialKeyText else t.accentText,
            ) {
                if (micGranted) {
                    Toast.makeText(this, "Live Inline Speech-to-Text is enabled in Keyboard 🎙️", Toast.LENGTH_SHORT).show()
                } else {
                    ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.RECORD_AUDIO), 401)
                }
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(38f), 1f).apply { marginEnd = dp(8f) }
            }
        )
        voiceRow.addView(
            makeActionButton("🔊 Test TTS", t.specialKeyBg, t.specialKeyText) {
                val ok = voiceEngine.speak("Hello! Neko Keyboard offline dictionary and speech assistant are ready.", prefs.ttsSpeechRate)
                if (!ok) {
                    Toast.makeText(this, "Android TTS initializing — tap again in a second", Toast.LENGTH_SHORT).show()
                }
            }.apply {
                layoutParams = LinearLayout.LayoutParams(dp(110f), dp(38f))
            }
        )
        card.addView(voiceRow)
        return card
    }

    // ==================== TAB 1: OFFLINE DICTIONARY + ROMAN PĀḶI CONVERTER ====================

    private fun renderDictionaryTab(t: KeyboardTheme) {
        // 1. Sleek Dictionary Explorer Hero Card (Primary Focus of Tab!)
        val dictCard = makeGlassCard(t)
        val countStats = if (offlineDict.totalEntryCount > 0) {
            "Ornagai ${offlineDict.ornagaiEntryCount} · Pāḷi ${offlineDict.paliEntryCount} · WordNet ${offlineDict.wordnetEntryCount}"
        } else {
            "Loading offline dictionaries…"
        }
        dictCard.addView(makeAppleSectionHeader("📖", "Neko Dictionary Explorer (${offlineDict.totalEntryCount} words)", t))
        dictCard.addView(
            TextView(this).apply {
                text = "100% Offline English ↔ Myanmar, WordNet & Pāḷi Lexicon · $countStats"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(10f))
            }
        )

        val searchRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            ).apply { bottomMargin = dp(8f) }
        }
        val searchInput = EditText(this).apply {
            setText(dictQuery)
            hint = "Search English, Myanmar, or Pāḷi word…"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
            setTextColor(t.keyText)
            setHintTextColor(t.hintText)
            typeface = myanmarTypeface
            isSingleLine = true
            setPadding(dp(14f), dp(11f), dp(14f), dp(11f))
            background = innerGlassWellBg(t)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(8f)
            }
        }
        dictSearchInputRef = searchInput
        searchRow.addView(searchInput)
        searchRow.addView(
            makeActionButton("🎙️", t.accentBg, t.accentText) {
                try {
                    val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE, prefs.voiceLangTag)
                        putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak a word to look up…")
                    }
                    @Suppress("DEPRECATION")
                    startActivityForResult(intent, 4099)
                } catch (_: Exception) {
                    Toast.makeText(this, "Speech service unavailable", Toast.LENGTH_SHORT).show()
                }
            }.apply {
                layoutParams = LinearLayout.LayoutParams(dp(44f), dp(44f))
            }
        )
        dictCard.addView(searchRow)

        // Source Filter Tabs (All · Ornagai · WordNet · Pāḷi · ★ Saved)
        val filterScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8f)
            }
        }
        val filterRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val savedCount = prefs.getFavoriteDictWords().size
        for ((fId, fLbl) in listOf(
            "all" to "All",
            "ornagai" to "Ornagai EN↔MY",
            "wordnet" to "WordNet EN",
            "pali" to "☸ Pāḷi",
            "saved" to "★ Saved ($savedCount)",
        )) {
            val active = dictFilterSource == fId
            filterRow.addView(
                TextView(this).apply {
                    text = fLbl
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
                    setTextColor(if (active) t.accentText else t.keyText)
                    paint.isFakeBoldText = active
                    setPadding(dp(11f), dp(5f), dp(11f), dp(5f))
                    background = roundedBg(if (active) t.accentBg else t.specialKeyBg, 99f)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        marginEnd = dp(6f)
                    }
                    setOnClickListener {
                        dictFilterSource = fId
                        renderAll()
                    }
                }
            )
        }
        filterScroll.addView(filterRow)
        dictCard.addView(filterScroll)

        // Quick Search Suggestion Pills
        val quickPillsScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val quickRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        for (sample in listOf("happy", "wisdom", "metta", "compassion", "peace", "မေတ္တာ", "ပညာ", "ကံ")) {
            val chip = TextView(this).apply {
                text = sample
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(dp(9f), dp(4f), dp(9f), dp(4f))
                background = innerGlassWellBg(t)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { marginEnd = dp(6f) }
                setOnClickListener {
                    dictFilterSource = "all"
                    searchInput.setText(sample)
                    searchInput.setSelection(sample.length)
                }
            }
            quickRow.addView(chip)
        }
        quickPillsScroll.addView(quickRow)
        dictCard.addView(quickPillsScroll)

        val resultsBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(10f), 0, 0)
        }
        dictResultsContainer = resultsBox
        dictCard.addView(resultsBox)
        rootContainer.addView(dictCard)

        searchInput.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) {
                val q = s?.toString()?.trim().orEmpty()
                dictQuery = q
                if (offlineDict.isPrimaryReady && offlineDict.isSecondaryReady) {
                    dictLoadedCount = offlineDict.totalEntryCount
                    dictResults = if (q.isNotEmpty()) offlineDict.search(q, 32) else emptyList()
                    refreshDictionaryResultsView()
                } else {
                    dictExecutor.execute {
                        offlineDict.ensureAllLoadedSync()
                        dictLoadedCount = offlineDict.totalEntryCount
                        val found = if (q.isNotEmpty()) offlineDict.search(q, 32) else emptyList()
                        runOnUiThread {
                            if (dictQuery == q) {
                                dictResults = found
                                refreshDictionaryResultsView()
                            }
                        }
                    }
                }
            }
        })

        if (offlineDict.isPrimaryReady && dictResults.isEmpty() && dictQuery.isNotBlank()) {
            dictLoadedCount = offlineDict.totalEntryCount
            dictResults = offlineDict.search(dictQuery, 32)
        }
        refreshDictionaryResultsView()

        // 2. Collapsible Multi-Script Pāḷi Converter Card (Accessible cleanly right inside Keyboard & App!)
        val convCard = makeGlassCard(t)
        val convToggle = makeAppleSectionHeader("☸", "Multi-Script Pāḷi Converter ${if (paliConverterExpanded) "▾" else "▸ (Tap to expand)"}", t)
        convToggle.setOnClickListener {
            paliConverterExpanded = !paliConverterExpanded
            renderAll()
        }
        convCard.addView(convToggle)
        if (paliConverterExpanded) {
            val targetRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                setPadding(0, dp(6f), 0, dp(8f))
            }
            for (tgt in PaliUniversalEngine.PaliTargetScript.entries) {
                val active = tgt == paliTargetScript
                targetRow.addView(
                    TextView(this).apply {
                        text = tgt.label
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
                        setTextColor(if (active) t.accentText else t.keyText)
                        paint.isFakeBoldText = active
                        setPadding(dp(10f), dp(5f), dp(10f), dp(5f))
                        background = roundedBg(if (active) t.accentBg else t.specialKeyBg, 99f)
                        layoutParams = LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.WRAP_CONTENT,
                            ViewGroup.LayoutParams.WRAP_CONTENT,
                        ).apply { marginEnd = dp(6f) }
                        setOnClickListener {
                            paliTargetScript = tgt
                            renderAll()
                        }
                    }
                )
            }
            convCard.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(targetRow) })
            val previewOut = TextView(this).apply {
                text = PaliUniversalEngine.convertPaliScript(paliScratchInput, paliTargetScript)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
                setTextColor(t.accentBg)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
                background = innerGlassWellBg(t)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(8f); bottomMargin = dp(8f) }
            }
            val scratchEdit = EditText(this).apply {
                setText(paliScratchInput)
                hint = "Type Roman Pāḷi / Velthuis…"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTextColor(t.keyText)
                setHintTextColor(t.hintText)
                setPadding(dp(12f), dp(9f), dp(12f), dp(9f))
                background = innerGlassWellBg(t)
                addTextChangedListener(object : TextWatcher {
                    override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                    override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
                    override fun afterTextChanged(s: Editable?) {
                        paliScratchInput = s?.toString().orEmpty()
                        previewOut.text = PaliUniversalEngine.convertPaliScript(paliScratchInput, paliTargetScript).ifEmpty { "—" }
                    }
                })
            }
            convCard.addView(scratchEdit)
            convCard.addView(previewOut)
            val convActions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            convActions.addView(
                makeActionButton("📋 Copy Myanmar", t.accentBg, t.accentText) {
                    copyToClipboard(previewOut.text.toString())
                }.apply { layoutParams = LinearLayout.LayoutParams(0, dp(38f), 1f).apply { marginEnd = dp(8f) } }
            )
            convActions.addView(
                makeActionButton("+ Save Snippet", t.specialKeyBg, t.specialKeyText) {
                    val v = previewOut.text.toString().trim()
                    if (v.isNotEmpty() && v != "—") {
                        prefs.addQuickSnippet(v)
                        Toast.makeText(this, "Saved \"$v\" ☸", Toast.LENGTH_SHORT).show()
                    }
                }.apply { layoutParams = LinearLayout.LayoutParams(0, dp(38f), 1f) }
            )
            convCard.addView(convActions)
        }
        rootContainer.addView(convCard)
    }

    private fun refreshDictionaryResultsView() {
        val box = dictResultsContainer ?: return
        val t = NekoThemes.byId(prefs.themeId)
        box.removeAllViews()

        if (dictFilterSource == "saved") {
            val savedWords = prefs.getFavoriteDictWords()
            if (savedWords.isEmpty()) {
                box.addView(
                    TextView(this).apply {
                        text = "★ No bookmarked words yet. Tap ★ on any dictionary card to save it here."
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
                        setTextColor(t.hintText)
                        setPadding(dp(4f), dp(10f), dp(4f), dp(10f))
                    }
                )
                return
            }
            for (w in savedWords) {
                val hits = if (offlineDict.isPrimaryReady) offlineDict.search(w, 2) else emptyList()
                val match = hits.firstOrNull { it.headword.equals(w, ignoreCase = true) } ?: hits.firstOrNull()
                if (match != null) {
                    box.addView(buildModernDictEntryCard(match, t))
                } else {
                    val chipRow = LinearLayout(this).apply {
                        orientation = LinearLayout.HORIZONTAL
                        gravity = Gravity.CENTER_VERTICAL
                        setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
                        background = innerGlassWellBg(t)
                        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8f) }
                    }
                    chipRow.addView(TextView(this).apply { text = "★ $w"; setTextColor(t.accentBg); setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f) })
                    chipRow.addView(
                        TextView(this).apply {
                            text = "Lookup →"
                            setTextColor(t.accentText)
                            background = roundedBg(t.accentBg, 99f)
                            setPadding(dp(10f), dp(4f), dp(10f), dp(4f))
                            setOnClickListener {
                                dictFilterSource = "all"
                                dictSearchInputRef?.setText(w)
                                renderAll()
                            }
                        }
                    )
                    box.addView(chipRow)
                }
            }
            return
        }

        if (!offlineDict.isPrimaryReady && dictLoadedCount == 0) {
            box.addView(
                TextView(this).apply {
                    text = "⏳ Loading bundled Ornagai + Pāḷi + WordNet dictionaries…"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(t.hintText)
                    setPadding(dp(4f), dp(8f), dp(4f), dp(8f))
                }
            )
            return
        }

        val filtered = dictResults.filter { e ->
            when (dictFilterSource) {
                "ornagai" -> e.source.contains("Ornagai", ignoreCase = true)
                "wordnet" -> e.source.contains("WordNet", ignoreCase = true)
                "pali" -> e.source.contains("Pali", ignoreCase = true) || e.source.contains("Pāḷi", ignoreCase = true)
                else -> true
            }
        }

        if (filtered.isEmpty()) {
            box.addView(
                TextView(this).apply {
                    text = if (dictQuery.isBlank()) "Type any English, Myanmar or Pāḷi word above to explore definitions." else "No matches in \"${dictFilterSource.uppercase()}\" for \"$dictQuery\"."
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
                    setTextColor(t.hintText)
                    setPadding(dp(4f), dp(8f), dp(4f), dp(8f))
                }
            )
            return
        }

        for (entry in filtered) {
            box.addView(buildModernDictEntryCard(entry, t))
        }
    }

    private fun buildModernDictEntryCard(entry: OfflineDictEntry, t: KeyboardTheme): View {
        val isSaved = prefs.getFavoriteDictWords().contains(entry.headword)
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(12f), dp(14f), dp(12f))
            background = innerGlassWellBg(t)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            ).apply { bottomMargin = dp(10f) }
        }
        val headRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        headRow.addView(
            TextView(this).apply {
                text = entry.headword
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                setTextColor(t.accentBg)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
        )
        headRow.addView(
            TextView(this).apply {
                text = if (isSaved) "★" else "☆"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                setTextColor(if (isSaved) t.accentText else t.keyText)
                setPadding(dp(8f), dp(3f), dp(8f), dp(3f))
                background = roundedBg(if (isSaved) t.accentBg else t.specialKeyBg, 99f)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6f) }
                setOnClickListener {
                    prefs.toggleFavoriteDictWord(entry.headword)
                    refreshDictionaryResultsView()
                }
            }
        )
        headRow.addView(
            TextView(this).apply {
                text = "+ Dict"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                setTextColor(t.specialKeyText)
                setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                background = roundedBg(t.specialKeyBg, 99f)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6f) }
                setOnClickListener {
                    prefs.addPersonalWord(entry.headword)
                    Toast.makeText(this@MainActivity, "Added \"${entry.headword}\" to Keyboard Dictionary ✓", Toast.LENGTH_SHORT).show()
                }
            }
        )
        headRow.addView(
            TextView(this).apply {
                text = "🔊"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                setPadding(dp(8f), dp(3f), dp(8f), dp(3f))
                background = roundedBg(t.specialKeyBg, 99f)
                setOnClickListener {
                    voiceEngine.speak("${entry.headword}. ${entry.example}".trimEnd('.'), prefs.ttsSpeechRate)
                }
            }
        )
        row.addView(headRow)

        // Clean Badges Row (POS · /IPA/ · Source)
        val badgesRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(4f), 0, dp(4f))
        }
        for (badgeTxt in listOfNotNull(
            entry.pos.takeIf { it.isNotBlank() },
            entry.ipa.takeIf { it.isNotBlank() }?.let { "/$it/" },
            entry.source.takeIf { it.isNotBlank() },
        )) {
            badgesRow.addView(
                TextView(this).apply {
                    text = badgeTxt
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                    setTextColor(t.hintText)
                    setPadding(dp(7f), dp(2f), dp(7f), dp(2f))
                    background = roundedBg(t.keyBg, 6f)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(5f) }
                }
            )
        }
        if (badgesRow.childCount > 0) row.addView(badgesRow)

        row.addView(
            TextView(this).apply {
                text = entry.definition
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                setLineSpacing(dp(2f).toFloat(), 1.1f)
                setPadding(0, dp(3f), 0, 0)
            }
        )
        if (entry.example.isNotBlank()) {
            row.addView(
                TextView(this).apply {
                    text = "“${entry.example}”"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                    setTextColor(t.hintText)
                    typeface = myanmarTypeface
                    setPadding(dp(8f), dp(5f), 0, 0)
                }
            )
        }
        row.setOnClickListener {
            copyToClipboard("${entry.headword} — ${entry.definition}")
        }
        return row
    }

    // ==================== TAB 2: LAYOUTS (8 LAYOUTS + V2.1 CONTROLS + SLIDERS + REMAPPER) ====================

    private fun renderLayoutsTab(t: KeyboardTheme) {
        val v21Card = makeGlassCard(t)
        v21Card.addView(makeAppleSectionHeader("✨", "Input Engine, Neko Flow Duo & Adaptive Settings", t))
        v21Card.addView(
            makeAppleSwitchRow(
                "🌊",
                "#0284C7",
                "Neko Flow Duo English (EAISHRNOT)",
                "Neko Flow Duo သုံးနေစဉ် English ကို EAISHRNOT Home Row ဖြင့် တွဲသုံးမည် (ပိတ်ပါက QWERTY သုံးမည်)",
                prefs.nekoFlowEnglishEnabled,
                t,
            ) {
                prefs.nekoFlowEnglishEnabled = it
            }
        )
        v21Card.addView(makeAppleDivider(t))
        v21Card.addView(
            makeAppleSwitchRow(
                "🎯",
                "#15803D",
                "Adaptive Touch & Frequency Learning",
                "သင့်စာရိုက်ပုံ Key နှိပ်နေရာနှင့် အသုံးများစကားလုံးများကို အလိုအလျောက် ချိန်ညှိသင်ယူမည်",
                prefs.adaptiveTouchEnabled,
                t,
            ) {
                prefs.adaptiveTouchEnabled = it
            }
        )
        v21Card.addView(makeAppleDivider(t))
        v21Card.addView(
            TextView(this).apply {
                text = "Myanmar Composition Mode (Cross-Syllable Safe):"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.hintText)
                setPadding(0, dp(4f), 0, dp(4f))
            }
        )
        val modeRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        for (m in com.nekofolio.keyboard.engine.MyanmarInputMode.entries) {
            val active = prefs.myanmarInputMode == m
            modeRow.addView(
                TextView(this).apply {
                    text = m.labelMy
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                    setTextColor(if (active) t.accentText else t.keyText)
                    setPadding(dp(10f), dp(6f), dp(10f), dp(6f))
                    background = roundedBg(if (active) t.accentBg else t.specialKeyBg, 99f)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6f) }
                    setOnClickListener {
                        prefs.myanmarInputMode = m
                        renderAll()
                    }
                }
            )
        }
        v21Card.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(modeRow) })

        v21Card.addView(
            TextView(this).apply {
                text = "Emoji Default Skin Tone & Gender:"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.hintText)
                setPadding(0, dp(10f), 0, dp(4f))
            }
        )
        val emojiPrefRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        for ((tone, preview) in com.nekofolio.keyboard.model.KeyboardLayouts.EMOJI_SKIN_TONES) {
            val active = prefs.emojiSkinTone == tone
            emojiPrefRow.addView(
                TextView(this).apply {
                    text = preview
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    background = roundedBg(if (active) t.accentBg else t.specialKeyBg, 99f)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(4f) }
                    setOnClickListener { prefs.emojiSkinTone = tone; renderAll() }
                }
            )
        }
        for ((gId, gIcon) in com.nekofolio.keyboard.model.KeyboardLayouts.EMOJI_GENDERS) {
            val active = prefs.emojiGender == gId
            emojiPrefRow.addView(
                TextView(this).apply {
                    text = gIcon
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    background = roundedBg(if (active) t.accentBg else t.keyBg, 99f)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(4f) }
                    setOnClickListener { prefs.emojiGender = gId; renderAll() }
                }
            )
        }
        v21Card.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(emojiPrefRow) })
        rootContainer.addView(v21Card)

        rootContainer.addView(buildLayoutsCard(t))
        rootContainer.addView(buildNekoFlowDuoGuideCard(t))
        rootContainer.addView(buildSizeSlidersCard(t))
        rootContainer.addView(buildCustomKeyRemapperCard(t))
    }

    private fun buildNekoFlowDuoGuideCard(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("🌊", "Neko Flow Duo · Corpus Frequency-First Layout", t))
        card.addView(
            TextView(this).apply {
                text = """
                    မြန်မာ ဝါကျ ၃.၄ သိန်းကျော် Corpus သုတေသန (၇၂.၈% အသုံးများဆုံး ကငသပစရနမတ) နှင့် English Ngram (EAISHRNOT) တို့ကို Home Row တွင် စုစည်းထားသော Bilingual လက်ကွက်ဖြစ်ပါသည်။

                    • Top Row: အ လ ည ခ ယ ဖ ထ ဆ ဘ ဝ  |  L D C U M F P G W Y
                    • Home Row: က င သ ပ စ ရ န မ တ  |  E A I S H R N O T
                    • Bottom Row: ဒ ဟ ဂ ဗ ဇ ဉ ဏ  |  B V K X J Q Z
                    • Primary Signs: ေ ာ ိ ု ် း ျ ြ ွ ှ  (Shift: ဲ ါ ီ ူ ္ ံ ့ ၊ ။ ၌)
                    • Desktop / Bluetooth Keyboard တွဲသုံးပါက အပေါ်ပါ Physical QWERTY နေရာအတိုင်း တိုက်ရိုက်ရိုက်နိုင်ပါသည် (; ' [ ] \ / , . - = တို့ဖြင့် သရ/အသတ် ရိုက်နိုင်သည်)။
                """.trimIndent()
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(8f))
            }
        )
        val isFlowActive = prefs.myanmarLayout == MyanmarLayoutType.NEKO_FLOW_DUO
        card.addView(
            makeActionButton(
                if (isFlowActive) "✓ Neko Flow Duo Active Now" else "🌊 Activate Neko Flow Duo Now",
                t.accentBg,
                t.accentText,
            ) {
                soundEngine.play(prefs.soundStyle, isSpecialKey = true)
                prefs.myanmarLayout = MyanmarLayoutType.NEKO_FLOW_DUO
                prefs.activeLang = "my"
                renderAll()
                Toast.makeText(this, "Neko Flow Duo Activated 🌊", Toast.LENGTH_SHORT).show()
            }.apply { layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(42f)) }
        )
        return card
    }

    private fun buildLayoutsCard(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("⌨️", "မြန်မာ & ပါဠိ Layout ${MyanmarLayoutType.entries.size} မျိုး", t))
        card.addView(
            TextView(this).apply {
                text = "သာမန် မြန်မာစာသာမက ရဟန်းသံဃာတော်များနှင့် ပါဠိကျမ်းစာရေးသူများအတွက် ပါဠိ Monastic နှင့် Roman Pāḷi (IAST + Velthuis) Layout များ ပါဝင်ပါသည် ☸"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.6f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(10f))
            }
        )

        for (layout in MyanmarLayoutType.entries) {
            val selected = layout == prefs.myanmarLayout
            val itemBox = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
                background = GradientDrawable().apply {
                    setColor(if (selected) t.specialKeyBg else innerFillColor(t))
                    cornerRadius = dp(15f).toFloat()
                    setStroke(dp(if (selected) 2f else 1f), if (selected) t.accentBg else t.keyBorder)
                }
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = dp(8f) }
                setOnClickListener {
                    soundEngine.play(prefs.soundStyle, isSpecialKey = true)
                    prefs.myanmarLayout = layout
                    prefs.activeLang = "my"
                    renderAll()
                }
            }

            val topRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            topRow.addView(
                TextView(this).apply {
                    text = "${layout.emoji} ${layout.nameMy}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                    setTextColor(if (selected) t.accentBg else t.keyText)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                }
            )
            if (selected) {
                topRow.addView(
                    TextView(this).apply {
                        text = "✓ Active"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                        setTextColor(t.accentText)
                        paint.isFakeBoldText = true
                        setPadding(dp(8f), dp(2f), dp(8f), dp(2f))
                        background = roundedBg(t.accentBg, 99f)
                    }
                )
            }
            itemBox.addView(topRow)
            itemBox.addView(
                TextView(this).apply {
                    text = layout.descMy
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
                    setTextColor(t.hintText)
                    typeface = myanmarTypeface
                    setPadding(0, dp(3f), 0, dp(5f))
                }
            )
            itemBox.addView(
                TextView(this).apply {
                    text = layout.previewKeys
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.3f)
                    setTextColor(t.keyText)
                    typeface = myanmarTypeface
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    background = roundedBg(t.keyBg, 8f, t.keyBorder)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
                }
            )
            card.addView(itemBox)
        }
        return card
    }

    private fun buildSizeSlidersCard(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        val headerRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(6f))
        }
        headerRow.addView(
            TextView(this).apply {
                text = "📏 Keyboard Size & Scale · အကြီးအသေး"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
        )
        headerRow.addView(
            TextView(this).apply {
                text = "↺ Reset"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.specialKeyText)
                paint.isFakeBoldText = true
                setPadding(dp(10f), dp(4f), dp(10f), dp(4f))
                background = roundedBg(t.specialKeyBg, 99f)
                setOnClickListener {
                    soundEngine.play(prefs.soundStyle, isSpecialKey = true)
                    prefs.heightPercent = 100
                    prefs.fontScalePercent = 100
                    prefs.bottomPaddingDp = 6
                    prefs.largeMode = false
                    renderAll()
                }
            }
        )
        card.addView(headerRow)

        card.addView(
            makeSliderBlock("📐 Keyboard Height · အမြင့်", 75, 140, prefs.heightPercent, "%", t) {
                prefs.heightPercent = it
            }
        )
        card.addView(
            makeSliderBlock("🔤 Key Font Size · စာလုံးအရွယ်", 80, 135, prefs.fontScalePercent, "%", t) {
                prefs.fontScalePercent = it
            }
        )
        card.addView(
            makeSliderBlock("🧸 Bottom Gesture Cushion · အောက်ခြေ", 0, 24, prefs.bottomPaddingDp, "dp", t) {
                prefs.bottomPaddingDp = it
            }
        )
        return card
    }

    private fun buildCustomKeyRemapperCard(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("🔧", "Custom Key Remapper · ခလုတ်စိတ်ကြိုက်ပြောင်း", t))
        val layoutKey = prefs.myanmarLayout.id
        val currentOverrides = prefs.getCustomOverrides(layoutKey)

        card.addView(
            TextView(this).apply {
                text = "Active Layout: ${prefs.myanmarLayout.nameMy} (${currentOverrides.size} overrides) · Key label တစ်ခုခုကို မိမိကြိုက်ရာ စာလုံး/သင်္ကေတဖြင့် အစားထိုးနိုင်ပါသည်။"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(8f))
            }
        )

        val rowInputs = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            ).apply { bottomMargin = dp(8f) }
        }
        val origInput = EditText(this).apply {
            hint = "Key (e.g. ဆ or ၊)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(t.keyText)
            setHintTextColor(t.hintText)
            typeface = myanmarTypeface
            isSingleLine = true
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            background = innerGlassWellBg(t)
            layoutParams = LinearLayout.LayoutParams(0, dp(40f), 1f).apply { marginEnd = dp(6f) }
        }
        val customInput = EditText(this).apply {
            hint = "New output (e.g. @ or ☸)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(t.keyText)
            setHintTextColor(t.hintText)
            typeface = myanmarTypeface
            isSingleLine = true
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            background = innerGlassWellBg(t)
            layoutParams = LinearLayout.LayoutParams(0, dp(40f), 1.3f).apply { marginEnd = dp(6f) }
        }
        rowInputs.addView(origInput)
        rowInputs.addView(customInput)
        card.addView(rowInputs)

        val btnRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        btnRow.addView(
            makeActionButton("✓ Save Key", t.accentBg, t.accentText) {
                val k = origInput.text.toString().trim()
                val v = customInput.text.toString().trim()
                if (k.isNotEmpty() && v.isNotEmpty()) {
                    prefs.setCustomOverride(layoutKey, k, out = v, shiftOut = v)
                    Toast.makeText(this, "Mapped \"$k\" → \"$v\" ✨", Toast.LENGTH_SHORT).show()
                    renderAll()
                }
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(38f), 1f).apply { marginEnd = dp(8f) }
            }
        )
        btnRow.addView(
            makeActionButton("↺ Clear All", t.specialKeyBg, t.specialKeyText) {
                prefs.clearCustomOverrides(layoutKey)
                Toast.makeText(this, "Reset custom keys 🎀", Toast.LENGTH_SHORT).show()
                renderAll()
            }.apply {
                layoutParams = LinearLayout.LayoutParams(0, dp(38f), 1f)
            }
        )
        card.addView(btnRow)

        if (currentOverrides.isNotEmpty()) {
            for ((k, v) in currentOverrides) {
                card.addView(
                    TextView(this).apply {
                        text = "• $k → ${v.first}"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                        setTextColor(t.keyText)
                        typeface = myanmarTypeface
                        setPadding(dp(4f), dp(6f), dp(4f), 0)
                    }
                )
            }
        }
        return card
    }

    // ==================== TAB 3: DESIGN (THEMES, KEY SHAPES, SOUNDS, SNIPPETS) ====================

    private fun renderDesignTab(t: KeyboardTheme) {
        rootContainer.addView(buildThemesSection(t))
        rootContainer.addView(buildCustomizationCard(t))
        rootContainer.addView(buildSnippetsCard(t))
    }

    private fun buildThemesSection(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("🎨", "${NekoThemes.ALL.size} Water, Forest & Liquid Glass Themes", t))
        card.addView(
            TextView(this).apply {
                text = "တစ်ချက်နှိပ်ရုံဖြင့် App နှင့် Keyboard Theme ၂ ခုစလုံး Liquid Water 🌊 / Forest 🌲 / Liquid Glass ပုံစံဖြင့် ချက်ချင်းပြောင်းလဲပေးပါသည် ✨"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.6f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(8f))
            }
        )

        val filterRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, 0, 0, dp(8f))
        }
        val filterSpecs = listOf(
            "all" to "All (${NekoThemes.ALL.size})",
            "water" to "🌊 Water",
            "forest" to "🌲 Forest",
            "glass" to "✨ Liquid Glass",
            "dark" to "🌙 Dark",
        )
        for ((fId, fLbl) in filterSpecs) {
            val active = designThemeFilter == fId
            filterRow.addView(
                TextView(this).apply {
                    text = fLbl
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
                    setTextColor(if (active) t.accentText else t.keyText)
                    paint.isFakeBoldText = active
                    setPadding(dp(11f), dp(6f), dp(11f), dp(6f))
                    background = roundedBg(if (active) t.accentBg else t.specialKeyBg, 99f)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        marginEnd = dp(6f)
                    }
                    setOnClickListener {
                        soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                        designThemeFilter = fId
                        renderAll()
                    }
                }
            )
        }
        card.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(filterRow) })

        val filteredThemes = when (designThemeFilter) {
            "water" -> NekoThemes.ALL.filter { it.id.contains("water") || it.id.contains("ocean") || it.id.contains("dew") || it.id == "liquid_frosted" || it.id == "baby_sky_cloud" }
            "forest" -> NekoThemes.ALL.filter { it.id.contains("forest") || it.id.contains("bamboo") || it.id.contains("jade") || it.id == "matcha_milk" }
            "glass" -> NekoThemes.ALL.filter { it.isGlass }
            "dark" -> NekoThemes.ALL.filter { it.isDark }
            else -> NekoThemes.ALL
        }

        val grid = GridLayout(this).apply { columnCount = 2 }
        for (item in filteredThemes) {
            val isSelected = item.id == prefs.themeId
            val tile = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(10f), dp(10f), dp(10f), dp(10f))
                background = GradientDrawable(
                    GradientDrawable.Orientation.TOP_BOTTOM,
                    intArrayOf(item.bgTop, item.bgBottom),
                ).apply {
                    cornerRadius = dp(16f).toFloat()
                    setStroke(dp(if (isSelected) 2.5f else 1f), if (isSelected) item.accentBg else item.keyBorder)
                }
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(4f), dp(4f), dp(4f), dp(4f))
                }
                setOnClickListener {
                    soundEngine.play(prefs.soundStyle, isSpecialKey = true)
                    prefs.themeId = item.id
                    renderAll()
                }
            }

            val miniKeys = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(4f), dp(4f), dp(4f), dp(4f))
            }
            val row1 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            listOf("က", "ဟ", "ရ", "ဝ", "ယ").forEach { ch ->
                row1.addView(
                    TextView(this).apply {
                        text = ch
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f)
                        setTextColor(item.keyText)
                        typeface = myanmarTypeface
                        gravity = Gravity.CENTER
                        background = roundedBg(item.keyBg, 6f, item.keyBorder)
                        layoutParams = LinearLayout.LayoutParams(0, dp(19f), 1f).apply {
                            setMargins(dp(1.5f), dp(1.5f), dp(1.5f), dp(1.5f))
                        }
                    }
                )
            }
            val row2 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            row2.addView(miniKeyBox("⇧", item.specialKeyBg, item.specialKeyText, 1f))
            row2.addView(miniKeyBox("${item.emoji} Neko", item.keyBg, item.keyText, 2.5f, item.keyBorder))
            row2.addView(miniKeyBox("↵", item.accentBg, item.accentText, 1.2f))
            miniKeys.addView(row1)
            miniKeys.addView(row2)
            tile.addView(miniKeys)

            val titleRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(2f), dp(6f), dp(2f), 0)
            }
            titleRow.addView(
                TextView(this).apply {
                    text = "${item.emoji} ${item.nameEn}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                    setTextColor(item.keyText)
                    paint.isFakeBoldText = true
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                }
            )
            if (isSelected) {
                titleRow.addView(
                    TextView(this).apply {
                        text = "✓"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                        setTextColor(item.accentText)
                        paint.isFakeBoldText = true
                        gravity = Gravity.CENTER
                        background = roundedBg(item.accentBg, 99f)
                        layoutParams = LinearLayout.LayoutParams(dp(18f), dp(18f))
                    }
                )
            }
            tile.addView(titleRow)
            tile.addView(
                TextView(this).apply {
                    text = item.nameMy
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.2f)
                    setTextColor(item.hintText)
                    typeface = myanmarTypeface
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                    setPadding(dp(2f), dp(1f), dp(2f), 0)
                }
            )
            grid.addView(tile)
        }
        card.addView(grid)
        return card
    }

    private fun miniKeyBox(txt: String, bg: Int, fg: Int, weight: Float, border: Int? = null): TextView =
        TextView(this).apply {
            text = txt
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 8.5f)
            setTextColor(fg)
            gravity = Gravity.CENTER
            background = roundedBg(bg, 6f, border)
            layoutParams = LinearLayout.LayoutParams(0, dp(18f), weight).apply {
                setMargins(dp(1.5f), dp(1.5f), dp(1.5f), dp(1.5f))
            }
        }

    private fun buildCustomizationCard(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("✨", "Style, Sound & Tactile Feel", t))

        card.addView(makeSubHeader("Key Shape · ခလုတ်ပုံစံ", t))
        card.addView(
            makePillGroup(KeyShape.entries.map { it.labelEn to (it == prefs.keyShape) }, t) { idx ->
                soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                prefs.keyShape = KeyShape.entries[idx]
                renderAll()
            }
        )

        card.addView(makeSubHeader("Cute Typing Sound · စာရိုက်အသံ", t))
        card.addView(
            makePillGroup(SoundStyle.entries.map { "${it.emoji} ${it.labelEn}" to (it == prefs.soundStyle) }, t) { idx ->
                val chosen = SoundStyle.entries[idx]
                prefs.soundStyle = chosen
                soundEngine.play(chosen, isSpecialKey = chosen == SoundStyle.MEOW_CHIRP)
                renderAll()
            }
        )

        card.addView(makeSubHeader("One-Handed Mode · လက်တစ်ဖက်ရိုက်စနစ်", t))
        card.addView(
            makePillGroup(OneHandedMode.entries.map { "${it.labelEn} (${it.labelMy})" to (it == prefs.oneHandedMode) }, t) { idx ->
                soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                prefs.oneHandedMode = OneHandedMode.entries[idx]
                renderAll()
            }
        )

        card.addView(makeAppleSwitchRow("⬆️", "#6366F1", "Swipe-Up for Shift", "ခလုတ်ကို အပေါ်သို့ အသာလေးဆွဲတင်ရုံဖြင့် Shift အက္ခရာအမြန်ရိုက်နိုင်မည်", prefs.swipeUpForShift, t) {
            prefs.swipeUpForShift = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("💖", "#EC4899", "Cute Heart & Sparkle Burst", "ခလုတ်နှိပ်တိုင်း အသည်းလေးနှင့် ကြယ်ပွင့်လေးများ ချစ်စရာလွင့်တက်မည်", prefs.cuteKeyBurst, t) {
            prefs.cuteKeyBurst = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("🫧", "#14B8A6", "Cute Key Pop-up Preview", "ခလုတ်နှိပ်တိုင်း ပူဖောင်းလေးဖြင့် ကြီးပြမည်", prefs.popupPreview, t) {
            prefs.popupPreview = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("✨", "#A855F7", "Kawaii Lace & Sparkles", "Keyboard နောက်ခံတွင် ဇာပန်းနားကွပ်နှင့် အသည်းလေးများပြမည်", prefs.showCuteSparkles, t) {
            prefs.showCuteSparkles = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("📳", "#F97316", "Soft Vibration Feedback", "ခလုတ်နှိပ်တိုင်း ညင်သာစွာ တုန်ခါပေးမည်", prefs.hapticEnabled, t) {
            prefs.hapticEnabled = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("🔠", "#0EA5E9", "Auto-Cap & Double-Space Period", "English စာကြောင်းအစ စာလုံးကြီးနှင့် Space ၂ ချက်အစက်ချ", prefs.autoCap, t) {
            prefs.autoCap = it
            prefs.doubleSpacePeriod = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("📋", "#10B981", "Clipboard History & Zawgyi Fix", "ကူးထားသောစာများကို 📋 မှ Paste နှင့် OTP/Password ကာကွယ်စနစ်", prefs.clipboardEnabled, t) {
            prefs.clipboardEnabled = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("🕶️", "#8B5CF6", "Incognito Privacy Mode", "Personal Learning, Bigram နှင့် Clipboard မှတ်သားမှုများ ခေတ္တရပ်နားရန်", prefs.incognitoMode, t) {
            prefs.incognitoMode = it
        })
        card.addView(makeAppleDivider(t))
        card.addView(makeAppleSwitchRow("🎯", "#0EA5E9", "Adaptive Touch Correction", "လက်ချောင်းနှိပ်တတ်ပုံအလိုက် စာရိုက်မှားမှု အလိုအလျောက် လျှော့ချပေးမည်", prefs.adaptiveTouchEnabled, t) {
            prefs.adaptiveTouchEnabled = it
        })

        return card
    }

    private fun buildSnippetsCard(t: KeyboardTheme): View {
        val card = makeGlassCard(t)
        card.addView(makeAppleSectionHeader("🎀", "Quick Snippets & Personal Dictionary", t))
        card.addView(
            TextView(this).apply {
                text = "အမည်၊ Email၊ လိပ်စာ သို့မဟုတ် မကြာခဏသုံးတဲ့ စာသားများကို မှတ်ထားနိုင်ပါသည် (Password များကို ဘယ်တော့မှ မသိမ်းပါ)။"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.4f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(8f))
            }
        )

        val addRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(10f))
        }
        val input = EditText(this).apply {
            hint = "Add phrase, email, or kaomoji…"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTextColor(t.keyText)
            setHintTextColor(t.hintText)
            typeface = myanmarTypeface
            isSingleLine = true
            setPadding(dp(12f), dp(8f), dp(12f), dp(8f))
            background = innerGlassWellBg(t)
            layoutParams = LinearLayout.LayoutParams(0, dp(42f), 1f).apply { marginEnd = dp(8f) }
        }
        val addBtn = makeActionButton("+ Add", t.accentBg, t.accentText) {
            val txt = input.text.toString().trim()
            if (txt.isNotEmpty()) {
                prefs.addQuickSnippet(txt)
                prefs.addPersonalWord(txt)
                input.setText("")
                Toast.makeText(this, "Saved to Neko Snippets 🎀", Toast.LENGTH_SHORT).show()
                renderAll()
            }
        }.apply {
            layoutParams = LinearLayout.LayoutParams(dp(76f), dp(42f))
        }
        addRow.addView(input)
        addRow.addView(addBtn)
        card.addView(addRow)

        for (snip in prefs.getQuickSnippets()) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(12f), dp(8f), dp(8f), dp(8f))
                background = innerGlassWellBg(t)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = dp(6f) }
            }
            row.addView(
                TextView(this).apply {
                    text = snip
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    setTextColor(t.keyText)
                    typeface = myanmarTypeface
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                }
            )
            row.addView(
                TextView(this).apply {
                    text = "✕"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(t.hintText)
                    gravity = Gravity.CENTER
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    setOnClickListener {
                        prefs.removeQuickSnippet(snip)
                        renderAll()
                    }
                }
            )
            card.addView(row)
        }
        return card
    }

    // ==================== FLOATING LIQUID GLASS NAVIGATION BAR ====================

    private fun renderBottomGlassNavBar(t: KeyboardTheme) {
        bottomDockWrapper.removeAllViews()

        val baseGlass = if (t.isDark) {
            ColorUtils.setAlphaComponent(t.keyBg, 215)
        } else {
            ColorUtils.setAlphaComponent(Color.WHITE, 218)
        }
        val rimTint = ColorUtils.setAlphaComponent(Color.WHITE, if (t.isDark) 62 else 235)
        val dockBg = LayerDrawable(
            arrayOf(
                GradientDrawable().apply {
                    setColor(baseGlass)
                    cornerRadius = dp(28f).toFloat()
                    setStroke(dp(1f), rimTint)
                }
            )
        )

        val navPill = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(6f), dp(6f), dp(6f), dp(6f))
            background = dockBg
            elevation = dp(10f).toFloat()
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            )
        }

        val tabs = listOf(
            "🏠" to "Home",
            "📖" to "Dictionary",
            "⌨️" to "Layouts",
            "🎨" to "Design",
        )

        tabs.forEachIndexed { idx, (icon, label) ->
            val selected = idx == activeTab
            val item = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(dp(4f), dp(7f), dp(4f), dp(7f))
                background = if (selected) {
                    roundedBg(ColorUtils.setAlphaComponent(t.accentBg, if (t.isDark) 235 else 242), 22f)
                } else {
                    null
                }
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                setOnClickListener {
                    if (activeTab != idx) {
                        soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                        activeTab = idx
                        scrollView.scrollTo(0, 0)
                        renderAll()
                    }
                }
            }
            item.addView(
                TextView(this).apply {
                    text = icon
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
                    gravity = Gravity.CENTER
                }
            )
            item.addView(
                TextView(this).apply {
                    text = label
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                    setTextColor(if (selected) t.accentText else t.keyText)
                    paint.isFakeBoldText = selected
                    gravity = Gravity.CENTER
                    maxLines = 1
                }
            )
            navPill.addView(item)
        }

        bottomDockWrapper.addView(navPill)
    }

    // ==================== LIQUID GLASS + APPLE DESIGN HELPERS ====================

    private fun makeGlassCard(t: KeyboardTheme): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(16f), dp(15f), dp(16f), dp(15f))
        val glassTop = if (t.isDark) {
            ColorUtils.setAlphaComponent(t.keyBg, 200)
        } else {
            ColorUtils.setAlphaComponent(Color.WHITE, 198)
        }
        val glassBot = if (t.isDark) {
            ColorUtils.setAlphaComponent(t.bgBottom, 212)
        } else {
            ColorUtils.setAlphaComponent(t.keyBg, 185)
        }
        val specularBorder = ColorUtils.setAlphaComponent(Color.WHITE, if (t.isDark) 48 else 225)
        background = GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(glassTop, glassBot),
        ).apply {
            cornerRadius = dp(24f).toFloat()
            setStroke(dp(1f), specularBorder)
        }
        elevation = dp(3f).toFloat()
        layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
        ).apply { bottomMargin = dp(14f) }
    }

    private fun innerFillColor(t: KeyboardTheme): Int =
        if (t.isDark) ColorUtils.setAlphaComponent(t.bgTop, 175) else ColorUtils.setAlphaComponent(t.bgTop, 200)

    private fun innerGlassWellBg(t: KeyboardTheme): GradientDrawable = GradientDrawable().apply {
        setColor(innerFillColor(t))
        cornerRadius = dp(14f).toFloat()
        setStroke(dp(1f), ColorUtils.setAlphaComponent(t.keyBorder, 180))
    }

    private fun makeAppleSectionHeader(badgeEmoji: String, title: String, t: KeyboardTheme): LinearLayout =
        LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(8f))
            addView(
                TextView(this@MainActivity).apply {
                    text = badgeEmoji
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                    gravity = Gravity.CENTER
                    background = roundedBg(t.specialKeyBg, 9f)
                    layoutParams = LinearLayout.LayoutParams(dp(28f), dp(28f)).apply { marginEnd = dp(8f) }
                }
            )
            addView(
                TextView(this@MainActivity).apply {
                    text = title
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.2f)
                    setTextColor(t.keyText)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                }
            )
        }

    private fun makeSubHeader(title: String, t: KeyboardTheme): TextView = TextView(this).apply {
        text = title
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
        setTextColor(t.hintText)
        typeface = myanmarTypeface
        paint.isFakeBoldText = true
        setPadding(0, dp(10f), 0, dp(6f))
    }

    private fun makeActionButton(label: String, bg: Int, fg: Int, onClick: () -> Unit): TextView =
        TextView(this).apply {
            text = label
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(fg)
            paint.isFakeBoldText = true
            gravity = Gravity.CENTER
            background = roundedBg(bg, 14f)
            setOnClickListener { onClick() }
        }

    private fun makePillGroup(
        items: List<Pair<String, Boolean>>,
        t: KeyboardTheme,
        onSelect: (Int) -> Unit,
    ): View {
        val grid = GridLayout(this).apply {
            columnCount = if (items.size <= 3) items.size else 2
        }
        items.forEachIndexed { idx, (label, selected) ->
            val btn = TextView(this).apply {
                text = label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(if (selected) t.accentText else t.keyText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = selected
                gravity = Gravity.CENTER
                setPadding(dp(8f), dp(8f), dp(8f), dp(8f))
                background = roundedBg(
                    if (selected) t.accentBg else innerFillColor(t),
                    13f,
                    if (selected) null else t.keyBorder,
                )
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(3f), dp(3f), dp(3f), dp(3f))
                }
                setOnClickListener { onSelect(idx) }
            }
            grid.addView(btn)
        }
        return grid
    }

    private fun makeAppleDivider(t: KeyboardTheme): View = View(this).apply {
        setBackgroundColor(ColorUtils.setAlphaComponent(t.keyBorder, 120))
        layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            dp(1f),
        ).apply { marginStart = dp(40f); topMargin = dp(4f); bottomMargin = dp(4f) }
    }

    private fun makeAppleSwitchRow(
        iconEmoji: String,
        badgeHex: String,
        title: String,
        subtitle: String,
        checked: Boolean,
        t: KeyboardTheme,
        onToggle: (Boolean) -> Unit,
    ): View {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(6f), 0, dp(4f))
        }
        row.addView(
            TextView(this).apply {
                text = iconEmoji
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                gravity = Gravity.CENTER
                background = roundedBg(Color.parseColor(badgeHex), 9f)
                layoutParams = LinearLayout.LayoutParams(dp(30f), dp(30f)).apply { marginEnd = dp(10f) }
            }
        )
        val textCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(8f)
            }
        }
        textCol.addView(
            TextView(this).apply {
                text = title
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
            }
        )
        textCol.addView(
            TextView(this).apply {
                text = subtitle
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
            }
        )
        val sw = SwitchCompat(this).apply {
            isChecked = checked
            setOnCheckedChangeListener { _, isChecked ->
                soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                onToggle(isChecked)
            }
        }
        row.addView(textCol)
        row.addView(sw)
        return row
    }

    private fun makeSliderBlock(
        title: String,
        minVal: Int,
        maxVal: Int,
        currentVal: Int,
        unit: String,
        t: KeyboardTheme,
        onValue: (Int) -> Unit,
    ): View {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12f), dp(9f), dp(12f), dp(8f))
            background = innerGlassWellBg(t)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            ).apply { bottomMargin = dp(8f) }
        }
        val topRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        topRow.addView(
            TextView(this).apply {
                text = title
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
        )
        val valTv = TextView(this).apply {
            text = "$currentVal$unit"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
            setTextColor(t.accentText)
            paint.isFakeBoldText = true
            setPadding(dp(8f), dp(2f), dp(8f), dp(2f))
            background = roundedBg(t.accentBg, 99f)
        }
        topRow.addView(valTv)
        box.addView(topRow)

        val seek = SeekBar(this).apply {
            max = maxVal - minVal
            progress = (currentVal - minVal).coerceIn(0, max)
            setPadding(dp(4f), dp(8f), dp(4f), dp(2f))
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                    val v = minVal + progress
                    valTv.text = "$v$unit"
                    if (fromUser) onValue(v)
                }

                override fun onStartTrackingTouch(sb: SeekBar?) = Unit
                override fun onStopTrackingTouch(sb: SeekBar?) {
                    soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                }
            })
        }
        box.addView(seek)
        return box
    }

    private fun copyToClipboard(text: String) {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        cm?.setPrimaryClip(ClipData.newPlainText("Neko Keyboard", text))
        Toast.makeText(this, "Copied to Clipboard 📋", Toast.LENGTH_SHORT).show()
    }

    private fun roundedBg(fill: Int, radiusDp: Float, stroke: Int? = null): GradientDrawable =
        GradientDrawable().apply {
            setColor(fill)
            cornerRadius = dp(radiusDp).toFloat()
            if (stroke != null) setStroke(dp(1f), stroke)
        }

    /** Ambient Liquid Glass radial gradient orb backdrop layer. */
    private inner class AmbientLiquidBackgroundView : View(this) {
        private var theme: KeyboardTheme = NekoThemes.ALL.first()
        private val orbPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val bgPaint = Paint()

        fun setTheme(t: KeyboardTheme) {
            theme = t
            invalidate()
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val w = width.toFloat().coerceAtLeast(1f)
            val h = height.toFloat().coerceAtLeast(1f)
            bgPaint.color = theme.bgTop
            canvas.drawRect(0f, 0f, w, h, bgPaint)

            // Bottom gradient wash
            val botOrb = RadialGradient(
                w * 0.5f,
                h * 0.92f,
                w * 1.15f,
                intArrayOf(theme.bgBottom, ColorUtils.setAlphaComponent(theme.bgTop, 0)),
                null,
                Shader.TileMode.CLAMP,
            )
            orbPaint.shader = botOrb
            canvas.drawRect(0f, 0f, w, h, orbPaint)

            // Accent floating glass orb top-right
            val accentOrb = RadialGradient(
                w * 0.85f,
                h * 0.16f,
                w * 0.65f,
                intArrayOf(
                    ColorUtils.setAlphaComponent(theme.accentBg, if (theme.isDark) 95 else 72),
                    Color.TRANSPARENT,
                ),
                null,
                Shader.TileMode.CLAMP,
            )
            orbPaint.shader = accentOrb
            canvas.drawCircle(w * 0.85f, h * 0.16f, w * 0.65f, orbPaint)

            // Secondary pastel orb mid-left
            val midOrb = RadialGradient(
                w * 0.12f,
                h * 0.52f,
                w * 0.62f,
                intArrayOf(
                    ColorUtils.setAlphaComponent(theme.specialKeyBg, if (theme.isDark) 105 else 95),
                    Color.TRANSPARENT,
                ),
                null,
                Shader.TileMode.CLAMP,
            )
            orbPaint.shader = midOrb
            canvas.drawCircle(w * 0.12f, h * 0.52f, w * 0.62f, orbPaint)
            orbPaint.shader = null
        }
    }
}
