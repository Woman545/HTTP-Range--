const fs = require('fs');
const { pipeline } = require('stream/promises');
const { getFileStats, getMimeType } = require('./fileService');

const CHUNK_SIZE = 1024 * 1024;

async function streamFile(req, res, baseDir, filename) {
  try {
    const { fullPath, stats } = await getFileStats(baseDir, filename);
    const fileSize = stats.size;
    const mimeType = getMimeType(filename);
    const rangeHeader = req.headers.range;

    if (rangeHeader) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
      if (!match) {
        res.set('Content-Range', `bytes */${fileSize}`);
        return res.status(416).send('Range Not Satisfiable');
      }

      const start = Number(match[1]);
      const requestedEnd = match[2] ? Number(match[2]) : start + CHUNK_SIZE - 1;
      const end = Math.min(requestedEnd, fileSize - 1);

      if (start >= fileSize || start > end) {
        res.set('Content-Range', `bytes */${fileSize}`);
        return res.status(416).send('Range Not Satisfiable');
      }

      const contentLength = end - start + 1;

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': contentLength,
        'Content-Type': mimeType
      });

      const stream = fs.createReadStream(fullPath, { start, end });
      req.on('close', () => stream.destroy());
      await pipeline(stream, res);
    } else {
      res.writeHead(200, {
        'Accept-Ranges': 'bytes',
        'Content-Length': fileSize,
        'Content-Type': mimeType
      });

      const stream = fs.createReadStream(fullPath);
      req.on('close', () => stream.destroy());
      await pipeline(stream, res);
    }
  } catch (err) {
    if (err.message === 'Path Traversal detected') return res.status(400).json({ error: 'Invalid filename' });
    if (err.message === 'File not found' || err.code === 'ENOENT') return res.status(404).json({ error: 'File not found' });
    
    console.error('Stream error:', err);
    if (!res.headersSent) res.status(500).json({ error: 'Internal server error' });
    else res.end();
  }
}

module.exports = { streamFile };