package com.nekofolio.keyboard.engine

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
    )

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
                    val v3rd = VERB_3RD_SINGULAR[cur]
                    if (v3rd != null && prev2 != "let" && prev2 != "make" && prev2 != "help") {
                        return GrammarFix("✨ $v3rd", fmt(v3rd), currentRaw.length)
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
                return GrammarFix("✨ $fixed", fixed, prev1Raw.length + 1 + currentRaw.length)
            }
            if (prev1 == "an" && !shouldUseAn && cur.length >= 3) {
                val art = if (prev1Raw.first().isUpperCase()) "A" else "a"
                val fixed = "$art $currentRaw"
                return GrammarFix("✨ $fixed", fixed, prev1Raw.length + 1 + currentRaw.length)
            }
        }

        // 3. Didn't / Modal + Past Tense -> Bare Infinitive ("didn't went" -> "go", "can went" -> "go")
        if (prev1 in MODALS && prev1 != "to") {
            val base = PAST_TO_BASE[cur]
            if (base != null) {
                return GrammarFix("✨ $base", fmt(base), currentRaw.length)
            }
        }

        // 4. Have/Has/Had + Past Tense V2 -> Past Participle V3 ("have went" -> "gone", "has saw" -> "seen")
        if (prev1 in HAVE_AUX) {
            val v3 = PAST_TO_V3[cur]
            if (v3 != null) {
                return GrammarFix("✨ $v3", fmt(v3), currentRaw.length)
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
            if (w in PAST_TO_BASE.keys) score -= 35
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
}
