package com.nekofolio.note.ui

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.speech.RecognizerIntent
import android.text.Editable
import android.text.InputType
import android.text.TextUtils
import android.text.TextWatcher
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.nekofolio.note.BuildConfig
import com.nekofolio.note.data.NekoNoteItem
import com.nekofolio.note.data.NekoNoteVault
import com.nekofolio.note.data.NoteCardColors
import com.nekofolio.note.data.NoteLockCrypto
import com.nekofolio.note.data.NotePalette
import com.nekofolio.note.data.NoteTemplates
import com.nekofolio.note.data.NoteThemes
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var vault: NekoNoteVault
    private var pyidaungsuTypeface: Typeface? = null

    private var activeTab = "notes" // phone bottom tabs: notes | tasks | sketch | vault
    private var activeFilter = "all" // all | pinned | checklists | sketches | locked | archive | trash | folder:<name> | tag:<name>
    private var searchQuery = ""
    private var activeNoteId: String? = null
    private var isPhoneEditorOpen = false
    private var tabletSplitSketchOpen = false
    private val unlockedPins = mutableMapOf<String, String>()

    // Live root containers
    private var rootFrame: FrameLayout? = null
    private var mainShell: LinearLayout? = null
    private var activeNotesListHost: FrameLayout? = null
    private var activeEditorTitle: EditText? = null
    private var activeEditorBody: EditText? = null
    private var activeRichController: RichNoteController? = null
    private var activeSplitSketchView: SketchCanvasView? = null
    private var pendingExportFormat = "md"

    private val speechLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val matches = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            val spoken = matches?.firstOrNull()?.trim()
            if (!spoken.isNullOrEmpty()) {
                val ctrl = activeRichController
                if (ctrl != null) {
                    ctrl.insertAtCursor(" $spoken")
                    toast("🎙️ Added voice note")
                } else {
                    val created = vault.createNote(
                        title = "🎙️ Voice Note · ${shortDate()}",
                        contentMarkdown = spoken,
                        folder = "General",
                        colorId = "sky",
                        tags = listOf("voice")
                    )
                    openNote(created.id)
                    toast("🎙️ Created note from voice")
                }
            }
        }
    }

    private val exportLauncher = registerForActivityResult(ActivityResultContracts.CreateDocument("*/*")) { uri: Uri? ->
        if (uri == null) return@registerForActivityResult
        try {
            val payload = when (pendingExportFormat) {
                "vault" -> vault.exportVaultJson()
                "html" -> currentNote()?.let { vault.exportNoteHtml(it) } ?: ""
                "txt" -> currentNote()?.plainText() ?: ""
                else -> currentNote()?.let { vault.exportNoteMarkdown(it) } ?: ""
            }
            contentResolver.openOutputStream(uri)?.use { out ->
                out.write(payload.toByteArray(Charsets.UTF_8))
            }
            toast("💾 Exported successfully")
        } catch (e: Exception) {
            toast("Export failed: ${e.message}")
        }
    }

    private val importLauncher = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@registerForActivityResult
        try {
            val text = contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            if (text.trimStart().startsWith("{") && text.contains("\"notes\"")) {
                val count = vault.importVaultJson(text)
                toast("📥 Imported $count notes from backup!")
            } else if (text.isNotBlank()) {
                val lines = text.lines()
                val title = lines.firstOrNull { it.isNotBlank() }?.removePrefix("#")?.trim()?.take(60) ?: "Imported Note"
                val created = vault.createNote(title = title, contentMarkdown = text, folder = "General")
                activeNoteId = created.id
                toast("📥 Imported note: $title")
            }
            renderApp()
        } catch (e: Exception) {
            toast("Import error: ${e.message}")
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        vault = NekoNoteVault(this)
        pyidaungsuTypeface = try {
            Typeface.createFromAsset(assets, "fonts/Pyidaungsu-Regular.ttf")
        } catch (_: Exception) {
            null
        }

        // Handle incoming Android Share (ACTION_SEND text/plain)
        if (intent?.action == Intent.ACTION_SEND && intent.type == "text/plain") {
            val shared = intent.getStringExtra(Intent.EXTRA_TEXT)?.trim()
            if (!shared.isNullOrEmpty()) {
                val created = vault.createNote(
                    title = "Shared Clip · ${shortDate()}",
                    contentMarkdown = shared,
                    folder = "Ideas",
                    colorId = "sky",
                    tags = listOf("shared")
                )
                activeNoteId = created.id
                isPhoneEditorOpen = true
            }
        }

        if (activeNoteId == null) {
            activeNoteId = vault.notes.firstOrNull { !it.isTrashed() }?.id
        }

        rootFrame = FrameLayout(this)
        setContentView(rootFrame)

        // Android 15 Edge-to-Edge Safe Insets (Zero overlap with status bar, punch-hole, nav bar or IME!)
        ViewCompat.setOnApplyWindowInsetsListener(rootFrame!!) { v, insets ->
            val sys = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            v.setPadding(sys.left, sys.top, sys.right, sys.bottom)
            insets
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (!useTabletSplitLayout() && isPhoneEditorOpen) {
                    saveCurrentEditor(saveRevision = true)
                    isPhoneEditorOpen = false
                    renderApp()
                } else if (activeTab != "notes" && !useTabletSplitLayout()) {
                    activeTab = "notes"
                    renderApp()
                } else if (activeFilter != "all") {
                    activeFilter = "all"
                    renderApp()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        renderApp()
    }

    override fun onPause() {
        super.onPause()
        saveCurrentEditor(saveRevision = true)
    }

    // Hardware keyboard shortcuts (great for Android Tablet + Bluetooth Keyboard!)
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_DOWN && event.isCtrlPressed) {
            when (event.keyCode) {
                KeyEvent.KEYCODE_B -> { activeRichController?.toggleStyle(Typeface.BOLD); return true }
                KeyEvent.KEYCODE_I -> { activeRichController?.toggleStyle(Typeface.ITALIC); return true }
                KeyEvent.KEYCODE_U -> { activeRichController?.toggleUnderline(); return true }
                KeyEvent.KEYCODE_Z -> { activeRichController?.undo(); return true }
                KeyEvent.KEYCODE_Y -> { activeRichController?.redo(); return true }
                KeyEvent.KEYCODE_S -> { saveCurrentEditor(saveRevision = true); toast("💾 Saved snapshot"); return true }
                KeyEvent.KEYCODE_N -> {
                    val created = vault.createNote()
                    openNote(created.id)
                    return true
                }
            }
        }
        return super.dispatchKeyEvent(event)
    }

    private fun useTabletSplitLayout(): Boolean {
        val sw = resources.configuration.screenWidthDp
        return BuildConfig.IS_TABLET_EDITION && sw >= 640
    }

    private fun palette(): NotePalette = NoteThemes.byId(vault.themeId)

    private fun currentNote(): NekoNoteItem? = vault.notes.firstOrNull { it.id == activeNoteId }

    private fun saveCurrentEditor(saveRevision: Boolean = false) {
        val note = currentNote() ?: return
        if (note.locked) return
        val titleEt = activeEditorTitle
        val ctrl = activeRichController
        if (titleEt != null && ctrl != null) {
            val newTitle = titleEt.text.toString().trim().ifEmpty { "Untitled Note" }
            val newMd = ctrl.exportPlainMarkdown()
            val newHtml = ctrl.exportHtml()
            val changed = newTitle != note.title || newMd != note.contentMarkdown || newHtml != note.contentHtml
            if (changed) {
                note.title = newTitle
                note.contentMarkdown = newMd
                note.contentHtml = newHtml
                val pin = unlockedPins[note.id]
                if (!pin.isNullOrEmpty() && note.encryptedPayload.isNotEmpty()) {
                    note.encryptedPayload = NoteLockCrypto.encrypt(pin, newMd, newHtml)
                }
                vault.upsertNote(note, saveRevision = saveRevision)
            }
        }
    }

    private fun openNote(id: String) {
        saveCurrentEditor(saveRevision = true)
        activeNoteId = id
        val target = currentNote()
        if (target != null && target.locked) {
            promptUnlockNote(target)
            return
        }
        if (!useTabletSplitLayout()) {
            isPhoneEditorOpen = true
        }
        renderApp()
    }

    private fun renderApp() {
        val p = palette()
        val root = rootFrame ?: return
        root.setBackgroundColor(p.bg)
        root.removeAllViews()
        activeNotesListHost = null
        activeEditorTitle = null
        activeEditorBody = null
        activeRichController = null
        activeSplitSketchView = null

        WindowCompat.getInsetsController(window, root).apply {
            isAppearanceLightStatusBars = !p.isDark
            isAppearanceLightNavigationBars = !p.isDark
        }

        if (useTabletSplitLayout()) {
            root.addView(buildTabletTriPaneStudio(p))
        } else {
            root.addView(buildPhoneExperience(p))
        }
    }

    // ==================== TABLET EDITION: TRI-PANE STUDIO ====================

    private fun buildTabletTriPaneStudio(p: NotePalette): View {
        val outer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        }

        // Top Studio Header Bar
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(p.surface)
            setPadding(dp(16), dp(10), dp(16), dp(10))
        }
        topBar.addView(TextView(this).apply {
            text = "📝 Neko Note Tablet"
            textSize = 18f
            setTypeface(activeTypeface(), Typeface.BOLD)
            setTextColor(p.text)
        })
        topBar.addView(pillBadge("🧪 Alpha Nightly", p.surfaceSoft, p.primary).apply {
            (layoutParams as? LinearLayout.LayoutParams)?.marginStart = dp(8)
        })
        topBar.addView(View(this).apply { layoutParams = LinearLayout.LayoutParams(0, 1, 1f) })
        topBar.addView(actionChip("➕ Note", p.primary, Color.WHITE) {
            val n = vault.createNote(folder = activeFolderOrGeneral())
            openNote(n.id)
        })
        topBar.addView(space(6))
        topBar.addView(actionChip("📋 Templates", p.surfaceSoft, p.text) { showTemplateDialog() })
        topBar.addView(space(6))
        topBar.addView(actionChip(if (tabletSplitSketchOpen) "🎨 Hide Sketch" else "🎨 Split Sketch", if (tabletSplitSketchOpen) p.accent else p.surfaceSoft, if (tabletSplitSketchOpen) Color.WHITE else p.text) {
            saveCurrentEditor(saveRevision = false)
            tabletSplitSketchOpen = !tabletSplitSketchOpen
            renderApp()
        })
        topBar.addView(space(6))
        topBar.addView(actionChip("🎙️ Voice", p.surfaceSoft, p.text) { launchVoiceDictation() })
        topBar.addView(space(6))
        topBar.addView(actionChip("⚙️", p.surfaceSoft, p.text) { showSettingsDialog() })
        outer.addView(topBar)
        outer.addView(divider(p.border))

        // Tri-Pane Body
        val body = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }

        // PANE 1: Navigation Rail (Folders, Smart Views, Tags)
        val railScroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(dp(206), ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(p.surface)
        }
        val rail = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10), dp(10), dp(10), dp(16))
        }
        val smartItems = listOf(
            "all" to "📝 All Notes (${vault.notes.count { !it.isTrashed() && !it.archived }})",
            "pinned" to "📌 Pinned (${vault.notes.count { it.pinned && !it.isTrashed() }})",
            "checklists" to "✅ Checklists (${vault.notes.count { !it.isTrashed() && it.checklistProgress().second > 0 }})",
            "sketches" to "🎨 With Sketches (${vault.notes.count { !it.isTrashed() && it.sketchFile.isNotBlank() }})",
            "locked" to "🔒 Locked Vault (${vault.notes.count { !it.isTrashed() && it.locked }})",
            "archive" to "📦 Archive (${vault.notes.count { it.archived && !it.isTrashed() }})",
            "trash" to "🗑️ Trash (${vault.notes.count { it.isTrashed() }})"
        )
        for ((key, label) in smartItems) {
            rail.addView(sidebarRow(label, activeFilter == key, p) {
                activeFilter = key
                renderApp()
            })
        }
        rail.addView(sectionLabel("FOLDERS · ဖိုင်တွဲများ", p))
        for (folder in vault.allFolders()) {
            val fk = "folder:$folder"
            val count = vault.notes.count { !it.isTrashed() && !it.archived && it.folder == folder }
            rail.addView(sidebarRow("📁 $folder ($count)", activeFilter == fk, p) {
                activeFilter = fk
                renderApp()
            })
        }
        rail.addView(actionChip("+ New Folder", p.surfaceSoft, p.primary) { showAddFolderDialog() }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(6) }
        })
        val tags = vault.allTags()
        if (tags.isNotEmpty()) {
            rail.addView(sectionLabel("TAGS · တဂ်များ", p))
            for (tag in tags.take(12)) {
                val tk = "tag:$tag"
                rail.addView(sidebarRow("#$tag", activeFilter == tk, p) {
                    activeFilter = tk
                    renderApp()
                })
            }
        }
        railScroll.addView(rail)
        body.addView(railScroll)
        body.addView(vDivider(p.border))

        // PANE 2: Notes List Column
        val listCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(dp(270), ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(p.bg)
        }
        listCol.addView(buildSearchBox(p, compactForTablet = true))
        val notesScroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        val listHost = FrameLayout(this)
        activeNotesListHost = listHost
        listHost.addView(buildNotesListContainer(p, compactForTablet = true))
        notesScroll.addView(listHost)
        listCol.addView(notesScroll)
        body.addView(listCol)
        body.addView(vDivider(p.border))

        // PANE 3: Live Rich Editor + Optional Split Sketch Pad
        val editorPane = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
            setBackgroundColor(p.surface)
        }
        val cur = currentNote()
        if (cur != null) {
            if (tabletSplitSketchOpen) {
                // Top: Rich Editor, Bottom: Live Split Sketch Pad
                val edWrap = FrameLayout(this).apply {
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1.15f)
                }
                edWrap.addView(buildNoteEditorView(cur, p, showBackButton = false))
                editorPane.addView(edWrap)
                editorPane.addView(divider(p.border))
                val skWrap = FrameLayout(this).apply {
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 0.95f)
                }
                skWrap.addView(buildEmbeddedSketchStudio(cur, p, inlineMode = true))
                editorPane.addView(skWrap)
            } else {
                editorPane.addView(buildNoteEditorView(cur, p, showBackButton = false))
            }
        } else {
            editorPane.addView(emptyStateView("📝 Select or create a note\nမှတ်စုတစ်ခု ရွေးချယ်ပါ သို့မဟုတ် အသစ်ဖန်တီးပါ", p))
        }
        body.addView(editorPane)
        outer.addView(body)
        return outer
    }

    // ==================== PHONE EDITION: SINGLE-PANE BOTTOM-NAV STUDIO ====================

    private fun buildPhoneExperience(p: NotePalette): View {
        val cur = currentNote()
        if (isPhoneEditorOpen && cur != null) {
            return buildNoteEditorView(cur, p, showBackButton = true)
        }

        val shell = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        }
        mainShell = shell

        // Top App Bar
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(p.surface)
            setPadding(dp(14), dp(10), dp(14), dp(10))
        }
        topBar.addView(TextView(this).apply {
            text = when (activeTab) {
                "tasks" -> "✅ Tasks · လုပ်ဆောင်ရန်"
                "sketch" -> "🎨 Sketch Pad · ပုံဆွဲမှတ်စု"
                "vault" -> "🗂️ Vault & Settings"
                else -> "📝 Neko Note"
            }
            textSize = 18f
            setTypeface(activeTypeface(), Typeface.BOLD)
            setTextColor(p.text)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        topBar.addView(pillBadge("🧪 Nightly", p.surfaceSoft, p.primary))
        topBar.addView(space(6))
        topBar.addView(actionChip("🎙️", p.surfaceSoft, p.text) { launchVoiceDictation() })
        topBar.addView(space(6))
        topBar.addView(actionChip("⚙️", p.surfaceSoft, p.text) { showSettingsDialog() })
        shell.addView(topBar)
        shell.addView(divider(p.border))

        // Main Content Host + FAB
        val host = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }

        val contentView: View = when (activeTab) {
            "tasks" -> buildPhoneTasksTab(p)
            "sketch" -> buildStandaloneSketchTab(p)
            "vault" -> buildPhoneVaultTab(p)
            else -> buildPhoneNotesTab(p)
        }
        host.addView(contentView)

        if (activeTab == "notes" || activeTab == "tasks") {
            val fab = TextView(this).apply {
                text = "＋"
                textSize = 24f
                setTextColor(Color.WHITE)
                gravity = Gravity.CENTER
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(p.primary)
                }
                elevation = dp(6).toFloat()
                setOnClickListener { showQuickCreateDialog() }
            }
            host.addView(fab, FrameLayout.LayoutParams(dp(58), dp(58), Gravity.BOTTOM or Gravity.END).apply {
                marginEnd = dp(18)
                bottomMargin = dp(16)
            })
        }
        shell.addView(host)

        // Material 3 Bottom Navigation Bar
        shell.addView(divider(p.border))
        val navBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setBackgroundColor(p.surface)
            setPadding(dp(6), dp(6), dp(6), dp(8))
        }
        val tabs = listOf(
            Triple("notes", "📝", "Notes"),
            Triple("tasks", "✅", "Tasks"),
            Triple("sketch", "🎨", "Sketch"),
            Triple("vault", "🗂️", "Vault")
        )
        for ((id, icon, label) in tabs) {
            val active = activeTab == id
            val btn = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                setPadding(dp(4), dp(4), dp(4), dp(4))
                setOnClickListener {
                    activeTab = id
                    renderApp()
                }
            }
            val pill = TextView(this).apply {
                text = icon
                textSize = 18f
                gravity = Gravity.CENTER
                setPadding(dp(16), dp(3), dp(16), dp(3))
                if (active) {
                    background = roundBg(p.surfaceSoft, 999)
                }
            }
            val lbl = TextView(this).apply {
                text = label
                textSize = 11f
                setTypeface(activeTypeface(), if (active) Typeface.BOLD else Typeface.NORMAL)
                setTextColor(if (active) p.primary else p.muted)
            }
            btn.addView(pill)
            btn.addView(lbl)
            navBar.addView(btn)
        }
        shell.addView(navBar)
        return shell
    }

    private fun buildPhoneNotesTab(p: NotePalette): View {
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        box.addView(buildSearchBox(p, compactForTablet = false))

        // Filter Chips Bar
        val chipScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val chipRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(dp(12), dp(2), dp(12), dp(8))
        }
        val chips = mutableListOf(
            "all" to "✨ All",
            "pinned" to "📌 Pinned",
            "checklists" to "✅ Tasks",
            "sketches" to "🎨 Sketch",
            "locked" to "🔒 Locked"
        )
        for (f in vault.allFolders()) chips.add("folder:$f" to "📁 $f")
        for ((k, label) in chips) {
            val active = activeFilter == k
            chipRow.addView(actionChip(label, if (active) p.primary else p.surface, if (active) Color.WHITE else p.text) {
                activeFilter = k
                renderApp()
            })
            chipRow.addView(space(6))
        }
        chipRow.addView(actionChip(if (vault.gridView) "☰ List" else "▦ Grid", p.surfaceSoft, p.accent) {
            vault.gridView = !vault.gridView
            renderApp()
        })
        chipScroll.addView(chipRow)
        box.addView(chipScroll)

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        val listHost = FrameLayout(this)
        activeNotesListHost = listHost
        listHost.addView(buildNotesListContainer(p, compactForTablet = false))
        scroll.addView(listHost)
        box.addView(scroll)
        return box
    }

    private fun buildPhoneTasksTab(p: NotePalette): View {
        val scroll = ScrollView(this)
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(88))
        }
        val taskNotes = vault.notes.filter { !it.isTrashed() && !it.locked && it.checklistProgress().second > 0 }
        val totalDone = taskNotes.sumOf { it.checklistProgress().first }
        val totalAll = taskNotes.sumOf { it.checklistProgress().second }

        // Progress Overview Card
        val summary = cardBox(p.surface, p.border).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(14), dp(14), dp(14))
        }
        summary.addView(TextView(this).apply {
            text = "✅ Checklist Progress · $totalDone / $totalAll Completed"
            textSize = 15f
            setTypeface(activeTypeface(), Typeface.BOLD)
            setTextColor(p.text)
        })
        val pb = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = totalAll.coerceAtLeast(1)
            progress = totalDone
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(10)).apply { topMargin = dp(8) }
        }
        summary.addView(pb)
        col.addView(summary)
        col.addView(vSpace(12))

        if (taskNotes.isEmpty()) {
            col.addView(emptyStateView("✅ No checklists yet — tap ＋ to create a checklist!", p))
        } else {
            val rx = Regex("^(\\s*[-*]\\s*\\[)([ xX])(]\\s*)(.*)$")
            for (note in taskNotes) {
                val (d, t) = note.checklistProgress()
                val card = cardBox(p.surface, p.border).apply {
                    orientation = LinearLayout.VERTICAL
                    setPadding(dp(12), dp(12), dp(12), dp(12))
                }
                val head = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setOnClickListener { openNote(note.id) }
                }
                head.addView(TextView(this).apply {
                    text = note.title
                    textSize = 15f
                    setTypeface(activeTypeface(), Typeface.BOLD)
                    setTextColor(p.text)
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                })
                head.addView(pillBadge("$d/$t", p.surfaceSoft, p.accent))
                card.addView(head)

                val lines = note.contentMarkdown.lines().toMutableList()
                lines.forEachIndexed { idx, line ->
                    val m = rx.matchEntire(line)
                    if (m != null) {
                        val checked = m.groupValues[2].equals("x", ignoreCase = true)
                        val cb = CheckBox(this).apply {
                            text = m.groupValues[4]
                            isChecked = checked
                            setTextColor(if (checked) p.muted else p.text)
                            typeface = activeTypeface()
                            setOnCheckedChangeListener { _, isNowChecked ->
                                lines[idx] = "${m.groupValues[1]}${if (isNowChecked) "x" else " "}${m.groupValues[3]}${m.groupValues[4]}"
                                note.contentMarkdown = lines.joinToString("\n")
                                note.contentHtml = ""
                                vault.upsertNote(note, saveRevision = false)
                                renderApp()
                            }
                        }
                        card.addView(cb)
                    }
                }
                col.addView(card)
                col.addView(vSpace(10))
            }
        }
        scroll.addView(col)
        return scroll
    }

    private fun buildStandaloneSketchTab(p: NotePalette): View {
        val target = currentNote()?.takeIf { !it.locked && !it.isTrashed() }
            ?: vault.createNote(title = "🎨 Sketch Note · ${shortDate()}", colorId = "lavender", tags = listOf("sketch"))
        activeNoteId = target.id
        return buildEmbeddedSketchStudio(target, p, inlineMode = false)
    }

    private fun buildPhoneVaultTab(p: NotePalette): View {
        val scroll = ScrollView(this)
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(28))
        }

        // Templates Section
        col.addView(sectionLabel("📋 SMART BILINGUAL TEMPLATES · အသင့်သုံး Template များ", p))
        for (tpl in NoteTemplates.ALL) {
            val row = cardBox(p.surface, p.border).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(12), dp(10), dp(12), dp(10))
                setOnClickListener {
                    val created = vault.createNote(
                        title = tpl.defaultTitle,
                        contentMarkdown = tpl.body,
                        folder = tpl.folder,
                        colorId = tpl.colorId,
                        checklistMode = tpl.checklistMode,
                        tags = tpl.tags
                    )
                    activeTab = "notes"
                    openNote(created.id)
                }
            }
            row.addView(TextView(this).apply { text = tpl.icon; textSize = 20f; setPadding(0, 0, dp(10), 0) })
            row.addView(TextView(this).apply {
                text = tpl.name
                textSize = 14f
                setTypeface(activeTypeface(), Typeface.BOLD)
                setTextColor(p.text)
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            })
            row.addView(TextView(this).apply { text = "Use →"; textSize = 12f; setTextColor(p.primary) })
            col.addView(row)
            col.addView(vSpace(7))
        }

        // Folders + Archive + Trash
        col.addView(sectionLabel("🗂️ FOLDERS, ARCHIVE & TRASH", p))
        val quickRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        quickRow.addView(actionChip("📦 Archive (${vault.notes.count { it.archived && !it.isTrashed() }})", p.surface, p.text) {
            activeFilter = "archive"; activeTab = "notes"; renderApp()
        })
        quickRow.addView(space(8))
        quickRow.addView(actionChip("🗑️ Trash (${vault.notes.count { it.isTrashed() }})", p.surface, p.primary) {
            activeFilter = "trash"; activeTab = "notes"; renderApp()
        })
        quickRow.addView(space(8))
        quickRow.addView(actionChip("+ Folder", p.surfaceSoft, p.accent) { showAddFolderDialog() })
        col.addView(quickRow)

        // Backup & Ecosystem Portability
        col.addView(sectionLabel("💾 BACKUP & NEKO ECOSYSTEM SYNC", p))
        val backupRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        backupRow.addView(actionChip("⬇️ Export .nekonote.json", p.primary, Color.WHITE) {
            pendingExportFormat = "vault"
            exportLauncher.launch("nekonote-backup-${shortDate()}.nekonote.json")
        })
        backupRow.addView(space(8))
        backupRow.addView(actionChip("📥 Import Backup / .md", p.accent, Color.WHITE) {
            importLauncher.launch(arrayOf("application/json", "text/*", "*/*"))
        })
        col.addView(backupRow)

        // App Themes
        col.addView(sectionLabel("🎨 APP THEME · အရောင်ရွေးချယ်ရန်", p))
        val themeScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val themeRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        for (t in NoteThemes.ALL) {
            val active = t.id == vault.themeId
            themeRow.addView(actionChip(t.name, if (active) p.primary else p.surface, if (active) Color.WHITE else p.text) {
                vault.themeId = t.id
                renderApp()
            })
            themeRow.addView(space(6))
        }
        themeScroll.addView(themeRow)
        col.addView(themeScroll)

        col.addView(vSpace(14))
        col.addView(TextView(this).apply {
            text = "🧪 Neko Note v${BuildConfig.VERSION_NAME} (Alpha Nightly Experimental)\n100% Offline · Zero Internet Permission · Apache-2.0 Open Source"
            textSize = 12f
            setTextColor(p.muted)
            typeface = activeTypeface()
        })
        scroll.addView(col)
        return scroll
    }

    // ==================== SHARED NOTES LIST / GRID ====================

    private fun buildSearchBox(p: NotePalette, compactForTablet: Boolean): View {
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(12), dp(8), dp(12), dp(6))
        }
        val et = EditText(this).apply {
            hint = "🔍 Search notes, #tags, [[links]]…"
            setText(searchQuery)
            setSelection(searchQuery.length)
            setTextColor(p.text)
            setHintTextColor(p.muted)
            textSize = 14f
            typeface = activeTypeface()
            background = roundBg(p.surface, 14, p.border)
            setPadding(dp(12), dp(8), dp(12), dp(8))
            isSingleLine = true
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
                override fun afterTextChanged(s: Editable?) {
                    val q = s?.toString() ?: ""
                    if (q != searchQuery) {
                        searchQuery = q
                        activeNotesListHost?.let { host ->
                            host.removeAllViews()
                            host.addView(buildNotesListContainer(palette(), compactForTablet))
                        }
                    }
                }
            })
        }
        wrap.addView(et)
        return wrap
    }

    private fun filteredNotes(): List<NekoNoteItem> {
        val q = searchQuery.trim().lowercase()
        return vault.notes.filter { n ->
            val passFilter = when {
                activeFilter == "trash" -> n.isTrashed()
                activeFilter == "archive" -> n.archived && !n.isTrashed()
                n.isTrashed() || n.archived -> false
                activeFilter == "pinned" -> n.pinned
                activeFilter == "checklists" -> n.checklistProgress().second > 0 || n.checklistMode
                activeFilter == "sketches" -> n.sketchFile.isNotBlank()
                activeFilter == "locked" -> n.locked
                activeFilter.startsWith("folder:") -> n.folder == activeFilter.removePrefix("folder:")
                activeFilter.startsWith("tag:") -> n.tags.contains(activeFilter.removePrefix("tag:"))
                else -> true
            }
            if (!passFilter) return@filter false
            if (q.isEmpty()) return@filter true
            val hay = if (n.locked) "${n.title} ${n.folder} ${n.tags.joinToString(" ")}".lowercase()
            else "${n.title} ${n.contentMarkdown} ${n.folder} ${n.tags.joinToString(" ")}".lowercase()
            hay.contains(q)
        }
    }

    private fun buildNotesListContainer(p: NotePalette, compactForTablet: Boolean): View {
        val list = filteredNotes()
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10), dp(4), dp(10), dp(86))
        }
        if (list.isEmpty()) {
            container.addView(emptyStateView("📝 No matching notes here\nမှတ်စု မရှိသေးပါ", p))
            return container
        }

        val useTwoCol = !compactForTablet && vault.gridView
        if (useTwoCol) {
            var i = 0
            while (i < list.size) {
                val row = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        bottomMargin = dp(8)
                    }
                }
                row.addView(buildNoteCard(list[i], p, true).apply {
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
                })
                row.addView(space(8))
                if (i + 1 < list.size) {
                    row.addView(buildNoteCard(list[i + 1], p, true).apply {
                        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
                    })
                } else {
                    row.addView(View(this).apply { layoutParams = LinearLayout.LayoutParams(0, 1, 1f) })
                }
                container.addView(row)
                i += 2
            }
        } else {
            for (item in list) {
                container.addView(buildNoteCard(item, p, false).apply {
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        bottomMargin = dp(8)
                    }
                })
            }
        }
        return container
    }

    private fun buildNoteCard(note: NekoNoteItem, p: NotePalette, gridCard: Boolean): View {
        val tint = NoteCardColors.byId(note.colorId)
        val bg = if (p.isDark) tint.darkBg else tint.lightBg
        val selected = useTabletSplitLayout() && note.id == activeNoteId
        val borderCol = if (selected) p.primary else p.border

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = roundBg(bg, 16, borderCol, if (selected) 3 else 1)
            setPadding(dp(12), dp(11), dp(12), dp(11))
            setOnClickListener {
                if (note.isTrashed()) {
                    showTrashItemDialog(note)
                } else {
                    openNote(note.id)
                }
            }
            setOnLongClickListener {
                showNoteQuickActions(note)
                true
            }
        }

        val head = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val titlePrefix = buildString {
            if (note.pinned) append("📌 ")
            if (note.locked) append("🔒 ")
        }
        head.addView(TextView(this).apply {
            text = titlePrefix + note.title
            textSize = if (gridCard) 14f else 15f
            setTypeface(activeTypeface(), Typeface.BOLD)
            setTextColor(p.text)
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        card.addView(head)

        card.addView(TextView(this).apply {
            text = note.plainText().ifEmpty { "(Empty note)" }
            textSize = 12.5f
            setTextColor(p.muted)
            typeface = activeTypeface()
            maxLines = if (gridCard) 4 else 2
            ellipsize = TextUtils.TruncateAt.END
            setPadding(0, dp(4), 0, dp(6))
        })

        val (done, total) = note.checklistProgress()
        val metaRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        metaRow.addView(TextView(this).apply {
            text = buildString {
                append("📁 ${note.folder}")
                if (total > 0) append(" · ✅ $done/$total")
                if (note.sketchFile.isNotBlank()) append(" · 🎨")
                if (note.dueDate.isNotBlank()) append(" · ⏰ ${note.dueDate}")
            }
            textSize = 11f
            setTextColor(p.muted)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        })
        card.addView(metaRow)
        return card
    }

    // ==================== LIVE RICH NOTE EDITOR ====================

    private fun buildNoteEditorView(note: NekoNoteItem, p: NotePalette, showBackButton: Boolean): View {
        val shell = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(p.surface)
        }

        // Top Editor Action Bar
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(p.surface)
            setPadding(dp(10), dp(8), dp(10), dp(8))
        }
        if (showBackButton) {
            topBar.addView(actionChip("← Back", p.surfaceSoft, p.primary) {
                saveCurrentEditor(saveRevision = true)
                isPhoneEditorOpen = false
                renderApp()
            })
            topBar.addView(space(6))
        }
        topBar.addView(TextView(this).apply {
            text = "📁 ${note.folder} · ${note.wordCount()} words"
            textSize = 12f
            setTextColor(p.muted)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            setOnClickListener { showFolderPickerDialog(note) }
        })
        topBar.addView(actionChip(if (note.pinned) "📌" else "📍", p.surfaceSoft, p.text) {
            note.pinned = !note.pinned
            vault.upsertNote(note)
            renderApp()
        })
        topBar.addView(space(4))
        topBar.addView(actionChip("🎨", p.surfaceSoft, p.accent) {
            saveCurrentEditor(saveRevision = false)
            if (useTabletSplitLayout()) {
                tabletSplitSketchOpen = !tabletSplitSketchOpen
                renderApp()
            } else {
                showFullScreenSketchDialog(note)
            }
        })
        topBar.addView(space(4))
        topBar.addView(actionChip(if (note.locked) "🔓" else "🔒", p.surfaceSoft, p.primary) {
            toggleNoteLock(note)
        })
        topBar.addView(space(4))
        topBar.addView(actionChip("⋯", p.surfaceSoft, p.text) {
            saveCurrentEditor(saveRevision = true)
            showNoteQuickActions(note)
        })
        shell.addView(topBar)
        shell.addView(divider(p.border))

        // Scrollable Editor Canvas
        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            isFillViewport = true
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(12), dp(16), dp(24))
        }

        // Color Strip + Due Date + Tags Row
        val metaScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val metaRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        for (c in NoteCardColors.ALL) {
            val dot = View(this).apply {
                layoutParams = LinearLayout.LayoutParams(dp(20), dp(20)).apply { marginEnd = dp(6) }
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(c.dot)
                    if (note.colorId == c.id) setStroke(dp(2), p.text)
                }
                setOnClickListener {
                    note.colorId = c.id
                    vault.upsertNote(note)
                    renderApp()
                }
            }
            metaRow.addView(dot)
        }
        metaRow.addView(space(6))
        metaRow.addView(actionChip(if (note.dueDate.isBlank()) "⏰ Due Date" else "⏰ ${note.dueDate}", p.surfaceSoft, p.text) {
            showDueDateDialog(note)
        })
        metaRow.addView(space(6))
        metaRow.addView(actionChip("# Tag (${note.tags.size})", p.surfaceSoft, p.accent) {
            showManageTagsDialog(note)
        })
        metaRow.addView(space(6))
        metaRow.addView(actionChip("🕰️ History (${note.revisions.size})", p.surfaceSoft, p.text) {
            showRevisionsDialog(note)
        })
        metaRow.addView(space(6))
        metaRow.addView(actionChip("🎀 Pin to Neko KB", p.surfaceSoft, p.primary) {
            saveCurrentEditor(saveRevision = false)
            val ok = vault.pinSnippetToNekoKeyboard(note)
            toast(if (ok) "🎀 Sent snippet to Neko Keyboard!" else "Install Neko Keyboard to sync snippets")
        })
        metaScroll.addView(metaRow)
        content.addView(metaScroll)
        content.addView(vSpace(8))

        // Note Title
        val titleEt = EditText(this).apply {
            setText(note.title)
            hint = "ခေါင်းစဉ် · Note Title"
            textSize = 21f
            setTypeface(activeTypeface(), Typeface.BOLD)
            setTextColor(p.text)
            setHintTextColor(p.muted)
            background = null
            setPadding(0, dp(4), 0, dp(6))
        }
        activeEditorTitle = titleEt
        content.addView(titleEt)

        // Interactive Checklist Progress Strip if checklists exist
        val (done, total) = note.checklistProgress()
        if (total > 0) {
            val pct = (done * 100) / total
            val strip = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                background = roundBg(p.surfaceSoft, 10)
                setPadding(dp(10), dp(6), dp(10), dp(6))
            }
            strip.addView(TextView(this).apply {
                text = "✅ Tasks: $done/$total ($pct%)"
                textSize = 12f
                setTypeface(activeTypeface(), Typeface.BOLD)
                setTextColor(p.accent)
            })
            strip.addView(View(this).apply { layoutParams = LinearLayout.LayoutParams(0, 1, 1f) })
            strip.addView(actionChip("+ Task", p.accent, Color.WHITE) {
                activeRichController?.insertAtCursor("\n- [ ] ")
            })
            content.addView(strip)
            content.addView(vSpace(8))
        }

        // Embedded Sketch Preview Thumbnail (if note has a sketch)
        val sketchBmp = vault.loadSketch(note.sketchFile)
        if (sketchBmp != null) {
            val skCard = cardBox(p.bg, p.border).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(8), dp(8), dp(8), dp(8))
                setOnClickListener {
                    saveCurrentEditor(saveRevision = false)
                    showFullScreenSketchDialog(note)
                }
            }
            val img = ImageView(this).apply {
                setImageBitmap(sketchBmp)
                scaleType = ImageView.ScaleType.FIT_CENTER
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(170))
            }
            skCard.addView(img)
            skCard.addView(TextView(this).apply {
                text = "🎨 Attached Sketch · Tap to draw or edit"
                textSize = 11.5f
                setTextColor(p.muted)
                gravity = Gravity.CENTER
                setPadding(0, dp(4), 0, 0)
            })
            content.addView(skCard)
            content.addView(vSpace(10))
        }

        // Live WYSIWYG Rich Body Editor
        val bodyEt = EditText(this).apply {
            hint = "စာရိုက်ပါ · Write notes, - [ ] checklists, or [[Wiki-Links]]…"
            textSize = vault.fontSizeSp
            typeface = activeTypeface()
            setTextColor(p.text)
            setHintTextColor(p.muted)
            background = null
            gravity = Gravity.TOP or Gravity.START
            minLines = 10
            setLineSpacing(dp(4).toFloat(), 1.15f)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        activeEditorBody = bodyEt
        val richCtrl = RichNoteController(bodyEt) {
            // Auto-save smoothly on edits
            saveCurrentEditor(saveRevision = false)
        }
        richCtrl.loadContent(note.contentMarkdown, note.contentHtml)
        activeRichController = richCtrl
        content.addView(bodyEt)

        // Wiki-Links & Backlinks Knowledge Graph Panel
        val outgoing = note.extractWikiLinks()
        val backlinks = vault.backlinksFor(note)
        if (outgoing.isNotEmpty() || backlinks.isNotEmpty()) {
            content.addView(vSpace(14))
            val linkBox = cardBox(p.bg, p.border).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(12), dp(10), dp(12), dp(10))
            }
            linkBox.addView(TextView(this).apply {
                text = "🔗 [[Wiki-Links]] & Backlinks"
                textSize = 13f
                setTypeface(activeTypeface(), Typeface.BOLD)
                setTextColor(p.accent)
            })
            if (outgoing.isNotEmpty()) {
                val outRow = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
                val inner = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(0, dp(6), 0, dp(2)) }
                for (targetTitle in outgoing) {
                    inner.addView(actionChip("→ [[$targetTitle]]", p.surface, p.primary) {
                        val existing = vault.notes.firstOrNull { !it.isTrashed() && it.title.equals(targetTitle, ignoreCase = true) }
                        if (existing != null) {
                            openNote(existing.id)
                        } else {
                            val created = vault.createNote(title = targetTitle, contentMarkdown = "Linked from [[${note.title}]]\n\n")
                            openNote(created.id)
                        }
                    })
                    inner.addView(space(6))
                }
                outRow.addView(inner)
                linkBox.addView(outRow)
            }
            if (backlinks.isNotEmpty()) {
                linkBox.addView(TextView(this).apply {
                    text = "Backlinks (${backlinks.size}):"
                    textSize = 11.5f
                    setTextColor(p.muted)
                    setPadding(0, dp(6), 0, dp(2))
                })
                for (bl in backlinks) {
                    linkBox.addView(TextView(this).apply {
                        text = "↩ ${bl.title}"
                        textSize = 13f
                        setTextColor(p.primary)
                        setPadding(0, dp(3), 0, dp(3))
                        setOnClickListener { openNote(bl.id) }
                    })
                }
            }
            content.addView(linkBox)
        }

        scroll.addView(content)
        shell.addView(scroll)

        // Floating Live Format Accessory Bar (Sits flush above Neko Keyboard!)
        shell.addView(divider(p.border))
        shell.addView(buildFormatToolbar(richCtrl, note, p))
        return shell
    }

    private fun buildFormatToolbar(ctrl: RichNoteController, note: NekoNoteItem, p: NotePalette): View {
        val barScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            setBackgroundColor(p.surface)
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8), dp(6), dp(8), dp(6))
        }
        val actions = listOf<Pair<String, () -> Unit>>(
            "B" to { ctrl.toggleStyle(Typeface.BOLD) },
            "I" to { ctrl.toggleStyle(Typeface.ITALIC) },
            "U" to { ctrl.toggleUnderline() },
            "S̶" to { ctrl.toggleStrikethrough() },
            "H1" to { ctrl.applyHeading(1.42f) },
            "H2" to { ctrl.applyHeading(1.22f) },
            "❝" to { ctrl.applyQuote() },
            "</>" to { ctrl.applyCode() },
            "☑ Task" to { ctrl.insertAtCursor("\n- [ ] ") },
            "[[Link]]" to { showWikiLinkInsertDialog(ctrl) },
            "🎨 Color" to { showTextColorPicker(ctrl) },
            "🖍️ Hi" to { showHighlightPicker(ctrl) },
            "🎙️" to { launchVoiceDictation() },
            "↩" to { ctrl.undo() },
            "↪" to { ctrl.redo() },
            "💾" to {
                saveCurrentEditor(saveRevision = true)
                toast("💾 Snapshot saved")
            }
        )
        for ((lbl, fn) in actions) {
            row.addView(actionChip(lbl, p.surfaceSoft, p.text, fn))
            row.addView(space(5))
        }
        barScroll.addView(row)
        return barScroll
    }

    // ==================== FREEHAND SKETCH STUDIO ====================

    private fun buildEmbeddedSketchStudio(note: NekoNoteItem, p: NotePalette, inlineMode: Boolean): View {
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(p.surface)
        }
        val canvas = SketchCanvasView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            paperColor = if (p.isDark) Color.parseColor("#182032") else Color.parseColor("#FFFDF9")
            strokeColor = if (p.isDark) Color.parseColor("#F8FAFC") else Color.parseColor("#18181B")
            loadExistingBitmap(vault.loadSketch(note.sketchFile))
        }
        activeSplitSketchView = canvas

        val toolsScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val tools = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(10), dp(6), dp(10), dp(6))
        }
        tools.addView(actionChip("🖊️ Pen", p.surfaceSoft, p.text) { canvas.toolMode = SketchCanvasView.ToolMode.PEN; toast("Pen") })
        tools.addView(space(5))
        tools.addView(actionChip("🖍️ Marker", p.surfaceSoft, p.text) { canvas.toolMode = SketchCanvasView.ToolMode.HIGHLIGHTER; toast("Highlighter") })
        tools.addView(space(5))
        tools.addView(actionChip("🧹 Eraser", p.surfaceSoft, p.text) { canvas.toolMode = SketchCanvasView.ToolMode.ERASER; toast("Eraser") })
        tools.addView(space(6))
        val inkColors = listOf("#18181B", "#DB2777", "#0F766E", "#2563EB", "#D97706", "#7C3AED", "#DC2626", "#FFFFFF")
        for (hex in inkColors) {
            val colInt = Color.parseColor(hex)
            val swatch = View(this).apply {
                layoutParams = LinearLayout.LayoutParams(dp(22), dp(22)).apply { marginEnd = dp(5) }
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(colInt)
                    setStroke(dp(1), p.border)
                }
                setOnClickListener {
                    canvas.strokeColor = colInt
                    if (canvas.toolMode == SketchCanvasView.ToolMode.ERASER) canvas.toolMode = SketchCanvasView.ToolMode.PEN
                }
            }
            tools.addView(swatch)
        }
        tools.addView(space(4))
        tools.addView(actionChip("S", p.surfaceSoft, p.text) { canvas.strokeWidthPx = 5f })
        tools.addView(space(4))
        tools.addView(actionChip("M", p.surfaceSoft, p.text) { canvas.strokeWidthPx = 10f })
        tools.addView(space(4))
        tools.addView(actionChip("L", p.surfaceSoft, p.text) { canvas.strokeWidthPx = 18f })
        tools.addView(space(6))
        tools.addView(actionChip("↩ Undo", p.surfaceSoft, p.text) { canvas.undo() })
        tools.addView(space(5))
        tools.addView(actionChip("🗑️ Clear", p.surfaceSoft, p.primary) { canvas.clearAll() })
        tools.addView(space(5))
        tools.addView(actionChip("💾 Save to Note", p.primary, Color.WHITE) {
            val savedName = vault.saveSketch(note.id, canvas.exportBitmap())
            note.sketchFile = savedName
            vault.upsertNote(note, saveRevision = false)
            toast("🎨 Sketch attached to '${note.title}'!")
            if (!inlineMode) renderApp()
        })
        toolsScroll.addView(tools)

        wrap.addView(toolsScroll)
        wrap.addView(divider(p.border))
        wrap.addView(canvas)
        return wrap
    }

    private fun showFullScreenSketchDialog(note: NekoNoteItem) {
        val p = palette()
        val view = buildEmbeddedSketchStudio(note, p, inlineMode = false)
        val dialog = AlertDialog.Builder(this)
            .setTitle("🎨 Sketch — ${note.title}")
            .setView(view)
            .setPositiveButton("Done") { d, _ ->
                activeSplitSketchView?.let { cv ->
                    if (cv.hasContent()) {
                        note.sketchFile = vault.saveSketch(note.id, cv.exportBitmap())
                        vault.upsertNote(note, saveRevision = false)
                    }
                }
                d.dismiss()
                renderApp()
            }
            .create()
        dialog.show()
        dialog.window?.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, (resources.displayMetrics.heightPixels * 0.84).toInt())
    }

    // ==================== DIALOGS & ACTIONS ====================

    private fun showQuickCreateDialog() {
        val items = arrayOf(
            "📝 Blank Note · မှတ်စုအသစ်",
            "✅ New Checklist · လုပ်ဆောင်ရန်စာရင်း",
            "🎨 New Sketch Note · ပုံဆွဲမှတ်စု",
            "🎙️ Voice-to-Note · အသံဖြင့်မှတ်မယ်",
            "📋 Choose Template · Template များမှရွေးမယ်"
        )
        AlertDialog.Builder(this)
            .setTitle("➕ Create New · အသစ်ဖန်တီးမယ်")
            .setItems(items) { _, which ->
                when (which) {
                    0 -> openNote(vault.createNote(folder = activeFolderOrGeneral()).id)
                    1 -> openNote(
                        vault.createNote(
                            title = "Checklist · ${shortDate()}",
                            contentMarkdown = "- [ ] First task\n- [ ] Second task",
                            folder = activeFolderOrGeneral(),
                            checklistMode = true,
                            tags = listOf("todo")
                        ).id
                    )
                    2 -> {
                        val n = vault.createNote(title = "🎨 Sketch · ${shortDate()}", folder = activeFolderOrGeneral(), colorId = "lavender", tags = listOf("sketch"))
                        activeNoteId = n.id
                        showFullScreenSketchDialog(n)
                    }
                    3 -> launchVoiceDictation()
                    4 -> showTemplateDialog()
                }
            }
            .show()
    }

    private fun showTemplateDialog() {
        val labels = NoteTemplates.ALL.map { "${it.icon} ${it.name}" }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("📋 Bilingual Templates")
            .setItems(labels) { _, i ->
                val tpl = NoteTemplates.ALL[i]
                val created = vault.createNote(
                    title = tpl.defaultTitle,
                    contentMarkdown = tpl.body,
                    folder = tpl.folder,
                    colorId = tpl.colorId,
                    checklistMode = tpl.checklistMode,
                    tags = tpl.tags
                )
                openNote(created.id)
            }
            .show()
    }

    private fun showNoteQuickActions(note: NekoNoteItem) {
        val items = arrayOf(
            if (note.pinned) "📍 Unpin Note" else "📌 Pin to Top",
            "📁 Move to Folder (${note.folder})",
            "⬇️ Export Markdown (.md)",
            "🌐 Export HTML (.html)",
            "🎀 Pin Snippet to Neko Keyboard",
            if (note.archived) "📤 Unarchive Note" else "📦 Archive Note",
            "🗑️ Move to Trash"
        )
        AlertDialog.Builder(this)
            .setTitle(note.title)
            .setItems(items) { _, which ->
                when (which) {
                    0 -> { note.pinned = !note.pinned; vault.upsertNote(note); renderApp() }
                    1 -> showFolderPickerDialog(note)
                    2 -> { activeNoteId = note.id; pendingExportFormat = "md"; exportLauncher.launch("${safeFile(note.title)}.md") }
                    3 -> { activeNoteId = note.id; pendingExportFormat = "html"; exportLauncher.launch("${safeFile(note.title)}.html") }
                    4 -> toast(if (vault.pinSnippetToNekoKeyboard(note)) "🎀 Pinned to Neko Keyboard!" else "Install Neko Keyboard to sync")
                    5 -> { note.archived = !note.archived; vault.upsertNote(note); isPhoneEditorOpen = false; renderApp() }
                    6 -> {
                        vault.moveToTrash(note.id)
                        isPhoneEditorOpen = false
                        activeNoteId = vault.notes.firstOrNull { !it.isTrashed() }?.id
                        toast("🗑️ Moved to Trash (recoverable)")
                        renderApp()
                    }
                }
            }
            .show()
    }

    private fun showTrashItemDialog(note: NekoNoteItem) {
        AlertDialog.Builder(this)
            .setTitle("🗑️ ${note.title}")
            .setMessage("Restore this note or permanently delete it?")
            .setPositiveButton("♻️ Restore") { _, _ ->
                vault.restoreFromTrash(note.id)
                toast("♻️ Restored '${note.title}'")
                renderApp()
            }
            .setNegativeButton("Delete Forever") { _, _ ->
                vault.deletePermanently(note.id)
                toast("Deleted permanently")
                renderApp()
            }
            .setNeutralButton("Cancel", null)
            .show()
    }

    private fun toggleNoteLock(note: NekoNoteItem) {
        if (note.locked) {
            promptUnlockNote(note, removeLockAfter = true)
            return
        }
        saveCurrentEditor(saveRevision = true)
        val input = EditText(this).apply {
            hint = "Enter 4+ char PIN / Password"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }
        AlertDialog.Builder(this)
            .setTitle("🔒 Lock Note (AES-256-GCM)")
            .setMessage("Encrypts this note locally inside your device vault.")
            .setView(input)
            .setPositiveButton("Lock") { _, _ ->
                val pin = input.text.toString()
                if (pin.length < 4) {
                    toast("PIN must be at least 4 characters")
                } else {
                    note.encryptedPayload = NoteLockCrypto.encrypt(pin, note.contentMarkdown, note.contentHtml)
                    note.contentMarkdown = ""
                    note.contentHtml = ""
                    note.locked = true
                    unlockedPins.remove(note.id)
                    vault.upsertNote(note)
                    isPhoneEditorOpen = false
                    toast("🔒 Note encrypted & locked")
                    renderApp()
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun promptUnlockNote(note: NekoNoteItem, removeLockAfter: Boolean = false) {
        val input = EditText(this).apply {
            hint = "Enter PIN / Password"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }
        AlertDialog.Builder(this)
            .setTitle("🔓 Unlock '${note.title}'")
            .setView(input)
            .setPositiveButton("Unlock") { _, _ ->
                val pin = input.text.toString()
                val dec = NoteLockCrypto.decrypt(pin, note.encryptedPayload)
                if (dec == null) {
                    toast("❌ Wrong PIN")
                } else {
                    note.contentMarkdown = dec.first
                    note.contentHtml = dec.second
                    note.locked = false
                    if (removeLockAfter) {
                        note.encryptedPayload = ""
                        unlockedPins.remove(note.id)
                        toast("🔓 Lock removed")
                    } else {
                        unlockedPins[note.id] = pin
                        toast("🔓 Unlocked")
                    }
                    vault.upsertNote(note)
                    if (!useTabletSplitLayout()) isPhoneEditorOpen = true
                    renderApp()
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun showFolderPickerDialog(note: NekoNoteItem) {
        val folders = vault.allFolders().toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("📁 Select Folder")
            .setItems(folders) { _, i ->
                note.folder = folders[i]
                vault.upsertNote(note)
                renderApp()
            }
            .setNeutralButton("+ New Folder") { _, _ -> showAddFolderDialog() }
            .show()
    }

    private fun showAddFolderDialog() {
        val et = EditText(this).apply { hint = "Folder name (e.g. Research, Work)" }
        AlertDialog.Builder(this)
            .setTitle("📁 New Folder")
            .setView(et)
            .setPositiveButton("Add") { _, _ ->
                vault.addFolder(et.text.toString())
                renderApp()
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun showManageTagsDialog(note: NekoNoteItem) {
        val et = EditText(this).apply {
            setText(note.tags.joinToString(", "))
            hint = "Comma-separated tags (e.g. study, myanmar, idea)"
        }
        AlertDialog.Builder(this)
            .setTitle("# Manage Tags")
            .setView(et)
            .setPositiveButton("Save") { _, _ ->
                note.tags = et.text.toString().split(",").map { it.trim().removePrefix("#") }.filter { it.isNotEmpty() }.distinct().toMutableList()
                vault.upsertNote(note)
                renderApp()
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun showDueDateDialog(note: NekoNoteItem) {
        val et = EditText(this).apply {
            setText(note.dueDate)
            hint = "YYYY-MM-DD (leave empty to clear)"
        }
        AlertDialog.Builder(this)
            .setTitle("⏰ Reminder / Due Date")
            .setView(et)
            .setPositiveButton("Set") { _, _ ->
                note.dueDate = et.text.toString().trim()
                vault.upsertNote(note)
                renderApp()
            }
            .setNeutralButton("Today") { _, _ ->
                note.dueDate = shortDate()
                vault.upsertNote(note)
                renderApp()
            }
            .setNegativeButton("Clear") { _, _ ->
                note.dueDate = ""
                vault.upsertNote(note)
                renderApp()
            }
            .show()
    }

    private fun showRevisionsDialog(note: NekoNoteItem) {
        if (note.revisions.isEmpty()) {
            toast("No saved snapshots yet — tap 💾 to capture a snapshot")
            return
        }
        val fmt = SimpleDateFormat("MMM dd HH:mm", Locale.US)
        val labels = note.revisions.map { "${fmt.format(Date(it.timestamp))} — ${it.plainPreview.take(45)}" }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("🕰️ Revision History (${note.revisions.size})")
            .setItems(labels) { _, i ->
                val rev = note.revisions[i]
                note.title = rev.title
                note.contentMarkdown = rev.contentMarkdown
                note.contentHtml = rev.contentHtml
                vault.upsertNote(note, saveRevision = false)
                toast("♻️ Restored snapshot")
                renderApp()
            }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun showWikiLinkInsertDialog(ctrl: RichNoteController) {
        val titles = vault.notes.filter { !it.isTrashed() }.map { it.title }.distinct().toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("🔗 Insert [[Wiki-Link]]")
            .setItems(titles) { _, i -> ctrl.insertAtCursor("[[${titles[i]}]]") }
            .setNeutralButton("Custom [[…]]") { _, _ -> ctrl.insertAtCursor("[[]]") }
            .show()
    }

    private fun showTextColorPicker(ctrl: RichNoteController) {
        val choices = listOf(
            "Default" to 0,
            "Rose Pink" to Color.parseColor("#DB2777"),
            "Emerald Teal" to Color.parseColor("#0F766E"),
            "Royal Blue" to Color.parseColor("#2563EB"),
            "Amber Gold" to Color.parseColor("#B45309"),
            "Violet" to Color.parseColor("#7C3AED"),
            "Crimson" to Color.parseColor("#DC2626")
        )
        AlertDialog.Builder(this)
            .setTitle("🎨 Text Color")
            .setItems(choices.map { it.first }.toTypedArray()) { _, i -> ctrl.applyTextColor(choices[i].second) }
            .show()
    }

    private fun showHighlightPicker(ctrl: RichNoteController) {
        val choices = listOf(
            "Clear Highlight" to 0,
            "Pastel Yellow" to Color.parseColor("#FEF08A"),
            "Pastel Pink" to Color.parseColor("#FBCFE8"),
            "Pastel Mint" to Color.parseColor("#BBF7D0"),
            "Pastel Sky" to Color.parseColor("#BAE6FD"),
            "Pastel Lavender" to Color.parseColor("#DDD6FE")
        )
        AlertDialog.Builder(this)
            .setTitle("🖍️ Highlight Color")
            .setItems(choices.map { it.first }.toTypedArray()) { _, i -> ctrl.applyHighlight(choices[i].second) }
            .show()
    }

    private fun showSettingsDialog() {
        val items = arrayOf(
            "🎨 Switch Theme (Current: ${palette().name})",
            "🔤 Font Size (${vault.fontSizeSp.toInt()}sp — Tap to cycle)",
            "🇲🇲 Pyidaungsu Myanmar Font: ${if (vault.usePyidaungsu) "ON" else "OFF"}",
            "⬇️ Export Full Vault (.nekonote.json)",
            "📥 Import Vault / Markdown Note"
        )
        AlertDialog.Builder(this)
            .setTitle("⚙️ Neko Note Settings")
            .setItems(items) { _, i ->
                when (i) {
                    0 -> {
                        val names = NoteThemes.ALL.map { it.name }.toTypedArray()
                        AlertDialog.Builder(this)
                            .setTitle("Choose Theme")
                            .setItems(names) { _, tIdx ->
                                vault.themeId = NoteThemes.ALL[tIdx].id
                                renderApp()
                            }
                            .show()
                    }
                    1 -> {
                        vault.fontSizeSp = when {
                            vault.fontSizeSp < 15f -> 16f
                            vault.fontSizeSp < 18f -> 19f
                            vault.fontSizeSp < 21f -> 22f
                            else -> 14f
                        }
                        renderApp()
                    }
                    2 -> {
                        vault.usePyidaungsu = !vault.usePyidaungsu
                        renderApp()
                    }
                    3 -> {
                        pendingExportFormat = "vault"
                        exportLauncher.launch("nekonote-backup-${shortDate()}.nekonote.json")
                    }
                    4 -> importLauncher.launch(arrayOf("application/json", "text/*", "*/*"))
                }
            }
            .show()
    }

    private fun launchVoiceDictation() {
        try {
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, "my-MM")
                putExtra(RecognizerIntent.EXTRA_PROMPT, "🎙️ Speak in Myanmar or English…")
            }
            speechLauncher.launch(intent)
        } catch (_: Exception) {
            toast("Speech recognizer not available on this device")
        }
    }

    // ==================== UI HELPERS ====================

    private fun activeFolderOrGeneral(): String =
        if (activeFilter.startsWith("folder:")) activeFilter.removePrefix("folder:") else "General"

    private fun activeTypeface(): Typeface =
        if (vault.usePyidaungsu && pyidaungsuTypeface != null) pyidaungsuTypeface!! else Typeface.DEFAULT

    private fun sidebarRow(label: String, active: Boolean, p: NotePalette, onClick: () -> Unit): View {
        return TextView(this).apply {
            text = label
            textSize = 13.5f
            setTypeface(activeTypeface(), if (active) Typeface.BOLD else Typeface.NORMAL)
            setTextColor(if (active) p.primary else p.text)
            if (active) background = roundBg(p.surfaceSoft, 10)
            setPadding(dp(10), dp(8), dp(10), dp(8))
            setOnClickListener { onClick() }
        }
    }

    private fun actionChip(label: String, bg: Int, fg: Int, onClick: () -> Unit): View {
        return TextView(this).apply {
            text = label
            textSize = 12.5f
            setTypeface(activeTypeface(), Typeface.BOLD)
            setTextColor(fg)
            background = roundBg(bg, 999)
            setPadding(dp(11), dp(6), dp(11), dp(6))
            setOnClickListener { onClick() }
        }
    }

    private fun pillBadge(label: String, bg: Int, fg: Int): View {
        return TextView(this).apply {
            text = label
            textSize = 11f
            setTypeface(activeTypeface(), Typeface.BOLD)
            setTextColor(fg)
            background = roundBg(bg, 999)
            setPadding(dp(8), dp(3), dp(8), dp(3))
        }
    }

    private fun sectionLabel(title: String, p: NotePalette): View {
        return TextView(this).apply {
            text = title
            textSize = 11f
            setTypeface(activeTypeface(), Typeface.BOLD)
            setTextColor(p.muted)
            setPadding(dp(4), dp(14), dp(4), dp(6))
        }
    }

    private fun emptyStateView(msg: String, p: NotePalette): View {
        return TextView(this).apply {
            text = msg
            textSize = 14f
            gravity = Gravity.CENTER
            setTextColor(p.muted)
            typeface = activeTypeface()
            setPadding(dp(24), dp(48), dp(24), dp(48))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
    }

    private fun cardBox(bg: Int, border: Int): LinearLayout = LinearLayout(this).apply {
        background = roundBg(bg, 14, border)
    }

    private fun roundBg(bg: Int, radiusDp: Int, strokeCol: Int = 0, strokeWidthDp: Int = 1): GradientDrawable {
        return GradientDrawable().apply {
            cornerRadius = dp(radiusDp).toFloat()
            setColor(bg)
            if (strokeCol != 0) setStroke(dp(strokeWidthDp), strokeCol)
        }
    }

    private fun divider(color: Int): View = View(this).apply {
        setBackgroundColor(color)
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1))
    }

    private fun vDivider(color: Int): View = View(this).apply {
        setBackgroundColor(color)
        layoutParams = LinearLayout.LayoutParams(dp(1), ViewGroup.LayoutParams.MATCH_PARENT)
    }

    private fun space(dpVal: Int): View = View(this).apply {
        layoutParams = LinearLayout.LayoutParams(dp(dpVal), 1)
    }

    private fun vSpace(dpVal: Int): View = View(this).apply {
        layoutParams = LinearLayout.LayoutParams(1, dp(dpVal))
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt().coerceAtLeast(1)

    private fun shortDate(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    private fun safeFile(name: String): String =
        name.replace(Regex("[^a-zA-Z0-9\\u1000-\\u109F_-]+"), "-").trim('-').ifEmpty { "nekonote" }

    private fun toast(msg: String) = Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
}
