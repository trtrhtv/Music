import { Timer } from '../components/RhythmTools';
import { MyTabsButton, PiecesButton } from '../components/WholePiece';
import { SONGS, type Song } from '../data/songs';
import { MASTERED, playerLevel } from '../engine/pieceCheck';
import { go } from '../router';
import { useEffect, useState } from 'react';
import { easyChoose, easyDone, easyExtra, easyKeepPicks, easySwap, easyToday, today, useStore, type State } from '../state/store';
import { SONG_BY_ID } from '../data/songs';
import { pieceDone } from './Songs';

/**
 * The daily practice, simply: a bit of warm-up and chords, a scale, a song and a piece – about an
 * hour, no fixed order. The picks change every day; "something else" swaps one.
 */

interface Slot { id: string; icon: string; title: string; min: number; pool: (s: Song) => boolean; hint: string }
const SLOTS: Slot[] = [
  { id: 'warm', icon: '🔥', title: 'חימום ואקורדים', min: 10, pool: (s) => s.kind === 'exercise' && (s.cat === 'warmup' || s.cat === 'chords'), hint: 'להתחמם ולעבוד על חילופי אקורדים.' },
  { id: 'scale', icon: '🎯', title: 'סולם', min: 10, pool: (s) => s.kind === 'exercise' && s.cat === 'scale', hint: 'לאט ונקי, ואז עוד קצת מהר.' },
  { id: 'song', icon: '🎸', title: 'שיר', min: 20, pool: (s) => s.kind === 'song' && s.status === 'verified', hint: 'לנגן ולהנות – חלק אחד טוב עדיף על כל השיר חצי.' },
  { id: 'piece', icon: '🎼', title: 'יצירה', min: 20, pool: (s) => s.kind === 'piece', hint: 'קטע של כמה תיבות: לאט, ואז בדיקה במיקרופון.' },
];

/** A stable number from a string (the same pick all day). */
const hash = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** What to play in a slot today: things not mastered yet, around the player's level. */
export function pickFor(st: State, slot: Slot, offset: number, date = today()) {
  const lv = playerLevel(SONGS.filter((x) => x.level && x.status === 'verified').map((x) => ({ level: x.level!, done: pieceDone(st, x) }))).level;
  const all = SONGS.filter(slot.pool).sort((a, b) => a.id.localeCompare(b.id));
  const fits = all.filter((x) => pieceDone(st, x) < MASTERED && (x.level ?? 1) <= Math.max(2, lv + 1));
  const pool = fits.length ? fits : all;
  return pool.length ? pool[(hash(date + slot.id) + offset) % pool.length] : null;
}

const KIND_NAMES: Record<Song['kind'], string> = { exercise: '🎯 סולמות ותרגילים', song: '🎸 שירים', piece: '🎼 יצירות' };

