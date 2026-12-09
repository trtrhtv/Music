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

describe('fingerpicked songs', () => {
  it('have a practice picking tab made of the chords\' own notes, a bar per chord', async () => {
    const { parseTab } = await import('../audio/tabPlayer');
    const picked = SONG_CARDS.filter((c) => c.pickTab);
    expect(picked.map((c) => c.id).sort()).toEqual(['dust-in-the-wind', 'hotel-california', 'nothing-else-matters', 'tears-in-heaven']);
    for (const c of picked) {
      const t = c.pickTab!;
      const cut = t.lines.map((l) => l.split('|'));
      c.sections.forEach((s, i) => {
        expect(t.sections[i]).toHaveLength(s.chords.length);
        t.sections[i].forEach((bar, k) => {
          const notes = parseTab(cut.map((b) => b[bar - 1])).flat();
          const pcs = new Set(chordPcs(s.chords[k]));
          expect(notes.length, `${c.id} bar ${bar}`).toBeGreaterThanOrEqual(6);
          for (const n of notes) expect(pcs.has(n % 12), `${c.id} ${s.chords[k]}: ${n}`).toBe(true);
        });
      });
    }
  });
});

describe('Dust in the Wind picking', () => {
  it('is 2+5 together, then 3, 4, 2, 5, 3, 4 – on the chord\'s frets', async () => {
    const { pickBar } = await import('../data/songCards');
    expect(pickBar('C', 'dust')).toEqual([[[5, 3], [2, 1]], [[3, 0]], [[4, 2]], [[2, 1]], [[5, 3]], [[3, 0]], [[4, 2]]]);
    // Dm leaves out string 5: the lowest string it sounds (4) plays the bass.
    expect(pickBar('Dm', 'dust')[0]).toEqual([[4, 0], [2, 3]]);
  });
});
