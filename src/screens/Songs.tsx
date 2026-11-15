import { Blocks } from '../components/Blocks';
import { PieceCheck } from '../components/PieceCheck';
import { SONGS, SONG_BY_ID, type Song } from '../data/songs';
import { LEVEL_NAMES, MASTERED, distinctBars, playerLevel } from '../engine/pieceCheck';
import { useStore, type State } from '../state/store';

/** A full piece's whole tab (the one with bar numbers), if it has one. */
export function pieceTab(s: Song) {
  for (const b of s.blocks) if (b.t === 'tab' && b.bars) return { lines: b.lines, bars: b.bars };
  return null;
}
/** Share of a piece's bars played cleanly. */
export function pieceDone(st: State, s: Song) {
  const t = pieceTab(s);
  if (!t) return 0;
  const d = distinctBars(t.bars);
  const done = st.pieceBars[s.id] ?? {};
  return d.filter((b) => done[b]).length / d.length;
}
import { go } from '../router';

export function SongView({ id }: { id: string }) {
  const s = SONG_BY_ID[id];
  if (!s) return <div className="screen"><p>לא נמצא</p></div>;
  const tab = pieceTab(s);
  return (
    <div className="screen">
      <button className="back" onClick={() => (history.length > 1 ? history.back() : go('plan'))}>→ חזרה</button>
      <h1>{s.title}</h1>
      <p className="muted">{s.artist}{s.level ? ` · רמה ${s.level}: ${LEVEL_NAMES[s.level]}` : ''}</p>
      <div className="song-facts">
        <span>🎼 סולם: <bdi>{s.key}</bdi></span>
        {s.capo ? <span>📎 קאפו: {s.capo}</span> : null}
        <span>✋ {s.how}</span>
        <span>{s.status === 'verified' ? (s.kind === 'piece' || !s.blocks.some((b) => b.t === 'chords') ? '✅ נבדק מול מקור' : '✅ אקורדים מאומתים') : '⚠️ לאמת מול המקור'}</span>
      </div>
      <Blocks blocks={s.blocks} />
      {tab && <PieceCheck id={s.id} lines={tab.lines} bars={tab.bars} />}
      <h3 className="section-title">מקורות וטאב מלא</h3>
      <Blocks blocks={[{ t: 'links', items: s.sources }]} />
      <p className="muted small">מילים וטאבים מלאים של שירים מוגנים בזכויות יוצרים – לכן הם בקישורים ולא כאן.</p>
    </div>
  );
}

/** All the full pieces in the app, easiest first, with what the player can already play and their level. */
export function SongList() {
  const st = useStore();
  const list = [...SONGS].sort((a, b) => (a.level ?? 9) - (b.level ?? 9));
  const lv = playerLevel(list.filter((x) => x.level).map((x) => ({ level: x.level!, done: pieceDone(st, x) })));
  return (
    <div className="screen">
      <button className="back" onClick={() => go('daily')}>→ לגיטרה</button>
      <h1>🎼 יצירות מלאות</h1>
      <div className="why-box">
        <b>הרמה שלי ביצירות: {lv.level ? `${lv.level} – ${LEVEL_NAMES[lv.level]}` : 'עוד לא נקבעה'}</b><br />
        <span className="small">{lv.level
          ? `לפי היצירה הכי קשה שאתה מצליח לנגן (${Math.round(MASTERED * 100)}% מהתיבות נקיות).`
          : `הרמה נקבעת לפי היצירות שאתה מצליח לנגן: יצירה נחשבת "מצליח" כש-${Math.round(MASTERED * 100)}% מהתיבות שלה נקיות – בבדיקה במיקרופון או בסימון ידני.`}
          {lv.next ? ` אתה בדרך לרמה ${lv.next}.` : ''}</span>
      </div>
      <p className="muted small">כל יצירה כתובה במלואה, לפי סדר הנגינה. בכל אחת: מסך מלא, גלילה לפי הקצב, השמעה, ובדיקת נגינה דרך המיקרופון.</p>
      {list.map((x) => {
        const d = pieceDone(st, x);
        return (
          <button key={x.id} className="lesson-row open" onClick={() => go('songs/' + x.id)}>
            <span className="lr-badge">{d >= MASTERED ? '✅' : '🎼'}</span>
            <span className="lr-title">{x.title}<br /><small className="muted">{x.artist}{x.level ? ` · רמה ${x.level}` : ''}{d > 0 ? ` · ${Math.round(d * 100)}% נקי` : ''}</small>
              {d > 0 && <span className="pc-progress small-bar"><span style={{ width: `${d * 100}%` }} /></span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
