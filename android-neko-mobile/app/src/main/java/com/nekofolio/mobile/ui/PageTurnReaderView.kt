package com.nekofolio.mobile.ui

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.view.MotionEvent
import android.view.View
import android.view.animation.DecelerateInterpolator
import com.nekofolio.mobile.model.ReaderThemeStyle
import com.nekofolio.mobile.model.ReaderThemes
import kotlin.math.abs

/**
 * Realistic Page-Turning E-Book Reader View ("စာရွက်လှန်ဖတ်ရသလို") for NekoMobile v1.1.0!
 * - Dynamically paginates any chapter using Android StaticLayout (zero cut-off lines!)
 * - Supports interactive finger drag page-peel with curved spine shadow & smooth animation
 * - Supports Tap Right Edge (Next Page), Tap Left Edge (Prev Page), Tap Center (Toggle Controls)
 * - Auto-bridges across chapters seamlessly!
 */
class PageTurnReaderView(context: Context) : View(context) {

    interface Listener {
        fun onPageChanged(pageIndex: Int, totalPages: Int)
        fun onRequestNextChapter()
        fun onRequestPrevChapter()
        fun onCenterTap()
    }

    var listener: Listener? = null
    var tapEdgesToTurn: Boolean = true

    private val density get() = resources.displayMetrics.density
    private fun dp(v: Float): Float = v * density
    private fun sp(v: Float): Float = v * resources.displayMetrics.scaledDensity

    private var chapterTitle: String = ""
    private var chapterBody: String = ""
    private var readerTheme: ReaderThemeStyle = ReaderThemes.ALL.first()
    private var fontSizeSp: Float = 18f
    private var lineSpacingMult: Float = 1.55f
    private var marginDp: Int = 22
    private var textTypeface: Typeface = Typeface.DEFAULT
    private var isCurrentPageBookmarked: Boolean = false

    private val pages = mutableListOf<String>()
    private var currentPage: Int = 0
    private var pendingTargetPage: Int = 0
    private var jumpToLastPageOnLoad: Boolean = false

    // Interactive page-turn animation state
    private var isDragging = false
    private var dragDirection = 0 // +1 = turning forward (dragging left), -1 = turning back (dragging right)
    private var dragProgress = 0f // 0f..1f
    private var touchDownX = 0f
    private var touchDownY = 0f
    private var touchMoved = false
    private var turnAnimator: ValueAnimator? = null

    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val headerPaint = TextPaint(Paint.ANTI_ALIAS_FLAG)
    private val titlePaint = TextPaint(Paint.ANTI_ALIAS_FLAG)
    private val bodyPaint = TextPaint(Paint.ANTI_ALIAS_FLAG)
    private val footerPaint = TextPaint(Paint.ANTI_ALIAS_FLAG)
    private val shadowPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val curlBackPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val bookmarkPaint = Paint(Paint.ANTI_ALIAS_FLAG)

    fun configureStyle(
        theme: ReaderThemeStyle,
        fontSizeSp: Float,
        lineSpacing: Float,
        marginDp: Int,
        typeface: Typeface,
    ) {
        this.readerTheme = theme
        this.fontSizeSp = fontSizeSp
        this.lineSpacingMult = lineSpacing
        this.marginDp = marginDp
        this.textTypeface = typeface
        updatePaints()
        repaginate(keepPageRatio = true)
    }

    fun setChapter(title: String, body: String, startPage: Int = 0, startAtLastPage: Boolean = false) {
        this.chapterTitle = title
        this.chapterBody = body
        this.pendingTargetPage = startPage.coerceAtLeast(0)
        this.jumpToLastPageOnLoad = startAtLastPage
        repaginate(keepPageRatio = false)
    }

    fun setBookmarked(bookmarked: Boolean) {
        isCurrentPageBookmarked = bookmarked
        invalidate()
    }

    fun getCurrentPageIndex(): Int = currentPage
    fun getTotalPages(): Int = pages.size.coerceAtLeast(1)
    fun getCurrentPageSnippet(): String = pages.getOrNull(currentPage)?.take(90)?.replace('\n', ' ').orEmpty()

