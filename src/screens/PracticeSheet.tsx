import { rich } from '../components/rich';
import { go } from '../router';

/**
 * The practice sheet: what to practise, in what order, and exactly how to pick – one page to copy
 * to paper (or print). Every item links to its exercise in the app.
 */

const Open = ({ to }: { to: string }) => <button className="link small no-print" onClick={() => go(to)}>פתח ←</button>;

const SCALES: [string, string, string | null][] = [
  ['**חימום כרומטי 1-2-3-4** – כל יום, 2 דקות, לפני הכול', '(תמיד)', 'songs/ex-chromatic'],
  ['**לה מינור טבעי** (התרגיל מהסרטון)', 'נקי ב-80 BPM', 'songs/video-a-minor'],
  ['**לה מינור הרמוני** – כמו קודם, רק G נהיה G#', 'הקפיצה \u2066F→G#\u2069 חלקה', 'songs/ex-harmonic-minor'],
  ['**חיג\'אז במי** (מהסרטון) – אותם תווים, מתחילים מ-E', 'נקי ב-70', 'songs/video-e-arabic'],
  ['**חיג\'אז ברה** – ליד האפס, עם מיתרים פתוחים', 'נקי ב-70', 'songs/ex-hijaz-d'],
  ['**חיג\'אז בלה** – פוזיציה 5, הכי קשה מהשלושה', '—', 'songs/ex-hijaz-a'],
];

const PICKS: { title: string; how: string; on: string; secret: string; to?: string }[] = [
  { title: '1. פריטת Dust in the Wind (להתחיל ממנה)', how: 'p על מיתר 5 **+** m על מיתר 2 ביחד, ואז i על 3, p על 4, m על 2, p על 5, i על 3, p על 4 – ואקורד הבא.', on: 'C, Am, G/B. כשהבס על מיתר 6 (G) – האגודל על 6 ו-4.', secret: 'האגודל עושה רק 5 ו-4; שאר האצבעות לא זזות ממיתר למיתר.', to: 'songs/dust-in-the-wind' },
  { title: '2. ארפג\'ו p-i-m-a-m-i (6 תווים, משקל 3)', how: 'p על הבס, i על 3, m על 2, a על 1, m על 2, i על 3.', on: 'Hallelujah, House of the Rising Sun, כל שיר ב-3/4 או 6/8.', secret: 'כל אצבע = מיתר אחד קבוע. לא קופצים.', to: 'songs/hallelujah' },
  { title: '3. שלישיות של רומנסה וטארגה', how: 'p **+** a ביחד (בס + מנגינה על מיתר 1), ואז m על 2, ואז i על 3 – שלוש פעמים בתיבה.', on: 'רומנסה, אטיודה במי מינור של טארגה.', secret: 'המנגינה (a) חזקה, m ו-i רכות.', to: 'songs/tarrega-em' },
  { title: '4. מכה – פולק (D - D U - U D U)', how: 'למטה, למטה-למעלה, למעלה-למטה-למעלה.', on: 'Knockin\', Let It Be, Stand by Me.', secret: 'היד זזה כל הזמן, גם כשלא פוגעת.', to: 'songs/knockin' },
  { title: '5. רומבה פלמנקו', how: 'מכה למטה, "גולפה" (כף היד מכה ומשתיקה), למעלה, למטה, למעלה.', on: 'המהלך Am–G–F–E.', secret: 'הגולפה היא ההקשה – לא מכה על המיתרים.', to: 'songs/ex-andalusian' },
];

const CHORDS: [string, string | null][] = [
  ['**חילופים בין אקורדים פתוחים** בלי לעצור את יד ימין: G↔C, C↔Am, D↔G, Em↔C', null],
  ['**ברה בצורת E:** F בשריג 1, ואז G בשריג 3 – 5 דקות ביום', 'songs/ex-barre'],
  ['**ברה בצורת A:** Bm בשריג 2, ואז C בשריג 3', 'songs/ex-barre'],
  ['**המהלך האנדלוסי** Am → G → F → E (F בברה מלאה)', 'songs/ex-andalusian'],
];

