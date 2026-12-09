import { describe, expect, it } from 'vitest';
import { midiToFreq, GUITAR_TUNING } from '../theory/theory';
import { EventFollower } from './eventFollow';
import { barEvents, cleanBars } from '../engine/pieceCheck';
import { PIECE_TARREGA, PIECE_BACH, PIECE_GREEN } from '../data/pieces';
import { ROMANZA_ALL, ROMANZA_ALL_BARS } from '../data/songs';

const SR = 44100;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

/** Karplus–Strong string from `start` to `end` (the next pluck on the same string stops it). */
function pluck(out: Float32Array, midi: number, start: number, end: number, amp: number) {
  const n = Math.round(SR / midiToFreq(midi));
  const buf = Float32Array.from({ length: n }, () => rnd() * amp);
  const s0 = Math.round(start * SR), s1 = Math.min(out.length, Math.round(end * SR));
  for (let i = s0; i < s1; i++) {
    const k = (i - s0) % n;
    const v = buf[k];
    buf[k] = 0.996 * 0.5 * (v + buf[(k + 1) % n]);
    // a short fade where the string is stopped
    const fade = Math.min(1, (s1 - i) / 400);
    out[i] += v * fade;
  }
}

function spectrum(frame: Float32Array): Float32Array {
  const n = frame.length;
  const re = Float64Array.from(frame, (v, i) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))));
  const im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(a * k), wi = Math.sin(a * k);
      const xr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi, xi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr;
      re[i + k + len / 2] = re[i + k] - xr; im[i + k + len / 2] = im[i + k] - xi;
      re[i + k] += xr; im[i + k] += xi;
    }
  }
  return Float32Array.from({ length: n / 2 }, (_, i) => Math.hypot(re[i], im[i]));
}

/** Which string a note is on: the lowest string that can play it within 12 frets, favouring the given string set. */
const stringOf = (midi: number, used: Set<number>) => {
  for (let s = 1; s <= 6; s++) { const open = GUITAR_TUNING[6 - s]; if (midi >= open && midi - open <= 12 && !used.has(s)) return s; }
  return 1;
};

/** Plays moments (strings ring until struck again) and follows them; returns marks and wrong count. */
function play(played: number[][], expected: number[][], gap: number, amp = 0.3, noise = 7) {
  seed = noise;
  const len = played.length * gap + 2;
  const x = Float32Array.from({ length: Math.ceil(len * SR) }, () => rnd() * 0.002);
  const plucks: { midi: number; s: number; t: number }[] = [];
  played.forEach((ev, i) => { const used = new Set<number>(); for (const m of ev) { const s = stringOf(m, used); used.add(s); plucks.push({ midi: m, s, t: 0.3 + i * gap }); } });
  plucks.forEach((p, i) => {
    const nextOnString = plucks.slice(i + 1).find((q) => q.s === p.s);
    pluck(x, p.midi, p.t, nextOnString ? nextOnString.t : p.t + 2.5, p.midi === Math.max(...played.flat()) ? amp : amp * (p.midi < 52 ? 0.9 : 0.7));
  });
  const f = new EventFollower(expected, () => {});
  const N = 8192, hop = Math.round(SR / 60), binHz = SR / N;
  for (let i = N; i < x.length; i += hop) {
    const win = x.subarray(i - N, i);
    const time = win.subarray(N - 4096);
    let sum = 0;
    for (let j = 0; j < time.length; j++) sum += time[j] * time[j];
    const spec = Float32Array.from(spectrum(win), (m) => 20 * Math.log10(m / (N / 4) + 1e-12));
    f.frame({ level: Math.sqrt(sum / time.length), spec, binHz, gate: 0.004 });
  }
  return { ok: f.marks.filter((m) => m === 'ok').length, wrong: f.wrongAt.length, wrongAt: f.wrongAt, marks: f.marks, total: expected.length };
}

const first = (lines: string[], bars: number[], n: number) => barEvents(lines, bars).slice(0, n).flatMap((b) => b.events);

describe('following a piece on a simulated guitar (strings ring)', () => {
  const cases: [string, number[][], number][] = [
    ['Tárrega bars 1–4', first(PIECE_TARREGA.lines, PIECE_TARREGA.bars, 4), 0.4],
    ['Tárrega bars 1–4, faster', first(PIECE_TARREGA.lines, PIECE_TARREGA.bars, 4), 0.25],
    ['Romanza bars 1–4', first(ROMANZA_ALL, ROMANZA_ALL_BARS, 4), 0.35],
    ['Bach bars 1–2', first(PIECE_BACH.lines, PIECE_BACH.bars, 2), 0.3],
    ['Greensleeves bars 0–4', first(PIECE_GREEN.lines, PIECE_GREEN.bars, 5), 0.45],
  ];
  for (const [label, ev, gap] of cases) {
    it(`right notes are followed – ${label}`, () => {
      const r = play(ev, ev, gap);
      expect(r.ok, JSON.stringify(r.marks)).toBeGreaterThanOrEqual(Math.ceil(r.total * 0.9));
      expect(r.wrong, JSON.stringify(r.marks)).toBeLessThanOrEqual(1);
    });
  }
  it('a wrong note is caught', () => {
    const ev = first(PIECE_TARREGA.lines, PIECE_TARREGA.bars, 2);
    const played = ev.map((e) => [...e]);
    played[4] = [played[4][0] + 1];
    (globalThis as { DEBUG_FOLLOW?: boolean }).DEBUG_FOLLOW = true;
    const r = play(played, ev, 0.4);
    (globalThis as { DEBUG_FOLLOW?: boolean }).DEBUG_FOLLOW = false;
    expect(r.marks[4]).not.toBe('ok');
    expect(r.wrong + r.marks.filter((m) => m === 'miss').length).toBeGreaterThanOrEqual(1);
  });
});

