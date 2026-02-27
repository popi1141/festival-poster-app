# CLAUDE.md — Festival Poster App

This file documents the codebase structure, conventions, and workflows for AI assistants working on this project.

## Project Overview

A mobile-first web app for creating, editing, and sharing festival event posters. Users configure a poster via a collapsible control panel with live preview, save sessions to SQLite, and share public read-only links.

**Stack:** Express + SQLite backend, vanilla JS + HTML frontend (no build step, no bundler).

---

## Quick Start

```bash
npm install
cp .env.example .env
npm run dev          # starts on http://localhost:3000
```

The `uploads/` directory and `db.sqlite` are created automatically on first run.

---

## Repository Structure

```
/
├── server/
│   ├── index.js                  # Express app entry, static file serving
│   ├── db.js                     # SQLite init (better-sqlite3), schema creation
│   └── routes/
│       ├── assets.js             # POST /api/assets/upload (multer, MD5 dedup)
│       └── sessions.js           # POST/PUT/GET /api/sessions
├── public/
│   ├── index.html                # Editor UI (static HTML + control panel markup)
│   ├── view.html                 # Read-only share view
│   ├── app.js                    # All frontend logic (~700 lines)
│   └── style.css                 # Mobile-first CSS (~600 lines)
├── uploads/                      # User-uploaded images (gitignored)
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## Dependencies

```json
{
  "express": "^4.18.0",
  "better-sqlite3": "^9.0.0",
  "multer": "^1.4.5",
  "nanoid": "^3.3.6",
  "uuid": "^9.0.0",
  "dotenv": "^16.0.0"
}
```

- **`nanoid@3`** is used (CommonJS). Do not upgrade to v4+ which is ESM-only.
- No dev dependencies; no build toolchain.
- Frontend JS loaded from CDN: Google Fonts, `html2canvas@1.4.1`.

---

## Environment Variables (`.env`)

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3000` | HTTP listen port |
| `UPLOAD_DIR` | `./uploads` | Resolved with `path.resolve()` |
| `DB_PATH` | `./db.sqlite` | Resolved with `path.resolve()` |
| `BASE_URL` | `http://localhost:3000` | Informational only (not used in code currently) |

---

## Database Schema (SQLite)

```sql
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,           -- UUID v4
  slug TEXT UNIQUE NOT NULL,     -- nanoid(8), used in /p/:slug URLs
  config TEXT NOT NULL,          -- JSON blob
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,           -- UUID v4
  filename TEXT NOT NULL,        -- hash.ext (e.g. abc123.jpg)
  original_name TEXT,
  url TEXT NOT NULL,             -- /uploads/filename
  hash TEXT,                     -- MD5 hex for dedup
  created_at TEXT DEFAULT (datetime('now'))
);
```

`db.js` uses WAL journal mode for better read concurrency.

---

## API Endpoints

All routes mounted under `/api/`.

### `POST /api/assets/upload`
- Accepts `multipart/form-data`, field name `file`
- Hashes file with MD5; returns existing asset if duplicate
- Writes file as `<hash><ext>` to `UPLOAD_DIR`
- Returns `{ id, url }`

### `POST /api/sessions`
- Creates a new session with a UUID id and nanoid(8) slug
- Accepts optional `{ config }` body; uses default config if omitted
- Returns `{ id, slug, config }`

### `PUT /api/sessions/:id`
- Updates `config` JSON and `updated_at` timestamp for session with given ID
- Returns `{ ok: true }`; 404 if not found

### `GET /api/sessions/:slug`
- Returns full session object with parsed `config`
- Used by both editor (reload) and viewer

---

## Session Config Schema

The `config` JSON blob stored in SQLite:

```typescript
{
  name: string;
  aspect_ratio: "3/4" | "4/5" | "1/1" | "5/4" | "4/3" | "16/9";
  header: {
    dates: string;
    venue: string;
    logo_url: string;          // /uploads/...
  };
  background: {
    type: "image" | "gradient" | "solid";
    image_url: string;
    focus_x: number;           // 0–100
    focus_y: number;           // 0–100
    gradient_type: "linear" | "radial";
    gradient_angle: number;    // degrees, linear only
    gradient_stops: Array<{ color: string; position: number }>;
    solid_color: string;       // CSS hex
    overlay_color: string;     // CSS hex
    overlay_opacity: number;   // 0–1
  };
  typography: {
    font_family: string;       // "Inter" | "Bebas Neue" | etc.
    header_text_color: string;
    tier_label_color: string;
    artist_name_text_color: string;
    artist_name_visible: boolean;
  };
  tiers: Array<{
    id: string;
    label: string;
    card_height: number;       // px — used directly in grid-auto-rows
    rows: Array<{
      id: string;
      artists: Array<{
        id: string;
        name: string;
        name_visible: boolean;
        image_url: string;
        focus_x: number;
        focus_y: number;
        logo_url: string | null;
        col_span: 1 | 2 | 3;
        row_span: 1 | 2 | 3;
      }>;
    }>;
  }>;
}
```

**Missing-field safety:** `mergeConfig()` in `app.js` deep-merges saved configs with defaults, so old sessions missing new fields still work.

---

## Frontend Architecture (`public/app.js`)

All state lives in `window.posterState`. Any config change calls `renderPoster()` then debounced `autoSave()`.

### Key globals / functions

