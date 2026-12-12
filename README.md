<p align="center">
  <img src="media/banner.svg" alt="CollineOS — colline" width="100%" />
</p>

<p align="center">
  <a href="https://vfansss.github.io/colline/"><img src="https://img.shields.io/badge/%E2%96%B6%20Play-in%20your%20browser-2EA838?style=for-the-badge" alt="Play in your browser" /></a>
  <a href="https://paypal.me/VFansss"><img src="https://img.shields.io/badge/Sponsor-PayPal-0070BA?style=for-the-badge&logo=paypal&logoColor=white" alt="Sponsor via PayPal" /></a>
</p>

<p align="center">
  <a href="https://github.com/VFansss/colline/actions/workflows/ci.yml"><img src="https://github.com/VFansss/colline/actions/workflows/ci.yml/badge.svg?branch=master" alt="CI" /></a>
  <a href="https://github.com/VFansss/colline/actions/workflows/deploy-pages.yml"><img src="https://github.com/VFansss/colline/actions/workflows/deploy-pages.yml/badge.svg?branch=master" alt="Deploy Pages" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/VFansss/colline?color=3890D8" alt="License: AGPL-3.0" /></a>
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white" alt="Svelte 5" />
  <img src="https://img.shields.io/badge/HTML5-Canvas%202D-008080" alt="HTML5 Canvas 2D" />
  <img src="https://img.shields.io/badge/proprietary%20assets-0%20bytes-2EA838" alt="Zero proprietary assets" />
  <img src="https://img.shields.io/badge/i18n-IT%20%7C%20EN-0A246A" alt="Languages: IT | EN" />
</p>

| Solitaire & CollineOS Start Menu | Minesweeper & Flower Field Side-by-Side |
| :-: | :-: |
| <a href="media/screenshots/screenshot-1.png"><img src="media/screenshots/screenshot-1.png" width="420" alt="Solitaire open alongside the vertical CollineOS Start menu and taskbar" /></a> | <a href="media/screenshots/screenshot-2.png"><img src="media/screenshots/screenshot-2.png" width="420" alt="Minesweeper and Flower Field running side-by-side sharing one core engine and window shell" /></a> |
| FreeCell (Game #1) | Hearts 4-Player Table |
| <a href="media/screenshots/screenshot-3.png"><img src="media/screenshots/screenshot-3.png" width="420" alt="FreeCell mid-game showing procedural 71x96 cards and pixel-art King box" /></a> | <a href="media/screenshots/screenshot-4.png"><img src="media/screenshots/screenshot-4.png" width="420" alt="Hearts 4-player table mid-trick with centered card pinwheel and status bar" /></a> |
| Deck Builder (PNG Custom Decks) | Display Properties (Large Cards & Power Sun) |
| <a href="media/screenshots/screenshot-5.png"><img src="media/screenshots/screenshot-5.png" width="420" alt="CollineOS Deck Builder customizing King of Hearts and card backs with live 1:1 preview" /></a> | <a href="media/screenshots/screenshot-6.png"><img src="media/screenshots/screenshot-6.png" width="420" alt="CollineOS Display Properties window with live CRT preview, Large cards mode, and Power Sun badge" /></a> |

<p align="center"><sub>Screenshots of <b>colline</b> running in the browser with 100% original built-in procedural HTML5 Canvas 2D graphics. Click any image to view full size.</sub></p>

**colline** (**CollineOS**) is an open-source, asset-free, clean-room **TypeScript + Svelte 5 + HTML5 Canvas 2D** web desktop environment featuring six classic board and card games, styled with a classic 2000s desktop aesthetic and licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0-only)**.

