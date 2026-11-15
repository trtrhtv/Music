import { useState } from 'react';
import type { Section } from '../data/songCards';
import { CH } from '../data/guitarLib';
import { GUITAR_TUNING, PC_SHARP } from '../theory/theory';
import { markPieceBars, useStore } from '../state/store';
import { MicChordTask } from './MicTasks';

/** The notes a chord shape sounds (with a capo, everything moves up). */
export function chordPcs(name: string, capo = 0): number[] {
  const frets = CH[name] ?? [];
  return [...new Set(frets.flatMap((f, i) => (f < 0 ? [] : [(GUITAR_TUNING[i] + f + capo) % 12])))];
}

/** Plays through a section's chords one after another; each one is heard through the mic. */
function ChordRun({ chords, capo, onDone }: { chords: string[]; capo: number; onDone: () => void }) {
  // Back-to-back repeats of a chord are one change.
  const steps = chords.filter((c, i) => c !== chords[i - 1]);
  const [i, setI] = useState(0);
  const name = steps[i];
  const pcs = chordPcs(name, capo);
  return (
    <div className="note-check">
      <div className="pc-bars" dir="ltr">{steps.map((c, k) => <span key={k} className={`pc-bar ${k < i ? 'ok' : k === i ? 'now' : ''}`}>{c}</span>)}</div>
      <div className="small">אקורד {i + 1} מתוך {steps.length}: <b dir="ltr">{name}</b> – פרוט ותן לו לצלצל.</div>
      <MicChordTask key={i} pcs={pcs} names={pcs.map((p) => PC_SHARP[p])} onSuccess={() => setTimeout(() => (i + 1 < steps.length ? setI(i + 1) : onDone()), 500)} />
    </div>
  );
}

/**
 * "What I can already play" for a song card: each section is checked by playing its chords in order
 * (heard through the mic), or marked by hand. Sections are kept as numbers 1, 2, 3…
 */
export function SongCheck({ id, sections, capo = 0 }: { id: string; sections: Section[]; capo?: number }) {
  const s = useStore();
  const done = s.pieceBars[id] ?? {};
  const [run, setRun] = useState<number | null>(null);
  const count = sections.filter((_, i) => done[i + 1]).length;
  return (
    <section className="piece-check">
      <h3 className="section-title">✅ מה אני כבר מצליח</h3>
      <div className="pc-progress"><span style={{ width: `${(count / sections.length) * 100}%` }} /></div>
      <p className="small">{count} מתוך {sections.length} חלקים{count === sections.length ? ' – כל השיר! 🎉' : ''}</p>
      {sections.map((sec, i) => (
        <div key={i} className="song-sec">
          <div className="row tight wrap">
            <span className={`pc-bar ${done[i + 1] ? 'ok' : ''}`}>{done[i + 1] ? '✓' : i + 1}</span>
            <b>{sec.name}</b>
            <span className="small muted" dir="ltr">{sec.chords.filter((c, k) => c !== sec.chords[k - 1]).join(' → ')}</span>
          </div>
          {run === i
            ? <ChordRun chords={sec.chords} capo={capo} onDone={() => { markPieceBars(id, [i + 1]); setRun(null); }} />
            : (
              <div className="row tight wrap">
                <button className="btn small primary" onClick={() => setRun(i)}>🎤 בדוק את החילופים</button>
                {done[i + 1]
                  ? <button className="btn small ghost" onClick={() => markPieceBars(id, [i + 1], false)}>↺ סמן מחדש</button>
                  : <button className="btn small ghost" onClick={() => markPieceBars(id, [i + 1])}>✓ אני מצליח (ידני)</button>}
              </div>
            )}
        </div>
      ))}
      <p className="small muted">הבדיקה שומעת כל אקורד לפי הסדר – כשהוא נשמע נקי עוברים לבא. כשכל החלק עובר, הוא מסומן. {capo ? `(מנגנים עם קאפו בשריג ${capo} – הבדיקה מתחשבת בזה.)` : ''}</p>
    </section>
  );
}
