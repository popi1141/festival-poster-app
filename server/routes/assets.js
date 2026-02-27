const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

const router = express.Router();

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || './uploads');

// Ensure uploads directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Use memory storage so we can hash before writing
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
});

router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    const buf = req.file.buffer;
    const hash = crypto.createHash('md5').update(buf).digest('hex');

    // Dedup by MD5 hash
    const existing = db.prepare('SELECT id, url FROM assets WHERE hash = ?').get(hash);
    if (existing) {
      return res.json({ id: existing.id, url: existing.url });
    }

    // Write file with hash-based name to guarantee uniqueness + dedup on disk
    const ext = path.extname(req.file.originalname).toLowerCase() || '.bin';
    const filename = `${hash}${ext}`;
    const filepath = path.join(UPLOAD_DIR, filename);

    await fs.promises.writeFile(filepath, buf);

    const id = uuidv4();
    const url = `/uploads/${filename}`;

    db.prepare(
      'INSERT INTO assets (id, filename, original_name, url, hash) VALUES (?, ?, ?, ?, ?)'
    ).run(id, filename, req.file.originalname, url, hash);

    res.json({ id, url });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Upload failed' });
  }
});

module.exports = router;
