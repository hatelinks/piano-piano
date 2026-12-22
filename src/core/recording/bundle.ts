import { encodeWav16 } from '../input/wav';
import type { Split, Take } from './script';
import { makeZip, type ZipEntry } from './zip';

export interface BundleItem { take: Take; sampleRate: number; pcm: ArrayBuffer; createdAt: string; peak: number; mic: unknown; device: string }

/** Архив одной части: отдельно для настройки и отдельно отложенные записи. */
export function bundle(items: readonly BundleItem[], split: Split, setup: unknown): Uint8Array<ArrayBuffer> | null {
  const chosen = items.filter((i) => i.take.split === split);
  if (!chosen.length) return null;
  const files: ZipEntry[] = chosen.map((i) => ({ name: `${i.take.id}.wav`, data: new Uint8Array(encodeWav16(new Int16Array(i.pcm), i.sampleRate)) }));
  const manifest = {
    format: 'piano-piano-recordings', version: 1, split, setup,
    takes: chosen.map(({ pcm: _pcm, ...rest }) => ({ file: `${rest.take.id}.wav`, ...rest })),
  };
  files.push({ name: 'manifest.json', data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)) });
  return makeZip(files);
}
