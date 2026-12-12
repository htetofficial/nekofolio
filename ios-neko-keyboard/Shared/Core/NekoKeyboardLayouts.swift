import CoreGraphics
import Foundation

enum NekoKeyKind: Equatable {
    case character
    case shift
    case layerLock         // Myanmar: Layer Lock (uppercase-free); English: Caps Lock
    case aboveShiftLang    // Optional legacy compact lang key
    case fnLang            // Language Switch Key (🌐) at bottom-left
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
    case alt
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

/// Complete iPad Hybrid + Desktop + Neko Myanmar Tablet (Myanmar3 SIL v1.7.5 + Extended Row)
/// with clean non-mixed script labels, Dotted Circle display (◌) -> pure Unicode output,
/// Key Flicks, Long-Press alternates, and flush 15-unit row balance.
enum NekoKeyboardLayouts {

    static func numberRow(
        language: NekoLanguageMode,
        myanmarDigits: Bool,
        breakpoint: AdaptiveBreakpoint
    ) -> [NekoKeySpec] {
        let isMM = (language.isMyanmarScript || myanmarDigits) && !language.usesUpperCase ? true : myanmarDigits

        // Tablet / Desktop: Exact 15-unit Myanmar3 SIL v1.7.5 Number Row (` 1..0 - = ⌫)
        if breakpoint.showsSideModifiersAndArrows {
            if language == .burmeseTablet || language == .burmeseSmart || language == .burmeseGboard || language == .paliMonastic {
                let digitKeys: [NekoKeySpec] = isMM ? [
                    NekoKeySpec("၁", shift: "ဍ", up: "ဍ", down: "1", alts: ["1", "ဍ", "ဎ"]),
                    NekoKeySpec("၂", shift: "ၒ", up: "ၒ", down: "2", alts: ["2", "ၒ", "ဏ"]),
                    NekoKeySpec("၃", shift: "ဋ", up: "ဋ", down: "3", alts: ["3", "ဋ", "ဌ"]),
                    NekoKeySpec("၄", shift: "ၓ", up: "ၓ", down: "4", alts: ["4", "ၓ", "ကျပ်"]),
                    NekoKeySpec("၅", shift: "ၔ", up: "ၔ", down: "5", alts: ["5", "ၔ"]),
                    NekoKeySpec("၆", shift: "ၕ", up: "ၕ", down: "6", alts: ["6", "ၕ"]),
                    NekoKeySpec("၇", shift: "ရ", up: "ရ", down: "7", alts: ["7", "ရ"]),
                    NekoKeySpec("၈", shift: "*", up: "*", down: "8", alts: ["8", "*"]),
                    NekoKeySpec("၉", shift: "(", up: "(", down: "9", alts: ["9", "(", "«"]),
                    NekoKeySpec("၀", shift: ")", up: ")", down: "0", alts: ["0", ")", "»"]),
                ] : [
                    NekoKeySpec("1", shift: "ဍ", up: "ဍ", down: "၁", alts: ["၁", "!", "ဍ"]),
                    NekoKeySpec("2", shift: "ၒ", up: "ၒ", down: "၂", alts: ["၂", "@", "ၒ"]),
                    NekoKeySpec("3", shift: "ဋ", up: "ဋ", down: "၃", alts: ["၃", "#", "ဋ"]),
                    NekoKeySpec("4", shift: "ၓ", up: "ၓ", down: "၄", alts: ["၄", "$", "ကျပ်"]),
                    NekoKeySpec("5", shift: "ၔ", up: "ၔ", down: "၅", alts: ["၅", "%", "ၔ"]),
                    NekoKeySpec("6", shift: "ၕ", up: "ၕ", down: "၆", alts: ["၆", "^", "ၕ"]),
                    NekoKeySpec("7", shift: "ရ", up: "ရ", down: "၇", alts: ["၇", "&", "ရ"]),
                    NekoKeySpec("8", shift: "*", up: "*", down: "၈", alts: ["၈", "*"]),
                    NekoKeySpec("9", shift: "(", up: "(", down: "၉", alts: ["၉", "("]),
                    NekoKeySpec("0", shift: ")", up: ")", down: "၀", alts: ["၀", ")"]),
                ]
                var row: [NekoKeySpec] = [
                    NekoKeySpec("ၐ", shift: "ဎ", up: "ဎ", alts: ["ဎ", "`", "~"])
                ]
                row.append(contentsOf: digitKeys)
                row.append(NekoKeySpec("-", shift: "_", up: "_", down: "—", alts: ["—", "_"]))
                row.append(NekoKeySpec("=", shift: "+", up: "+", down: "≠", alts: ["+", "≠", "≈"]))
                row.append(NekoKeySpec("⌫", out: "", w: 2.0, kind: .backspace))
                return row
            }

            // English / Other Tablet Number Row (exact 15 units)
            let digits = isMM ? myanmarCompactDigits() : englishCompactDigits()
            var row: [NekoKeySpec] = [
                NekoKeySpec("`", shift: "~", up: "~", alts: ["~"])
            ]
            row.append(contentsOf: digits)
            row.append(NekoKeySpec("-", shift: "_", up: "_", down: "—", alts: ["—", "_"]))
            row.append(NekoKeySpec("=", shift: "+", up: "+", down: "≠", alts: ["+", "≠"]))
            row.append(NekoKeySpec("⌫", out: "", w: 2.0, kind: .backspace))
            return row
        }

        // Compact / Floating (< 768pt): pure 10 digits without cramped side extras
        return isMM ? myanmarCompactDigits() : englishCompactDigits()
    }

