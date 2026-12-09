package com.nekofolio.type.ui

import android.content.Context
import android.content.SharedPreferences
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.text.Editable
import android.text.Spannable
import android.text.SpannableStringBuilder
import android.text.TextWatcher
import android.text.style.BackgroundColorSpan
import android.text.style.ForegroundColorSpan
import android.view.Gravity
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.nekofolio.type.BuildConfig
import com.nekofolio.type.model.HardwareOsProfile
import com.nekofolio.type.model.LessonVocabItem
import com.nekofolio.type.model.TypeCurriculum
import com.nekofolio.type.model.TypeKeySpec
import com.nekofolio.type.model.TypeLayoutSpec
import com.nekofolio.type.model.TypeLessonModule
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.util.Locale
import java.util.zip.GZIPInputStream

class MainActivity : AppCompatActivity(), TextToSpeech.OnInitListener {

    private lateinit var prefs: SharedPreferences
    private var tts: TextToSpeech? = null
    private var ttsReady = false

    private var activeTab = "practice" // practice | writing | phonics | mastery
    private var layoutId = "flow-en"
    private var lessonId = "flow-home-1"
    private var itemIdx = 0
    private var drillIdx = 0
    private var typedBuffer = ""
    private var totalKeys = 0
    private var errorKeys = 0
    private var streak = 0
    private var bestWpm = 0
    private var completedCount = 0
    private var startMs = 0L
    private var shiftActive = false
    private var isUkAccent = false
    private var voiceRate = 1.0f
    private var autoVoice = true
    private var remapPhysical = true
    private var deviceProfile = "tablet"
    private var osRegion = "win-us"
    private var showNumberRow = true
    private var showPhysHints = true
    private var sceneTheme = "liquid-glass"
    private var accentColorHex = "#6366F1"

    private data class AutoDictEntry(val ipa: String, val mmPron: String, val pos: String, val meaningMy: String, val example: String)
    private val autoDict = HashMap<String, AutoDictEntry>()
    private var autoDictLoaded = false

    private val learnedWords = linkedSetOf<String>()
    private val weakKeys = linkedMapOf<String, Int>()

    // Dynamic UI Containers
    private lateinit var scenicBackdrop: ScenicBackdropView
    private lateinit var scenicOverlay: ScenicBackdropView
    private lateinit var rootContainer: LinearLayout
    private lateinit var tabBarWrap: LinearLayout
    private lateinit var panelPractice: LinearLayout
    private lateinit var panelWriting: LinearLayout
    private lateinit var panelPhonics: LinearLayout
    private lateinit var panelMastery: LinearLayout

    private lateinit var layoutPillsRow: LinearLayout
    private lateinit var lessonSpinner: Spinner
    private lateinit var statsTv: TextView
    private lateinit var layoutTipTv: TextView
    private lateinit var targetPromptTv: TextView
    private lateinit var practiceInput: EditText
    private lateinit var autoDictQueryEt: EditText
    private lateinit var coachMeaningTv: TextView
    private lateinit var coachIpaTv: TextView
    private lateinit var coachTipTv: TextView
    private lateinit var coachExampleTv: TextView
    private lateinit var kbdHintTv: TextView
    private lateinit var osModsTv: TextView
    private lateinit var kbdRowsWrap: LinearLayout

    private var updatingInputInternally = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        prefs = getSharedPreferences("nekotype_prefs_v1", Context.MODE_PRIVATE)
        loadPersistedStats()
        tts = TextToSpeech(this, this)

