const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'history-auto-prune.zip');
const entries = [
  'manifest.json',
  'service_worker.js',
  'README.md',
  'icons/icon16.svg',
  'icons/icon32.svg',
  'icons/icon48.svg',
  'icons/icon128.svg'
];

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUInt16LE(value) {
  const buffer = Buffer.alloc(2);
  buffer.writeUInt16LE(value);
  return buffer;
}

function writeUInt32LE(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32LE(value);
  return buffer;
}

function dosDateTime(date) {
  const year = Math.max(date.getFullYear(), 1980);
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { dosDate, dosTime };
}

const localParts = [];
const centralParts = [];
let offset = 0;

for (const entry of entries) {
  const absolutePath = path.join(root, entry);
  const data = fs.readFileSync(absolutePath);
  const compressed = zlib.deflateRawSync(data, { level: 9 });
  const name = Buffer.from(entry, 'utf8');
  const checksum = crc32(data);
  const { dosDate, dosTime } = dosDateTime(fs.statSync(absolutePath).mtime);

  const localHeader = Buffer.concat([
    writeUInt32LE(0x04034b50),
    writeUInt16LE(20),
    writeUInt16LE(0x0800),
    writeUInt16LE(8),
    writeUInt16LE(dosTime),
    writeUInt16LE(dosDate),
    writeUInt32LE(checksum),
    writeUInt32LE(compressed.length),
    writeUInt32LE(data.length),
    writeUInt16LE(name.length),
    writeUInt16LE(0),
    name
  ]);

  localParts.push(localHeader, compressed);

  const centralHeader = Buffer.concat([
    writeUInt32LE(0x02014b50),
    writeUInt16LE(20),
    writeUInt16LE(20),
    writeUInt16LE(0x0800),
    writeUInt16LE(8),
    writeUInt16LE(dosTime),
    writeUInt16LE(dosDate),
    writeUInt32LE(checksum),
    writeUInt32LE(compressed.length),
    writeUInt32LE(data.length),
    writeUInt16LE(name.length),
    writeUInt16LE(0),
    writeUInt16LE(0),
    writeUInt16LE(0),
    writeUInt16LE(0),
    writeUInt32LE(0),
    writeUInt32LE(offset),
    name
  ]);
  centralParts.push(centralHeader);
  offset += localHeader.length + compressed.length;
}

const centralDirectory = Buffer.concat(centralParts);
const endOfCentralDirectory = Buffer.concat([
  writeUInt32LE(0x06054b50),
  writeUInt16LE(0),
  writeUInt16LE(0),
  writeUInt16LE(entries.length),
  writeUInt16LE(entries.length),
  writeUInt32LE(centralDirectory.length),
  writeUInt32LE(offset),
  writeUInt16LE(0)
]);

fs.writeFileSync(output, Buffer.concat([...localParts, centralDirectory, endOfCentralDirectory]));
console.log(`Wrote ${output}`);
