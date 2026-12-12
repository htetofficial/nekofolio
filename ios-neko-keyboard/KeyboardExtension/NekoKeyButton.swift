import UIKit

/// Adapted nearest-key gap hit-testing container from eimg/mboard (MIT).
final class NekoTypingKeyArea: UIStackView {
    var keys: [NekoKeyButton] = []

    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        guard let hit = super.hitTest(point, with: event) else { return nil }
        if hit is UIControl {
            guard let key = hit as? NekoKeyButton, !key.bounds.contains(key.convert(point, from: self)) else { return hit }
        }
        guard let first = keys.first, first.convert(point, from: self).y >= 0 else { return hit }

        var nearest: NekoKeyButton?
        var bestDist = CGFloat.infinity
        for key in keys {
            let local = key.convert(point, from: self)
            guard key.point(inside: local, with: event) else { continue }
            let dx = max(-local.x, local.x - key.bounds.width, 0)
            let dy = max(-local.y, local.y - key.bounds.height, 0)
            let dist = dx * dx + dy * dy
            if dist < bestDist {
                nearest = key
                bestDist = dist
            }
        }
        return nearest ?? hit
    }
}

enum NekoKeyPressOutput {
    case tap(NekoKeySpec)
    case flickUp(String)
    case flickDown(String)
    case altChoice(String)
    case spaceGlide(Int)
    case deleteRepeatTick(forward: Bool)
    case deleteWordSwipe
    case langLongPress
}

/// Interactive iPad Keycap supporting Key Flicks (swipe up/down), Long-Press Alt Strip,
/// Hold-to-Repeat Delete, Swipe-Left Word Delete, and Spacebar Cursor Glide.
final class NekoKeyButton: UIControl {
    let spec: NekoKeySpec
    private let primaryLabel = UILabel()
    private let flickLabel = UILabel()
    private var flickOverlayLabel: UILabel?
    private var altPopupView: UIStackView?
    private var altButtons: [UIButton] = []

    private var touchStartPoint: CGPoint?
    private var spaceDrag: SpacebarCursorDrag?
    private var isLongPressingAlts = false
    private var activeFlickOutput: (text: String, isUp: Bool)?
    private var longPressWork: DispatchWorkItem?
    private var repeatTimer: Timer?
    private var didConsumeHoldOrSwipe = false

    var palette: NekoPalette = NekoPalette.resolve(preset: .adaptiveDark, interfaceStyle: .dark) {
        didSet { applyAppearance() }
    }
    var isShifted = false { didSet { refreshLabels() } }
    var isActiveToggle = false { didSet { applyAppearance() } }
    var enableFlicks = true { didSet { flickLabel.isHidden = !enableFlicks || flickText == nil } }
    var cornerRadius: CGFloat = 8 {
        didSet { layer.cornerRadius = cornerRadius }
    }

    var onOutput: ((NekoKeyPressOutput) -> Void)?
    var onSpaceBegin: (() -> UUID?)?
    var onVisualPreview: ((NekoKeyButton, String?) -> Void)?
    var onAltPopup: ((NekoKeyButton, [String], CGPoint?) -> String?)?
    var onTriggerAltHighlight: ((NekoKeyButton, [String], Bool) -> Void)?

    private var flickText: String? {
        spec.flickUp ?? spec.flickDown
    }

