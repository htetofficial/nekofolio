package com.nekofolio.keyboard.engine

import android.content.Context
import com.nekofolio.keyboard.model.KeyboardPrefs
import org.json.JSONObject
import java.text.NumberFormat
import java.util.Locale

data class SellerToneText(
    val female: String,
    val male: String,
    val neutral: String,
)

data class SellerCategory(
    val id: String,
    val icon: String,
    val labelMy: String,
    val labelEn: String,
    val industry: String,
)

data class SellerTemplate(
    val id: String,
    val category: String,
    val shortcut: String?,
    val text: SellerToneText,
    val keywords: List<String>,
)

data class SellerShortcut(
    val shortcut: String,
    val text: SellerToneText,
)

data class SellerVocabPair(
    val en: String,
    val my: String,
)

data class SellerWordBank(
    val category: String,
    val words: List<String>,
)

data class SellerInvoiceResult(
    val subtotal: Long,
    val discountAmount: Long,
    val total: Long,
    val balanceDue: Long,
    val formattedText: String,
)

data class SellerShortcutMatch(
    val shortcut: String,
    val expanded: String,
    val replaceLen: Int,
)

/**
 * Offline Neko Online Shop Assistant / Seller Mode Engine (v1.9.0).
 * Reads `dictionaries/neko_seller_data.json` cleanly via `AssetDataOpener` (aapt2 .gz-safe).
 */
object SellerAssistantEngine {

    @Volatile
    private var loaded: Boolean = false

    @Volatile
    var categories: List<SellerCategory> = emptyList()
        private set

    @Volatile
    var templates: List<SellerTemplate> = emptyList()
        private set

    @Volatile
    var shortcuts: List<SellerShortcut> = emptyList()
        private set

    @Volatile
    var shopVocabulary: List<SellerVocabPair> = emptyList()
        private set

    @Volatile
    var fashionVocabulary: List<SellerVocabPair> = emptyList()
        private set

    @Volatile
    var cosmeticsVocabulary: List<SellerVocabPair> = emptyList()
        private set

    @Volatile
    var paymentAbbreviations: List<Pair<String, String>> = emptyList()
        private set

    @Volatile
    var promoFestivals: List<Pair<String, List<String>>> = emptyList()
        private set

    @Volatile
    var wordBanks: List<SellerWordBank> = emptyList()
        private set

    @Volatile
    var wordBankWords: List<String> = emptyList()
        private set

    @Volatile
    var orderForm: SellerToneText = SellerToneText(
        female = "အမည်:\nဖုန်း:\nလိပ်စာ:\nပစ္စည်း/အရောင်/Size:",
        male = "အမည်:\nဖုန်း:\nလိပ်စာ:\nပစ္စည်း/အရောင်/Size:",
        neutral = "အမည်:\nဖုန်း:\nလိပ်စာ:\nပစ္စည်း/အရောင်/Size:",
    )
        private set

