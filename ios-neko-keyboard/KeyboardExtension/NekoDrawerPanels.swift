import UIKit

enum NekoActivePanel: Equatable {
    case none
    case emoji
    case clipboard
    case dictionary
    case translate
    case findNavigate
    case seller
    case settings
}

final class NekoDrawerPanelsView: UIView {
    private let scroll = UIScrollView()
    private let contentStack = UIStackView()
    private var palette: NekoPalette
    private var sellerTone = "female"
    private var selectedSellerCat = "greeting"
    private var selectedEmojiTab = 0

    var onClose: (() -> Void)?
    var onInsertText: ((String) -> Void)?
    var onReplaceCurrentContext: ((String, String) -> Void)? // (old, replacement)
    var onNavigate: ((String) -> Void)? // wordPrev, wordNext, lineUp, lineDown, paraStart, paraEnd, selectWord
    var onApplyThemeAndReload: (() -> Void)?
    var onSelectLanguage: ((NekoLanguageMode) -> Void)?
    var onCurrentContextText: (() -> (before: String, selection: String, after: String))?

    init(palette: NekoPalette) {
        self.palette = palette
        super.init(frame: .zero)
        contentStack.axis = .vertical
        contentStack.spacing = 8
        contentStack.translatesAutoresizingMaskIntoConstraints = false
        scroll.translatesAutoresizingMaskIntoConstraints = false
        addSubview(scroll)
        scroll.addSubview(contentStack)

        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: topAnchor),
            scroll.leadingAnchor.constraint(equalTo: leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: trailingAnchor),
            scroll.bottomAnchor.constraint(equalTo: bottomAnchor),