        buildRootUi()
        scenicBackdrop = ScenicBackdropView(this, overlayOnly = false)
        scenicOverlay = ScenicBackdropView(this, overlayOnly = true).apply {
            isClickable = false
            isFocusable = false
        }
        val rootFrame = FrameLayout(this).apply {
            addView(scenicBackdrop, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            addView(rootContainer, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            addView(scenicOverlay, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        }
        setContentView(rootFrame)

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { v, insets ->
            val sysBars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(sysBars.left, sysBars.top, sysBars.right, sysBars.bottom)
            insets
        }

        renderTabVisibility()
        renderPracticeScreen()
        renderWritingTab()
        renderPhonicsTab()
        renderMasteryTab()
        loadAutoDictAsync()
    }

    private fun loadAutoDictAsync() {
        Thread {
            try {
                assets.open("ornagai-core-en-my.tsv.gz").use { raw ->
                    GZIPInputStream(raw).use { gz ->
                        BufferedReader(InputStreamReader(gz, Charsets.UTF_8)).use { br ->
                            var line: String? = br.readLine()
                            while (line != null) {
                                val parts = line.split("\t")
                                if (parts.size >= 4) {
                                    val w = parts[0].trim().lowercase()
                                    if (w.isNotEmpty() && !autoDict.containsKey(w)) {
                                        val ipaRaw = parts[1]
                                        val m = Regex("\\[([^\\]]+)]").find(ipaRaw)
                                        val mmPron = m?.groupValues?.getOrNull(1) ?: ""
                                        val ipa = ipaRaw.replace(Regex("\\[[^\\]]+]"), "").trim()
                                        autoDict[w] = AutoDictEntry(ipa, mmPron, parts[2], parts[3], parts.getOrElse(4) { "" })
                                    }
                                }
                                line = br.readLine()
                            }
                        }
                    }
                }
                autoDictLoaded = autoDict.isNotEmpty()
                runOnUiThread { renderPracticeScreen() }
            } catch (_: Exception) {
            }
        }.start()
    }

    private fun lookupAutoDict(wordRaw: String): Pair<String, AutoDictEntry>? {
        if (!autoDictLoaded) return null
        val clean = wordRaw.lowercase().trim { !it.isLetter() }
        if (clean.isEmpty()) return null
        autoDict[clean]?.let { return clean to it }
        val candidates = buildList {
            if (clean.endsWith("ies") && clean.length > 4) add(clean.dropLast(3) + "y")
            if (clean.endsWith("es") && clean.length > 3) add(clean.dropLast(2))
            if (clean.endsWith("s") && clean.length > 3) add(clean.dropLast(1))
            if (clean.endsWith("ed") && clean.length > 4) { add(clean.dropLast(2)); add(clean.dropLast(1)) }
            if (clean.endsWith("ing") && clean.length > 5) { add(clean.dropLast(3)); add(clean.dropLast(3) + "e") }
        }
        for (c in candidates) {
            autoDict[c]?.let { return c to it }
        }
        return null
    }

    private fun activeCursorWord(text: String, pos: Int): String {
        if (text.isEmpty()) return ""
        val idx = pos.coerceIn(0, text.lastIndex)
        var s = idx
        while (s > 0 && (text[s - 1].isLetter() || text[s - 1] == '\'' || text[s - 1] == '-')) s--
        var e = idx
        while (e < text.length && (text[e].isLetter() || text[e] == '\'' || text[e] == '-')) e++
        return if (e > s) text.substring(s, e) else ""
    }

    override fun onInit(status: Int) {
        ttsReady = status == TextToSpeech.SUCCESS
        if (ttsReady) {
            tts?.language = if (isUkAccent) Locale.UK else Locale.US
        }
    }

    override fun onDestroy() {
        tts?.stop()
        tts?.shutdown()
        super.onDestroy()
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun isTabletEditionOrScreen(): Boolean =
        BuildConfig.IS_TABLET_EDITION || resources.configuration.smallestScreenWidthDp >= 580

    private fun isWideTabletWorkspace(): Boolean =
        BuildConfig.IS_TABLET_EDITION && resources.configuration.screenWidthDp >= 640 ||
            resources.configuration.screenWidthDp >= 720

    private fun loadPersistedStats() {
        layoutId = prefs.getString("layoutId", "flow-en") ?: "flow-en"
        lessonId = prefs.getString("lessonId", "flow-home-1") ?: "flow-home-1"
        val defaultDev = if (isTabletEditionOrScreen()) "tablet" else "laptop"
        deviceProfile = prefs.getString("deviceProfile", defaultDev) ?: defaultDev
        osRegion = prefs.getString("osRegion", "win-us") ?: "win-us"
        sceneTheme = prefs.getString("sceneTheme", "liquid-glass") ?: "liquid-glass"
        accentColorHex = prefs.getString("accentColorHex", "#6366F1") ?: "#6366F1"
        showNumberRow = prefs.getBoolean("showNumberRow", true)
        showPhysHints = prefs.getBoolean("showPhysHints", true)
        bestWpm = prefs.getInt("bestWpm", 0)
        completedCount = prefs.getInt("completedCount", 0)
        try {
            val arr = JSONArray(prefs.getString("learnedWords", "[]") ?: "[]")
            for (i in 0 until arr.length()) learnedWords.add(arr.getString(i))
            val obj = JSONObject(prefs.getString("weakKeys", "{}") ?: "{}")
            for (k in obj.keys()) weakKeys[k] = obj.getInt(k)
        } catch (_: Exception) {
        }
    }

    private fun saveStats() {
        val arr = JSONArray()
        learnedWords.forEach { arr.put(it) }
        val obj = JSONObject()
        weakKeys.forEach { (k, v) -> obj.put(k, v) }
        prefs.edit()
            .putString("layoutId", layoutId)
            .putString("lessonId", lessonId)
            .putString("deviceProfile", deviceProfile)
            .putString("osRegion", osRegion)
            .putString("sceneTheme", sceneTheme)
            .putString("accentColorHex", accentColorHex)
            .putBoolean("showNumberRow", showNumberRow)
            .putBoolean("showPhysHints", showPhysHints)
            .putInt("bestWpm", bestWpm)
            .putInt("completedCount", completedCount)
            .putString("learnedWords", arr.toString())
            .putString("weakKeys", obj.toString())
            .apply()
    }

    private fun currentLayout(): TypeLayoutSpec =
        TypeCurriculum.LAYOUTS.firstOrNull { it.id == layoutId } ?: TypeCurriculum.LAYOUTS.first()

    private fun currentLesson(): TypeLessonModule =
        TypeCurriculum.LESSONS.firstOrNull { it.id == lessonId } ?: TypeCurriculum.LESSONS.first()

    private fun currentItem(): LessonVocabItem {
        val items = currentLesson().items
        return items[itemIdx % items.size]
    }

    private fun speak(text: String, rate: Float = voiceRate) {
        if (!ttsReady || text.isBlank()) return
        tts?.language = if (isUkAccent) Locale.UK else Locale.US
        tts?.setSpeechRate(rate)
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "nt_${System.currentTimeMillis()}")
    }

    private fun cardBg(bgColor: Int, strokeColor: Int = Color.parseColor("#E2E8F0"), radiusDp: Int = 14): GradientDrawable {
        return GradientDrawable().apply {
            setColor(bgColor)
            setStroke(dp(1), strokeColor)
            cornerRadius = dp(radiusDp).toFloat()
        }
    }

    private fun buildRootUi() {
        rootContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.TRANSPARENT)
        }

        // Top Bar
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.argb(145, 255, 255, 255))
            setPadding(dp(14), dp(12), dp(14), dp(8))
        }
        val titleTv = TextView(this).apply {
            text = if (BuildConfig.IS_TABLET_EDITION) "📱 NekoType Tablet · Dual-Pane Coach" else "🌊 NekoType · Keyboard & English Coach"
            textSize = 18f
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.parseColor("#0F172A"))
        }
        val subTv = TextView(this).apply {
            text = "Neko Flow Duo Training · English Writing · IPA & Burmese Pronunciation"
            textSize = 12f
            setTextColor(Color.parseColor("#64748B"))
        }
        header.addView(titleTv)
        header.addView(subTv)

        val tabScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        tabBarWrap = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(8), 0, 0)
        }
        val tabs = listOf(
            "practice" to "⌨️ Practice",
            "writing" to "✍️ Writing",
            "phonics" to "🔊 Phonics",
            "mastery" to "📊 Vocab & Heatmap"
        )
        tabs.forEach { (id, label) ->
            val btn = Button(this).apply {
                text = label
                textSize = 12.5f
                isAllCaps = false
                tag = id
                setPadding(dp(12), dp(4), dp(12), dp(4))
                setOnClickListener {
                    activeTab = id
                    renderTabVisibility()
                    if (id == "mastery") renderMasteryTab()
                }
            }
            val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            lp.marginEnd = dp(6)
            tabBarWrap.addView(btn, lp)
        }
        tabScroll.addView(tabBarWrap)
        header.addView(tabScroll)
        rootContainer.addView(header)

        // Scrollable Body
        val bodyScroll = ScrollView(this).apply {
            isFillViewport = true
        }
        val bodyWrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12), dp(10), dp(12), dp(18))
        }

        panelPractice = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        panelWriting = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        panelPhonics = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        panelMastery = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

        buildPracticePanel()
        bodyWrap.addView(panelPractice)
        bodyWrap.addView(panelWriting)
        bodyWrap.addView(panelPhonics)
        bodyWrap.addView(panelMastery)
        bodyScroll.addView(bodyWrap)
        rootContainer.addView(bodyScroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
    }

    private fun renderTabVisibility() {
        for (i in 0 until tabBarWrap.childCount) {
            val btn = tabBarWrap.getChildAt(i) as? Button ?: continue
            val selected = btn.tag == activeTab
            btn.background = cardBg(
                if (selected) Color.parseColor("#6366F1") else Color.parseColor("#F1F5F9"),
                if (selected) Color.parseColor("#6366F1") else Color.parseColor("#CBD5E1"),
                99
            )
            btn.setTextColor(if (selected) Color.WHITE else Color.parseColor("#0F172A"))
        }
        panelPractice.visibility = if (activeTab == "practice") View.VISIBLE else View.GONE
        panelWriting.visibility = if (activeTab == "writing") View.VISIBLE else View.GONE
        panelPhonics.visibility = if (activeTab == "phonics") View.VISIBLE else View.GONE
        panelMastery.visibility = if (activeTab == "mastery") View.VISIBLE else View.GONE
    }

    private fun buildPracticePanel() {
        val layoutScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        layoutPillsRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        layoutScroll.addView(layoutPillsRow)
        panelPractice.addView(layoutScroll)

        lessonSpinner = Spinner(this).apply {
            val names = TypeCurriculum.LESSONS.map { "${it.level} — ${it.title}" }
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, names)
            onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                    val chosen = TypeCurriculum.LESSONS.getOrNull(position) ?: return
                    if (chosen.id != lessonId) {
                        lessonId = chosen.id
                        itemIdx = 0
                        typedBuffer = ""
                        saveStats()
                        renderPracticeScreen()
                    }
                }
                override fun onNothingSelected(parent: AdapterView<*>?) {}
            }
        }
        panelPractice.addView(lessonSpinner)

        // Audio / Accent / Remap Strip
        val optionRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(4), 0, dp(6))
        }
        val autoVoiceCb = CheckBox(this).apply {
            text = "Auto-Voice"
            textSize = 12f
            isChecked = autoVoice
            setOnCheckedChangeListener { _, isChecked -> autoVoice = isChecked }
        }
        val remapCb = CheckBox(this).apply {
            text = "HW Remap"
            textSize = 12f
            isChecked = remapPhysical
            setOnCheckedChangeListener { _, isChecked ->
                remapPhysical = isChecked
                renderKeyboardUi()
            }
        }
        val accentBtn = Button(this).apply {
            text = "🇺🇸 US"
            textSize = 12f
            isAllCaps = false
            setOnClickListener {
                isUkAccent = !isUkAccent
                text = if (isUkAccent) "🇬🇧 UK" else "🇺🇸 US"
                speak(currentItem().word)
            }
        }
        val speedBtn = Button(this).apply {
            text = "1.0×"
            textSize = 12f
            isAllCaps = false
            setOnClickListener {
                voiceRate = if (voiceRate > 0.9f) 0.70f else 1.0f
                text = if (voiceRate > 0.9f) "1.0×" else "0.7×"
                speak(currentItem().word)
            }
        }
        optionRow.addView(autoVoiceCb)
        optionRow.addView(remapCb)
        optionRow.addView(accentBtn)
        optionRow.addView(speedBtn)
        panelPractice.addView(optionRow)

        statsTv = TextView(this).apply {
            textSize = 13f
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.parseColor("#334155"))
            setPadding(dp(2), 0, dp(2), dp(6))
        }
        panelPractice.addView(statsTv)

        layoutTipTv = TextView(this).apply {
            textSize = 12.5f
            setTextColor(Color.parseColor("#4F46E5"))
            setPadding(0, 0, 0, dp(8))
        }
        panelPractice.addView(layoutTipTv)

        // Stage Card
        val stageCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg(Color.argb(140, 255, 255, 255), Color.argb(160, 203, 213, 225), 16)
            setPadding(dp(14), dp(14), dp(14), dp(14))
        }

        targetPromptTv = TextView(this).apply {
            textSize = 26f
            setTypeface(Typeface.MONOSPACE, Typeface.BOLD)
            setTextColor(Color.parseColor("#0F172A"))
            setPadding(dp(4), dp(6), dp(4), dp(8))
        }
        stageCard.addView(targetPromptTv)

        practiceInput = EditText(this).apply {
            hint = "Type with Neko Keyboard, Hardware Keyboard, or tap NekoType keys below…"
            textSize = 15f
            setSingleLine(true)
            setOnKeyListener { _, keyCode, event ->
                if (event.action == KeyEvent.ACTION_DOWN) {
                    if (keyCode == KeyEvent.KEYCODE_DEL) {
                        handleBackspace()
                        return@setOnKeyListener true
                    }
                    if (keyCode == KeyEvent.KEYCODE_ENTER) {
                        advanceToNextItem()
                        return@setOnKeyListener true
                    }
                    val unicode = event.unicodeChar
                    if (unicode > 0) {
                        val rawCh = unicode.toChar().toString()
                        val lay = currentLayout()
                        if (remapPhysical && lay.supportsPhysicalRemap) {
                            val mapped = findPhysicalMappedChar(lay, rawCh)
                            if (mapped != null) {
                                handleCharTyped(mapped)
                                return@setOnKeyListener true
                            }
                        }
                        handleCharTyped(rawCh)
                        return@setOnKeyListener true
                    }
                }
                false
            }
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
                override fun afterTextChanged(s: Editable?) {
                    if (updatingInputInternally) return
                    val txt = s?.toString() ?: ""
                    if (txt.length > typedBuffer.length) {
                        val added = txt.substring(typedBuffer.length)
                        added.forEach { handleCharTyped(it.toString()) }
                    }
                }
            })
        }
        stageCard.addView(practiceInput)

        val audioBtnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(6), 0, dp(8))
        }
        val listenBtn = Button(this).apply {
            text = "🔊 Listen"
            isAllCaps = false
            setOnClickListener { speak(currentItem().word, voiceRate) }
        }
        val slowBtn = Button(this).apply {
            text = "🐢 Slow"
            isAllCaps = false
            setOnClickListener { speak(currentItem().word, 0.65f) }
        }
        val nextBtn = Button(this).apply {
            text = "Next →"
            isAllCaps = false
            setOnClickListener { advanceToNextItem() }
        }
        val custToggleBtn = Button(this).apply {
            text = "⚙️ Customize ▾"
            isAllCaps = false
        }
        audioBtnRow.addView(listenBtn)
        audioBtnRow.addView(slowBtn)
        audioBtnRow.addView(nextBtn)
        audioBtnRow.addView(custToggleBtn)
        stageCard.addView(audioBtnRow)

        coachMeaningTv = TextView(this).apply {
            textSize = 14.5f
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.parseColor("#0F172A"))
        }
        coachIpaTv = TextView(this).apply {
            textSize = 13f
            setTextColor(Color.parseColor("#4F46E5"))
            setPadding(0, dp(2), 0, dp(2))
        }
        stageCard.addView(coachMeaningTv)
        stageCard.addView(coachIpaTv)

        val stageLp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        stageLp.bottomMargin = dp(8)

        // Interactive On-Screen Finger-Zone Keyboard (Directly below Prompt & Input!)
        val kbdCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg(Color.argb(145, 255, 255, 255), Color.argb(160, 203, 213, 225), 16)
            setPadding(dp(8), dp(8), dp(8), dp(8))
        }
        kbdHintTv = TextView(this).apply {
            textSize = 12f
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.parseColor("#4338CA"))
            setPadding(dp(4), 0, dp(4), dp(6))
        }
        kbdRowsWrap = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        kbdCard.addView(kbdHintTv)
        kbdCard.addView(kbdRowsWrap)

        val fnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(0, dp(6), 0, 0)
        }
        val spaceBtn = Button(this).apply {
            text = "Space · နေရာခြား"
            isAllCaps = false
            setOnClickListener { handleCharTyped(" ") }
        }
        fnRow.addView(spaceBtn, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        kbdCard.addView(fnRow)
        val kbdLp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        kbdLp.bottomMargin = dp(8)

        // Collapsible Keyboard Hardware, Region & Scene Customizer (Below Keyboard)
        val custRow = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            background = cardBg(Color.argb(175, 241, 245, 249), Color.parseColor("#CBD5E1"), 12)
            setPadding(dp(8), dp(6), dp(8), dp(6))
        }
        custToggleBtn.setOnClickListener {
            val open = custRow.visibility != View.VISIBLE
            custRow.visibility = if (open) View.VISIBLE else View.GONE
            custToggleBtn.text = if (open) "⚙️ Customize ▴" else "⚙️ Customize ▾"
        }
        osModsTv = TextView(this).apply {
            textSize = 11.5f
            setTextColor(Color.parseColor("#64748B"))
            setPadding(dp(4), 0, dp(4), dp(4))
        }
        val devSpinner = Spinner(this).apply {
            val devs = TypeCurriculum.DEVICE_PROFILES
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, devs.map { it.second })
            setSelection(devs.indexOfFirst { it.first == deviceProfile }.coerceAtLeast(0))
            onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                override fun onItemSelected(p: AdapterView<*>?, v: View?, pos: Int, id: Long) {
                    val chosen = devs.getOrNull(pos)?.first ?: return
                    if (chosen != deviceProfile) {
                        deviceProfile = chosen
                        saveStats()
                        renderKeyboardUi()
                    }
                }
                override fun onNothingSelected(p: AdapterView<*>?) {}
            }
        }
        val osSpinner = Spinner(this).apply {
            val oss = TypeCurriculum.OS_REGIONS
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, oss.map { it.label })
            setSelection(oss.indexOfFirst { it.id == osRegion }.coerceAtLeast(0))
            onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                override fun onItemSelected(p: AdapterView<*>?, v: View?, pos: Int, id: Long) {
                    val chosen = oss.getOrNull(pos)?.id ?: return
                    if (chosen != osRegion) {
                        osRegion = chosen
                        if (chosen == "generic-ime") remapPhysical = false
                        saveStats()
                        renderKeyboardUi()
                    }
                }
                override fun onNothingSelected(p: AdapterView<*>?) {}
            }
        }
        val custToggleRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            val numCb = CheckBox(this@MainActivity).apply {
                text = "1–0 / ၁–၀ Row"
                textSize = 12f
                isChecked = showNumberRow
                setOnCheckedChangeListener { _, checked -> showNumberRow = checked; saveStats(); renderKeyboardUi() }
            }
            val hintCb = CheckBox(this@MainActivity).apply {
                text = "Key Legends"
                textSize = 12f
                isChecked = showPhysHints
                setOnCheckedChangeListener { _, checked -> showPhysHints = checked; saveStats(); renderKeyboardUi() }
            }
            addView(numCb)
            addView(hintCb)
        }
        val themeSpinner = Spinner(this).apply {
            val themes = listOf(
                "liquid-glass" to "🫧 Liquid Glass Theme",
                "water" to "💧 Water Theme",
                "water-3d" to "🌊 3D Ocean Ripple",
                "forest" to "🌲 Forest Theme",
                "farmland" to "🌾 Farmland Theme",
                "anime" to "🌸 Anime Sakura Vibe",
                "japan" to "⛩️ Japan Zen Vibe",
                "minimal" to " Clean Apple"
            )
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, themes.map { it.second })
            setSelection(themes.indexOfFirst { it.first == sceneTheme }.coerceAtLeast(0))
            onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                override fun onItemSelected(p: AdapterView<*>?, v: View?, pos: Int, id: Long) {
                    val chosen = themes.getOrNull(pos)?.first ?: return
                    if (chosen != sceneTheme) {
                        sceneTheme = chosen
                        saveStats()
                        applyAndroidSceneTheme()
                        renderKeyboardUi()
                    }
                }
                override fun onNothingSelected(p: AdapterView<*>?) {}
            }
        }
        val colorSpinner = Spinner(this).apply {
            val colors = listOf(
                "#6366F1" to "🟣 Indigo Glow",
                "#007AFF" to "🔵 Apple Blue",
                "#06B6D4" to "🩵 Water Cyan",
                "#10B981" to "🟢 Forest Emerald",
                "#EC4899" to "🩷 Sakura Pink",
                "#F59E0B" to "🟡 Harvest Gold",
                "#E11D48" to "🔴 Torii Crimson"
            )
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, colors.map { it.second })
            setSelection(colors.indexOfFirst { it.first == accentColorHex }.coerceAtLeast(0))
            onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                override fun onItemSelected(p: AdapterView<*>?, v: View?, pos: Int, id: Long) {
                    val chosen = colors.getOrNull(pos)?.first ?: return
                    if (chosen != accentColorHex) {
                        accentColorHex = chosen
                        saveStats()
                        renderKeyboardUi()
                    }
                }
                override fun onNothingSelected(p: AdapterView<*>?) {}
            }
        }
        custRow.addView(osModsTv)
        custRow.addView(devSpinner)
        custRow.addView(osSpinner)
        custRow.addView(themeSpinner)
        custRow.addView(colorSpinner)
        custRow.addView(custToggleRow)
        val custLp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        custLp.bottomMargin = dp(8)

        // Writing Coach & Auto-Dict Search Card (Below Keyboard)
        val detailCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg(Color.argb(145, 255, 255, 255), Color.argb(160, 203, 213, 225), 14)
            setPadding(dp(12), dp(10), dp(12), dp(10))
        }
        coachTipTv = TextView(this).apply {
            textSize = 13f
            setTextColor(Color.parseColor("#334155"))
            setPadding(0, dp(2), 0, dp(4))
        }
        coachExampleTv = TextView(this).apply {
            textSize = 12.5f
            setTextColor(Color.parseColor("#475569"))
        }
        autoDictQueryEt = EditText(this).apply {
            hint = "🔍 Auto-Dict: စကားလုံးတစ်လုံး ရိုက်ရှာပါ…"
            textSize = 13f
            setSingleLine(true)
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, st: Int, c: Int, a: Int) {}
                override fun onTextChanged(s: CharSequence?, st: Int, b: Int, c: Int) {}
                override fun afterTextChanged(s: Editable?) { renderPracticeScreen() }
            })
        }
        detailCard.addView(autoDictQueryEt)
        detailCard.addView(coachTipTv)
        detailCard.addView(coachExampleTv)

        if (isWideTabletWorkspace()) {
            val topSplit = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                isBaselineAligned = false
            }
            val splitStageLp = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1.35f).apply {
                marginEnd = dp(8)
            }
            val splitDetailLp = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1.0f)
            topSplit.addView(stageCard, splitStageLp)
            topSplit.addView(detailCard, splitDetailLp)
            val splitRowLp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8)
            }
            panelPractice.addView(topSplit, splitRowLp)
            panelPractice.addView(kbdCard, kbdLp)
            panelPractice.addView(custRow, custLp)
        } else {
            panelPractice.addView(stageCard, stageLp)
            panelPractice.addView(kbdCard, kbdLp)
            panelPractice.addView(custRow, custLp)
            panelPractice.addView(detailCard)
        }
        applyAndroidSceneTheme()
    }

    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        if (::scenicOverlay.isInitialized) {
            when (ev.actionMasked) {
                MotionEvent.ACTION_DOWN -> scenicOverlay.triggerTouchFx(ev.rawX, ev.rawY, true)
                MotionEvent.ACTION_MOVE -> scenicOverlay.triggerTouchFx(ev.rawX, ev.rawY, false)
            }
        }
        return super.dispatchTouchEvent(ev)
    }

    private fun applyAndroidSceneTheme() {
        if (::scenicBackdrop.isInitialized) {
            scenicBackdrop.setTheme(sceneTheme)
        }
        if (::scenicOverlay.isInitialized) {
            scenicOverlay.setTheme(sceneTheme)
        }
        rootContainer.setBackgroundColor(Color.TRANSPARENT)
    }

    private fun activeOsProfile(): HardwareOsProfile =
        TypeCurriculum.OS_REGIONS.firstOrNull { it.id == osRegion } ?: TypeCurriculum.OS_REGIONS.first()

    private fun activeRowsForLayout(layout: TypeLayoutSpec): List<List<TypeKeySpec>> {
        if (!showNumberRow) return layout.rows
        val numRow = TypeCurriculum.NUMBER_ROWS[if (layout.lang == "my") "my" else "en"] ?: return layout.rows
        return listOf(numRow) + layout.rows
    }

    private fun findPhysicalMappedChar(layout: TypeLayoutSpec, physInput: String): String? {
        val normalized = activeOsProfile().physAliases[physInput] ?: physInput
        for (row in activeRowsForLayout(layout)) {
            for (k in row) {
                if (k.phys.equals(normalized, ignoreCase = false)) return k.ch
                if (k.phys.uppercase() == normalized) return k.shift
            }
        }
        return null
    }

    private fun renderLayoutPills() {
        layoutPillsRow.removeAllViews()
        TypeCurriculum.LAYOUTS.forEach { lay ->
            val selected = lay.id == layoutId
            val btn = Button(this).apply {
                text = lay.name
                textSize = 12f
                isAllCaps = false
                background = cardBg(
                    if (selected) Color.parseColor("#6366F1") else Color.WHITE,
                    if (selected) Color.parseColor("#6366F1") else Color.parseColor("#CBD5E1"),
                    12
                )
                setTextColor(if (selected) Color.WHITE else Color.parseColor("#0F172A"))
                setOnClickListener {
                    layoutId = lay.id
                    val matchIdx = TypeCurriculum.LESSONS.indexOfFirst {
                        if (lay.lang == "my") it.track == "myanmar" else it.track != "myanmar"
                    }
                    if (matchIdx >= 0 && (lay.lang == "my") != (currentLesson().track == "myanmar")) {
                        lessonId = TypeCurriculum.LESSONS[matchIdx].id
                        lessonSpinner.setSelection(matchIdx)
                        itemIdx = 0
                    }
                    typedBuffer = ""
                    startMs = 0L
                    saveStats()
                    renderPracticeScreen()
                }
            }
            val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            lp.marginEnd = dp(6)
            layoutPillsRow.addView(btn, lp)
        }
    }

    private fun renderPracticeScreen() {
        renderLayoutPills()
        val lay = currentLayout()
        val lesson = currentLesson()
        val item = currentItem()

        val lIdx = TypeCurriculum.LESSONS.indexOfFirst { it.id == lesson.id }
        if (lIdx >= 0 && lessonSpinner.selectedItemPosition != lIdx) {
            lessonSpinner.setSelection(lIdx)
        }

        layoutTipTv.text = "💡 ${lay.tipMy}"

        val mins = if (startMs > 0L) maxOf(0.05, (System.currentTimeMillis() - startMs) / 60000.0) else 0.0
        val wpm = if (mins > 0.0) ((maxOf(0, totalKeys - errorKeys) / 5.0) / mins).toInt() else 0
        val acc = if (totalKeys > 0) maxOf(0, (((totalKeys - errorKeys).toDouble() / totalKeys) * 100).toInt()) else 100
        if (wpm > bestWpm && totalKeys >= 10) {
            bestWpm = wpm
            saveStats()
        }
        statsTv.text = "Speed: $wpm WPM · Acc: $acc% (Goal 95%+) · Streak: $streak 🔥 · Learned: ${learnedWords.size}"

        targetPromptTv.textSize = if (item.word.length > 48) 17f else 26f
        // Highlight target characters
        val ssb = SpannableStringBuilder(item.word)
        for (i in item.word.indices) {
            if (i < typedBuffer.length) {
                val ok = charsMatch(item.word[i].toString(), typedBuffer[i].toString())
                ssb.setSpan(
                    ForegroundColorSpan(if (ok) Color.parseColor("#059669") else Color.parseColor("#DC2626")),
                    i,
                    i + 1,
                    Spannable.SPAN_EXCLUSIVE_EXCLUSIVE
                )
            } else if (i == typedBuffer.length) {
                ssb.setSpan(BackgroundColorSpan(Color.parseColor("#6366F1")), i, i + 1, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
                ssb.setSpan(ForegroundColorSpan(Color.WHITE), i, i + 1, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
            } else {
                ssb.setSpan(ForegroundColorSpan(Color.parseColor("#64748B")), i, i + 1, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
        }
        targetPromptTv.text = ssb

        updatingInputInternally = true
        practiceInput.setText(typedBuffer)
        practiceInput.setSelection(typedBuffer.length)
        updatingInputInternally = false

        val queryTxt = if (::autoDictQueryEt.isInitialized) autoDictQueryEt.text?.toString()?.trim().orEmpty() else ""
        val cursorWord = if (lesson.track != "myanmar") activeCursorWord(item.word, typedBuffer.length) else ""
        val isGeneric = item.meaningMy.startsWith("တိကျမှု") || item.meaningMy.startsWith("စာကြောင်း/စာပိုဒ်")
        val dictHit = when {
            queryTxt.isNotEmpty() -> lookupAutoDict(queryTxt)
            isGeneric && cursorWord.isNotEmpty() -> lookupAutoDict(cursorWord)
            else -> null
        }

        if (dictHit != null) {
            val (w, entry) = dictHit
            coachMeaningTv.text = "📖 $w (${entry.pos}) — ${entry.meaningMy}"
            coachIpaTv.text = "${entry.ipa.ifEmpty { item.ipa }} · 🔊 ${entry.mmPron.ifEmpty { item.mmPron }}"
            coachExampleTv.text = if (entry.example.isNotEmpty()) "Example: ${entry.example}\n(${item.exampleMy})" else "Example: ${item.example}\n(${item.exampleMy})"
        } else {
            coachMeaningTv.text = if (item.word.length > 52) item.meaningMy else "${item.word} (${item.pos}) — ${item.meaningMy}"
            coachIpaTv.text = "${item.ipa} · 🔊 ${item.mmPron}"
            coachExampleTv.text = "Example: ${item.example}\n(${item.exampleMy})"
        }
        coachTipTv.text = "✍️ ${item.writingTipMy}"

        renderKeyboardUi()
    }

    private fun makeInlineAndroidFnBtn(label: String, isNext: Boolean, accentInt: Int, weight: Float, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            textSize = 11.5f
            gravity = Gravity.CENTER
            setTypeface(null, Typeface.BOLD)
            background = cardBg(
                if (isNext) accentInt else Color.parseColor("#E2E8F0"),
                if (isNext) accentInt else Color.parseColor("#94A3B8"),
                if (deviceProfile == "desktop") 6 else 10
            )
            setTextColor(if (isNext) Color.WHITE else Color.parseColor("#0F172A"))
            setPadding(dp(3), dp(8), dp(3), dp(8))
            setOnClickListener { onClick() }
        }.also {
            val lp = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, weight)
            lp.setMargins(dp(2), dp(1), dp(2), dp(1))
            it.layoutParams = lp
        }
    }

    private fun renderKeyboardUi() {
        val lay = currentLayout()
        val osProf = activeOsProfile()
        val accentInt = try { Color.parseColor(accentColorHex) } catch (_: Exception) { Color.parseColor("#6366F1") }
        val item = currentItem()
        val nextCh = if (typedBuffer.length < item.word.length) item.word[typedBuffer.length].toString() else ""
        val rows = activeRowsForLayout(lay)
        val nextSpec = rows.flatten().firstOrNull { it.ch == nextCh || it.shift == nextCh }

        osModsTv.text = "${osProf.label} · ${osProf.bottomMods}\n💡 ${osProf.noteMy}"

        kbdHintTv.text = when {
            nextCh.isEmpty() -> "✓ Word Complete!"
            nextSpec != null -> {
                val fn = TypeCurriculum.FINGER_NAMES_MY[nextSpec.finger] ?: ""
                val hwNote = if (remapPhysical && nextSpec.phys != nextSpec.ch) " [HW Key: ${nextSpec.phys.uppercase()}]" else ""
                "Next: \"$nextCh\"$hwNote · $fn"
            }
            nextCh == " " -> "Next: Space · နေရာခြား"
            else -> "Next: \"$nextCh\""
        }

        val topPadDp = when (deviceProfile) {
            "desktop" -> 8
            "laptop" -> 5
            else -> 7
        }
        kbdRowsWrap.removeAllViews()
        rows.forEachIndexed { rIdx, row ->
            val rowLayout = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER
                setPadding(0, dp(2), 0, dp(2))
            }
            val isTopLetter = if (showNumberRow) rIdx == 1 else rIdx == 0
            val isHomeRow = if (showNumberRow) rIdx == 2 else rIdx == 1
            val isBottomLetter = if (showNumberRow) rIdx == 3 else rIdx == 2

            if (isBottomLetter) {
                rowLayout.addView(
                    makeInlineAndroidFnBtn(osProf.shiftLabel, shiftActive, accentInt, 1.35f) {
                        shiftActive = !shiftActive
                        renderKeyboardUi()
                    }
                )
            }

            row.forEach { key ->
                val isNext = nextCh.isNotEmpty() && (key.ch == nextCh || key.shift == nextCh)
                val fColor = TypeCurriculum.FINGER_COLORS[key.finger] ?: Color.GRAY
                val displayChar = if (shiftActive) key.shift else key.ch
                val keyBtn = TextView(this).apply {
                    text = if (showPhysHints && remapPhysical && key.phys != key.ch) "$displayChar\n${key.phys.uppercase()}" else displayChar
                    textSize = if (showPhysHints && remapPhysical && key.phys != key.ch) 12.5f else 15f
                    setLineSpacing(dp(2).toFloat(), 1f)
                    gravity = Gravity.CENTER
                    setTypeface(null, Typeface.BOLD)
                    background = cardBg(
                        if (isNext) accentInt else Color.argb(150, 255, 255, 255),
                        if (isNext) accentInt else fColor,
                        if (deviceProfile == "desktop") 6 else 10
                    )
                    setTextColor(if (isNext) Color.WHITE else Color.parseColor("#0F172A"))
                    setPadding(dp(2), dp(topPadDp), dp(2), dp(topPadDp))
                    setOnClickListener {
                        val emit = if (shiftActive) key.shift else key.ch
                        handleCharTyped(emit)
                        if (shiftActive) {
                            shiftActive = false
                            renderKeyboardUi()
                        }
                    }
                }
                val lp = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                lp.setMargins(dp(2), dp(1), dp(2), dp(1))
                rowLayout.addView(keyBtn, lp)
            }

            if ((showNumberRow && rIdx == 0) || (!showNumberRow && isTopLetter)) {
                rowLayout.addView(makeInlineAndroidFnBtn(osProf.backLabel, false, accentInt, 1.35f) { handleBackspace() })
            }
            if (isHomeRow) {
                rowLayout.addView(makeInlineAndroidFnBtn(osProf.enterLabel, false, accentInt, 1.35f) { advanceToNextItem() })
            }
            if (isBottomLetter) {
                rowLayout.addView(
                    makeInlineAndroidFnBtn(osProf.shiftLabel, shiftActive, accentInt, 1.35f) {
                        shiftActive = !shiftActive
                        renderKeyboardUi()
                    }
                )
            }

            kbdRowsWrap.addView(rowLayout)
        }
    }

    private fun charsMatch(expected: String, typed: String): Boolean {
        if (expected == typed) return true
        val quotes = setOf("\"", "\u201C", "\u201D")
        val apostrophes = setOf("'", "\u2018", "\u2019")
        val dashes = setOf("-", "\u2014", "\u2013")
        val spaces = setOf(" ", "\u00A0")
        return (expected in quotes && typed in quotes) ||
            (expected in apostrophes && typed in apostrophes) ||
            (expected in dashes && typed in dashes) ||
            (expected in spaces && typed in spaces)
    }

    private fun handleCharTyped(ch: String) {
        if (startMs == 0L) startMs = System.currentTimeMillis()
        val item = currentItem()
        if (typedBuffer.length >= item.word.length) return
        val expected = item.word[typedBuffer.length].toString()

        totalKeys += 1
        if (charsMatch(expected, ch)) {
            typedBuffer += expected
            streak += 1
        } else {
            errorKeys += 1
            streak = 0
            weakKeys[expected] = (weakKeys[expected] ?: 0) + 1
            saveStats()
        }

        if (typedBuffer.length >= item.word.length) {
            learnedWords.add(item.word)
            completedCount += 1
            saveStats()
            if (autoVoice && currentLesson().track != "myanmar" && item.word.length <= 120) {
                speak(item.word, voiceRate)
            }
            targetPromptTv.postDelayed({ advanceToNextItem() }, 350L)
        }
        renderPracticeScreen()
    }

    private fun handleBackspace() {
        if (typedBuffer.isNotEmpty()) {
            typedBuffer = typedBuffer.dropLast(1)
            renderPracticeScreen()
        }
    }

    private fun advanceToNextItem() {
        itemIdx = (itemIdx + 1) % currentLesson().items.size
        typedBuffer = ""
        renderPracticeScreen()
    }

    private fun renderWritingTab() {
        panelWriting.removeAllViews()
        val header = TextView(this).apply {
            text = "✍️ English Writing & Grammar Coach (အင်္ဂလိပ်စာရေးနည်း)"
            textSize = 17f
            setTypeface(null, Typeface.BOLD)
            setPadding(0, 0, 0, dp(8))
        }
        panelWriting.addView(header)

        TypeCurriculum.WRITING_RULES.forEach { rule ->
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = cardBg(Color.WHITE, Color.parseColor("#CBD5E1"), 14)
                setPadding(dp(12), dp(10), dp(12), dp(10))
            }
            card.addView(TextView(this).apply {
                text = rule.title
                textSize = 14.5f
                setTypeface(null, Typeface.BOLD)
            })
            card.addView(TextView(this).apply {
                text = "${rule.ruleMy}\n✗ ${rule.bad}\n✓ ${rule.good}\n💡 ${rule.explainMy}"
                textSize = 13f
                setPadding(0, dp(4), 0, 0)
            })
            val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            lp.bottomMargin = dp(8)
            panelWriting.addView(card, lp)
        }

        val drillCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg(Color.WHITE, Color.parseColor("#6366F1"), 14)
            setPadding(dp(12), dp(12), dp(12), dp(12))
        }
        val promptTv = TextView(this).apply {
            textSize = 14f
            setTypeface(null, Typeface.BOLD)
        }
        val inputEt = EditText(this).apply { hint = "Write the English sentence here…" }
        val feedbackTv = TextView(this).apply { textSize = 13f }

        fun syncDrill() {
            val d = TypeCurriculum.WRITING_DRILLS[drillIdx % TypeCurriculum.WRITING_DRILLS.size]
            promptTv.text = "🧪 Drill: ${d.promptMy}"
            inputEt.setText("")
            feedbackTv.text = ""
        }
        syncDrill()

        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        row.addView(Button(this).apply {
            text = "✓ Check & Speak"
            isAllCaps = false
            setOnClickListener {
                val d = TypeCurriculum.WRITING_DRILLS[drillIdx % TypeCurriculum.WRITING_DRILLS.size]
                val user = inputEt.text.toString().trim().trimEnd('.', '!', '?')
                val targetClean = d.target.trim().trimEnd('.', '!', '?')
                feedbackTv.text = if (user.equals(targetClean, ignoreCase = true)) {
                    "✓ Excellent! \"${d.target}\" — ${d.explain}"
                } else {
                    "Model: \"${d.target}\" · ${d.explain}"
                }
                speak(d.target, voiceRate)
            }
        })
        row.addView(Button(this).apply {
            text = "Next Drill →"
            isAllCaps = false
            setOnClickListener {
                drillIdx += 1
                syncDrill()
            }
        })

        drillCard.addView(promptTv)
        drillCard.addView(inputEt)
        drillCard.addView(row)
        drillCard.addView(feedbackTv)
        panelWriting.addView(drillCard)
    }

    private fun renderPhonicsTab() {
        panelPhonics.removeAllViews()
        panelPhonics.addView(TextView(this).apply {
            text = "🔊 English Pronunciation & Phonics Lab"
            textSize = 17f
            setTypeface(null, Typeface.BOLD)
            setPadding(0, 0, 0, dp(8))
        })

        TypeCurriculum.PHONICS_LAB.forEach { grp ->
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = cardBg(Color.WHITE, Color.parseColor("#CBD5E1"), 14)
                setPadding(dp(12), dp(10), dp(12), dp(10))
            }
            card.addView(TextView(this).apply {
                text = "${grp.symbol} · ${grp.title}"
                textSize = 14.5f
                setTypeface(null, Typeface.BOLD)
            })
            card.addView(TextView(this).apply {
                text = grp.howMy
                textSize = 12.5f
                setPadding(0, dp(3), 0, dp(6))
            })
            grp.pairs.forEach { p ->
                val pRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(0, dp(3), 0, dp(3))
                }
                pRow.addView(TextView(this).apply {
                    text = "${p.word} ${p.ipa} (${p.mmPron})\n${p.meaningMy} · ${p.contrast}"
                    textSize = 12.5f
                }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
                pRow.addView(Button(this).apply {
                    text = "🔊"
                    setOnClickListener { speak(p.word, voiceRate) }
                })
                pRow.addView(Button(this).apply {
                    text = "🐢"
                    setOnClickListener { speak(p.word, 0.65f) }
                })
                card.addView(pRow)
            }
            val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            lp.bottomMargin = dp(8)
            panelPhonics.addView(card, lp)
        }

        // Custom English Pronouncer
        val pronCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg(Color.WHITE, Color.parseColor("#6366F1"), 14)
            setPadding(dp(12), dp(12), dp(12), dp(12))
        }
        val pronEt = EditText(this).apply {
            setText("Pronunciation takes regular practice.")
        }
        val pronBtns = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        pronBtns.addView(Button(this).apply {
            text = "🔊 Speak Normal"
            isAllCaps = false
            setOnClickListener { speak(pronEt.text.toString(), voiceRate) }
        })
        pronBtns.addView(Button(this).apply {
            text = "🐢 Speak Slow"
            isAllCaps = false
            setOnClickListener { speak(pronEt.text.toString(), 0.65f) }
        })
        pronCard.addView(TextView(this).apply {
            text = "🎙️ Custom English Word / Sentence Pronouncer"
            setTypeface(null, Typeface.BOLD)
        })
        pronCard.addView(pronEt)
        pronCard.addView(pronBtns)
        panelPhonics.addView(pronCard)
    }

    private fun renderMasteryTab() {
        panelMastery.removeAllViews()
        panelMastery.addView(TextView(this).apply {
            text = "📊 Mastery, Weak Keys & Learned Vocab"
            textSize = 17f
            setTypeface(null, Typeface.BOLD)
            setPadding(0, 0, 0, dp(8))
        })

        val summaryTv = TextView(this).apply {
            text = "Completed Items: $completedCount\nBest Speed: $bestWpm WPM\nLearned Vocabulary: ${learnedWords.size} words"
            textSize = 14f
            background = cardBg(Color.WHITE, Color.parseColor("#CBD5E1"), 14)
            setPadding(dp(12), dp(10), dp(12), dp(10))
        }
        panelMastery.addView(summaryTv)

        val weakSummary = if (weakKeys.isEmpty()) {
            "No weak keys yet — start typing!"
        } else {
            weakKeys.entries.sortedByDescending { it.value }.take(12).joinToString(" · ") { "\"${it.key}\" (${it.value})" }
        }
        val weakTv = TextView(this).apply {
            text = "🔥 Weak Keys:\n$weakSummary"
            textSize = 13.5f
            background = cardBg(Color.WHITE, Color.parseColor("#FECACA"), 14)
            setPadding(dp(12), dp(10), dp(12), dp(10))
        }
        val wkLp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        wkLp.topMargin = dp(8)
        panelMastery.addView(weakTv, wkLp)

        panelMastery.addView(Button(this).apply {
            text = "↺ Reset Stats"
            isAllCaps = false
            setOnClickListener {
                weakKeys.clear()
                learnedWords.clear()
                completedCount = 0
                bestWpm = 0
                saveStats()
                renderMasteryTab()
                renderPracticeScreen()
            }
        })
    }
}
