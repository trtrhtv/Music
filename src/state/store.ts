import { useSyncExternalStore } from 'react';
import { lessonsFor } from '../data/curriculum';
import type { Domain } from '../engine/types';
import type { TrackId } from '../data/tracks';
import type { DailyCatId } from '../data/daily';
import type { PlanLogEntry, PracticePlan } from '../data/plans';

export interface Profile {
  guitarExp: number; // 0..4
  pianoExp: number;
  readsNotes: number;
  knowsTheory: number;
  goal: string;
  hasGuitar: boolean;
  hasPiano: boolean;
}

export interface PlanProgress { week: number; bpm: Record<string, number>; streak: Record<string, number>; log: PlanLogEntry[] }

/** A tab the player pasted in ("my tabs"): kept only on this device, never part of the app's content. */
export interface MyTab { id: string; title: string; text: string; bpm: number; beats: number; added: string }
export interface JournalEntry { date: string; session: string; goal: string; good: string; next: string }

/** One microphone check of the guitar program: what was heard, where, and how well (0–1). */
export interface Heard {
  date: string;
  kind: 'timing' | 'notes';
  track: TrackId;
  stage: number;
  /** The exercise it was played in (absent: the stage test). */
  ex?: string;
  bpm?: number;
  score: number;
  /** Timing: average drift in ms (+ slowing down, − rushing). Notes: wrong notes. */
  drift?: number;
  wrong?: number;
}

export interface State {
  version: 1;
  placed: boolean;
  profile: Profile | null;
  /** Current unlocked level per domain (1..5). */
  levels: Record<Domain, number>;
  /** Level the placement test found (lessons below it count as "known"). */
  placedLevels: Record<Domain, number>;
  lessons: Record<string, { best: number; passed: boolean; attempts: number }>;
  genStats: Record<string, { right: number; total: number; last: number }>;
  days: string[];
  xp: number;
  /**
   * Guitar program: current stage per track (1–5, 6 = done), the days each stage test was passed
   * ("track:stage" → dates), BPM log per exercise, and sessions done per date.
   */
  /** Display preferences. */
  prefs: { hidePiano: boolean };
  /** Spaced review of passed theory lessons: Leitner box and next due date per lesson. */
  review: Record<string, { box: number; due: string }>;
  /**
   * The daily practice list: level per category (moved only by the player), what was checked off
   * per date ("set:category"), how many sets were started per date (more than one when the player
   * went on to the next day's list), and which items were already seen (their intro shows once).
   */
  daily: { level: Partial<Record<DailyCatId, number>>; checks: Record<string, string[]>; sets: Record<string, number>; seen: string[] };
  /**
   * Imported practice plans, by plan id: the current week, each exercise's working BPM and its
   * run of clean takes at that BPM, and the progress log (the plan's progress_log_schema).
   */
  plans: Record<string, PlanProgress>;
  /** The player's own pasted tabs. */
  myTabs: MyTab[];
  /** Full pieces: the bars played cleanly (checked by ear or marked by the player), with the date. */
  pieceBars: Record<string, Record<number, string>>;
  /** The simple daily practice: today's date, how many times each slot was swapped, and the slots done. */
  easy: { date: string; offset: Record<string, number>; done: string[]; picks?: Record<string, string>; extra?: string[] };
  /** What was done in the simple daily practice, day by day (kept). */
  easyLog: { date: string; slot: string; id: string }[];
  prog: {
    placed: boolean;
    stage: Record<TrackId, number>;
    passes: Record<string, string[]>;
    bpm: Record<string, number[]>;
    sessions: Record<string, string[]>;
    /** Practice journal: the goal set before a session and the reflection after it. */
    journal: JournalEntry[];
    /** Every mic check, so the level can be adjusted to how the playing actually sounds. */
    heard: Heard[];
    /** When "what I heard" was last opened, and the tempo it suggested per track (until it's met or replaced). */
    coachSeen: string;
    tempo: Partial<Record<TrackId, number>>;
  };
}

