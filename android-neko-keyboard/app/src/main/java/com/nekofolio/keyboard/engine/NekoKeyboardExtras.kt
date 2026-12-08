package com.nekofolio.keyboard.engine

import org.json.JSONArray
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

enum class ToolbarTierPreset(val id: String, val labelEn: String, val labelMy: String, val defaultTools: List<String>) {
    SIMPLE("simple", "Simple (Minimal)", "ရိုးရှင်း", listOf("emoji", "clipboard", "translate")),
    STUDENT("student", "Student", "ကျောင်းသား", listOf("translate", "grammar", "emoji")),
    SELLER("seller", "Seller", "ဆိုင်ရှင်", listOf("seller", "clipboard", "calc")),
    ADVANCED(
        "advanced",
        "Advanced",
        "အဆင့်မြင့်",
        listOf("content_writer", "fancy", "translate", "emoji", "clipboard", "seller", "ocr", "calc", "grammar", "pali", "my_assist", "modes", "dict", "voice", "incognito", "themes", "settings"),
    );

    companion object {
        fun fromId(id: String?): ToolbarTierPreset = entries.firstOrNull { it.id == id } ?: STUDENT
    }
}

data class NekoToolMeta(
    val id: String,
    val icon: String,
    val labelEn: String,
    val labelMy: String,
)

data class ExtractedEntity(
    val kind: String,
    val label: String,
    val value: String,
)

/**
 * Shared v2.1 helper utilities for Neko Keyboard Android IME:
 * - Gboard-style All-Tools catalog & Toolbar Tiers
 * - Clipboard Entity Extraction (OTP, Phone, Email, URL, MMK Amount)
 * - Dynamic Variable Expansion ({date}, {time}, {shop})
 * - Safe Recursive-Descent Expression Calculator
 * - Offline Mini EN<->MY Quick Translator
 */
object NekoKeyboardExtras {

    @Volatile
    var pendingOcrResult: String = ""

    @Volatile
    var pendingOcrDraft: String = ""

    val ALL_TOOLS: List<NekoToolMeta> = listOf(
        NekoToolMeta("emoji", "😊", "Emoji", "အီမိုဂျီ"),
        NekoToolMeta("clipboard", "📋", "Clipboard", "ကလစ်ဘုတ်"),
        NekoToolMeta("translate", "🌍", "Translate", "ဘာသာပြန်"),
        NekoToolMeta("fancy", "✨", "Fancy Text", "စာလုံးအလှ"),
        NekoToolMeta("content_writer", "✍️", "Writer Mode", "စာရေးမုဒ်"),
        NekoToolMeta("seller", "🛍️", "Seller Mode", "ဆိုင်ရှင်"),
        NekoToolMeta("calc", "🧮", "Calculator", "တွက်စက်"),
        NekoToolMeta("ocr", "📷", "Scan OCR", "စာဖတ်"),
        NekoToolMeta("pali", "☸️", "Pāḷi", "ပါဠိပြောင်း"),
        NekoToolMeta("grammar", "📘", "Grammar", "သဒ္ဒါ"),
        NekoToolMeta("my_assist", "🪄", "MY Assist", "စာဟန်"),
        NekoToolMeta("modes", "🎯", "Workspaces", "လုပ်ငန်းမုဒ်"),
        NekoToolMeta("dict", "📖", "Dictionary", "အဘိဓာန်"),
        NekoToolMeta("voice", "🎙️", "Voice", "အသံရိုက်"),
        NekoToolMeta("copy", "📄", "Copy", "ကူးယူ"),
        NekoToolMeta("paste", "📥", "Paste", "ချထည့်"),
        NekoToolMeta("incognito", "🕶️", "Incognito", "Incognito"),
        NekoToolMeta("themes", "🎨", "Themes", "အပြင်အဆင်"),
        NekoToolMeta("settings", "⚙️", "Settings", "ဆက်တင်"),
    )

    private val OTP_RE = Regex("(?:otp|code|pin|verify|verification|ကုဒ်)[\\s:=-]*(\\d{4,8})\\b", RegexOption.IGNORE_CASE)
    private val PHONE_RE = Regex("(?:\\+?95[\\s-]?0?9|09|\\+\\d{1,3}[\\s-]?)[\\d\\s-]{6,12}")
    private val EMAIL_RE = Regex("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}")
    private val URL_RE = Regex("https?://[^\\s<>\"{}|\\\\^`\\[\\]]+", RegexOption.IGNORE_CASE)
    private val AMOUNT_RE = Regex("(?:\\$|USD\\s*|MMK\\s*)?[\\d,]{3,}(?:\\.\\d+)?\\s*(?:ကျပ်|Ks|ks|MMK|Kyats?)\\b|\\$[\\d,]+(?:\\.\\d{1,2})?")

