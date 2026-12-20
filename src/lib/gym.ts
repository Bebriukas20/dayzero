import type { MuscleGroup, WorkoutSession, WorkoutSet, WorkoutTemplateExercise } from "../types";
import { getCardioInclineMeta, isCardioExercise } from "./exercises";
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

export function isValidCardioSet(s: WorkoutSet): boolean {
  return (
    (s.durationMin ?? 0) > 0 ||
    (s.speedKmh ?? 0) > 0 ||
    (s.incline ?? 0) > 0 ||
    (s.intensity ?? 0) > 0
  );
}

export function formatCardioSetSummary(set: WorkoutSet, exerciseName: string): string {
  const parts: string[] = [];
  if (set.durationMin && set.durationMin > 0) {
    parts.push(`${round1(set.durationMin)}m`);
  }
  if (set.speedKmh && set.speedKmh > 0) {
    parts.push(`${round1(set.speedKmh)} km/h`);
  }
  if (set.incline && set.incline > 0) {
    const meta = getCardioInclineMeta(exerciseName);
    if (meta.unit === "%") parts.push(`${round1(set.incline)}%`);
    else if (meta.unit === "lvl") parts.push(`lvl ${round1(set.incline)}`);
    else parts.push(`${round1(set.incline)}`);
  }
  if (set.intensity && set.intensity > 0) {
    parts.push(`RPE ${Math.round(set.intensity)}`);
  }
  return parts.join(" · ");
}

export function formatCardioTarget(ex: WorkoutTemplateExercise): string | null {
  const parts: string[] = [];
  if (ex.targetMinutes && ex.targetMinutes > 0) {
    parts.push(`${round1(ex.targetMinutes)} min`);
  }
  if (ex.targetSpeedKmh && ex.targetSpeedKmh > 0) {
    parts.push(`${round1(ex.targetSpeedKmh)} km/h`);
  }
  if (ex.targetIncline && ex.targetIncline > 0) {
    const meta = getCardioInclineMeta(ex.name);
    if (meta.unit === "%") parts.push(`${round1(ex.targetIncline)}%`);
    else if (meta.unit === "lvl") parts.push(`lvl ${round1(ex.targetIncline)}`);
    else parts.push(`${round1(ex.targetIncline)}`);
  }
  if (ex.targetIntensity && ex.targetIntensity > 0) {
    parts.push(`RPE ${Math.round(ex.targetIntensity)}`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

export interface PreviousExerciseRef {
  date: string;
  sets: WorkoutSet[];
}

export function getPreviousExerciseSession(
  workouts: WorkoutSession[],
  exerciseName: string,
  beforeDate: string,
  category?: MuscleGroup
): PreviousExerciseRef | null {
  const target = normalizeExerciseName(exerciseName);
  if (!target) return null;

  const matching = workouts
    .filter((w) => w.date < beforeDate)
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const session of matching) {
    const ex = session.exercises.find((e) => normalizeExerciseName(e.name) === target);
    if (ex) {
      const cardio = isCardioExercise(ex.name, category ?? ex.category);
      const validSets = cardio
        ? ex.sets.filter(isValidCardioSet)
        : ex.sets.filter((s) => s.weightKg > 0 && s.reps > 0);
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
  if (isCardioExercise(exerciseName)) return [];

  const points: ExerciseHistoryPoint[] = [];
  const sorted = [...workouts].sort((a, b) => a.date.localeCompare(b.date));

  for (const session of sorted) {
    const matchingExercises = session.exercises.filter(
      (e) =>
        normalizeExerciseName(e.name) === target &&
        !isCardioExercise(e.name, e.category)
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
      if (isCardioExercise(ex.name, ex.category)) continue;
      const key = normalizeExerciseName(ex.name);
      if (key && !map.has(key)) {
        map.set(key, ex.name.trim());
      }
    }
  }
  return Array.from(map.values());
}
