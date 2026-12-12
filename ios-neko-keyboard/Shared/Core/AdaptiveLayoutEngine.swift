import CoreGraphics
import Foundation

/// Breakpoint classifications for the Neko iPad Adaptive Layout Engine.
enum AdaptiveBreakpoint: String {
    case phoneCompact      // < 480 pt (Phone / Floating 320pt / 1/3 Slide Over)
    case expandedCompact   // 480...767 pt (Split View Narrow / Small Tablet Portrait)
    case tabletStandard    // 768...1023 pt (iPad Portrait)
    case tabletExtended    // 1024...1279 pt (iPad Landscape 10.9"/11")
    case desktopStyle      // >= 1280 pt (iPad Pro 12.9"/13" Landscape)
    case compactAssistant  // Hardware Keyboard active OR user-toggled Compact Assistant Bar

    var label: String {
        switch self {
        case .phoneCompact: return "Phone / Floating Compact"
        case .expandedCompact: return "Expanded Compact"
        case .tabletStandard: return "iPad Tablet Standard"
        case .tabletExtended: return "iPad Tablet Extended"
        case .desktopStyle: return "Desktop Hybrid"
        case .compactAssistant: return "Compact Assistant"
        }
    }

    var isTabletDesktopClass: Bool {
        self == .tabletStandard || self == .tabletExtended || self == .desktopStyle
    }

    var showsSideModifiersAndArrows: Bool {
        self == .tabletStandard || self == .tabletExtended || self == .desktopStyle || self == .expandedCompact
    }

    var showsFullDesktopExtras: Bool {
        self == .tabletExtended || self == .desktopStyle
    }
}

struct AdaptiveMetrics {
    let breakpoint: AdaptiveBreakpoint
    let effectiveWidth: CGFloat
    let toolbarHeight: CGFloat
    let predictionBarHeight: CGFloat
    let numberRowHeight: CGFloat
    let keyRowHeight: CGFloat
    let bottomRowHeight: CGFloat
    let rowSpacing: CGFloat
    let colSpacing: CGFloat
    let horizontalInset: CGFloat
    let verticalInset: CGFloat
    let keyCornerRadius: CGFloat
    let primaryFontSize: CGFloat
    let flickFontSize: CGFloat
    let functionFontSize: CGFloat

    var totalHeight: CGFloat {
        if breakpoint == .compactAssistant {
            return toolbarHeight + predictionBarHeight + 10
        }
        return totalKeyboardHeight(letterRows: 3, hasNumberRow: true)
    }

    func totalKeyboardHeight(letterRows: Int, hasNumberRow: Bool, hasSubpanel: Bool = false, subpanelHeight: CGFloat = 0) -> CGFloat {
        if breakpoint == .compactAssistant {
            let base = toolbarHeight + predictionBarHeight + verticalInset * 2
            return hasSubpanel ? base + subpanelHeight : base
        }
        if hasSubpanel {
            let keysTotal = CGFloat(letterRows) * keyRowHeight + bottomRowHeight
                + (hasNumberRow ? numberRowHeight + rowSpacing : 0)
                + CGFloat(max(0, letterRows)) * rowSpacing
            return toolbarHeight + predictionBarHeight + verticalInset * 2 + max(keysTotal, subpanelHeight)
        }
        var sum = toolbarHeight + predictionBarHeight + verticalInset * 2
        if hasNumberRow {
            sum += numberRowHeight + rowSpacing
        }
        sum += CGFloat(letterRows) * (keyRowHeight + rowSpacing)
        sum += bottomRowHeight
        return sum
    }

