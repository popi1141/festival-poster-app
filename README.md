# Festival Poster Generator

A mobile-first web app for creating festival event posters with live preview, shareable links, and PNG export.

## Quick Start

```bash
npm install
npm run dev
# Open http://localhost:3000
```

That's it. The SQLite database and `uploads/` folder are created automatically on first run.

## Features

- **Mobile-first** — responsive two-panel layout, works great on phones and desktops
- **Live poster preview** — changes appear instantly
- **Multiple background modes** — image (with focus-point picker), gradient (linear/radial with color stops), or solid color
- **Overlay** — color + opacity over any background
- **Tiered lineup** — unlimited tiers, rows, and artists per poster
- **Artist cards** — photo with focus-point, optional logo, col/row span (1–3), name toggle
- **Typography** — font family + color controls for headers, tier labels, and artist names
- **6 aspect ratios** — 3:4, 4:5, 1:1, 5:4, 4:3, 16:9
- **Shareable links** — every saved poster gets a public `/p/<slug>` URL
- **Auto-save** — debounced 2 s after your first manual save
- **Export PNG** — via html2canvas, downloads as `<name>-poster.png`
- **Image deduplication** — duplicate uploads are detected by MD5 hash and reused

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Express 4 |
| Database | SQLite (`better-sqlite3`) |
| File uploads | Multer |
| Frontend | Vanilla JS + HTML (no build step, no bundler) |
| Fonts | Google Fonts (Bebas Neue, Anton, Oswald, Inter, Space Grotesk) |
| Export | html2canvas (CDN) |

## Project Structure

```
/
├── server/
│   ├── index.js          # Express entry point
│   ├── db.js             # SQLite setup + table creation
│   └── routes/
│       ├── assets.js     # POST /api/assets/upload
│       └── sessions.js   # GET/POST/PUT /api/sessions
├── public/
│   ├── index.html        # Editor page
│   ├── view.html         # Read-only share view
│   ├── app.js            # All frontend logic
│   └── style.css         # All styles
├── uploads/              # Uploaded images (git-ignored)
├── .env.example
├── package.json
└── README.md
```

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/assets/upload` | Upload image; deduplicates by MD5; returns `{ id, url }` |
| `POST` | `/api/sessions` | Create session; returns `{ id, slug }` |
| `PUT`  | `/api/sessions/:id` | Update config; returns `{ ok: true }` |
| `GET`  | `/api/sessions/:slug` | Fetch session by public slug |

Share view is served at `/p/:slug` (Express routes `*` to `public/view.html`).

## Environment Variables

Copy `.env.example` to `.env` and adjust as needed:

```
PORT=3000
UPLOAD_DIR=./uploads
DB_PATH=./db.sqlite
BASE_URL=http://localhost:3000
```

All variables have sane defaults — the app works out of the box without a `.env` file.

## License

MIT
