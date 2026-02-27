# Festival Poster Generator

A self-contained web app for creating festival event posters with live preview and export functionality.

## Features

- **5:4 aspect ratio poster canvas** with live preview
- **Header configuration**: dates, venue, logo upload
- **Tiered lineup grid**: add multiple tiers with artist images and names
- **Customizable background**: image upload with color overlay and opacity control
- **Typography controls**: font selection and color customization
- **Artist card spanning**: configure column span (1-3) for flexible layouts
- **Export**: download as high-quality PNG
- **Sharing**: generate public share links for read-only poster views

## Tech Stack

- **Frontend**: React (via zo.space pages)
- **Backend**: Hono API routes (via zo.space)
- **Storage**: File-based (assets + JSON sessions)
- **Styling**: Tailwind CSS with custom gradients

## Hosted on zo.space

This app is built using [zo.space](https://zo.space) routes:

### API Routes
- `POST /api/festival-poster/upload` - Upload images
- `GET /api/festival-poster/assets/:filename` - Serve uploaded assets
- `POST /api/festival-poster/sessions` - Create new poster session
- `GET /api/festival-poster/sessions/:id` - Load session by ID
- `PUT /api/festival-poster/sessions/:id` - Update session (auto-save)
- `GET /api/festival-poster/sessions/by-slug/:slug` - Load by public slug

### Pages
- `/festival-poster` - Main editor interface
- `/festival-poster/view/:slug` - Public read-only poster view

## Session Structure

Sessions are stored as JSON files in `sessions/` with this structure:

```json
{
  "id": "uuid",
  "slug": "8-char-slug",
  "created_at": "ISO timestamp",
  "updated_at": "ISO timestamp",
  "config": {
    "header": {
      "dates": "May 2 – 3, 2025",
      "venue": "Venue Name",
      "logo_url": "/api/festival-poster/assets/abc123.png"
    },
    "background": {
      "image_url": "/api/festival-poster/assets/def456.jpg",
      "overlay_color": "#000000",
      "overlay_opacity": 0.4
    },
    "typography": {
      "font_family": "Bebas Neue",
      "header_color": "#ffffff",
      "tier_label_color": "#ffffff",
      "artist_name_bg": "#000000",
      "artist_name_color": "#ffffff"
    },
    "tiers": [
      {
        "id": "tier-uuid",
        "label": "Headliners",
        "height": 200,
        "rows": [
          {
            "artists": [
              {
                "id": "artist-uuid",
                "name": "Artist Name",
                "image_url": "/api/festival-poster/assets/ghi789.jpg",
                "col_span": 3
              }
            ]
          }
        ]
      }
    ]
  }
}
```

## Development

This app runs entirely on zo.space. To deploy:

1. Copy the API routes to your zo.space instance
2. Copy the page routes to your zo.space instance
3. Ensure `assets/` and `sessions/` directories exist on your zo server

## License

MIT
