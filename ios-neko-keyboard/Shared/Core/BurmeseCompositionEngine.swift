import CoreGraphics
import Foundation

// Portions adapted from eimg/mboard (MIT License, Copyright (c) 2026 MBoard contributors)
// Combined with Neko Keyboard Myanmar Cross-Syllable Boundary Guard & Writing Assistant.

struct HostContext: Equatable {
    let document: UUID?
    let before: String?
    let after: String?
    let selection: String?

    func matchesCaret(in original: HostContext, before expectedLeft: String, after expectedRight: String) -> Bool {
        guard original.document != nil, document == original.document, selection?.isEmpty != false else { return false }
        let left = (before ?? "").utf8, right = (after ?? "").utf8
        let leftCount = min(left.count, expectedLeft.utf8.count)
        let rightCount = min(right.count, expectedRight.utf8.count)
        return left.isEmpty == expectedLeft.isEmpty && right.isEmpty == expectedRight.isEmpty
            && left.suffix(leftCount).elementsEqual(expectedLeft.utf8.suffix(leftCount))
            && right.prefix(rightCount).elementsEqual(expectedRight.utf8.prefix(rightCount))
    }
}

@MainActor
protocol NekoEditHost {
    var context: HostContext { get }
    var hasText: Bool { get }
    func insert(_ text: String)
    func mark(_ text: String)
    func unmark()
    func deleteBackward()
    func moveCaret(byUTF16 offset: Int)
}

/// Canonical UTN #11 Myanmar Unicode composition & visual-order filler engine.
struct BurmeseComposition {
    static let unboundE = "\u{200C}ေ"
    static let unboundRa = "\u{200C}ြ"
    private(set) var text = ""
    private let precedingText: String

    init(precedingText: String = "") {
        self.precedingText = precedingText
    }

    var isEmpty: Bool { text.isEmpty }
    var isSingleBase: Bool {
        text.unicodeScalars.count == 1 && text.unicodeScalars.first.map(Self.isBase) == true
    }

    static func isBase(_ scalar: Unicode.Scalar) -> Bool {
        (0x1000...0x102A).contains(scalar.value)
            || scalar.value == 0x103F
            || (0x1050...0x1055).contains(scalar.value)
            || (0x1075...0x1081).contains(scalar.value) // Shan consonants
            || scalar.value == 0x105A || scalar.value == 0x105B // Mon
            || scalar.value == 0x1061 // Sgaw Karen
    }

    static func canCompose(_ key: String) -> Bool {
        guard let first = key.unicodeScalars.first else { return false }
        return (0x1000...0x109F).contains(first.value)
    }

    mutating func append(_ key: String, correctingAA: Bool = true) {
        if key == "ေ" {
            text += Self.unboundE
            return
        }
        if key.unicodeScalars.count > 1, text == Self.unboundE, key.unicodeScalars.first.map(Self.isBase) == true {
            text = key + "ေ"
            return
        }
        for scalar in key.unicodeScalars {
            appendScalar(scalar)
            guard correctingAA else { continue }
            if scalar == "ါ" || scalar == "ာ" {
                correctAA(at: text.unicodeScalars.index(before: text.unicodeScalars.endIndex))
            } else if (0x103B...0x103E).contains(scalar.value) {
                let tail = text.unicodeScalars
                if let vowel = tail.lastIndex(where: { $0 != "့" && $0 != "း" && $0 != "်" }),
                   tail[vowel] == "ါ" || tail[vowel] == "ာ" {
                    correctAA(at: vowel)
                }
            }
        }
    }

