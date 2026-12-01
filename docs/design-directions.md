# Reporter — workspace directions

These studies were recorded before implementation. Reporter is a read-only local port inspector: the working material is an endpoint list, and inspecting a selected row must not obscure the scan. The existing screen uses a broad sidebar, webpage-sized heading, separate toolbar, and bordered table; at 1080 × 720 the data starts well below the window top.

## 1. Instrument bench — selected

```text
┌ Reporter · Local endpoints ───────── search ───── live  ↻ ┐
├ All  24 │ PORT  PROTO  LOCAL ADDRESS   PROCESS │ Endpoint ┤
│ TCP  17 │ 3000  TCP    127.0.0.1       node    │ :3000    │
│ UDP   7 │ 8080  TCP    0.0.0.0         caddy   │ address  │
│         │ … dense, sortable list …             │ owners   │
├ device / sample ───────── 24 endpoints ───── scan time ────┤
```

Shell: one integrated toolbar, narrow tonal protocol rail, edge-to-edge technical table, and a persistent right inspector. Navigation: protocol choices in the rail, collapsing into a top strip at the 640 px minimum. Inspector: selected endpoint details in a right pane; at narrow widths it becomes a compact detail pane below the list. The table remains the dominant surface. Selection is a quiet full-row tint. Tradeoff: the right pane takes width from long addresses, so the table must truncate carefully and expose full values in the inspector. **Chosen** because the list and its selected record stay visible together, following the tool-like list/detail relationship of Instruments and TablePlus without adding modes. Khayal's later macOS-like criterion favors its unified toolbar and source-list/split-view behavior; the application retains each platform's real window controls.

## 2. Trace deck

```text
┌ Reporter ─ [All | TCP | UDP] ─ search ─ ↻ ──────────┐
│ PORT  PROTOCOL  ADDRESS                PROCESS       │
│ 3000  TCP       127.0.0.1              node          │
│ 8080  TCP       0.0.0.0                caddy         │
├ Selected endpoint: 8080 / TCP ───────────────────────┤
│ Address 0.0.0.0     Owners caddy · PID 1530 / 1532   │
└ 24 endpoints ─────────────────── Last scanned 12:00 ─┘
```

Shell: a single full-width list with a horizontal detail deck. Navigation: segmented protocol control in the title toolbar. Inspector: bottom split pane. Tradeoff: long rows get more width and the list/detail split resembles Instruments, but the bottom deck costs scarce vertical space at the 460 px minimum and feels too heavy for a four-field record.

## 3. Focus lens

```text
┌ Reporter ─ Search ─ All / TCP / UDP ─ Live ─ ↻ ──────┐
│  PORT / PROCESS     ADDRESS                    PROTO  │
│  3000 · node        127.0.0.1                    TCP   │
│  8080 · caddy       0.0.0.0                      TCP   │
│  …                                                …   │
└ status ───────────────────────────────────────────────┘
                         [ selection opens an overlay lens ]
```

Shell: no sidebar, uninterrupted list and a floating detail lens. Navigation: compact protocol selector in the toolbar. Inspector: anchored overlay from the selected row. Tradeoff: maximal scan area and a strong small-window layout; the overlay covers neighboring rows, interrupts keyboard scanning, and makes comparison of several endpoints slower.

## Reference translation

- [Little Snitch Network Monitor](https://obdev.at/products/littlesnitch/index.html): dense network list, hierarchy, and search that remain visually primary.
- [Proxyman’s official product study](https://proxyman.com/): working session, list, filters, and request details coexist; its [split-view documentation](https://proxyman.com/docs/) confirms a desktop pane vocabulary.
- [Apple Instruments help](https://developer.apple.com/library/archive/documentation/AnalysisTools/Conceptual/instruments_help-collection/Chapter/Chapter.html): toolbar, detail pane, and inspector are distinct parts of one trace document.
- [TablePlus for Mac](https://tableplus.com/mac) and its [getting-started guide](https://tableplus.com/blog/2018/04/getting-started-with-tableplus.html): compact native controls and an optional right detail pane.

The installed `apple-design` and `impeccable` skill files informed feedback, density, typography, and motion. The Impeccable launcher could not start because its engine cache was unwritable; the guidance was read directly. These sources inform layout grammar and craft only; no product branding, screenshots, or assets are copied.

## Render review

The [light standard](previews/light-standard-selected.png), [dark standard](previews/dark-standard-selected.png), [light minimum](previews/light-minimum-selected.png), and [dark minimum](previews/dark-minimum-selected.png) captures use an explicitly labeled 38-row sample fixture. Each size and theme also has an [empty-state capture](previews/light-minimum-empty.png) (the other files are beside it). The first visual pass exposed two narrow-layout defects: the additional owners were hidden and the empty message sat below the viewport after a list scroll. The final captures show both corrections. The 1080 × 720 and 640 × 460 dimensions match the Tauri window settings; they were captured in Chromium because this Linux image lacks the GTK/WebKit development packages needed to launch Tauri.