const KEY = 'music-trainer-v1';
const fresh = (): State => ({
  version: 1,
  placed: false,
  profile: null,
  levels: { theory: 1, ear: 1, guitar: 1, piano: 1 },
  placedLevels: { theory: 1, ear: 1, guitar: 1, piano: 1 },
  lessons: {},
  genStats: {},
  days: [],
  xp: 0,
  prefs: { hidePiano: false },
  review: {},
  daily: { level: {}, checks: {}, sets: {}, seen: [] },
  plans: {},
  myTabs: [],
  pieceBars: {},
  easy: { date: '', offset: {}, done: [] },
  easyLog: [],
  prog: { placed: false, stage: { tech: 1, rhythm: 1, neck: 1, finger: 1 }, passes: {}, bpm: {}, sessions: {}, journal: [], heard: [], coachSeen: '', tempo: {} },
});

/** Fills in fields added after the data was saved. */
const withDefaults = (saved: Partial<State>): State =>
  ({ ...fresh(), ...saved, prog: { ...fresh().prog, ...saved.prog }, prefs: { ...fresh().prefs, ...saved.prefs }, daily: { ...fresh().daily, ...saved.daily }, plans: { ...saved.plans }, myTabs: saved.myTabs ?? [], pieceBars: { ...saved.pieceBars }, easy: saved.easy ?? { date: '', offset: {}, done: [] }, easyLog: saved.easyLog ?? [] });

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return withDefaults(JSON.parse(raw));
  } catch { /* storage unavailable */ }
  return fresh();
}

/** Replaces everything with a backup's state. */
export function restoreState(saved: Partial<State>) {
  update(() => withDefaults(saved));
}

let state = load();
const subs = new Set<() => void>();

export function getState() {
  return state;
}

export function update(fn: (s: State) => State) {
  state = fn(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch { /* storage unavailable */ }
  subs.forEach((f) => f());
}

export function useStore(): State {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => state,
  );
}

export const today = () => new Date().toISOString().slice(0, 10);

