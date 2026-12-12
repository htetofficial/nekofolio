import Foundation
import UIKit

struct SuggestionCandidate: Equatable {
    let display: String
    let commitText: String
    let replaceLength: Int
    let joinWithSpace: Bool
    let isFix: Bool
    let badge: String
}

struct NekoDictEntry: Equatable {
    let headword: String
    let meaning: String
}

struct SellerCategory: Equatable {
    let id: String
    let icon: String
    let labelMy: String
}

struct SellerItem: Equatable {
    let category: String
    let female: String
    let male: String
    let neutral: String
}

enum OfficeRichStyle {
    case bold
    case italic
    case underline
}

/// Unified Offline Intelligence Engine for iPad Neko Keyboard:
/// - 102k Myanmar Context-Aware Predictions (`myanmar_context_102k.json.gz`, `join: none|space`)
/// - Myanglish Romanized Burmese Converter (`neko_myanglish.json.gz`)
/// - Shan / Mon / Sgaw Karen / Pāḷi Wordlists + Myanmar3 Bigrams
/// - 18,000+ Core EN<->MY Dictionary & Quick Phrase Translator
/// - Online Shop Seller Mode Templates & Shortcuts (`;mg`, `;ty`, etc.)
/// - English UITextChecker Spell & Next-Word Completions
final class NekoIntelligenceEngine {
    static let shared = NekoIntelligenceEngine()

    private let lock = NSLock()
    private var started = false
    private(set) var isReady = false

    private var enNextWords: [String: [String]] = [:]
    private var mmUnigrams: [String] = []
    private var mmBigrams: [String: [String]] = [:]
    private var contextRecords: [String: [(pred: String, weight: Int, joinSpace: Bool)]] = [:]
    private var myanglishAliases: [String: [(text: String, priority: Int)]] = [:]
    private var shanWords: [String] = []
    private var monWords: [String] = []
    private var karenWords: [String] = []
    private var paliRomanWords: [String] = []
    private var paliMyanmarWords: [String] = []
    private var dictEnToMy: [(en: String, my: String)] = []
    private var dictIndex: [String: String] = [:]
    private var sellerCats: [SellerCategory] = []
    private var sellerItemsList: [SellerItem] = []
    private var sellerShortcutMap: [String: SellerItem] = [:]

    private lazy var textChecker = UITextChecker()
    private var mappedMyanmarWordsData: Data = Data()

    private let englishProtected: Set<String> = [
        "a", "an", "the", "i", "you", "he", "she", "it", "we", "they", "is", "are", "am", "was", "were",
        "to", "of", "in", "on", "at", "for", "from", "with", "and", "or", "but", "not", "no", "yes",
        "ok", "okay", "hi", "hello", "thanks", "thank", "please", "good", "bad", "my", "your", "our",
        "app", "ipad", "iphone", "mac", "email", "file", "pdf", "word", "note", "code", "work", "home",
        "office", "school", "book", "read", "write", "neko", "find", "copy", "cut", "paste", "undo", "redo"
    ]

    private init() {}

