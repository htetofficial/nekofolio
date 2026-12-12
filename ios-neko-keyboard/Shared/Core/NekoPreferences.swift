import Foundation
import UIKit

enum NekoLanguageMode: String, CaseIterable, Codable, Identifiable {
    case english = "en_qwerty"
    case burmeseTablet = "my_tablet"
    case englishFlow = "en_flow"
    case burmeseSmart = "my_smart"
    case burmeseGboard = "my_gboard"
    case burmeseFlow = "my_flow"
    case myanglish = "my_phonetic"
    case paliMonastic = "pali_monastic"
    case romanPali = "pali_roman"
    case shan = "shan"
    case mon = "mon"
    case karen = "sgaw_karen"

    var id: String { rawValue }

    var shortBadge: String {
        switch self {
        case .english: return "English"
        case .burmeseTablet: return "မြန်မာ"
        case .englishFlow: return "EN·Flow"
        case .burmeseSmart: return "မြန်·Smart"
        case .burmeseGboard: return "မြန်·Std"
        case .burmeseFlow: return "မြန်·Flow"
        case .myanglish: return "MY·Ph"
        case .paliMonastic: return "ပါဠိ"
        case .romanPali: return "Pāḷi"
        case .shan: return "တႆး"
        case .mon: return "မန်"
        case .karen: return "ကညီ"
        }
    }

    var displayName: String {
        switch self {
        case .english: return "English"
        case .burmeseTablet: return "Neko Myanmar Unicode (Tablet)"
        case .englishFlow: return "English (Neko Flow · EAISHRNOT)"
        case .burmeseSmart: return "မြန်မာ (Neko Smart Compact)"
        case .burmeseGboard: return "မြန်မာ (Standard Unicode)"
        case .burmeseFlow: return "မြန်မာ (Neko Flow Duo)"
        case .myanglish: return "Myanglish (အသံထွက်မြန်မာ)"
        case .paliMonastic: return "ပါဠိ (Monastic ပါဌ်ဆင့် + ကင်းစီး)"
        case .romanPali: return "Roman Pāḷi (IAST + Velthuis)"
        case .shan: return "ရှမ်း (Shan · Tai Yai Unicode)"
        case .mon: return "မွန် (Mon · Anonta Unicode)"
        case .karen: return "စကောကရင် (Sgaw Karen)"
        }
    }

    var isMyanmarScript: Bool {
        switch self {
        case .english, .englishFlow, .romanPali: return false
        default: return true
        }
    }

    var usesUpperCase: Bool {
        self == .english || self == .englishFlow || self == .romanPali || self == .myanglish
    }
}

enum MyanmarInputOrderMode: String, CaseIterable, Codable {
    case hybrid = "hybrid"
    case visualCLDR = "visual"
    case strictLogical = "logical"

    var title: String {
        switch self {
        case .hybrid: return "Intelligent Hybrid"
        case .visualCLDR: return "Visual Order (CLDR ◌ေ/◌ြ)"
        case .strictLogical: return "Strict Unicode Logical"
        }
    }
}

enum RichTextFormatStyle: String, CaseIterable, Codable {
    case unicodeStyled = "unicode"
    case markdown = "markdown"

    var title: String {
        self == .unicodeStyled ? "Unicode Bold/Italic (Every App)" : "Markdown (**bold**)"
    }
}

enum NekoThemePreset: String, CaseIterable, Codable {
    case adaptiveDark = "adaptive_dark"
    case liquidGlass = "liquid_glass"
    case crystalWater = "crystal_water"
    case sakuraPink = "sakura"
    case forestMoss = "forest"
    case appleLight = "apple_light"

    var title: String {
        switch self {
        case .adaptiveDark: return "iPad Pro Dark Slate"
        case .liquidGlass: return "Liquid Glass"
        case .crystalWater: return "Crystal Water"
        case .sakuraPink: return "Sakura Pastel"
        case .forestMoss: return "Forest Zen"
        case .appleLight: return "Clean Apple Light"
        }
    }
}

