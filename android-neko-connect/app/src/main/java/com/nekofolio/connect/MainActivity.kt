package com.nekofolio.connect

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.util.Base64
import android.view.Gravity
import android.view.Menu
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import com.google.android.material.color.DynamicColors
import com.google.android.material.color.MaterialColors
import com.google.android.material.materialswitch.MaterialSwitch
import com.google.android.material.textfield.TextInputEditText
import com.google.android.material.textfield.TextInputLayout
import org.json.JSONObject
import java.io.BufferedReader
import java.io.File
import java.io.FileOutputStream
import java.io.InputStreamReader
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.InetAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.Executors
import javax.crypto.spec.SecretKeySpec

data class ConnectedPeer(
    val id: String,
    val name: String,
    val os: String,
    val via: String,
    val lanIp: String = "",
    val httpPort: Int = 47321,
    val lastSeenMs: Long = System.currentTimeMillis()
)

data class TransferEntry(
    val id: String,
    val direction: String,
    val peer: String,
    val title: String,
    val sizeLabel: String,
    val time: String,
    val savedNote: String = ""
)

data class ClipboardEntry(
    val from: String,
    val text: String,
    val time: String
)

class MainActivity : AppCompatActivity() {

    private enum class NavTab(val id: Int) { CONNECT(1), SHARE(2), CLIPBOARD(3), REMOTE(4) }

    private val bgExec = Executors.newCachedThreadPool()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val prefs by lazy { getSharedPreferences("neko_connect_prefs", MODE_PRIVATE) }

    private lateinit var deviceId: String
    private lateinit var deviceName: String
    private var roomCode: String = ""
    private var roomKey: SecretKeySpec? = null
    private var roomTopic: String = ""
    private var wssStatusText: String = "Connecting E2E Relay…"
    private var activeTab: NavTab = NavTab.CONNECT
    private var slideNumber: Int = 1

    private var mqttClient: AndroidMqttWssClient? = null
    private val peers = ConcurrentHashMap<String, ConnectedPeer>()
    private val transfers = CopyOnWriteArrayList<TransferEntry>()
    private val clipFeed = CopyOnWriteArrayList<ClipboardEntry>()
    private val remoteLogs = CopyOnWriteArrayList<String>()
    private val seenIds = ConcurrentHashMap.newKeySet<String>()
    private val chunkBuffers = ConcurrentHashMap<String, MutableMap<Int, String>>()
    private val chunkTotals = ConcurrentHashMap<String, Triple<Int, String, String>>() // total, name, from

    private var lanServerSocket: ServerSocket? = null
    private var udpRunning = true
    private var myanmarFont: Typeface = Typeface.DEFAULT

    private lateinit var statusLineView: TextView
    private lateinit var contentScroll: ScrollView
    private lateinit var contentContainer: LinearLayout
    private var privacyGuardEnabled = true

