# Media

Original visual material for **colline** / **CollineOS** (`README.md` banner, emblem, GitHub social preview, and desktop screenshots). Every asset here is 100% original artwork or an unedited capture of `colline` running with its built-in procedural Canvas 2D graphics — never third-party proprietary assets.

| File | Purpose |
| :--- | :--- |
| [`logo.svg`](logo.svg) | Master CollineOS emblem (`256×256` vector): blue sky, sun, layered hills, and classic 2000s 3D bevel frame. |
| [`banner.svg`](banner.svg) | `1280×360` `README.md` header banner framed as a CollineOS desktop window. Uses system UI fonts (`Tahoma`, `Segoe UI`, `Helvetica Neue`, `Arial`, `sans-serif`). |
| [`social-preview.svg`](social-preview.svg) → [`social-preview.png`](social-preview.png) | GitHub social preview (`1280×640`, 2:1 ratio; upload `social-preview.png` in **Settings → Social preview**). Self-contained SVG centered on a classic teal desktop with bottom taskbar. |
| [`screenshots/`](screenshots) | Lossless PNG captures (`960×640`) of `colline` running locally with built-in procedural Canvas graphics: |
| [`screenshots/screenshot-1.png`](screenshots/screenshot-1.png) | **Solitaire** open alongside the vertical **CollineOS Start menu** and running-only taskbar with sunken tray clock & `EN`/`IT` switcher. |
| [`screenshots/screenshot-2.png`](screenshots/screenshot-2.png) | **Minesweeper** and **Flower Field** side-by-side (`16×16` Intermediate boards sharing one engine, window shell, and parameterized theme). |
| [`screenshots/screenshot-3.png`](screenshots/screenshot-3.png) | **FreeCell** (Game `#1`) mid-game showing crisp `71×96` procedural cards, populated FreeCells/HomeCells, and pixel-art King box. |
| [`screenshots/screenshot-4.png`](screenshots/screenshot-4.png) | **Hearts** 4-player table mid-trick with centered card pinwheel, opponent hands, and classic status bar. |
| [`screenshots/screenshot-5.png`](screenshots/screenshot-5.png) | **Deck Builder** (`1080×720`) customizing card faces and backs with live `1:1` in-game preview and pan/zoom framing. |
| [`screenshots/screenshot-6.png`](screenshots/screenshot-6.png) | **Display Properties** (`960×640`) showing live CRT monitor preview, **Large cards mode** active behind it, and the **Power Sun** emblem. |

## Regenerating `social-preview.png`

After editing `social-preview.svg`, re-render `social-preview.png` at an exact **`1280×640`** viewport with `1:1` device scale using a headless Chromium-based browser from the `media/` directory:

```sh
chromium --headless=new --force-device-scale-factor=1 --hide-scrollbars --window-size=1280,640 --screenshot=social-preview.png social-preview.svg
```
