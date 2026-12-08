package com.nekofolio.wiki.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.text.Editable
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.TextPaint
import android.text.TextWatcher
import android.text.method.LinkMovementMethod
import android.text.style.ClickableSpan
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import com.google.android.material.chip.Chip
import com.google.android.material.chip.ChipGroup
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.tabs.TabLayout
import com.nekofolio.wiki.BuildConfig
import com.nekofolio.wiki.model.GlossaryEntry
import com.nekofolio.wiki.model.WikiArticle
import com.nekofolio.wiki.model.WikiSection
import com.nekofolio.wiki.model.WikiWiktionary
import com.nekofolio.wiki.vault.WikiVault
import java.util.Locale
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity(), TextToSpeech.OnInitListener {

    private lateinit var vault: WikiVault
    private lateinit var pyidaungsuTypeface: Typeface
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var isSpeaking = false

    private var selectedCategory = "all"
    private var selectedScope = "all"
    private var readingMode = "bilingual" // bilingual | my | simple | en
    private var searchQuery = ""
    private var activeArticleId: String? = null
    private var activeTab = 0 // 0=Wiki, 1=Wiktionary, 2=AI&Flashcards, 3=Links&Backlinks

    private lateinit var rootContainer: LinearLayout
    private lateinit var searchEdit: EditText
    private lateinit var listScroll: ScrollView
    private lateinit var listContainer: LinearLayout
    private lateinit var readerScroll: ScrollView
    private lateinit var readerContainer: LinearLayout
    private lateinit var inspectorScroll: ScrollView
    private lateinit var inspectorContainer: LinearLayout
    private lateinit var tabLayout: TabLayout
    private lateinit var countBadge: TextView
    private var liveSyncBtn: Button? = null
    private val syncExecutor = Executors.newSingleThreadExecutor()

    private val isTabletLayout: Boolean
        get() = BuildConfig.IS_TABLET_EDITION ||
            resources.configuration.smallestScreenWidthDp >= 600

    private val voiceSearchLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            if (result.resultCode == RESULT_OK) {
                val spoken = result.data
                    ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                    ?.firstOrNull()
                    ?.trim()
                if (!spoken.isNullOrEmpty()) {
                    searchEdit.setText(spoken)
                    toast("🎙️ $spoken")
                }
            }
        }

    private val importPackLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (uri == null) return@registerForActivityResult
            try {
                val content = contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
                    ?: return@registerForActivityResult
                val imported = vault.importPackOrMarkdown(content, uri.lastPathSegment ?: "")
                toast("📦 Imported $imported NekoWiki article(s)")
                refreshListAndReader()
            } catch (e: Exception) {
                toast("Import failed: ${e.message}")
            }
        }

    private val exportPackLauncher =
        registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
            if (uri == null) return@registerForActivityResult
            try {
                val json = vault.exportAllPackJson()
                contentResolver.openOutputStream(uri)?.bufferedWriter(Charsets.UTF_8)?.use { it.write(json) }
                toast("💾 Exported NekoWiki Offline Pack")
            } catch (e: Exception) {
                toast("Export failed: ${e.message}")
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        vault = WikiVault(this)
        pyidaungsuTypeface = try {
            Typeface.createFromAsset(assets, "fonts/Pyidaungsu-Regular.ttf")
        } catch (_: Exception) {
            Typeface.DEFAULT
        }
        tts = TextToSpeech(this, this)

        buildUi()
        setContentView(rootContainer)

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.updatePadding(left = bars.left, top = bars.top, right = bars.right, bottom = bars.bottom)
            insets
        }

        // Open first article cleanly on Tablet; Portal/Index on Phone
        if (isTabletLayout) {
            activeArticleId = vault.getAllArticles().firstOrNull()?.id
        }
        handleIncomingIntent(intent)
        refreshListAndReader()
        triggerLiveSync(silent = true)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIncomingIntent(intent)
    }

    private fun handleIncomingIntent(intent: Intent?) {
        if (intent?.action == Intent.ACTION_SEND && intent.type == "text/plain") {
            val shared = intent.getStringExtra(Intent.EXTRA_TEXT)?.trim() ?: return
            searchEdit.setText(shared)
            toast("🔍 Searching NekoWiki for shared text")
        }
    }

    override fun onInit(status: Int) {
        ttsReady = status == TextToSpeech.SUCCESS
        if (ttsReady) {
            val myLocale = Locale("my", "MM")
            val res = tts?.setLanguage(myLocale)
            if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts?.setLanguage(Locale.US)
            }
        }
    }

    override fun onDestroy() {
        syncExecutor.shutdownNow()
        tts?.stop()
        tts?.shutdown()
        super.onDestroy()
    }

    private fun isDark(): Boolean {
        val uiMode = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        return uiMode == Configuration.UI_MODE_NIGHT_YES
    }

    private fun colorBg() = if (isDark()) Color.parseColor("#0B1120") else Color.parseColor("#F8FAFC")
    private fun colorSurface() = if (isDark()) Color.parseColor("#111827") else Color.parseColor("#FFFFFF")
    private fun colorSurfaceAlt() = if (isDark()) Color.parseColor("#1E293B") else Color.parseColor("#F1F5F9")
    private fun colorText() = if (isDark()) Color.parseColor("#F1F5F9") else Color.parseColor("#0F172A")
    private fun colorMuted() = if (isDark()) Color.parseColor("#94A3B8") else Color.parseColor("#475569")
    private fun colorAccent() = if (isDark()) Color.parseColor("#2DD4BF") else Color.parseColor("#0F766E")
    private fun colorAccentBg() = if (isDark()) Color.parseColor("#134E4A") else Color.parseColor("#CCFBF1")
    private fun colorBorder() = if (isDark()) Color.parseColor("#293548") else Color.parseColor("#E2E8F0")

    private fun dp(v: Int): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    private fun cardBg(fill: Int = colorSurface(), radiusDp: Int = 14, strokeColor: Int = colorBorder()): GradientDrawable {
        return GradientDrawable().apply {
            setColor(fill)
            cornerRadius = dp(radiusDp).toFloat()
            setStroke(dp(1), strokeColor)
        }
    }

    private fun styledText(
        text: String,
        sizeSp: Float = 15f,
        bold: Boolean = false,
        color: Int = colorText()
    ): TextView {
        return TextView(this).apply {
            this.text = text
            textSize = sizeSp
            setTextColor(color)
            typeface = if (bold) Typeface.create(pyidaungsuTypeface, Typeface.BOLD) else pyidaungsuTypeface
            setLineSpacing(0f, 1.25f)
        }
    }

    private fun actionButton(label: String, filled: Boolean = false, onClick: () -> Unit): Button {
        return Button(this).apply {
            text = label
            isAllCaps = false
            textSize = 13f
            typeface = Typeface.create(pyidaungsuTypeface, Typeface.BOLD)
            setTextColor(if (filled) (if (isDark()) Color.parseColor("#042F2E") else Color.WHITE) else colorText())
            background = GradientDrawable().apply {
                setColor(if (filled) colorAccent() else colorSurfaceAlt())
                cornerRadius = dp(10).toFloat()
                if (!filled) setStroke(dp(1), colorBorder())
            }
            setPadding(dp(12), dp(6), dp(12), dp(6))
            minHeight = dp(38)
            setOnClickListener { onClick() }
        }
    }

    private fun buildUi() {
        rootContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(colorBg())
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        }

        // Top Bar
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(colorSurface())
            setPadding(dp(12), dp(10), dp(12), dp(10))
        }
        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        val titleLabel = if (isTabletLayout) "NekoWiki Tablet · Knowledge Studio" else "NekoWiki"
        titleCol.addView(styledText(titleLabel, 19f, bold = true))
        titleCol.addView(styledText("Free knowledge. For everyone · Offline NMS-1.0", 11.5f, color = colorMuted()))
        topBar.addView(titleCol)

        countBadge = styledText("${vault.getAllArticles().size}", 12f, bold = true, color = colorAccent()).apply {
            background = cardBg(colorAccentBg(), 20, colorAccent())
            setPadding(dp(10), dp(4), dp(10), dp(4))
        }
        topBar.addView(countBadge)

        val space = View(this).apply { layoutParams = LinearLayout.LayoutParams(dp(6), dp(1)) }
        topBar.addView(space)

        liveSyncBtn = actionButton("🔄 Sync") { triggerLiveSync(silent = false) }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                marginEnd = dp(6)
            }
        }
        topBar.addView(liveSyncBtn)

        topBar.addView(actionButton("📖") { openGlossaryDialog() }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                marginEnd = dp(6)
            }
        })

        topBar.addView(actionButton("✍️ Author", filled = true) { openComposer(null) })

        val menuBtn = actionButton("⚙️") { showToolsMenu() }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                marginStart = dp(6)
            }
        }
        topBar.addView(menuBtn)
        rootContainer.addView(topBar)

        // Unified Search + Mic Bar
        val searchRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(12), dp(8), dp(12), dp(4))
        }
        searchEdit = EditText(this).apply {
            hint = "သိလိုသော အကြောင်းအရာ ရှာဖွေပါ (Feminism, Federalism, Pāḷi)..."
            typeface = pyidaungsuTypeface
            textSize = 14.5f
            setTextColor(colorText())
            setHintTextColor(colorMuted())
            background = cardBg(colorSurface(), 12, colorBorder())
            setPadding(dp(12), dp(10), dp(12), dp(10))
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                    searchQuery = s?.toString() ?: ""
                    refreshListOnly()
                }
                override fun afterTextChanged(s: Editable?) {}
            })
        }
        searchRow.addView(searchEdit)

        val micBtn = actionButton("🎙️") { startVoiceSearch() }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                marginStart = dp(6)
            }
        }
        searchRow.addView(micBtn)
        rootContainer.addView(searchRow)

        // Category + Scope Chip Bar
        val catScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            setPadding(dp(12), dp(2), dp(12), dp(4))
        }
        val chips = ChipGroup(this).apply { isSingleSelection = false }

        fun addChip(label: String, checked: Boolean, onTap: () -> Unit) {
            chips.addView(Chip(this).apply {
                text = label
                isCheckable = true
                isChecked = checked
                typeface = pyidaungsuTypeface
                textSize = 12.5f
                setOnClickListener {
                    onTap()
                }
            })
        }

        addChip("🌐 All", selectedCategory == "all" && selectedScope == "all") {
            selectedCategory = "all"
            selectedScope = "all"
            rebuildChipsAndRefresh(chips)
        }
        addChip("✍️ My Articles", selectedScope == "custom") {
            selectedScope = if (selectedScope == "custom") "all" else "custom"
            rebuildChipsAndRefresh(chips)
        }
        addChip("⭐ Saved", selectedScope == "bookmarks") {
            selectedScope = if (selectedScope == "bookmarks") "all" else "bookmarks"
            rebuildChipsAndRefresh(chips)
        }
        vault.categories.forEach { cat ->
            addChip("${cat.icon} ${cat.nameMy}", selectedCategory == cat.id) {
                selectedCategory = if (selectedCategory == cat.id) "all" else cat.id
                rebuildChipsAndRefresh(chips)
            }
        }
        catScroll.addView(chips)
        rootContainer.addView(catScroll)

        // Adaptive Body: Phone Stack vs Tablet Tri-Pane
        listContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12), dp(6), dp(12), dp(24))
        }
        listScroll = ScrollView(this).apply { addView(listContainer) }

        readerContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(8), dp(14), dp(28))
        }
        readerScroll = ScrollView(this).apply { addView(readerContainer) }

        inspectorContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12), dp(8), dp(12), dp(24))
        }
        inspectorScroll = ScrollView(this).apply { addView(inspectorContainer) }

        tabLayout = TabLayout(this).apply {
            tabMode = TabLayout.MODE_SCROLLABLE
            addTab(newTab().setText("📖 Encyclopedia"))
            addTab(newTab().setText("🔤 Wiktionary"))
            addTab(newTab().setText("🧠 Flashcards & AI"))
            addTab(newTab().setText("🔗 Backlinks"))
            addOnTabSelectedListener(object : TabLayout.OnTabSelectedListener {
                override fun onTabSelected(tab: TabLayout.Tab) {
                    activeTab = tab.position
                    renderActiveArticle()
                }
                override fun onTabUnselected(tab: TabLayout.Tab) {}
                override fun onTabReselected(tab: TabLayout.Tab) {}
            })
        }

        if (isTabletLayout) {
            val splitRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            }
            listScroll.layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 0.28f)
            val centerPane = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 0.48f)
                setBackgroundColor(colorSurface())
            }
            centerPane.addView(tabLayout)
            readerScroll.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            centerPane.addView(readerScroll)

            inspectorScroll.layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 0.24f)

            splitRow.addView(listScroll)
            splitRow.addView(centerPane)
            splitRow.addView(inspectorScroll)
            rootContainer.addView(splitRow)
        } else {
            val phonePane = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            }
            listScroll.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            val readerWrapper = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                visibility = View.GONE
            }
            readerWrapper.addView(tabLayout)
            readerScroll.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            readerWrapper.addView(readerScroll)

            phonePane.addView(listScroll)
            phonePane.addView(readerWrapper)
            rootContainer.addView(phonePane)
        }
    }

    private fun rebuildChipsAndRefresh(chips: ChipGroup) {
        val allCount = chips.childCount
        for (i in 0 until allCount) {
            val c = chips.getChildAt(i) as? Chip ?: continue
            val t = c.text.toString()
            c.isChecked = when {
                t == "🌐 All" -> selectedCategory == "all" && selectedScope == "all"
                t == "✍️ My Articles" -> selectedScope == "custom"
                t == "⭐ Saved" -> selectedScope == "bookmarks"
                else -> vault.categories.any { "${it.icon} ${it.nameMy}" == t && it.id == selectedCategory }
            }
        }
        refreshListOnly()
    }

    private fun refreshListAndReader() {
        countBadge.text = "${vault.getAllArticles().size}"
        refreshListOnly()
        renderActiveArticle()
    }

    private fun refreshListOnly() {
        listContainer.removeAllViews()
        val matches = vault.search(searchQuery, selectedCategory, selectedScope)
        val glossMatches = if (searchQuery.trim().isNotEmpty()) {
            vault.searchGlossary(searchQuery).take(5)
        } else {
            emptyList()
        }
        if (matches.isEmpty() && glossMatches.isEmpty()) {
            listContainer.addView(styledText("ဆောင်းပါး မတွေ့သေးပါ။ '✍️ Author' ကိုနှိပ်၍ ကိုယ်ပိုင်ဆောင်းပါး အသစ်ထည့်နိုင်ပါသည်။", 14f, color = colorMuted()))
            return
        }
        if (glossMatches.isNotEmpty()) {
            listContainer.addView(styledText("📖 Contemporary Glossary Matches", 12.5f, bold = true, color = colorAccent()).apply {
                setPadding(0, dp(2), 0, dp(6))
            })
            glossMatches.forEach { g ->
                val gCard = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    background = cardBg(colorSurfaceAlt(), 12, colorBorder())
                    setPadding(dp(12), dp(8), dp(12), dp(8))
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        bottomMargin = dp(8)
                    }
                    setOnClickListener { openGlossaryDialog(initialQuery = g.en) }
                }
                gCard.addView(styledText("${g.en} — ${g.my}", 14f, bold = true))
                gCard.addView(styledText(g.definition, 12.5f, color = colorMuted()))
                listContainer.addView(gCard)
            }
        }
        matches.forEach { art ->
            val cat = vault.getCategory(art.category)
            val isActive = art.id == activeArticleId
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = cardBg(
                    fill = if (isActive) colorAccentBg() else colorSurface(),
                    radiusDp = 12,
                    strokeColor = if (isActive) colorAccent() else colorBorder()
                )
                setPadding(dp(12), dp(10), dp(12), dp(10))
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    bottomMargin = dp(8)
                }
                setOnClickListener { openArticle(art.id) }
            }
            val badge = if (art.isCustom) "✍️ Custom · ${cat?.nameEn ?: ""}" else "${cat?.icon ?: "📖"} ${cat?.nameEn ?: ""}"
            card.addView(styledText(badge, 11.5f, bold = true, color = colorAccent()))
            card.addView(styledText("${art.titleMy} (${art.titleEn})", 15f, bold = true))
            val snippet = art.leadMy.ifBlank { art.leadEn }.take(110) + "..."
            card.addView(styledText(snippet, 12.5f, color = colorMuted()))
            listContainer.addView(card)
        }
    }

    private fun openArticle(id: String) {
        activeArticleId = id
        if (!isTabletLayout) {
            listScroll.visibility = View.GONE
            (tabLayout.parent as? View)?.visibility = View.VISIBLE
        }
        refreshListOnly()
        renderActiveArticle()
    }

    private fun closeReaderOnPhone() {
        if (!isTabletLayout) {
            activeArticleId = null
            (tabLayout.parent as? View)?.visibility = View.GONE
            listScroll.visibility = View.VISIBLE
            refreshListOnly()
        }
    }

    private fun renderLinkedParagraph(text: String, sizeSp: Float = 15f, color: Int = colorText()): TextView {
        val tv = styledText("", sizeSp, color = color)
        val regex = Regex("\\[\\[([a-z0-9-]+)(?:\\|([^\\]]+))?\\]\\]", RegexOption.IGNORE_CASE)
        val ssb = SpannableStringBuilder()
        var last = 0
        regex.findAll(text).forEach { m ->
            if (m.range.first > last) ssb.append(text.substring(last, m.range.first))
            val slug = m.groupValues[1].lowercase()
            val target = vault.getArticleById(slug)
            val label = m.groupValues[2].ifBlank { target?.titleMy ?: "$slug (+)" }
            val start = ssb.length
            ssb.append(label)
            val end = ssb.length
            ssb.setSpan(object : ClickableSpan() {
                override fun onClick(widget: View) {
                    if (target != null) {
                        openArticle(slug)
                    } else {
                        openComposer(null, prefillSlug = slug, prefillEn = label)
                    }
                }
                override fun updateDrawState(ds: TextPaint) {
                    super.updateDrawState(ds)
                    ds.color = if (target != null) colorAccent() else Color.parseColor("#DC2626")
                    ds.isUnderlineText = true
                }
            }, start, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            last = m.range.last + 1
        }
        if (last < text.length) ssb.append(text.substring(last))
        tv.text = ssb
        tv.movementMethod = LinkMovementMethod.getInstance()
        return tv
    }

    private fun renderActiveArticle() {
        readerContainer.removeAllViews()
        inspectorContainer.removeAllViews()

        val art = activeArticleId?.let { vault.getArticleById(it) } ?: return

        // Top reader action bar
        val actionBar = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, 0, 0, dp(8))
        }
        if (!isTabletLayout) {
            row.addView(actionButton("← Index") { closeReaderOnPhone() }.withMarginEnd(6))
        }
        row.addView(actionButton(if (isSpeaking) "⏹ Stop TTS" else "🔊 Listen") { toggleSpeak(art) }.withMarginEnd(6))
        val saved = vault.bookmarks.contains(art.id)
        row.addView(actionButton(if (saved) "⭐ Saved" else "☆ Save") {
            vault.toggleBookmark(art.id)
            renderActiveArticle()
        }.withMarginEnd(6))
        row.addView(actionButton("✏️ Edit / Remix") { openComposer(art) }.withMarginEnd(6))
        row.addView(actionButton("📋 Copy MD") {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText(art.titleEn, vault.buildMarkdown(art)))
            toast("📋 Copied Markdown for NekoFolio / NekoNote")
        }.withMarginEnd(6))
        if (art.isCustom) {
            row.addView(actionButton("🗑️ Delete") {
                vault.deleteCustomArticle(art.id)
                activeArticleId = vault.getAllArticles().firstOrNull()?.id
                if (!isTabletLayout) closeReaderOnPhone() else refreshListAndReader()
            })
        }
        actionBar.addView(row)
        readerContainer.addView(actionBar)

        val cat = vault.getCategory(art.category)
        readerContainer.addView(styledText("${cat?.icon ?: "📖"} ${cat?.nameMy ?: ""} · ${art.difficulty} · ⏱ ${art.readingMinutes} min", 12f, bold = true, color = colorAccent()))
        readerContainer.addView(styledText("${art.titleMy} — ${art.titleEn}", 20f, bold = true).apply {
            setPadding(0, dp(4), 0, dp(4))
        })
        if (art.subtitleMy.isNotBlank()) {
            readerContainer.addView(styledText(art.subtitleMy, 13.5f, color = colorMuted()).apply {
                setPadding(0, 0, 0, dp(10))
            })
        }

        when (activeTab) {
            0 -> renderEncyclopediaTab(art)
            1 -> renderWiktionaryTab(art)
            2 -> renderAiFlashcardsTab(art)
            3 -> renderBacklinksTab(art)
        }

        if (isTabletLayout) {
            renderTabletInspector(art)
        }
    }

    private fun renderEncyclopediaTab(art: WikiArticle) {
        if (art.infobox.isNotEmpty()) {
            val box = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = cardBg(colorSurface(), 12, colorBorder())
                setPadding(dp(12), dp(10), dp(12), dp(10))
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    bottomMargin = dp(12)
                }
            }
            box.addView(styledText("📋 ${art.titleMy} (${art.titleEn}) — Quick Facts", 13.5f, bold = true, color = colorAccent()).apply {
                setPadding(0, 0, 0, dp(6))
            })
            art.infobox.forEach { row ->
                val line = styledText("${row.labelMy} (${row.labelEn}): ${row.value}", 13f)
                line.setPadding(0, dp(2), 0, dp(2))
                box.addView(line)
            }
            readerContainer.addView(box)
        }
        if (readingMode != "en" && art.leadMy.isNotBlank()) {
            val box = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = cardBg(colorSurfaceAlt(), 12, colorAccent())
                setPadding(dp(12), dp(10), dp(12), dp(10))
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    bottomMargin = dp(10)
                }
            }
            box.addView(renderLinkedParagraph(art.leadMy, 15f))
            readerContainer.addView(box)
        }
        if (readingMode != "my" && readingMode != "simple" && art.leadEn.isNotBlank()) {
            readerContainer.addView(renderLinkedParagraph(art.leadEn, 14f, colorMuted()).apply {
                setPadding(0, 0, 0, dp(10))
            })
        }
        if (art.simpleMy.isNotBlank()) {
            val box = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = cardBg(colorAccentBg(), 12, colorAccent())
                setPadding(dp(12), dp(10), dp(12), dp(10))
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    bottomMargin = dp(12)
                }
            }
            box.addView(styledText("💡 Simple Myanmar (အတိုချုပ် နားလည်ရန်)", 13f, bold = true, color = colorAccent()))
            box.addView(renderLinkedParagraph(art.simpleMy, 14.5f))
            readerContainer.addView(box)
        }

        art.sections.forEach { sec ->
            readerContainer.addView(styledText("${sec.headingMy} ${if (sec.headingEn.isNotBlank()) "· ${sec.headingEn}" else ""}", 16f, bold = true).apply {
                setPadding(0, dp(6), 0, dp(4))
            })
            if (readingMode != "en" && sec.bodyMy.isNotBlank()) {
                readerContainer.addView(renderLinkedParagraph(sec.bodyMy, 15f).apply { setPadding(0, 0, 0, dp(6)) })
            }
            if (readingMode != "my" && readingMode != "simple" && sec.bodyEn.isNotBlank()) {
                readerContainer.addView(renderLinkedParagraph(sec.bodyEn, 14f, colorMuted()).apply { setPadding(0, 0, 0, dp(10)) })
            }
        }

        if (art.citations.isNotEmpty()) {
            readerContainer.addView(styledText("📚 Citations & Sources", 14.5f, bold = true).apply { setPadding(0, dp(8), 0, dp(4)) })
            art.citations.forEachIndexed { idx, c ->
                readerContainer.addView(styledText("${idx + 1}. $c", 13f, color = colorMuted()).apply { setPadding(0, 0, 0, dp(4)) })
            }
        }
    }

    private fun renderWiktionaryTab(art: WikiArticle) {
        val wik = art.wiktionary
        if (wik == null) {
            readerContainer.addView(styledText("No extra etymology entry yet — use '✏️ Edit' to add root language notes!", 14f, color = colorMuted()))
            return
        }
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg(colorSurfaceAlt(), 12, colorBorder())
            setPadding(dp(12), dp(12), dp(12), dp(12))
        }
        box.addView(styledText("🔤 ${wik.term}  ${wik.ipa}", 17f, bold = true, color = colorAccent()))
        box.addView(styledText("${wik.posMy} · ${wik.posEn}\nRoot: ${wik.rootLanguage}", 13f, color = colorMuted()))
        if (wik.etymologyMy.isNotBlank()) box.addView(styledText("\n${wik.etymologyMy}", 14.5f))
        if (wik.etymologyEn.isNotBlank()) box.addView(styledText("\n${wik.etymologyEn}", 13.5f, color = colorMuted()))
        if (wik.wordParts.isNotEmpty()) {
            box.addView(styledText("\nWord Parts (Morphology):", 13.5f, bold = true))
            wik.wordParts.forEach { wp ->
                box.addView(styledText("• ${wp.part}: ${wp.meaningMy} (${wp.meaningEn})", 13.5f))
            }
        }
        if (wik.synonymsMy.isNotBlank()) {
            box.addView(styledText("\nSynonyms: ${wik.synonymsMy}", 13f, color = colorAccent()))
        }
        readerContainer.addView(box)
    }

    private fun renderAiFlashcardsTab(art: WikiArticle) {
        val aiBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg(colorAccentBg(), 12, colorAccent())
            setPadding(dp(12), dp(12), dp(12), dp(12))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(12)
            }
        }
        aiBox.addView(styledText("🧠 Offline Grounded Summary (Local AI)", 14f, bold = true, color = colorAccent()))
        aiBox.addView(styledText(art.simpleMy.ifBlank { art.leadMy.ifBlank { art.leadEn } }, 14.5f))
        readerContainer.addView(aiBox)

        val cards = art.flashcards
        if (cards.isEmpty()) {
            readerContainer.addView(styledText("Use the Executive Lead above to review '${art.titleMy}' offline!", 14f, color = colorMuted()))
            return
        }
        cards.forEachIndexed { idx, fc ->
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = cardBg(colorSurfaceAlt(), 12, colorBorder())
                setPadding(dp(12), dp(10), dp(12), dp(10))
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    bottomMargin = dp(8)
                }
            }
            card.addView(styledText("Q${idx + 1}: ${fc.qMy}\n(${fc.qEn})", 14f, bold = true))
            val ans = styledText("💡 ${fc.aMy}\n(${fc.aEn})", 13.5f, color = colorAccent()).apply {
                visibility = View.GONE
                setPadding(0, dp(6), 0, 0)
            }
            card.addView(ans)
            card.addView(actionButton("Reveal Answer") {
                ans.visibility = if (ans.visibility == View.GONE) View.VISIBLE else View.GONE
            }.apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    topMargin = dp(6)
                }
            })
            readerContainer.addView(card)
        }
    }

    private fun renderBacklinksTab(art: WikiArticle) {
        val out = vault.extractWikiLinks(art)
        val incoming = vault.computeBacklinks(art.id)

        readerContainer.addView(styledText("➡️ Outgoing [[Wiki-Links]] (${out.size})", 15f, bold = true))
        out.forEach { slug ->
            val target = vault.getArticleById(slug)
            readerContainer.addView(actionButton(target?.let { "📖 ${it.titleMy} (${it.titleEn})" } ?: "+ Create [[$slug]]") {
                if (target != null) openArticle(slug) else openComposer(null, prefillSlug = slug, prefillEn = slug)
            }.apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    topMargin = dp(6)
                }
            })
        }

        readerContainer.addView(styledText("\n⬅️ Automatic Backlinks (${incoming.size})", 15f, bold = true))
        if (incoming.isEmpty()) {
            readerContainer.addView(styledText("No incoming backlinks yet.", 13.5f, color = colorMuted()))
        } else {
            incoming.forEach { src ->
                readerContainer.addView(actionButton("🔗 ${src.titleMy} (${src.titleEn})") {
                    openArticle(src.id)
                }.apply {
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        topMargin = dp(6)
                    }
                })
            }
        }
    }

    private fun renderTabletInspector(art: WikiArticle) {
        inspectorContainer.addView(styledText("🔗 Knowledge Graph", 15f, bold = true))
        val backlinks = vault.computeBacklinks(art.id)
        inspectorContainer.addView(styledText("Backlinks (${backlinks.size})", 12.5f, bold = true, color = colorAccent()).apply {
            setPadding(0, dp(6), 0, dp(4))
        })
        backlinks.forEach { b ->
            inspectorContainer.addView(actionButton("← ${b.titleMy}") { openArticle(b.id) }.apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    bottomMargin = dp(5)
                }
            })
        }
        inspectorContainer.addView(styledText("\n📦 Offline Packs", 14f, bold = true))
        vault.packs.forEach { pk ->
            inspectorContainer.addView(styledText("• ${pk.titleMy} (${pk.articleIds.size})", 12f, color = colorMuted()).apply {
                setPadding(0, dp(2), 0, dp(4))
            })
        }
    }

    private fun toggleSpeak(art: WikiArticle) {
        val engine = tts ?: return
        if (isSpeaking) {
            engine.stop()
            isSpeaking = false
            renderActiveArticle()
            return
        }
        if (!ttsReady) {
            toast("TTS engine initializing...")
            return
        }
        val speechText = if (readingMode == "en") "${art.titleEn}. ${art.leadEn}" else "${art.titleMy}. ${art.simpleMy.ifBlank { art.leadMy }}"
        engine.speak(speechText, TextToSpeech.QUEUE_FLUSH, null, "wiki_${art.id}")
        isSpeaking = true
        renderActiveArticle()
    }

    private fun openComposer(existing: WikiArticle?, prefillSlug: String = "", prefillEn: String = "") {
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(10), dp(16), dp(10))
        }
        fun inputField(hintText: String, initial: String = "", lines: Int = 1): EditText {
            return EditText(this).apply {
                hint = hintText
                setText(initial)
                typeface = pyidaungsuTypeface
                textSize = 14f
                minLines = lines
                gravity = if (lines > 1) Gravity.TOP else Gravity.CENTER_VERTICAL
            }
        }

        val titleMy = inputField("ခေါင်းစဉ် (မြန်မာ)*", existing?.titleMy ?: prefillEn)
        val titleEn = inputField("Title (English)*", existing?.titleEn ?: prefillEn)
        val slugEdit = inputField("Article ID slug (e.g. my-topic)*", existing?.id ?: prefillSlug)
        val catSpinner = Spinner(this).apply {
            adapter = ArrayAdapter(
                this@MainActivity,
                android.R.layout.simple_spinner_dropdown_item,
                vault.categories.map { "${it.icon} ${it.nameMy}" }
            )
            val idx = vault.categories.indexOfFirst { it.id == (existing?.category ?: "social-science") }
            if (idx >= 0) setSelection(idx)
        }
        val leadMy = inputField("Myanmar Executive Summary*", existing?.leadMy ?: "", 2)
        val simpleMy = inputField("Simple Myanmar (နားလည်လွယ်သော ရှင်းလင်းချက်)", existing?.simpleMy ?: "", 2)
        val wikRoot = inputField("Wiktionary Root / Etymology", existing?.wiktionary?.etymologyMy ?: "")
        val infoboxText = inputField(
            "Quick Facts Infobox (Label: Value per line)",
            existing?.infobox?.joinToString("\n") { "${it.labelMy}: ${it.value}" } ?: "",
            2
        )
        val bodyMy = inputField(
            "Full Chapters (supports ## Heading & [[slug|Label]])",
            existing?.sections?.joinToString("\n\n") { "## ${it.headingMy}\n${it.bodyMy}" } ?: "",
            5
        )
        val nmsBtn = actionButton("✨ Fix Myanmar Unicode (NMS-1.0)") {
            titleMy.setText(WikiVault.normalizeMyanmarNms(titleMy.text.toString()))
            leadMy.setText(WikiVault.normalizeMyanmarNms(leadMy.text.toString()))
            simpleMy.setText(WikiVault.normalizeMyanmarNms(simpleMy.text.toString()))
            bodyMy.setText(WikiVault.normalizeMyanmarNms(bodyMy.text.toString()))
            toast("Applied NMS-1.0 normalization ✓")
        }

        listOf(titleMy, titleEn, slugEdit, catSpinner, nmsBtn, leadMy, simpleMy, infoboxText, wikRoot, bodyMy).forEach { wrap.addView(it) }
        val scroll = ScrollView(this).apply { addView(wrap) }

        MaterialAlertDialogBuilder(this)
            .setTitle(if (existing != null) "🛠️ Admin Edit Post" else "✍️ New NekoWiki Post")
            .setView(scroll)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("💾 Save & Publish") { _, _ ->
                val tMy = titleMy.text.toString().trim()
                val tEn = titleEn.text.toString().trim().ifBlank { tMy }
                if (tMy.isEmpty()) {
                    toast("Please enter a title")
                    return@setPositiveButton
                }
                val finalSlug = WikiVault.slugify(slugEdit.text.toString().ifBlank { tEn })
                val catId = vault.categories.getOrNull(catSpinner.selectedItemPosition)?.id ?: "social-science"
                val parsedInfobox = infoboxText.text.toString().lines()
                    .mapNotNull { line ->
                        val idx = line.indexOf(":")
                        if (idx > 0) {
                            com.nekofolio.wiki.model.WikiInfoboxRow(
                                labelMy = line.substring(0, idx).trim(),
                                labelEn = "",
                                value = line.substring(idx + 1).trim(),
                            )
                        } else null
                    }
                val parsedSections = mutableListOf<WikiSection>()
                var curHeading = "၁။ အသေးစိတ် ရှင်းလင်းချက်"
                val curBody = StringBuilder()
                bodyMy.text.toString().lines().forEach { ln ->
                    if (ln.trim().startsWith("##")) {
                        if (curBody.isNotBlank()) {
                            parsedSections.add(WikiSection(curHeading, "", curBody.toString().trim(), ""))
                            curBody.clear()
                        }
                        curHeading = ln.trim().removePrefix("###").removePrefix("##").trim()
                    } else {
                        curBody.append(ln).append("\n")
                    }
                }
                if (curBody.isNotBlank() || parsedSections.isEmpty()) {
                    parsedSections.add(WikiSection(curHeading, "", curBody.toString().trim(), ""))
                }
                val saved = vault.saveCustomArticle(
                    WikiArticle(
                        id = finalSlug,
                        titleMy = tMy,
                        titleEn = tEn,
                        subtitleMy = existing?.subtitleMy ?: "NekoWiki Admin / Community Entry",
                        subtitleEn = existing?.subtitleEn ?: "Admin / Community Entry",
                        category = catId,
                        readingMinutes = existing?.readingMinutes ?: 4,
                        difficulty = existing?.difficulty ?: "Admin / Community",
                        offlinePackId = existing?.offlinePackId ?: "custom",
                        tags = existing?.tags ?: listOf("custom", catId),
                        leadMy = leadMy.text.toString().trim(),
                        leadEn = existing?.leadEn ?: "",
                        simpleMy = simpleMy.text.toString().trim(),
                        wiktionary = WikiWiktionary(
                            term = tEn,
                            ipa = existing?.wiktionary?.ipa ?: "",
                            posMy = existing?.wiktionary?.posMy ?: "ဝေါဟာရ",
                            posEn = existing?.wiktionary?.posEn ?: "Lexicon",
                            rootLanguage = wikRoot.text.toString().trim(),
                            etymologyMy = wikRoot.text.toString().trim(),
                            etymologyEn = existing?.wiktionary?.etymologyEn ?: "",
                            wordParts = existing?.wiktionary?.wordParts ?: emptyList(),
                            synonymsMy = existing?.wiktionary?.synonymsMy ?: "",
                        ),
                        sections = parsedSections,
                        links = existing?.links ?: emptyList(),
                        citations = existing?.citations ?: emptyList(),
                        flashcards = existing?.flashcards ?: emptyList(),
                        isCustom = true,
                        infobox = parsedInfobox.ifEmpty { existing?.infobox ?: emptyList() },
                    ),
                    replaceOriginalId = existing?.id,
                )
                refreshListAndReader()
                openArticle(saved.id)
                toast("Published '${saved.titleMy}' ✓")
            }
            .show()
    }

    private fun triggerLiveSync(silent: Boolean) {
        liveSyncBtn?.isEnabled = false
        liveSyncBtn?.text = "⏳..."
        syncExecutor.execute {
            val (ok, msg) = vault.syncLiveFeedBlocking()
            runOnUiThread {
                liveSyncBtn?.isEnabled = true
                liveSyncBtn?.text = if (ok) "🔄 ✓" else "🔄 Sync"
                refreshListAndReader()
                if (!silent || ok) {
                    toast(msg)
                }
            }
        }
    }

    private fun openGlossaryDialog(initialQuery: String = "") {
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(10), dp(16), dp(10))
        }
        val queryInput = EditText(this).apply {
            hint = "Search 520 Terms (EN / မြန်မာ / YPAR / Federalism)..."
            typeface = pyidaungsuTypeface
            setText(initialQuery)
            setTextColor(colorText())
            setHintTextColor(colorMuted())
        }
        wrap.addView(queryInput)

        val catKeys = listOf("all") + vault.glossaryCategories.keys.toList()
        val catLabels = listOf("All Categories (${vault.glossaryEntries.size})") +
            vault.glossaryCategories.values.toList()
        val catSpinner = Spinner(this).apply {
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, catLabels)
        }
        wrap.addView(catSpinner)

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(420))
        }
        val resultsBox = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        scroll.addView(resultsBox)
        wrap.addView(scroll)

        lateinit var dlg: androidx.appcompat.app.AlertDialog
        fun rebuild() {
            resultsBox.removeAllViews()
            val catKey = catKeys.getOrElse(catSpinner.selectedItemPosition) { "all" }
            val hits = vault.searchGlossary(queryInput.text.toString(), catKey)
            resultsBox.addView(styledText("${hits.size} entries", 12f, bold = true, color = colorAccent()).apply {
                setPadding(0, dp(4), 0, dp(6))
            })
            hits.take(60).forEach { g ->
                val item = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    background = cardBg(colorSurfaceAlt(), 10, colorBorder())
                    setPadding(dp(10), dp(8), dp(10), dp(8))
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        bottomMargin = dp(8)
                    }
                }
                item.addView(styledText("${g.en} — ${g.my}", 14f, bold = true))
                item.addView(styledText(g.definition, 13f))
                if (g.example.isNotBlank()) {
                    item.addView(styledText("💬 ${g.example}", 12f, color = colorMuted()))
                }
                if (g.linkedArticleId.isNotBlank() && vault.getArticleById(g.linkedArticleId) != null) {
                    item.addView(actionButton("📖 Open Article →") {
                        dlg.dismiss()
                        openArticle(g.linkedArticleId)
                    })
                }
                resultsBox.addView(item)
            }
        }

        queryInput.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { rebuild() }
            override fun afterTextChanged(s: Editable?) {}
        })
        catSpinner.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: android.widget.AdapterView<*>?, view: View?, pos: Int, id: Long) { rebuild() }
            override fun onNothingSelected(parent: android.widget.AdapterView<*>?) {}
        }

        dlg = MaterialAlertDialogBuilder(this)
            .setTitle("📖 ခေတ်ပြိုင်ဝေါဟာရ အဘိဓာန် (${vault.glossaryEntries.size})")
            .setView(wrap)
            .setNegativeButton("Close", null)
            .create()
        rebuild()
        dlg.show()
    }

    private fun openAdminManagerDialog() {
        val articles = vault.getAllArticles()
        val labels = (listOf("+ ✍️ Create New Post") + articles.map {
            val tag = if (it.isCustom) "✍️" else if (it.isLive) "🌐" else "📚"
            "$tag ${it.titleMy} (${it.titleEn})"
        }).toTypedArray()

        MaterialAlertDialogBuilder(this)
            .setTitle("🛠️ Admin CMS — Manage & Edit Posts (${articles.size})")
            .setItems(labels) { _, which ->
                if (which == 0) {
                    openComposer(null)
                } else {
                    openComposer(articles[which - 1])
                }
            }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun showToolsMenu() {
        val options = arrayOf(
            "🛠️ Admin CMS Studio (Create / Edit Any Post)",
            "🔄 Sync Live Articles & Glossary Online",
            "📖 Browse Contemporary 520-Term Glossary",
            "🌐 Language: Bilingual (MY + EN)",
            "🇲🇲 Language: မြန်မာ (NMS-1.0)",
            "💡 Language: Simple Myanmar",
            "🇬🇧 Language: English Only",
            "⬇ Export Full Vault (.nekowiki.json)",
            "⬆ Import Pack / Markdown (.json / .md)",
        )
        MaterialAlertDialogBuilder(this)
            .setTitle("NekoWiki Settings & Admin")
            .setItems(options) { _, which ->
                when (which) {
                    0 -> openAdminManagerDialog()
                    1 -> triggerLiveSync(silent = false)
                    2 -> openGlossaryDialog()
                    3 -> { readingMode = "bilingual"; renderActiveArticle() }
                    4 -> { readingMode = "my"; renderActiveArticle() }
                    5 -> { readingMode = "simple"; renderActiveArticle() }
                    6 -> { readingMode = "en"; renderActiveArticle() }
                    7 -> exportPackLauncher.launch("neko-wiki-vault.nekowiki.json")
                    8 -> importPackLauncher.launch(arrayOf("application/json", "text/markdown", "text/plain", "*/*"))
                }
            }
            .show()
    }

    private fun startVoiceSearch() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak topic in English or Myanmar...")
        }
        try {
            voiceSearchLauncher.launch(intent)
        } catch (_: Exception) {
            toast("Voice recognition unavailable on this device")
        }
    }

    private fun View.withMarginEnd(dpVal: Int): View {
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            marginEnd = dp(dpVal)
        }
        return this
    }

    private fun toast(msg: String) {
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
    }
}
