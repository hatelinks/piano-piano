import Dexie, { type Table } from 'dexie';
import type { Take } from '../core/recording/script';
import type { MicReport } from '../platform/microphone';

export interface Recording {
  takeId: string;
  partId: string;
  createdAt: string;
  sampleRate: number;
  pcm: ArrayBuffer;
  peak: number;
  take: Take;
  mic: MicReport;
  device: string;
}

class Store extends Dexie {
  recordings!: Table<Recording, string>;
  constructor() {
    super('piano-piano-recordings');
    this.version(1).stores({ recordings: 'takeId, partId' });
  }
}

const db = new Store();

export const saveRecording = (r: Recording): Promise<unknown> => db.recordings.put(r);
export const loadRecording = (takeId: string): Promise<Recording | undefined> => db.recordings.get(takeId);
export const loadPart = (partId: string): Promise<Recording[]> => db.recordings.where('partId').equals(partId).toArray();
export const recordedIds = async (): Promise<Set<string>> => new Set((await db.recordings.toCollection().primaryKeys()) as string[]);
export const clearRecordings = (): Promise<void> => db.recordings.clear();
