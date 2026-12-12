import CoreGraphics
import Foundation

enum NekoKeyKind: Equatable {
    case character
    case shift
    case layerLock         // Myanmar: Layer Lock (uppercase-free); English: Caps Lock
    case aboveShiftLang    // Dual Language Key #1: positioned right above Left Shift
    case fnLang            // Dual Language Key #2: positioned at bottom-left fn / Globe slot
    case tab
    case esc
    case backspace
    case deleteForward
    case enter
    case space
    case symbols
    case symbolsExtra
    case letters
    case emoji
    case numeralToggle     // Fast switch: 1 2 3 ... 0 <-> ၁ ၂ ၃ ... ၀
    case ctrl
    case cmd
    case arrowLeft
    case arrowDown
    case arrowUp
    case arrowRight
    case home
    case end
    case dismissOrFloat
}

struct NekoKeySpec: Equatable {
    let primary: String
    let output: String
    let shifted: String
    let shiftedOutput: String
    let flickUp: String?
    let flickDown: String?
    let alts: [String]
    let weight: CGFloat
    let kind: NekoKeyKind
    let isFunctionKey: Bool
    let isAccentKey: Bool

    init(
        _ primary: String,
        out: String? = nil,
        shift: String? = nil,
        shiftOut: String? = nil,
        up: String? = nil,
        down: String? = nil,
        alts: [String] = [],
        w: CGFloat = 1.0,
        kind: NekoKeyKind = .character,
        fn: Bool = false,
        accent: Bool = false
    ) {
        self.primary = primary
        self.output = out ?? primary
        self.shifted = shift ?? primary
        self.shiftedOutput = shiftOut ?? (shift ?? (out ?? primary))
        self.flickUp = up
        self.flickDown = down
        self.alts = alts
        self.weight = w
        self.kind = kind
        self.isFunctionKey = fn || kind != .character
        self.isAccentKey = accent
    }
}

enum NekoKeyLayer {
    case letters
    case symbols
    case symbolsExtra
}

/// Complete iPad Hybrid + Desktop + Compact Layout Matrix with Key Flicks, Dual Language Keys,
/// Myanmar/English Numerals, Pāḷi Extended Layer, Shan, Mon, and Sgaw Karen.
enum NekoKeyboardLayouts {

    static func numberRow(
        language: NekoLanguageMode,
        myanmarDigits: Bool,
        breakpoint: AdaptiveBreakpoint
    ) -> [NekoKeySpec] {
        let isMM = (language.isMyanmarScript || myanmarDigits) && !language.usesUpperCase ? true : myanmarDigits
        let enNums = [
            NekoKeySpec("1", shift: "!", up: "!", down: "၁", alts: ["၁", "¹", "½"]),
            NekoKeySpec("2", shift: "@", up: "@", down: "၂", alts: ["၂", "²", "⅔"]),
            NekoKeySpec("3", shift: "#", up: "#", down: "၃", alts: ["၃", "³", "¾"]),
            NekoKeySpec("4", shift: "$", up: "$", down: "၄", alts: ["၄", "ကျပ်", "€", "£"]),
            NekoKeySpec("5", shift: "%", up: "%", down: "၅", alts: ["၅", "‰"]),
            NekoKeySpec("6", shift: "^", up: "^", down: "၆", alts: ["၆", "၌"]),
            NekoKeySpec("7", shift: "&", up: "&", down: "၇", alts: ["၇", "၍"]),
            NekoKeySpec("8", shift: "*", up: "*", down: "၈", alts: ["၈", "၎"]),
            NekoKeySpec("9", shift: "(", up: "(", down: "၉", alts: ["၉", "«", "“"]),
            NekoKeySpec("0", shift: ")", up: ")", down: "၀", alts: ["၀", "»", "”", "°"]),
        ]
        let mmNums = [
            NekoKeySpec("၁", shift: "!", up: "1", down: "ဍ", alts: ["1", "!", "ဍ", "ဎ"]),
            NekoKeySpec("၂", shift: "@", up: "2", down: "ဎ", alts: ["2", "@", "ဎ", "ဏ"]),
            NekoKeySpec("၃", shift: "#", up: "3", down: "ဋ", alts: ["3", "#", "ဋ", "ဌ"]),
            NekoKeySpec("၄", shift: "ကျပ်", up: "4", down: "$", alts: ["4", "ကျပ်", "$", "€"]),
            NekoKeySpec("၅", shift: "ဣ", up: "5", down: "%", alts: ["5", "ဣ", "ဤ", "%"]),
            NekoKeySpec("၆", shift: "၌", up: "6", down: "^", alts: ["6", "၌", "၍", "၎", "၏"]),
            NekoKeySpec("၇", shift: "ရ", up: "7", down: "&", alts: ["7", "ရ", "ဩ", "ဪ"]),
            NekoKeySpec("၈", shift: "၎", up: "8", down: "*", alts: ["8", "၎", "၎င်း"]),
            NekoKeySpec("၉", shift: "(", up: "9", down: "«", alts: ["9", "(", "«", "“"]),
            NekoKeySpec("၀", shift: ")", up: "0", down: "»", alts: ["0", ")", "»", "”"]),
        ]

        let digits = isMM ? mmNums : enNums
        if !breakpoint.showsSideModifiersAndArrows {
            return digits
        }

        var row: [NekoKeySpec] = []
        row.append(NekoKeySpec("Esc", out: "", w: 1.05, kind: .esc))
        row.append(contentsOf: digits)
        if breakpoint.showsFullDesktopExtras {
            row.append(NekoKeySpec("-", shift: "_", up: "_", down: "—", alts: ["—", "–", "•"]))
            row.append(NekoKeySpec("=", shift: "+", up: "+", down: "≠", alts: ["+", "≠", "≈", "±"]))
        }
        row.append(NekoKeySpec(isMM ? "1/၁" : "၁/1", out: "", w: 0.9, kind: .numeralToggle))
        row.append(NekoKeySpec("⌫", out: "", w: breakpoint.showsFullDesktopExtras ? 1.55 : 1.25, kind: .backspace))
        if breakpoint == .desktopStyle || breakpoint == .tabletExtended {
            row.append(NekoKeySpec("⌦", out: "", w: 1.05, kind: .deleteForward))
        }
        return row
    }

