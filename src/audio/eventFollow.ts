import type { Mark } from './noteTrack';
import { attackNote } from './pitch';
import type { MicFrame } from './mic';

/**
 * Follows a piece through the mic, moment by moment (a moment = the notes struck together).
 * Arpeggios leave every string ringing, so the plain pitch is a mixture; instead, each attack is
 * judged by what it *added* to the spectrum: is that new sound the current moment's notes, the
 * next moment's (the current one was skipped), or something else (a wrong note)?
 */

/** Frames after an attack before the added sound is judged (~100 ms at 60 frames/s). */
const JUDGE_AFTER = 6;
/** Frames after an attack in which another one isn't counted (the same pluck's rising edge). */
const REFRACTORY = 5;
/** Share of new spectral energy in a frame that marks an attack. */
const FLUX_ATTACK = 0.06;
/** Share of the added sound that must sit on the moment's harmonics. */
const MATCH = 0.6;
/** Below this (for both the current and next moment) the new sound is a wrong note. */
const WRONG_BELOW = 0.3;
/** How much better a neighbouring note must explain the new sound to call it a wrong fret. */
const NEAR_MARGIN = 0.15;
/** The current moment counts when its notes explain this much of the new sound (and nothing explains it clearly better). */
const ACCEPT = 0.4;
/** An attack must add at least this share of the sound's energy to be judged at all. */
const WEAK = 0.03;

/** Share of a spectrum increase (its strongest peaks) that lies on the harmonics of any of `midis`. */
export function explainedBySet(rise: Float32Array, binHz: number, midis: number[], loHz = 70, hiHz = 4000): number {
  const f0s = midis.map((m) => 440 * Math.pow(2, (m - 69) / 12));
  const peaks: [number, number][] = [];
  for (let i = Math.max(2, Math.floor(loHz / binHz)); i < Math.min(rise.length - 2, hiHz / binHz); i++) {
    if (rise[i] > 0 && rise[i] >= rise[i - 1] && rise[i] > rise[i + 1]) peaks.push([i * binHz, rise[i]]);
  }
  peaks.sort((a, b) => b[1] - a[1]);
  const top = peaks.slice(0, 8);
  const total = top.reduce((s, [, m]) => s + m * m, 0);
  if (!total) return 0;
  const onSeries = (f: number) => f0s.some((f0) => {
    const h = Math.round(f / f0);
    return h >= 1 && h <= 12 && Math.abs(f - h * f0) <= Math.max(binHz * 1.5, h * f0 * 0.015);
  });
  return top.filter(([f]) => onSeries(f)).reduce((s, [, m]) => s + m * m, 0) / total;
}

/** Octaves too: a low string's fundamental is weak on phone mics, so its upper octave stands in. */
const withOctaves = (ev: number[]) => [...ev, ...ev.map((n) => n + 12)];

export class EventFollower {
  pos = 0;
  marks: Mark[];
  wrongAt: number[] = [];
  private events: number[][];
  private prev: Float32Array | null = null;
  private before: Float32Array | null = null;
  private since = -1;
  private sinceAttack = 99;
  private flux = 0;
  private avg = 0;
  private onChange: () => void;
  constructor(events: number[][], onChange: () => void) {
    this.events = events;
    this.marks = events.map(() => 'pending');
    this.onChange = onChange;
  }
  get done() { return this.pos >= this.events.length; }

  frame(f: Pick<MicFrame, 'level' | 'spec' | 'binHz' | 'gate'>) {
    if (!f.spec || !f.binHz || this.done) return;
    const lin = Float32Array.from(f.spec, (db) => Math.pow(10, db / 20));
    let flux = 0;
    if (this.prev) {
      let up = 0, all = 0;
      for (let i = 3; i < lin.length / 4; i++) { up += Math.max(0, lin[i] - this.prev[i]); all += lin[i]; }
      flux = up / (all + 1e-9);
    }
    const loud = f.level > (f.gate ?? 0.004);
    const attack = loud && ((f.level > this.avg * 1.6 && f.level > (f.gate ?? 0.004) * 2) || (flux > FLUX_ATTACK && this.flux <= FLUX_ATTACK));
    this.flux = flux;
    this.avg = this.avg * 0.85 + f.level * 0.15;
    this.sinceAttack++;
    if (attack && this.sinceAttack > REFRACTORY && this.since < 0) {
      this.before = this.prev;
      this.since = 0;
      this.sinceAttack = 0;
    }
    if (this.since >= 0 && ++this.since === JUDGE_AFTER && this.before) {
      const before = this.before;
      this.judge(lin.map((v, i) => Math.max(0, v - before[i])), f.binHz, lin);
      this.since = -1;
    }
    this.prev = lin;
  }