    private val requestCameraPerm = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (ok) launchQrScanner() else toast("Camera permission is needed to scan QR codes")
    }

    private val qrScanLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        if (res.resultCode == RESULT_OK) {
            val raw = res.data?.getStringExtra("qr_raw").orEmpty()
            handleScannedQr(raw)
        }
    }

    private val filePickerLauncher = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (uris.isNotEmpty()) sendSelectedFiles(uris)
    }

    private val density get() = resources.displayMetrics.density
    private fun dp(v: Int): Int = (v * density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        DynamicColors.applyToActivityIfAvailable(this)
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)

        myanmarFont = try {
            Typeface.createFromAsset(assets, "fonts/Pyidaungsu-Regular.ttf")
        } catch (_: Exception) {
            Typeface.DEFAULT
        }

        deviceId = prefs.getString("device_id", null) ?: ("and-" + UUID.randomUUID().toString().take(8)).also {
            prefs.edit().putString("device_id", it).apply()
        }
        deviceName = prefs.getString("device_name", null) ?: (Build.MODEL ?: "Android Phone").also {
            prefs.edit().putString("device_name", it).apply()
        }
        roomCode = prefs.getString("room_code", null) ?: (100000..999999).random().toString().also {
            prefs.edit().putString("room_code", it).apply()
        }

        buildRootUi()
        startLocalLanSockets()
        connectEncryptedRoom(roomCode)
    }

    private fun buildRootUi() {
        val surfaceBg = MaterialColors.getColor(this, com.google.android.material.R.attr.colorSurface, Color.WHITE)
        val primaryCol = MaterialColors.getColor(this, com.google.android.material.R.attr.colorPrimary, Color.parseColor("#0066CC"))
        val barBg = MaterialColors.getColor(this, com.google.android.material.R.attr.colorSurfaceContainer, Color.parseColor("#F1F5F9"))

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(surfaceBg)
        }

        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(barBg)
        }
        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        val titleTv = TextView(this).apply {
            text = "Neko Connect"
            textSize = 20f
            typeface = myanmarFont
            setTypeface(myanmarFont, Typeface.BOLD)
            setTextColor(MaterialColors.getColor(this@MainActivity, com.google.android.material.R.attr.colorOnSurface, Color.BLACK))
        }
        statusLineView = TextView(this).apply {
            text = wssStatusText
            textSize = 12f
            setTextColor(primaryCol)
        }
        titleCol.addView(titleTv)
        titleCol.addView(statusLineView)

        val scanTopBtn = makeTonalButton().apply {
            text = "📷 Scan"
            setOnClickListener { openCameraWithPermission() }
        }
        topBar.addView(titleCol)
        topBar.addView(scanTopBtn)

        contentContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(14), dp(16), dp(20))
        }
        contentScroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
            addView(contentContainer)
        }

        val bottomNav = BottomNavigationView(this).apply {
            menu.add(Menu.NONE, NavTab.CONNECT.id, 0, "Connect").setIcon(android.R.drawable.ic_menu_share)
            menu.add(Menu.NONE, NavTab.SHARE.id, 1, "Share").setIcon(android.R.drawable.ic_menu_upload)
            menu.add(Menu.NONE, NavTab.CLIPBOARD.id, 2, "Clipboard").setIcon(android.R.drawable.ic_menu_edit)
            menu.add(Menu.NONE, NavTab.REMOTE.id, 3, "Remote").setIcon(android.R.drawable.ic_media_play)
            setOnItemSelectedListener { item ->
                activeTab = NavTab.entries.firstOrNull { it.id == item.itemId } ?: NavTab.CONNECT
                renderActiveTab()
                true
            }
        }

        root.addView(topBar)
        root.addView(contentScroll)
        root.addView(bottomNav)

        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val sys = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            topBar.setPadding(dp(16) + sys.left, dp(10) + sys.top, dp(16) + sys.right, dp(10))
            bottomNav.setPadding(sys.left, 0, sys.right, sys.bottom)
            insets
        }

        setContentView(root)
        renderActiveTab()
    }

    private fun makeCard(): MaterialCardView {
        return MaterialCardView(this).apply {
            radius = dp(16).toFloat()
            cardElevation = dp(1).toFloat()
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(12)
            }
        }
    }

    private fun cardInner(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(16), dp(16), dp(16), dp(16))
    }

    private fun makeTonalButton(): MaterialButton = MaterialButton(this).apply {
        backgroundTintList = ColorStateList.valueOf(
            MaterialColors.getColor(this@MainActivity, com.google.android.material.R.attr.colorSecondaryContainer, Color.LTGRAY)
        )
        setTextColor(
            MaterialColors.getColor(this@MainActivity, com.google.android.material.R.attr.colorOnSecondaryContainer, Color.BLACK)
        )
    }

    private fun renderActiveTab() {
        statusLineView.text = "$wssStatusText · ${peers.size} peer(s)"
        contentContainer.removeAllViews()
        when (activeTab) {
            NavTab.CONNECT -> renderConnectTab()
            NavTab.SHARE -> renderShareTab()
            NavTab.CLIPBOARD -> renderClipboardTab()
            NavTab.REMOTE -> renderRemoteTab()
        }
    }

    private fun renderConnectTab() {
        val localIp = detectLocalIpv4()
        val ipPart = if (localIp != "127.0.0.1") "&ip=$localIp" else ""
        val qrPayload = "https://htetofficial.github.io/nekofolio/connect/?room=$roomCode$ipPart"

        // Card 1: Scan or Enter Room Code
        val joinCard = makeCard()
        val joinBox = cardInner()
        joinBox.addView(TextView(this).apply {
            text = "Join Another Device (Local or Far)"
            textSize = 16f
            typeface = myanmarFont
            setTypeface(myanmarFont, Typeface.BOLD)
        })
        joinBox.addView(MaterialButton(this).apply {
            text = "📷 Open Camera & Scan QR Code"
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(10)
            }
            setOnClickListener { openCameraWithPermission() }
        })
        val til = TextInputLayout(this).apply {
            hint = "Or enter 6-digit Room Code"
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(10)
            }
        }
        val codeEt = TextInputEditText(this)
        til.addView(codeEt)
        joinBox.addView(til)
        joinBox.addView(makeTonalButton().apply {
            text = "Connect with Code"
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(8)
            }
            setOnClickListener {
                val entered = codeEt.text?.toString()?.filter { it.isDigit() }?.take(6).orEmpty()
                if (entered.length == 6) connectEncryptedRoom(entered) else toast("Enter a 6-digit code")
            }
        })
        joinCard.addView(joinBox)
        contentContainer.addView(joinCard)

        // Card 2: My QR & Code
        val myCard = makeCard()
        val myBox = cardInner().apply { gravity = Gravity.CENTER_HORIZONTAL }
        myBox.addView(TextView(this).apply {
            text = "Room Code: ${roomCode.chunked(3).joinToString(" ")}"
            textSize = 20f
            setTypeface(null, Typeface.BOLD)
        })
        val qrBmp = ConnectCrypto.generateQrBitmap(qrPayload, 440)
        myBox.addView(ImageView(this).apply {
            setImageBitmap(qrBmp)
            layoutParams = LinearLayout.LayoutParams(dp(190), dp(190)).apply {
                topMargin = dp(10)
                bottomMargin = dp(8)
            }
        })
        myBox.addView(TextView(this).apply {
            text = "Device: $deviceName · Local IP: $localIp"
            textSize = 12f
        })
        myBox.addView(MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
            text = "↻ Generate New Code"
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(8)
            }
            setOnClickListener {
                val next = (100000..999999).random().toString()
                connectEncryptedRoom(next)
            }
        })
        myCard.addView(myBox)
        contentContainer.addView(myCard)

        // Card 3: Connected Peers
        val peersCard = makeCard()
        val peersBox = cardInner()
        peersBox.addView(TextView(this).apply {
            text = "Connected & Nearby Devices (${peers.size})"
            textSize = 15f
            setTypeface(null, Typeface.BOLD)
        })
        if (peers.isEmpty()) {
            peersBox.addView(TextView(this).apply {
                text = "No peers yet — scan another device's QR or share Room Code $roomCode."
                textSize = 13f
                setPadding(0, dp(8), 0, 0)
            })
        } else {
            peers.values.forEach { p ->
                val row = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(0, dp(10), 0, dp(4))
                }
                val info = TextView(this).apply {
                    text = "● ${p.name} (${p.os})\n    via ${p.via}${if (p.lanIp.isNotBlank()) " · ${p.lanIp}" else ""}"
                    textSize = 13f
                    layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                }
                val pingBtn = makeTonalButton().apply {
                    text = "Ping"
                    setOnClickListener {
                        sendPacket(JSONObject().put("kind", "share-text").put("text", "👋 Ping from $deviceName"))
                        toast("Ping sent!")
                    }
                }
                row.addView(info)
                row.addView(pingBtn)
                peersBox.addView(row)
            }
        }
        peersCard.addView(peersBox)
        contentContainer.addView(peersCard)
    }

    private fun renderShareTab() {
        val card = makeCard()
        val box = cardInner()
        box.addView(TextView(this).apply {
            text = "Send Files or Messages"
            textSize = 16f
            setTypeface(null, Typeface.BOLD)
        })
        box.addView(MaterialButton(this).apply {
            text = "📦 Pick Files from Phone"
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(10)
            }
            setOnClickListener { filePickerLauncher.launch(arrayOf("*/*")) }
        })
        val til = TextInputLayout(this).apply {
            hint = "Quick Text (Myanmar / English)"
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(10)
            }
        }
        val textEt = TextInputEditText(this)
        til.addView(textEt)
        box.addView(til)
        box.addView(makeTonalButton().apply {
            text = "Send Text"
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(8)
            }
            setOnClickListener {
                val txt = textEt.text?.toString()?.trim().orEmpty()
                if (txt.isEmpty()) return@setOnClickListener
                sendPacket(JSONObject().put("kind", "share-text").put("text", txt))
                transfers.add(0, TransferEntry(UUID.randomUUID().toString(), "Sent Text", "Room", txt.take(70), "${txt.length} chars", nowTime()))
                textEt.setText("")
                renderActiveTab()
            }
        })
        card.addView(box)
        contentContainer.addView(card)

        val histCard = makeCard()
        val histBox = cardInner()
        histBox.addView(TextView(this).apply {
            text = "Transfers (Received files save to Downloads/NekoConnect)"
            textSize = 14f
            setTypeface(null, Typeface.BOLD)
        })
        if (transfers.isEmpty()) {
            histBox.addView(TextView(this).apply {
                text = "No transfers yet."
                setPadding(0, dp(8), 0, 0)
            })
        } else {
            transfers.forEach { t ->
                histBox.addView(TextView(this).apply {
                    text = "${t.direction}: ${t.title}\n${t.peer} · ${t.sizeLabel} · ${t.time}${if (t.savedNote.isNotEmpty()) "\n📁 ${t.savedNote}" else ""}"
                    typeface = myanmarFont
                    textSize = 13f
                    setPadding(0, dp(10), 0, dp(6))
                })
            }
        }
        histCard.addView(histBox)
        contentContainer.addView(histCard)
    }

    private fun renderClipboardTab() {
        val card = makeCard()
        val box = cardInner()
        val guardRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        guardRow.addView(TextView(this).apply {
            text = "OTP / Password Privacy Guard"
            textSize = 14f
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        guardRow.addView(MaterialSwitch(this).apply {
            isChecked = privacyGuardEnabled
            setOnCheckedChangeListener { _, checked -> privacyGuardEnabled = checked }
        })
        box.addView(guardRow)

        val til = TextInputLayout(this).apply {
            hint = "Clipboard content"
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(8)
            }
        }
        val clipEt = TextInputEditText(this)
        til.addView(clipEt)
        box.addView(til)

        val btnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(8), 0, 0)
        }
        btnRow.addView(makeTonalButton().apply {
            text = "Read Clipboard"
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(6) }
            setOnClickListener {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                val txt = cm.primaryClip?.getItemAt(0)?.coerceToText(this@MainActivity)?.toString().orEmpty()
                clipEt.setText(txt)
            }
        })
        btnRow.addView(MaterialButton(this).apply {
            text = "Send"
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            setOnClickListener {
                val txt = clipEt.text?.toString().orEmpty()
                if (txt.isBlank()) return@setOnClickListener
                if (privacyGuardEnabled && (Regex("^\\d{6}$").matches(txt.trim()) || txt.contains("ghp_") || txt.contains("password=", true))) {
                    toast("🛡️ Blocked sensitive OTP / key by Privacy Guard")
                    return@setOnClickListener
                }
                sendPacket(JSONObject().put("kind", "clipboard").put("text", txt))
                clipFeed.add(0, ClipboardEntry(deviceName, txt, nowTime()))
                renderActiveTab()
                toast("📋 Clipboard sent")
            }
        })
        box.addView(btnRow)
        card.addView(box)
        contentContainer.addView(card)

        val feedCard = makeCard()
        val feedBox = cardInner()
        feedBox.addView(TextView(this).apply { text = "Synced Clipboard"; textSize = 15f; setTypeface(null, Typeface.BOLD) })
        clipFeed.forEach { c ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, dp(8), 0, dp(4))
            }
            row.addView(TextView(this).apply {
                text = "${c.from} (${c.time})\n${c.text}"
                typeface = myanmarFont
                textSize = 13f
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            })
            row.addView(MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = "Copy"
                setOnClickListener {
                    val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    cm.setPrimaryClip(ClipData.newPlainText("Neko Connect", c.text))
                    toast("Copied to Android clipboard")
                }
            })
            feedBox.addView(row)
        }
        feedCard.addView(feedBox)
        contentContainer.addView(feedCard)
    }

    private fun renderRemoteTab() {
        val card = makeCard()
        val box = cardInner()
        box.addView(TextView(this).apply {
            text = "Presentation Remote"
            textSize = 16f
            setTypeface(null, Typeface.BOLD)
        })
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(0, dp(10), 0, dp(10)) }
        row.addView(makeTonalButton().apply {
            text = "⬅️ Prev Slide"
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(8) }
            setOnClickListener {
                slideNumber = (slideNumber - 1).coerceAtLeast(1)
                emitRemote("SLIDE_PREV", "#$slideNumber")
            }
        })
        row.addView(MaterialButton(this).apply {
            text = "Next Slide ➡️"
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            setOnClickListener {
                slideNumber += 1
                emitRemote("SLIDE_NEXT", "#$slideNumber")
            }
        })
        box.addView(row)

        val til = TextInputLayout(this).apply { hint = "Send Text / Keystroke to Computer" }
        val keyEt = TextInputEditText(this)
        til.addView(keyEt)
        box.addView(til)
        box.addView(MaterialButton(this).apply {
            text = "Send Keystroke"
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(8)
            }
            setOnClickListener {
                val t = keyEt.text?.toString().orEmpty()
                if (t.isNotEmpty()) {
                    emitRemote("KEY_TEXT", t)
                    keyEt.setText("")
                }
            }
        })
        remoteLogs.take(8).forEach { line ->
            box.addView(TextView(this).apply { text = line; textSize = 12f; setPadding(0, dp(6), 0, 0) })
        }
        card.addView(box)
        contentContainer.addView(card)
    }

    private fun emitRemote(action: String, detail: String) {
        sendPacket(JSONObject().put("kind", "remote").put("action", action).put("detail", detail))
        remoteLogs.add(0, "${nowTime()} → $action $detail")
        renderActiveTab()
    }

    private fun openCameraWithPermission() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            launchQrScanner()
        } else {
            requestCameraPerm.launch(Manifest.permission.CAMERA)
        }
    }

    private fun launchQrScanner() {
        qrScanLauncher.launch(Intent(this, QrScanActivity::class.java))
    }

    private fun handleScannedQr(raw: String) {
        var code = ""
        var lanIp = ""
        try {
            val uri = Uri.parse(raw)
            code = uri.getQueryParameter("room")?.filter { it.isDigit() }?.take(6).orEmpty()
            lanIp = uri.getQueryParameter("ip").orEmpty()
        } catch (_: Exception) {}
        if (code.length != 6) {
            code = Regex("(\\d{6})").find(raw)?.groupValues?.get(1).orEmpty()
        }
        if (code.length != 6) {
            toast("Unrecognized QR format")
            return
        }
        if (lanIp.isNotBlank()) probeLanPeer(lanIp)
        connectEncryptedRoom(code)
        toast("📷 Joined Room $code")
    }

    private fun connectEncryptedRoom(code: String) {
        roomCode = code
        prefs.edit().putString("room_code", code).apply()
        wssStatusText = "Connecting Room $code…"
        renderActiveTab()

        bgExec.execute {
            roomKey = ConnectCrypto.deriveRoomKey(code)
            val hash = ConnectCrypto.sha256Hex("neko-room:$code".toByteArray(Charsets.UTF_8))
            roomTopic = "neko/c2/${hash.take(20)}"
            mqttClient?.close()

            val brokers = listOf(
                "wss://broker.emqx.io:8084/mqtt",
                "wss://broker.hivemq.com:8884/mqtt",
                "wss://test.mosquitto.org:8081/mqtt"
            )
            for (url in brokers) {
                var established = false
                val lock = Object()
                val cli = AndroidMqttWssClient(
                    brokerUrl = url,
                    clientId = "nk_${deviceId}_${(100..999).random()}",
                    onConnected = {
                        established = true
                        synchronized(lock) { lock.notifyAll() }
                    },
                    onMessage = { _, payload ->
                        val k = roomKey ?: return@AndroidMqttWssClient
                        val obj = ConnectCrypto.decryptEnvelope(k, String(payload, Charsets.UTF_8)) ?: return@AndroidMqttWssClient
                        handleIncomingJson(obj, "E2E Encrypted Relay")
                    },
                    onClosed = {
                        synchronized(lock) { lock.notifyAll() }
                    }
                )
                mqttClient = cli
                cli.start()
                synchronized(lock) { lock.wait(6000) }
                if (established) {
                    cli.subscribe(roomTopic)
                    wssStatusText = "Room ${code.chunked(3).joinToString(" ")} · E2E Relay Live"
                    sendRoomHello()
                    mainHandler.post { renderActiveTab() }
                    return@execute
                } else {
                    cli.close()
                }
            }
            wssStatusText = "Local Wi-Fi Mode (Offline)"
            mainHandler.post { renderActiveTab() }
        }
    }

    private fun sendRoomHello() {
        val hello = JSONObject()
            .put("id", "hello-$deviceId-${System.currentTimeMillis()}")
            .put("kind", "peer-hello")
            .put("fromDevice", deviceName)
            .put("fromDeviceId", deviceId)
            .put("fromFingerprint", deviceId)
            .put("os", "Android")
            .put("lanIp", detectLocalIpv4())
            .put("httpPort", 47321)
            .put("ts", System.currentTimeMillis())
        val key = roomKey ?: return
        val cli = mqttClient
        if (cli != null && cli.connected) {
            cli.publish(roomTopic, ConnectCrypto.encryptEnvelope(key, hello))
        }
    }

    private fun sendPacket(obj: JSONObject) {
        obj.put("id", "pkt-${System.currentTimeMillis()}-${(100..999).random()}")
        obj.put("fromDevice", deviceName)
        obj.put("fromDeviceId", deviceId)
        obj.put("fromFingerprint", deviceId)
        obj.put("ts", System.currentTimeMillis())
        val pktId = obj.getString("id")
        seenIds.add(pktId)

        bgExec.execute {
            val rawJson = obj.toString()
            var sentLan = false
            peers.values.filter { it.lanIp.isNotBlank() }.forEach { peer ->
                try {
                    val conn = (URL("http://${peer.lanIp}:${peer.httpPort}/api/relay").openConnection() as HttpURLConnection).apply {
                        requestMethod = "POST"
                        connectTimeout = 2500
                        readTimeout = 4000
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json")
                    }
                    conn.outputStream.use { it.write(rawJson.toByteArray(Charsets.UTF_8)) }
                    if (conn.responseCode in 200..299) sentLan = true
                    conn.disconnect()
                } catch (_: Exception) {}
            }

            val key = roomKey
            val cli = mqttClient
            if (!sentLan && key != null && cli != null && cli.connected) {
                cli.publish(roomTopic, ConnectCrypto.encryptEnvelope(key, obj))
            }
        }
    }

    private fun sendSelectedFiles(uris: List<Uri>) {
        bgExec.execute {
            for (uri in uris) {
                try {
                    val name = queryFileName(uri)
                    val mime = contentResolver.getType(uri) ?: "application/octet-stream"
                    val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: continue
                    val sha = ConnectCrypto.sha256Hex(bytes)
                    val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
                    val sizeLabel = if (bytes.size < 1048576) "${bytes.size / 1024} KB" else String.format(Locale.US, "%.2f MB", bytes.size / 1048576.0)

                    val chunkSize = 48_000
                    if (b64.length <= chunkSize) {
                        sendPacket(
                            JSONObject()
                                .put("kind", "share-file")
                                .put("fileName", name)
                                .put("mime", mime)
                                .put("sizeLabel", sizeLabel)
                                .put("fileSha256", sha)
                                .put("base64", b64)
                        )
                    } else {
                        val txId = "tx-${System.currentTimeMillis()}"
                        val total = (b64.length + chunkSize - 1) / chunkSize
                        for (i in 0 until total) {
                            val end = ((i + 1) * chunkSize).coerceAtMost(b64.length)
                            sendPacket(
                                JSONObject()
                                    .put("kind", "share-file-chunk")
                                    .put("transferId", txId)
                                    .put("fileName", name)
                                    .put("mime", mime)
                                    .put("sizeLabel", sizeLabel)
                                    .put("fileSha256", sha)
                                    .put("chunkIndex", i)
                                    .put("totalChunks", total)
                                    .put("data", b64.substring(i * chunkSize, end))
                            )
                            Thread.sleep(35)
                        }
                    }
                    transfers.add(0, TransferEntry(UUID.randomUUID().toString(), "Sent File", "Room", name, sizeLabel, nowTime()))
                } catch (_: Exception) {}
            }
            mainHandler.post {
                renderActiveTab()
                toast("📤 Sent ${uris.size} file(s)")
            }
        }
    }

    private fun handleIncomingJson(obj: JSONObject, via: String) {
        val fromId = obj.optString("fromDeviceId", "")
        if (fromId == deviceId) return
        val id = obj.optString("id", "")
        if (id.isNotEmpty() && !seenIds.add(id)) return

        when (obj.optString("kind", "")) {
            "peer-hello" -> {
                val had = peers.containsKey(fromId)
                peers[fromId] = ConnectedPeer(
                    id = fromId,
                    name = obj.optString("fromDevice", "Peer"),
                    os = obj.optString("os", "Device"),
                    via = via,
                    lanIp = obj.optString("lanIp", ""),
                    httpPort = obj.optInt("httpPort", 47321)
                )
                if (!had) sendRoomHello()
                mainHandler.post { renderActiveTab() }
            }
            "share-text" -> {
                val txt = obj.optString("text", "")
                transfers.add(0, TransferEntry(id, "Received ($via)", obj.optString("fromDevice", "Peer"), txt, "${txt.length} chars", nowTime()))
                mainHandler.post {
                    renderActiveTab()
                    toast("💬 From ${obj.optString("fromDevice", "Peer")}: ${txt.take(40)}")
                }
            }
            "share-file" -> {
                val name = obj.optString("fileName", "received.bin")
                val mime = obj.optString("mime", "application/octet-stream")
                val b64 = obj.optString("base64", "")
                val savedNote = if (b64.isNotEmpty()) saveReceivedFileToDownloads(name, mime, Base64.decode(b64, Base64.DEFAULT)) else ""
                transfers.add(0, TransferEntry(id, "Received File", obj.optString("fromDevice", "Peer"), name, obj.optString("sizeLabel", "File"), nowTime(), savedNote))
                mainHandler.post {
                    renderActiveTab()
                    toast("📥 Saved $name to Downloads/NekoConnect")
                }
            }
            "share-file-chunk" -> {
                val txId = obj.optString("transferId", "")
                val idx = obj.optInt("chunkIndex", 0)
                val total = obj.optInt("totalChunks", 1)
                val name = obj.optString("fileName", "file.bin")
                val from = obj.optString("fromDevice", "Peer")
                chunkTotals.putIfAbsent(txId, Triple(total, name, from))
                val map = chunkBuffers.getOrPut(txId) { ConcurrentHashMap() }
                map[idx] = obj.optString("data", "")
                if (map.size >= total) {
                    val joined = (0 until total).joinToString("") { map[it].orEmpty() }
                    chunkBuffers.remove(txId)
                    chunkTotals.remove(txId)
                    val savedNote = saveReceivedFileToDownloads(name, obj.optString("mime", "application/octet-stream"), Base64.decode(joined, Base64.DEFAULT))
                    transfers.add(0, TransferEntry(txId, "Received File", from, name, obj.optString("sizeLabel", "File"), nowTime(), savedNote))
                    mainHandler.post {
                        renderActiveTab()
                        toast("📥 Saved $name to Downloads/NekoConnect")
                    }
                }
            }
            "clipboard" -> {
                val txt = obj.optString("text", "")
                clipFeed.add(0, ClipboardEntry(obj.optString("fromDevice", "Peer"), txt, nowTime()))
                mainHandler.post {
                    renderActiveTab()
                    toast("📋 Clipboard received from ${obj.optString("fromDevice", "Peer")}")
                }
            }
        }
    }

    private fun saveReceivedFileToDownloads(name: String, mime: String, bytes: ByteArray): String {
        val safeName = File(name).name.ifBlank { "file-${System.currentTimeMillis()}" }
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val cv = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                    put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/NekoConnect")
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv)
                if (uri != null) {
                    contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                    return "Downloads/NekoConnect/$safeName"
                }
            }
            val dir = File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "NekoConnect").apply { mkdirs() }
            val dest = File(dir, safeName)
            FileOutputStream(dest).use { it.write(bytes) }
            dest.name
        } catch (_: Exception) {
            "Saved in app"
        }
    }

    private fun startLocalLanSockets() {
        bgExec.execute {
            try {
                val wm = applicationContext.getSystemService(WIFI_SERVICE) as WifiManager
                val lock = wm.createMulticastLock("NekoConnectLan").apply { setReferenceCounted(false); acquire() }
                // TCP HTTP Relay Server (:47321)
                bgExec.execute {
                    try {
                        val srv = ServerSocket(47321).also { lanServerSocket = it }
                        while (!srv.isClosed) {
                            val sock = srv.accept()
                            bgExec.execute { handleLanHttp(sock) }
                        }
                    } catch (_: Exception) {}
                }
                // UDP Listener (:47320)
                bgExec.execute {
                    try {
                        val rx = DatagramSocket(47320).apply { broadcast = true }
                        val buf = ByteArray(2048)
                        while (udpRunning) {
                            val pkt = DatagramPacket(buf, buf.size)
                            rx.receive(pkt)
                            val txt = String(pkt.data, 0, pkt.length, Charsets.UTF_8)
                            val obj = JSONObject(txt)
                            val pid = obj.optString("deviceId", "")
                            if (pid.isNotBlank() && pid != deviceId) {
                                peers[pid] = ConnectedPeer(
                                    id = pid,
                                    name = obj.optString("deviceName", "LAN Device"),
                                    os = obj.optString("os", "Desktop"),
                                    via = "Local Wi-Fi LAN",
                                    lanIp = pkt.address.hostAddress ?: "",
                                    httpPort = obj.optInt("httpPort", 47321)
                                )
                                mainHandler.post { renderActiveTab() }
                            }
                        }
                        rx.close()
                    } catch (_: Exception) {}
                }
                // UDP Broadcast Beacon every 4s
                val tx = DatagramSocket().apply { broadcast = true }
                while (udpRunning) {
                    val beacon = JSONObject()
                        .put("deviceId", deviceId)
                        .put("deviceName", deviceName)
                        .put("os", "Android")
                        .put("arch", Build.SUPPORTED_ABIS.firstOrNull() ?: "arm64")
                        .put("fingerprint", deviceId)
                        .put("lanIp", detectLocalIpv4())
                        .put("httpPort", 47321)
                        .put("lastSeenMs", System.currentTimeMillis())
                        .toString()
                        .toByteArray(Charsets.UTF_8)
                    try {
                        tx.send(DatagramPacket(beacon, beacon.size, InetAddress.getByName("255.255.255.255"), 47320))
                    } catch (_: Exception) {}
                    Thread.sleep(4000)
                }
                tx.close()
                if (lock.isHeld) lock.release()
            } catch (_: Exception) {}
        }
    }

    private fun handleLanHttp(sock: java.net.Socket) {
        sock.use { s ->
            val reader = BufferedReader(InputStreamReader(s.getInputStream(), Charsets.UTF_8))
            val first = reader.readLine() ?: return
            var contentLen = 0
            while (true) {
                val line = reader.readLine() ?: break
                if (line.isEmpty()) break
                if (line.lowercase(Locale.US).startsWith("content-length:")) {
                    contentLen = line.substringAfter(":").trim().toIntOrNull() ?: 0
                }
            }
            val respJson: String = if (first.startsWith("GET /api/info")) {
                JSONObject().put("deviceId", deviceId).put("hostname", deviceName).put("os", "Android").put("arch", "arm64").toString()
            } else if (first.startsWith("POST /api/relay") && contentLen > 0) {
                val bodyChars = CharArray(contentLen)
                var read = 0
                while (read < contentLen) {
                    val r = reader.read(bodyChars, read, contentLen - read)
                    if (r < 0) break
                    read += r
                }
                val obj = JSONObject(String(bodyChars, 0, read))
                handleIncomingJson(obj, "Local Wi-Fi LAN")
                JSONObject().put("ok", true).toString()
            } else {
                JSONObject().put("ok", false).toString()
            }
            val resp = "HTTP/1.1 200 OK\r\nAccess-Control-Allow-Origin: *\r\nContent-Type: application/json\r\nContent-Length: ${respJson.toByteArray().size}\r\nConnection: close\r\n\r\n$respJson"
            s.getOutputStream().write(resp.toByteArray(Charsets.UTF_8))
        }
    }

    private fun probeLanPeer(ip: String) {
        bgExec.execute {
            try {
                val conn = (URL("http://$ip:47321/api/info").openConnection() as HttpURLConnection).apply {
                    connectTimeout = 2000
                    readTimeout = 2500
                }
                val raw = conn.inputStream.bufferedReader().readText()
                conn.disconnect()
                val obj = JSONObject(raw)
                val pid = obj.optString("deviceId", ip)
                peers[pid] = ConnectedPeer(pid, obj.optString("hostname", "LAN Device"), obj.optString("os", "Desktop"), "Local Wi-Fi LAN", ip, 47321)
                mainHandler.post { renderActiveTab() }
            } catch (_: Exception) {}
        }
    }

    private fun detectLocalIpv4(): String {
        try {
            val interfaces = NetworkInterface.getNetworkInterfaces()
            while (interfaces.hasMoreElements()) {
                val nif = interfaces.nextElement()
                if (!nif.isUp || nif.isLoopback) continue
                val addrs = nif.inetAddresses
                while (addrs.hasMoreElements()) {
                    val addr = addrs.nextElement()
                    if (addr is Inet4Address && !addr.isLoopbackAddress) {
                        return addr.hostAddress ?: continue
                    }
                }
            }
        } catch (_: Exception) {}
        return "127.0.0.1"
    }

    private fun queryFileName(uri: Uri): String {
        contentResolver.query(uri, null, null, null, null)?.use { c ->
            val idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (idx >= 0 && c.moveToFirst()) return c.getString(idx)
        }
        return uri.lastPathSegment ?: "file"
    }

    private fun nowTime(): String = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())
    private fun toast(msg: String) = Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()

    override fun onDestroy() {
        super.onDestroy()
        udpRunning = false
        try { lanServerSocket?.close() } catch (_: Exception) {}
        mqttClient?.close()
    }
}
