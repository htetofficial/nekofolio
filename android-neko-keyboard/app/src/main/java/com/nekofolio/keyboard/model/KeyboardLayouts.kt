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
    val keywords: String = "",
)

data class EmojiSearchEntry(
    val glyph: String,
    val tags: String,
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
        KeySpec("၁", "၁", "ဍ", "ဍ", listOf("1", "!", "ဍ", "ဎ", "ဋ", "ဌ"), hint = "1"),
        KeySpec("၂", "၂", "@", "@", listOf("2", "@", "ဎ", "ဏ"), hint = "@"),
        KeySpec("၃", "၃", "ဋ", "ဋ", listOf("3", "#", "ဋ", "ဌ"), hint = "3"),
        KeySpec("၄", "၄", "ကျပ်", "ကျပ်", listOf("4", "ကျပ်", "$", "€"), hint = "4"),
        KeySpec("၅", "၅", "ဣ", "ဣ", listOf("5", "%", "ဣ", "ဤ"), hint = "5"),
        KeySpec("၆", "၆", "၌", "၌", listOf("6", "၌", "၍", "၎", "၏"), hint = "6"),
        KeySpec("၇", "၇", "ရ", "ရ", listOf("7", "&", "ရ", "ဪ", "ဩ"), hint = "7"),
        KeySpec("၈", "၈", "၎", "၎", listOf("8", "*", "၎", "၎င်း", "ဂ", "ဃ"), hint = "8"),
        KeySpec("၉", "၉", "(", "(", listOf("9", "(", "«", "“"), hint = "9"),
        KeySpec("၀", "၀", ")", ")", listOf("0", ")", "»", "”", "°"), hint = "0"),
    )

    /**
     * Neko Flow Duo — English Frequency-First Layout (EAISHRNOT on Home Row)
     * Top Row    : L D C U M F P G W Y
     * Home Row   : E A I S H R N O T
     * Bottom Row : B V K X J Q Z
     */
    fun nekoFlowEnglishRows(showNumbers: Boolean, spaceBadge: String = "🌊 EN · Flow Duo"): List<List<KeySpec>> {
        val rows = mutableListOf<List<KeySpec>>()
        if (showNumbers) rows.add(NUMBER_ROW_EN)
        rows.add(
            listOf(
                KeySpec("l", "l", "L", "L", listOf("1", "@"), hint = "1"),
                KeySpec("d", "d", "D", "D", listOf("2", "#"), hint = "2"),
                KeySpec("c", "c", "C", "C", listOf("3", "ç", "©"), hint = "3"),
                KeySpec("u", "u", "U", "U", listOf("4", "ú", "ù", "û", "ü"), hint = "4"),
                KeySpec("m", "m", "M", "M", listOf("5", "™"), hint = "5"),
                KeySpec("f", "f", "F", "F", listOf("6", "🌸"), hint = "6"),
                KeySpec("p", "p", "P", "P", listOf("7", "π"), hint = "7"),
                KeySpec("g", "g", "G", "G", listOf("8", "&"), hint = "8"),
                KeySpec("w", "w", "W", "W", listOf("9", "🌊"), hint = "9"),
                KeySpec("y", "y", "Y", "Y", listOf("0", "¥"), hint = "0"),
            )
        )
        rows.add(
            listOf(
                KeySpec("e", "e", "E", "E", listOf("é", "è", "ê", "ë"), hint = "er"),
                KeySpec("a", "a", "A", "A", listOf("á", "à", "â", "ä", "@"), hint = "an"),
                KeySpec("i", "i", "I", "I", listOf("í", "ì", "î", "ï"), hint = "in"),
                KeySpec("s", "s", "S", "S", listOf("ß", "$", "✨")),
                KeySpec("h", "h", "H", "H", listOf("th", "he", "♡"), hint = "he"),
                KeySpec("r", "r", "R", "R", listOf("®", "re"), hint = "re"),
                KeySpec("n", "n", "N", "N", listOf("ñ", "nd", "in"), hint = "nd"),
                KeySpec("o", "o", "O", "O", listOf("ó", "ò", "ô", "on"), hint = "on"),
                KeySpec("t", "t", "T", "T", listOf("th", "the", "that"), hint = "th"),
            )
        )
        rows.add(
            listOf(
                KeySpec("⇧", action = KeyAction.SHIFT, weight = 1.45f, isSpecial = true),
                KeySpec("b", "b", "B", "B", listOf("•", "🎀")),
                KeySpec("v", "v", "V", "V", listOf("✓", "✔")),
                KeySpec("k", "k", "K", "K", listOf("(", "[")),
                KeySpec("x", "x", "X", "X", listOf("×", "✕")),
                KeySpec("j", "j", "J", "J", listOf(";", ":")),
                KeySpec("q", "q", "Q", "Q", listOf("?", "!")),
                KeySpec("z", "z", "Z", "Z", listOf("~", "💤")),
                KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.45f, isSpecial = true),
            )
        )
        rows.add(
            listOf(
                KeySpec("?123", action = KeyAction.MODE_SYMBOLS, weight = 1.35f, isSpecial = true),
                KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.05f, isSpecial = true),
                KeySpec(",", ",", "@", "@", listOf("@", ";", ":", "!", "?", "'", "\""), weight = 0.85f, isSpecial = true, hint = "@"),
                KeySpec(spaceBadge, " ", spaceBadge, " ", action = KeyAction.SPACE, weight = 4.1f),
                KeySpec(".", ".", ".", ".", listOf("?", "!", "…", ",", ";", ".com", "@", "🌊"), weight = 0.9f, isSpecial = true, hint = "?"),
                KeySpec("↵", action = KeyAction.ENTER, weight = 1.55f, isAccent = true),
            )
        )
        return rows
    }

    fun englishRows(showNumbers: Boolean, spaceBadge: String = "English 🎀"): List<List<KeySpec>> {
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
                KeySpec(",", ",", "@", "@", listOf("@", ";", ":", "!", "?", "'", "\""), weight = 0.85f, isSpecial = true, hint = "@"),
                KeySpec(spaceBadge, " ", spaceBadge, " ", action = KeyAction.SPACE, weight = 4.1f),
                KeySpec(".", ".", ".", ".", listOf("?", "!", "…", ",", ";", ".com", "@", "♡", "✨"), weight = 0.9f, isSpecial = true, hint = "?"),
                KeySpec("↵", action = KeyAction.ENTER, weight = 1.55f, isAccent = true),
            )
        )
        return rows
    }

    /**
     * 8 Complete Myanmar & Pāḷi Layouts — ALL 33 consonants, ALL 4 medials, ALL 13 vowels/marks,
     * Monastic Pāḷi (direct ◌္ + င်္ Kinzi + ပါဌ်ဆင့် hints) and Roman Pāḷi / IAST + Velthuis!
     */
    fun myanmarRows(
        layout: MyanmarLayoutType,
        showNumbers: Boolean,
        overrides: Map<String, Pair<String, String>> = emptyMap(),
    ): List<List<KeySpec>> {
        val rows = mutableListOf<List<KeySpec>>()
        if (showNumbers) {
            rows.add(
                if (layout == MyanmarLayoutType.ROMAN_PALI || layout == MyanmarLayoutType.PHONETIC_MYANGLISH) {
                    NUMBER_ROW_EN
                } else {
                    NUMBER_ROW_MY
                }
            )
        }
        when (layout) {
            MyanmarLayoutType.GBOARD_STANDARD -> rows.addAll(myanmarGboardStandard())
            MyanmarLayoutType.BAGAN_SMART -> rows.addAll(myanmarBaganSmart())
            MyanmarLayoutType.FROZEN_PHONE -> rows.addAll(myanmarFrozenPhone())
            MyanmarLayoutType.ZAWGYI_FEEL -> rows.addAll(myanmarZawgyiStyle())
            MyanmarLayoutType.PHONETIC_ABC -> rows.addAll(myanmarPhoneticAbc())
            MyanmarLayoutType.BIG_COZY -> rows.addAll(myanmarBigCozy())
            MyanmarLayoutType.PHONETIC_MYANGLISH -> rows.addAll(englishRows(showNumbers = false, spaceBadge = "MY · Phonetic 💬"))
            MyanmarLayoutType.PALI_MONASTIC -> rows.addAll(myanmarPaliMonastic())
            MyanmarLayoutType.ROMAN_PALI -> rows.addAll(romanPaliRows())
            MyanmarLayoutType.NEKO_FLOW_DUO -> rows.addAll(myanmarNekoFlowDuo())
        }
        return if (overrides.isEmpty()) rows else applyOverrides(rows, overrides)
    }

    /** Applies user's custom key label/output overrides while keeping special action keys intact. */
    fun applyOverrides(rows: List<List<KeySpec>>, overrides: Map<String, Pair<String, String>>): List<List<KeySpec>> {
        if (overrides.isEmpty()) return rows
        return rows.map { row ->
            row.map { key ->
                if (key.action != KeyAction.CHAR) {
                    key
                } else {
                    val overridePair = overrides[key.label]
                    if (overridePair == null) {
                        key
                    } else {
                        val customOut = overridePair.first.ifEmpty { key.output }
                        val customShift = overridePair.second.ifEmpty { key.shiftOutput }
                        key.copy(
                            label = overridePair.first.ifEmpty { key.label },
                            output = customOut,
                            shiftLabel = overridePair.second.ifEmpty { key.shiftLabel },
                            shiftOutput = customShift,
                            hint = customShift.ifEmpty { key.hint },
                        )
                    }
                }
            }
        }
    }

    /**
     * Layout 1 (DEFAULT): ✨ Gboard Myanmar Standard (Android Familiar!)
     * Exact Gboard Android Myanmar muscle-memory key positions:
     * Row 1 (11 keys): ဆ တ န မ အ ပ က င သ စ ဟ  (Shift: ဈ ဝ ဋ ဍ ဤ ဎ ဥ ၍ ဿ ဏ ဩ)
     * Row 2 (10 keys): ေ ျ ိ ် ါ ့ ြ ု ူ း  (Shift: ဗ ှ ီ ္ ွ ံ ဲ ဒ ဓ ဂ)
     * Row 3 (8 keys) : ဖ ထ ခ လ ဘ ည ာ ရ     (Shift: ဇ ဌ ဃ ဠ ယ ဉ ဦ ၏)
     * Row 4          : ၁၂၃ 🌐 ၊/ဧ [Space] ။/ဪ ↵
     */
    private fun myanmarGboardStandard(): List<List<KeySpec>> = listOf(
        listOf(
            KeySpec("ဆ", "ဆ", "ဈ", "ဈ", listOf("ဈ", "္ဆ", "ဇ", "စ"), hint = "ဈ"),
            KeySpec("တ", "တ", "ဝ", "ဝ", listOf("ဝ", "္တ", "ထ", "ဋ", "ဌ"), hint = "ဝ"),
            KeySpec("န", "န", "ဋ", "ဋ", listOf("ဋ", "ဣ", "ဤ", "ဏ", "္န", "နှ"), hint = "ဋ"),
            KeySpec("မ", "မ", "ဍ", "ဍ", listOf("ဍ", "၎", "၎င်း", "မှ", "မြ", "မျ"), hint = "ဍ"),
            KeySpec("အ", "အ", "ဤ", "ဤ", listOf("ဤ", "ဣ", "ဥ", "ဦ", "ဧ", "ဩ", "ဪ"), hint = "ဤ"),
            KeySpec("ပ", "ပ", "ဎ", "ဎ", listOf("ဎ", "၌", "္ပ", "ဖ", "ဗ", "ဘ"), hint = "ဎ"),
            KeySpec("က", "က", "ဥ", "ဥ", listOf("ဥ", "ဦ", "္က", "ကျ", "ကြ", "ခ", "ဂ"), hint = "ဥ"),
            KeySpec("င", "င", "၍", "၍", listOf("၍", "င်္", "ငှ", "င့်"), hint = "၍"),
            KeySpec("သ", "သ", "ဿ", "ဿ", listOf("ဿ", "ဩ", "ဪ", "သွ"), hint = "ဿ"),
            KeySpec("စ", "စ", "ဏ", "ဏ", listOf("ဏ", "္စ", "ဆ", "ဇ", "ဈ"), hint = "ဏ"),
            KeySpec("ဟ", "ဟ", "ဩ", "ဩ", listOf("ဩ", "ဪ", "ဟုတ်", "ဟာ", "ဟင်"), hint = "ဩ"),
        ),
        listOf(
            KeySpec("ေ", "ေ", "ဗ", "ဗ", listOf("ဗ", "ဲ", "ော", "ေါ", "ော်", "ေါ်"), hint = "ဗ"),
            KeySpec("ျ", "ျ", "ှ", "ှ", listOf("ှ", "ျွ", "ျှ", "ြ", "ွ"), hint = "ှ"),
            KeySpec("ိ", "ိ", "ီ", "ီ", listOf("ီ", "ို", "ို့", "ိုး"), hint = "ီ"),
            KeySpec("်", "်", "္", "္", listOf("္", "င်္", "့်", "်း"), hint = "္"),
            KeySpec("ါ", "ါ", "ွ", "ွ", listOf("ွ", "ာ", "ါး", "ါ်"), hint = "ွ"),
            KeySpec("့", "့", "ံ", "ံ", listOf("ံ", "ုံး", "ုံ့"), hint = "ံ"),
            KeySpec("ြ", "ြ", "ဲ", "ဲ", listOf("ဲ", "ဲ့", "ြွ", "ြှ"), hint = "ဲ"),
            KeySpec("ု", "ု", "ဒ", "ဒ", listOf("ဒ", "္ဒ", "ဓ", "ူ"), hint = "ဒ"),
            KeySpec("ူ", "ူ", "ဓ", "ဓ", listOf("ဓ", "္ဓ", "ူး", "ု"), hint = "ဓ"),
            KeySpec("း", "း", "ဂ", "ဂ", listOf("ဂ", "္ဂ", "ဃ", "၏"), hint = "ဂ"),
        ),
        listOf(
            KeySpec("⇧", action = KeyAction.SHIFT, weight = 1.15f, isSpecial = true),
            KeySpec("ဖ", "ဖ", "ဇ", "ဇ", listOf("ဇ", "္ဖ", "္ဇ", "ဈ"), hint = "ဇ"),
            KeySpec("ထ", "ထ", "ဌ", "ဌ", listOf("ဌ", "္ထ", "္ဌ", "ဋ"), hint = "ဌ"),
            KeySpec("ခ", "ခ", "ဃ", "ဃ", listOf("ဃ", "္ခ", "္ဃ", "ဂ"), hint = "ဃ"),
            KeySpec("လ", "လ", "ဠ", "ဠ", listOf("ဠ", "္လ", "လှ", "လျ"), hint = "ဠ"),
            KeySpec("ဘ", "ဘ", "ယ", "ယ", listOf("ယ", "္ဘ", "ဗ", "ယှ"), hint = "ယ"),
            KeySpec("ည", "ည", "ဉ", "ဉ", listOf("ဉ", "ညှ", "ဉ်"), hint = "ဉ"),
            KeySpec("ာ", "ာ", "ဦ", "ဦ", listOf("ဦ", "ဥ", "ါ", "ား"), hint = "ဦ"),
            KeySpec("ရ", "ရ", "၏", "၏", listOf("၏", "ရွှေ", "ရှ", "ရာ", "၌", "၍"), hint = "၏"),
            KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.25f, isSpecial = true),
        ),
        listOf(
            KeySpec("၁၂၃", action = KeyAction.MODE_SYMBOLS, weight = 1.3f, isSpecial = true),
            KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.0f, isSpecial = true),
            KeySpec("၊", "၊", "ဧ", "ဧ", listOf("၊", "။", "ဧ", "@", "«", "“"), weight = 0.9f, isSpecial = true, hint = "ဧ"),
            KeySpec("✨ မြန်မာ · Gboard", " ", "✨ မြန်မာ · Gboard", " ", action = KeyAction.SPACE, weight = 4.0f),
            KeySpec("။", "။", "ဪ", "ဪ", listOf("။", "၊", "ဪ", "ဩ", "@", "?", "!"), weight = 0.9f, isSpecial = true, hint = "ဪ"),
            KeySpec("↵", action = KeyAction.ENTER, weight = 1.5f, isAccent = true),
        ),
    )

    /**
     * Layout 1: 🎀 Neko Smart (Recommended)
     * Reorganized by everyday Burmese texting frequency:
     * ဟ, ရ, ဝ, ယ, ဖ, ထ, ခ, လ, ဘ, ည + all frequent vowels/marks sit directly on Base!
     * Twin marks (ေ/ဲ, ိ/ီ, ု/ူ, ာ/ါ, ့/ံ, ်/္, ျ/ှ, ြ/ွ) are paired cleanly for 1-flick Swipe-Up!
     */
    private fun myanmarBaganSmart(): List<List<KeySpec>> = listOf(
        listOf(
            KeySpec("ဆ", "ဆ", "ဈ", "ဈ", listOf("ဈ", "္ဆ", "ဇ", "စ"), hint = "ဈ"),
            KeySpec("တ", "တ", "ဋ", "ဋ", listOf("ဋ", "ဌ", "္တ", "ထ", "ဒ"), hint = "ဋ"),
            KeySpec("န", "န", "ဏ", "ဏ", listOf("ဏ", "နှ", "္န", "ဣ", "ဤ"), hint = "ဏ"),
            KeySpec("မ", "မ", "ဌ", "ဌ", listOf("ဌ", "၎", "၎င်း", "မှ", "မြ", "မျ"), hint = "ဌ"),
            KeySpec("အ", "အ", "ဥ", "ဥ", listOf("ဥ", "ဦ", "ဣ", "ဤ", "ဧ", "ဩ", "ဪ"), hint = "ဥ"),
            KeySpec("ပ", "ပ", "ဍ", "ဍ", listOf("ဍ", "၌", "္ပ", "ဖ", "ဗ", "ဘ"), hint = "ဍ"),
            KeySpec("က", "က", "ဂ", "ဂ", listOf("ဂ", "ဃ", "္က", "ကျ", "ကြ", "ခ"), hint = "ဂ"),
            KeySpec("င", "င", "ဎ", "ဎ", listOf("ဎ", "င်္", "၍", "ငှ", "င့်"), hint = "ဎ"),
            KeySpec("သ", "သ", "ဿ", "ဿ", listOf("ဿ", "ဩ", "ဪ", "သွ", "သြ"), hint = "ဿ"),
            KeySpec("စ", "စ", "ဇ", "ဇ", listOf("ဇ", "ဈ", "္စ", "ဆ"), hint = "ဇ"),
        ),
        listOf(
            KeySpec("ေ", "ေ", "ဲ", "ဲ", listOf("ဲ", "ော", "ေါ", "ော်", "ေါ်"), hint = "ဲ"),
            KeySpec("ျ", "ျ", "ှ", "ှ", listOf("ှ", "ျွ", "ျှ", "ြ", "ွ"), hint = "ှ"),
            KeySpec("ိ", "ိ", "ီ", "ီ", listOf("ီ", "ို", "ို့", "ိုး"), hint = "ီ"),
            KeySpec("်", "်", "္", "္", listOf("္", "င်္", "့်", "်း"), hint = "္"),
            KeySpec("ာ", "ာ", "ါ", "ါ", listOf("ါ", "ား", "ါး", "ါ်"), hint = "ါ"),
            KeySpec("့", "့", "ံ", "ံ", listOf("ံ", "ုံး", "ုံ့", "ံ့"), hint = "ံ"),
            KeySpec("ြ", "ြ", "ွ", "ွ", listOf("ွ", "ြွ", "ြှ", "ွှ"), hint = "ွ"),
            KeySpec("ု", "ု", "ူ", "ူ", listOf("ူ", "ူး", "ုန်"), hint = "ူ"),
            KeySpec("း", "း", "၏", "၏", listOf("၏", "၌", "၍", "၎", "၎င်း"), hint = "၏"),
            KeySpec("ဟ", "ဟ", "ဠ", "ဠ", listOf("ဠ", "ဟုတ်", "ဟာ", "ဟင်", "ဟယ်"), hint = "ဠ"),
        ),
        listOf(
            KeySpec("⇧", action = KeyAction.SHIFT, weight = 1.15f, isSpecial = true),
            KeySpec("ဖ", "ဖ", "ဗ", "ဗ", listOf("ဗ", "္ဖ", "္ဗ", "ဘ"), hint = "ဗ"),
            KeySpec("ထ", "ထ", "ဒ", "ဒ", listOf("ဒ", "ဓ", "္ထ", "္ဒ", "ဋ"), hint = "ဒ"),
            KeySpec("ခ", "ခ", "ဃ", "ဃ", listOf("ဃ", "္ခ", "္ဃ", "ဂ"), hint = "ဃ"),
            KeySpec("လ", "လ", "ဓ", "ဓ", listOf("ဓ", "ဠ", "လှ", "လျ", "္လ"), hint = "ဓ"),
            KeySpec("ဘ", "ဘ", "ဦ", "ဦ", listOf("ဦ", "ဥ", "္ဘ", "ဗ"), hint = "ဦ"),
            KeySpec("ည", "ည", "ဉ", "ဉ", listOf("ဉ", "ညှ", "ဉ်", "ည့"), hint = "ဉ"),
            KeySpec("ရ", "ရ", "ဣ", "ဣ", listOf("ဣ", "ဤ", "ရွှေ", "ရှ", "ရာ"), hint = "ဣ"),
            KeySpec("ယ", "ယ", "ဤ", "ဤ", listOf("ဤ", "ဣ", "ယူ", "ယှ"), hint = "ဤ"),
            KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.25f, isSpecial = true),
        ),
        listOf(
            KeySpec("၁၂၃", action = KeyAction.MODE_SYMBOLS, weight = 1.3f, isSpecial = true),
            KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.0f, isSpecial = true),
            KeySpec("ဝ", "ဝ", "၊", "၊", listOf("၊", "။", "ဧ", "ဝယ်", "ဝင်"), weight = 0.95f, hint = "၊"),
            KeySpec("🎀 မြန်မာ · Smart", " ", "🎀 မြန်မာ · Smart", " ", action = KeyAction.SPACE, weight = 3.95f),
            KeySpec("။", "။", "ဩ", "ဩ", listOf("၊", "။", "ဩ", "ဪ", "ဧ", "@", "?", "!"), weight = 0.9f, isSpecial = true, hint = "ဩ"),
            KeySpec("↵", action = KeyAction.ENTER, weight = 1.5f, isAccent = true),
        ),
    )

    /**
     * Layout 2: ❄️ Frozen Phone Style
     * Familiar Myanmar phone keyboard layout with ဟ on Base & ရ/ဝ/ယ on instant Shift/flick-up.
     */
    private fun myanmarFrozenPhone(): List<List<KeySpec>> = listOf(
        listOf(
            KeySpec("ဆ", "ဆ", "ဈ", "ဈ", listOf("ဈ", "္ဆ", "ဇ", "စ"), hint = "ဈ"),
            KeySpec("တ", "တ", "ဋ", "ဋ", listOf("ဋ", "ဌ", "္တ", "ဝ", "ထ"), hint = "ဋ"),
            KeySpec("န", "န", "ဏ", "ဏ", listOf("ဏ", "္န", "နှ", "ဣ", "ဤ"), hint = "ဏ"),
            KeySpec("မ", "မ", "ဌ", "ဌ", listOf("ဌ", "၎", "၎င်း", "မှ", "မြ"), hint = "ဌ"),
            KeySpec("အ", "အ", "ဣ", "ဣ", listOf("ဣ", "ဤ", "ဥ", "ဦ", "ဧ", "ဩ"), hint = "ဣ"),
            KeySpec("ပ", "ပ", "ဍ", "ဍ", listOf("ဍ", "၌", "္ပ", "ဖ", "ဘ"), hint = "ဍ"),
            KeySpec("က", "က", "ဎ", "ဎ", listOf("ဎ", "္က", "ကျ", "ကြ", "ခ"), hint = "ဎ"),
            KeySpec("င", "င", "၍", "၍", listOf("၍", "င်္", "ငှ", "င့်"), hint = "၍"),
            KeySpec("သ", "သ", "ဿ", "ဿ", listOf("ဿ", "ဩ", "ဪ", "သွ"), hint = "ဿ"),
            KeySpec("စ", "စ", "ဇ", "ဇ", listOf("ဇ", "ဈ", "္စ", "ဆ"), hint = "ဇ"),
        ),
        listOf(
            KeySpec("ေ", "ေ", "ဗ", "ဗ", listOf("ဗ", "ဲ", "ော", "ေါ", "ော်"), hint = "ဗ"),
            KeySpec("ျ", "ျ", "ှ", "ှ", listOf("ှ", "ျွ", "ြွ", "ွှ"), hint = "ှ"),
            KeySpec("ိ", "ိ", "ီ", "ီ", listOf("ီ", "ို", "ို့", "ိုး"), hint = "ီ"),
            KeySpec("်", "်", "္", "္", listOf("္", "င်္", "့်", "်း"), hint = "္"),
            KeySpec("ါ", "ါ", "ွ", "ွ", listOf("ွ", "ာ", "ါး", "ါ်"), hint = "ွ"),
            KeySpec("့", "့", "ံ", "ံ", listOf("ံ", "ုံး", "ုံ့"), hint = "ံ"),
            KeySpec("ြ", "ြ", "ဲ", "ဲ", listOf("ဲ", "ဲ့", "ြွ", "ြှ"), hint = "ဲ"),
            KeySpec("ု", "ု", "ဒ", "ဒ", listOf("ဒ", "္ဒ", "ဓ", "ူ"), hint = "ဒ"),
            KeySpec("ူ", "ူ", "ဓ", "ဓ", listOf("ဓ", "္ဓ", "ူး", "ု"), hint = "ဓ"),
            KeySpec("း", "း", "ဂ", "ဂ", listOf("ဂ", "္ဂ", "ဃ", "၏"), hint = "ဂ"),
        ),
        listOf(
            KeySpec("⇧", action = KeyAction.SHIFT, weight = 1.15f, isSpecial = true),
            KeySpec("ဖ", "ဖ", "ဝ", "ဝ", listOf("ဝ", "္ဖ", "ဗ", "ဘ"), hint = "ဝ"),
            KeySpec("ထ", "ထ", "ယ", "ယ", listOf("ယ", "္ထ", "ဌ", "ဋ"), hint = "ယ"),
            KeySpec("ခ", "ခ", "ဃ", "ဃ", listOf("ဃ", "္ခ", "္ဃ", "ဂ"), hint = "ဃ"),
            KeySpec("လ", "လ", "ဠ", "ဠ", listOf("ဠ", "္လ", "လှ", "လျ"), hint = "ဠ"),
            KeySpec("ဘ", "ဘ", "ဦ", "ဦ", listOf("ဦ", "ဥ", "္ဘ", "ဗ"), hint = "ဦ"),
            KeySpec("ည", "ည", "ဉ", "ဉ", listOf("ဉ", "ညှ", "ဉ်"), hint = "ဉ"),
            KeySpec("ာ", "ာ", "ဥ", "ဥ", listOf("ဥ", "ဦ", "ါ", "ား"), hint = "ဥ"),
            KeySpec("ဟ", "ဟ", "ရ", "ရ", listOf("ရ", "ဟုတ်", "ဟာ", "ရွှေ", "ရှ"), hint = "ရ"),
            KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.25f, isSpecial = true),
        ),
        listOf(
            KeySpec("၁၂၃", action = KeyAction.MODE_SYMBOLS, weight = 1.3f, isSpecial = true),
            KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.0f, isSpecial = true),
            KeySpec("၊", "၊", "ဧ", "ဧ", listOf("၊", "။", "ဧ", "@", "«", "“"), weight = 0.9f, isSpecial = true, hint = "ဧ"),
            KeySpec("❄️ မြန်မာ · Frozen", " ", "❄️ မြန်မာ · Frozen", " ", action = KeyAction.SPACE, weight = 4.0f),
            KeySpec("။", "။", "ဩ", "ဩ", listOf("။", "၊", "ဩ", "ဪ", "၏", "?", "!"), weight = 0.9f, isSpecial = true, hint = "ဩ"),
            KeySpec("↵", action = KeyAction.ENTER, weight = 1.5f, isAccent = true),
        ),
    )

    /**
     * Layout 4: ✍️ Zawgyi Positions (100% Pure Unicode Output!)
     * Familiar Zawgyi visual typing flow (ေ+C, ြ+C automatically reordered into valid Unicode!).
     */
    private fun myanmarZawgyiStyle(): List<List<KeySpec>> = listOf(
        listOf(
            KeySpec("ဆ", "ဆ", "ဈ", "ဈ", listOf("ဈ", "္ဆ", "ဇ", "စ"), hint = "ဈ"),
            KeySpec("တ", "တ", "ဝ", "ဝ", listOf("ဝ", "္တ", "ထ", "ဋ"), hint = "ဝ"),
            KeySpec("န", "န", "ဏ", "ဏ", listOf("ဏ", "္န", "နှ", "ဣ", "ဤ"), hint = "ဏ"),
            KeySpec("မ", "မ", "ဋ", "ဋ", listOf("ဋ", "၎", "၎င်း", "မှ", "မြ"), hint = "ဋ"),
            KeySpec("အ", "အ", "ဥ", "ဥ", listOf("ဥ", "ဦ", "ဣ", "ဤ", "ဧ", "ဩ"), hint = "ဥ"),
            KeySpec("ပ", "ပ", "ဌ", "ဌ", listOf("ဌ", "၌", "္ပ", "ဖ", "ဘ"), hint = "ဌ"),
            KeySpec("က", "က", "ဍ", "ဍ", listOf("ဍ", "္က", "ကျ", "ကြ", "ခ"), hint = "ဍ"),
            KeySpec("င", "င", "ဎ", "ဎ", listOf("ဎ", "င်္", "၍", "ငှ"), hint = "ဎ"),
            KeySpec("သ", "သ", "ဿ", "ဿ", listOf("ဿ", "ဩ", "ဪ", "သွ"), hint = "ဿ"),
            KeySpec("စ", "စ", "၏", "၏", listOf("၏", "ဟ", "္စ", "ဇ", "ဈ"), hint = "၏"),
        ),
        listOf(
            KeySpec("ေ", "ေ", "ဗ", "ဗ", listOf("ဗ", "ဲ", "ော", "ေါ", "ော်"), hint = "ဗ"),
            KeySpec("ျ", "ျ", "ှ", "ှ", listOf("ှ", "ျွ", "ြွ", "ွှ"), hint = "ှ"),
            KeySpec("ိ", "ိ", "ီ", "ီ", listOf("ီ", "ို", "ို့", "ိုး"), hint = "ီ"),
            KeySpec("်", "်", "္", "္", listOf("္", "င်္", "့်", "်း"), hint = "္"),
            KeySpec("ါ", "ါ", "ွ", "ွ", listOf("ွ", "ာ", "ါး", "ါ်"), hint = "ွ"),
            KeySpec("့", "့", "ံ", "ံ", listOf("ံ", "ုံး", "ုံ့"), hint = "ံ"),
            KeySpec("ြ", "ြ", "ဲ", "ဲ", listOf("ဲ", "ဲ့", "ြွ", "ြှ"), hint = "ဲ"),
            KeySpec("ု", "ု", "ဒ", "ဒ", listOf("ဒ", "္ဒ", "ဓ", "ူ"), hint = "ဒ"),
            KeySpec("ူ", "ူ", "ဓ", "ဓ", listOf("ဓ", "္ဓ", "ူး", "ု"), hint = "ဓ"),
            KeySpec("း", "း", "ဂ", "ဂ", listOf("ဂ", "္ဂ", "ဃ", "၏"), hint = "ဂ"),
        ),
        listOf(
            KeySpec("⇧", action = KeyAction.SHIFT, weight = 1.15f, isSpecial = true),
            KeySpec("ဖ", "ဖ", "ဇ", "ဇ", listOf("ဇ", "္ဖ", "္ဇ", "ဈ"), hint = "ဇ"),
            KeySpec("ထ", "ထ", "ဦ", "ဦ", listOf("ဦ", "ဥ", "္ထ", "ဌ", "ဋ"), hint = "ဦ"),
            KeySpec("ခ", "ခ", "ဃ", "ဃ", listOf("ဃ", "္ခ", "္ဃ", "ဂ"), hint = "ဃ"),
            KeySpec("လ", "လ", "ဠ", "ဠ", listOf("ဠ", "္လ", "လှ", "လျ"), hint = "ဠ"),
            KeySpec("ဘ", "ဘ", "ယ", "ယ", listOf("ယ", "္ဘ", "ဗ", "ယှ"), hint = "ယ"),
            KeySpec("ည", "ည", "ဉ", "ဉ", listOf("ဉ", "ညှ", "ဉ်"), hint = "ဉ"),
            KeySpec("ာ", "ာ", "ဤ", "ဤ", listOf("ဤ", "ဣ", "ါ", "ား"), hint = "ဤ"),
            KeySpec("ဟ", "ဟ", "ရ", "ရ", listOf("ရ", "ဟုတ်", "ဟာ", "ရွှေ", "ရှ"), hint = "ရ"),
            KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.25f, isSpecial = true),
        ),
        listOf(
            KeySpec("၁၂၃", action = KeyAction.MODE_SYMBOLS, weight = 1.3f, isSpecial = true),
            KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.0f, isSpecial = true),
            KeySpec("၊", "၊", "ဧ", "ဧ", listOf("၊", "။", "ဧ", "@", "«", "“"), weight = 0.9f, isSpecial = true, hint = "ဧ"),
            KeySpec("✍️ မြန်မာ · Zawgyi→Uni", " ", "✍️ မြန်မာ · Zawgyi→Uni", " ", action = KeyAction.SPACE, weight = 4.0f),
            KeySpec("။", "။", "ဩ", "ဩ", listOf("။", "၊", "ဩ", "ဪ", "@", "?", "!"), weight = 0.9f, isSpecial = true, hint = "ဩ"),
            KeySpec("↵", action = KeyAction.ENTER, weight = 1.5f, isAccent = true),
        ),
    )

    /**
     * Layout 5: 🔤 Phonetic ABC (By English QWERTY Sound!)
     * w→ဝ/ွ, e→ေ/ဲ, r→ရ/ြ, t→တ/ထ, y→ယ/ျ, u→ု/ူ, i→ိ/ီ, o→အ/ဥ, p→ပ/ဖ
     * a→ာ/ါ, s→သ/ဿ, d→ဒ/ဓ, f→်/္, g→ဂ/ဃ, h→ဟ/ှ, j→့/ံ, k→က/ခ, l→လ/ဠ, ;→း/၏
     */
    private fun myanmarPhoneticAbc(): List<List<KeySpec>> = listOf(
        listOf(
            KeySpec("ဆ", "ဆ", "ဈ", "ဈ", listOf("ဈ", "္ဆ", "စ", "ဇ"), hint = "ဈ"),
            KeySpec("ဝ", "ဝ", "ွ", "ွ", listOf("ွ", "ွှ", "ဝယ်", "ဝင်"), hint = "ွ"),
            KeySpec("ေ", "ေ", "ဲ", "ဲ", listOf("ဲ", "ော", "ေါ", "ော်", "ဧ"), hint = "ဲ"),
            KeySpec("ရ", "ရ", "ြ", "ြ", listOf("ြ", "ြွ", "ရွှေ", "ရှ"), hint = "ြ"),
            KeySpec("တ", "တ", "ထ", "ထ", listOf("ထ", "ဋ", "ဌ", "္တ"), hint = "ထ"),
            KeySpec("ယ", "ယ", "ျ", "ျ", listOf("ျ", "ျွ", "ယူ", "ယှ"), hint = "ျ"),
            KeySpec("ု", "ု", "ူ", "ူ", listOf("ူ", "ဥ", "ဦ", "ူး"), hint = "ူ"),
            KeySpec("ိ", "ိ", "ီ", "ီ", listOf("ီ", "ဣ", "ဤ", "ို", "ို့"), hint = "ီ"),
            KeySpec("အ", "အ", "ဥ", "ဥ", listOf("ဥ", "ဦ", "ဣ", "ဤ", "ဧ", "ဩ", "ဪ"), hint = "ဥ"),
            KeySpec("ပ", "ပ", "ဖ", "ဖ", listOf("ဖ", "္ပ", "၌", "ဗ", "ဘ"), hint = "ဖ"),
        ),
        listOf(
            KeySpec("ာ", "ာ", "ါ", "ါ", listOf("ါ", "ား", "ါး", "ါ်"), hint = "ါ"),
            KeySpec("သ", "သ", "ဿ", "ဿ", listOf("ဿ", "ဩ", "ဪ", "သွ"), hint = "ဿ"),
            KeySpec("ဒ", "ဒ", "ဓ", "ဓ", listOf("ဓ", "ဍ", "ဎ", "္ဒ", "္ဓ"), hint = "ဓ"),
            KeySpec("်", "်", "္", "္", listOf("္", "င်္", "့်", "်း"), hint = "္"),
            KeySpec("ဂ", "ဂ", "ဃ", "ဃ", listOf("ဃ", "္ဂ", "္ဃ"), hint = "ဃ"),
            KeySpec("ဟ", "ဟ", "ှ", "ှ", listOf("ှ", "ွှ", "ဟုတ်", "ဟာ"), hint = "ှ"),
            KeySpec("့", "့", "ံ", "ံ", listOf("ံ", "ုံး", "ုံ့"), hint = "ံ"),
            KeySpec("က", "က", "ခ", "ခ", listOf("ခ", "္က", "ကျ", "ကြ"), hint = "ခ"),
            KeySpec("လ", "လ", "ဠ", "ဠ", listOf("ဠ", "္လ", "လှ", "လျ"), hint = "ဠ"),
            KeySpec("း", "း", "၏", "၏", listOf("၏", "၌", "၍", "၎", "၎င်း"), hint = "၏"),
        ),
        listOf(
            KeySpec("⇧", action = KeyAction.SHIFT, weight = 1.15f, isSpecial = true),
            KeySpec("ဇ", "ဇ", "ဋ", "ဋ", listOf("ဋ", "ဈ", "္ဇ"), hint = "ဋ"),
            KeySpec("င", "င", "ဌ", "ဌ", listOf("ဌ", "င်္", "၍", "ငှ"), hint = "ဌ"),
            KeySpec("စ", "စ", "ဍ", "ဍ", listOf("ဍ", "္စ", "ဆ", "ဇ"), hint = "ဍ"),
            KeySpec("ဗ", "ဗ", "ဎ", "ဎ", listOf("ဎ", "္ဗ", "ဘ", "ပ"), hint = "ဎ"),
            KeySpec("ဘ", "ဘ", "ဦ", "ဦ", listOf("ဦ", "ဥ", "္ဘ", "ဗ"), hint = "ဦ"),
            KeySpec("န", "န", "ဏ", "ဏ", listOf("ဏ", "္န", "နှ"), hint = "ဏ"),
            KeySpec("မ", "မ", "ည", "ည", listOf("ည", "ဉ", "၎", "၎င်း", "မှ"), hint = "ည"),
            KeySpec("ဉ", "ဉ", "ဣ", "ဣ", listOf("ဣ", "ဤ", "ည", "၌", "၍", "၎"), hint = "ဣ"),
            KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.25f, isSpecial = true),
        ),
        listOf(
            KeySpec("၁၂၃", action = KeyAction.MODE_SYMBOLS, weight = 1.3f, isSpecial = true),
            KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.0f, isSpecial = true),
            KeySpec("၊", "၊", "ဧ", "ဧ", listOf("၊", "။", "ဧ", "@", "«", "“"), weight = 0.9f, isSpecial = true, hint = "ဧ"),
            KeySpec("🔤 မြန်မာ · Phonetic", " ", "🔤 မြန်မာ · Phonetic", " ", action = KeyAction.SPACE, weight = 4.0f),
            KeySpec("။", "။", "ဩ", "ဩ", listOf("။", "၊", "ဩ", "ဪ", "@", "?", "!"), weight = 0.9f, isSpecial = true, hint = "ဩ"),
            KeySpec("↵", action = KeyAction.ENTER, weight = 1.5f, isAccent = true),
        ),
    )

    /**
     * Layout 6: 🧸 Big Cozy Keys (Chunky Marshmallow Keys — 9+9+7!)
     * 11% wider keys per row for zero-typo relaxed thumb typing while STILL keeping
     * all 33 consonants + 4 medials + 13 vowels/marks + ဉ ၏ ၊ ။ directly on Base/Shift!
     */
    private fun myanmarBigCozy(): List<List<KeySpec>> = listOf(
        listOf(
            KeySpec("ဆ", "ဆ", "ဈ", "ဈ", listOf("ဈ", "္ဆ", "ဇ", "စ"), hint = "ဈ"),
            KeySpec("တ", "တ", "ထ", "ထ", listOf("ထ", "္တ", "ဋ", "ဌ"), hint = "ထ"),
            KeySpec("န", "န", "ဏ", "ဏ", listOf("ဏ", "္န", "နှ", "ဣ", "ဤ"), hint = "ဏ"),
            KeySpec("မ", "မ", "ဖ", "ဖ", listOf("ဖ", "၎", "၎င်း", "မှ", "မြ"), hint = "ဖ"),
            KeySpec("အ", "အ", "ဗ", "ဗ", listOf("ဗ", "ဥ", "ဦ", "ဣ", "ဤ", "ဧ", "ဩ", "ဪ"), hint = "ဗ"),
            KeySpec("ပ", "ပ", "ဘ", "ဘ", listOf("ဘ", "၌", "္ပ", "ဖ", "ဗ"), hint = "ဘ"),
            KeySpec("က", "က", "ခ", "ခ", listOf("ခ", "္က", "ကျ", "ကြ"), hint = "ခ"),
            KeySpec("င", "င", "ည", "ည", listOf("ည", "ဉ", "င်္", "၍"), hint = "ည"),
            KeySpec("သ", "သ", "စ", "စ", listOf("စ", "ဿ", "ဩ", "ဪ", "သွ"), hint = "စ"),
        ),
        listOf(
            KeySpec("ေ", "ေ", "ဲ", "ဲ", listOf("ဲ", "ော", "ေါ", "ော်", "ေါ်"), hint = "ဲ"),
            KeySpec("ျ", "ျ", "ှ", "ှ", listOf("ှ", "ျွ", "ျှ", "ွှ"), hint = "ှ"),
            KeySpec("ိ", "ိ", "ီ", "ီ", listOf("ီ", "ို", "ို့", "ိုး"), hint = "ီ"),
            KeySpec("်", "်", "္", "္", listOf("္", "င်္", "့်", "်း"), hint = "္"),
            KeySpec("ာ", "ာ", "ါ", "ါ", listOf("ါ", "ား", "ါး", "ါ်"), hint = "ါ"),
            KeySpec("့", "့", "ံ", "ံ", listOf("ံ", "ုံး", "ုံ့"), hint = "ံ"),
            KeySpec("ြ", "ြ", "ွ", "ွ", listOf("ွ", "ြွ", "ြှ", "ွှ"), hint = "ွ"),
            KeySpec("ု", "ု", "ူ", "ူ", listOf("ူ", "ူး", "ုန်"), hint = "ူ"),
            KeySpec("း", "း", "၏", "၏", listOf("၏", "၌", "၍", "၎", "ဿ"), hint = "၏"),
        ),
        listOf(
            KeySpec("⇧", action = KeyAction.SHIFT, weight = 1.2f, isSpecial = true),
            KeySpec("ဟ", "ဟ", "ဠ", "ဠ", listOf("ဠ", "ဟုတ်", "ဟာ", "ဟင်"), hint = "ဠ"),
            KeySpec("ရ", "ရ", "ဋ", "ဋ", listOf("ဋ", "ရွှေ", "ရှ", "ရာ"), hint = "ဋ"),
            KeySpec("ဝ", "ဝ", "ဌ", "ဌ", listOf("ဌ", "ဝယ်", "ဝင်"), hint = "ဌ"),
            KeySpec("ယ", "ယ", "ဍ", "ဍ", listOf("ဍ", "ယူ", "ယှ"), hint = "ဍ"),
            KeySpec("လ", "လ", "ဎ", "ဎ", listOf("ဎ", "ဠ", "လှ", "လျ"), hint = "ဎ"),
            KeySpec("ဒ", "ဒ", "ဓ", "ဓ", listOf("ဓ", "္ဒ", "္ဓ"), hint = "ဓ"),
            KeySpec("ဂ", "ဂ", "ဃ", "ဃ", listOf("ဃ", "္ဂ", "္ဃ"), hint = "ဃ"),
            KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.3f, isSpecial = true),
        ),
        listOf(
            KeySpec("၁၂၃", action = KeyAction.MODE_SYMBOLS, weight = 1.3f, isSpecial = true),
            KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.0f, isSpecial = true),
            KeySpec("၊", "၊", "ဇ", "ဇ", listOf("ဇ", "ဧ", "၌", "၍", "@", "«"), weight = 0.9f, isSpecial = true, hint = "ဇ"),
            KeySpec("🧸 မြန်မာ · Big Cozy", " ", "🧸 မြန်မာ · Big Cozy", " ", action = KeyAction.SPACE, weight = 3.95f),
            KeySpec("။", "။", "ဉ", "ဉ", listOf("ဉ", "ဩ", "ဪ", "ဧ", "ဿ", "ဣ", "ဤ", "ဥ", "ဦ", "@"), weight = 0.9f, isSpecial = true, hint = "ဉ"),
            KeySpec("↵", action = KeyAction.ENTER, weight = 1.45f, isAccent = true),
        ),
    )

    /**
     * Layout 7: ☸ Pāḷi Monastic Scholar (ရဟန်းသံဃာ / ကျမ်းစာ / သုတေသီ)
     * Direct 1-tap `◌္` Virama stacking, 1-tap `င်္` Kinzi, every Pāḷi cerebral/aspirated
     * consonant (ဋ ဌ ဍ ဎ ဏ ဃ ဈ ဉ ဓ ဘ ဠ ဿ), and every long-press ပါဌ်ဆင့် conjunct right on key caps!
     */
    private fun myanmarPaliMonastic(): List<List<KeySpec>> = listOf(
        listOf(
            KeySpec("ဆ", "ဆ", "ဈ", "ဈ", listOf("ဈ", "္ဆ", "စ္ဆ", "ဇ"), hint = "ဈ"),
            KeySpec("တ", "တ", "ဋ", "ဋ", listOf("ဋ", "တ္တ", "တ္ထ", "ဋ္ဋ", "ဋ္ဌ"), hint = "ဋ"),
            KeySpec("န", "န", "ဏ", "ဏ", listOf("ဏ", "န္န", "န္တ", "န္ဒ", "ဏ္ဏ", "ဏ္ဍ"), hint = "ဏ"),
            KeySpec("မ", "မ", "ဌ", "ဌ", listOf("ဌ", "မ္မ", "မ္ပ", "မ္ဗ", "ဋ္ဌ", "၎င်း"), hint = "ဌ"),
            KeySpec("အ", "အ", "ဣ", "ဣ", listOf("ဣ", "ဤ", "ဥ", "ဦ", "ဧ", "ဩ", "ဪ"), hint = "ဣ"),
            KeySpec("ပ", "ပ", "ဍ", "ဍ", listOf("ဍ", "ပ္ပ", "ပ္ဖ", "ဍ္ဍ", "ဍ္ဎ", "၌"), hint = "ဍ"),
            KeySpec("က", "က", "ဂ", "ဂ", listOf("ဂ", "က္က", "က္ခ", "ဂ္ဂ", "ဂ္ဃ", "ဃ"), hint = "ဂ"),
            KeySpec("င", "င", "င်္", "င်္", listOf("င်္", "င္က", "င္ဂ", "ဎ", "၍"), hint = "င်္"),
            KeySpec("သ", "သ", "ဿ", "ဿ", listOf("ဿ", "သ္သ", "ဩ", "ဪ", "ၐ", "ၑ"), hint = "ဿ"),
            KeySpec("စ", "စ", "ဇ", "ဇ", listOf("ဇ", "စ္စ", "စ္ဆ", "ဇ္ဇ", "ဈ"), hint = "ဇ"),
            KeySpec("ဟ", "ဟ", "ဠ", "ဠ", listOf("ဠ", "ဟ္မ", "ဟ္န", "ဟွ", "ဧ"), hint = "ဠ"),
        ),
        listOf(
            KeySpec("ေ", "ေ", "ဲ", "ဲ", listOf("ဲ", "ော", "ေါ", "ော်", "ဧ"), hint = "ဲ"),
            KeySpec("ျ", "ျ", "ှ", "ှ", listOf("ှ", "ျွ", "ျှ", "ွ"), hint = "ှ"),
            KeySpec("ိ", "ိ", "ီ", "ီ", listOf("ီ", "ို", "ဣ", "ဤ"), hint = "ီ"),
            KeySpec("်", "်", "္", "္", listOf("္", "င်္", "ံ", "်း"), hint = "္"),
            KeySpec("◌္", "္", "င်္", "င်္", listOf("င်္", "္တ", "္ထ", "္ဒ", "္ဓ", "္န", "္ပ", "္ဗ"), hint = "င်္"),
            KeySpec("ါ", "ါ", "ာ", "ာ", listOf("ာ", "ါး", "ား", "ါ်"), hint = "ာ"),
            KeySpec("့", "့", "ံ", "ံ", listOf("ံ", "ံ့", "ုံး", "ၒ", "ၓ"), hint = "ံ"),
            KeySpec("ြ", "ြ", "ွ", "ွ", listOf("ွ", "ြွ", "ြှ"), hint = "ွ"),
            KeySpec("ု", "ု", "ူ", "ူ", listOf("ူ", "ဥ", "ဦ", "ူး"), hint = "ူ"),
            KeySpec("း", "း", "၏", "၏", listOf("၏", "၌", "၍", "၎", "၎င်း", "ဪ"), hint = "၏"),
        ),
        listOf(
            KeySpec("⇧", action = KeyAction.SHIFT, weight = 1.12f, isSpecial = true),
            KeySpec("ဖ", "ဖ", "ဗ", "ဗ", listOf("ဗ", "ဗ္ဗ", "ဗ္ဘ", "ပ္ဖ", "ဘ"), hint = "ဗ"),
            KeySpec("ထ", "ထ", "ဒ", "ဒ", listOf("ဒ", "ဒ္ဒ", "ဒ္ဓ", "ဓ", "တ္ထ"), hint = "ဒ"),
            KeySpec("ခ", "ခ", "ဃ", "ဃ", listOf("ဃ", "က္ခ", "ဂ္ဃ"), hint = "ဃ"),
            KeySpec("လ", "လ", "ဓ", "ဓ", listOf("ဓ", "လ္လ", "ဠ", "ဒ္ဓ"), hint = "ဓ"),
            KeySpec("ဘ", "ဘ", "ဦ", "ဦ", listOf("ဦ", "ဥ", "ဗ္ဘ", "ဘ္ဘ"), hint = "ဦ"),
            KeySpec("ည", "ည", "ဉ", "ဉ", listOf("ဉ", "ည္ည", "ဉ္စ", "ဉ္ဇ"), hint = "ဉ"),
            KeySpec("ယ", "ယ", "ရ", "ရ", listOf("ရ", "ယ္ယ", "ယှ", "ၒ"), hint = "ရ"),
            KeySpec("ဎ", "ဎ", "ဩ", "ဩ", listOf("ဩ", "ဪ", "ဋ္ဌ", "ဍ္ဎ"), hint = "ဩ"),
            KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.22f, isSpecial = true),
        ),
        listOf(
            KeySpec("၁၂၃", action = KeyAction.MODE_SYMBOLS, weight = 1.25f, isSpecial = true),
            KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 0.95f, isSpecial = true),
            KeySpec("၊", "၊", "@", "@", listOf("@", "။", "ဧ", "«", "“"), weight = 0.85f, isSpecial = true, hint = "@"),
            KeySpec("☸ မြန်မာ · ပါဠိ", " ", "☸ မြန်မာ · ပါဠိ", " ", action = KeyAction.SPACE, weight = 3.85f),
            KeySpec("။", "။", "ဪ", "ဪ", listOf("ဪ", "ဩ", "၊", "?", "!", "@"), weight = 0.85f, isSpecial = true, hint = "ဪ"),
            KeySpec("↵", action = KeyAction.ENTER, weight = 1.45f, isAccent = true),
        ),
    )

    /**
     * Layout 8: 🕉️ Roman Pāḷi / IAST + Yuttadhammo ask-pali + Velthuis Scholarly Latin
     * Aligned with `yuttadhammo/ask-pali-keyboard/res/xml/pali.xml` & `SIL Indic Roman`
     * while typing ASCII Velthuis combos (aa -> ā, "n -> ṅ, ~n -> ñ, .t -> ṭ) converts automatically!
     */
    private fun romanPaliRows(): List<List<KeySpec>> = listOf(
        listOf(
            KeySpec("q", "q", "Q", "Q", listOf("1", "@", "ś"), hint = "1"),
            KeySpec("w", "w", "W", "W", listOf("2", "ṁ"), hint = "2"),
            KeySpec("e", "e", "E", "E", listOf("ē", "Ē", "3", "é", "è"), hint = "ē"),
            KeySpec("r", "r", "R", "R", listOf("ṛ", "ṝ", "Ṛ", "4"), hint = "ṛ"),
            KeySpec("t", "t", "T", "T", listOf("ṭ", "Ṭ", "5"), hint = "ṭ"),
            KeySpec("y", "y", "Y", "Y", listOf("ñ", "Ñ", "ṅ", "6"), hint = "ñ"),
            KeySpec("u", "u", "U", "U", listOf("ū", "Ū", "7"), hint = "ū"),
            KeySpec("i", "i", "I", "I", listOf("ī", "Ī", "8"), hint = "ī"),
            KeySpec("o", "o", "O", "O", listOf("ō", "Ō", "9", "☸"), hint = "ō"),
            KeySpec("p", "p", "P", "P", listOf("0", "π"), hint = "0"),
        ),
        listOf(
            KeySpec("a", "a", "A", "A", listOf("ā", "Ā", "ă", "@"), hint = "ā"),
            KeySpec("s", "s", "S", "S", listOf("ṣ", "ś", "Ṣ", "Ś"), hint = "ṣ"),
            KeySpec("d", "d", "D", "D", listOf("ḍ", "Ḍ", "dh"), hint = "ḍ"),
            KeySpec("f", "f", "F", "F", listOf("ṁ", "ṃ"), hint = "ṁ"),
            KeySpec("g", "g", "G", "G", listOf("ṅ", "Ṅ", "gh"), hint = "ṅ"),
            KeySpec("h", "h", "H", "H", listOf("ḥ", "Ḥ", "ॐ"), hint = "ḥ"),
            KeySpec("j", "j", "J", "J", listOf("ñ", "jh"), hint = ";"),
            KeySpec("k", "k", "K", "K", listOf("kh", "☸"), hint = ":"),
            KeySpec("l", "l", "L", "L", listOf("ḷ", "ḹ", "Ḷ"), hint = "ḷ"),
        ),
        listOf(
            KeySpec("⇧", action = KeyAction.SHIFT, weight = 1.4f, isSpecial = true),
            KeySpec("z", "z", "Z", "Z", listOf("~", "☸")),
            KeySpec("x", "x", "X", "X", listOf("ś", "Ś", "×"), hint = "ś"),
            KeySpec("c", "c", "C", "C", listOf("ch", "©")),
            KeySpec("v", "v", "V", "V", listOf("ṅ", "✓")),
            KeySpec("b", "b", "B", "B", listOf("bh", "•")),
            KeySpec("n", "n", "N", "N", listOf("ṇ", "ñ", "ṅ", "Ṇ", "Ñ", "Ṅ"), hint = "ṇ"),
            KeySpec("m", "m", "M", "M", listOf("ṃ", "ṁ", "Ṃ", "Ṁ", "?", "!"), hint = "ṃ"),
            KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.4f, isSpecial = true),
        ),
        listOf(
            KeySpec("?123", action = KeyAction.MODE_SYMBOLS, weight = 1.3f, isSpecial = true),
            KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.0f, isSpecial = true),
            KeySpec(",", ",", "@", "@", listOf("@", ";", ":", "\"", "~", "."), weight = 0.85f, isSpecial = true, hint = "@"),
            KeySpec("🕉️ Roman Pāḷi · IAST", " ", "🕉️ Roman Pāḷi · IAST", " ", action = KeyAction.SPACE, weight = 3.9f),
            KeySpec(".", ".", ".", ".", listOf("?", "!", "…", "।", "॥", "@", "☸"), weight = 0.85f, isSpecial = true, hint = "।"),
            KeySpec("↵", action = KeyAction.ENTER, weight = 1.5f, isAccent = true),
        ),
    )

    /**
     * Layout 10: 🌊 Neko Flow Duo (Corpus Frequency-First Bilingual Layout)
     * Row 1 (Top Consonants 10-19) : အ လ ည ခ ယ ဖ ထ ဆ ဘ ဝ
     * Row 2 (Home Row Consonants 1-9): က င သ ပ စ ရ န မ တ (72.8% usage!)
     * Row 3 (Bottom Consonants 20-26): ⇧ ဒ ဟ ဂ ဗ ဇ ဉ ဏ ⌫
     * Row 4 (Vowels & Diacritic Layer): Primary (ေ ာ ိ ု ် း ျ ြ ွ ှ) + Shift/LP Secondary (ဲ ါ ီ ူ ္ ံ ့ ၊ ။ ၌)
     */
    private fun myanmarNekoFlowDuo(): List<List<KeySpec>> = listOf(
        listOf(
            KeySpec("အ", "အ", "ဧ", "ဧ", listOf("ဣ", "ဤ", "ဥ", "ဦ", "ဧ", "ဩ", "ဪ"), hint = "ဧ"),
            KeySpec("လ", "လ", "ဠ", "ဠ", listOf("ဠ", "ဋ", "လှ", "လျ", "္လ"), hint = "ဠ"),
            KeySpec("ည", "ည", "ဉ", "ဉ", listOf("ဉ", "ဍ", "ညှ", "ဉ်"), hint = "ဉ"),
            KeySpec("ခ", "ခ", "ဃ", "ဃ", listOf("ဃ", "္ခ", "္ဃ"), hint = "ဃ"),
            KeySpec("ယ", "ယ", "ျ", "ျ", listOf("ျ", "ယှ", "ယူ"), hint = "ျ"),
            KeySpec("ဖ", "ဖ", "ဗ", "ဗ", listOf("ဗ", "္ဖ", "ဘ"), hint = "ဗ"),
            KeySpec("ထ", "ထ", "ဌ", "ဌ", listOf("ဌ", "ဎ", "္ထ", "ဋ"), hint = "ဌ"),
            KeySpec("ဆ", "ဆ", "ဈ", "ဈ", listOf("ဈ", "ဿ", "္ဆ", "ဇ"), hint = "ဈ"),
            KeySpec("ဘ", "ဘ", "ဨ", "ဨ", listOf("ဗ", "္ဘ", "ဨ"), hint = "ဗ"),
            KeySpec("ဝ", "ဝ", "ွ", "ွ", listOf("ွ", "၍", "ဝယ်", "ဝင်"), hint = "ွ"),
        ),
        listOf(
            KeySpec("က", "က", "္က", "္က", listOf("္က", "ကျ", "ကြ", "ခ", "ဂ"), hint = "္က"),
            KeySpec("င", "င", "င်္", "င်္", listOf("င်္", "င့်", "င်း", "၍"), hint = "င်္"),
            KeySpec("သ", "သ", "ဿ", "ဿ", listOf("ဿ", "ၐ", "ၑ", "သွ"), hint = "ဿ"),
            KeySpec("ပ", "ပ", "္ပ", "္ပ", listOf("္ပ", "ဖ", "ဗ", "ဘ"), hint = "္ပ"),
            KeySpec("စ", "စ", "္စ", "္စ", listOf("္စ", "ဆ", "ဇ", "ဈ"), hint = "္စ"),
            KeySpec("ရ", "ရ", "ြ", "ြ", listOf("ြ", "ရှ", "ရွှေ", "၏", "၍"), hint = "ြ"),
            KeySpec("န", "န", "ဏ", "ဏ", listOf("ဏ", "္န", "နှ", "နာ"), hint = "ဏ"),
            KeySpec("မ", "မ", "ှ", "ှ", listOf("ှ", "မှ", "မြ", "မျ", "၎", "၎င်း"), hint = "ှ"),
            KeySpec("တ", "တ", "ဋ", "ဋ", listOf("ဋ", "ဌ", "္တ", "ထ", "ဒ"), hint = "ဋ"),
        ),
        listOf(
            KeySpec("⇧", action = KeyAction.SHIFT, weight = 1.25f, isSpecial = true),
            KeySpec("ဒ", "ဒ", "ဓ", "ဓ", listOf("ဓ", "ဍ", "ဎ", "္ဒ", "္ဓ"), hint = "ဓ"),
            KeySpec("ဟ", "ဟ", "ှ", "ှ", listOf("ှ", "ဟုတ်", "ဟာ", "ဟင်", "ဟယ်"), hint = "ှ"),
            KeySpec("ဂ", "ဂ", "ဃ", "ဃ", listOf("ဃ", "္ဂ", "ဂျ"), hint = "ဃ"),
            KeySpec("ဗ", "ဗ", "ဘ", "ဘ", listOf("ဘ", "္ဗ", "ဖ"), hint = "ဘ"),
            KeySpec("ဇ", "ဇ", "ဈ", "ဈ", listOf("ဈ", "ဉ", "္ဇ"), hint = "ဈ"),
            KeySpec("ဉ", "ဉ", "ဋ", "ဋ", listOf("ဋ", "ဌ", "ဍ", "ဎ", "ည"), hint = "ဋ"),
            KeySpec("ဏ", "ဏ", "ဿ", "ဿ", listOf("ဿ", "ဠ", "၏", "၌", "၎"), hint = "ဿ"),
            KeySpec("⌫", action = KeyAction.BACKSPACE, weight = 1.35f, isSpecial = true),
        ),
        listOf(
            KeySpec("ေ", "ေ", "ဲ", "ဲ", listOf("ဲ", "ော", "ေါ", "ော်", "ေါ်"), hint = "ဲ"),
            KeySpec("ာ", "ာ", "ါ", "ါ", listOf("ါ", "ား", "ါး", "ါ်"), hint = "ါ"),
            KeySpec("ိ", "ိ", "ီ", "ီ", listOf("ီ", "ို", "ို့", "ိုး"), hint = "ီ"),
            KeySpec("ု", "ု", "ူ", "ူ", listOf("ူ", "ူး", "ုန်"), hint = "ူ"),
            KeySpec("်", "်", "္", "္", listOf("္", "င်္", "့်", "်း"), hint = "္"),
            KeySpec("း", "း", "ံ", "ံ", listOf("ံ", "့", "ံ့"), hint = "ံ"),
            KeySpec("ျ", "ျ", "့", "့", listOf("့", "ျွ", "ျှ"), hint = "့"),
            KeySpec("ြ", "ြ", "၊", "၊", listOf("၊", "။", "ြွ", "ြှ"), hint = "၊"),
            KeySpec("ွ", "ွ", "။", "။", listOf("။", "၊", "ွှ"), hint = "။"),
            KeySpec("ှ", "ှ", "၌", "၌", listOf("၌", "၏", "၍", "၎", "၎င်း"), hint = "၌"),
        ),
        listOf(
            KeySpec("၁၂၃", action = KeyAction.MODE_SYMBOLS, weight = 1.3f, isSpecial = true),
            KeySpec("🌐", action = KeyAction.SWITCH_LANG, weight = 1.0f, isSpecial = true),
            KeySpec("၊", "၊", "ဧ", "ဧ", listOf("၊", "။", "ဧ", "@", "«", "“"), weight = 0.9f, isSpecial = true, hint = "ဧ"),
            KeySpec("🌊 မြန်မာ · Flow Duo", " ", "🌊 မြန်မာ · Flow Duo", " ", action = KeyAction.SPACE, weight = 4.0f),
            KeySpec("။", "။", "ဪ", "ဪ", listOf("။", "၊", "ဪ", "ဩ", "@", "?", "!"), weight = 0.9f, isSpecial = true, hint = "ဪ"),
            KeySpec("↵", action = KeyAction.ENTER, weight = 1.5f, isAccent = true),
        ),
    )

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
            icon = "😊",
            titleEn = "Smileys",
            titleMy = "မျက်နှာများ",
            keywords = "smile happy laugh cry love face mood emotion ပြုံး ပျော် ငို ရယ် ချစ် စိတ်",
            items = listOf(
                "😀", "😃", "😄", "😁", "😆", "🥹", "😅", "😂", "🤣", "😊",
                "😇", "🙂", "🙃", "😉", "😌", "😍", "🥰", "😘", "😗", "😙",
                "😚", "😋", "😛", "😜", "🤪", "😝", "🤑", "🤗", "🤭", "🫢",
                "🫣", "🤫", "🤔", "🫡", "🤐", "🤨", "😐", "😑", "😶", "🫥",
                "😏", "😒", "🙄", "😬", "😮‍💨", "🤥", "🫠", "😴", "😪", "🤤",
                "😵", "🤯", "🥳", "🥸", "😎", "🤓", "🧐", "😕", "😟", "🙁",
                "☹️", "😮", "😯", "😲", "😳", "🥺", "😦", "😨", "😰", "😥",
                "😢", "😭", "😱", "😖", "😣", "😞", "😓", "😩", "😫", "🥱",
                "😤", "😡", "😠", "🤬", "😈", "💀", "👻", "👽", "🤖",
            ),
        ),
        CuteEmojiTab(
            icon = "💖",
            titleEn = "Hearts & Hands",
            titleMy = "အသည်းနှင့် လက်",
            keywords = "heart love hand gesture please thanks ok thumbs pray အသည်း ချစ် မေတ္တာ လက် ကျေးဇူး",
            items = listOf(
                "❤️", "🩷", "🧡", "💛", "💚", "💙", "🩵", "💜", "🤎", "🖤",
                "🩶", "🤍", "💖", "💗", "💓", "💞", "💕", "💘", "💝", "❣️",
                "❤️‍🔥", "❤️‍🩹", "💔", "🫶", "💌", "💋", "💒", "🙏", "👍", "👎",
                "👏", "🙌", "🤝", "👌", "🤌", "✌️", "🤞", "🫰", "🤟", "🤘",
                "🤙", "👋", "🤚", "✋", "🖖", "✍️", "💪", "🫂", "👆", "👇",
                "👈", "👉", "☝️", "🫵", "✊", "👊",
            ),
        ),
        CuteEmojiTab(
            icon = "🎀",
            titleEn = "Girly & Cute",
            titleMy = "ချစ်စရာလေးများ",
            keywords = "cute girly kawaii ribbon sparkle pink flower crown ချစ်စရာ ဖဲကြိုး ပန်း",
            items = listOf(
                "🎀", "🌸", "🪷", "🪻", "🌷", "🌺", "🌹", "🌼", "💐", "🦋",
                "🦢", "🕊️", "🐱", "🐾", "🐰", "🧸", "🩰", "🪞", "👑", "💎",
                "💍", "👛", "🛍️", "✨", "🌟", "💫", "🌙", "☁️", "🌈", "🫧",
                "🐚", "🎠", "🎡", "🎨", "🍓", "🍒", "🍑", "🧁", "🍰", "🍡",
                "🧋", "🍵", "💌",
            ),
        ),
        CuteEmojiTab(
            icon = "🐱",
            titleEn = "Animals & Nature",
            titleMy = "တိရစ္ဆာန်/သဘာဝ",
            keywords = "cat dog animal pet tree sun moon weather rain flower star ကြောင် ခွေး ပန်း မိုး နေ လ",
            items = listOf(
                "🐱", "🐈", "🐈‍⬛", "🐶", "🐕", "🐩", "🐰", "🐇", "🦊", "🐻",
                "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵", "🙈", "🙉",
                "🙊", "🐔", "🐧", "🐦", "🐣", "🦆", "🦅", "🦉", "🐺", "🐴",
                "🦄", "🐝", "🦋", "🐞", "🐢", "🐙", "🐠", "🐬", "🐳", "🐘",
                "🦒", "🦚", "🦜", "🦩", "🦢", "🕊️", "🌞", "☀️", "⛅", "☁️",
                "🌧️", "⛈️", "❄️", "🌈", "☔", "⚡", "🔥", "💧", "🌊", "🌍",
                "🌙", "⭐", "🌟", "🌱", "🌿", "🍀", "🌲", "🌴", "🌵", "🌻",
            ),
        ),
        CuteEmojiTab(
            icon = "🍰",
            titleEn = "Food & Cafe",
            titleMy = "မုန့်နှင့် ကော်ဖီ",
            keywords = "food drink eat fruit cake coffee tea rice noodles boba စား သောက် မုန့် ကော်ဖီ ထမင်း",
            items = listOf(
                "🍏", "🍎", "🍐", "🍊", "🍋", "🍌", "🍉", "🍇", "🍓", "🫐",
                "🍒", "🍑", "🥭", "🍍", "🥥", "🥝", "🍅", "🥑", "🌽", "🌶️",
                "🥐", "🍞", "🧀", "🍳", "🥞", "🍔", "🍟", "🍕", "🌮", "🍜",
                "🍝", "🍲", "🍛", "🍣", "🍱", "🥟", "🍤", "🍚", "🍦", "🍨",
                "🍩", "🍪", "🎂", "🍰", "🧁", "🥧", "🍫", "🍬", "🍭", "🍮",
                "🍯", "🥛", "☕", "🫖", "🍵", "🧋", "🧃", "🥤", "🍻", "🥂",
            ),
        ),
        CuteEmojiTab(
            icon = "🎉",
            titleEn = "Party & Music",
            titleMy = "ပွဲ/ဂီတ/ကစား",
            keywords = "party celebrate birthday music song sport game art trophy ပွဲ ဂီတ သီချင်း မွေးနေ့",
            items = listOf(
                "🎉", "🎊", "🎈", "🎂", "🎁", "🎆", "🎇", "🧨", "🎄", "🎃",
                "🏆", "🥇", "🥈", "🥉", "🏅", "⚽", "🏀", "🏐", "🏸", "🏓",
                "🎮", "🕹️", "🎲", "🎯", "🎵", "🎶", "🎼", "🎤", "🎧", "🎸",
                "🎹", "🥁", "🎺", "🎻", "🎬", "🎭", "🎨", "📸", "📷", "🎥",
            ),
        ),
        CuteEmojiTab(
            icon = "🚀",
            titleEn = "Tech & Work",
            titleMy = "နည်းပညာနှင့် ရုံး",
            keywords = "tech laptop phone computer book work office car plane travel time money lock ဖုန်း စာအုပ် အလုပ် ခရီး",
            items = listOf(
                "💻", "🖥️", "⌨️", "🖱️", "📱", "☎️", "🔋", "💡", "📡", "🛰️",
                "🚀", "✈️", "🚆", "🚗", "🚕", "🚲", "🛵", "🚢", "🗺️", "🏖️",
                "📚", "📖", "📝", "✏️", "✒️", "📒", "📘", "📋", "📌", "📍",
                "🔗", "✂️", "🔒", "🔓", "🔑", "🔍", "📧", "📨", "📦", "📅",
                "⏰", "⏳", "💰", "💵", "💳", "🪙",
            ),
        ),
        CuteEmojiTab(
            icon = "🪷",
            titleEn = "Culture & Flags",
            titleMy = "ဘာသာ/အလံ",
            keywords = "myanmar flag buddhism dharma lotus prayer peace religion asia မြန်မာ အလံ ဘုရား တရား ကြာပန်း",
            items = listOf(
                "☸️", "☸", "🪷", "🙏", "🕯️", "🛕", "🕍", "🕌", "⛪", "⛩️",
                "📿", "🔔", "☮️", "☯️", "🕉️", "🪔", "🇲🇲", "🇹🇭", "🇸🇬", "🇯🇵",
                "🇰🇷", "🇺🇸", "🇬🇧", "🇫🇷", "🇩🇪", "🇦🇺", "🇨🇦", "🇮🇳", "🇨🇳", "🇻🇳",
                "🇱🇦", "🇰🇭", "🇲🇾", "🇮🇩", "🇵🇭", "🇳🇿", "🏳️‍🌈", "🏳️",
            ),
        ),
        CuteEmojiTab(
            icon = "🐱",
            titleEn = "Kaomoji",
            titleMy = "Kaomoji",
            keywords = "kaomoji text face neko bear cute happy shrug ချစ်စရာ",
            items = listOf(
                "(｡•̀ᴗ-)✧", "(づ｡◕‿‿◕｡)づ", "ʕ •ᴥ•ʔ", "(⁎⁍̴̛ᴗ⁍̴̛⁎)",
                "(✿◠‿◠)", "(っ˘ω˘ς )", "(*ฅ́˘ฅ̀*)♡", "(｡♥‿♥｡)",
                "(=^･ω･^=)", "(=①ω①=)", "ฅ^•ﻌ•^ฅ", "( ˘ ³˘)♥",
                "꒰ঌ(ˊ˘ˋ )໒꒱", "(人 •͈ᴗ•͈)", "(´,,•ω•,,)♡", "(*≧ω≦*)",
                "(╥﹏╥)", "(っ´▽`)っ", "☆*:.｡.o(≧▽≦)o.｡.:*☆", "( ˶ˆᗜˆ˵ )",
                "(˶ᵔ ᵕ ᵔ˶)", "( ⸝⸝•ᴗ•⸝⸝ )੭⁾⁾", "૮ ˶ᵔ ᵕ ᵔ˶ ა", "˚₊‧꒰ა ☆ ໒꒱ ‧₊˚",
                "¯\\_(ツ)_/¯", "(☞ﾟヮﾟ)☞", "(•̀ᴗ•́)و ̑̑", "(つ✧ω✧)つ",
            ),
        ),
        CuteEmojiTab(
            icon = "✨",
            titleEn = "Aesthetic",
            titleMy = "စာအလှဆင်",
            keywords = "aesthetic sparkle divider star border flower heart decor အလှ ကြယ် ပန်း",
            items = listOf(
                "♡₊˚ 🦢・₊✧", "˚ ༘♡ ⋆｡˚", "୨୧ ‧₊˚ ⋅", "⋆｡°✩",
                "✿ ₊˚⊹", "✧.*ೃ༄", "⋆ ˚｡⋆୨୧˚", "♡˗ˏ✎*ೃ˚",
                "•°. *࿐", "·˚ ༘₊· ͟͟͞͞꒰➳", "── ♡ ──", "｡ﾟ•┈୨♡୧┈•ﾟ｡",
                "⋆˙⟡♡⟡˙⋆", "︵‿︵୨˚̣̣̣͙୧‿︵‿", "꒰ 🎀 ꒱", "₊˚⊹♡ ⊹˚₊",
                "♡", "♥", "❥", "❦", "✿", "❀", "✦", "✧", "✩", "✪", "⋆", "୨୧",
            ),
        ),
        CuteEmojiTab(
            icon = "💌",
            titleEn = "Sweet Chat",
            titleMy = "နှုတ်ဆက်စာတို",
            keywords = "myanmar burmese chat greeting mingalarpar thank love morning night မင်္ဂလာပါ ကျေးဇူး ချစ်",
            items = listOf(
                "မင်္ဂလာပါ 🌸", "နေကောင်းလား 😊", "ဟုတ်ကဲ့ရှင့် 🎀", "ဟုတ်ကဲ့ခင်ဗျ 🙏",
                "ကျေးဇူးအများကြီးတင်ပါတယ် 💖", "အရမ်းချစ်တယ် 🩷",
                "ကောင်းသောညပါ 🌙✨", "အိပ်မက်လှလှမက်ပါ 🧸",
                "ဂရုစိုက်နော် 🌷", "ခဏလေးနော် 🐾",
                "ရပါတယ်ရှင့် 🫧", "ပျော်ရွှင်ပါစေ 🦋",
                "အောင်မြင်ပါစေ 🌟", "ဘေးကင်းပါစေ 🙏",
                "Good morning ☀️", "Good night 🌙✨",
                "Miss you so much ♡", "Thank you 💖",
            ),
        ),
        CuteEmojiTab(
            icon = "🧑",
            titleEn = "People & Work",
            titleMy = "လူနှင့် အလုပ်",
            keywords = "person woman man girl boy doctor student teacher dev chef wave shrug လူ ကျောင်းသား ဆရာ ဆရာဝန်",
            items = listOf(
                "🧑", "🧒", "🙋", "🙇", "💁", "🙅", "🙆", "🤷", "🤦", "🏃", "🚶", "🧘", "💃",
                "🧑‍🎓", "🧑‍🏫", "🧑‍⚕️", "🧑‍💻", "🧑‍🍳", "🧑‍🎨", "👮", "👷", "🫅",
            ),
        ),
        CuteEmojiTab(
            icon = "🔢",
            titleEn = "Checks & Arrows",
            titleMy = "အမှတ်/မြှား",
            keywords = "check cross arrow badge warning status star math currency ok error အမှန် မြှား",
            items = listOf(
                "✅", "☑️", "✔️", "❌", "❎", "❓", "❗", "‼️", "⚠️", "🚫",
                "💯", "🆕", "🆓", "🆙", "🆗", "🆘", "🔴", "🟠", "🟡", "🟢",
                "🔵", "🟣", "⚫", "⚪", "⬆️", "↗️", "➡️", "↘️", "⬇️", "↙️",
                "⬅️", "↖️", "↕️", "↔️", "🔄", "▶️", "➕", "➖", "✖️", "➗",
                "♾️", "™️", "©️", "®️", "💲", "€", "£", "¥", "₹", "฿",
            ),
        ),
    )

    private val EMOJI_SEARCH_ALIAS_MAP: List<EmojiSearchEntry> = listOf(
        EmojiSearchEntry("❤️💖🩷💕💗💓💞💘💝🫶", "heart love romantic like crush affection ချစ် အသည်း မေတ္တာ"),
        EmojiSearchEntry("💔😢😭🥺😿", "sad cry heartbreak tears sorry ငို ဝမ်းနည်း"),
        EmojiSearchEntry("😊😀😄😁😂🤣🥰🥳🤭😌😎", "smile happy laugh lol glad funny fun cool ပျော် ပြုံး ရယ် မိုက်"),
        EmojiSearchEntry("😡😠🤬😤", "angry mad fury rage စိတ်ဆိုး"),
        EmojiSearchEntry("😴🥱💤🛌", "sleep tired night zzz bed အိပ် ည"),
        EmojiSearchEntry("🐱🐈🐈‍⬛🐾(=^･ω･^=)ฅ^•ﻌ•^ฅ", "cat neko kitty meow paw ကြောင်"),
        EmojiSearchEntry("🐶🐕🐰🐻🐼🐯🦁🦊🦋🦢🕊️", "dog puppy rabbit bear animal pet flower bird butterfly ခွေး တိရစ္ဆာန်"),
        EmojiSearchEntry("🌸🪷🌹🌷🌺🌼💐🌻🌿", "flower blossom rose lotus sakura plant ကြာပန်း ပန်း"),
        EmojiSearchEntry("☀️🌞🌙⭐🌟✨🌈☁️🌧️⛈️❄️🔥💧🌊", "sun moon star sparkle rainbow cloud rain storm snow fire water နေ လ ကြယ် မိုး"),
        EmojiSearchEntry("☕🍵🧋🍰🧁🎂🍓🍒🍑🍕🍔🍜🍛🍚🍩🍪", "coffee tea boba cake dessert fruit pizza noodles rice food drink ကော်ဖီ မုန့် ထမင်း စား သောက်"),
        EmojiSearchEntry("💻🖥️📱⌨️🚀✈️🚗📚📖📝💡🔑🔒📧💰💵", "laptop computer phone keyboard rocket plane car book write bulb key lock email money work ဖုန်း စာအုပ် အလုပ် ပိုက်ဆံ"),
        EmojiSearchEntry("☸️☸🪷🙏🕯️🛕🇲🇲", "myanmar flag buddhism dharma lotus pray temple candle peace မြန်မာ ဘုရား တရား အလံ"),
        EmojiSearchEntry("🎉🎊🎈🎁🏆🥇🎵🎶🎧🎮", "party celebrate birthday gift trophy medal music song game ပွဲ မွေးနေ့ ဂီတ"),
        EmojiSearchEntry("✅✔️❌⚠️💯🔥👍👎👏🙏🤝✌️💪", "check yes ok cross no warn hundred clap pray hand strong good အမှန် အိုကေ ကျေးဇူး"),
        EmojiSearchEntry("⬆️⬇️⬅️➡️↗️↘️↙️↖️↔️↕️🔄", "arrow up down left right direction repeat မြှား"),
    )

    val EMOJI_SKIN_TONES: List<Pair<String, String>> = listOf(
        "" to "👋",
        "🏻" to "👋🏻",
        "🏼" to "👋🏼",
        "🏽" to "👋🏽",
        "🏾" to "👋🏾",
        "🏿" to "👋🏿",
    )

    val EMOJI_GENDERS: List<Pair<String, String>> = listOf(
        "neutral" to "🧑",
        "woman" to "👩",
        "man" to "👨",
    )

    private val GENDER_VARIANT_MAP: Map<String, Triple<String, String, String>> = mapOf(
        "🧑" to Triple("🧑", "👩", "👨"),
        "🙋" to Triple("🙋", "🙋‍♀️", "🙋‍♂️"),
        "🙇" to Triple("🙇", "🙇‍♀️", "🙇‍♂️"),
        "💁" to Triple("💁", "💁‍♀️", "💁‍♂️"),
        "🙅" to Triple("🙅", "🙅‍♀️", "🙅‍♂️"),
        "🙆" to Triple("🙆", "🙆‍♀️", "🙆‍♂️"),
        "🤷" to Triple("🤷", "🤷‍♀️", "🤷‍♂️"),
        "🤦" to Triple("🤦", "🤦‍♀️", "🤦‍♂️"),
        "🏃" to Triple("🏃", "🏃‍♀️", "🏃‍♂️"),
        "🚶" to Triple("🚶", "🚶‍♀️", "🚶‍♂️"),
        "🧘" to Triple("🧘", "🧘‍♀️", "🧘‍♂️"),
        "🧑‍🎓" to Triple("🧑‍🎓", "👩‍🎓", "👨‍🎓"),
        "🧑‍🏫" to Triple("🧑‍🏫", "👩‍🏫", "👨‍🏫"),
        "🧑‍⚕️" to Triple("🧑‍⚕️", "👩‍⚕️", "👨‍⚕️"),
        "🧑‍💻" to Triple("🧑‍💻", "👩‍💻", "👨‍💻"),
        "🧑‍🍳" to Triple("🧑‍🍳", "👩‍🍳", "👨‍🍳"),
        "🧑‍🎨" to Triple("🧑‍🎨", "👩‍🎨", "👨‍🎨"),
        "👮" to Triple("👮", "👮‍♀️", "👮‍♂️"),
        "👷" to Triple("👷", "👷‍♀️", "👷‍♂️"),
        "💃" to Triple("🧑‍🤝‍🧑", "💃", "🕺"),
        "🫅" to Triple("🫅", "👸", "🤴"),
    )

    private val SKIN_TONE_BASES: Set<String> = setOf(
        "👋", "🤚", "✋", "🖖", "👌", "🤌", "✌️", "🤞", "🫰", "🤟", "🤘", "🤙",
        "👈", "👉", "👆", "👇", "☝️", "👍", "👎", "✊", "👊", "🤛", "🤜", "👏", "🙌",
        "🫶", "👐", "🤲", "🤝", "🙏", "✍️", "💪", "🧑", "👩", "👨", "🧒",
        "🙋", "🙇", "💁", "🙅", "🙆", "🤷", "🤦", "🏃", "🚶", "🧘", "💃",
        "🧑‍🎓", "🧑‍🏫", "🧑‍⚕️", "🧑‍💻", "🧑‍🍳", "🧑‍🎨", "👮", "👷", "🫅",
    )

    fun applyEmojiVariation(baseChar: String, skinTone: String, gender: String): String {
        val gv = GENDER_VARIANT_MAP[baseChar]
        var target = when {
            gv == null -> baseChar
            gender == "woman" -> gv.second
            gender == "man" -> gv.third
            else -> gv.first
        }
        if (skinTone.isEmpty()) return target
        val firstCpLen = Character.charCount(target.codePointAt(0))
        val firstCp = target.substring(0, firstCpLen)
        val cleanKey = target.replace("\uFE0F", "")
        if (baseChar in SKIN_TONE_BASES || firstCp in SKIN_TONE_BASES || cleanKey in SKIN_TONE_BASES) {
            var rest = target.substring(firstCpLen)
            if (rest.startsWith("\uFE0F")) rest = rest.substring(1)
            return "$firstCp$skinTone$rest"
        }
        return target
    }

    fun searchEmojis(query: String, limit: Int = 80): List<String> {
        val q = query.trim().lowercase()
        val out = LinkedHashSet<String>()
        if (q.isEmpty()) {
            for (tab in CUTE_EMOJI_TABS) out.addAll(tab.items)
            return out.take(limit)
        }
        for (entry in EMOJI_SEARCH_ALIAS_MAP) {
            if (entry.tags.contains(q)) {
                var i = 0
                while (i < entry.glyph.length) {
                    val cp = entry.glyph.codePointAt(i)
                    val charCount = Character.charCount(cp)
                    // Capture ZWJ/VS16 sequences when present
                    var end = i + charCount
                    while (end < entry.glyph.length) {
                        val next = entry.glyph.codePointAt(end)
                        if (next == 0xFE0F || next == 0x200D) {
                            end += Character.charCount(next)
                            if (next == 0x200D && end < entry.glyph.length) {
                                end += Character.charCount(entry.glyph.codePointAt(end))
                            }
                        } else break
                    }
                    out.add(entry.glyph.substring(i, end))
                    i = end
                }
            }
        }
        for (tab in CUTE_EMOJI_TABS) {
            val tabMatch = tab.titleEn.lowercase().contains(q) ||
                tab.titleMy.lowercase().contains(q) ||
                tab.keywords.lowercase().contains(q)
            for (item in tab.items) {
                if (tabMatch || item.lowercase().contains(q)) {
                    out.add(item)
                }
            }
        }
        return out.take(limit)
    }
}
