import { describe, expect, it } from 'vitest';
import { checkPlay, playPassed } from './playCheck';
import { STRUMS, CH } from '../data/guitarLib';
import { GUITAR_TUNING, midiToFreq } from '../theory/theory';
import { chordPcs } from '../components/SongCheck';
import { parseSlots } from './rhythm';

const SR = 44100;
let seed = 5;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
function pluck(out: Float32Array, midi: number, t: number, dur: number, amp: number) {
  const n = Math.round(SR / midiToFreq(midi));
  const buf = Float32Array.from({ length: n }, () => rnd() * amp);
  const s0 = Math.round(t * SR), s1 = Math.min(out.length, Math.round((t + dur) * SR));
  for (let i = s0; i < s1; i++) { const k = (i - s0) % n; const v = buf[k]; buf[k] = 0.996 * 0.5 * (v + buf[(k + 1) % n]); out[i] += v * Math.min(1, (s1 - i) / 300); }
}
/** Strums `chords` (one per bar) with a pattern's slots; `start` = bar 1. */
function strum(chords: string[], slotsStr: string, bpm: number, sub: number, beats: number, start = 0.6, latency = 0.08) {
  const step = 60 / bpm / sub, per = beats * sub;
  const x = Float32Array.from({ length: Math.ceil((start + chords.length * per * step + 1.5) * SR) }, () => rnd() * 0.002);
  const slots = parseSlots(slotsStr);
  const hits: { t: number; c: string; up: boolean }[] = [];
  chords.forEach((c, b) => slots.forEach((s, k) => { if (s.kind !== '-') hits.push({ t: start + latency + (b * per + k) * step, c, up: s.kind === 'U' }); }));
  hits.forEach((h, i) => {
    const next = hits[i + 1]?.t ?? h.t + 1.2;
    const frets = CH[h.c];
    const strings = frets.map((f, s) => [s, f]).filter(([, f]) => f >= 0);
    (h.up ? [...strings].reverse() : strings).forEach(([s, f], j) => pluck(x, GUITAR_TUNING[s] + f, h.t + j * 0.012, next - h.t + 0.05, h.up ? 0.12 : 0.2));
  });
  return x;
}
const asChords = (names: string[]) => names.map((n) => ({ name: n, pcs: chordPcs(n) }));

describe('checking a strummed take', () => {
  const folk = STRUMS.folk.rhythm;
  const prog = ['G', 'D', 'Am', 'C'];
  it('passes the right pattern and chords', () => {
    const x = strum(prog, folk.slots, 80, folk.sub, folk.beats);
    const r = checkPlay(x, SR, 0.6, 80, folk, asChords(prog));
    const p = playPassed(r);
    expect(p.pass, JSON.stringify({ r, p })).toBe(true);
  });
  it('fails plain strumming on every beat instead of the pattern', () => {
    const x = strum(prog, 'D - D - D - D -', 80, folk.sub, folk.beats);
    const p = playPassed(checkPlay(x, SR, 0.6, 80, folk, asChords(prog)));
    expect(p.pass, JSON.stringify(p)).toBe(false);
    expect(p.pattern).toBeLessThan(0.8);
  });
  it('finds a wrong chord and a late change', () => {
    const x = strum(['G', 'D', 'Em', 'C'], folk.slots, 80, folk.sub, folk.beats);
    const r = checkPlay(x, SR, 0.6, 80, folk, asChords(prog));
    expect(r.bars[2].ok).toBe(false);
    expect(r.bars[0].ok && r.bars[1].ok && r.bars[3].ok).toBe(true);
    // Bar 2 stays on G for its first beat and changes to D only from beat 2 on: the change is late.
    const step = 60 / 80 / 2;
    const y = strum(['G', 'G'], folk.slots, 80, 2, 4);
    const lateD = strum(['D'], folk.slots.split(' ').slice(2).join(' '), 80, 2, 3, 0.6 + 10 * step);
    const from = Math.round((0.6 + 0.08 + 10 * step - 0.01) * SR);
    for (let i = from; i < y.length && i < lateD.length; i++) y[i] = lateD[i];
    const r2 = checkPlay(y, SR, 0.6, 80, folk, asChords(['G', 'D']));
    expect(r2.bars[1].onTime, JSON.stringify(r2.bars)).toBe(false);
  });
});
