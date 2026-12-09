import { Blocks } from '../components/Blocks';
import { PieceCheck } from '../components/PieceCheck';
import { SongCheck } from '../components/SongCheck';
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
  if (s.sections) return s.sections.filter((_, i) => (st.pieceBars[s.id] ?? {})[i + 1]).length / s.sections.length;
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
      {tab && !s.sections && <PieceCheck id={s.id} lines={tab.lines} bars={tab.bars} />}
      {s.sections && <SongCheck id={s.id} sections={s.sections} capo={s.capo} pickTab={s.pickTab} rhythm={s.rhythm} bpm={s.bpm} />}
      {s.sources.length > 0 && <>
        <h3 className="section-title">מקורות וטאב מלא</h3>
        <Blocks blocks={[{ t: 'links', items: s.sources }]} />
        {s.kind === 'song' && <p className="muted small">מילים וטאבים מלאים של שירים מוגנים בזכויות יוצרים – לכן הם בקישורים ולא כאן.</p>}
      </>}
    </div>
  );
}

function Row({ x, st }: { x: Song; st: State }) {
  const d = pieceDone(st, x);
  return (
    <button className="lesson-row open" onClick={() => go('songs/' + x.id)}>
      <span className="lr-badge">{d >= MASTERED ? '✅' : x.kind === 'song' ? '🎸' : x.kind === 'exercise' ? '🎯' : '🎼'}</span>
      <span className="lr-title"><bdi>{x.title}</bdi><br /><small className="muted">{x.artist}{x.level ? ` · רמה ${x.level}` : ''}{d > 0 ? ` · ${Math.round(d * 100)}% מצליח` : ''}</small>
        {d > 0 && <span className="pc-progress small-bar"><span style={{ width: `${d * 100}%` }} /></span>}
      </span>
    </button>
  );
}

/** Songs and full pieces, easiest first, with what the player can already play and their level. */
export function SongList() {
  const st = useStore();
  const byLevel = (a: Song, b: Song) => (a.level ?? 9) - (b.level ?? 9);
  const songs = SONGS.filter((x) => x.kind === 'song').sort(byLevel);
  const pieces = SONGS.filter((x) => x.kind === 'piece').sort(byLevel);
  const exercises = SONGS.filter((x) => x.kind === 'exercise').sort(byLevel);
  const lv = playerLevel(SONGS.filter((x) => x.level && x.status === 'verified').map((x) => ({ level: x.level!, done: pieceDone(st, x) })));
  return (
    <div className="screen">
      <button className="back" onClick={() => go('daily')}>→ לגיטרה</button>
      <h1>🎸 שירים ויצירות</h1>
      <div className="why-box">
        <b>הרמה שלי: {lv.level ? `${lv.level} – ${LEVEL_NAMES[lv.level]}` : 'עוד לא נקבעה'}</b><br />
        <span className="small">{lv.level
          ? `לפי השיר או היצירה הכי קשים שאתה מצליח לנגן (${Math.round(MASTERED * 100)}% מהם).`
          : `הרמה נקבעת לפי מה שאתה מצליח לנגן: שיר או יצירה נחשבים "מצליח" כש-${Math.round(MASTERED * 100)}% מהם עברו – בבדיקה במיקרופון או בסימון ידני.`}
          {lv.next ? ` אתה בדרך לרמה ${lv.next}.` : ''}</span>
      </div>
      <h3 className="section-title">🎸 שירים קלאסיים</h3>
      <p className="muted small">אקורדים, סדר החלקים, מקצב לנגינה ובדיקת חילופי אקורדים במיקרופון. הטאב המלא והמילים – בקישור בכל שיר.</p>
      {songs.map((x) => <Row key={x.id} x={x} st={st} />)}
      <h3 className="section-title">🎼 יצירות לגיטרה (טאב מלא)</h3>
      <p className="muted small">כל יצירה כתובה במלואה, לפי סדר הנגינה, עם בדיקת נגינה תיבה-תיבה.</p>
      {pieces.map((x) => <Row key={x.id} x={x} st={st} />)}
      <h3 className="section-title">🎯 סולמות ותרגילים</h3>
      <p className="muted small">סולמות, אקורדי ברה, המהלך האנדלוסי ותרגילים מסרטונים ששלחת – עם בדיקה במיקרופון.</p>
      {exercises.map((x) => <Row key={x.id} x={x} st={st} />)}
    </div>
  );
}