    private mutating func correctAA(at vowel: String.Index) {
        let prefix = text.unicodeScalars[..<vowel]
        let left = prefix.first.map(Self.isBase) == true ? String(prefix) : precedingText + String(prefix)
        var scalars = left.unicodeScalars.reversed().makeIterator()
        var current = scalars.next()
        if current == "ေ" { current = scalars.next() }
        var medials = [Unicode.Scalar]()
        while let medial = current, (0x103B...0x103E).contains(medial.value) {
            medials.append(medial)
            current = scalars.next()
        }
        guard var base = current, Self.isBase(base) else { return }
        while scalars.next() == "္", let upper = scalars.next(), Self.isBase(upper) {
            if (upper == "ပ" && base == "ပ") || (upper == "ဏ" && base == "ဍ") { return }
            base = upper
        }
        let tall = medials.isEmpty ? "ခဂငဒပဝ".unicodeScalars.contains(base) : (base == "ဒ" && medials == ["ွ"])
        let form: Unicode.Scalar = tall ? "ါ" : "ာ"
        if text.unicodeScalars[vowel] != form {
            text.unicodeScalars.replaceSubrange(vowel...vowel, with: [form])
        }
    }

    private mutating func appendScalar(_ scalar: Unicode.Scalar) {
        let isBaseScalar = Self.isBase(scalar)
        if isBaseScalar && text == Self.unboundE {
            text = (scalar == "ဥ" ? "ဉ" : String(scalar)) + "ေ"
            return
        }
        if isBaseScalar && text == Self.unboundRa {
            text = String(scalar) + "ြ"
            return
        }
        if isBaseScalar, text.unicodeScalars.suffix(2).elementsEqual("\u{200C}ေ".unicodeScalars) {
            text.unicodeScalars.removeLast(2)
            text += (scalar == "ဥ" ? "ဉ" : String(scalar)) + "ေ"
            return
        }
        guard text.unicodeScalars.first.map(Self.isBase) == true || isBaseScalar else {
            text.unicodeScalars.append(scalar)
            return
        }
        if isBaseScalar {
            if text.unicodeScalars.last == "္" {
                text.unicodeScalars.append(scalar)
            } else {
                text = String(scalar)
            }
            return
        }

        // Canonical mark ordering within the active syllable
        if let conflicts = Self.replacedMarks(for: scalar) {
            var index = text.unicodeScalars.endIndex
            while index > text.unicodeScalars.startIndex {
                let prev = text.unicodeScalars.index(before: index)
                let mark = text.unicodeScalars[prev]
                guard Self.editableMarks.contains(mark) else { break }
                if conflicts.contains(mark) { text.unicodeScalars.remove(at: prev) }
                index = prev
            }
        }
        var position = text.unicodeScalars.endIndex
        while position > text.unicodeScalars.startIndex {
            let prev = text.unicodeScalars.index(before: position)
            guard Self.movesBefore(scalar, text.unicodeScalars[prev]) else { break }
            position = prev
        }
        text.unicodeScalars.insert(scalar, at: position)

        if scalar == "ျ" || scalar == "ြ" {
            let expectedBase: Unicode.Scalar = scalar == "ျ" ? "စ" : "သ"
            if let idx = text.unicodeScalars.lastIndex(of: scalar), idx > text.unicodeScalars.startIndex {
                let prev = text.unicodeScalars.index(before: idx)
                if text.unicodeScalars[prev] == expectedBase {
                    let ligature: Unicode.Scalar = scalar == "ျ" ? "ဈ" : "ဩ"
                    text.unicodeScalars.replaceSubrange(prev...idx, with: [ligature])
                }
            }
        } else if scalar == "်", text.unicodeScalars.suffix(3).elementsEqual("ဩော်".unicodeScalars) {
            text.unicodeScalars.removeLast(3)
            text += "ဪ"
        }
    }

    private static let editableMarks = "ျြွှိီုူဲံ့ေ်".unicodeScalars

    private static func replacedMarks(for incoming: Unicode.Scalar) -> String.UnicodeScalarView? {
        switch incoming {
        case "ျ", "ြ", "ွ", "ှ": return String(incoming).unicodeScalars
        case "ိ", "ီ": return "ိီဲ်".unicodeScalars
        case "ု", "ူ": return "ုူ".unicodeScalars
        case "ဲ", "်": return "ိီဲံ်".unicodeScalars
        case "ံ": return "ဲံ်".unicodeScalars
        default: return nil
        }
    }

