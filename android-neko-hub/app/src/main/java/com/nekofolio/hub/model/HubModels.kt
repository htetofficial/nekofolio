package com.nekofolio.hub.model

import android.content.Context
import android.graphics.Color
import android.os.Build
import java.util.Calendar

data class HubVersionEntry(
    val version: String,
    val tag: String,
    val channel: String,
    val date: String,
    val size: String,
    val downloadUrl: String,
    val releaseUrl: String,
    val summary: String,
    val sha256: String = "",
)

data class HubAppItem(
    val id: String,
    val name: String,
    val taglineEn: String,
    val taglineMy: String,
    val category: String,
    val packageName: String,
    val iconUrl: String,
    val accentHex: String,
    val primaryAndroidMode: String, // "phone" or "tablet"
    val supportsPhone: Boolean,
    val supportsTablet: Boolean,
    val webLaunchUrl: String = "",
    val latestStableVersion: String,
    val latestBetaVersion: String,
    val latestNightlyVersion: String,
    val stableUrl: String,
    val betaUrl: String,
    val nightlyUrl: String,
    val stableSize: String,
    val notesEn: String,
    val notesMy: String,
    val featuresEn: List<String> = emptyList(),
    val featuresMy: List<String> = emptyList(),
    val history: List<HubVersionEntry> = emptyList(),
    val isNewlyDiscovered: Boolean = false,
    val installedVersion: String? = null,
) {
    fun versionForChannel(channel: String): String = when (channel) {
        "alpha-beta" -> latestBetaVersion.ifBlank { latestStableVersion }
        "alpha-nightly" -> latestNightlyVersion.ifBlank { latestBetaVersion.ifBlank { latestStableVersion } }
        else -> latestStableVersion
    }

    fun urlForChannel(channel: String): String = when (channel) {
        "alpha-beta" -> betaUrl.ifBlank { stableUrl }
        "alpha-nightly" -> nightlyUrl.ifBlank { betaUrl.ifBlank { stableUrl } }
        else -> stableUrl
    }

    fun hasUpdateForChannel(channel: String): Boolean {
        val inst = installedVersion ?: return false
        val target = versionForChannel(channel)
        if (target.isBlank()) return false
        return compareSemver(target, inst) > 0
    }

    companion object {
        fun compareSemver(a: String, b: String): Int {
            val pa = a.removePrefix("v").substringBefore('-').split('.').map { it.toIntOrNull() ?: 0 }
            val pb = b.removePrefix("v").substringBefore('-').split('.').map { it.toIntOrNull() ?: 0 }
            val len = maxOf(pa.size, pb.size)
            for (i in 0 until len) {
                val va = pa.getOrElse(i) { 0 }
                val vb = pb.getOrElse(i) { 0 }
                if (va != vb) return va.compareTo(vb)
            }
            return 0
        }
    }
}

enum class HubNotiType(val id: String, val emoji: String) {
    NEW_APP("new_app", "🆕"),
    UPDATE("update", "⬆️"),
    INFO("info", "✨");

    companion object {
        fun fromId(id: String?): HubNotiType = entries.firstOrNull { it.id == id } ?: INFO
    }
}

data class HubNotificationItem(
    val id: String,
    val type: HubNotiType,
    val appId: String,
    val title: String,
    val body: String,
    val timestampMs: Long,
    var read: Boolean = false,
)

data class HubSyncResult(
    val apps: List<HubAppItem>,
    val hubLatestVersion: String,
    val hubLatestApkUrl: String,
    val newNotifications: List<HubNotificationItem>,
    val liveSynced: Boolean,
    val totalReleasesCount: Int,
)

/**
 * Material Design 3 Tonal Palette matching Android Design Language (with seasonal accents + Material You option).
 */
data class M3Palette(
    val id: String,
    val emoji: String,
    val label: String,
    val background: Int,
    val surface: Int,
    val surfaceContainer: Int,
    val surfaceContainerHigh: Int,
    val primary: Int,
    val onPrimary: Int,
    val primaryContainer: Int,
    val onPrimaryContainer: Int,
    val secondaryContainer: Int,
    val onSecondaryContainer: Int,
    val onSurface: Int,
    val onSurfaceVariant: Int,
    val outlineVariant: Int,
    val isDark: Boolean,
)

object HubM3Themes {
    private fun c(hex: String): Int = Color.parseColor(hex)

