import { useMemo, useState } from 'react';
import type { Section } from '../data/songCards';
import { CH } from '../data/guitarLib';
import { GUITAR_TUNING, PC_SHARP } from '../theory/theory';
import { markPieceBars, useStore } from '../state/store';
import { MicChordTask } from './MicTasks';
import { Listen } from './PieceCheck';
import { parseTab } from '../audio/tabPlayer';
import type { Rhythm } from '../audio/rhythm';
import { PlayCheck } from './PlayCheck';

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

/** A section of the practice picking tab as bars of moments – with the capo, every note sounds higher. */
function pickBars(lines: string[], bars: number[], capo: number) {
  const cut = lines.map((l) => l.split('|'));
  return bars.map((n) => ({ bar: n, events: parseTab(cut.map((b) => b[n - 1])).map((ev) => ev.map((m) => m + capo)) }));
}

/**
 * "What I can already play" for a song card: each section is checked by playing its chords in order
 * (heard through the mic) – or, for fingerpicked songs, its picking note by note – or marked by hand.
 * Sections are kept as numbers 1, 2, 3…
 */
export function SongCheck({ id, sections, capo = 0, pickTab, rhythm, bpm = 70 }: { id: string; sections: Section[]; capo?: number; pickTab?: { lines: string[]; sections: number[][] }; rhythm?: Rhythm; bpm?: number }) {
  const s = useStore();
  const done = s.pieceBars[id] ?? {};
  const [run, setRun] = useState<number | null>(null);
  const [picking, setPicking] = useState<number | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [result, setResult] = useState('');
  // The bars to listen for stay the same object while listening (a new one would restart the mic).
  const listenBars = useMemo(() => (picking !== null && pickTab ? pickBars(pickTab.lines, pickTab.sections[picking], capo) : []), [picking, pickTab, capo]);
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
          {picking === i && pickTab
            ? <Listen id={`${id}:pick`} bars={listenBars} onDone={(clean, played) => {
                const all = pickTab.sections[i].every((b) => clean.includes(b));
                if (all) markPieceBars(id, [i + 1]);
                setResult(all ? `✓ "${sec.name}" – כל התיבות נקיות!` : played.length ? `"${sec.name}": נקי ${clean.length}/${pickTab.sections[i].length} תיבות. לתרגל: ${played.filter((b) => !clean.includes(b)).map((b) => sec.chords[pickTab.sections[i].indexOf(b)]).join(', ') || 'תיבות שלא הגעת אליהן'}.` : 'לא הספקת לנגן תיבה שלמה – נסה שוב.');
                setPicking(null);
              }} />
            : playing === i && rhythm
            ? <><PlayCheck chords={sec.chords} rhythm={rhythm} bpm={bpm} capo={capo} onPass={() => markPieceBars(id, [i + 1])} /><button className="btn small ghost" onClick={() => setPlaying(null)}>סגור</button></>
            : run === i
            ? <ChordRun chords={sec.chords} capo={capo} onDone={() => { if (!rhythm) markPieceBars(id, [i + 1]); else setResult(`האקורדים של "${sec.name}" נשמעים טוב – עכשיו בדיקת נגינה מלאה, במקצב.`); setRun(null); }} />
            : (
              <div className="row tight wrap">
                {pickTab
                  ? <button className="btn small primary" onClick={() => { setResult(''); setPicking(i); }}>🎤 בדוק את הפריטה</button>
                  : rhythm
                  ? <>
                      <button className="btn small primary" onClick={() => setPlaying(i)}>🎤 בדיקת נגינה מלאה</button>
                      <button className="btn small ghost" onClick={() => setRun(i)}>רק האקורדים</button>
                    </>
                  : <button className="btn small primary" onClick={() => setRun(i)}>🎤 בדוק את החילופים</button>}
                {done[i + 1]
                  ? <button className="btn small ghost" onClick={() => markPieceBars(id, [i + 1], false)}>↺ סמן מחדש</button>
                  : <button className="btn small ghost" onClick={() => markPieceBars(id, [i + 1])}>✓ אני מצליח (ידני)</button>}
              </div>
            )}
        </div>
      ))}
      {result && <p className="small ok-text">{result}</p>}
      <p className="small muted">{pickTab ? 'בדיקת הפריטה עוקבת אחרי טאב "פריטה לתרגול" תו-תו: מיתר נכון, תו נכון, לפי הסדר. תיבה עם תו חסר או שגוי לא נחשבת נקייה.' : rhythm ? 'בדיקת נגינה מלאה: מנגנים את החלק במקצב, והאפליקציה בודקת את המכות, האקורדים והחילופים בזמן – רק זה מסמן את החלק. "רק האקורדים" = תרגול מהיר של האצבעות, אקורד-אקורד.' : 'הבדיקה שומעת כל אקורד לפי הסדר – כשהוא נשמע נקי עוברים לבא.'} {capo ? `(מנגנים עם קאפו בשריג ${capo} – הבדיקה מתחשבת בזה.)` : ''}</p>
    </section>
  );
}
