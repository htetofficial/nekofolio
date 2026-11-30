# Security Policy

## Supported Versions

NekoFolio is currently in active **Alpha** development. Security fixes are released on the latest `main` branch and published to both the Web PWA mirrors and the latest macOS `.dmg` release:

| Version | Supported |
| --- | --- |
| `v0.2.0-alpha` (latest) | ✅ Yes |
| `v0.1.0-alpha` | ⚠️ Upgrade to `v0.2.0-alpha` |

---

## Reporting a Vulnerability

If you discover a security vulnerability (such as XSS in document import/export, unsafe HTML/DOCX/EPUB sanitization, Tauri IPC command injection, path traversal, or supply-chain concerns), **please report it privately instead of opening a public GitHub issue**:

- **Email**: [`htethtet2025ideahub@gmail.com`](mailto:htethtet2025ideahub@gmail.com?subject=Security%20Report%20-%20NekoFolio)
- **Include**:
  1. Affected version (`v0.2.0-alpha`, Web vs macOS Desktop) and OS/Browser
  2. Clear reproduction steps or minimal proof-of-concept file
  3. Potential security impact

We aim to acknowledge private reports within **72 hours** and coordinate disclosure once a fix is published.

---

## Security Architecture & Boundaries

1. **Zero Cloud Attack Surface**: NekoFolio operates 100% locally with no user accounts, no cloud database, and no server-side storage of your manuscripts.
2. **Subprocess Argument Hygiene (Desktop)**: External CLI tools (`pandoc`, `typst`, `llama-cli`, `wordcraft-cli`) are invoked directly via Rust `std::process::Command` argument arrays — never through a shell (`sh -c`).
3. **Read-Only Dictionary SQLite Connections**: Bundled SQLite dictionaries are opened strictly with `SQLITE_OPEN_READ_ONLY`.
4. **Local Network Requests Only When User Opts In**:
   - Optional Crossref DOI lookup (`api.crossref.org`)
   - Optional local Zotero 7 read-only API (`127.0.0.1:23119`)
   - Optional local Ollama (`127.0.0.1:11434`) or user-configured API endpoint
   - Optional GitHub Releases API (`api.github.com/repos/htetofficial/nekofolio/releases`) for `.dmg` update checking
5. **macOS Code Signing Notice (Alpha)**: Current Alpha `.dmg` builds are unsigned while Apple Developer Program funding is pending. Always verify you download `.dmg` installers exclusively from the official repository: [github.com/htetofficial/nekofolio/releases](https://github.com/htetofficial/nekofolio/releases).
