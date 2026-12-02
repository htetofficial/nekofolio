package com.nekofolio.keyboard.model

enum class KeyAction {
    CHAR,
    SHIFT,
    BACKSPACE,
    ENTER,
    SPACE,
    SWITCH_LANG,
    MODE_SYMBOLS,
    MODE_SYMBOLS_EXTRA,
    MODE_LETTERS,
    EMOJI_PANEL,
}

data class KeySpec(
    val label: String,
    val output: String = label,
    val shiftLabel: String = label,
    val shiftOutput: String = shiftLabel,
    val alts: List<String> = emptyList(),
    val weight: Float = 1f,
    val action: KeyAction = KeyAction.CHAR,
    val isSpecial: Boolean = false,
    val isAccent: Boolean = false,
    val hint: String = "",
)

data class CuteEmojiTab(
    val icon: String,
    val titleEn: String,
    val titleMy: String,
    val items: List<String>,
)

object KeyboardLayouts {

    val NUMBER_ROW_EN: List<KeySpec> = listOf(
        KeySpec("1", alts = listOf("၁", "¹", "½"), hint = "၁"),
        KeySpec("2", alts = listOf("၂", "²", "⅔"), hint = "၂"),
        KeySpec("3", alts = listOf("၃", "³", "¾"), hint = "၃"),
        KeySpec("4", alts = listOf("၄", "⁴", "₹"), hint = "၄"),
        KeySpec("5", alts = listOf("၅", "%", "‰"), hint = "၅"),
        KeySpec("6", alts = listOf("၆", "^"), hint = "၆"),
        KeySpec("7", alts = listOf("၇", "&"), hint = "၇"),
        KeySpec("8", alts = listOf("၈", "*", "∞"), hint = "၈"),
        KeySpec("9", alts = listOf("၉", "(", "«"), hint = "၉"),
        KeySpec("0", alts = listOf("၀", ")", "°"), hint = "၀"),
    )

    val NUMBER_ROW_MY: List<KeySpec> = listOf(
        KeySpec("၁", "၁", "ဍ", "ဍ", listOf("1", "ဍ", "ဎ", "ဋ", "ဌ"), hint = "1"),
        KeySpec("၂", "၂", "ဎ", "ဎ", listOf("2", "ဎ", "ဏ"), hint = "2"),
        KeySpec("၃", "၃", "ဋ", "ဋ", listOf("3", "ဋ", "ဌ"), hint = "3"),
        KeySpec("၄", "၄", "ကျပ်", "ကျပ်", listOf("4", "ကျပ်", "$", "€"), hint = "4"),
        KeySpec("၅", "၅", "%", "%", listOf("5", "%", "‰"), hint = "5"),
        KeySpec("၆", "၆", "၌", "၌", listOf("6", "၌", "၍", "၎င်း", "၏"), hint = "6"),
        KeySpec("၇", "၇", "ရ", "ရ", listOf("7", "ရ"), hint = "7"),
        KeySpec("၈", "၈", "ဂ", "ဂ", listOf("8", "ဂ", "ဃ", "×"), hint = "8"),
        KeySpec("၉", "၉", "(", "(", listOf("9", "(", "«", "“"), hint = "9"),
        KeySpec("၀", "၀", ")", ")", listOf("0", ")", "»", "”", "°"), hint = "0"),
    )

