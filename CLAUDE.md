# CLAUDE.md — Festival Poster App

This file documents the codebase structure, conventions, and workflows for AI assistants working on this project.

## Project Overview

A self-contained web application for creating, editing, and sharing festival event posters. Users get a live-preview poster canvas with a drag-and-drop-style editor, then can share a public read-only link.

**Hosting platform:** [zo.space](https://zo.space) — a file-based hosting environment that compiles TypeScript and JSX automatically. There is no build step, package.json, or bundler config.

---

## Repository Structure

```
/
├── CLAUDE.md                          # This file
├── README.md                          # Public project documentation
├── .gitignore
├── assets/                            # Uploaded user images (binary, git-ignored except .gitkeep)
│   └── .gitkeep
├── sessions/                          # Poster sessions stored as JSON files (git-ignored except .gitkeep)
│   └── .gitkeep
└── routes/
    ├── api/                           # Backend API route handlers (Hono, TypeScript)
    │   ├── upload.ts                  # POST  /api/festival-poster/upload
    │   ├── assets.ts                  # GET   /api/festival-poster/assets/:filename
    │   ├── sessions-create.ts         # POST  /api/festival-poster/sessions
    │   ├── sessions-by-id.ts          # GET|PUT|DELETE /api/festival-poster/sessions/:id
    │   └── sessions-by-slug.ts        # GET   /api/festival-poster/sessions/by-slug/:slug
    └── pages/                         # Frontend React page components (TSX)
        ├── editor.tsx                 # Main interactive poster editor (~686 lines)
        └── view.tsx                   # Public read-only poster viewer (~225 lines)
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend framework | [Hono](https://hono.dev) — minimal HTTP framework |
| Frontend framework | React (hooks only — no class components) |
| Language | TypeScript (.ts for API, .tsx for pages) |
| Styling | Tailwind CSS utility classes |
| Icons | Lucide React |
| Fonts | Google Fonts: Bebas Neue, Space Grotesk, Anton, Oswald |
| Storage | Filesystem — JSON files for sessions, binary files for assets |
| Hosting | zo.space (handles compilation and serving automatically) |

There are **no npm dependencies to install**, no `package.json`, no `tsconfig.json`, and no build scripts. zo.space provides all runtime dependencies.

---

## API Routes

All routes are prefixed with `/api/festival-poster/`.

### `POST /api/festival-poster/upload` → `routes/api/upload.ts`
- Accepts `multipart/form-data` with a `file` field
- Saves file to `UPLOAD_DIR` with a random 16-byte hex filename (preserves extension)
- Returns `{ url: "/api/festival-poster/assets/<filename>" }`

### `GET /api/festival-poster/assets/:filename` → `routes/api/assets.ts`
- Serves uploaded image files
- Validates filename — rejects paths containing `..` (path traversal protection)
- Supports: `.jpg`, `.jpeg`, `.png`, `.gif`, `.svg`, `.webp`
- Sets `Cache-Control: public, max-age=31536000, immutable`

### `POST /api/festival-poster/sessions` → `routes/api/sessions-create.ts`
- Creates a new poster session
- Generates: `id` (32-char hex UUID), `slug` (8-char base64url for sharing)
- Accepts optional `config` in request body; uses defaults if omitted
- Default config: `aspect_ratio: "3/4"`, Bebas Neue font, black overlay at 40% opacity
- Stores session as `sessions/<id>.json`
- Returns full session object

### `GET|PUT|DELETE /api/festival-poster/sessions/:id` → `routes/api/sessions-by-id.ts`
- **GET**: Returns session JSON by ID; 404 if not found
- **PUT**: Accepts `{ config }` body; updates `session.config` and `session.updated_at`; returns updated session
- **DELETE**: Removes the session file

### `GET /api/festival-poster/sessions/by-slug/:slug` → `routes/api/sessions-by-slug.ts`
- Scans **all** session JSON files to find one matching `slug`
- **Performance note:** O(n) linear scan — acceptable for small deployments, but a slug index would be needed at scale
- Returns full session object or 404

---

## Frontend Pages

### Editor (`routes/pages/editor.tsx`)

The main editing interface, ~686 lines. It is a **single monolithic React component** (`FestivalPosterEditor`).

**State:**
- `sessionId` — current session UUID (null until initialized)
- `slug` — 8-char sharing slug
- `saving` / `lastSaved` — auto-save UI feedback
- `isPanelOpen` — mobile collapsible control panel
- `config` — the full poster configuration object (see Session Structure below)

**Key behaviors:**
- On mount: checks `?edit=<id>` query param; loads existing session if present, otherwise creates a new one via `POST /api/festival-poster/sessions` and sets `?edit=<id>` in the URL
- **Auto-save**: any `config` change triggers a 2-second debounced `PUT /api/festival-poster/sessions/:id`
- **File upload**: `uploadFile(file)` helper — sends `FormData` to `/api/festival-poster/upload`, returns the asset URL
- **Share link**: generates `<origin>/festival-poster/view/<slug>`
- **Layout**: two-column on desktop (control panel left, live preview right); single column + collapsible panel on mobile

**Aspect ratios supported:** `3/4`, `4/5`, `1/1`, `5/4`, `4/3`, `16/9`

**Fonts available:** Bebas Neue, Space Grotesk, Anton, Oswald (loaded from Google Fonts)

### Viewer (`routes/pages/view.tsx`)

Public read-only poster view, ~225 lines. Component: `FestivalPosterView`.

- Reads `slug` from the last path segment of `window.location.pathname`
- Fetches session via `GET /api/festival-poster/sessions/by-slug/:slug`
- Renders same canvas as editor but with no editing controls
- Export is manual ("right-click → Save Image As") — no programmatic canvas export

---

## Session / Config Data Structure

Sessions are stored as `sessions/<id>.json`:

```typescript
{
  id: string;            // 32-char hex, used as filename and in ?edit= query param
  slug: string;          // 8-char base64url, used in public share URLs
  created_at: string;    // ISO 8601 timestamp
  updated_at: string;    // ISO 8601 timestamp, updated on every PUT
  config: {
    aspect_ratio: "3/4" | "4/5" | "1/1" | "5/4" | "4/3" | "16/9";
    header: {
      dates: string;
      venue: string;
      logo_url: string;  // URL from /api/festival-poster/assets/:filename
    };
    background: {
      image_url: string;
      overlay_color: string;    // CSS hex color e.g. "#000000"
      overlay_opacity: number;  // 0.0–1.0
    };
    typography: {
      font_family: "Bebas Neue" | "Space Grotesk" | "Anton" | "Oswald";
      header_color: string;
      tier_label_color: string;
      artist_name_bg: string;
      artist_name_color: string;
    };
    tiers: Array<{
      id: string;        // UUID (randomBytes hex)
      label: string;     // e.g. "Headliners"
      height: number;    // pixel height of the tier row
      rows: Array<{
        artists: Array<{
          id: string;
          name: string;
          image_url: string;
          logo_url: string | null;
          col_span: 1 | 2 | 3;
          row_span?: 1 | 2 | 3;
        }>;
      }>;
    }>;
  };
}
```

---

## Coding Conventions

### Naming
- **Files:** kebab-case (`sessions-by-id.ts`, `sessions-create.ts`)
- **Variables/functions:** camelCase (`generateSlug`, `uploadFile`, `saveSession`)
- **Constants:** SCREAMING_SNAKE_CASE (`UPLOAD_DIR`, `SESSIONS_DIR`, `MIME_TYPES`)
- **React components:** PascalCase (`FestivalPosterEditor`, `FestivalPosterView`)

### API handlers
- Each file in `routes/api/` exports a single default `async (c: Context) => Response` handler
- Method dispatch is done via `if (c.req.method === "GET") { ... }` blocks within the same handler file
- Always return `c.json({ error: "..." }, statusCode)` for error cases
- Always return `c.json({ error: "Method not allowed" }, 405)` as the final fallback

### React pages
- Functional components only; hooks only (`useState`, `useEffect`, `useRef`)
- No external state management libraries
- Inline `onChange` handlers for form inputs — no controlled component abstractions
- Dynamic styles applied via inline `style` props (not Tailwind for computed values)
- Tailwind used for layout, spacing, colors, and responsive breakpoints (`lg:` prefix for desktop)

### TypeScript
- Hono `Context` type imported as `import type { Context } from "hono"`
- TypeScript inline type annotations on `useState` generics
- No separate `types/` or `interfaces/` directories — types are declared inline

### Storage paths (hardcoded)
Both API route files and the editor reference absolute paths on the zo.space server:
- `UPLOAD_DIR = "/home/workspace/Projects/festival-poster-app/assets"`
- `SESSIONS_DIR = "/home/workspace/Projects/festival-poster-app/sessions"`

When working locally, these paths will not exist. Keep this in mind when testing.

---

## Security Considerations

- **Path traversal:** `assets.ts` rejects any filename containing `..`
- **Unique filenames:** uploads use `randomBytes(16).toString("hex")` — no user-controlled filename is stored
- **No authentication:** sessions are public by ID; slugs are the only "privacy" for shared links
- **No input sanitisation beyond the above** — this is a low-stakes creative tool, not a multi-tenant app

Do not weaken the path traversal check in `assets.ts`. Do not expose raw filesystem paths in API responses.

---

## Development Workflow

There is no local dev server config bundled in this repo. The app runs on zo.space, which handles TypeScript compilation and hot-reloading automatically.

**To make changes:**
1. Edit files in `routes/api/` or `routes/pages/`
2. Commit and push to the appropriate branch
3. zo.space picks up changes on push

**No commands to run** — there are no test scripts, no lint scripts, no build scripts.

**Git workflow:**
- Feature branches follow the pattern `claude/<description>-<sessionId>`
- Push with `git push -u origin <branch-name>`

---

## Known Limitations / Future Work

- **Slug lookup is O(n):** `sessions-by-slug.ts` scans all session files; a slug-to-id index file would fix this at scale
- **No authentication:** anyone with a session ID can edit that session
- **No cleanup:** uploaded assets and sessions are never deleted automatically
- **Monolithic components:** `editor.tsx` (~686 lines) could be split into smaller focused components (header controls, background controls, tier editor, canvas preview)
- **Export:** current PNG export is "right-click → save"; a proper canvas-based export (html2canvas or similar) would improve UX
- **No tests:** the project has no test suite; adding Vitest or Jest would require adding a `package.json`
- **Hardcoded server paths:** `UPLOAD_DIR` and `SESSIONS_DIR` are absolute paths for the zo.space deployment; local development requires these directories to exist or the paths to be overridden