| Name | Purpose |
|---|---|
| `window.posterState` | `{ sessionId, slug, saveTimer, config }` |
| `defaultConfig()` | Returns a fresh default config object |
| `mergeConfig(saved)` | Deep-merges saved config with defaults |
| `renderPoster()` | Rebuilds the `#poster-canvas` DOM from `posterState.config` |
| `fitCanvas()` | Resizes `#poster-canvas` to fill `#preview-pane` maintaining aspect ratio |
| `onConfigChange()` | `renderPoster()` + `autoSave()` |
| `autoSave()` | Debounced 2 s; only fires after first explicit save |
| `saveSession()` | Creates or updates session via API; stores slug in URL |
| `uploadFile(file)` | POSTs to `/api/assets/upload`, returns `{ id, url }` |
| `renderTiersUI()` | Rebuilds the entire tier editor list from state |
| `renderGradientStops()` | Rebuilds gradient stop rows |
| `renderBgImagePicker()` | Rebuilds the background focus point picker |
| `createFocusPicker(...)` | Reusable draggable focus point component (mouse + touch) |
| `buildGradientCSS(bg)` | Returns CSS gradient string from `background` config |
| `exportPNG()` | html2canvas-based PNG download |
| `togglePanel()` | Toggles `.panel-open` on `#app-wrapper` |
| `IS_EDITOR` | `true` when `#control-panel` exists in DOM (index.html) |
| `IS_VIEWER` | `true` when `#view-container` exists in DOM (view.html) |

### Page detection pattern

`app.js` is loaded on both pages. It detects context at the top:

```javascript
const IS_EDITOR = !!document.getElementById('control-panel');
const IS_VIEWER = !!document.getElementById('view-container');
```

`DOMContentLoaded` calls `initEditor()` or `initViewer()` accordingly.

### Poster canvas DOM structure

```
#poster-canvas
├── .poster-bg                    ← background image/gradient/solid
│   ├── img[crossorigin]          ← only for image type
│   └── .poster-overlay           ← colour × opacity div
└── .poster-content
    ├── .poster-header            ← 3-column grid: dates | logo | venue
    └── .poster-tiers
        └── .poster-tier (×N)
            ├── .tier-label
            └── .tier-grid        ← CSS Grid repeat(3,1fr), grid-auto-rows=card_height
                └── .artist-card (×M)
                    ├── img.artist-photo   ← object-position=focus
                    ├── .artist-logo-wrap  ← optional, positioned above name
                    └── .artist-name-bar   ← gradient overlay, conditional
```

### Session URL flow

1. First visit: fresh state, no URL params
2. User clicks **Save** → `POST /api/sessions` → gets `{ id, slug }` → URL becomes `/?slug=<slug>`
3. Auto-save fires (debounced) → `PUT /api/sessions/<id>`
4. Reload editor → `GET /api/sessions/<slug>` → restores state
5. Share link: `<origin>/p/<slug>` → `view.html` → `GET /api/sessions/<slug>` → read-only render

---

## Layout System (CSS)

### Panel / preview split

- Desktop (≥900px): panel is in normal flow (320px wide); hidden via `margin-left: -320px`; transition on `margin-left`
- Mobile (<900px): panel is `position: fixed; transform: translateX(-110%)` ; animated via `transform`
- State toggled by `.panel-open` class on `#app-wrapper`
- Mobile panel has a backdrop overlay via `#app-wrapper.panel-open::before`

### Canvas sizing

`fitCanvas()` computes canvas `width` and `height` in JS based on available pane dimensions and the configured `aspect_ratio`. Called on every `renderPoster()` and on `window.resize`.

---

## Coding Conventions

### Server
- CommonJS (`require`/`module.exports`) throughout — no ESM
- Route files export an Express `Router`
- Always use `path.resolve()` for filesystem paths
- HTTP error shape: `{ error: "message" }` with appropriate status code
- Synchronous SQLite via `better-sqlite3` (no async DB calls)

### Frontend
- No framework, no transpilation, no imports
- All state mutation goes through `window.posterState`
- DOM mutation is direct (no virtual DOM)
- Dynamic sections (tiers, gradient stops, focus pickers) are rebuilt with dedicated render functions
- Static control panel inputs are bound once in `bindEditorControls()`; text inputs update state inline without re-rendering the whole panel to preserve focus

### Naming
- Files: `kebab-case.js`
- JS variables/functions: `camelCase`
- CSS classes: `kebab-case` (BEM-ish: `.tier-item`, `.tier-item-header`)
- CSS variables: `--panel-width`, `--accent`, etc. (defined on `:root`)

---

## Security

- **Path traversal:** `uploads/` is served by `express.static` which handles this safely
- **File dedup:** MD5 hash means identical files don't duplicate on disk; hash-named files are content-addressed
- **No auth:** Sessions are public by slug; the slug is the only access control — not suitable for sensitive content
- **File size limit:** multer configured to 20 MB max

---

## Known Limitations

- **No session auth:** Anyone who knows a session ID can update it (PUT by ID)
- **No file cleanup:** Uploaded images and sessions are never deleted automatically
- **Slug lookup is final API shape:** Session reload uses slug (not ID) in URL; editor always fetches by slug
- **No tests:** The project has no test suite; adding Vitest/Jest would require adding test scripts to `package.json`
- **No TypeScript:** Codebase is plain JS; type safety only comes from careful convention
- **card_height is absolute px:** Not scaled relative to canvas size, so very tall card heights on small screens may overflow the poster canvas
