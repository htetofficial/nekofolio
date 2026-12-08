# 🐱 NekoFolio & Neko Ecosystem

> **🌐 Language / ဘာသာစကား:** **🇲🇲 မြန်မာ + English (`README.md`)** · **[🇬🇧 Full English Version (`README.en.md`)](./README.en.md)**

**မြန်မာ + English အခမဲ့၊ အင်တာနက်မလို၊ အကောင့်ဖွင့်စရာမလိုသော စာရေး၊ ရုံးသုံး၊ စာအုပ်ဖတ်၊ မှတ်စုနှင့် မြန်မာ Keyboard App အစုံအလင်။**
*Free, open-source, offline-first bilingual Myanmar & English 10-app ecosystem for **Android Phones, Android Tablets, iPad, Windows, macOS, Linux, and the Web** — zero login, zero ads, zero telemetry.*

[![Neko Hub v1.1.0](https://img.shields.io/badge/Neko%20Hub-v1.1.0-ec4899?style=for-the-badge)](https://github.com/htetofficial/nekofolio/releases/tag/v1.1.0-hub)
[![NekoMobile v1.1.0](https://img.shields.io/badge/NekoMobile-v1.1.0-f43f5e?style=for-the-badge&logo=android&logoColor=white)](https://github.com/htetofficial/nekofolio/releases/tag/v1.1.0-neko-mobile)
[![Neko Keyboard v2.3.0](https://img.shields.io/badge/Neko%20Keyboard-v2.3.0-db2777?style=for-the-badge&logo=android&logoColor=white)](https://github.com/htetofficial/nekofolio/releases/tag/v2.3.0-neko-keyboard)
[![Neko Desktop Lite v0.3.2](https://img.shields.io/badge/Desktop%20Lite-v0.3.2-0ea5e9?style=for-the-badge)](https://github.com/htetofficial/nekofolio/releases/tag/v0.3.2-lite)
[![Full macOS v0.3.1](https://img.shields.io/badge/Full%20macOS-v0.3.1-64748b?style=for-the-badge&logo=apple)](https://github.com/htetofficial/nekofolio/releases/tag/v0.3.1)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-10b981?style=for-the-badge)](./LICENSE)

**Quick Jump:** [👋 Quick Downloads (All Devices)](#-ပထမဆုံးဝင်လာသူများအတွက်--နောက်ဆုံးရ-တိုက်ရိုက်-download-လင့်ခ်များ-start-here--latest-links) · [🧭 Beginner Install Guide](#-နည်းပညာသိပ်မသိသူများအတွက်-အလွယ်တကူ-သွင်းနည်း-simple-step-by-step-guide) · [🐾 All 10 Apps Guide](#-neko-ecosystem-ထဲမှာ-ဘာ-app-တွေရှိလဲ-whats-inside--complete-app-guide) · [🔬 Pro & Technical Deep-Dive](#-pro--technical-deep-dive-for-power-users-researchers--engineers) · [🛡️ Security & SHA-256](#-enterprise-security-trust-boundaries--sha-256-verification) · [🛠️ Developer Build & Repo Map](#-for-developers--architecture-map-local-builds--ci)

---

> [!IMPORTANT]
> **⏸️ Developer ခဏယာယီရပ်နားမှုနှင့် App Community အသိပေးချက် (Developer Status Notice)**
>
> - **🇲🇲 မြန်မာ:** Developer အနေဖြင့် **ဆောင်းပါးရေးသားမှုများနှင့် ပညာရေးပြင်ဆင်မှုများ** ကြောင့် Feature အသစ်တည်ဆောက်မှုများကို **ခဏယာယီရပ်နား** ထားပါမည် *(လက်ရှိ Website နှင့် App များအားလုံး ပုံမှန်အတိုင်း အခမဲ့ ဆက်လက်အသုံးပြုနိုင်ပါသည်)*။
> - **📧 Error များ တင်ပြရန်:** အသုံးပြုရာတွင် Error များ တွေ့ရှိပါက **[`htethtet2025ideahub@gmail.com`](mailto:htethtet2025ideahub@gmail.com)** (Email) သို့ အချိန်မရွေး လာရောက်ပြောကြားနိုင်ပါသည်။
> - **🌱 ဆက်လက်လုပ်ဆောင်နေမည်:** **App Community တည်ဆောက်ခြင်း** နှင့် **သုံးစွဲသူအသစ်များ ရှာဖွေချိတ်ဆက်ခြင်း** တို့ကိုမူ ဆက်လက်လုပ်ဆောင်နေမည် ဖြစ်ပါသည်။
>
> **🌐 English:** Active feature development is **temporarily paused** while the developer focuses on **article writing and academic/education preparation** *(all existing Web & Native apps remain live and free)*. If you spot any errors or bugs, please reach out via Email at **[`htethtet2025ideahub@gmail.com`](mailto:htethtet2025ideahub@gmail.com)**. Building our **App Community** and **user outreach** will continue actively.

---

## 🇲🇲 Open-Source Call: Neko Myanmar Standard (`NMS-1.0`) & Complete Keyboard Guide

> [!TIP]
> **Developers, App Authors & Community Builder များသို့ ဖိတ်ခေါ်စာ (Call for Developers & Community Adoption):**
>
> မြန်မာစာ Unicode 100% မှန်ကန်စေရန် **“မနြ်မာ → မြန်မာ”** Coda-Medial Auto-Fix၊ Visual (`ေ/ြ` အရင်ရိုက်) + Logical Unicode စနစ် ၂ မျိုးလုံး ပေါင်းစပ်မှု၊ `် + ် → ◌္` Stacking၊ Phonetic Myanglish (`mingalarpar → မင်္ဂလာပါ`) နှင့် ANSI/ISO/JIS/Numpad Desktop Physical Keyboard စံနှုန်းများကို **Apache-2.0 Open Source** အဖြစ် ထုတ်ဝေပေးလိုက်ပါပြီ!
>
> 👉 **မိမိ၏ Website, Mobile App, Keyboard IME များတွင် အခမဲ့ ယူသုံးရန်:**
> - **📜 Open Specification & SDKs:** **[`neko-myanmar-standard/`](./neko-myanmar-standard/README.md)** ([Specification](./neko-myanmar-standard/SPECIFICATION.md) · [**💬 Myanglish Phonetic Guide & ဇယားများ**](./neko-myanmar-standard/MYANGLISH-GUIDE.md) · [JavaScript / TypeScript SDK](./neko-myanmar-standard/packages/js/index.mjs) · [Android Kotlin SDK](./neko-myanmar-standard/packages/kotlin/NekoMyanmarStandard.kt) · [Conformance Tests](./neko-myanmar-standard/vectors/conformance.json))
> - **📘 Complete Keyboard, Emoji & Seller Mode (`v1.9.0`):** Keyboard Toolbar ထဲက **🛍️ Seller Mode**, **❓ / 📘 Guide** နှင့် **😊 Emojis (650+)** ခလုတ်များဖြင့် Online Shop 311+ Replies (`👩 ရှင့်`/`👨 ခင်ဗျာ`), `;mg` shortcuts, Invoice Calculator, Phonetic Myanglish ဇယားများ & 335k+ Offline Dictionary တို့ကို တစ်နေရာတည်း သုံးနိုင်ပါပြီ။

---

## 👋 ပထမဆုံးဝင်လာသူများအတွက် — နောက်ဆုံးရ တိုက်ရိုက် Download လင့်ခ်များ (Start Here · Latest Links)

> [!TIP]
> **နည်းပညာသိပ်မသိသူများအတွက် အလွယ်ဆုံးနည်း (Easiest Way for Beginners):**
> 1. **ဘာမှမသွင်းဘဲ တန်းသုံးချင်ရင် (No Install):** 👉 **[Neko Hub Web ဖွင့်မယ်](https://htetofficial.github.io/nekofolio/hub/)** သို့မဟုတ် **[NekoFolio Web App ဖွင့်မယ် (Myanmar No-VPN)](https://inkwell-studio-ten.vercel.app)** ကို နှိပ်လိုက်ရုံပါပဲ!
> 2. **App တွေကို အမြဲနောက်ဆုံးဗားရှင်းဖြစ်အောင် & App အသစ်ထွက်တိုင်း Noti ရချင်ရင်:** **🐱 Neko Hub** ကို အရင်ဒေါင်းသွင်းထားပါ — Hub ထဲကနေ App အားလုံးကို တစ်ချက်နှိပ် Install / Auto-Update လုပ်နိုင်ပါတယ်!

### ⚡ ကိုယ်သုံးနေတဲ့ စက်အလိုက် တိုက်ရိုက် Download လင့်ခ်များ (All Apps · Latest Versions)

| ကိုယ့်စက် (Your Device) | App အမည် (App) | ဘာအတွက်သုံးတာလဲ (What It Does) | နောက်ဆုံးဗားရှင်း Download (1-Click Link) | ဖိုင်ဆိုဒ် |
| :--- | :--- | :--- | :--- | ---: |
| **🌐 Web (မည်သည့်စက်မဆို)** | **Neko Hub Web** | App အားလုံးရှာရန် · Auto-Discovery · Update Noti | **[🌐 Open Neko Hub Web](https://htetofficial.github.io/nekofolio/hub/)** | Instant |
| **🌐 Web (မည်သည့်စက်မဆို)** | **NekoFolio Web App** | Office App ၆ ခုလုံး Browser မှာတန်းသုံး (Fancy Fonts · `.doc`/`.docx` · Offline PWA) | **[🇲🇲 Open Web App (Vercel No-VPN)](https://inkwell-studio-ten.vercel.app)** · [GitHub Mirror](https://htetofficial.github.io/nekofolio/) · [Cloudflare](https://nekofolio.pages.dev) | Instant |
| **🌐 Web (မည်သည့်စက်မဆို)** | **📚 NekoWiki** | အခမဲ့ မြန်မာ/English စွယ်စုံကျမ်း + 520 Glossary + Live Feed & Admin CMS | **[📚 Open NekoWiki Web](https://htetofficial.github.io/nekofolio/wiki/)** | Instant |
| **📱 Android ဖုန်း** | **🐱 Neko Hub** *(အရင်သွင်းရန်)* | Native Material 3 App Manager · App အသစ် Noti · Auto-Update | **[⬇️ Download `Neko-Hub_1.1.0_Android.apk`](https://github.com/htetofficial/nekofolio/releases/download/v1.1.0-hub/Neko-Hub_1.1.0_Android.apk)** | `5.28 MiB` |
| **📱 Android ဖုန်း** | **📱 NekoMobile** | ဖုန်းသီးသန့် စာရေး (Live Styles) · မှတ်စု · အဘိဓာန် · Database · စာရွက်လှန် Ebook Reader | **[⬇️ Download `NekoMobile_1.1.0_Android.apk`](https://github.com/htetofficial/nekofolio/releases/download/v1.1.0-neko-mobile/NekoMobile_1.1.0_Android.apk)** | `4.98 MiB` |
| **📱 Android ဖုန်း** | **🎀 Neko Keyboard** (`v2.3.0`) | မြန်မာ + Neko Flow Duo + ပါဠိ + Live Translate + OCR + Clipboard + **🛍️ Seller Mode** + Content Writer | **[⬇️ Download `Neko-Keyboard_2.3.0_Android.apk`](https://github.com/htetofficial/nekofolio/releases/download/v2.3.0-neko-keyboard/Neko-Keyboard_2.3.0_Android.apk)** · **[🌐 Keyboard Website](https://htetofficial.github.io/nekofolio/keyboard/)** | Release APK |
| **📲 Android Tablet** | **🪶 Neko Desktop Lite** | Tablet မျက်နှာပြင်ကျယ်အတွက် Office App ၆ ခုလုံးပါ | **[⬇️ Download Tablet APK (`v0.3.2-lite`)](https://github.com/htetofficial/nekofolio/releases/download/v0.3.2-lite/Neko-Desktop-Lite_0.3.2_Android-Tablet_arm64.apk)** | `21.88 MiB` |
| **📲 Apple iPad** | **🐱 Neko Hub** | iPad / iOS App Manager *(⚠️ `.ipa` သည် လူတိုင်းအတွက်မဟုတ် — Sideload/Pro သီးသန့်)* | **[⬇️ Download iPad `.ipa` (`v1.1.0`)](https://github.com/htetofficial/nekofolio/releases/download/v1.1.0-hub/Neko-Hub_1.1.0_iPad.ipa)** *(သာမန် User များ Safari PWA သုံးပါ)* | `2.74 MiB` |
| **📲 Apple iPad** | **🪶 Neko Desktop Lite** | iPad Office App ၆ ခုလုံး *(⚠️ `.ipa` သည် လူတိုင်းအတွက်မဟုတ် — Sideload/Pro သီးသန့်)* | **[⬇️ Download iPad `.ipa` (`v0.3.2-lite`)](https://github.com/htetofficial/nekofolio/releases/download/v0.3.2-lite/Neko-Desktop-Lite_0.3.2_iPad.ipa)** *(သာမန် User များ Safari မှ Web App သုံးပါ)* | `18.9 MB` |
| **💻 Windows PC (x64)** | **🐱 Neko Hub** | Windows အတွက် App Manager & Auto-Updater | **[⬇️ Windows `.exe`](https://github.com/htetofficial/nekofolio/releases/download/v1.1.0-hub/Neko-Hub_1.1.0_Windows_x64-setup.exe)** · **[`.msi`](https://github.com/htetofficial/nekofolio/releases/download/v1.1.0-hub/Neko-Hub_1.1.0_Windows_x64.msi)** | `2.83 MiB` |
| **💻 Windows PC (x64)** | **🪶 Neko Desktop Lite** | Windows အတွက် Office App ၆ ခုလုံးပါ (ပေါ့ပါးမြန်ဆန်) | **[⬇️ Windows `.exe`](https://github.com/htetofficial/nekofolio/releases/download/v0.3.2-lite/Neko-Desktop-Lite_0.3.2_Windows_x64-setup.exe)** · **[`.msi`](https://github.com/htetofficial/nekofolio/releases/download/v0.3.2-lite/Neko-Desktop-Lite_0.3.2_Windows_x64.msi)** | `17.69 MiB` |
| **🍎 macOS (M1/M2/M3/M4)** | **🐱 Neko Hub** | macOS အတွက် App Manager & Auto-Updater | **[⬇️ macOS `.dmg` (`v1.1.0`)](https://github.com/htetofficial/nekofolio/releases/download/v1.1.0-hub/Neko-Hub_1.1.0_macOS_aarch64.dmg)** | `5.90 MiB` |
| **🍎 macOS (M1/M2/M3/M4)** | **🪶 Neko Desktop Lite** | macOS အတွက် Office App ၆ ခုလုံးပါ (လိုမှ AI/Dict ဒေါင်း) | **[⬇️ macOS Lite `.dmg` (`v0.3.2-lite`)](https://github.com/htetofficial/nekofolio/releases/download/v0.3.2-lite/Neko-Desktop-Lite_0.3.2_macOS_aarch64.dmg)** | `20.65 MiB` |
| **🍎 macOS (M1/M2/M3/M4)** | **✨ NekoFolio Full Offline** | AI, OCR, Pandoc, Typst နှင့် Dictionary ၉.၅ သိန်း အပြည့်အစုံပါပြီး | **[⬇️ macOS Full `.dmg` (`v0.3.1`)](https://github.com/htetofficial/nekofolio/releases/download/v0.3.1/NekoFolio_0.3.1_aarch64.dmg)** | `488.62 MiB` |
| **🐧 Linux (x64)** | **🐱 Neko Hub** | Linux အတွက် App Manager & Auto-Updater | **[⬇️ `.deb` (Ubuntu/Debian)](https://github.com/htetofficial/nekofolio/releases/download/v1.1.0-hub/Neko-Hub_1.1.0_Linux_amd64.deb)** · **[`.AppImage`](https://github.com/htetofficial/nekofolio/releases/download/v1.1.0-hub/Neko-Hub_1.1.0_Linux_x86_64.AppImage)** | `3.30 MiB` |

> 🔗 **Release စာမျက်နှာအားလုံး (All Releases & SHA-256 Checksums):**
> [Neko Hub `v1.1.0`](https://github.com/htetofficial/nekofolio/releases/tag/v1.1.0-hub) · [NekoMobile `v1.1.0`](https://github.com/htetofficial/nekofolio/releases/tag/v1.1.0-neko-mobile) · [Neko Keyboard `v2.3.0`](https://github.com/htetofficial/nekofolio/releases/tag/v2.3.0-neko-keyboard) · [Neko Desktop Lite `v0.3.2-lite`](https://github.com/htetofficial/nekofolio/releases/tag/v0.3.2-lite) · [Full macOS `v0.3.1`](https://github.com/htetofficial/nekofolio/releases/tag/v0.3.1) · [Archive (All Releases)](https://github.com/htetofficial/nekofolio/releases)

### 🧪 Alpha Nightly (Experimental) — စမ်းသပ်ဗားရှင်းအသစ်များ

> [!NOTE]
> **Alpha Nightly (Experimental)** ဗားရှင်းများသည် အသစ်ဆုံး စမ်းသပ်တည်ဆောက်မှုများဖြစ်ပြီး Neko Hub ထဲတွင် **🟣 Alpha Nightly** Channel ပြောင်း၍လည်း ရယူနိုင်ပါသည်။ အရေးကြီးဖိုင်များကို Backup လုပ်ထားပါ။

| Platform | App (Alpha Nightly) | အဓိက Feature အသစ်များ | Direct Download (`Alpha Nightly`) |
| :--- | :--- | :--- | :--- |
| **🐧 Linux (x64)** | **🪶 Neko Desktop Lite Linux** (`v0.3.3-nightly`) | Office App ၆ ခုလုံး + ဖောင့် ၁၇ မျိုး Native Linux Build | **[⬇️ `.deb` (`19.16 MiB`)](https://github.com/htetofficial/nekofolio/releases/download/v0.3.3-nightly-lite/Neko-Desktop-Lite_0.3.3-nightly_Linux_amd64.deb)** · **[⬇️ `.AppImage` (`94.17 MiB`)](https://github.com/htetofficial/nekofolio/releases/download/v0.3.3-nightly-lite/Neko-Desktop-Lite_0.3.3-nightly_Linux_x86_64.AppImage)** |
| **📱 Android ဖုန်း** | **📝 Neko Note Phone** (`v1.0.0-nightly`) | Thumb-first M3 · Live Styles · Sketch Canvas · `[[Wiki-Links]]` · AES-256 Lock · Voice · Zero Internet | **[⬇️ `NekoNote_1.0.0-nightly_Android-Phone.apk` (`4.81 MiB`)](https://github.com/htetofficial/nekofolio/releases/download/v1.0.0-nightly-neko-note/NekoNote_1.0.0-nightly_Android-Phone.apk)** |
| **📲 Android Tablet** | **📝 Neko Note Tablet** (`v1.0.0-nightly`) | Tri-Pane Studio · Side-by-Side Live Editor + Split Sketch Canvas · `Ctrl+B/I/U/S` Shortcuts | **[⬇️ `NekoNote_1.0.0-nightly_Android-Tablet.apk` (`4.81 MiB`)](https://github.com/htetofficial/nekofolio/releases/download/v1.0.0-nightly-neko-note/NekoNote_1.0.0-nightly_Android-Tablet.apk)** |
| **📲 Apple iPad** | **📝 Neko Note iPad** (`v1.0.0-nightly`) | Tri-Pane Split View · Apple Pencil Pressure Sketch Pad · AES-256 Lock · Backlinks | **[⬇️ `NekoNote_1.0.0-nightly_iPad.ipa` (`1.71 MiB`)](https://github.com/htetofficial/nekofolio/releases/download/v1.0.0-nightly-neko-note/NekoNote_1.0.0-nightly_iPad.ipa)** · **[🌐 Open Nightly Studio](https://htetofficial.github.io/nekofolio/neko-note/)** |

---

## 🧭 နည်းပညာသိပ်မသိသူများအတွက် အလွယ်တကူ သွင်းနည်း (Simple Step-by-Step Guide)

### 📱 Android ဖုန်းမှာ `.apk` ဘယ်လိုသွင်းမလဲ?
1. အပေါ်က ဇယားမှာ ကိုယ်လိုချင်တဲ့ **Download APK** လင့်ခ်ကို နှိပ်ပြီး ဒေါင်းလုဒ်ဆွဲပါ။
2. ဒေါင်းလုဒ်ပြီးရင် ဖိုင်ကို နှိပ်ဖွင့်ပါ။ Android က *"Install unknown apps"* ခွင့်ပြုချက်တောင်းလျှင် **Allow (ခွင့်ပြုမယ်)** ကို ဖွင့်ပေးပြီး **Install** နှိပ်ပါ။
3. **Neko Keyboard** သွင်းပြီးပါက App ကိုဖွင့်ပြီး ခလုတ် ၂ ချက် (**Step 1: Enable** → **Step 2: Switch**) နှိပ်ရုံဖြင့် ချက်ချင်းစာရိုက်သုံးနိုင်ပါပြီ!
4. **Upgrade လုပ်မယ်ဆိုရင်:** ဗားရှင်းအဟောင်း ရှိနေပြီး Install မရဖြစ်ပါက အရင်ဗားရှင်းအဟောင်းကို Uninstall လုပ်ပြီးမှ ဗားရှင်းအသစ် `.apk` ကို Install လုပ်ပါ။

### 💻 Windows / 🍎 macOS / 📲 iPad မှာ ဘယ်လိုသွင်းမလဲ?
- **Windows:** `.exe` သို့မဟုတ် `.msi` ကို နှစ်ချက်နှိပ်ပြီး Install လုပ်ပါ *(SmartScreen ပေါ်လာလျှင် "More info" → "Run anyway" နှိပ်ပါ — self-signed open-source build ဖြစ်သောကြောင့် ဖြစ်ပါသည်)*။ WebView2 runtime မရှိသေးပါက အလိုအလျောက် ဒေါင်းလုဒ်ဆွဲပါမည်။
- **macOS:** `.dmg` ဖိုင်ကို ဖွင့်ပြီး App Icon ကို **Applications** folder ထဲ ဆွဲထည့်ပါ။
- **iPhone / iPad (သာမန် User တိုင်းအတွက် အလွယ်ဆုံးနည်း — Recommended):** Safari Browser ဖြင့် **[https://inkwell-studio-ten.vercel.app](https://inkwell-studio-ten.vercel.app)** (သို့မဟုတ် [Neko Note](https://htetofficial.github.io/nekofolio/neko-note/) / [Neko Hub Web](https://htetofficial.github.io/nekofolio/hub/)) ကို ဖွင့်ပြီး **Share (↑) → Add to Home Screen** နှိပ်ထားပါက App အစစ်လို အင်တာနက်မလိုဘဲ အမြဲတမ်း သုံးနိုင်ပါသည်။

> [!WARNING]
> **⚠️ `.ipa` ဖိုင်များသည် လူတိုင်း (သာမန်အသုံးပြုသူတိုင်း) အတွက် မဟုတ်ပါ! (iOS / iPadOS စနစ်သည် Android နှင့် မတူပါ):**
> - **Android** တွင် `.apk` ဖိုင်ကို ဒေါင်းပြီး နှိပ်ရုံဖြင့် တိုက်ရိုက် Install လုပ်နိုင်သော်လည်း **Apple iOS / iPadOS** သည် Closed System (App Store ပြင်ပမှ တိုက်ရိုက် Install ပိတ်ထားသော စနစ်) ဖြစ်သောကြောင့် `.ipa` ဖိုင်ကို နှိပ်ရုံဖြင့် **လုံးဝ Install လုပ်၍ မရပါ**။
> - `.ipa` ကို သွင်းရန် **AltStore, SideStore, Sideloadly, TrollStore သို့မဟုတ် Mac/Xcode** ကဲ့သို့ Sideloading နည်းပညာနှင့် Apple ID Signing လိုအပ်ပြီး Free Apple ID ဆိုလျှင် **၇ ရက်တစ်ခါ Refresh** လုပ်ရပါသည်။
> - ထို့ကြောင့် `.ipa` သည် Sideloading ကျွမ်းကျင်သူ / Developer များအတွက်သာဖြစ်ပြီး **သာမန် iPhone / iPad User တိုင်း Safari → Add to Home Screen (Offline PWA) ကိုသာ သုံးရန် အကြံပြုပါသည်!**

### 🚦 Release Channel ၃ မျိုး (ဘယ်ဟာရွေးရမလဲ?)
Neko Hub ထဲတွင် Channel ၃ မျိုး ခွဲထားပါသည် —
- **🟢 Alpha Stable (သာမန် User တိုင်းအတွက် အကောင်းဆုံး · Recommended):** စမ်းသပ်ပြီးသား စိတ်အချရဆုံး ဗားရှင်းများ။ နေ့စဉ်စာရေး၊ ရုံးသုံးနှင့် ဖုန်းစာရိုက်အတွက် ဒီ Channel ကိုသာ ရွေးပါ။
- **🟡 Alpha Beta (Feature အသစ် ကြိုတင်စမ်းသပ်ရန်):** Stable မထွက်ခင် Feature အသစ်လေးတွေကို သူများထက်အရင် စမ်းသုံးချင်သူများအတွက်။
- **🟣 Alpha Nightly (Developer စမ်းသပ်မှု):** နေ့စဉ်နောက်ဆုံးကုဒ် စမ်းသပ်ဗားရှင်း။ *(အရေးကြီးဖိုင်များကို Backup လုပ်ထားပါ။)*

---

## 🐾 Neko Ecosystem ထဲမှာ ဘာ App တွေရှိလဲ? (What's Inside — Complete App Guide)

### 📱 Mobile & Ecosystem Manager Apps (Native Android Kotlin & Multi-Platform Launcher)

| App | ဘာတွေလုပ်နိုင်လဲ (Burmese + English) |
| :--- | :--- |
| <img src="public/hub/app-icons/neko-hub.png" width="48" alt="Neko Hub" /><br />**🐱 Neko Hub & Launcher**<br />`v1.1.0` | **App အားလုံးကို တစ်နေရာတည်းမှ စီမံခန့်ခွဲပေးသော ဗဟို App (Material 3 Android · Windows · macOS · Linux · Web)**<br />• **Auto-Discovery:** App အသစ်တိုးလိုက်တိုင်း နှင့် Update ထွက်တိုင်း အလိုအလျောက် စာရင်းတိုးပေး (`✨ NEW APP`)။<br />• **Notification System:** Android Status Bar Push Notifications (`WorkManager` background sync) + In-App Alert Center + Web Browser Alerts။<br />• **1-Tap Install & Version Switcher:** Android `PackageManager` ဖြင့် ဗားရှင်းစစ်ပြီး APK တိုက်ရိုက်ဒေါင်းသွင်းနိုင် · Rollback လုပ်နိုင် · ရာသီအလိုက် Theme ၆ မျိုး + Android 12+ Material You။ |
| <img src="public/hub/app-icons/nekomobile.png" width="48" alt="NekoMobile" /><br />**📱 NekoMobile**<br />`v1.1.0` | **Android ဖုန်းအတွက် အစမှအဆုံး သီးသန့်တည်ဆောက်ထားသော Native Mobile-First App (Desktop ချုံ့ထားတာ မဟုတ်!)**<br />• **Live Text Styles While Typing:** Neko Keyboard စာရိုက်နေရင်း Keyboard အပေါ်တည့်တည့်မှ `B`, `I`, `U`, `S̶`, `H1–H3`, `Quote`, `Code`, Font, Alignment, Color ၈ ရောင် & Highlight ၆ ရောင် တိုက်ရိုက်သုံးနိုင်။<br />• **Desktop-Grade Dictionary:** Built-in EN↔MM + Desktop NekoFolio ၏ Official Offline Packs ၅ ခု (Ornagai 50K+, WordNet 155K+, ZH/JA/TH) 1-tap Download + ကိုယ်ပိုင် Dictionary ဖိုင် Import။<br />• **Mobile Databases & File System:** Structured Databases (Card View ↔ Table View, CSV Import/Export) + Folders + `.md/.html/.txt/.epub/.csv` Import/Export + Full Vault JSON Backup။<br />• **စာရွက်လှန် E-Book Reader:** Finger-drag Page-Flip Animation + Scroll Mode + Theme ၅ မျိုး + TOC + Bookmarks + Dictionary Lookup။<br />• **Live Neko Keyboard Bridge:** Theme Sync (၈ မျိုး) · Myanmar 6-Layout Sync · Pin Notes to Snippets · Smart Back & Settings! |
| <img src="public/hub/app-icons/neko-keyboard.jpg" width="48" alt="Neko Keyboard" /><br />**🎀 Neko Keyboard**<br />`v2.3.0` | **Android ဖုန်းအတွက် မြန်မာ + Neko Flow Duo + ပါဠိ + Live Translate + OCR + Seller Keyboard (`InputMethodService`)**<br />• **🛍️ Seller & Content Writer Modes (`v2.0–v2.3`):** Offline 311 Shop Replies (`👩 ရှင့်`/`👨 ခင်ဗျာ`), `;mg` shortcuts, Numpad Invoice Calculator, **Fancy Text (11 Styles + Fast Fancy/Normal Mix)** နှင့် Modular Modes (Student/Writer/Researcher/Dev/Monastic/Social/Office)။<br />• **🌊 Neko Flow Duo + Live Translate + ML Kit OCR:** Home-Row အဓိကထားတဲ့ မြန်မာ-EN တွဲဖက် Keyboard အသစ်, Real-time Live Translate, Camera/Photo Text Recognition (OCR), Clipboard auto-sync + Liquid Water & Forest themes။<br />• **📖 335,000+ Offline Dictionary + UTN #11:** Ornagai (`111,232`) + WordNet (`212,659`) + Tipiṭaka Pāḷi (`12,000`) + 102k Context Myanmar Prediction + Phonetic Myanglish + `650+` Emojis + `SoundPool` Audio + Voice STT/TTS။ |

### 💻 Desktop, Tablet & Web Office Suite (App ၆ ခုလုံး တစ်စုတည်းပါဝင် — Web/PWA, Neko Desktop Lite `v0.3.2-lite` & Full macOS `v0.3.1`)

| App | ဘာတွေလုပ်နိုင်လဲ (Burmese + English) |
| :--- | :--- |
| <img src="public/hub/app-icons/nekofolio.svg" width="44" alt="NekoFolio" /><br />**✍️ NekoFolio** | **Word Processor, Fancy Studio & Book Manuscript Editor** — **✨ Fancy Fonts (11+ Unicode Styles) + Live Typing Auto-Convert (`Live Fancy`, `Myanglish`, `Roman Pāḷi`, `Neko Flow Duo`) + Text Converter** · Native `.docx` & Legacy `.doc` (OLE2/RTF/ODT parser & export), `.md`, `.pdf`, `.epub`, `.tex` · Double DOCX Split Compare · 5-Language Offline Dictionaries (957,710 entries) · Zotero/APA/MLA Citations · Local AI & OCR။ |
| <img src="public/hub/app-icons/nekogrid.svg" width="44" alt="NekoGrid" /><br />**📊 NekoGrid** *(Experimental)* | **Spreadsheets & Charts (ဇယားတွက်ချက်မှုနှင့် ဂရပ်ဖ်)** — Excel ဖော်မြူလာ ၃၅+ မျိုး (`SUM`, `VLOOKUP`, `XLOOKUP`, `INDEX/MATCH`, `IFERROR`, `PMT`…) + မြန်မာဖော်မြူလာ ၇ မျိုး (`MMDATE`, `MMWORDS`, `VISS2KG`, `KG2VISS`, `MMKFORMAT`, `ZAWGYI2UNICODE`, `MMWORDCOUNT`) · Offline SVG Charts · Lossless `.xlsx` & `.csv`။ |
| <img src="public/hub/app-icons/nekoframe.svg" width="44" alt="NekoFrame" /><br />**🎞️ NekoFrame** *(Experimental)* | **Presentations & Slides (Slide တင်ဆက်မှု)** — Full Undo/Redo (`Cmd/Ctrl+Z`), Text & Box Fill Color Pickers, Slide Master, Layers Panel, Transitions, Object Animations, Grouping, Rotation, 2-Sided Symmetry Smart Snap, Split Presenter View & PowerPoint-compatible `.pptx` (SlideMaster/Layouts/Charts)။ |
| <img src="public/hub/app-icons/nekopress.svg" width="44" alt="NekoPress" /><br />**📖 NekoPress** | **Book Typesetting & Print Proof (စာအုပ်ထုတ်ဝေရေး)** — `Paged.js` CSS Paged Media Studio (6 trim sizes, 2-Page Spread, Burmese/Arabic running counters, fast proof mode for 80,000+ word novels, Print PDF & EPUB 3.3 6-point validator)။ |
| <img src="public/hub/app-icons/nekoreader.svg" width="44" alt="NekoReader" /><br />**📚 NekoReader** | **Offline E-Book & Doc Library** — `foliate-js` + Smooth Chapter Reader (`.epub`, `.pdf`, `.docx`, `.doc`, `.rtf`, `.odt`, `.cbz`, `.fb2`, `.mobi`, `.txt`, `.html`), Resume Reading Progress & Bookmarks, In-Book Search (`Find`), Read Aloud (`TTS`), EPUB Images & 1-click Quote → NekoNote။ |
| <img src="public/hub/app-icons/nekonote.svg" width="44" alt="NekoNote" /><br />**📝 NekoNote** | **Notes & Checklists (မှတ်စုနှင့် လုပ်စရာစာရင်း)** — Bilingual Notes, Interactive Checklists, Custom Folders & `#tag` Filters, Quick Markdown Toolbar & Preview, `.nekonote.json`/`.md` Import & Backup, 1-click Insert into Active Doc / New Chapter & Undo Delete။ |
| <img src="public/hub/app-icons/neko-wiki.png" width="44" alt="NekoWiki" /><br />**📚 NekoWiki** | **Offline + Live Feed Knowledge Library (`/wiki/`)** — 24+ Bilingual Articles + 520 Contemporary Terms, Knowledge Packs, Admin CMS Studio, Password/Passcode Auth, GitHub Live Feed Publisher & Cloudflare Workers + KV Live Sync။ |
| <img src="public/hub/app-icons/neko-lite.svg" width="44" alt="Neko Desktop Lite" /><br />**🪶 Neko Desktop Lite** | **Lightweight All-in-One Bundle (~18–22 MB)** — All 6 Office apps + 17 essential Myanmar/publication fonts + 6-script Multilingual Keyboard + Calculator; Dictionaries, OCR & Local AI download on demand into IndexedDB။ |

> **Edition Comparison:** **Web / PWA** (browser-based, includes Web-only Christmas Edition & Smart Delta offline packs) · **Neko Desktop Lite (`v0.3.2-lite`)** (lightweight ~18–22 MB native Tauri app for macOS/Windows/Android Tablet/iPad with modular downloads: EN-MY+WordNet ~15 MB, TH/ZH/JA ~23 MB, OCR ~22 MB, `SmolLM2-135M` ~128 MB) · **Full macOS (`v0.3.1`)** (488.62 MiB all-in-one offline Apple Silicon bundle with bundled Rust SQLite FTS5 dicts, `SmolLM2-360M`, `pandoc`, `typst`, Apple Speech).

---

## 🔬 Pro & Technical Deep-Dive (For Power Users, Researchers & Engineers)

### 1. 🚀 500-Page Manuscript Performance Engine (`NekoFolio` Core)
- **ProseMirror JSON-First Document Model (`src/editor-core/`)**: Canonical `pmJson` state eliminates per-keystroke HTML/Markdown serialization overhead; exports (`.docx`, `.epub`, `.md`, `.html`, `.pdf`) compile lazily on demand.
- **Incremental Pagination & CSS Virtualization (`src/pagination/`)**: `WeakMap`-cached block height measurements with unchanged prefix reuse (`~1.00 ms` p95 edit on macOS; `~4 ms` p95 on 640-page mixed Myanmar + English manuscripts) + automatic `content-visibility: auto; contain-intrinsic-size` virtualization above 120 blocks.
- **Non-Blocking Dexie v4 IndexedDB Persistence (`src/persistence/`)**: Incremental dirty-document writes (`saveProjectIncremental`), quota/write error detection (`SaveRecoveryBanner`), and 1-click `.nekofolio.json` emergency recovery.
- **Dedicated Off-Main-Thread Web Workers (`src/workers/`)**:
  - `dictionary.worker.ts`: O(1) exact hash maps + 2-character prefix buckets over **957,710 entries** with zero UI blocking.
  - `proofing.worker.ts`: Concurrent Myanmar 68.5K spellcheck + Harper WASM English grammar checks.
- **Built-in Core Web Vitals & Benchmark Inspector**: Zero-dependency `PerformanceObserver` measuring live `INP`, `LCP`, `CLS`, `FCP`, `TTFB`, and synthetic 500-page edit benchmarks inside the app.

### 2. 🇲🇲 Myanmar Language Engine & 5-Language Offline Dictionaries (`957,710` Entries)
- **Hybrid Segmentation Pipeline**: `Input → Canonical Unicode Normalization (NFC + \u103A\u1037 order) & Rabbit Zawgyi Detection → Browser-native ICU Intl.Segmenter("my") + 68,506-word Lexicon Maximum Matching`.
- **5-Language Offline Dictionaries with WordNet Synset Sense Disambiguation**:
  - **Ornagai EN↔MY** (`50,000+`), **Open English WordNet 2025+** (`155,000+`), **CC-CEDICT ZH↔EN** (`124,000+`), **JMdict/EDICT2 JA↔EN** (`210,000+`), and **Volubilis TH↔EN** (`400,000+`).
  - Synonyms are strictly separated by WordNet `synsetId` (`DictSenseSynonymGroup`), isolating archaic/historical senses from modern academic usage across Web Worker, macOS Rust `rusqlite` FTS5, and Paraphraser.
- **OS-Class Web/Desktop Multilingual Keyboard Engine v3 (6 Scripts · 87,094 Words)**:
  - Supports **English, Myanmar (Visual & Logical Myanmar3), Shan (`လိၵ်ႈတႆး`), Sgaw Karen (`စှီၤကညီ`), Geba Karen (`ဂေဘား`), and Mon (`ဘာသာမန်`)** backed by `ye-kyaw-thu/myWord`, Kanaung 2003, Keyman `nrc.en.mtnt` / `ait.mnw.mon`, `NoerNova/ShanNLP`, and `KanyawTech` with strict Unicode Consortium protection preventing ethnic scripts from Zawgyi misclassification.
  - 5 Form Factors (`Docked`, `Floating`, `Split`, `One-Hand Left/Right`), custom key layout editor, `Intl.Segmenter` backspace, and opt-in local personal dictionary.

### 3. 🎓 Academic Research, Book Publishing & Pro Office Suite
- **Publishing & Citations**:
  - 14-tab Word Ribbon, 28 Styles, 22 Cover Pages, 24 Table Themes, Footnotes & Endnotes, 3-Zone Headers/Footers, KaTeX Math, Track Changes Studio, 4-Column Layout, Double DOCX Rich Editor, and **20 document/export formats** (`.docx`, `.pdf`, `.epub`, `.odt`, `.rtf`, `.tex`, `.html`, `.md`, `.txt`, `.xml`…).
  - **Paged.js CSS Paged Media Studio (`NekoPress`)**: Trade `6×9`, `5.5×8.5`, `A5`, `A4`, `US Letter`, Royal trim sizes, 2-page spread, running headers/counters, Print PDF, and **Offline EPUB 3.3 6-Point XML/OPF Structural Validator**.
  - **Academic References**: **Zotero 7 Local API (`127.0.0.1:23119`)**, Crossref DOI lookup, Citation.js (`APA`, `Chicago`, `MLA`, `IEEE`, `Vancouver`, `Harvard`), and offline `.ris` / `.bib` / `.csl.json` import/export.
- **Supercharged Find & Replace Studio**: Live ProseMirror inline highlights, **Myanmar Smart Unicode Match (`မြန် Smart`)**, safe Regex + `$1` capture groups, Whole Word, In Selection Only (`✂ Selection`), Preserve Case (`AB→ab`), clickable context list, and atomic single-step `⌘Z` Undo.
- **NekoGrid & NekoFrame Pro**:
  - `NekoGrid`: 35+ Excel functions (`IFERROR`, `SUMIF`, `COUNTIF`, `AVERAGEIF`, `VLOOKUP`, `XLOOKUP`, `INDEX`, `MATCH`, `MEDIAN`, `STDEV`, `VAR`, `PMT`, `FV`, `LEFT`/`RIGHT`/`MID`/`SUBSTITUTE`, date math) + 7 Myanmar functions + offline SVG charts (Bar/Line/Area/Pie/Donut) + OOXML `.xlsx` style/width/height round-trip.
  - `NekoFrame`: Slide Master, Z-order Layers Panel, Grouping/Rotation, Transitions, Object Animations, 2-Sided Symmetry Magnetic Smart Snap HUD (`L % ⇄ R %`), Split Presenter View + lossless `.pptx` (`ppt/media/*` & `ppt/notesSlides/*`).
- **Local Offline AI, OCR & Speech**: `SmolLM2-135M` (Web `wllama`) / `SmolLM2-360M` (macOS `llama.cpp`), Tesseract v7 Myanmar+English OCR WASM, Apple Speech native dictation on macOS, plus 10-Category Settings (`<dialog closedby="any">`, bilingual `MiniSearch`, Deep Links `#setting=<key>`, Safe Mode) & Zen Writing Sanctuary.

### 4. 📱 Native Android Engineering (`Kotlin 2.0` · `AGP 8.6.1` · `Android SDK 35`)
- **Android 15 Edge-to-Edge Safe Insets (`WindowInsetsCompat`)**: Implemented across `NekoMobile`, `Neko Hub`, and `Neko Keyboard` (`systemBars() or displayCutout()` + `ime()` + `WindowCompat.getInsetsController` automatic icon contrast) — zero overlap with camera punch-holes, status bar, gesture bar, or IME keyboard.
- **NekoMobile (`com.nekofolio.mobile`, `v1.1.0`)**:
  - `RichEditorController.kt`: Real-time `Spannable` WYSIWYG formatting (`StyleSpan`, `UnderlineSpan`, `StrikethroughSpan`, `RelativeSizeSpan`, `ForegroundColorSpan`, `BackgroundColorSpan`, `QuoteSpan`, `AlignmentSpan.Standard`, `TypefaceSpan`) via `TextWatcher` + 40-step Undo/Redo + `HtmlCompat` persistence + Markdown exporter.
  - `PageTurnReaderView.kt`: Dynamic `StaticLayout` viewport pagination + custom `Canvas` interactive finger-drag paper-curl peel & cast shadow + spine-aware OPUB/OPF `.epub` parser + bookmarks & 5 eye-comfort palettes.
  - `DictionaryEngine.kt`: Background `GZIPInputStream` downloader/extractor & streaming line-scanner for all 5 official Desktop `.tsv.gz` packs (`957K+` entries) + SAF `.tsv`/`.csv`/`.json`/`.txt` custom dictionary importer.
  - `MobileVaultRepository.kt`: Local JSON vault for folders, docs, notes, structured databases (Card + Table + CSV import/export), books, settings, and full vault JSON backup/restore + `OnBackPressedDispatcher` navigation stack.
- **Neko Keyboard (`com.nekofolio.keyboard`, `v1.9.0`)**:
  - Zero `INTERNET` permission native Android `InputMethodService`; **Online Shop Seller Mode (`SellerAssistantEngine` + `neko_seller_data.json`)**; Hybrid **Phonetic Myanglish IME**; `AssetDataOpener` (`aapt2` `.gz`-safe) loading `335,891` Offline Dictionary entries (`Ornagai`, `WordNet`, `Tipiṭaka Pāḷi`); UTN #11 `MyanmarReorderEngine`; `EnglishGrammarEngine` (`481` patterns + `421` verbs); `CuteSoundEngine` (`SoundPool` WAV); `SpeechAndVoiceEngine` (STT/TTS); App-Aware Tools; `650+` searchable emojis; and strictly validated `NekoMobileBridgeReceiver` (`ACTION_NEKO_SYNC`).
  - Zero `INTERNET` permission native Android `InputMethodService`; 6 complete Myanmar layouts (Gboard default); `MyanmarReorderEngine` (`ပ+ါ+ေ+စ → ပါစေ`); 83K-word `LexicalSuggestionEngine`; offline `EnglishGrammarEngine`; and strictly validated `NekoMobileBridgeReceiver` (`ACTION_NEKO_SYNC`) live-refreshing `NekoInputMethodService` via `OnSharedPreferenceChangeListener`.
- **Neko Hub (`com.nekofolio.hub`, `v1.1.0`)**:
  - 100% Native Material Design 3 Android app (`Theme.Material3.DayNight.NoActionBar` + Android 12+ Material You Dynamic Color + 6 seasonal palettes); dual-layer live catalog (`channels.json` + GitHub Releases auto-discovery); `PackageManager` installed version lookup; `WorkManager` periodic background sync (`HubSyncWorker`); `NotificationCompat` status-bar push notifications (`neko_hub_new_apps` / `neko_hub_updates`); `FileProvider` APK installer with SHA-256 verification; and automated zero-touch CI sync (`.github/workflows/sync-hub-catalog.yml` + `scripts/sync-hub-catalog.mjs`).

### 5. ⚡ Smart Delta Resumable Offline PWA v2 & Safari/iPadOS 15–18 Audit
- **Ultra-Light Startup**: ~102 KB gzip entry JS (~94% reduction), 11.66 MB Tier 1 core editor + 17 fonts; single persistent cache (`nekofolio-smart-assets-v2`) with per-file SHA-256 resumable delta updates (~98% bandwidth saved) & ES5 HTML Boot Shield.
- **Safari / iPadOS 15–18 Compatibility**: Zero RegExp lookbehinds in core/startup, lazy `pdfjs-dist/legacy`, pure-JS gzip fallback for Safari < 16.4, `<dialog>` fallback for Safari 15.0–15.3, portaled `MenuBar`/context menus, and 25 automated Playwright WebKit audit tests (`pnpm test:webkit`).

---

## 🛡️ Enterprise Security, Trust Boundaries & SHA-256 Verification

- **7-Point Hardening**: AES-256-GCM Password Vault (PBKDF2-SHA256 `120,000` iterations, RAM-only passphrase), opt-in external clipboard (`false` by default), Sensitive Input Shield (`🔒 Private Input · Learning Paused`), strict Tauri v2 CSP, **DOMPurify** HTML sanitization + **ZIP-Bomb & Zip-Slip** path-traversal guards across `.docx`/`.xlsx`/`.pptx`/`.epub`, IndexedDB Integrity & SHA-256 Verified Backups, and zero shell-invoked subprocesses in Rust.
- **Android Isolation**: `Neko Keyboard` requests zero network permissions; `NekoMobileBridgeReceiver` allowlists theme/layout IDs and caps snippet lengths; `Neko Hub` restricts `FileProvider` strictly to `cacheDir/apks/`.

### 🔒 Latest Release SHA-256 Checksums

```text
# NekoMobile v1.1.0 (v1.1.0-neko-mobile)
d9934a6995af96f87a340c6f98a64a50278e68d75378eea4d56d7cbbc0a51e3f  NekoMobile_1.1.0_Android.apk

# Neko Hub v1.1.0 (v1.1.0-hub)
8668b15d7bfe714e23fa667979fd9646da6c2161c69a399075565ae8deea5099  Neko-Hub_1.1.0_Android.apk
6535bf3f52249043b58c0c2d6ed0902d73cda2e694305d862b3be04a98a9935b  Neko-Hub_1.1.0_iPad.ipa
011b43a56abc2da0aa099de93adf6f88c7fff4acee59d33406067b98e724ce90  Neko-Hub_1.1.0_macOS_aarch64.dmg
82efb8fabab1060654dfaee7726a2d02170e498ca718c10b0f5845c18cdfd844  Neko-Hub_1.1.0_Windows_x64-setup.exe
ba29ca514e24c803852a038e550c2905b983748f7571200dc4961ae971df7601  Neko-Hub_1.1.0_Windows_x64.msi
9b56f69beae4a1075bde1adbfd497ec2bdc2479a67aca4b0f3ad2bf9d823e21a  Neko-Hub_1.1.0_Linux_amd64.deb
72f5ccac4acd3b8757347b57c9b9f67af0b6a8f7e7915d2c70f14cc3ecc1262c  Neko-Hub_1.1.0_Linux_x86_64.AppImage

# Neko Keyboard v1.9.0 (v1.9.0-neko-keyboard)
daa8dc58ff4d68adffd66bcc7d7e97c049570d12ebfc91e39cb8c37edf656810  Neko-Keyboard_1.9.0_Android.apk

# Neko Desktop Lite Linux v0.3.3-nightly (Alpha Nightly Experimental — v0.3.3-nightly-lite)
94d3ec3f375ed9cd62bf26d1f174f51b95188dec3d562dbfebd612f13e6bb7ea  Neko-Desktop-Lite_0.3.3-nightly_Linux_amd64.deb
873c691fd49aadfe29cf333cf1a229beffe2934d2fd7598c48abfa8ac0123cbf  Neko-Desktop-Lite_0.3.3-nightly_Linux_x86_64.AppImage

# Neko Note v1.0.0-nightly (Alpha Nightly Experimental — v1.0.0-nightly-neko-note)
9137a6346ad10f110c73564e4c64a416429097582fdeb8c14452b5cebb45b40a  NekoNote_1.0.0-nightly_Android-Phone.apk
527dd370d8ec4b589cc6f81fe86cae096190d2b1273d13710819c11aea2ce22b  NekoNote_1.0.0-nightly_Android-Tablet.apk
00026fff40c63518775dc8a993ccb040088967e2ce15c17677568ce44ff6bf51  NekoNote_1.0.0-nightly_iPad.ipa
```

```bash
# Verify any downloaded installer locally (macOS / Linux):
shasum -a 256 NekoMobile_1.1.0_Android.apk
```

---

## 📸 🍎 macOS Desktop App Screenshots (`NekoFolio Suite`)

> **Note / မှတ်ချက်:** All 12 screenshots below are captured directly from the **native macOS Desktop App** — *not* the Web App.

<p align="center">
  <img src="public/screenshots/01-macos-dashboard-cozy.jpg" alt="NekoFolio macOS Desktop Start Screen Dashboard (Matcha Milk)" width="100%" />
  <br />
  <em>🍎 macOS Desktop App — Start Screen Dashboard (Matcha Milk Theme · 20 Swatches · Quick Formats · 5 SQLite Dicts 304.8 MB)</em>
</p>

| 🍎 macOS App — Clean Minimal UI Dashboard | 🍎 macOS App — Myanmar Writing Desk + Live Neko |
| :---: | :---: |
| ![macOS Clean Minimal UI Dashboard](public/screenshots/02-macos-dashboard-clean-ui.jpg) | ![macOS Myanmar Writing Desk](public/screenshots/03-macos-myanmar-writing-desk.jpg) |

| 🍎 macOS App — Clean Minimal Editor Canvas | 🍎 macOS App — 5-Language Dictionary (Sense-Disambiguated Synonyms) |
| :---: | :---: |
| ![macOS Clean Minimal Editor](public/screenshots/04-macos-clean-editor.jpg) | ![macOS Offline Dictionary By Word Sense](public/screenshots/05-macos-dictionary-sense-disambiguation.jpg) |

| 🍎 macOS App — Floating Quick-Format & Lookup Bar | 🍎 macOS App — Two-Column Word-Grade Context Menu |
| :---: | :---: |
| ![macOS Floating Selection Toolbar](public/screenshots/06-macos-selection-toolbar.jpg) | ![macOS Rich Context Menu](public/screenshots/07-macos-context-menu.jpg) |

| 🍎 macOS App — 500-Page Performance Benchmarks (`1.00 ms` p95 Edit!) | 🍎 macOS App — Bilingual Welcome Tutorial & Finder Integration |
| :---: | :---: |
| ![macOS 500-Page Benchmarks](public/screenshots/08-macos-performance-benchmarks.jpg) | ![macOS Welcome Tutorial](public/screenshots/09-macos-welcome-tutorial.jpg) |

| 🍎 macOS App — Cozy Desk with Floating Studio Bar | 🍎 macOS App — Built-in Interactive Guide & Comparisons |
| :---: | :---: |
| ![macOS Cozy Desk & Floating Dock](public/screenshots/10-macos-cozy-dock-desk.jpg) | ![macOS Interactive App Guide](public/screenshots/11-macos-app-guide-showcase.jpg) |

<p align="center">
  <img src="public/screenshots/12-macos-support-donate-share.jpg" alt="NekoFolio macOS Support, Donate & Share Panel" width="580" />
  <br />
  <em>🍎 macOS Desktop App — Transparent Support, Voluntary Donation &amp; 1-Click Share Panel</em>
</p>

---

## 🛠️ For Developers — Architecture Map, Local Builds & CI

### 📂 Repository Map
| Path | Runtime / Stack | Purpose |
| :--- | :--- | :--- |
| `src/` | React 18 · TypeScript · ProseMirror/Tiptap · Dexie v4 | Shared 6-app frontend (`NekoFolio` + `FancyConvertStudio` + `legacyDocParser`, `NekoGrid`, `NekoFrame`, `NekoPress`, `NekoReader`, `NekoNote`) + Web Workers |
| `public/hub/` | Vanilla ES Modules · Modern CSS (`light-dark()`) | Live **Neko Hub Web** (`channels.json`, auto-discovery, notification center, seasonal themes) |
| `public/wiki/` | Offline PWA + Cloudflare Workers KV Sync | Live **NekoWiki** Bilingual Knowledge Library, 520 Glossary & Admin CMS Studio |
| `public/connect/` | Vanilla ES Modules · WebRTC P2P · QR Pairing | **Neko Connect** Continuity & LAN Transfer Portal |
| `public/offline-data/` | `.tsv.gz` (957,710 entries) | Official 5-language offline dictionaries shared across Web, Desktop Lite & NekoMobile |
| `android-neko-mobile/` | Kotlin 2.0 · AGP 8.6.1 · Android SDK 35 | **NekoMobile** native smartphone app (`com.nekofolio.mobile`) |
| `android-neko-hub/` | Kotlin 2.0 · Material 3 · WorkManager · SDK 35 | **Neko Hub** native Material 3 Android app (`com.nekofolio.hub`) |
| `android-neko-keyboard/` | Kotlin 2.0 · `InputMethodService` · SDK 35 | **Neko Keyboard** Myanmar+English IME (`com.nekofolio.keyboard`) |
| `src-tauri/` | Rust · Tauri v2 · `rusqlite` FTS5 | Full offline macOS Desktop edition (`NekoFolio`) |
| `src-tauri-lite/` | Rust · Tauri v2 | Cross-platform **Neko Desktop Lite** (macOS, Windows, Android Tablet, iPad) |
| `src-tauri-hub/` | Rust · Tauri v2 · `sha2` · `reqwest` | **Neko Hub** Desktop Launcher (Windows, macOS, Linux) |
| `scripts/sync-hub-catalog.mjs` | Node.js 22 ESM | Zero-touch GitHub Releases → `public/hub/channels.json` auto-registration script |

### ⚙️ CI/CD Workflows (`.github/workflows/`)
- `build-neko-mobile-android.yml` (`v*-neko-mobile`) — Builds, zipaligns, signs & publishes `NekoMobile` APK + `SHA256SUMS.txt`
- `build-neko-hub.yml` (`v*-hub`) — Builds Native Material 3 Android APK + macOS `.dmg` + Windows `.exe`/`.msi` + Linux `.deb`/`.AppImage`
- `build-neko-keyboard-android.yml` (`v*-neko-keyboard`) — Builds, signs & publishes `Neko Keyboard` APK
- `build-neko-lite.yml` (`v*-lite`) — Builds 4-platform `Neko Desktop Lite` installers
- `build-neko-wiki.yml` (`v*-neko-wiki*`) & `deploy-nekowiki-worker.yml` — Builds NekoWiki cross-platform bundles & deploys Cloudflare Workers KV backend
- `build-neko-connect.yml` — Builds 6-OS **Neko Connect** binaries
- `sync-hub-catalog.yml` (`release: [published, edited]`) — Automatically updates `public/hub/channels.json` whenever any new app or version ships
- `deploy-pages.yml` (`push: main`) — Builds & deploys GitHub Pages + runs live Chromium verification

### 💻 Local Build & Test Commands
```bash
# 1. Web / PWA Studio & WebKit Audit Tests
pnpm install
pnpm dev              # Local Vite dev server
pnpm build            # Production Web PWA (`tsc && vite build` + Smart Delta manifest)
pnpm build:lite       # Neko Desktop Lite frontend bundle
pnpm preview          # Preview production dist/ with Service Worker v2
pnpm test:webkit      # 25 automated Playwright Safari/WebKit audit tests

# 2. Neko Hub Catalog Auto-Sync
node scripts/sync-hub-catalog.mjs

# 3. Native Android Kotlin Apps (JDK 17 + Gradle 8.9 + Android SDK 35)
cd android-neko-mobile   && gradle assembleRelease   # com.nekofolio.mobile
cd android-neko-hub      && gradle assembleRelease   # com.nekofolio.hub
cd android-neko-keyboard && gradle assembleRelease   # com.nekofolio.keyboard

# 4. Desktop Tauri v2 Builds (Rust + Tauri CLI)
cd src-tauri     && cargo check                      # Verify Full Desktop Rust backend
cd src-tauri-hub && ../node_modules/.bin/tauri build # Build Neko Hub Desktop
pnpm tauri build --bundles dmg,app                   # Full macOS NekoFolio .dmg (see src-tauri/resources/README.md)
```

---

## 📚 Project Documentation (စာရွက်စာတမ်းအပြည့်အစုံ)

| Document | Purpose |
| --- | --- |
| **[README.en.md](./README.en.md)** | Full English README (Beginner Quick Downloads + All 10 Apps Guide + Pro/Technical Deep-Dive) |
| **[CHANGELOG.md](./CHANGELOG.md)** | Detailed release notes across all editions (`NekoFolio Web Upgrades`, `Neko Keyboard v2.3.0`, `NekoWiki`, `NekoMobile v1.1.0`, `Neko Hub v1.1.0`, `Lite v0.3.2-lite`, `v0.3.1`…) |
| **[ARCHITECTURE.md](./ARCHITECTURE.md)** | System diagrams & module design for Web/PWA, Rust Tauri Desktop, Native Kotlin Android Suite & Auto-Discovery Hub |
| **[ROADMAP.md](./ROADMAP.md)** | Shipped milestones & future roadmap (English + မြန်မာ, including decentralized P2P/IPFS vision) |
| **[PRIVACY.md](./PRIVACY.md)** | 100% Local-First Privacy Policy & transparent table of optional network endpoints |
| **[SECURITY.md](./SECURITY.md)** | Supported versions, security architecture boundaries & private vulnerability reporting |
| **[PARTNERSHIP.md](./PARTNERSHIP.md)** | Project Introduction & Partnership Invitation (Short & Long versions · [Live Partnership Website](https://htetofficial.github.io/nekofolio/partnership/)) |
| **[CONTRIBUTING.md](./CONTRIBUTING.md)** | Developer setup (Web, Rust, Android Kotlin), coding guidelines, Myanmar NLP rules & PR checklist |
| **[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)** | Complete open-source license audit & attributions for fonts, dictionaries, binaries & models |
| **[LICENSE](./LICENSE)** | Apache License 2.0 |

---

## 💝 Support, Donate & Share NekoFolio (အလှူခံနှင့် မျှဝေပေးရန်)

NekoFolio & the Neko Ecosystem are built independently in Myanmar by **Htet (She/Her)** and stay **100% Free, Ad-Free, Zero Subscription, and Zero Login**.

- **Why voluntary support helps (လိုအပ်ချက်များ):**
  - 🌐 **Web Hosting & Bandwidth** for Myanmar No-VPN access and offline dictionary/AI/OCR/font delivery
  - 🍎 **Apple Developer Account (\$99/year), Google Play Console & Windows Code Signing** for official signed/notarized installers
  - 💻 **Cross-Device Testing Hardware** (macOS, Windows, Linux, Android phones & tablets)
  - 📚 **Myanmar NLP, Dictionaries & Book Publishing Templates**
- **How to donate (Email မှ လှမ်းမေးမြန်းရန်):** Email **[`htethtet2025ideahub@gmail.com`](mailto:htethtet2025ideahub@gmail.com?subject=Support%20%2F%20Donate%20to%20NekoFolio)** for KBZPay / WavePay / Bank / International transfer details.
- **Can't donate? Share & Spread the Word! (မျှဝေပေးခြင်းဖြင့် ကူညီနိုင်ပါသည် 📣):** Share Neko Hub or NekoMobile on Facebook, Telegram, Messenger, or with students, writers & book clubs — and ⭐ star this repository on GitHub!