/** The collection to choose from: easiest first, with how much of each is already played. */
function Chooser({ items, current, onPick, st }: { items: Song[]; current?: string; onPick: (id: string) => void; st: State }) {
  const groups = (['exercise', 'song', 'piece'] as const).map((k) => [k, items.filter((x) => x.kind === k).sort((a, b) => (a.level ?? 9) - (b.level ?? 9))] as const).filter(([, v]) => v.length);
  return (
    <div className="chooser">
      {groups.map(([k, list]) => (
        <div key={k}>
          {groups.length > 1 && <div className="small muted">{KIND_NAMES[k]}</div>}
          {list.map((x) => {
            const d = pieceDone(st, x);
            return (
              <button key={x.id} className={`chooser-item ${x.id === current ? 'on' : ''}`} onClick={() => onPick(x.id)}>
                <bdi>{x.title}</bdi>
                <small className="muted">{x.level ? ` · רמה ${x.level}` : ''}{d > 0 ? ` · ${Math.round(d * 100)}%` : ''}{d >= MASTERED ? ' ✅' : ''}</small>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** One practice card: what to play, open it, swap it, choose from the collection, done, a timer. */
function Card({ k, icon, title, min, hint, pick, done, pool, onSwap, onChoose, onRemove, st }: {
  k: string; icon: string; title: string; min: number; hint: string; pick: Song | null; done: boolean; pool: Song[];
  onSwap?: () => void; onChoose: (id: string) => void; onRemove?: () => void; st: State;
}) {
  const [choosing, setChoosing] = useState(false);
  const d = pick ? pieceDone(st, pick) : 0;
  return (
    <div className={`daily-row easy-card ${done ? 'done' : ''}`}>
      <div className="dr-head">
        <button className="dr-check" onClick={() => pick && easyDone(k, pick.id)} aria-label={done ? 'בטל סימון' : 'סמן שעשיתי'}>{done ? '✓' : ''}</button>
        <button className="dr-main" onClick={() => pick && go('songs/' + pick.id)}>
          <span className="dr-cat">{icon} {title} · {min} דק'</span>
          <span className="dr-title"><bdi>{pick?.title ?? '—'}</bdi></span>
          <span className="small muted">{pick ? `${pick.how}${d > 0 ? ` · ${Math.round(d * 100)}% מצליח` : ''}` : ''}</span>
        </button>
      </div>
      <p className="small muted">{hint}</p>
      <div className="row tight wrap">
        {pick && <button className="btn small primary" onClick={() => go('songs/' + pick.id)}>פתח ←</button>}
        {onSwap && <button className="btn small ghost" onClick={onSwap}>🔀 משהו אחר</button>}
        <button className={`btn small ${choosing ? 'primary' : 'ghost'}`} onClick={() => setChoosing(!choosing)}>📚 בחר מהאוסף</button>
        <button className="btn small ghost" onClick={() => pick && easyDone(k, pick.id)}>{done ? 'בטל ✓' : '✓ עשיתי'}</button>
        {onRemove && <button className="btn small ghost" onClick={onRemove}>✕ הסר</button>}
      </div>
      {choosing && <Chooser items={pool} current={pick?.id} st={st} onPick={(id) => { onChoose(id); setChoosing(false); }} />}
      <Timer minutes={min} />
    </div>
  );
}

export function EasyDaily() {
  const [adding, setAdding] = useState(false);
  const st = useStore();
  const e = easyToday(st);
  const done = SLOTS.filter((s) => e.done.includes(s.id)).length;
  // Today's picks are kept once made: coming back later (or after progress changes what fits) shows the same.
  const picks = Object.fromEntries(SLOTS.map((slot) => {
    const kept = e.picks?.[slot.id];
    return [slot.id, kept && SONG_BY_ID[kept] ? SONG_BY_ID[kept] : pickFor(st, slot, e.offset[slot.id] ?? 0)];
  }));
  const missing = SLOTS.some((slot) => !e.picks?.[slot.id] && picks[slot.id]);
  useEffect(() => {
    if (missing) easyKeepPicks(Object.fromEntries(SLOTS.flatMap((slot) => (picks[slot.id] ? [[slot.id, picks[slot.id]!.id]] : []))));
  });
  // The last days' practice, newest first (today included).
  const byDay = new Map<string, string[]>();
  for (const l of [...st.easyLog].reverse()) {
    const t = SONG_BY_ID[l.id]?.title;
    if (t) byDay.set(l.date, [...(byDay.get(l.date) ?? []), t]);
  }
  const days = [...byDay.entries()].slice(0, 7);
  return (
    <div className="screen">
      <h1>🎸 התרגול של היום</h1>
      <p className="muted small">קצת מכל דבר, בלי סדר קבוע – כשעה. {done}/{SLOTS.length} עשית היום.</p>
      <button className="lesson-row open" onClick={() => go('sheet')}>
        <span className="lr-badge">📝</span>
        <span className="lr-title">דף תרגול – מה להוריד לדף<br /><small className="muted">סדר הסולמות, הפריטות בדיוק (איזה מיתר, איזו אצבע), אקורדים ותוכנית ל-3 ימים · אפשר להדפיס</small></span>
      </button>
      {SLOTS.map((slot) => (
        <Card key={slot.id} k={slot.id} icon={slot.icon} title={slot.title} min={slot.min} hint={slot.hint} st={st}
          pick={picks[slot.id]} done={e.done.includes(slot.id)} pool={SONGS.filter(slot.pool)}
          onSwap={() => easySwap(slot.id)} onChoose={(id) => easyChoose(slot.id, id)} />
      ))}
      {(e.extra ?? []).map((id) => SONG_BY_ID[id] && (
        <Card key={id} k={`x:${id}`} icon="➕" title="עוד תרגול" min={10} hint="תרגול שהוספת להיום." st={st}
          pick={SONG_BY_ID[id]} done={e.done.includes(`x:${id}`)} pool={SONGS}
          onChoose={(nid) => { easyExtra(id, false); easyExtra(nid); }} onRemove={() => easyExtra(id, false)} />
      ))}
      <button className={`btn wide ${adding ? 'primary' : 'ghost'}`} onClick={() => setAdding(!adding)}>➕ עוד תרגול להיום</button>
      {adding && <Chooser items={SONGS.filter((x) => x.status === 'verified')} st={st} onPick={(id) => { easyExtra(id); setAdding(false); }} />}
      {done === SLOTS.length && <p className="ok-text">🎉 סיימת להיום! רוצה עוד? לחץ "משהו אחר" בכל כרטיס, או נגן חופשי.</p>}
      {days.length > 0 && (
        <section>
          <h3 className="section-title">📅 מה עשיתי</h3>
          {days.map(([d, items]) => (
            <p key={d} className="small"><b>{d === today() ? 'היום' : new Date(d).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' })}:</b> {items.map((t, i) => <span key={i}>{i > 0 ? ' · ' : ''}<bdi>{t}</bdi></span>)}</p>
          ))}
        </section>
      )}
      <PiecesButton />
      <MyTabsButton />
      <button className="btn ghost wide" onClick={() => go('daily/full')}>📋 התרגול המפורט (הרשימה הקודמת, 2–3 שעות)</button>
    </div>
  );
}
