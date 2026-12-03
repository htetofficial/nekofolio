package com.nekofolio.mobile.data

import android.content.Context
import android.net.Uri
import com.nekofolio.mobile.model.DictEntry
import com.nekofolio.mobile.model.DictPackSpec
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.zip.GZIPInputStream

/**
 * Desktop-Grade Offline Dictionary Engine for NekoMobile v1.1.0:
 * - Built-in instant EN↔MM starter dictionary (works immediately offline)
 * - 1-tap Download of all 5 Official Desktop NekoFolio Dictionary Packs (957K+ entries!)
 * - Import user's own .tsv, .tsv.gz, .csv, .json, .txt dictionary files via Android SAF
 * - Personal user dictionary + 1-tap sync to Neko Keyboard Personal Words
 */
class DictionaryEngine(private val context: Context) {

    private val dictDir = File(context.filesDir, "dictionaries").apply { mkdirs() }
    private val customWordsFile = File(dictDir, "personal_words.json")
    private val customPacksMetaFile = File(dictDir, "custom_packs.json")

    data class CustomDictPack(
        val id: String,
        val name: String,
        val fileName: String,
        val entryCount: Int,
        val importedAtMs: Long,
    )

    companion object {
        private const val BASE_URL = "https://htetofficial.github.io/nekofolio/offline-data/"

        val OFFICIAL_PACKS: List<DictPackSpec> = listOf(
            DictPackSpec(
                id = "ornagai",
                titleEn = "Ornagai English ↔ Myanmar",
                titleMy = "Ornagai အင်္ဂလိပ် ↔ မြန်မာ အဘိဓာန် (Desktop Pack)",
                langBadge = "EN↔MM",
                fileName = "ornagai-en-my.tsv",
                downloadUrl = "${BASE_URL}ornagai-en-my.tsv.gz",
                sizeLabel = "7.8 MB",
                approxEntries = "50,000+ entries",
            ),
            DictPackSpec(
                id = "oewn",
                titleEn = "Open English WordNet",
                titleMy = "English WordNet အပြည့်အစုံ (Definitions + Examples)",
                langBadge = "EN",
                fileName = "oewn-en.tsv",
                downloadUrl = "${BASE_URL}oewn-en.tsv.gz",
                sizeLabel = "7.2 MB",
                approxEntries = "155,000+ entries",
            ),
            DictPackSpec(
                id = "cedict",
                titleEn = "CC-CEDICT Chinese ↔ English",
                titleMy = "တရုတ် ↔ အင်္ဂလိပ် အဘိဓာန် (Pinyin ပါဝင်)",
                langBadge = "ZH↔EN",
                fileName = "cedict-zh-en.tsv",
                downloadUrl = "${BASE_URL}cedict-zh-en.tsv.gz",
                sizeLabel = "5.6 MB",
                approxEntries = "124,000+ entries",
            ),
            DictPackSpec(
                id = "edict2",
                titleEn = "JMdict / EDICT2 Japanese ↔ English",
                titleMy = "ဂျပန် ↔ အင်္ဂလိပ် အဘိဓာန်",
                langBadge = "JA↔EN",
                fileName = "edict2-ja-en.tsv",
                downloadUrl = "${BASE_URL}edict2-ja-en.tsv.gz",
                sizeLabel = "6.9 MB",
                approxEntries = "210,000+ entries",
            ),
            DictPackSpec(
                id = "volubilis",
                titleEn = "Volubilis Thai ↔ English",
                titleMy = "ထိုင်း ↔ အင်္ဂလိပ် အဘိဓာန်",
                langBadge = "TH↔EN",
                fileName = "volubilis-th-en.tsv",
                downloadUrl = "${BASE_URL}volubilis-th-en.tsv.gz",
                sizeLabel = "10.0 MB",
                approxEntries = "400,000+ entries",
            ),
        )

        val STARTER_ENTRIES: List<DictEntry> = listOf(
            DictEntry("cat", "/kæt/", "noun", "ကြောင် · ချစ်စရာအိမ်မွေးတိရစ္ဆာန် (Neko)", "The white cat is sleeping on the desk.", "Starter EN↔MM"),
            DictEntry("book", "/bʊk/", "noun", "စာအုပ် · မှတ်တမ်းစာအုပ်", "I read a chapter of my favorite book every night.", "Starter EN↔MM"),
            DictEntry("write", "/raɪt/", "verb", "ရေးသားသည် · စာစီသည်", "Write your daily journal in NekoMobile.", "Starter EN↔MM"),
            DictEntry("story", "/ˈstɔːri/", "noun", "ပုံပြင် · ဝတ္ထု · ဇာတ်လမ်း", "Every great novel begins with one short story.", "Starter EN↔MM"),
            DictEntry("novel", "/ˈnɒv.əl/", "noun", "ဝတ္ထုရှည် · စိတ်ကူးယဉ်စာအုပ်", "She finished drafting her first Myanmar novel.", "Starter EN↔MM"),
            DictEntry("character", "/ˈkær.ək.tər/", "noun", "ဇာတ်ကောင် · စရိုက်လက္ခဏာ · အက္ခရာ", "Track each character inside the Database tab.", "Starter EN↔MM"),
            DictEntry("dictionary", "/ˈdɪk.ʃən.əri/", "noun", "အဘိဓာန် · စကားလုံးအဓိပ္ပာယ်ကျမ်း", "Download Ornagai EN↔MM for 50,000+ offline words.", "Starter EN↔MM"),
            DictEntry("database", "/ˈdeɪ.tə.beɪs/", "noun", "ဒေတာဘေ့စ် · စနစ်တကျစုစည်းထားသော အချက်အလက်ဇယား", "Organize notes, books, and expenses in a database.", "Starter EN↔MM"),
            DictEntry("library", "/ˈlaɪ.brər.i/", "noun", "စာကြည့်တိုက် · စာအုပ်စုစည်းမှု", "Import .epub books into your pocket library.", "Starter EN↔MM"),
            DictEntry("chapter", "/ˈtʃæp.tər/", "noun", "အခန်း · စာအုပ်အပိုင်း", "Swipe left to flip to the next chapter.", "Starter EN↔MM"),
            DictEntry("keyboard", "/ˈkiː.bɔːd/", "noun", "ကီးဘုတ် · လက်ကွက်", "Neko Keyboard syncs its theme live with NekoMobile.", "Starter EN↔MM"),
            DictEntry("beautiful", "/ˈbjuː.tɪ.fəl/", "adj", "လှပသော · တင့်တယ်သော", "What a beautiful sakura morning!", "Starter EN↔MM"),
            DictEntry("christmas", "/ˈkrɪs.məs/", "noun", "ခရစ္စမတ်ပွဲတော် (ဒီဇင်ဘာ ၂၅)", "Merry Christmas and Happy New Year!", "Starter EN↔MM"),
            DictEntry("happy", "/ˈhæp.i/", "adj", "ပျော်ရွှင်သော · ဝမ်းမြောက်သော", "Wishing you a happy and peaceful day.", "Starter EN↔MM"),
            DictEntry("friend", "/frend/", "noun", "သူငယ်ချင်း · မိတ်ဆွေ", "Share your favorite quote with a friend.", "Starter EN↔MM"),
            DictEntry("dream", "/driːm/", "noun / verb", "အိပ်မက် · စိတ်ကူးအိပ်မက်မက်သည်", "Never stop chasing your creative dreams.", "Starter EN↔MM"),
            DictEntry("love", "/lʌv/", "noun / verb", "အချစ် · ချစ်မြတ်နိုးသည်", "Written with love and care.", "Starter EN↔MM"),
            DictEntry("peace", "/piːs/", "noun", "ငြိမ်းချမ်းရေး · အေးချမ်းမှု", "A quiet cup of tea brings inner peace.", "Starter EN↔MM"),
            DictEntry("morning", "/ˈmɔː.nɪŋ/", "noun", "မနက်ခင်း · နံနက်ပိုင်း", "Good morning! Ready for today's writing goal?", "Starter EN↔MM"),
            DictEntry("night", "/naɪt/", "noun", "ညအချိန် · ညဉ့်", "Switch to OLED Night mode for cozy late-night reading.", "Starter EN↔MM"),
            DictEntry("flower", "/ˈflaʊ.ər/", "noun", "ပန်းပွင့် · ပန်း", "Padauk flowers bloom golden in Thingyan.", "Starter EN↔MM"),
            DictEntry("coffee", "/ˈkɒf.i/", "noun", "ကော်ဖီ", "Hot coffee and a fresh notebook.", "Starter EN↔MM"),
            DictEntry("tea", "/tiː/", "noun", "လက်ဖက်ရည် · ရေနွေးကြမ်း", "Myanmar green tea with afternoon snacks.", "Starter EN↔MM"),
            DictEntry("music", "/ˈmjuː.zɪk/", "noun", "ဂီတ · တေးသီချင်း", "Soft lo-fi music helps while writing.", "Starter EN↔MM"),
            DictEntry("note", "/nəʊt/", "noun", "မှတ်စု · အတိုချုပ်မှတ်တမ်း", "Pin an important note directly to Neko Keyboard.", "Starter EN↔MM"),
            DictEntry("folder", "/ˈfəʊl.dər/", "noun", "ဖိုင်တွဲ · ဖိုလ်ဒါ", "Group chapters neatly inside a project folder.", "Starter EN↔MM"),
            DictEntry("backup", "/ˈbæk.ʌp/", "noun", "အရန်သိမ်းဆည်းမှု · ဖိုင်မိတ္တူ", "Export a full JSON backup anytime in Settings.", "Starter EN↔MM"),
            DictEntry("inspire", "/ɪnˈspaɪər/", "verb", "စိတ်ကူးဉာဏ်ပွင့်စေသည် · လှုံ့ဆော်အားပေးသည်", "Great books inspire new ideas.", "Starter EN↔MM"),
            DictEntry("journal", "/ˈdʒɜː.nəl/", "noun", "ဒိုင်ယာရီ · နေ့စဉ်မှတ်တမ်း", "Keep a 5-minute gratitude journal every evening.", "Starter EN↔MM"),
            DictEntry("language", "/ˈlæŋ.ɡwɪdʒ/", "noun", "ဘာသာစကား", "Myanmar and English bilingual writing support.", "Starter EN↔MM"),
            DictEntry("မြန်မာ", "Myan-ma", "နာမ်", "မြန်မာနိုင်ငံ · မြန်မာဘာသာစကား (Myanmar / Burmese)", "မြန်မာစာ Unicode ဖြင့် သပ်ရပ်စွာ ရေးသားနိုင်သည်။", "Starter MM↔EN"),
            DictEntry("မင်္ဂလာပါ", "Min-ga-la-ba", "နှုတ်ဆက်စကား", "Hello / Greetings — မြန်မာယဉ်ကျေးမှု နှုတ်ခွန်းဆက်စကား", "မင်္ဂလာပါ၊ ဒီနေ့ ပျော်ရွှင်စရာနေ့လေးဖြစ်ပါစေ။", "Starter MM↔EN"),
            DictEntry("ကျေးဇူးတင်ပါတယ်", "Kyei-zu-tin-ba-de", "စကားစု", "Thank you very much — ကျေးဇူးအထူးတင်ရှိကြောင်း ပြောဆိုခြင်း", "ကူညီပေးတဲ့အတွက် ကျေးဇူးအများကြီးတင်ပါတယ်။", "Starter MM↔EN"),
            DictEntry("စာအုပ်", "Sa-ote", "နာမ်", "Book — စာရွက်များစုစည်းချုပ်လုပ်ထားသော ဖတ်စရာ", "ညအိပ်ရာဝင်ခါနီး စာအုပ်တစ်အုပ်ဖတ်လေ့ရှိသည်။", "Starter MM↔EN"),
            DictEntry("ဝတ္ထု", "Wut-htu", "နာမ်", "Novel / Fiction story — ဇာတ်လမ်းဖွဲ့စာပေ", "ဝတ္ထုတိုလေးတစ်ပုဒ် စရေးနေပါတယ်။", "Starter MM↔EN"),
            DictEntry("ကဗျာ", "Ka-bya", "နာမ်", "Poem / Poetry — ကာရန်နဘေဖြင့် ဖွဲ့ဆိုထားသော စာပေ", "မိုးရာသီကဗျာလေးတစ်ပုဒ် ရေးစပ်ထားသည်။", "Starter MM↔EN"),
            DictEntry("အဘိဓာန်", "A-bi-dan", "နာမ်", "Dictionary — စကားလုံးများ၏ အဓိပ္ပာယ်ရှင်းလင်းချက်ကျမ်း", "Desktop NekoFolio အဘိဓာန်များကို တိုက်ရိုက်ထည့်သွင်းနိုင်သည်။", "Starter MM↔EN"),
            DictEntry("မှတ်စု", "Hmat-su", "နာမ်", "Note / Memo — အရေးကြီးအချက်အလက် အတိုချုပ်မှတ်တမ်း", "အတွေးလေးပေါ်လာတာနဲ့ မှတ်စုထဲ ချက်ချင်းရေးထားလိုက်ပါ။", "Starter MM↔EN"),
            DictEntry("ချစ်စရာ", "Chit-sa-ya", "နာမဝိသေသန", "Cute / Adorable / Lovely", "ချစ်စရာပန်းရောင် Theme လေးကို ရွေးထားပါတယ်။", "Starter MM↔EN"),
            DictEntry("ပျော်ရွှင်", "Pyaw-shwin", "ကြိယာ/နာမဝိသေသန", "Happy / Joyful / Cheerful", "ပျော်ရွှင်ချမ်းမြေ့သော နေ့ရက်လေးဖြစ်ပါစေ။", "Starter MM↔EN"),
        )
    }

