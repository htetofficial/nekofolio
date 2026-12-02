package com.nekofolio.keyboard.ime

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.os.SystemClock
import android.view.View
import com.nekofolio.keyboard.model.KeyboardTheme
import com.nekofolio.keyboard.model.NekoThemes

/**
 * Adorable live peeking Mini Neko Kitten Mascot for the keyboard toolbar 🐱🎀.
 * Perks her ears, winks happily (^ ◡ ^), and blushes rosy pink whenever you type!
 */
class MiniNekoMascotView(context: Context) : View(context) {

    private var theme: KeyboardTheme = NekoThemes.ALL.first()
    private var happyUntilMs: Long = 0L

    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val earPath = Path()
    private val smilePath = Path()
    private val arcRect = RectF()

    fun setTheme(newTheme: KeyboardTheme) {
        theme = newTheme
        invalidate()
    }

    fun pulseHappy() {
        happyUntilMs = SystemClock.uptimeMillis() + 340L
        invalidate()
        postDelayed({ invalidate() }, 360L)
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        val happy = SystemClock.uptimeMillis() < happyUntilMs
        val cx = w * 0.5f
        val cy = h * (if (happy) 0.56f else 0.60f)
        val rx = w * 0.36f
        val ry = h * 0.33f
        val sw = (w * 0.055f).coerceAtLeast(1.8f)

        val headFill = if (theme.isDark) Color.parseColor("#FFF4FA") else Color.WHITE
        val earInner = theme.sparkleColor
        val outline = theme.accentBg
        val ink = Color.parseColor("#4A1D35")

        // Left & right pointy kitten ears
        fun drawEar(sign: Float) {
            earPath.reset()
            val earLift = if (happy) h * 0.04f else 0f
            earPath.moveTo(cx + sign * rx * 0.82f, cy - ry * 0.25f)
            earPath.lineTo(cx + sign * rx * 0.96f, cy - ry * 1.48f - earLift)
            earPath.lineTo(cx + sign * rx * 0.16f, cy - ry * 0.88f)
            earPath.close()
            fillPaint.color = headFill
            canvas.drawPath(earPath, fillPaint)
            strokePaint.color = outline
            strokePaint.strokeWidth = sw
            canvas.drawPath(earPath, strokePaint)

            // Pink inner ear
            earPath.reset()
            earPath.moveTo(cx + sign * rx * 0.72f, cy - ry * 0.42f)
            earPath.lineTo(cx + sign * rx * 0.82f, cy - ry * 1.18f - earLift)
            earPath.lineTo(cx + sign * rx * 0.34f, cy - ry * 0.82f)
            earPath.close()
            fillPaint.color = earInner
            fillPaint.alpha = 180
            canvas.drawPath(earPath, fillPaint)
            fillPaint.alpha = 255
        }
        drawEar(-1f)
        drawEar(1f)

        // Round chubby kitten head
        fillPaint.color = headFill
        canvas.drawOval(cx - rx, cy - ry, cx + rx, cy + ry, fillPaint)
        strokePaint.color = outline
        strokePaint.strokeWidth = sw
        canvas.drawOval(cx - rx, cy - ry, cx + rx, cy + ry, strokePaint)

        // Tiny cute ribbon bow on right ear
        val bx = cx + rx * 0.62f
        val by = cy - ry * 0.92f
        val br = rx * 0.24f
        fillPaint.color = theme.accentBg
        canvas.drawCircle(bx - br * 0.75f, by, br * 0.62f, fillPaint)
        canvas.drawCircle(bx + br * 0.75f, by, br * 0.62f, fillPaint)
        fillPaint.color = Color.WHITE
        canvas.drawCircle(bx, by, br * 0.34f, fillPaint)

        // Rosy blushing cheeks
        fillPaint.color = theme.sparkleColor
        fillPaint.alpha = if (happy) 210 else 130
        canvas.drawOval(cx - rx * 0.76f, cy + ry * 0.04f, cx - rx * 0.34f, cy + ry * 0.34f, fillPaint)
        canvas.drawOval(cx + rx * 0.34f, cy + ry * 0.04f, cx + rx * 0.76f, cy + ry * 0.34f, fillPaint)
        fillPaint.alpha = 255

        // Eyes (sparkly dots normally, happy ^ ^ curved winks when typing!)
        strokePaint.color = ink
        strokePaint.strokeWidth = sw * 0.95f
        val eyeY = cy - ry * 0.08f
        val eyeOffset = rx * 0.36f
        if (happy) {
            val er = rx * 0.16f
            arcRect.set(cx - eyeOffset - er, eyeY - er * 0.6f, cx - eyeOffset + er, eyeY + er * 1.1f)
            canvas.drawArc(arcRect, 200f, 140f, false, strokePaint)
            arcRect.set(cx + eyeOffset - er, eyeY - er * 0.6f, cx + eyeOffset + er, eyeY + er * 1.1f)
            canvas.drawArc(arcRect, 200f, 140f, false, strokePaint)
        } else {
            fillPaint.color = ink
            val er = rx * 0.14f
            canvas.drawCircle(cx - eyeOffset, eyeY, er, fillPaint)
            canvas.drawCircle(cx + eyeOffset, eyeY, er, fillPaint)
            // Kawaii white eye shine
            fillPaint.color = Color.WHITE
            canvas.drawCircle(cx - eyeOffset - er * 0.28f, eyeY - er * 0.28f, er * 0.36f, fillPaint)
            canvas.drawCircle(cx + eyeOffset - er * 0.28f, eyeY - er * 0.28f, er * 0.36f, fillPaint)
        }

        // Cute tiny 'ω' cat mouth
        smilePath.reset()
        val my = cy + ry * 0.18f
        val mw = rx * 0.18f
        smilePath.moveTo(cx - mw, my)
        smilePath.quadTo(cx - mw * 0.5f, my + ry * 0.22f, cx, my + ry * 0.05f)
        smilePath.quadTo(cx + mw * 0.5f, my + ry * 0.22f, cx + mw, my)
        strokePaint.color = ink
        strokePaint.strokeWidth = sw * 0.75f
        canvas.drawPath(smilePath, strokePaint)
    }
}
