package com.nekofolio.keyboard.engine

import android.text.InputType
import android.view.inputmethod.EditorInfo

enum class PopularAppKind(val badge: String, val titleMy: String) {
    FACEBOOK("📘 Facebook", "Facebook ပို့စ် & Comment"),
    MESSENGER("💬 Messenger", "Messenger ချက်တင်"),
    YOUTUBE("▶️ YouTube", "YouTube ရှာဖွေရန် & Comment"),
    TELEGRAM("✈️ Telegram", "Telegram Formatting & Bots"),
    CHROME("🌐 Chrome", "Browser URL & Web Search"),
    TIKTOK("🎵 TikTok", "TikTok Caption & #FYP"),
    INSTAGRAM("📷 Instagram", "IG Bio & Hashtags"),
    WHATSAPP_VIBER("💚 WhatsApp / Viber", "Chat Formatting & Replies"),
    DOCS_MAIL("📧 Gmail / Docs", "Formal & Academic Writing"),
    GENERAL("⌨️ General", "Universal Smart Tools"),
}

data class AppSmartAction(
    val label: String,
    val insertText: String = "",
    val wrapPrefix: String = "",
    val wrapSuffix: String = "",
    val command: Command = Command.INSERT,
) {
    enum class Command {
        INSERT,
        WRAP_SELECTION,
        VOICE_SEARCH,
        VOICE_DICTATE,
        READ_ALOUD,
        OPEN_GRAMMAR,
        OPEN_DICTIONARY,
        PASTE_CLIPBOARD,
    }
}

data class AppContextProfile(
    val kind: PopularAppKind,
    val packageName: String,
    val isUriOrEmailField: Boolean,
    val isSearchAction: Boolean,
    val actions: List<AppSmartAction>,
)

/**
 * App-Aware Contextual Smart Engine for Neko Keyboard Android.
 *
 * Detects the active host application from [EditorInfo.packageName] and [EditorInfo.inputType] /
 * [EditorInfo.imeOptions] and surfaces tailored, 1-tap productivity & Myanmar/English tools for
 * Facebook, Messenger, YouTube, Telegram, Chrome/Browsers, TikTok, Instagram, WhatsApp/Viber, and Gmail/Docs!
 */
object AppContextEngine {

    fun detect(info: EditorInfo?): AppContextProfile {
        val pkg = info?.packageName?.lowercase().orEmpty()
        val inputType = info?.inputType ?: 0
        val cls = inputType and InputType.TYPE_MASK_CLASS
        val variation = inputType and InputType.TYPE_MASK_VARIATION
        val imeAction = (info?.imeOptions ?: 0) and EditorInfo.IME_MASK_ACTION

        val isUriOrEmail = cls == InputType.TYPE_CLASS_TEXT && (
            variation == InputType.TYPE_TEXT_VARIATION_URI ||
                variation == InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS ||
                variation == InputType.TYPE_TEXT_VARIATION_WEB_EMAIL_ADDRESS
            )
        val isSearch = imeAction == EditorInfo.IME_ACTION_SEARCH || imeAction == EditorInfo.IME_ACTION_GO

        val kind = when {
            pkg.contains("facebook.orca") || pkg.contains("facebook.mlite") -> PopularAppKind.MESSENGER
            pkg.contains("facebook") -> PopularAppKind.FACEBOOK
            pkg.contains("youtube") -> PopularAppKind.YOUTUBE
            pkg.contains("telegram") || pkg.contains("challegram") -> PopularAppKind.TELEGRAM
            pkg.contains("chrome") || pkg.contains("brave") || pkg.contains("firefox") ||
                pkg.contains("emmx") || pkg.contains("sbrowser") || pkg.contains("opera") -> PopularAppKind.CHROME
            pkg.contains("musically") || pkg.contains("ugc.trill") -> PopularAppKind.TIKTOK
            pkg.contains("instagram") -> PopularAppKind.INSTAGRAM
            pkg.contains("whatsapp") || pkg.contains("viber") || pkg.contains("line.android") -> PopularAppKind.WHATSAPP_VIBER
            pkg.contains("android.gm") || pkg.contains("docs") || pkg.contains("office") ||
                pkg.contains("keep") || pkg.contains("notion") -> PopularAppKind.DOCS_MAIL
            else -> if (isUriOrEmail) PopularAppKind.CHROME else PopularAppKind.GENERAL
        }

        val actions = buildActionsFor(kind, isUriOrEmail, isSearch)
        return AppContextProfile(
            kind = kind,
            packageName = pkg,
            isUriOrEmailField = isUriOrEmail,
            isSearchAction = isSearch,
            actions = actions,
        )
    }

