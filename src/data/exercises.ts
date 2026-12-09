import type { Block } from './blocks';
import { list, p, tip } from './blocks';
import { CH, STRUMS } from './guitarLib';
import type { Section } from './songCards';
import type { Song } from './songs';
import { on, partsTab } from './videoExercises';

/** The app's own exercises: barre chords, the Andalusian cadence, scales around Hijaz, a warm-up. */

type Ex = Song & { sections?: Section[] };

/** A chord-change exercise: diagrams, the order, a strum to play it with, and a check per section. */
function chordEx(c: { id: string; title: string; level: number; key: string; how: string; strum: keyof typeof STRUMS; bpm: number; sections: Section[]; extra?: Block[] }): Ex {
  const names = [...new Set(c.sections.flatMap((s) => s.chords))];
  const st = STRUMS[c.strum];
  return {
    id: c.id, title: c.title, artist: 'תרגיל', kind: 'exercise', cat: 'chords', status: 'verified', key: c.key, level: c.level,
    how: `${st.name}, ${c.bpm} BPM`, sections: c.sections, sources: [], rhythm: st.rhythm, bpm: c.bpm,
    blocks: [
      p(c.how),
      { t: 'chords', items: names.map((n) => ({ name: n, frets: CH[n] })) },
      { t: 'table', head: ['חלק', 'אקורדים לפי הסדר'], rows: c.sections.map((s) => [s.name, s.chords.join('  ')]), ltr: [1] },
      { t: 'strum', name: st.name, rhythm: st.rhythm, bpm: c.bpm, chords: c.sections[0].chords.map((n) => CH[n]), chordNames: c.sections[0].chords, note: st.desc },
      ...(c.extra ?? []),
    ],
  };
}

/** A scale exercise: one tab cut into parts, checked part by part. */
function scaleEx(c: { id: string; title: string; level: number; key: string; how: string; cat?: 'scale' | 'warmup'; parts: [number, number][][]; text: Block[] }): Ex {
  const t = partsTab(c.parts);
  return {
    id: c.id, title: c.title, artist: 'תרגיל', kind: 'exercise', cat: c.cat ?? 'scale', status: 'verified', key: c.key, level: c.level, how: c.how, sources: [],
    blocks: [...c.text, { t: 'tab', sub: 2, beats: 4, bpm: 60, title: `התרגיל המלא – ${c.parts.length} חלקים`, lines: t.lines, bars: t.bars }],
  };
}

// Up a scale and back down (the top note once).
const upDown = (up: [number, number][]) => [up, [...up].reverse().slice(1)];

