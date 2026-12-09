import type { Block } from './blocks';
import { list, p, tip } from './blocks';
import { CH, STRUMS, tabFrom } from './guitarLib';
import type { Song } from './songs';

/**
 * Song cards for well-known guitar songs that are under copyright: the chords (checked across
 * several chord sites – a chord progression isn't the song's protected text), the order of the
 * sections, a strum to play them with, and links to the full tab and a recording. No lyrics and
 * no transcribed riffs – those stay at the links.
 */

export interface Section { name: string; chords: string[] }

const ug = (q: string) => ({ label: 'Ultimate Guitar – הטאב/האקורדים המלאים', url: 'https://www.ultimate-guitar.com/search.php?search_type=title&value=' + encodeURIComponent(q) });
const yt = (q: string) => ({ label: 'יוטיוב – להאזנה', url: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) });

/** Fingerpicking patterns for practice (the app's own, not the recording's exact part). */
export type Pick = 'travis' | 'arpeggio' | 'dust';
type Col = [number, number][];

/** One bar (8 eighths) of a picking pattern on a chord shape; string 1 = high e. */
export function pickBar(name: string, pick: Pick): Col[] {
  const sounded = CH[name].map((f, i) => [6 - i, f] as [number, number]).filter(([, f]) => f >= 0); // low → high
  const at = (s: number): Col => { const x = sounded.find(([ss]) => ss === s); return x ? [x] : []; };
  const bass: Col = [sounded[0]];
  const alt: Col = [sounded[1]];
  // Travis: the thumb alternates two bass strings on every beat, the fingers fill in between.
  if (pick === 'travis') return [bass, at(3), alt, at(2), bass, at(3), alt, at(1)].filter((c) => c.length);
  // Dust in the Wind, as the player described it: strings 2+5 together, then 3, 4, 2, 5, 3, 4 one at a
  // time – and the next chord starts again with 2+5. Where the shape leaves a string out (Dm has no
  // string 5), its lowest sounding string takes the bass.
  if (pick === 'dust') {
    const s = (n: number): Col => (at(n).length ? at(n) : n >= 4 ? bass : []);
    return [[...s(5), ...s(2)], s(3), s(4), s(2), s(5), s(3), s(4)]
      .map((c) => c.filter((x, i) => c.findIndex((y) => y[0] === x[0]) === i))
      .filter((c) => c.length);
  }
  // Arpeggio: bass, then up and down the three top strings.
  return [bass, at(3), at(2), at(1), at(2), at(3), alt, at(3)].filter((c) => c.length);
}

/** All sections' chords picked, a bar per chord; and which bars belong to each section. */
export function pickTab(sections: Section[], pick: Pick) {
  const bars = sections.flatMap((s) => s.chords.map((c) => tabFrom(pickBar(c, pick))));
  let n = 0;
  const bySection = sections.map((s) => s.chords.map(() => ++n));
  return { lines: Array.from({ length: 6 }, (_, k) => bars.map((b) => b[k]).join('|')), sections: bySection };
}

interface CardSpec {
  id: string; title: string; artist: string; level: number; key: string; capo?: number;
  strum: keyof typeof STRUMS; bpm: number; how: string; note?: string;
  sections: Section[]; tips?: string[];
  /** Fingerpicked songs: practise the chords picked, checked note by note. */
  pick?: Pick;
}

