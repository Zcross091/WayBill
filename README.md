# WayBill

**Offline-first group trip split-expense calculator for Windows, macOS, and the web.**

[![License: MIT](https://img.shields.io/badge/License-MIT-16a34a.svg)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-1d4ed8.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6.svg)](https://www.typescriptlang.org/)
[![Vite 8](https://img.shields.io/badge/Vite-8-646cff.svg)](https://vite.dev/)
[![Tauri v2 Desktop](https://img.shields.io/badge/Desktop-Windows%20%7C%20macOS-16a34a.svg)](https://v2.tauri.app/distribute/distribution/)
[![GitHub Stars](https://img.shields.io/github/stars/Zcross091/WayBill?style=social)](https://github.com/Zcross091/WayBill/stargazers)
[![GitHub Forks](https://img.shields.io/github/forks/Zcross091/WayBill?style=social)](https://github.com/Zcross091/WayBill/network/members)
[![GitHub Views](https://ghcounter.readthedocs.io/badge/?style=flat)](https://github.com/Zcross091/WayBill)
[![GitHub Downloads](https://img.shields.io/github/downloads/Zcross091/WayBill/total?style=flat)](https://github.com/Zcross091/WayBill/releases)

WayBill tracks shared lodging, meals, transit, and activity receipts across friends, maintains live per-person balances in exact smallest-unit integer arithmetic, and computes the minimum number of direct transfers required to settle every balance to zero.

**Zero backend server. Zero accounts. Zero cloud sync. Your trip ledger stays on your desktop machine and works completely offline.**

[Download Desktop App (Windows & macOS)](https://github.com/Zcross091/WayBill/releases/latest) · [Live Website](https://zcross091.github.io/WayBill/) · [Changelog](./CHANGELOG.md)

---

## Table of Contents

- [Key Capabilities](#key-capabilities)
- [Offline-First Architecture & Privacy](#offline-first-architecture--privacy)
- [Accounting & Settlement Guarantees](#accounting--settlement-guarantees)
- [Screenshots](#screenshots)
- [Desktop Downloads](#desktop-downloads)
- [Local Development](#local-development)
- [Building the Desktop Apps](#building-the-desktop-apps)
- [Testing & Quality Checks](#testing--quality-checks)
- [Optional Client-Side Trip Map](#optional-client-side-trip-map)
- [Technology Stack](#technology-stack)
- [Security, Contributing & License](#security-contributing--license)

---

## Key Capabilities

| Capability | Description |
|---|---|
| **Participant-Level Splitting** | Choose exactly who participated in each receipt so solo or subgroup costs never dilute the rest of the trip. |
| **Equal & Exact Splits** | Split evenly in one tap or enter exact per-person shares with live sum validation. |
| **Smallest-Unit Integer Math** | All calculations run in integer minor units (cents / whole yen) so rounding never leaves a cent unaccounted for. |
| **9 Currencies & Cross-Border FX** | Log receipts in **USD, EUR, GBP, JPY, CAD, CHF, AUD, MXN, or INR**, automatically converted into one base settlement currency with customizable trip exchange rates and per-receipt FX overrides. |
| **Minimum-Transfer Settlement** | Computes the fewest direct person-to-person payments needed to settle every balance to zero (provably optimal up to 12 travelers; exact zero-sum greedy solver for larger groups). |
| **Post-Settlement Edit Guard** | Editing or deleting a receipt after transfers have been marked paid prompts whether to adjust live balances (generating refund transfers automatically if someone overpaid) or reset recorded payments. |
| **Offline-Resilient Trip Map** | Dedicated **Map** tab plots tagged receipt venues with category/traveler filters via client-side Google Maps when online, and degrades seamlessly into a cached venue ledger when offline. |
| **Receipt Photos & CSV Export** | Attach compressed receipt photos locally, inspect them in a lightbox, copy a plain-text settlement summary, or export the full trip ledger to CSV. |

---

## Offline-First Architecture & Privacy

WayBill is engineered as a **100% static client-side application** packaged natively as **desktop apps for Windows and macOS** via Tauri v2 and deployable as a static web app:

- **No backend server required:** Running WayBill on a desktop OS or in a browser requires no API server, database, or background daemon.
- **No accounts or telemetry:** Trip records, exchange rates, receipt photos, and cached venue labels persist strictly in device-local storage with automatic schema migration across versions.
- **Airplane-mode ready:** Creating trips, logging multi-currency receipts, calculating minimum transfers, recording payments, and exporting CSVs operate identically without an internet connection.

> **Supported platforms:** Windows 10/11 (x64) and macOS (Apple Silicon + Intel) desktop builds, plus the static web app. Android support was removed in favor of desktop-only distribution.

---

## Accounting & Settlement Guarantees

Financial correctness is treated as a first-class invariant and verified by automated unit tests:

1. **Zero Floating-Point Money:** Every amount is parsed and stored as an integer count of the currency's smallest unit (`decimals = 2` for USD/EUR/GBP/CAD/CHF/AUD/MXN/INR; `decimals = 0` for JPY).
2. **Deterministic Remainder Allocation:** Indivisible splits (e.g., `$10.00` or `¥1,000` split 3 ways) use largest-remainder allocation with deterministic **non-payer-first** tie-breaking so shares always sum strictly to the receipt total.
3. **Zero-Sum Settlement Graph:** Net balances across all travelers always sum to exactly `0`. The settlement engine pairs exact canceling balances first, partitions disjoint zero-sum subgroups via subset-sum dynamic programming (up to 12 travelers) to guarantee the minimum possible transfer count, and falls back cleanly to a largest-debtor/largest-creditor matcher for larger groups.

---

## Screenshots

| Overview | Receipts Ledger |
|---|---|
| ![WayBill trip overview](./site/assets/shot-overview.png) | ![WayBill receipts ledger](./site/assets/shot-receipts.png) |
| **Travelers & Live Balances** | **Minimum-Transfer Settlement** |
| ![WayBill travelers balances](./site/assets/shot-travelers.png) | ![WayBill settlement transfers](./site/assets/shot-settle.png) |

### Animated Walkthrough

Create a trip, log receipts, and settle up in 22 seconds:

<p align="center">
  <img src="./assets/waybill-walkthrough.gif" alt="WayBill animated walkthrough: create a trip, log receipts, and settle up with the fewest transfers" width="720">
</p>

---

## Desktop Downloads

Pre-built desktop installers are published automatically on every release via GitHub Actions:

| Artifact | Target | Installation Notes |
|---|---|---|
| `WayBill_*_x64-setup.exe` / `WayBill_*_x64_en-US.msi` | Windows 10/11 (x64) | NSIS installer or MSI package. If SmartScreen appears, choose *More info → Run anyway* (the installer is unsigned). |
| `WayBill_*_universal.dmg` | macOS (Apple Silicon + Intel) | Right-click the app → *Open*, or run `xattr -cr /Applications/WayBill.app` once if Gatekeeper warns about an unidentified developer (the bundle is unsigned). |

Download the latest release from the [GitHub Releases](https://github.com/Zcross091/WayBill/releases/latest) page.

### Download Statistics

- **Total downloads:** {{TOTAL_DOWNLOADS}} *(tracked via GitHub release downloads API)*
- **Recent activity:** Visitors tracked via [GitHub insights](https://github.com/Zcross091/WayBill/insights/pulse)

---

## Local Development

### Prerequisites

- **Node.js** 20+ (22 LTS recommended)
- **npm** 10+

### Quick Start (Web Preview)

```bash
git clone https://github.com/Zcross091/WayBill.git
cd WayBill
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. No backend server or environment variables are required to run WayBill offline.

### Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server on `http://localhost:3000` |
| `npm run build` | Build the static production web bundle to `dist/` (base `/app/`) |
| `npm run build:tauri` | Build the static production bundle for the desktop WebView (base `/`) |
| `npm run preview` | Preview the built production bundle locally |
| `npm run lint` | Run strict TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Run all Node unit tests for settlement math, FX rounding, and map caching |
| `npm run clean` | Remove the `dist/` build directory |
| `npm run tauri:dev` | Run WayBill live in a desktop (Windows/macOS) window |
| `npm run tauri:build` | Build desktop release bundles for the current host OS |

---

## Building the Desktop Apps

WayBill uses [Tauri v2](https://v2.tauri.app/) for **desktop** native packaging — Windows (NSIS installer + MSI) and macOS (universal DMG).

### Prerequisites

- [Rust toolchain (`rustup`)](https://rustup.rs/)
- **Windows:** Visual Studio Build Tools with the C++ workload, plus the Microsoft WebView2 runtime
- **macOS:** Xcode Command Line Tools

### Build Commands

```bash
# Run WayBill live in a desktop window on your host OS
npm run tauri:dev

# Build release bundles for the current host OS (NSIS/MSI on Windows, DMG on macOS)
npm run tauri:build

# Cross-build a universal macOS (Apple Silicon + Intel) DMG explicitly
npm run tauri:build -- --target universal-apple-darwin --no-sign
```

### Release Builds in GitHub Actions

Windows and macOS desktop installers are produced automatically by the Release workflow on every push to `main` (and manually via *workflow_dispatch*). The workflow:

- Builds and uploads the Windows **NSIS + MSI** packages (`build-windows` job on `windows-latest`).
- Builds and uploads the universal macOS **DMG** (`build-macos` job on `macos-latest`).
- Builds the static website archive and attaches `waybill-site.zip` to the same release.

> **Note:** Builds are unsigned by default. On Windows, SmartScreen may prompt you to *Run anyway*; on macOS, right-click the app → *Open* (or `xattr -cr /Applications/WayBill.app`) to bypass the first-launch Gatekeeper warning.

---

## Testing & Quality Checks

Run the automated test suite and TypeScript verification before opening a pull request:

```bash
npm test
npm run lint
npm run build
```

Test suites cover:
- Smallest-unit integer rounding across 2-decimal and 0-decimal currencies (`USD`, `EUR`, `GBP`, `JPY`, `CAD`, `CHF`, `AUX`, `MXN`, `INR`)
- Multi-currency conversion and per-receipt FX overrides without penny drift
- Post-settlement expense edits, deletions, and automatic refund adjustments
- Globally optimal minimum-transfer settlement and randomized multi-currency stress tests
- Map venue filtering, spend aggregation, and 30-day coordinate cache TTL enforcement

---

## Optional Client-Side Trip Map

The **Map** tab integrates **Google Maps Platform** strictly client-side via `@vis.gl/react-google-maps` (Maps JavaScript API + Places API (New)).

- **Zero server required:** Map tiles and Places lookups run directly from the desktop app or browser when online.
- **Graceful offline fallback:** Without an internet connection (or without `VITE_GOOGLE_MAPS_API_KEY` configured), the Map tab automatically switches to a local **Cached Trip Venues** ledger so receipts and venue labels remain fully accessible offline.
- **Configuration:** Copy `.env.example` to `.env` and set `VITE_GOOGLE_MAPS_API_KEY`. Always restrict browser keys to your allowed origins and only the **Maps JavaScript API** and **Places API (New)**.

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4
- **Mapping (Optional Client-Side):** `@vis.gl/react-google-maps` (Maps JavaScript API, `AdvancedMarker`, Places API (New))
- **Desktop Packaging:** Tauri v2 (Windows NSIS + MSI, macOS universal DMG)
- **Icons & Motion:** `lucide-react`, `motion`
- **Testing:** Node built-in test runner (`node:test`) via `tsx`

---

## Security, Contributing & License

- **Security:** See [`SECURITY.md`](./SECURITY.md) for responsible disclosure guidelines. Never commit `.env` files or API keys.
- **Contributing:** See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for development workflow and pull request guidelines.
- **License:** Distributed under the [MIT License](./LICENSE).

---

<!--
📊 **Metrics Dashboard**

| Metric | Value | Trend |
|---|---|---|
| 🌐 Total Visits | {{TOTAL_VISITS}} | ↗️ Growing |
| ⬇️ Total Downloads | {{TOTAL_DOWNLOADS}} | ↗️ Growing |
| ⭐️ GitHub Stars | {{GITHUB_STARS}} | → Stable |
-->

<!--
## SEO Improvements

This project includes the following SEO best practices:

- **Meta tags:** Open Graph and Twitter Card tags are configured in `site/index.html`
- **Schema.org JSON-LD:** Structured data for `WebApplication` and `FAQPage` is included in `site/index.html`
- **Sitemap:** `site/sitemap.xml` covers the main site and gallery page
- **Robots.txt:** `site/robots.txt` controls crawler access
- **Canonical URL:** Set to `https://zcross091.github.io/WayBill/` in the head section
- **Priority keywords:** group trip splitter, expense splitter, travel budget, settlement calculator, offline expense tracker
-->