            contentStack.topAnchor.constraint(equalTo: scroll.topAnchor, constant: 6),
            contentStack.leadingAnchor.constraint(equalTo: scroll.leadingAnchor, constant: 8),
            contentStack.trailingAnchor.constraint(equalTo: scroll.trailingAnchor, constant: -8),
            contentStack.bottomAnchor.constraint(equalTo: scroll.bottomAnchor, constant: -8),
            contentStack.widthAnchor.constraint(equalTo: scroll.widthAnchor, constant: -16),
        ])
    }

    required init?(coder: NSCoder) { fatalError() }

    func update(panel: NekoActivePanel, palette: NekoPalette) {
        self.palette = palette
        contentStack.arrangedSubviews.forEach { $0.removeFromSuperview() }

        switch panel {
        case .none: break
        case .emoji: renderEmojiPanel()
        case .clipboard: renderClipboardPanel()
        case .dictionary: renderDictionaryPanel()
        case .translate: renderTranslatePanel()
        case .findNavigate: renderFindNavigatePanel()
        case .seller: renderSellerPanel()
        case .settings: renderSettingsPanel()
        }
    }

    private func makeHeader(title: String, extraRight: [UIView] = []) -> UIStackView {
        let row = UIStackView()
        row.axis = .horizontal
        row.spacing = 6
        row.alignment = .center

        let lbl = UILabel()
        lbl.text = title
        lbl.font = .systemFont(ofSize: 13.5, weight: .bold)
        lbl.textColor = palette.toolbarInk
        row.addArrangedSubview(lbl)
        row.addArrangedSubview(UIView())
        for v in extraRight { row.addArrangedSubview(v) }

        let closeBtn = makePillButton("✕ Back", accent: true) { [weak self] in
            guard let self else { return }
            self.onClose?()
        }
        row.addArrangedSubview(closeBtn)
        return row
    }

    private func makePillButton(_ title: String, accent: Bool = false, action: @escaping () -> Void) -> UIButton {
        let btn = UIButton(type: .system)
        btn.setTitle(title, for: .normal)
        btn.titleLabel?.font = .systemFont(ofSize: 12.5, weight: .semibold)
        btn.setTitleColor(accent ? palette.accentInk : palette.keyInk, for: .normal)
        btn.backgroundColor = accent ? palette.accentFill : palette.chipFill
        btn.layer.cornerRadius = 8
        btn.contentEdgeInsets = UIEdgeInsets(top: 6, left: 10, bottom: 6, right: 10)
        btn.addAction(UIAction { _ in action() }, for: .touchUpInside)
        return btn
    }

    private func makeHorizontalRow(_ views: [UIView], spacing: CGFloat = 6) -> UIScrollView {
        let sc = UIScrollView()
        sc.showsHorizontalScrollIndicator = false
        let st = UIStackView(arrangedSubviews: views)
        st.axis = .horizontal
        st.spacing = spacing
        st.translatesAutoresizingMaskIntoConstraints = false
        sc.addSubview(st)
        NSLayoutConstraint.activate([
            st.topAnchor.constraint(equalTo: sc.topAnchor),
            st.leadingAnchor.constraint(equalTo: sc.leadingAnchor),
            st.trailingAnchor.constraint(equalTo: sc.trailingAnchor),
            st.bottomAnchor.constraint(equalTo: sc.bottomAnchor),
            st.heightAnchor.constraint(equalTo: sc.heightAnchor),
        ])
        return sc
    }

    // MARK: - Emoji Panel

    private func renderEmojiPanel() {
        let tabBtns = NekoEmojiCatalog.tabs.enumerated().map { idx, t in
            makePillButton("\(t.icon) \(t.title)", accent: idx == selectedEmojiTab) { [weak self] in
                self?.selectedEmojiTab = idx
                self?.update(panel: .emoji, palette: self?.palette ?? NekoPalette.resolve(preset: .adaptiveDark, interfaceStyle: .dark))
            }
        }
        contentStack.addArrangedSubview(makeHeader(title: "😊 Emoji & Kaomoji"))
        contentStack.addArrangedSubview(makeHorizontalRow(tabBtns))

        let tab = NekoEmojiCatalog.tabs[selectedEmojiTab % NekoEmojiCatalog.tabs.count]
        let grid = UIStackView()
        grid.axis = .vertical
        grid.spacing = 6

        let cols = 7
        var rowStack = UIStackView()
        rowStack.axis = .horizontal
        rowStack.distribution = .fillEqually
        rowStack.spacing = 6

        for (idx, glyph) in tab.items.enumerated() {
            if idx > 0 && idx % cols == 0 {
                grid.addArrangedSubview(rowStack)
                rowStack = UIStackView()
                rowStack.axis = .horizontal
                rowStack.distribution = .fillEqually
                rowStack.spacing = 6
            }
            let b = UIButton(type: .system)
            b.setTitle(glyph, for: .normal)
            b.titleLabel?.font = .systemFont(ofSize: glyph.count > 2 ? 13 : 22)
            b.titleLabel?.adjustsFontSizeToFitWidth = true
            b.setTitleColor(palette.keyInk, for: .normal)
            b.backgroundColor = palette.keyFill
            b.layer.cornerRadius = 8
            b.heightAnchor.constraint(greaterThanOrEqualToConstant: 40).isActive = true
            b.addAction(UIAction { [weak self] _ in
                guard let self else { return }
                self.onInsertText?(glyph)
            }, for: .touchUpInside)
            rowStack.addArrangedSubview(b)
        }
        if !rowStack.arrangedSubviews.isEmpty { grid.addArrangedSubview(rowStack) }
        contentStack.addArrangedSubview(grid)
    }

    // MARK: - Clipboard Panel

    private func renderClipboardPanel() {
        let clearBtn = makePillButton("🗑 Clear") { [weak self] in
            NekoPreferences.shared.clearClipboard()
            guard let self else { return }
            self.update(panel: .clipboard, palette: self.palette)
        }
        let pasteNowBtn = makePillButton("📋 System Paste", accent: true) { [weak self] in
            if let str = UIPasteboard.general.string, !str.isEmpty {
                NekoPreferences.shared.recordClipboard(str)
                guard let self else { return }
                self.onInsertText?(str)
            }
        }
        contentStack.addArrangedSubview(makeHeader(title: "📋 Clipboard Manager (Privacy Guard)", extraRight: [pasteNowBtn, clearBtn]))

        if let currentPb = UIPasteboard.general.string, !currentPb.isEmpty {
            NekoPreferences.shared.recordClipboard(currentPb)
        }
        let history = NekoPreferences.shared.clipboardHistory
        if history.isEmpty {
            let empty = UILabel()
            empty.text = "Clipboard history ဗလာဖြစ်နေပါသည် (သို့) Allow Full Access ဖွင့်ထားပါ။ OTP နှင့် Password များကို အလိုအလျောက် ချန်လှပ်သိမ်းပေးပါသည်။"
            empty.numberOfLines = 0
            empty.font = .systemFont(ofSize: 12.5)
            empty.textColor = palette.flickInk
            contentStack.addArrangedSubview(empty)
        } else {
            for item in history.prefix(12) {
                let b = UIButton(type: .system)
                b.setTitle(item, for: .normal)
                b.contentHorizontalAlignment = .leading
                b.titleLabel?.numberOfLines = 2
                b.titleLabel?.font = .systemFont(ofSize: 13)
                b.setTitleColor(palette.keyInk, for: .normal)
                b.backgroundColor = palette.keyFill
                b.layer.cornerRadius = 8
                b.contentEdgeInsets = UIEdgeInsets(top: 8, left: 10, bottom: 8, right: 10)
                b.addAction(UIAction { [weak self] _ in
                    guard let self else { return }
                    self.onInsertText?(item)
                }, for: .touchUpInside)
                contentStack.addArrangedSubview(b)
            }
        }
    }

    // MARK: - Dictionary Panel

    private func renderDictionaryPanel() {
        let ctx = onCurrentContextText?() ?? (before: "", selection: "", after: "")
        let activeWord = ctx.selection.isEmpty ? lastWord(in: ctx.before) : ctx.selection
        contentStack.addArrangedSubview(makeHeader(title: "📖 Dictionary & Glossary (EN ↔ MY · 18,000+ Offline)"))

        let quickTopics = ["freedom", "justice", "keyboard", "translate", "tablet", "computer", "love", "water", "office"]
        let chipBtns = quickTopics.map { w in
            makePillButton(w, accent: w.lowercased() == activeWord.lowercased()) { [weak self] in
                guard let self else { return }
                self.renderDictResults(query: w)
            }
        }
        contentStack.addArrangedSubview(makeHorizontalRow(chipBtns))
        renderDictResults(query: activeWord)
    }

    private func renderDictResults(query: String) {
        // Remove previous dict result cards cleanly (keep header + topic chips = first 2 views)
        while contentStack.arrangedSubviews.count > 2 {
            contentStack.arrangedSubviews.last?.removeFromSuperview()
        }
        let info = UILabel()
        info.text = query.isEmpty
            ? "စာရိုက်နေသည့် စကားလုံး သို့မဟုတ် အထက်ပါ Keyword များကို နှိပ်ကြည့်ပါ။ (Tap card to insert)"
            : "Lookup for “\(query)”:"
        info.font = .systemFont(ofSize: 12, weight: .semibold)
        info.textColor = palette.flickInk
        contentStack.addArrangedSubview(info)

        let entries = NekoIntelligenceEngine.shared.lookupDictionary(query: query, limit: 15)
        for e in entries {
            let card = UIButton(type: .system)
            card.setTitle("\(e.headword)  —  \(e.meaning)", for: .normal)
            card.contentHorizontalAlignment = .leading
            card.titleLabel?.numberOfLines = 2
            card.titleLabel?.font = .systemFont(ofSize: 13)
            card.setTitleColor(palette.keyInk, for: .normal)
            card.backgroundColor = palette.keyFill
            card.layer.cornerRadius = 8
            card.contentEdgeInsets = UIEdgeInsets(top: 8, left: 10, bottom: 8, right: 10)
            card.addAction(UIAction { [weak self] _ in
                guard let self else { return }
                self.onInsertText?(e.meaning)
            }, for: .touchUpInside)
            contentStack.addArrangedSubview(card)
        }
    }

    // MARK: - Translate Panel

    private func renderTranslatePanel() {
        let ctx = onCurrentContextText?() ?? (before: "", selection: "", after: "")
        let source = !ctx.selection.isEmpty ? ctx.selection : lastClause(in: ctx.before)
        let translated = source.isEmpty
            ? "စာသားတစ်ခုခု Select လုပ်ထားပါ (သို့) ရိုက်ထားပြီး Translate နှိပ်ပါ။"
            : NekoIntelligenceEngine.shared.quickTranslate(source)

        contentStack.addArrangedSubview(makeHeader(title: "🌐 Instant EN ↔ MY Offline Translator"))

        let srcLbl = UILabel()
        srcLbl.text = "Source: \(source.isEmpty ? "(No text before cursor)" : source)"
        srcLbl.numberOfLines = 2
        srcLbl.font = .systemFont(ofSize: 12.5)
        srcLbl.textColor = palette.flickInk
        contentStack.addArrangedSubview(srcLbl)

        let resCard = UILabel()
        resCard.text = "Translation: \(translated)"
        resCard.numberOfLines = 0
        resCard.font = .systemFont(ofSize: 14, weight: .semibold)
        resCard.textColor = palette.keyInk
        contentStack.addArrangedSubview(resCard)

        if !source.isEmpty {
            let btns = UIStackView(arrangedSubviews: [
                makePillButton("➕ Append Translation", accent: true) { [weak self] in
                    guard let self else { return }
                    self.onInsertText?(" " + translated)
                },
                makePillButton("🔁 Replace Source") { [weak self] in
                    guard let self else { return }
                    self.onReplaceCurrentContext?(source, translated)
                },
            ])
            btns.axis = .horizontal
            btns.spacing = 8
            contentStack.addArrangedSubview(btns)
        }
    }

    // MARK: - Find & Cursor Navigation Panel

    private func renderFindNavigatePanel() {
        contentStack.addArrangedSubview(makeHeader(title: "🧭 Office Cursor Navigation & Context Find"))

        let navRow = [
            makePillButton("⏮ ¶ Start") { [weak self] in guard let self else { return }; self.onNavigate?("paraStart") },
            makePillButton("◀ Word") { [weak self] in guard let self else { return }; self.onNavigate?("wordPrev") },
            makePillButton("Word ▶") { [weak self] in guard let self else { return }; self.onNavigate?("wordNext") },
            makePillButton("▲ Line") { [weak self] in guard let self else { return }; self.onNavigate?("lineUp") },
            makePillButton("▼ Line") { [weak self] in guard let self else { return }; self.onNavigate?("lineDown") },
            makePillButton("¶ End ⏭") { [weak self] in guard let self else { return }; self.onNavigate?("paraEnd") },
            makePillButton("⬚ Select Word", accent: true) { [weak self] in guard let self else { return }; self.onNavigate?("selectWord") },
        ]
        contentStack.addArrangedSubview(makeHorizontalRow(navRow))

        let ctx = onCurrentContextText?() ?? (before: "", selection: "", after: "")
        let preview = UILabel()
        let beforeSnippet = String(ctx.before.suffix(80))
        let afterSnippet = String(ctx.after.prefix(80))
        preview.text = "Context Window:\n\(beforeSnippet)│\(ctx.selection.isEmpty ? "" : "[\(ctx.selection)]")\(afterSnippet)"
        preview.numberOfLines = 4
        preview.font = .monospacedSystemFont(ofSize: 12, weight: .regular)
        preview.textColor = palette.keyInk
        contentStack.addArrangedSubview(preview)
    }

    // MARK: - Seller Mode Panel

    private func renderSellerPanel() {
        let toneBtn = makePillButton(sellerTone == "female" ? "👩 ရှင့်" : (sellerTone == "male" ? "👨 ခင်ဗျာ" : "⚪ Neutral"), accent: true) { [weak self] in
            guard let self else { return }
            self.sellerTone = self.sellerTone == "female" ? "male" : (self.sellerTone == "male" ? "neutral" : "female")
            self.update(panel: .seller, palette: self.palette)
        }
        contentStack.addArrangedSubview(makeHeader(title: "🛍 Online Shop Seller Mode", extraRight: [toneBtn]))

        let cats = NekoIntelligenceEngine.shared.getSellerCategories()
        let catBtns = cats.map { c in
            makePillButton("\(c.icon) \(c.labelMy)", accent: c.id == selectedSellerCat) { [weak self] in
                guard let self else { return }
                self.selectedSellerCat = c.id
                self.update(panel: .seller, palette: self.palette)
            }
        }
        contentStack.addArrangedSubview(makeHorizontalRow(catBtns))

        let items = NekoIntelligenceEngine.shared.getSellerItems(category: selectedSellerCat)
        for it in items.prefix(12) {
            let txt = sellerTone == "female" ? it.female : (sellerTone == "male" ? it.male : it.neutral)
            let b = UIButton(type: .system)
            b.setTitle(txt, for: .normal)
            b.contentHorizontalAlignment = .leading
            b.titleLabel?.numberOfLines = 2
            b.titleLabel?.font = .systemFont(ofSize: 13)
            b.setTitleColor(palette.keyInk, for: .normal)
            b.backgroundColor = palette.keyFill
            b.layer.cornerRadius = 8
            b.contentEdgeInsets = UIEdgeInsets(top: 7, left: 10, bottom: 7, right: 10)
            b.addAction(UIAction { [weak self] _ in
                guard let self else { return }
                self.onInsertText?(txt)
            }, for: .touchUpInside)
            contentStack.addArrangedSubview(b)
        }
    }

    // MARK: - Settings & Language Matrix Panel

    private func renderSettingsPanel() {
        let prefs = NekoPreferences.shared
        contentStack.addArrangedSubview(makeHeader(title: "⚙️ iPad Neko Settings, Active Languages & Layout"))

        let enabledOnly = prefs.enabledLanguages
        let langBtns = enabledOnly.map { mode in
            makePillButton(mode.displayName, accent: prefs.activeLanguage == mode) { [weak self] in
                guard let self else { return }
                self.onSelectLanguage?(mode)
            }
        }
        contentStack.addArrangedSubview(makeHorizontalRow(langBtns))

        let toggleRow1 = makeHorizontalRow([
            makePillButton(prefs.showNumberRow ? "1–0 Row: ON" : "1–0 Row: OFF", accent: prefs.showNumberRow) { [weak self] in
                prefs.showNumberRow.toggle()
                self?.onApplyThemeAndReload?()
                if let self { self.update(panel: .settings, palette: self.palette) }
            },
            makePillButton(prefs.useMyanmarDigits ? "Digits: ၁–၀" : "Digits: 1–0", accent: prefs.useMyanmarDigits) { [weak self] in
                prefs.useMyanmarDigits.toggle()
                self?.onApplyThemeAndReload?()
                if let self { self.update(panel: .settings, palette: self.palette) }
            },
            makePillButton(prefs.enableKeyFlicks ? "Key Flicks: ON" : "Key Flicks: OFF", accent: prefs.enableKeyFlicks) { [weak self] in
                prefs.enableKeyFlicks.toggle()
                self?.onApplyThemeAndReload?()
                if let self { self.update(panel: .settings, palette: self.palette) }
            },
            makePillButton(prefs.enableFloatingMode ? "Floating Mode: ON" : "Floating Mode: OFF", accent: prefs.enableFloatingMode) { [weak self] in
                prefs.enableFloatingMode.toggle()
                self?.onApplyThemeAndReload?()
                if let self { self.update(panel: .settings, palette: self.palette) }
            },
            makePillButton(prefs.forceCompactAssistant ? "Compact Assistant: ON" : "Compact Assistant: OFF", accent: prefs.forceCompactAssistant) { [weak self] in
                prefs.forceCompactAssistant.toggle()
                self?.onApplyThemeAndReload?()
                if let self { self.update(panel: .settings, palette: self.palette) }
            },
        ])
        contentStack.addArrangedSubview(toggleRow1)

        let toggleRow2 = makeHorizontalRow([
            makePillButton("MM Order: \(prefs.myanmarInputMode.title)", accent: true) { [weak self] in
                let all = MyanmarInputOrderMode.allCases
                let next = all[( (all.firstIndex(of: prefs.myanmarInputMode) ?? 0) + 1 ) % all.count]
                prefs.myanmarInputMode = next
                if let self { self.update(panel: .settings, palette: self.palette) }
            },
            makePillButton("B/I/U: \(prefs.richFormatStyle == .unicodeStyled ? "Unicode" : "Markdown")") { [weak self] in
                prefs.richFormatStyle = prefs.richFormatStyle == .unicodeStyled ? .markdown : .unicodeStyled
                if let self { self.update(panel: .settings, palette: self.palette) }
            },
            makePillButton(prefs.incognitoMode ? "🕵️ Incognito: ON" : "🕵️ Incognito: OFF", accent: prefs.incognitoMode) { [weak self] in
                prefs.incognitoMode.toggle()
                if let self { self.update(panel: .settings, palette: self.palette) }
            },
        ])
        contentStack.addArrangedSubview(toggleRow2)

        let themeBtns = NekoThemePreset.allCases.map { t in
            makePillButton("🎨 \(t.title)", accent: prefs.themePreset == t) { [weak self] in
                prefs.themePreset = t
                self?.onApplyThemeAndReload?()
                if let self { self.update(panel: .settings, palette: self.palette) }
            }
        }
        contentStack.addArrangedSubview(makeHorizontalRow(themeBtns))
    }

    private func lastWord(in text: String) -> String {
        let parts = text.split(whereSeparator: { $0.isWhitespace || $0 == "။" || $0 == "၊" })
        return parts.last.map(String.init) ?? ""
    }

    private func lastClause(in text: String) -> String {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return "" }
        return String(trimmed.suffix(64))
    }
}