function card(c: CardSpec): Song & { sections: Section[] } {
  const names = [...new Set(c.sections.flatMap((s) => s.chords))];
  const first = c.sections[0];
  const strum = STRUMS[c.strum];
  const pt = c.pick ? pickTab(c.sections, c.pick) : null;
  const blocks: Block[] = [
    p(`${c.capo ? `**קאפו בשריג ${c.capo}.** האקורדים כתובים בצורות שמנגנים עם הקאפו. ` : ''}${c.how}`),
    { t: 'chords', items: names.map((n) => ({ name: n, frets: CH[n] })), caption: 'כל האקורדים בשיר' },
    { t: 'table', head: ['חלק', 'אקורדים לפי הסדר'], rows: c.sections.map((s) => [s.name, s.chords.join('  ')]), ltr: [1] },
    { t: 'strum', name: strum.name, rhythm: strum.rhythm, bpm: c.bpm, chords: first.chords.map((n) => CH[n]), chordNames: first.chords, note: `${strum.desc} כאן על האקורדים של "${first.name}".` },
    ...(pt ? [
      p(`**פריטה לתרגול** – ${c.pick === 'dust' ? 'בכל אקורד: מיתרים 2 ו-5 **ביחד** (בס ומיתר עליון – "צביטה"), ואז אחד-אחד: 3, 4, 2, 5, 3, 4 – והאקורד הבא מתחיל שוב ב-2+5 (מיתר 1 = העליון, 6 = התחתון). כשבאקורד אין מיתר 5 (Dm), הבס עובר למיתר הכי נמוך שבו' : c.pick === 'travis' ? 'פריטת "טראוויס": האגודל מחליף בין שני מיתרי בס על כל פעמה, והאצבעות מנגנות ביניהם' : 'ארפג\'ו: בס, ואז למעלה ולמטה על שלושת המיתרים העליונים'}. ${c.pick === 'dust' ? 'התבנית לפי התיאור שלך.' : 'זו תבנית של האפליקציה על האקורדים של השיר – לא הפריטה המדויקת מההקלטה (היא בקישור).'} הבדיקה למטה בודקת אותה תו-תו.`),
      { t: 'tab' as const, sub: 2, beats: 4, bpm: Math.round(c.bpm * 0.6), title: 'פריטה לתרגול – כל החלקים לפי הסדר', lines: pt.lines, bars: pt.sections.flat() },
    ] : []),
    ...(c.tips?.length ? [list(...c.tips)] : []),
    tip(`האקורדים נבדקו מול כמה אתרי אקורדים. ${c.note ?? ''} מילים, הריפים המדויקים והסדר המלא – בקישורים למטה (השיר מוגן בזכויות יוצרים).`),
  ];
  return {
    id: c.id, title: c.title, artist: c.artist, kind: 'song', status: 'verified', key: c.key, capo: c.capo, level: c.level,
    how: c.pick ? `פריטה באצבעות, ${c.bpm} BPM` : `${strum.name}, ${c.bpm} BPM`, blocks, sources: [ug(`${c.title} ${c.artist}`), yt(`${c.artist} ${c.title}`)], sections: c.sections,
    pickTab: pt ?? undefined, rhythm: strum.rhythm, bpm: c.bpm,
  };
}

