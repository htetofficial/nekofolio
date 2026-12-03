package com.nekofolio.keyboard.ui

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.provider.Settings
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.GridLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.SwitchCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.nekofolio.keyboard.R
import com.nekofolio.keyboard.engine.CuteSoundEngine
import com.nekofolio.keyboard.model.KeyShape
import com.nekofolio.keyboard.model.KeyboardPrefs
import com.nekofolio.keyboard.model.KeyboardTheme
import com.nekofolio.keyboard.model.MyanmarLayoutType
import com.nekofolio.keyboard.model.NekoThemes
import com.nekofolio.keyboard.model.OneHandedMode
import com.nekofolio.keyboard.model.SoundStyle

/**
 * Kawaii Girly Companion App for Neko Keyboard v1.1.0 🐱🎀
 * Guided 2-step setup, Live test box, 6 Complete Myanmar Layouts,
 * Continuous Height/Font/Cushion Sliders, 16 Girly Themes Gallery,
 * 83,000+ Offline Word Predictor badge, Key shapes, Sounds & Quick Snippets!
 */
class MainActivity : AppCompatActivity() {

    private lateinit var prefs: KeyboardPrefs
    private val soundEngine = CuteSoundEngine()
    private var myanmarTypeface: Typeface = Typeface.DEFAULT
    private lateinit var scrollView: ScrollView
    private lateinit var rootContainer: LinearLayout
    private var insetTopPx: Int = 0
    private var insetBottomPx: Int = 0
    private var insetLeftPx: Int = 0
    private var insetRightPx: Int = 0

