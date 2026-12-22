export interface WavData {
  sampleRate: number;
  samples: Float32Array;
}

/** Читает WAV (PCM 16/24/32 или float 32), сводит каналы в один. */
export function decodeWav(buffer: ArrayBuffer): WavData {
  const v = new DataView(buffer);
  const tag = (o: number): string => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (buffer.byteLength < 44 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('Это не WAV-файл');
  let format = 0, channels = 0, sampleRate = 0, bits = 0;
  for (let o = 12; o + 8 <= buffer.byteLength; ) {
    const id = tag(o);
    const size = v.getUint32(o + 4, true);
    const body = o + 8;
    if (id === 'fmt ') {
      format = v.getUint16(body, true);
      channels = v.getUint16(body + 2, true);
      sampleRate = v.getUint32(body + 4, true);
      bits = v.getUint16(body + 14, true);
      if (format === 0xfffe) format = v.getUint16(body + 24, true);
    } else if (id === 'data') {
      if (!channels || !sampleRate) break;
      const bytes = bits / 8;
      const read =
        format === 3 && bits === 32 ? (p: number) => v.getFloat32(p, true)
        : format === 1 && bits === 16 ? (p: number) => v.getInt16(p, true) / 0x8000
        : format === 1 && bits === 24 ? (p: number) => ((v.getInt8(p + 2) << 16) | v.getUint16(p, true)) / 0x800000
        : format === 1 && bits === 32 ? (p: number) => v.getInt32(p, true) / 0x80000000
        : null;
      if (!read) throw new Error('Такой вид WAV не поддерживается: нужен PCM 16, 24, 32 бит или float');
      const frames = Math.floor(Math.min(size, buffer.byteLength - body) / (bytes * channels));
      const samples = new Float32Array(frames);
      for (let i = 0; i < frames; i++) {
        let s = 0;
        for (let c = 0; c < channels; c++) s += read(body + (i * channels + c) * bytes);
        samples[i] = s / channels;
      }
      return { sampleRate, samples };
    }
    o = body + size + (size & 1);
  }
  throw new Error('WAV-файл повреждён: нет звуковых данных');
}

/** Пишет моно WAV, float 32: уровень записи не меняется. */
export function encodeWav({ sampleRate, samples }: WavData): ArrayBuffer {
  const out = new ArrayBuffer(44 + samples.length * 4);
  const v = new DataView(out);
  const put = (o: number, s: string): void => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  put(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 4, true);
  put(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 3, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 32, true);
  put(36, 'data');
  v.setUint32(40, samples.length * 4, true);
  for (let i = 0; i < samples.length; i++) v.setFloat32(44 + i * 4, samples[i]!, true);
  return out;
}

/** Перевод в 16 бит: так запись занимает вдвое меньше места. */
export function toPcm16(samples: Float32Array): Int16Array<ArrayBuffer> {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) out[i] = Math.round(Math.max(-1, Math.min(1, samples[i]!)) * 32767);
  return out;
}

/** Пишет моно WAV, 16 бит. */
export function encodeWav16(pcm: Int16Array, sampleRate: number): ArrayBuffer {
  const out = new ArrayBuffer(44 + pcm.length * 2);
  const v = new DataView(out);
  const put = (o: number, s: string): void => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  put(0, 'RIFF');
  v.setUint32(4, 36 + pcm.length * 2, true);
  put(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  put(36, 'data');
  v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, pcm[i]!, true);
  return out;
}
