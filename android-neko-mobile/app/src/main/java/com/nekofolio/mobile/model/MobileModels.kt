package com.nekofolio.mobile.model

import android.graphics.Color
import java.util.Calendar

data class MobileTheme(
    val id: String,
    val emoji: String,
    val nameEn: String,
    val nameMy: String,
    val bg: Int,
    val surface: Int,
    val surfaceSoft: Int,
    val border: Int,
    val text: Int,
    val muted: Int,
    val accent: Int,
    val accentSoft: Int,
    val accentText: Int,
    val isDark: Boolean = false,
)

object MobileThemes {
    private fun c(hex: String): Int = Color.parseColor(hex)

    /**
     * All theme IDs intentionally match Neko Keyboard's theme IDs 1:1
     * so 1-tap Theme Sync updates BOTH NekoMobile and Neko Keyboard together!
     */
    val ALL: List<MobileTheme> = listOf(
        MobileTheme(
            id = "sakura_milk",
            emoji = "🌸",
            nameEn = "Sakura Milk",
            nameMy = "ဆာကူရာ နို့ပန်းရောင်",
            bg = c("#FFF4F8"),
            surface = c("#FFFFFF"),
            surfaceSoft = c("#FFEAF2"),
            border = c("#FAD7E6"),
            text = c("#3F1A2E"),
            muted = c("#8F5A76"),
            accent = c("#EC4899"),
            accentSoft = c("#FFD8EB"),
            accentText = c("#FFFFFF"),
        ),
        MobileTheme(
            id = "pink_christmas",
            emoji = "🎄",
            nameEn = "Pink Sugar Xmas",
            nameMy = "ပန်းရောင် ခရစ္စမတ်",
            bg = c("#FFF5F6"),
            surface = c("#FFFFFF"),
            surfaceSoft = c("#EDF9F4"),
            border = c("#F5D6DF"),
            text = c("#371824"),
            muted = c("#6B8278"),
            accent = c("#D92D4E"),
            accentSoft = c("#FFE0E7"),
            accentText = c("#FFFFFF"),
        ),
        MobileTheme(
            id = "matcha_milk",
            emoji = "🍵",
            nameEn = "Matcha Milk",
            nameMy = "မတ်ချာ နို့စိမ်းနု",
            bg = c("#F4FAEE"),
            surface = c("#FFFFFF"),
            surfaceSoft = c("#E8F5DC"),
            border = c("#D3EBC0"),
            text = c("#203617"),
            muted = c("#627E4E"),
            accent = c("#65A30D"),
            accentSoft = c("#DCF2C4"),
            accentText = c("#FFFFFF"),
        ),
        MobileTheme(
            id = "lavender_dream",
            emoji = "💜",
            nameEn = "Lavender Dream",
            nameMy = "လာဗင်ဒါ အိပ်မက်",
            bg = c("#F7F2FF"),
            surface = c("#FFFFFF"),
            surfaceSoft = c("#EFE4FF"),
            border = c("#E1CDFF"),
            text = c("#331A54"),
            muted = c("#7C61A6"),
            accent = c("#8B5CF6"),
            accentSoft = c("#E7D6FF"),
            accentText = c("#FFFFFF"),
        ),
        MobileTheme(
            id = "peachy_kawaii",
            emoji = "🍑",
            nameEn = "Peachy Kawaii",
            nameMy = "မက်မွန် ချိုမြမြ",
            bg = c("#FFF6EE"),
            surface = c("#FFFFFF"),
            surfaceSoft = c("#FFEAD8"),
            border = c("#FDDAC0"),
            text = c("#4E2311"),
            muted = c("#9E6448"),
            accent = c("#F97316"),
            accentSoft = c("#FFDFC8"),
            accentText = c("#FFFFFF"),
        ),
        MobileTheme(
            id = "baby_sky_cloud",
            emoji = "☁️",
            nameEn = "Baby Sky Cloud",
            nameMy = "တိမ်ဖြူ မိုးပြာနု",
            bg = c("#F1F9FF"),
            surface = c("#FFFFFF"),
            surfaceSoft = c("#E1F1FE"),
            border = c("#CBE5FC"),
            text = c("#193454"),
            muted = c("#5E86A8"),
            accent = c("#0EA5E9"),
            accentSoft = c("#D4EEFF"),
            accentText = c("#FFFFFF"),
        ),
        MobileTheme(
            id = "honey_vanilla",
            emoji = "🍯",
            nameEn = "Honey Vanilla",
            nameMy = "ပျားရည် ဗနီလာ",
            bg = c("#FFFCEF"),
            surface = c("#FFFFFF"),
            surfaceSoft = c("#FEF2C8"),
            border = c("#F5E1A4"),
            text = c("#452E0D"),
            muted = c("#96773D"),
            accent = c("#D97706"),
            accentSoft = c("#FDE9B0"),
            accentText = c("#FFFFFF"),
        ),
        MobileTheme(
            id = "starry_velvet",
            emoji = "🌙",
            nameEn = "Starry Velvet Dark",
            nameMy = "ကြယ်စင် ညပန်းရောင်",
            bg = c("#140D1E"),
            surface = c("#211632"),
            surfaceSoft = c("#2D1E44"),
            border = c("#3F2A5E"),
            text = c("#FDF2F8"),
            muted = c("#B89EC9"),
            accent = c("#EC4899"),
            accentSoft = c("#45255E"),
            accentText = c("#FFFFFF"),
            isDark = true,
        ),
    )

