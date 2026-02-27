const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { nanoid } = require('nanoid');
const db = require('../db');

const router = express.Router();

// POST /api/sessions — create new session
router.post('/', (req, res) => {
  try {
    const id = uuidv4();
    const slug = nanoid(8);

    const defaultConfig = {
      name: 'My Festival Poster',
      aspect_ratio: '3/4',
      header: { dates: '', venue: '', logo_url: '' },
      background: {
        type: 'solid',
        image_url: '',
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
        font_family: 'Inter',
        header_text_color: '#ffffff',
        tier_label_color: '#ffffff',
        artist_name_text_color: '#ffffff',
        artist_name_visible: true,
      },
      tiers: [],
    };

    const config = req.body && req.body.config ? req.body.config : defaultConfig;

    db.prepare(
      'INSERT INTO sessions (id, slug, config) VALUES (?, ?, ?)'
    ).run(id, slug, JSON.stringify(config));

    res.json({ id, slug, config });
  } catch (err) {
    console.error('Create session error:', err);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

// PUT /api/sessions/:id — update session config
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { config } = req.body;

    if (!config) {
      return res.status(400).json({ error: 'config is required' });
    }

    const result = db.prepare(
      "UPDATE sessions SET config = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(JSON.stringify(config), id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('Update session error:', err);
    res.status(500).json({ error: 'Failed to update session' });
  }
});

// GET /api/sessions/:slug — fetch session by public slug
router.get('/:slug', (req, res) => {
  try {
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
  } catch (err) {
    console.error('Get session error:', err);
    res.status(500).json({ error: 'Failed to load session' });
  }
});

module.exports = router;
