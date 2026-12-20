import type { MacroTargets } from "../types";
import type { MealItem } from "./gemini";
import { calcMacrosForGrams, round1 } from "./macros";

export const BASIS_LABEL: Record<MealItem["basis"], string> = { raw: "raw", dry: "dry", cooked: "cooked", est: "est." };

export function mealItemLogName(item: Pick<MealItem, "name" | "basis">): string {
  return item.basis === "raw" || item.basis === "dry" ? `${item.name} (${item.basis})` : item.name;
}

export function mealTotals(items: Pick<MealItem, "grams" | "kcalPer100g" | "proteinPer100g" | "carbsPer100g" | "fatPer100g">[]): MacroTargets {
  let kcal = 0, protein = 0, carbs = 0, fat = 0;
  for (const it of items) {
    const m = calcMacrosForGrams(it, it.grams);
    kcal += m.kcal; protein += m.protein; carbs += m.carbs; fat += m.fat;
  }
  return { kcal: Math.round(kcal), protein: round1(protein), carbs: round1(carbs), fat: round1(fat) };
}
