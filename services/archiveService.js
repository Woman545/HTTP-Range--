const archiver = require('archiver');
const { getFileStats } = require('./fileService');

async function createArchive(req, res, baseDir, filesParam) {
  if (!filesParam) return res.status(400).json({ error: 'No files specified' });

  const fileNames = Array.isArray(filesParam) ? filesParam : [filesParam];
  if (fileNames.length === 0) return res.status(400).json({ error: 'No files specified' });

  const filesToArchive = [];
  for (const filename of fileNames) {
    try {
      const { fullPath, stats } = await getFileStats(baseDir, filename);
      filesToArchive.push({ fullPath, filename, size: stats.size });
    } catch (err) {
      if (err.message === 'Path Traversal detected') return res.status(400).json({ error: `Invalid filename: ${filename}` });
      if (err.message === 'File not found' || err.code === 'ENOENT') return res.status(404).json({ error: `File not found: ${filename}` });
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="bundle.zip"');

  const archive = archiver('zip', { zlib: { level: 9 } });

  archive.on('error', (err) => {
    console.error('Ошибка архивации:', err);
    if (!res.headersSent) res.status(500).json({ error: 'Ошибка сборки архива' });
    else res.end();
  });

  req.on('close', () => {
    if (!archive.finalized) archive.abort();
  });

  archive.pipe(res);

  for (const file of filesToArchive) {
    archive.file(file.fullPath, { name: file.filename });
  }

  const manifestContent = `Дата сборки: ${new Date().toISOString()}\nФайлы:\n${filesToArchive.map(f => `- ${f.filename} (${f.size} байт)`).join('\n')}`;
  archive.append(manifestContent, { name: 'manifest.txt' });

  await archive.finalize();
}

module.exports = { createArchive };