    fun defaultThemeId(): String {
        val month = Calendar.getInstance().get(Calendar.MONTH) + 1
        return if (month == 12) "pink_christmas" else "sakura_milk"
    }

    fun byId(id: String?): MobileTheme =
        ALL.firstOrNull { it.id == id } ?: ALL.firstOrNull { it.id == defaultThemeId() } ?: ALL.first()
}

data class NekoLayoutOption(
    val id: String,
    val emoji: String,
    val nameMy: String,
    val descMy: String,
)

object NekoKeyboardLayoutsCatalog {
    val ALL: List<NekoLayoutOption> = listOf(
        NekoLayoutOption("gboard_standard", "✨", "Gboard မြန်မာစံ (Default)", "Gboard Android အတိုင်း · ဆ တ န မ ... ဟ · ရ အပြင်တန်း"),
        NekoLayoutOption("bagan_smart", "🎀", "Neko Smart (ဟ ရ ဝ ယ အပြင်တန်း)", "Shift မနှိပ်ဘဲ ဟ, ရ, ဝ, ယ အမြန်ရိုက်နိုင်"),
        NekoLayoutOption("frozen_phone", "❄️", "Frozen ဖုန်းစတိုင်", "ဖုန်းအတွက် အကျွမ်းတဝင် Frozen လက်ကွက်"),
        NekoLayoutOption("zawgyi_feel", "✍️", "Zawgyi ပုံစံ (Unicode ထွက်)", "ဇော်ဂျီလက်ကွက်အတိုင်း ရိုက်ပြီး Unicode အစစ်ထွက်"),
        NekoLayoutOption("phonetic_abc", "🔤", "Phonetic ABC (အသံထွက်)", "k→က, h→ဟ, r→ရ, w→ဝ, y→ယ"),
        NekoLayoutOption("big_cozy", "🧸", "Big Cozy Keys (ခလုတ်ကြီးကြီး)", "တစ်တန်း ၉ လုံး · လက်ချော်နည်း ခလုတ်ကြီးကြီး"),
    )
}

data class MobileDoc(
    val id: String,
    var title: String,
    var body: String,
    var updatedAtMs: Long,
    var pinned: Boolean = false,
) {
    fun wordCount(): Int {
        val clean = body.trim()
        if (clean.isEmpty()) return 0
        val tokens = clean.split(Regex("\\s+")).filter { it.isNotEmpty() }
        // Count Myanmar syllables/clusters reasonably if written without spaces
        val myanmarChars = clean.count { it.code in 0x1000..0x1021 }
        return if (myanmarChars > tokens.size * 3) maxOf(tokens.size, myanmarChars / 2) else tokens.size
    }
}

data class CheckItem(
    var text: String,
    var done: Boolean = false,
)

data class MobileNote(
    val id: String,
    var title: String,
    var content: String,
    var checks: MutableList<CheckItem> = mutableListOf(),
    var colorHex: String = "#FFF0F6",
    var pinned: Boolean = false,
    var updatedAtMs: Long = System.currentTimeMillis(),
)

data class BookChapter(
    val title: String,
    val content: String,
)

data class MobileBook(
    val id: String,
    val title: String,
    val author: String,
    val chapters: List<BookChapter>,
    var currentChapter: Int = 0,
    val importedAtMs: Long = System.currentTimeMillis(),
)
