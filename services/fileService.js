const fs = require('fs/promises');
const path = require('path');

function isPathSafe(baseDir, filename) {
  const resolvedPath = path.resolve(baseDir, filename);
  return resolvedPath.startsWith(path.resolve(baseDir) + path.sep);
}

async function getFileStats(baseDir, filename) {
  if (!isPathSafe(baseDir, filename)) {
    throw new Error('Path Traversal detected');
  }
  const fullPath = path.resolve(baseDir, filename);
  try {
    const stats = await fs.stat(fullPath);
    if (!stats.isFile()) throw new Error('Not a file');
    return { fullPath, stats };
  } catch (err) {
    if (err.code === 'ENOENT') throw new Error('File not found');
    throw err;
  }
}

function getMimeType(filename) {
  const ext = path.extname(filename).toLowerCase();
  const types = {
    '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg',
    '.txt': 'text/plain', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png'
  };
  return types[ext] || 'application/octet-stream';
}

async function getDirectoryFiles(dirPath) {
  const resolvedDir = path.resolve(dirPath);
  const entries = await fs.readdir(resolvedDir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isFile()) {
      const stats = await fs.stat(path.join(resolvedDir, entry.name));
      files.push({ name: entry.name, size: stats.size });
    }
  }
  return files;
}

module.exports = { isPathSafe, getFileStats, getMimeType, getDirectoryFiles };
