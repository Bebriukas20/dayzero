import type { WorkoutSession } from "../types";
import { dayIndex } from "./progress";

export type StrengthRange = "30D" | "90D" | "ALL";

export interface StrengthSession {
  date: string;
  /** Heaviest set weight in the session (kg). */
  bestWeight: number;
  /** Reps of the heaviest set (ties: most reps). */
  bestReps: number;
  /** Best estimated 1RM in the session (Epley), rounded to 0.1 kg. */
  est1rm: number;
  /** Weight and reps of the set that gave the best est. 1RM. */
  est1rmWeight: number;
  est1rmReps: number;
  /** Sum of weight x reps over counted sets. */
  volume: number;
  sets: number;
}

export interface StrengthExercise {
  key: string;
  name: string;
  sessions: StrengthSession[];
}

export interface StrengthPRs {
  heaviestWeight: number;
  heaviestReps: number;
  heaviestDate: string;
  best1rm: number;
  best1rmDate: string;
  bestVolume: number;
  bestVolumeDate: string;
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Epley: weight x (1 + reps / 30); a single rep is the weight itself. */
export function epley1rm(weightKg: number, reps: number): number {
  if (!(weightKg > 0) || !(reps > 0)) return 0;
  if (reps === 1) return round1(weightKg);
  return round1(weightKg * (1 + reps / 30));
}

export function normalizeExerciseName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * A set counts when it has weight > 0 and reps > 0 and was actually done:
 * ticked, or part of an exercise / session marked done. Planned sets that were
 * never ticked are ignored. Cardio and timed exercises are ignored.
 */
function countedSets(session: WorkoutSession, ex: WorkoutSession["exercises"][number]) {
  if (ex.trackingType === "cardio" || ex.trackingType === "timed" || ex.category === "cardio") return [];
  const exDone = ex.completed === true || session.completed === true;
  return ex.sets.filter((s) => s.weightKg > 0 && s.reps > 0 && (s.completed === true || exDone));
}

/** All weighted exercises with at least one counted set, sorted by number of sessions (desc), then name. */
export function collectStrengthExercises(workouts: WorkoutSession[]): StrengthExercise[] {
  const map = new Map<string, { name: string; byDate: Map<string, StrengthSession> }>();
  const sorted = [...workouts].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  for (const w of sorted) {
    for (const ex of w.exercises) {
      const sets = countedSets(w, ex);
      if (sets.length === 0) continue;
      const key = normalizeExerciseName(ex.name);
      if (!key) continue;
      let entry = map.get(key);
      if (!entry) {
        entry = { name: ex.name.trim(), byDate: new Map() };
        map.set(key, entry);
      }
      const prev = entry.byDate.get(w.date);
      const merged = [...sets];
      // Same exercise twice on one date: combine into one session point.
      const base: StrengthSession = prev
        ? { ...prev }
        : { date: w.date, bestWeight: 0, bestReps: 0, est1rm: 0, est1rmWeight: 0, est1rmReps: 0, volume: 0, sets: 0 };
      for (const s of merged) {
        if (s.weightKg > base.bestWeight || (s.weightKg === base.bestWeight && s.reps > base.bestReps)) {
          base.bestWeight = s.weightKg;
          base.bestReps = s.reps;
        }
        const e = epley1rm(s.weightKg, s.reps);
        if (e > base.est1rm) {
          base.est1rm = e;
          base.est1rmWeight = s.weightKg;
          base.est1rmReps = s.reps;
        }
        base.volume += s.weightKg * s.reps;
        base.sets += 1;
      }
      base.volume = Math.round(base.volume);
      entry.byDate.set(w.date, base);
    }
  }
  return Array.from(map.entries())
    .map(([key, v]) => ({
      key,
      name: v.name,
      sessions: Array.from(v.byDate.values()).sort((a, b) => (a.date < b.date ? -1 : 1)),
    }))
    .sort((a, b) => b.sessions.length - a.sessions.length || a.name.localeCompare(b.name));
}

export function filterStrengthRange(sessions: StrengthSession[], range: StrengthRange, today: string): StrengthSession[] {
  if (range === "ALL") return sessions;
  const days = range === "30D" ? 30 : 90;
  const end = dayIndex(today);
  const start = end - (days - 1);
  return sessions.filter((s) => {
    const d = dayIndex(s.date);
    return d >= start && d <= end;
  });
}

export function strengthPRs(sessions: StrengthSession[]): StrengthPRs | null {
  if (sessions.length === 0) return null;
  let h = sessions[0];
  let e = sessions[0];
  let v = sessions[0];
  for (const s of sessions) {
    if (s.bestWeight > h.bestWeight || (s.bestWeight === h.bestWeight && s.bestReps > h.bestReps)) h = s;
    if (s.est1rm > e.est1rm) e = s;
    if (s.volume > v.volume) v = s;
  }
  return {
    heaviestWeight: h.bestWeight,
    heaviestReps: h.bestReps,
    heaviestDate: h.date,
    best1rm: e.est1rm,
    best1rmDate: e.date,
    bestVolume: v.volume,
    bestVolumeDate: v.date,
  };
}