    private static func englishCompactDigits() -> [NekoKeySpec] {
        [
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
    }

    private static func myanmarCompactDigits() -> [NekoKeySpec] {
        [
            NekoKeySpec("၁", shift: "!", up: "1", down: "ဍ", alts: ["1", "!", "ဍ", "ဎ"]),
            NekoKeySpec("၂", shift: "@", up: "2", down: "ၒ", alts: ["2", "@", "ၒ", "ဎ"]),
            NekoKeySpec("၃", shift: "#", up: "3", down: "ဋ", alts: ["3", "#", "ဋ", "ဌ"]),
            NekoKeySpec("၄", shift: "$", up: "4", down: "ၓ", alts: ["4", "ကျပ်", "$"]),
            NekoKeySpec("၅", shift: "%", up: "5", down: "ၔ", alts: ["5", "ဣ", "%"]),
            NekoKeySpec("၆", shift: "^", up: "6", down: "ၕ", alts: ["6", "၌", "^"]),
            NekoKeySpec("၇", shift: "&", up: "7", down: "ရ", alts: ["7", "ရ", "&"]),
            NekoKeySpec("၈", shift: "*", up: "8", down: "၎", alts: ["8", "*", "၎"]),
            NekoKeySpec("၉", shift: "(", up: "9", down: "«", alts: ["9", "(", "«"]),
            NekoKeySpec("၀", shift: ")", up: "0", down: "»", alts: ["0", ")", "»"]),
        ]
    }

    static func rows(
        language: NekoLanguageMode,
        layer: NekoKeyLayer,
        breakpoint: AdaptiveBreakpoint,
        myanmarDigits: Bool,
        showNumberRow: Bool
    ) -> [[NekoKeySpec]] {
        if layer == .symbols {
            return symbolRows(language: language, breakpoint: breakpoint, myanmarDigits: myanmarDigits)
        }
        if layer == .symbolsExtra {
            return symbolExtraRows(language: language, breakpoint: breakpoint, myanmarDigits: myanmarDigits)
        }

        // Tablet / Desktop Hybrid (portrait >= 768pt, landscape, desktop pro)
        if breakpoint.showsSideModifiersAndArrows {
            switch language {
            case .burmeseTablet:
                return burmeseTabletRows(breakpoint: breakpoint, myanmarDigits: myanmarDigits, showNumberRow: showNumberRow)
            case .english:
                return englishTabletRows(language: .english, myanmarDigits: myanmarDigits, showNumberRow: showNumberRow, flow: false)
            case .englishFlow:
                return englishTabletRows(language: .englishFlow, myanmarDigits: myanmarDigits, showNumberRow: showNumberRow, flow: true)
            case .myanglish:
                return englishTabletRows(language: .myanglish, myanmarDigits: myanmarDigits, showNumberRow: showNumberRow, flow: false)
            default:
                break
            }
        }

        return legacyOrCompactRows(
            language: language,
            breakpoint: breakpoint,
            myanmarDigits: myanmarDigits,
            showNumberRow: showNumberRow
        )
    }

    // MARK: - Neko Myanmar — Tablet (Exact Myanmar3 SIL v1.7.5 + Extended Quick Row)

    private static func burmeseTabletRows(
        breakpoint: AdaptiveBreakpoint,
        myanmarDigits: Bool,
        showNumberRow: Bool
    ) -> [[NekoKeySpec]] {
        var result: [[NekoKeySpec]] = []

        if showNumberRow {
            result.append(numberRow(language: .burmeseTablet, myanmarDigits: myanmarDigits, breakpoint: breakpoint))
        }

        // Row 1: Tab + 13 Top Row Myanmar3 SIL keys (Pure Myanmar labels, NO English QWERTY overlays)
        var r1: [NekoKeySpec] = [NekoKeySpec("⇥ Tab", out: "\t", w: 1.74, kind: .tab)]
        let top13 = [
            NekoKeySpec("ဆ", shift: "ဈ", up: "ဈ", alts: ["ဈ", "္ဆ", "စ"], w: 1.02),
            NekoKeySpec("တ", shift: "ဝ", up: "ဝ", alts: ["ဝ", "ဋ", "္တ"], w: 1.02),
            NekoKeySpec("န", shift: "ဣ", up: "ဣ", alts: ["ဣ", "ဏ", "္န"], w: 1.02),
            NekoKeySpec("မ", shift: "၎", up: "၎", alts: ["၎", "၎င်း", "မှ"], w: 1.02),
            NekoKeySpec("အ", shift: "ဤ", up: "ဤ", alts: ["ဤ", "ဥ", "ဦ"], w: 1.02),
            NekoKeySpec("ပ", shift: "၌", up: "၌", alts: ["၌", "္ပ", "ဍ"], w: 1.02),
            NekoKeySpec("က", shift: "ဥ", up: "ဥ", alts: ["ဥ", "ဂ", "္က"], w: 1.02),
            NekoKeySpec("င", shift: "၍", up: "၍", alts: ["၍", "င်္", "ဎ"], w: 1.02),
            NekoKeySpec("သ", shift: "ဿ", up: "ဿ", alts: ["ဿ", "ဩ"], w: 1.02),
            NekoKeySpec("စ", shift: "ဏ", up: "ဏ", alts: ["ဏ", "ဇ", "္စ"], w: 1.02),
            NekoKeySpec("ဟ", shift: "ဧ", up: "ဧ", alts: ["ဧ", "ဠ", "ဟှ"], w: 1.02),
            NekoKeySpec("ဩ", shift: "ဪ", up: "ဪ", alts: ["ဪ", "ဪ"], w: 1.02),
        ]
        r1.append(contentsOf: top13)
        if !showNumberRow {
            // Keep Delete accessible if number row hidden
            r1.append(NekoKeySpec("⌫", out: "", w: 1.02, kind: .backspace))
        } else {
            r1.append(NekoKeySpec("၏", shift: "ၑ", up: "ၑ", alts: ["ၑ", "၏"], w: 1.02))
        }
        result.append(r1)

        // Row 2: Layer Lock ONLY on left (no duplicate 🌐 squeezing home row!) + 11 Home Row Myanmar3 keys + Return
        let r2: [NekoKeySpec] = [
            NekoKeySpec("⇪ Lock", out: "", w: 1.96, kind: .layerLock),
            NekoKeySpec("◌ေ", out: "ေ", shift: "ဗ", shiftOut: "ဗ", up: "ဗ", alts: ["ဗ", "ော", "ော်"], w: 1.02),
            NekoKeySpec("◌ျ", out: "ျ", shift: "◌ှ", shiftOut: "ှ", up: "◌ှ", down: "ှ", alts: ["ှ", "ျွ"], w: 1.02),
            NekoKeySpec("◌ိ", out: "ိ", shift: "◌ီ", shiftOut: "ီ", up: "◌ီ", alts: ["ီ", "ို", "ိုး"], w: 1.02),
            NekoKeySpec("◌်", out: "်", shift: "◌္", shiftOut: "္", up: "◌္", alts: ["္", "င်္", "့်"], w: 1.02),
            NekoKeySpec("◌ါ", out: "ါ", shift: "◌ွ", shiftOut: "ွ", up: "◌ွ", alts: ["ွ", "ါး", "ာ"], w: 1.02),
            NekoKeySpec("◌့", out: "့", shift: "◌ံ", shiftOut: "ံ", up: "◌ံ", alts: ["ံ", "ုံး", "ုံ့"], w: 1.02),
            NekoKeySpec("◌ြ", out: "ြ", shift: "◌ဲ", shiftOut: "ဲ", up: "◌ဲ", alts: ["ဲ", "ြွ", "ြှ"], w: 1.02),
            NekoKeySpec("◌ု", out: "ု", shift: "ဒ", shiftOut: "ဒ", up: "ဒ", alts: ["ဒ", "ူ", "ု"], w: 1.02),
            NekoKeySpec("◌ူ", out: "ူ", shift: "ဓ", shiftOut: "ဓ", up: "ဓ", alts: ["ဓ", "ူး"], w: 1.02),
            NekoKeySpec("◌း", out: "း", shift: "ဂ", shiftOut: "ဂ", up: "ဂ", alts: ["ဂ", "၏"], w: 1.02),
            NekoKeySpec("'", out: "'", shift: "\"", shiftOut: "\"", up: "\"", alts: ["\"", "’", "‘"], w: 1.02),
            NekoKeySpec("↵", out: "\n", w: 1.82, kind: .enter, accent: true),
        ]
        result.append(r2)

        // Row 3: Left Shift + 10 Bottom Row Myanmar3 keys (including ◌ာ in comfortable M position) + Right Shift
        let r3: [NekoKeySpec] = [
            NekoKeySpec("⇧", out: "", w: 2.40, kind: .shift),
            NekoKeySpec("ဖ", shift: "ဇ", up: "ဇ", alts: ["ဇ", "ဗ"], w: 1.02),
            NekoKeySpec("ထ", shift: "ဌ", up: "ဌ", alts: ["ဌ", "ဒ", "ဓ"], w: 1.02),
            NekoKeySpec("ခ", shift: "ဃ", up: "ဃ", alts: ["ဃ", "္ခ"], w: 1.02),
            NekoKeySpec("လ", shift: "ဠ", up: "ဠ", alts: ["ဠ", "လှ"], w: 1.02),
            NekoKeySpec("ဘ", shift: "ယ", up: "ယ", alts: ["ယ", "္ဘ"], w: 1.02),
            NekoKeySpec("ည", shift: "ဉ", up: "ဉ", alts: ["ဉ", "ညှ", "ဉ်"], w: 1.02),
            NekoKeySpec("◌ာ", out: "ာ", shift: "ဦ", shiftOut: "ဦ", up: "ဦ", alts: ["ဦ", "ား", "ါ"], w: 1.02),
            NekoKeySpec(",", shift: "၊", up: "၊", alts: ["၊"], w: 1.02),
            NekoKeySpec(".", shift: "။", up: "။", alts: ["။"], w: 1.02),
            NekoKeySpec("/", shift: "?", up: "?", alts: ["?", "\\"], w: 1.02),
            NekoKeySpec("⇧", out: "", w: 2.40, kind: .shift),
        ]
        result.append(r3)

        // Row 4: Neko iPad Extended Quick Row (#+= + 14 shiftless quick-access characters)
        let r4: [NekoKeySpec] = [
            NekoKeySpec("#+=", out: "", w: 1.56, kind: .symbolsExtra),
            NekoKeySpec("ရ", w: 0.96),
            NekoKeySpec("ယ", w: 0.96),
            NekoKeySpec("ဝ", w: 0.96),
            NekoKeySpec("ဉ", w: 0.96),
            NekoKeySpec("ဥ", w: 0.96),
            NekoKeySpec("ဦ", w: 0.96),
            NekoKeySpec("◌ဲ", out: "ဲ", w: 0.96),
            NekoKeySpec("◌ွ", out: "ွ", w: 0.96),
            NekoKeySpec("◌ှ", out: "ှ", w: 0.96),
            NekoKeySpec("◌ံ", out: "ံ", w: 0.96),
            NekoKeySpec("◌္", out: "္", w: 0.96),
            NekoKeySpec("၊", w: 0.96),
            NekoKeySpec("။", w: 0.96),
            NekoKeySpec("◌ီ", out: "ီ", w: 0.96),
        ]
        result.append(r4)

        // Row 5: Bottom Bar (🌐, 123, Ctrl, Alt, မြန်မာ Spacebar, ← ↑ ↓ →, ⌄)
        result.append(tabletBottomRow(language: .burmeseTablet))
        return result
    }

    // MARK: - Clean English Tablet Layout (15-unit flush symmetry matching Neko Myanmar Tablet)

    private static func englishTabletRows(
        language: NekoLanguageMode,
        myanmarDigits: Bool,
        showNumberRow: Bool,
        flow: Bool
    ) -> [[NekoKeySpec]] {
        var result: [[NekoKeySpec]] = []

        if showNumberRow {
            result.append(numberRow(language: language, myanmarDigits: myanmarDigits, breakpoint: .tabletStandard))
        }

        let lettersCore = flow ? englishFlowCore() : englishQwertyCore(isMyanglish: language == .myanglish)

        var r1: [NekoKeySpec] = [NekoKeySpec("⇥ Tab", out: "\t", w: 1.74, kind: .tab)]
        for k in lettersCore[0] {
            r1.append(NekoKeySpec(k.primary, out: k.output, shift: k.shifted, shiftOut: k.shiftedOutput, up: k.flickUp, down: k.flickDown, alts: k.alts, w: 1.02))
        }
        r1.append(NekoKeySpec("[", shift: "{", up: "{", alts: ["{", "«"], w: 1.02))
        r1.append(NekoKeySpec("]", shift: "}", up: "}", alts: ["}", "»"], w: 1.02))
        if !showNumberRow {
            r1.append(NekoKeySpec("⌫", out: "", w: 1.02, kind: .backspace))
        } else {
            r1.append(NekoKeySpec("\\", shift: "|", up: "|", w: 1.02))
        }
        result.append(r1)

        var r2: [NekoKeySpec] = [NekoKeySpec("⇪ Caps", out: "", w: 1.96, kind: .layerLock)]
        for k in lettersCore[1] {
            r2.append(NekoKeySpec(k.primary, out: k.output, shift: k.shifted, shiftOut: k.shiftedOutput, up: k.flickUp, down: k.flickDown, alts: k.alts, w: 1.02))
        }
        r2.append(NekoKeySpec(";", shift: ":", up: ":", alts: [":"], w: 1.02))
        r2.append(NekoKeySpec("'", shift: "\"", up: "\"", alts: ["\"", "’", "‘"], w: 1.02))
        r2.append(NekoKeySpec("↵", out: "\n", w: 1.82, kind: .enter, accent: true))
        result.append(r2)

        var r3: [NekoKeySpec] = [NekoKeySpec("⇧", out: "", w: 2.40, kind: .shift)]
        for k in lettersCore[2] {
            r3.append(NekoKeySpec(k.primary, out: k.output, shift: k.shifted, shiftOut: k.shiftedOutput, up: k.flickUp, down: k.flickDown, alts: k.alts, w: 1.02))
        }
        r3.append(NekoKeySpec(",", shift: "<", up: "<", alts: ["<", "«"], w: 1.02))
        r3.append(NekoKeySpec(".", shift: ">", up: ">", alts: [">", "…"], w: 1.02))
        r3.append(NekoKeySpec("/", shift: "?", up: "?", alts: ["?", "\\"], w: 1.02))
        r3.append(NekoKeySpec("⇧", out: "", w: 2.40, kind: .shift))
        result.append(r3)

        result.append(tabletBottomRow(language: language))
        return result
    }

    private static func tabletBottomRow(language: NekoLanguageMode) -> [NekoKeySpec] {
        [
            NekoKeySpec("🌐", out: "", w: 1.15, kind: .fnLang),
            NekoKeySpec(language.isMyanmarScript ? "၁၂၃" : "123", out: "", w: 1.15, kind: .symbols),
            NekoKeySpec("Ctrl", out: "", w: 1.15, kind: .ctrl),
            NekoKeySpec("Alt", out: "", w: 1.15, kind: .alt),
            NekoKeySpec(language.shortBadge, out: " ", w: 5.40, kind: .space),
            NekoKeySpec("←", out: "", w: 1.0, kind: .arrowLeft),
            NekoKeySpec("↑", out: "", w: 1.0, kind: .arrowUp),
            NekoKeySpec("↓", out: "", w: 1.0, kind: .arrowDown),
            NekoKeySpec("→", out: "", w: 1.0, kind: .arrowRight),
            NekoKeySpec("⌄", out: "", w: 1.0, kind: .dismissOrFloat),
        ]
    }

    // MARK: - Compact / Ethnic / Legacy Fallback Rows

    private static func legacyOrCompactRows(
        language: NekoLanguageMode,
        breakpoint: AdaptiveBreakpoint,
        myanmarDigits: Bool,
        showNumberRow: Bool
    ) -> [[NekoKeySpec]] {
        var result: [[NekoKeySpec]] = []

        if showNumberRow && breakpoint != .compactAssistant {
            result.append(numberRow(language: language, myanmarDigits: myanmarDigits, breakpoint: breakpoint))
        }

        let coreRows: [[NekoKeySpec]]
        switch language {
        case .english, .myanglish:
            coreRows = englishQwertyCore(isMyanglish: language == .myanglish)
        case .englishFlow:
            coreRows = englishFlowCore()
        case .burmeseTablet, .burmeseSmart:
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

        if coreRows.count == 3 {
            var r1: [NekoKeySpec] = []
            if isTablet { r1.append(NekoKeySpec("⇥ Tab", out: "\t", w: 1.45, kind: .tab)) }
            r1.append(contentsOf: coreRows[0])
            result.append(r1)

            var r2: [NekoKeySpec] = []
            if isTablet { r2.append(NekoKeySpec("⇪ Lock", out: "", w: 1.55, kind: .layerLock)) }
            r2.append(contentsOf: coreRows[1])
            if isTablet { r2.append(NekoKeySpec("↵", out: "\n", w: 1.55, kind: .enter, accent: true)) }
            result.append(r2)

            var r3: [NekoKeySpec] = [NekoKeySpec("⇧", out: "", w: 1.45, kind: .shift)]
            r3.append(contentsOf: coreRows[2])
            if isTablet {
                r3.append(NekoKeySpec("⇧", out: "", w: 1.65, kind: .shift))
            } else {
                r3.append(NekoKeySpec("⌫", out: "", w: 1.45, kind: .backspace))
            }
            result.append(r3)
        } else {
            // 4-Row Flow Duo
            var r1: [NekoKeySpec] = []
            if isTablet { r1.append(NekoKeySpec("⇥", out: "\t", w: 1.35, kind: .tab)) }
            r1.append(contentsOf: coreRows[0])
            result.append(r1)

            var r2: [NekoKeySpec] = []
            if isTablet { r2.append(NekoKeySpec("⇪ Lock", out: "", w: 1.50, kind: .layerLock)) }
            r2.append(contentsOf: coreRows[1])
            if isTablet { r2.append(NekoKeySpec("↵", out: "\n", w: 1.50, kind: .enter, accent: true)) }
            result.append(r2)

            var r3: [NekoKeySpec] = [NekoKeySpec("⇧", out: "", w: 1.35, kind: .shift)]
            r3.append(contentsOf: coreRows[2])
            r3.append(NekoKeySpec(isTablet ? "⇧" : "⌫", out: "", w: 1.35, kind: isTablet ? .shift : .backspace))
            result.append(r3)

            result.append(coreRows[3])
        }

        result.append(compactBottomRow(language: language, breakpoint: breakpoint))
        return result
    }

    private static func compactBottomRow(language: NekoLanguageMode, breakpoint: AdaptiveBreakpoint) -> [NekoKeySpec] {
        if breakpoint.showsSideModifiersAndArrows {
            return tabletBottomRow(language: language)
        }
        return [
            NekoKeySpec("🌐", out: "", w: 1.05, kind: .fnLang),
            NekoKeySpec(language.isMyanmarScript ? "၁၂၃" : "123", out: "", w: 1.15, kind: .symbols),
            NekoKeySpec("😊", out: "", w: 0.95, kind: .emoji),
            NekoKeySpec(language.isMyanmarScript ? "၊" : ",", out: language.isMyanmarScript ? "၊" : ",", shift: "?", up: "?", w: 0.85, fn: true),
            NekoKeySpec(language.shortBadge, out: " ", w: 3.6, kind: .space),
            NekoKeySpec(language.isMyanmarScript ? "။" : ".", out: language.isMyanmarScript ? "။" : ".", shift: "!", up: "!", w: 0.85, fn: true),
            NekoKeySpec("↵", out: "\n", w: 1.45, kind: .enter, accent: true),
        ]
    }

    // MARK: - Core Alphabet & Ethnic Matrices

    private static func englishQwertyCore(isMyanglish: Bool) -> [[NekoKeySpec]] {
        _ = isMyanglish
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

    /// Compact 10-column Myanmar3-compatible layout for Floating / Phone (< 768pt)
    private static func burmeseSmartCore() -> [[NekoKeySpec]] {
        [
            [
                NekoKeySpec("ဆ", shift: "ဈ", up: "ဈ", alts: ["ဈ", "္ဆ", "စ"]),
                NekoKeySpec("တ", shift: "ဝ", up: "ဝ", alts: ["ဝ", "ဋ", "္တ"]),
                NekoKeySpec("န", shift: "ဣ", up: "ဣ", alts: ["ဣ", "ဏ", "္န"]),
                NekoKeySpec("မ", shift: "၎", up: "၎", alts: ["၎", "၎င်း", "မှ"]),
                NekoKeySpec("အ", shift: "ဤ", up: "ဤ", alts: ["ဤ", "ဥ", "ဦ"]),
                NekoKeySpec("ပ", shift: "၌", up: "၌", alts: ["၌", "ဍ", "္ပ"]),
                NekoKeySpec("က", shift: "ဥ", up: "ဥ", alts: ["ဥ", "ဂ", "္က"]),
                NekoKeySpec("င", shift: "၍", up: "၍", alts: ["၍", "င်္", "ဎ"]),
                NekoKeySpec("သ", shift: "ဿ", up: "ဿ", alts: ["ဿ", "ဩ", "ဪ"]),
                NekoKeySpec("စ", shift: "ဏ", up: "ဏ", alts: ["ဏ", "ဇ", "္စ"]),
            ],
            [
                NekoKeySpec("◌ေ", out: "ေ", shift: "ဗ", shiftOut: "ဗ", up: "ဗ", alts: ["ဗ", "ော", "ော်"]),
                NekoKeySpec("◌ျ", out: "ျ", shift: "◌ှ", shiftOut: "ှ", up: "◌ှ", alts: ["ှ", "ျွ"]),
                NekoKeySpec("◌ိ", out: "ိ", shift: "◌ီ", shiftOut: "ီ", up: "◌ီ", alts: ["ီ", "ို", "ိုး"]),
                NekoKeySpec("◌်", out: "်", shift: "◌္", shiftOut: "္", up: "◌္", alts: ["္", "င်္", "့်"]),
                NekoKeySpec("◌ါ", out: "ါ", shift: "◌ွ", shiftOut: "ွ", up: "◌ွ", alts: ["ွ", "ါး"]),
                NekoKeySpec("◌့", out: "့", shift: "◌ံ", shiftOut: "ံ", up: "◌ံ", alts: ["ံ", "ုံး"]),
                NekoKeySpec("◌ြ", out: "ြ", shift: "◌ဲ", shiftOut: "ဲ", up: "◌ဲ", alts: ["ဲ", "ြွ"]),
                NekoKeySpec("◌ု", out: "ု", shift: "ဒ", shiftOut: "ဒ", up: "ဒ", alts: ["ဒ", "ူ"]),
                NekoKeySpec("◌ူ", out: "ူ", shift: "ဓ", shiftOut: "ဓ", up: "ဓ", alts: ["ဓ", "ူး"]),
                NekoKeySpec("◌း", out: "း", shift: "ဂ", shiftOut: "ဂ", up: "ဂ", alts: ["ဂ", "ဟ", "၏"]),
            ],
            [
                NekoKeySpec("ဖ", shift: "ဇ", up: "ဇ", alts: ["ဇ", "ဗ"]),
                NekoKeySpec("ထ", shift: "ဌ", up: "ဌ", alts: ["ဌ", "ဒ"]),
                NekoKeySpec("ခ", shift: "ဃ", up: "ဃ", alts: ["ဃ", "္ခ"]),
                NekoKeySpec("လ", shift: "ဠ", up: "ဠ", alts: ["ဠ", "လှ"]),
                NekoKeySpec("ဘ", shift: "ယ", up: "ယ", alts: ["ယ", "ရ"]),
                NekoKeySpec("ည", shift: "ဉ", up: "ဉ", alts: ["ဉ", "ညှ"]),
                NekoKeySpec("◌ာ", out: "ာ", shift: "ဦ", shiftOut: "ဦ", up: "ဦ", alts: ["ဦ", "ား", "ဟ", "ရ"]),
                NekoKeySpec("ရ", shift: "ဧ", up: "ဧ", alts: ["ဧ", "ဟ", "ဝ", "ဩ"]),
            ],
        ]
    }

    private static func burmeseStandardCore() -> [[NekoKeySpec]] {
        burmeseSmartCore()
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
                NekoKeySpec("◌ေ", out: "ေ", shift: "◌ဲ", shiftOut: "ဲ", up: "◌ဲ"),
                NekoKeySpec("◌ာ", out: "ာ", shift: "◌ါ", shiftOut: "ါ", up: "◌ါ"),
                NekoKeySpec("◌ိ", out: "ိ", shift: "◌ီ", shiftOut: "ီ", up: "◌ီ"),
                NekoKeySpec("◌ု", out: "ု", shift: "◌ူ", shiftOut: "ူ", up: "◌ူ"),
                NekoKeySpec("◌်", out: "်", shift: "◌္", shiftOut: "္", up: "◌္"),
                NekoKeySpec("◌း", out: "း", shift: "◌ံ", shiftOut: "ံ", up: "◌ံ"),
                NekoKeySpec("◌ျ", out: "ျ", shift: "◌့", shiftOut: "့", up: "◌့"),
                NekoKeySpec("◌ြ", out: "ြ", shift: "၊", shiftOut: "၊", up: "၊"),
                NekoKeySpec("◌ွ", out: "ွ", shift: "။", shiftOut: "။", up: "။"),
                NekoKeySpec("◌ှ", out: "ှ", shift: "၌", shiftOut: "၌", up: "၌"),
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
                NekoKeySpec("◌ေ", out: "ေ", shift: "◌ဲ", shiftOut: "ဲ", up: "◌ဲ"),
                NekoKeySpec("◌ျ", out: "ျ", shift: "◌ှ", shiftOut: "ှ", up: "◌ှ"),
                NekoKeySpec("◌ိ", out: "ိ", shift: "◌ီ", shiftOut: "ီ", up: "◌ီ"),
                NekoKeySpec("◌်", out: "်", shift: "◌္", shiftOut: "္", up: "◌္"),
                NekoKeySpec("◌္", out: "္", shift: "င်္", shiftOut: "င်္", up: "င်္", alts: ["င်္", "္တ", "္ထ", "္ဒ", "္ဓ", "္န", "္ပ", "္ဗ"]),
                NekoKeySpec("◌ါ", out: "ါ", shift: "◌ာ", shiftOut: "ာ", up: "◌ာ"),
                NekoKeySpec("◌့", out: "့", shift: "◌ံ", shiftOut: "ံ", up: "◌ံ"),
                NekoKeySpec("◌ြ", out: "ြ", shift: "◌ွ", shiftOut: "ွ", up: "◌ွ"),
                NekoKeySpec("◌ု", out: "ု", shift: "◌ူ", shiftOut: "ူ", up: "◌ူ"),
                NekoKeySpec("◌း", out: "း", shift: "၏", shiftOut: "၏", up: "၏"),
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
                NekoKeySpec("◌ေ", out: "ေ", shift: "◌ႄ", shiftOut: "ႄ", up: "◌ႄ"),
                NekoKeySpec("◌ျ", out: "ျ", shift: "◌ႅ", shiftOut: "ႅ", up: "◌ႅ"),
                NekoKeySpec("◌ိ", out: "ိ", shift: "◌ီ", shiftOut: "ီ", up: "◌ီ"),
                NekoKeySpec("◌်", out: "်", shift: "◌ႆ", shiftOut: "ႆ", up: "◌ႆ"),
                NekoKeySpec("◌ႃ", out: "ႃ", shift: "◌ႂ", shiftOut: "ႂ", up: "◌ႂ"),
                NekoKeySpec("◌ႇ", out: "ႇ", shift: "◌ႈ", shiftOut: "ႈ", up: "◌ႈ"),
                NekoKeySpec("◌ႉ", out: "ႉ", shift: "◌ႊ", shiftOut: "ႊ", up: "◌ႊ"),
                NekoKeySpec("◌ု", out: "ု", shift: "◌ူ", shiftOut: "ူ", up: "◌ူ"),
                NekoKeySpec("◌ံ", out: "ံ", shift: "ႋ", shiftOut: "ႋ", up: "ႋ"),
                NekoKeySpec("◌ြ", out: "ြ", shift: "ႍ", shiftOut: "ႍ", up: "ႍ"),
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
                NekoKeySpec("◌ေ", out: "ေ", shift: "◌ဵ", shiftOut: "ဵ", up: "◌ဵ"),
                NekoKeySpec("◌ျ", out: "ျ", shift: "◌ှ", shiftOut: "ှ", up: "◌ှ"),
                NekoKeySpec("◌ိ", out: "ိ", shift: "◌ဳ", shiftOut: "ဳ", up: "◌ဳ"),
                NekoKeySpec("◌်", out: "်", shift: "◌္", shiftOut: "္", up: "◌္"),
                NekoKeySpec("◌ာ", out: "ာ", shift: "◌ါ", shiftOut: "ါ", up: "◌ါ"),
                NekoKeySpec("◌့", out: "့", shift: "◌ံ", shiftOut: "ံ", up: "◌ံ"),
                NekoKeySpec("◌ြ", out: "ြ", shift: "◌ွ", shiftOut: "ွ", up: "◌ွ"),
                NekoKeySpec("◌ု", out: "ု", shift: "◌ူ", shiftOut: "ူ", up: "◌ူ"),
                NekoKeySpec("◌ဴ", out: "ဴ", shift: "◌ီ", shiftOut: "ီ", up: "◌ီ"),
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
                NekoKeySpec("◌ေ", out: "ေ", shift: "◌ဲ", shiftOut: "ဲ", up: "◌ဲ"),
                NekoKeySpec("◌ျ", out: "ျ", shift: "◌ှ", shiftOut: "ှ", up: "◌ှ"),
                NekoKeySpec("◌ိ", out: "ိ", shift: "◌ီ", shiftOut: "ီ", up: "◌ီ"),
                NekoKeySpec("◌်", out: "်", shift: "◌ၢ", shiftOut: "ၢ", up: "◌ၢ"),
                NekoKeySpec("◌ါ", out: "ါ", shift: "◌ာ", shiftOut: "ာ", up: "◌ာ"),
                NekoKeySpec("◌ၣ", out: "ၣ", shift: "◌ၤ", shiftOut: "ၤ", up: "◌ၤ"),
                NekoKeySpec("◌ြ", out: "ြ", shift: "◌ွ", shiftOut: "ွ", up: "◌ွ"),
                NekoKeySpec("◌ု", out: "ု", shift: "◌ူ", shiftOut: "ူ", up: "◌ူ"),
                NekoKeySpec("◌့", out: "့", shift: "◌ံ", shiftOut: "ံ", up: "◌ံ"),
                NekoKeySpec("◌း", out: "း", shift: "၏", shiftOut: "၏", up: "၏"),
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
            NekoKeySpec("🌐", out: "", w: 1.1, kind: .fnLang),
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
                NekoKeySpec("🌐", out: "", w: 1.1, kind: .fnLang),
                NekoKeySpec("☸", alts: ["🪷", "🙏", "✿", "✦"], w: 0.9, fn: true),
                NekoKeySpec("Space", out: " ", w: 3.8, kind: .space),
                NekoKeySpec("ကျပ်", w: 1.0, fn: true),
                NekoKeySpec("↵", out: "\n", w: 1.5, kind: .enter, accent: true),
            ],
        ]
    }
}
