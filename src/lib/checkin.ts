import type { AppSettings, FoodLogEntry, NutritionGoal, WeightLog } from "../types";
import { dayIndex, round1 } from "./progress";
import { applyKcal } from "./nutrition";

export const KCAL_FLOOR = 1200;
export const ADJUST_STEP = 150;
export const MIN_DAYS = 3;

export interface DailyKcal {
  date: string;
  kcal: number;
}

export interface CheckInReady {
  status: "ready";
  goal: NutritionGoal;
  avgKcal: number;
  foodDays: number;
  trendPerWeek: number;
  verdict: string;
  tone: "ok" | "adjust" | "info";
  /** Suggested change to the daily kcal target, 0 when none. */
  adjustKcal: number;
}

export interface CheckInNotReady {
  status: "not_ready";
  foodDays: number;
  weighIns: number;
  message: string;
}

export type CheckIn = CheckInReady | CheckInNotReady;

/** Sum kcal per date for dates within the last 7 days ending today, keeping days with kcal > 0. */
export function dailyKcalLast7(foodLogs: FoodLogEntry[], today: string): DailyKcal[] {
  const end = dayIndex(today);
  const start = end - 6;
  const byDate = new Map<string, number>();
  for (const e of foodLogs) {
    const d = dayIndex(e.date);
    if (!Number.isFinite(d) || d < start || d > end) continue;
    byDate.set(e.date, (byDate.get(e.date) ?? 0) + (Number.isFinite(e.kcal) ? e.kcal : 0));
  }
  return Array.from(byDate.entries())
    .filter(([, kcal]) => kcal > 0)
    .map(([date, kcal]) => ({ date, kcal: Math.round(kcal) }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

function mean(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

/**
 * Weekly weight trend in kg/week.
 * Preferred: mean of weigh-ins in the last 7 days minus mean of weigh-ins 7-13 days earlier.
 * Sparse fallback: (latest - earliest) scaled to 7 days, over weigh-ins in the last 14 days.
 */
export function weeklyWeightTrend(weightLogs: WeightLog[], today: string): { trend: number | null; weighIns: number } {
  const end = dayIndex(today);
  const recent = weightLogs.filter((w) => {
    const d = dayIndex(w.date);
    return d >= end - 13 && d <= end;
  });
  const cur = recent.filter((w) => dayIndex(w.date) >= end - 6).map((w) => w.weightKg);
  const prev = recent.filter((w) => dayIndex(w.date) < end - 6).map((w) => w.weightKg);
  const curMean = mean(cur);
  const prevMean = mean(prev);
  if (curMean != null && prevMean != null && recent.length >= MIN_DAYS) {
    return { trend: round1(curMean - prevMean), weighIns: recent.length };
  }
  if (recent.length >= 2) {
    const sorted = [...recent].sort((a, b) => dayIndex(a.date) - dayIndex(b.date));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const span = dayIndex(last.date) - dayIndex(first.date);
    if (span > 0) return { trend: round1(((last.weightKg - first.weightKg) / span) * 7), weighIns: recent.length };
  }
  return { trend: null, weighIns: recent.length };
}

export function formatTrend(t: number): string {
  const v = round1(t);
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${Math.abs(v).toFixed(1)} kg/wk`;
}

function fmtKcal(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

interface Verdict {
  verdict: string;
  tone: "ok" | "adjust" | "info";
  adjustKcal: number;
}

export function verdictFor(goal: NutritionGoal, trend: number, avgKcal: number, targetKcal: number): Verdict {
  const t = formatTrend(trend);
  switch (goal) {
    case "cut":
      if (trend < -0.85) return { verdict: `Losing fast at ${t}. Add 150 kcal/day to keep muscle and energy.`, tone: "adjust", adjustKcal: 150 };
      if (trend > -0.15) return { verdict: `Trend is ${t}, flat for a cut. Try 150 kcal/day less.`, tone: "adjust", adjustKcal: -150 };
      if (trend >= -0.75 && trend <= -0.25) return { verdict: `On pace for a cut at ${t}. Keep the current target.`, tone: "ok", adjustKcal: 0 };
      if (trend < -0.75) return { verdict: `Losing a bit fast at ${t}. Watch energy, no change needed yet.`, tone: "info", adjustKcal: 0 };
      return { verdict: `Losing slowly at ${t}. Give it another week before changing anything.`, tone: "info", adjustKcal: 0 };
    case "maintain":
      if (trend < -0.25) return { verdict: `Drifting down at ${t}. Add 150 kcal/day to hold weight.`, tone: "adjust", adjustKcal: 150 };
      if (trend > 0.25) return { verdict: `Drifting up at ${t}. Try 150 kcal/day less to hold weight.`, tone: "adjust", adjustKcal: -150 };
      if (trend >= -0.2 && trend <= 0.2) return { verdict: `Weight is steady at ${t}. Keep the current target.`, tone: "ok", adjustKcal: 0 };
      return { verdict: `Slight drift at ${t}. No change needed yet.`, tone: "info", adjustKcal: 0 };
    case "bulk":
      if (trend > 0.55) return { verdict: `Gaining fast at ${t}. Try 150 kcal/day less to limit fat gain.`, tone: "adjust", adjustKcal: -150 };
      if (trend < 0.05) return { verdict: `Weight is ${t}, flat for a bulk. Add 150 kcal/day.`, tone: "adjust", adjustKcal: 150 };
      if (trend >= 0.15 && trend <= 0.45) return { verdict: `On pace for a lean bulk at ${t}. Keep the current target.`, tone: "ok", adjustKcal: 0 };
      return { verdict: `Close to the bulk pace at ${t}. No change needed yet.`, tone: "info", adjustKcal: 0 };
    case "custom":
    default: {
      const diff = Math.round(avgKcal - targetKcal);
      const vs =
        targetKcal > 0
          ? Math.abs(diff) <= 100
            ? `close to your ${fmtKcal(targetKcal)} kcal target`
            : `${fmtKcal(Math.abs(diff))} kcal ${diff > 0 ? "above" : "below"} your ${fmtKcal(targetKcal)} kcal target`
          : "with no kcal target set";
      // Only suggest when intake and weight clearly point the same way.
      if (trend > 0.5 && diff > 250) return { verdict: `Averaging ${fmtKcal(avgKcal)} kcal, ${vs}; weight ${t}. Consider 150 kcal/day less.`, tone: "adjust", adjustKcal: -150 };
      if (trend < -0.5 && diff < -250) return { verdict: `Averaging ${fmtKcal(avgKcal)} kcal, ${vs}; weight ${t}. Consider 150 kcal/day more.`, tone: "adjust", adjustKcal: 150 };
      return { verdict: `Averaging ${fmtKcal(avgKcal)} kcal, ${vs}. Weight trend ${t}.`, tone: "info", adjustKcal: 0 };
    }
  }
}

export function buildCheckIn(
  foodLogs: FoodLogEntry[],
  weightLogs: WeightLog[],
  goal: NutritionGoal | undefined,
  targetKcal: number,
  today: string
): CheckIn {
  const days = dailyKcalLast7(foodLogs, today);
  const { trend, weighIns } = weeklyWeightTrend(weightLogs, today);
  if (days.length < MIN_DAYS || weighIns < MIN_DAYS || trend == null) {
    const need: string[] = [];
    if (days.length < MIN_DAYS) need.push(`${MIN_DAYS - days.length} more day${MIN_DAYS - days.length === 1 ? "" : "s"} of food`);
    if (weighIns < MIN_DAYS) need.push(`${MIN_DAYS - weighIns} more weigh-in${MIN_DAYS - weighIns === 1 ? "" : "s"}`);
    if (need.length === 0) need.push("weigh-ins on at least two different days");
    return {
      status: "not_ready",
      foodDays: days.length,
      weighIns,
      message: `Log ${need.join(" and ")} in the last 2 weeks to see the weekly check-in.`,
    };
  }
  const avgKcal = Math.round(days.reduce((a, d) => a + d.kcal, 0) / days.length);
  const g: NutritionGoal = goal ?? "custom";
  const v = verdictFor(g, trend, avgKcal, targetKcal);
  return { status: "ready", goal: g, avgKcal, foodDays: days.length, trendPerWeek: trend, ...v };
}

/** New kcal target after applying a suggested change, never below 1200. */
export function adjustedKcal(currentKcal: number, delta: number): number {
  return Math.max(KCAL_FLOOR, Math.round(currentKcal + delta));
}

/**
 * Apply a kcal change to the main target and, when present, training/off-day targets
 * (same delta, each floored at 1200). Macros follow the goal split like a manual kcal edit.
 */
export function applyKcalAdjustment(s: AppSettings, delta: number): AppSettings {
  const goal = s.nutritionGoal ?? "custom";
  const next: AppSettings = { ...s, targets: applyKcal(s.targets, adjustedKcal(s.targets.kcal, delta), goal) };
  if (s.trainingTargets) next.trainingTargets = applyKcal(s.trainingTargets, adjustedKcal(s.trainingTargets.kcal, delta), goal);
  if (s.offDayTargets) next.offDayTargets = applyKcal(s.offDayTargets, adjustedKcal(s.offDayTargets.kcal, delta), goal);
  return next;
}
