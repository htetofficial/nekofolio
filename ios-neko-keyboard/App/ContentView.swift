import Foundation
import SwiftUI
import UIKit

struct ContentView: View {
    @EnvironmentObject private var store: AppPreferencesStore
    @State private var sandboxText = """
    မင်္ဂလာပါ 🌸 iPad Neko Keyboard ကို ဒီနေရာမှာ စမ်းသပ်ရိုက်ကြည့်နိုင်ပါတယ်။
    Try Key Flicks (swipe up), Layer Lock, Number Row (1-0 / ၁-၀), and Office Toolbar (Undo / Redo / Cut / Copy / Paste / B / I / U / Dict / Translate).
    Type ';mg' or '125*4=' to test shortcuts & inline calculator!
    """
    @State private var newSnippetKey = ""
    @State private var newSnippetVal = ""
    @State private var privacyNotice = ""

    var body: some View {
        TabView {
            setupAndPracticeTab
                .tabItem { Label("Setup & Test", systemImage: "keyboard") }

            languagesAndLayoutTab
                .tabItem { Label("Languages & iPad", systemImage: "globe") }

            snippetsAndOfficeTab
                .tabItem { Label("Office & Snippets", systemImage: "doc.text") }

            themesAndPrivacyTab
                .tabItem { Label("Themes & Privacy", systemImage: "paintbrush") }
        }
    }