/// Persists Neko Keyboard iPad preferences cleanly across App Group (when provisioned) & UserDefaults.standard.
final class NekoPreferences {
    static let shared = NekoPreferences()
    static let appGroupId = "group.com.nekofolio.keyboard.ipad"

    private let suite: UserDefaults

    private init() {
        suite = UserDefaults(suiteName: Self.appGroupId) ?? .standard
    }

    private func mirrorSet(_ value: Any?, forKey key: String) {
        suite.set(value, forKey: key)
        if suite !== UserDefaults.standard {
            UserDefaults.standard.set(value, forKey: key)
        }
    }

    var activeLanguage: NekoLanguageMode {
        get {
            let raw = suite.string(forKey: "neko_lang") ?? UserDefaults.standard.string(forKey: "neko_lang") ?? ""
            let parsed = NekoLanguageMode(rawValue: raw) ?? .burmeseTablet
            let enabled = enabledLanguages
            return enabled.contains(parsed) ? parsed : (enabled.first ?? .english)
        }
        set { mirrorSet(newValue.rawValue, forKey: "neko_lang") }
    }

    static let defaultEnabledLanguages: [NekoLanguageMode] = [.english, .burmeseTablet]

    var enabledLanguages: [NekoLanguageMode] {
        get {
            // Reset legacy 8-language default to strictly [English, Neko Myanmar Unicode]
            if suite.bool(forKey: "neko_langs_strict_v2") {
                let saved = suite.stringArray(forKey: "neko_enabled_langs")
                    ?? UserDefaults.standard.stringArray(forKey: "neko_enabled_langs")
                if let saved {
                    let parsed = saved.compactMap(NekoLanguageMode.init(rawValue:))
                    if !parsed.isEmpty { return parsed }
                }
            }
            return Self.defaultEnabledLanguages
        }
        set {
            let cleaned = newValue.isEmpty ? Self.defaultEnabledLanguages : newValue
            mirrorSet(true, forKey: "neko_langs_strict_v2")
            mirrorSet(cleaned.map(\.rawValue), forKey: "neko_enabled_langs")
        }
    }

    var useMyanmarDigits: Bool {
        get { suite.object(forKey: "neko_mm_digits") as? Bool ?? false }
        set { mirrorSet(newValue, forKey: "neko_mm_digits") }
    }

    var showNumberRow: Bool {
        get { suite.object(forKey: "neko_num_row") as? Bool ?? true }
        set { mirrorSet(newValue, forKey: "neko_num_row") }
    }

    var enableKeyFlicks: Bool {
        get { suite.object(forKey: "neko_key_flicks") as? Bool ?? true }
        set { mirrorSet(newValue, forKey: "neko_key_flicks") }
    }

    var enableFloatingMode: Bool {
        get { suite.object(forKey: "neko_floating_mode") as? Bool ?? false }
        set { mirrorSet(newValue, forKey: "neko_floating_mode") }
    }

    var forceCompactAssistant: Bool {
        get { suite.object(forKey: "neko_compact_assistant") as? Bool ?? false }
        set { mirrorSet(newValue, forKey: "neko_compact_assistant") }
    }

    var myanmarInputMode: MyanmarInputOrderMode {
        get { MyanmarInputOrderMode(rawValue: suite.string(forKey: "neko_mm_order") ?? "") ?? .hybrid }
        set { mirrorSet(newValue.rawValue, forKey: "neko_mm_order") }
    }

    var richFormatStyle: RichTextFormatStyle {
        get { RichTextFormatStyle(rawValue: suite.string(forKey: "neko_rich_style") ?? "") ?? .unicodeStyled }
        set { mirrorSet(newValue.rawValue, forKey: "neko_rich_style") }
    }

    var themePreset: NekoThemePreset {
        get { NekoThemePreset(rawValue: suite.string(forKey: "neko_theme") ?? "") ?? .adaptiveDark }
        set { mirrorSet(newValue.rawValue, forKey: "neko_theme") }
    }

