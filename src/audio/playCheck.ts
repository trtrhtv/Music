import { magnitude } from './fft';
import { chromaFromSpectrum, chromaMatchesChord } from './pitch';
import { detectOnsets } from './timing';
import { parseSlots, type Rhythm } from './rhythm';

/**
 * Checks a strummed take of a song section against its rhythm and chords: the strums must fall
 * where the pattern has strums (not on its rests), each bar must sound its chord, and the chord
 * must already be there on the bar's first beat (the change on time). Strum direction isn't
 * judged – only where the strums are and what they sound.
 */

export interface PlayResult {
  /** Strums of the pattern that were played, of all the pattern's strums. */
  hits: number; expected: number;
  /** Strums where the pattern rests (or far off any of its strums). */
  extra: number;
  /** Per bar: the chord was right / it was already right on beat 1. */
  bars: { chord: string; ok: boolean; onTime: boolean }[];
  /** The latency fitted between the count-in and what the mic heard (s). */
  offset: number;
}

/** Chroma of a stretch of the recording (averaged frames). */
function chromaOf(x: Float32Array, sr: number, t0: number, t1: number): number[] {
  const N = 8192, hop = 2048, binHz = sr / N;
  const sum = new Array(12).fill(0);
  let frames = 0;
  for (let s = Math.max(0, Math.round(t0 * sr)); s + N <= Math.min(x.length, Math.round(t1 * sr)) + N / 2 && s + N <= x.length; s += hop) {
    const mag = magnitude(x.subarray(s, s + N));
    const db = Float32Array.from(mag, (m) => 20 * Math.log10(m / (N / 4) + 1e-12));
    chromaFromSpectrum(db, binHz).forEach((v, i) => (sum[i] += v));
    frames++;
  }
  const max = Math.max(...sum);
  return frames && max > 0 ? sum.map((v) => v / max) : sum;
}

/**
 * `start` = when bar 1 should begin in the recording (from the count-in); `chords` = a chord per bar
 * with its pitch classes. The mic's own delay is fitted (0–250 ms) from the strums themselves.
 */
export function checkPlay(x: Float32Array, sr: number, start: number, bpm: number, rhythm: Rhythm, chords: { name: string; pcs: number[] }[]): PlayResult {
  const slots = parseSlots(rhythm.slots);
  const step = 60 / bpm / rhythm.sub;
  const perBar = rhythm.beats * rhythm.sub;
  const barLen = perBar * step;
  // Expected strums: every slot that isn't a rest, in every bar.
  const expectedAt: number[] = [];
  chords.forEach((_, b) => slots.forEach((s, k) => { if (k < perBar && s.kind !== '-') expectedAt.push(start + (b * perBar + k) * step); }));
  const onsets = detectOnsets(x, sr, Math.min(0.07, step * 0.6)).filter((t) => t > start - 0.15 && t < start + chords.length * barLen + 0.3);
  const tol = Math.min(0.07, step * 0.35);
  const score = (d: number) => {
    let hit = 0;
    for (const e of expectedAt) if (onsets.some((o) => Math.abs(o - (e + d)) <= tol)) hit++;
    return hit;
  };
  let offset = 0, best = -1;
  for (let d = -0.05; d <= 0.25; d += 0.005) { const s = score(d); if (s > best) { best = s; offset = d; } }
  const extra = onsets.filter((o) => !expectedAt.some((e) => Math.abs(o - (e + offset)) <= tol)).length;
  const bars = chords.map((c, b) => {
    const t0 = start + offset + b * barLen;
    const whole = chromaOf(x, sr, t0 + 0.05, t0 + barLen);
    const first = chromaOf(x, sr, t0 + 0.03, t0 + barLen / rhythm.beats);
    return { chord: c.name, ok: chromaMatchesChord(whole, c.pcs).ok, onTime: chromaMatchesChord(first, c.pcs).ok };
  });
  return { hits: best, expected: expectedAt.length, extra, bars, offset };
}

/** Passing: most strums in place and few extra, most bars' chords right, most changes on time. */
export function playPassed(r: PlayResult) {
  const chordsOk = r.bars.filter((b) => b.ok).length / r.bars.length;
  const onTime = r.bars.filter((b) => b.onTime).length / r.bars.length;
  return { pattern: r.hits / r.expected, extra: r.extra / r.expected, chordsOk, onTime, pass: r.hits / r.expected >= 0.8 && r.extra / r.expected <= 0.15 && chordsOk >= 0.85 && onTime >= 0.75 };
}
