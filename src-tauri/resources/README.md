# Desktop Bundled Resources (macOS Tauri Build)

Large binary executables, SQLite dictionary databases, and GGUF neural weights are excluded from Git history (GitHub enforces a 100 MB per-file limit).

To rebuild the full macOS `.app` / `.dmg` bundle locally, place the following files here (or download the pre-built macOS installer from **GitHub Releases**):

- `bin/pandoc` — Pandoc 3.14+ universal/arm64 binary
- `bin/typst` — Typst 0.15+ binary
- `bin/wordcraft-cli` — High-fidelity DOCX renderer CLI
- `bin/llama-cli` — llama.cpp CLI for offline SmolLM2 inference
- `models/smollm2-360m-instruct.gguf` — Local offline GGUF model
- `dicts/` — SQLite FTS5 packs (`ornagai_en_my.sqlite`, `oewn_en.sqlite`, `volubilis_th_en.sqlite`, `cedict_zh_en.sqlite`, `edict2_ja_en.sqlite`)

> Note: The **Web Offline App** (`pnpm build`) does **not** require any of the above files — it ships its own self-contained compressed 111,232-entry EN↔MY dictionary (`public/offline-data/ornagai-en-my.tsv.gz`), 11 Myanmar Unicode fonts (`public/fonts/`), 14 Neko voice clips (`public/sounds/neko/`), 68,506-word Myanmar spellcheck lexicon, and Harper WASM grammar engine right in the repository!