    fun isOfficialPackInstalled(pack: DictPackSpec): Boolean {
        val f = File(dictDir, pack.fileName)
        return f.exists() && f.length() > 1024L
    }

    fun installedOfficialCount(): Int = OFFICIAL_PACKS.count { isOfficialPackInstalled(it) }

    fun getTotalStorageBytes(): Long {
        return dictDir.listFiles()?.sumOf { it.length() } ?: 0L
    }

    fun deleteOfficialPack(pack: DictPackSpec): Boolean {
        return File(dictDir, pack.fileName).delete()
    }

    /**
     * Streams & gunzips an official Desktop NekoFolio .tsv.gz pack directly into filesDir/dictionaries/.
     * Must be called on a background thread.
     */
    fun downloadOfficialPack(
        pack: DictPackSpec,
        onProgress: (percent: Int, downloadedBytes: Long) -> Unit,
    ): Boolean {
        val targetFile = File(dictDir, pack.fileName)
        val tmpGz = File(dictDir, "${pack.fileName}.gz.tmp")
        val tmpOut = File(dictDir, "${pack.fileName}.tmp")
        try {
            val conn = (URL(pack.downloadUrl).openConnection() as HttpURLConnection).apply {
                connectTimeout = 20000
                readTimeout = 30000
                instanceFollowRedirects = true
                setRequestProperty("User-Agent", "NekoMobile/1.1.0 (Android)")
            }
            if (conn.responseCode !in 200..299) return false
            val totalLen = conn.contentLengthLong.coerceAtLeast(1L)
            var downloaded = 0L
            conn.inputStream.use { input ->
                FileOutputStream(tmpGz).use { out ->
                    val buf = ByteArray(16384)
                    var read: Int
                    while (input.read(buf).also { read = it } != -1) {
                        out.write(buf, 0, read)
                        downloaded += read
                        val pct = ((downloaded * 85L) / totalLen).toInt().coerceIn(1, 85)
                        onProgress(pct, downloaded)
                    }
                }
            }
            conn.disconnect()
            onProgress(90, downloaded)
            GZIPInputStream(FileInputStream(tmpGz)).use { gzIn ->
                FileOutputStream(tmpOut).use { out ->
                    val buf = ByteArray(16384)
                    var read: Int
                    while (gzIn.read(buf).also { read = it } != -1) {
                        out.write(buf, 0, read)
                    }
                }
            }
            tmpGz.delete()
            if (targetFile.exists()) targetFile.delete()
            tmpOut.renameTo(targetFile)
            onProgress(100, targetFile.length())
            return targetFile.exists() && targetFile.length() > 1024L
        } catch (_: Exception) {
            tmpGz.delete()
            tmpOut.delete()
            return false
        }
    }

