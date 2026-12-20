import type { AppData, FoodItem, FoodLogEntry, FoodSource, MacroTargets, WorkoutSession } from "../types";

export const STORAGE_KEY = "kcal_lift_data_v1";

export const DEFAULT_TARGETS: MacroTargets = {
  kcal: 2200,
  protein: 150,
  carbs: 220,
  fat: 75,
};

export function createEmptyAppData(): AppData {
  return {
    version: 1,
    settings: {
      targets: { ...DEFAULT_TARGETS },
      geminiApiKey: "",
    },
    foods: [],
    foodLogs: [],
    workouts: [],
  };
}

export interface StorageAdapter {
  load(): AppData;
  save(data: AppData): void;
  clear(): void;
}

function asNonNegNumber(val: unknown, fallback = 0): number {
  const n = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

function asString(val: unknown, fallback = ""): string {
  return typeof val === "string" ? val : fallback;
}

export function validateAppData(raw: unknown): AppData {
  if (!raw || typeof raw !== "object") {
    throw new Error("Backup file must be a JSON object.");
  }
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) {
    throw new Error("Unsupported backup version. Expected version 1.");
  }

  const rawSettings = (obj.settings && typeof obj.settings === "object"
    ? obj.settings
    : {}) as Record<string, unknown>;
  const rawTargets = (rawSettings.targets && typeof rawSettings.targets === "object"
    ? rawSettings.targets
    : {}) as Record<string, unknown>;

  const targets: MacroTargets = {
    kcal: Math.round(asNonNegNumber(rawTargets.kcal, DEFAULT_TARGETS.kcal)),
    protein: asNonNegNumber(rawTargets.protein, DEFAULT_TARGETS.protein),
    carbs: asNonNegNumber(rawTargets.carbs, DEFAULT_TARGETS.carbs),
    fat: asNonNegNumber(rawTargets.fat, DEFAULT_TARGETS.fat),
  };

  if (!Array.isArray(obj.foods) || !Array.isArray(obj.foodLogs) || !Array.isArray(obj.workouts)) {
    throw new Error("Backup file is missing foods, foodLogs, or workouts arrays.");
  }

  const foods: FoodItem[] = obj.foods
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === "object"))
    .map((f) => ({
      id: asString(f.id),
      name: asString(f.name).trim(),
      brand: f.brand ? asString(f.brand).trim() : undefined,
      barcode: f.barcode ? asString(f.barcode).trim() : undefined,
      kcalPer100g: asNonNegNumber(f.kcalPer100g),
      proteinPer100g: asNonNegNumber(f.proteinPer100g),
      carbsPer100g: asNonNegNumber(f.carbsPer100g),
      fatPer100g: asNonNegNumber(f.fatPer100g),
      defaultGrams: asNonNegNumber(f.defaultGrams, 100) || 100,
      source:
        f.source === "barcode" || f.source === "ai-label" || f.source === "ai-coach"
          ? (f.source as FoodSource)
          : ("manual" as FoodSource),
      updatedAt: asString(f.updatedAt, new Date().toISOString()),
    }))
    .filter((f) => f.id.length > 0 && f.name.length > 0);

  const foodLogs: FoodLogEntry[] = obj.foodLogs
    .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === "object"))
    .map((e) => ({
      id: asString(e.id),
      date: asString(e.date),
      name: asString(e.name).trim(),
      grams: asNonNegNumber(e.grams),
      kcal: Math.round(asNonNegNumber(e.kcal)),
      protein: asNonNegNumber(e.protein),
      carbs: asNonNegNumber(e.carbs),
      fat: asNonNegNumber(e.fat),
      foodId: e.foodId ? asString(e.foodId) : undefined,
      kcalPer100g: e.kcalPer100g !== undefined ? asNonNegNumber(e.kcalPer100g) : undefined,
      proteinPer100g: e.proteinPer100g !== undefined ? asNonNegNumber(e.proteinPer100g) : undefined,
      carbsPer100g: e.carbsPer100g !== undefined ? asNonNegNumber(e.carbsPer100g) : undefined,
      fatPer100g: e.fatPer100g !== undefined ? asNonNegNumber(e.fatPer100g) : undefined,
      loggedAt: asString(e.loggedAt, new Date().toISOString()),
    }))
    .filter((e) => e.id.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.name.length > 0);

  const workouts: WorkoutSession[] = obj.workouts
    .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === "object"))
    .map((w) => {
      const exercises = Array.isArray(w.exercises)
        ? w.exercises
            .filter((ex): ex is Record<string, unknown> => Boolean(ex && typeof ex === "object"))
            .map((ex) => ({
              id: asString(ex.id),
              name: asString(ex.name).trim(),
              sets: Array.isArray(ex.sets)
                ? ex.sets
                    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
                    .map((s) => ({
                      id: asString(s.id),
                      weightKg: asNonNegNumber(s.weightKg),
                      reps: Math.round(asNonNegNumber(s.reps)),
                    }))
                    .filter((s) => s.id.length > 0)
                : [],
            }))
            .filter((ex) => ex.id.length > 0 && ex.name.length > 0)
        : [];
      return {
        id: asString(w.id),
        date: asString(w.date),
        notes: w.notes ? asString(w.notes) : undefined,
        exercises,
        updatedAt: asString(w.updatedAt, new Date().toISOString()),
      };
    })
    .filter((w) => w.id.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(w.date));

  return {
    version: 1,
    settings: {
      targets,
      geminiApiKey: asString(rawSettings.geminiApiKey).trim(),
    },
    foods,
    foodLogs,
    workouts,
  };
}

export function exportBackupJson(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export function parseBackupJson(rawText: string): AppData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Invalid JSON file.");
  }
  return validateAppData(parsed);
}

export class LocalStorageAdapter implements StorageAdapter {
  private readonly key: string;
  private readonly store: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;

  constructor(
    key: string = STORAGE_KEY,
    store: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null =
      typeof window !== "undefined" ? window.localStorage : null
  ) {
    this.key = key;
    this.store = store;
  }

  load(): AppData {
    if (!this.store) return createEmptyAppData();
    try {
      const raw = this.store.getItem(this.key);
      if (!raw) return createEmptyAppData();
      return parseBackupJson(raw);
    } catch {
      return createEmptyAppData();
    }
  }

  save(data: AppData): void {
    if (!this.store) return;
    this.store.setItem(this.key, JSON.stringify(data));
  }

  clear(): void {
    if (!this.store) return;
    this.store.removeItem(this.key);
  }
}

export const defaultStorage: StorageAdapter = new LocalStorageAdapter();
