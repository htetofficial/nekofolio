# Third-Party Notices & License Compliance Audit

**NekoFolio**'s original source code is licensed under the **Apache License 2.0** (see [LICENSE](./LICENSE)).

Because NekoFolio ships as a **100% offline-first studio** (Web PWA + macOS Desktop `.dmg`), it bundles third-party fonts, dictionary databases, OCR language models, local AI models, open-source JS/Rust libraries, and (in the macOS Desktop bundle) standalone CLI tools. **Each bundled third-party component remains governed by its own upstream license.**

> [!IMPORTANT]
> **Redistribution Checklist for Forks & Downstream Packagers**
> 1. **Pandoc (`GPL-2.0-or-later`)**: In the macOS Desktop `.dmg`, `pandoc` is distributed strictly as an independent standalone subprocess executable (aggregate distribution, never dynamically or statically linked into NekoFolio's binary). If you redistribute the `.dmg` with `pandoc`, you must preserve Pandoc's GPL-2.0-or-later license notice and source-code offer.
> 2. **ShareAlike Dictionaries (`CC-BY-SA-4.0`)**: `CC-CEDICT` and `EDICT2 / JMdict` are licensed under **CC BY-SA 4.0**. Any modified derivative of those dictionary files must also be distributed under CC BY-SA 4.0 with attribution.
> 3. **Ornagai EN↔MY**: Provided with community attribution (`ornagai.com`). Downstream commercial redistributors should independently confirm upstream terms or swap in an alternative dataset.
> 4. **Fonts (`SIL OFL-1.1` / `LGPL`)**: Bundled fonts may be redistributed with NekoFolio provided their reserved font names and license notices are preserved and the fonts are not sold by themselves.

---

## 1. Bundled Desktop CLI Binaries (`src-tauri/resources/bin/`)

These executables are shipped only in the macOS Desktop `.dmg` installer and invoked as separate OS processes (`std::process::Command`):

| Component | Version / Role | License | Upstream Source & Compliance Note |
| --- | --- | --- | --- |
| **Pandoc** | `3.x` · Universal document converter | **GPL-2.0-or-later** | [github.com/jgm/pandoc](https://github.com/jgm/pandoc) — Independent CLI subprocess. Complete corresponding source code is publicly available from the official Pandoc repository and release tags. |
| **Typst** | `0.15.x` · Academic & book typesetting engine | **Apache-2.0** | [github.com/typst/typst](https://github.com/typst/typst) |
| **llama.cpp (`llama-cli`)** | Native GGUF local LLM inference | **MIT** | [github.com/ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp) |
| **WordCraft CLI** | Rust `.docx` inspection & processing | **MIT / Apache-2.0** | [github.com/storytold/wordcraft](https://github.com/storytold/wordcraft) |
| **nekofolio-dictate** | macOS Speech helper (Swift) | **Apache-2.0** | Original NekoFolio helper compiled from `src-tauri/` |

---

## 2. Bundled Local AI & OCR Models

| Component | Target | License | Upstream Source |
| --- | --- | --- | --- |
| **SmolLM2-360M-Instruct (GGUF)** | macOS Desktop (`smollm2-360m-instruct.gguf`) | **Apache-2.0** | [HuggingFaceTB/SmolLM2-360M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct) |
| **SmolLM2-135M-Instruct Q4_K_M (GGUF)** | Web Offline PWA (`public/offline-ai/`) | **Apache-2.0** | [HuggingFaceTB/SmolLM2-135M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) |
| **wllama (`@wllama/wllama`)** | Browser `llama.cpp` WASM runtime | **MIT** | [github.com/ngxson/wllama](https://github.com/ngxson/wllama) |
| **Tesseract.js v7 + WASM Core** | Browser offline OCR runtime | **Apache-2.0** | [github.com/naptha/tesseract.js](https://github.com/naptha/tesseract.js) |
| **Tesseract `tessdata_fast` (`mya`, `eng`)** | Myanmar & English OCR models | **Apache-2.0** | [github.com/tesseract-ocr/tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast) |

---

## 3. Bundled Offline Dictionary Databases (957,710 Entries)

Both Web compressed TSV packs (`public/offline-data/*.tsv.gz`) and Desktop SQLite FTS5 databases (`src-tauri/resources/dicts/*.sqlite`) derive from the following datasets (see also [src-tauri/resources/dicts/LICENSES.txt](./src-tauri/resources/dicts/LICENSES.txt)):

| Pack | Entries | License | Attribution & Source |
| --- | --- | --- | --- |
| **Open English WordNet 2025+** (`oewn`) | `212,659` | **CC BY 4.0** | Adapted from Open English WordNet 2025+, © 2019–present The Open English WordNet Team ([en-word.net](https://en-word.net)). Webster's 1913 rows excluded to keep redistribution strictly CC BY 4.0 clean. |
| **Ornagai English ↔ Myanmar** (`ornagai`) | `111,232` | **Community Dictionary** | Ornagai Project (`ornagai.com`), community StarDict package with IPA, Burmese pronunciation, meanings & contextual legal-precision refinements. |
| **Volubilis Thai ↔ English** (`volubilis`) | `210,979` | **Free with Attribution** | Francis Bastien, Volubilis Project (`windwerfer/volubilis_dict`): *"All information contained in the files can be used freely. I just invite you to mention the source."* |
| **CC-CEDICT Chinese ↔ English** (`cedict`) | `203,546` | **CC BY-SA 4.0** | MDBG / CC-CEDICT Community ([mdbg.net/chinese/dictionary?page=cc-cedict](https://www.mdbg.net/chinese/dictionary?page=cc-cedict)). |
| **EDICT2 / JMdict Japanese ↔ English** (`edict2`) | `219,294` | **CC BY-SA 4.0 / EDRDG** | Electronic Dictionary Research and Development Group ([edrdg.org/edrdg/licence.html](http://www.edrdg.org/edrdg/licence.html)). |

---

## 4. Bundled Publication & Myanmar Unicode Fonts (17 Fonts)

| Font Family | Files | License | Upstream Author |
| --- | --- | --- | --- |
| **Pyidaungsu** | Regular, Bold, Book-Regular, Book-Bold, Numbers | **SIL OFL-1.1** | Myanmar Computer Federation (MCF) |
| **Padauk** | Regular, Bold | **SIL OFL-1.1** | SIL International |
| **Noto Sans Myanmar & Noto Serif Myanmar** | Regular, Bold | **SIL OFL-1.1** | Google Noto Fonts Project |
| **Myanmar3** | Regular | **LGPL / Free Unicode Font** | Myanmar NLP Research Center |
| **EB Garamond** | Variable (Regular & Italic) | **SIL OFL-1.1** | Georg Duffner / Octavio Pardo |
| **Lora** | Variable (Regular & Italic) | **SIL OFL-1.1** | Cyreal |
| **Inter** | Variable | **SIL OFL-1.1** | Rasmus Andersson |
| **JetBrains Mono** | Variable | **SIL OFL-1.1** | JetBrains s.r.o. |
| **KaTeX Math Fonts** | WOFF2 / WOFF / TTF | **SIL OFL-1.1** | Khan Academy / KaTeX Contributors |

---

## 5. Bundled NLP & Proofing Data

| Component | Role | License |
| --- | --- | --- |
| **Harper (`harper.js`)** | Offline English Grammar WASM engine | **Apache-2.0** |
| **Rabbit Converter (`rabbit.js`)** | Zawgyi ↔ Myanmar Unicode converter (Saturngod) | **MIT / BSD** |
| **Hunspell `en_US` (`en_US.dic` / `.aff`)** | English offline spelling lexicon (SCOWL) | **MIT / BSD-style** |
| **Myanmar Lexicon & POS (`myanmar-lexicon.json`)** | 68,506-word Myanmar spelling & POS tagging data | Community Myanmar NLP datasets |
| **CSL Citation Styles (`chicago`, `mla`, `ieee`, `locales-en-US`)** | Citation Style Language templates | **CC BY-SA 3.0** (CSL Repository) |

---

## 6. Key Open-Source Libraries (Web & Rust)

- **Tauri v2** (`@tauri-apps/api`, `tauri`) — Apache-2.0 / MIT
- **React 18 & React DOM** — MIT
- **Vite** — MIT
- **Tiptap & ProseMirror** — MIT
- **CodeMirror 6** — MIT
- **Dexie.js** — Apache-2.0
- **MiniSearch** — MIT
- **Citation.js** (`@citation-js/core`, `plugin-bibtex`, `plugin-csl`) — MIT
- **Yjs & Hocuspocus** — MIT
- **PDF.js (`pdfjs-dist`)** — Apache-2.0
- **Mammoth.js** — BSD-2-Clause
- **`docx`** — MIT
- **JSZip** — MIT (dual-licensed MIT / GPLv3; used under MIT)
- **KaTeX** — MIT
- **Lucide React** — ISC
- **`rusqlite`** (bundled SQLite) — MIT (SQLite itself is Public Domain)
- **`serde` / `serde_json`** — Apache-2.0 / MIT

## Neko Phonetic (Myanglish) Language Data
- **DatarrX (`myX-myanmar-to-myanglish-corpus`)** — CC BY-SA 4.0 (used to enrich colloquial Myanglish phrase coverage and empirical Myanmar context pairs)
- **myRoman (`ye-kyaw-thu/myRoman`)** — Apache-2.0 (used for high-frequency Myanmar syllable romanizations and Burmese name variants)
- **Mya2Rom (`myanmaropenwordnet/mya2rom`)** — CC BY-SA 4.0 (referenced for syllable romanization correspondences)
