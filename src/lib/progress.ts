import type { MeasurementKey, MeasurementLog, WeightLog } from "../types";
import { parseNum } from "./macros";

export type ProgressRange = "14D" | "30D" | "90D" | "ALL";

export const MEASUREMENT_KEYS: MeasurementKey[] = ["waistCm", "chestCm", "armsCm", "thighsCm"];

export const MEASUREMENT_LABELS: Record<MeasurementKey, string> = {
  waistCm: "Waist",
  chestCm: "Chest",
  armsCm: "Arms",
  thighsCm: "Thighs",
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDateKey(v: unknown): v is string {
  if (typeof v !== "string" || !DATE_RE.test(v)) return false;
  const [y, m, d] = v.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Days since epoch for a YYYY-MM-DD key (UTC, so DST never shifts a day). */
export function dayIndex(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function addDays(dateKey: string, days: number): string {
  const dt = new Date((dayIndex(dateKey) + days) * 86400000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** "84,2" -> 84.2. Returns null when not a plausible body weight (20-400 kg). */
export function parseWeightInput(raw: string): number | null {
  const n = parseNum(raw);
  if (!Number.isFinite(n) || n < 20 || n > 400) return null;
  return round1(n);
}

/** "91,5" -> 91.5. Returns null when not a plausible measurement (10-300 cm). */
export function parseCmInput(raw: string): number | null {
  const n = parseNum(raw);
  if (!Number.isFinite(n) || n < 10 || n > 300) return null;
  return round1(n);
}

export function sortByDate<T extends { date: string }>(logs: T[]): T[] {
  return [...logs].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** One entry per date: logging a date that already exists replaces that day's weight. */
export function upsertWeight(logs: WeightLog[], entry: WeightLog): WeightLog[] {
  const rest = logs.filter((l) => l.date !== entry.date && l.id !== entry.id);
  return sortByDate([...rest, entry]);
}

export function updateWeight(logs: WeightLog[], id: string, patch: { date: string; weightKg: number }): WeightLog[] {
  const target = logs.find((l) => l.id === id);
  if (!target) return logs;
  // Moving an entry onto a date that already has one replaces that day's entry.
  const rest = logs.filter((l) => l.id !== id && l.date !== patch.date);
  return sortByDate([...rest, { ...target, date: patch.date, weightKg: patch.weightKg }]);
}

export function deleteById<T extends { id: string }>(logs: T[], id: string): T[] {
  return logs.filter((l) => l.id !== id);
}

/**
 * 7-day rolling average on a given date: mean of all weigh-ins dated within the
 * 7 calendar days ending on that date (date-6 .. date). Null if none.
 */
export function rollingAverage(logs: WeightLog[], dateKey: string, windowDays = 7): number | null {
  const end = dayIndex(dateKey);
  const start = end - (windowDays - 1);
  let sum = 0;
  let count = 0;
  for (const l of logs) {
    const d = dayIndex(l.date);
    if (d >= start && d <= end) {
      sum += l.weightKg;
      count++;
    }
  }
  return count ? round1(sum / count) : null;
}

export interface WeightPoint extends WeightLog {
  avg7: number | null;
}

export function withRollingAverage(logs: WeightLog[]): WeightPoint[] {
  const sorted = sortByDate(logs);
  return sorted.map((l) => ({ ...l, avg7: rollingAverage(sorted, l.date) }));
}

/** Entries inside the last N calendar days ending today (inclusive). ALL returns everything. */
export function filterRange(logs: WeightLog[], range: ProgressRange, today: string): WeightLog[] {
  const sorted = sortByDate(logs);
  if (range === "ALL") return sorted;
  const days = range === "14D" ? 14 : range === "30D" ? 30 : 90;
  const end = dayIndex(today);
  const start = end - (days - 1);
  return sorted.filter((l) => {
    const d = dayIndex(l.date);
    return d >= start && d <= end;
  });
}

export interface WeightSummary {
  latest: WeightLog | null;
  first: WeightLog | null;
  avg7: number | null;
  delta7: number | null;
  deltaStart: number | null;
  toGoal: number | null;
}

/**
 * Latest weight, current 7-day average, change vs the weight 7 days earlier,
 * change vs the first entry, and distance to goal.
 * "7 days ago" = the most recent entry dated on or before (latest date - 7).
 */
export function summarizeWeights(logs: WeightLog[], goalWeightKg?: number): WeightSummary {
  const sorted = sortByDate(logs);
  if (sorted.length === 0) {
    return { latest: null, first: null, avg7: null, delta7: null, deltaStart: null, toGoal: null };
  }
  const latest = sorted[sorted.length - 1];
  const first = sorted[0];
  const cutoff = dayIndex(latest.date) - 7;
  let ref: WeightLog | null = null;
  for (const l of sorted) {
    if (dayIndex(l.date) <= cutoff) ref = l;
  }
  return {
    latest,
    first,
    avg7: rollingAverage(sorted, latest.date),
    delta7: ref ? round1(latest.weightKg - ref.weightKg) : null,
    deltaStart: sorted.length > 1 ? round1(latest.weightKg - first.weightKg) : null,
    toGoal: goalWeightKg && goalWeightKg > 0 ? round1(goalWeightKg - latest.weightKg) : null,
  };
}

/** Signed one-decimal label, e.g. "-0.6 kg", "+0.4 kg", "0.0 kg". */
export function formatDelta(n: number | null, unit = "kg"): string {
  if (n == null) return "–";
  const v = round1(n);
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${Math.abs(v).toFixed(1)} ${unit}`;
}

export function formatKg(n: number | null | undefined): string {
  return n == null ? "–" : n.toFixed(1);
}

// ---------- Measurements ----------

export function upsertMeasurement(logs: MeasurementLog[], entry: MeasurementLog): MeasurementLog[] {
  const existing = logs.find((l) => l.date === entry.date && l.id !== entry.id);
  const rest = logs.filter((l) => l.date !== entry.date && l.id !== entry.id);
  // Same date: merge, new values win, blanks keep the earlier value.
  const merged: MeasurementLog = existing ? { ...existing, id: existing.id, date: entry.date } : { ...entry };
  if (existing) {
    for (const k of MEASUREMENT_KEYS) {
      if (entry[k] != null) merged[k] = entry[k];
    }
  }
  return sortByDate([...rest, merged]);
}

export function hasAnyMeasurement(m: Partial<Record<MeasurementKey, number | undefined>>): boolean {
  return MEASUREMENT_KEYS.some((k) => typeof m[k] === "number" && (m[k] as number) > 0);
}

export interface MeasurementSnapshot {
  value: number | null;
  date: string | null;
  delta: number | null;
}

/** Latest value of each measurement and its change vs the previous entry that recorded it. */
export function measurementSnapshot(logs: MeasurementLog[]): Record<MeasurementKey, MeasurementSnapshot> {
  const sorted = sortByDate(logs);
  const out = {} as Record<MeasurementKey, MeasurementSnapshot>;
  for (const k of MEASUREMENT_KEYS) {
    const withKey = sorted.filter((l) => typeof l[k] === "number");
    const last = withKey[withKey.length - 1];
    const prev = withKey[withKey.length - 2];
    out[k] = last
      ? {
          value: last[k] as number,
          date: last.date,
          delta: prev ? round1((last[k] as number) - (prev[k] as number)) : null,
        }
      : { value: null, date: null, delta: null };
  }
  return out;
}

// ---------- Chart geometry ----------

export interface ChartScale {
  minDay: number;
  maxDay: number;
  yMin: number;
  yMax: number;
  ticks: number[];
}

/** Y range covering values (and goal), padded and rounded to 0.5 kg steps. */
export function chartScale(days: number[], values: number[], goal?: number): ChartScale {
  const all = goal && goal > 0 ? [...values, goal] : [...values];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
    lo = 70;
    hi = 80;
  }
  const pad = Math.max(0.5, (hi - lo) * 0.15);
  let yMin = Math.floor((lo - pad) * 2) / 2;
  let yMax = Math.ceil((hi + pad) * 2) / 2;
  if (yMax - yMin < 2) {
    const mid = (yMax + yMin) / 2;
    yMin = mid - 1;
    yMax = mid + 1;
  }
  const span = yMax - yMin;
  const step = span <= 4 ? 0.5 : span <= 8 ? 1 : span <= 20 ? 2 : span <= 40 ? 5 : 10;
  const ticks: number[] = [];
  for (let t = Math.ceil(yMin / step) * step; t <= yMax + 1e-9; t += step) ticks.push(round1(t));
  let minDay = Math.min(...days);
  let maxDay = Math.max(...days);
  if (!Number.isFinite(minDay)) {
    minDay = 0;
    maxDay = 1;
  }
  if (minDay === maxDay) {
    minDay -= 1;
    maxDay += 1;
  }
  return { minDay, maxDay, yMin, yMax, ticks };
}
