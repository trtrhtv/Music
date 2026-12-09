import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../data/exercises';
import { CH } from '../data/guitarLib';
import { SONG_BY_ID } from '../data/songs';
import { parseTab } from '../audio/tabPlayer';
import { chordPcs } from '../components/SongCheck';

const notes = (id: string) => {
  const b = SONG_BY_ID[id].blocks.find((x) => x.t === 'tab');
  if (!b || b.t !== 'tab') throw new Error('no tab');
  return parseTab(b.lines).flat();
};

describe('the app\'s exercises', () => {
  it('are on the list; every chord has a shape', () => {
    for (const e of EXERCISES) {
      expect(SONG_BY_ID[e.id]).toBe(e);
      for (const s of e.sections ?? []) for (const c of s.chords) expect(CH[c], c).toBeDefined();
    }
  });
  it('scales hold exactly their notes', () => {
    const scales: Record<string, number[]> = {
      'ex-harmonic-minor': [9, 11, 0, 2, 4, 5, 8],
      'ex-hijaz-a': [9, 10, 1, 2, 4, 5, 7],
      'ex-hijaz-d': [2, 3, 6, 7, 9, 10, 0],
    };
    for (const [id, pcs] of Object.entries(scales)) {
      const got = new Set(notes(id).map((n) => n % 12));
      expect([...got].sort((a, b) => a - b), id).toEqual([...pcs].sort((a, b) => a - b));
    }
  });
  it('barre shapes sound the right chords', () => {
    expect(chordPcs('G@3').sort((a, b) => a - b)).toEqual([2, 7, 11]);
    expect(chordPcs('Am@5').sort((a, b) => a - b)).toEqual([0, 4, 9]);
    expect(chordPcs('C@3').sort((a, b) => a - b)).toEqual([0, 4, 7]);
    expect(chordPcs('Cm@3').sort((a, b) => a - b)).toEqual([0, 3, 7]);
    expect(chordPcs('B@2').sort((a, b) => a - b)).toEqual([3, 6, 11]);
    expect(chordPcs('D@5').sort((a, b) => a - b)).toEqual([2, 6, 9]);
  });
});
