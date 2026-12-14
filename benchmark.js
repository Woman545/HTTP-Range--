const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { pipeline } = require('stream/promises');

const TMP_DIR = path.join(__dirname, 'tmp');
if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });

const getMemoryMb = () => (process.memoryUsage().rss / 1024 / 1024).toFixed(2);

async function generateBigFile(filePath, sizeMB = 50) {
  console.log(`Генерация файла ${sizeMB} МБ...`);
  const writeStream = fs.createWriteStream(filePath);
  const line = 'A'.repeat(1023) + '\n';
  const linesToWrite = sizeMB * 1024;
  
  for (let i = 0; i < linesToWrite; i++) {
    const canWrite = writeStream.write(line);
    if (!canWrite) {
      await new Promise(resolve => writeStream.once('drain', resolve));
    }
  }
  writeStream.end();
  await new Promise(resolve => writeStream.on('finish', resolve));
  console.log('Файл успешно сгенерирован.\n');
}

async function runBenchmark() {
  const srcPath = path.join(TMP_DIR, 'big.log');
  const bufferDestPath = path.join(TMP_DIR, 'big-buffer.gz');
  const streamDestPath = path.join(TMP_DIR, 'big-stream.gz');

  await generateBigFile(srcPath, 50);

  console.log('--- Тест буферизации (fs.promises.readFile) ---');
  const memBeforeBuffer = getMemoryMb();
  const timeBeforeBuffer = process.hrtime.bigint();

  const fileBuffer = await fs.promises.readFile(srcPath);
  const gzippedBuffer = zlib.gzipSync(fileBuffer);
  await fs.promises.writeFile(bufferDestPath, gzippedBuffer);

  const timeAfterBuffer = process.hrtime.bigint();
  const memAfterBuffer = getMemoryMb();
  console.log(`Время: ${(Number(timeAfterBuffer - timeBeforeBuffer) / 1e6).toFixed(2)} мс`);
  console.log(`Память: ${memBeforeBuffer} МБ -> ${memAfterBuffer} МБ (Пик: +${(memAfterBuffer - memBeforeBuffer).toFixed(2)} МБ)\n`);

  console.log('--- Тест потоков (pipeline) ---');
  const memBeforeStream = getMemoryMb();
  const timeBeforeStream = process.hrtime.bigint();

  await pipeline(
    fs.createReadStream(srcPath),
    zlib.createGzip(),
    fs.createWriteStream(streamDestPath)
  );

  const timeAfterStream = process.hrtime.bigint();
  const memAfterStream = getMemoryMb();
  console.log(`Время: ${(Number(timeAfterStream - timeBeforeStream) / 1e6).toFixed(2)} мс`);
  console.log(`Память: ${memBeforeStream} МБ -> ${memAfterStream} МБ (Пик: +${(memAfterStream - memBeforeStream).toFixed(2)} МБ)\n`);

  console.log(`Размер big-buffer.gz: ${(fs.statSync(bufferDestPath).size / 1024 / 1024).toFixed(2)} МБ`);
  console.log(`Размер big-stream.gz: ${(fs.statSync(streamDestPath).size / 1024 / 1024).toFixed(2)} МБ`);
}

runBenchmark().catch(console.error);