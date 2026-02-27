# Festival Poster Generator

A mobile-first web app for creating festival event posters with a live preview, tiered artist lineup, and public share links.

## Features

- **Live poster preview** — edits reflect instantly
- **Multiple aspect ratios** — 3:4, 4:5, 1:1, 5:4, 4:3, 16:9
- **Header** — dates, venue, logo upload
- **Background** — image with focus point, CSS gradient (linear/radial), or solid colour + overlay
- **Tiered lineup** — multiple tiers, each with rows of artist cards
- **Artist cards** — photo with focus point, optional logo, name visibility toggle, col/row span (1–3)
- **Typography** — font picker, colour controls
- **Auto-save** — debounced 2 s after each change (after first explicit save)
- **Public share links** — `/p/:slug` for read-only poster views
- **Export PNG** — html2canvas-based download

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Express (Node.js) |
| Database | SQLite via `better-sqlite3` |
| File uploads | multer (memory storage, MD5 dedup) |
| Frontend | Vanilla JS + HTML (no build step) |
| Styling | CSS custom properties, mobile-first |
| Fonts | Google Fonts CDN |
| Export | html2canvas CDN |

## Install & Run

```bash
# 1. Install dependencies
npm install

# 2. Copy env file (defaults work out of the box)
cp .env.example .env

# 3. Start the server
npm run dev
```

Open **http://localhost:3000** in your browser.

The `uploads/` directory and `db.sqlite` are created automatically on first run.

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `UPLOAD_DIR` | `./uploads` | Directory for uploaded images |
| `DB_PATH` | `./db.sqlite` | SQLite database path |
| `BASE_URL` | `http://localhost:3000` | Used for share link display |

## Project Structure

```
/
├── server/
│   ├── index.js            # Express app entry point
│   ├── db.js               # SQLite setup & schema
│   └── routes/
│       ├── assets.js       # POST /api/assets/upload
│       └── sessions.js     # POST/PUT/GET /api/sessions
├── public/
│   ├── index.html          # Editor UI
│   ├── view.html           # Read-only share view
│   ├── app.js              # All frontend logic
│   └── style.css           # Styles
├── uploads/                # User-uploaded images (gitignored)
├── .env.example
├── package.json
└── README.md
```

## API

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/assets/upload` | Upload image; deduped by MD5 hash |
| `POST` | `/api/sessions` | Create session; returns `{ id, slug, config }` |
| `PUT` | `/api/sessions/:id` | Update session config |
| `GET` | `/api/sessions/:slug` | Fetch session by public slug |

## Pages

| Path | Description |
|---|---|
| `/` | Poster editor |
| `/p/:slug` | Public read-only poster view |

## License

MIT