    static func rows(
        language: NekoLanguageMode,
        layer: NekoKeyLayer,
        breakpoint: AdaptiveBreakpoint,
        myanmarDigits: Bool,
        showNumberRow: Bool
    ) -> [[NekoKeySpec]] {
        var result: [[NekoKeySpec]] = []

        if layer == .symbols {
            return symbolRows(language: language, breakpoint: breakpoint, myanmarDigits: myanmarDigits)
        }
        if layer == .symbolsExtra {
            return symbolExtraRows(language: language, breakpoint: breakpoint, myanmarDigits: myanmarDigits)
        }

        if showNumberRow && breakpoint != .compactAssistant {
            result.append(numberRow(language: language, myanmarDigits: myanmarDigits, breakpoint: breakpoint))
        }

        let coreRows: [[NekoKeySpec]]
        switch language {
        case .english, .myanglish:
            coreRows = englishQwertyCore(isMyanglish: language == .myanglish)
        case .englishFlow:
            coreRows = englishFlowCore()
        case .burmeseSmart:
            coreRows = burmeseSmartCore()
        case .burmeseGboard:
            coreRows = burmeseStandardCore()
        case .burmeseFlow:
            coreRows = burmeseFlowDuoCore()
        case .paliMonastic:
            coreRows = paliMonasticCore()
        case .romanPali:
            coreRows = romanPaliCore()
        case .shan:
            coreRows = shanCore()
        case .mon:
            coreRows = monCore()
        case .karen:
            coreRows = karenCore()
        }

        let isTablet = breakpoint.showsSideModifiersAndArrows
        let isDesktop = breakpoint.showsFullDesktopExtras

        // Assemble balanced Hybrid Desktop rows around the core keys
        if coreRows.count == 3 {
            // Row 1 (Tab + upper letters + [ ])
            var r1 = [NekoKeySpec]()
            if isTablet { r1.append(NekoKeySpec("⇥ Tab", out: "\t", w: 1.45, kind: .tab)) }
            r1.append(contentsOf: coreRows[0])
            if isDesktop {
                r1.append(NekoKeySpec("[", shift: "{", up: "{", down: "«"))
                r1.append(NekoKeySpec("]", shift: "}", up: "}", down: "»"))
            } else if !showNumberRow {
                // Keep quick backspace accessible if number row hidden
            }
            result.append(r1)

            // Row 2 (Dual Lang Switch #1 RIGHT ABOVE Left Shift + Layer Lock / Caps + home letters + ; ' + Return)
            var r2 = [NekoKeySpec]()
            if isTablet {
                r2.append(NekoKeySpec("🌐", out: "", w: 0.92, kind: .aboveShiftLang))
                r2.append(NekoKeySpec(language.isMyanmarScript ? "⇪ Lock" : "⇪ Caps", out: "", w: 1.18, kind: .layerLock))
            }
            r2.append(contentsOf: coreRows[1])
            if isDesktop {
                r2.append(NekoKeySpec(";", shift: ":", up: ":", alts: [":", "၊"]))
                r2.append(NekoKeySpec("'", shift: "\"", up: "\"", alts: ["\"", "’", "‘"]))
            }
            if isTablet {
                r2.append(NekoKeySpec("↵ Return", out: "\n", w: 1.65, kind: .enter, accent: true))
            }
            result.append(r2)

            // Row 3 (Left Shift + lower letters + Right Shift)
            var r3 = [NekoKeySpec]()
            r3.append(NekoKeySpec("⇧ Shift", out: "", w: isTablet ? 1.85 : 1.45, kind: .shift))
            if !isTablet {
                // On phone/narrow compact, keep quick lang toggle right beside/above bottom corner too
            }
            r3.append(contentsOf: coreRows[2])
            if isDesktop {
                r3.append(NekoKeySpec(language.isMyanmarScript ? "၊" : ",", shift: "<", up: "?"))
                r3.append(NekoKeySpec(language.isMyanmarScript ? "။" : ".", shift: ">", up: "!"))
                r3.append(NekoKeySpec("/", shift: "?", up: "?", down: "\\"))
            }
            if isTablet {
                r3.append(NekoKeySpec("⇧ Shift", out: "", w: 1.85, kind: .shift))
            } else {
                r3.append(NekoKeySpec("⌫", out: "", w: 1.45, kind: .backspace))
            }
            result.append(r3)
        } else {
            // 4-Row Myanmar Flow Duo / Extended Layout
            var r1 = [NekoKeySpec]()
            if isTablet { r1.append(NekoKeySpec("⇥", out: "\t", w: 1.25, kind: .tab)) }
            r1.append(contentsOf: coreRows[0])
            result.append(r1)

            var r2 = [NekoKeySpec]()
            if isTablet {
                r2.append(NekoKeySpec("🌐", out: "", w: 0.9, kind: .aboveShiftLang))
                r2.append(NekoKeySpec("⇪ Lock", out: "", w: 1.15, kind: .layerLock))
            }
            r2.append(contentsOf: coreRows[1])
            if isTablet { r2.append(NekoKeySpec("↵", out: "\n", w: 1.5, kind: .enter, accent: true)) }
            result.append(r2)

            var r3 = [NekoKeySpec]()
            r3.append(NekoKeySpec("⇧", out: "", w: isTablet ? 1.55 : 1.25, kind: .shift))
            r3.append(contentsOf: coreRows[2])
            r3.append(NekoKeySpec(isTablet ? "⇧" : "⌫", out: "", w: isTablet ? 1.55 : 1.3, kind: isTablet ? .shift : .backspace))
            result.append(r3)

            // Vowel/Medial Layer 4 (for Flow Duo)
            result.append(coreRows[3])
        }

        // Bottom Row (fn 🌐 Language Key #2 + Ctrl/Cmd + 123 + Emoji + Space + Arrows + Float/Dismiss)
        result.append(bottomRow(language: language, breakpoint: breakpoint))
        return result
    }

