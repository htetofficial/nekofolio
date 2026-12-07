# Neko Myanmar Standard (`NMS-1.0`) Formal Specification

**Status:** Open Standard v1.0 · **License:** Apache-2.0 · **Target Encoding:** Unicode Myanmar Block (`U+1000–U+109F`) + Extensions (`U+AA60–U+AA7F`, `U+A9E0–U+A9FF`)

---

## 1. Purpose

Myanmar script stores combining characters in strict **logical phonetic order** inside Unicode memory (governed by **Unicode Technical Note #11**), whereas human writers naturally alternate between:
1. **Logical sequence:** typing base consonant first (`မ + ြ + ေ + ာ + င + ်`).
2. **Handwriting / Visual sequence:** typing visible left-hand glyphs `ေ` (`U+1031`) or `ြ` (`U+103C`) before the base consonant (`ေ + ြ + ပ + ာ`), or inadvertently transposing coda consonant & medial when typing quickly (`မ + န + ြ + ် + မ + ာ`).

`NMS-1.0` specifies 7 deterministic rules so every Myanmar keyboard, text editor, search engine, and database yields identical, clean canonical Unicode strings.

---

## 2. Rule `NMS-01`: Canonical Combining Mark Priority Table

After a base consonant (and optional chained virama stack `U+1039 + Consonant`), combining marks MUST be deduplicated and sorted strictly by ascending rank:

| Priority | Codepoint(s) | Glyph | Unicode Name |
|---:|---|---|---|
| `10` | `U+103B` | `ျ` | MYANMAR CONSONANT SIGN MEDIAL YA |
| `11` | `U+103C` | `ြ` | MYANMAR CONSONANT SIGN MEDIAL RA |
| `12` | `U+103D` | `ွ` | MYANMAR CONSONANT SIGN MEDIAL WA |
| `13` | `U+103E` | `ှ` | MYANMAR CONSONANT SIGN MEDIAL HA |
| `20` | `U+1031` | `ေ` | MYANMAR VOWEL SIGN E |
| `30` | `U+102D`, `U+102E`, `U+1032` | `ိ`, `ီ`, `ဲ` | I / II / AI |
| `35` | `U+102F`, `U+1030` | `ု`, `ူ` | U / UU |
| `40` | `U+102B`, `U+102C` | `ါ`, `ာ` | TALL AA / AA |
| `50` | `U+1036` | `ံ` | ANUSVARA |
| `60` | `U+103A` | `်` | SIGN ASAT |
| `70` | `U+1037` | `့` | SIGN DOT BELOW |
| `80` | `U+1038` | `း` | SIGN VISARGA |

`U+1039` (Virama) joins base consonants (`Base + U+1039 + StackedConsonant`). Leading Kinzi `င်္` (`U+1004 U+103A U+1039`) is preserved as an immutable prefix when preceding a syllable base.

---

## 3. Rule `NMS-02`: Multi-Level Virama Stacking & Hoisting

When `U+1039` (`◌္`) follows a syllable that already has trailing combining marks before the stacked consonant is entered (e.g. `ဒ + ေ + ် + ် + ဓ`), completing the stack with a consonant MUST hoist trapped combining marks to canonical order after the final stacked consonant (`ဒ္ဓေ`).

---

## 4. Rule `NMS-03`: Visual Pre-Base & Mid-Word Auto-Fix

- Pre-consonant `ေ` (`U+1031`) and `ြ` (`U+103C`) may be entered in either order (`ေ + ြ` or `ြ + ေ`).
- When followed by consonant `C`, emit canonical `C + ြ + ေ`.
- If left-to-right scanning finds orphan pre-base `[ေ, ြ]` before `[C]` (`ေအာင်`, `ြမင်`, `ေြပာ`), normalize into `အောင်`, `မြင်`, `ပြော`.

---

## 5. Rule `NMS-04`: Coda-Medial Transposition Rescue (`မနြ်မာ → မြန်မာ`)

Real-world typists frequently strike the coda consonant (`န`, `င`, `မ`, `က`, `တ`, `ပ`...) slightly before the medial (`ြ`, `ျ`, `ွ`) or right before final Asat `်`:
- On `်` (`U+103A`) arriving after `Base + Coda + Medial` (where `Coda` cannot legitimately take `Medial` in standard Burmese/Pāḷi phonology while `Base` is open for `Medial`), rescue to `Base + Medial + Coda + ်` (`မနြ် → မြန်`).
- Regex string pass (`autoFixMyanmarVisualOrder`) MUST also repair already-committed `Base + Coda + ြ + ် → Base + ြ + Coda + ်`.

---

## 6. Rule `NMS-05`: Rapid Double-Asat Stacking (`် + ် → ◌္`) & `ဪ` Ligature

- Pressing Asat (`U+103A`, `်`) immediately after another Asat (`U+103A`) transforms the preceding `်` into Virama `U+1039` (`◌္`), enabling one-tap Pāḷi/Sanskrit stacking (`မ + ် + ် + မ → မ္မ`, `င + ် + ် + က → င်္က`).
- Canonical `ဩ + ်` and `သြော + ်` normalize to single codepoint `U+102A` (`ဪ`).

---

## 7. Rule `NMS-06`: Ethnic Script Isolation

Burmese UTN #11 and visual-order rewrites MUST ONLY execute on Burmese (`myanmar3`) and Burmese-script Pāḷi (`pali`) input modes. **Shan, Mon, Sgaw Karen, Geba Karen, Rakhine, Kayah, Roman Pāḷi, and English** MUST bypass Burmese combining-mark rewrites so ethnic vowels and tone marks (`ၥ`, `ၢ`, `ႄ`, `ႇ`, `ႈ`, `း`) remain intact.

---

## 8. Rule `NMS-07`: Phonetic Myanglish & Hardware Navigation

- Latin phonetic buffers compose asynchronously with editor-reconciled lengths (never duplicating syllables on Backspace or cursor moves).
- Both Web and Android IME implementations SHOULD support arrow-key candidate picking (`ArrowDown` / `ArrowRight` / `ArrowLeft` + `Enter` / `Space`) and hardware layout normalization across ANSI, ISO (`IntlBackslash`), JIS (`IntlYen`/`IntlRo`), and Desktop Numpad (`Numpad0..9`).
