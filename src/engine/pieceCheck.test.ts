import { describe, expect, it } from 'vitest';
import { barEvents, cleanBars, matchEvent, playerLevel, sections } from './pieceCheck';
import type { Mark } from '../audio/noteTrack';
import { PIECE_TARREGA } from '../data/pieces';

describe('checking a piece by ear', () => {
  it('cuts a piece into its distinct bars and moments', () => {
    const b = barEvents(PIECE_TARREGA.lines, PIECE_TARREGA.bars);
    expect(b.map((x) => x.bar)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(b[0].events).toHaveLength(9);
    expect(b[0].events[0]).toEqual([64, 40]); // e string open + low E together
    expect(sections(PIECE_TARREGA.bars)).toEqual([[1, 4], [5, 8], [9, 12], [13, 16]]);
  });
  it('follows chords, skips and wrong notes', () => {
    const ex = [[64, 40], [59], [55], [67]];
    let st = { pos: 0, marks: ex.map((): Mark => 'pending'), wrong: false };
    st = matchEvent(ex, st.marks, st.pos, 40); // the bass counts for the first moment
    expect(st.pos).toBe(1);
    st = matchEvent(ex, st.marks, st.pos, 40); // still ringing – ignored
    expect(st.wrong).toBe(false);
    st = matchEvent(ex, st.marks, st.pos, 61); // wrong
    expect(st.wrong).toBe(true);
    st = matchEvent(ex, st.marks, st.pos, 55); // skipped 59
    expect(st.marks).toEqual(['ok', 'miss', 'ok', 'pending']);
  });
  it('tells which bars were clean', () => {
    const ev = [{ bar: 1, events: [[1], [2]] }, { bar: 2, events: [[3], [4]] }, { bar: 3, events: [[5]] }];
    expect(cleanBars(ev, ['ok', 'ok', 'ok', 'miss', 'ok'], [])).toEqual([1, 3]);
    expect(cleanBars(ev, ['ok', 'ok', 'ok', 'ok', 'ok'], [4])).toEqual([1, 2]);
  });
  it('works out the level from what is played', () => {
    expect(playerLevel([])).toEqual({ level: 0, next: null });
    expect(playerLevel([{ level: 1, done: 1 }, { level: 2, done: 0.85 }, { level: 3, done: 0.3 }])).toEqual({ level: 2, next: 3 });
  });
});