    fun ensureLoaded(context: Context) {
        if (loaded) return
        synchronized(this) {
            if (loaded) return
            try {
                val jsonText = AssetDataOpener.readText(context, "dictionaries/neko_seller_data.json")
                if (jsonText.isNullOrBlank()) return
                val root = JSONObject(jsonText)

                fun parseTone(obj: JSONObject?): SellerToneText {
                    if (obj == null) return SellerToneText("", "", "")
                    val fem = obj.optString("female")
                    val male = obj.optString("male", fem)
                    val neu = obj.optString("neutral", fem)
                    return SellerToneText(fem, male, neu)
                }

                fun parseVocab(key: String): List<SellerVocabPair> {
                    val arr = root.optJSONArray(key) ?: return emptyList()
                    return (0 until arr.length()).mapNotNull { idx ->
                        val o = arr.optJSONObject(idx) ?: return@mapNotNull null
                        SellerVocabPair(o.optString("en"), o.optString("my"))
                    }
                }

                val catsArr = root.optJSONArray("categories")
                val parsedCats = ArrayList<SellerCategory>()
                if (catsArr != null) {
                    for (i in 0 until catsArr.length()) {
                        val o = catsArr.optJSONObject(i) ?: continue
                        parsedCats.add(
                            SellerCategory(
                                id = o.optString("id"),
                                icon = o.optString("icon", "🛍️"),
                                labelMy = o.optString("labelMy"),
                                labelEn = o.optString("labelEn"),
                                industry = o.optString("industry", "general"),
                            )
                        )
                    }
                }

                val itemsArr = root.optJSONArray("items")
                val parsedItems = ArrayList<SellerTemplate>()
                if (itemsArr != null) {
                    for (i in 0 until itemsArr.length()) {
                        val o = itemsArr.optJSONObject(i) ?: continue
                        val kwArr = o.optJSONArray("keywords")
                        val kws = if (kwArr != null) {
                            (0 until kwArr.length()).mapNotNull { kwArr.optString(it).takeIf(String::isNotEmpty) }
                        } else emptyList()
                        val scRaw = o.optString("shortcut", "")
                        parsedItems.add(
                            SellerTemplate(
                                id = o.optString("id"),
                                category = o.optString("category"),
                                shortcut = scRaw.takeIf { it.isNotBlank() && it != "null" },
                                text = parseTone(o.optJSONObject("text")),
                                keywords = kws,
                            )
                        )
                    }
                }

                val scArr = root.optJSONArray("shortcuts")
                val parsedSc = ArrayList<SellerShortcut>()
                if (scArr != null) {
                    for (i in 0 until scArr.length()) {
                        val o = scArr.optJSONObject(i) ?: continue
                        parsedSc.add(
                            SellerShortcut(
                                shortcut = o.optString("shortcut"),
                                text = parseTone(o.optJSONObject("text")),
                            )
                        )
                    }
                }

                val payArr = root.optJSONArray("paymentAbbreviations")
                val parsedPay = ArrayList<Pair<String, String>>()
                if (payArr != null) {
                    for (i in 0 until payArr.length()) {
                        val o = payArr.optJSONObject(i) ?: continue
                        parsedPay.add(o.optString("abbr") to o.optString("meaning"))
                    }
                }

                val promoArr = root.optJSONArray("promoFestivals")
                val parsedPromo = ArrayList<Pair<String, List<String>>>()
                if (promoArr != null) {
                    for (i in 0 until promoArr.length()) {
                        val o = promoArr.optJSONObject(i) ?: continue
                        val kwArr = o.optJSONArray("keywords")
                        val kws = if (kwArr != null) {
                            (0 until kwArr.length()).mapNotNull { kwArr.optString(it).takeIf(String::isNotEmpty) }
                        } else emptyList()
                        parsedPromo.add(o.optString("label") to kws)
                    }
                }

                val wbArr = root.optJSONArray("wordBanks")
                val parsedWbs = ArrayList<SellerWordBank>()
                val flatWords = LinkedHashSet<String>()
                if (wbArr != null) {
                    for (i in 0 until wbArr.length()) {
                        val o = wbArr.optJSONObject(i) ?: continue
                        val wArr = o.optJSONArray("words") ?: continue
                        val list = (0 until wArr.length()).mapNotNull { wArr.optString(it).takeIf(String::isNotEmpty) }
                        parsedWbs.add(SellerWordBank(o.optString("category"), list))
                        flatWords.addAll(list)
                    }
                }

                categories = parsedCats
                templates = parsedItems
                shortcuts = parsedSc
                shopVocabulary = parseVocab("shopVocabulary")
                fashionVocabulary = parseVocab("fashionVocabulary")
                cosmeticsVocabulary = parseVocab("cosmeticsVocabulary")
                paymentAbbreviations = parsedPay
                promoFestivals = parsedPromo
                wordBanks = parsedWbs
                wordBankWords = flatWords.toList()
                val formObj = root.optJSONObject("orderForm")
                if (formObj != null) orderForm = parseTone(formObj)
                loaded = true
            } catch (_: Exception) {
                // ignore broken assets
            }
        }
    }

