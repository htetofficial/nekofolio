# 🐱 Neko Myanmar Standard (`NMS-1.0`)

**Open-Source Myanmar Unicode UTN #11 Normalization, Anti-Transposition IME Engine, and Phonetic Myanglish Standard for Web, Android, iOS & Desktop**

> 🌐 **ဘာသာစကား / Language:** မြန်မာ (Burmese) + English  
> 📄 **License:** Apache-2.0 — *100% Free for Commercial, Educational, News, Government & Open-Source Apps*

---

## 🌟 မြန်မာ Developer များနှင့် App/Website ဖန်တီးသူများသို့ ဖိတ်ခေါ်စာ (Call for Adoption)

မြန်မာစာ Unicode 100% စံကိုက်ဖြစ်ပြီး **“မနြ်မာ”** (Visual-Coda-Medial အမှား)၊ **“ေအာင် / ြမင် / ေြပာ”** (Visual Order ေ/ြ ရှေ့နောက်လွဲမှားမှု)၊ **ပါဌ်ဆင့် (◌္ / င်္)** နှင့် **Myanglish Phonetic (`mingalarpar → မင်္ဂလာပါ`)** တို့ကို App တိုင်း၊ Keyboard တိုင်း၊ Website တိုင်းတွင် တစ်ပြေးညီ မှန်ကန်စွာ သုံးစွဲနိုင်စေရန် **Neko Myanmar Standard (`NMS-1.0`)** ကို Open Source အဖြစ် ထုတ်ဝေပေးလိုက်ပါသည်။

**Developers, IME creators, web app builders, NLP researchers, and community contributors are warmly invited to adopt, embed, test, and extend `Neko Myanmar Standard` in your own projects!**

### Why Adopt `Neko Myanmar Standard`?
- **Zero Bad-Order Output:** Fixes classic real-time typing mistakes automatically (`မ + န + ြ + ် + မ + ာ → မြန်မာ`, `ေ + အ + ာ + င + ် → အောင်`, `ပ + ေ + ြ + ာ → ပြော`).
- **Dual Input Harmony (Visual + Logical):** Supports traditional Visual typists (`ေ`/`ြ` first) AND strict Unicode Myanmar3 typists (`consonant` first) inside one deterministic state machine.
- **Canonical UTN #11 Storage:** Strictly enforces Unicode Technical Note #11 combining order (`Medials → ေ → ိ/ီ/ဲ → ု/ူ → ါ/ာ → ံ → ် → ့ → း`) and multi-level Pāḷi virama stacks (`U+1039` + Kinzi `င်္`).
- **Rapid Double-Asat Stacking (`် + ် → ◌္`):** Eliminates Shift-hunting for stacked conjuncts (`မ + f + f + မ → မ္မ`, `င + f + f → င်္`).
- **Authentic Ethnic Script Isolation:** Never mutates or corrupts **Shan (တႆး), Mon (မန်), Sgaw Karen, Geba Karen, Rakhine, or Kayah** character sequences.
- **Phonetic Myanglish + Arrow Picker Ready:** Standardized candidate ranking & keyboard navigation (`↓ / → / ← + Enter / Space`).
- **Zero Dependencies & Offline-First:** Drop-in ESM JavaScript/TypeScript SDK (`packages/js/`) + Drop-in Kotlin SDK (`packages/kotlin/`) verified against portable JSON test vectors (`vectors/conformance.json`).

---

## 📦 Quick Start for Developers

### 1. Web / Node.js / TypeScript (`packages/js`)

Copy or import [`packages/js/index.mjs`](./packages/js/index.mjs) (comes with full TypeScript [`index.d.ts`](./packages/js/index.d.ts)):

```ts
import {
  autoFixMyanmarVisualOrder,
  composeMyanmarKeystroke,
  normalizeMyanmarSyllable,
} from "./neko-myanmar-standard/packages/js/index.mjs";

// Normalize messy UTN #11 combining order
normalizeMyanmarSyllable("မ\u103A\u103C\u1036"); // -> Canonical UTN #11 syllable

// Auto-fix visual-order / coda-medial slips across a string
autoFixMyanmarVisualOrder("မနြ်မာ");            // -> "မြန်မာ"
autoFixMyanmarVisualOrder("ေြပာ");              // -> "ပြော"
autoFixMyanmarVisualOrder("ေအာင်");             // -> "အောင်"

// Real-time IME composition with Visual + Logical dual support
let state = { preBase: "" };
const res = composeMyanmarKeystroke("မ", "myanmar3", "visual", state, "");
```

### 2. Android / JVM / Kotlin (`packages/kotlin/NekoMyanmarStandard.kt`)

Copy [`packages/kotlin/NekoMyanmarStandard.kt`](./packages/kotlin/NekoMyanmarStandard.kt) into your Android IME, EditText filter, or backend normalizer:

```kotlin
import org.neko.myanmar.standard.NekoMyanmarStandard

val clean = NekoMyanmarStandard.autoFixMyanmarVisualOrder("မနြ်မာ") // "မြန်မာ"
val norm  = NekoMyanmarStandard.normalizeSyllable("မ\u1031\u103C")     // "မြေ"
```

### 3. Verify Conformance Vectors (JS & Custom Engines)

```bash
node neko-myanmar-standard/test.mjs
```

If you build a Python, Rust, Swift, Go, Dart/Flutter, or C++ port, run your implementation against [`vectors/conformance.json`](./vectors/conformance.json) and open a Pull Request or Share on GitHub!

---

## 🗂️ Repository Layout

```
neko-myanmar-standard/
├── README.md                          # Bilingual overview & developer call to adopt
├── SPECIFICATION.md                   # Formal NMS-1.0 rules (NMS-01 .. NMS-07)
├── MYANGLISH-GUIDE.md                 # Complete Phonetic (Myanglish) tables & examples
├── test.mjs                           # Automated conformance test runner
├── vectors/
│   └── conformance.json               # Portable cross-language test vectors
└── packages/
    ├── js/
    │   ├── package.json               # @neko-standard/myanmar ESM + TS package
    │   ├── index.d.ts                 # TypeScript declarations
    │   └── index.mjs                  # Zero-dependency JS implementation
    └── kotlin/
        └── NekoMyanmarStandard.kt     # Zero-dependency Android / JVM Kotlin implementation
```

- **📘 Phonetic Myanglish Complete Guide & Tables:** Read **[`MYANGLISH-GUIDE.md`](./MYANGLISH-GUIDE.md)** for full consonant, medial, vowel, tone & everyday phrase tables!

---

## 🤝 Join & Spread the Standard

- **Star & Fork on GitHub:** [`https://github.com/htetofficial/nekofolio`](https://github.com/htetofficial/nekofolio)
- **Live Playground:** [NekoFolio Web Keyboard](https://htetofficial.github.io/nekofolio/) · [Android APK](https://github.com/htetofficial/nekofolio/releases)
- **Bug Reports / Spec Feedback:** [`htethtet2025ideahub@gmail.com`](mailto:htethtet2025ideahub@gmail.com)
