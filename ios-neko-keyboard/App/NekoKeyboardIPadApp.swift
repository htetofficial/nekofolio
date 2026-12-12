import Combine
import SwiftUI

@main
struct NekoKeyboardIPadApp: App {
    @StateObject private var store = AppPreferencesStore()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(store)
        }
    }
}

final class AppPreferencesStore: ObservableObject {
    @Published var activeLanguage: NekoLanguageMode = NekoPreferences.shared.activeLanguage {
        didSet { NekoPreferences.shared.activeLanguage = activeLanguage }
    }
    @Published var enabledLanguages: [NekoLanguageMode] = NekoPreferences.shared.enabledLanguages {
        didSet { NekoPreferences.shared.enabledLanguages = enabledLanguages }
    }
    @Published var showNumberRow: Bool = NekoPreferences.shared.showNumberRow {
        didSet { NekoPreferences.shared.showNumberRow = showNumberRow }
    }
    @Published var useMyanmarDigits: Bool = NekoPreferences.shared.useMyanmarDigits {
        didSet { NekoPreferences.shared.useMyanmarDigits = useMyanmarDigits }
    }
    @Published var enableKeyFlicks: Bool = NekoPreferences.shared.enableKeyFlicks {
        didSet { NekoPreferences.shared.enableKeyFlicks = enableKeyFlicks }
    }
    @Published var enableFloatingMode: Bool = NekoPreferences.shared.enableFloatingMode {
        didSet { NekoPreferences.shared.enableFloatingMode = enableFloatingMode }
    }
    @Published var forceCompactAssistant: Bool = NekoPreferences.shared.forceCompactAssistant {
        didSet { NekoPreferences.shared.forceCompactAssistant = forceCompactAssistant }
    }
    @Published var myanmarInputMode: MyanmarInputOrderMode = NekoPreferences.shared.myanmarInputMode {
        didSet { NekoPreferences.shared.myanmarInputMode = myanmarInputMode }
    }
    @Published var richFormatStyle: RichTextFormatStyle = NekoPreferences.shared.richFormatStyle {
        didSet { NekoPreferences.shared.richFormatStyle = richFormatStyle }
    }
    @Published var themePreset: NekoThemePreset = NekoPreferences.shared.themePreset {
        didSet { NekoPreferences.shared.themePreset = themePreset }
    }
    @Published var incognitoMode: Bool = NekoPreferences.shared.incognitoMode {
        didSet { NekoPreferences.shared.incognitoMode = incognitoMode }
    }
    @Published var hapticFeedback: Bool = NekoPreferences.shared.hapticFeedback {
        didSet { NekoPreferences.shared.hapticFeedback = hapticFeedback }
    }
    @Published var keyClickSound: Bool = NekoPreferences.shared.keyClickSound {
        didSet { NekoPreferences.shared.keyClickSound = keyClickSound }
    }
    @Published var customSnippets: [String: String] = NekoPreferences.shared.customSnippets {
        didSet { NekoPreferences.shared.customSnippets = customSnippets }
    }
}