    static func bottomRow(language: NekoLanguageMode, breakpoint: AdaptiveBreakpoint) -> [NekoKeySpec] {
        var b: [NekoKeySpec] = []
        // Language Switch #2 at the bottom-left fn position
        b.append(NekoKeySpec("fn 🌐", out: "", w: breakpoint.showsSideModifiersAndArrows ? 1.15 : 1.05, kind: .fnLang))
        if breakpoint.showsFullDesktopExtras {
            b.append(NekoKeySpec("⌃ Ctrl", out: "", w: 1.0, kind: .ctrl))
            b.append(NekoKeySpec("⌘ Cmd", out: "", w: 1.0, kind: .cmd))
        }
        b.append(NekoKeySpec(language.isMyanmarScript ? "၁၂၃" : "123", out: "", w: 1.15, kind: .symbols))
        b.append(NekoKeySpec("😊", out: "", w: 0.95, kind: .emoji))

        if !breakpoint.showsSideModifiersAndArrows {
            b.append(NekoKeySpec(language.isMyanmarScript ? "၊" : ",", out: language.isMyanmarScript ? "၊" : ",", shift: "?", up: "?", w: 0.85, fn: true))
        }

        b.append(NekoKeySpec("🐱 \(language.shortBadge) · Space", out: " ", w: breakpoint.showsFullDesktopExtras ? 4.4 : 3.8, kind: .space))

        if breakpoint.showsFullDesktopExtras {
            b.append(NekoKeySpec("Home", out: "", w: 0.95, kind: .home))
            b.append(NekoKeySpec("End", out: "", w: 0.9, kind: .end))
        }
        if breakpoint.showsSideModifiersAndArrows {
            b.append(NekoKeySpec("←", out: "", w: 0.88, kind: .arrowLeft))
            b.append(NekoKeySpec("↓", out: "", w: 0.88, kind: .arrowDown))
            b.append(NekoKeySpec("↑", out: "", w: 0.88, kind: .arrowUp))
            b.append(NekoKeySpec("→", out: "", w: 0.88, kind: .arrowRight))
            b.append(NekoKeySpec("⌨⌄", out: "", w: 0.95, kind: .dismissOrFloat))
        } else {
            b.append(NekoKeySpec(language.isMyanmarScript ? "။" : ".", out: language.isMyanmarScript ? "။" : ".", shift: "!", up: "!", w: 0.85, fn: true))
            b.append(NekoKeySpec("↵", out: "", w: 1.45, kind: .enter, accent: true))
        }
        return b
    }

    // MARK: - Core Alphabet & Ethnic Matrices

    private static func englishQwertyCore(isMyanglish: Bool) -> [[NekoKeySpec]] {
        let suffix = isMyanglish ? " (Ph)" : ""
        _ = suffix
        return [
            [
                NekoKeySpec("q", shift: "Q", up: "1", alts: ["1"]),
                NekoKeySpec("w", shift: "W", up: "2", alts: ["2"]),
                NekoKeySpec("e", shift: "E", up: "3", alts: ["3", "é", "è", "ê", "ē"]),
                NekoKeySpec("r", shift: "R", up: "4", alts: ["4", "®"]),
                NekoKeySpec("t", shift: "T", up: "5", alts: ["5", "™"]),
                NekoKeySpec("y", shift: "Y", up: "6", alts: ["6", "¥"]),
                NekoKeySpec("u", shift: "U", up: "7", alts: ["7", "ū", "ú", "ü"]),
                NekoKeySpec("i", shift: "I", up: "8", alts: ["8", "ī", "í", "ï"]),
                NekoKeySpec("o", shift: "O", up: "9", alts: ["9", "ō", "ó", "ö"]),
                NekoKeySpec("p", shift: "P", up: "0", alts: ["0", "π"]),
            ],
            [
                NekoKeySpec("a", shift: "A", up: "@", alts: ["ā", "á", "à", "@"]),
                NekoKeySpec("s", shift: "S", up: "#", alts: ["ß", "$", "#"]),
                NekoKeySpec("d", shift: "D", up: "$", alts: ["ḍ", "$", "°"]),
                NekoKeySpec("f", shift: "F", up: "%", alts: ["%"]),
                NekoKeySpec("g", shift: "G", up: "&", alts: ["&"]),
                NekoKeySpec("h", shift: "H", up: "-", alts: ["ḥ", "-"]),
                NekoKeySpec("j", shift: "J", up: "+", alts: ["+", ";"]),
                NekoKeySpec("k", shift: "K", up: "(", alts: ["(", "["]),
                NekoKeySpec("l", shift: "L", up: ")", alts: ["ḷ", ")", "]"]),
            ],
            [
                NekoKeySpec("z", shift: "Z", up: "~", alts: ["~"]),
                NekoKeySpec("x", shift: "X", up: "×", alts: ["×"]),
                NekoKeySpec("c", shift: "C", up: "©", alts: ["ç", "©", "¢"]),
                NekoKeySpec("v", shift: "V", up: "✓", alts: ["✓"]),
                NekoKeySpec("b", shift: "B", up: "•", alts: ["•"]),
                NekoKeySpec("n", shift: "N", up: "!", alts: ["ñ", "ṇ", "ṅ", "!"]),
                NekoKeySpec("m", shift: "M", up: "?", alts: ["ṃ", "ṁ", "?"]),
            ],
        ]
    }

