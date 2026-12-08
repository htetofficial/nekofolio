package com.nekofolio.keyboard.engine

import android.content.Context
import org.json.JSONObject
import java.util.concurrent.ConcurrentHashMap

/**
 * Offline English Grammar-Aware Prediction & Correction Engine for Neko Keyboard v1.2.0.
 *
 * Understands real English grammar rules:
 * 1. Subject–Verb agreement (I am / You-We-They are / He-She-It is-has-does-V+s)
 * 2. Phonetic Article agreement (a vs an, including hour/honest vs university/user/one)
 * 3. Modal & Do-Support + Bare Infinitive (can/will/should/must/didn't/to + V1; fixes "didn't went" -> "go")
 * 4. Continuous / Progressive tense (am/is/are/was/were + V-ing / adjective)
 * 5. Perfect tense (have/has/had + V3 past participle; fixes "have went" -> "gone")
 * 6. Preposition + Gerund (-ing) & Object Pronouns (for helping / with me; fixes "for I" -> "me")
 * 7. Plural vs Singular Quantifiers (many/two/these/those + plural; much/every/each + singular)
 * 8. Possessive Determiners (my/your/his/her/our/their + noun)
 * 9. Question & Conversational 2-word Trigram Frames (How are you / Do you want / Can you help)
 * 10. Contractions, standalone "i" -> "I", & common English typos.
 */
object EnglishGrammarEngine {

    data class GrammarFix(
        val display: String,
        val commitText: String,
        val replaceLength: Int,
        val reason: String = "",
    )

    data class HarperLintIssue(
        val id: String,
        val category: String, // Spelling | Grammar | Redundancy | Style | Punctuation
        val title: String,
        val message: String,
        val wrongText: String,
        val suggestions: List<String>,
        val replaceLen: Int,
    )

    val ignoredHarperRules = HashSet<String>()

    data class GrammarPatternEntry(
        val id: String,
        val category: String,
        val pattern: String,
        val example: String,
    )

    data class IrregularVerbEntry(
        val v1: String,
        val v2: List<String>,
        val v3: List<String>,
        val v4: String,
        val v5: String,
        val notes: String,
    )

    data class ContextualHint(
        val badge: String,
        val hint: String,
        val completions: List<String>,
    )

    data class UDTokenTag(
        val word: String,
        val upos: String,
        val deprel: String,
    )

    @Volatile
    var loaded: Boolean = false
        private set

    @Volatile
    var patternCount: Int = 0
        private set

    @Volatile
    var irregularVerbCount: Int = 0
        private set

    var patterns: List<GrammarPatternEntry> = emptyList()
        private set

    var irregularVerbs: List<IrregularVerbEntry> = emptyList()
        private set

    private val dynamicV2ToV1 = ConcurrentHashMap<String, String>()
    private val dynamicV2ToV3 = ConcurrentHashMap<String, String>()
    private val dynamicBaseToV3 = ConcurrentHashMap<String, String>()
    private val dynamicBaseToV4 = ConcurrentHashMap<String, String>()
    private val dynamicBaseToV5 = ConcurrentHashMap<String, String>()
    private val dynamicVerb3rd = ConcurrentHashMap<String, String>()

    fun ensureLoaded(context: Context) {
        if (loaded) return
        synchronized(this) {
            if (loaded) return
            loadIrregularVerbsAsset(context)
            loadGrammarPatternsAsset(context)
            loaded = true
        }
    }

