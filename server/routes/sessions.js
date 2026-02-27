const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { nanoid } = require('nanoid');
const db = require('../db');

const router = express.Router();

function getDefaultConfig() {
  return {
    name: 'My Festival Poster',
    aspect_ratio: '3/4',
    header: {
      dates: '',
      venue: '',
      logo_url: null,
    },
    background: {
      type: 'solid',
      image_url: null,
      focus_x: 50,
      focus_y: 50,
      gradient_type: 'linear',
      gradient_angle: 135,
      gradient_stops: [
        { color: '#1a1a2e', position: 0 },
        { color: '#e94560', position: 100 },
      ],
      solid_color: '#1a1a2e',
      overlay_color: '#000000',
      overlay_opacity: 0.4,
    },
    typography: {
      font_family: 'Bebas Neue',
      header_text_color: '#ffffff',
      tier_label_color: '#ffffff',
      artist_name_text_color: '#ffffff',
      artist_name_visible: true,
    },
    tiers: [],
  };
}

// POST /api/sessions — Create new session
router.post('/', (req, res) => {
  const id = uuidv4();
  const slug = nanoid(8);
  const config = getDefaultConfig();

  db.prepare('INSERT INTO sessions (id, slug, config) VALUES (?, ?, ?)')
    .run(id, slug, JSON.stringify(config));

  res.json({ id, slug });
});

// PUT /api/sessions/:id — Update config
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { config } = req.body;

  if (!config) {
    return res.status(400).json({ error: 'config is required' });
  }

  const result = db.prepare(`
    UPDATE sessions
    SET config = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(JSON.stringify(config), id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Session not found' });
  }

  res.json({ ok: true });
});

// GET /api/sessions/:slug — Fetch session by public slug
router.get('/:slug', (req, res) => {
  const { slug } = req.params;

  const row = db.prepare('SELECT * FROM sessions WHERE slug = ?').get(slug);
  if (!row) {
    return res.status(404).json({ error: 'Session not found' });
  }

  res.json({
    id: row.id,
    slug: row.slug,
    config: JSON.parse(row.config),
    created_at: row.created_at,
    updated_at: row.updated_at,
  });
});

module.exports = router;
