export interface MacroTargets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export type FoodSource = "manual" | "barcode" | "ai-label" | "ai-coach";

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  defaultGrams: number;
  source: FoodSource;
  updatedAt: string;
}

export interface FoodLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  foodId?: string;
  kcalPer100g?: number;
  proteinPer100g?: number;
  carbsPer100g?: number;
  fatPer100g?: number;
  loggedAt: string;
}

export interface WorkoutSet {
  id: string;
  weightKg: number;
  reps: number;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  sets: WorkoutSet[];
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD
  notes?: string;
  exercises: WorkoutExercise[];
  updatedAt: string;
}

export interface AppSettings {
  targets: MacroTargets;
  geminiApiKey: string;
}

export interface AppData {
  version: 1;
  settings: AppSettings;
  foods: FoodItem[];
  foodLogs: FoodLogEntry[];
  workouts: WorkoutSession[];
}

export interface LabelScanResult {
  productName: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  servingGrams: number;
}

export interface CoachSuggestion {
  name: string;
  portion: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  reason: string;
}

export type ActiveTab = "food" | "gym" | "settings";
