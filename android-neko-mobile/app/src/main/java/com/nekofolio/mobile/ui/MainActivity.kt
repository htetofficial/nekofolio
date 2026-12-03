package com.nekofolio.mobile.ui

import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.TextUtils
import android.text.TextWatcher
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.InputMethodManager
import android.widget.CheckBox
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.GridLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.nekofolio.mobile.R
import com.nekofolio.mobile.bridge.NekoKeyboardBridge
import com.nekofolio.mobile.data.DictionaryEngine
import com.nekofolio.mobile.data.MobileVaultRepository
import com.nekofolio.mobile.model.BookBookmark
import com.nekofolio.mobile.model.CheckItem
import com.nekofolio.mobile.model.DbColumn
import com.nekofolio.mobile.model.DbFieldType
import com.nekofolio.mobile.model.DbRow
import com.nekofolio.mobile.model.DictEntry
import com.nekofolio.mobile.model.MobileBook
import com.nekofolio.mobile.model.MobileDatabase
import com.nekofolio.mobile.model.MobileDoc
import com.nekofolio.mobile.model.MobileFolder
import com.nekofolio.mobile.model.MobileNote
import com.nekofolio.mobile.model.MobileSettings
import com.nekofolio.mobile.model.MobileTheme
import com.nekofolio.mobile.model.MobileThemes
import com.nekofolio.mobile.model.NekoKeyboardLayoutsCatalog
import com.nekofolio.mobile.model.ReaderThemes
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.UUID
import java.util.concurrent.Executors

/**
 * NekoMobile v1.1.0 — Dedicated Native Mobile-First App for Android Phones
 * - Android 15 Edge-to-Edge WindowInsets (zero overlap with status bar, notch, nav bar & IME!)
 * - Live WYSIWYG Text Styles while typing with Neko Keyboard (B/I/U/S/H1-H3/Colors/Highlights/Fonts)
 * - Desktop-Grade Dictionary (Ornagai 50K+, WordNet 155K+, CC-CEDICT, JMdict, Volubilis + Custom Import)
 * - Structured Mobile-First Databases (Cards + Table + CSV Import/Export)
 * - Full File & Folder System + SAF Import/Export + Vault Backup/Restore
 * - Realistic Page-Turning E-Book Reader (finger drag paper peel + tap edges + Scroll mode + TOC + Bookmarks)
 * - Smart In-App Navigation Back Stack + Full Settings Screen + Live Neko Keyboard Bridge!
 */
class MainActivity : AppCompatActivity() {

    private sealed class Screen {
        data object HomeTab : Screen()
        data object FilesTab : Screen()
        data object NotesTab : Screen()
        data object ReadTab : Screen()
        data object ToolsTab : Screen()
        data class WriteEditor(val docId: String) : Screen()
        data class NoteEditor(val noteId: String) : Screen()
        data class BookReader(val bookId: String) : Screen()
        data class DatabaseDetail(val dbId: String) : Screen()
        data class DictionaryScreen(val initialQuery: String = "") : Screen()
        data object NekoKbScreen : Screen()
        data object SettingsScreen : Screen()
    }