    private static func englishFlowCore() -> [[NekoKeySpec]] {
        [
            [
                NekoKeySpec("l", shift: "L", up: "1"),
                NekoKeySpec("d", shift: "D", up: "2"),
                NekoKeySpec("c", shift: "C", up: "3"),
                NekoKeySpec("u", shift: "U", up: "4", alts: ["ú", "ū"]),
                NekoKeySpec("m", shift: "M", up: "5"),
                NekoKeySpec("f", shift: "F", up: "6"),
                NekoKeySpec("p", shift: "P", up: "7"),
                NekoKeySpec("g", shift: "G", up: "8"),
                NekoKeySpec("w", shift: "W", up: "9"),
                NekoKeySpec("y", shift: "Y", up: "0"),
            ],
            [
                NekoKeySpec("e", shift: "E", up: "é"),
                NekoKeySpec("a", shift: "A", up: "@"),
                NekoKeySpec("i", shift: "I", up: "í"),
                NekoKeySpec("s", shift: "S", up: "$"),
                NekoKeySpec("h", shift: "H", up: "-"),
                NekoKeySpec("r", shift: "R", up: "®"),
                NekoKeySpec("n", shift: "N", up: "ñ"),
                NekoKeySpec("o", shift: "O", up: "ó"),
                NekoKeySpec("t", shift: "T", up: "™"),
            ],
            [
                NekoKeySpec("b", shift: "B", up: "•"),
                NekoKeySpec("v", shift: "V", up: "✓"),
                NekoKeySpec("k", shift: "K", up: "("),
                NekoKeySpec("x", shift: "X", up: "×"),
                NekoKeySpec("j", shift: "J", up: ";"),
                NekoKeySpec("q", shift: "Q", up: "?"),
                NekoKeySpec("z", shift: "Z", up: "~"),
            ],
        ]
    }

    private static func burmeseSmartCore() -> [[NekoKeySpec]] {
        [
            [
                NekoKeySpec("ဆ", shift: "ဈ", up: "ဈ", down: "္ဆ", alts: ["ဈ", "္ဆ", "ဇ", "စ"]),
                NekoKeySpec("တ", shift: "ဋ", up: "ဋ", down: "္တ", alts: ["ဋ", "ဌ", "္တ", "တ္တ"]),
                NekoKeySpec("န", shift: "ဏ", up: "ဏ", down: "္န", alts: ["ဏ", "နှ", "္န", "န္ဒ"]),
                NekoKeySpec("မ", shift: "ဌ", up: "ဌ", down: "မှ", alts: ["ဌ", "၎", "၎င်း", "မှ", "မ္မ"]),
                NekoKeySpec("အ", shift: "ဥ", up: "ဥ", down: "ဤ", alts: ["ဥ", "ဦ", "ဣ", "ဤ", "ဧ", "ဩ", "ဪ"]),
                NekoKeySpec("ပ", shift: "ဍ", up: "ဍ", down: "္ပ", alts: ["ဍ", "၌", "္ပ", "ပ္ပ"]),
                NekoKeySpec("က", shift: "ဂ", up: "ဂ", down: "္က", alts: ["ဂ", "ဃ", "္က", "က္က", "ကျ", "ကြ"]),
                NekoKeySpec("င", shift: "ဎ", up: "ဎ", down: "င်္", alts: ["ဎ", "င်္", "၍", "ငှ"]),
                NekoKeySpec("သ", shift: "ဿ", up: "ဿ", down: "ဩ", alts: ["ဿ", "ဩ", "ဪ", "သွ"]),
                NekoKeySpec("စ", shift: "ဇ", up: "ဇ", down: "္စ", alts: ["ဇ", "ဈ", "္စ", "စ္စ"]),
            ],
            [
                NekoKeySpec("ေ", shift: "ဲ", up: "ဲ", down: "ော", alts: ["ဲ", "ော", "ေါ", "ော်"]),
                NekoKeySpec("ျ", shift: "ှ", up: "ှ", down: "ျွ", alts: ["ှ", "ျွ", "ျှ"]),
                NekoKeySpec("ိ", shift: "ီ", up: "ီ", down: "ို", alts: ["ီ", "ို", "ို့", "ိုး"]),
                NekoKeySpec("်", shift: "္", up: "္", down: "င်္", alts: ["္", "င်္", "့်", "်း"]),
                NekoKeySpec("ာ", shift: "ါ", up: "ါ", down: "ား", alts: ["ါ", "ား", "ါး", "ါ်"]),
                NekoKeySpec("့", shift: "ံ", up: "ံ", down: "ုံး", alts: ["ံ", "ုံး", "ုံ့"]),
                NekoKeySpec("ြ", shift: "ွ", up: "ွ", down: "ြွ", alts: ["ွ", "ြွ", "ြှ", "ွှ"]),
                NekoKeySpec("ု", shift: "ူ", up: "ူ", down: "ူး", alts: ["ူ", "ူး"]),
                NekoKeySpec("း", shift: "၏", up: "၏", down: "၌", alts: ["၏", "၌", "၍", "၎", "၎င်း"]),
                NekoKeySpec("ဟ", shift: "ဠ", up: "ဠ", down: "ဟှ", alts: ["ဠ", "ဟုတ်", "ဟာ"]),
            ],
            [
                NekoKeySpec("ဖ", shift: "ဗ", up: "ဗ", alts: ["ဗ", "္ဖ", "ဘ"]),
                NekoKeySpec("ထ", shift: "ဒ", up: "ဒ", alts: ["ဒ", "ဓ", "္ထ", "္ဒ"]),
                NekoKeySpec("ခ", shift: "ဃ", up: "ဃ", alts: ["ဃ", "္ခ"]),
                NekoKeySpec("လ", shift: "ဓ", up: "ဓ", alts: ["ဓ", "ဠ", "လှ", "္လ"]),
                NekoKeySpec("ဘ", shift: "ဦ", up: "ဦ", alts: ["ဦ", "ဥ", "္ဘ"]),
                NekoKeySpec("ည", shift: "ဉ", up: "ဉ", alts: ["ဉ", "ညှ", "ဉ်"]),
                NekoKeySpec("ရ", shift: "ဣ", up: "ဣ", alts: ["ဣ", "ဤ", "ရွှေ", "ရှ"]),
                NekoKeySpec("ယ", shift: "ဤ", up: "ဤ", alts: ["ဤ", "ဣ", "ယူ"]),
                NekoKeySpec("ဝ", shift: "ဧ", up: "ဧ", alts: ["ဧ", "ဝယ်", "၌"]),
            ],
        ]
    }

