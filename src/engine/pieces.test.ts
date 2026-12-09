import { describe, expect, it } from 'vitest';
import { PD_PIECES, PIECE_ADELITA, PIECE_BACH, PIECE_BOURREE, PIECE_GREEN, PIECE_LAGRIMA, PIECE_SCAR, PIECE_SHOT, PIECE_TARREGA } from '../data/pieces';
import { SONG_BY_ID } from '../data/songs';
import { parseTab } from '../audio/tabPlayer';

describe('public-domain pieces', () => {
  const all = { tarrega: PIECE_TARREGA, bach: PIECE_BACH, green: PIECE_GREEN, scar: PIECE_SCAR, lagrima: PIECE_LAGRIMA, adelita: PIECE_ADELITA, bourree: PIECE_BOURREE, shot: PIECE_SHOT };
  it.each(Object.entries(all))('%s: six even strings, one bar number per bar, notes in every bar', (_, p) => {
    expect(p.lines).toHaveLength(6);
    expect(new Set(p.lines.map((l) => l.length)).size).toBe(1);
    const bars = p.lines.map((l) => l.split('|'));
    expect(bars[0]).toHaveLength(p.bars.length);
    for (let i = 0; i < p.bars.length; i++) expect(parseTab(bars.map((b) => b[i])).length).toBeGreaterThan(0);
  });
  it('are complete', () => {
    expect(PIECE_BACH.bars).toHaveLength(43);
    // Tárrega: 1–8 twice, then 9–16 twice; the repeat is the same music.
    expect(PIECE_TARREGA.bars.join(' ')).toBe([1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 9, 10, 11, 12, 13, 14, 15, 16].join(' '));
    const t = PIECE_TARREGA.lines[0].split('|');
    expect(t.slice(0, 8)).toEqual(t.slice(8, 16));
    expect(PIECE_GREEN.bars).toEqual(Array.from({ length: 17 }, (_, i) => i));
    expect(PIECE_SCAR.bars).toHaveLength(18);
    for (const p of [PIECE_LAGRIMA, PIECE_ADELITA]) {
      expect(p.bars).toHaveLength(40);
      expect(new Set(p.bars).size).toBe(16);
      const b = p.lines[0].split('|');
      expect(b.slice(32, 40)).toEqual(b.slice(0, 8)); // A comes back unchanged
    }
    // Bourrée: pickup, A with its two endings, B with its two endings – 27 different bars.
    expect(new Set(PIECE_BOURREE.bars).size).toBe(27);
    expect(PIECE_BOURREE.bars.slice(0, 10)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 1]);
    expect(PIECE_BOURREE.bars[PIECE_BOURREE.bars.length - 1]).toBe(26);
  });
  it('are on the song list, each with a full tab and its sources', () => {
    for (const s of PD_PIECES) {
      expect(SONG_BY_ID[s.id]).toBe(s);
      expect(s.blocks.some((b) => b.t === 'tab' && b.bars && b.beats)).toBe(true);
      if (s.id !== 'songsterr-shot') expect(s.sources.some((x) => x.url.includes('classtab.org'))).toBe(true);
    }
  });
});

describe('playing along', () => {
  it('knows the column of every moment it plays', async () => {
    const { tabColumns } = await import('../audio/tabPlayer');
    for (const p of [PIECE_TARREGA, PIECE_BACH, PIECE_SHOT]) {
      const cols = tabColumns(p.lines);
      expect(cols).toHaveLength(parseTab(p.lines).length);
      for (const c of cols) expect(p.lines.some((l) => /\d/.test(l[c]))).toBe(true);
    }
  });
});
