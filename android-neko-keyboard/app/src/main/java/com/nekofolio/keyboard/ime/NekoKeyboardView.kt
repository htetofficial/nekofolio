package com.nekofolio.keyboard.ime

import android.content.Context
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.os.Handler
import android.os.Looper
import android.view.MotionEvent
import android.view.View
import com.nekofolio.keyboard.model.KeyAction
import com.nekofolio.keyboard.model.KeySpec
import com.nekofolio.keyboard.model.KeyShape
import com.nekofolio.keyboard.model.KeyboardTheme
import com.nekofolio.keyboard.model.NekoThemes
import com.nekofolio.keyboard.model.OneHandedMode
import kotlin.math.abs

enum class ShiftState { OFF, ON, LOCKED }

class NekoKeyboardView(context: Context) : View(context) {

    interface Listener {
        fun onKeyCommit(text: String, isSpecial: Boolean)
        fun onActionKey(action: KeyAction)
        fun onBackspaceTick(fastBurst: Boolean)
        fun onSpaceCursorMove(delta: Int)
        fun onOneHandedSideAction(flip: Boolean, expand: Boolean)
    }

    var listener: Listener? = null

    private var theme: KeyboardTheme = NekoThemes.ALL.first()
    private var keyShape: KeyShape = KeyShape.SQUIRCLE
    private var heightLevel: Int = 1
    private var oneHandedMode: OneHandedMode = OneHandedMode.OFF
    private var popupPreviewEnabled: Boolean = true
    private var showSparkles: Boolean = true
    private var rows: List<List<KeySpec>> = emptyList()
    private var shiftState: ShiftState = ShiftState.OFF
    private var enterLabel: String = "↵"

    private val density = resources.displayMetrics.density
    private fun dp(v: Float): Float = v * density