    private static func burmeseStandardCore() -> [[NekoKeySpec]] {
        [
            [
                NekoKeySpec("ဆ", shift: "ဈ", up: "ဈ"),
                NekoKeySpec("တ", shift: "ဝ", up: "ဝ"),
                NekoKeySpec("န", shift: "ဋ", up: "ဋ"),
                NekoKeySpec("မ", shift: "ဍ", up: "ဍ"),
                NekoKeySpec("အ", shift: "ဤ", up: "ဤ"),
                NekoKeySpec("ပ", shift: "ဎ", up: "ဎ"),
                NekoKeySpec("က", shift: "ဥ", up: "ဥ"),
                NekoKeySpec("င", shift: "၍", up: "၍"),
                NekoKeySpec("သ", shift: "ဿ", up: "ဿ"),
                NekoKeySpec("စ", shift: "ဏ", up: "ဏ"),
                NekoKeySpec("ဟ", shift: "ဩ", up: "ဩ"),
            ],
            [
                NekoKeySpec("ေ", shift: "ဗ", up: "ဗ"),
                NekoKeySpec("ျ", shift: "ှ", up: "ှ"),
                NekoKeySpec("ိ", shift: "ီ", up: "ီ"),
                NekoKeySpec("်", shift: "္", up: "္"),
                NekoKeySpec("ါ", shift: "ွ", up: "ွ"),
                NekoKeySpec("့", shift: "ံ", up: "ံ"),
                NekoKeySpec("ြ", shift: "ဲ", up: "ဲ"),
                NekoKeySpec("ု", shift: "ဒ", up: "ဒ"),
                NekoKeySpec("ူ", shift: "ဓ", up: "ဓ"),
                NekoKeySpec("း", shift: "ဂ", up: "ဂ"),
            ],
            [
                NekoKeySpec("ဖ", shift: "ဇ", up: "ဇ"),
                NekoKeySpec("ထ", shift: "ဌ", up: "ဌ"),
                NekoKeySpec("ခ", shift: "ဃ", up: "ဃ"),
                NekoKeySpec("လ", shift: "ဠ", up: "ဠ"),
                NekoKeySpec("ဘ", shift: "ယ", up: "ယ"),
                NekoKeySpec("ည", shift: "ဉ", up: "ဉ"),
                NekoKeySpec("ာ", shift: "ဦ", up: "ဦ"),
                NekoKeySpec("ရ", shift: "၏", up: "၏"),
            ],
        ]
    }

    private static func burmeseFlowDuoCore() -> [[NekoKeySpec]] {
        [
            [
                NekoKeySpec("အ", shift: "ဧ", up: "ဧ", alts: ["ဣ", "ဤ", "ဥ", "ဦ", "ဧ", "ဩ", "ဪ"]),
                NekoKeySpec("လ", shift: "ဠ", up: "ဠ"),
                NekoKeySpec("ည", shift: "ဉ", up: "ဉ"),
                NekoKeySpec("ခ", shift: "ဃ", up: "ဃ"),
                NekoKeySpec("ယ", shift: "ျ", up: "ျ"),
                NekoKeySpec("ဖ", shift: "ဗ", up: "ဗ"),
                NekoKeySpec("ထ", shift: "ဌ", up: "ဌ"),
                NekoKeySpec("ဆ", shift: "ဈ", up: "ဈ"),
                NekoKeySpec("ဘ", shift: "ဨ", up: "ဨ"),
                NekoKeySpec("ဝ", shift: "ွ", up: "ွ"),
            ],
            [
                NekoKeySpec("က", shift: "္က", up: "္က"),
                NekoKeySpec("င", shift: "င်္", up: "င်္"),
                NekoKeySpec("သ", shift: "ဿ", up: "ဿ"),
                NekoKeySpec("ပ", shift: "္ပ", up: "္ပ"),
                NekoKeySpec("စ", shift: "္စ", up: "္စ"),
                NekoKeySpec("ရ", shift: "ြ", up: "ြ"),
                NekoKeySpec("န", shift: "ဏ", up: "ဏ"),
                NekoKeySpec("မ", shift: "ှ", up: "ှ"),
                NekoKeySpec("တ", shift: "ဋ", up: "ဋ"),
            ],
            [
                NekoKeySpec("ဒ", shift: "ဓ", up: "ဓ"),
                NekoKeySpec("ဟ", shift: "ှ", up: "ှ"),
                NekoKeySpec("ဂ", shift: "ဃ", up: "ဃ"),
                NekoKeySpec("ဗ", shift: "ဘ", up: "ဘ"),
                NekoKeySpec("ဇ", shift: "ဈ", up: "ဈ"),
                NekoKeySpec("ဉ", shift: "ဋ", up: "ဋ"),
                NekoKeySpec("ဏ", shift: "ဿ", up: "ဿ"),
            ],
            [
                NekoKeySpec("ေ", shift: "ဲ", up: "ဲ"),
                NekoKeySpec("ာ", shift: "ါ", up: "ါ"),
                NekoKeySpec("ိ", shift: "ီ", up: "ီ"),
                NekoKeySpec("ု", shift: "ူ", up: "ူ"),
                NekoKeySpec("်", shift: "္", up: "္"),
                NekoKeySpec("း", shift: "ံ", up: "ံ"),
                NekoKeySpec("ျ", shift: "့", up: "့"),
                NekoKeySpec("ြ", shift: "၊", up: "၊"),
                NekoKeySpec("ွ", shift: "။", up: "။"),
                NekoKeySpec("ှ", shift: "၌", up: "၌"),
            ],
        ]
    }