    func preloadAsync() {
        lock.lock()
        if started { lock.unlock(); return }
        started = true
        lock.unlock()

        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            self?.loadAllAssets()
        }
    }

    private func loadResourceData(_ name: String, ext: String) -> Data? {
        guard let url = Bundle.main.url(forResource: name, withExtension: ext) else { return nil }
        if ext == "gz" || name.hasSuffix(".tsv") || name.hasSuffix(".json") {
            guard let raw = try? Data(contentsOf: url) else { return nil }
            return ext == "gz" ? GzipInflate.gunzip(raw) : raw
        }
        return try? Data(contentsOf: url, options: .mappedIfSafe)
    }

    private func loadAllAssets() {
        // 1. Mapped raw BurmeseWords.txt (zero RAM bloat)
        if let bwUrl = Bundle.main.url(forResource: "BurmeseWords", withExtension: "txt"),
           let d = try? Data(contentsOf: bwUrl, options: .mappedIfSafe) {
            lock.lock(); mappedMyanmarWordsData = d; lock.unlock()
        }

        // 2. English Next Words TSV
        if let data = loadResourceData("EnglishNextWords", ext: "tsv"),
           let text = String(data: data, encoding: .utf8) {
            var nextMap: [String: [String]] = [:]
            for line in text.split(separator: "\n") {
                let parts = line.split(separator: "\t").map(String.init)
                if parts.count >= 2 {
                    nextMap[parts[0].lowercased()] = Array(parts.dropFirst().prefix(4))
                }
            }
            lock.lock(); enNextWords = nextMap; lock.unlock()
        }

        // 3. Myanmar3 Unigrams & Bigrams
        if let data = loadResourceData("myanmar3.json", ext: "gz"),
           let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            var uOut: [String] = []
            if let unigrams = obj["unigrams"] as? [[Any]] {
                uOut.reserveCapacity(min(unigrams.count, 10_000))
                for entry in unigrams.prefix(10_000) {
                    if let w = entry.first as? String, !w.isEmpty { uOut.append(w) }
                }
            }
            var bOut: [String: [String]] = [:]
            if let bigrams = obj["bigrams"] as? [String: [String]] {
                for (k, v) in bigrams { bOut[k] = Array(v.prefix(4)) }
            }
            lock.lock(); mmUnigrams = uOut; mmBigrams = bOut; lock.unlock()
        }

        // 4. 102k Myanmar Context-Aware Predictions
        if let data = loadResourceData("myanmar_context_102k.json", ext: "gz"),
           let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
           let recs = obj["records"] as? [String: [[Any]]] {
            var out: [String: [(String, Int, Bool)]] = [:]
            out.reserveCapacity(recs.count)
            for (ctx, rows) in recs {
                var items: [(String, Int, Bool)] = []
                for row in rows.prefix(4) {
                    guard let pred = row.first as? String else { continue }
                    let weight = (row.count > 1 ? row[1] as? Int : nil) ?? 50
                    let joinVal = (row.count > 3 ? row[3] as? Int : nil) ?? 0
                    items.append((pred, weight, joinVal == 1))
                }
                if !items.isEmpty { out[ctx] = items }
            }
            lock.lock(); contextRecords = out; lock.unlock()
        }

        // 5. Myanglish Lexicon
        if let data = loadResourceData("neko_myanglish.json", ext: "gz"),
           let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
           let lex = obj["lexicon"] as? [[String: Any]] {
            var aliasMap: [String: [(String, Int)]] = [:]
            for item in lex {
                guard let myText = item["text"] as? String,
                      let aliases = item["aliases"] as? [String] else { continue }
                let prio = item["priority"] as? Int ?? 5
                for a in aliases {
                    let key = a.lowercased().trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !key.isEmpty else { continue }
                    aliasMap[key, default: []].append((myText, prio))
                }
            }
            for k in aliasMap.keys {
                aliasMap[k]?.sort { $0.1 > $1.1 }
            }
            lock.lock(); myanglishAliases = aliasMap; lock.unlock()
        }

        // 6. Ethnic Scripts (Shan / Mon / Sgaw Karen) + Pāḷi
        loadEthnicUnigrams("shan.json") { [weak self] list in
            self?.lock.lock(); self?.shanWords = list; self?.lock.unlock()
        }
        loadEthnicUnigrams("mon.json") { [weak self] list in
            self?.lock.lock(); self?.monWords = list; self?.lock.unlock()
        }
        loadEthnicUnigrams("sgaw-karen.json") { [weak self] list in
            self?.lock.lock(); self?.karenWords = list; self?.lock.unlock()
        }

        if let data = loadResourceData("pali-words.tsv", ext: "gz"),
           let text = String(data: data, encoding: .utf8) {
            var pr: [String] = []
            var pm: [String] = []
            for line in text.split(separator: "\n").prefix(6_000) {
                let p = line.split(separator: "\t").map(String.init)
                if p.count >= 2 {
                    pr.append(p[0])
                    pm.append(p[1])
                }
            }
            lock.lock(); paliRomanWords = pr; paliMyanmarWords = pm; lock.unlock()
        }

        // 7. Concise Bilingual EN<->MY Dictionary
        if let data = loadResourceData("neko_ipad_dict.tsv", ext: "gz"),
           let text = String(data: data, encoding: .utf8) {
            var pairs: [(String, String)] = []
            var idx: [String: String] = [:]
            pairs.reserveCapacity(18_000)
            for line in text.split(separator: "\n") {
                let parts = line.split(separator: "\t", maxSplits: 1).map(String.init)
                if parts.count == 2 {
                    let en = parts[0].trimmingCharacters(in: .whitespaces)
                    let my = parts[1].trimmingCharacters(in: .whitespaces)
                    pairs.append((en, my))
                    let low = en.lowercased()
                    if idx[low] == nil { idx[low] = my }
                }
            }
            lock.lock(); dictEnToMy = pairs; dictIndex = idx; lock.unlock()
        }

        // 8. Online Shop Seller Data
        if let data = loadResourceData("neko_seller_data.json", ext: "gz"),
           let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            var cats: [SellerCategory] = []
            if let rawCats = obj["categories"] as? [[String: Any]] {
                for c in rawCats {
                    if let id = c["id"] as? String, let my = c["labelMy"] as? String {
                        cats.append(SellerCategory(id: id, icon: c["icon"] as? String ?? "💬", labelMy: my))
                    }
                }
            }
            var itemsList: [SellerItem] = []
            if let rawItems = obj["items"] as? [[String: Any]] {
                for it in rawItems {
                    guard let cat = it["category"] as? String,
                          let txt = it["text"] as? [String: String] else { continue }
                    itemsList.append(SellerItem(
                        category: cat,
                        female: txt["female"] ?? txt["neutral"] ?? "",
                        male: txt["male"] ?? txt["neutral"] ?? "",
                        neutral: txt["neutral"] ?? txt["female"] ?? ""
                    ))
                }
            }
            var sMap: [String: SellerItem] = [:]
            if let rawShort = obj["shortcuts"] as? [[String: Any]] {
                for sc in rawShort {
                    guard let key = sc["shortcut"] as? String,
                          let txt = sc["text"] as? [String: String] else { continue }
                    sMap[key.lowercased()] = SellerItem(
                        category: "shortcut",
                        female: txt["female"] ?? txt["neutral"] ?? "",
                        male: txt["male"] ?? txt["neutral"] ?? "",
                        neutral: txt["neutral"] ?? txt["female"] ?? ""
                    )
                }
            }
            lock.lock()
            sellerCats = cats
            sellerItemsList = itemsList
            sellerShortcutMap = sMap
            lock.unlock()
        }

        lock.lock(); isReady = true; lock.unlock()
    }

    private func loadEthnicUnigrams(_ name: String, assign: ([String]) -> Void) {
        guard let data = loadResourceData(name, ext: "gz"),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let unigrams = obj["unigrams"] as? [[Any]] else { return }
        var list: [String] = []
        list.reserveCapacity(min(unigrams.count, 6_000))
        for entry in unigrams.prefix(6_000) {
            if let w = entry.first as? String, !w.isEmpty { list.append(w) }
        }
        assign(list)
    }

    // MARK: - Predictions, Boundary Fixes, Myanglish & Math

    func predictions(
        beforeCursor: String,
        language: NekoLanguageMode,
        permitsPersonal: Bool
    ) -> [SuggestionCandidate] {
        var results: [SuggestionCandidate] = []
        var seen = Set<String>()

        func push(_ display: String, commit: String, replaceLen: Int, joinSpace: Bool = false, fix: Bool = false, badge: String = "") {
            guard results.count < 5, !commit.isEmpty, seen.insert(commit).inserted else { return }
            results.append(SuggestionCandidate(
                display: display, commitText: commit, replaceLength: replaceLen,
                joinWithSpace: joinSpace, isFix: fix, badge: badge
            ))
        }

        // 1. Instant Arithmetic (`120*5=` -> `600`)
        if let math = NekoArithmeticEvaluator.evaluate(beforeCursor: beforeCursor) {
            push("= \(math.answer)", commit: math.answer, replaceLen: 0, badge: "Calc")
        }

        // 2. Active Snippet Shortcut (`;mg`, `;ty`, etc.)
        if let semiRange = beforeCursor.range(of: ";[a-zA-Z0-9]+$", options: .regularExpression) {
            let code = String(beforeCursor[semiRange]).lowercased()
            if let custom = NekoPreferences.shared.customSnippets[code] {
                push("⚡ \(custom.prefix(20))", commit: custom, replaceLen: code.count, badge: code)
            } else {
                lock.lock(); let sc = sellerShortcutMap[code]; lock.unlock()
                if let sc {
                    push("🛍 \(sc.female.prefix(20))", commit: sc.female, replaceLen: code.count, badge: code)
                }
            }
        }

        // 3. Myanmar Boundary Guard & Grammar/Spelling Suggestions
        if language.isMyanmarScript, let fix = MyanmarBoundaryGuard.inspect(beforeCursor) {
            push("✓ \(fix.fixed)", commit: fix.fixed, replaceLen: fix.wrong.count, fix: true, badge: fix.isSpellingError ? "Spell" : "Style")
        }

        // 4. Myanglish Phonetic Transliteration
        if language == .myanglish, let token = extractTrailingAsciiWord(beforeCursor), !token.isEmpty {
            let low = token.lowercased()
            lock.lock(); let aliasHits = myanglishAliases[low] ?? []; lock.unlock()
            for hit in aliasHits.prefix(3) {
                push(hit.text, commit: hit.text + " ", replaceLen: token.count, badge: "Ph")
            }
            // Prefix matches
            if results.count < 3 && low.count >= 2 {
                lock.lock()
                let prefHits = myanglishAliases.keys.filter { $0.hasPrefix(low) }.prefix(3).compactMap { myanglishAliases[$0]?.first }
                lock.unlock()
                for hit in prefHits {
                    push(hit.text, commit: hit.text + " ", replaceLen: token.count, badge: "Ph")
                }
            }
            if englishProtected.contains(low) {
                push(token, commit: token, replaceLen: token.count, badge: "EN")
            }
            return results
        }

        // 5. Personal Learned Words (respect Incognito / Password fields)
        let trailingWord = extractTrailingToken(beforeCursor, myanmar: language.isMyanmarScript)
        if permitsPersonal && !NekoPreferences.shared.incognitoMode && !trailingWord.isEmpty {
            let learned = NekoPreferences.shared.learnedWords
                .filter { $0.key.lowercased().hasPrefix(trailingWord.lowercased()) && $0.key != trailingWord }
                .sorted { $0.value > $1.value }
            for entry in learned.prefix(2) {
                push(entry.key, commit: entry.key, replaceLen: trailingWord.count)
            }
        }

        // 6. Language-specific dictionary & context predictions
        switch language {
        case .english, .englishFlow:
            if !trailingWord.isEmpty {
                let nsRange = NSRange(location: 0, length: trailingWord.utf16.count)
                let misspelled = textChecker.rangeOfMisspelledWord(in: trailingWord, range: nsRange, startingAt: 0, wrap: false, language: "en_US")
                if misspelled.location != NSNotFound,
                   let guesses = textChecker.guesses(forWordRange: nsRange, in: trailingWord, language: "en_US") {
                    for g in guesses.prefix(2) {
                        push(g, commit: g, replaceLen: trailingWord.count, fix: true, badge: "Spell")
                    }
                }
                if let completions = textChecker.completions(forPartialWordRange: nsRange, in: trailingWord, language: "en_US") {
                    for c in completions.prefix(3) {
                        push(c, commit: c, replaceLen: trailingWord.count)
                    }
                }
            } else {
                // Next-word completion after trailing space
                let trimmed = beforeCursor.trimmingCharacters(in: .whitespacesAndNewlines)
                let words = trimmed.split(whereSeparator: \.isWhitespace).map { $0.lowercased() }
                let two = words.suffix(2).joined(separator: " ")
                let one = words.last ?? ""
                lock.lock()
                let nexts = enNextWords[two] ?? enNextWords[one] ?? (beforeCursor.isEmpty ? ["Hello", "I", "The", "Please"] : ["the", "and", "to", "is"])
                lock.unlock()
                for n in nexts {
                    push(n, commit: n + " ", replaceLen: 0)
                }
            }

        case .romanPali:
            if !trailingWord.isEmpty {
                let low = trailingWord.lowercased()
                lock.lock(); let hits = paliRomanWords.filter { $0.lowercased().hasPrefix(low) }.prefix(4); lock.unlock()
                for h in hits { push(h, commit: h + " ", replaceLen: trailingWord.count) }
            } else {
                for w in ["Buddha", "Dhamma", "Saṅgha", "Mettā", "Namo"] { push(w, commit: w + " ", replaceLen: 0) }
            }

        case .paliMonastic:
            if !trailingWord.isEmpty {
                lock.lock(); let hits = paliMyanmarWords.filter { $0.hasPrefix(trailingWord) }.prefix(4); lock.unlock()
                for h in hits { push(h, commit: h, replaceLen: trailingWord.count) }
            } else {
                for w in ["နမော", "ဗုဒ္ဓံ", "ဓမ္မံ", "သံဃံ", "သာဓု"] { push(w, commit: w, replaceLen: 0) }
            }

        case .shan:
            for item in predictFromUnigrams(shanWords, prefix: trailingWord, defaults: ["မႂ်ႇသုင်", "ယူႇလီ", "ၶွပ်ႈၸႂ်", "ႁဝ်း"]) {
                push(item.0, commit: item.1, replaceLen: item.2)
            }

        case .mon:
            for item in predictFromUnigrams(monWords, prefix: trailingWord, defaults: ["မၚ်္ဂလ", "တၚ်ဂုဏ်", "မန်", "အဲ"]) {
                push(item.0, commit: item.1, replaceLen: item.2)
            }

        case .karen:
            for item in predictFromUnigrams(karenWords, prefix: trailingWord, defaults: ["မင်္ဂလာ", "တၢ်ဘျုး", "ကညီ", "ယ"]) {
                push(item.0, commit: item.1, replaceLen: item.2)
            }

        case .burmeseTablet, .burmeseSmart, .burmeseGboard, .burmeseFlow:
            // Longest Context Match from 102k Records first!
            let tailTrim = beforeCursor.trimmingCharacters(in: CharacterSet(charactersIn: "\n"))
            let lastSpaceTrim = tailTrim.trimmingCharacters(in: .whitespaces)
            lock.lock()
            let directCtx = contextRecords[lastSpaceTrim]
                ?? (lastSpaceTrim.count > 12 ? contextRecords[String(lastSpaceTrim.suffix(12))] : nil)
                ?? (!trailingWord.isEmpty ? contextRecords[trailingWord] : nil)
            let bHits = !trailingWord.isEmpty ? mmBigrams[trailingWord] : nil
            lock.unlock()

            if let directCtx {
                for item in directCtx.prefix(3) {
                    let prefixSp = (beforeCursor.last != " " && item.joinSpace) ? " " : ""
                    push(item.pred, commit: prefixSp + item.pred, replaceLen: 0, joinSpace: item.joinSpace)
                }
            }
            if !trailingWord.isEmpty {
                lock.lock()
                let uniHits = mmUnigrams.filter { $0.hasPrefix(trailingWord) && $0 != trailingWord }.prefix(3)
                lock.unlock()
                for u in uniHits {
                    push(u, commit: u, replaceLen: trailingWord.count)
                }
            } else if let bHits {
                for b in bHits.prefix(3) {
                    push(b, commit: b, replaceLen: 0)
                }
            }
            if results.isEmpty {
                for w in ["မင်္ဂလာပါ", "ဟုတ်ကဲ့", "ကျေးဇူးတင်ပါတယ်", "ကောင်းပါပြီ"] {
                    push(w, commit: w, replaceLen: 0)
                }
            }

        case .myanglish:
            break
        }

        return results
    }

    private func predictFromUnigrams(
        _ list: [String],
        prefix: String,
        defaults: [String]
    ) -> [(String, String, Int)] {
        if prefix.isEmpty {
            return defaults.map { ($0, $0, 0) }
        }
        lock.lock()
        let hits = Array(list.filter { $0.hasPrefix(prefix) }.prefix(4))
        lock.unlock()
        return hits.map { ($0, $0, prefix.count) }
    }

    // MARK: - Dictionary & Translation

    func lookupDictionary(query: String, limit: Int = 25) -> [NekoDictEntry] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        lock.lock()
        let pairs = dictEnToMy
        lock.unlock()
        if q.isEmpty {
            return Array(pairs.prefix(limit)).map { NekoDictEntry(headword: $0.en, meaning: $0.my) }
        }
        var exact: [NekoDictEntry] = []
        var prefix: [NekoDictEntry] = []
        var contains: [NekoDictEntry] = []
        for (en, my) in pairs {
            let low = en.lowercased()
            if low == q || my == q {
                exact.append(NekoDictEntry(headword: en, meaning: my))
            } else if low.hasPrefix(q) || my.hasPrefix(q) {
                if prefix.count < limit { prefix.append(NekoDictEntry(headword: en, meaning: my)) }
            } else if (low.contains(q) || my.contains(q)) && contains.count < limit {
                contains.append(NekoDictEntry(headword: en, meaning: my))
            }
            if exact.count + prefix.count >= limit { break }
        }
        return Array((exact + prefix + contains).prefix(limit))
    }

    func quickTranslate(_ input: String) -> String {
        let q = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return "" }
        let low = q.lowercased()

        // Common bilingual quick phrases
        let commonPhrases: [String: String] = [
            "thank you": "ကျေးဇူးတင်ပါတယ်",
            "hello": "မင်္ဂလာပါ",
            "good morning": "မင်္ဂလာနံနက်ခင်းပါ",
            "good night": "ကောင်းသောညပါ",
            "how are you": "နေကောင်းလား",
            "i love you": "ချစ်တယ်",
            "please wait": "ခဏစောင့်ပေးပါ",
            "okay": "ဟုတ်ကဲ့ / အိုကေ",
            "sorry": "တောင်းပန်ပါတယ်",
            "မင်္ဂလာပါ": "Hello / Mingalarpar",
            "ကျေးဇူးတင်ပါတယ်": "Thank you very much",
            "နေကောင်းလား": "How are you?",
            "ဟုတ်ကဲ့": "Yes / Okay",
            "ခဏလေး": "Wait a moment",
        ]
        if let hit = commonPhrases[low] { return hit }

        // Word-by-word lookup via EN<->MY index
        lock.lock()
        let idx = dictIndex
        let pairs = dictEnToMy
        lock.unlock()

        if let single = idx[low] { return single }
        if q.unicodeScalars.first.map({ (0x1000...0x109F).contains($0.value) }) == true {
            // Myanmar -> English reverse match
            let hits = pairs.filter { $0.my.contains(q) }.prefix(3).map(\.en)
            if !hits.isEmpty { return hits.joined(separator: ", ") }
        } else {
            let words = low.split(whereSeparator: { !$0.isLetter }).map(String.init)
            let translated = words.map { idx[$0] ?? $0 }
            let joined = translated.joined(separator: " ")
            if joined != low { return joined }
        }
        return "“\(q)” — အဘိဓာန်မှ စကားလုံးမတွေ့သေးပါ (Dict panel တွင် ရှာကြည့်ပါ)"
    }

    // MARK: - Seller Mode

    func getSellerCategories() -> [SellerCategory] {
        lock.lock(); defer { lock.unlock() }
        return sellerCats
    }

    func getSellerItems(category: String) -> [SellerItem] {
        lock.lock(); defer { lock.unlock() }
        return sellerItemsList.filter { $0.category == category }
    }

    // MARK: - Rich Formatting (Bold / Italic / Underline)

    func formatText(_ text: String, style: OfficeRichStyle, mode: RichTextFormatStyle) -> String {
        guard !text.isEmpty else { return text }
        if mode == .markdown {
            switch style {
            case .bold: return "**\(text)**"
            case .italic: return "*\(text)*"
            case .underline: return "<u>\(text)</u>"
            }
        }
        switch style {
        case .underline:
            return String(text.flatMap { ch -> [Character] in
                ch == " " || ch == "\n" ? [ch] : [ch, "\u{0332}"]
            })
        case .bold:
            return mapMathAlnum(text, upperStart: 0x1D400, lowerStart: 0x1D41A, digitStart: 0x1D7CE)
        case .italic:
            return mapMathAlnum(text, upperStart: 0x1D434, lowerStart: 0x1D44E, digitStart: nil)
        }
    }

    private func mapMathAlnum(_ text: String, upperStart: UInt32, lowerStart: UInt32, digitStart: UInt32?) -> String {
        var scalars = String.UnicodeScalarView()
        for sc in text.unicodeScalars {
            if sc.value >= 65 && sc.value <= 90, let mapped = Unicode.Scalar(upperStart + (sc.value - 65)) {
                scalars.append(mapped)
            } else if sc.value >= 97 && sc.value <= 122 {
                if lowerStart == 0x1D44E && sc.value == 104 { // Mathematical Italic small h = U+210E
                    scalars.append(Unicode.Scalar(0x210E)!)
                } else if let mapped = Unicode.Scalar(lowerStart + (sc.value - 97)) {
                    scalars.append(mapped)
                } else {
                    scalars.append(sc)
                }
            } else if let dStart = digitStart, sc.value >= 48 && sc.value <= 57,
                      let mapped = Unicode.Scalar(dStart + (sc.value - 48)) {
                scalars.append(mapped)
            } else {
                scalars.append(sc)
            }
        }
        return String(scalars)
    }

    // MARK: - Token Helpers

    private func extractTrailingAsciiWord(_ before: String) -> String? {
        var chars: [Character] = []
        for ch in before.reversed() {
            if ch.isASCII && (ch.isLetter || ch.isNumber) { chars.append(ch) } else { break }
        }
        return chars.isEmpty ? nil : String(chars.reversed())
    }

    private func extractTrailingToken(_ before: String, myanmar: Bool) -> String {
        var chars: [Character] = []
        for ch in before.reversed() {
            if myanmar {
                let isMM = ch.unicodeScalars.allSatisfy { (0x1000...0x109F).contains($0.value) || $0.value == 0x200C }
                if isMM { chars.append(ch) } else { break }
            } else {
                if ch.isLetter || ch == "'" || ch == "’" { chars.append(ch) } else { break }
            }
        }
        return String(chars.reversed())
    }
}