    // ==================== PERSONAL WORDS ====================

    fun loadPersonalWords(): MutableList<DictEntry> {
        if (!customWordsFile.exists()) return mutableListOf()
        return try {
            val arr = JSONArray(customWordsFile.readText())
            MutableList(arr.length()) { i ->
                val o = arr.getJSONObject(i)
                DictEntry(
                    word = o.optString("word"),
                    phonetic = o.optString("phonetic"),
                    pos = o.optString("pos", "custom"),
                    definition = o.optString("definition"),
                    example = o.optString("example"),
                    source = "Personal",
                )
            }
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    fun addPersonalWord(entry: DictEntry) {
        val list = loadPersonalWords()
        list.removeAll { it.word.equals(entry.word, ignoreCase = true) }
        list.add(0, entry.copy(source = "Personal"))
        savePersonalWords(list)
    }

    fun deletePersonalWord(word: String) {
        val list = loadPersonalWords()
        list.removeAll { it.word.equals(word, ignoreCase = true) }
        savePersonalWords(list)
    }

    private fun savePersonalWords(list: List<DictEntry>) {
        val arr = JSONArray()
        list.forEach { e ->
            arr.put(
                JSONObject().apply {
                    put("word", e.word)
                    put("phonetic", e.phonetic)
                    put("pos", e.pos)
                    put("definition", e.definition)
                    put("example", e.example)
                }
            )
        }
        customWordsFile.writeText(arr.toString())
    }

    // ==================== CUSTOM IMPORTED DICTIONARY FILES ====================

    fun loadCustomPacks(): MutableList<CustomDictPack> {
        if (!customPacksMetaFile.exists()) return mutableListOf()
        return try {
            val arr = JSONArray(customPacksMetaFile.readText())
            MutableList(arr.length()) { i ->
                val o = arr.getJSONObject(i)
                CustomDictPack(
                    id = o.optString("id"),
                    name = o.optString("name"),
                    fileName = o.optString("fileName"),
                    entryCount = o.optInt("entryCount"),
                    importedAtMs = o.optLong("importedAtMs"),
                )
            }
        } catch (_: Exception) {
            mutableListOf()
        }
    }

    private fun saveCustomPacks(packs: List<CustomDictPack>) {
        val arr = JSONArray()
        packs.forEach { p ->
            arr.put(
                JSONObject().apply {
                    put("id", p.id)
                    put("name", p.name)
                    put("fileName", p.fileName)
                    put("entryCount", p.entryCount)
                    put("importedAtMs", p.importedAtMs)
                }
            )
        }
        customPacksMetaFile.writeText(arr.toString())
    }

    fun deleteCustomPack(pack: CustomDictPack) {
        File(dictDir, pack.fileName).delete()
        val packs = loadCustomPacks()
        packs.removeAll { it.id == pack.id }
        saveCustomPacks(packs)
    }

    /**
     * Imports user-supplied .tsv, .tsv.gz, .csv, .json, or .txt dictionary file into normalized TSV.
     */
    fun importCustomDictionaryUri(uri: Uri, displayName: String): CustomDictPack? {
        val lower = displayName.lowercase()
        val id = "custom_${System.currentTimeMillis()}"
        val outName = "$id.tsv"
        val outFile = File(dictDir, outName)
        var count = 0
        try {
            val rawStream = context.contentResolver.openInputStream(uri) ?: return null
            val stream = if (lower.endsWith(".gz")) GZIPInputStream(rawStream) else rawStream
            val textContent = BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }

            FileOutputStream(outFile).bufferedWriter(Charsets.UTF_8).use { writer ->
                if (lower.endsWith(".json")) {
                    val trimmed = textContent.trim()
                    if (trimmed.startsWith("[")) {
                        val arr = JSONArray(trimmed)
                        for (i in 0 until arr.length()) {
                            val o = arr.optJSONObject(i) ?: continue
                            val w = (o.optString("word").ifBlank { o.optString("term").ifBlank { o.optString("headword") } }).trim()
                            val def = (o.optString("definition").ifBlank { o.optString("meaning").ifBlank { o.optString("def") } }).trim()
                            if (w.isNotEmpty() && def.isNotEmpty()) {
                                val ph = o.optString("phonetic").replace("\t", " ")
                                val pos = o.optString("pos").replace("\t", " ")
                                val ex = o.optString("example").replace("\t", " ")
                                writer.write("${w.replace("\t", " ")}\t$ph\t$pos\t${def.replace("\t", " ").replace("\n", " ")}\t${ex.replace("\n", " ")}\n")
                                count++
                            }
                        }
                    } else if (trimmed.startsWith("{")) {
                        val obj = JSONObject(trimmed)
                        val keys = obj.keys()
                        while (keys.hasNext()) {
                            val k = keys.next()
                            val v = obj.optString(k).trim()
                            if (k.isNotBlank() && v.isNotBlank()) {
                                writer.write("${k.replace("\t", " ")}\t\t\t${v.replace("\t", " ").replace("\n", " ")}\t\n")
                                count++
                            }
                        }
                    }
                } else {
                    textContent.lineSequence().forEach { line ->
                        val clean = line.trim()
                        if (clean.isEmpty() || clean.startsWith("#")) return@forEach
                        val parts = when {
                            clean.contains('\t') -> clean.split('\t')
                            lower.endsWith(".csv") -> parseCsvLine(clean)
                            clean.contains(" - ") -> clean.split(" - ", limit = 2)
                            clean.contains(" : ") -> clean.split(" : ", limit = 2)
                            clean.contains('=') -> clean.split('=', limit = 2)
                            else -> emptyList()
                        }
                        if (parts.size >= 4) {
                            writer.write("${parts[0].trim()}\t${parts[1].trim()}\t${parts[2].trim()}\t${parts[3].trim()}\t${parts.getOrNull(4)?.trim().orEmpty()}\n")
                            count++
                        } else if (parts.size == 3) {
                            writer.write("${parts[0].trim()}\t\t${parts[1].trim()}\t${parts[2].trim()}\t\n")
                            count++
                        } else if (parts.size == 2) {
                            writer.write("${parts[0].trim()}\t\t\t${parts[1].trim()}\t\n")
                            count++
                        }
                    }
                }
            }
            if (count == 0) {
                outFile.delete()
                return null
            }
            val pack = CustomDictPack(
                id = id,
                name = displayName.substringBeforeLast('.').ifBlank { "Custom Dictionary" },
                fileName = outName,
                entryCount = count,
                importedAtMs = System.currentTimeMillis(),
            )
            val packs = loadCustomPacks()
            packs.add(0, pack)
            saveCustomPacks(packs)
            return pack
        } catch (_: Exception) {
            outFile.delete()
            return null
        }
    }

    private fun parseCsvLine(line: String): List<String> {
        val result = mutableListOf<String>()
        val sb = StringBuilder()
        var inQuotes = false
        var i = 0
        while (i < line.length) {
            val ch = line[i]
            when {
                ch == '"' -> {
                    if (inQuotes && i + 1 < line.length && line[i + 1] == '"') {
                        sb.append('"')
                        i++
                    } else {
                        inQuotes = !inQuotes
                    }
                }
                ch == ',' && !inQuotes -> {
                    result.add(sb.toString())
                    sb.clear()
                }
                else -> sb.append(ch)
            }
            i++
        }
        result.add(sb.toString())
        return result
    }

    // ==================== FAST STREAMING OFFLINE SEARCH ====================

    /**
     * Searches Personal words, Starter entries, installed Official Desktop Packs, and Custom Packs.
     * Prioritizes exact matches > prefix matches > substring matches.
     * Safe to invoke from background thread!
     */
    fun search(query: String, limit: Int = 30): List<DictEntry> {
        val q = query.trim()
        if (q.isEmpty()) return loadPersonalWords().take(6) + STARTER_ENTRIES.take(14)
        val qLower = q.lowercase()

        val exact = mutableListOf<DictEntry>()
        val prefix = mutableListOf<DictEntry>()
        val contains = mutableListOf<DictEntry>()

        fun consider(entry: DictEntry) {
            val wLower = entry.word.lowercase()
            when {
                wLower == qLower -> if (exact.size < limit) exact.add(entry)
                wLower.startsWith(qLower) -> if (prefix.size < limit) prefix.add(entry)
                wLower.contains(qLower) || entry.definition.lowercase().contains(qLower) ->
                    if (contains.size < limit) contains.add(entry)
            }
        }

        // 1. Personal + Starter first (instant)
        loadPersonalWords().forEach(::consider)
        STARTER_ENTRIES.forEach(::consider)

        // 2. Installed Custom Packs
        for (pack in loadCustomPacks()) {
            val f = File(dictDir, pack.fileName)
            if (f.exists()) scanTsvFile(f, pack.name, qLower, exact, prefix, contains, limit)
            if (exact.size + prefix.size >= limit) break
        }

        // 3. Installed Official Desktop Packs
        for (pack in OFFICIAL_PACKS) {
            val f = File(dictDir, pack.fileName)
            if (f.exists()) scanTsvFile(f, pack.langBadge, qLower, exact, prefix, contains, limit)
            if (exact.size + prefix.size >= limit) break
        }

        val combined = LinkedHashMap<String, DictEntry>()
        (exact + prefix + contains).forEach { e ->
            val key = "${e.word.lowercase()}|${e.source}|${e.definition.take(28)}"
            if (!combined.containsKey(key) && combined.size < limit) {
                combined[key] = e
            }
        }
        return combined.values.toList()
    }

    private fun scanTsvFile(
        file: File,
        sourceName: String,
        qLower: String,
        exact: MutableList<DictEntry>,
        prefix: MutableList<DictEntry>,
        contains: MutableList<DictEntry>,
        limit: Int,
    ) {
        try {
            BufferedReader(InputStreamReader(FileInputStream(file), Charsets.UTF_8), 32768).use { reader ->
                var line: String?
                while (reader.readLine().also { line = it } != null) {
                    val ln = line ?: continue
                    val tab1 = ln.indexOf('\t')
                    if (tab1 <= 0) continue
                    val word = ln.substring(0, tab1)
                    val wLower = word.lowercase()
                    val isExact = wLower == qLower
                    val isPrefix = !isExact && wLower.startsWith(qLower)
                    val isSub = !isExact && !isPrefix && (
                        wLower.contains(qLower) ||
                            (contains.size < limit && ln.lowercase().contains(qLower))
                        )
                    if (!isExact && !isPrefix && !isSub) continue

                    val parts = ln.split('\t')
                    val entry = DictEntry(
                        word = word,
                        phonetic = parts.getOrNull(1).orEmpty(),
                        pos = parts.getOrNull(2).orEmpty(),
                        definition = parts.getOrNull(3).orEmpty().ifBlank { parts.getOrNull(1).orEmpty() },
                        example = parts.getOrNull(4).orEmpty(),
                        source = sourceName,
                    )
                    when {
                        isExact -> if (exact.size < limit) exact.add(entry)
                        isPrefix -> if (prefix.size < limit) prefix.add(entry)
                        else -> if (contains.size < limit) contains.add(entry)
                    }
                    if (exact.size >= limit) break
                }
            }
        } catch (_: Exception) {
            // ignore corrupted line/file
        }
    }
}
