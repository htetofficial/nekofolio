package com.nekofolio.mobile.ui

import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.Editable
import android.text.TextUtils
import android.text.TextWatcher
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.GridLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.SwitchCompat
import com.nekofolio.mobile.R
import com.nekofolio.mobile.bridge.NekoKeyboardBridge
import com.nekofolio.mobile.data.MobileVaultRepository
import com.nekofolio.mobile.model.CheckItem
import com.nekofolio.mobile.model.MobileBook
import com.nekofolio.mobile.model.MobileDoc
import com.nekofolio.mobile.model.MobileNote
import com.nekofolio.mobile.model.MobileTheme
import com.nekofolio.mobile.model.MobileThemes
import com.nekofolio.mobile.model.NekoKeyboardLayoutsCatalog
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.UUID

/**
 * NekoMobile v1.0.0 — 100% Native Mobile-First Phone App for the Neko Ecosystem 🐱📱
 *
 * Built from the ground up for 1-thumb smartphone ergonomics (NOT a shrunken desktop/tablet UI!):
 * - 🏠 Home: Seasonal greeting, writing goal progress, Quick Capture & live Neko Keyboard status
 * - ✍️ Write: Distraction-free mobile story/doc studio with floating thumb-zone format pill bar above Neko Keyboard
 * - 📝 Notes: 2-column pastel sticky notes & live tappable checklists + 1-tap Pin to Neko Keyboard Snippets
 * - 📚 Read: Mobile Pocket Reader (.epub, .md, .txt) with Paper/Sepia/Rose/Night themes & Quote Saver
 * - ⌨️ Neko KB: Deep live bridge to Neko Keyboard (auto-detect, Theme Sync, 6-Layout Sync & Snippet Pin)
 */
class MainActivity : AppCompatActivity() {

    private enum class MobileTab { HOME, WRITE, NOTES, READ, KEYBOARD }

    private lateinit var repo: MobileVaultRepository
    private var myanmarTypeface: Typeface = Typeface.DEFAULT

    private var docs: MutableList<MobileDoc> = mutableListOf()
    private var notes: MutableList<MobileNote> = mutableListOf()
    private var books: MutableList<MobileBook> = mutableListOf()

    private var activeTab: MobileTab = MobileTab.HOME
    private var editingDocId: String? = null
    private var editingNoteId: String? = null
    private var readingBookId: String? = null

    private lateinit var rootLayout: LinearLayout
    private lateinit var topBar: LinearLayout
    private lateinit var contentHost: FrameLayout
    private lateinit var bottomNav: LinearLayout

    private val density get() = resources.displayMetrics.density
    private fun dp(v: Float): Int = (v * density).toInt()

    private val bookPickerLauncher = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@registerForActivityResult
        val imported = repo.importBookFromUri(uri)
        if (imported != null) {
            books.add(0, imported)
            repo.saveBooks(books)
            readingBookId = imported.id
            activeTab = MobileTab.READ
            Toast.makeText(this, "📚 Imported \"${imported.title}\" (${imported.chapters.size} ch)", Toast.LENGTH_SHORT).show()
            renderAll()
        } else {
            Toast.makeText(this, "Could not parse book file (.epub, .txt, .md supported)", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        repo = MobileVaultRepository(this)
        myanmarTypeface = try {
            Typeface.createFromAsset(assets, "fonts/Pyidaungsu-Regular.ttf")
        } catch (_: Exception) {
            Typeface.DEFAULT
        }
        docs = repo.loadDocs()
        notes = repo.loadNotes()
        books = repo.loadBooks()

        handleIncomingShareIntent(intent)
        buildRootScaffold()
        renderAll()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIncomingShareIntent(intent)
        renderAll()
    }

    override fun onResume() {
        super.onResume()
        // Refresh live Neko Keyboard connection state whenever user returns from Settings/Picker
        if (::rootLayout.isInitialized) {
            renderTopBar()
            if (activeTab == MobileTab.HOME || activeTab == MobileTab.KEYBOARD) {
                renderBody()
            }
        }
    }

    private fun handleIncomingShareIntent(incoming: Intent?) {
        if (incoming?.action == Intent.ACTION_SEND && incoming.type == "text/plain") {
            val shared = incoming.getStringExtra(Intent.EXTRA_TEXT)?.trim().orEmpty()
            if (shared.isNotEmpty()) {
                val note = MobileNote(
                    id = UUID.randomUUID().toString(),
                    title = "📥 Shared Note",
                    content = shared,
                    colorHex = "#FFF0F6",
                    updatedAtMs = System.currentTimeMillis(),
                )
                notes.add(0, note)
                repo.saveNotes(notes)
                activeTab = MobileTab.NOTES
                Toast.makeText(this, "Saved shared text to NekoMobile Notes 🌸", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun theme(): MobileTheme = MobileThemes.byId(repo.themeId)

    private fun buildRootScaffold() {
        rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
        }

        topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(14f), dp(10f), dp(14f), dp(10f))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(56f),
            )
        }
        rootLayout.addView(topBar)

        contentHost = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f,
            )
        }
        rootLayout.addView(contentHost)

