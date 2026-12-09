import { list, p, tip } from './blocks';
import { notesTab } from './guitarLib';
import type { Song } from './songs';

/**
 * Scale exercises copied from the tabs shown in short lesson videos the player sent (screenshots).
 * Each is cut into parts, so the mic check can mark them part by part.
 */

type Note = [number, number]; // [string 1 = high e … 6 = low E, fret]
export const on = (s: number, ...frets: number[]): Note[] => frets.map((f) => [s, f]);

/** Parts → one tab, a part per bar. */
export function partsTab(parts: Note[][]) {
  const bars = parts.map((n) => notesTab(n));
  return { lines: Array.from({ length: 6 }, (_, s) => bars.map((b) => b[s]).join('|')), bars: parts.map((_, i) => i + 1) };
}

const CHANNEL = { label: 'הערוץ ביוטיוב – @GuitarLesson-d9y', url: 'https://www.youtube.com/@GuitarLesson-d9y' };

// A minor: up through strings 5–2, then on string 1 in groups of four, each group a step higher.
const A_MINOR = partsTab([
  [...on(5, 2, 3, 5), ...on(4, 2, 3, 5), ...on(3, 2, 4, 5), ...on(2, 3, 5, 6)],
  on(1, 3, 5, 7, 8),
  on(1, 5, 7, 8, 10),
  on(1, 7, 8, 10, 12),
]);

// E "Arabic" (Hijaz / Phrygian dominant): E F G# A B C D – the G# after F gives the eastern sound.
const E_ARABIC = partsTab([
  [...on(6, 1, 4), ...on(5, 0, 2, 3), ...on(4, 0, 2, 3)],
  [[3, 1], ...on(4, 2, 3), ...on(3, 1, 2), [4, 3]],
  on(3, 1, 2, 4, 1, 2, 4, 5),
  [...on(3, 2, 4, 5), [2, 3], ...on(3, 4, 5), ...on(2, 3, 5), [3, 5]],
  [...on(2, 3, 5, 6, 3, 5, 6), [1, 4], ...on(2, 5, 6), ...on(1, 4, 5)],
  [[2, 6], ...on(1, 4, 5, 7)],
  on(1, 4, 5, 7, 8),
  on(1, 5, 7, 8, 10),
  on(1, 7, 8, 10, 12),
]);

export const VIDEO_EXERCISES: Song[] = [
  {
    id: 'video-a-minor', level: 1, title: 'סולם לה מינור (A minor)', artist: 'מסרטון: Easy and practical A minor guitar lesson', kind: 'exercise', cat: 'scale', status: 'verified', key: 'Am',
    how: 'סולם עולה ואז רצף בקבוצות של 4 על מיתר 1',
    blocks: [
      p('הסולם הטבעי של לה מינור: **A B C D E F G**. קודם עולים על מיתרים 5 עד 2, ואחר כך על מיתר 1 בקבוצות של ארבעה תווים: כל קבוצה מתחילה תו אחד גבוה יותר (G-A-B-C, ואז A-B-C-D, ואז B-C-D-E).'),
      { t: 'tab', sub: 2, beats: 4, bpm: 60, title: 'התרגיל המלא – 4 חלקים', lines: A_MINOR.lines, bars: A_MINOR.bars },
      list('**אצבעות:** שריג 2 = אצבע 1, שריג 3 = אצבע 2, שריג 4 = אצבע 3, שריג 5 = אצבע 4. על מיתר 1 היד זזה למעלה עם הקבוצות.', '**קצב:** שני תווים בכל קליק, החל מ-60 BPM. כשנקי – לעלות ב-5.', 'בכל קבוצה התו הראשון קצת חזק יותר – זה מה שמחזיק את הרצף מסודר.'),
      tip('בכפתור "🎤 בדוק אותי" ליד הטאב אפשר לבדוק תו-תו, ולמטה – חלק-חלק.'),
    ],
    sources: [CHANNEL],
  },
  {
    id: 'video-e-arabic', level: 2, title: 'סולם ערבי במי (E Hijaz)', artist: 'מסרטון: Practical and cool Arabic guitar lessons', kind: 'exercise', cat: 'scale', status: 'verified', key: 'E חיג\'אז',
    how: 'סולם חיג\'אז על כל המיתרים, ורצפים בקבוצות',
    blocks: [
      p('סולם **חיג\'אז** (ובשמו המערבי פריגי דומיננטי): **E F G# A B C D**. הקפיצה מ-F ל-G# (טון וחצי) היא מה שנותן את הצליל המזרחי.'),
      p('התרגיל עולה מהמיתר הנמוך, ובאמצע חוזר על קבוצות קטנות (G#-A, ואז F-G#-A-B) כדי להתרגל לקפיצה. בסוף – על מיתר 1 בקבוצות של ארבעה.'),
      { t: 'tab', sub: 2, beats: 4, bpm: 60, title: 'התרגיל המלא – 9 חלקים', lines: E_ARABIC.lines, bars: E_ARABIC.bars },
      list('**הקפיצה F → G#** (שריג 1 → 4 במיתר 6): אצבע 1 על שריג 1, זרת על שריג 4.', '**קצב:** שני תווים בכל קליק, החל מ-60 BPM.', 'אותו סולם מתחיל גם בפלמנקו – נסה לנגן אותו מעל אקורד E.'),
      tip('הטאב הועתק מהטאב שמופיע בסרטון. בשורה הראשונה, החלק שבין מיתרים 3 ו-4 צפוף בסרטון – אם משהו נשמע לא נכון, השווה לסרטון.'),
    ],
    sources: [CHANNEL],
  },
];