    private static func paliMonasticCore() -> [[NekoKeySpec]] {
        [
            [
                NekoKeySpec("ဆ", shift: "ဈ", up: "ဈ", alts: ["ဈ", "စ္ဆ", "္ဆ"]),
                NekoKeySpec("တ", shift: "ဋ", up: "ဋ", alts: ["ဋ", "တ္တ", "တ္ထ", "ဋ္ဌ"]),
                NekoKeySpec("န", shift: "ဏ", up: "ဏ", alts: ["ဏ", "န္န", "န္တ", "န္ဒ"]),
                NekoKeySpec("မ", shift: "ဌ", up: "ဌ", alts: ["ဌ", "မ္မ", "မ္ပ", "မ္ဗ"]),
                NekoKeySpec("အ", shift: "ဣ", up: "ဣ", alts: ["ဣ", "ဤ", "ဥ", "ဦ", "ဧ"]),
                NekoKeySpec("ပ", shift: "ဍ", up: "ဍ", alts: ["ဍ", "ပ္ပ", "ပ္ဖ", "ဍ္ဎ"]),
                NekoKeySpec("က", shift: "ဂ", up: "ဂ", alts: ["ဂ", "က္က", "က္ခ", "ဂ္ဃ"]),
                NekoKeySpec("င", shift: "င်္", up: "င်္", alts: ["င်္", "င္က", "င္ဂ"]),
                NekoKeySpec("သ", shift: "ဿ", up: "ဿ", alts: ["ဿ", "သ္သ", "ဩ", "ဪ"]),
                NekoKeySpec("စ", shift: "ဇ", up: "ဇ", alts: ["ဇ", "စ္စ", "ဇ္ဇ"]),
                NekoKeySpec("ဟ", shift: "ဠ", up: "ဠ", alts: ["ဠ", "ဟ္မ", "ဟ္န"]),
            ],
            [
                NekoKeySpec("ေ", shift: "ဲ", up: "ဲ"),
                NekoKeySpec("ျ", shift: "ှ", up: "ှ"),
                NekoKeySpec("ိ", shift: "ီ", up: "ီ"),
                NekoKeySpec("်", shift: "္", up: "္"),
                NekoKeySpec("◌္", out: "္", shift: "င်္", shiftOut: "င်္", up: "င်္", alts: ["င်္", "္တ", "္ထ", "္ဒ", "္ဓ", "္န", "္ပ", "္ဗ"]),
                NekoKeySpec("ါ", shift: "ာ", up: "ာ"),
                NekoKeySpec("့", shift: "ံ", up: "ံ"),
                NekoKeySpec("ြ", shift: "ွ", up: "ွ"),
                NekoKeySpec("ု", shift: "ူ", up: "ူ"),
                NekoKeySpec("း", shift: "၏", up: "၏"),
            ],
            [
                NekoKeySpec("ဖ", shift: "ဗ", up: "ဗ", alts: ["ဗ", "ဗ္ဗ", "ဗ္ဘ"]),
                NekoKeySpec("ထ", shift: "ဒ", up: "ဒ", alts: ["ဒ", "ဒ္ဒ", "ဒ္ဓ"]),
                NekoKeySpec("ခ", shift: "ဃ", up: "ဃ", alts: ["ဃ", "က္ခ"]),
                NekoKeySpec("လ", shift: "ဓ", up: "ဓ", alts: ["ဓ", "လ္လ", "ဠ"]),
                NekoKeySpec("ဘ", shift: "ဦ", up: "ဦ", alts: ["ဦ", "ဘ္ဘ"]),
                NekoKeySpec("ည", shift: "ဉ", up: "ဉ", alts: ["ဉ", "ည္ည", "ဉ္စ"]),
                NekoKeySpec("ယ", shift: "ရ", up: "ရ", alts: ["ရ", "ယ္ယ"]),
                NekoKeySpec("ဎ", shift: "ဩ", up: "ဩ", alts: ["ဩ", "ဪ", "ဋ္ဌ"]),
            ],
        ]
    }

    private static func romanPaliCore() -> [[NekoKeySpec]] {
        [
            [
                NekoKeySpec("q", shift: "Q", up: "ś"),
                NekoKeySpec("w", shift: "W", up: "ṁ"),
                NekoKeySpec("e", shift: "E", up: "ē", alts: ["ē", "Ē"]),
                NekoKeySpec("r", shift: "R", up: "ṛ", alts: ["ṛ", "ṝ"]),
                NekoKeySpec("t", shift: "T", up: "ṭ", alts: ["ṭ", "Ṭ", "th"]),
                NekoKeySpec("y", shift: "Y", up: "ñ", alts: ["ñ", "Ñ", "ṅ"]),
                NekoKeySpec("u", shift: "U", up: "ū", alts: ["ū", "Ū"]),
                NekoKeySpec("i", shift: "I", up: "ī", alts: ["ī", "Ī"]),
                NekoKeySpec("o", shift: "O", up: "ō", alts: ["ō", "Ō"]),
                NekoKeySpec("p", shift: "P", up: "ph"),
            ],
            [
                NekoKeySpec("a", shift: "A", up: "ā", alts: ["ā", "Ā"]),
                NekoKeySpec("s", shift: "S", up: "ṣ", alts: ["ṣ", "ś"]),
                NekoKeySpec("d", shift: "D", up: "ḍ", alts: ["ḍ", "Ḍ", "dh"]),
                NekoKeySpec("f", shift: "F", up: "ṃ"),
                NekoKeySpec("g", shift: "G", up: "ṅ", alts: ["ṅ", "Ṅ"]),
                NekoKeySpec("h", shift: "H", up: "ḥ", alts: ["ḥ", "Ḥ"]),
                NekoKeySpec("j", shift: "J", up: "ñ"),
                NekoKeySpec("k", shift: "K", up: "kh"),
                NekoKeySpec("l", shift: "L", up: "ḷ", alts: ["ḷ", "ḹ", "Ḷ"]),
            ],
            [
                NekoKeySpec("z", shift: "Z", up: "☸"),
                NekoKeySpec("x", shift: "X", up: "ś"),
                NekoKeySpec("c", shift: "C", up: "ch"),
                NekoKeySpec("v", shift: "V", up: "ṅ"),
                NekoKeySpec("b", shift: "B", up: "bh"),
                NekoKeySpec("n", shift: "N", up: "ṇ", alts: ["ṇ", "ñ", "ṅ", "Ṇ", "Ñ", "Ṅ"]),
                NekoKeySpec("m", shift: "M", up: "ṃ", alts: ["ṃ", "ṁ", "Ṃ"]),
            ],
        ]
    }