    fun extractClipboardEntities(text: String): List<ExtractedEntity> {
        if (text.isBlank()) return emptyList()
        val out = ArrayList<ExtractedEntity>(8)
        val seen = HashSet<String>()
        fun add(kind: String, label: String, value: String) {
            val clean = value.trim()
            if (clean.isEmpty() || !seen.add("$kind:$clean") || out.size >= 10) return
            out.add(ExtractedEntity(kind, label, clean))
        }
        OTP_RE.findAll(text).forEach { m ->
            val v = m.groupValues.getOrNull(1).orEmpty()
            add("otp", "🔢 OTP $v", v)
        }
        PHONE_RE.findAll(text).forEach { m ->
            val digits = m.value.count { it.isDigit() }
            if (digits >= 7) add("phone", "📞 ${m.value.trim()}", m.value.trim())
        }
        EMAIL_RE.findAll(text).forEach { m -> add("email", "✉️ ${m.value}", m.value) }
        URL_RE.findAll(text).forEach { m ->
            val u = m.value
            val shortU = if (u.length > 26) u.take(26) + "…" else u
            add("url", "🔗 $shortU", u)
        }
        AMOUNT_RE.findAll(text).forEach { m -> add("amount", "💰 ${m.value.trim()}", m.value.trim()) }
        return out
    }

