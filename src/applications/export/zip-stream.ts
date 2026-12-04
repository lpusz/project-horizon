import { Readable } from 'node:stream';
import { crc32, deflateRawSync } from 'node:zlib';

const SIG_LOCAL_HEADER = 0x04034b50;
const SIG_DATA_DESCRIPTOR = 0x08074b50;
const SIG_CENTRAL_HEADER = 0x02014b50;
const SIG_EOCD = 0x06054b50;

const VERSION_MADE_BY_UNIX = 0x0314;
const VERSION_NEEDED = 20;
const FLAG_UTF8 = 0x0800;
const FLAG_DATA_DESCRIPTOR = 0x0008;
const METHOD_STORE = 0;
const METHOD_DEFLATE = 8;
const UNIX_FILE_ATTRS = (0o100644 << 16) >>> 0;

type ZipBufferEntry = {
  kind: 'buffer';
  name: string;
  data: Buffer;
  modDate: Date;
};

type ZipStreamEntry = {
  kind: 'stream';
  name: string;
  open: () => Promise<Readable>;
  modDate: Date;
};

export type ZipEntry = ZipBufferEntry | ZipStreamEntry;

type CentralRecord = {
  nameBytes: Buffer;
  flags: number;
  method: number;
  dosTime: number;
  dosDate: number;
  crc: number;
  compressedSize: number;
  uncompressedSize: number;
  offset: number;
};

function toDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getUTCFullYear());
  const dosDate =
    ((year - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate();
  const dosTime =
    (date.getUTCHours() << 11) |
    (date.getUTCMinutes() << 5) |
    Math.floor(date.getUTCSeconds() / 2);
  return { dosTime, dosDate };
}

function localFileHeader(record: Omit<CentralRecord, 'offset'>): Buffer {
  const header = Buffer.alloc(30 + record.nameBytes.length);
  header.writeUInt32LE(SIG_LOCAL_HEADER, 0);
  header.writeUInt16LE(VERSION_NEEDED, 4);
  header.writeUInt16LE(record.flags, 6);
  header.writeUInt16LE(record.method, 8);
  header.writeUInt16LE(record.dosTime, 10);
  header.writeUInt16LE(record.dosDate, 12);
  header.writeUInt32LE(record.crc, 14);
  header.writeUInt32LE(record.compressedSize, 18);
  header.writeUInt32LE(record.uncompressedSize, 22);
  header.writeUInt16LE(record.nameBytes.length, 26);
  header.writeUInt16LE(0, 28);
  record.nameBytes.copy(header, 30);
  return header;
}

function dataDescriptor(crc: number, compressed: number, size: number): Buffer {
  const desc = Buffer.alloc(16);
  desc.writeUInt32LE(SIG_DATA_DESCRIPTOR, 0);
  desc.writeUInt32LE(crc, 4);
  desc.writeUInt32LE(compressed, 8);
  desc.writeUInt32LE(size, 12);
  return desc;
}

function centralDirectoryHeader(record: CentralRecord): Buffer {
  const header = Buffer.alloc(46 + record.nameBytes.length);
  header.writeUInt32LE(SIG_CENTRAL_HEADER, 0);
  header.writeUInt16LE(VERSION_MADE_BY_UNIX, 4);
  header.writeUInt16LE(VERSION_NEEDED, 6);
  header.writeUInt16LE(record.flags, 8);
  header.writeUInt16LE(record.method, 10);
  header.writeUInt16LE(record.dosTime, 12);
  header.writeUInt16LE(record.dosDate, 14);
  header.writeUInt32LE(record.crc, 16);
  header.writeUInt32LE(record.compressedSize, 20);
  header.writeUInt32LE(record.uncompressedSize, 24);
  header.writeUInt16LE(record.nameBytes.length, 28);
  header.writeUInt16LE(0, 30);
  header.writeUInt16LE(0, 32);
  header.writeUInt16LE(0, 34);
  header.writeUInt16LE(0, 36);
  header.writeUInt32LE(UNIX_FILE_ATTRS, 38);
  header.writeUInt32LE(record.offset, 42);
  record.nameBytes.copy(header, 46);
  return header;
}

function endOfCentralDirectory(
  count: number,
  centralSize: number,
  centralOffset: number,
): Buffer {
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(SIG_EOCD, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(count, 8);
  eocd.writeUInt16LE(count, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(centralOffset, 16);
  eocd.writeUInt16LE(0, 20);
  return eocd;
}

async function* writeBufferEntry(
  entry: ZipBufferEntry,
  offset: number,
): AsyncGenerator<Buffer, CentralRecord> {
  const nameBytes = Buffer.from(entry.name, 'utf8');
  const { dosTime, dosDate } = toDosDateTime(entry.modDate);
  const crc = crc32(entry.data) >>> 0;
  const compressed = deflateRawSync(entry.data);
  const header = localFileHeader({
    nameBytes,
    flags: FLAG_UTF8,
    method: METHOD_DEFLATE,
    dosTime,
    dosDate,
    crc,
    compressedSize: compressed.length,
    uncompressedSize: entry.data.length,
  });
  yield header;
  yield compressed;
  return {
    nameBytes,
    flags: FLAG_UTF8,
    method: METHOD_DEFLATE,
    dosTime,
    dosDate,
    crc,
    compressedSize: compressed.length,
    uncompressedSize: entry.data.length,
    offset,
  };
}

async function* writeStreamEntry(
  entry: ZipStreamEntry,
  offset: number,
): AsyncGenerator<Buffer, CentralRecord> {
  const nameBytes = Buffer.from(entry.name, 'utf8');
  const { dosTime, dosDate } = toDosDateTime(entry.modDate);
  const flags = FLAG_UTF8 | FLAG_DATA_DESCRIPTOR;
  const stream = await entry.open();
  yield localFileHeader({
    nameBytes,
    flags,
    method: METHOD_STORE,
    dosTime,
    dosDate,
    crc: 0,
    compressedSize: 0,
    uncompressedSize: 0,
  });

  let crc = 0;
  let size = 0;
  for await (const raw of stream) {
    const chunk = Buffer.isBuffer(raw) ? raw : Buffer.from(raw as Uint8Array);
    crc = crc32(chunk, crc) >>> 0;
    size += chunk.length;
    yield chunk;
  }

  yield dataDescriptor(crc, size, size);
  return {
    nameBytes,
    flags,
    method: METHOD_STORE,
    dosTime,
    dosDate,
    crc,
    compressedSize: size,
    uncompressedSize: size,
    offset,
  };
}

async function* generateZip(entries: ZipEntry[]): AsyncGenerator<Buffer> {
  const records: CentralRecord[] = [];
  let offset = 0;

  for (const entry of entries) {
    const gen =
      entry.kind === 'buffer'
        ? writeBufferEntry(entry, offset)
        : writeStreamEntry(entry, offset);
    while (true) {
      const next = await gen.next();
      if (next.done) {
        records.push(next.value);
        break;
      }
      offset += next.value.length;
      yield next.value;
    }
  }

  const centralOffset = offset;
  let centralSize = 0;
  for (const record of records) {
    const header = centralDirectoryHeader(record);
    centralSize += header.length;
    yield header;
  }
  yield endOfCentralDirectory(records.length, centralSize, centralOffset);
}

// Streams a standards-compliant ZIP 2.0 archive (UTF-8 filenames, DEFLATE for JSON/CSV/README,
// streaming STORE with data descriptors for binary attachments).
export function createZipStream(entries: ZipEntry[]): Readable {
  return Readable.from(generateZip(entries));
}
