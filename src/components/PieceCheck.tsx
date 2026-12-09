import { useEffect, useMemo, useRef, useState } from 'react';
import { MicListener } from '../audio/mic';
import { EventFollower } from '../audio/eventFollow';
import { barEvents, cleanBars, distinctBars, sections } from '../engine/pieceCheck';
import { useRecordHeard } from '../state/heardContext';
import { markPieceBars, useStore } from '../state/store';
import { noteName } from '../theory/theory';
import { MicDenied } from './MicTasks';

type Bars = { bar: number; events: number[][] }[];

/** Listens while a few bars are played, and marks the bars that came out clean. */
export function Listen({ id, bars, onDone }: { id: string; bars: Bars; onDone: (clean: number[], played: number[]) => void }) {
  const flat = useMemo(() => bars.flatMap((b) => b.events), [bars]);
  const barAt = useMemo(() => bars.flatMap((b) => b.events.map(() => b.bar)), [bars]);
  const [, redraw] = useState(0);
  const [denied, setDenied] = useState(false);
  const record = useRef(useRecordHeard());
  const follower = useRef<EventFollower | null>(null);
  const finished = useRef(false);
  const finish = useRef(() => {});
  finish.current = () => {
    const f = follower.current;
    if (finished.current || !f) return;
    finished.current = true;
    // Only bars played to their end count; a bar cut short isn't judged.
    const reached = bars.filter((b) => barAt.lastIndexOf(b.bar) < f.pos);
    const clean = cleanBars(reached, f.marks, f.wrongAt);
    if (f.pos > 0) {
      const ok = f.marks.filter((m) => m === 'ok').length;
      record.current({ kind: 'notes', score: ok / (f.pos + f.wrongAt.length), wrong: f.wrongAt.length });
    }
    markPieceBars(id, clean);
    onDone(clean, reached.map((b) => b.bar));
  };
  useEffect(() => {
    const mic = new MicListener();
    const f = new EventFollower(flat, () => {
      redraw((n) => n + 1);
      if (f.done) { mic.stop(); finish.current(); }
    });
    follower.current = f;
    mic.start((fr) => f.frame(fr)).catch(() => setDenied(true));
    return () => mic.stop();
  }, [flat]);
  if (denied) return <MicDenied />;
  const { pos, marks, wrongAt } = follower.current ?? { pos: 0, marks: [], wrongAt: [] as number[] };
  const now = barAt[pos];
  const barState = (b: number) => {
    const idx = barAt.flatMap((x, i) => (x === b ? [i] : []));
    if (idx.every((i) => i >= pos)) return b === now ? 'now' : '';
    if (idx.some((i) => marks[i] === 'miss') || wrongAt.some((w) => idx.includes(w))) return 'bad';
    return idx.every((i) => marks[i] === 'ok') ? 'ok' : 'now';
  };
  return (
    <div className="note-check">
      <div className="small"><b>🎤 מקשיב…</b> נגן את התיבות בקצב שלך (הבדיקה בודקת את התווים, לא את המהירות).</div>
      <div className="pc-bars" dir="ltr">{bars.map((b) => <span key={b.bar} className={`pc-bar ${barState(b.bar)}`}>{b.bar}</span>)}</div>
      <div className="small muted">
        הבא: <b dir="ltr">{flat[pos] ? flat[pos].map((n) => noteName(n)).join(' + ') : '—'}</b> · תווים שנשמעו נכון: {marks.filter((m) => m === 'ok').length}/{flat.length} · טעויות: {wrongAt.length}
      </div>
      <button className="btn small primary" onClick={() => finish.current()}>■ סיימתי</button>
    </div>
  );
}

/**
 * "What I can already play" for a full piece: its bars (green = played cleanly), a check by ear
 * a few bars at a time, and marking a part by hand.
 */
export function PieceCheck({ id, lines, bars }: { id: string; lines: string[]; bars: number[] }) {
  const s = useStore();
  const done = s.pieceBars[id] ?? {};
  const all = useMemo(() => barEvents(lines, bars), [lines, bars]);
  const parts = useMemo(() => sections(bars), [bars]);
  const total = distinctBars(bars).length;
  const count = distinctBars(bars).filter((b) => done[b]).length;
  const [part, setPart] = useState(0);
  const [listening, setListening] = useState(false);
  const [result, setResult] = useState<{ clean: number[]; played: number[] } | null>(null);
  const [from, to] = parts[part] ?? parts[0];
  const inPart = all.filter((b) => b.bar >= from && b.bar <= to);
  const partDone = inPart.every((b) => done[b.bar]);
  return (
    <section className="piece-check">
      <h3 className="section-title">✅ מה אני כבר מצליח</h3>
      <div className="pc-progress"><span style={{ width: `${(count / total) * 100}%` }} /></div>
      <p className="small">{count} מתוך {total} תיבות{count === total ? ' – כל היצירה! 🎉' : ''}</p>
      <div className="pc-bars" dir="ltr">{distinctBars(bars).map((b) => <span key={b} className={`pc-bar ${done[b] ? 'ok' : ''}`} title={done[b] ? `נקי מ-${done[b]}` : ''}>{b}</span>)}</div>
      <p className="small muted">ירוק = תיבה שניגנת נקי. בכל פעם בודקים קטע של כמה תיבות.</p>
      <div className="row tight wrap">
        <span className="small">קטע:</span>
        {parts.map(([a, z], i) => (
          <button key={a} className={`btn small ${part === i ? 'primary' : 'ghost'}`} onClick={() => { setPart(i); setResult(null); setListening(false); }}>{a}–{z}</button>
        ))}
      </div>
      {listening
        ? <Listen key={part} id={id} bars={inPart} onDone={(clean, played) => { setResult({ clean, played }); setListening(false); }} />
        : (
          <div className="row tight wrap">
            <button className="btn primary" onClick={() => { setResult(null); setListening(true); }}>🎤 בדוק אותי – תיבות {from}–{to}</button>
            {partDone
              ? <button className="btn small ghost" onClick={() => markPieceBars(id, inPart.map((b) => b.bar), false)}>↺ סמן מחדש כלא נקי</button>
              : <button className="btn small ghost" onClick={() => markPieceBars(id, inPart.map((b) => b.bar))}>✓ אני מצליח את הקטע (סימון ידני)</button>}
          </div>
        )}
      {result && (
        <p className={`small ${result.clean.length === result.played.length && result.played.length ? 'ok-text' : ''}`}>
          {result.played.length === 0 ? 'לא הספקת לנגן תיבה שלמה – נסה שוב.' : <>
            נקי: {result.clean.length ? `תיבות ${result.clean.join(', ')}` : 'אף תיבה עדיין'}.
            {result.played.filter((b) => !result.clean.includes(b)).length > 0 && ` לתרגל: תיבות ${result.played.filter((b) => !result.clean.includes(b)).join(', ')} – לאט, תיבה-תיבה, ואז שוב בדיקה.`}
          </>}
        </p>
      )}
      <p className="small muted">הבדיקה שומעת דרך המיקרופון. בחדר שקט ובנגינה ברורה היא הכי מדויקת; אם היא מפספסת משהו שאתה יודע שניגנת נכון – אפשר לסמן ידנית.</p>
    </section>
  );
}
