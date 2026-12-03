package com.nekofolio.hub.ui

import android.Manifest
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.SwitchCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.nekofolio.hub.R
import com.nekofolio.hub.data.HubCatalogRepository
import com.nekofolio.hub.model.HubAppItem
import com.nekofolio.hub.model.HubM3Themes
import com.nekofolio.hub.model.HubNotiType
import com.nekofolio.hub.model.HubNotificationItem
import com.nekofolio.hub.model.HubSyncResult
import com.nekofolio.hub.model.M3Palette
import com.nekofolio.hub.service.ApkDownloaderInstaller
import com.nekofolio.hub.service.HubNotificationHelper
import com.nekofolio.hub.service.HubSyncWorker
import java.io.File
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

/**
 * Neko Hub & Launcher v1.1.0 — 100% Native Material Design 3 Android App!
 * - Android 15 Edge-to-Edge WindowInsets (zero status bar / camera notch / nav bar overlap!)
 * - Authentic Material 3 Top App Bar, Capsule-Pill Bottom NavigationBar, Segmented Controls,
 *   Filter Chips, Elevated Tonal Cards, Bottom Sheet Version Switcher & Pull-to-Refresh
 * - Live Auto-Discovery of newly published Neko Apps from channels.json + GitHub Releases
 * - Real PackageManager installed-version detection + In-App APK Downloader & Package Installer
 * - Real Android Push Notifications + WorkManager Periodic Background Sync + In-App Alert Center!
 */
class MainActivity : AppCompatActivity() {

    private enum class HubTab { APPS, UPDATES, ALERTS, SETTINGS }

    private lateinit var repo: HubCatalogRepository
    private var myanmarTypeface: Typeface = Typeface.DEFAULT
    private val bgExecutor = Executors.newFixedThreadPool(3)
    private val mainHandler = Handler(Looper.getMainLooper())
    private val iconCache = ConcurrentHashMap<String, Bitmap>()

    private var activeTab: HubTab = HubTab.APPS
    private var lastSync: HubSyncResult? = null
    private var isSyncing: Boolean = false
    private var showChannelGuide: Boolean = false
    private var lastBackPressMs: Long = 0L

    // Active APK download tracking per appId
    private val activeDownloadPct = ConcurrentHashMap<String, Int>()
    private val activeDownloadLabel = ConcurrentHashMap<String, String>()
    private var pendingInstallApk: File? = null

    // Root views & inset px
    private lateinit var rootLayout: LinearLayout
    private lateinit var topAppBar: LinearLayout
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var contentHost: FrameLayout
    private lateinit var bottomNavBar: LinearLayout

    private var sysTopPx = 0
    private var sysBottomPx = 0
    private var sysLeftPx = 0
    private var sysRightPx = 0

    private val density get() = resources.displayMetrics.density
    private fun dp(v: Float): Int = (v * density).toInt()

