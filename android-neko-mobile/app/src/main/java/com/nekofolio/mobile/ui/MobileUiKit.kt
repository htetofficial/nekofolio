package com.nekofolio.mobile.ui

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.widget.SwitchCompat
import com.nekofolio.mobile.model.MobileTheme

/**
 * Shared Mobile-First UI primitives for NekoMobile v1.1.0.
 */
class MobileUiKit(
    private val context: Context,
    val myanmarTypeface: Typeface,
) {
    val density get() = context.resources.displayMetrics.density
    fun dp(v: Float): Int = (v * density).toInt()

    fun roundedBg(fill: Int, radiusDp: Float, strokeColor: Int? = null, strokeDp: Float = 1f): GradientDrawable =
        GradientDrawable().apply {
            cornerRadius = dp(radiusDp).toFloat()
            setColor(fill)
            if (strokeColor != null) setStroke(dp(strokeDp), strokeColor)
        }

    fun card(t: MobileTheme, padDp: Float = 14f): LinearLayout = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(padDp), dp(padDp), dp(padDp), dp(padDp))
        background = roundedBg(t.surface, 20f, t.border, 1f)
        elevation = dp(1.5f).toFloat()
        layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
        ).apply { bottomMargin = dp(12f) }
    }

    fun sectionTitle(text: String, t: MobileTheme): TextView = TextView(context).apply {
        this.text = text
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
        setTextColor(t.text)
        typeface = myanmarTypeface
        paint.isFakeBoldText = true
        setPadding(dp(2f), dp(4f), 0, dp(8f))
    }

    fun pillButton(
        label: String,
        bgColor: Int,
        textColor: Int,
        borderColor: Int? = null,
        onClick: () -> Unit,
    ): TextView = TextView(context).apply {
        text = label
        gravity = Gravity.CENTER
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        setTextColor(textColor)
        typeface = myanmarTypeface
        paint.isFakeBoldText = true
        setPadding(dp(13f), dp(9f), dp(13f), dp(9f))
        background = roundedBg(bgColor, 14f, borderColor, 1f)
        setOnClickListener { onClick() }
    }

    fun chip(
        label: String,
        selected: Boolean,
        t: MobileTheme,
        onClick: () -> Unit,
    ): TextView = TextView(context).apply {
        text = label
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
        setTextColor(if (selected) t.accentText else t.text)
        typeface = myanmarTypeface
        paint.isFakeBoldText = selected
        setPadding(dp(12f), dp(7f), dp(12f), dp(7f))
        background = roundedBg(if (selected) t.accent else t.surface, 99f, if (selected) t.accent else t.border, 1f)
        layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
        ).apply { marginEnd = dp(7f) }
        setOnClickListener { onClick() }
    }

    fun inputBox(hintText: String, initialValue: String, t: MobileTheme, multiLine: Boolean = false): EditText =
        EditText(context).apply {
            hint = hintText
            setText(initialValue)
            setTextColor(t.text)
            setHintTextColor(t.muted)
            typeface = myanmarTypeface
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
            setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
            background = roundedBg(t.surfaceSoft, 14f, t.border, 1f)
            if (multiLine) {
                minLines = 3
                gravity = Gravity.TOP or Gravity.START
            } else {
                maxLines = 1
            }
        }

    fun switchRow(
        title: String,
        subtitle: String,
        checked: Boolean,
        t: MobileTheme,
        onToggle: (Boolean) -> Unit,
    ): LinearLayout = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(0, dp(8f), 0, dp(8f))
        val col = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(10f)
            }
        }
        col.addView(TextView(context).apply {
            text = title
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTextColor(t.text)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
        })
        if (subtitle.isNotBlank()) {
            col.addView(TextView(context).apply {
                text = subtitle
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.muted)
                typeface = myanmarTypeface
                setPadding(0, dp(2f), 0, 0)
            })
        }
        addView(col)
        addView(SwitchCompat(context).apply {
            isChecked = checked
            setOnCheckedChangeListener { _, isNow -> onToggle(isNow) }
        })
    }

    fun formatBytes(bytes: Long): String = when {
        bytes < 1024L -> "$bytes B"
        bytes < 1024L * 1024L -> String.format("%.1f KB", bytes / 1024.0)
        else -> String.format("%.2f MB", bytes / (1024.0 * 1024.0))
    }

    fun safeColor(hex: String, fallback: Int): Int = try {
        Color.parseColor(hex)
    } catch (_: Exception) {
        fallback
    }
}
