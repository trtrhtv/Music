import { useEffect, useRef, useState } from 'react';
import { checkPlay, playPassed, type PlayResult } from '../audio/playCheck';
import type { Rhythm } from '../audio/rhythm';
import { audio, playNote } from '../audio/synth';
import { BpmControl } from './RhythmTools';
import { MicDenied } from './MicTasks';
import { chordPcs } from './SongCheck';

/**
 * The full check of a strummed section: a bar of count-in clicks, then the player plays the section
 * alone (no click, so the speaker doesn't leak into the mic). Then: were the strums where the pattern
 * has them, was each bar's chord right, and was the change already there on beat 1.
 */
export function PlayCheck({ chords, rhythm, bpm: songBpm, capo = 0, onPass }: { chords: string[]; rhythm: Rhythm; bpm: number; capo?: number; onPass: () => void }) {
  const [bpm, setBpm] = useState(Math.max(40, Math.round((songBpm * 0.75) / 5) * 5));
  const [phase, setPhase] = useState<'idle' | 'count' | 'rec' | 'done' | 'denied'>('idle');
  const [beat, setBeat] = useState(0);
  const [bar, setBar] = useState(0);
  const [res, setRes] = useState<PlayResult | null>(null);
  const stopRef = useRef<() => void>(() => {});
  useEffect(() => () => stopRef.current(), []);

  async function start() {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch { setPhase('denied'); return; }
    const c = audio();
    const src = c.createMediaStreamSource(stream);
    const proc = c.createScriptProcessor(4096, 1, 1);
    const mute = c.createGain();
    mute.gain.value = 0;
    const chunks: Float32Array[] = [];
    proc.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    src.connect(proc).connect(mute).connect(c.destination);
    const t0 = c.currentTime;
    const spb = 60 / bpm;
    const first = t0 + 0.4;
    for (let i = 0; i < rhythm.beats; i++) playNote(i === 0 ? 88 : 84, { at: first + i * spb, dur: 0.08, vel: 0.9 });
    const playStart = first + rhythm.beats * spb;
    const barLen = rhythm.beats * spb;
    const end = playStart + chords.length * barLen + 0.4;
    const timers: number[] = [];
    for (let i = 0; i < rhythm.beats; i++) timers.push(window.setTimeout(() => setBeat(i + 1), (first + i * spb - c.currentTime) * 1000));
    for (let b = 0; b < chords.length; b++) timers.push(window.setTimeout(() => { setPhase('rec'); setBar(b); }, (playStart + b * barLen - c.currentTime) * 1000));
    let stopped = false;
    const stop = (analyse: boolean) => {
      if (stopped) return;
      stopped = true;
      timers.forEach(clearTimeout);
      src.disconnect(); proc.disconnect(); mute.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      if (!analyse) { setPhase('idle'); return; }
      const all = new Float32Array(chunks.reduce((n, a) => n + a.length, 0));
      let o = 0;
      for (const a of chunks) { all.set(a, o); o += a.length; }
      const r = checkPlay(all, c.sampleRate, playStart - t0, bpm, rhythm, chords.map((n) => ({ name: n, pcs: chordPcs(n, capo) })));
      setRes(r);
      setPhase('done');
      if (playPassed(r).pass) onPass();
    };
    timers.push(window.setTimeout(() => stop(true), (end - c.currentTime) * 1000));
    stopRef.current = () => stop(false);
    setRes(null); setBeat(0); setBar(0);
    setPhase('count');
  }

  if (phase === 'denied') return <MicDenied />;
  const p = res ? playPassed(res) : null;
  return (
    <div className="note-check">
      <div className="small"><b>🎤 בדיקת נגינה מלאה</b> – המקצב, האקורדים והחילופים.</div>
      {phase === 'idle' && (
        <>
          <p className="small muted">שומעים {rhythm.beats} קליקים, ואז מנגנים את החלק לבד – {chords.length} תיבות, אקורד לכל תיבה, במקצב של השיר. האפליקציה בודקת שהמכות נופלות במקומות של המקצב (ולא בהפסקות שלו), שכל אקורד נכון, ושהחילוף כבר שם בפעמה הראשונה של התיבה. (כיוון המכה – למטה או למעלה – לא נבדק.)</p>
          <BpmControl bpm={bpm} setBpm={setBpm} min={40} />
          <button className="btn primary wide" onClick={start}>▶ התחל</button>
        </>
      )}
      {phase === 'count' && <div className="count-in" dir="ltr">{beat || '…'}</div>}
      {phase === 'rec' && (
        <>
          <div className="pc-bars" dir="ltr">{chords.map((ch, i) => <span key={i} className={`pc-bar ${i === bar ? 'now' : ''}`}>{ch}</span>)}</div>
          <p className="small"><b>נגן!</b> עכשיו: <b dir="ltr">{chords[bar]}</b>{chords[bar + 1] ? <> · הבא: <span dir="ltr">{chords[bar + 1]}</span></> : ''}</p>
          <button className="btn ghost small" onClick={() => stopRef.current()}>■ בטל</button>
        </>
      )}
      {phase === 'done' && res && p && (
        res.hits === 0 ? <p className="small">לא שמעתי נגינה. קרב את הטלפון לגיטרה ונסה שוב.</p> : (
          <>
            <div className="pc-bars" dir="ltr">{res.bars.map((b, i) => <span key={i} className={`pc-bar ${b.ok && b.onTime ? 'ok' : 'bad'}`} title={!b.ok ? 'אקורד לא נכון' : !b.onTime ? 'החילוף איחר' : 'נקי'}>{b.chord}{b.ok && !b.onTime ? ' ⏱' : ''}</span>)}</div>
            <ul className="small">
              <li className={p.pattern >= 0.8 && p.extra <= 0.15 ? 'ok-text' : ''}>מקצב: {res.hits}/{res.expected} מכות במקום{res.extra ? ` · ${res.extra} מכות מיותרות (בהפסקות של המקצב)` : ''}</li>
              <li className={p.chordsOk >= 0.85 ? 'ok-text' : ''}>אקורדים: {res.bars.filter((b) => b.ok).length}/{res.bars.length} נכונים{res.bars.some((b) => !b.ok) ? ` – לתרגל: ${[...new Set(res.bars.filter((b) => !b.ok).map((b) => b.chord))].join(', ')}` : ''}</li>
              <li className={p.onTime >= 0.75 ? 'ok-text' : ''}>חילופים בזמן: {res.bars.filter((b) => b.onTime).length}/{res.bars.length}{res.bars.some((b, i) => i > 0 && b.ok && !b.onTime) ? ' (⏱ = האקורד הגיע אחרי הפעמה הראשונה)' : ''}</li>
            </ul>
            <p className={p.pass ? 'ok-text' : 'small'}>{p.pass ? '✓ החלק עבר!' : 'עוד לא – תרגל את מה שמסומן, אפשר גם להאט, ונסה שוב.'}</p>
            <button className="btn small primary" onClick={() => setPhase('idle')}>שוב</button>
          </>
        )
      )}
    </div>
  );
}