    fun expandDynamicVariables(text: String, shopName: String = ""): String {
        if (!text.contains('{')) return text
        val now = Date()
        val dateStr = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now)
        val timeStr = SimpleDateFormat("HH:mm", Locale.US).format(now)
        val shop = shopName.ifBlank { "Neko Shop" }
        return text
            .replace("{date}", dateStr, ignoreCase = true)
            .replace("{time}", timeStr, ignoreCase = true)
            .replace("{shop}", shop, ignoreCase = true)
    }

    fun evaluateCalcSafe(raw: String): String {
        val cleaned = raw
            .replace("×", "*")
            .replace("÷", "/")
            .replace("−", "-")
            .replace(",", "")
            .replace(Regex("\\s+"), "")
        if (cleaned.isEmpty()) return "0"
        var pos = 0
        lateinit var exprFn: () -> Double
        lateinit var termFn: () -> Double
        fun evalFactor(): Double {
            if (pos >= cleaned.length) return Double.NaN
            var v = when (cleaned[pos]) {
                '+' -> { pos++; evalFactor() }
                '-' -> { pos++; -evalFactor() }
                '(' -> {
                    pos++
                    val inner = exprFn()
                    if (pos < cleaned.length && cleaned[pos] == ')') pos++
                    inner
                }
                else -> {
                    val start = pos
                    while (pos < cleaned.length && (cleaned[pos].isDigit() || cleaned[pos] == '.')) pos++
                    if (start == pos) Double.NaN else cleaned.substring(start, pos).toDoubleOrNull() ?: Double.NaN
                }
            }
            while (pos < cleaned.length && cleaned[pos] == '%') {
                pos++
                v /= 100.0
            }
            return v
        }
        termFn = {
            var res = evalFactor()
            while (pos < cleaned.length && (cleaned[pos] == '*' || cleaned[pos] == '/')) {
                val op = cleaned[pos++]
                val rhs = evalFactor()
                res = when (op) {
                    '*' -> res * rhs
                    else -> if (rhs == 0.0) Double.NaN else res / rhs
                }
            }
            res
        }
        exprFn = {
            var res = termFn()
            while (pos < cleaned.length && (cleaned[pos] == '+' || cleaned[pos] == '-')) {
                val op = cleaned[pos++]
                val rhsStart = pos
                val rhs = termFn()
                val isPostfixPct = rhsStart < cleaned.length && cleaned.substring(rhsStart, pos).endsWith("%")
                res = if (isPostfixPct) {
                    if (op == '+') res + (res * rhs) else res - (res * rhs)
                } else {
                    if (op == '+') res + rhs else res - rhs
                }
            }
            res
        }
        val out = try { exprFn() } catch (_: Exception) { Double.NaN }
        if (out.isNaN() || out.isInfinite()) return "Error"
        val rounded = kotlin.math.round(out * 1000000.0) / 1000000.0
        return if (rounded == kotlin.math.floor(rounded)) {
            String.format(Locale.US, "%,.0f", rounded)
        } else {
            String.format(Locale.US, "%,.4f", rounded).trimEnd('0').trimEnd('.')
        }
    }

    private val QUICK_PHRASES_EN_MY = listOf(
        "hello" to "မင်္ဂလာပါ",
        "thank you" to "ကျေးဇူးတင်ပါတယ်",
        "how are you" to "နေကောင်းလား",
        "how much" to "ဈေးဘယ်လောက်လဲ",
        "available" to "လက်ကျန်ရှိပါတယ်",
        "delivery fee" to "ပို့ဆောင်ခ",
        "please wait" to "ခဏလေးစောင့်ပါ",
        "good morning" to "မင်္ဂလာနံနက်ခင်းပါ",
        "good night" to "ကောင်းသောညပါ",
        "love you" to "ချစ်တယ်",
        "sorry" to "တောင်းပန်ပါတယ်",
    )

    val TRANSLATE_LANGS: List<Pair<String, String>> = listOf(
        "auto" to "Auto",
        "my" to "မြန်မာ",
        "en" to "English",
        "th" to "ไทย",
        "ja" to "日本語",
        "ko" to "한국어",
        "zh-CN" to "中文",
        "hi" to "हिन्दी",
        "fr" to "Français",
        "de" to "Deutsch",
    )

    private val translateExec = Executors.newSingleThreadExecutor()
    private val translateCache = ConcurrentHashMap<String, String>()

    fun translateQuick(input: String, toMyanmar: Boolean, offlineDict: OfflineDictionaryEngine?): String {
        val clean = input.trim()
        if (clean.isEmpty()) return ""
        val low = clean.lowercase()
        for ((en, my) in QUICK_PHRASES_EN_MY) {
            if (toMyanmar && low == en) return my
            if (!toMyanmar && clean == my) return en
        }
        val hits = offlineDict?.search(clean, limit = 3).orEmpty()
        if (hits.isNotEmpty()) {
            return hits.first().definition
        }
        return ""
    }

    fun translateLiveAsync(
        input: String,
        sourceCode: String,
        targetCode: String,
        offlineDict: OfflineDictionaryEngine?,
        onResult: (translated: String, isLiveOnline: Boolean) -> Unit,
    ) {
        val clean = input.trim()
        if (clean.isEmpty()) {
            onResult("", false)
            return
        }
        val cacheKey = "$sourceCode|$targetCode|$clean"
        translateCache[cacheKey]?.let { cached ->
            onResult(cached, true)
            return
        }
        translateExec.execute {
            var conn: HttpURLConnection? = null
            try {
                val urlStr = "https://translate.googleapis.com/translate_a/single?client=gtx" +
                    "&sl=${URLEncoder.encode(sourceCode, "UTF-8")}" +
                    "&tl=${URLEncoder.encode(targetCode, "UTF-8")}" +
                    "&dt=t&q=${URLEncoder.encode(clean, "UTF-8")}"
                conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 3500
                    readTimeout = 3500
                    setRequestProperty("User-Agent", "NekoKeyboard/2.2")
                }
                if (conn.responseCode == 200) {
                    val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                    val rootArr = JSONArray(body)
                    val segs = rootArr.optJSONArray(0)
                    val sb = StringBuilder()
                    if (segs != null) {
                        for (i in 0 until segs.length()) {
                            val seg = segs.optJSONArray(i)
                            val chunk = seg?.optString(0).orEmpty()
                            if (chunk.isNotEmpty()) sb.append(chunk)
                        }
                    }
                    val out = sb.toString().trim()
                    if (out.isNotEmpty()) {
                        if (translateCache.size > 120) translateCache.clear()
                        translateCache[cacheKey] = out
                        onResult(out, true)
                        return@execute
                    }
                }
            } catch (_: Exception) {
                // Offline fallback below
            } finally {
                try { conn?.disconnect() } catch (_: Exception) { }
            }
            val fallback = translateQuick(clean, targetCode == "my", offlineDict)
            onResult(fallback.ifBlank { clean }, false)
        }
    }
}