    fun adaptToneString(text: String, tone: String): String {
        return when (tone) {
            "male" -> text.replace("ချစ်တို့ရေ", "မိတ်ဆွေတို့ရေ").replace("ရှင့်", "ခင်ဗျာ")
            "neutral" -> text
                .replace("ပါရှင့်။", "ပါ။")
                .replace("ပါတယ်ရှင့်။", "ပါတယ်။")
                .replace("မယ်ရှင့်။", "မယ်။")
                .replace("လဲရှင့်။", "လဲ။")
                .replace("လားရှင့်။", "လား။")
                .replace("ရှင့်။", "။")
                .replace("ရှင့်", "")
                .replace("ချစ်တို့ရေ", "Customer များ")
                .replace("။။", "။")
            else -> text
        }
    }

    fun renderText(t: SellerToneText, tone: String, prefs: KeyboardPrefs): String {
        val raw = when (tone) {
            "male" -> t.male
            "neutral" -> t.neutral
            else -> t.female
        }.ifEmpty { t.female }
        return raw
            .replace("{price}", prefs.sellerDefaultPrice.ifBlank { "15000" })
            .replace("{days}", prefs.sellerDefaultDays.ifBlank { "2-3" })
            .replace("{fee}", prefs.sellerDefaultDeliFee.toString())
            .replace("{deposit}", "10000")
            .replace("{balance}", "19500")
            .replace("{total}", "29500")
            .replace("{months}", "6")
            .replace("{shop}", prefs.sellerShopName.ifBlank { "Neko Shop" })
            .replace("{pay}", prefs.sellerPaymentAccounts.ifBlank { "KBZPay / WavePay" })
    }

    fun matchShortcutAtEnd(beforeCursor: String, prefs: KeyboardPrefs): SellerShortcutMatch? {
        val m = Regex("(?:^|\\s)(;[a-zA-Z0-9_]{2,16})$").find(beforeCursor) ?: return null
        val typed = m.groupValues[1].lowercase()
        val tone = prefs.sellerTone

        val customMap = prefs.getSellerCustomShortcuts()
        val customTxt = customMap[typed]
        if (customTxt != null) {
            return SellerShortcutMatch(typed, adaptToneString(customTxt, tone), typed.length)
        }

        val builtIn = shortcuts.firstOrNull { it.shortcut.equals(typed, ignoreCase = true) } ?: return null
        return SellerShortcutMatch(typed, renderText(builtIn.text, tone, prefs), typed.length)
    }

    fun suggestShortcuts(beforeCursor: String, prefs: KeyboardPrefs, limit: Int = 6): List<SellerShortcutMatch> {
        val m = Regex("(?:^|\\s)(;[a-zA-Z0-9_]*)$").find(beforeCursor) ?: return emptyList()
        val token = m.groupValues[1].lowercase()
        val tone = prefs.sellerTone
        val out = ArrayList<SellerShortcutMatch>()

        for ((sc, txt) in prefs.getSellerCustomShortcuts()) {
            if (sc.lowercase().startsWith(token)) {
                out.add(SellerShortcutMatch(sc, adaptToneString(txt, tone), token.length))
                if (out.size >= limit) return out
            }
        }
        for (s in shortcuts) {
            if (s.shortcut.lowercase().startsWith(token)) {
                out.add(SellerShortcutMatch(s.shortcut, renderText(s.text, tone, prefs), token.length))
                if (out.size >= limit) break
            }
        }
        return out
    }

    fun filterTemplates(
        category: String,
        query: String,
        prefs: KeyboardPrefs,
        favOnly: Boolean = false,
    ): List<SellerTemplate> {
        val q = query.trim().lowercase()
        val favs = prefs.getSellerFavorites().toSet()
        return templates.filter { item ->
            if (favOnly && !favs.contains(item.id)) return@filter false
            if (!favOnly && q.isEmpty() && category != "all" && item.category != category) return@filter false
            if (q.isEmpty()) return@filter true
            item.text.female.lowercase().contains(q) ||
                item.text.male.lowercase().contains(q) ||
                (item.shortcut?.lowercase()?.contains(q) == true) ||
                item.keywords.any { it.lowercase().contains(q) }
        }
    }