    var incognitoMode: Bool {
        get { suite.object(forKey: "neko_incognito") as? Bool ?? false }
        set { mirrorSet(newValue, forKey: "neko_incognito") }
    }

    var hapticFeedback: Bool {
        get { suite.object(forKey: "neko_haptic") as? Bool ?? true }
        set { mirrorSet(newValue, forKey: "neko_haptic") }
    }

    var keyClickSound: Bool {
        get { suite.object(forKey: "neko_sound") as? Bool ?? true }
        set { mirrorSet(newValue, forKey: "neko_sound") }
    }

    var autoSpaceAfterPunct: Bool {
        get { suite.object(forKey: "neko_auto_space") as? Bool ?? true }
        set { mirrorSet(newValue, forKey: "neko_auto_space") }
    }

    var clipboardHistory: [String] {
        get { suite.stringArray(forKey: "neko_clipboard") ?? [] }
        set { mirrorSet(Array(newValue.prefix(24)), forKey: "neko_clipboard") }
    }

    var customSnippets: [String: String] {
        get { suite.dictionary(forKey: "neko_snippets") as? [String: String] ?? defaultSnippets }
        set { mirrorSet(newValue, forKey: "neko_snippets") }
    }

    var learnedWords: [String: Int] {
        get { suite.dictionary(forKey: "neko_learned") as? [String: Int] ?? [:] }
        set { mirrorSet(newValue, forKey: "neko_learned") }
    }

    func recordClipboard(_ raw: String) {
        guard !incognitoMode else { return }
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, trimmed.count <= 800 else { return }
        // Privacy Guard: Never persist OTPs (4–8 digits) or password-like secrets
        if trimmed.count <= 8 && trimmed.allSatisfy(\.isNumber) { return }
        let low = trimmed.lowercased()
        if low.contains("otp") || low.contains("password") || low.contains("passcode") || low.contains("pin:") { return }

        var list = clipboardHistory.filter { $0 != trimmed }
        list.insert(trimmed, at: 0)
        clipboardHistory = Array(list.prefix(24))
    }

    func recordLearnedWord(_ word: String) {
        guard !incognitoMode else { return }
        let clean = word.trimmingCharacters(in: .whitespacesAndNewlines)
        guard clean.count >= 2, clean.count <= 48 else { return }
        var map = learnedWords
        map[clean] = (map[clean] ?? 0) + 1
        if map.count > 1200 {
            let trimmed = map.sorted { $0.value > $1.value }.prefix(900)
            map = Dictionary(uniqueKeysWithValues: trimmed.map { ($0.key, $0.value) })
        }
        learnedWords = map
    }

    func clearPersonalDictionary() {
        mirrorSet([:] as [String: Int], forKey: "neko_learned")
    }

    func clearClipboard() {
        mirrorSet([String](), forKey: "neko_clipboard")
    }

    private var defaultSnippets: [String: String] {
        [
            ";mg": "မင်္ဂလာပါရှင့် 🌸 ဘာများကူညီပေးရမလဲ?",
            ";ty": "ဝယ်ယူအားပေးမှုအတွက် ကျေးဇူးအများကြီးတင်ပါတယ် 💖",
            ";price": "ဈေးနှုန်းနှင့် အသေးစိတ်သိရှိလိုပါက ပြောပြပေးပါနော် 💰",
            ";ok": "ဟုတ်ကဲ့ပါရှင့် 🙏 စိတ်ချလက်ချ မှာယူနိုင်ပါတယ် ✨",
            ";addr": "နာမည် / ဖုန်းနံပါတ် / ပို့ရမယ့်လိပ်စာလေး ပို့ပေးပါနော် 📦",
            ";pali": "နမော တဿ ဘဂဝတော အရဟတော သမ္မာသမ္ဗုဒ္ဓဿ",
        ]
    }

    func nextLanguage(from current: NekoLanguageMode) -> NekoLanguageMode {
        let enabled = enabledLanguages
        guard let idx = enabled.firstIndex(of: current) else { return enabled.first ?? .english }
        return enabled[(idx + 1) % enabled.count]
    }
}