    private static func shanCore() -> [[NekoKeySpec]] {
        [
            [
                NekoKeySpec("ၸ", shift: "ၹ", up: "ၹ"),
                NekoKeySpec("တ", shift: "ၻ", up: "ၻ"),
                NekoKeySpec("ၼ", shift: "ၺ", up: "ၺ"),
                NekoKeySpec("မ", shift: "ဢ", up: "ဢ"),
                NekoKeySpec("ဢ", shift: "ႀ", up: "ႀ"),
                NekoKeySpec("ပ", shift: "ၽ", up: "ၽ"),
                NekoKeySpec("ၵ", shift: "ၶ", up: "ၶ"),
                NekoKeySpec("င", shift: "ၷ", up: "ၷ"),
                NekoKeySpec("သ", shift: "ၾ", up: "ၾ"),
                NekoKeySpec("ႁ", shift: "ၿ", up: "ၿ"),
            ],
            [
                NekoKeySpec("ေ", shift: "ႄ", up: "ႄ"),
                NekoKeySpec("ျ", shift: "ႅ", up: "ႅ"),
                NekoKeySpec("ိ", shift: "ီ", up: "ီ"),
                NekoKeySpec("်", shift: "ႆ", up: "ႆ"),
                NekoKeySpec("ႃ", shift: "ႂ", up: "ႂ"),
                NekoKeySpec("ႇ", shift: "ႈ", up: "ႈ"),
                NekoKeySpec("ႉ", shift: "ႊ", up: "ႊ"),
                NekoKeySpec("ု", shift: "ူ", up: "ူ"),
                NekoKeySpec("ံ", shift: "ႋ", up: "ႋ"),
                NekoKeySpec("ြ", shift: "ႍ", up: "ႍ"),
            ],
            [
                NekoKeySpec("ၽ", shift: "ၾ", up: "ၾ"),
                NekoKeySpec("ထ", shift: "ၻ", up: "ၻ"),
                NekoKeySpec("ၶ", shift: "ၷ", up: "ၷ"),
                NekoKeySpec("လ", shift: "႟", up: "႟"),
                NekoKeySpec("ဝ", shift: "ႂ", up: "ႂ"),
                NekoKeySpec("ယ", shift: "ၺ", up: "ၺ"),
                NekoKeySpec("ရ", shift: "႞", up: "႞"),
            ],
        ]
    }

    private static func monCore() -> [[NekoKeySpec]] {
        [
            [
                NekoKeySpec("ဆ", shift: "ၛ", up: "ၛ"),
                NekoKeySpec("တ", shift: "ၜ", up: "ၜ"),
                NekoKeySpec("န", shift: "ၝ", up: "ၝ"),
                NekoKeySpec("မ", shift: "ၟ", up: "ၟ"),
                NekoKeySpec("အ", shift: "ဨ", up: "ဨ"),
                NekoKeySpec("ပ", shift: "ၞ", up: "ၞ"),
                NekoKeySpec("က", shift: "ၚ", up: "ၚ"),
                NekoKeySpec("င", shift: "ၠ", up: "ၠ"),
                NekoKeySpec("သ", shift: "ဿ", up: "ဿ"),
                NekoKeySpec("စ", shift: "ဇ", up: "ဇ"),
            ],
            [
                NekoKeySpec("ေ", shift: "ဵ", up: "ဵ"),
                NekoKeySpec("ျ", shift: "ှ", up: "ှ"),
                NekoKeySpec("ိ", shift: "ဳ", up: "ဳ"),
                NekoKeySpec("်", shift: "္", up: "္"),
                NekoKeySpec("ာ", shift: "ါ", up: "ါ"),
                NekoKeySpec("့", shift: "ံ", up: "ံ"),
                NekoKeySpec("ြ", shift: "ွ", up: "ွ"),
                NekoKeySpec("ု", shift: "ူ", up: "ူ"),
                NekoKeySpec("ဴ", shift: "ီ", up: "ီ"),
                NekoKeySpec("ဟ", shift: "ဠ", up: "ဠ"),
            ],
            [
                NekoKeySpec("ဖ", shift: "ဗ", up: "ဗ"),
                NekoKeySpec("ထ", shift: "ဒ", up: "ဒ"),
                NekoKeySpec("ခ", shift: "ဃ", up: "ဃ"),
                NekoKeySpec("လ", shift: "ဓ", up: "ဓ"),
                NekoKeySpec("ဘ", shift: "ၜ", up: "ၜ"),
                NekoKeySpec("ည", shift: "ဉ", up: "ဉ"),
                NekoKeySpec("ရ", shift: "ယ", up: "ယ"),
                NekoKeySpec("ဝ", shift: "ဨ", up: "ဨ"),
            ],
        ]
    }

