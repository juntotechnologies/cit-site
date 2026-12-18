/** Reads a stored (uncompressed) ZIP from its central directory, so tests can check what a writer wrote. */
const DECODER = new TextDecoder();

function centralEntry(view, bytes, offset) {
  const nameLength = view.getUint16(offset + 28, true);
  const extraLength = view.getUint16(offset + 30, true);
  const commentLength = view.getUint16(offset + 32, true);
  const entry = { signature: view.getUint32(offset, true), method: view.getUint16(offset + 10, true), crc: view.getUint32(offset + 16, true), size: view.getUint32(offset + 24, true), localOffset: view.getUint32(offset + 42, true) };
  entry.name = DECODER.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
  return { entry, next: offset + 46 + nameLength + extraLength + commentLength };
}

function localData(view, bytes, entry) {
  const start = entry.localOffset + 30 + view.getUint16(entry.localOffset + 26, true) + view.getUint16(entry.localOffset + 28, true);
  return { localSignature: view.getUint32(entry.localOffset, true), data: bytes.subarray(start, start + entry.size) };
}

/** The ZIP's end record and its entries: [{ name, method, crc, size, data, text }]. */
export function readZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.byteLength - 22;
  const record = { signature: view.getUint32(end, true), count: view.getUint16(end + 10, true), size: view.getUint32(end + 12, true), offset: view.getUint32(end + 16, true) };
  const entries = [];
  let offset = record.offset;
  for (let index = 0; index < record.count; index += 1) {
    const { entry, next } = centralEntry(view, bytes, offset);
    const local = localData(view, bytes, entry);
    entries.push({ ...entry, ...local, text: DECODER.decode(local.data) });
    offset = next;
  }
  return { record, entries };
}
