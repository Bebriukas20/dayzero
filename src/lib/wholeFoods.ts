import { parseNum } from "./macros";
import { EXTRA_WHOLE_FOODS } from "./wholeFoodsData";

export interface WholeFoodEntry {
  id: string;
  name: string;
  aliases: string[];
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  defaultGrams: number;
}

const BASE_WHOLE_FOODS: WholeFoodEntry[] = [
  // Poultry & Meat
  {
    id: "chicken-breast-raw",
    name: "Raw Chicken Breast",
    aliases: ["chicken breast", "kyllingfilet", "kyllingbryst", "raw chicken"],
    kcalPer100g: 120,
    proteinPer100g: 22.5,
    carbsPer100g: 0,
    fatPer100g: 2.6,
    defaultGrams: 150,
  },
  {
    id: "chicken-breast-cooked",
    name: "Cooked Chicken Breast",
    aliases: ["grilled chicken breast", "baked chicken breast", "stekt kyllingfilet"],
    kcalPer100g: 165,
    proteinPer100g: 31,
    carbsPer100g: 0,
    fatPer100g: 3.6,
    defaultGrams: 150,
  },
  {
    id: "chicken-thigh-raw",
    name: "Raw Chicken Thigh",
    aliases: ["chicken thighs", "kyllinglår"],
    kcalPer100g: 177,
    proteinPer100g: 19.7,
    carbsPer100g: 0,
    fatPer100g: 10.9,
    defaultGrams: 150,
  },
  {
    id: "chicken-thigh-cooked",
    name: "Cooked Chicken Thigh",
    aliases: ["baked chicken thigh", "roasted chicken thigh"],
    kcalPer100g: 209,
    proteinPer100g: 26,
    carbsPer100g: 0,
    fatPer100g: 10.9,
    defaultGrams: 150,
  },
  {
    id: "ground-beef-lean",
    name: "Lean Ground Beef (5%)",
    aliases: ["karbonadedeig", "lean beef", "ground beef", "minced beef"],
    kcalPer100g: 125,
    proteinPer100g: 20,
    carbsPer100g: 0,
    fatPer100g: 5,
    defaultGrams: 150,
  },
  {
    id: "ground-beef-regular",
    name: "Ground Beef (14%)",
    aliases: ["kjøttdeig", "kjottdeig", "beef mince"],
    kcalPer100g: 205,
    proteinPer100g: 18.5,
    carbsPer100g: 0,
    fatPer100g: 14,
    defaultGrams: 150,
  },
  {
    id: "beef-steak",
    name: "Beef Steak (Sirloin)",
    aliases: ["biff", "steak", "entrecote", "sirloin"],
    kcalPer100g: 183,
    proteinPer100g: 26,
    carbsPer100g: 0,
    fatPer100g: 8.5,
    defaultGrams: 200,
  },
  // Fish & Eggs
  {
    id: "salmon-raw",
    name: "Raw Salmon",
    aliases: ["salmon", "laks", "laksefilet", "atlantic salmon"],
    kcalPer100g: 208,
    proteinPer100g: 20,
    carbsPer100g: 0,
    fatPer100g: 13,
    defaultGrams: 150,
  },
  {
    id: "salmon-baked",
    name: "Baked Salmon",
    aliases: ["cooked salmon", "stekt laks"],
    kcalPer100g: 206,
    proteinPer100g: 22.1,
    carbsPer100g: 0,
    fatPer100g: 12.4,
    defaultGrams: 150,
  },
  {
    id: "cod-raw",
    name: "Cod Fillet",
    aliases: ["torsk", "torskefilet", "white fish"],
    kcalPer100g: 82,
    proteinPer100g: 18,
    carbsPer100g: 0,
    fatPer100g: 0.7,
    defaultGrams: 150,
  },
  {
    id: "tuna-water",
    name: "Tuna in Water",
    aliases: ["tunfisk", "canned tuna", "tuna"],
    kcalPer100g: 116,
    proteinPer100g: 25.5,
    carbsPer100g: 0,
    fatPer100g: 0.8,
    defaultGrams: 120,
  },
  {
    id: "eggs-whole",
    name: "Whole Eggs",
    aliases: ["egg", "eggs", "boiled egg", "fried egg"],
    kcalPer100g: 143,
    proteinPer100g: 12.6,
    carbsPer100g: 0.7,
    fatPer100g: 9.5,
    defaultGrams: 120,
  },
  {
    id: "egg-whites",
    name: "Egg Whites",
    aliases: ["eggehvite", "liquid egg white"],
    kcalPer100g: 52,
    proteinPer100g: 10.9,
    carbsPer100g: 0.7,
    fatPer100g: 0.2,
    defaultGrams: 150,
  },
  // Dairy & Protein
  {
    id: "whey-protein",
    name: "Whey Protein Powder",
    aliases: ["whey", "protein powder", "proteinpulver"],
    kcalPer100g: 380,
    proteinPer100g: 78,
    carbsPer100g: 7,
    fatPer100g: 4.5,
    defaultGrams: 30,
  },
  {
    id: "skyr-natural",
    name: "Skyr Natural",
    aliases: ["skyr", "skyr naturell", "icelandic yogurt"],
    kcalPer100g: 63,
    proteinPer100g: 11,
    carbsPer100g: 4,
    fatPer100g: 0.2,
    defaultGrams: 200,
  },
  {
    id: "cottage-cheese",
    name: "Cottage Cheese",
    aliases: ["mager cottage cheese", "hytteost"],
    kcalPer100g: 98,
    proteinPer100g: 12.5,
    carbsPer100g: 2.5,
    fatPer100g: 4.3,
    defaultGrams: 200,
  },
  {
    id: "greek-yogurt-2",
    name: "Greek Yogurt (2%)",
    aliases: ["gresk yoghurt", "greek yoghurt", "yogurt"],
    kcalPer100g: 73,
    proteinPer100g: 10,
    carbsPer100g: 3.6,
    fatPer100g: 2,
    defaultGrams: 200,
  },
  {
    id: "milk-skimmed",
    name: "Skimmed Milk",
    aliases: ["skummet melk", "lettmelk", "milk"],
    kcalPer100g: 34,
    proteinPer100g: 3.5,
    carbsPer100g: 4.7,
    fatPer100g: 0.1,
    defaultGrams: 250,
  },
  {
    id: "milk-whole",
    name: "Whole Milk",
    aliases: ["helmelk"],
    kcalPer100g: 63,
    proteinPer100g: 3.4,
    carbsPer100g: 4.6,
    fatPer100g: 3.5,
    defaultGrams: 250,
  },
  // Grains, Starches & Carbs
  {
    id: "oats-rolled",
    name: "Rolled Oats (Dry)",
    aliases: ["oats", "havregryn", "oatmeal", "raw oats"],
    kcalPer100g: 379,
    proteinPer100g: 13.2,
    carbsPer100g: 67.7,
    fatPer100g: 6.5,
    defaultGrams: 80,
  },
  {
    id: "white-rice-raw",
    name: "Raw White Rice",
    aliases: ["jasmine rice raw", "basmati rice raw", "ukokt ris", "raw rice", "dry rice"],
    kcalPer100g: 365,
    proteinPer100g: 7.1,
    carbsPer100g: 80,
    fatPer100g: 0.7,
    defaultGrams: 100,
  },
  {
    id: "white-rice-cooked",
    name: "Cooked White Rice",
    aliases: ["white rice", "jasmine rice", "basmati rice", "kokt ris", "rice"],
    kcalPer100g: 130,
    proteinPer100g: 2.7,
    carbsPer100g: 28.2,
    fatPer100g: 0.3,
    defaultGrams: 200,
  },
  {
    id: "brown-rice-raw",
    name: "Raw Brown Rice",
    aliases: ["fullkornsris ukokt", "dry brown rice"],
    kcalPer100g: 362,
    proteinPer100g: 7.5,
    carbsPer100g: 76.2,
    fatPer100g: 2.7,
    defaultGrams: 100,
  },
  {
    id: "brown-rice-cooked",
    name: "Cooked Brown Rice",
    aliases: ["brown rice", "fullkornsris"],
    kcalPer100g: 112,
    proteinPer100g: 2.6,
    carbsPer100g: 23.5,
    fatPer100g: 0.9,
    defaultGrams: 200,
  },
  {
    id: "potatoes",
    name: "Potatoes (Raw / Boiled)",
    aliases: ["potato", "potet", "poteter", "boiled potatoes"],
    kcalPer100g: 77,
    proteinPer100g: 2,
    carbsPer100g: 17.5,
    fatPer100g: 0.1,
    defaultGrams: 250,
  },
  {
    id: "sweet-potato",
    name: "Sweet Potato",
    aliases: ["søtpotet", "sotpotet"],
    kcalPer100g: 86,
    proteinPer100g: 1.6,
    carbsPer100g: 20.1,
    fatPer100g: 0.1,
    defaultGrams: 200,
  },
  {
    id: "pasta-raw",
    name: "Raw Pasta (Dry)",
    aliases: ["dry pasta", "ukokt pasta", "spaghetti dry"],
    kcalPer100g: 371,
    proteinPer100g: 13,
    carbsPer100g: 74.7,
    fatPer100g: 1.5,
    defaultGrams: 100,
  },
  {
    id: "pasta-cooked",
    name: "Cooked Pasta",
    aliases: ["pasta", "spaghetti", "kokt pasta"],
    kcalPer100g: 131,
    proteinPer100g: 5,
    carbsPer100g: 25,
    fatPer100g: 1.1,
    defaultGrams: 200,
  },
  {
    id: "whole-grain-bread",
    name: "Whole-Grain Bread",
    aliases: ["grovbrød", "grovbrod", "bread", "brød"],
    kcalPer100g: 247,
    proteinPer100g: 10,
    carbsPer100g: 43,
    fatPer100g: 3.5,
    defaultGrams: 80,
  },
  // Fruit & Veg
  {
    id: "banana",
    name: "Banana",
    aliases: ["banan"],
    kcalPer100g: 89,
    proteinPer100g: 1.1,
    carbsPer100g: 22.8,
    fatPer100g: 0.3,
    defaultGrams: 120,
  },
  {
    id: "apple",
    name: "Apple",
    aliases: ["eple"],
    kcalPer100g: 52,
    proteinPer100g: 0.3,
    carbsPer100g: 13.8,
    fatPer100g: 0.2,
    defaultGrams: 150,
  },
  {
    id: "blueberries",
    name: "Blueberries",
    aliases: ["blåbær", "blabaer"],
    kcalPer100g: 57,
    proteinPer100g: 0.7,
    carbsPer100g: 14.5,
    fatPer100g: 0.3,
    defaultGrams: 100,
  },
  {
    id: "broccoli",
    name: "Broccoli",
    aliases: ["brokkoli"],
    kcalPer100g: 34,
    proteinPer100g: 2.8,
    carbsPer100g: 6.6,
    fatPer100g: 0.4,
    defaultGrams: 150,
  },
  // Healthy Fats
  {
    id: "olive-oil",
    name: "Olive Oil",
    aliases: ["olivenolje", "extra virgin olive oil"],
    kcalPer100g: 884,
    proteinPer100g: 0,
    carbsPer100g: 0,
    fatPer100g: 100,
    defaultGrams: 15,
  },
  {
    id: "butter",
    name: "Butter",
    aliases: ["smør", "smor"],
    kcalPer100g: 717,
    proteinPer100g: 0.9,
    carbsPer100g: 0.1,
    fatPer100g: 81,
    defaultGrams: 15,
  },
  {
    id: "avocado",
    name: "Avocado",
    aliases: ["avokado"],
    kcalPer100g: 160,
    proteinPer100g: 2,
    carbsPer100g: 8.5,
    fatPer100g: 14.7,
    defaultGrams: 100,
  },
  {
    id: "peanut-butter",
    name: "Peanut Butter",
    aliases: ["peanøttsmør", "peanottsmor"],
    kcalPer100g: 588,
    proteinPer100g: 25,
    carbsPer100g: 20,
    fatPer100g: 50,
    defaultGrams: 30,
  },
  {
    id: "almonds",
    name: "Almonds",
    aliases: ["mandler"],
    kcalPer100g: 579,
    proteinPer100g: 21.2,
    carbsPer100g: 21.6,
    fatPer100g: 49.9,
    defaultGrams: 30,
  },
];

