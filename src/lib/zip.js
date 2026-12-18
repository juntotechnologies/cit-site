/** Writes a ZIP archive with stored (uncompressed) entries. The Excel writer packs its parts with it, in the build and in the browser. */
const ENCODER = new TextEncoder();
const LOCAL_SIG = 0x04034b50;
const CENTRAL_SIG = 0x02014b50;
const END_SIG = 0x06054b50;
const VERSION = 20;
const UTF8_NAMES = 0x0800;
const DOS_DATE_1980 = (1 << 5) | 1;

function tableEntry(_, n) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
}

const CRC_TABLE = Array.from({ length: 256 }, tableEntry);

/** The CRC-32 checksum of the bytes, as ZIP stores it. */
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function addSize(total, field) {
  return total + field[0];
}

function writeField(view, offset, [size, value]) {
  if (size === 2) view.setUint16(offset, value, true);
  else view.setUint32(offset, value, true);
  return offset + size;
}

/** Little-endian bytes from [[size, value], ...], each size 2 or 4. */
function fieldBytes(fields) {
  const view = new DataView(new ArrayBuffer(fields.reduce(addSize, 0)));
  fields.reduce(writeField.bind(null, view), 0);
  return new Uint8Array(view.buffer);
}

function addLength(total, part) {
  return total + part.length;
}

function copyPart(out, offset, part) {
  out.set(part, offset);
  return offset + part.length;
}

function concat(parts) {
  const out = new Uint8Array(parts.reduce(addLength, 0));
  parts.reduce(copyPart.bind(null, out), 0);
  return out;
}

function prepared(file) {
  const data = typeof file.data === "string" ? ENCODER.encode(file.data) : file.data;
  return { name: ENCODER.encode(file.name), data, crc: crc32(data) };
}

/** The fields the local and the central header share: version needed to extra length. */
function sharedFields(entry) {
  const size = entry.data.length;
  return [[2, VERSION], [2, UTF8_NAMES], [2, 0], [2, 0], [2, DOS_DATE_1980], [4, entry.crc], [4, size], [4, size], [2, entry.name.length], [2, 0]];
}

function localPart(entry) {
  return concat([fieldBytes([[4, LOCAL_SIG], ...sharedFields(entry)]), entry.name, entry.data]);
}

function centralHeader(offsets, entry, index) {
  const tail = [[2, 0], [2, 0], [2, 0], [4, 0], [4, offsets[index]]];
  return concat([fieldBytes([[4, CENTRAL_SIG], [2, VERSION], ...sharedFields(entry), ...tail]), entry.name]);
}

function runningOffsets(offsets, part) {
  return [...offsets, offsets[offsets.length - 1] + part.length];
}

function endRecord(count, size, offset) {
  return fieldBytes([[4, END_SIG], [2, 0], [2, 0], [2, count], [2, count], [4, size], [4, offset], [2, 0]]);
}

/** A ZIP of the files ([{ name, data }], data as text or bytes), every entry stored. */
export function zipStore(files) {
  const entries = files.map(prepared);
  const locals = entries.map(localPart);
  const offsets = locals.reduce(runningOffsets, [0]);
  const central = concat(entries.map(centralHeader.bind(null, offsets)));
  return concat([...locals, central, endRecord(entries.length, central.length, offsets[entries.length])]);
}