    fun actionsForKind(kind: PopularAppKind): List<AppSmartAction> = buildActionsFor(kind, false, kind == PopularAppKind.YOUTUBE)

    private fun buildActionsFor(
        kind: PopularAppKind,
        isUriOrEmail: Boolean,
        isSearch: Boolean,
    ): List<AppSmartAction> = when (kind) {
        PopularAppKind.FACEBOOK -> listOf(
            AppSmartAction("🎙️ Voice Post", command = AppSmartAction.Command.VOICE_DICTATE),
            AppSmartAction("🔊 Proofread", command = AppSmartAction.Command.READ_ALOUD),
            AppSmartAction("#Myanmar", "#Myanmar "),
            AppSmartAction("#DailyVibe", "#DailyVibe "),
            AppSmartAction("#", "#"),
            AppSmartAction("@", "@"),
            AppSmartAction("✨", " ✨ "),
            AppSmartAction("🙏", "🙏 "),
            AppSmartAction("💖", "💖 "),
            AppSmartAction("😂", "😂 "),
            AppSmartAction("📖 Dict", command = AppSmartAction.Command.OPEN_DICTIONARY),
        )

        PopularAppKind.MESSENGER -> listOf(
            AppSmartAction("🎙️ Voice", command = AppSmartAction.Command.VOICE_DICTATE),
            AppSmartAction("ဟုတ်ကဲ့ 🌸", "ဟုတ်ကဲ့ရှင့် 🌸 "),
            AppSmartAction("ခဏလေးနော်", "ခဏလေးနော် "),
            AppSmartAction("ကျေးဇူးပါ 💖", "ကျေးဇူးတင်ပါတယ် 💖 "),
            AppSmartAction("အိုကေပါ", "အိုကေပါ 👍 "),
            AppSmartAction("Omw!", "On my way! "),
            AppSmartAction("🔊 Read", command = AppSmartAction.Command.READ_ALOUD),
        )

        PopularAppKind.YOUTUBE -> if (isSearch) {
            listOf(
                AppSmartAction("🎙️ Voice Search", command = AppSmartAction.Command.VOICE_SEARCH),
                AppSmartAction("myanmar ", "myanmar "),
                AppSmartAction("song ", "song "),
                AppSmartAction("lyrics ", "lyrics "),
                AppSmartAction("official mv ", "official mv "),
                AppSmartAction("tutorial ", "tutorial "),
                AppSmartAction("review ", "review "),
                AppSmartAction("#shorts ", "#shorts "),
            )
        } else {
            listOf(
                AppSmartAction("🎙️ Voice", command = AppSmartAction.Command.VOICE_DICTATE),
                AppSmartAction("0:00 ", "0:00 "),
                AppSmartAction("1:00 ", "1:00 "),
                AppSmartAction("🎵 Song?", "🎵 Song name please? "),
                AppSmartAction("🔥 Awesome!", "🔥 Awesome video! "),
                AppSmartAction("👏 Respect", "👏 Respect! "),
                AppSmartAction("🔊 Read", command = AppSmartAction.Command.READ_ALOUD),
            )
        }

        PopularAppKind.TELEGRAM -> listOf(
            AppSmartAction("**Bold**", wrapPrefix = "**", wrapSuffix = "**", command = AppSmartAction.Command.WRAP_SELECTION),
            AppSmartAction("__Italic__", wrapPrefix = "__", wrapSuffix = "__", command = AppSmartAction.Command.WRAP_SELECTION),
            AppSmartAction("`Code`", wrapPrefix = "`", wrapSuffix = "`", command = AppSmartAction.Command.WRAP_SELECTION),
            AppSmartAction("||Spoiler||", wrapPrefix = "||", wrapSuffix = "||", command = AppSmartAction.Command.WRAP_SELECTION),
            AppSmartAction("🎙️ Voice", command = AppSmartAction.Command.VOICE_DICTATE),
            AppSmartAction("/", "/"),
            AppSmartAction("@", "@"),
            AppSmartAction("📖 Dict", command = AppSmartAction.Command.OPEN_DICTIONARY),
        )

        PopularAppKind.CHROME -> if (isUriOrEmail) {
            listOf(
                AppSmartAction("https://", "https://"),
                AppSmartAction("www.", "www."),
                AppSmartAction(".com", ".com"),
                AppSmartAction(".org", ".org"),
                AppSmartAction(".mm", ".mm"),
                AppSmartAction("/", "/"),
                AppSmartAction("@gmail.com", "@gmail.com"),
                AppSmartAction("📋 Paste", command = AppSmartAction.Command.PASTE_CLIPBOARD),
            )
        } else {
            listOf(
                AppSmartAction("🎙️ Voice Search", command = AppSmartAction.Command.VOICE_SEARCH),
                AppSmartAction("https://", "https://"),
                AppSmartAction(".com", ".com"),
                AppSmartAction("meaning ", "meaning "),
                AppSmartAction("myanmar ", "myanmar "),
                AppSmartAction("📖 Offline Dict", command = AppSmartAction.Command.OPEN_DICTIONARY),
                AppSmartAction("📋 Paste", command = AppSmartAction.Command.PASTE_CLIPBOARD),
            )
        }

        PopularAppKind.TIKTOK -> listOf(
            AppSmartAction("#fyp", "#fyp "),
            AppSmartAction("#viral", "#viral "),
            AppSmartAction("#myanmar", "#myanmar "),
            AppSmartAction("#trending", "#trending "),
            AppSmartAction("🎙️ Voice", command = AppSmartAction.Command.VOICE_DICTATE),
            AppSmartAction("✨ Aesthetic", "⋆˚✿˖° "),
            AppSmartAction("@", "@"),
        )

        PopularAppKind.INSTAGRAM -> listOf(
            AppSmartAction("#photography", "#photography "),
            AppSmartAction("#instagood", "#instagood "),
            AppSmartAction("#myanmar", "#myanmar "),
            AppSmartAction("୨୧ ", "୨୧ "),
            AppSmartAction("✨", "✨ "),
            AppSmartAction("🤍", "🤍 "),
            AppSmartAction("@", "@"),
            AppSmartAction("🎙️ Voice", command = AppSmartAction.Command.VOICE_DICTATE),
        )

        PopularAppKind.WHATSAPP_VIBER -> listOf(
            AppSmartAction("*Bold*", wrapPrefix = "*", wrapSuffix = "*", command = AppSmartAction.Command.WRAP_SELECTION),
            AppSmartAction("_Italic_", wrapPrefix = "_", wrapSuffix = "_", command = AppSmartAction.Command.WRAP_SELECTION),
            AppSmartAction("~Strike~", wrapPrefix = "~", wrapSuffix = "~", command = AppSmartAction.Command.WRAP_SELECTION),
            AppSmartAction("🎙️ Voice", command = AppSmartAction.Command.VOICE_DICTATE),
            AppSmartAction("ဟုတ်ကဲ့ 🌸", "ဟုတ်ကဲ့ရှင့် 🌸 "),
            AppSmartAction("🔊 Read", command = AppSmartAction.Command.READ_ALOUD),
        )

        PopularAppKind.DOCS_MAIL -> listOf(
            AppSmartAction("📘 Grammar", command = AppSmartAction.Command.OPEN_GRAMMAR),
            AppSmartAction("🎙️ Dictate", command = AppSmartAction.Command.VOICE_DICTATE),
            AppSmartAction("🔊 Read Aloud", command = AppSmartAction.Command.READ_ALOUD),
            AppSmartAction("Dear ", "Dear ,\n\n"),
            AppSmartAction("Best regards,", "\n\nBest regards,\n"),
            AppSmartAction("• Bullet", "• "),
            AppSmartAction("📖 Dict", command = AppSmartAction.Command.OPEN_DICTIONARY),
        )

        PopularAppKind.GENERAL -> listOf(
            AppSmartAction("🎙️ Voice Type", command = AppSmartAction.Command.VOICE_DICTATE),
            AppSmartAction("🔊 Read Aloud", command = AppSmartAction.Command.READ_ALOUD),
            AppSmartAction("📖 Dictionary", command = AppSmartAction.Command.OPEN_DICTIONARY),
            AppSmartAction("📘 Grammar", command = AppSmartAction.Command.OPEN_GRAMMAR),
        )
    }
}