const DAYS: [string, string][] = [
  ['יום 1', 'כרומטי (2 דק\') · הסולם הנוכחי (10 דק\') · פריטת Dust על C–Am–G/B (15 דק\')'],
  ['יום 2', 'כרומטי · ברה (10 דק\') · רומנסה או טארגה בשלישיות (15 דק\')'],
  ['יום 3', 'כרומטי · Am–G–F–E ברומבה + אלתור בחיג\'אז מעליו (10 דק\') · ארפג\'ו p-i-m-a-m-i על Hallelujah (15 דק\')'],
  ['←', 'חוזרים ליום 1'],
];

export function PracticeSheet() {
  return (
    <div className="screen sheet">
      <button className="back no-print" onClick={() => go('daily')}>→ לתרגול היומי</button>
      <h1>📝 דף תרגול</h1>
      <p className="small">להעתיק לדף (או להדפיס) ולשים ליד הגיטרה. כל דבר כאן – בלחיצה על "פתח" הוא נפתח באפליקציה.</p>
      <button className="btn ghost no-print" onClick={() => print()}>🖨️ הדפס / שמור כ-PDF</button>

      <div className="why-box">
        <b>מקרא:</b> מיתר 1 = הכי דק, 6 = הכי עבה · <b>יד ימין:</b> <bdi>p</bdi> = אגודל, <bdi>i</bdi> = אצבע, <bdi>m</bdi> = אמה, <bdi>a</bdi> = קמיצה ·
        <b> מהירות:</b> מתחילים ב-<bdi>60 BPM</bdi>. אחרי 3 פעמים נקי ברצף – עולים ב-5.
      </div>

      <h2>א. סולמות – לפי הסדר</h2>
      <table className="sheet-table">
        <thead><tr><th>#</th><th>סולם</th><th>עוברים לבא כש…</th><th className="no-print" /></tr></thead>
        <tbody>{SCALES.map(([t, next, to], i) => <tr key={i}><td>{i}</td><td>{rich(t)}</td><td>{next}</td><td className="no-print">{to && <Open to={to} />}</td></tr>)}</tbody>
      </table>
      <p className="small">💡 <b>מה שמחבר הכול:</b> כשחיג'אז במי יושב – נגן <bdi>Am → G → F → E</bdi> ואלתר מעליו עם הסולם.</p>

      <h2>ב. פריטות – בדיוק מה עושים</h2>
      <p className="small">סדר הלמידה: 1 ← 3 ← 2 ← 5 (את 4 כנראה כבר יש לך).</p>
      {PICKS.map((k) => (
        <div key={k.title} className="sheet-pick">
          <b>{k.title}</b> {k.to && <Open to={k.to} />}
          <div><b>איך:</b> <span dir="auto">{rich(k.how)}</span></div>
          <div><b>על מה:</b> {k.on}</div>
          <div><b>הסוד:</b> {k.secret}</div>
        </div>
      ))}

      <h2>ג. אקורדים – לפי הסדר</h2>
      <ol>{CHORDS.map(([t, to], i) => <li key={i}>{rich(t)} {to && <Open to={to} />}</li>)}</ol>

      <h2>ד. כל יום – 2–3 דברים, ברוטציה</h2>
      <table className="sheet-table">
        <tbody>{DAYS.map(([d, what]) => <tr key={d}><td><b>{d}</b></td><td>{what}</td></tr>)}</tbody>
      </table>
      <ul className="small">
        <li>חלק אחד טוב עדיף על הרבה חצי-חצי.</li>
        <li>משהו נשבר? מאטים ב-10 BPM, לא מוותרים.</li>
        <li>פעם בשבוע – בדיקה במיקרופון באפליקציה, לראות מה כבר ירוק.</li>
      </ul>
    </div>
  );
}
