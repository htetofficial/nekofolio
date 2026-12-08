package com.nekofolio.wiki.model

data class WikiCategory(
    val id: String,
    val nameMy: String,
    val nameEn: String,
    val icon: String,
    val colorHex: String,
    val descMy: String,
    val descEn: String,
)

data class WikiWordPart(
    val part: String,
    val meaningMy: String,
    val meaningEn: String,
)

data class WikiWiktionary(
    val term: String,
    val ipa: String,
    val posMy: String,
    val posEn: String,
    val rootLanguage: String,
    val etymologyMy: String,
    val etymologyEn: String,
    val wordParts: List<WikiWordPart>,
    val synonymsMy: String,
)

data class WikiSection(
    val headingMy: String,
    val headingEn: String,
    val bodyMy: String,
    val bodyEn: String,
)

data class WikiInfoboxRow(
    val labelMy: String,
    val labelEn: String,
    val value: String,
)

data class GlossaryEntry(
    val category: String,
    val en: String,
    val my: String,
    val definition: String,
    val example: String,
    val linkedArticleId: String,
)

data class WikiFlashcard(
    val qMy: String,
    val qEn: String,
    val aMy: String,
    val aEn: String,
)

data class WikiArticle(
    val id: String,
    val titleMy: String,
    val titleEn: String,
    val subtitleMy: String,
    val subtitleEn: String,
    val category: String,
    val readingMinutes: Int,
    val difficulty: String,
    val offlinePackId: String,
    val tags: List<String>,
    val leadMy: String,
    val leadEn: String,
    val simpleMy: String,
    val wiktionary: WikiWiktionary?,
    val sections: List<WikiSection>,
    val links: List<String>,
    val citations: List<String>,
    val flashcards: List<WikiFlashcard>,
    val isCustom: Boolean = false,
    val infobox: List<WikiInfoboxRow> = emptyList(),
    val isLive: Boolean = false,
)

data class OfflinePackInfo(
    val id: String,
    val titleMy: String,
    val titleEn: String,
    val sizeLabel: String,
    val articleIds: List<String>,
    val descMy: String,
)