    fun englishRows(showNumbers: Boolean): List<List<KeySpec>> {
        val rows = mutableListOf<List<KeySpec>>()
        if (showNumbers) rows.add(NUMBER_ROW_EN)
        rows.add(
            listOf(
                KeySpec("q", "q", "Q", "Q", listOf("1", "@"), hint = "1"),
                KeySpec("w", "w", "W", "W", listOf("2", "#"), hint = "2"),
                KeySpec("e", "e", "E", "E", listOf("3", "é", "è", "ê", "ë"), hint = "3"),
                KeySpec("r", "r", "R", "R", listOf("4", "®"), hint = "4"),
                KeySpec("t", "t", "T", "T", listOf("5", "™"), hint = "5"),
                KeySpec("y", "y", "Y", "Y", listOf("6", "¥"), hint = "6"),
                KeySpec("u", "u", "U", "U", listOf("7", "ú", "ù", "û", "ü"), hint = "7"),
                KeySpec("i", "i", "I", "I", listOf("8", "í", "ì", "î", "ï"), hint = "8"),
                KeySpec("o", "o", "O", "O", listOf("9", "ó", "ò", "ô", "ö", "♡"), hint = "9"),
                KeySpec("p", "p", "P", "P", listOf("0", "π"), hint = "0"),
            )
        )
        rows.add(
            listOf(
                KeySpec("a", "a", "A", "A", listOf("á", "à", "â", "ä", "@", "☆")),
                KeySpec("s", "s", "S", "S", listOf("ß", "$", "✨")),
                KeySpec("d", "d", "D", "D", listOf("°", "♦")),
                KeySpec("f", "f", "F", "F", listOf("🌸", "✿")),
                KeySpec("g", "g", "G", "G", listOf("&", "🎀")),
                KeySpec("h", "h", "H", "H", listOf("♡", "♥", "💖")),
                KeySpec("j", "j", "J", "J", listOf(";", ":")),
                KeySpec("k", "k", "K", "K", listOf("(", "[", "🐱")),
                KeySpec("l", "l", "L", "L", listOf(")", "]", "🐾")),
            )
        )
        rows.add(
            listOf(
                KeySpec("⇧", action = KeyAction.SHIFT, weight = 1.45f, isSpecial = true),
                KeySpec("z", "z", "Z", "Z", listOf("~", "💤")),
                KeySpec("x", "x", "X", "X", listOf("×", "✕")),
                KeySpec("c", "c", "C", "C", listOf("ç", "©", "¢")),
                KeySpec("v", "v", "V", "V", listOf("✓", "✔")),
                KeySpec("b", "b", "B", "B", listOf("•", "🎀")),
                KeySpec("n", "n", "N", "N", listOf("ñ", "♪", "♫")),
                KeySpec("m", "m", "M", "M", listOf("?", "!", "…")),
                KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.45f, isSpecial = true),
            )
        )
        rows.add(
            listOf(
                KeySpec("?123", action = KeyAction.MODE_SYMBOLS, weight = 1.35f, isSpecial = true),
                KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.05f, isSpecial = true),
                KeySpec(",", ",", ",", ",", listOf(";", ":", "“", "”"), weight = 0.85f, isSpecial = true),
                KeySpec("English 🎀", " ", "English 🎀", " ", action = KeyAction.SPACE, weight = 4.1f),
                KeySpec(".", ".", ".", ".", listOf("?", "!", "…", "~", "♡", "✨"), weight = 0.9f, isSpecial = true),
                KeySpec("↵", action = KeyAction.ENTER, weight = 1.55f, isAccent = true),
            )
        )
        return rows
    }

    fun myanmarRows(showNumbers: Boolean): List<List<KeySpec>> {
        val rows = mutableListOf<List<KeySpec>>()
        if (showNumbers) rows.add(NUMBER_ROW_MY)
        rows.add(
            listOf(
                KeySpec("ဆ", "ဆ", "ဈ", "ဈ", listOf("္ဆ", "ဈ", "ဇ", "စ"), hint = "ဈ"),
                KeySpec("တ", "တ", "ဝ", "ဝ", listOf("္တ", "ဝ", "ထ", "ဒ", "ဓ", "ဋ"), hint = "ဝ"),
                KeySpec("န", "န", "ဣ", "ဣ", listOf("္န", "ဏ", "ဣ", "ဤ", "နှ"), hint = "ဣ"),
                KeySpec("မ", "မ", "၎", "၎", listOf("္မ", "၎င်း", "မှ", "မြ", "မျ"), hint = "၎"),
                KeySpec("အ", "အ", "ဤ", "ဤ", listOf("ဤ", "ဣ", "ဥ", "ဦ", "ဧ", "ဩ"), hint = "ဤ"),
                KeySpec("ပ", "ပ", "၌", "၌", listOf("္ပ", "ဖ", "ဗ", "ဘ", "၌", "ပြ"), hint = "၌"),
                KeySpec("က", "က", "ဥ", "ဥ", listOf("္က", "ခ", "ဂ", "ဃ", "ဥ", "ဦ", "ကျ", "ကြ"), hint = "ဥ"),
                KeySpec("င", "င", "၍", "၍", listOf("င်္", "၍", "ငှ", "င့်"), hint = "၍"),
                KeySpec("သ", "သ", "ဿ", "ဿ", listOf("ဿ", "ဩ", "ဪ", "သြ", "သွ"), hint = "ဿ"),
                KeySpec("စ", "စ", "ဏ", "ဏ", listOf("္စ", "ဆ", "ဇ", "ဈ", "ဏ"), hint = "ဏ"),
            )
        )
        rows.add(
            listOf(
                KeySpec("ေ", "ေ", "ဗ", "ဗ", listOf("ေ", "ဲ", "ော", "ေါ", "ော်", "ေါ်", "ဗ"), hint = "ဗ"),
                KeySpec("ျ", "ျ", "ှ", "ှ", listOf("ျ", "ြ", "ွ", "ှ", "ျွ", "ြွ", "ွှ"), hint = "ှ"),
                KeySpec("ိ", "ိ", "ီ", "ီ", listOf("ိ", "ီ", "ို", "ို့", "ိုး", "ိတ်"), hint = "ီ"),
                KeySpec("်", "်", "္", "္", listOf("်", "္", "င်္", "့်", "်း"), hint = "္"),
                KeySpec("ါ", "ါ", "ွ", "ွ", listOf("ါ", "ာ", "ွ", "ါး", "ါ်"), hint = "ွ"),
                KeySpec("့", "့", "ံ", "ံ", listOf("့", "ံ", "ုံး", "ုံ့", "ံ့"), hint = "ံ"),
                KeySpec("ြ", "ြ", "ဲ", "ဲ", listOf("ြ", "ဲ", "ဲ့", "ြွ", "ြှ"), hint = "ဲ"),
                KeySpec("ု", "ု", "ဒ", "ဒ", listOf("ု", "ူ", "ဒ", "္ဒ", "ဓ", "္ဓ"), hint = "ဒ"),
                KeySpec("ူ", "ူ", "ဓ", "ဓ", listOf("ူ", "ူး", "ဓ", "္ဓ"), hint = "ဓ"),
                KeySpec("း", "း", "ဂ", "ဂ", listOf("း", "ဂ", "္ဂ", "ဃ", "၏"), hint = "ဂ"),
            )
        )
        rows.add(
            listOf(
                KeySpec("⇧", action = KeyAction.SHIFT, weight = 1.25f, isSpecial = true),
                KeySpec("ဖ", "ဖ", "ဇ", "ဇ", listOf("္ဖ", "ဇ", "္ဇ", "ဈ"), hint = "ဇ"),
                KeySpec("ထ", "ထ", "ဌ", "ဌ", listOf("္ထ", "ဌ", "္ဌ", "ဋ"), hint = "ဌ"),
                KeySpec("ခ", "ခ", "ဃ", "ဃ", listOf("္ခ", "ဃ", "္ဃ"), hint = "ဃ"),
                KeySpec("လ", "လ", "ဠ", "ဠ", listOf("္လ", "ဠ", "လှ", "လျ"), hint = "ဠ"),
                KeySpec("ဘ", "ဘ", "ယ", "ယ", listOf("္ဘ", "ဗ", "္ဗ", "ယ", "ယှ"), hint = "ယ"),
                KeySpec("ည", "ည", "ဉ", "ဉ", listOf("ဉ", "ညှ", "ဉ်", "ည့"), hint = "ဉ"),
                KeySpec("ာ", "ာ", "ဦ", "ဦ", listOf("ာ", "ါ", "ား", "ဦ", "ဥ"), hint = "ဦ"),
                KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.35f, isSpecial = true),
            )
        )
        rows.add(
            listOf(
                KeySpec("၁၂၃", action = KeyAction.MODE_SYMBOLS, weight = 1.35f, isSpecial = true),
                KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.05f, isSpecial = true),
                KeySpec("၊", "၊", "ဧ", "ဧ", listOf("၊", "။", "ဧ", "«", "“"), weight = 0.85f, isSpecial = true),
                KeySpec("မြန်မာ 🎀", " ", "မြန်မာ 🎀", " ", action = KeyAction.SPACE, weight = 4.05f),
                KeySpec("။", "။", "ဩ", "ဩ", listOf("။", "၊", "ဩ", "ဪ", "?", "!", "…"), weight = 0.9f, isSpecial = true),
                KeySpec("↵", action = KeyAction.ENTER, weight = 1.55f, isAccent = true),
            )
        )
        return rows
    }

    fun symbolRows(isMyanmar: Boolean): List<List<KeySpec>> = listOf(
        if (isMyanmar) NUMBER_ROW_MY else NUMBER_ROW_EN,
        listOf(
            KeySpec("@"), KeySpec("#"), KeySpec("$", alts = listOf("ကျပ်", "€", "£", "¥", "฿")),
            KeySpec("_"), KeySpec("&"), KeySpec("-"), KeySpec("+"), KeySpec("("), KeySpec(")"), KeySpec("/"),
        ),
        listOf(
            KeySpec("=\\<", action = KeyAction.MODE_SYMBOLS_EXTRA, weight = 1.35f, isSpecial = true),
            KeySpec("*"), KeySpec("\""), KeySpec("'"), KeySpec(":"), KeySpec(";"), KeySpec("!"), KeySpec("?"),
            KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.35f, isSpecial = true),
        ),
        listOf(
            KeySpec(if (isMyanmar) "ကခ" else "ABC", action = KeyAction.MODE_LETTERS, weight = 1.4f, isSpecial = true),
            KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.05f, isSpecial = true),
            KeySpec("♡", alts = listOf("♥", "💖", "✨", "🎀", "🌸"), weight = 0.9f, isSpecial = true),
            KeySpec("Space 🎀", " ", action = KeyAction.SPACE, weight = 3.9f),
            KeySpec(if (isMyanmar) "။" else ".", weight = 0.9f, isSpecial = true),
            KeySpec("↵", action = KeyAction.ENTER, weight = 1.55f, isAccent = true),
        ),
    )

    fun symbolExtraRows(isMyanmar: Boolean): List<List<KeySpec>> = listOf(
        listOf(
            KeySpec("၁"), KeySpec("၂"), KeySpec("၃"), KeySpec("၄"), KeySpec("၅"),
            KeySpec("၆"), KeySpec("၇"), KeySpec("၈"), KeySpec("၉"), KeySpec("၀"),
        ),
        listOf(
            KeySpec("~"), KeySpec("`"), KeySpec("|"), KeySpec("•"), KeySpec("√"),
            KeySpec("π"), KeySpec("÷"), KeySpec("×"), KeySpec("±"), KeySpec("°"),
        ),
        listOf(
            KeySpec("?123", action = KeyAction.MODE_SYMBOLS, weight = 1.35f, isSpecial = true),
            KeySpec("{"), KeySpec("}"), KeySpec("["), KeySpec("]"), KeySpec("«"), KeySpec("»"), KeySpec("…"),
            KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.35f, isSpecial = true),
        ),
        listOf(
            KeySpec(if (isMyanmar) "ကခ" else "ABC", action = KeyAction.MODE_LETTERS, weight = 1.4f, isSpecial = true),
            KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.05f, isSpecial = true),
            KeySpec("✿", alts = listOf("❀", "✦", "✧", "⋆", "˚"), weight = 0.9f, isSpecial = true),
            KeySpec("Space 🎀", " ", action = KeyAction.SPACE, weight = 3.9f),
            KeySpec("ကျပ်", weight = 1.0f, isSpecial = true),
            KeySpec("↵", action = KeyAction.ENTER, weight = 1.5f, isAccent = true),
        ),
    )

    val CUTE_EMOJI_TABS: List<CuteEmojiTab> = listOf(
        CuteEmojiTab(
            icon = "🎀",
            titleEn = "Girly & Cute",
            titleMy = "ချစ်စရာလေးများ",
            items = listOf(
                "🎀", "🌸", "💖", "💗", "💓", "💞", "💕", "💘", "💝", "🩷",
                "🌷", "🌺", "🌹", "🌼", "💐", "🦋", "🐱", "🐾", "🐰", "🧸",
                "🍓", "🍒", "🍑", "🧁", "🍰", "🍡", "🧋", "🍵", "✨", "🌟",
                "💫", "🌙", "☁️", "🌈", "👑", "💎", "🩰", "🪞", "💌", "🕊️",
            ),
        ),
        CuteEmojiTab(
            icon = "🐱",
            titleEn = "Kaomoji",
            titleMy = "ချစ်စရာ Kaomoji",
            items = listOf(
                "(｡•̀ᴗ-)✧", "(づ｡◕‿‿◕｡)づ", "ʕ •ᴥ•ʔ", "(⁎⁍̴̛ᴗ⁍̴̛⁎)",
                "(✿◠‿◠)", "(っ˘ω˘ς )", "(*ฅ́˘ฅ̀*)♡", "(｡♥‿♥｡)",
                "(=^･ω･^=)", "(=①ω①=)", "ฅ^•ﻌ•^ฅ", "( ˘ ³˘)♥",
                "꒰ঌ(ˊ˘ˋ )໒꒱", "(人 •͈ᴗ•͈)", "(´,,•ω•,,)♡", "(*≧ω≦*)",
                "(╥﹏╥)", "(っ´▽`)っ", "☆*:.｡.o(≧▽≦)o.｡.:*☆", "( ˶ˆᗜˆ˵ )",
            ),
        ),
        CuteEmojiTab(
            icon = "✨",
            titleEn = "Aesthetic",
            titleMy = "စာအလှဆင်",
            items = listOf(
                "♡₊˚ 🦢・₊✧", "˚ ༘♡ ⋆｡˚", "୨୧ ‧₊˚ ⋅", "⋆｡°✩",
                "✿ ₊˚⊹", "✧.*ೃ༄", "⋆ ˚｡⋆୨୧˚", "♡˗ˏ✎*ೃ˚",
                "•°. *࿐", "·˚ ༘₊· ͟͟͞͞꒰➳", "── ♡ ──", "｡ﾟ•┈୨♡୧┈•ﾟ｡",
                "♡", "♥", "✿", "❀", "✦", "✧", "✩", "⋆",
            ),
        ),
        CuteEmojiTab(
            icon = "😊",
            titleEn = "Faces",
            titleMy = "မျက်နှာလေးများ",
            items = listOf(
                "😊", "🥰", "😍", "😘", "🥺", "🥹", "🤭", "😌", "😇", "🥳",
                "🤩", "😋", "🫶", "🤗", "🫣", "😳", "😭", "😂", "🤣", "😆",
                "😉", "😎", "😴", "🤧", "😷", "🤯", "🙏", "👏", "👍", "🤍",
            ),
        ),
        CuteEmojiTab(
            icon = "🍰",
            titleEn = "Cafe & Treats",
            titleMy = "မုန့်နှင့် ကော်ဖီ",
            items = listOf(
                "🍰", "🧁", "🎂", "🍮", "🍩", "🍪", "🍫", "🍬", "🍭", "🍡",
                "🍦", "🍧", "🍨", "🍓", "🍒", "🍑", "🍇", "🍉", "🥐", "🥞",
                "🧋", "🍵", "☕", "🫖", "🥛", "🧃", "🥂", "🎀", "🕯️", "📖",
            ),
        ),
    )
}
