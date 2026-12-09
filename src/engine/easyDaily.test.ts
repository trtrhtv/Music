import { describe, expect, it } from 'vitest';
import { pickFor } from '../screens/EasyDaily';
import { getState } from '../state/store';

describe('simple daily practice', () => {
  const slots = [
    { id: 'warm', icon: '', title: '', min: 10, pool: (s: { kind: string; cat?: string }) => s.kind === 'exercise' && (s.cat === 'warmup' || s.cat === 'chords'), hint: '' },
    { id: 'scale', icon: '', title: '', min: 10, pool: (s: { kind: string; cat?: string }) => s.kind === 'exercise' && s.cat === 'scale', hint: '' },
  ];
  it('picks the same thing all day, something else when swapped, and changes by day', () => {
    const st = getState();
    for (const slot of slots) {
      const a = pickFor(st, slot as never, 0, '2026-12-09');
      expect(a).not.toBeNull();
      expect(pickFor(st, slot as never, 0, '2026-12-09')).toBe(a);
      expect(pickFor(st, slot as never, 1, '2026-12-09')).not.toBe(a);
    }
    const days = new Set(Array.from({ length: 10 }, (_, d) => pickFor(st, slots[1] as never, 0, `2026-12-${10 + d}`)?.id));
    expect(days.size).toBeGreaterThan(1);
  });
});