    private static func movesBefore(_ incoming: Unicode.Scalar, _ previous: Unicode.Scalar) -> Bool {
        switch incoming {
        case "ျ": return "ြွှေိီုူဲံ့ါာ".unicodeScalars.contains(previous)
        case "ြ": return "ွှေိီုူဲံ့ါာ".unicodeScalars.contains(previous)
        case "ွ": return "ှေိီုူဲံ့ါာ".unicodeScalars.contains(previous)
        case "ှ": return "ေိီုူဲံ့ါာ်".unicodeScalars.contains(previous)
        case "ိ", "ီ": return "ုူံ့".unicodeScalars.contains(previous)
        case "ု", "ူ": return "ဲံ့".unicodeScalars.contains(previous)
        case "ဲ", "ံ": return previous == "့"
        case "့": return previous == "်"
        case "်": return "ျြွေုူ".unicodeScalars.contains(previous)
        default: return false
        }
    }

    static func autoOrderTail(_ beforeCursor: String, incoming: String, mode: MyanmarInputOrderMode) -> (deleteCount: Int, commitText: String, usesPlaceholder: Bool) {
        // Explicit Visual/CLDR Pre-Base Filler protects "မြန်မာက" + "ေ" + "လ" -> "မြန်မာကလေ"
        if incoming == "ေ" || incoming == "ြ" {
            let trimmed = beforeCursor.trimmingCharacters(in: .whitespacesAndNewlines)
            let endsWithFillerE = beforeCursor.hasSuffix("\u{200C}ေ") || beforeCursor.hasSuffix("◌ေ")
            if !endsWithFillerE && (mode == .visualCLDR || (mode == .hybrid && shouldHoldPreBase(beforeCursor, incoming: incoming))) {
                return (0, incoming == "ေ" ? "\u{200C}ေ" : "\u{200C}ြ", true)
            }
        }

        // Complete held prebase filler when consonant arrives
        if beforeCursor.hasSuffix("\u{200C}ေ") || beforeCursor.hasSuffix("\u{200C}ြ") {
            let mark = beforeCursor.hasSuffix("\u{200C}ေ") ? "ေ" : "ြ"
            if let firstScalar = incoming.unicodeScalars.first, Self.isBase(firstScalar) {
                return (2, incoming + mark, false)
            }
        }

        // Pull trailing syllable marks & reorder inside current syllable only (never cross syllable boundary!)
        if let first = incoming.unicodeScalars.first, (0x102B...0x103E).contains(first.value) || first == "္" {
            // Double-Tap Asat -> Virama Pāḷi Stacking (`် + ် -> ္` or `င + ် + ် -> င်္`)
            if incoming == "်", beforeCursor.hasSuffix("်") {
                return (1, "္", false)
            }
            if let lastSyllable = extractActiveSyllable(from: beforeCursor), !lastSyllable.isEmpty {
                var comp = BurmeseComposition()
                for sc in lastSyllable.unicodeScalars {
                    comp.append(String(sc), correctingAA: false)
                }
                comp.append(incoming, correctingAA: true)
                let newSyllable = comp.text
                if newSyllable != lastSyllable + incoming {
                    return (lastSyllable.count, newSyllable, false)
                }
            }
        }

        return (0, incoming, false)
    }

    private static func shouldHoldPreBase(_ beforeCursor: String, incoming: String) -> Bool {
        guard incoming == "ေ" || incoming == "ြ" else { return false }
        guard let last = beforeCursor.unicodeScalars.last else { return false }
        // In Intelligent Hybrid mode, if the previous character already ended a vowel/asat/space or is a standalone syllable particle base, do not steal upcoming ေ into previous base unexpectedly if user is typing visually
        if last == " " || last == "\n" || last == "။" || last == "၊" || last == "်" || last == "ာ" || last == "ါ" || last == "ီ" || last == "ူ" || last == "း" || last == "့" {
            return true
        }
        return false
    }