function mergeFoods(base: WholeFoodEntry[], extra: WholeFoodEntry[]): WholeFoodEntry[] {
  const ids = new Set(base.map((e) => e.id));
  const names = new Set(base.map((e) => e.name.toLowerCase()));
  const out = [...base];
  for (const e of extra) {
    if (ids.has(e.id) || names.has(e.name.toLowerCase())) continue;
    ids.add(e.id);
    names.add(e.name.toLowerCase());
    out.push(e);
  }
  return out;
}

export const WHOLE_FOODS: WholeFoodEntry[] = mergeFoods(BASE_WHOLE_FOODS, EXTRA_WHOLE_FOODS);

/**
 * Parses leading or trailing gram amounts from a food query, e.g.:
 *   "100g raw chicken breast" -> { query: "raw chicken breast", grams: 100 }
 *   "150,5 g oats"            -> { query: "oats", grams: 150.5 }
 *   "raw chicken breast 200g" -> { query: "raw chicken breast", grams: 200 }
 *   "raw chicken breast"      -> { query: "raw chicken breast", grams: null }
 */
export function parseFoodQueryWithGrams(raw: string): { query: string; grams: number | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { query: "", grams: null };

  // Leading: "100g raw chicken breast" or "150,5 grams of oats"
  const lead = trimmed.match(/^(\d+(?:[.,]\d+)?)\s*(?:g|gr|gram|grams)\b(?:\s+of\b)?\s*(.*)$/i);
  if (lead) {
    const g = parseNum(lead[1]);
    const rest = lead[2].trim();
    if (Number.isFinite(g) && g > 0 && rest.length > 0) {
      return { query: rest, grams: g };
    }
  }

  // Trailing: "raw chicken breast 200g"
  const trail = trimmed.match(/^(.*?)\s+(\d+(?:[.,]\d+)?)\s*(?:g|gr|gram|grams)\b$/i);
  if (trail) {
    const g = parseNum(trail[2]);
    const rest = trail[1].trim();
    if (Number.isFinite(g) && g > 0 && rest.length > 0) {
      return { query: rest, grams: g };
    }
  }

  return { query: trimmed, grams: null };
}

