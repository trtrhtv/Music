import { describe, expect, it } from 'vitest';
import { VIDEO_EXERCISES } from '../data/videoExercises';
import { SONG_BY_ID } from '../data/songs';
import { parseTab } from '../audio/tabPlayer';

const tabOf = (id: string) => {
  const b = SONG_BY_ID[id].blocks.find((x) => x.t === 'tab');
  if (!b || b.t !== 'tab') throw new Error('no tab');
  return b;
};

describe('scale exercises from videos', () => {
  it('are on the list', () => { for (const e of VIDEO_EXERCISES) expect(SONG_BY_ID[e.id]).toBe(e); });
  it('every note is in its scale', () => {
    const am = new Set([9, 11, 0, 2, 4, 5, 7]);
    const hijaz = new Set([4, 5, 8, 9, 11, 0, 2]);
    for (const n of parseTab(tabOf('video-a-minor').lines).flat()) expect(am.has(n % 12), `A minor: ${n}`).toBe(true);
    for (const n of parseTab(tabOf('video-e-arabic').lines).flat()) expect(hijaz.has(n % 12), `E Hijaz: ${n}`).toBe(true);
  });
  it('has every note of the video tabs', () => {
    expect(parseTab(tabOf('video-a-minor').lines)).toHaveLength(24);
    expect(tabOf('video-e-arabic').bars).toHaveLength(9);
  });
});