    private static func extractActiveSyllable(from text: String) -> String? {
        guard !text.isEmpty else { return nil }
        var scalars = Array(text.unicodeScalars)
        var start = scalars.count
        while start > 0 {
            let sc = scalars[start - 1]
            if (0x102B...0x103F).contains(sc.value) || sc.value == 0x1056 || sc.value == 0x1057 {
                start -= 1
            } else if isBase(sc) {
                start -= 1
                // Check if stacked virama right before this consonant
                if start > 0 && scalars[start - 1] == "္" {
                    start -= 1
                    continue
                }
                break
            } else {
                break
            }
        }
        guard start < scalars.count else { return nil }
        return String(String.UnicodeScalarView(scalars[start...]))
    }
}

/// Non-destructive Myanmar Cross-Syllable Boundary Guard & 8-Pillar Writing Assistant.
struct MyanmarAssistSuggestion {
    let wrong: String
    let fixed: String
    let reason: String
    let isSpellingError: Bool
}

enum MyanmarBoundaryGuard {
    static let negativeSafeWords: Set<String> = [
        "နေမကောင်း", "နေပူတယ်", "နေပါ", "နေလိုက်ပါ",
        "ရေသောက်ပါ", "ရေကူးတယ်", "မြေကြီး", "မြေပုံ",
        "ခြေထောက်", "အမေရိကန်", "အဖေက", "အမေက",
        "ငွေကြေး", "ငွေစု", "လေတိုက်တယ်", "လေယာဉ်",
        "လေထု", "လေ့လာခြင်း", "နေ", "ရေ", "မြေ",
        "ခြေ", "အမေ", "အဖေ", "ငွေ", "လေ"
    ]

    private static let directFixes: [(String, String, String, Bool)] = [
        ("ကေလ", "ကလေ", "သဝေထိုး နေရာမှန် → ကလေ", true),
        ("ကေလး", "ကလေး", "သဝေထိုး နေရာမှန် → ကလေး", true),
        ("တယ်ေလ", "တယ်လေ", "သဝေထိုး → တယ်လေ", true),
        ("တာေလ", "တာလေ", "သဝေထိုး → တာလေ", true),
        ("ဘူးေလ", "ဘူးလေ", "သဝေထိုး → ဘူးလေ", true),
        ("ကေန", "ကနေ", "သဝေထိုး → ကနေ", true),
        ("ေနတယ်", "နေတယ်", "သဝေထိုး → နေတယ်", true),
        ("ေတွ", "တွေ", "သဝေထိုး → တွေ", true),
        ("ေတာ့", "တော့", "သဝေထိုး → တော့", true),
        ("ေပး", "ပေး", "သဝေထိုး → ပေး", true),
        ("ေရး", "ရေး", "သဝေထိုး → ရေး", true),
        ("ေပြာ", "ပြော", "သဝေထိုး → ပြော", true),
        ("အြကောင်း", "အကြောင်း", "ရရစ် နေရာမှန် → အကြောင်း", true),
        ("အေြကာင်း", "အကြောင်း", "Unicode စံ → အကြောင်း", true),
        ("အြေကာင်း", "အကြောင်း", "Unicode စံ → အကြောင်း", true),
        ("အြကိုက်", "အကြိုက်", "ရရစ် နေရာမှန် → အကြိုက်", true),
        ("အြပင်", "အပြင်", "ရရစ် နေရာမှန် → အပြင်", true),
        ("အြဖစ်", "အဖြစ်", "ရရစ် နေရာမှန် → အဖြစ်", true),
        ("အြမင်", "အမြင်", "ရရစ် နေရာမှန် → အမြင်", true),
        ("မနက်ြဖန်", "မနက်ဖြန်", "ရရစ် နေရာမှန် → မနက်ဖြန်", true),
        ("အျမဲ", "အမြဲ", "ရရစ်ဖြင့် ‘အမြဲ’", true),
        ("အျမိုး", "အမျိုး", "ယပင့် နေရာမှန် → အမျိုး", true),
        ("အျမား", "အများ", "ယပင့် နေရာမှန် → အများ", true),
        ("အွခင့်", "အခွင့်", "ဝဆွဲ နေရာမှန် → အခွင့်", true),
        ("အှမန်", "အမှန်", "ဟထိုး နေရာမှန် → အမှန်", true),
        ("အှမား", "အမှား", "ဟထိုး နေရာမှန် → အမှား", true),
        ("အကျိုးသက်ရောက်မှူ", "အကျိုးသက်ရောက်မှု", "‘-မှု’ တစ်ချောင်းငင်သာ", true),
        ("ဝန်ဆောင်မှူ", "ဝန်ဆောင်မှု", "‘-မှု’ တစ်ချောင်းငင်သာ", true),
        ("ပြောပြပေးပါ", "ရှင်းလင်းဖော်ပြပေးပါ", "Formal Writing အသုံး", false),
        ("သိချင်ပါတယ်", "သိရှိလိုပါသည်", "Formal Email/Report အသုံး", false),
        ("ဒုက္ခိတ", "မသန်စွမ်းသူ", "Inclusive Language အသုံး", false),
        ("ပြန်လည်ပြီးတော့ ထပ်မံ", "ထပ်မံ", "စကားထပ် ရှင်းလင်းရန်", false),
    ]

