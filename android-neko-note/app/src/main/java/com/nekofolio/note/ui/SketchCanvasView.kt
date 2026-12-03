package com.nekofolio.note.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.view.MotionEvent
import android.view.View

class SketchCanvasView(context: Context) : View(context) {
    private data class Stroke(val path: Path, val paint: Paint)

    private val strokes = mutableListOf<Stroke>()
    private var currentPath: Path? = null
    private var currentPaint: Paint? = null
    private var lastX = 0f
    private var lastY = 0f
    private var baseBitmap: Bitmap? = null

    var paperColor: Int = Color.parseColor("#FFFDF9")
        set(value) {
            field = value
            invalidate()
        }

    var strokeColor: Int = Color.parseColor("#18181B")
    var strokeWidthPx: Float = 8f
    var toolMode: ToolMode = ToolMode.PEN
    var onStrokeCommitted: (() -> Unit)? = null

    enum class ToolMode { PEN, HIGHLIGHTER, ERASER }

    private val gridPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#1A94A3B8")
        strokeWidth = 2f
    }

    fun loadExistingBitmap(bmp: Bitmap?) {
        baseBitmap = bmp?.copy(Bitmap.Config.ARGB_8888, false)
        strokes.clear()
        invalidate()
    }

    fun hasContent(): Boolean = baseBitmap != null || strokes.isNotEmpty()

    fun undo(): Boolean {
        if (strokes.isEmpty()) return false
        strokes.removeAt(strokes.lastIndex)
        invalidate()
        onStrokeCommitted?.invoke()
        return true
    }

    fun clearAll() {
        baseBitmap = null
        strokes.clear()
        currentPath = null
        invalidate()
        onStrokeCommitted?.invoke()
    }

    fun exportBitmap(): Bitmap {
        val w = width.coerceAtLeast(800)
        val h = height.coerceAtLeast(600)
        val out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(out)
        drawScene(c, w, h)
        return out
    }

    private fun makeActivePaint(): Paint {
        return Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
            when (toolMode) {
                ToolMode.PEN -> {
                    color = strokeColor
                    strokeWidth = strokeWidthPx
                    alpha = 255
                }
                ToolMode.HIGHLIGHTER -> {
                    color = strokeColor
                    strokeWidth = strokeWidthPx * 2.8f
                    alpha = 95
                }
                ToolMode.ERASER -> {
                    color = paperColor
                    strokeWidth = strokeWidthPx * 3.4f
                    alpha = 255
                }
            }
        }
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        drawScene(canvas, width, height)
    }

    private fun drawScene(canvas: Canvas, w: Int, h: Int) {
        canvas.drawColor(paperColor)
        // Subtle dot-grid paper guide
        val step = 48f
        var y = step
        while (y < h) {
            var x = step
            while (x < w) {
                canvas.drawCircle(x, y, 2f, gridPaint)
                x += step
            }
            y += step
        }
        baseBitmap?.let { bmp ->
            val dst = RectF(0f, 0f, w.toFloat(), h.toFloat())
            canvas.drawBitmap(bmp, null, dst, null)
        }
        for (s in strokes) {
            canvas.drawPath(s.path, s.paint)
        }
        val cp = currentPath
        val cPaint = currentPaint
        if (cp != null && cPaint != null) {
            canvas.drawPath(cp, cPaint)
        }
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        val x = event.x
        val y = event.y
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                parent?.requestDisallowInterceptTouchEvent(true)
                val p = Path().apply { moveTo(x, y) }
                currentPath = p
                currentPaint = makeActivePaint()
                lastX = x
                lastY = y
                invalidate()
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                val p = currentPath ?: return false
                val midX = (lastX + x) / 2f
                val midY = (lastY + y) / 2f
                p.quadTo(lastX, lastY, midX, midY)
                lastX = x
                lastY = y
                invalidate()
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                val p = currentPath
                val paint = currentPaint
                if (p != null && paint != null) {
                    p.lineTo(x, y)
                    strokes.add(Stroke(p, paint))
                    onStrokeCommitted?.invoke()
                }
                currentPath = null
                currentPaint = null
                parent?.requestDisallowInterceptTouchEvent(false)
                invalidate()
                return true
            }
        }
        return super.onTouchEvent(event)
    }
}
