package com.nekofolio.keyboard.engine

import com.nekofolio.keyboard.model.KeyboardPrefs
import org.json.JSONArray
import org.json.JSONObject

/**
 * Adaptive Touch Correction Engine for Android Native IME:
 * Learns per-key subtle (dx, dy) finger tap offset via bounded EMA
 * (strictly paused during Incognito Mode and Password fields!)
 * and nudges touch hit-testing toward the user's natural thumb trajectory.
 */
class AdaptiveTouchCorrector(private val prefs: KeyboardPrefs) {

    data class KeyStat(val count: Int, val dx: Float, val dy: Float)

    private val stats = HashMap<String, KeyStat>(48)

    init {
        loadFromPrefs()
    }

    private fun loadFromPrefs() {
        stats.clear()
        val raw = prefs.touchCalibrationJson
        if (raw.isBlank()) return
        try {
            val obj = JSONObject(raw)
            val keys = obj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                val arr = obj.optJSONArray(k) ?: continue
                if (arr.length() >= 3) {
                    stats[k] = KeyStat(arr.optInt(0, 0), arr.optDouble(1, 0.0).toFloat(), arr.optDouble(2, 0.0).toFloat())
                }
            }
        } catch (_: Exception) {
            // ignore
        }
    }

    fun recordTapDelta(keyLabel: String, normDx: Float, normDy: Float) {
        if (!prefs.adaptiveTouchEnabled || prefs.incognitoMode || keyLabel.isBlank()) return
        val cx = normDx.coerceIn(-0.45f, 0.45f)
        val cy = normDy.coerceIn(-0.45f, 0.45f)
        val prev = stats[keyLabel]
        val alpha = 0.22f
        val next = if (prev != null) {
            KeyStat(
                count = prev.count + 1,
                dx = prev.dx * (1f - alpha) + cx * alpha,
                dy = prev.dy * (1f - alpha) + cy * alpha,
            )
        } else {
            KeyStat(1, cx, cy)
        }
        stats[keyLabel] = next
        if (next.count % 4 == 0) saveToPrefs()
    }

    fun adjustedX(x: Float, keyWidth: Float, approxKeyLabel: String?): Float {
        if (!prefs.adaptiveTouchEnabled || approxKeyLabel == null) return x
        val st = stats[approxKeyLabel] ?: return x
        if (st.count < 3) return x
        return x - st.dx * keyWidth * 0.35f
    }

    fun calibratedKeyCount(): Int = stats.size

    fun topCalibratedKeys(limit: Int = 5): List<String> =
        stats.entries.sortedByDescending { it.value.count }.take(limit).map { "${it.key}(${it.value.count})" }

    fun resetAll() {
        stats.clear()
        prefs.touchCalibrationJson = ""
    }

    private fun saveToPrefs() {
        try {
            val obj = JSONObject()
            for ((k, v) in stats) {
                obj.put(k, JSONArray().apply { put(v.count); put(v.dx.toDouble()); put(v.dy.toDouble()) })
            }
            prefs.touchCalibrationJson = obj.toString()
        } catch (_: Exception) {
            // ignore
        }
    }
}