export const SONG_CARDS = [
  card({
    id: 'knockin', title: "Knockin' on Heaven's Door", artist: 'Bob Dylan', level: 1, key: 'G', strum: 'folk', bpm: 70,
    how: 'ארבעה אקורדים פתוחים לכל השיר – השיר הכי טוב להתחיל איתו.',
    sections: [{ name: 'בית', chords: ['G', 'D', 'Am', 'Am', 'G', 'D', 'C', 'C'] }, { name: 'פזמון', chords: ['G', 'D', 'Am', 'Am', 'G', 'D', 'C', 'C'] }],
  }),
  card({
    id: 'zombie', title: 'Zombie', artist: 'The Cranberries', level: 1, key: 'Em', strum: 'rock8', bpm: 84,
    how: 'אותם ארבעה אקורדים לאורך כל השיר. אפשר גם Cmaj7 במקום C ו-D/F# במקום D – כמו בהקלטה.',
    sections: [{ name: 'כל השיר', chords: ['Em', 'C', 'G', 'D'] }],
  }),
  card({
    id: 'alabama', title: 'Sweet Home Alabama', artist: 'Lynyrd Skynyrd', level: 1, key: 'D', strum: 'rock8', bpm: 98,
    how: 'שלושה אקורדים שחוזרים כל השיר: D תיבה שלמה, ואז C (בהקלטה Cadd9) ו-G – חצי תיבה כל אחד.',
    sections: [{ name: 'כל השיר', chords: ['D', 'C', 'G'] }],
  }),
  card({
    id: 'stand-by-me', title: 'Stand by Me', artist: 'Ben E. King', level: 2, key: 'A', strum: 'backbeat', bpm: 118,
    how: 'מהלך אחד לכל השיר. F#m הוא אקורד ברה (שריג 2).',
    sections: [{ name: 'בית ופזמון', chords: ['A', 'A', 'F#m', 'F#m', 'D', 'E', 'A', 'A'] }],
  }),
  card({
    id: 'let-it-be', title: 'Let It Be', artist: 'The Beatles', level: 2, key: 'C', strum: 'ballad', bpm: 72,
    how: 'F הוא ברה – אם קשה, נגן Fmaj7 בינתיים.',
    sections: [{ name: 'בית', chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'] }, { name: 'פזמון', chords: ['Am', 'G', 'F', 'C', 'C', 'G', 'F', 'C'] }],
  }),
  card({
    id: 'hallelujah', title: 'Hallelujah', artist: 'Leonard Cohen', level: 2, key: 'C', strum: 'sixEight', bpm: 60,
    how: 'משקל 6/8 – סופרים "1-2-3 4-5-6", כמו נדנדה.',
    sections: [
      { name: 'בית (חצי ראשון)', chords: ['C', 'Am', 'C', 'Am', 'F', 'G', 'C', 'G'] },
      { name: 'בית (חצי שני)', chords: ['C', 'F', 'G', 'Am', 'F', 'G', 'E7', 'Am'] },
      { name: 'פזמון', chords: ['F', 'Am', 'F', 'C', 'G', 'C', 'G', 'G', 'F', 'Am', 'F', 'C', 'G', 'C', 'C', 'C'] },
    ],
  }),
  card({
    id: 'imagine', title: 'Imagine', artist: 'John Lennon', level: 2, key: 'C', strum: 'ballad', bpm: 76,
    how: 'במקור בפסנתר – בגיטרה מנגנים מכות רכות.',
    sections: [
      { name: 'בית', chords: ['C', 'Cmaj7', 'F', 'F', 'C', 'Cmaj7', 'F', 'F'] },
      { name: 'מעבר', chords: ['F', 'Am', 'Dm', 'F', 'G', 'G', 'G7', 'G7'] },
      { name: 'פזמון', chords: ['F', 'G', 'C', 'E7', 'F', 'G', 'C', 'E7', 'F', 'G', 'C', 'C'] },
    ],
  }),
  card({
    id: 'wish-you-were-here', title: 'Wish You Were Here', artist: 'Pink Floyd', level: 2, key: 'G', strum: 'folk', bpm: 62,
    how: 'הפתיחה מתחילה בריף (בקישור), והבית בנוי על המהלך שבטבלה.',
    sections: [
      { name: 'פתיחה (אקורדים)', chords: ['Em7', 'G', 'Em7', 'G', 'Em7', 'A7sus4', 'Em7', 'A7sus4', 'G'] },
      { name: 'בית', chords: ['C', 'D/F#', 'Am', 'G', 'D/F#', 'C', 'Am', 'G'] },
    ],
  }),
  card({
    id: 'wonderwall', title: 'Wonderwall', artist: 'Oasis', level: 2, key: 'F#m', capo: 2, strum: 'funk16', bpm: 87,
    how: 'האצבעות 3 ו-4 נשארות כל השיר על שריג 3 במיתרים 1–2 – רק האצבעות האחרות זזות.',
    note: 'סדר הפזמון משתנה מעט בין המקורות – לבדוק מול ההקלטה.',
    sections: [
      { name: 'פתיחה ובית', chords: ['Em7', 'G', 'Dsus4', 'A7sus4'] },
      { name: 'לפני הפזמון', chords: ['Cadd9', 'Dsus4', 'Em7', 'Em7', 'Cadd9', 'Dsus4', 'A7sus4', 'A7sus4'] },
      { name: 'פזמון', chords: ['Cadd9', 'Em7', 'G', 'Em7'] },
    ],
  }),
  card({
    id: 'dust-in-the-wind', title: 'Dust in the Wind', artist: 'Kansas', level: 3, key: 'C', pick: 'dust', strum: 'ballad', bpm: 98,
    how: 'במקור פריטה באצבעות (פיקינג "טראוויס": האגודל מחליף בסים, האצבעות מעליו). כאן המכה עוזרת לתרגל את החילופים.',
    sections: [
      { name: 'פתיחה', chords: ['C', 'Cmaj7', 'Cadd9', 'C', 'Asus2', 'Asus4', 'Am', 'Asus2'] },
      { name: 'בית', chords: ['C', 'G/B', 'Am', 'G', 'Dm', 'Am'] },
      { name: 'פזמון', chords: ['D/F#', 'G', 'Am', 'Am', 'D/F#', 'G', 'Am', 'Am'] },
    ],
  }),
  card({
    id: 'hotel-california', title: 'Hotel California', artist: 'Eagles', level: 3, key: 'Bm', capo: 7, pick: 'arpeggio', strum: 'ballad', bpm: 74,
    how: 'במקור בסי מינור עם ברה. עם קאפו בשריג 7 מנגנים בצורות פשוטות (Am, E7…) ונשמע אותו דבר.',
    sections: [
      { name: 'בית', chords: ['Am', 'E7', 'G', 'D', 'F', 'C', 'Dm', 'E7'] },
      { name: 'פזמון', chords: ['F', 'C', 'E7', 'Am', 'F', 'C', 'Dm', 'E7'] },
    ],
  }),
  card({
    id: 'tears-in-heaven', title: 'Tears in Heaven', artist: 'Eric Clapton', level: 3, key: 'A', pick: 'arpeggio', strum: 'ballad', bpm: 80,
    how: 'במקור פריטה באצבעות. הבס יורד צעד-צעד: A, G#, F#, E, D – זה הקסם של השיר.',
    note: 'בחלק 2 C# מחליף את C#/F, אקורד שקשה יותר לתפוס.',
    sections: [
      { name: 'פתיחה ובית', chords: ['A', 'E/G#', 'F#m', 'A/E', 'D/F#', 'E7sus4', 'E7', 'A'] },
      { name: 'חלק 2', chords: ['F#m', 'C#', 'Em6', 'F#7', 'Bm7', 'E7', 'A', 'A'] },
      { name: 'גשר', chords: ['C', 'G/B', 'Am', 'D/F#', 'G', 'D/F#', 'Em', 'D/F#', 'G', 'G'] },
    ],
  }),
  card({
    id: 'nothing-else-matters', title: 'Nothing Else Matters', artist: 'Metallica', level: 3, key: 'Em', pick: 'arpeggio', strum: 'ballad', bpm: 69,
    how: 'הפתיחה היא ארפג\'ו על מיתרים פתוחים (בקישור). בבית ובפזמון – המהלכים שבטבלה.',
    note: 'הסדר המדויק של החזרות – לפי ההקלטה.',
    sections: [
      { name: 'בית', chords: ['Em', 'D', 'C', 'C', 'Em', 'D', 'C', 'C'] },
      { name: 'פזמון', chords: ['C', 'A', 'D', 'D', 'C', 'A', 'D', 'D'] },
      { name: 'סיום הפזמון', chords: ['G', 'B7', 'Em', 'Em'] },
    ],
  }),
];

/** Sources disagree on this one's chords (key and capo vary), so it's links only. */
export const LINK_ONLY: Song[] = [
  {
    id: 'shape-of-my-heart', title: 'Shape of My Heart', artist: 'Sting', kind: 'song', status: 'link', key: '—', level: 4,
    how: 'פריטה באצבעות על ריף אחד שחוזר',
    blocks: [
      p('כמעט כל השיר הוא ריף פריטה אחד שחוזר על אקורדים משתנים. אתרי האקורדים לא מסכימים על האקורדים (חלקם בקאפו 2, חלקם בלי), אז לא הכנסתי כאן אקורדים לא בדוקים.'),
      tip('הדרך הכי טובה: פתח את הטאב בקישור, העתק אותו ל"📝 הטאבים שלי" – ותקבל מסך מלא, אקורדים מעל וגלילה לפי הקצב.'),
    ],
    sources: [ug('Shape of My Heart Sting'), yt('Sting Shape of My Heart')],
  },
];