    private var setupAndPracticeTab: some View {
        NavigationStack {
            List {
                Section {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("⚠️ Experimental Work-in-Progress — ယခု iPad ဗားရှင်းသည် စာရိုက်အဆင်ပြေမှု ပြင်ဆင်ဆဲဖြစ်ပါသဖြင့် အများပြည်သူ မသုံးကြပါရန် (Internal Testing Only)")
                            .font(.footnote.bold())
                            .foregroundStyle(.orange)
                            .padding(10)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(Color.orange.opacity(0.14))
                            .clipShape(RoundedRectangle(cornerRadius: 10))

                        HStack(spacing: 12) {
                            Text("🐱⌨️")
                                .font(.system(size: 38))
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Neko Keyboard · iPad Hybrid")
                                    .font(.title2.bold())
                                Text("Desktop-class Myanmar, Ethnic, Pāḷi, Myanglish & Office Keyboard")
                                    .font(.subheadline)
                                    .foregroundStyle(.secondary)
                            }
                        }

                        Button {
                            if let url = URL(string: UIApplication.openSettingsURLString) {
                                UIApplication.shared.open(url)
                            }
                        } label: {
                            Label("Open iPadOS Settings → Keyboards → Enable Neko Keyboard", systemImage: "gearshape.fill")
                                .font(.headline)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 8)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.indigo)

                        Text("1) Settings → General → Keyboard → Keyboards → Add New Keyboard… → **Neko Keyboard**\n2) **Allow Full Access** ကို ဖွင့်ပေးပါ (Clipboard, Themes, Dictionary နှင့် App Group sync တို့အတွက်)။\n3) အောက်ပါ စမ်းသပ်ကွက်ကို နှိပ်ပြီး **🌐 fn** ဖြင့် **Neko Keyboard** ပြောင်းသုံးကြည့်ပါ။")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    .padding(.vertical, 4)
                }

                Section("Live iPad Keyboard Practice Area") {
                    TextEditor(text: $sandboxText)
                        .frame(minHeight: 170)
                        .font(.body)
                }

                Section("Adaptive Breakpoints (Auto-Switching on iPadOS)") {
                    ForEach([
                        ("< 480 pt", "Phone Compact / Floating Window / 1/3 Slide Over"),
                        ("480–767 pt", "Expanded Compact / Split View 2/3"),
                        ("768–1023 pt", "Tablet Standard (iPad Portrait · Number Row + Stagger + Arrows)"),
                        ("1024–1279 pt", "Tablet Extended (iPad Landscape Full-without-Numpad + Delete)"),
                        ("≥ 1280 pt", "Desktop-Style Hybrid (iPad Pro 12.9/13\" Landscape + Cmd/Ctrl/Home/End)"),
                        ("Hardware KB", "Compact Assistant Bar (Predictions, Myanglish, Spell, Office Tools)")
                    ], id: \.0) { bp in
                        HStack {
                            Text(bp.0).font(.subheadline.monospaced().bold()).frame(width: 115, alignment: .leading)
                            Text(bp.1).font(.subheadline).foregroundStyle(.secondary)
                        }
                    }
                }
            }
            .navigationTitle("Neko Keyboard iPad")
        }
    }

    private var languagesAndLayoutTab: some View {
        NavigationStack {
            Form {
                Section("Selected Switcher Keyboards (Default: English & Neko Myanmar)") {
                    Picker("Startup Keyboard", selection: $store.activeLanguage) {
                        ForEach(store.enabledLanguages) { mode in
                            Text(mode.displayName).tag(mode)
                        }
                    }
                    ForEach([NekoLanguageMode.english, NekoLanguageMode.burmeseTablet]) { mode in
                        languageToggleRow(for: mode)
                    }
                    Button("Reset to Strict Default (English + Neko Myanmar Only)") {
                        store.enabledLanguages = NekoPreferences.defaultEnabledLanguages
                        if !store.enabledLanguages.contains(store.activeLanguage) {
                            store.activeLanguage = .burmeseTablet
                        }
                    }
                    .font(.subheadline)
                }

                Section("Optional Keyboards (Hidden from 🌐 unless toggled ON)") {
                    ForEach(NekoLanguageMode.allCases.filter { $0 != .english && $0 != .burmeseTablet }) { mode in
                        languageToggleRow(for: mode)
                    }
                }

                Section("Myanmar Unicode & Numerals") {
                    Picker("Typing Order Engine", selection: $store.myanmarInputMode) {
                        ForEach(MyanmarInputOrderMode.allCases, id: \.rawValue) { m in
                            Text(m.title).tag(m)
                        }
                    }
                    Toggle("Default Myanmar Numerals (၁–၀)", isOn: $store.useMyanmarDigits)
                    Toggle("Show Dedicated Number Row", isOn: $store.showNumberRow)
                }

                Section("iPad Adaptive Controls") {
                    Toggle("Key Flicks (Swipe Up/Down for Secondary Char)", isOn: $store.enableKeyFlicks)
                    Toggle("Floating Compact Keyboard Mode", isOn: $store.enableFloatingMode)
                    Toggle("Force Compact Assistant Bar", isOn: $store.forceCompactAssistant)
                }
            }
            .navigationTitle("Languages & Layout")
        }
    }

    private func languageToggleRow(for mode: NekoLanguageMode) -> some View {
        Toggle(mode.displayName, isOn: Binding(
            get: { store.enabledLanguages.contains(mode) },
            set: { enabled in
                if enabled {
                    if !store.enabledLanguages.contains(mode) { store.enabledLanguages.append(mode) }
                } else if store.enabledLanguages.count > 1 {
                    store.enabledLanguages.removeAll { $0 == mode }
                    if store.activeLanguage == mode {
                        store.activeLanguage = store.enabledLanguages.first ?? .english
                    }
                }
            }
        ))
    }

    private var snippetsAndOfficeTab: some View {
        NavigationStack {
            Form {
                Section("Office Rich Formatting Style (B / I / U)") {
                    Picker("Formatting Output", selection: $store.richFormatStyle) {
                        ForEach(RichTextFormatStyle.allCases, id: \.rawValue) { style in
                            Text(style.title).tag(style)
                        }
                    }
                    Text("Unicode Styled (`𝐁𝐨𝐥𝐝`, `𝐼𝑡𝑎𝑙𝑖𝑐`, `U̲n̲d̲e̲r̲l̲i̲n̲e̲`) works in Notes, Messenger, Safari, Docs, and Mail without rich-text support.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }

                Section("Add Quick Snippet / Seller Shortcut (e.g. ;hello)") {
                    TextField("Shortcut trigger (e.g. ;bank)", text: $newSnippetKey)
                        .textInputAutocapitalization(.never)
                    TextField("Expanded text", text: $newSnippetVal)
                    Button("Save Shortcut") {
                        let k = newSnippetKey.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
                        let v = newSnippetVal.trimmingCharacters(in: .whitespacesAndNewlines)
                        guard !k.isEmpty, !v.isEmpty else { return }
                        let normKey = k.hasPrefix(";") ? k : ";" + k
                        store.customSnippets[normKey] = v
                        newSnippetKey = ""
                        newSnippetVal = ""
                    }
                    .disabled(newSnippetKey.isEmpty || newSnippetVal.isEmpty)
                }

                Section("Saved Shortcuts & Seller Templates") {
                    ForEach(store.customSnippets.keys.sorted(), id: \.self) { k in
                        VStack(alignment: .leading, spacing: 3) {
                            Text(k).font(.headline.monospaced()).foregroundStyle(.indigo)
                            Text(store.customSnippets[k] ?? "").font(.subheadline)
                        }
                    }
                    .onDelete { offsets in
                        let keys = store.customSnippets.keys.sorted()
                        for idx in offsets {
                            store.customSnippets.removeValue(forKey: keys[idx])
                        }
                    }
                }
            }
            .navigationTitle("Office & Snippets")
        }
    }

    private var themesAndPrivacyTab: some View {
        NavigationStack {
            Form {
                Section("Keyboard Theme & Liquid Glass") {
                    Picker("Active Theme", selection: $store.themePreset) {
                        ForEach(NekoThemePreset.allCases, id: \.rawValue) { preset in
                            Text(preset.title).tag(preset)
                        }
                    }
                    Toggle("Haptic Key Feedback", isOn: $store.hapticFeedback)
                    Toggle("Key Click Sounds", isOn: $store.keyClickSound)
                }

                Section("Privacy & Learning Controls") {
                    Toggle("Incognito Mode (Pause Personal Learning & Clipboard)", isOn: $store.incognitoMode)
                    Button("Clear Clipboard History", role: .destructive) {
                        NekoPreferences.shared.clearClipboard()
                        privacyNotice = "Clipboard history cleared."
                    }
                    Button("Clear Personal Dictionary", role: .destructive) {
                        NekoPreferences.shared.clearPersonalDictionary()
                        privacyNotice = "Personal dictionary cleared."
                    }
                    if !privacyNotice.isEmpty {
                        Text(privacyNotice).font(.footnote).foregroundStyle(.green)
                    }
                }
            }
            .navigationTitle("Themes & Privacy")
        }
    }
}
