import type { DailyEssentials } from "../types";

export const DEFAULT_WATER_TARGET_ML = 2500;
export const WATER_STEP_ML = 250;

export function emptyEssentials(): DailyEssentials {
  return { waterMl: 0, creatine: false, steps: 0 };
}

export function getEssentials(all: Record<string, DailyEssentials> | undefined, date: string): DailyEssentials {
  return { ...emptyEssentials(), ...(all?.[date] ?? {}) };
}

export function setEssentials(
  all: Record<string, DailyEssentials> | undefined,
  date: string,
  patch: Partial<DailyEssentials>
): Record<string, DailyEssentials> {
  const next = { ...(all ?? {}) };
  const merged = { ...getEssentials(all, date), ...patch };
  merged.waterMl = Math.max(0, Math.round(merged.waterMl || 0));
  merged.steps = Math.max(0, Math.round(merged.steps || 0));
  merged.creatine = merged.creatine === true;
  if (merged.waterMl === 0 && !merged.creatine && merged.steps === 0) delete next[date];
  else next[date] = merged;
  return next;
}

export function addWater(all: Record<string, DailyEssentials> | undefined, date: string, ml = WATER_STEP_ML) {
  return setEssentials(all, date, { waterMl: getEssentials(all, date).waterMl + ml });
}

/** "8 500", "8,500", "8.500", "8500" -> 8500. Null when not a whole number 0..200000. */
export function parseStepsInput(raw: string): number | null {
  const s = raw.replace(/[\s\u00a0\u202f.,']/g, "");
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > 200000) return null;
  return n;
}

/** Water target in ml, comma-safe. Null outside 250..10000. */
export function parseWaterTargetInput(raw: string): number | null {
  const s = raw.trim().replace(/\s+/g, "").replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  const ml = Math.round(n);
  if (ml < 250 || ml > 10000) return null;
  return ml;
}

export function formatMl(ml: number): string {
  return ml.toLocaleString("en-US");
}

export function formatSteps(n: number): string {
  return n.toLocaleString("en-US");
}

/** Show Daily Essentials is on unless explicitly turned off. */
export function showEssentials(v: boolean | undefined): boolean {
  return v !== false;
}
