import { describe, expect, it } from 'vitest';
import { SONG_CARDS, LINK_ONLY } from '../data/songCards';
import { CH } from '../data/guitarLib';
import { SONG_BY_ID } from '../data/songs';
import { chordPcs } from '../components/SongCheck';

describe('song cards', () => {
  it('every chord has a shape, every card is on the list with its links', () => {
    for (const c of [...SONG_CARDS, ...LINK_ONLY]) {
      expect(SONG_BY_ID[c.id]).toBe(c);
      expect(c.sources.length).toBeGreaterThanOrEqual(2);
    }
    for (const c of SONG_CARDS) for (const s of c.sections) for (const ch of s.chords) expect(CH[ch], `${c.id}: ${ch}`).toBeDefined();
  });
  it('knows the notes of a chord shape, with a capo', () => {
    expect(chordPcs('C').sort()).toEqual([0, 4, 7]);
    expect(chordPcs('Am', 7).sort((a, b) => a - b)).toEqual([4, 7, 11]); // Am shape at fret 7 = Em
    expect(chordPcs('D/F#').sort((a, b) => a - b)).toEqual([2, 6, 9]);
  });
});
