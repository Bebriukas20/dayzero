import { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import type { FoodItem } from "../types";
import { calcMacrosForGrams, round1, parseNum } from "../lib/macros";
import { ConfirmFoodSheet, type ConfirmFoodDraft } from "./ConfirmFoodSheet";

interface FoodAddModalProps {
  savedFoods: FoodItem[];
  onClose: () => void;
  onLogFood: (draft: ConfirmFoodDraft & { saveToLibrary: boolean }) => void;
}

export function FoodAddModal({ savedFoods, onClose, onLogFood }: FoodAddModalProps) {
  const [mode, setMode] = useState<"saved" | "manual">(savedFoods.length > 0 ? "saved" : "manual");
  const [search, setSearch] = useState("");
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);

  // Manual entry state
  const [basis, setBasis] = useState<"100g" | "serving">("100g");
  const [name, setName] = useState("");
  const [kcal, setKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [grams, setGrams] = useState("100");
  const [saveToLibrary, setSaveToLibrary] = useState(true);

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...savedFoods].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (!q) return sorted;
    return sorted.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.brand && f.brand.toLowerCase().includes(q)) ||
        (f.barcode && f.barcode.includes(q))
    );
  }, [savedFoods, search]);

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const portionGrams = Math.max(1, parseNum(grams) || 100);
    const rawKcal = Math.max(0, parseNum(kcal) || 0);
    const rawP = Math.max(0, parseNum(protein) || 0);
    const rawC = Math.max(0, parseNum(carbs) || 0);
    const rawF = Math.max(0, parseNum(fat) || 0);

    const factor = basis === "serving" ? 100 / portionGrams : 1;
    onLogFood({
      name: name.trim(),
      kcalPer100g: Math.round(rawKcal * factor),
      proteinPer100g: round1(rawP * factor),
      carbsPer100g: round1(rawC * factor),
      fatPer100g: round1(rawF * factor),
      grams: portionGrams,
      source: "manual",
      saveToLibrary,
    });
    onClose();
  }

  const manualPreview = useMemo(() => {
    const g = Math.max(0, parseNum(grams) || 0);
    if (basis === "serving") {
      return {
        kcal: Math.round(Math.max(0, parseNum(kcal) || 0)),
        protein: round1(Math.max(0, parseNum(protein) || 0)),
        carbs: round1(Math.max(0, parseNum(carbs) || 0)),
        fat: round1(Math.max(0, parseNum(fat) || 0)),
      };
    }
    return calcMacrosForGrams(
      {
        kcalPer100g: parseNum(kcal) || 0,
        proteinPer100g: parseNum(protein) || 0,
        carbsPer100g: parseNum(carbs) || 0,
        fatPer100g: parseNum(fat) || 0,
      },
      g
    );
  }, [basis, kcal, protein, carbs, fat, grams]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
      <div className="max-h-[92dvh] w-full max-w-[480px] overflow-x-hidden overflow-y-auto rounded-t-2xl bg-white p-4 pb-8 sm:rounded-2xl">
        {selectedFood ? (
          <ConfirmFoodSheet
            title="Log Saved Food"
            initial={{
              name: selectedFood.name,
              brand: selectedFood.brand,
              barcode: selectedFood.barcode,
              kcalPer100g: selectedFood.kcalPer100g,
              proteinPer100g: selectedFood.proteinPer100g,
              carbsPer100g: selectedFood.carbsPer100g,
              fatPer100g: selectedFood.fatPer100g,
              grams: selectedFood.defaultGrams,
              source: selectedFood.source,
              existingFoodId: selectedFood.id,
            }}
            onCancel={() => setSelectedFood(null)}
            onConfirm={(res) => {
              onLogFood(res);
              onClose();
            }}
          />
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E5E0] pb-3">
              <h3 className="font-display text-lg font-bold tracking-tight text-[#0E1111]">
                Add Food
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E5E0] bg-white text-[#5A6260]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 rounded-xl bg-[#F5F6F4] p-1">
              <button
                type="button"
                onClick={() => setMode("saved")}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  mode === "saved" ? "bg-[#111414] text-white" : "text-[#5A6260]"
                }`}
              >
                Saved &amp; Recent ({savedFoods.length})
              </button>
              <button
                type="button"
                onClick={() => setMode("manual")}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  mode === "manual" ? "bg-[#111414] text-white" : "text-[#5A6260]"
                }`}
              >
                Manual Entry
              </button>
            </div>

            {mode === "saved" ? (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#5A6260]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter saved foods..."
                    className="w-full rounded-xl border border-[#D4D9D3] bg-white py-2.5 pr-3 pl-9 text-sm text-[#0E1111] focus:border-[#E64815] focus:outline-none"
                  />
                </div>

                {filteredFoods.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D4D9D3] py-8 text-center text-xs text-[#5A6260]">
                    No saved foods yet. Switch to Manual Entry or scan a barcode.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E5E0] overflow-hidden rounded-xl border border-[#E2E5E0]">
                    {filteredFoods.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSelectedFood(f)}
                        className="flex w-full items-center justify-between px-3.5 py-3 text-left active:bg-[#F5F6F4]"
                      >
                        <div className="min-w-0 pr-3">
                          <div className="truncate text-sm font-semibold text-[#0E1111]">
                            {f.name}
                          </div>
                          <div className="font-mono-num text-[11px] text-[#5A6260]">
                            P {f.proteinPer100g}g · C {f.carbsPer100g}g · F {f.fatPer100g}g / 100g
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="font-mono-num text-sm font-bold text-[#0E1111]">
                            {f.kcalPer100g} kcal
                          </div>
                          <div className="font-mono-num text-[11px] text-[#5A6260]">
                            def {f.defaultGrams}g
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleManualSubmit} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#5A6260]">
                    Food Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Chicken Breast, Cooked"
                    className="w-full rounded-xl border border-[#D4D9D3] bg-white px-3.5 py-2.5 text-sm font-medium text-[#0E1111] focus:border-[#E64815] focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between rounded-xl bg-[#F5F6F4] p-1">
                  <button
                    type="button"
                    onClick={() => setBasis("100g")}
                    className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${
                      basis === "100g" ? "bg-white text-[#0E1111] shadow-xs" : "text-[#5A6260]"
                    }`}
                  >
                    Values per 100g
                  </button>
                  <button
                    type="button"
                    onClick={() => setBasis("serving")}
                    className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${
                      basis === "serving" ? "bg-white text-[#0E1111] shadow-xs" : "text-[#5A6260]"
                    }`}
                  >
                    Values per serving
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {[
                    { label: "kcal", val: kcal, set: setKcal },
                    { label: "Prot g", val: protein, set: setProtein },
                    { label: "Carb g", val: carbs, set: setCarbs },
                    { label: "Fat g", val: fat, set: setFat },
                  ].map((field) => (
                    <div key={field.label}>
                      <label className="mb-1 block text-[11px] font-medium text-[#5A6260]">
                        {field.label}
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={field.val}
                        onChange={(e) => field.set(e.target.value)}
                        placeholder="0"
                        className="w-full rounded-lg border border-[#D4D9D3] bg-white px-2.5 py-2 font-mono-num text-sm font-semibold text-[#0E1111] focus:border-[#E64815] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#E2E5E0] bg-[#F5F6F4] p-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5A6260]">
                      Portion (g)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={grams}
                      onChange={(e) => setGrams(e.target.value)}
                      className="mt-1 w-24 rounded-lg border border-[#D4D9D3] bg-white px-2.5 py-1.5 font-mono-num text-sm font-semibold text-[#0E1111] focus:border-[#E64815] focus:outline-none"
                    />
                  </div>
                  <div className="text-right">
                    <div className="font-mono-num text-base font-bold text-[#0E1111]">
                      {manualPreview.kcal} kcal
                    </div>
                    <div className="font-mono-num text-[11px] text-[#5A6260]">
                      P {manualPreview.protein}g · C {manualPreview.carbs}g · F {manualPreview.fat}g
                    </div>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-sm text-[#0E1111]">
                  <input
                    type="checkbox"
                    checked={saveToLibrary}
                    onChange={(e) => setSaveToLibrary(e.target.checked)}
                    className="h-4 w-4 rounded border-[#D4D9D3] accent-[#E64815]"
                  />
                  Save to food library
                </label>

                <button
                  type="submit"
                  disabled={!name.trim() || !(parseNum(grams) > 0)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E64815] px-4 py-3.5 text-sm font-semibold text-white active:bg-[#CC3E10] disabled:opacity-40"
                >
                  <Check className="h-4 w-4" />
                  Log {manualPreview.kcal} kcal
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