    private fun loadIrregularVerbsAsset(context: Context) {
        try {
            val rawJson = AssetDataOpener.readText(context, "dictionaries/neko_irregular_verbs.json")
            val root = JSONObject(rawJson)
            val arr = root.optJSONArray("verbs") ?: return
            val list = ArrayList<IrregularVerbEntry>(arr.length())
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val v1 = obj.optString("v1").trim()
                if (v1.isEmpty()) continue
                val v2Arr = obj.optJSONArray("v2")
                val v3Arr = obj.optJSONArray("v3")
                val v2List = ArrayList<String>(2)
                if (v2Arr != null) {
                    for (j in 0 until v2Arr.length()) {
                        v2Arr.optString(j).trim().takeIf { it.isNotEmpty() }?.let { v2List.add(it) }
                    }
                }
                val v3List = ArrayList<String>(2)
                if (v3Arr != null) {
                    for (j in 0 until v3Arr.length()) {
                        v3Arr.optString(j).trim().takeIf { it.isNotEmpty() }?.let { v3List.add(it) }
                    }
                }
                val v4 = obj.optString("v4").trim()
                val v5 = obj.optString("v5").trim()
                val notes = obj.optString("notes").trim()
                list.add(IrregularVerbEntry(v1, v2List, v3List, v4, v5, notes))

                val v1Low = v1.lowercase()
                val primaryV3 = v3List.firstOrNull()?.lowercase().orEmpty()
                if (primaryV3.isNotEmpty()) dynamicBaseToV3.putIfAbsent(v1Low, primaryV3)
                if (v4.isNotEmpty()) dynamicBaseToV4.putIfAbsent(v1Low, v4.lowercase())
                if (v5.isNotEmpty()) {
                    dynamicBaseToV5.putIfAbsent(v1Low, v5.lowercase())
                    dynamicVerb3rd.putIfAbsent(v1Low, v5.lowercase())
                }
                for (v2Raw in v2List) {
                    val v2Low = v2Raw.lowercase()
                    if (v2Low != v1Low && v2Low.isNotEmpty()) {
                        dynamicV2ToV1.putIfAbsent(v2Low, v1Low)
                        if (primaryV3.isNotEmpty() && primaryV3 != v2Low) {
                            dynamicV2ToV3.putIfAbsent(v2Low, primaryV3)
                        }
                    }
                }
            }
            irregularVerbs = list
            irregularVerbCount = list.size
        } catch (_: Exception) {
            // Keep built-in fallback tables
        }
    }

    private fun loadGrammarPatternsAsset(context: Context) {
        try {
            val rawJson = AssetDataOpener.readText(context, "dictionaries/neko_english_grammar.json")
            val root = JSONObject(rawJson)
            val arr = root.optJSONArray("patterns") ?: return
            val list = ArrayList<GrammarPatternEntry>(arr.length())
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val id = obj.optString("id").trim()
                val category = obj.optString("category").trim()
                val pattern = obj.optString("pattern").trim()
                val example = obj.optString("example").trim()
                if (pattern.isNotEmpty() && example.isNotEmpty()) {
                    list.add(GrammarPatternEntry(id, category, pattern, example))
                }
            }
            patterns = list
            patternCount = list.size
        } catch (_: Exception) {
            // Optional patterns studio fallback
        }
    }

    private val SUBJECT_SINGULAR_3RD = setOf(
        "he", "she", "it", "everyone", "everybody", "someone", "somebody",
        "anyone", "anybody", "nobody", "noone", "everything", "something", "nothing",
    )
    private val SUBJECT_PLURAL_OR_YOU = setOf("you", "we", "they")
    private val BE_VERBS = setOf("am", "is", "are", "was", "were", "be", "been", "i'm", "you're", "he's", "she's", "it's", "we're", "they're")
    private val HAVE_AUX = setOf("have", "has", "had", "haven't", "hasn't", "hadn't", "i've", "you've", "we've", "they've")
    private val MODALS = setOf(
        "can", "could", "will", "would", "should", "must", "may", "might", "shall",
        "can't", "cannot", "couldn't", "won't", "wouldn't", "shouldn't", "mustn't",
        "don't", "doesn't", "didn't", "do", "does", "did", "let's", "to",
    )
    private val PREPOSITIONS = setOf(
        "for", "about", "without", "before", "after", "by", "of", "at", "with", "from", "between", "into", "onto",
    )
    private val PLURAL_QUANTIFIERS = setOf(
        "many", "several", "few", "both", "these", "those", "two", "three", "four", "five",
        "six", "seven", "eight", "nine", "ten", "2", "3", "4", "5", "6", "7", "8", "9", "10",
    )
    private val SINGULAR_QUANTIFIERS = setOf("every", "each", "much", "little", "another", "this", "that")
    private val POSSESSIVES = setOf("my", "your", "his", "her", "our", "their", "its")

    private val AN_SPECIAL_WORDS = setOf(
        "hour", "hours", "honest", "honestly", "honesty", "honor", "honour", "honorable",
        "heir", "herb", "herbs", "mba", "mp3", "xray", "x-ray", "fbi", "sms", "html", "ngo",
    )
    private val A_SPECIAL_PREFIXES = listOf(
        "uni", "use", "usu", "eur", "one", "once", "uti", "uk", "usa", "ufo", "eup", "ubi",
    )

    private val COMMON_BASE_VERBS = setOf(
        "be", "do", "go", "get", "have", "make", "see", "take", "come", "know", "think",
        "want", "give", "use", "find", "tell", "ask", "work", "seem", "feel", "try",
        "leave", "call", "keep", "let", "begin", "help", "talk", "turn", "start", "show",
        "hear", "play", "run", "move", "live", "believe", "bring", "happen", "write",
        "sit", "stand", "lose", "pay", "meet", "send", "check", "buy", "eat", "drink",
        "sleep", "read", "watch", "study", "wait", "love", "like", "need", "stay", "visit",
    )

    private val PAST_TO_BASE = mapOf(
        "went" to "go", "ate" to "eat", "saw" to "see", "did" to "do", "came" to "come",
        "got" to "get", "had" to "have", "knew" to "know", "took" to "take", "made" to "make",
        "said" to "say", "told" to "tell", "bought" to "buy", "gave" to "give", "thought" to "think",
        "wrote" to "write", "spoke" to "speak", "ran" to "run", "drank" to "drink", "slept" to "sleep",
        "sent" to "send", "met" to "meet", "found" to "find", "left" to "leave", "felt" to "feel",
        "kept" to "keep", "brought" to "bring", "heard" to "hear", "paid" to "pay", "lost" to "lose",
    )

    private val PAST_TO_V3 = mapOf(
        "went" to "gone", "saw" to "seen", "did" to "done", "ate" to "eaten", "wrote" to "written",
        "spoke" to "spoken", "took" to "taken", "gave" to "given", "knew" to "known", "came" to "come",
        "ran" to "run", "drank" to "drunk", "began" to "begun", "broke" to "broken", "chose" to "chosen",
        "drove" to "driven", "fell" to "fallen", "flew" to "flown", "forgot" to "forgotten",
        "sang" to "sung", "swam" to "swum", "wore" to "worn", "was" to "been", "were" to "been",
    )

    private val COMMON_V3_LIST = listOf(
        "been", "done", "gone", "seen", "had", "made", "taken", "given", "known", "eaten",
        "written", "spoken", "finished", "sent", "received", "heard", "tried", "bought",
        "found", "left", "met", "said", "told", "thought", "worked", "watched", "read",
        "already", "just", "never", "ever", "not",
    )

    private val COMMON_ING_LIST = listOf(
        "going", "doing", "working", "coming", "looking", "waiting", "trying", "feeling",
        "thinking", "getting", "having", "making", "eating", "studying", "sleeping",
        "watching", "reading", "helping", "sending", "checking", "talking", "playing",
        "writing", "listening", "leaving", "staying", "buying", "cooking", "missing",
        "loving", "planning", "hoping", "wishing", "running", "walking", "driving",
    )

    private val COMMON_PLURAL_NOUNS = listOf(
        "people", "things", "days", "times", "friends", "years", "ways", "questions",
        "photos", "pictures", "messages", "hours", "minutes", "weeks", "months", "books",
        "places", "ideas", "words", "songs", "movies", "cats", "flowers", "gifts",
    )

    private val VERB_3RD_SINGULAR = mapOf(
        "go" to "goes", "do" to "does", "have" to "has", "be" to "is",
        "want" to "wants", "need" to "needs", "like" to "likes", "love" to "loves",
        "look" to "looks", "seem" to "seems", "make" to "makes", "take" to "takes",
        "come" to "comes", "know" to "knows", "think" to "thinks", "feel" to "feels",
        "work" to "works", "play" to "plays", "say" to "says", "get" to "gets",
        "give" to "gives", "live" to "lives", "help" to "helps", "miss" to "misses",
    )

    val CONTRACTIONS_AND_TYPOS: Map<String, String> = mapOf(
        "i" to "I",
        "im" to "I'm",
        "ive" to "I've",
        "ill" to "I'll",
        "id" to "I'd",
        "dont" to "don't",
        "doesnt" to "doesn't",
        "didnt" to "didn't",
        "cant" to "can't",
        "wont" to "won't",
        "isnt" to "isn't",
        "arent" to "aren't",
        "wasnt" to "wasn't",
        "werent" to "weren't",
        "havent" to "haven't",
        "hasnt" to "hasn't",
        "hadnt" to "hadn't",
        "wouldnt" to "wouldn't",
        "couldnt" to "couldn't",
        "shouldnt" to "shouldn't",
        "youre" to "you're",
        "youve" to "you've",
        "youll" to "you'll",
        "theyre" to "they're",
        "theyve" to "they've",
        "weve" to "we've",
        "hes" to "he's",
        "shes" to "she's",
        "thats" to "that's",
        "whats" to "what's",
        "whos" to "who's",
        "wheres" to "where's",
        "heres" to "here's",
        "theres" to "there's",
        "lets" to "let's",
        "teh" to "the",
        "adn" to "and",
        "taht" to "that",
        "wiht" to "with",
        "becuase" to "because",
        "becase" to "because",
        "bcuz" to "because",
        "coz" to "because",
        "definately" to "definitely",
        "defintely" to "definitely",
        "recieve" to "receive",
        "beleive" to "believe",
        "tommorow" to "tomorrow",
        "tomorow" to "tomorrow",
        "beautifull" to "beautiful",
        "beutiful" to "beautiful",
        "freind" to "friend",
        "thier" to "their",
        "alot" to "a lot",
        "thankyou" to "thank you",
        "goodnight" to "good night",
        "goodmorning" to "good morning",
        "helo" to "hello",
        "thnak" to "thank",
        "thnaks" to "thanks",
        "lvoe" to "love",
        "happpy" to "happy",
        "sorrry" to "sorry",
        "realy" to "really",
        "probaly" to "probably",
        "seperate" to "separate",
        "occured" to "occurred",
        "untill" to "until",
        "wich" to "which",
        "woudl" to "would",
        "shoudl" to "should",
        "coudl" to "could",
        "u" to "you",
        "ur" to "your",
        "pls" to "please",
        "plz" to "please",
        "thx" to "thanks",
        "ty" to "thank you",
        "idk" to "I don't know",
        "omw" to "on my way",
        "brb" to "be right back",
        "rn" to "right now",
        "tbh" to "to be honest",
        "ngl" to "not gonna lie",
    )

    /** True if the word takes "an" instead of "a" by English phonetics. */
    fun needsAn(word: String): Boolean {
        val w = word.lowercase().trim()
        if (w.isEmpty()) return false
        if (w in AN_SPECIAL_WORDS) return true
        for (p in A_SPECIAL_PREFIXES) {
            if (w.startsWith(p)) return false
        }
        return w[0] in "aeiou"
    }

    /**
     * Checks whether the user just typed a grammatical mistake (while typing or at end of word)
     * and returns a clean 1-tap Grammar Fix suggestion!
     */
    fun checkGrammarFix(prev2Raw: String, prev1Raw: String, currentRaw: String): GrammarFix? {
        val prev2 = prev2Raw.lowercase()
        val prev1 = prev1Raw.lowercase()
        val cur = currentRaw.lowercase()
        if (cur.isEmpty()) return null

        val preserveCap = currentRaw.first().isUpperCase()
        fun fmt(s: String): String = if (preserveCap) s.replaceFirstChar { it.uppercase() } else s

        // 1. Subject–Verb Agreement fixes
        if (prev1 == "i") {
            when (cur) {
                "is", "are" -> return GrammarFix("✨ am", fmt("am"), currentRaw.length)
                "has" -> return GrammarFix("✨ have", fmt("have"), currentRaw.length)
                "does" -> return GrammarFix("✨ do", fmt("do"), currentRaw.length)
                "doesn't", "doesnt" -> return GrammarFix("✨ don't", fmt("don't"), currentRaw.length)
                "were" -> if (prev2 != "if" && prev2 != "wish") {
                    return GrammarFix("✨ was", fmt("was"), currentRaw.length)
                }
            }
        }
        if (prev1 in SUBJECT_PLURAL_OR_YOU) {
            when (cur) {
                "is", "am" -> return GrammarFix("✨ are", fmt("are"), currentRaw.length)
                "was" -> return GrammarFix("✨ were", fmt("were"), currentRaw.length)
                "has" -> return GrammarFix("✨ have", fmt("have"), currentRaw.length)
                "does" -> return GrammarFix("✨ do", fmt("do"), currentRaw.length)
                "doesn't", "doesnt" -> return GrammarFix("✨ don't", fmt("don't"), currentRaw.length)
            }
        }
        if (prev1 in SUBJECT_SINGULAR_3RD && prev2 !in MODALS) {
            when (cur) {
                "am", "are" -> return GrammarFix("✨ is", fmt("is"), currentRaw.length)
                "were" -> return GrammarFix("✨ was", fmt("was"), currentRaw.length)
                "have" -> return GrammarFix("✨ has", fmt("has"), currentRaw.length)
                "do" -> return GrammarFix("✨ does", fmt("does"), currentRaw.length)
                "don't", "dont", "don" -> return GrammarFix("✨ doesn't", fmt("doesn't"), currentRaw.length)
                else -> {
                    val v3rd = VERB_3RD_SINGULAR[cur] ?: dynamicVerb3rd[cur]
                    if (v3rd != null && prev2 != "let" && prev2 != "make" && prev2 != "help") {
                        return GrammarFix("✨ $v3rd", fmt(v3rd), currentRaw.length, "3rd-person singular agreement")
                    }
                }
            }
        }

        // 2. Article Agreement ("a apple" -> "an apple", "an book" -> "a book")
        if ((prev1 == "a" || prev1 == "an") && cur.length >= 2 && cur.all { it.isLetter() }) {
            val shouldUseAn = needsAn(cur)
            if (prev1 == "a" && shouldUseAn) {
                val art = if (prev1Raw.first().isUpperCase()) "An" else "an"
                val fixed = "$art $currentRaw"
                return GrammarFix("✨ $fixed", fixed, prev1Raw.length + 1 + currentRaw.length, "Article agreement (an)")
            }
            if (prev1 == "an" && !shouldUseAn && cur.length >= 3) {
                val art = if (prev1Raw.first().isUpperCase()) "A" else "a"
                val fixed = "$art $currentRaw"
                return GrammarFix("✨ $fixed", fixed, prev1Raw.length + 1 + currentRaw.length, "Article agreement (a)")
            }
        }

        // 3. Didn't / Modal + Past Tense -> Bare Infinitive ("didn't went" -> "go", "can went" -> "go")
        if (prev1 in MODALS && prev1 != "to") {
            val base = PAST_TO_BASE[cur] ?: dynamicV2ToV1[cur]
            if (base != null) {
                return GrammarFix("✨ $base", fmt(base), currentRaw.length, "Bare infinitive (V1) after modal/do")
            }
        }

        // 4. Have/Has/Had + Past Tense V2 -> Past Participle V3 ("have went" -> "gone", "has saw" -> "seen")
        if (prev1 in HAVE_AUX) {
            val v3 = PAST_TO_V3[cur] ?: dynamicV2ToV3[cur]
            if (v3 != null && v3 != cur) {
                return GrammarFix("✨ $v3", fmt(v3), currentRaw.length, "Past participle (V3) after $prev1")
            }
        }

        // 5. Preposition + Subject Pronoun -> Object Pronoun ("for I" -> "me", "with he" -> "him")
        if (prev1 in PREPOSITIONS) {
            val obj = when (cur) {
                "i" -> "me"
                "he" -> "him"
                "she" -> "her"
                "we" -> "us"
                "they" -> "them"
                else -> null
            }
            if (obj != null) {
                return GrammarFix("✨ $obj", obj, currentRaw.length)
            }
        }

        return null
    }

    /**
     * Grammar-aware next-word predictions after a completed English word (space or punctuation).
     */
    fun predictNextWords(prev2Raw: String, prev1Raw: String): List<String> {
        val prev2 = prev2Raw.lowercase()
        val prev1 = prev1Raw.lowercase()
        if (prev1.isEmpty()) return DEFAULT_STARTERS

        val out = LinkedHashSet<String>()

        // 1. 2-Word Trigram Grammar Frames (highest accuracy!)
        if (prev2.isNotEmpty()) {
            TRIGRAM_FRAMES["$prev2 $prev1"]?.forEach { out.add(it) }
        }

        // 2. 1-Word Grammar Rule Predictions
        BIGRAM_GRAMMAR[prev1]?.forEach { out.add(it) }

        // 3. Grammatical Category Fallbacks
        when {
            prev1 in BE_VERBS -> {
                out.addAll(listOf("so", "going", "not", "very", "really", "doing", "working", "here", "good", "okay", "ready"))
            }
            prev1 in HAVE_AUX -> {
                out.addAll(listOf("been", "to", "a", "done", "seen", "already", "just", "never", "not", "finished"))
            }
            prev1 in MODALS -> {
                out.addAll(listOf("be", "do", "go", "get", "have", "help", "see", "make", "try", "send", "know", "wait"))
            }
            prev1 == "an" -> {
                out.addAll(listOf("idea", "hour", "amazing", "important", "email", "apple", "update", "awesome", "interesting"))
            }
            prev1 == "a" -> {
                out.addAll(listOf("good", "great", "lot", "little", "new", "cute", "nice", "few", "bit", "beautiful", "very"))
            }
            prev1 in POSSESSIVES -> {
                out.addAll(listOf("name", "friend", "phone", "day", "heart", "love", "family", "favorite", "new", "best", "work"))
            }
            prev1 in PREPOSITIONS -> {
                out.addAll(listOf("you", "me", "the", "my", "this", "that", "it", "her", "him", "us", "them", "helping", "going"))
            }
            prev1 in PLURAL_QUANTIFIERS -> {
                out.addAll(listOf("people", "things", "days", "times", "friends", "years", "ways", "hours", "minutes", "photos"))
            }
            prev1 in SINGULAR_QUANTIFIERS -> {
                out.addAll(listOf("time", "day", "one", "way", "thing", "morning", "night", "better", "more", "love"))
            }
        }

        if (out.isEmpty()) {
            out.addAll(DEFAULT_FOLLOWUPS)
        }
        return out.toList()
    }

    /**
     * Grammar-aware contextual ranking & inflection suggestions WHILE typing an English word!
     * Example:
     *   "I am work"         -> boosts "working"
     *   "I have go"         -> boosts "gone"
     *   "Thank you for help"-> boosts "helping"
     *   "two day"           -> boosts "days"
     *   "an imp"            -> boosts vowel-sound words ("important")
     */
    fun contextualPrefixBoosts(prev2Raw: String, prev1Raw: String, prefixRaw: String): List<String> {
        val prev2 = prev2Raw.lowercase()
        val prev1 = prev1Raw.lowercase()
        val prefix = prefixRaw.lowercase()
        if (prefix.isEmpty()) return emptyList()

        val out = LinkedHashSet<String>()

        // 1. Direct contraction / typo match first!
        CONTRACTIONS_AND_TYPOS[prefix]?.let { out.add(it) }

        // 2. Match against trigram & grammar next-word expectations
        for (cand in predictNextWords(prev2, prev1)) {
            if (cand.lowercase().startsWith(prefix) && !cand.equals(prefix, ignoreCase = true)) {
                out.add(cand)
            }
        }

        // 3. Progressive / Preposition -> -ing forms!
        if (prev1 in BE_VERBS || prev1 in PREPOSITIONS) {
            for (ing in COMMON_ING_LIST) {
                if (ing.startsWith(prefix)) out.add(ing)
            }
        }

        // 4. Perfect tense -> V3 past participles!
        if (prev1 in HAVE_AUX) {
            for (v3 in COMMON_V3_LIST) {
                if (v3.startsWith(prefix)) out.add(v3)
            }
        }

        // 5. Plural quantifiers -> plural nouns!
        if (prev1 in PLURAL_QUANTIFIERS) {
            for (pl in COMMON_PLURAL_NOUNS) {
                if (pl.startsWith(prefix)) out.add(pl)
            }
        }

        // 6. Modals -> bare base verbs!
        if (prev1 in MODALS) {
            for (v in COMMON_BASE_VERBS) {
                if (v.startsWith(prefix) && v != prefix) out.add(v)
            }
        }

        // 7. 3rd-person singular subject -> verb+s!
        if (prev1 in SUBJECT_SINGULAR_3RD && prev2 !in MODALS) {
            for (v3rd in VERB_3RD_SINGULAR.values) {
                if (v3rd.startsWith(prefix)) out.add(v3rd)
            }
        }

        return out.toList()
    }

    /**
     * Scores a dictionary candidate word given grammatical context [prev1] so the
     * most grammatically natural English word rises to the top!
     */
    fun grammarScore(candidate: String, prev2Raw: String, prev1Raw: String): Int {
        val w = candidate.lowercase()
        val prev1 = prev1Raw.lowercase()
        val prev2 = prev2Raw.lowercase()
        if (prev1.isEmpty()) return 0

        var score = 0
        if (prev1 == "an") {
            score += if (needsAn(w)) 35 else -45
        } else if (prev1 == "a") {
            score += if (!needsAn(w)) 20 else -30
        }

        if (prev1 in BE_VERBS) {
            if (w.endsWith("ing") && w.length >= 5) score += 32
        }
        if (prev1 in PREPOSITIONS) {
            if (w.endsWith("ing") && w.length >= 5) score += 28
            if (w in setOf("me", "you", "him", "her", "it", "us", "them")) score += 30
            if (w in setOf("i", "he", "she", "we", "they")) score -= 35
        }
        if (prev1 in HAVE_AUX) {
            if (w in COMMON_V3_LIST || (w.endsWith("ed") && w.length >= 4) || w.endsWith("en")) score += 30
        }
        if (prev1 in MODALS) {
            if (w in COMMON_BASE_VERBS) score += 32
            if (w in PAST_TO_BASE.keys || dynamicV2ToV1.containsKey(w)) score -= 35
        }
        if (prev1 in PLURAL_QUANTIFIERS) {
            if (w.endsWith("s") && !w.endsWith("ss") && w.length >= 4) score += 26
        }
        if (prev1 in SUBJECT_SINGULAR_3RD && prev2 !in MODALS) {
            if (w in setOf("is", "was", "has", "does", "doesn't") || w in VERB_3RD_SINGULAR.values) score += 32
            if (w in setOf("am", "are", "were", "have", "do", "don't")) score -= 40
        }
        if (prev1 in SUBJECT_PLURAL_OR_YOU) {
            if (w in setOf("are", "were", "have", "do", "don't")) score += 32
            if (w in setOf("is", "am", "was", "has", "does", "doesn't")) score -= 40
        }
        if (prev1 == "i") {
            if (w in setOf("am", "was", "have", "do", "don't", "will", "would", "can", "love", "think", "want", "need")) score += 32
            if (w in setOf("is", "are", "has", "does", "doesn't")) score -= 40
        }
        return score
    }

    private val DEFAULT_STARTERS = listOf("I", "Hello", "Thank", "Good", "How", "Love", "Yes")
    private val DEFAULT_FOLLOWUPS = listOf("and", "to", "the", "is", "you", "it", "that")

    private val TRIGRAM_FRAMES: Map<String, List<String>> = mapOf(
        "i am" to listOf("so", "going", "not", "doing", "working", "really", "very", "here", "sorry", "fine", "happy"),
        "i have" to listOf("to", "been", "a", "no", "already", "done", "seen", "not", "just"),
        "i don't" to listOf("know", "think", "want", "have", "like", "mind", "care", "understand", "remember"),
        "i didn't" to listOf("know", "see", "get", "mean", "go", "have", "want", "do", "hear"),
        "i can't" to listOf("wait", "believe", "do", "go", "find", "see", "help", "stop", "sleep"),
        "i want" to listOf("to", "you", "it", "this", "some", "a", "more"),
        "i need" to listOf("to", "you", "a", "some", "help", "more", "it"),
        "i would" to listOf("love", "like", "be", "say", "prefer", "never", "really"),
        "i will" to listOf("be", "do", "go", "send", "let", "call", "try", "see", "check", "come"),
        "i love" to listOf("you", "it", "this", "that", "to", "spending", "how"),
        "i miss" to listOf("you", "u", "it", "that", "talking", "seeing"),
        "i think" to listOf("so", "it", "that", "we", "you", "i", "about"),
        "you are" to listOf("so", "the", "welcome", "very", "my", "doing", "going", "cute", "amazing", "right"),
        "you can" to listOf("do", "get", "go", "see", "use", "come", "try", "call", "send", "just"),
        "he is" to listOf("so", "a", "not", "very", "going", "doing", "working", "coming", "here", "my"),
        "she is" to listOf("so", "a", "not", "very", "cute", "going", "doing", "working", "coming", "my"),
        "it is" to listOf("so", "a", "not", "very", "really", "okay", "good", "fine", "cute", "true", "raining"),
        "we are" to listOf("going", "so", "not", "here", "ready", "doing", "happy", "having"),
        "they are" to listOf("so", "not", "going", "very", "coming", "here", "really", "good"),
        "how are" to listOf("you", "things", "they", "we", "you doing"),
        "how is" to listOf("your", "it", "everything", "that", "he", "she", "the"),
        "what are" to listOf("you", "we", "they", "the", "those"),
        "what is" to listOf("your", "this", "that", "the", "going", "wrong", "up", "happening"),
        "where are" to listOf("you", "we", "they", "the"),
        "do you" to listOf("want", "know", "have", "think", "like", "need", "mind", "remember", "mean"),
        "does it" to listOf("work", "make", "matter", "have", "look", "mean", "feel"),
        "did you" to listOf("get", "see", "eat", "go", "know", "sleep", "have", "finish", "hear"),
        "are you" to listOf("okay", "ready", "free", "busy", "sure", "coming", "going", "here", "doing", "sleeping"),
        "can you" to listOf("help", "send", "please", "tell", "check", "call", "come", "wait", "see"),
        "could you" to listOf("please", "help", "send", "tell", "check", "come", "give"),
        "would you" to listOf("like", "mind", "please", "prefer", "want", "be"),
        "will you" to listOf("be", "come", "go", "help", "send", "marry", "join"),
        "have you" to listOf("ever", "been", "seen", "eaten", "finished", "heard", "tried", "had"),
        "thank you" to listOf("so much", "very much", "for", "dear", "sweetie", "again"),
        "good morning" to listOf("everyone", "dear", "sweetie", "my love", "friends"),
        "good night" to listOf("sweet", "sleep well", "dear", "everyone", "my love"),
        "see you" to listOf("soon", "tomorrow", "later", "there", "tonight", "next week"),
        "nice to" to listOf("meet", "see", "hear", "know", "have", "talk"),
        "want to" to listOf("go", "see", "be", "eat", "do", "know", "meet", "buy", "try", "sleep"),
        "going to" to listOf("be", "go", "do", "get", "have", "see", "make", "eat", "sleep", "work"),
        "need to" to listOf("go", "be", "do", "get", "talk", "check", "finish", "sleep", "work"),
        "have to" to listOf("go", "do", "be", "work", "study", "get", "leave", "wait"),
        "used to" to listOf("be", "go", "live", "have", "do", "play"),
        "able to" to listOf("do", "go", "make", "see", "get", "help", "come", "find"),
        "looking forward" to listOf("to", "to seeing", "to hearing"),
        "a lot" to listOf("of", "more", "better", "today"),
        "so much" to listOf("for", "love", "better", "fun", "work"),
        "happy birthday" to listOf("to", "dear", "my", "wish"),
        "take care" to listOf("of", "yourself", "dear", "always"),
        "let me" to listOf("know", "see", "check", "help", "go", "try", "tell"),
        "don't worry" to listOf("about", "it's", "everything", "dear"),
        "by the" to listOf("way", "time", "end"),
        "of course" to listOf("i", "you", "we", "it", "not"),
        "no problem" to listOf("at all", "anytime", "dear"),
    )

    private val BIGRAM_GRAMMAR: Map<String, List<String>> = mapOf(
        "i" to listOf("am", "have", "will", "love", "think", "want", "don't", "can", "was", "need", "miss"),
        "you" to listOf("are", "can", "have", "know", "want", "don't", "will", "should", "were", "did"),
        "he" to listOf("is", "was", "has", "will", "can", "doesn't", "said", "wants", "looks"),
        "she" to listOf("is", "was", "has", "will", "can", "doesn't", "said", "looks", "loves"),
        "it" to listOf("is", "was", "will", "has", "doesn't", "looks", "seems", "would", "can"),
        "we" to listOf("are", "can", "have", "will", "should", "need", "were", "don't", "went"),
        "they" to listOf("are", "were", "have", "will", "can", "don't", "said", "want"),
        "what" to listOf("are", "is", "do", "did", "about", "a", "time", "happened"),
        "how" to listOf("are", "is", "do", "did", "much", "many", "about", "was", "long", "cute"),
        "where" to listOf("are", "is", "do", "did", "were", "can", "should"),
        "when" to listOf("are", "is", "do", "did", "will", "can", "you", "we", "i"),
        "why" to listOf("are", "is", "do", "did", "not", "don't", "would"),
        "who" to listOf("is", "are", "was", "did", "can", "will", "knows"),
        "thank" to listOf("you", "you so much", "goodness"),
        "thanks" to listOf("so much", "a lot", "for", "again"),
        "good" to listOf("morning", "night", "luck", "day", "job", "idea", "afternoon", "evening"),
        "happy" to listOf("birthday", "to", "new year", "day", "holidays", "for"),
        "love" to listOf("you", "it", "this", "that", "to", "so much"),
        "miss" to listOf("you", "u", "it", "seeing", "talking"),
        "please" to listOf("let", "send", "help", "check", "wait", "tell", "come", "don't"),
        "sorry" to listOf("for", "about", "to", "i", "dear"),
        "very" to listOf("much", "good", "nice", "cute", "happy", "well", "important", "busy"),
        "so" to listOf("much", "cute", "good", "happy", "sorry", "sweet", "pretty", "tired"),
        "really" to listOf("good", "nice", "cute", "love", "appreciate", "want", "like", "sorry"),
        "the" to listOf("best", "same", "way", "time", "world", "most", "new", "day", "other"),
        "this" to listOf("is", "was", "one", "morning", "week", "year", "way", "time"),
        "that" to listOf("is", "was", "would", "sounds", "looks", "means", "way"),
        "and" to listOf("i", "you", "the", "then", "also", "we", "it", "that"),
        "but" to listOf("i", "it", "we", "you", "not", "maybe", "still"),
        "because" to listOf("i", "it", "of", "you", "we", "they", "she", "he"),
        "if" to listOf("you", "i", "it", "we", "they", "there", "possible"),
        "not" to listOf("sure", "yet", "really", "only", "going", "at all", "bad", "now"),
        "don't" to listOf("know", "worry", "forget", "think", "want", "have", "be", "like"),
        "doesn't" to listOf("matter", "work", "make", "have", "seem", "look", "know"),
        "didn't" to listOf("know", "see", "get", "mean", "go", "have", "do", "want"),
    )

    // ==================== CLAUSE GRAMMAR CHECKER, HINTS & REGISTER (WEB PARITY) ====================

    private val CLAUSE_RULES: List<Pair<Regex, (MatchResult) -> Pair<String, String>>> = listOf(
        // Modal + to V1 ("must to leave" -> "must leave")
        Regex("\\b(can|could|will|would|shall|should|may|might|must)\\s+to\\s+([a-z]+)$", RegexOption.IGNORE_CASE) to { m ->
            "${m.groupValues[1]} ${m.groupValues[2]}" to "No 'to' after modal '${m.groupValues[1]}'"
        },
        // enjoy / avoid / finish / suggest / mind + to V1 -> V-ing
        Regex("\\b(enjoy|enjoys|enjoyed|avoid|avoids|avoided|finish|finishes|finished|suggest|suggests|suggested|consider|considers|keep|keeps|mind|practice)\\s+to\\s+([a-z]+)$", RegexOption.IGNORE_CASE) to { m ->
            "${m.groupValues[1]} ${toGerund(m.groupValues[2])}" to "'${m.groupValues[1]}' + V-ing"
        },
        // look forward to / am used to + V1 -> V-ing
        Regex("\\b(look forward to|am used to|is used to|are used to|get used to)\\s+([a-z]+)$", RegexOption.IGNORE_CASE) to { m ->
            val w = m.groupValues[2]
            val ger = if (w.endsWith("ing", ignoreCase = true) || w.lowercase() in setOf("you", "it", "the", "my", "this")) w else toGerund(w)
            "${m.groupValues[1]} $ger" to "'to' is a preposition → V-ing"
        },
        // want / hope / decide / promise + V-ing -> to V1
        Regex("\\b(want|wants|wanted|hope|hopes|hoped|decide|decides|decided|agree|agrees|promise|promises)\\s+([a-z]+ing)$", RegexOption.IGNORE_CASE) to { m ->
            val ing = m.groupValues[2].lowercase()
            val base = if (ing == "going") "go" else ing.dropLast(3)
            "${m.groupValues[1]} to $base" to "'${m.groupValues[1]}' + to V1"
        },
        // Prepositions: interested on -> in, good in -> at, depend of -> on, discussed about -> discussed
        Regex("\\b(interested)\\s+on$", RegexOption.IGNORE_CASE) to { m ->
            "${m.groupValues[1]} in" to "Collocation: interested in"
        },
        Regex("\\b(good)\\s+in\\s+([a-z]+ing|[a-z]+)$", RegexOption.IGNORE_CASE) to { m ->
            "${m.groupValues[1]} at ${m.groupValues[2]}" to "Collocation: good at"
        },
        Regex("\\b(depend|depends|depended)\\s+of$", RegexOption.IGNORE_CASE) to { m ->
            "${m.groupValues[1]} on" to "Collocation: depend on"
        },
        Regex("\\b(discuss|discussed|discusses)\\s+about$", RegexOption.IGNORE_CASE) to { m ->
            m.groupValues[1] to "No 'about' after '${m.groupValues[1]}'"
        },
        // Redundant double comparative/superlative ("more easier", "most tallest")
        Regex("\\bmore\\s+([a-z]+er)$", RegexOption.IGNORE_CASE) to { m ->
            m.groupValues[1] to "Drop redundant 'more' before -er"
        },
        Regex("\\bmost\\s+([a-z]+est)$", RegexOption.IGNORE_CASE) to { m ->
            m.groupValues[1] to "Drop redundant 'most' before -est"
        },
        // very + love/like/enjoy/hate/prefer -> really ...
        Regex("\\bvery\\s+(like|love|enjoy|hate|prefer|want)$", RegexOption.IGNORE_CASE) to { m ->
            "really ${m.groupValues[1]}" to "Use 'really' before verbs"
        },
        // Uncountable plurals ("informations", "furnitures")
        Regex("\\b(information|furniture|advice|equipment|luggage)s$", RegexOption.IGNORE_CASE) to { m ->
            m.groupValues[1] to "Uncountable noun (no -s)"
        },
        // Although ..., but -> drop 'but'
        Regex("\\b(Although|Though|Even though)\\s+([^,.!?]{2,40}),\\s*but$", RegexOption.IGNORE_CASE) to { m ->
            "${m.groupValues[1]} ${m.groupValues[2]}," to "Do not pair '${m.groupValues[1]}' with 'but'"
        },
        // Because ..., so -> drop 'so'
        Regex("\\b(Because|Since)\\s+([^,.!?]{2,40}),\\s*so$", RegexOption.IGNORE_CASE) to { m ->
            "${m.groupValues[1]} ${m.groupValues[2]}," to "Do not pair '${m.groupValues[1]}' with 'so'"
        },
        // Common homophones / word choice
        Regex("\\bYour\\s+welcome$", RegexOption.IGNORE_CASE) to { _ ->
            "You're welcome" to "Contraction: You are → You're"
        },
        Regex("\\bIts\\s+(raining|snowing|cold|hot|okay|true|time|my)$", RegexOption.IGNORE_CASE) to { m ->
            "It's ${m.groupValues[1]}" to "Contraction: It is → It's"
        },
        Regex("\\b(He|She)\\s+said\\s+me$", RegexOption.IGNORE_CASE) to { m ->
            "${m.groupValues[1]} told me" to "say + sth / tell + someone"
        },
        Regex("\\bI\\s+am\\s+agree$", RegexOption.IGNORE_CASE) to { _ ->
            "I agree" to "'agree' is a main verb, not 'am agree'"
        },
        Regex("\\bThere\\s+(is|was)\\s+(two|three|four|five|many|several|both)$", RegexOption.IGNORE_CASE) to { m ->
            val fixedBe = if (m.groupValues[1].equals("is", ignoreCase = true)) "are" else "were"
            "There $fixedBe ${m.groupValues[2]}" to "Plural agreement after 'There'"
        },
    )

    private fun toGerund(verb: String): String {
        val low = verb.lowercase()
        dynamicBaseToV4[low]?.let { return it }
        return when {
            low == "be" -> "being"
            low.endsWith("ie") -> "${low.dropLast(2)}ying"
            low.endsWith("e") && !low.endsWith("ee") && !low.endsWith("ye") -> "${low.dropLast(1)}ing"
            else -> "${low}ing"
        }
    }

    /**
     * Checks trailing text at the end of a word/clause (right before Space or typing) for multi-word
     * LanguageTool-style grammar improvements.
     */
    // ==================== HARPER-PARITY OFFLINE GRAMMAR ENGINE ====================

    private val HARPER_APOSTROPHES: Map<String, String> = mapOf(
        "dont" to "don't", "cant" to "can't", "wont" to "won't", "im" to "I'm", "ive" to "I've",
        "ill" to "I'll", "id" to "I'd", "didnt" to "didn't", "doesnt" to "doesn't", "isnt" to "isn't",
        "arent" to "aren't", "wasnt" to "wasn't", "werent" to "weren't", "havent" to "haven't",
        "hasnt" to "hasn't", "hadnt" to "hadn't", "wouldnt" to "wouldn't", "couldnt" to "couldn't",
        "shouldnt" to "shouldn't", "youre" to "you're", "theyre" to "they're", "hes" to "he's",
        "shes" to "she's", "thats" to "that's", "whats" to "what's", "theres" to "there's",
    )

    private val HARPER_REDUNDANCIES: List<Triple<Regex, List<String>, String>> = listOf(
        Triple(Regex("\\bin order to\\b", RegexOption.IGNORE_CASE), listOf("to"), "Concise phrasing: use 'to'"),
        Triple(Regex("\\bat this point in time\\b", RegexOption.IGNORE_CASE), listOf("now", "currently"), "Wordy phrase → 'now' or 'currently'"),
        Triple(Regex("\\bdue to the fact that\\b", RegexOption.IGNORE_CASE), listOf("because", "since"), "Redundant phrase → 'because' or 'since'"),
        Triple(Regex("\\bvery unique\\b", RegexOption.IGNORE_CASE), listOf("unique", "distinctive"), "'unique' is absolute"),
        Triple(Regex("\\brevert back\\b", RegexOption.IGNORE_CASE), listOf("revert", "return"), "'revert' already means back"),
        Triple(Regex("\\beach and every\\b", RegexOption.IGNORE_CASE), listOf("every", "each"), "Redundant emphasis"),
    )

    fun inspectHarperClause(beforeCursor: String): List<HarperLintIssue> {
        if (beforeCursor.isBlank()) return emptyList()
        val tail = beforeCursor.takeLast(120)
        val trimmedEnd = tail.trimEnd()
        val trailingWs = tail.length - trimmedEnd.length
        val out = ArrayList<HarperLintIssue>(6)

        // 1. Check trailing word for missing apostrophe
        val lastWordMatch = Regex("\\b([a-zA-Z]+)$").find(trimmedEnd)
        if (lastWordMatch != null) {
            val w = lastWordMatch.groupValues[1]
            val apos = HARPER_APOSTROPHES[w.lowercase()]
            if (apos != null) {
                val id = "hp-apos-${w.lowercase()}"
                if (id !in ignoredHarperRules) {
                    out.add(
                        HarperLintIssue(
                            id = id,
                            category = "Spelling",
                            title = "Missing Apostrophe",
                            message = "Harper: Add missing apostrophe in contraction",
                            wrongText = w,
                            suggestions = listOf(apos),
                            replaceLen = w.length + trailingWs,
                        ),
                    )
                }
            }
        }

        // 2. Repeated consecutive words ("the the")
        val repMatch = Regex("\\b([A-Za-z]+)\\s+\\1$", RegexOption.IGNORE_CASE).find(trimmedEnd)
        if (repMatch != null) {
            val id = "hp-repeat-${repMatch.groupValues[1].lowercase()}"
            if (id !in ignoredHarperRules) {
                out.add(
                    HarperLintIssue(
                        id = id,
                        category = "Redundancy",
                        title = "Repeated Word",
                        message = "Harper: Remove duplicate word '${repMatch.groupValues[1]}'",
                        wrongText = repMatch.value,
                        suggestions = listOf(repMatch.groupValues[1]),
                        replaceLen = repMatch.value.length + trailingWs,
                    ),
                )
            }
        }

        // 3. Redundant / Style phrases with multiple alternatives
        for ((re, suggs, msg) in HARPER_REDUNDANCIES) {
            val m = re.find(trimmedEnd) ?: continue
            val replaceLenFromEnd = tail.length - m.range.first
            if (replaceLenFromEnd <= 72) {
                val id = "hp-red-${m.value.lowercase()}"
                if (id !in ignoredHarperRules) {
                    out.add(
                        HarperLintIssue(
                            id = id,
                            category = "Style",
                            title = "Style & Conciseness",
                            message = "Harper: $msg",
                            wrongText = m.value,
                            suggestions = suggs,
                            replaceLen = replaceLenFromEnd,
                        ),
                    )
                }
            }
        }

        // 4. Grammar CLAUSE_RULES
        val clauseFix = checkClauseFix(beforeCursor)
        if (clauseFix != null) {
            val id = "hp-clause-${clauseFix.commitText.lowercase()}"
            if (id !in ignoredHarperRules) {
                out.add(
                    HarperLintIssue(
                        id = id,
                        category = "Grammar",
                        title = clauseFix.commitText,
                        message = "Harper: ${clauseFix.reason}",
                        wrongText = "",
                        suggestions = listOf(clauseFix.commitText),
                        replaceLen = clauseFix.replaceLength,
                    ),
                )
            }
        }

        return out
    }

    fun checkClauseFix(beforeCursor: String): GrammarFix? {
        val trimmed = beforeCursor.trimEnd()
        if (trimmed.isEmpty()) return null
        val tail = trimmed.takeLast(72)
        val trailingWsLen = beforeCursor.length - trimmed.length
        for ((regex, builder) in CLAUSE_RULES) {
            val match = regex.find(tail) ?: continue
            val (replacement, reason) = builder(match)
            if (replacement.isNotEmpty() && !replacement.equals(match.value, ignoreCase = false)) {
                return GrammarFix(
                    display = "📘 $replacement",
                    commitText = replacement,
                    replaceLength = match.value.length + trailingWsLen,
                    reason = reason,
                )
            }
        }
        return null
    }

    /**
     * Real-time structural grammar hint (`+ V-ing`, `+ to V1`, Collocations, Connectors) from trailing context.
     */
    fun contextualGrammarHint(beforeCursor: String): ContextualHint? {
        val tail = beforeCursor.takeLast(64)
        val lower = tail.trimEnd().lowercase()
        if (lower.isEmpty() || lower.endsWith(".") || lower.endsWith("!") || lower.endsWith("?")) {
            return ContextualHint(
                badge = "Starter",
                hint = "Sentence starters",
                completions = listOf("I would like to", "In my opinion,", "Could you please", "Thank you for"),
            )
        }
        if (Regex("\\b(?:enjoy|avoid|finish|suggest|consider|mind|keep|practice|look forward to|am used to)\\s+[a-z]*$", RegexOption.IGNORE_CASE).containsMatchIn(tail)) {
            return ContextualHint("+ V-ing", "Gerund follows", listOf("reading", "working", "writing", "learning", "meeting you"))
        }
        if (Regex("\\b(?:want|hope|plan|decide|agree|refuse|promise|would like|need|seem)\\s+(?:to\\s*)?[a-z]*$", RegexOption.IGNORE_CASE).containsMatchIn(tail)) {
            return ContextualHint("+ to V1", "to-Infinitive", listOf("to study", "to help", "to finish", "to discuss"))
        }
        if (Regex("\\b(?:make|made)\\s+[a-z]*$", RegexOption.IGNORE_CASE).containsMatchIn(tail)) {
            return ContextualHint("Collocation", "make + N", listOf("a decision", "progress", "sure", "a mistake"))
        }
        if (Regex("\\b(?:take|took)\\s+[a-z]*$", RegexOption.IGNORE_CASE).containsMatchIn(tail)) {
            return ContextualHint("Collocation", "take + N", listOf("a break", "notes", "time", "care"))
        }
        if (lower.endsWith(",")) {
            return ContextualHint("Connector", "Join clause", listOf("but", "so", "however,", "therefore,", "for example,"))
        }
        return null
    }

    fun transformRegister(text: String, target: String): String {
        var out = text
        when (target) {
            "casual" -> {
                out = out
                    .replace(Regex("\\bdo not\\b", RegexOption.IGNORE_CASE), "don't")
                    .replace(Regex("\\bdoes not\\b", RegexOption.IGNORE_CASE), "doesn't")
                    .replace(Regex("\\bdid not\\b", RegexOption.IGNORE_CASE), "didn't")
                    .replace(Regex("\\bcannot\\b", RegexOption.IGNORE_CASE), "can't")
                    .replace(Regex("\\bwill not\\b", RegexOption.IGNORE_CASE), "won't")
                    .replace(Regex("\\bTherefore,\\s*", RegexOption.IGNORE_CASE), "So ")
                    .replace(Regex("\\bHowever,\\s*", RegexOption.IGNORE_CASE), "But ")
            }
            "formal" -> {
                out = out
                    .replace(Regex("\\bdon't\\b", RegexOption.IGNORE_CASE), "do not")
                    .replace(Regex("\\bdoesn't\\b", RegexOption.IGNORE_CASE), "does not")
                    .replace(Regex("\\bdidn't\\b", RegexOption.IGNORE_CASE), "did not")
                    .replace(Regex("\\bcan't\\b", RegexOption.IGNORE_CASE), "cannot")
                    .replace(Regex("\\bwon't\\b", RegexOption.IGNORE_CASE), "will not")
                    .replace(Regex("\\ba lot of\\b", RegexOption.IGNORE_CASE), "many")
                    .replace(Regex("\\bwant to\\b", RegexOption.IGNORE_CASE), "would like to")
            }
            "academic" -> {
                out = out
                    .replace(Regex("\\bdon't\\b", RegexOption.IGNORE_CASE), "do not")
                    .replace(Regex("\\bdoesn't\\b", RegexOption.IGNORE_CASE), "does not")
                    .replace(Regex("\\bdidn't\\b", RegexOption.IGNORE_CASE), "did not")
                    .replace(Regex("\\bcan't\\b", RegexOption.IGNORE_CASE), "cannot")
                    .replace(Regex("\\bwon't\\b", RegexOption.IGNORE_CASE), "will not")
                    .replace(Regex("\\bI think (?:that )?", RegexOption.IGNORE_CASE), "Evidence suggests that ")
                    .replace(Regex("\\ba lot of\\b", RegexOption.IGNORE_CASE), "a substantial number of")
                    .replace(Regex("\\bshow that\\b", RegexOption.IGNORE_CASE), "demonstrate that")
            }
        }
        return out
    }

    private val UD_PRON_SUBJ = setOf("i", "you", "he", "she", "it", "we", "they", "who", "everyone", "everybody", "someone", "anyone")
    private val UD_PRON_OBJ = setOf("me", "him", "her", "us", "them", "whom")
    private val UD_AUX = setOf("am", "is", "are", "was", "were", "be", "been", "being", "do", "does", "did", "have", "has", "had", "can", "could", "will", "would", "shall", "should", "may", "might", "must")
    private val UD_DET = setOf("a", "an", "the", "this", "that", "these", "those", "my", "your", "his", "her", "its", "our", "their", "some", "any", "every", "each", "many", "much", "no")
    private val UD_ADP = setOf("in", "on", "at", "to", "for", "from", "with", "by", "of", "about", "after", "before", "during", "under", "over", "into", "between")

    fun analyzeClauseUD(clause: String): List<UDTokenTag> {
        val words = Regex("[A-Za-z0-9'’-]+").findAll(clause.trim()).map { it.value }.take(14).toList()
        var seenRootVerb = false
        var seenPrep = false
        return words.mapIndexed { idx, w ->
            val low = w.lowercase()
            when {
                low in UD_PRON_SUBJ -> UDTokenTag(w, "PRON", if (seenRootVerb) "obj" else "nsubj")
                low in UD_PRON_OBJ -> UDTokenTag(w, "PRON", if (seenPrep) "obl" else "obj")
                low in UD_DET -> UDTokenTag(w, "DET", "det")
                low in UD_AUX -> {
                    val isCop = low in setOf("am", "is", "are", "was", "were") &&
                        !(words.getOrNull(idx + 1)?.lowercase()?.endsWith("ing") == true)
                    if (isCop) seenRootVerb = true
                    UDTokenTag(w, "AUX", if (isCop) "cop" else "aux")
                }
                low in UD_ADP -> {
                    seenPrep = true
                    UDTokenTag(w, "ADP", "case")
                }
                low in setOf("and", "but", "or", "yet", "so") -> {
                    seenPrep = false
                    UDTokenTag(w, "CCONJ", "cc")
                }
                low in setOf("because", "although", "though", "if", "unless", "since", "while", "when") -> {
                    seenPrep = false
                    UDTokenTag(w, "SCONJ", "mark")
                }
                !seenRootVerb && (dynamicV2ToV1.containsKey(low) || dynamicBaseToV3.containsKey(low) ||
                    dynamicBaseToV4.containsKey(low) || dynamicBaseToV5.containsKey(low) || low in COMMON_BASE_VERBS ||
                    (idx >= 1 && low.endsWith("ing"))) -> {
                    seenRootVerb = true
                    UDTokenTag(w, "VERB", "root")
                }
                low.endsWith("ly") -> UDTokenTag(w, "ADV", "advmod")
                else -> UDTokenTag(w, "NOUN", if (!seenRootVerb) "nsubj" else if (seenPrep) "obl" else "obj")
            }
        }
    }
}