    private fun fmtMMK(v: Long): String = NumberFormat.getNumberInstance(Locale.US).format(v)

    fun calculateInvoice(
        unitPrice: Long,
        qty: Int,
        discountPct: Int,
        deliveryFee: Long,
        paidAmount: Long,
        tone: String,
        itemName: String = "",
        shopName: String = "",
        paymentAccounts: String = "",
    ): SellerInvoiceResult {
        val safeUnit = maxOf(0L, unitPrice)
        val safeQty = maxOf(1, qty)
        val safePct = discountPct.coerceIn(0, 100)
        val safeDeli = maxOf(0L, deliveryFee)
        val safePaid = maxOf(0L, paidAmount)

        val subtotal = safeUnit * safeQty
        val discountAmount = (subtotal * safePct) / 100L
        val total = maxOf(0L, subtotal - discountAmount + safeDeli)
        val balanceDue = maxOf(0L, total - safePaid)

        val suffix = when (tone) {
            "female" -> "ပါရှင့်။"
            "male" -> "ပါခင်ဗျာ။"
            else -> "ပါ။"
        }

        val lines = ArrayList<String>()
        if (shopName.isNotBlank()) lines.add("🧾 ${shopName.trim()} — Invoice")
        else lines.add("🧾 ငွေတောင်းခံလွှာ (Invoice)")
        if (itemName.isNotBlank()) lines.add("ပစ္စည်း — ${itemName.trim()}")
        lines.add("ပစ္စည်းဖိုး (${fmtMMK(safeUnit)} × $safeQty) — ${fmtMMK(subtotal)} ကျပ်")
        if (discountAmount > 0L) lines.add("လျှော့ဈေး ($safePct%) — −${fmtMMK(discountAmount)} ကျပ်")
        if (safeDeli > 0L) lines.add("ပို့ခ — ${fmtMMK(safeDeli)} ကျပ်")
        lines.add("စုစုပေါင်း — ${fmtMMK(total)} ကျပ်")
        if (safePaid > 0L) lines.add("ပေးချေပြီးငွေ — ${fmtMMK(safePaid)} ကျပ်")
        lines.add("ကျန်ငွေ — ${fmtMMK(balanceDue)} ကျပ်$suffix")
        if (paymentAccounts.isNotBlank()) {
            lines.add("")
            lines.add("💳 ငွေလွှဲရန်:")
            lines.add(paymentAccounts.trim())
        }

        return SellerInvoiceResult(subtotal, discountAmount, total, balanceDue, lines.joinToString("\n"))
    }

    fun generatePromoCaption(
        productName: String,
        priceStr: String,
        festivalLabel: String,
        tone: String,
        shopName: String = "",
    ): String {
        val prod = productName.trim().ifEmpty { "ပစ္စည်းအသစ်လေး" }
        val price = priceStr.trim().ifEmpty { "15,000" }
        val head = if (festivalLabel.isNotBlank()) "✨ [$festivalLabel] $prod ✨" else "✨ $prod ရောက်ပါပြီနော် ✨"
        val shopTag = if (shopName.isNotBlank()) "🏪 ${shopName.trim()} · " else ""
        val end = when (tone) {
            "female" -> "ရှင့်။"
            "male" -> "ခင်ဗျာ။"
            else -> "။"
        }
        return "$head\n💰 အထူးဈေး — $price ကျပ်\n📦 Instock အသင့်ရှိ · မြန်မာနိုင်ငံအနှံ့ Delivery ပို့ဆောင်ပေးပါတယ်\n💬 မှာယူလိုပါက Chat Box (သို့) Comment မှာ မေးမြန်းနိုင်ပါတယ်$end\n${shopTag}#OnlineShopMM #MyanmarShop #NekoSeller #ReadyStock"
    }
}