    static func inspect(_ beforeCursor: String) -> MyanmarAssistSuggestion? {
        let tail = String(beforeCursor.suffix(48))
        guard !tail.isEmpty else { return nil }
        for safe in negativeSafeWords where tail.hasSuffix(safe) {
            return nil
        }
        for (wrong, fixed, reason, isErr) in directFixes {
            if tail.hasSuffix(wrong) {
                return MyanmarAssistSuggestion(wrong: wrong, fixed: fixed, reason: reason, isSpellingError: isErr)
            }
        }
        return nil
    }
}

/// Multi-step Undo/Redo History Stack for Office Editing Toolbar.
struct NekoUndoRedoStack {
    enum StepKind {
        case insert(String)
        case delete(String)
        case replace(old: String, new: String)
    }

    private var undoStack: [StepKind] = []
    private var redoStack: [StepKind] = []
    private let maxEntries = 64

    var canUndo: Bool { !undoStack.isEmpty }
    var canRedo: Bool { !redoStack.isEmpty }

    mutating func push(_ step: StepKind) {
        undoStack.append(step)
        if undoStack.count > maxEntries { undoStack.removeFirst() }
        redoStack.removeAll()
    }

    mutating func clear() {
        undoStack.removeAll()
        redoStack.removeAll()
    }

    @MainActor
    mutating func undo(in host: NekoEditHost) -> Bool {
        guard let step = undoStack.popLast() else { return false }
        switch step {
        case .insert(let inserted):
            let before = host.context.before ?? ""
            guard before.hasSuffix(inserted) else {
                // Best effort count deletion if sliding proxy clipped
                for _ in inserted { host.deleteBackward() }
                redoStack.append(step)
                return true
            }
            for _ in inserted { host.deleteBackward() }
            redoStack.append(step)
            return true
        case .delete(let deleted):
            host.insert(deleted)
            redoStack.append(step)
            return true
        case .replace(let old, let new):
            let before = host.context.before ?? ""
            if before.hasSuffix(new) || !new.isEmpty {
                for _ in new { host.deleteBackward() }
                host.insert(old)
                redoStack.append(step)
                return true
            }
            return false
        }
    }

    @MainActor
    mutating func redo(in host: NekoEditHost) -> Bool {
        guard let step = redoStack.popLast() else { return false }
        switch step {
        case .insert(let inserted):
            host.insert(inserted)
            undoStack.append(step)
            return true
        case .delete(let deleted):
            for _ in deleted { host.deleteBackward() }
            undoStack.append(step)
            return true
        case .replace(let old, let new):
            for _ in old { host.deleteBackward() }
            host.insert(new)
            undoStack.append(step)
            return true
        }
    }
}

/// Instant arithmetic helper (`125*4=` -> `500` or Myanmar digits `၁၂+၈=` -> `၂၀`).
struct NekoArithmeticEvaluator {
    private static let mmDigits = Array("၀၁၂၃၄၅၆၇၈၉")

