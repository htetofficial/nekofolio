import GameController
import UIKit

private final class NekoKeyboardInputView: UIInputView, UIInputViewAudioFeedback {
    var enableInputClicksWhenVisible: Bool { NekoPreferences.shared.keyClickSound }
}

private struct ProxyHostAdapter: NekoEditHost {
    let proxy: UITextDocumentProxy
    private static let stableDoc = UUID()

    var context: HostContext {
        let doc = (proxy as? NSObject)?.value(forKey: "documentIdentifier") as? UUID ?? Self.stableDoc
        return HostContext(
            document: doc,
            before: proxy.documentContextBeforeInput,
            after: proxy.documentContextAfterInput,
            selection: proxy.selectedText
        )
    }

    var hasText: Bool { proxy.hasText }
    func insert(_ text: String) { proxy.insertText(text) }
    func mark(_ text: String) {
        proxy.setMarkedText(text, selectedRange: NSRange(location: text.utf16.count, length: 0))
    }
    func unmark() { proxy.unmarkText() }
    func deleteBackward() { proxy.deleteBackward() }
    func moveCaret(byUTF16 offset: Int) { proxy.adjustTextPosition(byCharacterOffset: offset) }
}

final class KeyboardViewController: UIInputViewController {

    private let board = UIView()
    private var blurBackdrop: UIVisualEffectView?
    private let mainStack = UIStackView()
    private let topToolbarScroll = UIScrollView()
    private let topToolbarStack = UIStackView()
    private let predictionScroll = UIScrollView()
    private let predictionStack = UIStackView()
    private let keyArea = NekoTypingKeyArea()
    private lazy var drawerPanel = NekoDrawerPanelsView(palette: activePalette())

    private var previewBubble: UILabel?
    private var altStripContainer: UIStackView?
    private var altStripButtons: [UIButton] = []

    private var heightConstraint: NSLayoutConstraint?
    private var topBarHeightConstraint: NSLayoutConstraint?
    private var predBarHeightConstraint: NSLayoutConstraint?
    private var widthConstraints: [NSLayoutConstraint] = []

    private let prefs = NekoPreferences.shared
    private let engine = NekoIntelligenceEngine.shared
    private lazy var hostAdapter = ProxyHostAdapter(proxy: textDocumentProxy)

    private var activeLanguage: NekoLanguageMode = NekoPreferences.shared.activeLanguage
    private var activeLayer: NekoKeyLayer = .letters
    private var isShifted = false
    private var isLayerLocked = false
    private var isCtrlActive = false
    private var isAltActive = false
    private var isCmdActive = false
    private var activePanel: NekoActivePanel = .none
    private var lastWidth: CGFloat = 0
    private var undoRedo = NekoUndoRedoStack()
    private var doubleSpace = DoubleSpaceShortcut()
    private var allKeyButtons: [NekoKeyButton] = []

    private var hasHardwareKeyboard: Bool {
        GCKeyboard.coalesced != nil
    }

    override func loadView() {
        let v = NekoKeyboardInputView(frame: .zero, inputViewStyle: .keyboard)
        v.allowsSelfSizing = true
        view = v
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        engine.preloadAsync()
        setupHierarchy()
        observeHardwareKeyboard()
        rebuildKeyboard()
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        activeLanguage = prefs.activeLanguage
        rebuildKeyboard()
    }

    override func viewWillLayoutSubviews() {
        super.viewWillLayoutSubviews()
        let w = view.bounds.width
        if w > 10 && abs(w - lastWidth) > 2 {
            lastWidth = w
            rebuildKeyboard()
        }
    }

