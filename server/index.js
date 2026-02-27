require('dotenv').config();
const express = require('express');
const path = require('path');

// Initialize DB (creates tables + upload dir on first run)
require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../public')));

// Serve uploaded assets
app.use('/uploads', express.static(path.resolve(UPLOAD_DIR)));

// API routes
app.use('/api/assets', require('./routes/assets'));
app.use('/api/sessions', require('./routes/sessions'));

// Share view: any /p/* route serves view.html (slug read from URL by frontend)
app.get('/p/*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/view.html'));
});

app.listen(PORT, () => {
  console.log(`Festival Poster App running at http://localhost:${PORT}`);
});