describe('following a piece – across different noise and wrong notes', () => {
  it('stays accurate over many takes', () => {
    const pieces = [first(PIECE_TARREGA.lines, PIECE_TARREGA.bars, 4), first(ROMANZA_ALL, ROMANZA_ALL_BARS, 4), first(PIECE_BACH.lines, PIECE_BACH.bars, 2)];
    let ok = 0, total = 0, falseWrong = 0, caught = 0, wrongTakes = 0;
    for (let noise = 1; noise <= 5; noise++) {
      for (const ev of pieces) {
        const r = play(ev, ev, 0.33, 0.3, noise);
        ok += r.ok; total += r.total; falseWrong += r.wrong;
        // one wrong note (a semitone off) somewhere in the middle
        const at = 3 + ((noise * 5) % (ev.length - 6));
        const played = ev.map((e) => [...e]);
        played[at] = [Math.max(...played[at]) + (noise % 2 ? 1 : -1)];
        const w = play(played, ev, 0.33, 0.3, noise);
        wrongTakes++;
        // Caught: the moment isn't marked right, or a wrong note was flagged there (its bar won't count as clean).
        if (w.marks[at] !== 'ok' || w.wrongAt.some((p) => Math.abs(p - at) <= 1)) caught++;
      }
    }
    console.log(`right: ${ok}/${total}, false wrong: ${falseWrong}, wrong notes caught: ${caught}/${wrongTakes}`);
    expect(ok / total).toBeGreaterThanOrEqual(0.93);
    expect(falseWrong).toBeLessThanOrEqual(total * 0.03);
    expect(caught / wrongTakes).toBeGreaterThanOrEqual(0.8);
  }, 120000);
});

describe('per bar', () => {
  it('a clean take gives clean bars, a bar with a wrong note is not clean', () => {
    const sets = [barEvents(PIECE_TARREGA.lines, PIECE_TARREGA.bars).slice(0, 4), barEvents(ROMANZA_ALL, ROMANZA_ALL_BARS).slice(0, 4), barEvents(PIECE_BACH.lines, PIECE_BACH.bars).slice(0, 3)];
    let clean = 0, bars = 0, flagged = 0, wrongBars = 0;
    for (let noise = 1; noise <= 5; noise++) {
      for (const set of sets) {
        const ev = set.flatMap((b) => b.events);
        const r = play(ev, ev, 0.33, 0.3, noise);
        clean += cleanBars(set, r.marks, r.wrongAt).length; bars += set.length;
        const at = set[0].events.length + 2 + (noise % 4); // a wrong note in the second bar
        const played = ev.map((e) => [...e]);
        played[at] = [Math.max(...played[at]) + (noise % 2 ? 1 : -1)];
        const w = play(played, ev, 0.33, 0.3, noise);
        wrongBars++;
        if (!cleanBars(set, w.marks, w.wrongAt).includes(set[1].bar)) flagged++;
      }
    }
    console.log(`clean bars: ${clean}/${bars}, wrong bars flagged: ${flagged}/${wrongBars}`);
    expect(clean / bars).toBeGreaterThanOrEqual(0.75);
    expect(flagged / wrongBars).toBeGreaterThanOrEqual(0.9);
  }, 120000);
});

describe('song picking (practice tabs)', () => {
  it('follows the Dust in the Wind picking (2+5, then 3 4 2 5 3 4) and catches a wrong string', async () => {
    const { SONG_BY_ID } = await import('../data/songs');
    const t = SONG_BY_ID['dust-in-the-wind'].pickTab!;
    const bars = barEvents(t.lines, t.sections.flat()).filter((b) => t.sections[1].includes(b.bar));
    const ev = bars.flatMap((b) => b.events);
    const r = play(ev, ev, 0.3, 0.3, 3);
    expect(r.ok, JSON.stringify(r.marks)).toBeGreaterThanOrEqual(Math.ceil(ev.length * 0.85));
    // Like the app: only bars played to their end are judged.
    let at = 0;
    const reached = bars.filter((b) => (at += b.events.length) <= r.marks.lastIndexOf('ok') + 1);
    expect(cleanBars(reached, r.marks, r.wrongAt).length, JSON.stringify({ m: r.marks, w: r.wrongAt })).toBeGreaterThanOrEqual(reached.length - 1);
    const played = ev.map((e) => [...e]);
    played[10] = [played[10][0] + 2]; // a fret off in the second bar
    const w = play(played, ev, 0.3, 0.3, 3);
    expect(cleanBars(bars, w.marks, w.wrongAt)).not.toContain(bars[1].bar);
  }, 60000);
});
