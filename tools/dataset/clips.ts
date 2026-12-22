import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { decodeWav, type WavData } from '../../src/core/input/wav';

export interface ClipNote { midi: number; on: number; off: number; vel: number }
export interface ClipEvent { t: number; expected: number[]; played: number[]; kind: string; notes: ClipNote[] }
export interface Clip {
  name: string; split: string; instrument: string; condition: string; mode: string;
  pedal: boolean; a4: number; calibration: boolean; events: ClipEvent[];
}

export function listClips(dir: string, filter: (c: Clip) => boolean): Clip[] {
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Clip).filter(filter);
}

export function readWav(path: string): WavData {
  const b = readFileSync(path);
  return decodeWav(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
}