function wordStarts(text: string, tok: string): boolean {
  return text.split(/[\s/(),.-]+/).some((w) => w.startsWith(tok));
}

function scoreEntry(entry: WholeFoodEntry, tokens: string[], fullQuery: string): number {
  const name = entry.name.toLowerCase();
  const haystack = [name, ...entry.aliases.map((a) => a.toLowerCase())];
  let base = 0;
  if (haystack.some((h) => h === fullQuery)) base = 100;
  else if (haystack.some((h) => h.startsWith(fullQuery))) base = 80;
  else if (haystack.some((h) => h.includes(fullQuery))) base = 65;

  const joined = haystack.join(" ");
  let matched = 0;
  let wordHits = 0;
  let nameHits = 0;
  for (const tok of tokens) {
    if (joined.includes(tok)) matched += 1;
    if (haystack.some((h) => wordStarts(h, tok))) wordHits += 1;
    if (wordStarts(name, tok)) nameHits += 1;
  }
  if (base === 0) {
    if (matched === 0) return 0;
    base = matched === tokens.length ? 50 + matched * 2 : matched * 10;
  }
  // Prefer whole-word hits, hits in the display name, and shorter (more generic) names.
  return base + wordHits * 3 + nameHits * 4 - Math.min(name.length, 40) / 20;
}

export function searchWholeFoods(rawQuery: string, limit = 15): WholeFoodEntry[] {
  const { query } = parseFoodQueryWithGrams(rawQuery);
  const clean = query.trim().toLowerCase();
  if (!clean) return [];
  const tokens = clean.split(/\s+/).filter((t) => t.length >= 2 || /\d/.test(t));
  if (tokens.length === 0) return [];

  return WHOLE_FOODS.map((entry) => ({
    entry,
    score: scoreEntry(entry, tokens, clean),
  }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.entry);
}
