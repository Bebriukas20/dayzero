import { useEffect, useState } from "react";
import { Dumbbell, Settings, Utensils } from "lucide-react";
import type {
  ActiveTab,
  AppData,
  AppSettings,
  CoachSuggestion,
  FoodItem,
  FoodLogEntry,
  WorkoutSession,
} from "./types";
import { createEmptyAppData, defaultStorage } from "./lib/storage";
import { makeId, toDateKey } from "./lib/date";
import { calcMacrosForGrams, round1 } from "./lib/macros";
import type { MealItem } from "./lib/gemini";
import { mealItemLogName } from "./lib/meal";
import { FoodTab } from "./components/FoodTab";
import { GymTab } from "./components/GymTab";
import { SettingsTab } from "./components/SettingsTab";
import type { ConfirmFoodDraft } from "./components/ConfirmFoodSheet";

export function App() {
  const [data, setData] = useState<AppData>(() => defaultStorage.load());
  const [activeTab, setActiveTab] = useState<ActiveTab>("food");
  const [selectedDate, setSelectedDate] = useState<string>(() => toDateKey());

  useEffect(() => {
    defaultStorage.save(data);
  }, [data]);

  function handleLogFood(draft: ConfirmFoodDraft & { saveToLibrary: boolean }) {
    const nowIso = new Date().toISOString();
    const totals = calcMacrosForGrams(draft, draft.grams);

    setData((prev) => {
      let foods = prev.foods;
      let foodId = draft.existingFoodId;

      if (draft.saveToLibrary) {
        const existingIdx = foods.findIndex(
          (f) =>
            (foodId && f.id === foodId) ||
            (draft.barcode && f.barcode === draft.barcode) ||
            f.name.toLowerCase() === draft.name.toLowerCase()
        );
        if (existingIdx >= 0) {
          foodId = foods[existingIdx].id;
          const updatedItem: FoodItem = {
            ...foods[existingIdx],
            name: draft.name,
            brand: draft.brand ?? foods[existingIdx].brand,
            barcode: draft.barcode ?? foods[existingIdx].barcode,
            kcalPer100g: draft.kcalPer100g,
            proteinPer100g: draft.proteinPer100g,
            carbsPer100g: draft.carbsPer100g,
            fatPer100g: draft.fatPer100g,
            defaultGrams: draft.grams,
            updatedAt: nowIso,
          };
          foods = foods.map((f, i) => (i === existingIdx ? updatedItem : f));
        } else {
          foodId = makeId("food");
          foods = [
            {
              id: foodId,
              name: draft.name,
              brand: draft.brand,
              barcode: draft.barcode,
              kcalPer100g: draft.kcalPer100g,
              proteinPer100g: draft.proteinPer100g,
              carbsPer100g: draft.carbsPer100g,
              fatPer100g: draft.fatPer100g,
              defaultGrams: draft.grams,
              source: draft.source,
              updatedAt: nowIso,
            },
            ...foods,
          ];
        }
      }

      const entry: FoodLogEntry = {
        id: makeId("log"),
        date: selectedDate,
        name: draft.name,
        grams: draft.grams,
        kcal: totals.kcal,
        protein: totals.protein,
        carbs: totals.carbs,
        fat: totals.fat,
        foodId,
        kcalPer100g: draft.kcalPer100g,
        proteinPer100g: draft.proteinPer100g,
        carbsPer100g: draft.carbsPer100g,
        fatPer100g: draft.fatPer100g,
        loggedAt: nowIso,
      };

      return {
        ...prev,
        foods,
        foodLogs: [entry, ...prev.foodLogs],
      };
    });
  }

  function handleLogCoachSuggestion(s: CoachSuggestion) {
    const nowIso = new Date().toISOString();
    const g = Math.max(1, s.grams || 100);
    const factor = 100 / g;
    const entry: FoodLogEntry = {
      id: makeId("log"),
      date: selectedDate,
      name: s.name,
      grams: g,
      kcal: Math.round(s.kcal),
      protein: round1(s.protein),
      carbs: round1(s.carbs),
      fat: round1(s.fat),
      kcalPer100g: Math.round(s.kcal * factor),
      proteinPer100g: round1(s.protein * factor),
      carbsPer100g: round1(s.carbs * factor),
      fatPer100g: round1(s.fat * factor),
      loggedAt: nowIso,
    };
    setData((prev) => ({
      ...prev,
      foodLogs: [entry, ...prev.foodLogs],
    }));
  }

  function handleLogMeal(items: MealItem[]) {
    const now = Date.now();
    const entries: FoodLogEntry[] = items.map((it, i) => {
      const m = calcMacrosForGrams(it, it.grams);
      return {
        id: makeId("log"),
        date: selectedDate,
        name: mealItemLogName(it),
        grams: it.grams,
        ...m,
        kcalPer100g: it.kcalPer100g,
        proteinPer100g: it.proteinPer100g,
        carbsPer100g: it.carbsPer100g,
        fatPer100g: it.fatPer100g,
        // keep plate order in the newest-first log
        loggedAt: new Date(now + (items.length - i)).toISOString(),
      };
    });
    setData((prev) => ({ ...prev, foodLogs: [...entries, ...prev.foodLogs] }));
  }

  function handleUpdateEntryGrams(entryId: string, grams: number) {
    setData((prev) => ({
      ...prev,
      foodLogs: prev.foodLogs.map((entry) => {
        if (entry.id !== entryId) return entry;
        if (entry.kcalPer100g !== undefined) {
          const next = calcMacrosForGrams(
            {
              kcalPer100g: entry.kcalPer100g,
              proteinPer100g: entry.proteinPer100g ?? 0,
              carbsPer100g: entry.carbsPer100g ?? 0,
              fatPer100g: entry.fatPer100g ?? 0,
            },
            grams
          );
          return { ...entry, grams, ...next };
        }
        const ratio = entry.grams > 0 ? grams / entry.grams : 1;
        return {
          ...entry,
          grams,
          kcal: Math.round(entry.kcal * ratio),
          protein: round1(entry.protein * ratio),
          carbs: round1(entry.carbs * ratio),
          fat: round1(entry.fat * ratio),
        };
      }),
    }));
  }

  function handleDeleteEntry(entryId: string) {
    setData((prev) => ({
      ...prev,
      foodLogs: prev.foodLogs.filter((e) => e.id !== entryId),
    }));
  }

  function handleUpsertWorkout(session: WorkoutSession) {
    setData((prev) => {
      const exists = prev.workouts.some((w) => w.id === session.id || w.date === session.date);
      const workouts = exists
        ? prev.workouts.map((w) =>
            w.id === session.id || w.date === session.date ? session : w
          )
        : [session, ...prev.workouts];
      return { ...prev, workouts };
    });
  }

  function handleUpdateSettings(settings: AppSettings) {
    setData((prev) => ({ ...prev, settings }));
  }

  function handleImportData(next: AppData) {
    setData(next);
  }

  function handleClearData() {
    defaultStorage.clear();
    setData(createEmptyAppData());
  }

  const tabs: Array<{ id: ActiveTab; label: string; icon: typeof Utensils }> = [
    { id: "food", label: "Food", icon: Utensils },
    { id: "gym", label: "Gym", icon: Dumbbell },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-[#F5F6F4] sm:border-x sm:border-[#DCE0DA]">
      <main className="safe-top flex-1 px-4 pb-24">
        {activeTab === "food" && (
          <FoodTab
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            targets={data.settings.targets}
            geminiApiKey={data.settings.geminiApiKey}
            foods={data.foods}
            foodLogs={data.foodLogs}
            onLogFood={handleLogFood}
            onLogCoachSuggestion={handleLogCoachSuggestion}
            onLogMeal={handleLogMeal}
            onUpdateEntryGrams={handleUpdateEntryGrams}
            onDeleteEntry={handleDeleteEntry}
            onOpenSettings={() => setActiveTab("settings")}
          />
        )}
        {activeTab === "gym" && (
          <GymTab
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            workouts={data.workouts}
            onUpsertWorkout={handleUpsertWorkout}
          />
        )}
        {activeTab === "settings" && (
          <SettingsTab
            data={data}
            onUpdateSettings={handleUpdateSettings}
            onImportData={handleImportData}
            onClearData={handleClearData}
          />
        )}
      </main>

      {/* Fixed iPhone Bottom Tab Bar */}
      <nav
        aria-label="Primary navigation"
        className="safe-bottom fixed right-0 bottom-0 left-0 z-40 mx-auto max-w-[480px] border-t border-[#E2E5E0] bg-white"
      >
        <div className="grid grid-cols-3 px-2 pt-1.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 transition-colors ${
                  active ? "text-[#E64815]" : "text-[#5A6260]"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
                <span className="text-[11px] font-semibold tracking-tight">{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