    private static func karenCore() -> [[NekoKeySpec]] {
        [
            [
                NekoKeySpec("ဆ", shift: "ၡ", up: "ၡ"),
                NekoKeySpec("တ", shift: "ဒ", up: "ဒ"),
                NekoKeySpec("န", shift: "ၡ", up: "ၡ"),
                NekoKeySpec("မ", shift: "ပ", up: "ပ"),
                NekoKeySpec("အ", shift: "ဧ", up: "ဧ"),
                NekoKeySpec("ပ", shift: "ဖ", up: "ဖ"),
                NekoKeySpec("က", shift: "ခ", up: "ခ"),
                NekoKeySpec("င", shift: "ဂ", up: "ဂ"),
                NekoKeySpec("သ", shift: "စ", up: "စ"),
                NekoKeySpec("ဟ", shift: "ဃ", up: "ဃ"),
            ],
            [
                NekoKeySpec("ေ", shift: "ဲ", up: "ဲ"),
                NekoKeySpec("ျ", shift: "ှ", up: "ှ"),
                NekoKeySpec("ိ", shift: "ီ", up: "ီ"),
                NekoKeySpec("်", shift: "ၢ", up: "ၢ"),
                NekoKeySpec("ါ", shift: "ာ", up: "ာ"),
                NekoKeySpec("ၣ", shift: "ၤ", up: "ၤ"),
                NekoKeySpec("ြ", shift: "ွ", up: "ွ"),
                NekoKeySpec("ု", shift: "ူ", up: "ူ"),
                NekoKeySpec("့", shift: "ံ", up: "ံ"),
                NekoKeySpec("း", shift: "၏", up: "၏"),
            ],
            [
                NekoKeySpec("ဖ", shift: "ဗ", up: "ဗ"),
                NekoKeySpec("ထ", shift: "ဒ", up: "ဒ"),
                NekoKeySpec("ခ", shift: "ဃ", up: "ဃ"),
                NekoKeySpec("လ", shift: "ည", up: "ည"),
                NekoKeySpec("ဘ", shift: "ၡ", up: "ၡ"),
                NekoKeySpec("ရ", shift: "ယ", up: "ယ"),
                NekoKeySpec("ဝ", shift: "ဧ", up: "ဧ"),
            ],
        ]
    }

    private static func symbolRows(language: NekoLanguageMode, breakpoint: AdaptiveBreakpoint, myanmarDigits: Bool) -> [[NekoKeySpec]] {
        let isMM = language.isMyanmarScript
        var rows: [[NekoKeySpec]] = [
            numberRow(language: language, myanmarDigits: myanmarDigits, breakpoint: breakpoint),
            [
                NekoKeySpec("@"), NekoKeySpec("#"), NekoKeySpec("$", alts: ["ကျပ်", "€", "£", "¥", "฿"]),
                NekoKeySpec("_"), NekoKeySpec("&"), NekoKeySpec("-"), NekoKeySpec("+"),
                NekoKeySpec("("), NekoKeySpec(")"), NekoKeySpec("/"),
            ],
            [
                NekoKeySpec("=\\<", out: "", w: 1.35, kind: .symbolsExtra),
                NekoKeySpec("*"), NekoKeySpec("\""), NekoKeySpec("'"), NekoKeySpec(":"),
                NekoKeySpec(";"), NekoKeySpec("!"), NekoKeySpec("?"),
                NekoKeySpec("⌫", out: "", w: 1.35, kind: .backspace),
            ],
        ]
        var bot: [NekoKeySpec] = [
            NekoKeySpec(isMM ? "ကခ" : "ABC", out: "", w: 1.35, kind: .letters),
            NekoKeySpec("fn 🌐", out: "", w: 1.1, kind: .fnLang),
            NekoKeySpec("♡", alts: ["♥", "💖", "✨", "🎀", "🌸"], w: 0.9, fn: true),
            NekoKeySpec("Space", out: " ", w: 3.8, kind: .space),
            NekoKeySpec(isMM ? "။" : ".", w: 0.9, fn: true),
            NekoKeySpec("↵", out: "\n", w: 1.5, kind: .enter, accent: true),
        ]
        if breakpoint.showsSideModifiersAndArrows {
            bot.insert(NekoKeySpec("←", out: "", w: 0.85, kind: .arrowLeft), at: 4)
            bot.insert(NekoKeySpec("→", out: "", w: 0.85, kind: .arrowRight), at: 5)
        }
        rows.append(bot)
        return rows
    }

    private static func symbolExtraRows(language: NekoLanguageMode, breakpoint: AdaptiveBreakpoint, myanmarDigits: Bool) -> [[NekoKeySpec]] {
        let isMM = language.isMyanmarScript
        return [
            numberRow(language: language, myanmarDigits: !myanmarDigits, breakpoint: breakpoint),
            [
                NekoKeySpec("~"), NekoKeySpec("`"), NekoKeySpec("|"), NekoKeySpec("•"),
                NekoKeySpec("√"), NekoKeySpec("π"), NekoKeySpec("÷"), NekoKeySpec("×"),
                NekoKeySpec("±"), NekoKeySpec("°"),
            ],
            [
                NekoKeySpec("123", out: "", w: 1.35, kind: .symbols),
                NekoKeySpec("{"), NekoKeySpec("}"), NekoKeySpec("["), NekoKeySpec("]"),
                NekoKeySpec("«"), NekoKeySpec("»"), NekoKeySpec("…"),
                NekoKeySpec("⌫", out: "", w: 1.35, kind: .backspace),
            ],
            [
                NekoKeySpec(isMM ? "ကခ" : "ABC", out: "", w: 1.35, kind: .letters),
                NekoKeySpec("fn 🌐", out: "", w: 1.1, kind: .fnLang),
                NekoKeySpec("☸", alts: ["🪷", "🙏", "✿", "✦"], w: 0.9, fn: true),
                NekoKeySpec("Space", out: " ", w: 3.8, kind: .space),
                NekoKeySpec("ကျပ်", w: 1.0, fn: true),
                NekoKeySpec("↵", out: "\n", w: 1.5, kind: .enter, accent: true),
            ],
        ]
    }
}
