package com.nekofolio.note.ui

import android.graphics.Color
import android.graphics.Typeface
import android.text.Editable
import android.text.Spannable
import android.text.Spanned
import android.text.TextWatcher
import android.text.style.BackgroundColorSpan
import android.text.style.ForegroundColorSpan
import android.text.style.QuoteSpan
import android.text.style.RelativeSizeSpan
import android.text.style.StrikethroughSpan
import android.text.style.StyleSpan
import android.text.style.TypefaceSpan
import android.text.style.UnderlineSpan
import android.widget.EditText
import androidx.core.text.HtmlCompat

class RichNoteController(
    private val editText: EditText,
    private val onDirty: () -> Unit
) {
    private val undoStack = ArrayDeque<String>()
    private val redoStack = ArrayDeque<String>()
    private var suppressWatch = false
    private var lastSnapshot = ""

    init {
        editText.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) {
                if (suppressWatch) return
                val html = exportHtml()
                if (html != lastSnapshot) {
                    if (lastSnapshot.isNotEmpty()) {
                        undoStack.addLast(lastSnapshot)
                        while (undoStack.size > 40) undoStack.removeFirst()
                    }
                    redoStack.clear()
                    lastSnapshot = html
                }
                onDirty()
            }
        })
    }

    fun loadContent(markdown: String, html: String) {
        suppressWatch = true
        try {
            undoStack.clear()
            redoStack.clear()
            if (html.isNotBlank()) {
                val spanned = HtmlCompat.fromHtml(html, HtmlCompat.FROM_HTML_MODE_COMPACT)
                editText.setText(spanned.trimEnd('\n'))
            } else {
                editText.setText(markdown)
            }
            lastSnapshot = exportHtml()
        } finally {
            suppressWatch = false
        }
    }

    fun exportHtml(): String {
        val text = editText.text ?: return ""
        return HtmlCompat.toHtml(text, HtmlCompat.TO_HTML_PARAGRAPH_LINES_CONSECUTIVE).trim()
    }

    fun exportPlainMarkdown(): String = editText.text?.toString() ?: ""

    fun undo(): Boolean {
        if (undoStack.isEmpty()) return false
        val prev = undoStack.removeLast()
        redoStack.addLast(lastSnapshot)
        suppressWatch = true
        try {
            editText.setText(HtmlCompat.fromHtml(prev, HtmlCompat.FROM_HTML_MODE_COMPACT).trimEnd('\n'))
            editText.setSelection(editText.text?.length ?: 0)
            lastSnapshot = prev
        } finally {
            suppressWatch = false
        }
        onDirty()
        return true
    }

    fun redo(): Boolean {
        if (redoStack.isEmpty()) return false
        val next = redoStack.removeLast()
        undoStack.addLast(lastSnapshot)
        suppressWatch = true
        try {
            editText.setText(HtmlCompat.fromHtml(next, HtmlCompat.FROM_HTML_MODE_COMPACT).trimEnd('\n'))
            editText.setSelection(editText.text?.length ?: 0)
            lastSnapshot = next
        } finally {
            suppressWatch = false
        }
        onDirty()
        return true
    }

    private fun selectionRange(): Pair<Int, Int> {
        val ed = editText.text ?: return 0 to 0
        val start = editText.selectionStart.coerceIn(0, ed.length)
        val end = editText.selectionEnd.coerceIn(0, ed.length)
        val a = minOf(start, end)
        val b = maxOf(start, end)
        if (a < b) return a to b
        // Expand to current line if collapsed cursor
        val str = ed.toString()
        val lineStart = str.lastIndexOf('\n', (a - 1).coerceAtLeast(0)).let { if (it < 0) 0 else it + 1 }
        val lineEnd = str.indexOf('\n', a).let { if (it < 0) str.length else it }
        return lineStart to lineEnd
    }

    fun toggleStyle(style: Int) {
        val ed = editText.text ?: return
        val (a, b) = selectionRange()
        if (a >= b) return
        val existing = ed.getSpans(a, b, StyleSpan::class.java).filter { it.style == style }
        if (existing.isNotEmpty()) {
            existing.forEach { ed.removeSpan(it) }
        } else {
            ed.setSpan(StyleSpan(style), a, b, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
        onDirty()
    }

    fun toggleUnderline() {
        val ed = editText.text ?: return
        val (a, b) = selectionRange()
        if (a >= b) return
        val existing = ed.getSpans(a, b, UnderlineSpan::class.java)
        if (existing.isNotEmpty()) existing.forEach { ed.removeSpan(it) }
        else ed.setSpan(UnderlineSpan(), a, b, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
        onDirty()
    }

    fun toggleStrikethrough() {
        val ed = editText.text ?: return
        val (a, b) = selectionRange()
        if (a >= b) return
        val existing = ed.getSpans(a, b, StrikethroughSpan::class.java)
        if (existing.isNotEmpty()) existing.forEach { ed.removeSpan(it) }
        else ed.setSpan(StrikethroughSpan(), a, b, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
        onDirty()
    }

    fun applyHeading(scale: Float) {
        val ed = editText.text ?: return
        val (a, b) = selectionRange()
        if (a >= b) return
        ed.getSpans(a, b, RelativeSizeSpan::class.java).forEach { ed.removeSpan(it) }
        if (scale > 1.01f) {
            ed.setSpan(RelativeSizeSpan(scale), a, b, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
            ed.setSpan(StyleSpan(Typeface.BOLD), a, b, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
        onDirty()
    }

    fun applyQuote() {
        val ed = editText.text ?: return
        val (a, b) = selectionRange()
        if (a >= b) return
        val existing = ed.getSpans(a, b, QuoteSpan::class.java)
        if (existing.isNotEmpty()) existing.forEach { ed.removeSpan(it) }
        else ed.setSpan(QuoteSpan(Color.parseColor("#EC4899")), a, b, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        onDirty()
    }

    fun applyCode() {
        val ed = editText.text ?: return
        val (a, b) = selectionRange()
        if (a >= b) return
        val existing = ed.getSpans(a, b, TypefaceSpan::class.java)
        if (existing.isNotEmpty()) {
            existing.forEach { ed.removeSpan(it) }
            ed.getSpans(a, b, BackgroundColorSpan::class.java).forEach { ed.removeSpan(it) }
        } else {
            ed.setSpan(TypefaceSpan("monospace"), a, b, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
            ed.setSpan(BackgroundColorSpan(Color.parseColor("#2294A3B8")), a, b, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
        onDirty()
    }

    fun applyTextColor(colorInt: Int) {
        val ed = editText.text ?: return
        val (a, b) = selectionRange()
        if (a >= b) return
        ed.getSpans(a, b, ForegroundColorSpan::class.java).forEach { ed.removeSpan(it) }
        if (colorInt != 0) ed.setSpan(ForegroundColorSpan(colorInt), a, b, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
        onDirty()
    }

    fun applyHighlight(colorInt: Int) {
        val ed = editText.text ?: return
        val (a, b) = selectionRange()
        if (a >= b) return
        ed.getSpans(a, b, BackgroundColorSpan::class.java).forEach { ed.removeSpan(it) }
        if (colorInt != 0) ed.setSpan(BackgroundColorSpan(colorInt), a, b, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
        onDirty()
    }

    fun insertAtCursor(snippet: String) {
        val ed = editText.text ?: return
        val pos = editText.selectionStart.coerceIn(0, ed.length)
        ed.insert(pos, snippet)
        editText.setSelection((pos + snippet.length).coerceIn(0, ed.length))
        onDirty()
    }
}
