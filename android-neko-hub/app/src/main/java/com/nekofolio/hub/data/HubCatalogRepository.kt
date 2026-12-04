package com.nekofolio.hub.data

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import com.nekofolio.hub.model.HubAppItem
import com.nekofolio.hub.model.HubNotiType
import com.nekofolio.hub.model.HubNotificationItem
import com.nekofolio.hub.model.HubSyncResult
import com.nekofolio.hub.model.HubVersionEntry
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.File
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

/**
 * Live Auto-Discovery Catalog & Notification Repository for Neko Hub Android v1.1.0:
 * 1. Fetches live channels.json (GitHub Pages + raw.githubusercontent.com fallback + offline cache)
 * 2. Fetches live GitHub Releases API to AUTO-DISCOVER brand-new Neko apps even BEFORE channels.json is edited!
 * 3. Inspects real installed Android packages via PackageManager to compute exact Update Available status!
 * 4. Persists seen apps/versions and generates Notifications whenever a NEW APP or UPDATE arrives!
 */
class HubCatalogRepository(private val context: Context) {

    private val prefs = context.getSharedPreferences("neko_hub_prefs", Context.MODE_PRIVATE)
    private val cacheCatalogFile = File(context.filesDir, "cached_channels.json")
    private val cacheReleasesFile = File(context.filesDir, "cached_releases.json")
    private val notificationsFile = File(context.filesDir, "notifications.json")

    companion object {
        const val CHANNELS_URL_PRIMARY = "https://htetofficial.github.io/nekofolio/hub/channels.json"
        const val CHANNELS_URL_FALLBACK = "https://raw.githubusercontent.com/htetofficial/nekofolio/main/public/hub/channels.json"
        const val GITHUB_RELEASES_API = "https://api.github.com/repos/htetofficial/nekofolio/releases?per_page=40"
        const val WEB_HUB_URL = "https://htetofficial.github.io/nekofolio/hub/"
        const val HUB_ICON_BASE = "https://htetofficial.github.io/nekofolio/hub/"

        val KNOWN_ANDROID_PACKAGES = mapOf(
            "neko-mobile" to "com.nekofolio.mobile",
            "neko-keyboard" to "com.nekofolio.keyboard",
            "neko-lite" to "com.nekofolio.lite",
            "nekofolio" to "com.nekofolio.lite",
            "nekogrid" to "com.nekofolio.lite",
            "nekoframe" to "com.nekofolio.lite",
            "nekopress" to "com.nekofolio.lite",
            "nekoreader" to "com.nekofolio.lite",
            "nekonote" to "com.nekofolio.lite",
            "neko-hub" to "com.nekofolio.hub",
        )
    }

    // ==================== PREFERENCES ====================

    var activeChannel: String
        get() = prefs.getString("channel", "alpha-stable") ?: "alpha-stable"
        set(v) = prefs.edit().putString("channel", v).apply()

    var deviceMode: String
        get() {
            val saved = prefs.getString("device_mode", null)
            if (saved != null) return saved
            val sw = context.resources.configuration.smallestScreenWidthDp
            return if (sw >= 600) "tablet" else "phone"
        }
        set(v) = prefs.edit().putString("device_mode", v).apply()

    var seasonThemePref: String
        get() = prefs.getString("season_pref", "auto") ?: "auto"
        set(v) = prefs.edit().putString("season_pref", v).apply()

    var darkModePref: String
        get() = prefs.getString("dark_mode", "system") ?: "system" // system | light | dark
        set(v) = prefs.edit().putString("dark_mode", v).apply()

    var notificationsEnabled: Boolean
        get() = prefs.getBoolean("noti_enabled", true)
        set(v) = prefs.edit().putBoolean("noti_enabled", v).apply()

    var bgSyncIntervalHours: Long
        get() = prefs.getLong("bg_sync_hours", 6L)
        set(v) = prefs.edit().putLong("bg_sync_hours", v).apply()

    var lastSyncMs: Long
        get() = prefs.getLong("last_sync_ms", 0L)
        set(v) = prefs.edit().putLong("last_sync_ms", v).apply()

