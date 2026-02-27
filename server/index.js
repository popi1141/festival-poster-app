require('dotenv').config();

const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || './uploads');

// Ensure uploads directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Parse JSON bodies
app.use(express.json());

// Serve uploaded assets
app.use('/uploads', express.static(UPLOAD_DIR));

// Serve frontend static files
app.use(express.static(path.join(__dirname, '..', 'public')));

// API routes
app.use('/api/assets', require('./routes/assets'));
app.use('/api/sessions', require('./routes/sessions'));

// Serve view.html for all /p/* routes (public share links)
app.get('/p/*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'view.html'));
});

// Fallback to index.html for the editor
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Festival Poster App running at http://localhost:${PORT}`);
});
