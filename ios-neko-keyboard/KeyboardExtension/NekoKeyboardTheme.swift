import UIKit

struct NekoPalette {
    let background: UIColor
    let keyFill: UIColor
    let keyHighlightFill: UIColor
    let functionFill: UIColor
    let accentFill: UIColor
    let keyInk: UIColor
    let flickInk: UIColor
    let accentInk: UIColor
    let toolbarInk: UIColor
    let chipFill: UIColor
    let chipFixFill: UIColor
    let border: UIColor
    let blurStyle: UIBlurEffect.Style?

    static func resolve(preset: NekoThemePreset, interfaceStyle: UIUserInterfaceStyle) -> NekoPalette {
        let isDark = interfaceStyle == .dark
        switch preset {
        case .adaptiveDark:
            return NekoPalette(
                background: UIColor(red: 0.11, green: 0.11, blue: 0.14, alpha: 0.96),
                keyFill: UIColor(red: 0.25, green: 0.26, blue: 0.30, alpha: 1.0),
                keyHighlightFill: UIColor(red: 0.36, green: 0.37, blue: 0.44, alpha: 1.0),
                functionFill: UIColor(red: 0.18, green: 0.19, blue: 0.23, alpha: 1.0),
                accentFill: UIColor(red: 0.39, green: 0.40, blue: 0.95, alpha: 1.0),
                keyInk: .white,
                flickInk: UIColor(white: 0.78, alpha: 0.85),
                accentInk: .white,
                toolbarInk: UIColor(red: 0.88, green: 0.85, blue: 0.98, alpha: 1.0),
                chipFill: UIColor(red: 0.20, green: 0.21, blue: 0.26, alpha: 1.0),
                chipFixFill: UIColor(red: 0.12, green: 0.36, blue: 0.28, alpha: 1.0),
                border: UIColor(white: 1.0, alpha: 0.10),
                blurStyle: .systemMaterialDark
            )
        case .liquidGlass:
            return NekoPalette(
                background: isDark ? UIColor(white: 0.08, alpha: 0.55) : UIColor(white: 0.94, alpha: 0.60),
                keyFill: isDark ? UIColor(white: 1.0, alpha: 0.18) : UIColor(white: 1.0, alpha: 0.78),
                keyHighlightFill: UIColor(red: 0.39, green: 0.40, blue: 0.95, alpha: 0.36),
                functionFill: isDark ? UIColor(white: 1.0, alpha: 0.11) : UIColor(red: 0.84, green: 0.87, blue: 0.93, alpha: 0.72),
                accentFill: UIColor(red: 0.35, green: 0.38, blue: 0.96, alpha: 0.92),
                keyInk: isDark ? .white : UIColor(red: 0.07, green: 0.09, blue: 0.16, alpha: 1.0),
                flickInk: isDark ? UIColor(white: 0.82, alpha: 0.8) : UIColor(red: 0.34, green: 0.38, blue: 0.48, alpha: 0.9),
                accentInk: .white,
                toolbarInk: isDark ? .white : UIColor(red: 0.12, green: 0.15, blue: 0.26, alpha: 1.0),
                chipFill: isDark ? UIColor(white: 1.0, alpha: 0.14) : UIColor(white: 1.0, alpha: 0.65),
                chipFixFill: UIColor(red: 0.06, green: 0.62, blue: 0.45, alpha: 0.28),
                border: UIColor(white: 1.0, alpha: isDark ? 0.20 : 0.65),
                blurStyle: isDark ? .systemUltraThinMaterialDark : .systemUltraThinMaterialLight
            )
        case .crystalWater:
            return NekoPalette(
                background: UIColor(red: 0.06, green: 0.18, blue: 0.28, alpha: 0.88),
                keyFill: UIColor(red: 0.12, green: 0.30, blue: 0.44, alpha: 0.78),
                keyHighlightFill: UIColor(red: 0.05, green: 0.56, blue: 0.78, alpha: 0.85),
                functionFill: UIColor(red: 0.09, green: 0.23, blue: 0.35, alpha: 0.86),
                accentFill: UIColor(red: 0.02, green: 0.68, blue: 0.84, alpha: 1.0),
                keyInk: .white,
                flickInk: UIColor(red: 0.70, green: 0.92, blue: 1.0, alpha: 0.85),
                accentInk: .white,
                toolbarInk: UIColor(red: 0.82, green: 0.96, blue: 1.0, alpha: 1.0),
                chipFill: UIColor(red: 0.10, green: 0.26, blue: 0.38, alpha: 0.9),
                chipFixFill: UIColor(red: 0.06, green: 0.52, blue: 0.48, alpha: 0.9),
                border: UIColor(red: 0.45, green: 0.85, blue: 1.0, alpha: 0.25),
                blurStyle: .systemMaterialDark
            )
        case .sakuraPink:
            return NekoPalette(
                background: UIColor(red: 0.98, green: 0.91, blue: 0.94, alpha: 0.92),
                keyFill: UIColor(white: 1.0, alpha: 0.88),
                keyHighlightFill: UIColor(red: 0.96, green: 0.74, blue: 0.84, alpha: 1.0),
                functionFill: UIColor(red: 0.93, green: 0.80, blue: 0.86, alpha: 0.92),
                accentFill: UIColor(red: 0.90, green: 0.28, blue: 0.54, alpha: 1.0),
                keyInk: UIColor(red: 0.24, green: 0.08, blue: 0.16, alpha: 1.0),
                flickInk: UIColor(red: 0.58, green: 0.28, blue: 0.42, alpha: 0.88),
                accentInk: .white,
                toolbarInk: UIColor(red: 0.38, green: 0.10, blue: 0.24, alpha: 1.0),
                chipFill: UIColor(white: 1.0, alpha: 0.78),
                chipFixFill: UIColor(red: 0.82, green: 0.97, blue: 0.90, alpha: 1.0),
                border: UIColor(red: 0.94, green: 0.62, blue: 0.76, alpha: 0.45),
                blurStyle: .systemThinMaterialLight
            )
        case .forestMoss:
            return NekoPalette(
                background: UIColor(red: 0.09, green: 0.16, blue: 0.13, alpha: 0.94),
                keyFill: UIColor(red: 0.15, green: 0.26, blue: 0.21, alpha: 0.92),
                keyHighlightFill: UIColor(red: 0.14, green: 0.45, blue: 0.34, alpha: 1.0),
                functionFill: UIColor(red: 0.11, green: 0.20, blue: 0.16, alpha: 0.95),
                accentFill: UIColor(red: 0.06, green: 0.68, blue: 0.46, alpha: 1.0),
                keyInk: UIColor(red: 0.93, green: 0.98, blue: 0.95, alpha: 1.0),
                flickInk: UIColor(red: 0.65, green: 0.88, blue: 0.76, alpha: 0.85),
                accentInk: .white,
                toolbarInk: UIColor(red: 0.82, green: 0.96, blue: 0.88, alpha: 1.0),
                chipFill: UIColor(red: 0.14, green: 0.23, blue: 0.19, alpha: 0.95),
                chipFixFill: UIColor(red: 0.08, green: 0.46, blue: 0.32, alpha: 0.95),
                border: UIColor(red: 0.38, green: 0.82, blue: 0.60, alpha: 0.22),
                blurStyle: .systemMaterialDark
            )
        case .appleLight:
            return NekoPalette(
                background: UIColor(red: 0.83, green: 0.85, blue: 0.88, alpha: 0.95),
                keyFill: .white,
                keyHighlightFill: UIColor(red: 0.88, green: 0.91, blue: 0.97, alpha: 1.0),
                functionFill: UIColor(red: 0.69, green: 0.72, blue: 0.77, alpha: 1.0),
                accentFill: UIColor(red: 0.0, green: 0.48, blue: 1.0, alpha: 1.0),
                keyInk: UIColor(red: 0.06, green: 0.08, blue: 0.12, alpha: 1.0),
                flickInk: UIColor(red: 0.40, green: 0.45, blue: 0.54, alpha: 0.9),
                accentInk: .white,
                toolbarInk: UIColor(red: 0.12, green: 0.15, blue: 0.22, alpha: 1.0),
                chipFill: UIColor(white: 1.0, alpha: 0.86),
                chipFixFill: UIColor(red: 0.84, green: 0.97, blue: 0.90, alpha: 1.0),
                border: UIColor(white: 0.0, alpha: 0.08),
                blurStyle: .systemMaterialLight
            )
        }
    }
}