    init(spec: NekoKeySpec, metrics: AdaptiveMetrics) {
        self.spec = spec
        super.init(frame: .zero)
        isExclusiveTouch = false

        layer.cornerRadius = metrics.keyCornerRadius
        layer.borderWidth = 0.6
        layer.shadowColor = UIColor.black.cgColor
        layer.shadowOffset = CGSize(width: 0, height: 1)
        layer.shadowRadius = 0.5
        layer.shadowOpacity = 0.24

        primaryLabel.textAlignment = .center
        primaryLabel.adjustsFontSizeToFitWidth = true
        primaryLabel.minimumScaleFactor = 0.62
        primaryLabel.numberOfLines = 1
        primaryLabel.font = UIFont.systemFont(
            ofSize: spec.isFunctionKey ? metrics.functionFontSize : metrics.primaryFontSize,
            weight: spec.kind == .aboveShiftLang || spec.kind == .fnLang ? .semibold : .regular
        )
        primaryLabel.translatesAutoresizingMaskIntoConstraints = false
        addSubview(primaryLabel)

        flickLabel.textAlignment = .right
        flickLabel.font = UIFont.systemFont(ofSize: metrics.flickFontSize, weight: .medium)
        flickLabel.translatesAutoresizingMaskIntoConstraints = false
        addSubview(flickLabel)

        NSLayoutConstraint.activate([
            primaryLabel.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 3),
            primaryLabel.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -3),
            primaryLabel.centerYAnchor.constraint(equalTo: centerYAnchor, constant: flickText == nil ? 0 : 2),

            flickLabel.topAnchor.constraint(equalTo: topAnchor, constant: 2.5),
            flickLabel.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -4),
        ])

        refreshLabels()
        applyAppearance()
    }

    required init?(coder: NSCoder) { fatalError() }

    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
        bounds.insetBy(dx: -3, dy: -3).contains(point)
    }

    func refreshLabels() {
        let txt = (spec.kind == .character && isShifted) ? spec.shifted : spec.primary
        primaryLabel.text = txt
        if enableFlicks, let f = flickText, !f.isEmpty {
            flickLabel.text = f
            flickLabel.isHidden = false
        } else {
            flickLabel.isHidden = true
        }
    }

    func applyAppearance() {
        if spec.isAccentKey || isActiveToggle {
            backgroundColor = palette.accentFill
            primaryLabel.textColor = palette.accentInk
            flickLabel.textColor = palette.accentInk.withAlphaComponent(0.75)
        } else if isHighlighted {
            backgroundColor = palette.keyHighlightFill
            primaryLabel.textColor = palette.keyInk
            flickLabel.textColor = palette.flickInk
        } else if spec.isFunctionKey {
            backgroundColor = palette.functionFill
            primaryLabel.textColor = palette.keyInk
            flickLabel.textColor = palette.flickInk
        } else {
            backgroundColor = palette.keyFill
            primaryLabel.textColor = palette.keyInk
            flickLabel.textColor = palette.flickInk
        }
        layer.borderColor = palette.border.cgColor
    }

    override var isHighlighted: Bool {
        didSet { applyAppearance() }
    }

    // MARK: - Touch + Key Flick + Long Press Handling

    override func beginTracking(_ touch: UITouch, with event: UIEvent?) -> Bool {
        let pt = touch.location(in: self)
        touchStartPoint = pt
        activeFlickOutput = nil
        isLongPressingAlts = false
        didConsumeHoldOrSwipe = false
        stopRepeatTimer()
        isHighlighted = true

        if spec.kind == .backspace || spec.kind == .deleteForward {
            let isForward = (spec.kind == .deleteForward)
            let work = DispatchWorkItem { [weak self] in
                guard let self, self.isHighlighted, !self.didConsumeHoldOrSwipe else { return }
                self.didConsumeHoldOrSwipe = true
                self.onOutput?(.deleteRepeatTick(forward: isForward))
                self.startRepeatTimer(forward: isForward)
            }
            longPressWork = work
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.34, execute: work)
        } else if spec.kind == .fnLang || spec.kind == .aboveShiftLang {
            let work = DispatchWorkItem { [weak self] in
                guard let self, self.isHighlighted else { return }
                self.didConsumeHoldOrSwipe = true
                self.onOutput?(.langLongPress)
            }
            longPressWork = work
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.55, execute: work)
        } else if spec.kind == .space, let docId = onSpaceBegin?() {
            spaceDrag = SpacebarCursorDrag(document: docId, point: touch.location(in: superview))
        } else if spec.kind == .character && (!spec.alts.isEmpty || spec.flickUp != nil) {
            let work = DispatchWorkItem { [weak self] in
                guard let self else { return }
                let choices = self.buildLongPressChoices()
                guard !choices.isEmpty else { return }
                self.isLongPressingAlts = true
                self.onTriggerAltHighlight?(self, choices, true)
            }
            longPressWork = work
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.36, execute: work)
        }

        if spec.kind == .character {
            let previewChar = isShifted ? spec.shifted : spec.primary
            onVisualPreview?(self, previewChar)
        }
        return true
    }

    override func continueTracking(_ touch: UITouch, with event: UIEvent?) -> Bool {
        if spec.kind == .backspace, let start = touchStartPoint, !didConsumeHoldOrSwipe {
            let dx = touch.location(in: self).x - start.x
            if dx <= -30 {
                longPressWork?.cancel()
                stopRepeatTimer()
                didConsumeHoldOrSwipe = true
                onOutput?(.deleteWordSwipe)
                return true
            }
        }

        if spec.kind == .space, var drag = spaceDrag {
            let steps = drag.steps(to: touch.location(in: superview))
            spaceDrag = drag
            if steps != 0 {
                longPressWork?.cancel()
                onOutput?(.spaceGlide(steps))
            }
            return true
        }

        if isLongPressingAlts {
            let choices = buildLongPressChoices()
            _ = onAltPopup?(self, choices, touch.location(in: window))
            return true
        }

        guard enableFlicks, spec.kind == .character, let start = touchStartPoint else {
            return true
        }
        let now = touch.location(in: self)
        let dy = now.y - start.y
        if dy <= -16 {
            let candidate = spec.flickUp ?? spec.shifted
            let candidateOut = (candidate == spec.shifted && !spec.shiftedOutput.isEmpty) ? spec.shiftedOutput : candidate.replacingOccurrences(of: "\u{25CC}", with: "")
            if !candidateOut.isEmpty {
                longPressWork?.cancel()
                activeFlickOutput = (candidateOut, true)
                onVisualPreview?(self, "↑ \(candidate)")
            }
        } else if dy >= 16, let down = spec.flickDown, !down.isEmpty {
            longPressWork?.cancel()
            activeFlickOutput = (down.replacingOccurrences(of: "\u{25CC}", with: ""), false)
            onVisualPreview?(self, "↓ \(down)")
        } else if abs(dy) < 10 {
            activeFlickOutput = nil
            onVisualPreview?(self, isShifted ? spec.shifted : spec.primary)
        }
        return true
    }

    override func endTracking(_ touch: UITouch?, with event: UIEvent?) {
        longPressWork?.cancel()
        longPressWork = nil
        stopRepeatTimer()
        isHighlighted = false
        onVisualPreview?(self, nil)

        if didConsumeHoldOrSwipe {
            didConsumeHoldOrSwipe = false
            return
        }

        if isLongPressingAlts {
            isLongPressingAlts = false
            let choices = buildLongPressChoices()
            let picked = onAltPopup?(self, choices, touch?.location(in: window))
            onTriggerAltHighlight?(self, choices, false)
            if let picked {
                onOutput?(.altChoice(picked.replacingOccurrences(of: "\u{25CC}", with: "")))
            }
            return
        }

        if spec.kind == .space {
            let hadMovement = spaceDrag != nil && (touch.map { abs($0.location(in: self).x - (touchStartPoint?.x ?? 0)) > 16 } ?? false)
            spaceDrag = nil
            if hadMovement { return }
        }

        if let flick = activeFlickOutput {
            activeFlickOutput = nil
            onOutput?(flick.isUp ? .flickUp(flick.text) : .flickDown(flick.text))
            return
        }

        onOutput?(.tap(spec))
    }

    override func cancelTracking(with event: UIEvent?) {
        longPressWork?.cancel()
        longPressWork = nil
        stopRepeatTimer()
        isHighlighted = false
        isLongPressingAlts = false
        didConsumeHoldOrSwipe = false
        activeFlickOutput = nil
        spaceDrag = nil
        onVisualPreview?(self, nil)
        onTriggerAltHighlight?(self, [], false)
    }

    private func startRepeatTimer(forward: Bool) {
        stopRepeatTimer()
        var ticks = 0
        repeatTimer = Timer.scheduledTimer(withTimeInterval: 0.068, repeats: true) { [weak self] _ in
            ticks += 1
            let shouldWordDelete = (ticks > 18 && ticks % 2 == 0)
            Task { @MainActor [weak self] in
                guard let self else { return }
                guard self.isHighlighted else {
                    self.stopRepeatTimer()
                    return
                }
                if shouldWordDelete {
                    self.onOutput?(.deleteWordSwipe)
                } else {
                    self.onOutput?(.deleteRepeatTick(forward: forward))
                }
            }
        }
    }

    private func stopRepeatTimer() {
        repeatTimer?.invalidate()
        repeatTimer = nil
    }

    private func buildLongPressChoices() -> [String] {
        var list: [String] = []
        if !spec.alts.isEmpty {
            list.append(contentsOf: spec.alts)
        }
        if let u = spec.flickUp, !list.contains(u) { list.insert(u, at: 0) }
        if let d = spec.flickDown, !list.contains(d) { list.append(d) }
        return list
    }
}