    static func resolve(
        containerWidth: CGFloat,
        isPad: Bool,
        isLandscape: Bool,
        hardwareKeyboardAttached: Bool,
        floatingMode: Bool,
        compactAssistantForced: Bool,
        extraMyanmarRow: Bool
    ) -> AdaptiveMetrics {
        let effectiveWidth = floatingMode ? min(containerWidth, 390) : containerWidth
        let bp: AdaptiveBreakpoint

        if hardwareKeyboardAttached || compactAssistantForced {
            bp = .compactAssistant
        } else if floatingMode || effectiveWidth < 480 {
            bp = .phoneCompact
        } else if effectiveWidth < 768 {
            bp = .expandedCompact
        } else if effectiveWidth < 1024 {
            bp = isPad && isLandscape ? .tabletExtended : .tabletStandard
        } else if effectiveWidth < 1280 {
            bp = .tabletExtended
        } else {
            bp = .desktopStyle
        }

        let rowTrim: CGFloat = extraMyanmarRow ? 2.5 : 0
        switch bp {
        case .compactAssistant:
            return AdaptiveMetrics(
                breakpoint: bp, effectiveWidth: effectiveWidth,
                toolbarHeight: 36, predictionBarHeight: 36,
                numberRowHeight: 0, keyRowHeight: 0, bottomRowHeight: 0,
                rowSpacing: 4, colSpacing: 4,
                horizontalInset: 8, verticalInset: 6,
                keyCornerRadius: 7, primaryFontSize: 15, flickFontSize: 9, functionFontSize: 12
            )
        case .phoneCompact:
            return AdaptiveMetrics(
                breakpoint: bp, effectiveWidth: effectiveWidth,
                toolbarHeight: 34, predictionBarHeight: 32,
                numberRowHeight: 34, keyRowHeight: max(39, 45 - rowTrim), bottomRowHeight: 42,
                rowSpacing: 5, colSpacing: 4,
                horizontalInset: 4, verticalInset: 5,
                keyCornerRadius: 6, primaryFontSize: 18, flickFontSize: 9.5, functionFontSize: 12
            )
        case .expandedCompact:
            return AdaptiveMetrics(
                breakpoint: bp, effectiveWidth: effectiveWidth,
                toolbarHeight: 34, predictionBarHeight: 32,
                numberRowHeight: 38, keyRowHeight: max(42, 47 - rowTrim), bottomRowHeight: 44,
                rowSpacing: 5, colSpacing: 5,
                horizontalInset: 6, verticalInset: 5,
                keyCornerRadius: 7, primaryFontSize: 19, flickFontSize: 10, functionFontSize: 12.5
            )
        case .tabletStandard:
            return AdaptiveMetrics(
                breakpoint: bp, effectiveWidth: effectiveWidth,
                toolbarHeight: 36, predictionBarHeight: 32,
                numberRowHeight: 42, keyRowHeight: max(44, 48 - rowTrim), bottomRowHeight: 46,
                rowSpacing: 5, colSpacing: 5,
                horizontalInset: 10, verticalInset: 6,
                keyCornerRadius: 8, primaryFontSize: 20, flickFontSize: 10.5, functionFontSize: 13
            )
        case .tabletExtended:
            return AdaptiveMetrics(
                breakpoint: bp, effectiveWidth: effectiveWidth,
                toolbarHeight: 38, predictionBarHeight: 34,
                numberRowHeight: 45, keyRowHeight: max(47, 51 - rowTrim), bottomRowHeight: 48,
                rowSpacing: 6, colSpacing: 6,
                horizontalInset: 12, verticalInset: 7,
                keyCornerRadius: 9, primaryFontSize: 21, flickFontSize: 11, functionFontSize: 13.5
            )
        case .desktopStyle:
            return AdaptiveMetrics(
                breakpoint: bp, effectiveWidth: effectiveWidth,
                toolbarHeight: 38, predictionBarHeight: 34,
                numberRowHeight: 46, keyRowHeight: max(48, 52 - rowTrim), bottomRowHeight: 50,
                rowSpacing: 6, colSpacing: 6,
                horizontalInset: 16, verticalInset: 8,
                keyCornerRadius: 9, primaryFontSize: 22, flickFontSize: 11.5, functionFontSize: 14
            )
        }
    }
}