    static func evaluate(beforeCursor: String) -> (expr: String, answer: String)? {
        guard beforeCursor.last == "=" else { return nil }
        let suffix = String(beforeCursor.dropLast().suffix(48))
        let pattern = #"([+-]?[0-9၀-၉]+(?:\.[0-9၀-၉]+)?)\s*([+\-*/×÷])\s*([+-]?[0-9၀-၉]+(?:\.[0-9၀-၉]+)?)\s*$"#
        guard let regex = try? NSRegularExpression(pattern: pattern),
              let match = regex.firstMatch(in: suffix, range: NSRange(suffix.startIndex..., in: suffix)),
              let r1 = Range(match.range(at: 1), in: suffix),
              let rOp = Range(match.range(at: 2), in: suffix),
              let r2 = Range(match.range(at: 3), in: suffix) else {
            return nil
        }
        let s1 = String(suffix[r1])
        let op = String(suffix[rOp])
        let s2 = String(suffix[r2])
        guard let d1 = toDouble(s1), let d2 = toDouble(s2) else { return nil }

        let resultVal: Double
        switch op {
        case "+": resultVal = d1 + d2
        case "-": resultVal = d1 - d2
        case "*", "×": resultVal = d1 * d2
        case "/", "÷":
            guard d2 != 0 else { return nil }
            resultVal = d1 / d2
        default: return nil
        }

        let formatted: String
        if resultVal.rounded(.towardZero) == resultVal && abs(resultVal) < 1e12 {
            formatted = String(Int64(resultVal))
        } else {
            formatted = String(format: "%.4g", resultVal)
        }
        let hasMyanmarDigits = s1.contains { mmDigits.contains($0) }
        let finalAns = hasMyanmarDigits ? String(formatted.map { ch -> Character in
            if let v = ch.wholeNumberValue, (0...9).contains(v) { return mmDigits[v] }
            return ch
        }) : formatted
        return ("\(s1)\(op)\(s2)=", finalAns)
    }

    private static func toDouble(_ raw: String) -> Double? {
        let ascii = String(raw.map { ch -> Character in
            if let v = ch.wholeNumberValue { return Character(String(v)) }
            return ch
        })
        return Double(ascii)
    }
}

/// Precision Spacebar Cursor Drag & Double-Space Sentence Punctuator.
struct SpacebarCursorDrag {
    let document: UUID
    private var anchor: CGPoint
    private static let pointsPerChar: CGFloat = 9

    init(document: UUID, point: CGPoint) {
        self.document = document
        self.anchor = point
    }

    mutating func steps(to point: CGPoint) -> Int {
        let dx = point.x - anchor.x
        let dy = point.y - anchor.y
        if abs(dy) > abs(dx) {
            if abs(dy) >= Self.pointsPerChar { anchor = point }
            return 0
        }
        let steps = Int(dx / Self.pointsPerChar)
        guard steps != 0 else { return 0 }
        anchor.x += CGFloat(steps) * Self.pointsPerChar
        anchor.y = point.y
        return steps
    }

    @MainActor
    static func move(_ steps: Int, document: UUID, in host: NekoEditHost) {
        guard steps != 0 else { return }
        let left = host.context.before ?? "", right = host.context.after ?? ""
        let forward = steps > 0
        let crossed = forward ? String(right.prefix(steps)) : String(left.suffix(-steps))
        let utf16Len = (crossed as NSString).length
        guard utf16Len > 0 else { return }
        host.moveCaret(byUTF16: forward ? utf16Len : -utf16Len)
    }
}

struct DoubleSpaceShortcut {
    private var lastSpaceAt: Date?

    mutating func separator(for language: NekoLanguageMode, at context: HostContext, now: Date = Date()) -> String? {
        if let last = lastSpaceAt, now.timeIntervalSince(last) <= 0.42,
           let before = context.before, before.hasSuffix(" "),
           before.dropLast().last.map({ $0.isLetter || $0.isNumber || (0x1000...0x1049).contains($0.unicodeScalars.first?.value ?? 0) }) == true {
            lastSpaceAt = nil
            return language.isMyanmarScript ? "။ " : ". "
        }
        lastSpaceAt = now
        return nil
    }

    mutating func reset() { lastSpaceAt = nil }
}
