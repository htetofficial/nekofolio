# Security Policy

## Supported Versions

NekoFolio is in active development. Prefer the latest published version of your edition and consult [Releases](https://github.com/htetofficial/nekofolio/releases). The following describes current editions and releases, not a guaranteed support period.

| Edition / App | Latest Version / Status |
| --- | --- |
| **Neko Hub & Launcher** (Android Material 3, Windows, macOS, Linux, Web) | [`v1.1.0-hub`](https://github.com/htetofficial/nekofolio/releases/tag/v1.1.0-hub) |
| **NekoMobile** (Native Android Phone) | [`v1.1.0-neko-mobile`](https://github.com/htetofficial/nekofolio/releases/tag/v1.1.0-neko-mobile) |
| **Neko Keyboard** (Native Android Phone IME) | [`v1.2.2-neko-keyboard`](https://github.com/htetofficial/nekofolio/releases/tag/v1.2.2-neko-keyboard) |
| **Neko Desktop Lite** (macOS, Windows, Android Tablet, iPad) | [`v0.3.2-lite`](https://github.com/htetofficial/nekofolio/releases/tag/v0.3.2-lite) |
| **Full macOS / Web Studio** | [`v0.3.1`](https://github.com/htetofficial/nekofolio/releases/tag/v0.3.1) |
| Older `0.2.x` / `1.0.x` versions | Upgrade to the latest published release via Neko Hub |

---

## Reporting a Vulnerability

If you discover a security vulnerability (such as XSS in document import/export, unsafe HTML/DOCX/EPUB sanitization, Tauri IPC command injection, path traversal, or supply-chain concerns), **please report it privately instead of opening a public GitHub issue**:

- **Email**: [`htethtet2025ideahub@gmail.com`](mailto:htethtet2025ideahub@gmail.com?subject=Security%20Report%20-%20NekoFolio)
- **Include**:
  1. Affected version, edition (Web/PWA, Full macOS or Lite) and OS/Browser
  2. Clear reproduction steps or minimal proof-of-concept file
  3. Potential security impact

We aim to acknowledge private reports within **72 hours** and coordinate disclosure once a fix is published.

---

## Security Architecture & Boundaries

1. **Local-first trust boundary**: Core editing does not require an account or cloud manuscript storage. Optional network features, imports, WebView content and downloaded resources still create security risks.
2. **Subprocess Argument Hygiene (Desktop)**: External CLI tools (`pandoc`, `typst`, `llama-cli`, `wordcraft-cli`) are invoked directly via Rust `std::process::Command` argument arrays — never through a shell (`sh -c`).
3. **Read-Only Dictionary SQLite Connections**: Bundled SQLite dictionaries are opened strictly with `SQLITE_OPEN_READ_ONLY`.
4. **Network features and resource downloads**:
   - Optional Crossref DOI lookup (`api.crossref.org`)
   - Optional local Zotero 7 read-only API (`127.0.0.1:23119`)
   - Optional local Ollama (`127.0.0.1:11434`) or user-configured API endpoint
   - Optional GitHub Releases API (`api.github.com/repos/htetofficial/nekofolio/releases`) for `.dmg` update checking
5. **macOS Code Signing Notice (Alpha)**: Check the signing and notarization status of each installer; do not assume every build is signed. Always verify you download `.dmg` installers exclusively from the official repository: [github.com/htetofficial/nekofolio/releases](https://github.com/htetofficial/nekofolio/releases).

6. **Import and vault safeguards**: DOMPurify HTML sanitization, ZIP archive limits/path checks, AES-256-GCM password encryption with PBKDF2-SHA256 (120,000 iterations), opt-in external clipboard detection and sensitive-input learning pause. These are defense-in-depth controls, not a guarantee against all attacks.
7. **Backup and release integrity**: Verify published SHA-256 checksums (`SHA256SUMS.txt` is published on every release including [Neko Hub `v1.1.0`](https://github.com/htetofficial/nekofolio/releases/download/v1.1.0-hub/SHA256SUMS.txt), [NekoMobile `v1.1.0`](https://github.com/htetofficial/nekofolio/releases/download/v1.1.0-neko-mobile/SHA256SUMS.txt), [Neko Keyboard `v1.2.2`](https://github.com/htetofficial/nekofolio/releases/download/v1.2.2-neko-keyboard/SHA256SUMS.txt), and [Lite `v0.3.2-lite`](https://github.com/htetofficial/nekofolio/releases/download/v0.3.2-lite/SHA256SUMS.txt)). Checksums alone are not publisher signatures. Maintain independent backups.
8. **Android Ecosystem Security Boundaries**:
   - `Neko Keyboard` declares zero `INTERNET` permission and strictly validates all incoming `ACTION_NEKO_SYNC` extras (`NekoMobileBridgeReceiver.kt`: allowlisted theme IDs, enum layout IDs, bounded length strings, zero clipboard/secret exfiltration).
   - `Neko Hub Android` restricts APK installation sharing strictly to private `cacheDir/apks/` via `FileProvider` and checks expected SHA-256 digests before launching Android's Package Installer.
   - `NekoMobile` isolates all user documents, notes, databases, books, and dictionary packs in private app storage and uses Android SAF for explicit user-approved file import/export.
9. **Lite & Native Distribution**: Validate platform signatures and update compatibility before installing. iPad IPA availability does not guarantee installability or App Store approval.