export const EXERCISES: Ex[] = [
  scaleEx({
    id: 'ex-chromatic', title: 'חימום כרומטי 1-2-3-4', level: 1, key: '—', how: 'אצבע לכל שריג, על כל המיתרים', cat: 'warmup',
    parts: [
      [...on(6, 1, 2, 3, 4), ...on(5, 1, 2, 3, 4), ...on(4, 1, 2, 3, 4)],
      [...on(3, 1, 2, 3, 4), ...on(2, 1, 2, 3, 4), ...on(1, 1, 2, 3, 4)],
      [...on(1, 4, 3, 2, 1), ...on(2, 4, 3, 2, 1), ...on(3, 4, 3, 2, 1)],
      [...on(4, 4, 3, 2, 1), ...on(5, 4, 3, 2, 1), ...on(6, 4, 3, 2, 1)],
    ],
    text: [
      p('החימום הכי פשוט: אצבע 1 על שריג 1, אצבע 2 על שריג 2, 3 על 3, 4 על 4 – בכל מיתר, מלמטה למעלה וחזרה.'),
      list('האצבעות נשארות קרובות למיתרים – לא מרימים גבוה.', 'כשנוח – עוברים לשריגים 5-6-7-8 ואז חוזרים ל-1.', '2–3 דקות, לאט ונקי. זה לא תרגיל מהירות.'),
    ],
  }),
  chordEx({
    id: 'ex-barre', title: 'אקורדי ברה – צורת E וצורת A', level: 2, key: '—', strum: 'folk', bpm: 60,
    how: 'ברה = האצבע הראשונה לוחצת כמה מיתרים יחד, כמו קאפו. **צורת E**: שורש על מיתר 6 (F בשריג 1, G בשריג 3, A בשריג 5). **צורת A**: שורש על מיתר 5 (B בשריג 2, C בשריג 3, D בשריג 5). השם "@3" = הברה בשריג 3.',
    sections: [
      { name: 'צורת E – מז\'ור', chords: ['F', 'G@3', 'A@5', 'G@3'] },
      { name: 'צורת E – מינור', chords: ['Fm@1', 'Am@5'] },
      { name: 'צורת A', chords: ['B@2', 'C@3', 'D@5', 'Cm@3'] },
      { name: 'שילוב', chords: ['F', 'C@3', 'G@3', 'Am@5'] },
    ],
    extra: [list('**האגודל מאחורי הצוואר**, מול האצבע הראשונה – לא מעל.', 'האצבע הראשונה קצת על הצד (הצד הקשה שלה), קרוב לפס הסריג.', 'פרוט מיתר-מיתר ובדוק שכל אחד מצלצל. מיתר עמום = להזיז את האצבע מעט.', 'בהתחלה זה כואב – 5 דקות ביום מספיקות, ואחרי שבועיים זה מגיע.')],
  }),
  chordEx({
    id: 'ex-andalusian', title: 'המהלך האנדלוסי (Am–G–F–E)', level: 2, key: 'Am / E פריגי', strum: 'rumba', bpm: 90,
    how: 'ארבעה אקורדים שיורדים צעד-צעד – הבסיס של פלמנקו ושל המון שירים ספרדיים וערביים. האקורד האחרון, E, הוא "הבית" של הסולם הערבי (חיג\'אז במי) – נגן אותו מעל המהלך.',
    sections: [
      { name: 'המהלך', chords: ['Am', 'G', 'F', 'E'] },
      { name: 'עם E ארוך', chords: ['Am', 'G', 'F', 'E', 'E', 'F', 'E', 'E'] },
    ],
    extra: [tip('נסה: מישהו (או ההקלטה שלך) מנגן את המהלך, ואתה מאלתר עליו עם הסולם הערבי במי – כל התווים שלו מתאימים.')],
  }),
  scaleEx({
    id: 'ex-harmonic-minor', title: 'לה מינור הרמוני', level: 2, key: 'Am', how: 'סולם בפוזיציה 5, עולה ויורד',
    parts: upDown([...on(6, 5, 7, 8), ...on(5, 5, 7, 8), ...on(4, 6, 7), ...on(3, 4, 5, 7), ...on(2, 5, 6, 9), ...on(1, 5, 7, 8)]),
    text: [
      p('לה מינור עם **G# במקום G**: **A B C D E F G#**. הקפיצה F → G# (טון וחצי) נשמעת מזרחית.'),
      p('הקשר לסולם הערבי: אם מנגנים את אותם תווים אבל מתחילים ומסיימים על E – זה בדיוק חיג\'אז במי.'),
      list('**פוזיציה 5:** אצבע 1 על שריג 5, וכל אצבע אחראית על שריג אחד (5, 6, 7, 8). שריג 4 = אצבע 1 נמתחת, שריג 9 = זרת נמתחת.', '**קצב:** שני תווים לקליק, החל מ-60.'),
    ],
  }),
  scaleEx({
    id: 'ex-hijaz-a', title: 'חיג\'אז בלה (A Hijaz)', level: 2, key: 'A חיג\'אז', how: 'הסולם הערבי מ-A, פוזיציה 5',
    parts: upDown([...on(6, 5, 6), ...on(5, 4, 5, 7), ...on(4, 3, 5, 7), ...on(3, 3, 6, 7), ...on(2, 5, 6, 8), ...on(1, 5, 6)]),
    text: [
      p('אותו סולם ערבי, מ-A: **A Bb C# D E F G**. הקפיצה Bb → C# (שריג 6 במיתר 6 ואז שריג 4 במיתר 5) היא הצליל המזרחי.'),
      list('האקורד שמתחתיו: **A** (או A7). לאלתור – נגן A ומעליו את הסולם.', '**קצב:** שני תווים לקליק, החל מ-60.'),
    ],
  }),
  scaleEx({
    id: 'ex-hijaz-d', title: 'חיג\'אז ברה (D Hijaz)', level: 2, key: 'D חיג\'אז', how: 'הסולם הערבי מ-D, ליד האפס',
    parts: upDown([...on(4, 0, 1, 4), ...on(3, 0, 2, 3), ...on(2, 1, 3, 4), ...on(1, 2, 3, 5)]),
    text: [
      p('הסולם הערבי מ-D: **D Eb F# G A Bb C** – עם מיתרים פתוחים, נוח במיוחד. הקפיצה Eb → F# במיתר 4 (שריג 1 → 4).'),
      list('האקורד שמתחתיו: **D** (או D7).', 'הסולם הזה מאוד נפוץ במוזיקה ים-תיכונית וישראלית – נסה למצוא בו מנגינות שאתה מכיר.'),
    ],
  }),
];