    fun resolveCalendarSeason(): String {
        val cal = Calendar.getInstance()
        val m = cal.get(Calendar.MONTH) + 1
        val d = cal.get(Calendar.DAY_OF_MONTH)
        return when {
            m == 12 && d <= 26 -> "christmas"
            (m == 12 && d >= 27) || (m == 1 && d <= 7) -> "newyear"
            m == 4 && d in 10..20 -> "thingyan"
            (m == 2 && d >= 15) || m == 3 || (m == 4 && d <= 9) -> "sakura"
            (m == 10 && d >= 15) || (m == 11 && d <= 10) -> "thadingyut"
            else -> "studio"
        }
    }

    fun getPalette(context: Context, prefId: String, darkMode: Boolean): M3Palette {
        val season = if (prefId == "auto") resolveCalendarSeason() else prefId

        // Android 12+ Dynamic Material You palette when selected!
        if (season == "material_you" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return if (darkMode) {
                M3Palette(
                    id = "material_you", emoji = "🎨", label = "Material You (Dynamic)",
                    background = context.getColor(android.R.color.system_neutral1_900),
                    surface = context.getColor(android.R.color.system_neutral1_900),
                    surfaceContainer = context.getColor(android.R.color.system_neutral1_800),
                    surfaceContainerHigh = context.getColor(android.R.color.system_neutral2_800),
                    primary = context.getColor(android.R.color.system_accent1_200),
                    onPrimary = context.getColor(android.R.color.system_accent1_800),
                    primaryContainer = context.getColor(android.R.color.system_accent1_700),
                    onPrimaryContainer = context.getColor(android.R.color.system_accent1_100),
                    secondaryContainer = context.getColor(android.R.color.system_accent2_700),
                    onSecondaryContainer = context.getColor(android.R.color.system_accent2_100),
                    onSurface = context.getColor(android.R.color.system_neutral1_100),
                    onSurfaceVariant = context.getColor(android.R.color.system_neutral2_300),
                    outlineVariant = context.getColor(android.R.color.system_neutral2_700),
                    isDark = true,
                )
            } else {
                M3Palette(
                    id = "material_you", emoji = "🎨", label = "Material You (Dynamic)",
                    background = context.getColor(android.R.color.system_neutral1_10),
                    surface = context.getColor(android.R.color.system_neutral1_10),
                    surfaceContainer = context.getColor(android.R.color.system_neutral1_50),
                    surfaceContainerHigh = context.getColor(android.R.color.system_neutral2_100),
                    primary = context.getColor(android.R.color.system_accent1_600),
                    onPrimary = Color.WHITE,
                    primaryContainer = context.getColor(android.R.color.system_accent1_100),
                    onPrimaryContainer = context.getColor(android.R.color.system_accent1_900),
                    secondaryContainer = context.getColor(android.R.color.system_accent2_100),
                    onSecondaryContainer = context.getColor(android.R.color.system_accent2_900),
                    onSurface = context.getColor(android.R.color.system_neutral1_900),
                    onSurfaceVariant = context.getColor(android.R.color.system_neutral2_600),
                    outlineVariant = context.getColor(android.R.color.system_neutral2_200),
                    isDark = false,
                )
            }
        }

        if (darkMode) {
            val accent = when (season) {
                "christmas" -> c("#FB7185")
                "thingyan" -> c("#FACC15")
                "thadingyut" -> c("#FB923C")
                "sakura" -> c("#F472B6")
                else -> c("#A5B4FC")
            }
            return M3Palette(
                id = season, emoji = seasonEmoji(season), label = seasonLabel(season),
                background = c("#121117"),
                surface = c("#17151E"),
                surfaceContainer = c("#201D2A"),
                surfaceContainerHigh = c("#2A2637"),
                primary = accent,
                onPrimary = c("#1F0A14"),
                primaryContainer = c("#432539"),
                onPrimaryContainer = c("#FFD9E6"),
                secondaryContainer = c("#263532"),
                onSecondaryContainer = c("#C2F0E2"),
                onSurface = c("#F3EFF7"),
                onSurfaceVariant = c("#B9B0C7"),
                outlineVariant = c("#3E384E"),
                isDark = true,
            )
        }

        return when (season) {
            "christmas" -> M3Palette(
                id = "christmas", emoji = "🎄", label = "Christmas",
                background = c("#FFF8F8"),
                surface = c("#FFF8F8"),
                surfaceContainer = c("#FFFFFF"),
                surfaceContainerHigh = c("#FBECEF"),
                primary = c("#C81E45"),
                onPrimary = Color.WHITE,
                primaryContainer = c("#FFD9E1"),
                onPrimaryContainer = c("#410011"),
                secondaryContainer = c("#D5F3E6"),
                onSecondaryContainer = c("#0A3828"),
                onSurface = c("#23191C"),
                onSurfaceVariant = c("#614F54"),
                outlineVariant = c("#EAD8DD"),
                isDark = false,
            )
            "thingyan" -> M3Palette(
                id = "thingyan", emoji = "💦", label = "Thingyan",
                background = c("#FFFDF5"),
                surface = c("#FFFDF5"),
                surfaceContainer = c("#FFFFFF"),
                surfaceContainerHigh = c("#FEF3D0"),
                primary = c("#0284C7"),
                onPrimary = Color.WHITE,
                primaryContainer = c("#D6EEFF"),
                onPrimaryContainer = c("#002B45"),
                secondaryContainer = c("#FEF0C7"),
                onSecondaryContainer = c("#4A3200"),
                onSurface = c("#1B222C"),
                onSurfaceVariant = c("#566474"),
                outlineVariant = c("#E6E1CF"),
                isDark = false,
            )
            "sakura" -> M3Palette(
                id = "sakura", emoji = "🌸", label = "Sakura",
                background = c("#FFF7FA"),
                surface = c("#FFF7FA"),
                surfaceContainer = c("#FFFFFF"),
                surfaceContainerHigh = c("#FCEAF2"),
                primary = c("#C0266A"),
                onPrimary = Color.WHITE,
                primaryContainer = c("#FFD8EA"),
                onPrimaryContainer = c("#3E001F"),
                secondaryContainer = c("#EFE4FF"),
                onSecondaryContainer = c("#341B5E"),
                onSurface = c("#23191E"),
                onSurfaceVariant = c("#65525C"),
                outlineVariant = c("#ECD9E2"),
                isDark = false,
            )
            "thadingyut" -> M3Palette(
                id = "thadingyut", emoji = "🏮", label = "Thadingyut",
                background = c("#FFF9F2"),
                surface = c("#FFF9F2"),
                surfaceContainer = c("#FFFFFF"),
                surfaceContainerHigh = c("#FCEBD8"),
                primary = c("#C2410C"),
                onPrimary = Color.WHITE,
                primaryContainer = c("#FFDEC8"),
                onPrimaryContainer = c("#3D1200"),
                secondaryContainer = c("#FEF0C7"),
                onSecondaryContainer = c("#442B00"),
                onSurface = c("#251B14"),
                onSurfaceVariant = c("#695547"),
                outlineVariant = c("#ECDCC9"),
                isDark = false,
            )
            else -> M3Palette(
                id = season, emoji = seasonEmoji(season), label = seasonLabel(season),
                background = c("#F7F8FC"),
                surface = c("#F7F8FC"),
                surfaceContainer = c("#FFFFFF"),
                surfaceContainerHigh = c("#ECEEF8"),
                primary = c("#4F46E5"),
                onPrimary = Color.WHITE,
                primaryContainer = c("#E0E7FF"),
                onPrimaryContainer = c("#1E1B4B"),
                secondaryContainer = c("#DCFCE7"),
                onSecondaryContainer = c("#14532D"),
                onSurface = c("#181B26"),
                onSurfaceVariant = c("#586074"),
                outlineVariant = c("#DFE3EF"),
                isDark = false,
            )
        }
    }

    private fun seasonEmoji(s: String): String = when (s) {
        "christmas" -> "🎄"
        "newyear" -> "🎆"
        "thingyan" -> "💦"
        "sakura" -> "🌸"
        "thadingyut" -> "🏮"
        "material_you" -> "🎨"
        else -> "✨"
    }

    private fun seasonLabel(s: String): String = when (s) {
        "christmas" -> "Christmas"
        "newyear" -> "New Year"
        "thingyan" -> "Thingyan"
        "sakura" -> "Sakura"
        "thadingyut" -> "Thadingyut"
        "material_you" -> "Material You"
        else -> "Studio"
    }
}
