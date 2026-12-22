import { describe, expect, it } from 'vitest';
import { readMidi } from '../src/core/input/midiParser';
import { NoteTracker } from '../src/core/input/noteTracker';

const setup = () => {
  const t = new NoteTracker('midi');
  return (time: number, ...data: number[]) => readMidi(data, time, t);
};

describe('MIDI → события нот', () => {
  it('нажатие и отпускание дают одно событие с началом, концом и силой', () => {
    const send = setup();
    const [on] = send(100, 0x90, 60, 127);
    const [off] = send(350, 0x80, 60, 0);
    expect(on).toMatchObject({ midi: 60, on: 100, off: null, velocity: 1, confidence: 1, source: 'midi' });
    expect(off).toMatchObject({ id: on!.id, midi: 60, on: 100, off: 350 });
  });
  it('нажатие с нулевой силой означает отпускание', () => {
    const send = setup();
    send(0, 0x90, 60, 80);
    expect(send(50, 0x90, 60, 0)[0]).toMatchObject({ off: 50 });
  });
  it('педаль держит ноту до отпускания педали', () => {
    const send = setup();
    send(0, 0x90, 60, 80);
    send(10, 0xb0, 64, 127);
    expect(send(20, 0x80, 60, 0)).toEqual([]);
    expect(send(500, 0xb0, 64, 0)[0]).toMatchObject({ midi: 60, off: 500 });
  });
  it('повтор ноты под педалью заканчивает прежнюю и начинает новую', () => {
    const send = setup();
    send(0, 0xb0, 64, 127);
    const [a] = send(10, 0x90, 60, 80);
    send(20, 0x80, 60, 0);
    const again = send(100, 0x90, 60, 80);
    expect(again.map((e) => e.off)).toEqual([100, null]);
    expect(again[0]!.id).toBe(a!.id);
    // Новую ноту держит палец: снятая педаль её не гасит.
    expect(send(200, 0xb0, 64, 0)).toEqual([]);
  });
  it('пэды, колёса и служебные сообщения нотами не считаются', () => {
    const send = setup();
    expect(send(0, 0x99, 36, 100)).toEqual([]);
    expect(send(0, 0xe0, 0, 64)).toEqual([]);
    expect(send(0, 0xf8)).toEqual([]);
    expect(send(0, 0xb0, 1, 90)).toEqual([]);
  });
  it('другой канал, кроме ударных, принимается', () => {
    expect(setup()(0, 0x93, 60, 80)).toHaveLength(1);
  });
  it('лишнее отпускание ничего не ломает, отключение гасит всё', () => {
    const t = new NoteTracker('midi');
    expect(t.release(60, 0)).toEqual([]);
    t.press(60, 1, 0);
    t.press(64, 1, 0);
    expect(t.stopAll(9).map((e) => e.midi)).toEqual([60, 64]);
    expect(t.stopAll(9)).toEqual([]);
  });
});
