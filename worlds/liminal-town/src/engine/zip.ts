/**
 * Builds a loop's `.zip` (SPEC §6.12). Files are stored, not compressed: PNGs are compressed
 * already, and storing keeps the export fast. Each file is kept as a Blob, so the browser can
 * hold a big loop outside the page's own memory until it's downloaded.
 */
import { crc32 } from './crc32';

const LOCAL_HEADER = 0x04034b50;
const DIRECTORY_ENTRY = 0x02014b50;
const DIRECTORY_END = 0x06054b50;
// Zip 2.0, written as on Unix so that unzipping gives files their usual permissions.
const VERSION = 20;
const MADE_ON_UNIX = (3 << 8) | VERSION;
const FILE_MODE = 0o100644;
const FOLDER_MODE = 0o040755;
const DOS_FOLDER = 0x10;

// Plain zip stops here. Past it needs Zip64, which no loop this app makes comes near.
const MOST_BYTES = 0xffffffff;
const MOST_FILES = 0xffff;

/** The date and time as zip stores them: local time, to two seconds. */
function dosTime(date: Date): { time: number; day: number } {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    day: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

const ascii = (text: string): Uint8Array<ArrayBuffer> => {
  if (!/^[\x20-\x7e]+$/.test(text)) throw new Error(`"${text}" can't be a name inside a zip.`);
  return new TextEncoder().encode(text);
};

export class StoredZip {
  private readonly parts: BlobPart[] = [];
  private readonly directory: Uint8Array<ArrayBuffer>[] = [];
  private readonly time: number;
  private readonly day: number;
  private offset = 0;

  /** `modified` is the date every file inside will show. */
  constructor(modified: Date) {
    ({ time: this.time, day: this.day } = dosTime(modified));
  }

  get fileCount(): number {
    return this.directory.length;
  }

  /** A folder entry, so the folder exists even before its first file. Ends with `/`. */
  addFolder(name: string): void {
    if (!name.endsWith('/')) throw new Error('A folder name inside a zip ends with "/".');
    this.add(ascii(name), new Uint8Array(0), 0, ((FOLDER_MODE << 16) | DOS_FOLDER) >>> 0);
  }

  async addFile(name: string, data: Blob): Promise<void> {
    const bytes = new Uint8Array(await data.arrayBuffer());
    this.add(ascii(name), data, crc32(bytes), (FILE_MODE << 16) >>> 0, bytes.length);
  }

  /** The finished zip. The zip can't be added to afterwards. */
  toBlob(): Blob {
    const directorySize = this.directory.reduce((sum, entry) => sum + entry.length, 0);
    const end = new Uint8Array(22);
    const view = new DataView(end.buffer);
    view.setUint32(0, DIRECTORY_END, true);
    view.setUint16(8, this.fileCount, true);
    view.setUint16(10, this.fileCount, true);
    view.setUint32(12, directorySize, true);
    view.setUint32(16, this.offset, true);
    return new Blob([...this.parts, ...this.directory, end], { type: 'application/zip' });
  }

  private add(
    name: Uint8Array<ArrayBuffer>,
    data: Blob | Uint8Array<ArrayBuffer>,
    crc: number,
    attributes: number,
    size = data instanceof Blob ? data.size : data.length,
  ): void {
    const tooBig = this.offset + 30 + name.length + size + 46 * (this.fileCount + 1) > MOST_BYTES;
    if (tooBig || this.fileCount + 1 > MOST_FILES) {
      throw new Error('This loop is too big for one zip file. Make it shorter or smaller.');
    }

    const local = new Uint8Array(30 + name.length);
    const header = new DataView(local.buffer);
    header.setUint32(0, LOCAL_HEADER, true);
    header.setUint16(4, VERSION, true);
    // 6: no flags. 8: method 0, stored.
    header.setUint16(10, this.time, true);
    header.setUint16(12, this.day, true);
    header.setUint32(14, crc, true);
    header.setUint32(18, size, true);
    header.setUint32(22, size, true);
    header.setUint16(26, name.length, true);
    local.set(name, 30);

    const entry = new Uint8Array(46 + name.length);
    const listing = new DataView(entry.buffer);
    listing.setUint32(0, DIRECTORY_ENTRY, true);
    listing.setUint16(4, MADE_ON_UNIX, true);
    listing.setUint16(6, VERSION, true);
    listing.setUint16(12, this.time, true);
    listing.setUint16(14, this.day, true);
    listing.setUint32(16, crc, true);
    listing.setUint32(20, size, true);
    listing.setUint32(24, size, true);
    listing.setUint16(28, name.length, true);
    listing.setUint32(38, attributes, true);
    listing.setUint32(42, this.offset, true);
    entry.set(name, 46);

    this.parts.push(local, data);
    this.directory.push(entry);
    this.offset += local.length + size;
  }
}