    fun goToPage(pageIdx: Int) {
        if (pages.isEmpty()) return
        currentPage = pageIdx.coerceIn(0, pages.lastIndex)
        listener?.onPageChanged(currentPage, pages.size)
        invalidate()
    }

    fun flipNext() {
        if (currentPage < pages.lastIndex) {
            animateTurn(+1, 0f, 1f)
        } else {
            listener?.onRequestNextChapter()
        }
    }

    fun flipPrev() {
        if (currentPage > 0) {
            animateTurn(-1, 0f, 1f)
        } else {
            listener?.onRequestPrevChapter()
        }
    }

    private fun updatePaints() {
        bgPaint.color = readerTheme.bg
        headerPaint.apply {
            color = readerTheme.muted
            textSize = sp(11.5f)
            typeface = textTypeface
        }
        titlePaint.apply {
            color = readerTheme.text
            textSize = sp(fontSizeSp + 4.5f)
            typeface = Typeface.create(textTypeface, Typeface.BOLD)
        }
        bodyPaint.apply {
            color = readerTheme.text
            textSize = sp(fontSizeSp)
            typeface = textTypeface
        }
        footerPaint.apply {
            color = readerTheme.muted
            textSize = sp(11.5f)
            typeface = textTypeface
        }
        bookmarkPaint.color = readerTheme.accent
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (w > 0 && h > 0) {
            updatePaints()
            repaginate(keepPageRatio = oldw > 0)
        }
    }

    private fun repaginate(keepPageRatio: Boolean) {
        if (width <= 0 || height <= 0) return
        val oldRatio = if (keepPageRatio && pages.isNotEmpty()) currentPage.toFloat() / pages.size.toFloat() else -1f

        val padH = dp(marginDp.toFloat())
        val topHeaderH = dp(34f)
        val bottomFooterH = dp(34f)
        val availW = (width - padH * 2f).toInt().coerceAtLeast(120)
        val availH = (height - topHeaderH - bottomFooterH - dp(12f)).toInt().coerceAtLeast(140)
        val titleReserveH = dp(52f).toInt()

        pages.clear()
        val cleanText = chapterBody.replace("\r\n", "\n").trim()
        if (cleanText.isEmpty()) {
            pages.add("")
        } else {
            var offset = 0
            var pageNum = 0
            while (offset < cleanText.length) {
                val pageMaxH = if (pageNum == 0) (availH - titleReserveH).coerceAtLeast(120) else availH
                val remaining = cleanText.substring(offset)
                val layout = buildStaticLayout(remaining, bodyPaint, availW)
                var lastLine = 0
                for (line in 0 until layout.lineCount) {
                    if (layout.getLineBottom(line) <= pageMaxH) {
                        lastLine = line
                    } else {
                        break
                    }
                }
                val endInRemaining = layout.getLineEnd(lastLine).coerceAtLeast(1)
                val chunk = remaining.substring(0, endInRemaining).trimEnd()
                pages.add(chunk)
                offset += endInRemaining
                while (offset < cleanText.length && cleanText[offset] == '\n') offset++
                pageNum++
            }
        }

        currentPage = when {
            jumpToLastPageOnLoad -> {
                jumpToLastPageOnLoad = false
                pages.lastIndex.coerceAtLeast(0)
            }
            oldRatio >= 0f -> (oldRatio * pages.size).toInt().coerceIn(0, pages.lastIndex.coerceAtLeast(0))
            else -> pendingTargetPage.coerceIn(0, pages.lastIndex.coerceAtLeast(0))
        }
        listener?.onPageChanged(currentPage, pages.size.coerceAtLeast(1))
        invalidate()
    }