    private val requestNotiPermLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        toast(if (granted) "🔔 Notifications enabled!" else "Notifications permission declined")
        renderAll()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)

        repo = HubCatalogRepository(this)
        myanmarTypeface = try {
            Typeface.createFromAsset(assets, "fonts/Pyidaungsu-Regular.ttf")
        } catch (_: Exception) {
            Typeface.DEFAULT
        }
        HubNotificationHelper.ensureChannels(this)
        HubSyncWorker.schedule(this, if (repo.notificationsEnabled) repo.bgSyncIntervalHours else 0L)

        // Check if launched from a system notification
        if (intent?.getStringExtra("open_tab") == "alerts") {
            activeTab = HubTab.ALERTS
        }

        buildMaterial3Shell()
        setupEdgeToEdgeInsets()
        setupSmartBack()

        // Request Android 13+ notification permission once politely if enabled
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            repo.notificationsEnabled &&
            !HubNotificationHelper.hasNotificationPermission(this)
        ) {
            requestNotiPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }

        renderAll()
        triggerLiveSync(showToast = false)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.getStringExtra("open_tab") == "alerts") {
            activeTab = HubTab.ALERTS
            renderAll()
        }
    }

    override fun onResume() {
        super.onResume()
        // Resume pending APK install if user just enabled "Install Unknown Apps"
        pendingInstallApk?.let { file ->
            if (file.exists() && (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || packageManager.canRequestPackageInstalls())) {
                pendingInstallApk = null
                ApkDownloaderInstaller.launchSystemPackageInstaller(this, file)
            }
        }
        // Re-check installed package versions on return from Package Installer!
        lastSync?.let { cur ->
            val refreshed = cur.apps.map { it.copy(installedVersion = repo.getInstalledVersion(it.packageName)) }
            lastSync = cur.copy(apps = refreshed)
            renderAll()
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        bgExecutor.shutdownNow()
    }

    private fun isDarkActive(): Boolean = when (repo.darkModePref) {
        "dark" -> true
        "light" -> false
        else -> (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    }

    private fun palette(): M3Palette = HubM3Themes.getPalette(this, repo.seasonThemePref, isDarkActive())

    // ==================== MATERIAL 3 SHELL + ANDROID 15 INSETS ====================

    private fun buildMaterial3Shell() {
        rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
        }
        topAppBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            elevation = dp(1f).toFloat()
        }
        swipeRefresh = SwipeRefreshLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            setOnRefreshListener { triggerLiveSync(showToast = true) }
        }
        contentHost = FrameLayout(this).apply {
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        }
        swipeRefresh.addView(contentHost)

        bottomNavBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            elevation = dp(6f).toFloat()
        }

        rootLayout.addView(topAppBar)
        rootLayout.addView(swipeRefresh)
        rootLayout.addView(bottomNavBar)
        setContentView(rootLayout)
    }

    private fun setupEdgeToEdgeInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(rootLayout) { _, insets ->
            val sys = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            sysTopPx = sys.top
            sysBottomPx = sys.bottom
            sysLeftPx = sys.left
            sysRightPx = sys.right
            applyInsets()
            insets
        }
        ViewCompat.requestApplyInsets(rootLayout)
    }

    private fun applyInsets() {
        topAppBar.setPadding(
            dp(16f) + sysLeftPx,
            sysTopPx + dp(10f),
            dp(14f) + sysRightPx,
            dp(10f),
        )
        bottomNavBar.setPadding(
            dp(8f) + sysLeftPx,
            dp(8f),
            dp(8f) + sysRightPx,
            sysBottomPx + dp(8f),
        )
    }

    private fun setupSmartBack() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (activeTab != HubTab.APPS) {
                    activeTab = HubTab.APPS
                    renderAll()
                    return
                }
                val now = System.currentTimeMillis()
                if (now - lastBackPressMs < 2000L) {
                    finish()
                } else {
                    lastBackPressMs = now
                    toast("ထွက်ရန် နောက်တစ်ကြိမ် Back နှိပ်ပါ · Press Back again to exit")
                }
            }
        })
    }

    // ==================== LIVE SYNC TRIGGER ====================

    private fun triggerLiveSync(showToast: Boolean) {
        if (isSyncing) return
        isSyncing = true
        swipeRefresh.isRefreshing = true
        bgExecutor.execute {
            val res = repo.syncLiveCatalog()
            if (res.newNotifications.isNotEmpty() && repo.notificationsEnabled) {
                HubNotificationHelper.showSystemNotifications(this, res.newNotifications)
            }
            mainHandler.post {
                isSyncing = false
                swipeRefresh.isRefreshing = false
                lastSync = res
                renderAll()
                if (showToast) {
                    val msg = when {
                        res.newNotifications.isNotEmpty() -> "🎉 ${res.newNotifications.size} new alert(s) found!"
                        res.liveSynced -> "✅ Synced (${res.apps.size} apps · ${res.totalReleasesCount} releases)"
                        else -> "Offline cache loaded"
                    }
                    toast(msg)
                }
            }
        }
    }

    // ==================== MAIN MATERIAL 3 RENDERER ====================

    private fun renderAll() {
        val p = palette()
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = !p.isDark
            isAppearanceLightNavigationBars = !p.isDark
        }
        rootLayout.setBackgroundColor(p.background)
        swipeRefresh.setColorSchemeColors(p.primary)

        renderTopAppBar(p)
        renderM3BottomBar(p)

        contentHost.removeAllViews()
        val bodyView: View = when (activeTab) {
            HubTab.APPS -> buildAppsScreen(p)
            HubTab.UPDATES -> buildUpdatesScreen(p)
            HubTab.ALERTS -> buildAlertsScreen(p)
            HubTab.SETTINGS -> buildSettingsScreen(p)
        }
        contentHost.addView(
            bodyView,
            FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT),
        )
        applyInsets()
    }

    private fun renderTopAppBar(p: M3Palette) {
        topAppBar.setBackgroundColor(p.surface)
        topAppBar.removeAllViews()

        topAppBar.addView(ImageView(this).apply {
            setImageResource(R.drawable.neko_hub_icon)
            scaleType = ImageView.ScaleType.CENTER_CROP
            clipToOutline = true
            background = m3Bg(p.primaryContainer, 12f)
            layoutParams = LinearLayout.LayoutParams(dp(38f), dp(38f)).apply { marginEnd = dp(12f) }
        })

        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        titleCol.addView(TextView(this).apply {
            text = "Neko Hub ${p.emoji}"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 19f)
            setTextColor(p.onSurface)
            paint.isFakeBoldText = true
        })
        val syncStamp = if (repo.lastSyncMs > 0L) {
            val tm = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(repo.lastSyncMs))
            "Auto-Discovery Live · $tm"
        } else "Syncing Neko Ecosystem…"
        titleCol.addView(TextView(this).apply {
            text = syncStamp
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(p.onSurfaceVariant)
        })
        topAppBar.addView(titleCol)

        // Notification Bell Button with live unread badge
        val unread = repo.unreadCount()
        topAppBar.addView(TextView(this).apply {
            text = if (unread > 0) "🔔 $unread" else "🔔"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(if (unread > 0) Color.WHITE else p.onSurface)
            paint.isFakeBoldText = unread > 0
            setPadding(dp(11f), dp(7f), dp(11f), dp(7f))
            background = m3Bg(if (unread > 0) Color.parseColor("#DC2626") else p.surfaceContainerHigh, 99f)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                marginEnd = dp(8f)
            }
            setOnClickListener {
                activeTab = HubTab.ALERTS
                renderAll()
            }
        })

        // Refresh Action Button
        topAppBar.addView(TextView(this).apply {
            text = "↻"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
            setTextColor(p.onPrimaryContainer)
            paint.isFakeBoldText = true
            setPadding(dp(11f), dp(5f), dp(11f), dp(5f))
            background = m3Bg(p.primaryContainer, 99f)
            setOnClickListener { triggerLiveSync(showToast = true) }
        })
    }

    /**
     * Authentic Material 3 NavigationBar with active capsule indicator pill (64dp × 30dp).
     */
    private fun renderM3BottomBar(p: M3Palette) {
        bottomNavBar.setBackgroundColor(p.surfaceContainer)
        bottomNavBar.removeAllViews()

        val updatesCnt = lastSync?.apps?.count { it.hasUpdateForChannel(repo.activeChannel) } ?: 0
        val unreadCnt = repo.unreadCount()

        val tabs = listOf(
            Triple(HubTab.APPS, "📱", "Apps"),
            Triple(HubTab.UPDATES, "⬇️", if (updatesCnt > 0) "Updates ($updatesCnt)" else "Updates"),
            Triple(HubTab.ALERTS, "🔔", if (unreadCnt > 0) "Alerts ($unreadCnt)" else "Alerts"),
            Triple(HubTab.SETTINGS, "⚙️", "Settings"),
        )
        tabs.forEach { (tab, icon, label) ->
            val selected = activeTab == tab
            val item = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                setOnClickListener {
                    activeTab = tab
                    renderAll()
                }
            }
            val pill = TextView(this).apply {
                text = icon
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
                background = if (selected) m3Bg(p.primaryContainer, 99f) else null
                layoutParams = LinearLayout.LayoutParams(dp(62f), dp(30f)).apply { bottomMargin = dp(3f) }
            }
            item.addView(pill)
            item.addView(TextView(this).apply {
                text = label
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTextColor(if (selected) p.onSurface else p.onSurfaceVariant)
                paint.isFakeBoldText = selected
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
            })
            bottomNavBar.addView(item)
        }
    }

    // ==================== TAB 1: DISCOVER & INSTALL APPS (MATERIAL 3) ====================

    private fun buildAppsScreen(p: M3Palette): View {
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(8f), dp(16f), dp(24f))
        }

        // 1. Material 3 Segmented Button (Android Phone Mode vs Tablet Mode)
        val segContainer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            background = m3Bg(p.surfaceContainerHigh, 99f, p.outlineVariant, 1f)
            setPadding(dp(4f), dp(4f), dp(4f), dp(4f))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(12f)
            }
        }
        fun segOption(mode: String, label: String): TextView {
            val active = repo.deviceMode == mode
            return TextView(this).apply {
                text = if (active) "✓ $label" else label
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTextColor(if (active) p.onPrimary else p.onSurfaceVariant)
                typeface = myanmarTypeface
                paint.isFakeBoldText = active
                setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
                background = if (active) m3Bg(p.primary, 99f) else null
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                setOnClickListener {
                    repo.deviceMode = mode
                    renderAll()
                }
            }
        }
        segContainer.addView(segOption("phone", "📱 Phone Apps"))
        segContainer.addView(segOption("tablet", "📲 Tablet Suite"))
        col.addView(segContainer)

        // 2. Material 3 Channel Filter Chips (Alpha Stable · Beta · Nightly) + Guide Toggle
        val chipScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(10f)
            }
        }
        val chipRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        listOf(
            Triple("alpha-stable", "🟢 Alpha Stable", "နေ့စဉ်သုံး · စိတ်အချရဆုံး"),
            Triple("alpha-beta", "🟡 Alpha Beta", "Feature အသစ် ကြိုစမ်း"),
            Triple("alpha-nightly", "🟣 Alpha Nightly", "Developer စမ်းသပ်မှု"),
        ).forEach { (id, lbl, _) ->
            val sel = repo.activeChannel == id
            chipRow.addView(TextView(this).apply {
                text = lbl
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(if (sel) p.onPrimaryContainer else p.onSurfaceVariant)
                paint.isFakeBoldText = sel
                setPadding(dp(14f), dp(8f), dp(14f), dp(8f))
                background = m3Bg(
                    if (sel) p.primaryContainer else p.surfaceContainer,
                    12f,
                    if (sel) p.primary else p.outlineVariant,
                    if (sel) 1.5f else 1f,
                )
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    marginEnd = dp(8f)
                }
                setOnClickListener {
                    repo.activeChannel = id
                    renderAll()
                }
            })
        }
        chipRow.addView(TextView(this).apply {
            text = if (showChannelGuide) "❓ Hide Guide" else "❓ ဘာကွာလဲ"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(p.primary)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
            setPadding(dp(12f), dp(8f), dp(12f), dp(8f))
            background = m3Bg(p.surfaceContainer, 12f, p.outlineVariant, 1f)
            setOnClickListener {
                showChannelGuide = !showChannelGuide
                renderAll()
            }
        })
        chipScroll.addView(chipRow)
        col.addView(chipScroll)

        // Plain-language Channel Guide Card (when toggled)
        if (showChannelGuide) {
            val guideCard = m3Card(p)
            guideCard.addView(TextView(this).apply {
                text = "🧭 Release Channel လမ်းညွှန် (သာမန် User များအတွက်)"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
                setTextColor(p.onSurface)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                setPadding(0, 0, 0, dp(6f))
            })
            guideCard.addView(TextView(this).apply {
                text = "🟢 Alpha Stable — စမ်းသပ်ပြီးသား စိတ်အချရဆုံး (သာမန်အသုံးပြုသူတိုင်း ဒါကိုရွေးပါ)\n" +
                    "🟡 Alpha Beta — Feature အသစ်တွေကို သူများထက်အရင် စမ်းသုံးလိုသူများအတွက်\n" +
                    "🟣 Alpha Nightly — Developer နောက်ဆုံးကုဒ် စမ်းသပ်မှု (Backup လုပ်ထားပါ)"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(p.onSurfaceVariant)
                typeface = myanmarTypeface
                setLineSpacing(dp(3f).toFloat(), 1.15f)
            })
            col.addView(guideCard)
        }

        // 3. Seasonal + Auto-Discovery Banner
        val banner = m3Card(p, p.primaryContainer)
        val syncData = lastSync
        banner.addView(TextView(this).apply {
            text = "${p.emoji} Neko Ecosystem · ${if (repo.deviceMode == "phone") "Android Phone" else "Android Tablet"} Mode"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
            setTextColor(p.onPrimaryContainer)
            paint.isFakeBoldText = true
        })
        banner.addView(TextView(this).apply {
            val count = syncData?.apps?.size ?: 0
            text = "App အသစ်တိုးလိုက်တိုင်း အလိုအလျောက် စာရင်းတိုးပြီး Notification ပေးနေပါသည် · Tracked: $count apps"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(p.onPrimaryContainer)
            typeface = myanmarTypeface
            setPadding(0, dp(3f), 0, 0)
        })
        col.addView(banner)

        // 4. App Cards
        val allApps = syncData?.apps.orEmpty()
        val filteredApps = if (repo.deviceMode == "phone") {
            allApps.filter { it.supportsPhone || it.primaryAndroidMode == "phone" }
        } else {
            allApps
        }

        if (filteredApps.isEmpty()) {
            val loadingCard = m3Card(p)
            loadingCard.addView(TextView(this).apply {
                text = if (isSyncing) "🔄 Syncing live Neko Ecosystem catalog…" else "No apps found — swipe down to refresh."
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                setTextColor(p.onSurfaceVariant)
                gravity = Gravity.CENTER
                setPadding(0, dp(24f), 0, dp(24f))
            })
            col.addView(loadingCard)
        } else {
            filteredApps.forEach { app -> col.addView(buildM3AppCard(app, p)) }
        }

        scroll.addView(col)
        return scroll
    }

    private fun buildM3AppCard(app: HubAppItem, p: M3Palette): View {
        val card = m3Card(p)
        val targetVer = app.versionForChannel(repo.activeChannel)
        val downloadUrl = app.urlForChannel(repo.activeChannel)
        val isApk = downloadUrl.endsWith(".apk", ignoreCase = true)
        val installed = app.installedVersion
        val hasUpdate = app.hasUpdateForChannel(repo.activeChannel)

        // Header Row: App Icon + Title/Badges + Version Pill
        val top = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val iconImg = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            clipToOutline = true
            background = m3Bg(p.surfaceContainerHigh, 16f)
            layoutParams = LinearLayout.LayoutParams(dp(54f), dp(54f)).apply { marginEnd = dp(12f) }
        }
        bindAppIcon(iconImg, app)
        top.addView(iconImg)

        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        val titleRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        titleRow.addView(TextView(this).apply {
            text = app.name
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16.5f)
            setTextColor(p.onSurface)
            paint.isFakeBoldText = true
        })
        if (app.isNewlyDiscovered) {
            titleRow.addView(TextView(this).apply {
                text = "✨ NEW"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                setTextColor(Color.WHITE)
                paint.isFakeBoldText = true
                setPadding(dp(7f), dp(2f), dp(7f), dp(2f))
                background = m3Bg(Color.parseColor("#EC4899"), 99f)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    marginStart = dp(6f)
                }
            })
        }
        titleCol.addView(titleRow)
        titleCol.addView(TextView(this).apply {
            text = app.taglineMy.ifBlank { app.taglineEn }
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTextColor(p.onSurfaceVariant)
            typeface = myanmarTypeface
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            setPadding(0, dp(2f), 0, 0)
        })
        top.addView(titleCol)
        card.addView(top)

        // Status Badges Row (Installed / Update Available / Latest Version / Size)
        val badgeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(10f), 0, dp(8f))
        }
        fun smallBadge(txt: String, bg: Int, fg: Int) {
            badgeRow.addView(TextView(this).apply {
                text = txt
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTextColor(fg)
                paint.isFakeBoldText = true
                setPadding(dp(9f), dp(4f), dp(9f), dp(4f))
                background = m3Bg(bg, 99f)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    marginEnd = dp(6f)
                }
            })
        }
        smallBadge("v$targetVer", p.primaryContainer, p.onPrimaryContainer)
        if (app.stableSize.isNotBlank()) {
            smallBadge(app.stableSize, p.surfaceContainerHigh, p.onSurfaceVariant)
        }
        when {
            hasUpdate -> smallBadge("⬆️ Update ($installed → $targetVer)", Color.parseColor("#FEF3C7"), Color.parseColor("#92400E"))
            installed != null -> smallBadge("✓ Installed v$installed", p.secondaryContainer, p.onSecondaryContainer)
            else -> smallBadge("Ready to Install", p.surfaceContainerHigh, p.onSurfaceVariant)
        }
        card.addView(badgeRow)

        // Release notes snippet
        val notesTxt = app.notesMy.ifBlank { app.notesEn }
        if (notesTxt.isNotBlank()) {
            card.addView(TextView(this).apply {
                text = notesTxt
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(p.onSurfaceVariant)
                typeface = myanmarTypeface
                maxLines = 2
                ellipsize = TextUtils.TruncateAt.END
                setPadding(0, 0, 0, dp(10f))
            })
        }

        // Inline Live Download Progress Bar (when downloading this app's APK!)
        val dlPct = activeDownloadPct[app.id]
        if (dlPct != null) {
            card.addView(TextView(this).apply {
                text = activeDownloadLabel[app.id] ?: "Downloading $dlPct%…"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(p.primary)
                paint.isFakeBoldText = true
            })
            card.addView(ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
                max = 100
                progress = dlPct
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(8f)).apply {
                    topMargin = dp(4f)
                    bottomMargin = dp(10f)
                }
            })
        }

        // Material 3 Action Buttons Row (Filled Primary + Tonal Secondary)
        val btnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val primaryLabel = when {
            dlPct != null -> "⏳ $dlPct%"
            hasUpdate && isApk -> "⬆️ Update v$targetVer"
            installed != null -> "🚀 Open ${app.name}"
            isApk -> "⬇️ Install APK"
            else -> "🌐 Open Web App"
        }
        val primaryBtn = m3FilledButton(primaryLabel, p) {
            when {
                dlPct != null -> Unit
                hasUpdate && isApk -> startApkDownloadAndInstall(app.id, app.name, downloadUrl, "${app.id}_$targetVer.apk")
                installed != null -> launchInstalledApp(app.packageName, app.name)
                isApk -> startApkDownloadAndInstall(app.id, app.name, downloadUrl, "${app.id}_$targetVer.apk")
                else -> openExternalUrl(resolveWebUrl(downloadUrl, app.webLaunchUrl))
            }
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8f) }
        }
        btnRow.addView(primaryBtn)

        // Version Switcher Material Bottom Sheet button
        btnRow.addView(m3TonalButton("🔀 Versions", p) {
            showVersionSwitcherSheet(app, p)
        })
        card.addView(btnRow)

        return card
    }

    private fun bindAppIcon(img: ImageView, app: HubAppItem) {
        when (app.id) {
            "neko-mobile" -> { img.setImageResource(R.drawable.icon_nekomobile); return }
            "neko-keyboard" -> { img.setImageResource(R.drawable.icon_nekokeyboard); return }
            "neko-hub" -> { img.setImageResource(R.drawable.neko_hub_icon); return }
        }
        val url = app.iconUrl
        if (url.endsWith(".png", true) || url.endsWith(".jpg", true) || url.endsWith(".webp", true)) {
            val cached = iconCache[url]
            if (cached != null) {
                img.setImageBitmap(cached)
                return
            }
            img.setImageResource(R.drawable.neko_hub_icon)
            bgExecutor.execute {
                try {
                    val bmp = URL(url).openStream().use { BitmapFactory.decodeStream(it) }
                    if (bmp != null) {
                        iconCache[url] = bmp
                        mainHandler.post { img.setImageBitmap(bmp) }
                    }
                } catch (_: Exception) {
                    // keep fallback icon
                }
            }
        } else {
            img.setImageResource(R.drawable.neko_hub_icon)
        }
    }

    // ==================== TAB 2: UPDATES & INSTALLED APPS ====================

    private fun buildUpdatesScreen(p: M3Palette): View {
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(8f), dp(16f), dp(24f))
        }

        val sync = lastSync
        val hubCur = repo.getCurrentHubVersion()
        val hubLatest = sync?.hubLatestVersion ?: hubCur
        val hubHasUpdate = HubAppItem.compareSemver(hubLatest, hubCur) > 0

        // Neko Hub Self-Status Card
        val selfCard = m3Card(p, if (hubHasUpdate) p.primaryContainer else p.surfaceContainer)
        selfCard.addView(TextView(this).apply {
            text = if (hubHasUpdate) "⬆️ Neko Hub Update Ready: v$hubCur → v$hubLatest" else "✅ Neko Hub is Up to Date (v$hubCur)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
            setTextColor(if (hubHasUpdate) p.onPrimaryContainer else p.onSurface)
            paint.isFakeBoldText = true
        })
        selfCard.addView(TextView(this).apply {
            text = "Background auto-discovery checks every ${repo.bgSyncIntervalHours}h for new apps & updates."
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(if (hubHasUpdate) p.onPrimaryContainer else p.onSurfaceVariant)
            setPadding(0, dp(3f), 0, dp(10f))
        })
        val selfBtns = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        if (hubHasUpdate && sync != null) {
            selfBtns.addView(m3FilledButton("⬇️ Update Neko Hub v$hubLatest", p) {
                startApkDownloadAndInstall("neko-hub", "Neko Hub", sync.hubLatestApkUrl, "Neko-Hub_${hubLatest}_Android.apk")
            }.apply { layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8f) } })
        }
        selfBtns.addView(m3TonalButton("🔄 Check All Updates Now", p) { triggerLiveSync(showToast = true) }.apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        selfCard.addView(selfBtns)
        col.addView(selfCard)

        val apps = sync?.apps.orEmpty()
        val withUpdates = apps.filter { it.hasUpdateForChannel(repo.activeChannel) }
        val installedUpToDate = apps.filter { it.installedVersion != null && !it.hasUpdateForChannel(repo.activeChannel) }

        col.addView(sectionHeader("⬆️ Available Updates (${withUpdates.size})", p))
        if (withUpdates.isEmpty()) {
            val okCard = m3Card(p)
            okCard.addView(TextView(this).apply {
                text = "🎉 ထည့်သွင်းထားသော Neko App များအားလုံး နောက်ဆုံးဗားရှင်းဖြစ်နေပါပြီ!"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTextColor(p.onSurfaceVariant)
                typeface = myanmarTypeface
            })
            col.addView(okCard)
        } else {
            withUpdates.forEach { app -> col.addView(buildM3AppCard(app, p)) }
        }

        col.addView(sectionHeader("✅ Installed on This Device (${installedUpToDate.size})", p))
        if (installedUpToDate.isEmpty()) {
            val emptyCard = m3Card(p)
            emptyCard.addView(TextView(this).apply {
                text = "Apps Tab မှ NekoMobile နှင့် Neko Keyboard ကို Install လုပ်ထားနိုင်ပါသည်။"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setTextColor(p.onSurfaceVariant)
                typeface = myanmarTypeface
            })
            col.addView(emptyCard)
        } else {
            installedUpToDate.forEach { app -> col.addView(buildM3AppCard(app, p)) }
        }

        scroll.addView(col)
        return scroll
    }

    // ==================== TAB 3: NOTIFICATION CENTER (ALERTS) ====================

    private fun buildAlertsScreen(p: M3Palette): View {
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(8f), dp(16f), dp(24f))
        }

        val notis = repo.loadNotifications()
        val hdrRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(10f) }
        }
        hdrRow.addView(TextView(this).apply {
            text = "🔔 Notifications (${notis.size})"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16.5f)
            setTextColor(p.onSurface)
            paint.isFakeBoldText = true
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        if (notis.any { !it.read }) {
            hdrRow.addView(m3TonalButton("✓ Mark All Read", p) {
                repo.markAllNotificationsRead()
                renderAll()
            }.apply { layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(6f) } })
        }
        if (notis.isNotEmpty()) {
            hdrRow.addView(m3TonalButton("🗑", p) {
                repo.clearNotifications()
                renderAll()
            })
        }
        col.addView(hdrRow)

        // Android 13 Notification Permission Card if not yet granted
        if (!HubNotificationHelper.hasNotificationPermission(this) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val permCard = m3Card(p, p.primaryContainer)
            permCard.addView(TextView(this).apply {
                text = "🔔 Enable Android Push Notifications"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
                setTextColor(p.onPrimaryContainer)
                paint.isFakeBoldText = true
            })
            permCard.addView(TextView(this).apply {
                text = "App အသစ်ထွက်တိုင်းနှင့် Update အသစ်ရှိတိုင်း ဖုန်း Status Bar မှာ အလိုအလျောက် Noti တက်အောင် ခွင့်ပြုပေးပါ။"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(p.onPrimaryContainer)
                typeface = myanmarTypeface
                setPadding(0, dp(3f), 0, dp(8f))
            })
            permCard.addView(m3FilledButton("Allow Notifications", p) {
                requestNotiPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            })
            col.addView(permCard)
        }

        if (notis.isEmpty()) {
            val empty = m3Card(p)
            empty.addView(TextView(this).apply {
                text = "✨ Notification အသစ် မရှိသေးပါ — App အသစ် သို့မဟုတ် Update ထွက်လာတာနဲ့ ဒီနေရာမှာ အလိုအလျောက် ပေါ်လာပါမည်!"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTextColor(p.onSurfaceVariant)
                typeface = myanmarTypeface
                setPadding(0, dp(12f), 0, dp(12f))
            })
            col.addView(empty)
        } else {
            val fmt = SimpleDateFormat("MMM d · HH:mm", Locale.getDefault())
            notis.forEach { n ->
                val card = m3Card(p, if (!n.read) p.primaryContainer else p.surfaceContainer)
                card.setOnClickListener {
                    n.read = true
                    repo.saveNotifications(notis)
                    activeTab = if (n.type == HubNotiType.UPDATE) HubTab.UPDATES else HubTab.APPS
                    renderAll()
                }
                val row = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                }
                row.addView(TextView(this).apply {
                    text = n.title
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
                    setTextColor(if (!n.read) p.onPrimaryContainer else p.onSurface)
                    typeface = myanmarTypeface
                    paint.isFakeBoldText = true
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                })
                if (!n.read) {
                    row.addView(TextView(this).apply {
                        text = "NEW"
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 9.5f)
                        setTextColor(Color.WHITE)
                        paint.isFakeBoldText = true
                        setPadding(dp(7f), dp(2f), dp(7f), dp(2f))
                        background = m3Bg(p.primary, 99f)
                    })
                }
                card.addView(row)
                card.addView(TextView(this).apply {
                    text = n.body
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                    setTextColor(if (!n.read) p.onPrimaryContainer else p.onSurfaceVariant)
                    typeface = myanmarTypeface
                    setPadding(0, dp(4f), 0, dp(4f))
                })
                card.addView(TextView(this).apply {
                    text = fmt.format(Date(n.timestampMs))
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                    setTextColor(p.onSurfaceVariant)
                })
                col.addView(card)
            }
        }

        scroll.addView(col)
        return scroll
    }

    // ==================== TAB 4: MATERIAL 3 SETTINGS ====================

    private fun buildSettingsScreen(p: M3Palette): View {
        val scroll = ScrollView(this).apply { isFillViewport = true }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16f), dp(8f), dp(16f), dp(28f))
        }

        // Notifications & Background Auto-Discovery Card
        val notiCard = m3Card(p)
        notiCard.addView(sectionHeader("🔔 Notifications & Auto-Discovery", p))
        notiCard.addView(m3SwitchRow(
            "Background App & Update Alerts",
            "App အသစ်တိုးတိုင်းနှင့် Update ထွက်တိုင်း အလိုအလျောက် Noti ပေးမယ်",
            repo.notificationsEnabled,
            p,
        ) { on ->
            repo.notificationsEnabled = on
            HubSyncWorker.schedule(this, if (on) repo.bgSyncIntervalHours else 0L)
            if (on && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !HubNotificationHelper.hasNotificationPermission(this)) {
                requestNotiPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        })
        notiCard.addView(TextView(this).apply {
            text = "Background Check Interval"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTextColor(p.onSurfaceVariant)
            setPadding(0, dp(8f), 0, dp(6f))
        })
        val intRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        listOf(1L to "1h", 6L to "6h", 12L to "12h", 24L to "24h").forEach { (hrs, lbl) ->
            val active = repo.bgSyncIntervalHours == hrs
            intRow.addView(TextView(this).apply {
                text = lbl
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(if (active) p.onPrimary else p.onSurface)
                paint.isFakeBoldText = active
                setPadding(dp(12f), dp(8f), dp(12f), dp(8f))
                background = m3Bg(if (active) p.primary else p.surfaceContainerHigh, 12f)
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) }
                setOnClickListener {
                    repo.bgSyncIntervalHours = hrs
                    if (repo.notificationsEnabled) HubSyncWorker.schedule(this@MainActivity, hrs)
                    toast("⏱ Background check set to every ${hrs}h")
                    renderAll()
                }
            })
        }
        notiCard.addView(intRow)
        col.addView(notiCard)

        // Material 3 Theme & Seasonal Appearance Card
        val themeCard = m3Card(p)
        themeCard.addView(sectionHeader("🎨 Material 3 & Seasonal Theme", p))
        val seasonScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            setPadding(0, 0, 0, dp(10f))
        }
        val seasonRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val seasons = mutableListOf(
            "auto" to "🎄 Auto Seasonal",
            "christmas" to "🎄 Christmas",
            "sakura" to "🌸 Sakura",
            "thingyan" to "💦 Thingyan",
            "thadingyut" to "🏮 Thadingyut",
            "studio" to "✨ Studio",
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            seasons.add(1, "material_you" to "🎨 Material You")
        }
        seasons.forEach { (id, lbl) ->
            val sel = repo.seasonThemePref == id
            seasonRow.addView(TextView(this).apply {
                text = lbl
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(if (sel) p.onPrimaryContainer else p.onSurfaceVariant)
                paint.isFakeBoldText = sel
                setPadding(dp(12f), dp(8f), dp(12f), dp(8f))
                background = m3Bg(if (sel) p.primaryContainer else p.surfaceContainerHigh, 12f, if (sel) p.primary else null, 1.5f)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(7f) }
                setOnClickListener {
                    repo.seasonThemePref = id
                    renderAll()
                }
            })
        }
        seasonScroll.addView(seasonRow)
        themeCard.addView(seasonScroll)

        // Light / Dark / System Mode
        val dmRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        listOf("system" to "🌗 System", "light" to "☀️ Light", "dark" to "🌙 Dark").forEach { (id, lbl) ->
            val active = repo.darkModePref == id
            dmRow.addView(TextView(this).apply {
                text = lbl
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(if (active) p.onPrimary else p.onSurface)
                paint.isFakeBoldText = active
                setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
                background = m3Bg(if (active) p.primary else p.surfaceContainerHigh, 12f)
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6f) }
                setOnClickListener {
                    repo.darkModePref = id
                    renderAll()
                }
            })
        }
        themeCard.addView(dmRow)
        col.addView(themeCard)

        // Ecosystem Links Card
        val aboutCard = m3Card(p)
        aboutCard.addView(sectionHeader("🌐 Neko Ecosystem", p))
        aboutCard.addView(m3TonalButton("🌐 Open Neko Hub Web Portal", p) {
            openExternalUrl(HubCatalogRepository.WEB_HUB_URL)
        }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8f) }
        })
        aboutCard.addView(m3TonalButton("🧪 Send Test Notification", p) {
            val testNoti = HubNotificationItem(
                id = "test_${System.currentTimeMillis()}",
                type = HubNotiType.NEW_APP,
                appId = "neko-mobile",
                title = "🔔 Neko Hub Notifications Active ✓",
                body = "App အသစ်ထွက်တိုင်းနှင့် Update ရှိတိုင်း ယခုလို အလိုအလျောက် အသိပေးပါမည်!",
                timestampMs = System.currentTimeMillis(),
            )
            HubNotificationHelper.showSystemNotifications(this, listOf(testNoti))
            toast("🔔 Test notification sent!")
        }.apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        })
        aboutCard.addView(TextView(this).apply {
            text = "Neko Hub v${repo.getCurrentHubVersion()} · Native Material Design 3 Android"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(p.onSurfaceVariant)
            gravity = Gravity.CENTER
            setPadding(0, dp(12f), 0, 0)
        })
        col.addView(aboutCard)

        scroll.addView(col)
        return scroll
    }

    // ==================== MATERIAL 3 BOTTOM SHEET VERSION SWITCHER ====================

    private fun showVersionSwitcherSheet(app: HubAppItem, p: M3Palette) {
        val sheet = BottomSheetDialog(this)
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(p.surfaceContainer)
            setPadding(dp(20f), dp(18f), dp(20f), dp(24f) + sysBottomPx)
        }
        container.addView(TextView(this).apply {
            text = "🔀 Switch Version · ${app.name}"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            setTextColor(p.onSurface)
            paint.isFakeBoldText = true
        })
        container.addView(TextView(this).apply {
            text = "ကြိုက်နှစ်သက်ရာ ဗားရှင်း (Upgrade / Rollback) ကို ရွေးချယ်တပ်ဆင်နိုင်ပါသည်။"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTextColor(p.onSurfaceVariant)
            typeface = myanmarTypeface
            setPadding(0, dp(3f), 0, dp(14f))
        })

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(340f))
        }
        val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val entries = app.history
        if (entries.isEmpty()) {
            list.addView(TextView(this).apply {
                text = "Current version: v${app.latestStableVersion}"
                setTextColor(p.onSurfaceVariant)
            })
        } else {
            entries.forEach { ver ->
                val row = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
                    background = m3Bg(p.surfaceContainerHigh, 16f)
                    layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8f) }
                }
                val info = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8f) }
                }
                info.addView(TextView(this).apply {
                    text = "v${ver.version} · ${ver.channel}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                    setTextColor(p.onSurface)
                    paint.isFakeBoldText = true
                })
                info.addView(TextView(this).apply {
                    text = "${ver.date} · ${ver.size} — ${ver.summary}"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                    setTextColor(p.onSurfaceVariant)
                    typeface = myanmarTypeface
                    maxLines = 2
                })
                row.addView(info)
                val isApk = ver.downloadUrl.endsWith(".apk", true)
                row.addView(m3FilledButton(if (isApk) "Install" else "View", p) {
                    sheet.dismiss()
                    if (isApk) {
                        startApkDownloadAndInstall(app.id, app.name, ver.downloadUrl, "${app.id}_${ver.version}.apk", ver.sha256)
                    } else {
                        openExternalUrl(ver.downloadUrl.ifBlank { ver.releaseUrl })
                    }
                })
                list.addView(row)
            }
        }
        scroll.addView(list)
        container.addView(scroll)
        sheet.setContentView(container)
        sheet.show()
    }

    // ==================== NATIVE APK DOWNLOAD & INSTALL ====================

    private fun startApkDownloadAndInstall(
        appId: String,
        appName: String,
        url: String,
        fileName: String,
        expectedSha256: String = "",
    ) {
        if (url.isBlank()) {
            toast("Download link not available yet")
            return
        }
        activeDownloadPct[appId] = 1
        activeDownloadLabel[appId] = "Downloading $appName…"
        renderAll()

        bgExecutor.execute {
            val outcome = ApkDownloaderInstaller.downloadApk(this, url, fileName, expectedSha256) { pct, dlMb, totMb ->
                activeDownloadPct[appId] = pct
                activeDownloadLabel[appId] = String.format("Downloading %s… %.1f / %.1f MB (%d%%)", appName, dlMb, totMb, pct)
                mainHandler.post { renderAll() }
            }
            mainHandler.post {
                activeDownloadPct.remove(appId)
                activeDownloadLabel.remove(appId)
                renderAll()
                if (outcome.file != null) {
                    toast("✅ Downloaded $appName — launching installer…")
                    val launched = ApkDownloaderInstaller.launchSystemPackageInstaller(this, outcome.file)
                    if (!launched) {
                        pendingInstallApk = outcome.file
                        toast("Please allow 'Install unknown apps' for Neko Hub, then return!")
                    }
                } else {
                    toast("Download failed: ${outcome.error}")
                }
            }
        }
    }

    private fun launchInstalledApp(pkg: String, name: String) {
        val intent = packageManager.getLaunchIntentForPackage(pkg)
        if (intent != null) {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(intent)
        } else {
            toast("$name ကို ဖွင့်မရပါ")
        }
    }

    private fun resolveWebUrl(url: String, fallback: String): String {
        val raw = url.ifBlank { fallback }
        return when {
            raw.startsWith("http") -> raw
            raw.startsWith("../") -> "https://htetofficial.github.io/nekofolio/" + raw.removePrefix("../")
            else -> HubCatalogRepository.WEB_HUB_URL
        }
    }

    private fun openExternalUrl(url: String) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            })
        } catch (_: Exception) {
            toast("Could not open link")
        }
    }

    // ==================== MATERIAL 3 PRIMITIVES ====================

    private fun m3Bg(fill: Int, radiusDp: Float, stroke: Int? = null, strokeDp: Float = 1f): GradientDrawable =
        GradientDrawable().apply {
            cornerRadius = dp(radiusDp).toFloat()
            setColor(fill)
            if (stroke != null) setStroke(dp(strokeDp), stroke)
        }

    private fun m3Card(p: M3Palette, bgColor: Int = p.surfaceContainer): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(16f), dp(14f), dp(16f), dp(14f))
        background = m3Bg(bgColor, 22f, p.outlineVariant, 0.8f)
        elevation = dp(1f).toFloat()
        layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
        ).apply { bottomMargin = dp(12f) }
    }

    private fun m3FilledButton(label: String, p: M3Palette, onClick: () -> Unit): TextView = TextView(this).apply {
        text = label
        gravity = Gravity.CENTER
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
        setTextColor(p.onPrimary)
        typeface = myanmarTypeface
        paint.isFakeBoldText = true
        setPadding(dp(16f), dp(11f), dp(16f), dp(11f))
        background = m3Bg(p.primary, 99f)
        setOnClickListener { onClick() }
    }

    private fun m3TonalButton(label: String, p: M3Palette, onClick: () -> Unit): TextView = TextView(this).apply {
        text = label
        gravity = Gravity.CENTER
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        setTextColor(p.onPrimaryContainer)
        typeface = myanmarTypeface
        paint.isFakeBoldText = true
        setPadding(dp(14f), dp(10f), dp(14f), dp(10f))
        background = m3Bg(p.primaryContainer, 99f)
        setOnClickListener { onClick() }
    }

    private fun sectionHeader(title: String, p: M3Palette): TextView = TextView(this).apply {
        text = title
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
        setTextColor(p.onSurface)
        typeface = myanmarTypeface
        paint.isFakeBoldText = true
        setPadding(dp(2f), dp(4f), 0, dp(8f))
    }

    private fun m3SwitchRow(title: String, sub: String, checked: Boolean, p: M3Palette, onToggle: (Boolean) -> Unit): View =
        LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(6f), 0, dp(6f))
            val col = LinearLayout(this@MainActivity).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(10f) }
            }
            col.addView(TextView(this@MainActivity).apply {
                text = title
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                setTextColor(p.onSurface)
                paint.isFakeBoldText = true
            })
            col.addView(TextView(this@MainActivity).apply {
                text = sub
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(p.onSurfaceVariant)
                typeface = myanmarTypeface
            })
            addView(col)
            addView(SwitchCompat(this@MainActivity).apply {
                isChecked = checked
                setOnCheckedChangeListener { _, v -> onToggle(v) }
            })
        }

    private fun toast(msg: String) {
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
    }
}
