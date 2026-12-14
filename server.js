const express = require('express');
const path = require('path');
const { getDirectoryFiles } = require('./services/fileService');
const { streamFile } = require('./services/streamService');
const { createArchive } = require('./services/archiveService');

const app = express();
const PORT = process.env.PORT || 3000;

const MEDIA_DIR = path.join(__dirname, 'media');
const FILES_DIR = path.join(__dirname, 'files');

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/media', async (req, res) => {
  try {
    const files = await getDirectoryFiles(MEDIA_DIR);
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read media directory' });
  }
});

app.get('/api/files', async (req, res) => {
  try {
    const files = await getDirectoryFiles(FILES_DIR);
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read files directory' });
  }
});

app.get('/api/stream/:filename', (req, res) => {
  streamFile(req, res, MEDIA_DIR, req.params.filename);
});

app.get('/api/archive', (req, res) => {
  createArchive(req, res, FILES_DIR, req.query.files);
});

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});