        bottomNav = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(6f), dp(6f), dp(6f), dp(8f))
            elevation = dp(8f).toFloat()
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(66f),
            )
        }
        rootLayout.addView(bottomNav)

        setContentView(rootLayout)
    }

    private fun renderAll() {
        val t = theme()
        window.statusBarColor = t.bg
        window.navigationBarColor = t.surface
        rootLayout.setBackgroundColor(t.bg)
        renderTopBar()
        renderBody()
        renderBottomNav()
    }

    // ==================== COMPACT MOBILE TOP BAR ====================

    private fun renderTopBar() {
        val t = theme()
        topBar.removeAllViews()
        topBar.setBackgroundColor(t.bg)

        val isSubScreen = (activeTab == MobileTab.WRITE && editingDocId != null) ||
            (activeTab == MobileTab.NOTES && editingNoteId != null) ||
            (activeTab == MobileTab.READ && readingBookId != null)

        if (isSubScreen) {
            val backBtn = TextView(this).apply {
                text = "← Back"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTextColor(t.accent)
                paint.isFakeBoldText = true
                setPadding(dp(10f), dp(6f), dp(10f), dp(6f))
                background = pillBg(t.accentSoft, 99f)
                setOnClickListener {
                    editingDocId = null
                    editingNoteId = null
                    readingBookId = null
                    renderAll()
                }
            }
            topBar.addView(backBtn)
        } else {
            val icon = ImageView(this).apply {
                setImageResource(R.drawable.neko_mobile_icon)
                scaleType = ImageView.ScaleType.CENTER_CROP
                clipToOutline = true
                background = pillBg(t.accentSoft, 11f)
                layoutParams = LinearLayout.LayoutParams(dp(34f), dp(34f)).apply { marginEnd = dp(10f) }
            }
            topBar.addView(icon)
        }

        val titleText = when {
            activeTab == MobileTab.WRITE && editingDocId != null -> "✍️ Mobile Writer"
            activeTab == MobileTab.NOTES && editingNoteId != null -> "📝 Edit Note"
            activeTab == MobileTab.READ && readingBookId != null -> "📚 Pocket Reader"
            activeTab == MobileTab.HOME -> "NekoMobile ${t.emoji}"
            activeTab == MobileTab.WRITE -> "✍️ Write · စာရေးမယ်"
            activeTab == MobileTab.NOTES -> "📝 Notes · မှတ်စုများ"
            activeTab == MobileTab.READ -> "📚 Read · စာအုပ်ဖတ်မယ်"
            else -> "⌨️ Neko Keyboard Bridge"
        }

        topBar.addView(
            TextView(this).apply {
                text = titleText
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16.5f)
                setTextColor(t.text)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
                setPadding(if (isSubScreen) dp(10f) else 0, 0, dp(6f), 0)
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
        )

        // Live Neko Keyboard connection pill right in top bar!
        val kbState = NekoKeyboardBridge.getConnectionState(this)
        val kbPillText = when (kbState) {
            NekoKeyboardBridge.ConnectionState.ACTIVE_CONNECTED -> "🐱 KB ✓"
            NekoKeyboardBridge.ConnectionState.ENABLED_NOT_ACTIVE -> "⌨️ Switch KB"
            NekoKeyboardBridge.ConnectionState.INSTALLED_NOT_ENABLED -> "⌨️ Enable KB"
            NekoKeyboardBridge.ConnectionState.NOT_INSTALLED -> "⬇ Get KB"
        }
        val kbPillBg = if (kbState == NekoKeyboardBridge.ConnectionState.ACTIVE_CONNECTED) {
            Color.parseColor("#10B981")
        } else {
            t.accentSoft
        }
        val kbPillFg = if (kbState == NekoKeyboardBridge.ConnectionState.ACTIVE_CONNECTED) {
            Color.WHITE
        } else {
            t.accent
        }

        topBar.addView(
            TextView(this).apply {
                text = kbPillText
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(kbPillFg)
                paint.isFakeBoldText = true
                setPadding(dp(10f), dp(5f), dp(10f), dp(5f))
                background = pillBg(kbPillBg, 99f)
                setOnClickListener {
                    editingDocId = null
                    editingNoteId = null
                    readingBookId = null
                    activeTab = MobileTab.KEYBOARD
                    renderAll()
                }
            }
        )
    }

    // ==================== 1-THUMB BOTTOM NAVIGATION BAR ====================

    private fun renderBottomNav() {
        val t = theme()
        bottomNav.removeAllViews()
        bottomNav.setBackgroundColor(t.surface)

        val tabs = listOf(
            Triple(MobileTab.HOME, "🏠", "Home"),
            Triple(MobileTab.WRITE, "✍️", "Write"),
            Triple(MobileTab.NOTES, "📝", "Notes"),
            Triple(MobileTab.READ, "📚", "Read"),
            Triple(MobileTab.KEYBOARD, "⌨️", "Neko KB"),
        )

        for ((tab, icon, label) in tabs) {
            val selected = tab == activeTab
            val item = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(dp(4f), dp(4f), dp(4f), dp(4f))
                background = if (selected) pillBg(t.accentSoft, 14f) else null
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f).apply {
                    marginStart = dp(2f)
                    marginEnd = dp(2f)
                }
                setOnClickListener {
                    if (activeTab == tab) {
                        editingDocId = null
                        editingNoteId = null
                        readingBookId = null
                    }
                    activeTab = tab
                    renderAll()
                }
            }
            item.addView(
                TextView(this).apply {
                    text = icon
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
                    gravity = Gravity.CENTER
                }
            )
            item.addView(
                TextView(this).apply {
                    text = label
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                    setTextColor(if (selected) t.accent else t.muted)
                    paint.isFakeBoldText = selected
                    gravity = Gravity.CENTER
                }
            )
            bottomNav.addView(item)
        }
    }

    // ==================== BODY ROUTER ====================

    private fun renderBody() {
        contentHost.removeAllViews()
        val view: View = when (activeTab) {
            MobileTab.HOME -> buildHomeTab()
            MobileTab.WRITE -> if (editingDocId != null) buildMobileWriterView(editingDocId!!) else buildDocsListTab()
            MobileTab.NOTES -> if (editingNoteId != null) buildNoteEditorView(editingNoteId!!) else buildNotesTab()
            MobileTab.READ -> if (readingBookId != null) buildReaderView(readingBookId!!) else buildBooksShelfTab()
            MobileTab.KEYBOARD -> buildNekoKeyboardTab()
        }
        contentHost.addView(view)
    }

    // ==================== TAB 1: HOME (MOBILE-FIRST DASHBOARD) ====================

    private fun buildHomeTab(): View {
        val t = theme()
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(4f), dp(14f), dp(24f))
        }

        // 1. Seasonal Greeting & Daily Word Progress Card
        val month = Calendar.getInstance().get(Calendar.MONTH) + 1
        val seasonalTitle = when (month) {
            12 -> "🎄 Merry Christmas · ခရစ္စမတ် NekoMobile"
            4 -> "💦 Happy Thingyan · မင်္ဂလာနှစ်သစ် NekoMobile"
            10, 11 -> "🏮 Happy Thadingyut · သီတင်းကျွတ် NekoMobile"
            else -> "🌸 မင်္ဂလာပါ · NekoMobile Studio"
        }
        val totalWords = docs.sumOf { it.wordCount() }
        val goal = repo.dailyWordGoal
        val pct = ((totalWords * 100) / goal).coerceIn(0, 100)

        val heroCard = makeCard(t)
        heroCard.addView(
            TextView(this).apply {
                text = seasonalTitle
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                setTextColor(t.text)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
            }
        )
        heroCard.addView(
            TextView(this).apply {
                text = "ဖုန်းအတွက် သီးသန့် Mobile-First စာရေး၊ မှတ်စုနှင့် စာအုပ်ဖတ် App · Neko Keyboard နှင့် တိုက်ရိုက်ချိတ်ဆက်ထားသည် 🐱🎀"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.muted)
                typeface = myanmarTypeface
                setPadding(0, dp(4f), 0, dp(10f))
            }
        )

        // Quick Stats Chips
        val statRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        statRow.addView(makeMiniStat("✍️ $totalWords words", "Goal $pct%", t))
        statRow.addView(makeMiniStat("📝 ${notes.size} Notes", "Sticky & Todo", t))
        statRow.addView(makeMiniStat("📚 ${books.size} Books", "Pocket Reader", t))
        heroCard.addView(statRow)
        col.addView(heroCard)

        // 2. Quick 1-Thumb Action Buttons (New Story, Quick Note, Import Book)
        val quickRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(12f)
            }
        }
        quickRow.addView(
            makeBigPillButton("✍️ စာအသစ်ရေးမယ်", t.accent, t.accentText) {
                createAndOpenNewDoc()
            }.apply { layoutParams = LinearLayout.LayoutParams(0, dp(48f), 1f).apply { marginEnd = dp(8f) } }
        )
        quickRow.addView(
            makeBigPillButton("📝 မှတ်စုအသစ်", t.accentSoft, t.accent) {
                createAndOpenNewNote()
            }.apply { layoutParams = LinearLayout.LayoutParams(0, dp(48f), 1f) }
        )
        col.addView(quickRow)

        // 3. Live Neko Keyboard Companion Status Card
        col.addView(buildKeyboardStatusBanner(t))

        // 4. Quick Capture Box (Type immediately with Neko Keyboard!)
        val captureCard = makeCard(t)
        captureCard.addView(makeSectionTitle("⚡ Quick Capture · ချက်ချင်းမှတ်ထားမယ်", t))
        val quickInput = EditText(this).apply {
            hint = "အတွေးလေးတစ်ခု ရေးလိုက်ပါ (Neko Keyboard ဖြင့်)…"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTextColor(t.text)
            setHintTextColor(t.muted)
            typeface = myanmarTypeface
            minLines = 2
            gravity = Gravity.TOP or Gravity.START
            setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
            background = pillBg(t.surfaceSoft, 14f, t.border)
        }
        captureCard.addView(quickInput)

        val capBtnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(8f), 0, 0)
        }
        capBtnRow.addView(
            makeSmallPill("💾 Save as Note", t.accent, t.accentText) {
                val txt = quickInput.text.toString().trim()
                if (txt.isEmpty()) {
                    Toast.makeText(this, "စာလေးအရင်ရိုက်ပေးပါ 🎀", Toast.LENGTH_SHORT).show()
                } else {
                    notes.add(
                        0,
                        MobileNote(
                            id = UUID.randomUUID().toString(),
                            title = txt.lineSequence().first().take(28),
                            content = txt,
                            colorHex = "#FFF0F6",
                            updatedAtMs = System.currentTimeMillis(),
                        )
                    )
                    repo.saveNotes(notes)
                    quickInput.setText("")
                    Toast.makeText(this, "Saved to Notes 📝", Toast.LENGTH_SHORT).show()
                    renderAll()
                }
            }.apply { layoutParams = LinearLayout.LayoutParams(0, dp(38f), 1f).apply { marginEnd = dp(6f) } }
        )
        capBtnRow.addView(
            makeSmallPill("🎀 Pin to Neko KB", t.accentSoft, t.accent) {
                val txt = quickInput.text.toString().trim()
                if (txt.isEmpty()) {
                    Toast.makeText(this, "Pin လုပ်မယ့်စာ ရိုက်ပေးပါ", Toast.LENGTH_SHORT).show()
                } else if (NekoKeyboardBridge.pinSnippetToKeyboard(this, txt)) {
                    quickInput.setText("")
                    Toast.makeText(this, "🎀 Sent to Neko Keyboard Quick Snippets!", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(this, "Install Neko Keyboard first in ⌨️ Neko KB tab!", Toast.LENGTH_SHORT).show()
                }
            }.apply { layoutParams = LinearLayout.LayoutParams(0, dp(38f), 1f) }
        )
        captureCard.addView(capBtnRow)
        col.addView(captureCard)

        // 5. Recent Documents Preview
        if (docs.isNotEmpty()) {
            val recCard = makeCard(t)
            recCard.addView(makeSectionTitle("📄 Recent Writing · မကြာသေးမီ စာမူများ", t))
            for (doc in docs.take(3)) {
                recCard.addView(buildDocRowCompact(doc, t))
            }
            col.addView(recCard)
        }

        scroll.addView(col)
        return scroll
    }

    private fun makeMiniStat(top: String, bottom: String, t: MobileTheme): View = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setPadding(dp(8f), dp(8f), dp(8f), dp(8f))
        background = pillBg(t.surfaceSoft, 12f, t.border)
        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
            marginEnd = dp(6f)
        }
        addView(
            TextView(this@MainActivity).apply {
                text = top
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.text)
                paint.isFakeBoldText = true
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
            }
        )
        addView(
            TextView(this@MainActivity).apply {
                text = bottom
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                setTextColor(t.muted)
            }
        )
    }

    // ==================== TAB 2: WRITE (MOBILE-FIRST STORY & DOC STUDIO) ====================

    private fun buildDocsListTab(): View {
        val t = theme()
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(4f), dp(14f), dp(24f))
        }

        col.addView(
            makeBigPillButton("＋ စာမူအသစ်စရေးမယ် · New Document", t.accent, t.accentText) {
                createAndOpenNewDoc()
            }.apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48f)).apply {
                    bottomMargin = dp(12f)
                }
            }
        )

        for (doc in docs) {
            val card = makeCard(t)
            card.setOnClickListener {
                editingDocId = doc.id
                renderAll()
            }
            val topRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            topRow.addView(
                TextView(this).apply {
                    text = (if (doc.pinned) "📌 " else "📄 ") + doc.title.ifBlank { "Untitled" }
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                    setTextColor(t.text)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                }
            )
            topRow.addView(
                TextView(this).apply {
                    text = "${doc.wordCount()}w"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                    setTextColor(t.accent)
                    paint.isFakeBoldText = true
                    setPadding(dp(8f), dp(2f), dp(8f), dp(2f))
                    background = pillBg(t.accentSoft, 99f)
                }
            )
            card.addView(topRow)

            card.addView(
                TextView(this).apply {
                    text = doc.body.ifBlank { "Tap to start writing with Neko Keyboard…" }
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    setTextColor(t.muted)
                    typeface = myanmarTypeface
                    maxLines = 3
                    ellipsize = TextUtils.TruncateAt.END
                    setPadding(0, dp(6f), 0, dp(8f))
                }
            )

            val actions = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            actions.addView(
                TextView(this).apply {
                    text = formatTime(doc.updatedAtMs)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                    setTextColor(t.muted)
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                }
            )
            actions.addView(makeChipBtn(if (doc.pinned) "Unpin" else "📌 Pin", t) {
                doc.pinned = !doc.pinned
                repo.saveDocs(docs)
                docs = repo.loadDocs()
                renderBody()
            })
            actions.addView(makeChipBtn("📤 Share", t) {
                sharePlainText(doc.title, doc.body)
            })
            actions.addView(makeChipBtn("🗑", t) {
                confirmDelete("Delete \"${doc.title}\"?") {
                    docs.removeAll { it.id == doc.id }
                    repo.saveDocs(docs)
                    renderBody()
                }
            })
            card.addView(actions)
            col.addView(card)
        }

        scroll.addView(col)
        return scroll
    }

    private fun buildMobileWriterView(docId: String): View {
        val t = theme()
        val doc = docs.firstOrNull { it.id == docId } ?: run {
            editingDocId = null
            return buildDocsListTab()
        }

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(t.surface)
        }

        // Clean full-bleed mobile writing scroll area
        val editorScroll = ScrollView(this).apply {
            isFillViewport = true
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        val inner = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18f), dp(12f), dp(18f), dp(18f))
        }

        val wordCountBadge = TextView(this).apply {
            text = "✍️ ${doc.wordCount()} words · Auto-saved ✓"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(t.muted)
            typeface = myanmarTypeface
            setPadding(0, 0, 0, dp(8f))
        }
        inner.addView(wordCountBadge)

        val titleEdit = EditText(this).apply {
            setText(doc.title)
            hint = "ခေါင်းစဉ် · Title…"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 21f)
            setTextColor(t.text)
            setHintTextColor(t.muted)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
            isSingleLine = true
            background = null
            setPadding(0, dp(4f), 0, dp(10f))
        }
        inner.addView(titleEdit)

        val bodyEdit = EditText(this).apply {
            setText(doc.body)
            hint = "Neko Keyboard ဖြင့် စာစရေးပါ… (Auto-save အမြဲလုပ်ပေးသည်)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16.5f)
            setTextColor(t.text)
            setHintTextColor(t.muted)
            typeface = myanmarTypeface
            setLineSpacing(dp(6f).toFloat(), 1.15f)
            gravity = Gravity.TOP or Gravity.START
            background = null
            minLines = 12
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            )
        }
        inner.addView(bodyEdit)
        editorScroll.addView(inner)
        container.addView(editorScroll)

        // Live Auto-Save watcher
        val watcher = object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) {
                doc.title = titleEdit.text.toString().ifBlank { "Untitled" }
                doc.body = bodyEdit.text.toString()
                doc.updatedAtMs = System.currentTimeMillis()
                repo.saveDocs(docs)
                wordCountBadge.text = "✍️ ${doc.wordCount()} words · Saved ✓"
            }
        }
        titleEdit.addTextChangedListener(watcher)
        bodyEdit.addTextChangedListener(watcher)

        // TRUE MOBILE-FIRST FLOATING THUMB-ZONE FORMAT BAR (sits right above Neko Keyboard!)
        val barScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            setBackgroundColor(t.bg)
            setPadding(dp(8f), dp(6f), dp(8f), dp(6f))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val barRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        fun insertAtCursor(prefix: String, wrapSuffix: String = "") {
            val start = bodyEdit.selectionStart.coerceAtLeast(0)
            val end = bodyEdit.selectionEnd.coerceAtLeast(start)
            val editable = bodyEdit.text ?: return
            if (wrapSuffix.isNotEmpty() && end > start) {
                val selected = editable.subSequence(start, end).toString()
                editable.replace(start, end, "$prefix$selected$wrapSuffix")
            } else {
                editable.insert(start, prefix + wrapSuffix)
                if (wrapSuffix.isNotEmpty()) {
                    bodyEdit.setSelection((start + prefix.length).coerceAtMost(editable.length))
                }
            }
            bodyEdit.requestFocus()
        }

        val formatChips = listOf(
            "H1" to { insertAtCursor("\n# ") },
            "H2" to { insertAtCursor("\n## ") },
            "B" to { insertAtCursor("**", "**") },
            "I" to { insertAtCursor("*", "*") },
            "• List" to { insertAtCursor("\n• ") },
            "☐ Todo" to { insertAtCursor("\n☐ ") },
            "❝ Quote" to { insertAtCursor("\n> ") },
            "🎀 Pin KB" to {
                val start = bodyEdit.selectionStart.coerceAtLeast(0)
                val end = bodyEdit.selectionEnd.coerceAtLeast(start)
                val snippet = if (end > start) {
                    bodyEdit.text.subSequence(start, end).toString()
                } else {
                    doc.body.lineSequence().firstOrNull { it.isNotBlank() }.orEmpty()
                }
                if (NekoKeyboardBridge.pinSnippetToKeyboard(this, snippet)) {
                    Toast.makeText(this, "🎀 Pinned to Neko Keyboard Snippets!", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(this, "Connect Neko Keyboard in ⌨️ Neko KB tab", Toast.LENGTH_SHORT).show()
                }
            },
            "📤 Share" to { sharePlainText(doc.title, doc.body) },
        )

        for ((label, action) in formatChips) {
            barRow.addView(
                TextView(this).apply {
                    text = label
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(t.text)
                    paint.isFakeBoldText = true
                    setPadding(dp(11f), dp(6f), dp(11f), dp(6f))
                    background = pillBg(t.surface, 99f, t.border)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        marginEnd = dp(6f)
                    }
                    setOnClickListener { action() }
                }
            )
        }
        barScroll.addView(barRow)
        container.addView(barScroll)
        return container
    }

    // ==================== TAB 3: NOTES (PASTEL STICKY NOTES & LIVE CHECKLISTS) ====================

    private fun buildNotesTab(): View {
        val t = theme()
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12f), dp(4f), dp(12f), dp(24f))
        }

        col.addView(
            makeBigPillButton("＋ မှတ်စု / Checklist အသစ် · New Note", t.accent, t.accentText) {
                createAndOpenNewNote()
            }.apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48f)).apply {
                    setMargins(dp(2f), 0, dp(2f), dp(10f))
                }
            }
        )

        val grid = GridLayout(this).apply { columnCount = 2 }
        for (note in notes) {
            val bgColor = if (t.isDark) t.surface else try {
                Color.parseColor(note.colorHex)
            } catch (_: Exception) {
                t.surface
            }
            val tile = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(12f), dp(12f), dp(12f), dp(10f))
                background = pillBg(bgColor, 18f, t.border)
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(4f), dp(4f), dp(4f), dp(6f))
                }
                setOnClickListener {
                    editingNoteId = note.id
                    renderAll()
                }
            }

            tile.addView(
                TextView(this).apply {
                    text = (if (note.pinned) "📌 " else "") + note.title.ifBlank { "Note" }
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                    setTextColor(t.text)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                    maxLines = 2
                    ellipsize = TextUtils.TruncateAt.END
                }
            )

            if (note.content.isNotBlank()) {
                tile.addView(
                    TextView(this).apply {
                        text = note.content
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                        setTextColor(t.muted)
                        typeface = myanmarTypeface
                        maxLines = 4
                        ellipsize = TextUtils.TruncateAt.END
                        setPadding(0, dp(5f), 0, dp(4f))
                    }
                )
            }

            // Live tappable checklists right on the sticky note card!
            for (chk in note.checks.take(4)) {
                tile.addView(
                    TextView(this).apply {
                        text = (if (chk.done) "☑ " else "☐ ") + chk.text
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                        setTextColor(if (chk.done) t.muted else t.text)
                        typeface = myanmarTypeface
                        if (chk.done) paintFlags = paintFlags or Paint.STRIKE_THRU_TEXT_FLAG
                        setPadding(0, dp(3f), 0, dp(3f))
                        setOnClickListener {
                            chk.done = !chk.done
                            repo.saveNotes(notes)
                            renderBody()
                        }
                    }
                )
            }

            // Bottom quick action strip: Pin directly into Neko Keyboard Snippets!
            val foot = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                setPadding(0, dp(8f), 0, 0)
            }
            foot.addView(
                TextView(this).apply {
                    text = "🎀 Pin KB"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                    setTextColor(t.accent)
                    paint.isFakeBoldText = true
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    background = pillBg(t.accentSoft, 99f)
                    setOnClickListener {
                        val payload = note.content.ifBlank {
                            note.checks.joinToString(" · ") { it.text }.ifBlank { note.title }
                        }
                        if (NekoKeyboardBridge.pinSnippetToKeyboard(this@MainActivity, payload)) {
                            Toast.makeText(this@MainActivity, "🎀 Pinned to Neko Keyboard 📋!", Toast.LENGTH_SHORT).show()
                        } else {
                            Toast.makeText(this@MainActivity, "Install Neko Keyboard in ⌨️ Neko KB tab", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            )
            tile.addView(foot)
            grid.addView(tile)
        }
        col.addView(grid)
        scroll.addView(col)
        return scroll
    }

    private fun buildNoteEditorView(noteId: String): View {
        val t = theme()
        val note = notes.firstOrNull { it.id == noteId } ?: run {
            editingNoteId = null
            return buildNotesTab()
        }

        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(8f), dp(16f), dp(28f))
        }

        // Color swatches
        val colors = listOf("#FFF0F6", "#ECFDF5", "#FEF9C3", "#F3E8FF", "#E0F2FE", "#FFEDD5")
        val swatchRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(10f))
        }
        for (hex in colors) {
            val active = note.colorHex.equals(hex, ignoreCase = true)
            val dot = View(this).apply {
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.parseColor(hex))
                    setStroke(dp(if (active) 2.5f else 1f), if (active) t.accent else t.border)
                }
                layoutParams = LinearLayout.LayoutParams(dp(28f), dp(28f)).apply { marginEnd = dp(8f) }
                setOnClickListener {
                    note.colorHex = hex
                    repo.saveNotes(notes)
                    renderBody()
                }
            }
            swatchRow.addView(dot)
        }
        swatchRow.addView(View(this).apply { layoutParams = LinearLayout.LayoutParams(0, 1, 1f) })
        swatchRow.addView(makeChipBtn("🗑 Delete", t) {
            confirmDelete("Delete this note?") {
                notes.removeAll { it.id == note.id }
                repo.saveNotes(notes)
                editingNoteId = null
                renderAll()
            }
        })
        col.addView(swatchRow)

        val card = makeCard(t)
        val titleEt = EditText(this).apply {
            setText(note.title)
            hint = "Note title · ခေါင်းစဉ်…"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
            setTextColor(t.text)
            setHintTextColor(t.muted)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
            isSingleLine = true
            background = null
        }
        val contentEt = EditText(this).apply {
            setText(note.content)
            hint = "မှတ်စုရေးပါ…"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setTextColor(t.text)
            setHintTextColor(t.muted)
            typeface = myanmarTypeface
            minLines = 4
            gravity = Gravity.TOP or Gravity.START
            background = null
            setPadding(0, dp(8f), 0, dp(8f))
        }
        val watcher = object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) {
                note.title = titleEt.text.toString()
                note.content = contentEt.text.toString()
                note.updatedAtMs = System.currentTimeMillis()
                repo.saveNotes(notes)
            }
        }
        titleEt.addTextChangedListener(watcher)
        contentEt.addTextChangedListener(watcher)
        card.addView(titleEt)
        card.addView(contentEt)

        // Checklist section
        card.addView(makeSectionTitle("☑️ Checklist Items", t))
        for ((idx, chk) in note.checks.withIndex()) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, dp(4f), 0, dp(4f))
            }
            row.addView(
                TextView(this).apply {
                    text = (if (chk.done) "☑ " else "☐ ") + chk.text
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                    setTextColor(if (chk.done) t.muted else t.text)
                    typeface = myanmarTypeface
                    if (chk.done) paintFlags = paintFlags or Paint.STRIKE_THRU_TEXT_FLAG
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                    setOnClickListener {
                        chk.done = !chk.done
                        repo.saveNotes(notes)
                        renderBody()
                    }
                }
            )
            row.addView(
                TextView(this).apply {
                    text = "✕"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    setTextColor(t.muted)
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    setOnClickListener {
                        note.checks.removeAt(idx)
                        repo.saveNotes(notes)
                        renderBody()
                    }
                }
            )
            card.addView(row)
        }

        val addCheckRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(8f), 0, 0)
        }
        val checkInput = EditText(this).apply {
            hint = "Add checklist item…"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTextColor(t.text)
            setHintTextColor(t.muted)
            typeface = myanmarTypeface
            isSingleLine = true
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            background = pillBg(t.surfaceSoft, 10f, t.border)
            layoutParams = LinearLayout.LayoutParams(0, dp(40f), 1f).apply { marginEnd = dp(8f) }
        }
        addCheckRow.addView(checkInput)
        addCheckRow.addView(
            makeSmallPill("+ Add", t.accent, t.accentText) {
                val txt = checkInput.text.toString().trim()
                if (txt.isNotEmpty()) {
                    note.checks.add(CheckItem(txt, false))
                    repo.saveNotes(notes)
                    renderBody()
                }
            }.apply { layoutParams = LinearLayout.LayoutParams(dp(72f), dp(40f)) }
        )
        card.addView(addCheckRow)
        col.addView(card)

        // Pin to Neko Keyboard + Convert to Document actions
        val actionRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        actionRow.addView(
            makeBigPillButton("🎀 Pin to Neko KB", t.accent, t.accentText) {
                val txt = note.content.ifBlank { note.title }
                if (NekoKeyboardBridge.pinSnippetToKeyboard(this, txt)) {
                    Toast.makeText(this, "🎀 Sent to Neko Keyboard Quick Snippets!", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(this, "Install Neko Keyboard in ⌨️ Neko KB tab", Toast.LENGTH_SHORT).show()
                }
            }.apply { layoutParams = LinearLayout.LayoutParams(0, dp(46f), 1f).apply { marginEnd = dp(8f) } }
        )
        actionRow.addView(
            makeBigPillButton("✍️ Open as Doc", t.accentSoft, t.accent) {
                val d = MobileDoc(
                    id = UUID.randomUUID().toString(),
                    title = note.title.ifBlank { "From Note" },
                    body = note.content + "\n" + note.checks.joinToString("\n") { (if (it.done) "☑ " else "☐ ") + it.text },
                    updatedAtMs = System.currentTimeMillis(),
                )
                docs.add(0, d)
                repo.saveDocs(docs)
                editingNoteId = null
                editingDocId = d.id
                activeTab = MobileTab.WRITE
                renderAll()
            }.apply { layoutParams = LinearLayout.LayoutParams(0, dp(46f), 1f) }
        )
        col.addView(actionRow)
        scroll.addView(col)
        return scroll
    }

    // ==================== TAB 4: READ (MOBILE POCKET EPUB / MD / TXT READER) ====================

    private fun buildBooksShelfTab(): View {
        val t = theme()
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(4f), dp(14f), dp(24f))
        }

        col.addView(
            makeBigPillButton("＋ Import Book (.epub · .txt · .md)", t.accent, t.accentText) {
                bookPickerLauncher.launch(arrayOf("application/epub+zip", "text/plain", "text/markdown", "*/*"))
            }.apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48f)).apply {
                    bottomMargin = dp(12f)
                }
            }
        )

        for (book in books) {
            val card = makeCard(t)
            card.setOnClickListener {
                readingBookId = book.id
                renderAll()
            }
            val pct = if (book.chapters.size <= 1) 100 else ((book.currentChapter + 1) * 100) / book.chapters.size
            card.addView(
                TextView(this).apply {
                    text = "📖 ${book.title}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
                    setTextColor(t.text)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                }
            )
            card.addView(
                TextView(this).apply {
                    text = "${book.author} · Chapter ${book.currentChapter + 1}/${book.chapters.size} ($pct%)"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(t.muted)
                    typeface = myanmarTypeface
                    setPadding(0, dp(3f), 0, dp(8f))
                }
            )
            val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            row.addView(
                makeSmallPill("📖 Continue Reading", t.accentSoft, t.accent) {
                    readingBookId = book.id
                    renderAll()
                }.apply { layoutParams = LinearLayout.LayoutParams(0, dp(36f), 1f).apply { marginEnd = dp(8f) } }
            )
            if (book.id != "starter-guide-book") {
                row.addView(makeChipBtn("🗑", t) {
                    confirmDelete("Remove \"${book.title}\"?") {
                        books.removeAll { it.id == book.id }
                        repo.saveBooks(books)
                        renderBody()
                    }
                })
            }
            card.addView(row)
            col.addView(card)
        }

        scroll.addView(col)
        return scroll
    }

    private fun buildReaderView(bookId: String): View {
        val t = theme()
        val book = books.firstOrNull { it.id == bookId } ?: run {
            readingBookId = null
            return buildBooksShelfTab()
        }
        val chIdx = book.currentChapter.coerceIn(0, book.chapters.lastIndex)
        val chapter = book.chapters[chIdx]

        val (paperBg, paperText) = when (repo.readerPaperMode) {
            "sepia" -> Color.parseColor("#FAF3E0") to Color.parseColor("#3E2B16")
            "rose" -> Color.parseColor("#FFF2F6") to Color.parseColor("#471B31")
            "night" -> Color.parseColor("#13101D") to Color.parseColor("#EFE9F5")
            else -> Color.parseColor("#FFFFFF") to Color.parseColor("#1E2430")
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(paperBg)
        }

        // Compact mobile reader comfort bar
        val controls = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(12f), dp(6f), dp(12f), dp(6f))
            setBackgroundColor(t.bg)
        }
        listOf("paper" to "⬜", "sepia" to "📜", "rose" to "🌸", "night" to "🌙").forEach { (mode, ico) ->
            val active = repo.readerPaperMode == mode
            controls.addView(
                TextView(this).apply {
                    text = ico
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    background = if (active) pillBg(t.accentSoft, 10f, t.accent) else null
                    setOnClickListener {
                        repo.readerPaperMode = mode
                        renderBody()
                    }
                }
            )
        }
        controls.addView(View(this).apply { layoutParams = LinearLayout.LayoutParams(0, 1, 1f) })
        controls.addView(makeChipBtn("A-", t) {
            repo.readerFontSp -= 1.5f
            renderBody()
        })
        controls.addView(makeChipBtn("A+", t) {
            repo.readerFontSp += 1.5f
            renderBody()
        })
        controls.addView(makeChipBtn("📝 Quote", t) {
            val excerpt = chapter.content.take(220).trim()
            notes.add(
                0,
                MobileNote(
                    id = UUID.randomUUID().toString(),
                    title = "📖 ${book.title}",
                    content = "“$excerpt…”\n— ${chapter.title}",
                    colorHex = "#FEF9C3",
                )
            )
            repo.saveNotes(notes)
            Toast.makeText(this, "Saved quote to Notes 📝", Toast.LENGTH_SHORT).show()
        })
        root.addView(controls)

        // Reading body
        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        val textCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20f), dp(18f), dp(20f), dp(28f))
        }
        textCol.addView(
            TextView(this).apply {
                text = chapter.title
                setTextSize(TypedValue.COMPLEX_UNIT_SP, repo.readerFontSp + 3f)
                setTextColor(paperText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                setPadding(0, 0, 0, dp(12f))
            }
        )
        textCol.addView(
            TextView(this).apply {
                text = chapter.content
                setTextSize(TypedValue.COMPLEX_UNIT_SP, repo.readerFontSp)
                setTextColor(paperText)
                typeface = myanmarTypeface
                setLineSpacing(dp(8f).toFloat(), 1.25f)
                setTextIsSelectable(true)
            }
        )
        scroll.addView(textCol)
        root.addView(scroll)

        // Bottom 1-thumb chapter switcher
        val chBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(14f), dp(8f), dp(14f), dp(8f))
            setBackgroundColor(t.bg)
        }
        chBar.addView(
            makeSmallPill("◀ Prev", t.surface, t.text) {
                if (book.currentChapter > 0) {
                    book.currentChapter--
                    repo.saveBooks(books)
                    renderBody()
                }
            }
        )
        chBar.addView(
            TextView(this).apply {
                text = "Ch ${chIdx + 1} / ${book.chapters.size}"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(t.muted)
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
        )
        chBar.addView(
            makeSmallPill("Next ▶", t.accent, t.accentText) {
                if (book.currentChapter < book.chapters.lastIndex) {
                    book.currentChapter++
                    repo.saveBooks(books)
                    renderBody()
                }
            }
        )
        root.addView(chBar)
        return root
    }

    // ==================== TAB 5: NEKO KEYBOARD LIVE INTEGRATION HUB ====================

    private fun buildNekoKeyboardTab(): View {
        val t = theme()
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(4f), dp(14f), dp(28f))
        }

        // 1. Live OS Connection Diagnostic & 1-Tap Setup Card
        col.addView(buildKeyboardStatusBanner(t))

        // 2. Live Pastel Theme Sync (NekoMobile <-> Neko Keyboard!)
        val themeCard = makeCard(t)
        themeCard.addView(makeSectionTitle("🎨 Sync Theme · NekoMobile ↔ Neko Keyboard", t))
        val syncRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(10f))
        }
        syncRow.addView(
            TextView(this).apply {
                text = "Theme ပြောင်းတိုင်း Neko Keyboard ပါ အလိုအလျောက်လိုက်ပြောင်းမည်"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.muted)
                typeface = myanmarTypeface
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
        )
        syncRow.addView(
            SwitchCompat(this).apply {
                isChecked = repo.autoSyncKeyboardTheme
                setOnCheckedChangeListener { _, checked ->
                    repo.autoSyncKeyboardTheme = checked
                }
            }
        )
        themeCard.addView(syncRow)

        val themeGrid = GridLayout(this).apply { columnCount = 2 }
        for (item in MobileThemes.ALL) {
            val active = item.id == repo.themeId
            val tile = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(10f), dp(10f), dp(10f), dp(10f))
                background = GradientDrawable().apply {
                    setColor(item.surfaceSoft)
                    cornerRadius = dp(14f).toFloat()
                    setStroke(dp(if (active) 2.2f else 1f), if (active) item.accent else item.border)
                }
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(4f), dp(4f), dp(4f), dp(4f))
                }
                setOnClickListener {
                    repo.themeId = item.id
                    val synced = if (repo.autoSyncKeyboardTheme) NekoKeyboardBridge.syncTheme(this@MainActivity, item.id) else false
                    Toast.makeText(
                        this@MainActivity,
                        if (synced) "${item.emoji} Applied & Synced to Neko Keyboard!" else "${item.emoji} Theme applied!",
                        Toast.LENGTH_SHORT,
                    ).show()
                    renderAll()
                }
            }
            tile.addView(
                TextView(this).apply {
                    text = "${item.emoji} ${item.nameEn}${if (active) " ✓" else ""}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(item.text)
                    paint.isFakeBoldText = true
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                }
            )
            tile.addView(
                TextView(this).apply {
                    text = item.nameMy
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                    setTextColor(item.muted)
                    typeface = myanmarTypeface
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                }
            )
            themeGrid.addView(tile)
        }
        themeCard.addView(themeGrid)
        col.addView(themeCard)

        // 3. 1-Tap Myanmar Layout Sync into Neko Keyboard!
        val layoutCard = makeCard(t)
        layoutCard.addView(makeSectionTitle("🇲🇲 Switch Neko Keyboard Myanmar Layout (6 Layouts)", t))
        for (opt in NekoKeyboardLayoutsCatalog.ALL) {
            val active = opt.id == repo.syncedLayoutId
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(11f), dp(9f), dp(11f), dp(9f))
                background = GradientDrawable().apply {
                    setColor(if (active) t.accentSoft else t.surfaceSoft)
                    cornerRadius = dp(12f).toFloat()
                    setStroke(dp(if (active) 2f else 1f), if (active) t.accent else t.border)
                }
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    bottomMargin = dp(6f)
                }
                setOnClickListener {
                    repo.syncedLayoutId = opt.id
                    val ok = NekoKeyboardBridge.syncLayout(this@MainActivity, opt.id)
                    Toast.makeText(
                        this@MainActivity,
                        if (ok) "${opt.emoji} Neko Keyboard switched to ${opt.nameMy}!" else "Install Neko Keyboard v1.2.1 to sync live",
                        Toast.LENGTH_SHORT,
                    ).show()
                    renderBody()
                }
            }
            row.addView(
                TextView(this).apply {
                    text = "${opt.emoji} ${opt.nameMy}${if (active) "  ✓" else ""}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    setTextColor(if (active) t.accent else t.text)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                }
            )
            row.addView(
                TextView(this).apply {
                    text = opt.descMy
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                    setTextColor(t.muted)
                    typeface = myanmarTypeface
                }
            )
            layoutCard.addView(row)
        }
        col.addView(layoutCard)

        // 4. Test Box + Send Snippet directly into Neko Keyboard
        val testCard = makeCard(t)
        testCard.addView(makeSectionTitle("💬 Test Neko Keyboard & Pin Custom Snippet", t))
        val et = EditText(this).apply {
            hint = "စမ်းရိုက်ပါ (ပ+ါ+ေ+စ = ပါစေ) သို့မဟုတ် Keyboard Snippets ထဲပို့မယ့်စာ ရိုက်ပါ 🎀"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTextColor(t.text)
            setHintTextColor(t.muted)
            typeface = myanmarTypeface
            minLines = 2
            setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
            background = pillBg(t.surfaceSoft, 12f, t.border)
        }
        testCard.addView(et)
        testCard.addView(
            makeBigPillButton("🎀 Send to Neko Keyboard Quick Snippets", t.accent, t.accentText) {
                val txt = et.text.toString().trim()
                if (txt.isEmpty()) {
                    Toast.makeText(this, "စာလေးအရင်ရိုက်ပေးပါ", Toast.LENGTH_SHORT).show()
                } else if (NekoKeyboardBridge.pinSnippetToKeyboard(this, txt)) {
                    et.setText("")
                    Toast.makeText(this, "🎀 Added to Neko Keyboard 📋 Snippets!", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(this, "Install Neko Keyboard v1.2.1 first", Toast.LENGTH_SHORT).show()
                }
            }.apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44f)).apply {
                    topMargin = dp(8f)
                }
            }
        )
        col.addView(testCard)

        // 5. Neko Hub Link Card
        val hubCard = makeCard(t)
        hubCard.addView(makeSectionTitle("🐱 Neko Hub & Updates (Alpha Stable / Beta / Nightly)", t))
        hubCard.addView(
            makeBigPillButton("🌐 Open Neko Hub & Launcher", t.accentSoft, t.accent) {
                NekoKeyboardBridge.openUrl(this, NekoKeyboardBridge.NEKO_HUB_WEB_URL)
            }.apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44f))
            }
        )
        col.addView(hubCard)

        scroll.addView(col)
        return scroll
    }

    private fun buildKeyboardStatusBanner(t: MobileTheme): View {
        val state = NekoKeyboardBridge.getConnectionState(this)
        val card = makeCard(t)

        val (headline, sub, primaryLabel, primaryAction) = when (state) {
            NekoKeyboardBridge.ConnectionState.ACTIVE_CONNECTED -> Quad(
                "🐱🎀 Neko Keyboard Connected & Active ✓",
                "Theme Sync, Layout Sync နှင့် Quick Snippets ပို့ခြင်း အပြည့်အဝ ချိတ်ဆက်ပြီးပါပြီ။",
                "🚀 Open Neko Keyboard Studio",
                {
                    if (!NekoKeyboardBridge.openNekoKeyboardApp(this)) {
                        NekoKeyboardBridge.showKeyboardPicker(this)
                    }
                },
            )
            NekoKeyboardBridge.ConnectionState.ENABLED_NOT_ACTIVE -> Quad(
                "🌸 Neko Keyboard Enabled · Tap to Switch",
                "Neko Keyboard ဖွင့်ထားပြီးသားပါ — အောက်ကခလုတ်နှိပ်ပြီး Default Keyboard အဖြစ် ရွေးပေးပါ။",
                "⌨️ Switch to Neko Keyboard",
                { NekoKeyboardBridge.showKeyboardPicker(this) },
            )
            NekoKeyboardBridge.ConnectionState.INSTALLED_NOT_ENABLED -> Quad(
                "✨ Neko Keyboard Installed · Enable in 1 Tap",
                "ဖုန်း Settings ထဲမှာ Neko Keyboard ကို ဖွင့်ပေးရုံဖြင့် ချိတ်ဆက်သွားပါမည်။",
                "⚙️ Enable Neko Keyboard",
                { NekoKeyboardBridge.openEnableKeyboardSettings(this) },
            )
            NekoKeyboardBridge.ConnectionState.NOT_INSTALLED -> Quad(
                "⬇️ Connect Neko Keyboard (v1.2.1)",
                "NekoMobile နှင့် အကောင်းဆုံးတွဲဖက်သုံးနိုင်ရန် Neko Keyboard (မြန်မာ Gboard Default + Eng Grammar + Theme ၁၆ မျိုး) ကို သွင်းလိုက်ပါ။",
                "⬇️ Download Neko Keyboard APK",
                { NekoKeyboardBridge.openUrl(this, NekoKeyboardBridge.KEYBOARD_DOWNLOAD_URL) },
            )
        }

        card.addView(
            TextView(this).apply {
                text = headline
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
                setTextColor(if (state == NekoKeyboardBridge.ConnectionState.ACTIVE_CONNECTED) Color.parseColor("#059669") else t.text)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
            }
        )
        card.addView(
            TextView(this).apply {
                text = sub
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.muted)
                typeface = myanmarTypeface
                setPadding(0, dp(4f), 0, dp(10f))
            }
        )
        card.addView(
            makeBigPillButton(
                primaryLabel,
                if (state == NekoKeyboardBridge.ConnectionState.ACTIVE_CONNECTED) Color.parseColor("#10B981") else t.accent,
                Color.WHITE,
                primaryAction,
            ).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44f))
            }
        )
        return card
    }

    // ==================== HELPERS ====================

    private data class Quad<A, B, C, D>(val a: A, val b: B, val c: C, val d: D)

    private fun createAndOpenNewDoc() {
        val d = MobileDoc(
            id = UUID.randomUUID().toString(),
            title = "စာမူအသစ် · ${SimpleDateFormat("MMM d", Locale.US).format(Date())}",
            body = "",
            updatedAtMs = System.currentTimeMillis(),
        )
        docs.add(0, d)
        repo.saveDocs(docs)
        editingDocId = d.id
        activeTab = MobileTab.WRITE
        renderAll()
    }

    private fun createAndOpenNewNote() {
        val n = MobileNote(
            id = UUID.randomUUID().toString(),
            title = "",
            content = "",
            colorHex = "#FFF0F6",
            updatedAtMs = System.currentTimeMillis(),
        )
        notes.add(0, n)
        repo.saveNotes(notes)
        editingNoteId = n.id
        activeTab = MobileTab.NOTES
        renderAll()
    }

    private fun buildDocRowCompact(doc: MobileDoc, t: MobileTheme): View = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(dp(10f), dp(9f), dp(10f), dp(9f))
        background = pillBg(t.surfaceSoft, 12f, t.border)
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            bottomMargin = dp(6f)
        }
        setOnClickListener {
            editingDocId = doc.id
            activeTab = MobileTab.WRITE
            renderAll()
        }
        addView(
            TextView(this@MainActivity).apply {
                text = "📄 ${doc.title}"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTextColor(t.text)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
        )
        addView(
            TextView(this@MainActivity).apply {
                text = "${doc.wordCount()}w →"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.accent)
                paint.isFakeBoldText = true
            }
        )
    }

    private fun sharePlainText(title: String, body: String) {
        val share = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, title)
            putExtra(Intent.EXTRA_TEXT, "$title\n\n$body")
        }
        startActivity(Intent.createChooser(share, "Share via…"))
    }

    private fun confirmDelete(message: String, onConfirm: () -> Unit) {
        AlertDialog.Builder(this)
            .setMessage(message)
            .setPositiveButton("Delete") { _, _ -> onConfirm() }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun formatTime(ms: Long): String =
        SimpleDateFormat("MMM d · HH:mm", Locale.US).format(Date(ms))

    private fun makeCard(t: MobileTheme): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(15f), dp(14f), dp(15f), dp(14f))
        background = pillBg(t.surface, 20f, t.border)
        elevation = dp(1.5f).toFloat()
        layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
        ).apply { bottomMargin = dp(12f) }
    }

    private fun makeSectionTitle(title: String, t: MobileTheme): TextView = TextView(this).apply {
        text = title
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
        setTextColor(t.text)
        typeface = myanmarTypeface
        paint.isFakeBoldText = true
        setPadding(0, 0, 0, dp(8f))
    }

    private fun makeBigPillButton(label: String, bg: Int, fg: Int, onClick: () -> Unit): TextView = TextView(this).apply {
        text = label
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
        setTextColor(fg)
        typeface = myanmarTypeface
        paint.isFakeBoldText = true
        gravity = Gravity.CENTER
        background = pillBg(bg, 14f)
        setOnClickListener { onClick() }
    }

    private fun makeSmallPill(label: String, bg: Int, fg: Int, onClick: () -> Unit): TextView = TextView(this).apply {
        text = label
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setTextColor(fg)
        typeface = myanmarTypeface
        paint.isFakeBoldText = true
        gravity = Gravity.CENTER
        setPadding(dp(12f), dp(6f), dp(12f), dp(6f))
        background = pillBg(bg, 12f)
        setOnClickListener { onClick() }
    }

    private fun makeChipBtn(label: String, t: MobileTheme, onClick: () -> Unit): TextView = TextView(this).apply {
        text = label
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTextColor(t.text)
        paint.isFakeBoldText = true
        setPadding(dp(9f), dp(4f), dp(9f), dp(4f))
        background = pillBg(t.surfaceSoft, 99f, t.border)
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            marginStart = dp(5f)
        }
        setOnClickListener { onClick() }
    }

    private fun pillBg(fill: Int, radiusDp: Float, stroke: Int? = null): GradientDrawable =
        GradientDrawable().apply {
            setColor(fill)
            cornerRadius = dp(radiusDp).toFloat()
            if (stroke != null) setStroke(dp(1f), stroke)
        }
}