    // ==================== PACKAGE MANAGER REAL VERSION DETECTION ====================

    fun getInstalledVersion(packageName: String): String? {
        if (packageName.isBlank()) return null
        val pm = context.packageManager
        return try {
            val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.getPackageInfo(packageName, PackageManager.PackageInfoFlags.of(0))
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageInfo(packageName, 0)
            }
            info.versionName
        } catch (_: Exception) {
            null
        }
    }

    fun getCurrentHubVersion(): String = getInstalledVersion(context.packageName) ?: "1.1.0"

    // ==================== LIVE SYNC + AUTO-DISCOVERY ENGINE ====================

    /**
     * Fetches live channels.json + live GitHub Releases, auto-discovers brand-new apps,
     * checks PackageManager installed versions, and creates notifications for new apps & updates.
     * Call on a background thread!
     */
    fun syncLiveCatalog(): HubSyncResult {
        val ts = System.currentTimeMillis()
        var liveSynced = false

        val rawCatalog = fetchUrl("$CHANNELS_URL_PRIMARY?t=$ts")
            ?: fetchUrl("$CHANNELS_URL_FALLBACK?t=$ts")
        if (rawCatalog != null) {
            cacheCatalogFile.writeText(rawCatalog)
            liveSynced = true
        }
        val catalogText = rawCatalog ?: if (cacheCatalogFile.exists()) cacheCatalogFile.readText() else null

        val rawReleases = fetchUrl(GITHUB_RELEASES_API)
        if (rawReleases != null) {
            cacheReleasesFile.writeText(rawReleases)
            liveSynced = true
        }
        val releasesText = rawReleases ?: if (cacheReleasesFile.exists()) cacheReleasesFile.readText() else "[]"

        val releasesArr = try { JSONArray(releasesText) } catch (_: Exception) { JSONArray() }

        val appsMap = LinkedHashMap<String, HubAppItem>()
        val excludedTags = mutableSetOf(
            "v0.1.0-nightly-neko-connect",
            "v1.0.0-neko-keyboard",
            "v1.1.0-neko-keyboard",
            "v1.2.0-neko-keyboard",
            "v1.2.1-neko-keyboard",
            "v1.0.0-neko-mobile",
            "v1.0.0-hub",
            "v1.1.0-hub-ipa",
            "v0.1.0",
            "v0.2.0",
            "v0.2.1",
            "v0.2.2",
            "v0.2.9",
            "v0.3.0",
        )
        var hubLatestVer = getCurrentHubVersion()
        var hubLatestApk = "https://github.com/htetofficial/nekofolio/releases/download/v1.1.0-hub/Neko-Hub_1.1.0_Android.apk"

        // 1. Parse official channels.json apps
        if (catalogText != null) {
            try {
                val root = JSONObject(catalogText)
                val exArr = root.optJSONArray("excludedTags")
                if (exArr != null) {
                    for (i in 0 until exArr.length()) {
                        exArr.optString(i).takeIf { it.isNotBlank() }?.let { excludedTags.add(it) }
                    }
                }
                hubLatestVer = root.optString("hubLatestVersion", hubLatestVer)
                root.optJSONObject("hubDownloads")?.optJSONObject("android")?.optString("url")?.takeIf { it.isNotBlank() }?.let {
                    hubLatestApk = it
                }
                val appsArr = root.optJSONArray("apps") ?: JSONArray()
                for (i in 0 until appsArr.length()) {
                    val item = parseCatalogApp(appsArr.getJSONObject(i), excludedTags)
                    appsMap[item.id] = item
                }
            } catch (_: Exception) {
                // fall through to releases discovery
            }
        }

        // 2. AUTO-DISCOVERY ENGINE: Scan ALL live GitHub Releases!
        // - Updates existing apps if a newer GitHub Release exists than channels.json!
        // - AUTOMATICALLY ADDS any brand-new Neko App release family not yet listed in channels.json!
        val discoveredFromReleases = discoverAppsFromReleases(releasesArr, appsMap, excludedTags)
        discoveredFromReleases.forEach { (id, app) -> appsMap[id] = app }

        // Check if a newer Neko Hub release exists on GitHub Releases
        for (i in 0 until releasesArr.length()) {
            val rel = releasesArr.optJSONObject(i) ?: continue
            if (rel.optBoolean("draft", false)) continue
            val tag = rel.optString("tag_name")
            if (tag.endsWith("-hub")) {
                val ver = tag.removePrefix("v").substringBefore("-hub")
                val apkAsset = findApkAsset(rel.optJSONArray("assets"))
                if (apkAsset != null && HubAppItem.compareSemver(ver, hubLatestVer) >= 0) {
                    hubLatestVer = ver
                    hubLatestApk = apkAsset.first
                }
                break
            }
        }

        // 3. Enrich every app with real PackageManager installed status
        val seenIds = getSeenAppIds()
        val seenVersions = getSeenVersionsMap()
        val isFirstBaselineSync = seenIds.isEmpty()

        val finalApps = appsMap.values.map { app ->
            val instVer = getInstalledVersion(app.packageName)
            val isNew = !isFirstBaselineSync && !seenIds.contains(app.id)
            app.copy(installedVersion = instVer, isNewlyDiscovered = app.isNewlyDiscovered || isNew)
        }

        // 4. Generate Notifications for newly discovered apps & available updates!
        val generatedNotis = mutableListOf<HubNotificationItem>()
        if (!isFirstBaselineSync) {
            finalApps.forEach { app ->
                // A) Brand-New App Added to Neko Ecosystem!
                if (!seenIds.contains(app.id)) {
                    generatedNotis.add(
                        HubNotificationItem(
                            id = "newapp_${app.id}_${System.currentTimeMillis()}",
                            type = HubNotiType.NEW_APP,
                            appId = app.id,
                            title = "🆕 App အသစ်ထွက်ပြီ: ${app.name}!",
                            body = "${app.taglineMy.ifBlank { app.taglineEn }} (v${app.latestStableVersion})",
                            timestampMs = System.currentTimeMillis(),
                            read = false,
                        )
                    )
                } else {
                    // B) New Version Update Released!
                    val targetVer = app.versionForChannel(activeChannel)
                    val lastSeenVer = seenVersions[app.id]
                    val newerThanSeen = lastSeenVer != null && HubAppItem.compareSemver(targetVer, lastSeenVer) > 0
                    val newerThanInstalled = app.hasUpdateForChannel(activeChannel)
                    if (newerThanSeen || (newerThanInstalled && lastSeenVer != targetVer)) {
                        generatedNotis.add(
                            HubNotificationItem(
                                id = "upd_${app.id}_${targetVer}_${System.currentTimeMillis()}",
                                type = HubNotiType.UPDATE,
                                appId = app.id,
                                title = "⬆️ Update အသစ်: ${app.name} v$targetVer",
                                body = app.notesMy.ifBlank { app.notesEn.ifBlank { "ဗားရှင်းအသစ် v$targetVer ကို 1-tap Update လုပ်နိုင်ပါပြီ။" } },
                                timestampMs = System.currentTimeMillis(),
                                read = false,
                            )
                        )
                    }
                }
            }
            // C) Check Neko Hub self-update
            val hubSeen = seenVersions["neko-hub"]
            if (HubAppItem.compareSemver(hubLatestVer, getCurrentHubVersion()) > 0 && hubSeen != hubLatestVer) {
                generatedNotis.add(
                    HubNotificationItem(
                        id = "upd_hub_$hubLatestVer",
                        type = HubNotiType.UPDATE,
                        appId = "neko-hub",
                        title = "⬆️ Neko Hub Update: v$hubLatestVer",
                        body = "Neko Hub ဗားရှင်းအသစ် v$hubLatestVer ထွက်ရှိထားပါသည်။",
                        timestampMs = System.currentTimeMillis(),
                        read = false,
                    )
                )
            }
        } else {
            // Seed welcome notification on very first launch
            val existingNotis = loadNotifications()
            if (existingNotis.isEmpty()) {
                val welcome = HubNotificationItem(
                    id = "welcome_hub_v110",
                    type = HubNotiType.INFO,
                    appId = "neko-hub",
                    title = "🎉 Neko Hub v1.1.0 Auto-Discovery Active!",
                    body = "Neko Ecosystem မှာ App အသစ်တိုးလိုက်တိုင်းနှင့် Update ထွက်တိုင်း အလိုအလျောက် စာရင်းတိုးပြီး Notification ပေးပါမည်။",
                    timestampMs = System.currentTimeMillis(),
                    read = false,
                )
                saveNotifications(listOf(welcome))
            }
        }

        // Persist seen catalog & new notifications
        val updatedSeenIds = seenIds.toMutableSet()
        val updatedSeenVers = seenVersions.toMutableMap()
        finalApps.forEach { app ->
            updatedSeenIds.add(app.id)
            updatedSeenVers[app.id] = app.versionForChannel(activeChannel)
        }
        updatedSeenVers["neko-hub"] = hubLatestVer
        saveSeenCatalog(updatedSeenIds, updatedSeenVers)

        if (generatedNotis.isNotEmpty()) {
            val all = (generatedNotis + loadNotifications()).take(50)
            saveNotifications(all)
        }
        if (liveSynced) lastSyncMs = System.currentTimeMillis()

        return HubSyncResult(
            apps = finalApps,
            hubLatestVersion = hubLatestVer,
            hubLatestApkUrl = hubLatestApk,
            newNotifications = generatedNotis,
            liveSynced = liveSynced,
            totalReleasesCount = releasesArr.length(),
        )
    }

    private fun parseCatalogApp(o: JSONObject, excludedTags: Set<String> = emptySet()): HubAppItem {
        val id = o.optString("id")
        val platformsArr = o.optJSONArray("platforms") ?: JSONArray()
        val plats = List(platformsArr.length()) { platformsArr.optString(it) }
        val channels = o.optJSONObject("channels") ?: JSONObject()

        fun chanObj(key: String) = channels.optJSONObject(key)
        fun dlUrl(key: String): Pair<String, String> {
            val ch = chanObj(key) ?: return "" to ""
            val dls = ch.optJSONObject("downloads") ?: return "" to ""
            val phone = dls.optJSONObject("android-phone")
            val tablet = dls.optJSONObject("android-tablet")
            val chosen = phone ?: tablet ?: dls.optJSONObject("web")
            return (chosen?.optString("url").orEmpty()) to (chosen?.optString("size").orEmpty().ifBlank { ch.optString("size") })
        }

        val (stableUrl, stableSize) = dlUrl("alpha-stable")
        val (betaUrl, _) = dlUrl("alpha-beta")
        val (nightlyUrl, _) = dlUrl("alpha-nightly")

        val histArr = o.optJSONArray("history") ?: JSONArray()
        val history = List(histArr.length()) { idx ->
            val h = histArr.getJSONObject(idx)
            HubVersionEntry(
                version = h.optString("version"),
                tag = h.optString("tag"),
                channel = h.optString("channel", "alpha-stable"),
                date = h.optString("date"),
                size = h.optString("size"),
                downloadUrl = h.optString("url"),
                releaseUrl = "https://github.com/htetofficial/nekofolio/releases/tag/${h.optString("tag")}",
                summary = h.optString("summary"),
                sha256 = h.optString("sha256"),
            )
        }.filter { it.tag.isNotBlank() && !excludedTags.contains(it.tag) }

        val logoRaw = o.optString("logo")
        val resolvedLogo = when {
            logoRaw.startsWith("http") -> logoRaw
            logoRaw.startsWith("./") -> HUB_ICON_BASE + logoRaw.removePrefix("./")
            logoRaw.isNotBlank() -> HUB_ICON_BASE + logoRaw
            else -> ""
        }

        val pkg = o.optString("androidPackage").ifBlank { KNOWN_ANDROID_PACKAGES[id].orEmpty() }
        val featEn = o.optJSONArray("features")?.let { a -> List(a.length()) { a.optString(it) } } ?: emptyList()
        val featMy = o.optJSONArray("featuresMy")?.let { a -> List(a.length()) { a.optString(it) } } ?: emptyList()

        return HubAppItem(
            id = id,
            name = o.optString("name", id),
            taglineEn = o.optString("taglineEn"),
            taglineMy = o.optString("taglineMy"),
            category = o.optString("category", "Neko Ecosystem"),
            packageName = pkg,
            iconUrl = resolvedLogo,
            accentHex = o.optString("accent", "#EC4899"),
            primaryAndroidMode = o.optString("primaryAndroidMode", if (plats.contains("android-phone")) "phone" else "tablet"),
            supportsPhone = plats.contains("android-phone"),
            supportsTablet = plats.contains("android-tablet") || plats.contains("android-phone"),
            webLaunchUrl = o.optString("webLaunchUrl"),
            latestStableVersion = chanObj("alpha-stable")?.optString("version").orEmpty(),
            latestBetaVersion = chanObj("alpha-beta")?.optString("version").orEmpty(),
            latestNightlyVersion = chanObj("alpha-nightly")?.optString("version").orEmpty(),
            stableUrl = stableUrl,
            betaUrl = betaUrl,
            nightlyUrl = nightlyUrl,
            stableSize = stableSize,
            notesEn = chanObj("alpha-stable")?.optString("notesEn").orEmpty(),
            notesMy = chanObj("alpha-stable")?.optString("notesMy").orEmpty(),
            featuresEn = featEn,
            featuresMy = featMy,
            history = history,
        )
    }

    /**
     * Scans live GitHub Releases and:
     * - Auto-updates version/APK URL for existing apps when a newer GitHub release is live
     * - Auto-discovers brand-new app families (e.g. `v1.0.0-neko-camera`, `v1.0.0-neko-music`) with `.apk` assets
     *   and registers them automatically into the Hub App Catalog!
     */
    private fun discoverAppsFromReleases(
        releasesArr: JSONArray,
        existingApps: Map<String, HubAppItem>,
        excludedTags: Set<String> = emptySet(),
    ): Map<String, HubAppItem> {
        val result = LinkedHashMap<String, HubAppItem>()
        val dynamicGroups = LinkedHashMap<String, MutableList<JSONObject>>()

        for (i in 0 until releasesArr.length()) {
            val rel = releasesArr.optJSONObject(i) ?: continue
            if (rel.optBoolean("draft", false)) continue
            val tag = rel.optString("tag_name")
            if (tag.isBlank() || excludedTags.contains(tag) || tag.endsWith("-hub") || tag.endsWith("-hub-ipa")) continue

            val apkInfo = findApkAsset(rel.optJSONArray("assets"))

            // Classify tag into app ID
            val matchedId = when {
                tag.contains("neko-mobile", ignoreCase = true) -> "neko-mobile"
                tag.contains("neko-keyboard", ignoreCase = true) -> "neko-keyboard"
                tag.contains("neko-note", ignoreCase = true) -> "nekonote"
                tag.contains("neko-connect", ignoreCase = true) -> "neko-connect"
                tag.contains("-lite", ignoreCase = true) -> "neko-lite"
                Regex("^v\\d+\\.\\d+\\.\\d+$").matches(tag) -> "nekofolio"
                else -> {
                    // Brand-new app family pattern: v1.0.0-<app-slug>
                    val m = Regex("^v[\\d.]+(?:-[a-zA-Z0-9]+)?-([a-zA-Z][a-zA-Z0-9-]+)$").find(tag)
                    m?.groupValues?.getOrNull(1)?.lowercase()
                }
            } ?: continue

            val existing = result[matchedId] ?: existingApps[matchedId]
            if (existing != null) {
                if (apkInfo != null) {
                    val ver = extractVersionFromTag(tag)
                    val channel = inferChannelFromRelease(rel, tag)
                    val newEntry = HubVersionEntry(
                        version = ver,
                        tag = tag,
                        channel = channel,
                        date = rel.optString("published_at").take(10),
                        size = apkInfo.second,
                        downloadUrl = apkInfo.first,
                        releaseUrl = rel.optString("html_url"),
                        summary = rel.optString("name").ifBlank { tag },
                    )
                    val mergedHistory = (listOf(newEntry) + existing.history)
                        .distinctBy { it.tag }
                    var updated = existing.copy(history = mergedHistory)
                    if (channel == "alpha-stable" && HubAppItem.compareSemver(ver, existing.latestStableVersion) > 0) {
                        updated = updated.copy(
                            latestStableVersion = ver,
                            stableUrl = apkInfo.first,
                            stableSize = apkInfo.second,
                        )
                    } else if (channel == "alpha-beta" && HubAppItem.compareSemver(ver, existing.latestBetaVersion) > 0) {
                        updated = updated.copy(latestBetaVersion = ver, betaUrl = apkInfo.first)
                    } else if (channel == "alpha-nightly") {
                        updated = updated.copy(latestNightlyVersion = ver, nightlyUrl = apkInfo.first)
                    }
                    result[matchedId] = updated
                }
            } else if (apkInfo != null) {
                // Brand-new app NOT in channels.json yet -> AUTO-DISCOVER!
                dynamicGroups.getOrPut(matchedId) { mutableListOf() }.add(rel)
            }
        }

        // Convert newly discovered release groups into full HubAppItem entries!
        dynamicGroups.forEach { (slug, rels) ->
            val latest = rels.first()
            val latestTag = latest.optString("tag_name")
            val latestVer = extractVersionFromTag(latestTag)
            val latestApk = findApkAsset(latest.optJSONArray("assets")) ?: return@forEach
            val prettyName = slug.split('-').joinToString(" ") { part ->
                part.replaceFirstChar { it.uppercase() }
            }
            val inferredPkg = "com.nekofolio.${slug.removePrefix("neko-").replace("-", "")}"
            val history = rels.mapNotNull { r ->
                val a = findApkAsset(r.optJSONArray("assets")) ?: return@mapNotNull null
                val tg = r.optString("tag_name")
                HubVersionEntry(
                    version = extractVersionFromTag(tg),
                    tag = tg,
                    channel = inferChannelFromRelease(r, tg),
                    date = r.optString("published_at").take(10),
                    size = a.second,
                    downloadUrl = a.first,
                    releaseUrl = r.optString("html_url"),
                    summary = r.optString("name").ifBlank { tg },
                )
            }
            val isTabletOnly = latestTag.contains("tablet", true) || latestApk.first.contains("Tablet", true)
            result[slug] = HubAppItem(
                id = slug,
                name = prettyName,
                taglineEn = latest.optString("name").ifBlank { "Auto-discovered Neko Ecosystem App" },
                taglineMy = "အလိုအလျောက်တွေ့ရှိထားသော Neko App အသစ် ✨",
                category = "New Auto-Discovered App",
                packageName = inferredPkg,
                iconUrl = "",
                accentHex = "#EC4899",
                primaryAndroidMode = if (isTabletOnly) "tablet" else "phone",
                supportsPhone = !isTabletOnly,
                supportsTablet = true,
                latestStableVersion = latestVer,
                latestBetaVersion = latestVer,
                latestNightlyVersion = latestVer,
                stableUrl = latestApk.first,
                betaUrl = latestApk.first,
                nightlyUrl = latestApk.first,
                stableSize = latestApk.second,
                notesEn = latest.optString("body").lineSequence().firstOrNull { it.isNotBlank() }?.take(140).orEmpty(),
                notesMy = "GitHub Releases မှ အလိုအလျောက် စာရင်းထည့်သွင်းပေးထားသော App အသစ် ဖြစ်ပါသည်။",
                history = history,
                isNewlyDiscovered = true,
            )
        }
        return result
    }

    private fun findApkAsset(assets: JSONArray?): Pair<String, String>? {
        if (assets == null) return null
        for (i in 0 until assets.length()) {
            val a = assets.optJSONObject(i) ?: continue
            val name = a.optString("name")
            if (name.endsWith(".apk", ignoreCase = true)) {
                val url = a.optString("browser_download_url")
                val mb = a.optLong("size", 0L) / (1024.0 * 1024.0)
                val sizeStr = if (mb > 0.05) String.format("%.2f MiB", mb) else "APK"
                return url to sizeStr
            }
        }
        return null
    }

    private fun extractVersionFromTag(tag: String): String {
        val m = Regex("v?(\\d+\\.\\d+\\.\\d+(?:-[a-zA-Z0-9.]+)?)").find(tag)
        return m?.groupValues?.getOrNull(1)?.substringBefore("-neko")?.substringBefore("-hub") ?: tag.removePrefix("v")
    }

    private fun inferChannelFromRelease(rel: JSONObject, tag: String): String {
        val low = tag.lowercase()
        return when {
            low.contains("nightly") -> "alpha-nightly"
            low.contains("beta") || rel.optBoolean("prerelease", false) -> "alpha-beta"
            else -> "alpha-stable"
        }
    }

    private fun fetchUrl(urlStr: String): String? {
        return try {
            val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                connectTimeout = 12000
                readTimeout = 15000
                instanceFollowRedirects = true
                setRequestProperty("User-Agent", "NekoHub-Android/1.1.0")
                setRequestProperty("Accept", "application/json")
            }
            if (conn.responseCode in 200..299) {
                BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { it.readText() }
            } else null
        } catch (_: Exception) {
            null
        }
    }

    // ==================== SEEN CATALOG & NOTIFICATION CENTER PERSISTENCE ====================

    private fun getSeenAppIds(): Set<String> {
        val raw = prefs.getString("seen_app_ids", null) ?: return emptySet()
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { arr.optString(it) }.filter { it.isNotBlank() }.toSet()
        } catch (_: Exception) {
            emptySet()
        }
    }

    private fun getSeenVersionsMap(): Map<String, String> {
        val raw = prefs.getString("seen_versions", null) ?: return emptyMap()
        return try {
            val obj = JSONObject(raw)
            val map = mutableMapOf<String, String>()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                map[k] = obj.optString(k)
            }
            map
        } catch (_: Exception) {
            emptyMap()
        }
    }

    private fun saveSeenCatalog(ids: Set<String>, versions: Map<String, String>) {
        val arr = JSONArray()
        ids.forEach { arr.put(it) }
        val obj = JSONObject()
        versions.forEach { (k, v) -> obj.put(k, v) }
        prefs.edit()
            .putString("seen_app_ids", arr.toString())
            .putString("seen_versions", obj.toString())
            .apply()
    }

    fun loadNotifications(): MutableList<HubNotificationItem> {
        if (!notificationsFile.exists()) return mutableListOf()
        return try {
            val arr = JSONArray(notificationsFile.readText())
            MutableList(arr.length()) { i ->
                val o = arr.getJSONObject(i)
                HubNotificationItem(
                    id = o.optString("id"),
                    type = HubNotiType.fromId(o.optString("type")),
                    appId = o.optString("appId"),
                    title = o.optString("title"),
                    body = o.optString("body"),
                    timestampMs = o.optLong("timestampMs"),
                    read = o.optBoolean("read", false),
                )
            }
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    fun saveNotifications(items: List<HubNotificationItem>) {
        val arr = JSONArray()
        items.forEach { n ->
            arr.put(JSONObject().apply {
                put("id", n.id)
                put("type", n.type.id)
                put("appId", n.appId)
                put("title", n.title)
                put("body", n.body)
                put("timestampMs", n.timestampMs)
                put("read", n.read)
            })
        }
        notificationsFile.writeText(arr.toString())
    }

    fun markAllNotificationsRead() {
        val list = loadNotifications()
        list.forEach { it.read = true }
        saveNotifications(list)
    }

    fun clearNotifications() {
        saveNotifications(emptyList())
    }

    fun unreadCount(): Int = loadNotifications().count { !it.read }
}
