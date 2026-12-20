import type { WorkoutSession, WorkoutSet } from "../types";
import { round1 } from "./macros";

export const COMMON_EXERCISES = [
  "Bench Press",
  "Back Squat",
  "Romanian Deadlift",
  "Overhead Press",
  "Barbell Row",
  "Lat Pulldown",
  "Incline DB Press",
  "Leg Press",
  "Pull-Ups",
  "Bulgarian Split Squat",
  "Cable Row",
  "Lateral Raises",
];

export function estimate1RM(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || !Number.isFinite(reps) || weightKg <= 0 || reps <= 0) {
    return 0;
  }
  if (reps === 1) return round1(weightKg);
  return round1(weightKg * (1 + reps / 30));
}

export function normalizeExerciseName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export interface PreviousExerciseRef {
  date: string;
  sets: WorkoutSet[];
}

export function getPreviousExerciseSession(
  workouts: WorkoutSession[],
  exerciseName: string,
  beforeDate: string
): PreviousExerciseRef | null {
  const target = normalizeExerciseName(exerciseName);
  if (!target) return null;

  const matching = workouts
    .filter((w) => w.date < beforeDate)
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const session of matching) {
    const ex = session.exercises.find((e) => normalizeExerciseName(e.name) === target);
    if (ex) {
      const validSets = ex.sets.filter((s) => s.weightKg > 0 && s.reps > 0);
      if (validSets.length > 0) {
        return { date: session.date, sets: validSets };
      }
    }
  }
  return null;
}

export interface ExerciseHistoryPoint {
  date: string;
  maxWeight: number;
  best1RM: number;
  bestSetVolume: number;
  totalVolume: number;
  sets: WorkoutSet[];
}

export function getExerciseHistory(
  workouts: WorkoutSession[],
  exerciseName: string
): ExerciseHistoryPoint[] {
  const target = normalizeExerciseName(exerciseName);
  if (!target) return [];

  const points: ExerciseHistoryPoint[] = [];
  const sorted = [...workouts].sort((a, b) => a.date.localeCompare(b.date));

  for (const session of sorted) {
    const matchingExercises = session.exercises.filter(
      (e) => normalizeExerciseName(e.name) === target
    );
    const sets = matchingExercises.flatMap((e) =>
      e.sets.filter((s) => s.weightKg > 0 && s.reps > 0)
    );
    if (sets.length === 0) continue;

    let maxWeight = 0;
    let best1RM = 0;
    let bestSetVolume = 0;
    let totalVolume = 0;

    for (const s of sets) {
      if (s.weightKg > maxWeight) maxWeight = s.weightKg;
      const e1rm = estimate1RM(s.weightKg, s.reps);
      if (e1rm > best1RM) best1RM = e1rm;
      const vol = round1(s.weightKg * s.reps);
      if (vol > bestSetVolume) bestSetVolume = vol;
      totalVolume = round1(totalVolume + vol);
    }

    points.push({
      date: session.date,
      maxWeight: round1(maxWeight),
      best1RM: round1(best1RM),
      bestSetVolume: round1(bestSetVolume),
      totalVolume: round1(totalVolume),
      sets,
    });
  }

  return points;
}

export interface ExercisePRs {
  heaviestWeight: number;
  best1RM: number;
  bestSetVolume: number;
  totalSessions: number;
}

export function getExercisePRs(history: ExerciseHistoryPoint[]): ExercisePRs {
  let heaviestWeight = 0;
  let best1RM = 0;
  let bestSetVolume = 0;
  for (const pt of history) {
    if (pt.maxWeight > heaviestWeight) heaviestWeight = pt.maxWeight;
    if (pt.best1RM > best1RM) best1RM = pt.best1RM;
    if (pt.bestSetVolume > bestSetVolume) bestSetVolume = pt.bestSetVolume;
  }
  return {
    heaviestWeight: round1(heaviestWeight),
    best1RM: round1(best1RM),
    bestSetVolume: round1(bestSetVolume),
    totalSessions: history.length,
  };
}

export function getLoggedExerciseNames(workouts: WorkoutSession[]): string[] {
  const map = new Map<string, string>();
  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date));
  for (const w of sorted) {
    for (const ex of w.exercises) {
      const key = normalizeExerciseName(ex.name);
      if (key && !map.has(key)) {
        map.set(key, ex.name.trim());
      }
    }
  }
  return Array.from(map.values());
}