    private lateinit var vault: MobileVaultRepository
    private lateinit var dictEngine: DictionaryEngine
    private lateinit var ui: MobileUiKit
    private var myanmarTypeface: Typeface = Typeface.DEFAULT
    private val bgExecutor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())

    private lateinit var settings: MobileSettings
    private var folders = mutableListOf<MobileFolder>()
    private var docs = mutableListOf<MobileDoc>()
    private var notes = mutableListOf<MobileNote>()
    private var books = mutableListOf<MobileBook>()
    private var databases = mutableListOf<MobileDatabase>()

    // Navigation & UI state
    private val navStack = ArrayDeque<Screen>()
    private val currentScreen: Screen get() = navStack.lastOrNull() ?: Screen.HomeTab
    private var selectedFolderFilter: String = "all"
    private var fileSearchQuery: String = ""
    private var dbTableViewMode: Boolean = false
    private var lastBackPressMs: Long = 0L

    // Active screen controllers for safe saving & back handling
    private var activeRichController: RichEditorController? = null
    private var activeDocSaver: (() -> Unit)? = null
    private var activeNoteSaver: (() -> Unit)? = null
    private var activeReaderOverlayCloser: (() -> Boolean)? = null
    private var activeReaderControlsVisible: Boolean = false

    // Root views & Edge-to-Edge inset state
    private lateinit var rootLayout: LinearLayout
    private lateinit var topBar: LinearLayout
    private lateinit var contentHost: FrameLayout
    private lateinit var bottomNav: LinearLayout

    private var sysTopPx = 0
    private var sysBottomPx = 0
    private var sysLeftPx = 0
    private var sysRightPx = 0
    private var imeBottomPx = 0

    // Pending SAF Export Payload
    private var pendingExportContent: String? = null

    private val importBookLauncher = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@registerForActivityResult
        bgExecutor.execute {
            val book = vault.importBookFromUri(uri)
            mainHandler.post {
                if (book != null) {
                    books.add(0, book)
                    vault.saveBooks(books)
                    toast("📚 Imported \"${book.title}\" (${book.chapters.size} chapters)")
                    pushScreen(Screen.BookReader(book.id))
                } else {
                    toast("စာအုပ်ဖိုင် (.epub, .txt, .md, .html) ဖွင့်မရပါ")
                }
            }
        }
    }

    private val importGeneralFileLauncher = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@registerForActivityResult
        val fileName = vault.resolveFileName(uri).lowercase()
        bgExecutor.execute {
            when {
                fileName.endsWith(".epub") -> {
                    val b = vault.importBookFromUri(uri)
                    mainHandler.post {
                        if (b != null) {
                            books.add(0, b)
                            vault.saveBooks(books)
                            toast("📚 Book imported: ${b.title}")
                            renderScreen()
                        } else toast("EPUB ဖိုင် ဖွင့်မရပါ")
                    }
                }
                fileName.endsWith(".csv") -> {
                    val db = vault.importCsvAsDatabase(uri)
                    mainHandler.post {
                        if (db != null) {
                            databases.add(0, db)
                            vault.saveDatabases(databases)
                            toast("🗃️ CSV imported as Database: ${db.name}")
                            pushScreen(Screen.DatabaseDetail(db.id))
                        } else toast("CSV ဖိုင် ဖတ်မရပါ")
                    }
                }
                else -> {
                    val folder = if (selectedFolderFilter == "all") "root" else selectedFolderFilter
                    val doc = vault.importDocumentFromUri(uri, folder)
                    mainHandler.post {
                        if (doc != null) {
                            docs.add(0, doc)
                            vault.saveDocs(docs)
                            toast("📄 Document imported: ${doc.title}")
                            pushScreen(Screen.WriteEditor(doc.id))
                        } else toast("ဖိုင်ဖတ်မရပါ (.md/.txt/.html/.epub/.csv)")
                    }
                }
            }
        }
    }

    private val importDictLauncher = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@registerForActivityResult
        val name = vault.resolveFileName(uri)
        toast("📖 Importing $name…")
        bgExecutor.execute {
            val pack = dictEngine.importCustomDictionaryUri(uri, name)
            mainHandler.post {
                if (pack != null) {
                    toast("✅ Added dictionary \"${pack.name}\" (${pack.entryCount} entries)")
                    renderScreen()
                } else {
                    toast("Dictionary format မမှန်ပါ (.tsv, .tsv.gz, .csv, .json, .txt)")
                }
            }
        }
    }

    private val exportFileLauncher = registerForActivityResult(ActivityResultContracts.CreateDocument("*/*")) { uri: Uri? ->
        val payload = pendingExportContent ?: return@registerForActivityResult
        pendingExportContent = null
        if (uri == null) return@registerForActivityResult
        bgExecutor.execute {
            val ok = vault.writeTextToUri(uri, payload)
            mainHandler.post {
                toast(if (ok) "💾 Exported successfully ✓" else "Export မအောင်မြင်ပါ")
            }
        }
    }

    private val restoreBackupLauncher = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@registerForActivityResult
        bgExecutor.execute {
            val ok = vault.restoreFullBackupUri(uri)
            mainHandler.post {
                if (ok) {
                    reloadAllVaultData()
                    toast("✅ Vault Backup restored successfully!")
                    renderScreen()
                } else {
                    toast("NekoMobile Backup JSON ဖိုင် မဟုတ်ပါ")
                }
            }
        }
    }

    private fun dp(v: Float): Int = ui.dp(v)
    private fun theme(): MobileTheme = MobileThemes.byId(settings.themeId)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Explicit Edge-to-Edge with full inset handling (prevents Android 15 overlap!)
        WindowCompat.setDecorFitsSystemWindows(window, false)

        vault = MobileVaultRepository(this)
        dictEngine = DictionaryEngine(this)
        myanmarTypeface = try {
            Typeface.createFromAsset(assets, "fonts/Pyidaungsu-Regular.ttf")
        } catch (_: Exception) {
            Typeface.DEFAULT
        }
        ui = MobileUiKit(this, myanmarTypeface)
        reloadAllVaultData()

        buildRootShell()
        setupEdgeToEdgeInsets()
        setupSmartBackNavigation()

        if (navStack.isEmpty()) navStack.addLast(Screen.HomeTab)
        handleIncomingShareIntent(intent)
        renderScreen()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIncomingShareIntent(intent)
    }

    override fun onResume() {
        super.onResume()
        // Refresh live Neko Keyboard status badges if visible
        if (currentScreen is Screen.HomeTab || currentScreen is Screen.NekoKbScreen || currentScreen is Screen.ToolsTab) {
            renderScreen()
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        bgExecutor.shutdownNow()
    }

    private fun reloadAllVaultData() {
        settings = vault.loadSettings()
        folders = vault.loadFolders()
        docs = vault.loadDocs()
        notes = vault.loadNotes()
        books = vault.loadBooks()
        databases = vault.loadDatabases()
    }

    private fun handleIncomingShareIntent(incoming: Intent?) {
        if (incoming?.action == Intent.ACTION_SEND && incoming.type == "text/plain") {
            val shared = incoming.getStringExtra(Intent.EXTRA_TEXT)?.trim().orEmpty()
            if (shared.isNotEmpty()) {
                val n = MobileNote(
                    id = "note_${System.currentTimeMillis()}",
                    title = "Shared Note ✨",
                    content = shared,
                    colorHex = "#FFF0F6",
                )
                notes.add(0, n)
                vault.saveNotes(notes)
                pushScreen(Screen.NoteEditor(n.id))
                toast("📝 Shared text saved to NekoMobile!")
            }
        }
    }

    // ==================== ROOT SHELL + ANDROID 15 SAFE INSETS ====================

    private fun buildRootShell() {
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
            elevation = dp(2f).toFloat()
        }
        contentHost = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        bottomNav = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            elevation = dp(8f).toFloat()
        }
        rootLayout.addView(topBar)
        rootLayout.addView(contentHost)
        rootLayout.addView(bottomNav)
        setContentView(rootLayout)
    }

    private fun setupEdgeToEdgeInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(rootLayout) { _, insets ->
            val sys = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            sysTopPx = sys.top
            sysBottomPx = sys.bottom
            sysLeftPx = sys.left
            sysRightPx = sys.right
            imeBottomPx = ime.bottom
            applyInsetLayout()
            insets
        }
        ViewCompat.requestApplyInsets(rootLayout)
    }

    private fun applyInsetLayout() {
        val isReader = currentScreen is Screen.BookReader
        val isEditor = currentScreen is Screen.WriteEditor || currentScreen is Screen.NoteEditor
        val kbVisible = imeBottomPx > dp(80f)

        // 1. Top bar ALWAYS sits cleanly below status bar & camera cutout!
        topBar.setPadding(
            dp(12f) + sysLeftPx,
            sysTopPx + dp(8f),
            dp(12f) + sysRightPx,
            dp(8f),
        )

        // 2. Bottom nav visibility: hidden in immersive BookReader AND hidden while typing so styles bar sits flush on keyboard!
        val showBottomNav = !isReader && !(kbVisible && isEditor) && !isSubScreen(currentScreen)
        bottomNav.visibility = if (showBottomNav) View.VISIBLE else View.GONE
        bottomNav.setPadding(
            dp(6f) + sysLeftPx,
            dp(6f),
            dp(6f) + sysRightPx,
            sysBottomPx + dp(6f),
        )

        // 3. Content host gets exact IME padding when typing, or nav bar padding when bottomNav is hidden!
        val bottomContentPad = when {
            kbVisible -> imeBottomPx
            !showBottomNav -> sysBottomPx
            else -> 0
        }
        val topContentPad = if (topBar.visibility == View.GONE) sysTopPx else 0
        contentHost.setPadding(sysLeftPx, topContentPad, sysRightPx, bottomContentPad)
    }

    private fun isSubScreen(screen: Screen): Boolean = when (screen) {
        is Screen.HomeTab, is Screen.FilesTab, is Screen.NotesTab, is Screen.ReadTab, is Screen.ToolsTab -> false
        else -> true
    }

    // ==================== SMART BACK NAVIGATION SYSTEM ====================

    private fun setupSmartBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                handleBackAction()
            }
        })
    }

    private fun handleBackAction() {
        // 1. Collapse inline rich-styles drawer first without leaving editor!
        if (activeRichController?.collapseStylesDrawer() == true) return
        // 2. Close reader TOC/Settings overlay first!
        if (activeReaderOverlayCloser?.invoke() == true) return

        // 3. Save active editor cleanly before popping
        flushActiveEditors()
        hideKeyboard()

        // 4. Pop sub-screen from real navigation stack
        if (navStack.size > 1) {
            navStack.removeLast()
            renderScreen()
            return
        }

        // 5. If on another root tab, smoothly return to Home tab
        if (currentScreen !is Screen.HomeTab) {
            navStack.clear()
            navStack.addLast(Screen.HomeTab)
            renderScreen()
            return
        }

        // 6. Double-back to exit protection on Home root
        val now = System.currentTimeMillis()
        if (now - lastBackPressMs < 2000L) {
            finish()
        } else {
            lastBackPressMs = now
            toast("ထွက်ရန် နောက်တစ်ကြိမ် Back နှိပ်ပါ · Press Back again to exit")
        }
    }

    private fun switchRootTab(tab: Screen) {
        flushActiveEditors()
        hideKeyboard()
        navStack.clear()
        navStack.addLast(tab)
        renderScreen()
    }

    private fun pushScreen(screen: Screen) {
        flushActiveEditors()
        if (navStack.lastOrNull() != screen) {
            navStack.addLast(screen)
        }
        renderScreen()
    }

    private fun flushActiveEditors() {
        activeDocSaver?.invoke()
        activeNoteSaver?.invoke()
        activeDocSaver = null
        activeNoteSaver = null
        activeRichController = null
        activeReaderOverlayCloser = null
    }

    // ==================== MAIN RENDER ORCHESTRATOR ====================

    private fun renderScreen() {
        val t = theme()
        val screen = currentScreen

        // Keep screen on while reading if enabled in Settings
        if (screen is Screen.BookReader && settings.readerKeepScreenOn) {
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }

        // System bars appearance (sharp readable icons in both light & dark themes!)
        val darkStatus = if (screen is Screen.BookReader) ReaderThemes.byIdx(settings.readerThemeIdx).isDark else t.isDark
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = !darkStatus
            isAppearanceLightNavigationBars = !darkStatus
        }

        rootLayout.setBackgroundColor(if (screen is Screen.BookReader) ReaderThemes.byIdx(settings.readerThemeIdx).bg else t.bg)

        renderTopBar(t, screen)
        renderBottomNav(t, screen)

        contentHost.removeAllViews()
        val view: View = when (screen) {
            is Screen.HomeTab -> buildHomeScreen(t)
            is Screen.FilesTab -> buildFilesScreen(t)
            is Screen.NotesTab -> buildNotesScreen(t)
            is Screen.ReadTab -> buildReadShelfScreen(t)
            is Screen.ToolsTab -> buildToolsScreen(t)
            is Screen.WriteEditor -> buildWriteEditorScreen(t, screen.docId)
            is Screen.NoteEditor -> buildNoteEditorScreen(t, screen.noteId)
            is Screen.BookReader -> buildBookReaderScreen(t, screen.bookId)
            is Screen.DatabaseDetail -> buildDatabaseDetailScreen(t, screen.dbId)
            is Screen.DictionaryScreen -> buildDictionaryScreen(t, screen.initialQuery)
            is Screen.NekoKbScreen -> buildNekoKbScreen(t)
            is Screen.SettingsScreen -> buildSettingsScreen(t)
        }
        contentHost.addView(
            view,
            FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT),
        )
        applyInsetLayout()
    }

    private fun renderTopBar(t: MobileTheme, screen: Screen) {
        if (screen is Screen.BookReader) {
            // Reader manages its own immersive toggleable top bar!
            topBar.visibility = View.GONE
            return
        }
        topBar.visibility = View.VISIBLE
        topBar.setBackgroundColor(t.surface)
        topBar.removeAllViews()

        if (isSubScreen(screen)) {
            topBar.addView(
                TextView(this).apply {
                    text = "← Back"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                    setTextColor(t.accent)
                    paint.isFakeBoldText = true
                    setPadding(dp(11f), dp(6f), dp(12f), dp(6f))
                    background = ui.roundedBg(t.accentSoft, 99f)
                    setOnClickListener { handleBackAction() }
                }
            )
        } else {
            topBar.addView(
                ImageView(this).apply {
                    setImageResource(R.drawable.neko_mobile_icon)
                    scaleType = ImageView.ScaleType.CENTER_CROP
                    clipToOutline = true
                    background = ui.roundedBg(t.accentSoft, 11f)
                    layoutParams = LinearLayout.LayoutParams(dp(34f), dp(34f)).apply { marginEnd = dp(10f) }
                }
            )
        }

        val titleText = when (screen) {
            is Screen.HomeTab -> "NekoMobile ${t.emoji}"
            is Screen.FilesTab -> "📁 Files & Docs"
            is Screen.NotesTab -> "📝 Sticky Notes"
            is Screen.ReadTab -> "📚 Book Shelf"
            is Screen.ToolsTab -> "🧩 Studio Tools"
            is Screen.WriteEditor -> "✍️ Writer"
            is Screen.NoteEditor -> "📝 Note Editor"
            is Screen.DatabaseDetail -> "🗃️ Database"
            is Screen.DictionaryScreen -> "📖 Dictionary"
            is Screen.NekoKbScreen -> "⌨️ Neko KB Sync"
            is Screen.SettingsScreen -> "⚙️ Settings"
            is Screen.BookReader -> "📖 Reader"
        }

        topBar.addView(
            TextView(this).apply {
                text = titleText
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
                setTextColor(t.text)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
                setPadding(dp(8f), 0, dp(8f), 0)
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
        )

        // Contextual quick buttons on right side of topBar
        if (screen is Screen.WriteEditor) {
            val doc = docs.firstOrNull { it.id == screen.docId }
            topBar.addView(
                TextView(this).apply {
                    text = "💾 Export"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(t.text)
                    paint.isFakeBoldText = true
                    setPadding(dp(10f), dp(6f), dp(10f), dp(6f))
                    background = ui.roundedBg(t.surfaceSoft, 99f, t.border, 1f)
                    setOnClickListener { if (doc != null) promptExportDoc(doc) }
                }
            )
        } else if (screen !is Screen.SettingsScreen) {
            val kbState = NekoKeyboardBridge.getConnectionState(this)
            val kbActive = kbState == NekoKeyboardBridge.ConnectionState.ACTIVE_CONNECTED
            topBar.addView(
                TextView(this).apply {
                    text = if (kbActive) "🐱 KB ✓" else "⌨️ KB"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                    setTextColor(if (kbActive) Color.WHITE else t.text)
                    paint.isFakeBoldText = true
                    setPadding(dp(10f), dp(5f), dp(10f), dp(5f))
                    background = ui.roundedBg(
                        if (kbActive) Color.parseColor("#10B981") else t.surfaceSoft,
                        99f,
                        if (kbActive) null else t.border,
                    )
                    layoutParams = LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                    ).apply { marginEnd = dp(6f) }
                    setOnClickListener { pushScreen(Screen.NekoKbScreen) }
                }
            )
            topBar.addView(
                TextView(this).apply {
                    text = "⚙️"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    background = ui.roundedBg(t.surfaceSoft, 99f, t.border, 1f)
                    setOnClickListener { pushScreen(Screen.SettingsScreen) }
                }
            )
        }
    }

    private fun renderBottomNav(t: MobileTheme, screen: Screen) {
        bottomNav.setBackgroundColor(t.surface)
        bottomNav.removeAllViews()

        val items: List<Triple<Screen, String, String>> = listOf(
            Triple(Screen.HomeTab, "🏠", "Home"),
            Triple(Screen.FilesTab, "📁", "Files"),
            Triple(Screen.NotesTab, "📝", "Notes"),
            Triple(Screen.ReadTab, "📚", "Read"),
            Triple(Screen.ToolsTab, "🧩", "Tools"),
        )
        items.forEach { (tab, emoji, label) ->
            val active = screen == tab
            val tabBox = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(dp(4f), dp(5f), dp(4f), dp(5f))
                background = if (active) ui.roundedBg(t.accentSoft, 16f) else null
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                    marginStart = dp(3f)
                    marginEnd = dp(3f)
                }
                setOnClickListener { switchRootTab(tab) }
            }
            tabBox.addView(TextView(this).apply {
                text = emoji
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
            })
            tabBox.addView(TextView(this).apply {
                text = label
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                setTextColor(if (active) t.accent else t.muted)
                paint.isFakeBoldText = active
            })
            bottomNav.addView(tabBox)
        }
    }

    // ==================== 1. HOME SCREEN ====================

    private fun buildHomeScreen(t: MobileTheme): View {
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(10f), dp(14f), dp(22f))
        }

        // Hero Greeting & Stats
        val totalWords = docs.sumOf { it.wordCount() }
        val goalPct = ((totalWords * 100) / settings.dailyWordGoal.coerceAtLeast(1)).coerceIn(0, 100)
        val month = Calendar.getInstance().get(Calendar.MONTH) + 1
        val greet = if (month == 12) "🎄 Merry Christmas · ခရစ္စမတ် NekoMobile" else "🌸 မင်္ဂလာပါ · NekoMobile v1.1"

        val hero = ui.card(t, 16f)
        hero.addView(TextView(this).apply {
            text = greet
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 17.5f)
            setTextColor(t.text)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
        })
        hero.addView(TextView(this).apply {
            text = "Mobile-First စာရေး (Live Styles) · အဘိဓာန် · ဒေတာဘေ့စ် · စာရွက်လှန် Ebook Reader 🐱🎀"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTextColor(t.muted)
            typeface = myanmarTypeface
            setPadding(0, dp(4f), 0, dp(10f))
        })

        // 4 compact stat pills
        val statRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        listOf(
            Triple("✍️ $totalWords", "Goal $goalPct%", Screen.FilesTab),
            Triple("🗃️ ${databases.size}", "Databases", Screen.ToolsTab),
            Triple("📖 ${dictEngine.installedOfficialCount()}+", "Dict Packs", Screen.DictionaryScreen()),
            Triple("📚 ${books.size}", "E-Books", Screen.ReadTab),
        ).forEach { (big, sub, target) ->
            statRow.addView(LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(dp(6f), dp(8f), dp(6f), dp(8f))
                background = ui.roundedBg(t.surfaceSoft, 14f, t.border, 1f)
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                    marginEnd = dp(5f)
                }
                addView(TextView(this@MainActivity).apply {
                    text = big
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    setTextColor(t.text)
                    paint.isFakeBoldText = true
                })
                addView(TextView(this@MainActivity).apply {
                    text = sub
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                    setTextColor(t.muted)
                })
                setOnClickListener {
                    if (isSubScreen(target)) pushScreen(target) else switchRootTab(target)
                }
            })
        }
        hero.addView(statRow)
        col.addView(hero)

        // Quick 1-Thumb Action Buttons (2 rows)
        val actRow1 = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8f)
            }
        }
        actRow1.addView(ui.pillButton("✍️ စာအသစ်ရေးမယ်", t.accent, t.accentText) { createNewDocAndOpen() }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8f) }
        })
        actRow1.addView(ui.pillButton("📝 မှတ်စုအသစ်", t.accentSoft, t.accent) { createNewNoteAndOpen() }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        col.addView(actRow1)

        val actRow2 = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(12f)
            }
        }
        actRow2.addView(ui.pillButton("📖 အဘိဓာန်ရှာမယ်", t.surface, t.text, t.border) { pushScreen(Screen.DictionaryScreen()) }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) }
        })
        actRow2.addView(ui.pillButton("🗃️ Databases", t.surface, t.text, t.border) {
            if (databases.isNotEmpty()) pushScreen(Screen.DatabaseDetail(databases.first().id)) else switchRootTab(Screen.ToolsTab)
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) }
        })
        actRow2.addView(ui.pillButton("⚙️ Settings", t.surface, t.text, t.border) { pushScreen(Screen.SettingsScreen) }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 0.85f)
        })
        col.addView(actRow2)

        // Live Neko Keyboard Connection Banner
        col.addView(buildCompactKbBanner(t))

        // Quick Capture Card
        val quickCard = ui.card(t, 14f)
        quickCard.addView(ui.sectionTitle("⚡ Quick Capture · အမြန်မှတ်စု", t))
        val quickInput = ui.inputBox("အတွေးလေးတစ်ခု ရေးလိုက်ပါ (Neko Keyboard ဖြင့်)…", "", t, multiLine = true).apply {
            minLines = 2
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(10f)
            }
        }
        quickCard.addView(quickInput)
        val qBtns = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        qBtns.addView(ui.pillButton("💾 Save Note", t.accent, t.accentText) {
            val txt = quickInput.text.toString().trim()
            if (txt.isEmpty()) {
                toast("စာအရင်ရေးပါ")
                return@pillButton
            }
            notes.add(0, MobileNote("note_${System.currentTimeMillis()}", "Quick Note ⚡", txt, colorHex = "#FFF0F6"))
            vault.saveNotes(notes)
            quickInput.setText("")
            toast("📝 Saved to Sticky Notes!")
            renderScreen()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8f) }
        })
        qBtns.addView(ui.pillButton("🎀 Pin to KB", t.accentSoft, t.accent) {
            val txt = quickInput.text.toString().trim()
            if (txt.isEmpty()) {
                toast("စာအရင်ရေးပါ")
                return@pillButton
            }
            if (NekoKeyboardBridge.pinSnippetToKeyboard(this, txt)) {
                quickInput.setText("")
                toast("🎀 Pinned to Neko Keyboard Snippets!")
            } else {
                toast("Neko Keyboard ကို အရင် Install လုပ်ပါ")
            }
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        quickCard.addView(qBtns)
        col.addView(quickCard)

        // Recent Documents
        val recCard = ui.card(t, 14f)
        recCard.addView(ui.sectionTitle("📄 Recent Writing · မကြာသေးမီ စာမူများ", t))
        docs.sortedByDescending { it.updatedAtMs }.take(4).forEach { doc ->
            recCard.addView(buildDocRowItem(doc, t))
        }
        col.addView(recCard)

        scroll.addView(col)
        return scroll
    }

    private fun buildCompactKbBanner(t: MobileTheme): View {
        val kbState = NekoKeyboardBridge.getConnectionState(this)
        val card = ui.card(t, 14f)
        val (title, desc, btnLabel, btnColor) = when (kbState) {
            NekoKeyboardBridge.ConnectionState.ACTIVE_CONNECTED -> arrayOf(
                "🐱🎀 Neko Keyboard Connected & Active ✓",
                "Live Text Styles, Theme Sync, 6 Layouts & Personal Dictionary ချိတ်ဆက်ပြီးပါပြီ။",
                "⚙️ Open Keyboard Sync",
                "#10B981",
            )
            NekoKeyboardBridge.ConnectionState.ENABLED_NOT_ACTIVE -> arrayOf(
                "⌨️ Neko Keyboard Enabled — Switch to Activate",
                "Neko Keyboard ကို Active Keyboard အဖြစ်ပြောင်းလိုက်ပါ။",
                "🔁 Switch to Neko Keyboard",
                "#EC4899",
            )
            NekoKeyboardBridge.ConnectionState.INSTALLED_NOT_ENABLED -> arrayOf(
                "⌨️ Neko Keyboard Installed — Enable in Settings",
                "Android Keyboard Settings မှာ Neko Keyboard ကို ဖွင့်ပေးပါ။",
                "⚙️ Enable Neko Keyboard",
                "#F59E0B",
            )
            NekoKeyboardBridge.ConnectionState.NOT_INSTALLED -> arrayOf(
                "🐱 Install Neko Keyboard for Best Typing!",
                "Gboard Myanmar Default + 83K Words + Live Theme Sync ရယူပါ။",
                "⬇️ Download Neko Keyboard APK",
                "#EC4899",
            )
        }
        card.addView(TextView(this).apply {
            text = title
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
            setTextColor(if (kbState == NekoKeyboardBridge.ConnectionState.ACTIVE_CONNECTED) Color.parseColor("#059669") else t.text)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
        })
        card.addView(TextView(this).apply {
            text = desc
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(t.muted)
            typeface = myanmarTypeface
            setPadding(0, dp(3f), 0, dp(10f))
        })
        card.addView(ui.pillButton(btnLabel, Color.parseColor(btnColor), Color.WHITE) {
            when (kbState) {
                NekoKeyboardBridge.ConnectionState.ACTIVE_CONNECTED -> pushScreen(Screen.NekoKbScreen)
                NekoKeyboardBridge.ConnectionState.ENABLED_NOT_ACTIVE -> NekoKeyboardBridge.showKeyboardPicker(this)
                NekoKeyboardBridge.ConnectionState.INSTALLED_NOT_ENABLED -> NekoKeyboardBridge.openEnableKeyboardSettings(this)
                NekoKeyboardBridge.ConnectionState.NOT_INSTALLED -> NekoKeyboardBridge.openUrl(this, NekoKeyboardBridge.KEYBOARD_DOWNLOAD_URL)
            }
        })
        return card
    }

    // ==================== 2. FULL FILE & FOLDER SYSTEM TAB ====================

    private fun buildFilesScreen(t: MobileTheme): View {
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(10f), dp(14f), dp(22f))
        }

        // Search input
        val searchBox = ui.inputBox("🔍 ဖိုင်၊ စာမူ၊ ဒေတာဘေ့စ် ရှာရန်…", fileSearchQuery, t).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(10f)
            }
        }
        val listContainer = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

        fun rebuildFileList() {
            listContainer.removeAllViews()
            val q = fileSearchQuery.trim().lowercase()
            val filteredDocs = docs.filter { d ->
                (selectedFolderFilter == "all" || d.folderId == selectedFolderFilter) &&
                    (q.isEmpty() || d.title.lowercase().contains(q) || d.body.lowercase().contains(q))
            }.sortedByDescending { it.updatedAtMs }

            val filteredDbs = databases.filter { db ->
                (selectedFolderFilter == "all" || db.folderId == selectedFolderFilter) &&
                    (q.isEmpty() || db.name.lowercase().contains(q) || db.description.lowercase().contains(q))
            }.sortedByDescending { it.updatedAtMs }

            val docsCard = ui.card(t, 14f)
            docsCard.addView(ui.sectionTitle("📄 Documents (${filteredDocs.size})", t))
            if (filteredDocs.isEmpty()) {
                docsCard.addView(TextView(this).apply {
                    text = "ဒီဖိုလ်ဒါထဲမှာ စာမူမရှိသေးပါ — '+ New Doc' နှိပ်ပြီး စရေးနိုင်ပါတယ်။"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                    setTextColor(t.muted)
                    typeface = myanmarTypeface
                })
            } else {
                filteredDocs.forEach { d -> docsCard.addView(buildDocRowItem(d, t, showFileActions = true)) }
            }
            listContainer.addView(docsCard)

            val dbCard = ui.card(t, 14f)
            dbCard.addView(ui.sectionTitle("🗃️ Databases (${filteredDbs.size})", t))
            if (filteredDbs.isEmpty()) {
                dbCard.addView(TextView(this).apply {
                    text = "Database မရှိသေးပါ — '+ Database' သို့မဟုတ် CSV Import လုပ်နိုင်ပါတယ်။"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                    setTextColor(t.muted)
                    typeface = myanmarTypeface
                })
            } else {
                filteredDbs.forEach { db -> dbCard.addView(buildDatabaseRowItem(db, t)) }
            }
            listContainer.addView(dbCard)
        }

        searchBox.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                fileSearchQuery = s?.toString().orEmpty()
                rebuildFileList()
            }
            override fun afterTextChanged(s: Editable?) = Unit
        })
        col.addView(searchBox)

        // Action Bar (New Doc, New DB, Import File, New Folder)
        val actScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(10f)
            }
        }
        val actRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        actRow.addView(ui.pillButton("✍️ + New Doc", t.accent, t.accentText) { createNewDocAndOpen() }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(8f) }
        })
        actRow.addView(ui.pillButton("🗃️ + Database", t.accentSoft, t.accent) { promptCreateDatabase() }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(8f) }
        })
        actRow.addView(ui.pillButton("📥 Import File", t.surface, t.text, t.border) {
            importGeneralFileLauncher.launch(arrayOf("*/*"))
        }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(8f) }
        })
        actRow.addView(ui.pillButton("📁 + Folder", t.surface, t.text, t.border) { promptCreateFolder() })
        actScroll.addView(actRow)
        col.addView(actScroll)

        // Folder Filter Pills
        val folderScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(10f)
            }
        }
        val folderRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        folderRow.addView(ui.chip("✨ All (${docs.size + databases.size})", selectedFolderFilter == "all", t) {
            selectedFolderFilter = "all"
            renderScreen()
        })
        folders.forEach { f ->
            val cnt = docs.count { it.folderId == f.id } + databases.count { it.folderId == f.id }
            val chipView = ui.chip("${f.emoji} ${f.name} ($cnt)", selectedFolderFilter == f.id, t) {
                selectedFolderFilter = f.id
                renderScreen()
            }
            chipView.setOnLongClickListener {
                promptFolderOptions(f)
                true
            }
            folderRow.addView(chipView)
        }
        folderScroll.addView(folderRow)
        col.addView(folderScroll)

        col.addView(listContainer)
        rebuildFileList()
        scroll.addView(col)
        return scroll
    }

    private fun buildDocRowItem(doc: MobileDoc, t: MobileTheme, showFileActions: Boolean = false): View {
        val folderLabel = folders.firstOrNull { it.id == doc.folderId }?.let { "${it.emoji} ${it.name}" } ?: "📁 Root"
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(12f), dp(10f), dp(10f), dp(10f))
            background = ui.roundedBg(t.surfaceSoft, 14f, t.border, 1f)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8f)
            }
            setOnClickListener { pushScreen(Screen.WriteEditor(doc.id)) }
        }
        val info = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        info.addView(TextView(this).apply {
            text = doc.title.ifBlank { "Untitled Document" }
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
            setTextColor(t.text)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        })
        val timeStr = SimpleDateFormat("MMM d · HH:mm", Locale.getDefault()).format(Date(doc.updatedAtMs))
        info.addView(TextView(this).apply {
            text = "$folderLabel · ${doc.wordCount()} words · $timeStr"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(t.muted)
            typeface = myanmarTypeface
            setPadding(0, dp(2f), 0, 0)
        })
        row.addView(info)

        if (showFileActions) {
            row.addView(TextView(this).apply {
                text = "⋮"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
                setTextColor(t.muted)
                setPadding(dp(10f), dp(4f), dp(6f), dp(4f))
                setOnClickListener { promptDocMenu(doc) }
            })
        }
        return row
    }

    private fun buildDatabaseRowItem(db: MobileDatabase, t: MobileTheme): View {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(12f), dp(10f), dp(10f), dp(10f))
            background = ui.roundedBg(t.surfaceSoft, 14f, t.border, 1f)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8f)
            }
            setOnClickListener { pushScreen(Screen.DatabaseDetail(db.id)) }
        }
        row.addView(TextView(this).apply {
            text = db.emoji
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
            setPadding(0, 0, dp(10f), 0)
        })
        val info = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        info.addView(TextView(this).apply {
            text = db.name
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
            setTextColor(t.text)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
        })
        info.addView(TextView(this).apply {
            text = "${db.rows.size} rows · ${db.columns.size} fields · ${db.description}"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(t.muted)
            typeface = myanmarTypeface
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        })
        row.addView(info)
        row.addView(TextView(this).apply {
            text = "›"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
            setTextColor(t.accent)
            setPadding(dp(8f), 0, dp(4f), 0)
        })
        return row
    }

    // ==================== 3. LIVE WYSIWYG RICH WRITER SCREEN ====================

    private fun createNewDocAndOpen() {
        val today = SimpleDateFormat("MMM d", Locale.getDefault()).format(Date())
        val folder = if (selectedFolderFilter == "all") "writing" else selectedFolderFilter
        val doc = MobileDoc(
            id = "doc_${System.currentTimeMillis()}",
            title = "စာမူအသစ် · $today",
            body = "",
            htmlBody = "",
            folderId = folder,
        )
        docs.add(0, doc)
        vault.saveDocs(docs)
        pushScreen(Screen.WriteEditor(doc.id))
    }

    private fun buildWriteEditorScreen(t: MobileTheme, docId: String): View {
        val doc = docs.firstOrNull { it.id == docId } ?: docs.firstOrNull() ?: run {
            createNewDocAndOpen()
            return View(this)
        }

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(t.surface)
        }

        val statusMeta = TextView(this).apply {
            text = "✍️ ${doc.wordCount()} words · Auto-saved ✓"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(t.muted)
            typeface = myanmarTypeface
            setPadding(dp(16f), dp(6f), dp(16f), dp(2f))
        }
        container.addView(statusMeta)

        val editorScroll = ScrollView(this).apply {
            isFillViewport = true
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        val editorInner = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(4f), dp(16f), dp(24f))
        }

        val titleEt = EditText(this).apply {
            setText(doc.title)
            hint = "ခေါင်းစဉ် · Document Title…"
            setTextColor(t.text)
            setHintTextColor(t.muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 21f)
            typeface = Typeface.create(myanmarTypeface, Typeface.BOLD)
            background = null
            setPadding(0, dp(4f), 0, dp(10f))
        }
        editorInner.addView(titleEt)

        val bodyEt = EditText(this).apply {
            hint = "Neko Keyboard ဖြင့် စာစရေးပါ… အောက်က Styles Bar မှာ B / I / U / H1–H3 / Color / Highlight ကို ရိုက်နေရင်း တိုက်ရိုက်သုံးနိုင်ပါတယ် ✨"
            setTextColor(t.text)
            setHintTextColor(t.muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, settings.editorFontSizeSp)
            setLineSpacing(dp(4f).toFloat(), 1.38f)
            background = null
            gravity = Gravity.TOP or Gravity.START
            minLines = 14
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        editorInner.addView(bodyEt)
        editorScroll.addView(editorInner)
        container.addView(editorScroll)

        lateinit var richCtrl: RichEditorController

        fun saveDocNow() {
            doc.title = titleEt.text.toString().ifBlank { "Untitled" }
            doc.body = richCtrl.toPlainText()
            doc.htmlBody = richCtrl.toHtml()
            doc.updatedAtMs = System.currentTimeMillis()
            vault.saveDocs(docs)
            statusMeta.text = "✍️ ${doc.wordCount()} words · Auto-saved ✓"
        }

        richCtrl = RichEditorController(
            context = this,
            editText = bodyEt,
            myanmarTypeface = myanmarTypeface,
            onContentChanged = {
                if (settings.autoSave) saveDocNow()
                else statusMeta.text = "✍️ ${doc.wordCount()} words · Edited"
            },
            onRequestDictLookup = { word ->
                showQuickDictionaryPopup(word, t)
            },
            onPinToKeyboard = { text ->
                if (text.isBlank()) {
                    toast("စာအနည်းငယ် ရွေးပါ သို့မဟုတ် ရေးပါ")
                } else if (NekoKeyboardBridge.pinSnippetToKeyboard(this, text)) {
                    toast("🎀 Pinned to Neko Keyboard Quick Snippets!")
                } else {
                    toast("Neko Keyboard မသွင်းရသေးပါ")
                }
            },
            onDismissKeyboard = { hideKeyboard() },
        )
        richCtrl.applyFontFamily(settings.editorFontFamily)
        richCtrl.loadDocument(doc.body, doc.htmlBody)
        activeRichController = richCtrl
        activeDocSaver = { saveDocNow() }

        titleEt.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) {
                if (settings.autoSave) saveDocNow()
            }
        })

        // 2-tier Floating Rich Styles Bar sitting DIRECTLY above Neko Keyboard!
        container.addView(richCtrl.buildAccessoryBar(t))

        return container
    }

    // ==================== 4. STICKY NOTES & CHECKLISTS ====================

    private fun createNewNoteAndOpen() {
        val note = MobileNote(
            id = "note_${System.currentTimeMillis()}",
            title = "",
            content = "",
            colorHex = "#FFF0F6",
        )
        notes.add(0, note)
        vault.saveNotes(notes)
        pushScreen(Screen.NoteEditor(note.id))
    }

    private fun buildNotesScreen(t: MobileTheme): View {
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12f), dp(10f), dp(12f), dp(22f))
        }

        val topRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(10f)
            }
        }
        topRow.addView(ui.pillButton("📝 + မှတ်စုအသစ်", t.accent, t.accentText) { createNewNoteAndOpen() }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        col.addView(topRow)

        val grid = GridLayout(this).apply { columnCount = 2 }
        val sorted = notes.sortedWith(compareByDescending<MobileNote> { it.pinned }.thenByDescending { it.updatedAtMs })
        sorted.forEach { note ->
            val cardBg = if (t.isDark) t.surface else ui.safeColor(note.colorHex, t.surface)
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(12f), dp(12f), dp(12f), dp(12f))
                background = ui.roundedBg(cardBg, 18f, t.border, 1f)
                elevation = dp(1.5f).toFloat()
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(4f), dp(4f), dp(4f), dp(6f))
                }
                setOnClickListener { pushScreen(Screen.NoteEditor(note.id)) }
            }
            if (note.title.isNotBlank()) {
                card.addView(TextView(this).apply {
                    text = (if (note.pinned) "📌 " else "") + note.title
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                    setTextColor(t.text)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                    maxLines = 2
                })
            }
            if (note.content.isNotBlank()) {
                card.addView(TextView(this).apply {
                    text = note.content
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                    setTextColor(t.muted)
                    typeface = myanmarTypeface
                    maxLines = 4
                    ellipsize = TextUtils.TruncateAt.END
                    setPadding(0, dp(4f), 0, dp(4f))
                })
            }
            note.checks.take(4).forEach { chk ->
                val cRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(0, dp(2f), 0, dp(2f))
                    setOnClickListener {
                        chk.done = !chk.done
                        note.updatedAtMs = System.currentTimeMillis()
                        vault.saveNotes(notes)
                        renderScreen()
                    }
                }
                cRow.addView(TextView(this).apply {
                    text = if (chk.done) "☑ " else "☐ "
                    setTextColor(t.accent)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                })
                cRow.addView(TextView(this).apply {
                    text = chk.text
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(if (chk.done) t.muted else t.text)
                    typeface = myanmarTypeface
                    paint.isStrikeThruText = chk.done
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                })
                card.addView(cRow)
            }
            card.addView(TextView(this).apply {
                text = "🎀 Pin KB"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTextColor(t.accent)
                paint.isFakeBoldText = true
                setPadding(0, dp(6f), 0, 0)
                setOnClickListener {
                    val snippet = listOf(note.title, note.content).filter { it.isNotBlank() }.joinToString(" — ")
                    if (NekoKeyboardBridge.pinSnippetToKeyboard(this@MainActivity, snippet)) {
                        toast("🎀 Pinned to Neko Keyboard!")
                    } else toast("Neko Keyboard မသွင်းရသေးပါ")
                }
            })
            grid.addView(card)
        }
        col.addView(grid)
        scroll.addView(col)
        return scroll
    }

    private fun buildNoteEditorScreen(t: MobileTheme, noteId: String): View {
        val note = notes.firstOrNull { it.id == noteId } ?: return View(this)
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(12f), dp(16f), dp(24f))
            setBackgroundColor(if (t.isDark) t.surface else ui.safeColor(note.colorHex, t.surface))
        }

        val titleEt = EditText(this).apply {
            setText(note.title)
            hint = "မှတ်စုခေါင်းစဉ်…"
            setTextColor(t.text)
            setHintTextColor(t.muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 19f)
            typeface = Typeface.create(myanmarTypeface, Typeface.BOLD)
            background = null
        }
        val bodyEt = EditText(this).apply {
            setText(note.content)
            hint = "မှတ်စုအကြောင်းအရာ ရေးပါ…"
            setTextColor(t.text)
            setHintTextColor(t.muted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
            typeface = myanmarTypeface
            background = null
            minLines = 5
            gravity = Gravity.TOP or Gravity.START
        }

        fun saveNoteNow() {
            note.title = titleEt.text.toString().trim()
            note.content = bodyEt.text.toString().trim()
            note.updatedAtMs = System.currentTimeMillis()
            vault.saveNotes(notes)
        }
        activeNoteSaver = { saveNoteNow() }

        col.addView(titleEt)
        col.addView(bodyEt)

        // Checklist section
        col.addView(ui.sectionTitle("☑ Checklist", t))
        val checksHost = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        fun rebuildChecks() {
            checksHost.removeAllViews()
            note.checks.forEachIndexed { idx, item ->
                val row = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(0, dp(3f), 0, dp(3f))
                }
                row.addView(CheckBox(this).apply {
                    isChecked = item.done
                    setOnCheckedChangeListener { _, checked ->
                        item.done = checked
                        saveNoteNow()
                    }
                })
                row.addView(TextView(this).apply {
                    text = item.text
                    setTextColor(t.text)
                    typeface = myanmarTypeface
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                })
                row.addView(TextView(this).apply {
                    text = "✕"
                    setTextColor(t.muted)
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    setOnClickListener {
                        note.checks.removeAt(idx)
                        saveNoteNow()
                        rebuildChecks()
                    }
                })
                checksHost.addView(row)
            }
        }
        rebuildChecks()
        col.addView(checksHost)

        val addCheckRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(6f), 0, dp(12f))
        }
        val newItemEt = ui.inputBox("လုပ်စရာအသစ် ထည့်ရန်…", "", t).apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8f) }
        }
        addCheckRow.addView(newItemEt)
        addCheckRow.addView(ui.pillButton("+ Add", t.accent, t.accentText) {
            val txt = newItemEt.text.toString().trim()
            if (txt.isNotEmpty()) {
                note.checks.add(CheckItem(txt, false))
                newItemEt.setText("")
                saveNoteNow()
                rebuildChecks()
            }
        })
        col.addView(addCheckRow)

        // Pastel color palette
        col.addView(ui.sectionTitle("🎨 Note Color", t))
        val swatchRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, 0, 0, dp(14f))
        }
        listOf("#FFF0F6", "#EEF9F0", "#F3EEFF", "#FFF7E6", "#EAF6FF", "#FFFFFF").forEach { hex ->
            swatchRow.addView(View(this).apply {
                background = ui.roundedBg(Color.parseColor(hex), 99f, if (note.colorHex == hex) t.accent else t.border, if (note.colorHex == hex) 2.5f else 1f)
                layoutParams = LinearLayout.LayoutParams(dp(34f), dp(34f)).apply { marginEnd = dp(8f) }
                setOnClickListener {
                    note.colorHex = hex
                    saveNoteNow()
                    renderScreen()
                }
            })
        }
        col.addView(swatchRow)

        // Bottom Actions
        val btnRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        btnRow.addView(ui.pillButton("🎀 Pin to Neko KB", t.accentSoft, t.accent) {
            saveNoteNow()
            val snippet = listOf(note.title, note.content).filter { it.isNotBlank() }.joinToString(" — ")
            if (NekoKeyboardBridge.pinSnippetToKeyboard(this, snippet)) toast("🎀 Pinned to Neko Keyboard!")
            else toast("Neko Keyboard မသွင်းရသေးပါ")
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8f) }
        })
        btnRow.addView(ui.pillButton("🗑 Delete", Color.parseColor("#FEE2E2"), Color.parseColor("#DC2626")) {
            notes.removeAll { it.id == note.id }
            vault.saveNotes(notes)
            activeNoteSaver = null
            handleBackAction()
        })
        col.addView(btnRow)

        scroll.addView(col)
        return scroll
    }

    // ==================== 5. BOOK SHELF & TRUE PAGE-FLIP EBOOK READER ====================

    private fun buildReadShelfScreen(t: MobileTheme): View {
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(10f), dp(14f), dp(22f))
        }

        val banner = ui.card(t, 14f)
        banner.addView(TextView(this).apply {
            text = "📖 Page-Flip Pocket E-Book Reader"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setTextColor(t.text)
            paint.isFakeBoldText = true
        })
        banner.addView(TextView(this).apply {
            text = "စာရွက်လှန်ဖတ်ရသလို ဘယ်/ညာပွတ်ဆွဲဖတ်နိုင်ပြီး Paper · Sepia · Rose · Sage · Night ၅ မျိုး၊ Bookmark နှင့် Dictionary Lookup ပါဝင်ပါသည်။"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTextColor(t.muted)
            typeface = myanmarTypeface
            setPadding(0, dp(4f), 0, dp(10f))
        })
        banner.addView(ui.pillButton("📥 + Import Book (.epub / .txt / .md)", t.accent, t.accentText) {
            importBookLauncher.launch(arrayOf("*/*"))
        })
        col.addView(banner)

        books.forEach { book ->
            val card = ui.card(t, 14f)
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            row.addView(TextView(this).apply {
                text = "📖"
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 26f)
                background = ui.roundedBg(t.accentSoft, 14f)
                layoutParams = LinearLayout.LayoutParams(dp(54f), dp(66f)).apply { marginEnd = dp(12f) }
            })
            val info = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
            info.addView(TextView(this).apply {
                text = book.title
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                setTextColor(t.text)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
            })
            info.addView(TextView(this).apply {
                text = "${book.author} · Ch ${book.currentChapter + 1}/${book.chapters.size} · ${book.bookmarks.size} bookmarks"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.muted)
                typeface = myanmarTypeface
                setPadding(0, dp(3f), 0, dp(8f))
            })
            val bRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            bRow.addView(ui.pillButton("📖 ဖတ်မယ် (Page Flip)", t.accent, t.accentText) {
                pushScreen(Screen.BookReader(book.id))
            }.apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(8f) }
            })
            if (books.size > 1) {
                bRow.addView(ui.pillButton("🗑", t.surfaceSoft, t.muted, t.border) {
                    books.removeAll { it.id == book.id }
                    vault.saveBooks(books)
                    renderScreen()
                })
            }
            info.addView(bRow)
            row.addView(info)
            card.addView(row)
            col.addView(card)
        }

        scroll.addView(col)
        return scroll
    }

    private fun buildBookReaderScreen(t: MobileTheme, bookId: String): View {
        val book = books.firstOrNull { it.id == bookId } ?: return View(this)
        val rTheme = ReaderThemes.byIdx(settings.readerThemeIdx)
        val readerFont = resolveFontTypeface(settings.readerFontFamily)

        val rootFrame = FrameLayout(this).apply {
            setBackgroundColor(rTheme.bg)
        }

        val chIdx = book.currentChapter.coerceIn(0, (book.chapters.size - 1).coerceAtLeast(0))
        val chapter = book.chapters.getOrNull(chIdx) ?: return rootFrame

        // Controls visibility (tap center toggles immersive reading!)
        activeReaderControlsVisible = true

        lateinit var topOverlay: LinearLayout
        lateinit var bottomOverlay: LinearLayout
        lateinit var pageLabel: TextView
        lateinit var pageSeek: SeekBar
        lateinit var bmBtn: TextView
        var activeSheetOverlay: View? = null

        fun closeSheetOverlay(): Boolean {
            val ov = activeSheetOverlay ?: return false
            rootFrame.removeView(ov)
            activeSheetOverlay = null
            return true
        }
        activeReaderOverlayCloser = { closeSheetOverlay() }

        fun setControlsVisible(visible: Boolean) {
            activeReaderControlsVisible = visible
            topOverlay.visibility = if (visible) View.VISIBLE else View.GONE
            bottomOverlay.visibility = if (visible) View.VISIBLE else View.GONE
        }

        // === CONTENT BODY: PAGE-FLIP MODE OR SMOOTH SCROLL MODE ===
        var pageFlipView: PageTurnReaderView? = null

        if (settings.readerPageFlipMode) {
            val flip = PageTurnReaderView(this).apply {
                tapEdgesToTurn = settings.readerTapToTurn
                configureStyle(rTheme, settings.readerFontSizeSp, settings.readerLineSpacing, settings.readerMarginDp, readerFont)
                setChapter(chapter.title, chapter.content, startPage = book.currentPage)
                setBookmarked(book.bookmarks.any { it.chapterIdx == chIdx && it.pageIdx == book.currentPage })
                listener = object : PageTurnReaderView.Listener {
                    override fun onPageChanged(pageIndex: Int, totalPages: Int) {
                        book.currentPage = pageIndex
                        vault.saveBooks(books)
                        val isBm = book.bookmarks.any { it.chapterIdx == book.currentChapter && it.pageIdx == pageIndex }
                        setBookmarked(isBm)
                        if (::pageLabel.isInitialized) {
                            pageLabel.text = "Ch ${book.currentChapter + 1}/${book.chapters.size} · Page ${pageIndex + 1}/$totalPages"
                        }
                        if (::pageSeek.isInitialized) {
                            pageSeek.max = (totalPages - 1).coerceAtLeast(1)
                            pageSeek.progress = pageIndex
                        }
                        if (::bmBtn.isInitialized) {
                            bmBtn.text = if (isBm) "🔖 Saved" else "🔖 Mark"
                        }
                    }

                    override fun onRequestNextChapter() {
                        if (book.currentChapter + 1 < book.chapters.size) {
                            book.currentChapter++
                            book.currentPage = 0
                            vault.saveBooks(books)
                            renderScreen()
                        } else {
                            toast("🎉 စာအုပ်အဆုံးသို့ ရောက်ပါပြီ!")
                        }
                    }

                    override fun onRequestPrevChapter() {
                        if (book.currentChapter > 0) {
                            book.currentChapter--
                            book.currentPage = 9999
                            vault.saveBooks(books)
                            renderScreen()
                        } else {
                            toast("စာအုပ်အစ စာမျက်နှာ ဖြစ်ပါသည်")
                        }
                    }

                    override fun onCenterTap() {
                        if (!closeSheetOverlay()) {
                            setControlsVisible(!activeReaderControlsVisible)
                        }
                    }
                }
            }
            pageFlipView = flip
            rootFrame.addView(flip, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        } else {
            // Smooth Scroll Mode
            val scroll = ScrollView(this).apply {
                setBackgroundColor(rTheme.bg)
            }
            val inner = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(settings.readerMarginDp.toFloat()), dp(64f), dp(settings.readerMarginDp.toFloat()), dp(96f))
                setOnClickListener {
                    if (!closeSheetOverlay()) setControlsVisible(!activeReaderControlsVisible)
                }
            }
            inner.addView(TextView(this).apply {
                text = chapter.title
                setTextSize(TypedValue.COMPLEX_UNIT_SP, settings.readerFontSizeSp + 4f)
                setTextColor(rTheme.text)
                typeface = Typeface.create(readerFont, Typeface.BOLD)
                setPadding(0, 0, 0, dp(14f))
            })
            inner.addView(TextView(this).apply {
                text = chapter.content
                setTextSize(TypedValue.COMPLEX_UNIT_SP, settings.readerFontSizeSp)
                setTextColor(rTheme.text)
                typeface = readerFont
                setLineSpacing(0f, settings.readerLineSpacing)
                setTextIsSelectable(true)
            })
            scroll.addView(inner)
            rootFrame.addView(scroll, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        }

        // === TOP IMMERSIVE OVERLAY BAR ===
        topOverlay = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.argb(238, Color.red(rTheme.bg), Color.green(rTheme.bg), Color.blue(rTheme.bg)))
            setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
            elevation = dp(4f).toFloat()
        }
        topOverlay.addView(TextView(this).apply {
            text = "← Back"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(rTheme.accent)
            paint.isFakeBoldText = true
            setPadding(dp(10f), dp(6f), dp(10f), dp(6f))
            background = ui.roundedBg(rTheme.paperEdge, 99f)
            setOnClickListener { handleBackAction() }
        })
        topOverlay.addView(TextView(this).apply {
            text = book.title
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTextColor(rTheme.text)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            setPadding(dp(10f), 0, dp(8f), 0)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        bmBtn = TextView(this).apply {
            val isBm = book.bookmarks.any { it.chapterIdx == chIdx && it.pageIdx == book.currentPage }
            text = if (isBm) "🔖 Saved" else "🔖 Mark"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(rTheme.accent)
            paint.isFakeBoldText = true
            setPadding(dp(9f), dp(5f), dp(9f), dp(5f))
            background = ui.roundedBg(rTheme.paperEdge, 99f)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6f) }
            setOnClickListener {
                val curPage = pageFlipView?.getCurrentPageIndex() ?: 0
                val existing = book.bookmarks.indexOfFirst { it.chapterIdx == book.currentChapter && it.pageIdx == curPage }
                if (existing >= 0) {
                    book.bookmarks.removeAt(existing)
                    toast("Bookmark ဖြုတ်ပြီး")
                } else {
                    val snip = pageFlipView?.getCurrentPageSnippet()?.ifBlank { chapter.title } ?: chapter.title
                    book.bookmarks.add(0, BookBookmark(book.currentChapter, curPage, snip))
                    toast("🔖 Page ${curPage + 1} Bookmarked!")
                }
                vault.saveBooks(books)
                val nowBm = book.bookmarks.any { it.chapterIdx == book.currentChapter && it.pageIdx == curPage }
                pageFlipView?.setBookmarked(nowBm)
                text = if (nowBm) "🔖 Saved" else "🔖 Mark"
            }
        }
        topOverlay.addView(bmBtn)
        topOverlay.addView(TextView(this).apply {
            text = "📖 Dict"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(rTheme.text)
            paint.isFakeBoldText = true
            setPadding(dp(9f), dp(5f), dp(9f), dp(5f))
            background = ui.roundedBg(rTheme.paperEdge, 99f)
            setOnClickListener { showQuickDictionaryPopup("", t) }
        })
        rootFrame.addView(
            topOverlay,
            FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP),
        )

        // === BOTTOM IMMERSIVE CONTROLS BAR ===
        bottomOverlay = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.argb(242, Color.red(rTheme.bg), Color.green(rTheme.bg), Color.blue(rTheme.bg)))
            setPadding(dp(14f), dp(10f), dp(14f), dp(12f))
            elevation = dp(6f).toFloat()
        }

        val progRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        pageLabel = TextView(this).apply {
            text = "Ch ${chIdx + 1}/${book.chapters.size} · ${if (settings.readerPageFlipMode) "Page Flip" else "Scroll"}"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(rTheme.muted)
            typeface = myanmarTypeface
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        progRow.addView(pageLabel)
        progRow.addView(TextView(this).apply {
            text = "‹ Prev"
            setTextColor(rTheme.accent)
            paint.isFakeBoldText = true
            setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
            setOnClickListener {
                if (pageFlipView != null) pageFlipView.flipPrev()
                else if (book.currentChapter > 0) {
                    book.currentChapter--; book.currentPage = 0; vault.saveBooks(books); renderScreen()
                }
            }
        })
        progRow.addView(TextView(this).apply {
            text = "Next ›"
            setTextColor(rTheme.accent)
            paint.isFakeBoldText = true
            setPadding(dp(8f), dp(4f), dp(4f), dp(4f))
            setOnClickListener {
                if (pageFlipView != null) pageFlipView.flipNext()
                else if (book.currentChapter + 1 < book.chapters.size) {
                    book.currentChapter++; book.currentPage = 0; vault.saveBooks(books); renderScreen()
                }
            }
        })
        bottomOverlay.addView(progRow)

        pageSeek = SeekBar(this).apply {
            max = (pageFlipView?.getTotalPages() ?: 1).coerceAtLeast(1)
            progress = book.currentPage
            visibility = if (settings.readerPageFlipMode) View.VISIBLE else View.GONE
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(sb: SeekBar?, p: Int, fromUser: Boolean) {
                    if (fromUser) pageFlipView?.goToPage(p)
                }
                override fun onStartTrackingTouch(sb: SeekBar?) = Unit
                override fun onStopTrackingTouch(sb: SeekBar?) = Unit
            })
        }
        bottomOverlay.addView(pageSeek)

        // Bottom Reader Utility Row (TOC, Theme/Aa Appearance, Quote to Note, Mode Flip/Scroll)
        val utilRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(0, dp(6f), 0, 0)
        }
        fun utilBtn(lbl: String, onTap: () -> Unit): TextView = TextView(this).apply {
            text = lbl
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(rTheme.text)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
            setPadding(dp(8f), dp(7f), dp(8f), dp(7f))
            background = ui.roundedBg(rTheme.paperEdge, 12f)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(6f)
            }
            setOnClickListener { onTap() }
        }

        utilRow.addView(utilBtn("📑 TOC") {
            closeSheetOverlay()
            val sheet = buildReaderTocSheet(book, rTheme) { closeSheetOverlay() }
            activeSheetOverlay = sheet
            rootFrame.addView(sheet)
        })
        utilRow.addView(utilBtn("Aa Theme") {
            closeSheetOverlay()
            val sheet = buildReaderAppearanceSheet(rTheme) {
                closeSheetOverlay()
                renderScreen()
            }
            activeSheetOverlay = sheet
            rootFrame.addView(sheet)
        })
        utilRow.addView(utilBtn(if (settings.readerPageFlipMode) "📖 Flip" else "📜 Scroll") {
            settings.readerPageFlipMode = !settings.readerPageFlipMode
            vault.saveSettings(settings)
            toast(if (settings.readerPageFlipMode) "📖 စာရွက်လှန်ဖတ်မယ် (Page Flip)" else "📜 Scroll ဖတ်မယ်")
            renderScreen()
        })
        utilRow.addView(utilBtn("📝 Quote") {
            val snippet = pageFlipView?.getCurrentPageSnippet()?.ifBlank { chapter.content.take(180) } ?: chapter.content.take(180)
            notes.add(0, MobileNote("note_${System.currentTimeMillis()}", "Quote · ${book.title}", "“$snippet…”\n— ${book.title} (${chapter.title})", colorHex = "#FFF7E6"))
            vault.saveNotes(notes)
            toast("📝 Quote saved to Sticky Notes!")
        })
        bottomOverlay.addView(utilRow)

        rootFrame.addView(
            bottomOverlay,
            FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM),
        )

        return rootFrame
    }

    private fun buildReaderTocSheet(book: MobileBook, rTheme: com.nekofolio.mobile.model.ReaderThemeStyle, onClose: () -> Unit): View {
        val backdrop = FrameLayout(this).apply {
            setBackgroundColor(Color.argb(140, 0, 0, 0))
            setOnClickListener { onClose() }
        }
        val sheet = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(14f), dp(16f), dp(18f))
            background = ui.roundedBg(rTheme.bg, 22f, rTheme.paperEdge, 1f)
            setOnClickListener { /* consume */ }
        }
        sheet.addView(TextView(this).apply {
            text = "📑 Chapters & Bookmarks (${book.chapters.size} Ch · ${book.bookmarks.size} Marks)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setTextColor(rTheme.text)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
            setPadding(0, 0, 0, dp(10f))
        })
        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(340f))
        }
        val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        if (book.bookmarks.isNotEmpty()) {
            list.addView(TextView(this).apply {
                text = "🔖 Bookmarks"
                setTextColor(rTheme.accent)
                paint.isFakeBoldText = true
                setPadding(0, 0, 0, dp(6f))
            })
            book.bookmarks.forEach { bm ->
                list.addView(TextView(this).apply {
                    text = "🔖 Ch ${bm.chapterIdx + 1} · Page ${bm.pageIdx + 1} — ${bm.snippet.take(50)}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    setTextColor(rTheme.text)
                    typeface = myanmarTypeface
                    setPadding(dp(10f), dp(9f), dp(10f), dp(9f))
                    background = ui.roundedBg(rTheme.paperEdge, 12f)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(6f) }
                    setOnClickListener {
                        book.currentChapter = bm.chapterIdx
                        book.currentPage = bm.pageIdx
                        vault.saveBooks(books)
                        onClose()
                        renderScreen()
                    }
                })
            }
        }
        list.addView(TextView(this).apply {
            text = "📚 Chapters"
            setTextColor(rTheme.muted)
            paint.isFakeBoldText = true
            setPadding(0, dp(6f), 0, dp(6f))
        })
        book.chapters.forEachIndexed { idx, ch ->
            val active = idx == book.currentChapter
            list.addView(TextView(this).apply {
                text = "${if (active) "▶ " else ""}${idx + 1}. ${ch.title}"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTextColor(if (active) rTheme.accent else rTheme.text)
                typeface = myanmarTypeface
                paint.isFakeBoldText = active
                setPadding(dp(10f), dp(10f), dp(10f), dp(10f))
                background = if (active) ui.roundedBg(rTheme.paperEdge, 12f) else null
                setOnClickListener {
                    book.currentChapter = idx
                    book.currentPage = 0
                    vault.saveBooks(books)
                    onClose()
                    renderScreen()
                }
            })
        }
        scroll.addView(list)
        sheet.addView(scroll)
        backdrop.addView(sheet, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM).apply {
            setMargins(dp(10f), 0, dp(10f), dp(10f))
        })
        return backdrop
    }

    private fun buildReaderAppearanceSheet(rTheme: com.nekofolio.mobile.model.ReaderThemeStyle, onApply: () -> Unit): View {
        val backdrop = FrameLayout(this).apply {
            setBackgroundColor(Color.argb(140, 0, 0, 0))
            setOnClickListener { onApply() }
        }
        val sheet = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(14f), dp(16f), dp(18f))
            background = ui.roundedBg(rTheme.bg, 22f, rTheme.paperEdge, 1f)
            setOnClickListener { /* consume */ }
        }
        sheet.addView(TextView(this).apply {
            text = "Aa Reading Comfort · စာဖတ်အပြင်အဆင်"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setTextColor(rTheme.text)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
            setPadding(0, 0, 0, dp(10f))
        })

        // 5 Reading Themes
        val themeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, 0, 0, dp(12f))
        }
        ReaderThemes.ALL.forEachIndexed { idx, rt ->
            val sel = settings.readerThemeIdx == idx
            themeRow.addView(TextView(this).apply {
                text = rt.name
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(rt.text)
                paint.isFakeBoldText = sel
                setPadding(dp(6f), dp(9f), dp(6f), dp(9f))
                background = ui.roundedBg(rt.bg, 12f, if (sel) rt.accent else rt.paperEdge, if (sel) 2.5f else 1f)
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(5f) }
                setOnClickListener {
                    settings.readerThemeIdx = idx
                    vault.saveSettings(settings)
                    onApply()
                }
            })
        }
        sheet.addView(themeRow)

        // Font Size Row
        val sizeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(10f))
        }
        val sizeLbl = TextView(this).apply {
            text = "Font Size: ${settings.readerFontSizeSp.toInt()}sp"
            setTextColor(rTheme.text)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        sizeRow.addView(sizeLbl)
        sizeRow.addView(ui.pillButton("A-", rTheme.paperEdge, rTheme.text) {
            settings.readerFontSizeSp = (settings.readerFontSizeSp - 1.5f).coerceAtLeast(13f)
            vault.saveSettings(settings)
            onApply()
        }.apply { layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(8f) } })
        sizeRow.addView(ui.pillButton("A+", rTheme.paperEdge, rTheme.text) {
            settings.readerFontSizeSp = (settings.readerFontSizeSp + 1.5f).coerceAtMost(28f)
            vault.saveSettings(settings)
            onApply()
        })
        sheet.addView(sizeRow)

        // Line Spacing Row
        val lineRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(10f))
        }
        lineRow.addView(TextView(this).apply {
            text = "Line Spacing: ${String.format("%.2f", settings.readerLineSpacing)}×"
            setTextColor(rTheme.text)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        listOf(1.3f to "Tight", 1.55f to "Cozy", 1.85f to "Wide").forEach { (spVal, lbl) ->
            val active = kotlin.math.abs(settings.readerLineSpacing - spVal) < 0.1f
            lineRow.addView(ui.pillButton(lbl, if (active) rTheme.accent else rTheme.paperEdge, if (active) Color.WHITE else rTheme.text) {
                settings.readerLineSpacing = spVal
                vault.saveSettings(settings)
                onApply()
            }.apply { layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginStart = dp(6f) } })
        }
        sheet.addView(lineRow)

        // Font Family Row
        val fontRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(10f))
        }
        listOf("pyidaungsu" to "Pyidaungsu", "serif" to "Serif", "sans" to "Sans").forEach { (id, lbl) ->
            val active = settings.readerFontFamily == id
            fontRow.addView(ui.pillButton(lbl, if (active) rTheme.accent else rTheme.paperEdge, if (active) Color.WHITE else rTheme.text) {
                settings.readerFontFamily = id
                vault.saveSettings(settings)
                onApply()
            }.apply { layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) } })
        }
        sheet.addView(fontRow)

        // Brightness Slider
        sheet.addView(TextView(this).apply {
            text = "☀️ Reading Brightness"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(rTheme.muted)
        })
        sheet.addView(SeekBar(this).apply {
            max = 100
            val cur = window.attributes.screenBrightness
            progress = if (cur < 0f) 65 else (cur * 100).toInt().coerceIn(5, 100)
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(sb: SeekBar?, p: Int, fromUser: Boolean) {
                    if (fromUser) {
                        val lp = window.attributes
                        lp.screenBrightness = (p.coerceAtLeast(5)) / 100f
                        window.attributes = lp
                    }
                }
                override fun onStartTrackingTouch(sb: SeekBar?) = Unit
                override fun onStopTrackingTouch(sb: SeekBar?) = Unit
            })
        })

        backdrop.addView(sheet, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM).apply {
            setMargins(dp(10f), 0, dp(10f), dp(10f))
        })
        return backdrop
    }

    // ==================== 6. TOOLS HUB (DICTIONARY · DATABASES · NEKO KB · SETTINGS) ====================

    private fun buildToolsScreen(t: MobileTheme): View {
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(10f), dp(14f), dp(22f))
        }

        // Tool Cards Grid
        fun toolCard(emoji: String, title: String, subtitle: String, badge: String, onTap: () -> Unit): View {
            val c = ui.card(t, 14f)
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setOnClickListener { onTap() }
            }
            row.addView(TextView(this).apply {
                text = emoji
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 24f)
                background = ui.roundedBg(t.accentSoft, 14f)
                layoutParams = LinearLayout.LayoutParams(dp(50f), dp(50f)).apply { marginEnd = dp(12f) }
            })
            val info = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
            info.addView(TextView(this).apply {
                text = title
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
                setTextColor(t.text)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
            })
            info.addView(TextView(this).apply {
                text = subtitle
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.muted)
                typeface = myanmarTypeface
                setPadding(0, dp(2f), 0, 0)
            })
            row.addView(info)
            row.addView(TextView(this).apply {
                text = badge
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTextColor(t.accent)
                paint.isFakeBoldText = true
                setPadding(dp(9f), dp(5f), dp(9f), dp(5f))
                background = ui.roundedBg(t.accentSoft, 99f)
            })
            c.addView(row)
            return c
        }

        col.addView(toolCard(
            "📖",
            "အဘိဓာန် · Desktop Dictionary Studio",
            "Ornagai EN↔MM (50K+), WordNet (155K+), ZH/JA/TH Packs များ Download သို့မဟုတ် ကိုယ်ပိုင် Dictionary ဖိုင် Import ထည့်နိုင်",
            "${dictEngine.installedOfficialCount()}/5 Packs",
        ) { pushScreen(Screen.DictionaryScreen()) })

        col.addView(toolCard(
            "🗃️",
            "ဒေတာဘေ့စ် · Mobile Databases",
            "ဇယားနှင့် Card ပုံစံ ၂ မျိုးဖြင့် ဇာတ်ကောင်၊ စာအုပ်၊ ငွေစာရင်း Database များ ဖန်တီး/CSV Import-Export လုပ်နိုင်",
            "${databases.size} DBs",
        ) {
            if (databases.isNotEmpty()) pushScreen(Screen.DatabaseDetail(databases.first().id))
            else promptCreateDatabase()
        })

        col.addView(toolCard(
            "⌨️",
            "Neko Keyboard Live Sync",
            "Theme Sync (8 Themes) · Myanmar 6-Layout Sync · Quick Snippets ပို့ခြင်း",
            if (NekoKeyboardBridge.isActiveDefault(this)) "Active ✓" else "Setup",
        ) { pushScreen(Screen.NekoKbScreen) })

        col.addView(toolCard(
            "⚙️",
            "App Settings & Backup",
            "Theme, ဘာသာစကား, စာရေး/စာဖတ် Settings, Storage စစ်ဆေးခြင်း နှင့် Full Vault Backup/Restore",
            "v1.1.0",
        ) { pushScreen(Screen.SettingsScreen) })

        // Quick Database List right inside Tools
        val dbListCard = ui.card(t, 14f)
        val hdr = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8f) }
        }
        hdr.addView(ui.sectionTitle("🗃️ All Databases (${databases.size})", t).apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        hdr.addView(ui.pillButton("+ Create", t.accent, t.accentText) { promptCreateDatabase() })
        dbListCard.addView(hdr)
        databases.forEach { db -> dbListCard.addView(buildDatabaseRowItem(db, t)) }
        col.addView(dbListCard)

        scroll.addView(col)
        return scroll
    }

    // ==================== 7. DESKTOP-GRADE DICTIONARY STUDIO SCREEN ====================

    private fun buildDictionaryScreen(t: MobileTheme, initialQuery: String): View {
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(10f), dp(14f), dp(24f))
        }

        // Instant Search Card
        val searchCard = ui.card(t, 14f)
        searchCard.addView(ui.sectionTitle("🔍 Offline Dictionary Search · အဘိဓာန်ရှာဖွေရန်", t))
        val queryEt = ui.inputBox("စကားလုံး ရိုက်ရှာပါ (English or မြန်မာ)…", initialQuery, t).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8f) }
        }
        searchCard.addView(queryEt)

        val btnRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        btnRow.addView(ui.pillButton("➕ Add Word", t.accentSoft, t.accent) { promptAddPersonalWord(t) }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) }
        })
        btnRow.addView(ui.pillButton("📥 Import Dict File", t.surfaceSoft, t.text, t.border) {
            importDictLauncher.launch(arrayOf("*/*"))
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        searchCard.addView(btnRow)
        col.addView(searchCard)

        // Results List
        val resultsHost = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        col.addView(resultsHost)

        fun runLookup(q: String) {
            bgExecutor.execute {
                val entries = dictEngine.search(q, 24)
                mainHandler.post {
                    resultsHost.removeAllViews()
                    if (entries.isEmpty()) {
                        resultsHost.addView(ui.card(t, 14f).apply {
                            addView(TextView(this@MainActivity).apply {
                                text = "“$q” ကို မတွေ့သေးပါ — အောက်မှာ Ornagai EN↔MM (50,000+) သို့မဟုတ် WordNet (155,000+) Pack ကို 1-tap Download လုပ်ထည့်နိုင်ပါတယ်!"
                                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                                setTextColor(t.muted)
                                typeface = myanmarTypeface
                            })
                        })
                    } else {
                        entries.forEach { e -> resultsHost.addView(buildDictEntryCard(e, t)) }
                    }
                }
            }
        }
        runLookup(initialQuery)

        queryEt.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                runLookup(s?.toString().orEmpty())
            }
            override fun afterTextChanged(s: Editable?) = Unit
        })

        // Official Desktop NekoFolio Dictionary Packs (1-tap Download!)
        val packsCard = ui.card(t, 14f)
        packsCard.addView(ui.sectionTitle("📦 Desktop NekoFolio Dictionary Packs (Offline)", t))
        packsCard.addView(TextView(this).apply {
            text = "Desktop NekoFolio မှာသုံးတဲ့ 957,000+ Offline Dictionary Pack များကို ဖုန်းထဲ တိုက်ရိုက် Download လုပ်ထည့်နိုင်ပါသည်။"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(t.muted)
            typeface = myanmarTypeface
            setPadding(0, 0, 0, dp(10f))
        })

        DictionaryEngine.OFFICIAL_PACKS.forEach { pack ->
            val installed = dictEngine.isOfficialPackInstalled(pack)
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
                background = ui.roundedBg(t.surfaceSoft, 14f, t.border, 1f)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8f) }
            }
            val top = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            val info = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8f) }
            }
            info.addView(TextView(this).apply {
                text = "[${pack.langBadge}] ${pack.titleEn}"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTextColor(t.text)
                paint.isFakeBoldText = true
            })
            info.addView(TextView(this).apply {
                text = "${pack.titleMy} · ${pack.approxEntries} · ${pack.sizeLabel}"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.muted)
                typeface = myanmarTypeface
            })
            top.addView(info)

            val progBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
                max = 100
                visibility = View.GONE
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(6f)).apply { topMargin = dp(8f) }
            }

            lateinit var actionBtn: TextView
            actionBtn = ui.pillButton(
                if (installed) "✓ Installed" else "⬇️ Get",
                if (installed) Color.parseColor("#10B981") else t.accent,
                Color.WHITE,
            ) {
                if (dictEngine.isOfficialPackInstalled(pack)) {
                    AlertDialog.Builder(this)
                        .setTitle(pack.titleEn)
                        .setMessage("ဒီ Dictionary Pack ကို ဖျက်မလား?")
                        .setPositiveButton("Delete") { _, _ ->
                            dictEngine.deleteOfficialPack(pack)
                            toast("🗑 Removed ${pack.titleEn}")
                            renderScreen()
                        }
                        .setNegativeButton("Cancel", null)
                        .show()
                } else {
                    actionBtn.isEnabled = false
                    actionBtn.text = "0%"
                    progBar.visibility = View.VISIBLE
                    bgExecutor.execute {
                        val ok = dictEngine.downloadOfficialPack(pack) { pct, _ ->
                            mainHandler.post {
                                progBar.progress = pct
                                actionBtn.text = "$pct%"
                            }
                        }
                        mainHandler.post {
                            if (ok) {
                                toast("✅ Installed ${pack.titleEn}!")
                                renderScreen()
                            } else {
                                progBar.visibility = View.GONE
                                actionBtn.isEnabled = true
                                actionBtn.text = "⬇️ Retry"
                                toast("Download မအောင်မြင်ပါ — Internet စစ်ဆေးပါ")
                            }
                        }
                    }
                }
            }
            top.addView(actionBtn)
            row.addView(top)
            row.addView(progBar)
            packsCard.addView(row)
        }

        // Custom imported packs
        val customPacks = dictEngine.loadCustomPacks()
        if (customPacks.isNotEmpty()) {
            packsCard.addView(ui.sectionTitle("📂 Custom Imported Dictionaries", t))
            customPacks.forEach { cp ->
                val crow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
                    background = ui.roundedBg(t.surfaceSoft, 12f, t.border, 1f)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(6f) }
                }
                crow.addView(TextView(this).apply {
                    text = "📖 ${cp.name} (${cp.entryCount} entries)"
                    setTextColor(t.text)
                    typeface = myanmarTypeface
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                })
                crow.addView(TextView(this).apply {
                    text = "🗑"
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    setOnClickListener {
                        dictEngine.deleteCustomPack(cp)
                        renderScreen()
                    }
                })
                packsCard.addView(crow)
            }
        }
        col.addView(packsCard)

        scroll.addView(col)
        return scroll
    }

    private fun buildDictEntryCard(entry: DictEntry, t: MobileTheme): View {
        val card = ui.card(t, 12f)
        val top = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        top.addView(TextView(this).apply {
            text = entry.word
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setTextColor(t.text)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        top.addView(TextView(this).apply {
            text = entry.source
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
            setTextColor(t.accent)
            setPadding(dp(8f), dp(3f), dp(8f), dp(3f))
            background = ui.roundedBg(t.accentSoft, 99f)
        })
        card.addView(top)

        if (entry.phonetic.isNotBlank() || entry.pos.isNotBlank()) {
            card.addView(TextView(this).apply {
                text = listOf(entry.phonetic, entry.pos).filter { it.isNotBlank() }.joinToString(" · ")
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.muted)
                typeface = myanmarTypeface
                setPadding(0, dp(2f), 0, dp(4f))
            })
        }
        card.addView(TextView(this).apply {
            text = entry.definition
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTextColor(t.text)
            typeface = myanmarTypeface
        })
        if (entry.example.isNotBlank()) {
            card.addView(TextView(this).apply {
                text = "“${entry.example}”"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.muted)
                typeface = Typeface.create(myanmarTypeface, Typeface.ITALIC)
                setPadding(0, dp(4f), 0, 0)
            })
        }
        val actRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(6f), 0, 0)
        }
        actRow.addView(TextView(this).apply {
            text = "🎀 + Neko KB Word"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(t.accent)
            paint.isFakeBoldText = true
            setPadding(0, 0, dp(14f), 0)
            setOnClickListener {
                if (NekoKeyboardBridge.addPersonalWordToKeyboard(this@MainActivity, entry.word)) {
                    toast("🎀 Added “${entry.word}” to Neko Keyboard!")
                } else toast("Neko Keyboard မသွင်းရသေးပါ")
            }
        })
        actRow.addView(TextView(this).apply {
            text = "📝 Save Note"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(t.muted)
            paint.isFakeBoldText = true
            setOnClickListener {
                notes.add(0, MobileNote("note_${System.currentTimeMillis()}", "📖 ${entry.word}", "${entry.phonetic} (${entry.pos})\n${entry.definition}", colorHex = "#EAF6FF"))
                vault.saveNotes(notes)
                toast("📝 Saved definition to Notes!")
            }
        })
        card.addView(actRow)
        return card
    }

    private fun showQuickDictionaryPopup(initialWord: String, t: MobileTheme) {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(12f), dp(16f), dp(8f))
        }
        val input = ui.inputBox("စကားလုံးရှာရန်…", initialWord, t)
        val resultScroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(260f)).apply { topMargin = dp(8f) }
        }
        val resultCol = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        resultScroll.addView(resultCol)

        fun lookup(q: String) {
            bgExecutor.execute {
                val list = dictEngine.search(q, 10)
                mainHandler.post {
                    resultCol.removeAllViews()
                    if (list.isEmpty()) {
                        resultCol.addView(TextView(this@MainActivity).apply {
                            text = "မတွေ့သေးပါ — Tools → Dictionary မှာ Ornagai Pack Download ထည့်နိုင်ပါတယ်။"
                            setTextColor(t.muted)
                            typeface = myanmarTypeface
                        })
                    } else {
                        list.forEach { e -> resultCol.addView(buildDictEntryCard(e, t)) }
                    }
                }
            }
        }
        lookup(initialWord)
        input.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { lookup(s?.toString().orEmpty()) }
            override fun afterTextChanged(s: Editable?) = Unit
        })
        box.addView(input)
        box.addView(resultScroll)

        AlertDialog.Builder(this)
            .setTitle("📖 Quick Dictionary Lookup")
            .setView(box)
            .setPositiveButton("Open Full Dictionary") { _, _ ->
                pushScreen(Screen.DictionaryScreen(input.text.toString()))
            }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun promptAddPersonalWord(t: MobileTheme) {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18f), dp(12f), dp(18f), dp(6f))
        }
        val wordEt = ui.inputBox("Word / စကားလုံး", "", t)
        val defEt = ui.inputBox("Definition / အဓိပ္ပာယ်", "", t, multiLine = true).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(8f) }
        }
        box.addView(wordEt)
        box.addView(defEt)
        AlertDialog.Builder(this)
            .setTitle("➕ Add Personal Dictionary Word")
            .setView(box)
            .setPositiveButton("Save") { _, _ ->
                val w = wordEt.text.toString().trim()
                val d = defEt.text.toString().trim()
                if (w.isNotEmpty() && d.isNotEmpty()) {
                    dictEngine.addPersonalWord(DictEntry(word = w, definition = d, source = "Personal"))
                    if (settings.kbSyncPersonalWords) NekoKeyboardBridge.addPersonalWordToKeyboard(this, w)
                    toast("✅ Saved “$w” to Dictionary!")
                    renderScreen()
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    // ==================== 8. MOBILE-FIRST STRUCTURED DATABASE SCREEN ====================

    private fun buildDatabaseDetailScreen(t: MobileTheme, dbId: String): View {
        val db = databases.firstOrNull { it.id == dbId } ?: return View(this)
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(10f), dp(14f), dp(24f))
        }

        // Database Header Card
        val hdr = ui.card(t, 14f)
        hdr.addView(TextView(this).apply {
            text = "${db.emoji} ${db.name}"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
            setTextColor(t.text)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
        })
        hdr.addView(TextView(this).apply {
            text = "${db.rows.size} entries · ${db.columns.size} fields · ${db.description}"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(t.muted)
            typeface = myanmarTypeface
            setPadding(0, dp(3f), 0, dp(10f))
        })

        // Actions Row
        val actScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val actRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        actRow.addView(ui.pillButton("➕ Add Row", t.accent, t.accentText) { promptEditDatabaseRow(db, null, t) }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6f) }
        })
        actRow.addView(ui.pillButton(if (dbTableViewMode) "📱 Cards" else "📊 Table", t.accentSoft, t.accent) {
            dbTableViewMode = !dbTableViewMode
            renderScreen()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6f) }
        })
        actRow.addView(ui.pillButton("➕ Field", t.surfaceSoft, t.text, t.border) { promptAddDbColumn(db, t) }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6f) }
        })
        actRow.addView(ui.pillButton("📤 Export CSV", t.surfaceSoft, t.text, t.border) {
            pendingExportContent = vault.databaseToCsv(db)
            val safeName = db.name.replace(Regex("[^a-zA-Z0-9_-]"), "_").take(32).ifBlank { "database" }
            exportFileLauncher.launch("$safeName.csv")
        }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6f) }
        })
        actRow.addView(ui.pillButton("🗑", Color.parseColor("#FEE2E2"), Color.parseColor("#DC2626")) {
            AlertDialog.Builder(this)
                .setTitle("Delete Database?")
                .setMessage("“${db.name}” ကို ဖျက်မလား?")
                .setPositiveButton("Delete") { _, _ ->
                    databases.removeAll { it.id == db.id }
                    vault.saveDatabases(databases)
                    handleBackAction()
                }
                .setNegativeButton("Cancel", null)
                .show()
        })
        actScroll.addView(actRow)
        hdr.addView(actScroll)
        col.addView(hdr)

        // Filter bar
        var filterTxt = ""
        val filterEt = ui.inputBox("🔍 Filter rows…", "", t).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(10f) }
        }
        val rowsHost = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

        fun rebuildRows() {
            rowsHost.removeAllViews()
            val q = filterTxt.trim().lowercase()
            val visibleRows = db.rows.filter { r ->
                q.isEmpty() || r.cells.values.any { it.lowercase().contains(q) }
            }
            if (visibleRows.isEmpty()) {
                rowsHost.addView(ui.card(t, 14f).apply {
                    addView(TextView(this@MainActivity).apply {
                        text = "အချက်အလက် မရှိသေးပါ — '+ Add Row' နှိပ်ပြီး ထည့်သွင်းနိုင်ပါသည်။"
                        setTextColor(t.muted)
                        typeface = myanmarTypeface
                    })
                })
                return
            }

            if (dbTableViewMode) {
                // Horizontal Scroll Table Grid View
                val hScroll = HorizontalScrollView(this)
                val tableCol = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    background = ui.roundedBg(t.surface, 16f, t.border, 1f)
                    setPadding(dp(8f), dp(8f), dp(8f), dp(8f))
                }
                val headRow = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    background = ui.roundedBg(t.accentSoft, 10f)
                    setPadding(dp(4f), dp(8f), dp(4f), dp(8f))
                }
                db.columns.forEach { c ->
                    headRow.addView(TextView(this).apply {
                        text = c.name
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                        setTextColor(t.accent)
                        typeface = myanmarTypeface
                        paint.isFakeBoldText = true
                        width = dp(130f)
                        setPadding(dp(8f), 0, dp(8f), 0)
                    })
                }
                tableCol.addView(headRow)
                visibleRows.forEach { r ->
                    val tr = LinearLayout(this).apply {
                        orientation = LinearLayout.HORIZONTAL
                        setPadding(dp(4f), dp(9f), dp(4f), dp(9f))
                        setOnClickListener { promptEditDatabaseRow(db, r, t) }
                    }
                    db.columns.forEach { c ->
                        val rawVal = r.cells[c.id].orEmpty()
                        val disp = when (c.type) {
                            DbFieldType.CHECKBOX -> if (rawVal == "true") "☑ Yes" else "☐ No"
                            DbFieldType.RATING -> "⭐".repeat((rawVal.toIntOrNull() ?: 0).coerceIn(0, 5)).ifEmpty { "—" }
                            else -> rawVal.ifBlank { "—" }
                        }
                        tr.addView(TextView(this).apply {
                            text = disp
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                            setTextColor(t.text)
                            typeface = myanmarTypeface
                            width = dp(130f)
                            setPadding(dp(8f), 0, dp(8f), 0)
                        })
                    }
                    tableCol.addView(tr)
                }
                hScroll.addView(tableCol)
                rowsHost.addView(hScroll)
            } else {
                // Mobile-First Card View!
                visibleRows.forEach { r ->
                    val rCard = ui.card(t, 13f)
                    rCard.setOnClickListener { promptEditDatabaseRow(db, r, t) }
                    db.columns.forEachIndexed { idx, c ->
                        val valStr = r.cells[c.id].orEmpty()
                        if (idx == 0) {
                            rCard.addView(TextView(this).apply {
                                text = valStr.ifBlank { "(Untitled)" }
                                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
                                setTextColor(t.text)
                                typeface = myanmarTypeface
                                paint.isFakeBoldText = true
                                setPadding(0, 0, 0, dp(6f))
                            })
                        } else {
                            val line = LinearLayout(this).apply {
                                orientation = LinearLayout.HORIZONTAL
                                gravity = Gravity.CENTER_VERTICAL
                                setPadding(0, dp(2f), 0, dp(2f))
                            }
                            line.addView(TextView(this).apply {
                                text = "${c.name}: "
                                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                                setTextColor(t.muted)
                                typeface = myanmarTypeface
                            })
                            val disp = when (c.type) {
                                DbFieldType.CHECKBOX -> if (valStr == "true") "☑ Done" else "☐ No"
                                DbFieldType.RATING -> "⭐".repeat((valStr.toIntOrNull() ?: 0).coerceIn(0, 5)).ifEmpty { "☆" }
                                else -> valStr.ifBlank { "—" }
                            }
                            val valTv = TextView(this).apply {
                                text = disp
                                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                                setTextColor(if (c.type == DbFieldType.SELECT) t.accent else t.text)
                                typeface = myanmarTypeface
                                if (c.type == DbFieldType.SELECT && valStr.isNotBlank()) {
                                    setPadding(dp(8f), dp(2f), dp(8f), dp(2f))
                                    background = ui.roundedBg(t.accentSoft, 99f)
                                }
                            }
                            // Allow 1-tap toggle for Checkbox directly on card!
                            if (c.type == DbFieldType.CHECKBOX) {
                                valTv.setOnClickListener {
                                    r.cells[c.id] = if (valStr == "true") "false" else "true"
                                    vault.saveDatabases(databases)
                                    rebuildRows()
                                }
                            }
                            line.addView(valTv)
                            rCard.addView(line)
                        }
                    }
                    rowsHost.addView(rCard)
                }
            }
        }

        filterEt.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                filterTxt = s?.toString().orEmpty()
                rebuildRows()
            }
            override fun afterTextChanged(s: Editable?) = Unit
        })
        col.addView(filterEt)
        col.addView(rowsHost)
        rebuildRows()

        scroll.addView(col)
        return scroll
    }

    private fun promptEditDatabaseRow(db: MobileDatabase, existing: DbRow?, t: MobileTheme) {
        val scroll = ScrollView(this)
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18f), dp(12f), dp(18f), dp(8f))
        }
        val fieldReaders = mutableListOf<Pair<String, () -> String>>()

        db.columns.forEach { col ->
            box.addView(TextView(this).apply {
                text = "${col.name} (${col.type.label})"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.muted)
                typeface = myanmarTypeface
                setPadding(0, dp(6f), 0, dp(3f))
            })
            val cur = existing?.cells?.get(col.id).orEmpty()
            when (col.type) {
                DbFieldType.CHECKBOX -> {
                    val cb = CheckBox(this).apply {
                        text = col.name
                        isChecked = cur == "true"
                    }
                    box.addView(cb)
                    fieldReaders.add(col.id to { if (cb.isChecked) "true" else "false" })
                }
                DbFieldType.RATING -> {
                    val et = ui.inputBox("1 to 5", cur.ifBlank { "5" }, t)
                    box.addView(et)
                    fieldReaders.add(col.id to { (et.text.toString().toIntOrNull() ?: 0).coerceIn(0, 5).toString() })
                }
                else -> {
                    val hint = if (col.options.isNotEmpty()) col.options.joinToString(" / ") else col.name
                    val et = ui.inputBox(hint, cur, t)
                    box.addView(et)
                    fieldReaders.add(col.id to { et.text.toString().trim() })
                }
            }
        }
        scroll.addView(box)

        val dlg = AlertDialog.Builder(this)
            .setTitle(if (existing == null) "➕ Add Entry" else "✏️ Edit Entry")
            .setView(scroll)
            .setPositiveButton("Save") { _, _ ->
                val target = existing ?: DbRow("row_${System.currentTimeMillis()}").also { db.rows.add(0, it) }
                fieldReaders.forEach { (cid, reader) -> target.cells[cid] = reader() }
                target.updatedAtMs = System.currentTimeMillis()
                db.updatedAtMs = System.currentTimeMillis()
                vault.saveDatabases(databases)
                renderScreen()
            }
            .setNegativeButton("Cancel", null)
        if (existing != null) {
            dlg.setNeutralButton("Delete") { _, _ ->
                db.rows.removeAll { it.id == existing.id }
                vault.saveDatabases(databases)
                renderScreen()
            }
        }
        dlg.show()
    }

    private fun promptCreateDatabase() {
        val t = theme()
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18f), dp(12f), dp(18f), dp(6f))
        }
        val nameEt = ui.inputBox("Database Name (ဥပမာ: ဝယ်စရာစာရင်း)", "", t)
        val colsEt = ui.inputBox("Columns separated by comma (Name, Category, Price)", "Title, Tag, Notes", t).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(8f) }
        }
        box.addView(nameEt)
        box.addView(colsEt)
        AlertDialog.Builder(this)
            .setTitle("🗃️ Create New Database")
            .setView(box)
            .setPositiveButton("Create") { _, _ ->
                val nm = nameEt.text.toString().trim().ifBlank { "My Database" }
                val cols = colsEt.text.toString().split(',').mapIndexedNotNull { idx, raw ->
                    val cn = raw.trim()
                    if (cn.isEmpty()) null else DbColumn("c_${System.currentTimeMillis()}_$idx", cn, DbFieldType.TEXT)
                }.toMutableList().ifEmpty { mutableListOf(DbColumn("c_0", "Title", DbFieldType.TEXT)) }
                val db = MobileDatabase(
                    id = "db_${System.currentTimeMillis()}",
                    name = nm,
                    emoji = "🗃️",
                    description = "Custom mobile database",
                    folderId = if (selectedFolderFilter == "all") "root" else selectedFolderFilter,
                    columns = cols,
                )
                databases.add(0, db)
                vault.saveDatabases(databases)
                pushScreen(Screen.DatabaseDetail(db.id))
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun promptAddDbColumn(db: MobileDatabase, t: MobileTheme) {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18f), dp(12f), dp(18f), dp(6f))
        }
        val nameEt = ui.inputBox("Field Name (ဥပမာ: Status / Rating / Price)", "", t)
        val types = DbFieldType.entries.toTypedArray()
        var chosen = DbFieldType.TEXT
        val typeRow = HorizontalScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(8f) }
        }
        val inner = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        fun rebuildChips() {
            inner.removeAllViews()
            types.forEach { ft ->
                inner.addView(ui.chip(ft.label, chosen == ft, t) {
                    chosen = ft
                    rebuildChips()
                })
            }
        }
        rebuildChips()
        typeRow.addView(inner)
        box.addView(nameEt)
        box.addView(typeRow)

        AlertDialog.Builder(this)
            .setTitle("➕ Add Database Field")
            .setView(box)
            .setPositiveButton("Add") { _, _ ->
                val cn = nameEt.text.toString().trim()
                if (cn.isNotEmpty()) {
                    db.columns.add(DbColumn("c_${System.currentTimeMillis()}", cn, chosen))
                    vault.saveDatabases(databases)
                    renderScreen()
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    // ==================== 9. NEKO KEYBOARD LIVE SYNC SCREEN ====================

    private fun buildNekoKbScreen(t: MobileTheme): View {
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(10f), dp(14f), dp(24f))
        }

        col.addView(buildCompactKbBanner(t))

        // Live 1-Tap Theme Sync (8 themes synced 1:1 with Neko Keyboard)
        val themeCard = ui.card(t, 14f)
        themeCard.addView(ui.sectionTitle("🎨 Live Theme Sync (NekoMobile ↔ Neko Keyboard)", t))
        val grid = GridLayout(this).apply { columnCount = 2 }
        MobileThemes.ALL.forEach { mt ->
            val sel = settings.themeId == mt.id
            val tile = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(10f), dp(10f), dp(10f), dp(10f))
                background = ui.roundedBg(mt.bg, 14f, if (sel) mt.accent else mt.border, if (sel) 2.5f else 1f)
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(4f), dp(4f), dp(4f), dp(4f))
                }
                setOnClickListener {
                    settings.themeId = mt.id
                    vault.saveSettings(settings)
                    val synced = if (settings.kbAutoSyncTheme) NekoKeyboardBridge.syncTheme(this@MainActivity, mt.id) else false
                    toast(if (synced) "🎨 Synced ${mt.nameEn} to BOTH NekoMobile & Neko Keyboard!" else "🎨 Applied ${mt.nameEn}")
                    renderScreen()
                }
            }
            tile.addView(TextView(this).apply {
                text = mt.emoji
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
                setPadding(0, 0, dp(8f), 0)
            })
            tile.addView(TextView(this).apply {
                text = mt.nameEn
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(mt.text)
                paint.isFakeBoldText = sel
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
            })
            grid.addView(tile)
        }
        themeCard.addView(grid)
        col.addView(themeCard)

        // Live 6-Layout Sync
        val layoutCard = ui.card(t, 14f)
        layoutCard.addView(ui.sectionTitle("🇲🇲 Live 6-Layout Sync (Neko Keyboard)", t))
        NekoKeyboardLayoutsCatalog.ALL.forEach { lo ->
            val active = settings.activeKbLayoutId == lo.id
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
                background = ui.roundedBg(if (active) t.accentSoft else t.surfaceSoft, 14f, if (active) t.accent else t.border, if (active) 2f else 1f)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(7f) }
                setOnClickListener {
                    settings.activeKbLayoutId = lo.id
                    vault.saveSettings(settings)
                    val ok = NekoKeyboardBridge.syncLayout(this@MainActivity, lo.id)
                    toast(if (ok) "⌨️ Neko Keyboard switched to ${lo.nameMy}" else "Neko Keyboard ကို အရင် Install လုပ်ပါ")
                    renderScreen()
                }
            }
            row.addView(TextView(this).apply {
                text = "${lo.emoji} ${lo.nameMy}${if (active) " ✓" else ""}"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTextColor(t.text)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
            })
            row.addView(TextView(this).apply {
                text = lo.descMy
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.muted)
                typeface = myanmarTypeface
            })
            layoutCard.addView(row)
        }
        col.addView(layoutCard)

        scroll.addView(col)
        return scroll
    }

    // ==================== 10. FULL APP SETTINGS SCREEN ====================

    private fun buildSettingsScreen(t: MobileTheme): View {
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(10f), dp(14f), dp(26f))
        }

        // Section 1: Appearance & Theme
        val appCard = ui.card(t, 14f)
        appCard.addView(ui.sectionTitle("🎨 Appearance & Theme · အပြင်အဆင်", t))
        appCard.addView(ui.switchRow(
            "🎄 Seasonal Auto-Theme",
            "ဒီဇင်ဘာလတွင် Christmas Theme အလိုအလျောက်ရွေးပေး",
            settings.seasonalAuto,
            t,
        ) { on ->
            settings.seasonalAuto = on
            if (on) settings.themeId = MobileThemes.defaultThemeId()
            vault.saveSettings(settings)
            renderScreen()
        })
        appCard.addView(ui.switchRow(
            "🎀 Auto-Sync Theme to Neko Keyboard",
            "NekoMobile Theme ပြောင်းတိုင်း Neko Keyboard ပါ အတူပြောင်း",
            settings.kbAutoSyncTheme,
            t,
        ) { on ->
            settings.kbAutoSyncTheme = on
            vault.saveSettings(settings)
        })
        val themeScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            setPadding(0, dp(6f), 0, dp(4f))
        }
        val themeRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        MobileThemes.ALL.forEach { mt ->
            themeRow.addView(ui.chip("${mt.emoji} ${mt.nameEn}", settings.themeId == mt.id, t) {
                settings.themeId = mt.id
                vault.saveSettings(settings)
                if (settings.kbAutoSyncTheme) NekoKeyboardBridge.syncTheme(this, mt.id)
                renderScreen()
            })
        }
        themeScroll.addView(themeRow)
        appCard.addView(themeScroll)
        col.addView(appCard)

        // Section 2: Writer & Editor Settings
        val writerCard = ui.card(t, 14f)
        writerCard.addView(ui.sectionTitle("✍️ Writer & Rich Styles · စာရေးဆက်တင်", t))
        writerCard.addView(ui.switchRow(
            "💾 Instant Auto-Save",
            "စာရိုက်နေရင်း အလိုအလျောက် သိမ်းဆည်းပေးသည်",
            settings.autoSave,
            t,
        ) { on ->
            settings.autoSave = on
            vault.saveSettings(settings)
        })
        writerCard.addView(TextView(this).apply {
            text = "Daily Word Goal: ${settings.dailyWordGoal} words/day"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(t.text)
            setPadding(0, dp(6f), 0, dp(2f))
        })
        writerCard.addView(SeekBar(this).apply {
            max = 19 // 100..2000 in 100 steps
            progress = ((settings.dailyWordGoal - 100) / 100).coerceIn(0, 19)
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(sb: SeekBar?, p: Int, fromUser: Boolean) {
                    if (fromUser) {
                        settings.dailyWordGoal = (p + 1) * 100
                        vault.saveSettings(settings)
                    }
                }
                override fun onStartTrackingTouch(sb: SeekBar?) = Unit
                override fun onStopTrackingTouch(sb: SeekBar?) { renderScreen() }
            })
        })
        writerCard.addView(TextView(this).apply {
            text = "Default Editor Font & Export Format"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(t.muted)
            setPadding(0, dp(8f), 0, dp(6f))
        })
        val fontChips = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        listOf("pyidaungsu" to "Pyidaungsu", "serif" to "Serif", "sans" to "Sans", "mono" to "Mono").forEach { (id, lbl) ->
            fontChips.addView(ui.chip(lbl, settings.editorFontFamily == id, t) {
                settings.editorFontFamily = id
                vault.saveSettings(settings)
                renderScreen()
            })
        }
        writerCard.addView(fontChips)
        col.addView(writerCard)

        // Section 3: E-Book Reader Settings
        val readCard = ui.card(t, 14f)
        readCard.addView(ui.sectionTitle("📚 E-Book Reader · စာအုပ်ဖတ်ဆက်တင်", t))
        readCard.addView(ui.switchRow(
            "📖 Page-Flip Mode (စာရွက်လှန်ဖတ်ရန်)",
            "စာအုပ်အစစ်လို ဘယ်/ညာ ပွတ်ဆွဲလှန်ဖတ်မယ် (ပိတ်ထားရင် Scroll Mode)",
            settings.readerPageFlipMode,
            t,
        ) { on ->
            settings.readerPageFlipMode = on
            vault.saveSettings(settings)
        })
        readCard.addView(ui.switchRow(
            "👆 Tap Left/Right Edges to Turn Page",
            "မျက်နှာပြင် ဘေးစွန်းနှိပ်ရုံနဲ့ စာမျက်နှာလှန်မယ်",
            settings.readerTapToTurn,
            t,
        ) { on ->
            settings.readerTapToTurn = on
            vault.saveSettings(settings)
        })
        readCard.addView(ui.switchRow(
            "💡 Keep Screen Awake While Reading",
            "စာဖတ်နေချိန် ဖုန်းမျက်နှာပြင် မမှောင်သွားအောင် ထိန်းပေး",
            settings.readerKeepScreenOn,
            t,
        ) { on ->
            settings.readerKeepScreenOn = on
            vault.saveSettings(settings)
        })
        col.addView(readCard)

        // Section 4: Keyboard Dictionary Sync
        val kbCard = ui.card(t, 14f)
        kbCard.addView(ui.sectionTitle("⌨️ Neko Keyboard Bridge", t))
        kbCard.addView(ui.switchRow(
            "📖 Sync New Personal Words to Neko Keyboard",
            "Dictionary မှာ စကားလုံးအသစ်ထည့်တိုင်း Neko Keyboard ထဲပါ ပို့ပေး",
            settings.kbSyncPersonalWords,
            t,
        ) { on ->
            settings.kbSyncPersonalWords = on
            vault.saveSettings(settings)
        })
        col.addView(kbCard)

        // Section 5: Storage, Backup & Updates
        val stCard = ui.card(t, 14f)
        stCard.addView(ui.sectionTitle("💾 Files, Storage & Backup", t))
        val vaultSize = ui.formatBytes(vault.getVaultStorageSummaryBytes())
        val dictSize = ui.formatBytes(dictEngine.getTotalStorageBytes())
        stCard.addView(TextView(this).apply {
            text = "Docs: ${docs.size} · Notes: ${notes.size} · Databases: ${databases.size} · Books: ${books.size}\nVault Size: $vaultSize · Offline Dictionaries: $dictSize"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTextColor(t.muted)
            typeface = myanmarTypeface
            setPadding(0, 0, 0, dp(10f))
        })
        val bakRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8f) }
        }
        bakRow.addView(ui.pillButton("💾 Export Backup (.json)", t.accent, t.accentText) {
            pendingExportContent = vault.exportFullBackupJson()
            val stamp = SimpleDateFormat("yyyyMMdd", Locale.getDefault()).format(Date())
            exportFileLauncher.launch("NekoMobile_Backup_$stamp.json")
        }.apply { layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8f) } })
        bakRow.addView(ui.pillButton("📥 Restore Backup", t.surfaceSoft, t.text, t.border) {
            restoreBackupLauncher.launch(arrayOf("application/json", "*/*"))
        }.apply { layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f) })
        stCard.addView(bakRow)

        stCard.addView(ui.pillButton("🐱 Check Updates in Neko Hub", t.accentSoft, t.accent) {
            NekoKeyboardBridge.openNekoHubOrWeb(this)
        })
        stCard.addView(TextView(this).apply {
            text = "NekoMobile v1.1.0 (com.nekofolio.mobile) · 100% Native Mobile-First"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setTextColor(t.muted)
            gravity = Gravity.CENTER
            setPadding(0, dp(12f), 0, 0)
        })
        col.addView(stCard)

        scroll.addView(col)
        return scroll
    }

    // ==================== DIALOGS & FILE OPERATIONS ====================

    private fun promptDocMenu(doc: MobileDoc) {
        val options = arrayOf(
            "✏️ Open in Writer",
            "📁 Move to Folder",
            "💾 Export (.md / .html / .txt)",
            "📤 Share Text",
            "🗑 Delete Document",
        )
        AlertDialog.Builder(this)
            .setTitle(doc.title)
            .setItems(options) { _, which ->
                when (which) {
                    0 -> pushScreen(Screen.WriteEditor(doc.id))
                    1 -> promptMoveDocToFolder(doc)
                    2 -> promptExportDoc(doc)
                    3 -> {
                        val send = Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(Intent.EXTRA_SUBJECT, doc.title)
                            putExtra(Intent.EXTRA_TEXT, "${doc.title}\n\n${doc.body}")
                        }
                        startActivity(Intent.createChooser(send, "Share Document"))
                    }
                    4 -> {
                        docs.removeAll { it.id == doc.id }
                        vault.saveDocs(docs)
                        renderScreen()
                    }
                }
            }
            .show()
    }

    private fun promptMoveDocToFolder(doc: MobileDoc) {
        val labels = (listOf("📁 Root") + folders.map { "${it.emoji} ${it.name}" }).toTypedArray()
        val ids = listOf("root") + folders.map { it.id }
        AlertDialog.Builder(this)
            .setTitle("Move “${doc.title}” to Folder")
            .setItems(labels) { _, idx ->
                doc.folderId = ids[idx]
                vault.saveDocs(docs)
                toast("📁 Moved to ${labels[idx]}")
                renderScreen()
            }
            .show()
    }

    private fun promptExportDoc(doc: MobileDoc) {
        activeDocSaver?.invoke()
        val formats = arrayOf("Markdown (.md)", "Styled HTML (.html)", "Plain Text (.txt)")
        AlertDialog.Builder(this)
            .setTitle("💾 Export “${doc.title}”")
            .setItems(formats) { _, idx ->
                val base = doc.title.replace(Regex("[^a-zA-Z0-9\\u1000-\\u109F_-]"), "_").take(32).ifBlank { "document" }
                when (idx) {
                    0 -> {
                        pendingExportContent = activeRichController?.toMarkdown(doc.title) ?: "# ${doc.title}\n\n${doc.body}\n"
                        exportFileLauncher.launch("$base.md")
                    }
                    1 -> {
                        val inner = doc.htmlBody.ifBlank { "<p>${doc.body.replace("\n", "<br/>")}</p>" }
                        pendingExportContent = "<!doctype html><meta charset=\"utf-8\"><title>${doc.title}</title><body><h1>${doc.title}</h1>$inner</body>"
                        exportFileLauncher.launch("$base.html")
                    }
                    else -> {
                        pendingExportContent = "${doc.title}\n\n${doc.body}"
                        exportFileLauncher.launch("$base.txt")
                    }
                }
            }
            .show()
    }

    private fun promptCreateFolder() {
        val t = theme()
        val et = ui.inputBox("Folder Name (ဥပမာ: ဝတ္ထုတိုများ)", "", t)
        val pad = FrameLayout(this).apply {
            setPadding(dp(18f), dp(12f), dp(18f), dp(4f))
            addView(et)
        }
        AlertDialog.Builder(this)
            .setTitle("📁 New Folder")
            .setView(pad)
            .setPositiveButton("Create") { _, _ ->
                val nm = et.text.toString().trim()
                if (nm.isNotEmpty()) {
                    folders.add(MobileFolder("fld_${System.currentTimeMillis()}", nm, "📁"))
                    vault.saveFolders(folders)
                    renderScreen()
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun promptFolderOptions(folder: MobileFolder) {
        AlertDialog.Builder(this)
            .setTitle("${folder.emoji} ${folder.name}")
            .setItems(arrayOf("🗑 Delete Folder (files stay in Root)")) { _, _ ->
                docs.filter { it.folderId == folder.id }.forEach { it.folderId = "root" }
                databases.filter { it.folderId == folder.id }.forEach { it.folderId = "root" }
                folders.removeAll { it.id == folder.id }
                vault.saveDocs(docs)
                vault.saveDatabases(databases)
                vault.saveFolders(folders)
                selectedFolderFilter = "all"
                renderScreen()
            }
            .show()
    }

    private fun resolveFontTypeface(family: String): Typeface = when (family) {
        "serif" -> Typeface.SERIF
        "sans" -> Typeface.SANS_SERIF
        "mono" -> Typeface.MONOSPACE
        else -> myanmarTypeface
    }

    private fun hideKeyboard() {
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager ?: return
        currentFocus?.windowToken?.let { imm.hideSoftInputFromWindow(it, 0) }
    }

    private fun toast(msg: String) {
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
    }
}