    private val myanmarTypeface: Typeface = try {
        Typeface.createFromAsset(context.assets, "fonts/Pyidaungsu-Regular.ttf")
    } catch (_: Exception) {
        Typeface.DEFAULT
    }

    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val keyShadowPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val keyFillPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val keyBorderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val keyHighlightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        typeface = myanmarTypeface
    }
    private val hintPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.RIGHT
        typeface = myanmarTypeface
    }
    private val sparklePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
    }
    private val popupPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val popupTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        typeface = myanmarTypeface
    }

    private data class KeyBox(val spec: KeySpec, val rect: RectF)
    private val keyBoxes = ArrayList<KeyBox>(64)
    private val flipRailRect = RectF()
    private val expandRailRect = RectF()

    private var pressedKey: KeyBox? = null
    private var activeAltsKey: KeyBox? = null
    private var activeAltIndex: Int = 0
    private val altCellRects = ArrayList<RectF>()

    private var spaceGlideActive = false
    private var spaceLastX = 0f
    private var downX = 0f
    private var downY = 0f

    private val handler = Handler(Looper.getMainLooper())
    private var backspaceRepeatCount = 0

    private val longPressRunnable = Runnable {
        val k = pressedKey ?: return@Runnable
        if (k.spec.action == KeyAction.BACKSPACE) {
            backspaceRepeatCount = 0
            handler.post(backspaceRepeatRunnable)
        } else if (k.spec.alts.isNotEmpty() && !spaceGlideActive) {
            activeAltsKey = k
            activeAltIndex = 0
            computeAltPopupRects(k)
            invalidate()
        }
    }

    private val backspaceRepeatRunnable = object : Runnable {
        override fun run() {
            val k = pressedKey
            if (k == null || k.spec.action != KeyAction.BACKSPACE) return
            backspaceRepeatCount++
            listener?.onBackspaceTick(fastBurst = backspaceRepeatCount >= 14)
            val delay = if (backspaceRepeatCount >= 14) 42L else 62L
            handler.postDelayed(this, delay)
        }
    }

    fun applyConfig(
        newTheme: KeyboardTheme,
        newShape: KeyShape,
        newHeightLevel: Int,
        newOneHanded: OneHandedMode,
        newPopupPreview: Boolean,
        newShowSparkles: Boolean,
    ) {
        val heightChanged = heightLevel != newHeightLevel
        theme = newTheme
        keyShape = newShape
        heightLevel = newHeightLevel
        oneHandedMode = newOneHanded
        popupPreviewEnabled = newPopupPreview
        showSparkles = newShowSparkles
        updateBackgroundShader()
        if (heightChanged) requestLayout()
        layoutKeys(width, height)
        invalidate()
    }

    fun setRows(newRows: List<List<KeySpec>>, newShift: ShiftState, newEnterLabel: String = "↵") {
        val countChanged = rows.size != newRows.size
        rows = newRows
        shiftState = newShift
        enterLabel = newEnterLabel
        if (countChanged) requestLayout()
        layoutKeys(width, height)
        invalidate()
    }

    fun setShiftState(newShift: ShiftState) {
        shiftState = newShift
        invalidate()
    }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val w = MeasureSpec.getSize(widthMeasureSpec)
        val rowCount = maxOf(rows.size, 4)
        val rowDp = when (heightLevel) {
            0 -> if (rowCount >= 5) 42f else 48f
            2 -> if (rowCount >= 5) 51f else 59f
            else -> if (rowCount >= 5) 46.5f else 53.5f
        }
        val totalH = (dp(rowDp) * rowCount + dp(14f)).toInt()
        setMeasuredDimension(w, totalH)
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        updateBackgroundShader()
        layoutKeys(w, h)
    }

    private fun updateBackgroundShader() {
        if (height <= 0) return
        bgPaint.shader = LinearGradient(
            0f, 0f, 0f, height.toFloat(),
            theme.bgTop, theme.bgBottom,
            Shader.TileMode.CLAMP,
        )
    }

    private fun layoutKeys(w: Int, h: Int) {
        keyBoxes.clear()
        flipRailRect.setEmpty()
        expandRailRect.setEmpty()
        if (w <= 0 || h <= 0 || rows.isEmpty()) return

        val padH = dp(4f)
        val padTop = dp(5f)
        val padBottom = dp(7f)
        val hGap = dp(4.5f)
        val vGap = dp(6f)

        var areaLeft = padH
        var areaRight = w - padH

        if (oneHandedMode != OneHandedMode.OFF) {
            val railW = (w * 0.15f).coerceAtLeast(dp(44f))
            val btnSize = dp(38f)
            val centerY = h * 0.5f
            if (oneHandedMode == OneHandedMode.LEFT) {
                areaRight = w - railW - padH
                val railCx = w - railW * 0.5f
                expandRailRect.set(railCx - btnSize / 2, centerY - btnSize - dp(6f), railCx + btnSize / 2, centerY - dp(6f))
                flipRailRect.set(railCx - btnSize / 2, centerY + dp(6f), railCx + btnSize / 2, centerY + btnSize + dp(6f))
            } else {
                areaLeft = railW + padH
                val railCx = railW * 0.5f
                expandRailRect.set(railCx - btnSize / 2, centerY - btnSize - dp(6f), railCx + btnSize / 2, centerY - dp(6f))
                flipRailRect.set(railCx - btnSize / 2, centerY + dp(6f), railCx + btnSize / 2, centerY + btnSize + dp(6f))
            }
        }

        val usableW = (areaRight - areaLeft).coerceAtLeast(1f)
        val usableH = (h - padTop - padBottom).coerceAtLeast(1f)
        val rowCount = rows.size
        val rowH = (usableH - vGap * (rowCount - 1)) / rowCount

        for (rIdx in rows.indices) {
            val row = rows[rIdx]
            if (row.isEmpty()) continue
            val totalWeight = row.sumOf { it.weight.toDouble() }.toFloat()
            val isNineLetterCenterRow = row.size == 9 && row.all { it.weight == 1f }
            val inset = if (isNineLetterCenterRow) usableW * 0.045f else 0f
            val rowLeft = areaLeft + inset
            val rowW = usableW - inset * 2f
            val totalGap = hGap * (row.size - 1)
            val unitW = (rowW - totalGap) / totalWeight
            val top = padTop + rIdx * (rowH + vGap)
            var x = rowLeft
            for (spec in row) {
                val kw = unitW * spec.weight
                keyBoxes.add(KeyBox(spec, RectF(x, top, x + kw, top + rowH)))
                x += kw + hGap
            }
        }
    }

    private fun computeAltPopupRects(box: KeyBox) {
        altCellRects.clear()
        val alts = box.spec.alts
        if (alts.isEmpty()) return
        val cellW = dp(38f)
        val cellH = dp(42f)
        val totalW = cellW * alts.size
        var startX = box.rect.centerX() - totalW / 2f
        val margin = dp(6f)
        if (startX < margin) startX = margin
        if (startX + totalW > width - margin) startX = (width - margin - totalW).coerceAtLeast(margin)
        val bottom = (box.rect.top - dp(8f)).coerceAtLeast(cellH + dp(4f))
        val top = bottom - cellH
        for (i in alts.indices) {
            altCellRects.add(RectF(startX + i * cellW, top, startX + (i + 1) * cellW, bottom))
        }
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), bgPaint)

        // Subtle kawaii pastel sparkles in background
        if (showSparkles) {
            sparklePaint.color = theme.sparkleColor
            sparklePaint.alpha = if (theme.isDark) 72 else 82
            sparklePaint.textSize = dp(10f)
            val dots = arrayOf(
                0.08f to 0.14f to "✦",
                0.24f to 0.86f to "♡",
                0.48f to 0.08f to "✧",
                0.76f to 0.15f to "✿",
                0.92f to 0.82f to "✦",
            )
            for ((pos, glyph) in dots) {
                canvas.drawText(glyph, width * pos.first, height * pos.second, sparklePaint)
            }
        }

        // One-handed rail buttons
        if (oneHandedMode != OneHandedMode.OFF && !expandRailRect.isEmpty) {
            drawRailButton(canvas, expandRailRect, "⤢")
            drawRailButton(canvas, flipRailRect, if (oneHandedMode == OneHandedMode.LEFT) "→" else "←")
        }

        val radius = dp(keyShape.radiusDp)
        val shadowOffset = dp(2.4f)
        val shifted = shiftState != ShiftState.OFF

        keyBorderPaint.strokeWidth = dp(1f)
        keyBorderPaint.color = theme.keyBorder
        keyHighlightPaint.strokeWidth = dp(1f)
        keyHighlightPaint.color = if (theme.isDark) 0x22FFFFFF else 0xAAFFFFFF.toInt()

        for (box in keyBoxes) {
            val isPressed = box == pressedKey
            val spec = box.spec
            val r = box.rect
            val keyRadius = if (keyShape == KeyShape.PILL) minOf(r.height() * 0.45f, radius) else radius

            // Soft 3D marshmallow shadow
            keyShadowPaint.color = theme.keyShadow
            val shadowRect = RectF(r.left, r.top + shadowOffset, r.right, r.bottom + shadowOffset)
            canvas.drawRoundRect(shadowRect, keyRadius, keyRadius, keyShadowPaint)

            // Key fill
            val fillColor = when {
                isPressed -> theme.keyPressedBg
                spec.isAccent -> theme.accentBg
                spec.action == KeyAction.SHIFT && shiftState != ShiftState.OFF -> theme.accentBg
                spec.isSpecial -> theme.specialKeyBg
                else -> theme.keyBg
            }
            keyFillPaint.color = fillColor
            val drawRect = if (isPressed) RectF(r.left, r.top + dp(1.2f), r.right, r.bottom + dp(1.2f)) else r
            canvas.drawRoundRect(drawRect, keyRadius, keyRadius, keyFillPaint)
            canvas.drawRoundRect(drawRect, keyRadius, keyRadius, keyBorderPaint)

            // Subtle glossy marshmallow top sheen for Bubble/Squircle
            if (keyShape == KeyShape.BUBBLE || keyShape == KeyShape.SQUIRCLE) {
                val insetRect = RectF(drawRect.left + dp(1.5f), drawRect.top + dp(1f), drawRect.right - dp(1.5f), drawRect.bottom - dp(2f))
                canvas.drawRoundRect(insetRect, (keyRadius - dp(1f)).coerceAtLeast(2f), (keyRadius - dp(1f)).coerceAtLeast(2f), keyHighlightPaint)
            }

            // Label
            val displayLabel = when (spec.action) {
                KeyAction.ENTER -> enterLabel
                KeyAction.SHIFT -> when (shiftState) {
                    ShiftState.OFF -> "⇧"
                    ShiftState.ON -> "⬆"
                    ShiftState.LOCKED -> "⇪"
                }
                else -> if (shifted) spec.shiftLabel else spec.label
            }

            labelPaint.color = when {
                spec.isAccent -> theme.accentText
                spec.action == KeyAction.SHIFT && shiftState != ShiftState.OFF -> theme.accentText
                spec.isSpecial -> theme.specialKeyText
                else -> theme.keyText
            }
            labelPaint.textSize = when {
                spec.action == KeyAction.SPACE -> dp(12.5f)
                displayLabel.length >= 3 -> dp(12f)
                spec.isSpecial -> dp(15.5f)
                else -> dp(18.5f)
            }
            labelPaint.isFakeBoldText = spec.isAccent || spec.action == KeyAction.SPACE

            val fm = labelPaint.fontMetrics
            val textY = drawRect.centerY() - (fm.ascent + fm.descent) / 2f
            canvas.drawText(displayLabel, drawRect.centerX(), textY, labelPaint)

            // Mini top-right shift/alt hint
            if (spec.hint.isNotEmpty() && !spec.isSpecial && !shifted) {
                hintPaint.color = theme.hintText
                hintPaint.textSize = dp(8.5f)
                canvas.drawText(spec.hint, drawRect.right - dp(4.5f), drawRect.top + dp(11f), hintPaint)
            }
        }

        // Cute Pop-up Key Preview Bubble
        val pk = pressedKey
        if (popupPreviewEnabled && pk != null && activeAltsKey == null &&
            pk.spec.action == KeyAction.CHAR && !pk.spec.isSpecial
        ) {
            val bubbleW = maxOf(pk.rect.width() * 1.28f, dp(44f))
            val bubbleH = dp(48f)
            val cx = pk.rect.centerX().coerceIn(bubbleW / 2f + dp(4f), width - bubbleW / 2f - dp(4f))
            val bBottom = (pk.rect.top - dp(5f)).coerceAtLeast(bubbleH + dp(2f))
            val bRect = RectF(cx - bubbleW / 2f, bBottom - bubbleH, cx + bubbleW / 2f, bBottom)

            popupPaint.color = theme.keyShadow
            canvas.drawRoundRect(RectF(bRect.left, bRect.top + dp(2.5f), bRect.right, bRect.bottom + dp(2.5f)), dp(14f), dp(14f), popupPaint)
            popupPaint.color = theme.accentBg
            canvas.drawRoundRect(bRect, dp(14f), dp(14f), popupPaint)

            popupTextPaint.color = theme.accentText
            popupTextPaint.textSize = dp(23f)
            popupTextPaint.isFakeBoldText = true
            val pfm = popupTextPaint.fontMetrics
            val txt = if (shifted) pk.spec.shiftLabel else pk.spec.label
            canvas.drawText(txt, bRect.centerX(), bRect.centerY() - (pfm.ascent + pfm.descent) / 2f, popupTextPaint)
        }

        // Long-Press Alternate Character Picker Strip
        val ak = activeAltsKey
        if (ak != null && altCellRects.isNotEmpty()) {
            val stripRect = RectF(
                altCellRects.first().left - dp(4f),
                altCellRects.first().top - dp(4f),
                altCellRects.last().right + dp(4f),
                altCellRects.last().bottom + dp(4f),
            )
            popupPaint.color = theme.keyShadow
            canvas.drawRoundRect(RectF(stripRect.left, stripRect.top + dp(3f), stripRect.right, stripRect.bottom + dp(3f)), dp(14f), dp(14f), popupPaint)
            popupPaint.color = theme.keyBg
            canvas.drawRoundRect(stripRect, dp(14f), dp(14f), popupPaint)
            canvas.drawRoundRect(stripRect, dp(14f), dp(14f), keyBorderPaint)

            for (i in altCellRects.indices) {
                val cell = altCellRects[i]
                val selected = i == activeAltIndex
                if (selected) {
                    popupPaint.color = theme.accentBg
                    canvas.drawRoundRect(cell, dp(10f), dp(10f), popupPaint)
                }
                popupTextPaint.color = if (selected) theme.accentText else theme.keyText
                popupTextPaint.textSize = dp(17f)
                popupTextPaint.isFakeBoldText = selected
                val fm = popupTextPaint.fontMetrics
                canvas.drawText(ak.spec.alts[i], cell.centerX(), cell.centerY() - (fm.ascent + fm.descent) / 2f, popupTextPaint)
            }
        }
    }

    private fun drawRailButton(canvas: Canvas, rect: RectF, label: String) {
        keyFillPaint.color = theme.specialKeyBg
        canvas.drawRoundRect(rect, dp(12f), dp(12f), keyFillPaint)
        labelPaint.color = theme.specialKeyText
        labelPaint.textSize = dp(16f)
        val fm = labelPaint.fontMetrics
        canvas.drawText(label, rect.centerX(), rect.centerY() - (fm.ascent + fm.descent) / 2f, labelPaint)
    }

    private fun findKeyAt(x: Float, y: Float): KeyBox? {
        for (box in keyBoxes) {
            if (box.rect.contains(x, y)) return box
        }
        // Forgiving nearest-key hit test inside keyboard bounds
        var best: KeyBox? = null
        var bestDist = dp(24f)
        for (box in keyBoxes) {
            val dx = when {
                x < box.rect.left -> box.rect.left - x
                x > box.rect.right -> x - box.rect.right
                else -> 0f
            }
            val dy = when {
                y < box.rect.top -> box.rect.top - y
                y > box.rect.bottom -> y - box.rect.bottom
                else -> 0f
            }
            val d = kotlin.math.hypot(dx.toDouble(), dy.toDouble()).toFloat()
            if (d < bestDist) {
                bestDist = d
                best = box
            }
        }
        return best
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        val x = event.x
        val y = event.y
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                if (oneHandedMode != OneHandedMode.OFF) {
                    if (expandRailRect.contains(x, y)) {
                        listener?.onOneHandedSideAction(flip = false, expand = true)
                        return true
                    }
                    if (flipRailRect.contains(x, y)) {
                        listener?.onOneHandedSideAction(flip = true, expand = false)
                        return true
                    }
                }
                downX = x
                downY = y
                spaceLastX = x
                spaceGlideActive = false
                activeAltsKey = null
                altCellRects.clear()
                pressedKey = findKeyAt(x, y)
                val pk = pressedKey
                if (pk != null) {
                    if (pk.spec.action == KeyAction.BACKSPACE) {
                        handler.postDelayed(longPressRunnable, 340L)
                    } else if (pk.spec.alts.isNotEmpty()) {
                        handler.postDelayed(longPressRunnable, 360L)
                    }
                }
                invalidate()
                return true
            }

            MotionEvent.ACTION_MOVE -> {
                val ak = activeAltsKey
                if (ak != null && altCellRects.isNotEmpty()) {
                    var bestIdx = activeAltIndex
                    var minDx = Float.MAX_VALUE
                    for (i in altCellRects.indices) {
                        val d = abs(x - altCellRects[i].centerX())
                        if (d < minDx) {
                            minDx = d
                            bestIdx = i
                        }
                    }
                    if (bestIdx != activeAltIndex) {
                        activeAltIndex = bestIdx
                        invalidate()
                    }
                    return true
                }

                val pk = pressedKey
                if (pk != null && pk.spec.action == KeyAction.SPACE) {
                    val stepPx = dp(18f)
                    val dxFromStart = abs(x - downX)
                    if (!spaceGlideActive && dxFromStart > dp(16f)) {
                        spaceGlideActive = true
                        spaceLastX = x
                    }
                    if (spaceGlideActive) {
                        val diff = x - spaceLastX
                        if (abs(diff) >= stepPx) {
                            val steps = (diff / stepPx).toInt()
                            if (steps != 0) {
                                listener?.onSpaceCursorMove(steps)
                                spaceLastX += steps * stepPx
                            }
                        }
                    }
                    return true
                }

                // Allow smooth slide to adjacent key if user hasn't triggered long-press
                if (pk != null && pk.spec.action != KeyAction.BACKSPACE && abs(x - downX) > dp(22f)) {
                    val hovered = findKeyAt(x, y)
                    if (hovered != null && hovered != pk) {
                        handler.removeCallbacks(longPressRunnable)
                        pressedKey = hovered
                        if (hovered.spec.alts.isNotEmpty()) {
                            handler.postDelayed(longPressRunnable, 360L)
                        }
                        invalidate()
                    }
                }
                return true
            }

            MotionEvent.ACTION_UP -> {
                handler.removeCallbacks(longPressRunnable)
                handler.removeCallbacks(backspaceRepeatRunnable)

                val ak = activeAltsKey
                if (ak != null && activeAltIndex in ak.spec.alts.indices) {
                    val altText = ak.spec.alts[activeAltIndex]
                    activeAltsKey = null
                    altCellRects.clear()
                    pressedKey = null
                    invalidate()
                    listener?.onKeyCommit(altText, isSpecial = false)
                    return true
                }

                val pk = pressedKey
                pressedKey = null
                invalidate()

                if (pk != null && !spaceGlideActive) {
                    if (pk.spec.action == KeyAction.BACKSPACE) {
                        if (backspaceRepeatCount == 0) {
                            listener?.onBackspaceTick(fastBurst = false)
                        }
                        backspaceRepeatCount = 0
                    } else if (pk.spec.action == KeyAction.CHAR) {
                        val shifted = shiftState != ShiftState.OFF
                        val text = if (shifted) pk.spec.shiftOutput else pk.spec.output
                        listener?.onKeyCommit(text, isSpecial = pk.spec.isSpecial)
                    } else {
                        listener?.onActionKey(pk.spec.action)
                    }
                }
                spaceGlideActive = false
                return true
            }

            MotionEvent.ACTION_CANCEL -> {
                handler.removeCallbacks(longPressRunnable)
                handler.removeCallbacks(backspaceRepeatRunnable)
                pressedKey = null
                activeAltsKey = null
                altCellRects.clear()
                spaceGlideActive = false
                backspaceRepeatCount = 0
                invalidate()
                return true
            }
        }
        return super.onTouchEvent(event)
    }
}
