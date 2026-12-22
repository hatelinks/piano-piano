import type { NetLayer, NetWeights } from './net';

export interface PackedLayer { inputs: number; outputs: number; weights: string; bias: string }

const unpack = (text: string): Float32Array => {
  const raw = atob(text);
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  return new Float32Array(bytes.buffer);
};

export const unpackWeights = (packed: PackedLayer[][]): NetWeights =>
  packed.map((net) => net.map((l): NetLayer => ({ ...l, weights: unpack(l.weights), bias: unpack(l.bias) })));
