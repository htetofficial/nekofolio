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
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import com.nekofolio.keyboard.engine.AdaptiveTouchCorrector
import com.nekofolio.keyboard.model.KeyAction
import com.nekofolio.keyboard.model.KeyShape
import com.nekofolio.keyboard.model.KeySpec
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
        fun onSpaceLongPress()
        fun onSwitchLangLongPress()
        fun onOneHandedSideAction(flip: Boolean, expand: Boolean)
    }

    var touchCorrector: AdaptiveTouchCorrector? = null
    var learningPaused: Boolean = false
    private var lastTouchX: Float = 0f
    private var lastTouchY: Float = 0f

    var listener: Listener? = null

    private var theme: KeyboardTheme = NekoThemes.ALL.first()
    private var keyShape: KeyShape = KeyShape.SQUIRCLE
    private var heightPercent: Int = 100
    private var fontScalePercent: Int = 100
    private var bottomPaddingDp: Int = 6
    private var oneHandedMode: OneHandedMode = OneHandedMode.OFF
    private var popupPreviewEnabled: Boolean = true
    private var showSparkles: Boolean = true
    private var swipeUpForShift: Boolean = true
    private var cuteKeyBurst: Boolean = true
    private var showLongPressHints: Boolean = true
    private var rows: List<List<KeySpec>> = emptyList()
    private var shiftState: ShiftState = ShiftState.OFF
    private var enterLabel: String = "↵"

    private val density = resources.displayMetrics.density
    private fun dp(v: Float): Float = v * density
    private val isTabletDevice: Boolean
        get() = resources.configuration.smallestScreenWidthDp >= 600

    private val myanmarTypeface: Typeface = try {
        Typeface.createFromAsset(context.assets, "fonts/Pyidaungsu-Regular.ttf")
    } catch (_: Exception) {
        Typeface.DEFAULT
    }

    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val lacePaint = Paint(Paint.ANTI_ALIAS_FLAG)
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
    private val subHintPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.LEFT
        typeface = myanmarTypeface
    }
    private val sparklePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
    }
    private val burstPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
    }
    private val popupPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val popupTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        typeface = myanmarTypeface
    }

    private data class KeyBox(val spec: KeySpec, val rect: RectF)
    private data class BurstParticle(
        val startX: Float,
        val startY: Float,
        val driftX: Float,
        val riseY: Float,
        val glyph: String,
        val startMs: Long,
        val sizeSp: Float,
    )

    private val keyBoxes = ArrayList<KeyBox>(64)
    private val flipRailRect = RectF()
    private val expandRailRect = RectF()
    private val burstParticles = ArrayList<BurstParticle>(16)
    private var burstSeq = 0

    private var activePointerId: Int = MotionEvent.INVALID_POINTER_ID
    private var pressedKey: KeyBox? = null
    private var swipeUpShiftTriggered: Boolean = false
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
        when {
            k.spec.action == KeyAction.BACKSPACE -> {
                backspaceRepeatCount = 0
                handler.post(backspaceRepeatRunnable)
            }
            k.spec.action == KeyAction.SPACE && !spaceGlideActive && !swipeUpShiftTriggered -> {
                activePointerId = MotionEvent.INVALID_POINTER_ID
                pressedKey = null
                spaceGlideActive = false
                invalidate()
                listener?.onSpaceLongPress()
            }
            k.spec.action == KeyAction.SWITCH_LANG -> {
                activePointerId = MotionEvent.INVALID_POINTER_ID
                pressedKey = null
                invalidate()
                listener?.onSwitchLangLongPress()
            }
            k.spec.alts.isNotEmpty() && !spaceGlideActive && !swipeUpShiftTriggered -> {
                activeAltsKey = k
                activeAltIndex = 0
                computeAltPopupRects(k)
                invalidate()
            }
        }
    }

    private val backspaceRepeatRunnable = object : Runnable {
        override fun run() {
            val k = pressedKey
            if (k == null || k.spec.action != KeyAction.BACKSPACE) return
            backspaceRepeatCount++
            listener?.onBackspaceTick(fastBurst = backspaceRepeatCount >= 14)
            val delay = if (backspaceRepeatCount >= 14) 40L else 60L
            handler.postDelayed(this, delay)
        }
    }

    fun applyConfig(
        newTheme: KeyboardTheme,
        newShape: KeyShape,
        newHeightPercent: Int,
        newFontScalePercent: Int,
        newBottomPaddingDp: Int,
        newOneHanded: OneHandedMode,
        newPopupPreview: Boolean,
        newShowSparkles: Boolean,
        newSwipeUpForShift: Boolean,
        newCuteKeyBurst: Boolean,
        newShowLongPressHints: Boolean = true,
    ) {
        val sizeChanged = heightPercent != newHeightPercent || bottomPaddingDp != newBottomPaddingDp
        theme = newTheme
        keyShape = newShape
        heightPercent = newHeightPercent.coerceIn(75, 140)
        fontScalePercent = newFontScalePercent.coerceIn(80, 135)
        bottomPaddingDp = newBottomPaddingDp.coerceIn(0, 24)
        oneHandedMode = newOneHanded
        popupPreviewEnabled = newPopupPreview
        showSparkles = newShowSparkles
        swipeUpForShift = newSwipeUpForShift
        cuteKeyBurst = newCuteKeyBurst
        showLongPressHints = newShowLongPressHints
        updateBackgroundShader()
        if (sizeChanged) requestLayout()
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
        val baseRowDp = if (isTabletDevice) {
            if (rowCount >= 5) 56f else 64f
        } else {
            if (rowCount >= 5) 50f else 57f
        }
        val scaledRowDp = baseRowDp * (heightPercent / 100f)
        val totalH = (dp(scaledRowDp) * rowCount + dp(10f + bottomPaddingDp)).toInt()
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

        val padH = if (isTabletDevice) dp(14f) else dp(4.5f)
        val padTop = dp(5f)
        val padBottom = dp(5f + bottomPaddingDp)
        val hGap = if (isTabletDevice) dp(6.5f) else dp(4.5f)
        val vGap = if (isTabletDevice) dp(7f) else dp(6f)

        var areaLeft = padH
        var areaRight = w - padH

        if (oneHandedMode != OneHandedMode.OFF) {
            val railW = (w * 0.15f).coerceAtLeast(dp(44f))
            val btnSize = dp(38f)
            val centerY = (h - padBottom) * 0.5f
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
            // Only stagger English QWERTY middle row (9 keys directly below a 10-key row);
            // keep Big Cozy's 9-key rows full width!
            val prevRowIsTen = rIdx > 0 && rows[rIdx - 1].size == 10
            val isQwertyMiddleRow = row.size == 9 && row.all { it.weight == 1f } && prevRowIsTen
            val inset = if (isQwertyMiddleRow) usableW * 0.045f else 0f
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

    private fun spawnCuteBurst(box: KeyBox) {
        if (!cuteKeyBurst) return
        val now = SystemClock.uptimeMillis()
        val glyphs = BURST_GLYPHS
        val g1 = glyphs[burstSeq % glyphs.size]
        val g2 = glyphs[(burstSeq + 2) % glyphs.size]
        burstSeq++
        val cx = box.rect.centerX()
        val cy = box.rect.top + dp(4f)
        burstParticles.add(BurstParticle(cx - dp(4f), cy, -dp(12f), dp(34f), g1, now, 11.5f))
        burstParticles.add(BurstParticle(cx + dp(5f), cy, dp(13f), dp(28f), g2, now, 9.5f))
        if (burstParticles.size > 16) {
            burstParticles.removeAt(0)
        }
        postInvalidateOnAnimation()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), bgPaint)

        // Delicate girly scalloped lace trim + pastel background sparkles
        if (showSparkles) {
            lacePaint.color = theme.sparkleColor
            lacePaint.alpha = if (theme.isDark) 42 else 54
            val scallopStep = dp(18f)
            val scallopR = dp(6.5f)
            var sx = scallopStep * 0.5f
            while (sx < width + scallopR) {
                canvas.drawCircle(sx, dp(0.5f), scallopR, lacePaint)
                sx += scallopStep
            }

            sparklePaint.color = theme.sparkleColor
            sparklePaint.alpha = if (theme.isDark) 78 else 88
            sparklePaint.textSize = dp(10.5f)
            val dots = arrayOf(
                0.06f to 0.16f to "✦",
                0.22f to 0.88f to "♡",
                0.49f to 0.08f to "✧",
                0.76f to 0.14f to "✿",
                0.93f to 0.84f to "♡",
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
        val fontMul = fontScalePercent / 100f

        keyBorderPaint.strokeWidth = dp(1f)
        keyBorderPaint.color = theme.keyBorder
        keyHighlightPaint.strokeWidth = dp(1f)
        keyHighlightPaint.color = if (theme.isDark) 0x24FFFFFF else 0xB8FFFFFF.toInt()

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
                isPressed && swipeUpShiftTriggered -> theme.accentBg
                isPressed -> theme.keyPressedBg
                spec.isAccent -> theme.accentBg
                spec.action == KeyAction.SHIFT && shiftState != ShiftState.OFF -> theme.accentBg
                spec.isSpecial -> theme.specialKeyBg
                else -> theme.keyBg
            }
            keyFillPaint.color = fillColor
            val drawRect = if (isPressed) RectF(r.left, r.top + dp(1.3f), r.right, r.bottom + dp(1.3f)) else r
            canvas.drawRoundRect(drawRect, keyRadius, keyRadius, keyFillPaint)
            canvas.drawRoundRect(drawRect, keyRadius, keyRadius, keyBorderPaint)

            // Glossy Liquid Glass / Marshmallow specular highlight
            if (theme.isGlass || keyShape == KeyShape.BUBBLE || keyShape == KeyShape.SQUIRCLE) {
                if (theme.isGlass) {
                    keyHighlightPaint.color = if (theme.isDark) 0x38FFFFFF else 0xEEFFFFFF.toInt()
                    keyHighlightPaint.strokeWidth = dp(1.3f)
                } else {
                    keyHighlightPaint.strokeWidth = dp(1f)
                }
                val insetRect = RectF(drawRect.left + dp(1.5f), drawRect.top + dp(1f), drawRect.right - dp(1.5f), drawRect.bottom - dp(2f))
                canvas.drawRoundRect(
                    insetRect,
                    (keyRadius - dp(1f)).coerceAtLeast(2f),
                    (keyRadius - dp(1f)).coerceAtLeast(2f),
                    keyHighlightPaint,
                )
            }

            // Label
            val showShiftedGlyph = shifted || (isPressed && swipeUpShiftTriggered)
            val displayLabel = when (spec.action) {
                KeyAction.ENTER -> enterLabel
                KeyAction.SHIFT -> when (shiftState) {
                    ShiftState.OFF -> "⇧"
                    ShiftState.ON -> "⬆"
                    ShiftState.LOCKED -> "⇪"
                }
                else -> if (showShiftedGlyph) spec.shiftLabel else spec.label
            }

            labelPaint.color = when {
                isPressed && swipeUpShiftTriggered -> theme.accentText
                spec.isAccent -> theme.accentText
                spec.action == KeyAction.SHIFT && shiftState != ShiftState.OFF -> theme.accentText
                spec.isSpecial -> theme.specialKeyText
                else -> theme.keyText
            }
            val baseSizeDp = when {
                spec.action == KeyAction.SPACE -> if (isTabletDevice) 13.5f else 12.2f
                displayLabel.length >= 3 -> if (isTabletDevice) 13.5f else 12.2f
                spec.isSpecial -> if (isTabletDevice) 17.5f else 16.0f
                else -> if (isTabletDevice) 21.0f else 19.6f
            }
            labelPaint.textSize = dp(baseSizeDp * fontMul)
            labelPaint.isFakeBoldText = spec.isAccent || spec.action == KeyAction.SPACE || (isPressed && swipeUpShiftTriggered)

            val fm = labelPaint.fontMetrics
            val textY = drawRect.centerY() - (fm.ascent + fm.descent) / 2f + dp(1.2f)
            canvas.drawText(displayLabel, drawRect.centerX(), textY, labelPaint)

            // Clear mini top-right Shift / Swipe-Up / Long-Press Switcher hint
            val topRightHint = when {
                spec.hint.isNotEmpty() -> spec.hint
                spec.action == KeyAction.SWITCH_LANG -> "⇅"
                else -> ""
            }
            if (topRightHint.isNotEmpty() && !shifted && !(isPressed && swipeUpShiftTriggered)) {
                hintPaint.color = theme.hintText
                hintPaint.textSize = dp(8.8f * fontMul.coerceAtMost(1.18f))
                canvas.drawText(topRightHint, drawRect.right - dp(3.8f), drawRect.top + dp(10.8f), hintPaint)
            }

            // Long-press sub-character preview hint (top-left) so users see hidden ပါဌ်ဆင့် / IAST / alts!
            if (showLongPressHints && spec.alts.isNotEmpty() && !shifted && !(isPressed && swipeUpShiftTriggered)) {
                val subAlt = spec.alts.firstOrNull { it != spec.label && it != spec.hint } ?: spec.alts.first()
                if (subAlt.isNotEmpty() && subAlt != spec.label) {
                    subHintPaint.color = theme.hintText
                    subHintPaint.alpha = 195
                    subHintPaint.textSize = dp(7.8f * fontMul.coerceAtMost(1.15f))
                    val previewGlyph = if (subAlt.length > 3) "${subAlt.take(2)}…" else subAlt
                    canvas.drawText(previewGlyph, drawRect.left + dp(3.8f), drawRect.top + dp(10.2f), subHintPaint)
                }
                if (spec.alts.size > 1) {
                    subHintPaint.color = theme.accentBg
                    subHintPaint.alpha = 180
                    canvas.drawCircle(drawRect.right - dp(4.5f), drawRect.bottom - dp(4.5f), dp(1.5f), subHintPaint)
                }
            }
        }

        // Cute floating heart / sparkle key-press burst particles
        if (burstParticles.isNotEmpty()) {
            val now = SystemClock.uptimeMillis()
            val durationMs = 310f
            val iter = burstParticles.iterator()
            while (iter.hasNext()) {
                val p = iter.next()
                val elapsed = (now - p.startMs).toFloat()
                if (elapsed >= durationMs) {
                    iter.remove()
                    continue
                }
                val t = elapsed / durationMs
                val eased = 1f - (1f - t) * (1f - t)
                val px = p.startX + p.driftX * eased
                val py = p.startY - p.riseY * eased
                burstPaint.color = theme.sparkleColor
                burstPaint.alpha = ((1f - t) * 235f).toInt().coerceIn(0, 255)
                burstPaint.textSize = dp(p.sizeSp * (0.9f + 0.3f * (1f - t)))
                canvas.drawText(p.glyph, px, py, burstPaint)
            }
            if (burstParticles.isNotEmpty()) {
                postInvalidateOnAnimation()
            }
        }

        // Cute Pop-up Key Preview Bubble (shows Shift glyph + sparkle when swiped up!)
        val pk = pressedKey
        if (popupPreviewEnabled && pk != null && activeAltsKey == null &&
            pk.spec.action == KeyAction.CHAR
        ) {
            val bubbleW = maxOf(pk.rect.width() * 1.32f, dp(46f))
            val bubbleH = dp(50f)
            val cx = pk.rect.centerX().coerceIn(bubbleW / 2f + dp(4f), width - bubbleW / 2f - dp(4f))
            val bBottom = (pk.rect.top - dp(5f)).coerceAtLeast(bubbleH + dp(2f))
            val bRect = RectF(cx - bubbleW / 2f, bBottom - bubbleH, cx + bubbleW / 2f, bBottom)

            popupPaint.color = theme.keyShadow
            canvas.drawRoundRect(
                RectF(bRect.left, bRect.top + dp(2.5f), bRect.right, bRect.bottom + dp(2.5f)),
                dp(15f), dp(15f), popupPaint,
            )
            popupPaint.color = theme.accentBg
            canvas.drawRoundRect(bRect, dp(15f), dp(15f), popupPaint)

            popupTextPaint.color = theme.accentText
            popupTextPaint.textSize = dp(23f * fontMul.coerceIn(0.9f, 1.2f))
            popupTextPaint.isFakeBoldText = true
            val pfm = popupTextPaint.fontMetrics
            val previewShift = shifted || swipeUpShiftTriggered
            val txt = if (previewShift) pk.spec.shiftLabel else pk.spec.label
            canvas.drawText(txt, bRect.centerX(), bRect.centerY() - (pfm.ascent + pfm.descent) / 2f, popupTextPaint)

            if (swipeUpShiftTriggered) {
                hintPaint.color = theme.accentText
                hintPaint.textSize = dp(8.5f)
                canvas.drawText("⇧", bRect.right - dp(5f), bRect.top + dp(11f), hintPaint)
            }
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
            canvas.drawRoundRect(
                RectF(stripRect.left, stripRect.top + dp(3f), stripRect.right, stripRect.bottom + dp(3f)),
                dp(14f), dp(14f), popupPaint,
            )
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
        // Adaptive Touch Correction: gently pull slightly off-center strikes using calibrated EMA
        val tc = touchCorrector
        if (tc != null && !learningPaused) {
            for (box in keyBoxes) {
                if (y in box.rect.top..box.rect.bottom && box.spec.action == KeyAction.CHAR) {
                    val adjX = tc.adjustedX(x, box.rect.width(), box.spec.output)
                    if (box.rect.contains(adjX, y)) return box
                }
            }
        }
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

    private fun commitPressedKey(pk: KeyBox, forceShift: Boolean) {
        if (pk.spec.action == KeyAction.BACKSPACE) {
            if (backspaceRepeatCount == 0) {
                listener?.onBackspaceTick(fastBurst = false)
            }
            backspaceRepeatCount = 0
        } else if (pk.spec.action == KeyAction.CHAR) {
            val shifted = forceShift || shiftState != ShiftState.OFF
            val text = if (shifted) pk.spec.shiftOutput else pk.spec.output
            spawnCuteBurst(pk)
            listener?.onKeyCommit(text, isSpecial = pk.spec.isSpecial)
        } else {
            if (pk.spec.action == KeyAction.ENTER) spawnCuteBurst(pk)
            listener?.onActionKey(pk.spec.action)
        }
    }

    private fun beginPressForPointer(pointerId: Int, x: Float, y: Float) {
        activePointerId = pointerId
        downX = x
        downY = y
        lastTouchX = x
        lastTouchY = y
        spaceLastX = x
        spaceGlideActive = false
        swipeUpShiftTriggered = false
        activeAltsKey = null
        altCellRects.clear()
        pressedKey = findKeyAt(x, y)
        val pk = pressedKey
        if (pk != null) {
            when {
                pk.spec.action == KeyAction.BACKSPACE -> handler.postDelayed(longPressRunnable, 320L)
                pk.spec.action == KeyAction.SPACE -> handler.postDelayed(longPressRunnable, 420L)
                pk.spec.action == KeyAction.SWITCH_LANG -> handler.postDelayed(longPressRunnable, 380L)
                pk.spec.alts.isNotEmpty() -> handler.postDelayed(longPressRunnable, 360L)
            }
        }
        invalidate()
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        val actionIndex = event.actionIndex
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                val x = event.getX(0)
                val y = event.getY(0)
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
                beginPressForPointer(event.getPointerId(0), x, y)
                return true
            }

            // Fast 2-Thumb Multi-Touch Key Rollover!
            // Immediately commits Thumb 1's key when Thumb 2 taps the next key.
            MotionEvent.ACTION_POINTER_DOWN -> {
                val prevKey = pressedKey
                val prevForceShift = swipeUpShiftTriggered
                if (prevKey != null && activeAltsKey == null && !spaceGlideActive) {
                    handler.removeCallbacks(longPressRunnable)
                    handler.removeCallbacks(backspaceRepeatRunnable)
                    commitPressedKey(prevKey, prevForceShift)
                }
                val newPointerId = event.getPointerId(actionIndex)
                beginPressForPointer(newPointerId, event.getX(actionIndex), event.getY(actionIndex))
                return true
            }

            MotionEvent.ACTION_MOVE -> {
                val pIdx = event.findPointerIndex(activePointerId)
                if (pIdx < 0) return true
                val x = event.getX(pIdx)
                val y = event.getY(pIdx)
                lastTouchX = x
                lastTouchY = y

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
                        handler.removeCallbacks(longPressRunnable)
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

                // Swipe-Up-for-Shift Gesture! Flicking upward on any char key types its Shift letter!
                if (swipeUpForShift && pk != null && pk.spec.action == KeyAction.CHAR &&
                    pk.spec.shiftOutput != pk.spec.output
                ) {
                    val dyUp = downY - y
                    val dx = abs(x - downX)
                    if (!swipeUpShiftTriggered && dyUp > dp(22f) && dyUp > dx * 1.15f) {
                        swipeUpShiftTriggered = true
                        handler.removeCallbacks(longPressRunnable)
                        invalidate()
                        return true
                    } else if (swipeUpShiftTriggered && dyUp < dp(10f)) {
                        swipeUpShiftTriggered = false
                        invalidate()
                        return true
                    }
                }

                // Smooth slide to adjacent key horizontally if user corrects finger aim
                if (!swipeUpShiftTriggered && pk != null && pk.spec.action != KeyAction.BACKSPACE &&
                    abs(x - downX) > dp(24f)
                ) {
                    val hovered = findKeyAt(x, y)
                    if (hovered != null && hovered != pk) {
                        handler.removeCallbacks(longPressRunnable)
                        pressedKey = hovered
                        downX = x
                        downY = y
                        if (hovered.spec.alts.isNotEmpty()) {
                            handler.postDelayed(longPressRunnable, 360L)
                        }
                        invalidate()
                    }
                }
                return true
            }

            MotionEvent.ACTION_POINTER_UP -> {
                val liftedId = event.getPointerId(actionIndex)
                if (liftedId == activePointerId) {
                    finishActivePress()
                }
                return true
            }

            MotionEvent.ACTION_UP -> {
                val liftedId = event.getPointerId(actionIndex)
                if (liftedId == activePointerId || pressedKey != null) {
                    finishActivePress()
                }
                return true
            }

            MotionEvent.ACTION_CANCEL -> {
                handler.removeCallbacks(longPressRunnable)
                handler.removeCallbacks(backspaceRepeatRunnable)
                activePointerId = MotionEvent.INVALID_POINTER_ID
                pressedKey = null
                swipeUpShiftTriggered = false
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

    private fun finishActivePress() {
        handler.removeCallbacks(longPressRunnable)
        handler.removeCallbacks(backspaceRepeatRunnable)
        activePointerId = MotionEvent.INVALID_POINTER_ID

        val ak = activeAltsKey
        if (ak != null && activeAltIndex in ak.spec.alts.indices) {
            val altText = ak.spec.alts[activeAltIndex]
            val burstBox = ak
            activeAltsKey = null
            altCellRects.clear()
            pressedKey = null
            swipeUpShiftTriggered = false
            invalidate()
            spawnCuteBurst(burstBox)
            listener?.onKeyCommit(altText, isSpecial = false)
            return
        }

        val pk = pressedKey
        val forceShift = swipeUpShiftTriggered
        pressedKey = null
        swipeUpShiftTriggered = false
        invalidate()

        if (pk != null && !spaceGlideActive) {
            if (!learningPaused && pk.spec.action == KeyAction.CHAR && pk.rect.width() > 8f && pk.rect.height() > 8f) {
                val nx = (lastTouchX - pk.rect.centerX()) / pk.rect.width()
                val ny = (lastTouchY - pk.rect.centerY()) / pk.rect.height()
                touchCorrector?.recordTapDelta(pk.spec.output, nx, ny)
            }
            commitPressedKey(pk, forceShift)
        }
        spaceGlideActive = false
    }

    companion object {
        private val BURST_GLYPHS = arrayOf("♡", "✦", "✿", "⋆", "♥", "✧")
    }
}