    private val density get() = resources.displayMetrics.density
    private fun dp(v: Float): Int = (v * density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        prefs = KeyboardPrefs(this)
        myanmarTypeface = try {
            Typeface.createFromAsset(assets, "fonts/Pyidaungsu-Regular.ttf")
        } catch (_: Exception) {
            Typeface.DEFAULT
        }

        scrollView = ScrollView(this).apply {
            isFillViewport = true
            clipToPadding = false
        }
        rootContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(18f), dp(16f), dp(36f))
        }
        scrollView.addView(rootContainer)
        setContentView(scrollView)

        ViewCompat.setOnApplyWindowInsetsListener(scrollView) { _, insets ->
            val sys = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            insetTopPx = sys.top
            insetLeftPx = sys.left
            insetRightPx = sys.right
            insetBottomPx = maxOf(sys.bottom, ime.bottom)
            rootContainer.setPadding(
                dp(16f) + insetLeftPx,
                dp(14f) + insetTopPx,
                dp(16f) + insetRightPx,
                dp(36f) + insetBottomPx,
            )
            insets
        }
        ViewCompat.requestApplyInsets(scrollView)
        renderAll()
    }

    override fun onResume() {
        super.onResume()
        renderAll()
    }

    private fun isImeEnabled(): Boolean {
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager ?: return false
        return imm.enabledInputMethodList.any { it.packageName == packageName }
    }

    private fun isImeSelected(): Boolean {
        val current = Settings.Secure.getString(contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD).orEmpty()
        return current.startsWith("$packageName/")
    }

    private fun renderAll() {
        val t = NekoThemes.byId(prefs.themeId)
        val enabled = isImeEnabled()
        val selected = isImeSelected()

        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = !t.isDark
            isAppearanceLightNavigationBars = !t.isDark
        }
        rootContainer.setPadding(
            dp(16f) + insetLeftPx,
            dp(14f) + insetTopPx,
            dp(16f) + insetRightPx,
            dp(36f) + insetBottomPx,
        )
        scrollView.background = GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(t.bgTop, t.bgBottom),
        )

        rootContainer.removeAllViews()

        // 1. CUTE HERO HEADER CARD + 83,000+ WORD BADGE
        rootContainer.addView(buildHeroCard(t, enabled, selected))

        // 2. 2-STEP ENABLE & SWITCH WIZARD
        rootContainer.addView(buildSetupCard(t, enabled, selected))

        // 3. LIVE TEST TYPING PLAYGROUND
        rootContainer.addView(buildTestBoxCard(t))

        // 4. 6 COMPLETE MYANMAR LAYOUTS SELECTOR
        rootContainer.addView(buildLayoutsCard(t))

        // 5. CONTINUOUS SIZE & COMFORT SLIDERS (Height, Key Font, Bottom Space)
        rootContainer.addView(buildSizeSlidersCard(t))

        // 6. 16 GIRLY KAWAII THEMES GALLERY
        rootContainer.addView(buildThemesSection(t))

        // 7. STYLE, SOUND, SWIPE-UP & CUTENESS CUSTOMIZATION
        rootContainer.addView(buildCustomizationCard(t))

        // 8. PERSONAL DICTIONARY & CUTE QUICK SNIPPETS
        rootContainer.addView(buildSnippetsCard(t))

        // 9. FOOTER
        rootContainer.addView(
            TextView(this).apply {
                text = "🎀 Neko Keyboard v1.2.1 · NekoMobile Sync · Gboard Default · Eng Grammar AI\n100% Offline & Private · Crafted with love in Myanmar 🐱✨"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                gravity = Gravity.CENTER
                setPadding(dp(8f), dp(16f), dp(8f), dp(8f))
            }
        )
    }

    private fun buildHeroCard(t: KeyboardTheme, enabled: Boolean, selected: Boolean): View {
        val card = makeCard(t)
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val iconImg = ImageView(this).apply {
            setImageResource(R.drawable.neko_hero_icon)
            scaleType = ImageView.ScaleType.CENTER_CROP
            clipToOutline = true
            background = GradientDrawable().apply {
                cornerRadius = dp(20f).toFloat()
                setColor(t.specialKeyBg)
            }
            layoutParams = LinearLayout.LayoutParams(dp(74f), dp(74f)).apply {
                marginEnd = dp(14f)
            }
        }
        row.addView(iconImg)

        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        col.addView(
            TextView(this).apply {
                text = "Neko Keyboard ${t.emoji}🎀"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
                setTextColor(t.keyText)
                paint.isFakeBoldText = true
            }
        )
        col.addView(
            TextView(this).apply {
                text = "v1.2.2 · Edge-to-Edge Safe + NekoMobile Sync + Gboard Default"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, dp(2f), 0, dp(6f))
            }
        )
        val statusText = when {
            selected -> "✨ Active & Ready to Type! ✓"
            enabled -> "🌸 Enabled · Tap Step 2 to Switch"
            else -> "🎀 2 Quick Steps to Activate"
        }
        col.addView(
            TextView(this).apply {
                text = statusText
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.accentText)
                paint.isFakeBoldText = true
                setPadding(dp(10f), dp(4f), dp(10f), dp(4f))
                background = roundedBg(if (selected) Color.parseColor("#10B981") else t.accentBg, 99f)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            }
        )
        row.addView(col)
        card.addView(row)

        // 83,000+ Offline Predictive Dictionary Banner
        card.addView(
            TextView(this).apply {
                text = "🧠 Smart Predict + Eng Grammar: မြန်မာစကားလုံး ၆၅,၀၀၀+ (ဆက်တိုက်ခန့်မှန်း) · English ၁၈,၀၀၀ + Grammar Rules (a/an, is/are, -ing, V3)"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.specialKeyText)
                typeface = myanmarTypeface
                setPadding(dp(10f), dp(7f), dp(10f), dp(7f))
                background = roundedBg(t.specialKeyBg, 12f)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { topMargin = dp(10f) }
            }
        )
        return card
    }

    private fun buildSetupCard(t: KeyboardTheme, enabled: Boolean, selected: Boolean): View {
        val card = makeCard(t)
        card.addView(makeCardTitle("🪄 Quick Setup · Keyboard ဖွင့်နည်း (၂ ဆင့်)", t))
        card.addView(
            TextView(this).apply {
                text = "Messenger, Telegram, Viber, Facebook နှင့် App အားလုံးမှာ Neko Keyboard သုံးနိုင်ဖို့ အောက်ကခလုတ် ၂ ခုကို အစဉ်လိုက်နှိပ်ပေးပါ။"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(12f))
            }
        )

        val btnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
        }

        val step1 = makeActionButton(
            label = if (enabled) "✓ 1. Enabled" else "1. Enable Keyboard",
            bg = if (enabled) t.specialKeyBg else t.accentBg,
            fg = if (enabled) t.specialKeyText else t.accentText,
        ) {
            soundEngine.play(prefs.soundStyle, isSpecialKey = true)
            startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(44f), 1f).apply { marginEnd = dp(8f) }
        }

        val step2 = makeActionButton(
            label = if (selected) "✓ 2. Active!" else "2. Switch to Neko",
            bg = if (selected) Color.parseColor("#10B981") else t.accentBg,
            fg = Color.WHITE,
        ) {
            soundEngine.play(prefs.soundStyle, isSpecialKey = true)
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            imm?.showInputMethodPicker()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(44f), 1f)
        }

        btnRow.addView(step1)
        btnRow.addView(step2)
        card.addView(btnRow)
        return card
    }

    private fun buildTestBoxCard(t: KeyboardTheme): View {
        val card = makeCard(t)
        card.addView(makeCardTitle("💬 Try Your Cute Keyboard · စမ်းရိုက်ကြည့်ပါ", t))
        val edit = EditText(this).apply {
            hint = "စမ်းရိုက်ပါ → ပ+ါ+ေ+စ=ပါစေ · I am work→working · He are→✨ is 🎀"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTextColor(t.keyText)
            setHintTextColor(t.hintText)
            typeface = myanmarTypeface
            minLines = 2
            gravity = Gravity.TOP or Gravity.START
            setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
            background = roundedBg(t.bgTop, 14f, t.keyBorder)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            )
        }
        card.addView(edit)
        return card
    }

    private fun buildLayoutsCard(t: KeyboardTheme): View {
        val card = makeCard(t)
        card.addView(makeCardTitle("🇲🇲 မြန်မာ Keyboard Layout ၆ မျိုး ရွေးရန်", t))
        card.addView(
            TextView(this).apply {
                text = "Layout ၆ မျိုးစလုံးတွင် ဟ, ရ, ဝ, ယ နှင့် မြန်မာဗျည်း ၃၃ လုံး၊ သရ/အသတ်အားလုံး ၁၀၀% အပြည့်ပါဝင်ပါသည် ✨"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(10f))
            }
        )

        for (layout in MyanmarLayoutType.entries) {
            val selected = layout == prefs.myanmarLayout
            val itemBox = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
                background = GradientDrawable().apply {
                    setColor(if (selected) t.specialKeyBg else t.bgTop)
                    cornerRadius = dp(14f).toFloat()
                    setStroke(dp(if (selected) 2f else 1f), if (selected) t.accentBg else t.keyBorder)
                }
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = dp(8f) }
                setOnClickListener {
                    soundEngine.play(prefs.soundStyle, isSpecialKey = true)
                    prefs.myanmarLayout = layout
                    renderAll()
                }
            }

            val topRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            topRow.addView(
                TextView(this).apply {
                    text = "${layout.emoji} ${layout.nameMy}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                    setTextColor(if (selected) t.accentBg else t.keyText)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                }
            )
            if (selected) {
                topRow.addView(
                    TextView(this).apply {
                        text = "✓ Active"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                        setTextColor(t.accentText)
                        paint.isFakeBoldText = true
                        setPadding(dp(8f), dp(2f), dp(8f), dp(2f))
                        background = roundedBg(t.accentBg, 99f)
                    }
                )
            }
            itemBox.addView(topRow)

            itemBox.addView(
                TextView(this).apply {
                    text = layout.descMy
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                    setTextColor(t.hintText)
                    typeface = myanmarTypeface
                    setPadding(0, dp(3f), 0, dp(5f))
                }
            )
            itemBox.addView(
                TextView(this).apply {
                    text = layout.previewKeys
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                    setTextColor(t.keyText)
                    typeface = myanmarTypeface
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    background = roundedBg(t.keyBg, 8f, t.keyBorder)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
                }
            )
            card.addView(itemBox)
        }
        return card
    }

    private fun buildSizeSlidersCard(t: KeyboardTheme): View {
        val card = makeCard(t)
        val headerRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(4f))
        }
        headerRow.addView(
            TextView(this).apply {
                text = "📏 Keyboard အရွယ်အစား အကြီးအသေးချိန်ရန်"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
                setTextColor(t.keyText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
        )
        headerRow.addView(
            TextView(this).apply {
                text = "↺ Reset"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.specialKeyText)
                paint.isFakeBoldText = true
                setPadding(dp(10f), dp(4f), dp(10f), dp(4f))
                background = roundedBg(t.specialKeyBg, 99f)
                setOnClickListener {
                    soundEngine.play(prefs.soundStyle, isSpecialKey = true)
                    prefs.heightPercent = 100
                    prefs.fontScalePercent = 100
                    prefs.bottomPaddingDp = 6
                    renderAll()
                }
            }
        )
        card.addView(headerRow)

        card.addView(
            TextView(this).apply {
                text = "လက်ချောင်းအရွယ်အစားနှင့် အဆင်ပြေဆုံးဖြစ်အောင် စိတ်ကြိုက် ချိန်ညှိနိုင်ပါသည် (Keyboard Toolbar 📏 မှလည်း တိုက်ရိုက်ချိန်နိုင်သည်) 🎀"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(8f))
            }
        )

        card.addView(
            makeSliderBlock(
                title = "📐 Keyboard Height · အမြင့်",
                minVal = 75,
                maxVal = 140,
                currentVal = prefs.heightPercent,
                unit = "%",
                t = t,
            ) { prefs.heightPercent = it }
        )
        card.addView(
            makeSliderBlock(
                title = "🔤 Key Font Size · စာလုံးအရွယ်အစား",
                minVal = 80,
                maxVal = 135,
                currentVal = prefs.fontScalePercent,
                unit = "%",
                t = t,
            ) { prefs.fontScalePercent = it }
        )
        card.addView(
            makeSliderBlock(
                title = "🧸 Bottom Gesture Cushion · အောက်ခြေအကွာအဝေး",
                minVal = 0,
                maxVal = 24,
                currentVal = prefs.bottomPaddingDp,
                unit = "dp",
                t = t,
            ) { prefs.bottomPaddingDp = it }
        )
        return card
    }

    private fun makeSliderBlock(
        title: String,
        minVal: Int,
        maxVal: Int,
        currentVal: Int,
        unit: String,
        t: KeyboardTheme,
        onValue: (Int) -> Unit,
    ): View {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12f), dp(9f), dp(12f), dp(8f))
            background = roundedBg(t.bgTop, 12f, t.keyBorder)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            ).apply { bottomMargin = dp(8f) }
        }
        val topRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val titleTv = TextView(this).apply {
            text = title
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTextColor(t.keyText)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        val valTv = TextView(this).apply {
            text = "$currentVal$unit"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTextColor(t.accentText)
            paint.isFakeBoldText = true
            setPadding(dp(8f), dp(2f), dp(8f), dp(2f))
            background = roundedBg(t.accentBg, 99f)
        }
        topRow.addView(titleTv)
        topRow.addView(valTv)
        box.addView(topRow)

        val seek = SeekBar(this).apply {
            max = maxVal - minVal
            progress = (currentVal - minVal).coerceIn(0, max)
            setPadding(dp(4f), dp(8f), dp(4f), dp(2f))
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                    val v = minVal + progress
                    valTv.text = "$v$unit"
                    if (fromUser) onValue(v)
                }

                override fun onStartTrackingTouch(sb: SeekBar?) = Unit
                override fun onStopTrackingTouch(sb: SeekBar?) {
                    soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                }
            })
        }
        box.addView(seek)
        return box
    }

    private fun buildThemesSection(t: KeyboardTheme): View {
        val card = makeCard(t)
        card.addView(makeCardTitle("🎨 ${NekoThemes.ALL.size} Cute & Girly Themes · ချစ်စရာ Theme ၁၆ မျိုး", t))
        card.addView(
            TextView(this).apply {
                text = "တစ်ချက်နှိပ်ရုံဖြင့် Keyboard Theme ချက်ချင်းပြောင်းလဲပေးပါသည် ✨"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(10f))
            }
        )

        val grid = GridLayout(this).apply {
            columnCount = 2
        }

        for (item in NekoThemes.ALL) {
            val isSelected = item.id == prefs.themeId
            val tile = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(10f), dp(10f), dp(10f), dp(10f))
                background = GradientDrawable(
                    GradientDrawable.Orientation.TOP_BOTTOM,
                    intArrayOf(item.bgTop, item.bgBottom),
                ).apply {
                    cornerRadius = dp(16f).toFloat()
                    setStroke(dp(if (isSelected) 2.5f else 1f), if (isSelected) item.accentBg else item.keyBorder)
                }
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(4f), dp(4f), dp(4f), dp(4f))
                }
                setOnClickListener {
                    soundEngine.play(prefs.soundStyle, isSpecialKey = true)
                    prefs.themeId = item.id
                    renderAll()
                }
            }

            // Mini Keyboard Swatch Preview
            val miniKeys = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(4f), dp(4f), dp(4f), dp(4f))
            }
            val row1 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            listOf("က", "ဟ", "ရ", "ဝ", "ယ").forEach { ch ->
                row1.addView(
                    TextView(this).apply {
                        text = ch
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f)
                        setTextColor(item.keyText)
                        typeface = myanmarTypeface
                        gravity = Gravity.CENTER
                        background = roundedBg(item.keyBg, 6f, item.keyBorder)
                        layoutParams = LinearLayout.LayoutParams(0, dp(19f), 1f).apply {
                            setMargins(dp(1.5f), dp(1.5f), dp(1.5f), dp(1.5f))
                        }
                    }
                )
            }
            val row2 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            row2.addView(miniKeyBox("⇧", item.specialKeyBg, item.specialKeyText, 1f))
            row2.addView(miniKeyBox("${item.emoji} Neko", item.keyBg, item.keyText, 2.5f, item.keyBorder))
            row2.addView(miniKeyBox("↵", item.accentBg, item.accentText, 1.2f))
            miniKeys.addView(row1)
            miniKeys.addView(row2)
            tile.addView(miniKeys)

            val titleRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(2f), dp(6f), dp(2f), 0)
            }
            titleRow.addView(
                TextView(this).apply {
                    text = "${item.emoji} ${item.nameEn}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(item.keyText)
                    paint.isFakeBoldText = true
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                }
            )
            if (isSelected) {
                titleRow.addView(
                    TextView(this).apply {
                        text = "✓"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                        setTextColor(item.accentText)
                        paint.isFakeBoldText = true
                        gravity = Gravity.CENTER
                        background = roundedBg(item.accentBg, 99f)
                        layoutParams = LinearLayout.LayoutParams(dp(18f), dp(18f))
                    }
                )
            }
            tile.addView(titleRow)

            tile.addView(
                TextView(this).apply {
                    text = item.nameMy
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                    setTextColor(item.hintText)
                    typeface = myanmarTypeface
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                    setPadding(dp(2f), dp(1f), dp(2f), 0)
                }
            )

            grid.addView(tile)
        }
        card.addView(grid)
        return card
    }

    private fun miniKeyBox(txt: String, bg: Int, fg: Int, weight: Float, border: Int? = null): TextView =
        TextView(this).apply {
            text = txt
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 8.5f)
            setTextColor(fg)
            gravity = Gravity.CENTER
            background = roundedBg(bg, 6f, border)
            layoutParams = LinearLayout.LayoutParams(0, dp(18f), weight).apply {
                setMargins(dp(1.5f), dp(1.5f), dp(1.5f), dp(1.5f))
            }
        }

    private fun buildCustomizationCard(t: KeyboardTheme): View {
        val card = makeCard(t)
        card.addView(makeCardTitle("✨ Style, Sound, Typing Feel & Cuteness", t))

        // Key Shape
        card.addView(makeSubHeader("Key Shape · ခလုတ်ပုံစံ", t))
        card.addView(
            makePillGroup(
                items = KeyShape.entries.map { it.labelEn to (it == prefs.keyShape) },
                t = t,
            ) { idx ->
                soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                prefs.keyShape = KeyShape.entries[idx]
                renderAll()
            }
        )

        // Sound Style
        card.addView(makeSubHeader("Cute Typing Sound · စာရိုက်အသံ", t))
        card.addView(
            makePillGroup(
                items = SoundStyle.entries.map { "${it.emoji} ${it.labelEn}" to (it == prefs.soundStyle) },
                t = t,
            ) { idx ->
                val chosen = SoundStyle.entries[idx]
                prefs.soundStyle = chosen
                soundEngine.play(chosen, isSpecialKey = chosen == SoundStyle.MEOW_CHIRP)
                renderAll()
            }
        )

        // One-Handed Mode
        card.addView(makeSubHeader("One-Handed Mode · လက်တစ်ဖက်ရိုက်စနစ်", t))
        card.addView(
            makePillGroup(
                items = OneHandedMode.entries.map { "${it.labelEn} (${it.labelMy})" to (it == prefs.oneHandedMode) },
                t = t,
            ) { idx ->
                soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                prefs.oneHandedMode = OneHandedMode.entries[idx]
                renderAll()
            }
        )

        // Feature Switches
        card.addView(makeSwitchRow("⬆️ Swipe-Up for Shift", "ခလုတ်ကို အပေါ်သို့ အသာလေးဆွဲတင်ရုံဖြင့် Shift အက္ခရာအမြန်ရိုက်နိုင်မည်", prefs.swipeUpForShift, t) {
            prefs.swipeUpForShift = it
        })
        card.addView(makeSwitchRow("💖 Cute Heart & Sparkle Burst", "ခလုတ်နှိပ်တိုင်း အသည်းလေးနှင့် ကြယ်ပွင့်လေးများ ချစ်စရာလွင့်တက်မည်", prefs.cuteKeyBurst, t) {
            prefs.cuteKeyBurst = it
        })
        card.addView(makeSwitchRow("✍️ Myanmar Smart Reorder", "ပ+ါ+ေ+စ → ပါစေ · လ+ာ+ြ+ပ+ီ → လာပြီ · ေ+အ+ာ+င+် → အောင် အလိုအလျောက်ပြင်ပေးမည်", prefs.myanmarSmartReorder, t) {
            prefs.myanmarSmartReorder = it
        })
        card.addView(makeSwitchRow("🔢 Number Row Always Visible", "အပေါ်ဆုံး ဂဏန်းတန်း အမြဲပြမည် (၁-၀ / 1-0)", prefs.showNumberRow, t) {
            prefs.showNumberRow = it
        })
        card.addView(makeSwitchRow("🫧 Cute Key Pop-up Preview", "ခလုတ်နှိပ်တိုင်း ပူဖောင်းလေးဖြင့် ကြီးပြမည်", prefs.popupPreview, t) {
            prefs.popupPreview = it
        })
        card.addView(makeSwitchRow("✨ Kawaii Lace & Background Sparkles", "Keyboard နောက်ခံတွင် ဇာပန်းနားကွပ်နှင့် အသည်းလေးများပြမည်", prefs.showCuteSparkles, t) {
            prefs.showCuteSparkles = it
        })
        card.addView(makeSwitchRow("📳 Soft Vibration Feedback", "ခလုတ်နှိပ်တိုင်း ညင်သာစွာ တုန်ခါပေးမည်", prefs.hapticEnabled, t) {
            prefs.hapticEnabled = it
        })
        card.addView(makeSwitchRow("🔠 Auto-Cap & Double-Space Period", "English စာကြောင်းအစ စာလုံးကြီးနှင့် Space ၂ ချက်အစက်ချ", prefs.autoCap, t) {
            prefs.autoCap = it
            prefs.doubleSpacePeriod = it
        })
        card.addView(makeSwitchRow("📋 Clipboard History & Zawgyi Fix", "ကူးထားသောစာများကို 📋 မှ Paste နှင့် Zawgyi→Unicode ပြောင်းနိုင်မည်", prefs.clipboardEnabled, t) {
            prefs.clipboardEnabled = it
        })

        return card
    }

    private fun buildSnippetsCard(t: KeyboardTheme): View {
        val card = makeCard(t)
        card.addView(makeCardTitle("🎀 Cute Quick Snippets & Saved Phrases", t))
        card.addView(
            TextView(this).apply {
                text = "အမည်၊ Email၊ လိပ်စာ သို့မဟုတ် မကြာခဏသုံးတဲ့ ချစ်စရာစာသားများကို မှတ်ထားပြီး Keyboard 📋 မှ တစ်ချက်နှိပ် ထည့်သွင်းနိုင်ပါသည် (Password များကို ဘယ်တော့မှ မသိမ်းပါ)။"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
                setPadding(0, 0, 0, dp(8f))
            }
        )

        val addRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(10f))
        }
        val input = EditText(this).apply {
            hint = "Add phrase, email, or kaomoji…"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTextColor(t.keyText)
            setHintTextColor(t.hintText)
            typeface = myanmarTypeface
            isSingleLine = true
            setPadding(dp(12f), dp(8f), dp(12f), dp(8f))
            background = roundedBg(t.bgTop, 12f, t.keyBorder)
            layoutParams = LinearLayout.LayoutParams(0, dp(42f), 1f).apply { marginEnd = dp(8f) }
        }
        val addBtn = makeActionButton("+ Add", t.accentBg, t.accentText) {
            val txt = input.text.toString().trim()
            if (txt.isNotEmpty()) {
                prefs.addQuickSnippet(txt)
                prefs.addPersonalWord(txt)
                input.setText("")
                Toast.makeText(this, "Saved to Neko Snippets 🎀", Toast.LENGTH_SHORT).show()
                renderAll()
            }
        }.apply {
            layoutParams = LinearLayout.LayoutParams(dp(76f), dp(42f))
        }
        addRow.addView(input)
        addRow.addView(addBtn)
        card.addView(addRow)

        for (snip in prefs.getQuickSnippets()) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(12f), dp(8f), dp(8f), dp(8f))
                background = roundedBg(t.bgTop, 12f, t.keyBorder)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = dp(6f) }
            }
            row.addView(
                TextView(this).apply {
                    text = snip
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    setTextColor(t.keyText)
                    typeface = myanmarTypeface
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                }
            )
            row.addView(
                TextView(this).apply {
                    text = "✕"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTextColor(t.hintText)
                    gravity = Gravity.CENTER
                    setPadding(dp(8f), dp(4f), dp(8f), dp(4f))
                    setOnClickListener {
                        prefs.removeQuickSnippet(snip)
                        renderAll()
                    }
                }
            )
            card.addView(row)
        }

        return card
    }

    private fun makeCard(t: KeyboardTheme): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(16f), dp(14f), dp(16f), dp(14f))
        background = roundedBg(t.keyBg, 20f, t.keyBorder)
        elevation = dp(2f).toFloat()
        layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
        ).apply { bottomMargin = dp(14f) }
    }

    private fun makeCardTitle(title: String, t: KeyboardTheme): TextView = TextView(this).apply {
        text = title
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
        setTextColor(t.keyText)
        typeface = myanmarTypeface
        paint.isFakeBoldText = true
        setPadding(0, 0, 0, dp(6f))
    }

    private fun makeSubHeader(title: String, t: KeyboardTheme): TextView = TextView(this).apply {
        text = title
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
        setTextColor(t.hintText)
        typeface = myanmarTypeface
        paint.isFakeBoldText = true
        setPadding(0, dp(10f), 0, dp(6f))
    }

    private fun makeActionButton(label: String, bg: Int, fg: Int, onClick: () -> Unit): TextView =
        TextView(this).apply {
            text = label
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(fg)
            paint.isFakeBoldText = true
            gravity = Gravity.CENTER
            background = roundedBg(bg, 14f)
            setOnClickListener { onClick() }
        }

    private fun makePillGroup(
        items: List<Pair<String, Boolean>>,
        t: KeyboardTheme,
        onSelect: (Int) -> Unit,
    ): View {
        val grid = GridLayout(this).apply {
            columnCount = if (items.size <= 3) items.size else 2
        }
        items.forEachIndexed { idx, (label, selected) ->
            val btn = TextView(this).apply {
                text = label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(if (selected) t.accentText else t.keyText)
                typeface = myanmarTypeface
                paint.isFakeBoldText = selected
                gravity = Gravity.CENTER
                setPadding(dp(8f), dp(8f), dp(8f), dp(8f))
                background = roundedBg(
                    if (selected) t.accentBg else t.bgTop,
                    12f,
                    if (selected) null else t.keyBorder,
                )
                layoutParams = GridLayout.LayoutParams().apply {
                    width = 0
                    height = ViewGroup.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                    setMargins(dp(3f), dp(3f), dp(3f), dp(3f))
                }
                setOnClickListener { onSelect(idx) }
            }
            grid.addView(btn)
        }
        return grid
    }

    private fun makeSwitchRow(
        title: String,
        subtitle: String,
        checked: Boolean,
        t: KeyboardTheme,
        onToggle: (Boolean) -> Unit,
    ): View {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(10f), 0, dp(6f))
        }
        val textCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(8f)
            }
        }
        textCol.addView(
            TextView(this).apply {
                text = title
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setTextColor(t.keyText)
                paint.isFakeBoldText = true
            }
        )
        textCol.addView(
            TextView(this).apply {
                text = subtitle
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTextColor(t.hintText)
                typeface = myanmarTypeface
            }
        )
        val sw = SwitchCompat(this).apply {
            isChecked = checked
            setOnCheckedChangeListener { _, isChecked ->
                soundEngine.play(prefs.soundStyle, isSpecialKey = false)
                onToggle(isChecked)
            }
        }
        row.addView(textCol)
        row.addView(sw)
        return row
    }

    private fun roundedBg(fill: Int, radiusDp: Float, stroke: Int? = null): GradientDrawable =
        GradientDrawable().apply {
            setColor(fill)
            cornerRadius = dp(radiusDp).toFloat()
            if (stroke != null) setStroke(dp(1f), stroke)
        }
}