| Field | Value |
| :--- | :--- |
| **Version** | `1.0.0` |
| **License** | `AGPL-3.0-only` |
| **Repository** | <https://github.com/VFansss/colline> |
| **Live Web App** | <https://vfansss.github.io/colline/> |
| **Support / Sponsor** | [VFansss' PayPal](https://paypal.me/VFansss) — Optional donation for CollineOS open-source development |
| **Languages** | `Italiano` / `English` (live hot-switch, zero CDN) |
| **Build Targets** | `dist/web-site/` (static web) & `dist/web-standalone/index.html` (offline single-file) |

> [!IMPORTANT]
> **Legal & Originality Notice**: This repository contains **zero proprietary assets, binaries, bitmaps, icons, fonts, or audio files**. Every game runs out of the box using 100% original procedural Canvas 2D sprites, card artwork, and WebAudio synthesis written from scratch from black-box behavioral and visual specifications (`docs/SPEC_*.md`).
>
> An optional **Bring Your Own Resource (BYOR)** loader lets you load or drop either a CollineOS PNG deck poster or your own local `cards.dll` onto Solitaire, FreeCell, Hearts, or Spider to render custom card decks strictly in browser memory (`Canvas` / `ArrayBuffer` / `DataView`) with zero server upload.
>
> **colline** is an unofficial, independent open-source preservation and hobby project and is not affiliated with, sponsored by, or endorsed by any third-party software vendor or rights holder.

---

## Table of Contents

- [Included Games](#included-games)
- [CollineOS Desktop & Features](#collineos-desktop--features)
- [How to Play](#how-to-play)
- [BYOR (Bring Your Own Resource) — Deck Builder & Loader](#byor-bring-your-own-resource--deck-builder--loader)
  - [Creating a Custom Deck (Deck Builder Tutorial)](#creating-a-custom-deck-deck-builder-tutorial)
  - [Loading a Custom Deck (Deck Loader Tutorial — PNG & cards.dll)](#loading-a-custom-deck-deck-loader-tutorial--png--cardsdll)
- [Saved Settings & Persistence](#saved-settings--persistence)
- [Architecture & Project Goals](#architecture--project-goals)
- [Building & Development](#building--development)
- [Controls & Shortcuts](#controls--shortcuts)
  - [Desktop Keyboard & Mouse](#desktop-keyboard--mouse)
  - [Mobile & Touch Ergonomics](#mobile--touch-ergonomics)
- [Support / Sponsor](#support--sponsor)
- [Third-Party Libraries & Acknowledgements](#third-party-libraries--acknowledgements)
- [Documentation](#documentation)

---

## Included Games

All six titles are built in, immediately playable offline or online, and localized in both English and Italian:

| Game | Italian Title | Gameplay & Features | Spec |
| :--- | :--- | :--- | :--- |
| **Solitaire** | *Solitario* | Draw 1 or Draw 3, Standard / Vegas / Cumulative Vegas / None scoring, timed bonus & decay, 12 selectable procedural card backs, single-level Undo, outline dragging option, and bouncing win cascade. | [`docs/SPEC_SOLITARIO.md`](docs/SPEC_SOLITARIO.md) |
| **Minesweeper** | *Campo minato* | Beginner (`9×9`, 10), Intermediate (`16×16`, 40), Expert (`30×16`, 99), and Custom (`9–24 × 9–30`, up to `(rows - 1) × (cols - 1)` mines), first-click safety, BFS flood-fill, chording, optional `?` marks, monochrome mode, and persistent Best Times. | [`docs/SPEC_CAMPO_MINATO.md`](docs/SPEC_CAMPO_MINATO.md) |
| **Flower Field** | *Prato fiorito* | Variant sharing 100% of Minesweeper's core logic, renderer, and window shell with a parameterized flower theme (`11×11` 8-petal flower rosette glyphs), dedicated *Custom Field* labels, and isolated `flowerfield` records. | [`docs/SPEC_PRATO_FIORITO.md`](docs/SPEC_PRATO_FIORITO.md) |
| **FreeCell** | *FreeCell* | Numbered deals `1–1,000,000` via deterministic 32-bit LCG PRNG, 4 FreeCells + 4 HomeCells + 8 cascades, Supermove capacity calculation, safe auto-move, atomic multi-level Undo, right-click card peek, animated King box, and session/streak stats. | [`docs/SPEC_FREECELL.md`](docs/SPEC_FREECELL.md) |
| **Hearts** | *Cuori* | 4-player table against deterministic AI opponents (`Elena`, `Marco`, `Sofia` by default, customizable), 4-hand passing cycle (Left → Right → Across → Hold), `2♣` opening lead, Breaking Hearts rule, Shooting the Moon (`+26` to opponents), configurable target score & animation speed, and procedural WebAudio SFX. | [`docs/SPEC_CUORI.md`](docs/SPEC_CUORI.md) |
| **Spider** | *Spider* | Dual-deck 104-card layout across 10 columns, 3 difficulty levels (1, 2, or 4 suits), `500`-point scoring (`+100` per completed `K..A` suit run), 5 stock row deals, multi-level Undo, move hints (`M`), per-difficulty streaks, celebration fireworks, and local Save/Restore (`Ctrl+S` / `Ctrl+O`). | [`docs/SPEC_SPIDER.md`](docs/SPEC_SPIDER.md) |

---

## CollineOS Desktop & Features

- **Multi-Window Desktop Shell**: Run multiple games concurrently on the `#008080` teal workspace with unified `zOrder` focus management, **Minimize** (preserves full game state and Canvas surface), **Maximize / Restore** (persisted per window), and **Close**.
- **Vertical CollineOS Start Menu**: Classic bottom-left **Start** button with the pixel-art CollineOS hills emblem opening a popup menu with a vertical `CollineOS` side stripe, all 6 games, **Display...** (live CRT preview, **Large cards mode** with bold indices and up to `1.5×` zoom, and **Start maximized by default**), **Deck Builder...**, **Fullscreen**, **Language**, a separator, and **Info**.
- **Deck Builder (`Deck Builder...`)**: Built-in wide desktop studio for creating, cropping, previewing, and exporting shareable `1011×636` CollineOS-signed PNG deck posters directly in the browser (usable on smaller viewports too, with a desktop-recommended tip).
- **Browser Fullscreen Toggle**: Start menu toggle wired to the Fullscreen API (`requestFullscreen` / `exitFullscreen` plus vendor-prefixed fallbacks), synchronized with `fullscreenchange` events and cleanly disabled when unsupported by the host browser.
- **Running-Only Taskbar & Sunken Tray**: The bottom taskbar displays only currently open windows (active/focused window rendered depressed). Minimized games restore or minimize on taskbar toggle; closed games disappear until relaunched from **Start**. The sunken right tray houses a quick `IT`/`EN` toggle button and a minute-aligned **Tray Clock** (`Intl.DateTimeFormat`, automatically paused via `visibilitychange` when the tab is hidden).
- **Zero-Reset Live i18n (`IT` / `EN`)**: Auto-detects the initial browser language (`it*` → Italian, otherwise English) and compiles translations offline via Paraglide JS (zero CDN fetches, compatible with `file://` standalone builds). Switching languages from the **Language** app or tray applies immediately across menus, title bars, dialogs, and status bars without resetting active games.
- **Classic Shutdown Info Screen**: Clicking **Info** opens a `#000000` full-viewport retro shutdown screen displaying the repository link, an optional PayPal support link, the build-injected CollineOS version number, and the **Back** button (`Esc` also dismisses it).
- **Responsive Desktop & Mobile UX**: Desktop preserves crisp `1:1` integer Canvas layout (`ctx.imageSmoothingEnabled = false`); narrow viewports (`<= 615 px`) and coarse touch devices automatically adapt window sizing and enable touch-first ergonomics.

---

## How to Play

1. **Web App (zero install)**: Open <https://vfansss.github.io/colline/>. Everything runs locally in your browser with zero external network calls after initial page load.
2. **Offline Single-File Build**: Build `dist/web-standalone/index.html` (`npm run build:web-standalone`) and open it directly in any modern browser over `file://` — all scripts, styles, icons, and compiled localization bundles are inlined into a single HTML file.
3. **Local Preview / Dev Server**: Clone the repository, install dependencies with `npm ci`, and launch `npm run dev` (or `npm run build && npm run preview`).

---

## BYOR (Bring Your Own Resource) — Deck Builder & Loader

**Solitaire**, **FreeCell**, **Hearts**, and **Spider** share a client-side card loader (`loadCardsPackageFromFile` in [`src/renderer/solitaire/deckSheetLoader.ts`](src/renderer/solitaire/deckSheetLoader.ts), [`src/pe/`](src/pe/), and [`src/renderer/solitaire/byorAtlas.ts`](src/renderer/solitaire/byorAtlas.ts)) so custom decks created in **Deck Builder** or loaded from external `cards.dll` files replace the built-in procedural cards completely in browser memory with zero server uploads.

### Creating a Custom Deck (Deck Builder Tutorial)

1. Open **Start → Deck Builder...** (designed for wide desktop windows; mobile viewports show a desktop-recommended notice and stack vertically).
2. Enter a **Deck name** at the top (used on the poster title bar and as the sanitized export filename).
3. Click any card in the left `13×5` grid (`52` card faces + `12` backs). Any slot you leave untouched automatically keeps the built-in classic card artwork.
4. Add an image to the selected slot using whichever method is quickest:
   - **Paste from the web**: right-click an image in your browser → **Copy image**, then click in the Deck Builder window and press **`Ctrl+V`** (or click **Paste (Ctrl+V)**). Copying image pixels bypasses website CORS restrictions.
   - **Drag & drop / file picker**: drag an image file onto the crop preview canvas or click **Upload file...**.
   - **Image URL**: paste an `http://` or `https://` image URL and click **Load** (note: if the remote site blocks cross-origin reads, use right-click *Copy image* + `Ctrl+V` instead).
5. Frame your artwork on the `213×288` crop canvas while checking the live **In-game 1:1** (`71×96`) preview beside it:
   - **Drag** inside the preview to pan and use the **mouse wheel** or **Zoom** slider (`100%–400%`) to scale; click **Center** to reset framing.
   - Choose **Card style**: **Framed with suit** keeps crisp corner rank/suit indices around a centered artwork box so stacked cards stay readable during play; **Full image** fills the entire `71×96` card interior (default for backs).
   - For card backs (`54–65`), click **Apply to all 12 backs** to copy the current back across every slot at once.
6. Click **Preview & Export PNG** to generate the signed **`1011×636` CollineOS Deck Poster** (`renderDeckSheetPoster`):
   - **Right-click the preview image → Copy image** (or click **Copy image**) to paste it straight into Telegram, Discord, or chat as a visual showcase of your deck.
   - Click **Download PNG** to save it locally, or re-open any exported poster later via **Import PNG...** to continue editing all 64 slots at `1:1` fidelity.

### Loading a Custom Deck (Deck Loader Tutorial — PNG & `cards.dll`)

1. **Where to load**: Drag and drop either a **CollineOS PNG deck poster** (`.png`, `.jpg`, `.jpeg`, `.webp`) or a classic **`cards.dll`** file directly onto any **Solitaire**, **FreeCell**, **Hearts**, or **Spider** window, or open the file picker from:
   - **Solitaire**: **Game → Deck...** → **Load deck (.png / .dll)...**
   - **FreeCell**: **Game → Load deck (.png / .dll)...**
   - **Hearts**: **Game → Options...** → **Load deck (.png / .dll)...**
   - **Spider**: **Game → Deck / PNG / .dll...** → **Load deck (.png / .dll)...**
2. **PNG poster verification & sharing tip**: When sharing over chat apps (e.g., Telegram or WhatsApp), sending the `.png` **as a file/document** preserves exact lossless `1011×636` pixels and transparency. Even if a chat app re-compresses it as a photo (`JPEG` / `WebP`), `loadDeckSheetFromBuffer` proportionally rescales, verifies the CollineOS title bar & 4-swatch signature (`validateDeckSheetSignature` within `±48` channel tolerance), and re-applies clean 2 px rounded card corners. Random non-deck images are rejected safely without altering the active deck.
3. **Reset anytime**: Click **Restore default** inside the deck dialog to revert immediately to the built-in `71×96` procedural deck.
4. **Classic `cards.dll` PE & DIB support (`src/pe/`)**:
   - Read via `File.arrayBuffer()` into an in-memory `ArrayBuffer` and parsed via bounded `DataView` reads (`extractBitmapResources` in [`src/pe/peResources.ts`](src/pe/peResources.ts), capped at 96 PE sections, 4,096 resource entries, and 8 MiB per resource).
   - Parses both **PE32** (`0x10B`) and **PE32+** (`0x20B`) `.rsrc` directories (`RT_BITMAP = 2`) and decodes `1`, `4`, `8`, `16`, `24`, `32` bpp DIBs (`BI_RGB`, `BI_BITFIELDS`, `BI_RLE8`, `BI_RLE4`; `BITMAPCOREHEADER` & `BITMAPINFOHEADER`, max `2048×2048`) with 2 px rounded corner masking.
5. **Resource ID Map**:
   - `1..13`: Clubs (`A..K`) — required
   - `14..26`: Diamonds (`A..K`) — required
   - `27..39`: Hearts (`A..K`) — required
   - `40..52`: Spades (`A..K`) — required
   - `54..65`: 12 optional card backs (built-in procedural backs are kept as fallbacks when absent)

---

## Saved Settings & Persistence

Preferences, records, and stats are persisted locally via `SettingsStore` ([`src/core/storage/store.ts`](src/core/storage/store.ts) and [`src/shell/storage.ts`](src/shell/storage.ts)) using a structured `localStorage` namespace hierarchy:

| Key | Contents |
| :--- | :--- |
| `colline/global/settings` | Schema `version: 1`, selected `locale` (`it` / `en` / `null`), `activeGame`, and per-window `windowPrefs` (`maximized` state). |
| `colline/games/solitaire/settings` | Draw mode (`1` / `3`), scoring mode (`standard` / `vegas` / `none`), timed flag, status bar toggle, outline dragging, cumulative score toggle, and `backId`. |
| `colline/games/minesweeper/settings` | Selected difficulty, custom board dimensions/mines (clamped), `marksEnabled`, `colorEnabled`, and `bestTimes` table. |
| `colline/games/flowerfield/settings` | Isolated difficulty, custom field config, marks/color toggles, and Flower Field `bestTimes` records. |
| `colline/games/freecell/settings` | Message notifications, quick play, double-click to FreeCell toggle, total wins/losses, and win/loss streaks. |
| `colline/games/hearts/settings` | Animation speed (`slow` / `normal` / `fast`), sound toggle, `targetScore`, custom player & AI names, and `backId`. |
| `colline/games/spider/settings` | Difficulty (`1` / `2` / `4` suits), sound/score/outline/animation/auto-save options, `backId`, and per-difficulty stats. |
| `colline/games/spider/savedGame` | Full validated serialized Spider board snapshot (`Ctrl+S` / `Ctrl+O` and auto-save on exit). |

Every field is validated and sanitized individually upon read (including prototype-pollution key guards and full 104-card ownership verification on Spider saves), falling back gracefully to defaults on malformed JSON and switching automatically to volatile `MemoryStorage` if `localStorage` is disabled or unavailable.

---

## Architecture & Project Goals

`colline` enforces a strict four-layer unidirectional architecture (`shell -> renderer -> core`, `shell -> pe`):

1. **`src/core/` — Pure TypeScript Engine**: Zero imports from DOM, Canvas, Web APIs, or Svelte. Houses rules, scoring, AI, window/clock state, storage schemas, and deterministic 32-bit PRNG/integer math (`Math.imul()`, `| 0`, `>>> 0`).
2. **`src/pe/` — Client-Side Binary Resource Parser**: Self-contained `ArrayBuffer`/`DataView` PE32/PE32+ `.rsrc` and DIB decoder with strict bounds checks.
3. **`src/renderer/` — Canvas 2D Engines**: Pure TypeScript renderers driving `requestAnimationFrame` animations, smooth drags, hit-testing, procedural WebAudio SFX, and crisp pixel-perfect scaling (`ctx.imageSmoothingEnabled = false`).
4. **`src/shell/` — Svelte 5 UI Layer**: Uses Svelte 5 runes (`$state`, `$derived`, `$props`, `$effect`) exclusively for low-frequency HUD snapshots, menus, dialogs, taskbar, Start menu, and responsive mobile controls — never inside 60/120 fps animation or drag loops.

**Zero-Duplication Reuse**:
- **Card Games**: `src/pe/` + `CardAtlas` (`71×96` procedural deck & BYOR loader) serve Solitaire, FreeCell, Hearts, and Spider with zero duplicated card assets.
- **Board Games**: Minesweeper and Flower Field share 100% of `src/core/minesweeper/`, `src/renderer/minesweeper/` (parameterized via `MinesweeperThemeId = 'mines' | 'flowers'`), and `MinesweeperWindow.svelte`.

---

## Building & Development

**Prerequisites**: [Node.js](https://nodejs.org/) **22+** (`npm` included).

```sh
# 1. Install dependencies
npm ci

# 2. Start local Vite dev server with hot reload
npm run dev

# 3. Compile offline Paraglide i18n bundles + typecheck Svelte 5 and TypeScript
npm run check

# 4. Run full Vitest unit test suite
npm test

# 5. Build both web targets (dist/web-site/ and dist/web-standalone/)
npm run build

# 6. Preview the production dist/web-site/ bundle locally
npm run preview
```

Individual build scripts and CI verification:
- `npm run i18n:compile` — compiles `messages/{en,it}.json` into `src/paraglide/`.
- `npm run build:web-site` — builds standard static web assets under `dist/web-site/`.
- `npm run build:web-standalone` — builds a single self-contained `dist/web-standalone/index.html` using `vite-plugin-singlefile`.
- `.github/scripts/verify-site.sh site dist/web-site` and `.github/scripts/verify-site.sh standalone dist/web-standalone` — verifies both build outputs remain clean and free of unexpected external asset files.

---

## Controls & Shortcuts

### Desktop Keyboard & Mouse

| Scope | Control | Action |
| :--- | :--- | :--- |
| **Desktop Global** | `Esc` | Close active dialog, game dropdown, Start menu, focused Language window, or Info screen |
| **All Games** | `F2` | Start / Deal a new game |
| **All Games** | `Alt+G` *(EN)* / `Alt+P` *(IT)* | Open or close the focused game's **Game** menu |
| **Solitaire** | `Ctrl+Z` / `Alt+Backspace` | Undo last move (single-level; cleared upon revealing a face-down tableau card) |
| **Solitaire** | Double-click / Right-click | Double-click sends exposed card to Foundation; Right-click greedily auto-sends eligible cards to Foundations |
| **Minesweeper / Flower Field** | Left-click / Right-click | Reveal cell (`pointerdown` right-click cycles flags & optional `?` marks) |
| **Minesweeper / Flower Field** | Left+Right or Middle-click | Chord: preview `3×3` neighborhood and open unflagged neighbors when adjacent flags match the cell number |
| **FreeCell** | `F3` / `F4` / `F5` | Open *Select Game* (`1..1,000,000`), *Statistics*, or *Options* |
| **FreeCell** | `F10` / `Ctrl+Z` | Multi-level Undo (atomically reverses player move and triggered auto-moves) |
| **FreeCell** | Double-click / Right-click (hold) | Double-click moves card to FreeCell (or HomeCell); holding Right-click peeks at obscured cascade cards |
| **Hearts** | `F4` | Open *Score Sheet* (`F2` starts new game; clicking table during trick pause skips wait) |
| **Spider** | `D` / `M` | Deal next 10-card row (`D`) or highlight an available move hint (`M`) |
| **Spider** | `F3` / `F4` / `F5` | Open *Difficulty* (`1` / `2` / `4` suits), *Statistics*, or *Options* |
| **Spider** | `Ctrl+Z` / `Alt+Backspace` | Multi-level Undo (resets on row deals and completed `K..A` suit runs) |
| **Spider** | `Ctrl+S` / `Ctrl+O` | Save current game / Open last saved game in `localStorage` |
| **Spider** | Double-click | Automatically move selected sequence to the best legal target column |

### Mobile & Touch Ergonomics

- **Card Games (Solitaire, FreeCell, Spider)**: `touch-action: none` with a `4 px` drag threshold and a **`-28 px` vertical lift offset** while dragging so cards stay clearly visible above your fingertip, plus double-tap auto-moves.
- **Minesweeper & Flower Field**: Dedicated bottom touch bar switching between **Dig** / **Reveal** and **Flag**, plus **`380 ms` long-press** flagging directly from **Dig** / **Reveal** mode.
- **Hearts**: Portrait viewports (`height > width × 1.15`) automatically widen the South hand horizontal spacing (up to `28 px` per card) and enlarge the pass/confirm touch button for accurate thumb taps.

---

## Support / Sponsor

If you enjoy **colline** / **CollineOS** and want to support ongoing open-source development, you can use the GitHub **Sponsor** button (configured in [`.github/FUNDING.yml`](.github/FUNDING.yml)) or **[VFansss' PayPal](https://paypal.me/VFansss)**.

Contributions are strictly optional support for `colline` open-source development only — there are no locked features, paywalls, or proprietary rewards, and this project is not affiliated with any third-party software vendor.

---

## Third-Party Libraries & Acknowledgements

`colline` is built with the following open-source tools and libraries (all versions tracked in [`package.json`](package.json)):

- **[Svelte 5](https://svelte.dev/)** (`svelte`, `@sveltejs/vite-plugin-svelte`, `svelte-check`, `@tsconfig/svelte`) — Reactive UI framework and compiler powering the desktop shell, windows, menus, and dialogs.
- **[Vite](https://vite.dev/)** (`vite`, [`vite-plugin-singlefile`](https://github.com/richardtallent/vite-plugin-singlefile)) — Frontend bundler and single-file standalone HTML packager.
- **[TypeScript](https://www.typescriptlang.org/)** — Static typing across core engines, PE resource parser, Canvas renderers, and Svelte components.
- **[Inlang Paraglide JS](https://inlang.com/m/gerre34r/library-inlang-paraglideJs)** (`@inlang/paraglide-js`, `@inlang/plugin-message-format`) — Tree-shaken, compile-time i18n runtime supporting offline English and Italian bundles with zero external network fetches.
- **[Vitest](https://vitest.dev/)** — Unit test framework covering deterministic PRNGs, rules, scoring, storage, window state, and PE/DIB parsing.
- **[Playwright](https://playwright.dev/)** — Headless browser verification and visual parity checks.

---

## Documentation

- [`AGENTS.md`](AGENTS.md) — Clean-room black-box protocol, 4-layer architecture rules, and coding standards
- [`docs/SPEC_GLOBAL.md`](docs/SPEC_GLOBAL.md) — Cross-cutting desktop shell, i18n, storage, and build specifications
- [`docs/BACKLOG.md`](docs/BACKLOG.md) — Feature and fix checklist
- [`docs/SPEC_SOLITARIO.md`](docs/SPEC_SOLITARIO.md) — Solitaire behavioral & pixel layout specification
- [`docs/SPEC_CAMPO_MINATO.md`](docs/SPEC_CAMPO_MINATO.md) — Minesweeper behavioral & pixel layout specification
- [`docs/SPEC_PRATO_FIORITO.md`](docs/SPEC_PRATO_FIORITO.md) — Flower Field specification & zero-duplication architecture
- [`docs/SPEC_FREECELL.md`](docs/SPEC_FREECELL.md) — FreeCell behavioral, LCG seed, and Supermove specification
- [`docs/SPEC_CUORI.md`](docs/SPEC_CUORI.md) — Hearts rules, passing cycle, AI, and layout specification
- [`docs/SPEC_SPIDER.md`](docs/SPEC_SPIDER.md) — Spider rules, dual-deck layout, hints, and scoring specification
- [`docs/SPEC_CARD_BUILDER.md`](docs/SPEC_CARD_BUILDER.md) — Deck Builder UX and `1011×636` CollineOS PNG Deck Sheet specification
- [`media/README.md`](media/README.md) — Guide to brand SVGs, screenshots, and regenerating `social-preview.png`
