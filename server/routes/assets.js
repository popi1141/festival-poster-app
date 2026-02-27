require('dotenv').config();
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

const router = express.Router();
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || './uploads');

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, uuidv4() + ext);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp|svg/;
    const ok = allowed.test(path.extname(file.originalname).toLowerCase())
      && allowed.test(file.mimetype.split('/')[1]);
    cb(ok ? null : new Error('Only image files are allowed'), ok);
  },
});

// POST /api/assets/upload
router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  // Compute MD5 hash for deduplication
  const buf = fs.readFileSync(req.file.path);
  const hash = crypto.createHash('md5').update(buf).digest('hex');

  // Check for existing asset with same hash
  const existing = db.prepare('SELECT * FROM assets WHERE hash = ?').get(hash);
  if (existing) {
    fs.unlinkSync(req.file.path);
    return res.json({ id: existing.id, url: existing.url });
  }

  const id = uuidv4();
  const url = `/uploads/${req.file.filename}`;

  db.prepare('INSERT INTO assets (id, filename, original_name, url, hash) VALUES (?, ?, ?, ?, ?)')
    .run(id, req.file.filename, req.file.originalname, url, hash);

  res.json({ id, url });
});

module.exports = router;
