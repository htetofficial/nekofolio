package com.nekofolio.type.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.view.View
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/**
 * Dual-mode Scenic Canvas View for NekoType Android:
 * - overlayOnly = false: sky gradient, parallax hills, farmland barn/crops, pine forest, 3D ocean waves, Mt. Fuji
 * - overlayOnly = true: foreground falling raindrops, drifting wind leaves/petals & live touch ripples OVER glass cards
 */
class ScenicBackdropView(
    context: Context,
    private val overlayOnly: Boolean = false
) : View(context) {

    private data class Particle(
        var x: Float,
        var y: Float,
        var size: Float,
        var vx: Float,
        var vy: Float,
        var phase: Float,
        var alpha: Int
    )

    private data class Splash(var x: Float, var y: Float, var r: Float, var maxR: Float, var alpha: Int, val color: Int)

    private data class TouchFloater(
        var x: Float,
        var y: Float,
        var vx: Float,
        var vy: Float,
        var size: Float,
        var rot: Float,
        var alpha: Int,
        val color: Int
    )

    private var themeId: String = "liquid-glass"
    private var tick: Long = 0L

    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND }
    private val wavePath = Path()

    private val rng = Random(42)
    private val drops = List(48) { Particle(0f, 0f, 16f, -1.6f, 11f, 0f, 95) }
    private val splashes = mutableListOf<Splash>()
    private val touchFloaters = mutableListOf<TouchFloater>()
    private val breezes = List(10) { Particle(0f, 0f, 95f, 3.2f, 0f, rng.nextFloat() * 6.28f, 44) }
    private val floaters = List(24) { Particle(0f, 0f, 7f, 1.4f, 1.0f, rng.nextFloat() * 6.28f, 105) }

    fun setTheme(newTheme: String) {
        if (themeId != newTheme) {
            themeId = newTheme
            splashes.clear()
            touchFloaters.clear()
            invalidate()
        }
    }

    fun triggerTouchFx(x: Float, y: Float, isTap: Boolean) {
        if (!overlayOnly || themeId == "minimal") return
        when (themeId) {
            "water", "water-3d" -> {
                val c = if (themeId == "water-3d") Color.rgb(56, 189, 248) else Color.rgb(14, 165, 233)
                splashes.add(Splash(x, y, if (isTap) 8f else 4f, if (isTap) 85f else 48f, if (isTap) 165 else 110, c))
            }
            "forest", "farmland" -> {
                val c = if (themeId == "forest") Color.rgb(16, 185, 129) else Color.rgb(245, 158, 11)
                val count = if (isTap) 5 else 2
                repeat(count) {
                    touchFloaters.add(
                        TouchFloater(
                            x, y,
                            0.6f + rng.nextFloat() * 2.4f,
                            -1.5f + rng.nextFloat() * 2.6f,
                            5f + rng.nextFloat() * 5f,
                            rng.nextFloat() * 360f,
                            if (isTap) 165 else 120,
                            c
                        )
                    )
                }
            }
            "anime", "japan" -> {
                val c = if (themeId == "japan") Color.rgb(225, 29, 72) else Color.rgb(244, 114, 182)
                val count = if (isTap) 5 else 2
                repeat(count) {
                    touchFloaters.add(
                        TouchFloater(
                            x, y,
                            -1.0f + rng.nextFloat() * 2.8f,
                            -1.2f + rng.nextFloat() * 2.5f,
                            5f + rng.nextFloat() * 5.5f,
                            rng.nextFloat() * 360f,
                            if (isTap) 170 else 125,
                            c
                        )
                    )
                }
            }
            else -> {
                if (isTap) splashes.add(Splash(x, y, 6f, 64f, 125, Color.rgb(99, 102, 241)))
            }
        }
        if (splashes.size > 32) splashes.removeAt(0)
        if (touchFloaters.size > 48) touchFloaters.removeAt(0)
        postInvalidateOnAnimation()
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (w <= 0 || h <= 0) return
        drops.forEach {
            it.x = rng.nextFloat() * (w + 120f)
            it.y = rng.nextFloat() * h
            it.size = 14f + rng.nextFloat() * 14f
            it.vy = 10f + rng.nextFloat() * 7f
            it.vx = -1.8f - rng.nextFloat() * 0.8f
        }
        breezes.forEach {
            it.x = rng.nextFloat() * w
            it.y = h * (0.15f + rng.nextFloat() * 0.7f)
            it.size = 75f + rng.nextFloat() * 90f
            it.vx = 2.5f + rng.nextFloat() * 2.5f
        }
        floaters.forEach {
            it.x = rng.nextFloat() * w
            it.y = rng.nextFloat() * h
            it.size = 5f + rng.nextFloat() * 7f
            it.vx = 0.8f + rng.nextFloat() * 1.4f
            it.vy = 0.6f + rng.nextFloat() * 1.1f
        }
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        tick++
        if (!overlayOnly) {
            drawSkyGradient(canvas, w, h)
            if (themeId != "minimal") {
                when (themeId) {
                    "water-3d" -> drawOceanWavesAndBubbles(canvas, w, h)
                    "water" -> drawOceanWavesAndBubbles(canvas, w, h, shallowAlpha = true)
                    "forest" -> drawForestHills(canvas, w, h)
                    "farmland" -> drawFarmlandHillsAndCrops(canvas, w, h)
                    "anime" -> drawAnimeSkyHills(canvas, w, h)
                    "japan" -> drawJapanFujiTorii(canvas, w, h)
                    else -> drawLiquidGlassOrbs(canvas, w, h)
                }
                postInvalidateOnAnimation()
            }
        } else if (themeId != "minimal") {
            when (themeId) {
                "water" -> drawForegroundRain(canvas, w, h)
                "water-3d" -> drawWindStreaks(canvas, w, h, Color.argb(46, 56, 189, 248))
                "forest" -> drawForegroundLeaves(canvas, w, h, Color.argb(90, 16, 185, 129), Color.argb(46, 16, 185, 129))
                "farmland" -> drawForegroundLeaves(canvas, w, h, Color.argb(105, 245, 158, 11), Color.argb(56, 217, 119, 6))
                "anime" -> drawForegroundLeaves(canvas, w, h, Color.argb(105, 244, 114, 182), Color.argb(50, 244, 114, 182))
                "japan" -> drawForegroundLeaves(canvas, w, h, Color.argb(95, 225, 29, 72), Color.argb(42, 225, 29, 72))
            }
            drawSplashesAndTouchFloaters(canvas)
            postInvalidateOnAnimation()
        }
    }

    private fun drawSkyGradient(canvas: Canvas, w: Float, h: Float) {
        val (topColor, bottomColor) = when (themeId) {
            "water" -> Color.parseColor("#BAE6FD") to Color.parseColor("#E0F2FE")
            "water-3d" -> Color.parseColor("#BAE6FD") to Color.parseColor("#7DD3FC")
            "forest" -> Color.parseColor("#BBF7D0") to Color.parseColor("#A7F3D0")
            "farmland" -> Color.parseColor("#FEF08A") to Color.parseColor("#D9F99D")
            "anime" -> Color.parseColor("#FBCFE8") to Color.parseColor("#BFDBFE")
            "japan" -> Color.parseColor("#F5EFE4") to Color.parseColor("#E5ECE4")
            "minimal" -> Color.parseColor("#F8FAFC") to Color.parseColor("#F1F5F9")
            else -> Color.parseColor("#E0E7FF") to Color.parseColor("#E0F2FE")
        }
        fillPaint.shader = LinearGradient(0f, 0f, w * 0.4f, h, topColor, bottomColor, Shader.TileMode.CLAMP)
        canvas.drawRect(0f, 0f, w, h, fillPaint)
        fillPaint.shader = null
    }

    private fun drawWindStreaks(canvas: Canvas, w: Float, h: Float, color: Int) {
        strokePaint.color = color
        strokePaint.strokeWidth = 2.2f
        breezes.forEach { b ->
            b.x += b.vx
            b.phase += 0.04f
            if (b.x > w + b.size) {
                b.x = -b.size
                b.y = h * (0.14f + rng.nextFloat() * 0.72f)
            }
            val y0 = b.y + sin(b.phase) * 10f
            val y1 = b.y + cos(b.phase) * 10f
            wavePath.reset()
            wavePath.moveTo(b.x, y0)
            wavePath.quadTo(b.x + b.size * 0.5f, y0 - 12f, b.x + b.size, y1)
            canvas.drawPath(wavePath, strokePaint)
        }
    }

    private fun drawForegroundRain(canvas: Canvas, w: Float, h: Float) {
        drawWindStreaks(canvas, w, h, Color.argb(42, 14, 165, 233))
        strokePaint.strokeWidth = 2.4f
        val groundMin = h * 0.70f
        drops.forEach { d ->
            d.x += d.vx
            d.y += d.vy
            if (d.y > h * 0.96f || (d.y > groundMin && rng.nextFloat() < 0.08f)) {
                if (splashes.size < 28) splashes.add(Splash(d.x, d.y, 4f, 28f, 115, Color.rgb(14, 165, 233)))
                d.x = rng.nextFloat() * (w + 140f)
                d.y = -20f
            }
            strokePaint.color = Color.argb(d.alpha, 2, 132, 199)
            canvas.drawLine(d.x, d.y, d.x + d.vx * 1.4f, d.y + d.size, strokePaint)
        }
    }

    private fun drawSplashesAndTouchFloaters(canvas: Canvas) {
        strokePaint.strokeWidth = 2.2f
        val iter = splashes.iterator()
        while (iter.hasNext()) {
            val s = iter.next()
            s.r += 1.6f
            s.alpha = (s.alpha * 0.91f).toInt()
            if (s.alpha < 8 || s.r > s.maxR) {
                iter.remove()
            } else {
                strokePaint.color = Color.argb(s.alpha, Color.red(s.color), Color.green(s.color), Color.blue(s.color))
                canvas.drawOval(RectF(s.x - s.r, s.y - s.r * 0.45f, s.x + s.r, s.y + s.r * 0.45f), strokePaint)
            }
        }
        val fIter = touchFloaters.iterator()
        while (fIter.hasNext()) {
            val f = fIter.next()
            f.x += f.vx
            f.y += f.vy
            f.rot += 4f
            f.alpha = (f.alpha * 0.93f).toInt()
            if (f.alpha < 10) {
                fIter.remove()
            } else {
                fillPaint.color = Color.argb(f.alpha, Color.red(f.color), Color.green(f.color), Color.blue(f.color))
                canvas.save()
                canvas.translate(f.x, f.y)
                canvas.rotate(f.rot)
                canvas.drawOval(RectF(-f.size, -f.size * 0.48f, f.size, f.size * 0.48f), fillPaint)
                canvas.restore()
            }
        }
    }

    private fun drawOceanWavesAndBubbles(canvas: Canvas, w: Float, h: Float, shallowAlpha: Boolean = false) {
        for (layer in 0..2) {
            val mult = if (shallowAlpha) 0.55f else 1f
            fillPaint.color = when (layer) {
                0 -> Color.argb((65 * mult).toInt(), 14, 165, 233)
                1 -> Color.argb((80 * mult).toInt(), 56, 189, 248)
                else -> Color.argb((72 * mult).toInt(), 2, 132, 199)
            }
            val baseY = h * (0.64f + layer * 0.08f)
            val freq = 0.012f + layer * 0.004f
            val speed = (tick * (0.04f + layer * 0.015f))
            wavePath.reset()
            wavePath.moveTo(0f, h)
            wavePath.lineTo(0f, baseY)
            var x = 0f
            while (x <= w + 32f) {
                val y = baseY + sin(x * freq + speed) * (18f - layer * 3f)
                wavePath.lineTo(x, y)
                x += 28f
            }
            wavePath.lineTo(w, h)
            wavePath.close()
            canvas.drawPath(wavePath, fillPaint)
        }
        if (!shallowAlpha) {
            floaters.forEach { b ->
                b.y -= b.vy
                b.phase += 0.05f
                if (b.y < -20f) {
                    b.y = h + 20f
                    b.x = rng.nextFloat() * w
                }
                val bx = b.x + sin(b.phase) * 8f
                strokePaint.color = Color.argb(120, 14, 165, 233)
                strokePaint.strokeWidth = 2f
                canvas.drawCircle(bx, b.y, b.size * 1.4f, strokePaint)
                fillPaint.color = Color.argb(150, 255, 255, 255)
                canvas.drawCircle(bx - b.size * 0.4f, b.y - b.size * 0.4f, b.size * 0.32f, fillPaint)
            }
        }
    }

    private fun drawForestHills(canvas: Canvas, w: Float, h: Float) {
        fillPaint.color = Color.argb(80, 16, 185, 129)
        wavePath.reset()
        wavePath.moveTo(0f, h)
        wavePath.lineTo(0f, h * 0.68f)
        wavePath.quadTo(w * 0.35f, h * 0.54f, w * 0.7f, h * 0.68f)
        wavePath.quadTo(w * 0.88f, h * 0.74f, w, h * 0.64f)
        wavePath.lineTo(w, h)
        wavePath.close()
        canvas.drawPath(wavePath, fillPaint)
    }

    private fun drawFarmlandHillsAndCrops(canvas: Canvas, w: Float, h: Float) {
        fillPaint.color = Color.argb(95, 132, 204, 22)
        wavePath.reset()
        wavePath.moveTo(0f, h)
        wavePath.lineTo(0f, h * 0.66f)
        wavePath.quadTo(w * 0.35f, h * 0.56f, w * 0.72f, h * 0.66f)
        wavePath.quadTo(w * 0.9f, h * 0.70f, w, h * 0.64f)
        wavePath.lineTo(w, h)
        wavePath.close()
        canvas.drawPath(wavePath, fillPaint)

        fillPaint.color = Color.argb(95, 234, 179, 8)
        wavePath.reset()
        wavePath.moveTo(0f, h)
        wavePath.lineTo(0f, h * 0.78f)
        wavePath.quadTo(w * 0.5f, h * 0.70f, w, h * 0.78f)
        wavePath.lineTo(w, h)
        wavePath.close()
        canvas.drawPath(wavePath, fillPaint)

        strokePaint.color = Color.argb(150, 217, 119, 6)
        strokePaint.strokeWidth = 3.2f
        val sway = sin(tick * 0.06f) * 16f
        var x = 28f
        while (x < w) {
            canvas.drawLine(x, h, x + sway, h - 68f, strokePaint)
            x += 42f
        }
    }

    private fun drawForegroundLeaves(canvas: Canvas, w: Float, h: Float, fillC: Int, windC: Int) {
        drawWindStreaks(canvas, w, h, windC)
        fillPaint.color = fillC
        floaters.forEach { lf ->
            lf.x += lf.vx
            lf.y += lf.vy * 0.7f
            if (lf.x > w + 24f || lf.y > h + 24f) {
                lf.x = rng.nextFloat() * w * 0.6f - 20f
                lf.y = -15f
            }
            canvas.save()
            canvas.translate(lf.x, lf.y)
            canvas.rotate((tick + lf.phase * 40f) % 360f)
            canvas.drawOval(RectF(-lf.size, -lf.size * 0.48f, lf.size, lf.size * 0.48f), fillPaint)
            canvas.restore()
        }
    }

    private fun drawAnimeSkyHills(canvas: Canvas, w: Float, h: Float) {
        fillPaint.color = Color.argb(72, 168, 85, 247)
        wavePath.reset()
        wavePath.moveTo(0f, h)
        wavePath.lineTo(0f, h * 0.70f)
        wavePath.quadTo(w * 0.4f, h * 0.56f, w * 0.8f, h * 0.70f)
        wavePath.lineTo(w, h * 0.65f)
        wavePath.lineTo(w, h)
        wavePath.close()
        canvas.drawPath(wavePath, fillPaint)
    }

    private fun drawJapanFujiTorii(canvas: Canvas, w: Float, h: Float) {
        fillPaint.color = Color.argb(68, 225, 29, 72)
        canvas.drawCircle(w * 0.78f, h * 0.25f, w * 0.09f, fillPaint)

        fillPaint.color = Color.argb(66, 71, 85, 105)
        wavePath.reset()
        wavePath.moveTo(w * 0.08f, h)
        wavePath.lineTo(w * 0.36f, h * 0.62f)
        wavePath.lineTo(w * 0.48f, h * 0.62f)
        wavePath.lineTo(w * 0.78f, h)
        wavePath.close()
        canvas.drawPath(wavePath, fillPaint)
    }

    private fun drawLiquidGlassOrbs(canvas: Canvas, w: Float, h: Float) {
        floaters.take(12).forEach { o ->
            o.y -= o.vy * 0.45f
            o.phase += 0.025f
            if (o.y < -60f) {
                o.y = h + 60f
                o.x = rng.nextFloat() * w
            }
            val ox = o.x + sin(o.phase) * 14f
            fillPaint.color = Color.argb(46, 99, 102, 241)
            canvas.drawCircle(ox, o.y, o.size * 3.8f, fillPaint)
        }
    }
}
