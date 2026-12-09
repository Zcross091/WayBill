# WayBill — Group Trip Split-Expense Calculator

Split shared lodging, meals, and transit receipts across friends with live per-person balances and minimum settlement transfers.

WayBill is a free, no-sign-up group trip expense calculator. Log who paid what, pick exactly who participated in each shared cost, split equally or by exact amounts, and let WayBill compute the fewest direct transfers needed to settle everyone up. Works offline — your trip data stays in your browser, never on a server.

[Download the app →](https://github.com/Zcross091/WayBill/releases/latest) | [Marketing site](https://zcross091.github.io/WayBill/)

---

### Badges

![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)
![React 19](https://img.shields.io/badge/react-19-blue.svg)
![Vite](https://img.shields.io/badge/vite-8-yellow.svg)
![Tailwind CSS](https://img.shields.io/badge/tailwind-4.3-38bdf8.svg)

---

## Table of contents

- [What WayBill does](#what-waybill-does)
- [Key features](#key-features)
- [How it works](#how-it-works)
- [Screenshots / slides](#screenshots--slides)
- [Tech stack](#tech-stack)
- [Installation](#installation)
- [Usage](#usage)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [License](#license)
- [SEO / discoverability](#seo--discoverability)

---

## What WayBill does

WayBill takes the awkward math out of group travel. Whether you're splitting a hotel, a dinner, or a train ticket, you log each shared receipt once, choose who was in on it, and WayBill keeps live per-person balances. When it's time to settle up, it computes the **minimum number of direct person-to-person transfers** to bring every balance to zero — so no one chases the whole group.

- **No sign-up, no account, no card required.** Open it and start a trip.
- **Data stays on your device.** Nothing uploads to a server; works in airplane mode.
- **Export any trip as CSV** to keep a copy elsewhere.
- **Five currencies:** USD, EUR, GBP, CAD, JPY (one per trip).

See the [marketing site](site/index.html) for the full product tour.

---

## Key features

| Feature | What it means |
|---|---|
| Participant-picker splitting | Every receipt has its own participant list — solo costs never dilute the group tab. |
| Equal or exact amounts | Split evenly in one tap, or type precise shares when the bill isn't fair-and-square. |
| Live per-person balances | Every receipt updates everyone's balance instantly, accurate to the cent. |
| Fewest transfers, provably | Up to 12 people, WayBill settles with the minimum number of direct payments. |
| Mark transfers paid | Tick each transfer as money moves; balances follow reality, not intentions. |
| Copy summary / export CSV | Paste a clean settlement into the group chat, or take the whole trip to a spreadsheet. |
| No account, no cloud | Trips live in your browser. Works offline — exactly when you're on the trip. |
| Five currencies | USD, EUR, GBP, CAD, JPY — set one per trip and it just works. |

---

## How it works

1. **Create the trip.** Name it, add every traveler, pick a currency. That's the whole setup.
2. **Log receipts as they happen.** For each shared cost, tick exactly who was in on it and split equally or by exact amounts.
3. **Settle up in one go.** WayBill works out the minimum number of direct payments to bring every balance to zero — then you mark them paid as money moves.

---

## Screenshots / slides

The five asset photos below are available as a slideshow gallery on the [marketing site](/site/gallery.html) and inline here:

| Slide | Description |
|---|---|
| ![Trip overview](./site/assets/shot-overview.png) | Overview — spend, balances, and the transfer plan, all on one screen. |
| ![Travelers](./site/assets/shot-travelers.png) | Travelers — who's ahead, who's behind, live. |
| ![Receipts](./site/assets/shot-receipts.png) | Receipts — pick exactly who shared the cost. |
| ![Settle up](./site/assets/shot-settle.png) | Settle up — the fewest transfers, markable one by one. |
| ![Social preview](./site/assets/og-image.png) | Social preview image used for link previews. |

**View the full slideshow:** [site/gallery.html](./site/gallery.html)

All asset photos live in [`site/assets/`](./site/assets/).

---

## Tech stack

- **React 19** + **Vite 8** — the expense calculator SPA (builds to `dist/`, served under `/app`)
- **Tailwind CSS v4** — design tokens (slate-50 bg, slate-900 text, blue-700 primary)
- **Express** — tiny ESM server: `site/` marketing at root, SPA at `/app`
- **Three.js (CDN)** — subtle hero background on the marketing homepage
- **TypeScript** — strict types for trips, expenses, currencies, and settlement math
- **lucide-react** — icons; **motion** — animations

---

## Installation

### Native app (Windows / macOS / Android)

Download the latest installer / APK from the [GitHub Releases page](https://github.com/Zcross091/WayBill/releases/latest):

| Platform | File | Notes |
|---|---|---|
| Windows 10/11 | `WayBill_1.0.0_x64-setup.exe` or `WayBill_1.0.0_x64_en-US.msi` | Run the installer. If SmartScreen warns, choose *More info → Run anyway* (build is unsigned). |
| macOS (Intel + Apple Silicon) | `WayBill_1.0.0_universal.dmg` | Open the DMG and drag WayBill to Applications. Unsigned: right-click → *Open* the first time, or run `xattr -cr /Applications/WayBill.app`. |
| Android 7.0+ | `WayBill_1.0.0_universal.apk` | Signed release APK. Allow *Install unknown apps* for your browser/file manager, then open the APK. |

The native builds are produced automatically by the [Release workflow](.github/workflows/release.yml) on every push to `main` (and can be re-run manually from the Actions tab).

<details>
<summary>Build the native apps yourself</summary>

```bash
# Prerequisites: Rust (rustup), Node.js, and for Android: JDK 17 + Android SDK/NDK

npm run tauri:build        # Windows / macOS / Linux desktop (app + installer)
npm run tauri:build -- --target universal-apple-darwin --no-sign   # macOS universal DMG
npm run tauri:android:build -- --apk    # Android APK (unsigned in a local build)
npm run tauri:android:dev              # Run on a connected Android device
```

To sign a locally built APK the same way CI does:

```bash
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
APK=$(find src-tauri/gen/android/app/build/outputs/apk -name "*.apk" | head -n 1)
"$BT/zipalign" -p -f 4 "$APK" unsigned-aligned.apk
"$BT/apksigner" sign --ks src-tauri/waybill-release.keystore \
  --ks-pass pass:waybill-release --key-pass pass:waybill-release \
  --ks-key-alias waybill --out WayBill_1.0.0_universal.apk unsigned-aligned.apk
```

The release keystore (`src-tauri/waybill-release.keystore`) is committed on purpose so every build is signed with the same key and new APKs install over old ones. It is a self-signed sideload key, not a store key.

</details>

### Web app (no install)

```bash
# Clone the repo
git clone https://github.com/Zcross091/WayBill.git
cd WayBill

# Install dependencies
npm install

# Start the dev server (Vite on :3000)
npm run dev

# Open the app
open http://localhost:3000/app/

# Marketing homepage
open http://localhost:3000/
```

Available scripts:

| Script | Purpose |
|---|---|
| `npm run dev` | Start Vite dev server on port 3000 |
| `npm run build` | Build the SPA to `dist/` (base `/app/`) |
| `npm run build:tauri` | Build the SPA the way Tauri expects (base `/`) |
| `npm run preview` | Preview the production build |
| `npm run clean` | Remove `dist/` |
| `npm run lint` | Type-check with `tsc --noEmit` |
| `npm run tauri` | Run the Tauri CLI (dev / build / android / ios) |
| `npm run tauri:dev` | Run the desktop app in dev mode |
| `npm run tauri:build` | Build the desktop app (Windows / macOS / Linux) |
| `npm run tauri:android` | Run the Tauri CLI for Android (`dev`, `build`, `run`) |
| `npm run tauri:android:build` | Build the Android APK (`-- --apk`) |
| `npm run tauri:android:dev` | Run on a connected Android device |

Environment: copy `.env.example` to `.env` and set `GEMINI_API_KEY` / `APP_URL` if you use AI features. `.env` is gitignored — never commit real secrets.

---

## Usage

1. Open `http://localhost:3000/app/`.
2. Create a trip, add travelers, choose a currency.
3. Add receipts: description, amount, category, payer, date, and who participated.
4. Watch live per-person balances update.
5. Review the minimum-transfer settlement plan and mark transfers paid as money moves.
6. Copy the settlement summary to the group chat or export the trip as CSV.

---

## Project structure

```
WayBill/
├── site/                    # Public marketing website (plain HTML/CSS/JS)
│   ├── index.html           # Marketing homepage (SEO, JSON-LD, OG tags)
│   ├── styles.css           # Custom CSS mirroring app design tokens
│   ├── hero-three.js        # Three.js hero background (CDN)
│   ├── gallery.html         # Slideshow gallery of the 5 asset photos
│   ├── assets/              # Asset photos & screenshots (PNG)
│   │   ├── og-image.png
│   │   ├── shot-overview.png
│   │   ├── shot-travelers.png
│   │   ├── shot-receipts.png
│   │   └── shot-settle.png
│   ├── sitemap.xml
│   └── robots.txt
├── server.js                # Express server: / → site/, /app/* → SPA
├── src/                     # React SPA (expense calculator)
│   ├── App.tsx, main.tsx, index.css
│   ├── components/          # Overview, Settlement, Receipts, Travelers, etc.
│   ├── types/trip.ts        # Data model (Trip, Expense, SplitMode, ...)
│   ├── utils/settlement.ts  # Settlement math (Hamilton's Largest Remainder, min transfers)
│   ├── utils/format.ts      # Currency formatting, parsing, exchange rates
│   └── utils/settlement.test.ts
├── index.html               # SPA entry (mounted at /app)
├── vite.config.ts           # Vite + Tailwind v4 + React plugin
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
├── README.md                # this file (SEO-optimized)
├── LICENSE                  # MIT License
├── CONTRIBUTING.md          # Contribution guidelines
├── SECURITY.md              # Security policy
└── CHANGELOG.md             # Historical changes
```

---

## Contributing

Contributions are welcome! See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for how to report bugs, propose features, and submit pull requests. Please follow the existing code style and run `npm run lint` before submitting.

---

## License

WayBill is released under the [MIT License](./LICENSE). You are free to use, modify, and distribute it. Paid features may be added in the future — see the roadmap note below.

> **Roadmap note:** Paid features are planned for a later release and are not part of this version. The core trip-splitting functionality remains free and offline-first.

---

## SEO / discoverability

This repository is optimized for discovery:

- **Marketing homepage** at `site/index.html` with semantic HTML5, meta title/description, Open Graph, Twitter card, canonical URL, and JSON-LD (`Organization`, `WebApplication`, `FAQPage`).
- **Sitemap** at `site/sitemap.xml` and **robots.txt** at `site/robots.txt`.
- **README** uses descriptive headings and keywords (split expenses, group trip, settle up, lodging meals transit, minimum transfers) for GitHub and search discovery.
- **Asset photos** are exposed as a slideshow gallery at `site/gallery.html` with descriptive `alt` text on every image.

Replace `example.com` references were swapped to `https://zcross091.github.io/WayBill/` in `site/index.html`, `site/sitemap.xml`, `site/robots.txt`, and the JSON-LD before going live.

---

Built for real group travel. Stop doing trip math in a group chat — open WayBill and let the receipts handle themselves.
<!-- CodeRabbit trigger test -->

<!-- retrigger test -->
