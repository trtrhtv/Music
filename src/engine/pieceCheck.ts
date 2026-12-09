import { parseTab } from '../audio/tabPlayer';
import type { Mark } from '../audio/noteTrack';

/**
 * Checking a whole piece by ear: the tab is cut into bars, each bar into its moments (notes struck
 * together), and what the mic hears is followed moment by moment. A moment counts when any of its
 * notes is heard – the bass and the melody often sound together and the mic picks up one of them.
 */

/** Each distinct bar of a piece (a repeated bar once), with the notes of each moment in it. */
export function barEvents(lines: string[], bars: number[]): { bar: number; events: number[][] }[] {
  const cut = lines.map((l) => l.split('|'));
  const seen = new Set<number>();
  const out: { bar: number; events: number[][] }[] = [];
  bars.forEach((n, i) => {
    if (seen.has(n)) return;
    seen.add(n);
    out.push({ bar: n, events: parseTab(cut.map((b) => b[i] ?? '')) });
  });
  return out.sort((a, b) => a.bar - b.bar);
}

/** The bar numbers of a piece, distinct and in order. */
export const distinctBars = (bars: number[]) => [...new Set(bars)].sort((a, b) => a - b);

/** Ranges of about `size` bars to check one at a time ("bars 1–4"). */
export function sections(bars: number[], size = 4): [number, number][] {
  const d = distinctBars(bars);
  const out: [number, number][] = [];
  for (let i = 0; i < d.length; i += size) out.push([d[i], d[Math.min(d.length, i + size) - 1]]);
  return out;
}

/** Of a moment's notes, the one to listen for first: the highest (the melody is usually the clearest). */
export const lead = (ev: number[]) => Math.max(...ev);

const same = (a: number, b: number) => a === b || Math.abs(a - b) === 12;

/**
 * Follows the moments as they're played (like matchNote, for chords): a heard note that belongs
 * to the current moment moves on; one that belongs to the next moment marks the current one missed.
 * Anything else is a wrong note. A note still ringing from the moment just played is ignored.
 */
export function matchEvent(expected: number[][], marks: Mark[], pos: number, played: number): { pos: number; marks: Mark[]; wrong: boolean } {
  if (pos >= expected.length) return { pos, marks, wrong: false };
  const next = [...marks];
  if (expected[pos].some((n) => same(n, played))) { next[pos] = 'ok'; return { pos: pos + 1, marks: next, wrong: false }; }
  if (pos + 1 < expected.length && expected[pos + 1].some((n) => same(n, played))) {
    next[pos] = 'miss';
    next[pos + 1] = 'ok';
    return { pos: pos + 2, marks: next, wrong: false };
  }
  if (pos > 0 && expected[pos - 1].some((n) => same(n, played))) return { pos, marks, wrong: false };
  return { pos, marks, wrong: true };
}

/** A bar is played cleanly when its moments were heard (one missed in eight is forgiven) and no wrong note fell in it. */
export function cleanBars(events: { bar: number; events: number[][] }[], marks: Mark[], wrongAt: number[]): number[] {
  const out: number[] = [];
  let at = 0;
  for (const b of events) {
    const n = b.events.length;
    // The mic now and then misses a note in a fast run, so one missed note in a bar of seven or more is forgiven (two from fifteen);
    // a wrong note never is.
    const missed = marks.slice(at, at + n).filter((m) => m !== 'ok').length;
    const ok = missed <= Math.floor((n + 1) / 8);
    const wrong = wrongAt.some((w) => w >= at && w < at + n);
    if (ok && !wrong) out.push(b.bar);
    at += n;
  }
  return out;
}

/** A piece's level from 1 (first pieces) to 5 (concert pieces), and the player's level from what they play. */
export const LEVEL_NAMES = ['', 'מתחיל', 'מתחיל-מתקדם', 'בינוני', 'בינוני-מתקדם', 'מתקדם'];

/** Share of a piece that counts as "I can play it". */
export const MASTERED = 0.8;

/**
 * The player's level: the hardest level at which they can play a piece (80% of its bars).
 * Pieces in progress at the next level show they're on their way there.
 */
export function playerLevel(pieces: { level: number; done: number }[]): { level: number; next: number | null } {
  const level = Math.max(0, ...pieces.filter((p) => p.done >= MASTERED).map((p) => p.level));
  const upcoming = pieces.filter((p) => p.level > level && p.done > 0 && p.done < MASTERED).map((p) => p.level);
  return { level, next: upcoming.length ? Math.min(...upcoming) : null };
}