  private judge(rise: Float32Array, binHz: number, now?: Float32Array) {
    // Too little new sound to be a note (a string stopping, a finger noise): not judged.
    if (now) {
      let r = 0, all = 0;
      for (let i = 0; i < rise.length; i++) { r += rise[i] * rise[i]; all += now[i] * now[i]; }
      if (r < all * WEAK) return;
    }
    const score = (ev?: number[]) => (ev ? explainedBySet(rise, binHz, withOctaves(ev)) : 0);
    const sCur = score(this.events[this.pos]);
    const sNext = score(this.events[this.pos + 1]);
    const sLast = score(this.events[this.pos - 1]);
    // The current moment: its notes explain the new sound. (The next moment can score as high when
    // its notes are overtones of these – B3 inside E2's series – so that doesn't count against it.)
    // …unless a note a semitone or a tone away from them explains it clearly better (a wrong fret).
    const cur = this.events[this.pos];
    const near = [...new Set(cur.flatMap((n) => [n - 2, n - 1, n + 1, n + 2]))].filter((m) => !cur.some((n) => (m - n) % 12 === 0));
    const sNear = Math.max(0, ...near.map((m) => explainedBySet(rise, binHz, [m, m + 12])));
    // (With octaves allowed, G3's series holds G4: when the next moment explains it much better, it's the next one.)
    const nextClearly = sNext >= MATCH && sNext > sCur + 0.2;
    if (sCur >= ACCEPT && sNear < sCur + NEAR_MARGIN && !nextClearly) { this.marks[this.pos] = 'ok'; this.pos++; this.onChange(); return; }
    if (sNear >= MATCH && sNear >= sCur + NEAR_MARGIN && sNear > sNext) { this.wrongAt.push(this.pos); this.onChange(); return; }
    // Plucking a string again while it still rings adds little new sound (the note is already there):
    // when the current moment's notes were played in the last few moments and nothing else is clearly
    // heard, the attack is that re-pluck.
    const recent = this.events.slice(Math.max(0, this.pos - 4), this.pos).flat();
    if (cur.every((n) => recent.includes(n)) && sNext < MATCH) {
      const heard = attackNote(rise, binHz).midi;
      const other = !cur.some((n) => (heard - n) % 12 === 0) && explainedBySet(rise, binHz, [heard, heard + 12]) >= MATCH;
      if (!other) { this.marks[this.pos] = 'ok'; this.pos++; this.onChange(); return; }
    }
    // A re-struck note of the moment just played (a doubled attack) isn't judged.
    if (sLast >= MATCH && sLast >= sNext) return;
    // The next moment: the current one was skipped.
    if (sNext >= MATCH) {
      this.marks[this.pos] = 'miss';
      this.marks[this.pos + 1] = 'ok';
      this.pos += 2;
      this.onChange();
      return;
    }
    // An unclear attack isn't judged. It's a wrong note only when it clearly is some other note:
    // the note that best explains the new sound is none of the expected ones.
    if (Math.max(sCur, sNext, sLast) >= WRONG_BELOW) return;
    const heard = attackNote(rise, binHz).midi;
    const expected = [cur, this.events[this.pos + 1] ?? [], this.events[this.pos - 1] ?? []].flat();
    if (expected.some((n) => (heard - n) % 12 === 0) || explainedBySet(rise, binHz, [heard, heard + 12]) < MATCH) return;
    this.wrongAt.push(this.pos);
    this.onChange();
  }
}