export function streak(days: string[]): number {
  const set = new Set(days);
  let n = 0;
  const d = new Date();
  if (!set.has(today())) d.setDate(d.getDate() - 1);
  while (set.has(d.toISOString().slice(0, 10))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function recordAnswer(genId: string, right: boolean) {
  update((s) => {
    const g = s.genStats[genId] ?? { right: 0, total: 0, last: 0 };
    const days = s.days.includes(today()) ? s.days : [...s.days, today()];
    return {
      ...s,
      days,
      xp: s.xp + (right ? 10 : 2),
      genStats: { ...s.genStats, [genId]: { right: g.right + (right ? 1 : 0), total: g.total + 1, last: Date.now() } },
    };
  });
}

export const PASS = 0.7;

export function recordLesson(id: string, domain: Domain, score: number) {
  update((s) => {
    const prev = s.lessons[id] ?? { best: 0, passed: false, attempts: 0 };
    const lessons = { ...s.lessons, [id]: { best: Math.max(prev.best, score), passed: prev.passed || score >= PASS, attempts: prev.attempts + 1 } };
    // A theory lesson passed for the first time enters spaced review: first due tomorrow.
    const review = domain === 'theory' && !prev.passed && score >= PASS && !s.review[id] ? { ...s.review, [id]: { box: 0, due: addDays(today(), REVIEW_DAYS[0]) } } : s.review;
    // Level up when every lesson of the current level is passed.
    let lvl = s.levels[domain];
    while (lvl < 5 && lessonsFor(domain).filter((l) => l.level === lvl && !l.optional).every((l) => lessons[l.id]?.passed || l.level < s.placedLevels[domain])) lvl++;
    return { ...s, lessons, review, levels: { ...s.levels, [domain]: lvl } };
  });
}

/** Days until the next review, per box: 1, 3, 7, 14, 30, 60 – a right answer moves up a box, a wrong one back to the start. */
export const REVIEW_DAYS = [1, 3, 7, 14, 30, 60];
export const addDays = (date: string, n: number) => {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Theory lessons whose review is due today, oldest first. Lessons passed before review existed count as due. */
export function dueReviews(s: State, theoryIds: string[]): string[] {
  return theoryIds
    .filter((id) => s.lessons[id]?.passed)
    .map((id) => ({ id, due: s.review[id]?.due ?? today() }))
    .filter((r) => r.due <= today())
    .sort((a, b) => a.due.localeCompare(b.due))
    .map((r) => r.id);
}

export function answerReview(id: string, right: boolean) {
  update((s) => {
    const box = right ? Math.min((s.review[id]?.box ?? 0) + 1, REVIEW_DAYS.length - 1) : 0;
    return { ...s, review: { ...s.review, [id]: { box, due: addDays(today(), REVIEW_DAYS[box]) } } };
  });
}

export function finishPlacement(profile: Profile, levels: Record<Domain, number>) {
  update((s) => ({ ...s, placed: true, profile, levels: { ...levels }, placedLevels: { ...levels } }));
}

/** Manually chosen levels: lessons below them count as known, like after the placement test. */
export function setLevels(levels: Record<Domain, number>) {
  update((s) => ({ ...s, placed: true, levels: { ...levels }, placedLevels: { ...levels } }));
}

/** Days a stage test must be passed on before the stage counts as done. */
export const PASS_DAYS = 2;
export const STAGES = 5;
const touchDay = (s: State) => (s.days.includes(today()) ? s.days : [...s.days, today()]);

export function placeProgram(stage: Record<TrackId, number>) {
  update((s) => ({ ...s, prog: { ...s.prog, placed: true, stage: { ...stage } } }));
}

export function setTrackStage(track: TrackId, n: number) {
  update((s) => ({ ...s, prog: { ...s.prog, stage: { ...s.prog.stage, [track]: Math.max(1, Math.min(STAGES + 1, n)) } } }));
}

/** Records today's pass of the current stage test; the stage advances after PASS_DAYS different days. Returns true if it advanced. */
export function passStageTest(track: TrackId): boolean {
  let advanced = false;
  update((s) => {
    const stage = s.prog.stage[track];
    const k = `${track}:${stage}`;
    const dates = s.prog.passes[k] ?? [];
    const next = dates.includes(today()) ? dates : [...dates, today()];
    advanced = next.length >= PASS_DAYS && stage <= STAGES;
    return {
      ...s, days: touchDay(s),
      prog: { ...s.prog, passes: { ...s.prog.passes, [k]: next }, stage: advanced ? { ...s.prog.stage, [track]: stage + 1 } : s.prog.stage },
    };
  });
  return advanced;
}

/** Undoes today's pass – of the current stage, or of the stage that just advanced because of it. */
export function unpassStageTest(track: TrackId) {
  update((s) => {
    let stage = s.prog.stage[track];
    let k = `${track}:${stage}`;
    if (!(s.prog.passes[k] ?? []).includes(today()) && stage > 1 && (s.prog.passes[`${track}:${stage - 1}`] ?? []).includes(today())) {
      stage -= 1;
      k = `${track}:${stage}`;
    }
    const dates = (s.prog.passes[k] ?? []).filter((d) => d !== today());
    return { ...s, prog: { ...s.prog, stage: { ...s.prog.stage, [track]: stage }, passes: { ...s.prog.passes, [k]: dates } } };
  });
}

export function logExerciseBpm(exercise: string, bpm: number) {
  update((s) => ({ ...s, days: touchDay(s), prog: { ...s.prog, bpm: { ...s.prog.bpm, [exercise]: [...(s.prog.bpm[exercise] ?? []), bpm] } } }));
}

export function finishSession(id: string, note?: Omit<JournalEntry, 'date' | 'session'>) {
  update((s) => {
    const done = s.prog.sessions[today()] ?? [];
    const journal = note && (note.goal || note.good || note.next) ? [...s.prog.journal, { date: today(), session: id, ...note }] : s.prog.journal;
    return { ...s, days: touchDay(s), prog: { ...s.prog, journal, sessions: { ...s.prog.sessions, [today()]: [...done, id] } } };
  });
}

/** Keeps the last few hundred mic checks – enough for weeks of practice. */
const HEARD_KEEP = 400;
export function recordHeard(h: Omit<Heard, 'date'>) {
  update((s) => ({ ...s, days: touchDay(s), prog: { ...s.prog, heard: [...s.prog.heard, { date: today(), ...h }].slice(-HEARD_KEEP) } }));
}

export function markCoachSeen() {
  update((s) => ({ ...s, prog: { ...s.prog, coachSeen: today() } }));
}

/** The practice tempo suggested for a track (undefined clears it). */
export function setTrackTempo(track: TrackId, bpm: number | undefined) {
  update((s) => {
    const tempo = { ...s.prog.tempo };
    if (bpm === undefined) delete tempo[track]; else tempo[track] = bpm;
    return { ...s, prog: { ...s.prog, tempo } };
  });
}

/* ───────── Daily practice list ───────── */

/** Practice-day number of today's first list: every earlier day with something checked counts its sets. */
export function dailyBase(s: State, date = today()): number {
  return Object.keys(s.daily.checks).filter((d) => d < date && s.daily.checks[d].length).reduce((n, d) => n + (s.daily.sets[d] ?? 1), 0);
}
/** How many lists are open today (1, or more after "next day's exercises"). */
export const dailySetsToday = (s: State) => s.daily.sets[today()] ?? 1;

export function toggleDailyCheck(set: number, cat: DailyCatId) {
  update((s) => {
    const k = `${set}:${cat}`;
    const cur = s.daily.checks[today()] ?? [];
    const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
    return { ...s, days: touchDay(s), daily: { ...s.daily, checks: { ...s.daily.checks, [today()]: next } } };
  });
}
export function startNextDailySet() {
  update((s) => ({ ...s, daily: { ...s.daily, sets: { ...s.daily.sets, [today()]: dailySetsToday(s) + 1 } } }));
}
export function setDailyLevel(cat: DailyCatId, level: number) {
  update((s) => ({ ...s, daily: { ...s.daily, level: { ...s.daily.level, [cat]: Math.max(0, level) } } }));
}
export function markDailySeen(id: string) {
  update((s) => (s.daily.seen.includes(id) ? s : { ...s, daily: { ...s.daily, seen: [...s.daily.seen, id] } }));
}

/* ───────── Imported practice plans ───────── */

export const planProgress = (s: State, id: string): PlanProgress => s.plans[id] ?? { week: 1, bpm: {}, streak: {}, log: [] };
/** The BPM an exercise is practised at now: where the player got to, or the plan's bpm_start. */
export const planBpm = (s: State, id: string, ex: { id: string; bpm_start: number }) => planProgress(s, id).bpm[ex.id] ?? ex.bpm_start;

/**
 * One clean take at the current BPM. After the plan's clean_reps_to_advance takes in a row the
 * exercise is logged at that BPM and moves up by its bpm_step (never past bpm_target).
 * Returns the new BPM when it went up.
 */
export function planClean(id: string, plan: PracticePlan, ex: { id: string; bpm_start: number; bpm_target: number; bpm_step: number }): number | null {
  let raised: number | null = null;
  update((s) => {
    const p = planProgress(s, id);
    const bpm = p.bpm[ex.id] ?? ex.bpm_start;
    const streak = (p.streak[ex.id] ?? 0) + 1;
    const need = plan.rules.clean_reps_to_advance;
    if (streak < need) return { ...s, days: touchDay(s), plans: { ...s.plans, [id]: { ...p, streak: { ...p.streak, [ex.id]: streak } } } };
    const next = Math.min(ex.bpm_target, bpm + ex.bpm_step);
    if (next > bpm) raised = next;
    const entry: PlanLogEntry = { date: today(), exercise_id: ex.id, clean_bpm: bpm, clean_reps: streak, passed: false, note: '' };
    return { ...s, days: touchDay(s), plans: { ...s.plans, [id]: { ...p, bpm: { ...p.bpm, [ex.id]: next }, streak: { ...p.streak, [ex.id]: 0 }, log: [...p.log, entry] } } };
  });
  return raised;
}
/** A take that wasn't clean: the run starts again, the BPM stays. */
export function planNotClean(id: string, exId: string) {
  update((s) => {
    const p = planProgress(s, id);
    return { ...s, plans: { ...s.plans, [id]: { ...p, streak: { ...p.streak, [exId]: 0 } } } };
  });
}

export function setHidePiano(hidePiano: boolean) {
  update((s) => ({ ...s, prefs: { ...s.prefs, hidePiano } }));
}

export function resetProgram() {
  update((s) => ({ ...s, prog: fresh().prog }));
}

/** Starts everything over – except the player's own tabs, which aren't progress. */
export function resetAll() {
  update((s) => ({ ...fresh(), myTabs: s.myTabs }));
}

export function saveMyTab(t: Omit<MyTab, 'id' | 'added'> & { id?: string }): string {
  const id = t.id ?? `t${Date.now().toString(36)}`;
  update((s) => {
    const old = s.myTabs.find((x) => x.id === id);
    const tab: MyTab = { ...t, id, added: old?.added ?? today() };
    return { ...s, myTabs: old ? s.myTabs.map((x) => (x.id === id ? tab : x)) : [...s.myTabs, tab] };
  });
  return id;
}
/** Marks bars of a piece as played cleanly (`ok`), or takes the mark off. */
export function markPieceBars(id: string, bars: number[], ok = true) {
  update((s) => {
    const cur = { ...(s.pieceBars[id] ?? {}) };
    for (const b of bars) if (ok) cur[b] = cur[b] ?? today(); else delete cur[b];
    return { ...s, days: ok && bars.length ? touchDay(s) : s.days, pieceBars: { ...s.pieceBars, [id]: cur } };
  });
}

/** Today's state of the simple daily practice (a new day starts fresh). */
export const easyToday = (s: State) => (s.easy.date === today() ? s.easy : { date: today(), offset: {}, done: [] as string[], picks: {} as Record<string, string> });
/** Keeps today's picks, so leaving the screen and coming back shows the same things. */
export function easyKeepPicks(picks: Record<string, string>) {
  update((s) => { const e = easyToday(s); return { ...s, easy: { ...e, picks: { ...picks, ...e.picks } } }; });
}
/** "Something else": a new pick for one slot (what was done there stays in the log). */
export function easySwap(slot: string) {
  update((s) => {
    const e = easyToday(s);
    const picks = { ...e.picks };
    delete picks[slot];
    return { ...s, easy: { ...e, picks, offset: { ...e.offset, [slot]: (e.offset[slot] ?? 0) + 1 }, done: e.done.filter((d) => d !== slot) } };
  });
}
/** Choose exactly what to play in a slot, from the collection. */
export function easyChoose(slot: string, id: string) {
  update((s) => { const e = easyToday(s); return { ...s, easy: { ...e, picks: { ...e.picks, [slot]: id }, done: e.done.filter((d) => d !== slot) } }; });
}
/** An extra card for today (anything from the collection), or take one away. */
export function easyExtra(id: string, add = true) {
  update((s) => {
    const e = easyToday(s);
    const extra = (e.extra ?? []).filter((x) => x !== id);
    return { ...s, easy: { ...e, extra: add ? [...extra, id] : extra, done: add ? e.done : e.done.filter((d) => d !== `x:${id}`) } };
  });
}
export function easyDone(slot: string, id: string) {
  update((s) => {
    const e = easyToday(s);
    const was = e.done.includes(slot);
    const done = was ? e.done.filter((d) => d !== slot) : [...e.done, slot];
    const log = was ? s.easyLog.filter((l) => !(l.date === e.date && l.slot === slot && l.id === id)) : [...s.easyLog, { date: e.date, slot, id }];
    return { ...s, days: touchDay(s), easy: { ...e, done }, easyLog: log };
  });
}

export function deleteMyTab(id: string) {
  update((s) => ({ ...s, myTabs: s.myTabs.filter((x) => x.id !== id) }));
}
export function setMyTabBpm(id: string, bpm: number) {
  update((s) => ({ ...s, myTabs: s.myTabs.map((x) => (x.id === id ? { ...x, bpm } : x)) }));
}

export type LessonStatus = 'passed' | 'known' | 'open' | 'locked';
export function lessonStatus(s: State, l: { id: string; domain: Domain; level: number }): LessonStatus {
  if (s.lessons[l.id]?.passed) return 'passed';
  if (l.domain === 'theory') return 'open'; // the theory course is never locked
  if (l.level < s.placedLevels[l.domain]) return 'known';
  if (l.level <= s.levels[l.domain]) return 'open';
  return 'locked';
}
