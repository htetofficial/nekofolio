package com.nekofolio.mobile.ui

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.Editable
import android.text.Layout
import android.text.Spannable
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.TextWatcher
import android.text.style.AlignmentSpan
import android.text.style.BackgroundColorSpan
import android.text.style.ForegroundColorSpan
import android.text.style.QuoteSpan
import android.text.style.RelativeSizeSpan
import android.text.style.StrikethroughSpan
import android.text.style.StyleSpan
import android.text.style.TypefaceSpan
import android.text.style.UnderlineSpan
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.text.HtmlCompat
import com.nekofolio.mobile.model.MobileTheme

/**
 * Live WYSIWYG Rich Text Styles Controller for NekoMobile Writer v1.1.0.
 * Lets the user toggle Bold, Italic, Underline, Strike, H1–H3, Quote, Code, Alignment,
 * Font Family, 8 Text Colors & 6 Pastel Highlights RIGHT WHILE TYPING with Neko Keyboard,
 * without closing the keyboard!
 */
class RichEditorController(
    private val context: Context,
    private val editText: EditText,
    private val myanmarTypeface: Typeface,
    private val onContentChanged: () -> Unit,
    private val onRequestDictLookup: (selectedOrCurrentWord: String) -> Unit,
    private val onPinToKeyboard: (selectedOrParagraph: String) -> Unit,
    private val onDismissKeyboard: () -> Unit,
) {
    private val density get() = context.resources.displayMetrics.density
    private fun dp(v: Float): Int = (v * density).toInt()

    // Active typing style toggles (applied live as you type new characters!)
    var isBold = false
    var isItalic = false
    var isUnderline = false
    var isStrike = false
    var activeTextColor: Int? = null
    var activeHighlightColor: Int? = null
    var activeParagraphStyle: ParagraphStyle = ParagraphStyle.NORMAL
    var activeFontFamily: String = "pyidaungsu"

    var stylesDrawerExpanded = false
        private set

    private var internalChange = false
    private val undoStack = ArrayDeque<String>()
    private val redoStack = ArrayDeque<String>()
    private var lastSnapshotMs = 0L

    private var currentTheme: MobileTheme? = null
    private lateinit var rootAccessory: LinearLayout
    private lateinit var stylesDrawer: LinearLayout
    private lateinit var quickRow: LinearLayout

    enum class ParagraphStyle(val label: String, val scale: Float) {
        NORMAL("Normal", 1.0f),
        H1("H1", 1.55f),
        H2("H2", 1.32f),
        H3("H3", 1.16f),
        QUOTE("Quote", 1.02f),
        CODE("Code", 0.94f),
    }

    private val textColors = listOf(
        Pair("Default", null),
        Pair("Rose", Color.parseColor("#DB2777")),
        Pair("Crimson", Color.parseColor("#DC2626")),
        Pair("Amber", Color.parseColor("#D97706")),
        Pair("Emerald", Color.parseColor("#059669")),
        Pair("Sky", Color.parseColor("#0284C7")),
        Pair("Violet", Color.parseColor("#7C3AED")),
        Pair("Slate", Color.parseColor("#64748B")),
    )

    private val highlightColors = listOf(
        Pair("None", null),
        Pair("Butter", Color.parseColor("#FEF08A")),
        Pair("Sakura", Color.parseColor("#FBCFE8")),
        Pair("Mint", Color.parseColor("#BBF7D0")),
        Pair("Sky", Color.parseColor("#BAE6FD")),
        Pair("Lilac", Color.parseColor("#DDD6FE")),
    )

    init {
        attachLiveTypingWatcher()
    }

    fun loadDocument(plainBody: String, htmlBody: String) {
        internalChange = true
        undoStack.clear()
        redoStack.clear()
        val spanned: CharSequence = if (htmlBody.isNotBlank()) {
            trimTrailingNewlines(HtmlCompat.fromHtml(htmlBody, HtmlCompat.FROM_HTML_MODE_COMPACT))
        } else {
            plainBody
        }
        editText.setText(SpannableStringBuilder(spanned))
        undoStack.addLast(toHtml())
        internalChange = false
    }

    private fun trimTrailingNewlines(cs: CharSequence): CharSequence {
        var end = cs.length
        while (end > 0 && cs[end - 1] == '\n') end--
        return cs.subSequence(0, end)
    }

    fun toHtml(): String {
        val text = editText.text ?: return ""
        return HtmlCompat.toHtml(text, HtmlCompat.TO_HTML_PARAGRAPH_LINES_CONSECUTIVE)
    }

    fun toPlainText(): String = editText.text?.toString().orEmpty()

    fun toMarkdown(title: String): String {
        val sb = StringBuilder()
        if (title.isNotBlank()) sb.append("# ").append(title.trim()).append("\n\n")
        val sp = editText.text ?: return sb.toString()
        val raw = sp.toString()
        var lineStart = 0
        while (lineStart <= raw.length) {
            val nl = raw.indexOf('\n', lineStart)
            val lineEnd = if (nl == -1) raw.length else nl
            val lineText = raw.substring(lineStart, lineEnd)
            val sizes = sp.getSpans(lineStart, lineEnd.coerceAtLeast(lineStart), RelativeSizeSpan::class.java)
            val quotes = sp.getSpans(lineStart, lineEnd.coerceAtLeast(lineStart), QuoteSpan::class.java)
            val maxScale = sizes.maxOfOrNull { it.sizeChange } ?: 1f
            val prefix = when {
                quotes.isNotEmpty() -> "> "
                maxScale >= 1.45f -> "# "
                maxScale >= 1.25f -> "## "
                maxScale >= 1.12f -> "### "
                else -> ""
            }
            sb.append(prefix).append(lineText).append('\n')
            if (nl == -1) break
            lineStart = nl + 1
        }
        return sb.toString().trimEnd() + "\n"
    }

    private fun pushUndoSnapshot(force: Boolean = false) {
        val now = System.currentTimeMillis()
        if (!force && now - lastSnapshotMs < 900L) return
        lastSnapshotMs = now
        val snap = toHtml()
        if (undoStack.lastOrNull() != snap) {
            undoStack.addLast(snap)
            while (undoStack.size > 40) undoStack.removeFirst()
            redoStack.clear()
        }
    }

    fun undo(): Boolean {
        if (undoStack.size <= 1) return false
        val current = undoStack.removeLast()
        redoStack.addLast(current)
        val prev = undoStack.last()
        restoreHtmlSnapshot(prev)
        return true
    }

    fun redo(): Boolean {
        if (redoStack.isEmpty()) return false
        val next = redoStack.removeLast()
        undoStack.addLast(next)
        restoreHtmlSnapshot(next)
        return true
    }

    private fun restoreHtmlSnapshot(html: String) {
        internalChange = true
        val spanned = trimTrailingNewlines(HtmlCompat.fromHtml(html, HtmlCompat.FROM_HTML_MODE_COMPACT))
        editText.setText(SpannableStringBuilder(spanned))
        editText.setSelection(editText.text?.length ?: 0)
        internalChange = false
        onContentChanged()
    }

    private fun attachLiveTypingWatcher() {
        var addedStart = 0
        var addedCount = 0

        editText.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {
                if (!internalChange) pushUndoSnapshot(false)
            }

            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                addedStart = start
                addedCount = count
            }

            override fun afterTextChanged(s: Editable?) {
                if (internalChange || s == null) return
                if (addedCount > 0 && addedStart >= 0 && addedStart + addedCount <= s.length) {
                    internalChange = true
                    val end = addedStart + addedCount
                    val typed = s.subSequence(addedStart, end).toString()
                    // Reset heading style after pressing Enter
                    if (typed.contains('\n') && activeParagraphStyle != ParagraphStyle.NORMAL) {
                        activeParagraphStyle = ParagraphStyle.NORMAL
                        refreshToolbarUI()
                    } else {
                        applyActiveTypingSpans(s, addedStart, end)
                    }
                    internalChange = false
                }
                onContentChanged()
            }
        })
    }

    private fun applyActiveTypingSpans(s: Editable, start: Int, end: Int) {
        if (start >= end) return
        val flags = Spannable.SPAN_EXCLUSIVE_EXCLUSIVE
        if (isBold && isItalic) {
            s.setSpan(StyleSpan(Typeface.BOLD_ITALIC), start, end, flags)
        } else if (isBold) {
            s.setSpan(StyleSpan(Typeface.BOLD), start, end, flags)
        } else if (isItalic) {
            s.setSpan(StyleSpan(Typeface.ITALIC), start, end, flags)
        }
        if (isUnderline) s.setSpan(UnderlineSpan(), start, end, flags)
        if (isStrike) s.setSpan(StrikethroughSpan(), start, end, flags)
        activeTextColor?.let { s.setSpan(ForegroundColorSpan(it), start, end, flags) }
        activeHighlightColor?.let { s.setSpan(BackgroundColorSpan(it), start, end, flags) }
        if (activeParagraphStyle != ParagraphStyle.NORMAL) {
            applyParagraphStyleToRange(s, start, end, activeParagraphStyle)
        }
    }

    private fun toggleInlineStyle(kind: String) {
        pushUndoSnapshot(true)
        val ed = editText.text ?: return
        val start = minOf(editText.selectionStart.coerceAtLeast(0), editText.selectionEnd.coerceAtLeast(0))
        val end = maxOf(editText.selectionStart.coerceAtLeast(0), editText.selectionEnd.coerceAtLeast(0))

        when (kind) {
            "bold" -> {
                isBold = !isBold
                if (end > start) {
                    if (isBold) ed.setSpan(StyleSpan(Typeface.BOLD), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
                    else ed.getSpans(start, end, StyleSpan::class.java).filter { it.style == Typeface.BOLD || it.style == Typeface.BOLD_ITALIC }.forEach { ed.removeSpan(it) }
                }
            }
            "italic" -> {
                isItalic = !isItalic
                if (end > start) {
                    if (isItalic) ed.setSpan(StyleSpan(Typeface.ITALIC), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
                    else ed.getSpans(start, end, StyleSpan::class.java).filter { it.style == Typeface.ITALIC || it.style == Typeface.BOLD_ITALIC }.forEach { ed.removeSpan(it) }
                }
            }
            "underline" -> {
                isUnderline = !isUnderline
                if (end > start) {
                    if (isUnderline) ed.setSpan(UnderlineSpan(), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
                    else ed.getSpans(start, end, UnderlineSpan::class.java).forEach { ed.removeSpan(it) }
                }
            }
            "strike" -> {
                isStrike = !isStrike
                if (end > start) {
                    if (isStrike) ed.setSpan(StrikethroughSpan(), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
                    else ed.getSpans(start, end, StrikethroughSpan::class.java).forEach { ed.removeSpan(it) }
                }
            }
        }
        onContentChanged()
        refreshToolbarUI()
    }

    private fun applyColor(colorInt: Int?) {
        pushUndoSnapshot(true)
        activeTextColor = colorInt
        val ed = editText.text ?: return
        val start = minOf(editText.selectionStart.coerceAtLeast(0), editText.selectionEnd.coerceAtLeast(0))
        val end = maxOf(editText.selectionStart.coerceAtLeast(0), editText.selectionEnd.coerceAtLeast(0))
        if (end > start) {
            ed.getSpans(start, end, ForegroundColorSpan::class.java).forEach { ed.removeSpan(it) }
            if (colorInt != null) {
                ed.setSpan(ForegroundColorSpan(colorInt), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
            onContentChanged()
        }
        refreshToolbarUI()
    }

    private fun applyHighlight(colorInt: Int?) {
        pushUndoSnapshot(true)
        activeHighlightColor = colorInt
        val ed = editText.text ?: return
        val start = minOf(editText.selectionStart.coerceAtLeast(0), editText.selectionEnd.coerceAtLeast(0))
        val end = maxOf(editText.selectionStart.coerceAtLeast(0), editText.selectionEnd.coerceAtLeast(0))
        if (end > start) {
            ed.getSpans(start, end, BackgroundColorSpan::class.java).forEach { ed.removeSpan(it) }
            if (colorInt != null) {
                ed.setSpan(BackgroundColorSpan(colorInt), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
            onContentChanged()
        }
        refreshToolbarUI()
    }

    private fun currentParagraphBounds(): Pair<Int, Int> {
        val raw = editText.text?.toString().orEmpty()
        val cursor = editText.selectionStart.coerceIn(0, raw.length)
        val pStart = raw.lastIndexOf('\n', (cursor - 1).coerceAtLeast(0)).let { if (it < 0) 0 else it + 1 }
        val pEnd = raw.indexOf('\n', cursor).let { if (it < 0) raw.length else it }
        return pStart to pEnd
    }

    private fun setParagraphStyle(style: ParagraphStyle) {
        pushUndoSnapshot(true)
        activeParagraphStyle = style
        val ed = editText.text ?: return
        val (pStart, pEnd) = currentParagraphBounds()
        if (pEnd > pStart) {
            ed.getSpans(pStart, pEnd, RelativeSizeSpan::class.java).forEach { ed.removeSpan(it) }
            ed.getSpans(pStart, pEnd, QuoteSpan::class.java).forEach { ed.removeSpan(it) }
            ed.getSpans(pStart, pEnd, TypefaceSpan::class.java).forEach { ed.removeSpan(it) }
            if (style == ParagraphStyle.NORMAL) {
                ed.getSpans(pStart, pEnd, StyleSpan::class.java).filter { it.style == Typeface.BOLD }.forEach { ed.removeSpan(it) }
            } else {
                applyParagraphStyleToRange(ed, pStart, pEnd, style)
            }
            onContentChanged()
        }
        refreshToolbarUI()
    }

    private fun applyParagraphStyleToRange(ed: Editable, start: Int, end: Int, style: ParagraphStyle) {
        val flags = Spannable.SPAN_EXCLUSIVE_EXCLUSIVE
        when (style) {
            ParagraphStyle.NORMAL -> Unit
            ParagraphStyle.H1, ParagraphStyle.H2, ParagraphStyle.H3 -> {
                ed.setSpan(RelativeSizeSpan(style.scale), start, end, flags)
                ed.setSpan(StyleSpan(Typeface.BOLD), start, end, flags)
            }
            ParagraphStyle.QUOTE -> {
                val accent = currentTheme?.accent ?: Color.parseColor("#EC4899")
                ed.setSpan(QuoteSpan(accent), start, end, flags)
                ed.setSpan(StyleSpan(Typeface.ITALIC), start, end, flags)
            }
            ParagraphStyle.CODE -> {
                ed.setSpan(TypefaceSpan("monospace"), start, end, flags)
                ed.setSpan(BackgroundColorSpan(Color.parseColor("#22888888")), start, end, flags)
            }
        }
    }

    private fun setParagraphAlignment(align: Layout.Alignment) {
        pushUndoSnapshot(true)
        val ed = editText.text ?: return
        val (pStart, pEnd) = currentParagraphBounds()
        val end = pEnd.coerceAtLeast(pStart)
        if (end > pStart) {
            ed.getSpans(pStart, end, AlignmentSpan::class.java).forEach { ed.removeSpan(it) }
            ed.setSpan(AlignmentSpan.Standard(align), pStart, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            onContentChanged()
        }
    }

    fun applyFontFamily(family: String) {
        activeFontFamily = family
        editText.typeface = when (family) {
            "serif" -> Typeface.SERIF
            "sans" -> Typeface.SANS_SERIF
            "mono" -> Typeface.MONOSPACE
            else -> myanmarTypeface
        }
        refreshToolbarUI()
    }

    private fun insertLinePrefix(prefix: String) {
        pushUndoSnapshot(true)
        val ed = editText.text ?: return
        val (pStart, _) = currentParagraphBounds()
        internalChange = true
        ed.insert(pStart, prefix)
        editText.setSelection((pStart + prefix.length).coerceAtMost(ed.length))
        internalChange = false
        onContentChanged()
    }

    fun currentSelectedOrWord(): String {
        val raw = editText.text?.toString().orEmpty()
        if (raw.isEmpty()) return ""
        val s = minOf(editText.selectionStart.coerceIn(0, raw.length), editText.selectionEnd.coerceIn(0, raw.length))
        val e = maxOf(editText.selectionStart.coerceIn(0, raw.length), editText.selectionEnd.coerceIn(0, raw.length))
        if (e > s) return raw.substring(s, e).trim()
        var l = s
        while (l > 0 && !raw[l - 1].isWhitespace() && raw[l - 1] !in ",.;:!?()\"'") l--
        var r = e
        while (r < raw.length && !raw[r].isWhitespace() && raw[r] !in ",.;:!?()\"'") r++
        return raw.substring(l, r).trim()
    }

    fun currentSelectedOrParagraph(): String {
        val raw = editText.text?.toString().orEmpty()
        if (raw.isEmpty()) return ""
        val s = minOf(editText.selectionStart.coerceIn(0, raw.length), editText.selectionEnd.coerceIn(0, raw.length))
        val e = maxOf(editText.selectionStart.coerceIn(0, raw.length), editText.selectionEnd.coerceIn(0, raw.length))
        if (e > s) return raw.substring(s, e).trim()
        val (pS, pE) = currentParagraphBounds()
        return raw.substring(pS, pE).trim().ifBlank { raw.take(180) }
    }

    fun collapseStylesDrawer(): Boolean {
        if (!stylesDrawerExpanded) return false
        stylesDrawerExpanded = false
        refreshToolbarUI()
        return true
    }

    // ==================== FLOATING KEYBOARD ACCESSORY BAR ====================

    fun buildAccessoryBar(theme: MobileTheme): View {
        currentTheme = theme
        rootAccessory = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            background = GradientDrawable().apply {
                setColor(theme.surface)
                setStroke(dp(1f), theme.border)
            }
            elevation = dp(6f).toFloat()
        }

        // Expandable inline Styles Sheet (opens ABOVE the quick row while keyboard stays open!)
        stylesDrawer = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12f), dp(10f), dp(12f), dp(8f))
            visibility = View.GONE
            background = GradientDrawable().apply { setColor(theme.surfaceSoft) }
        }
        rootAccessory.addView(stylesDrawer)

        val quickScroll = HorizontalScrollView(context).apply {
            isHorizontalScrollBarEnabled = false
            setPadding(dp(8f), dp(6f), dp(8f), dp(6f))
        }
        quickRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        quickScroll.addView(quickRow)
        rootAccessory.addView(quickScroll)

        refreshToolbarUI()
        return rootAccessory
    }

    fun refreshToolbarUI() {
        val t = currentTheme ?: return
        if (!::quickRow.isInitialized) return
        quickRow.removeAllViews()

        // 1. Expandable Styles Sheet button
        quickRow.addView(
            styleChip(
                label = if (stylesDrawerExpanded) "Aa Styles ▲" else "Aa ${activeParagraphStyle.label} ▾",
                active = stylesDrawerExpanded || activeParagraphStyle != ParagraphStyle.NORMAL,
                theme = t,
            ) {
                stylesDrawerExpanded = !stylesDrawerExpanded
                refreshToolbarUI()
            }
        )

        // 2. Live Bold / Italic / Underline / Strike toggles
        quickRow.addView(styleChip("B", isBold, t, bold = true) { toggleInlineStyle("bold") })
        quickRow.addView(styleChip("I", isItalic, t, italic = true) { toggleInlineStyle("italic") })
        quickRow.addView(styleChip("U", isUnderline, t) { toggleInlineStyle("underline") })
        quickRow.addView(styleChip("S̶", isStrike, t) { toggleInlineStyle("strike") })

        // 3. Quick Highlight & Color cycle/toggle
        quickRow.addView(
            styleChip("🖍️", activeHighlightColor != null, t) {
                if (activeHighlightColor == null) applyHighlight(highlightColors[1].second)
                else {
                    val idx = highlightColors.indexOfFirst { it.second == activeHighlightColor }
                    val next = highlightColors[(idx + 1) % highlightColors.size].second
                    applyHighlight(next)
                }
            }
        )
        quickRow.addView(
            styleChip("🎨", activeTextColor != null, t) {
                stylesDrawerExpanded = true
                refreshToolbarUI()
            }
        )

        // 4. Lists & Quote
        quickRow.addView(styleChip("•", false, t) { insertLinePrefix("• ") })
        quickRow.addView(styleChip("☐", false, t) { insertLinePrefix("☐ ") })
        quickRow.addView(styleChip("❝", activeParagraphStyle == ParagraphStyle.QUOTE, t) {
            setParagraphStyle(if (activeParagraphStyle == ParagraphStyle.QUOTE) ParagraphStyle.NORMAL else ParagraphStyle.QUOTE)
        })

        // 5. Undo / Redo
        quickRow.addView(styleChip("↩", false, t) { undo() })
        quickRow.addView(styleChip("↪", false, t) { redo() })

        // 6. Instant Dictionary Lookup & Pin to Neko Keyboard
        quickRow.addView(styleChip("📖 Dict", false, t) { onRequestDictLookup(currentSelectedOrWord()) })
        quickRow.addView(styleChip("🎀 KB", false, t) { onPinToKeyboard(currentSelectedOrParagraph()) })
        quickRow.addView(styleChip("⌄", false, t) {
            stylesDrawerExpanded = false
            onDismissKeyboard()
        })

        // Populate Styles Drawer when expanded
        stylesDrawer.visibility = if (stylesDrawerExpanded) View.VISIBLE else View.GONE
        if (stylesDrawerExpanded) {
            stylesDrawer.removeAllViews()

            // Row A: Paragraph Text Styles
            stylesDrawer.addView(drawerLabel("Text Styles · စာပိုဒ်ပုံစံ", t))
            val paraScroll = HorizontalScrollView(context).apply { isHorizontalScrollBarEnabled = false }
            val paraRow = LinearLayout(context).apply { orientation = LinearLayout.HORIZONTAL }
            ParagraphStyle.entries.forEach { st ->
                paraRow.addView(styleChip(st.label, activeParagraphStyle == st, t, bold = st != ParagraphStyle.NORMAL) {
                    setParagraphStyle(st)
                })
            }
            paraScroll.addView(paraRow)
            stylesDrawer.addView(paraScroll)

            // Row B: Alignment + Font Family
            stylesDrawer.addView(drawerLabel("Font & Alignment · ဖောင့်နှင့် ညှိခြင်း", t))
            val fontScroll = HorizontalScrollView(context).apply { isHorizontalScrollBarEnabled = false }
            val fontRow = LinearLayout(context).apply { orientation = LinearLayout.HORIZONTAL }
            listOf("pyidaungsu" to "Pyidaungsu", "serif" to "Serif", "sans" to "Sans", "mono" to "Mono").forEach { (id, lbl) ->
                fontRow.addView(styleChip(lbl, activeFontFamily == id, t) { applyFontFamily(id) })
            }
            fontRow.addView(styleChip("⬅", false, t) { setParagraphAlignment(Layout.Alignment.ALIGN_NORMAL) })
            fontRow.addView(styleChip("⬌", false, t) { setParagraphAlignment(Layout.Alignment.ALIGN_CENTER) })
            fontRow.addView(styleChip("➡", false, t) { setParagraphAlignment(Layout.Alignment.ALIGN_OPPOSITE) })
            fontScroll.addView(fontRow)
            stylesDrawer.addView(fontScroll)

            // Row C: Text Colors + Highlights
            stylesDrawer.addView(drawerLabel("Text Color & Highlight · စာအရောင်နှင့် မီးမောင်းထိုး", t))
            val colorScroll = HorizontalScrollView(context).apply { isHorizontalScrollBarEnabled = false }
            val colorRow = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            textColors.forEach { (name, col) ->
                val selected = activeTextColor == col
                colorRow.addView(colorDot(col ?: t.text, if (col == null) "A" else "", selected, t) {
                    applyColor(col)
                })
            }
            colorRow.addView(TextView(context).apply {
                text = " | "
                setTextColor(t.muted)
                setPadding(dp(4f), 0, dp(4f), 0)
            })
            highlightColors.forEach { (_, col) ->
                val selected = activeHighlightColor == col
                colorRow.addView(colorDot(col ?: t.surface, if (col == null) "✕" else "🖍", selected, t, isHighlight = true) {
                    applyHighlight(col)
                })
            }
            colorScroll.addView(colorRow)
            stylesDrawer.addView(colorScroll)
        }
    }

    private fun drawerLabel(text: String, t: MobileTheme): TextView = TextView(context).apply {
        this.text = text
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
        setTextColor(t.muted)
        typeface = myanmarTypeface
        setPadding(dp(2f), dp(4f), 0, dp(3f))
    }

    private fun styleChip(
        label: String,
        active: Boolean,
        theme: MobileTheme,
        bold: Boolean = false,
        italic: Boolean = false,
        onClick: () -> Unit,
    ): TextView = TextView(context).apply {
        text = label
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        setTextColor(if (active) theme.accentText else theme.text)
        typeface = when {
            bold && italic -> Typeface.create(myanmarTypeface, Typeface.BOLD_ITALIC)
            bold -> Typeface.create(myanmarTypeface, Typeface.BOLD)
            italic -> Typeface.create(myanmarTypeface, Typeface.ITALIC)
            else -> myanmarTypeface
        }
        setPadding(dp(11f), dp(6f), dp(11f), dp(6f))
        background = GradientDrawable().apply {
            cornerRadius = dp(99f).toFloat()
            setColor(if (active) theme.accent else theme.surface)
            setStroke(dp(1f), if (active) theme.accent else theme.border)
        }
        layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
        ).apply { marginEnd = dp(6f) }
        setOnClickListener { onClick() }
    }

    private fun colorDot(
        fillColor: Int,
        symbol: String,
        selected: Boolean,
        theme: MobileTheme,
        isHighlight: Boolean = false,
        onClick: () -> Unit,
    ): TextView = TextView(context).apply {
        text = symbol
        gravity = Gravity.CENTER
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
        setTextColor(if (isHighlight) Color.parseColor("#333333") else Color.WHITE)
        background = GradientDrawable().apply {
            cornerRadius = if (isHighlight) dp(8f).toFloat() else dp(99f).toFloat()
            setColor(fillColor)
            setStroke(dp(if (selected) 2.5f else 1f), if (selected) theme.accent else theme.border)
        }
        layoutParams = LinearLayout.LayoutParams(dp(28f), dp(28f)).apply { marginEnd = dp(6f) }
        setOnClickListener { onClick() }
    }
}