    override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
        super.traitCollectionDidChange(previousTraitCollection)
        if previousTraitCollection?.userInterfaceStyle != traitCollection.userInterfaceStyle
            || previousTraitCollection?.horizontalSizeClass != traitCollection.horizontalSizeClass {
            rebuildKeyboard()
        }
    }

    override func textDidChange(_ textInput: UITextInput?) {
        super.textDidChange(textInput)
        refreshPredictions()
    }

    override func selectionDidChange(_ textInput: UITextInput?) {
        super.selectionDidChange(textInput)
        refreshPredictions()
    }

    private func observeHardwareKeyboard() {
        NotificationCenter.default.addObserver(
            forName: NSNotification.Name.GCKeyboardDidConnect, object: nil, queue: .main
        ) { [weak self] _ in
            Task { @MainActor [weak self] in self?.rebuildKeyboard() }
        }
        NotificationCenter.default.addObserver(
            forName: NSNotification.Name.GCKeyboardDidDisconnect, object: nil, queue: .main
        ) { [weak self] _ in
            Task { @MainActor [weak self] in self?.rebuildKeyboard() }
        }
    }

    private func activePalette() -> NekoPalette {
        NekoPalette.resolve(preset: prefs.themePreset, interfaceStyle: traitCollection.userInterfaceStyle)
    }

    private func currentMetrics() -> AdaptiveMetrics {
        let screenBounds = view.window?.windowScene?.screen.bounds ?? CGRect(x: 0, y: 0, width: 1024, height: 768)
        let w = view.bounds.width > 0 ? view.bounds.width : screenBounds.width
        let isPad = UIDevice.current.userInterfaceIdiom == .pad
        let isLandscape = screenBounds.width > screenBounds.height
        return AdaptiveMetrics.resolve(
            containerWidth: w,
            isPad: isPad,
            isLandscape: isLandscape,
            hardwareKeyboardAttached: hasHardwareKeyboard,
            floatingMode: prefs.enableFloatingMode,
            compactAssistantForced: prefs.forceCompactAssistant,
            extraMyanmarRow: activeLanguage == .burmeseTablet || activeLanguage == .burmeseFlow
        )
    }

    private func setupHierarchy() {
        board.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(board)

        let heightC = view.heightAnchor.constraint(equalToConstant: 320)
        heightC.priority = .defaultHigh
        heightC.isActive = true
        heightConstraint = heightC

        NSLayoutConstraint.activate([
            board.topAnchor.constraint(equalTo: view.topAnchor),
            board.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            board.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            board.widthAnchor.constraint(lessThanOrEqualTo: view.widthAnchor),
        ])

        mainStack.axis = .vertical
        mainStack.spacing = 4
        mainStack.translatesAutoresizingMaskIntoConstraints = false
        board.addSubview(mainStack)

        NSLayoutConstraint.activate([
            mainStack.topAnchor.constraint(equalTo: board.topAnchor, constant: 6),
            mainStack.leadingAnchor.constraint(equalTo: board.leadingAnchor),
            mainStack.trailingAnchor.constraint(equalTo: board.trailingAnchor),
            mainStack.bottomAnchor.constraint(equalTo: board.bottomAnchor, constant: -6),
        ])

        // Top Office & Quick Toolbar
        topToolbarScroll.showsHorizontalScrollIndicator = false
        topToolbarScroll.translatesAutoresizingMaskIntoConstraints = false
        topToolbarStack.axis = .horizontal
        topToolbarStack.spacing = 5
        topToolbarStack.alignment = .center
        topToolbarStack.translatesAutoresizingMaskIntoConstraints = false
        topToolbarScroll.addSubview(topToolbarStack)
        NSLayoutConstraint.activate([
            topToolbarStack.topAnchor.constraint(equalTo: topToolbarScroll.topAnchor),
            topToolbarStack.bottomAnchor.constraint(equalTo: topToolbarScroll.bottomAnchor),
            topToolbarStack.leadingAnchor.constraint(equalTo: topToolbarScroll.leadingAnchor, constant: 8),
            topToolbarStack.trailingAnchor.constraint(equalTo: topToolbarScroll.trailingAnchor, constant: -8),
            topToolbarStack.heightAnchor.constraint(equalTo: topToolbarScroll.heightAnchor),
        ])
        topBarHeightConstraint = topToolbarScroll.heightAnchor.constraint(equalToConstant: 38)
        topBarHeightConstraint?.isActive = true

        // Prediction Strip
        predictionScroll.showsHorizontalScrollIndicator = false
        predictionScroll.translatesAutoresizingMaskIntoConstraints = false
        predictionStack.axis = .horizontal
        predictionStack.spacing = 6
        predictionStack.alignment = .center
        predictionStack.translatesAutoresizingMaskIntoConstraints = false
        predictionScroll.addSubview(predictionStack)
        NSLayoutConstraint.activate([
            predictionStack.topAnchor.constraint(equalTo: predictionScroll.topAnchor),
            predictionStack.bottomAnchor.constraint(equalTo: predictionScroll.bottomAnchor),
            predictionStack.leadingAnchor.constraint(equalTo: predictionScroll.leadingAnchor, constant: 8),
            predictionStack.trailingAnchor.constraint(equalTo: predictionScroll.trailingAnchor, constant: -8),
            predictionStack.heightAnchor.constraint(equalTo: predictionScroll.heightAnchor),
        ])
        predBarHeightConstraint = predictionScroll.heightAnchor.constraint(equalToConstant: 34)
        predBarHeightConstraint?.isActive = true

        keyArea.axis = .vertical
        keyArea.distribution = .fill
        keyArea.translatesAutoresizingMaskIntoConstraints = false

        drawerPanel.translatesAutoresizingMaskIntoConstraints = false
        drawerPanel.onClose = { [weak self] in
            self?.activePanel = .none
            self?.rebuildKeyboard()
        }
        drawerPanel.onInsertText = { [weak self] text in
            guard let self else { return }
            self.insertCommitted(text, trackUndo: true)
        }
        drawerPanel.onReplaceCurrentContext = { [weak self] old, repl in
            guard let self else { return }
            let before = self.textDocumentProxy.documentContextBeforeInput ?? ""
            if before.hasSuffix(old) {
                for _ in old { self.textDocumentProxy.deleteBackward() }
                self.insertCommitted(repl, trackUndo: false)
                self.undoRedo.push(.replace(old: old, new: repl))
            } else {
                self.insertCommitted(repl, trackUndo: true)
            }
        }
        drawerPanel.onNavigate = { [weak self] action in
            guard let self else { return }
            self.handleCursorNavigation(action)
        }
        drawerPanel.onApplyThemeAndReload = { [weak self] in
            guard let self else { return }
            self.rebuildKeyboard()
        }
        drawerPanel.onSelectLanguage = { [weak self] mode in
            self?.switchLanguage(to: mode)
            self?.activePanel = .none
            self?.rebuildKeyboard()
        }
        drawerPanel.onCurrentContextText = { [weak self] in
            let p = self?.textDocumentProxy
            return (p?.documentContextBeforeInput ?? "", p?.selectedText ?? "", p?.documentContextAfterInput ?? "")
        }

        mainStack.addArrangedSubview(topToolbarScroll)
        mainStack.addArrangedSubview(predictionScroll)
        mainStack.addArrangedSubview(keyArea)
        mainStack.addArrangedSubview(drawerPanel)
    }

    // MARK: - Rebuild Adaptive UI

    private func rebuildKeyboard() {
        let metrics = currentMetrics()
        let palette = activePalette()

        blurBackdrop?.removeFromSuperview()
        blurBackdrop = nil
        if let style = palette.blurStyle {
            let blur = UIVisualEffectView(effect: UIBlurEffect(style: style))
            blur.translatesAutoresizingMaskIntoConstraints = false
            board.insertSubview(blur, at: 0)
            NSLayoutConstraint.activate([
                blur.topAnchor.constraint(equalTo: board.topAnchor),
                blur.bottomAnchor.constraint(equalTo: board.bottomAnchor),
                blur.leadingAnchor.constraint(equalTo: board.leadingAnchor),
                blur.trailingAnchor.constraint(equalTo: board.trailingAnchor),
            ])
            blurBackdrop = blur
        }
        board.backgroundColor = palette.background
        board.layer.cornerRadius = prefs.enableFloatingMode ? 14 : 0
        board.clipsToBounds = prefs.enableFloatingMode

        widthConstraints.forEach { $0.isActive = false }
        widthConstraints.removeAll()
        if prefs.enableFloatingMode {
            let wC = board.widthAnchor.constraint(equalToConstant: min(390, max(320, view.bounds.width - 16)))
            wC.isActive = true
            widthConstraints.append(wC)
        } else {
            let wC = board.widthAnchor.constraint(equalTo: view.widthAnchor)
            wC.isActive = true
            widthConstraints.append(wC)
        }

        topBarHeightConstraint?.constant = metrics.toolbarHeight
        predBarHeightConstraint?.constant = metrics.predictionBarHeight

        let rowsSpec = NekoKeyboardLayouts.rows(
            language: activeLanguage,
            layer: activeLayer,
            breakpoint: metrics.breakpoint,
            myanmarDigits: prefs.useMyanmarDigits,
            showNumberRow: prefs.showNumberRow
        )
        let letterRowsCount = max(3, rowsSpec.count - (prefs.showNumberRow ? 2 : 1))
        let hasSubpanel = activePanel != .none
        let subpanelHeight: CGFloat = 215
        let targetHeight = metrics.totalKeyboardHeight(
            letterRows: letterRowsCount,
            hasNumberRow: prefs.showNumberRow,
            hasSubpanel: hasSubpanel,
            subpanelHeight: subpanelHeight
        )
        heightConstraint?.constant = targetHeight

        buildOfficeToolbar(palette: palette, metrics: metrics)
        refreshPredictions()

        if activePanel != .none {
            keyArea.isHidden = true
            drawerPanel.isHidden = false
            drawerPanel.update(panel: activePanel, palette: palette)
        } else if metrics.breakpoint == .compactAssistant {
            keyArea.isHidden = true
            drawerPanel.isHidden = true
        } else {
            drawerPanel.isHidden = true
            keyArea.isHidden = false
            buildKeyGrid(rowsSpec: rowsSpec, metrics: metrics, palette: palette)
        }
    }

    private func buildOfficeToolbar(palette: NekoPalette, metrics: AdaptiveMetrics) {
        topToolbarStack.arrangedSubviews.forEach { $0.removeFromSuperview() }

        let nekoPill = makeToolbarBtn("NEKO", accent: true, palette: palette) { [weak self] in
            guard let self else { return }
            self.togglePanel(.settings)
        }
        topToolbarStack.addArrangedSubview(nekoPill)

        // Core Office Editing Toolbar: Undo, Redo, Cut, Copy, Paste, Select, B, I, U, Find, Translate, Dictionary
        let officeActions: [(String, NekoActivePanel?, () -> Void)] = [
            ("↶", nil, { [weak self] in guard let self else { return }; self.performUndo() }),
            ("↷", nil, { [weak self] in guard let self else { return }; self.performRedo() }),
            ("✂ Cut", nil, { [weak self] in guard let self else { return }; self.performCut() }),
            ("⎘ Copy", nil, { [weak self] in guard let self else { return }; self.performCopy() }),
            ("📋 Paste", nil, { [weak self] in guard let self else { return }; self.performPaste() }),
            ("⬚ Select", nil, { [weak self] in guard let self else { return }; self.handleCursorNavigation("selectWord") }),
            ("B", nil, { [weak self] in guard let self else { return }; self.applyRichFormat(.bold) }),
            ("I", nil, { [weak self] in guard let self else { return }; self.applyRichFormat(.italic) }),
            ("U̲", nil, { [weak self] in guard let self else { return }; self.applyRichFormat(.underline) }),
            ("🔍 Find", .findNavigate, { [weak self] in guard let self else { return }; self.togglePanel(.findNavigate) }),
            ("🌐 Trans", .translate, { [weak self] in guard let self else { return }; self.togglePanel(.translate) }),
            ("📖 Dict", .dictionary, { [weak self] in guard let self else { return }; self.togglePanel(.dictionary) }),
            ("📋 Clip", .clipboard, { [weak self] in guard let self else { return }; self.togglePanel(.clipboard) }),
            ("🛍 Shop", .seller, { [weak self] in guard let self else { return }; self.togglePanel(.seller) }),
            ("⚙️", .settings, { [weak self] in guard let self else { return }; self.togglePanel(.settings) }),
        ]

        for (label, panelTag, action) in officeActions {
            let isOpen = panelTag != nil && activePanel == panelTag
            let b = makeToolbarBtn(label, accent: isOpen, palette: palette, handler: action)
            topToolbarStack.addArrangedSubview(b)
        }

        // Bottom language badge strictly cycles selected/enabled languages
        let langBadge = makeToolbarBtn("🌐 \(activeLanguage.shortBadge)", accent: true, palette: palette) { [weak self] in
            guard let self else { return }
            self.cycleLanguage()
        }
        topToolbarStack.addArrangedSubview(langBadge)
    }

    private func makeToolbarBtn(_ title: String, accent: Bool, palette: NekoPalette, handler: @escaping () -> Void) -> UIButton {
        let btn = UIButton(type: .system)
        btn.setTitle(title, for: .normal)
        btn.titleLabel?.font = .systemFont(ofSize: 12, weight: accent ? .bold : .medium)
        btn.setTitleColor(accent ? palette.accentInk : palette.toolbarInk, for: .normal)
        btn.backgroundColor = accent ? palette.accentFill : palette.chipFill
        btn.layer.cornerRadius = 7
        btn.contentEdgeInsets = UIEdgeInsets(top: 5, left: 8, bottom: 5, right: 8)
        btn.addAction(UIAction { _ in handler() }, for: .touchUpInside)
        return btn
    }

    private func buildKeyGrid(rowsSpec: [[NekoKeySpec]], metrics: AdaptiveMetrics, palette: NekoPalette) {
        keyArea.arrangedSubviews.forEach { $0.removeFromSuperview() }
        keyArea.keys.removeAll()
        allKeyButtons.removeAll()
        keyArea.spacing = metrics.rowSpacing
        keyArea.layoutMargins = UIEdgeInsets(top: 2, left: metrics.horizontalInset, bottom: 0, right: metrics.horizontalInset)
        keyArea.isLayoutMarginsRelativeArrangement = true

        for (rIdx, row) in rowsSpec.enumerated() {
            let rowStack = UIStackView()
            rowStack.axis = .horizontal
            rowStack.spacing = metrics.colSpacing
            rowStack.distribution = .fill

            let rowHeight: CGFloat
            if rIdx == 0 && prefs.showNumberRow { rowHeight = metrics.numberRowHeight }
            else if rIdx == rowsSpec.count - 1 { rowHeight = metrics.bottomRowHeight }
            else { rowHeight = metrics.keyRowHeight }

            let totalWeight = row.reduce(CGFloat(0)) { $0 + $1.weight }
            var firstBtn: NekoKeyButton?

            for spec in row {
                let btn = NekoKeyButton(spec: spec, metrics: metrics)
                btn.palette = palette
                btn.isShifted = isShifted || isLayerLocked
                btn.enableFlicks = prefs.enableKeyFlicks
                btn.heightAnchor.constraint(equalToConstant: rowHeight).isActive = true

                if spec.kind == .shift { btn.isActiveToggle = isShifted }
                if spec.kind == .layerLock { btn.isActiveToggle = isLayerLocked }
                if spec.kind == .ctrl { btn.isActiveToggle = isCtrlActive }
                if spec.kind == .alt { btn.isActiveToggle = isAltActive }
                if spec.kind == .cmd { btn.isActiveToggle = isCmdActive }
                if spec.kind == .numeralToggle { btn.isActiveToggle = prefs.useMyanmarDigits }

                btn.onOutput = { [weak self] out in
                    guard let self else { return }
                    self.handleKeyOutput(out)
                }
                btn.onSpaceBegin = { [weak self] in
                    self?.hostAdapter.context.document ?? UUID()
                }
                btn.onVisualPreview = { [weak self] sourceBtn, txt in
                    guard let self else { return }
                    self.showPreviewBubble(over: sourceBtn, text: txt, palette: palette)
                }
                btn.onTriggerAltHighlight = { [weak self] sourceBtn, choices, visible in
                    guard let self else { return }
                    self.toggleAltStrip(over: sourceBtn, choices: choices, visible: visible, palette: palette)
                }
                btn.onAltPopup = { [weak self] _, _, windowPt in
                    guard let self else { return nil }
                    return self.highlightedAltChoice(at: windowPt)
                }

                rowStack.addArrangedSubview(btn)
                keyArea.keys.append(btn)
                allKeyButtons.append(btn)

                if let anchorBtn = firstBtn {
                    let ratio = spec.weight / max(0.1, row.first!.weight)
                    btn.widthAnchor.constraint(equalTo: anchorBtn.widthAnchor, multiplier: ratio).isActive = true
                } else {
                    firstBtn = btn
                }
                _ = totalWeight
            }

            keyArea.addArrangedSubview(rowStack)
        }
    }

    // MARK: - Key Input, Dual Language Keys, Myanmar Reorder & Modifiers

    private func handleKeyOutput(_ out: NekoKeyPressOutput) {
        switch out {
        case .flickUp(let txt), .flickDown(let txt), .altChoice(let txt):
            triggerClickFeedback()
            handleCharacterCommit(txt)
        case .spaceGlide(let steps):
            SpacebarCursorDrag.move(steps, document: hostAdapter.context.document ?? UUID(), in: hostAdapter)
        case .deleteRepeatTick(let forward):
            if forward {
                handleForwardDelete()
            } else {
                handleBackspace()
            }
        case .deleteWordSwipe:
            triggerClickFeedback()
            handleDeleteWordBackward()
        case .langLongPress:
            triggerClickFeedback()
            advanceToNextInputMode()
        case .tap(let spec):
            triggerClickFeedback()
            handleKeyTap(spec)
        }
    }

    private func handleKeyTap(_ spec: NekoKeySpec) {
        switch spec.kind {
        case .character:
            // Modifier Combo Shortcuts (⌘/⌃ + C/V/X/Z/A)
            if isCmdActive || isCtrlActive {
                let low = spec.output.lowercased()
                isCmdActive = false; isCtrlActive = false
                if low == "c" { performCopy(); refreshModifierHighlights(); return }
                if low == "v" { performPaste(); refreshModifierHighlights(); return }
                if low == "x" { performCut(); refreshModifierHighlights(); return }
                if low == "z" { performUndo(); refreshModifierHighlights(); return }
                if low == "a" { handleCursorNavigation("selectWord"); refreshModifierHighlights(); return }
                refreshModifierHighlights()
            }
            let ch = (isShifted || isLayerLocked) ? spec.shiftedOutput : spec.output
            handleCharacterCommit(ch)
            if isShifted && !isLayerLocked {
                isShifted = false
                refreshKeyLabels()
            }

        case .shift:
            isShifted.toggle()
            refreshKeyLabels()
            refreshModifierHighlights()

        case .layerLock:
            isLayerLocked.toggle()
            if !activeLanguage.usesUpperCase {
                // Myanmar: Caps Lock acts as true Layer Lock (keeps vowels/medials/Pāḷi layer locked)
                isShifted = isLayerLocked
            }
            refreshKeyLabels()
            refreshModifierHighlights()

        case .aboveShiftLang, .fnLang:
            cycleLanguage()

        case .tab:
            insertCommitted("\t", trackUndo: true)

        case .esc:
            if activePanel != .none {
                activePanel = .none
                rebuildKeyboard()
            } else {
                isShifted = false; isLayerLocked = false; isCtrlActive = false; isCmdActive = false
                refreshKeyLabels()
                refreshModifierHighlights()
            }

        case .backspace:
            handleBackspace()

        case .deleteForward:
            handleForwardDelete()

        case .enter:
            insertCommitted("\n", trackUndo: true)

        case .space:
            handleSpaceTap()

        case .symbols:
            activeLayer = .symbols
            rebuildKeyboard()

        case .symbolsExtra:
            activeLayer = .symbolsExtra
            rebuildKeyboard()

        case .letters:
            activeLayer = .letters
            rebuildKeyboard()

        case .emoji:
            togglePanel(.emoji)

        case .numeralToggle:
            prefs.useMyanmarDigits.toggle()
            rebuildKeyboard()

        case .ctrl:
            isCtrlActive.toggle()
            refreshModifierHighlights()

        case .alt:
            isAltActive.toggle()
            refreshModifierHighlights()

        case .cmd:
            isCmdActive.toggle()
            refreshModifierHighlights()

        case .arrowLeft:
            textDocumentProxy.adjustTextPosition(byCharacterOffset: -1)
        case .arrowRight:
            textDocumentProxy.adjustTextPosition(byCharacterOffset: 1)
        case .arrowUp:
            handleCursorNavigation("lineUp")
        case .arrowDown:
            handleCursorNavigation("lineDown")
        case .home:
            handleCursorNavigation("paraStart")
        case .end:
            handleCursorNavigation("paraEnd")
        case .dismissOrFloat:
            if prefs.enableFloatingMode {
                prefs.enableFloatingMode = false
                rebuildKeyboard()
            } else {
                dismissKeyboard()
            }
        }
    }

    private func handleCharacterCommit(_ rawChar: String) {
        let ch = rawChar.replacingOccurrences(of: "\u{25CC}", with: "")
        guard !ch.isEmpty else { return }
        if activeLanguage == .romanPali {
            let before = textDocumentProxy.documentContextBeforeInput ?? ""
            let combo = String(before.suffix(1)) + ch
            let velthuis: [String: String] = [
                "aa": "ā", "AA": "Ā", "ii": "ī", "II": "Ī", "uu": "ū", "UU": "Ū",
                "\"n": "ṅ", "~n": "ñ", ".t": "ṭ", ".d": "ḍ", ".n": "ṇ", ".l": "ḷ", ".m": "ṃ", ".h": "ḥ"
            ]
            if let repl = velthuis[combo] {
                textDocumentProxy.deleteBackward()
                insertCommitted(repl, trackUndo: true)
                return
            }
        }

        if activeLanguage.isMyanmarScript && activeLanguage != .myanglish {
            let before = textDocumentProxy.documentContextBeforeInput ?? ""
            let edit = BurmeseComposition.autoOrderTail(before, incoming: ch, mode: prefs.myanmarInputMode)
            if edit.deleteCount > 0 {
                let removed = String(before.suffix(edit.deleteCount))
                for _ in 0..<edit.deleteCount { textDocumentProxy.deleteBackward() }
                textDocumentProxy.insertText(edit.commitText)
                undoRedo.push(.replace(old: removed, new: edit.commitText))
            } else {
                insertCommitted(edit.commitText, trackUndo: true)
            }
        } else {
            insertCommitted(ch, trackUndo: true)
        }
        refreshPredictions()
    }

    private func handleBackspace() {
        let before = textDocumentProxy.documentContextBeforeInput ?? ""
        if let last = before.last {
            undoRedo.push(.delete(String(last)))
        }
        textDocumentProxy.deleteBackward()
        // Remove dangling ZWNJ placeholder left behind if user deleted pre-base ◌ေ/◌ြ
        if let remaining = textDocumentProxy.documentContextBeforeInput, remaining.hasSuffix("\u{200C}") {
            textDocumentProxy.deleteBackward()
        }
        refreshPredictions()
    }

    private func handleForwardDelete() {
        if let after = textDocumentProxy.documentContextAfterInput, !after.isEmpty {
            textDocumentProxy.adjustTextPosition(byCharacterOffset: 1)
            textDocumentProxy.deleteBackward()
            refreshPredictions()
        }
    }

    private func handleDeleteWordBackward() {
        let before = textDocumentProxy.documentContextBeforeInput ?? ""
        guard !before.isEmpty else {
            textDocumentProxy.deleteBackward()
            return
        }
        var idx = before.endIndex
        while idx > before.startIndex && before[before.index(before: idx)].isWhitespace {
            idx = before.index(before: idx)
        }
        while idx > before.startIndex && !before[before.index(before: idx)].isWhitespace {
            idx = before.index(before: idx)
        }
        let slice = String(before[idx...])
        let delCount = slice.isEmpty ? 1 : slice.count
        if !slice.isEmpty { undoRedo.push(.delete(slice)) }
        for _ in 0..<delCount {
            textDocumentProxy.deleteBackward()
        }
        refreshPredictions()
    }

    private func handleSpaceTap() {
        // Complete active Myanglish top candidate if typing ASCII word in Myanglish mode
        if activeLanguage == .myanglish {
            let before = textDocumentProxy.documentContextBeforeInput ?? ""
            let top = engine.predictions(
                beforeCursor: before,
                language: .myanglish,
                permitsPersonal: textDocumentProxy.keyboardType != .emailAddress
            ).first
            if let top, top.badge == "Ph", top.replaceLength > 0 {
                let old = String(before.suffix(top.replaceLength))
                for _ in 0..<top.replaceLength { textDocumentProxy.deleteBackward() }
                textDocumentProxy.insertText(top.commitText)
                undoRedo.push(.replace(old: old, new: top.commitText))
                refreshPredictions()
                return
            }
        }

        // Clean any dangling ZWNJ placeholder on space
        let before = textDocumentProxy.documentContextBeforeInput ?? ""
        if before.hasSuffix("\u{200C}ေ") || before.hasSuffix("\u{200C}ြ") {
            textDocumentProxy.deleteBackward()
        }

        if prefs.autoSpaceAfterPunct, let punct = doubleSpace.separator(for: activeLanguage, at: hostAdapter.context) {
            textDocumentProxy.deleteBackward()
            insertCommitted(punct, trackUndo: true)
            return
        }

        // Teach personal vocabulary cleanly if allowed
        if textDocumentProxy.isSecureTextEntry != true && !prefs.incognitoMode {
            let lastWord = before.split(whereSeparator: \.isWhitespace).last.map(String.init) ?? ""
            if lastWord.count >= 2 { engine.preloadAsync(); prefs.recordLearnedWord(lastWord) }
        }

        insertCommitted(" ", trackUndo: true)
    }

    private func insertCommitted(_ text: String, trackUndo: Bool) {
        textDocumentProxy.insertText(text)
        if trackUndo { undoRedo.push(.insert(text)) }
        refreshPredictions()
    }

    // MARK: - Predictions & Office Toolbar Helpers

    private func refreshPredictions() {
        predictionStack.arrangedSubviews.forEach { $0.removeFromSuperview() }
        let before = textDocumentProxy.documentContextBeforeInput ?? ""
        let permitsPersonal = textDocumentProxy.isSecureTextEntry != true
        let palette = activePalette()

        let list = engine.predictions(beforeCursor: before, language: activeLanguage, permitsPersonal: permitsPersonal)
        if list.isEmpty {
            let hint = UILabel()
            hint.text = prefs.incognitoMode ? "🕵️ Incognito Active · Personal learning paused" : "🐱 Neko iPad · \(activeLanguage.displayName)"
            hint.font = .systemFont(ofSize: 12.5)
            hint.textColor = palette.flickInk
            predictionStack.addArrangedSubview(hint)
            return
        }

        for cand in list {
            let btn = UIButton(type: .system)
            btn.setTitle(cand.display, for: .normal)
            btn.titleLabel?.font = .systemFont(ofSize: 13.5, weight: cand.isFix ? .bold : .medium)
            btn.setTitleColor(cand.isFix ? UIColor.systemGreen : palette.keyInk, for: .normal)
            btn.backgroundColor = cand.isFix ? palette.chipFixFill : palette.chipFill
            btn.layer.cornerRadius = 8
            btn.contentEdgeInsets = UIEdgeInsets(top: 5, left: 11, bottom: 5, right: 11)
            btn.addAction(UIAction { [weak self] _ in
                guard let self else { return }
                self.commitCandidate(cand)
            }, for: .touchUpInside)
            predictionStack.addArrangedSubview(btn)
        }
    }

    private func commitCandidate(_ cand: SuggestionCandidate) {
        let before = textDocumentProxy.documentContextBeforeInput ?? ""
        if cand.replaceLength > 0 {
            let old = String(before.suffix(cand.replaceLength))
            for _ in 0..<cand.replaceLength { textDocumentProxy.deleteBackward() }
            textDocumentProxy.insertText(cand.commitText)
            undoRedo.push(.replace(old: old, new: cand.commitText))
        } else {
            insertCommitted(cand.commitText, trackUndo: true)
        }
        refreshPredictions()
    }

    private func performUndo() {
        _ = undoRedo.undo(in: hostAdapter)
        refreshPredictions()
    }

    private func performRedo() {
        _ = undoRedo.redo(in: hostAdapter)
        refreshPredictions()
    }

    private func performCopy() {
        let sel = textDocumentProxy.selectedText ?? ""
        let text = sel.isEmpty ? extractWordBeforeCursor() : sel
        guard !text.isEmpty else { return }
        UIPasteboard.general.string = text
        prefs.recordClipboard(text)
    }

    private func performCut() {
        let sel = textDocumentProxy.selectedText ?? ""
        if !sel.isEmpty {
            UIPasteboard.general.string = sel
            prefs.recordClipboard(sel)
            textDocumentProxy.deleteBackward()
            undoRedo.push(.delete(sel))
        } else {
            let w = extractWordBeforeCursor()
            guard !w.isEmpty else { return }
            UIPasteboard.general.string = w
            prefs.recordClipboard(w)
            for _ in w { textDocumentProxy.deleteBackward() }
            undoRedo.push(.delete(w))
        }
        refreshPredictions()
    }

    private func performPaste() {
        if let str = UIPasteboard.general.string, !str.isEmpty {
            prefs.recordClipboard(str)
            insertCommitted(str, trackUndo: true)
        } else if let first = prefs.clipboardHistory.first {
            insertCommitted(first, trackUndo: true)
        }
    }

    private func applyRichFormat(_ style: OfficeRichStyle) {
        let sel = textDocumentProxy.selectedText ?? ""
        let target = sel.isEmpty ? extractWordBeforeCursor() : sel
        guard !target.isEmpty else { return }
        let formatted = engine.formatText(target, style: style, mode: prefs.richFormatStyle)
        if sel.isEmpty {
            for _ in target { textDocumentProxy.deleteBackward() }
        } else {
            textDocumentProxy.deleteBackward()
        }
        textDocumentProxy.insertText(formatted)
        undoRedo.push(.replace(old: target, new: formatted))
        refreshPredictions()
    }

    private func handleCursorNavigation(_ action: String) {
        let before = textDocumentProxy.documentContextBeforeInput ?? ""
        let after = textDocumentProxy.documentContextAfterInput ?? ""
        switch action {
        case "wordPrev":
            var idx = before.endIndex
            while idx > before.startIndex && before[before.index(before: idx)].isWhitespace {
                idx = before.index(before: idx)
            }
            while idx > before.startIndex && !before[before.index(before: idx)].isWhitespace {
                idx = before.index(before: idx)
            }
            let dist = String(before[idx...]).utf16.count
            if dist > 0 { textDocumentProxy.adjustTextPosition(byCharacterOffset: -dist) }
        case "wordNext":
            var idx = after.startIndex
            while idx < after.endIndex && after[idx].isWhitespace {
                idx = after.index(after: idx)
            }
            while idx < after.endIndex && !after[idx].isWhitespace {
                idx = after.index(after: idx)
            }
            let dist = String(after[..<idx]).utf16.count
            if dist > 0 { textDocumentProxy.adjustTextPosition(byCharacterOffset: dist) }
        case "lineUp":
            let prevNewline = before.lastIndex(of: "\n").map { before.distance(from: $0, to: before.endIndex) } ?? min(40, before.utf16.count)
            if prevNewline > 0 { textDocumentProxy.adjustTextPosition(byCharacterOffset: -max(1, prevNewline)) }
        case "lineDown":
            let nextNewline = after.firstIndex(of: "\n").map { after.distance(from: after.startIndex, to: $0) } ?? min(40, after.utf16.count)
            if nextNewline > 0 { textDocumentProxy.adjustTextPosition(byCharacterOffset: max(1, nextNewline)) }
        case "paraStart":
            let startOffset = before.lastIndex(of: "\n").map { String(before[before.index(after: $0)...]).utf16.count } ?? before.utf16.count
            if startOffset > 0 { textDocumentProxy.adjustTextPosition(byCharacterOffset: -startOffset) }
        case "paraEnd":
            let endOffset = after.firstIndex(of: "\n").map { String(after[..<$0]).utf16.count } ?? after.utf16.count
            if endOffset > 0 { textDocumentProxy.adjustTextPosition(byCharacterOffset: endOffset) }
        case "selectWord":
            // Moves to word boundary for quick editing
            handleCursorNavigation("wordPrev")
        default: break
        }
    }

    private func extractWordBeforeCursor() -> String {
        let before = textDocumentProxy.documentContextBeforeInput ?? ""
        return before.split(whereSeparator: \.isWhitespace).last.map(String.init) ?? ""
    }

    private func cycleLanguage() {
        let next = prefs.nextLanguage(from: activeLanguage)
        switchLanguage(to: next)
    }

    private func switchLanguage(to mode: NekoLanguageMode) {
        activeLanguage = mode
        prefs.activeLanguage = mode
        activeLayer = .letters
        isShifted = false
        isLayerLocked = false
        rebuildKeyboard()
    }

    private func togglePanel(_ panel: NekoActivePanel) {
        activePanel = (activePanel == panel) ? .none : panel
        rebuildKeyboard()
    }

    private func refreshKeyLabels() {
        for btn in allKeyButtons {
            btn.isShifted = isShifted || isLayerLocked
        }
    }

    private func refreshModifierHighlights() {
        for btn in allKeyButtons {
            switch btn.spec.kind {
            case .shift: btn.isActiveToggle = isShifted
            case .layerLock: btn.isActiveToggle = isLayerLocked
            case .ctrl: btn.isActiveToggle = isCtrlActive
            case .alt: btn.isActiveToggle = isAltActive
            case .cmd: btn.isActiveToggle = isCmdActive
            default: break
            }
        }
    }

    private func triggerClickFeedback() {
        if prefs.keyClickSound {
            UIDevice.current.playInputClick()
        }
        if prefs.hapticFeedback {
            let gen = UIImpactFeedbackGenerator(style: .light)
            gen.impactOccurred(intensity: 0.55)
        }
    }

    // MARK: - Key Preview Callout & Long-Press Alt Strip

    private func showPreviewBubble(over key: NekoKeyButton, text: String?, palette: NekoPalette) {
        previewBubble?.removeFromSuperview()
        previewBubble = nil
        guard let text, !text.isEmpty, let keyFrame = key.superview?.convert(key.frame, to: board) else { return }

        let lbl = UILabel()
        lbl.text = text
        lbl.textAlignment = .center
        lbl.font = .systemFont(ofSize: 24, weight: .bold)
        lbl.textColor = palette.accentInk
        lbl.backgroundColor = palette.accentFill
        lbl.layer.cornerRadius = 10
        lbl.layer.masksToBounds = true
        let w: CGFloat = max(46, CGFloat(text.count) * 16 + 24)
        let h: CGFloat = 42
        let x = max(6, min(board.bounds.width - w - 6, keyFrame.midX - w / 2))
        let y = max(2, keyFrame.minY - h - 6)
        lbl.frame = CGRect(x: x, y: y, width: w, height: h)
        board.addSubview(lbl)
        previewBubble = lbl
    }

    private func toggleAltStrip(over key: NekoKeyButton, choices: [String], visible: Bool, palette: NekoPalette) {
        altStripContainer?.removeFromSuperview()
        altStripContainer = nil
        altStripButtons.removeAll()
        previewBubble?.removeFromSuperview()
        previewBubble = nil

        guard visible, !choices.isEmpty, let keyFrame = key.superview?.convert(key.frame, to: board) else { return }

        let stack = UIStackView()
        stack.axis = .horizontal
        stack.spacing = 4
        stack.backgroundColor = palette.background.withAlphaComponent(0.98)
        stack.layer.cornerRadius = 10
        stack.layer.borderWidth = 1
        stack.layer.borderColor = palette.accentFill.cgColor
        stack.isLayoutMarginsRelativeArrangement = true
        stack.layoutMargins = UIEdgeInsets(top: 4, left: 6, bottom: 4, right: 6)

        for (i, ch) in choices.prefix(8).enumerated() {
            let b = UIButton(type: .system)
            b.setTitle(ch, for: .normal)
            b.titleLabel?.font = .systemFont(ofSize: 18, weight: .semibold)
            b.setTitleColor(i == 0 ? palette.accentInk : palette.keyInk, for: .normal)
            b.backgroundColor = i == 0 ? palette.accentFill : palette.keyFill
            b.layer.cornerRadius = 7
            b.widthAnchor.constraint(greaterThanOrEqualToConstant: 36).isActive = true
            b.heightAnchor.constraint(equalToConstant: 38).isActive = true
            stack.addArrangedSubview(b)
            altStripButtons.append(b)
        }

        let totalW = CGFloat(min(choices.count, 8)) * 40 + 16
        let h: CGFloat = 46
        let x = max(6, min(board.bounds.width - totalW - 6, keyFrame.midX - totalW / 2))
        let y = max(2, keyFrame.minY - h - 6)
        stack.frame = CGRect(x: x, y: y, width: totalW, height: h)
        board.addSubview(stack)
        altStripContainer = stack
    }

    private func highlightedAltChoice(at windowPoint: CGPoint?) -> String? {
        guard let windowPoint, let strip = altStripContainer else {
            return altStripButtons.first?.currentTitle
        }
        let local = strip.convert(windowPoint, from: nil)
        var picked: String? = altStripButtons.first?.currentTitle
        for b in altStripButtons {
            let active = abs(local.x - b.frame.midX) <= b.frame.width / 2 + 2
            b.backgroundColor = active ? activePalette().accentFill : activePalette().keyFill
            b.setTitleColor(active ? activePalette().accentInk : activePalette().keyInk, for: .normal)
            if active { picked = b.currentTitle }
        }
        return picked
    }
}