    private fun buildStaticLayout(text: CharSequence, paint: TextPaint, widthPx: Int): StaticLayout {
        return StaticLayout.Builder.obtain(text, 0, text.length, paint, widthPx)
            .setAlignment(Layout.Alignment.ALIGN_NORMAL)
            .setLineSpacing(0f, lineSpacingMult)
            .setIncludePad(true)
            .build()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        if (width <= 0 || height <= 0) return

        // Base background
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), bgPaint)
        if (pages.isEmpty()) return

        if (dragDirection == 0 || dragProgress <= 0.001f) {
            drawPageContent(canvas, currentPage)
            return
        }

        val w = width.toFloat()
        val h = height.toFloat()

        if (dragDirection > 0 && currentPage + 1 < pages.size) {
            // Turning forward: Next page sits underneath on the right; Current page peels leftward!
            drawPageContent(canvas, currentPage + 1)

            val foldX = w * (1f - dragProgress)
            canvas.save()
            canvas.clipRect(0f, 0f, foldX, h)
            drawPageContent(canvas, currentPage)
            canvas.restore()

            drawPaperCurlEdge(canvas, foldX, h)
        } else if (dragDirection < 0 && currentPage - 1 >= 0) {
            // Turning backward: Current page sits underneath; Previous page slides in from left!
            drawPageContent(canvas, currentPage)

            val foldX = w * dragProgress
            canvas.save()
            canvas.clipRect(0f, 0f, foldX, h)
            drawPageContent(canvas, currentPage - 1)
            canvas.restore()

            drawPaperCurlEdge(canvas, foldX, h)
        } else {
            drawPageContent(canvas, currentPage)
        }
    }

    private fun drawPaperCurlEdge(canvas: Canvas, foldX: Float, h: Float) {
        val curlStripW = dp(24f)
        val shadowW = dp(32f)

        // Realistic curled paper backstrip on the left of foldX
        curlBackPaint.shader = LinearGradient(
            foldX - curlStripW, 0f, foldX, 0f,
            intArrayOf(Color.TRANSPARENT, readerTheme.paperEdge, Color.argb(55, 0, 0, 0)),
            floatArrayOf(0f, 0.72f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(foldX - curlStripW, 0f, foldX, h, curlBackPaint)

        // Soft cast shadow onto the revealed page on the right of foldX
        shadowPaint.shader = LinearGradient(
            foldX, 0f, foldX + shadowW, 0f,
            intArrayOf(Color.argb(if (readerTheme.isDark) 130 else 75, 0, 0, 0), Color.TRANSPARENT),
            null,
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(foldX, 0f, foldX + shadowW, h, shadowPaint)
    }

    private fun drawPageContent(canvas: Canvas, pageIndex: Int) {
        val w = width.toFloat()
        val h = height.toFloat()
        val padH = dp(marginDp.toFloat())
        val topHeaderY = dp(22f)
        val contentTop = dp(36f)
        val availW = (w - padH * 2f).toInt().coerceAtLeast(100)

        // Page background fill
        canvas.drawRect(0f, 0f, w, h, bgPaint)

        // Subtle left book spine tint for realistic paper feel
        val spineW = dp(10f)
        shadowPaint.shader = LinearGradient(
            0f, 0f, spineW, 0f,
            intArrayOf(Color.argb(if (readerTheme.isDark) 40 else 20, 0, 0, 0), Color.TRANSPARENT),
            null,
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, spineW, h, shadowPaint)

        // Header: chapter title
        val shortTitle = if (chapterTitle.length > 38) chapterTitle.take(37) + "…" else chapterTitle
        canvas.drawText(shortTitle, padH, topHeaderY, headerPaint)

        // Bookmark ribbon on top-right if current page is bookmarked
        if (pageIndex == currentPage && isCurrentPageBookmarked) {
            val rx = w - padH - dp(12f)
            val rect = RectF(rx, 0f, rx + dp(12f), dp(26f))
            canvas.drawRoundRect(rect, dp(3f), dp(3f), bookmarkPaint)
        }

        // Body (plus Chapter heading on Page 0)
        var yCursor = contentTop
        if (pageIndex == 0 && chapterTitle.isNotBlank()) {
            val tLayout = buildStaticLayout(chapterTitle, titlePaint, availW)
            canvas.save()
            canvas.translate(padH, yCursor)
            tLayout.draw(canvas)
            canvas.restore()
            yCursor += tLayout.height + dp(14f)
        }

        val pageText = pages.getOrNull(pageIndex).orEmpty()
        if (pageText.isNotEmpty()) {
            val bLayout = buildStaticLayout(pageText, bodyPaint, availW)
            canvas.save()
            canvas.translate(padH, yCursor)
            bLayout.draw(canvas)
            canvas.restore()
        }

        // Footer: Page X / N + Percentage
        val pct = if (pages.isEmpty()) 100 else (((pageIndex + 1) * 100) / pages.size)
        val leftFooter = "Page ${pageIndex + 1} / ${pages.size.coerceAtLeast(1)}"
        val rightFooter = "$pct%"
        val footerY = h - dp(13f)
        canvas.drawText(leftFooter, padH, footerY, footerPaint)
        val rw = footerPaint.measureText(rightFooter)
        canvas.drawText(rightFooter, w - padH - rw, footerY, footerPaint)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        val w = width.toFloat().coerceAtLeast(1f)
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                turnAnimator?.cancel()
                touchDownX = event.x
                touchDownY = event.y
                touchMoved = false
                isDragging = false
                dragDirection = 0
                dragProgress = 0f
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                val dx = event.x - touchDownX
                val dy = event.y - touchDownY
                if (!touchMoved && (abs(dx) > dp(10f) || abs(dy) > dp(10f))) {
                    touchMoved = true
                    if (abs(dx) >= abs(dy)) {
                        isDragging = true
                        dragDirection = if (dx < 0) +1 else -1
                    }
                }
                if (isDragging) {
                    val rawProg = if (dragDirection > 0) (-dx / w) else (dx / w)
                    dragProgress = rawProg.coerceIn(0f, 1f)
                    invalidate()
                }
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                if (isDragging) {
                    isDragging = false
                    val shouldComplete = dragProgress > 0.22f
                    if (shouldComplete) {
                        if (dragDirection > 0 && currentPage + 1 >= pages.size) {
                            dragDirection = 0
                            dragProgress = 0f
                            invalidate()
                            listener?.onRequestNextChapter()
                        } else if (dragDirection < 0 && currentPage <= 0) {
                            dragDirection = 0
                            dragProgress = 0f
                            invalidate()
                            listener?.onRequestPrevChapter()
                        } else {
                            animateTurn(dragDirection, dragProgress, 1f)
                        }
                    } else {
                        animateTurn(dragDirection, dragProgress, 0f)
                    }
                } else if (!touchMoved) {
                    val xRatio = event.x / w
                    when {
                        tapEdgesToTurn && xRatio >= 0.70f -> flipNext()
                        tapEdgesToTurn && xRatio <= 0.30f -> flipPrev()
                        else -> listener?.onCenterTap()
                    }
                }
                return true
            }
        }
        return super.onTouchEvent(event)
    }

    private fun animateTurn(direction: Int, startProg: Float, endProg: Float) {
        turnAnimator?.cancel()
        dragDirection = direction
        turnAnimator = ValueAnimator.ofFloat(startProg, endProg).apply {
            duration = (240L * abs(endProg - startProg).coerceAtLeast(0.25f)).toLong()
            interpolator = DecelerateInterpolator()
            addUpdateListener { anim ->
                dragProgress = anim.animatedValue as Float
                invalidate()
            }
            addListener(object : android.animation.AnimatorListenerAdapter() {
                override fun onAnimationEnd(animation: android.animation.Animator) {
                    if (endProg >= 0.99f) {
                        currentPage = (currentPage + direction).coerceIn(0, pages.lastIndex.coerceAtLeast(0))
                        listener?.onPageChanged(currentPage, pages.size.coerceAtLeast(1))
                    }
                    dragDirection = 0
                    dragProgress = 0f
                    invalidate()
                }
            })
            start()
        }
    }
}
