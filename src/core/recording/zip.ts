export interface ZipEntry { name: string; data: Uint8Array }

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Собирает ZIP без сжатия: звук почти не сжимается, а так быстрее и проще. */
export function makeZip(entries: readonly ZipEntry[]): Uint8Array<ArrayBuffer> {
  const names = entries.map((e) => new TextEncoder().encode(e.name));
  const size = entries.reduce((s, e, i) => s + 30 + 46 + 2 * names[i]!.length + e.data.length, 22);
  const out = new Uint8Array(size);
  const v = new DataView(out.buffer);
  const offsets: number[] = [];
  const crcs = entries.map((e) => crc32(e.data));
  let p = 0;
  // Общая часть локального и центрального заголовков.
  const fields = (at: number, i: number): void => {
    v.setUint16(at, 20, true);
    v.setUint16(at + 2, 0x0800, true); // имена в UTF-8
    v.setUint16(at + 8, 0x21, true); // дата 1980-01-01: настоящая хранится в manifest.json
    v.setUint32(at + 10, crcs[i]!, true);
    v.setUint32(at + 14, entries[i]!.data.length, true);
    v.setUint32(at + 18, entries[i]!.data.length, true);
    v.setUint16(at + 22, names[i]!.length, true);
  };
  entries.forEach((e, i) => {
    offsets.push(p);
    v.setUint32(p, 0x04034b50, true);
    fields(p + 4, i);
    out.set(names[i]!, p + 30);
    out.set(e.data, p + 30 + names[i]!.length);
    p += 30 + names[i]!.length + e.data.length;
  });
  const start = p;
  entries.forEach((_, i) => {
    v.setUint32(p, 0x02014b50, true);
    v.setUint16(p + 4, 20, true);
    fields(p + 6, i);
    v.setUint32(p + 42, offsets[i]!, true);
    out.set(names[i]!, p + 46);
    p += 46 + names[i]!.length;
  });
  v.setUint32(p, 0x06054b50, true);
  v.setUint16(p + 8, entries.length, true);
  v.setUint16(p + 10, entries.length, true);
  v.setUint32(p + 12, p - start, true);
  v.setUint32(p + 16, start, true);
  return out;
}
