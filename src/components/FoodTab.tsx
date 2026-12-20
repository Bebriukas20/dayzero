import { useMemo, useState } from "react";
import {
  AlertCircle,
  Barcode,
  Camera,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Clock,
  Copy,
  Loader2,
  Pencil,
  Plus,
  ScanText,
  Settings,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { CoachSuggestion, DayMode, FightSession, FoodItem, FoodLogEntry, MacroTargets, SavedMeal } from "../types";
import { formatDayHeading, getLocalTimeContext, shiftDateKey, toDateKey } from "../lib/date";
import { calcDailyMacroSummary, calcMacrosForGrams, sumDailyMacros, parseNum } from "../lib/macros";
import { askFoodCoach } from "../lib/gemini";
import { BarcodeModal } from "./BarcodeModal";
import { LabelPhotoModal } from "./LabelPhotoModal";
import { FoodAddModal } from "./FoodAddModal";
import { MealPhotoModal } from "./MealPhotoModal";
import { SavedMealsModal } from "./SavedMealsModal";
import { CopyYesterdayModal } from "./CopyYesterdayModal";
import { formatFightSessionSummary } from "../lib/planner";
import type { MealItem } from "../lib/gemini";
import type { ConfirmFoodDraft } from "./ConfirmFoodSheet";

interface FoodTabProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  targets: MacroTargets;
  dayMode: DayMode;
  splitTargetsEnabled: boolean;
  onToggleDayMode: () => void;
  todayFightSessions: FightSession[];
  geminiApiKey: string;
  foods: FoodItem[];
  foodLogs: FoodLogEntry[];
  savedMeals: SavedMeal[];
  onLogFood: (draft: ConfirmFoodDraft & { saveToLibrary: boolean }) => void;
  onLogCoachSuggestion: (suggestion: CoachSuggestion) => void;
  onLogMeal: (items: MealItem[], saveAsMealName?: string) => void;
  onLogSavedMeal: (meal: SavedMeal) => void;
  onSaveMeal: (meal: SavedMeal) => void;
  onDeleteSavedMeal: (mealId: string) => void;
  onCopyEntries: (entries: FoodLogEntry[]) => void;
  onUpdateEntryGrams: (entryId: string, grams: number) => void;
  onDeleteEntry: (entryId: string) => void;
  onOpenSettings: () => void;
  caloriesOnly?: boolean;
}

type GoalTone = "left" | "hit" | "over";

/** Within ±5% (or ±50 kcal / ±5 g) of the goal counts as hit. */
export function goalStatus(consumed: number, target: number, unit: "kcal" | "g"): { tone: GoalTone; text: string } {
  const c = Math.round(consumed);
  const t = Math.round(target);
  if (t <= 0) return { tone: "left", text: "No goal" };
  const slack = Math.max(unit === "kcal" ? 50 : 5, t * 0.05);
  const diff = c - t;
  if (Math.abs(diff) <= slack) return { tone: "hit", text: unit === "kcal" ? "On target" : "Hit" };
  if (diff > 0) return { tone: "over", text: `${fmt(diff)}${unit === "g" ? "g" : " kcal"} over` };
  return { tone: "left", text: `${fmt(-diff)}${unit === "g" ? "g" : " kcal"} left` };
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

const STATUS_STYLE: Record<GoalTone, string> = {
  left: "bg-[#1F2424] text-[#E6E8E6] border border-[#333A3A]",
  hit: "bg-[#10B981] text-[#0B1F17]",
  over: "bg-[#EF4444] text-white",
};
const STATUS_TEXT: Record<GoalTone, string> = {
  left: "text-[#9BA3A0]",
  hit: "text-[#34D399]",
  over: "text-[#F87171]",
};

export function FoodTab({
  selectedDate,
  onChangeDate,
  targets,
  dayMode,
  splitTargetsEnabled,
  onToggleDayMode,
  todayFightSessions,
  geminiApiKey,
  foods,
  foodLogs,
  savedMeals,
  onLogFood,
  onLogCoachSuggestion,
  onLogMeal,
  onLogSavedMeal,
  onSaveMeal,
  onDeleteSavedMeal,
  onCopyEntries,
  onUpdateEntryGrams,
  onDeleteEntry,
  onOpenSettings,
  caloriesOnly = false,
}: FoodTabProps) {
  const [activeModal, setActiveModal] = useState<"barcode" | "label" | "meal" | "add" | "saved-meals" | "save-today" | "copy-yesterday" | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editGrams, setEditGrams] = useState("");

  // AI Coach state
  const [coachOpen, setCoachOpen] = useState(false);
  const [coachNote, setCoachNote] = useState("");
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<CoachSuggestion[]>([]);

  const todayKey = toDateKey();
  const yesterdayKey = shiftDateKey(selectedDate, -1);
  const yesterdayEntries = useMemo(
    () =>
      foodLogs
        .filter((e) => e.date === yesterdayKey)
        .sort((a, b) => a.loggedAt.localeCompare(b.loggedAt)),
    [foodLogs, yesterdayKey]
  );
  const dayEntries = useMemo(
    () =>
      foodLogs
        .filter((e) => e.date === selectedDate)
        .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt)),
    [foodLogs, selectedDate]
  );

  const consumed = useMemo(() => sumDailyMacros(dayEntries), [dayEntries]);
  const summary = useMemo(() => calcDailyMacroSummary(consumed, targets), [consumed, targets]);
  const timeCtx = getLocalTimeContext();
  const kcalStatus = goalStatus(summary.progress.kcal.consumed, summary.progress.kcal.target, "kcal");

  async function handleAskCoach(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setCoachOpen(true);
    setCoachError(null);
    if (!geminiApiKey.trim()) {
      setCoachError("NO_KEY");
      return;
    }
    setCoachLoading(true);
    try {
      const ctx = getLocalTimeContext();
      const res = await askFoodCoach(geminiApiKey, {
        remaining: summary.remaining,
        targets,
        consumed,
        localTime: ctx.localTime,
        timeOfDay: ctx.timeOfDay,
        loggedFoods: Array.from(new Set(dayEntries.map((e) => e.name))),
        dayMode: splitTargetsEnabled ? dayMode : undefined,
        fightSessions: todayFightSessions.map(formatFightSessionSummary),
        note: coachNote,
        caloriesOnly,
      });
      setSuggestions(res);
    } catch (err) {
      setCoachError(err instanceof Error ? err.message : "Could not load suggestions.");
    } finally {
      setCoachLoading(false);
    }
  }

  function startEditGrams(entry: FoodLogEntry) {
    setEditingEntryId(entry.id);
    setEditGrams(String(entry.grams));
  }

  function commitEditGrams(entryId: string) {
    const g = Math.max(1, parseNum(editGrams) || 0);
    if (g > 0) onUpdateEntryGrams(entryId, g);
    setEditingEntryId(null);
  }

  const macroBars = [
    {
      key: "protein",
      label: "Protein",
      item: summary.progress.protein,
      barColor: summary.progress.protein.isOver ? "bg-[#EF4444]" : "bg-[#10B981]",
    },
    {
      key: "carbs",
      label: "Carbs",
      item: summary.progress.carbs,
      barColor: summary.progress.carbs.isOver ? "bg-[#EF4444]" : "bg-[#E64815]",
    },
    {
      key: "fat",
      label: "Fat",
      item: summary.progress.fat,
      barColor: summary.progress.fat.isOver ? "bg-[#EF4444]" : "bg-[#94A3B8]",
    },
  ] as const;

  return (
    <div className="space-y-4">
      {/* Top Day Switcher */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#5A6260]">
            <img src="./icons/icon.svg" alt="" className="h-4 w-4 rounded-[4px]" />
            DAYZERO
          </div>
          <h1 className="font-display text-xl font-extrabold tracking-tight text-[#0E1111]">
            {formatDayHeading(selectedDate, todayKey)}
          </h1>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[#E2E5E0] bg-white p-1">
          <button
            type="button"
            onClick={() => onChangeDate(shiftDateKey(selectedDate, -1))}
            aria-label="Previous day"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#0E1111] active:bg-[#F5F6F4]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {selectedDate !== todayKey && (
            <button
              type="button"
              onClick={() => onChangeDate(todayKey)}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-[#E64815] active:bg-[#F5F6F4]"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => onChangeDate(shiftDateKey(selectedDate, 1))}
            aria-label="Next day"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#0E1111] active:bg-[#F5F6F4]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Matte-black card: eaten vs goal */}
      <section className="rounded-2xl bg-[#111414] p-4 text-white" data-testid="intake-card">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9BA3A0]">
            Eaten today
          </span>
          {splitTargetsEnabled && (
            <button
              type="button"
              onClick={onToggleDayMode}
              title="Tap to switch between Training Day and Off Day target"
              className={
                "rounded-md px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider transition-colors " +
                (dayMode === "training"
                  ? "bg-[#E64815] text-white"
                  : "border border-[#333A3A] bg-[#1F2424] text-[#C5CCC9]")
              }
            >
              {dayMode === "training" ? "Training Day" : "Off Day"}
            </button>
          )}
        </div>

        <div className="mt-1 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <span className="font-display text-5xl leading-none font-extrabold tabular-nums">
              {fmt(summary.progress.kcal.consumed)}
            </span>
            <span className="font-mono-num text-sm font-medium text-[#9BA3A0]">
              / {fmt(summary.progress.kcal.target)} kcal
            </span>
          </div>
          <span
            data-testid="kcal-status"
            className={"shrink-0 rounded-md px-2 py-1 font-mono-num text-xs font-bold " + STATUS_STYLE[kcalStatus.tone]}
          >
            {kcalStatus.text}
          </span>
        </div>

        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#242A2A]">
          <div
            className={
              "h-full rounded-full transition-all duration-300 " +
              (kcalStatus.tone === "over" ? "bg-[#EF4444]" : kcalStatus.tone === "hit" ? "bg-[#10B981]" : "bg-[#E64815]")
            }
            style={{ width: summary.progress.kcal.percent + "%" }}
          />
        </div>

        {caloriesOnly ? (
          (consumed.protein > 0 || consumed.carbs > 0 || consumed.fat > 0) && (
            <div className="mt-3 font-mono-num text-[11px] text-[#7D8582]" data-testid="macro-ref">
              Logged: P {Math.round(consumed.protein)}g · C {Math.round(consumed.carbs)}g · F {Math.round(consumed.fat)}g
            </div>
          )
        ) : (
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[#242A2A] pt-3.5">
            {macroBars.map((m) => {
              const st = goalStatus(m.item.consumed, m.item.target, "g");
              return (
                <div key={m.key} className="min-w-0">
                  <div className="text-[11px] font-medium text-[#9BA3A0]">{m.label}</div>
                  <div className="mt-0.5 font-mono-num text-sm font-semibold text-white">
                    {Math.round(m.item.consumed)}
                    <span className="text-[#7D8582]"> / {Math.round(m.item.target)}g</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#242A2A]">
                    <div className={"h-full rounded-full " + m.barColor} style={{ width: m.item.percent + "%" }} />
                  </div>
                  <div className={"mt-1 font-mono-num text-[10px] font-semibold " + STATUS_TEXT[st.tone]}>
                    {st.text}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick-Add Actions (2x2) */}
      <div className="grid grid-cols-2 gap-2">
        {[
          { id: "barcode" as const, label: "Barcode", Icon: Barcode },
          { id: "label" as const, label: "Label Photo", Icon: ScanText },
          { id: "meal" as const, label: "Meal Photo", Icon: Camera },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveModal(id)}
            className="flex h-12 items-center gap-2.5 rounded-xl border border-[#E2E5E0] bg-white px-3.5 text-[#0E1111] active:bg-[#F5F6F4]"
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            <span className="text-sm font-semibold whitespace-nowrap">{label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setActiveModal("add")}
          className="flex h-12 items-center gap-2.5 rounded-xl bg-[#E64815] px-3.5 text-white active:bg-[#CC3E10]"
        >
          <Plus className="h-[18px] w-[18px] shrink-0" />
          <span className="text-sm font-semibold whitespace-nowrap">Add Food</span>
        </button>
      </div>

      {/* AI "What should I eat?" Coach Card */}
      <section className="rounded-2xl border border-[#E2E5E0] bg-white p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF1EC] text-[#E64815]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold tracking-tight text-[#0E1111]">
                What should I eat?
              </h2>
              <div className="flex items-center gap-1 font-mono-num text-[11px] text-[#5A6260]">
                <Clock className="h-3 w-3" />
                <span>
                  {timeCtx.localTime} {timeCtx.timeOfDay} · {summary.remaining.kcal > 0 ? `${summary.remaining.kcal} kcal left` : "At target"}
                </span>
              </div>
            </div>
          </div>
          {!coachOpen && (
            <button
              type="button"
              onClick={() => void handleAskCoach()}
              className="rounded-lg bg-[#111414] px-3 py-2 text-xs font-semibold text-white active:bg-[#262B2B]"
            >
              Ask AI
            </button>
          )}
        </div>

        <form onSubmit={(e) => void handleAskCoach(e)} className="mt-3 flex gap-2">
          <input
            type="text"
            value={coachNote}
            onChange={(e) => setCoachNote(e.target.value)}
            onFocus={() => setCoachOpen(true)}
            placeholder='Optional note: "after gym", "sweet snack"...'
            className="flex-1 rounded-xl border border-[#D4D9D3] bg-[#F5F6F4] px-3 py-2 text-xs text-[#0E1111] placeholder:text-[#7D8582] focus:border-[#E64815] focus:bg-white focus:outline-none"
          />
          {coachOpen && (
            <button
              type="submit"
              disabled={coachLoading}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#111414] px-3.5 py-2 text-xs font-semibold text-white active:bg-[#262B2B] disabled:opacity-50"
            >
              {coachLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Suggest"}
            </button>
          )}
        </form>

        {coachOpen && coachError === "NO_KEY" && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#E2E5E0] bg-[#F5F6F4] p-3">
            <span className="text-xs text-[#5A6260]">
              Add your Gemini API key in Settings to get food ideas.
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#111414] px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              <Settings className="h-3 w-3" />
              Settings
            </button>
          </div>
        )}

        {coachOpen && coachError && coachError !== "NO_KEY" && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#F2C6C6] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{coachError}</span>
          </div>
        )}

        {coachOpen && suggestions.length > 0 && (
          <div className="mt-3 space-y-2">
            {suggestions.map((s, idx) => (
              <div
                key={`${s.name}-${idx}`}
                className="rounded-xl border border-[#E2E5E0] bg-[#F9FAF8] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0E1111]">{s.name}</div>
                    <div className="text-xs text-[#5A6260]">{s.portion}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLogCoachSuggestion(s)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#E64815] px-2.5 py-1.5 text-xs font-semibold text-white active:bg-[#CC3E10]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Log
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono-num text-[11px]">
                  <span className="rounded-md bg-[#111414] px-1.5 py-0.5 font-semibold text-white">
                    {s.kcal} kcal
                  </span>
                  <span className="rounded-md bg-[#E6F4EF] px-1.5 py-0.5 font-medium text-[#0E7C5B]">
                    P {s.protein}g
                  </span>
                  <span className="rounded-md bg-[#FFF1EC] px-1.5 py-0.5 font-medium text-[#C23B0E]">
                    C {s.carbs}g
                  </span>
                  <span className="rounded-md bg-[#ECEFF2] px-1.5 py-0.5 font-medium text-[#2F3A45]">
                    F {s.fat}g
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-snug text-[#5A6260]">{s.reason}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Logged Entries for Selected Day */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#5A6260]">
            Food Log ({dayEntries.length})
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveModal("saved-meals")}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E5E0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0E1111] active:bg-[#F5F6F4]"
            >
              <Bookmark className="h-3 w-3 text-[#E64815]" />
              Saved Meals{savedMeals.length > 0 ? ` (${savedMeals.length})` : ""}
            </button>
            <button
              type="button"
              onClick={() => setActiveModal("copy-yesterday")}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E5E0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0E1111] active:bg-[#F5F6F4]"
            >
              <Copy className="h-3 w-3 text-[#5A6260]" />
              Copy Yesterday
            </button>
          </div>
        </div>

        {dayEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D4D9D3] bg-white/60 px-4 py-8 text-center">
            <div className="text-sm font-semibold text-[#0E1111]">Nothing logged yet</div>
            <p className="mt-1 text-xs text-[#5A6260]">
              Scan a barcode, photograph a label or your meal, or tap Add Food.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E5E0] overflow-hidden rounded-2xl border border-[#E2E5E0] bg-white">
            {dayEntries.map((entry) => {
              const isEditing = editingEntryId === entry.id;
              const preview =
                isEditing && entry.kcalPer100g !== undefined
                  ? calcMacrosForGrams(
                      {
                        kcalPer100g: entry.kcalPer100g,
                        proteinPer100g: entry.proteinPer100g ?? 0,
                        carbsPer100g: entry.carbsPer100g ?? 0,
                        fatPer100g: entry.fatPer100g ?? 0,
                      },
                      parseNum(editGrams) || 0
                    )
                  : null;

              return (
                <div key={entry.id} className="px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#0E1111]">
                        {entry.name}
                      </div>
                      <div className="mt-0.5 font-mono-num text-[11px] text-[#5A6260]">
                        {entry.grams}g · P {entry.protein}g · C {entry.carbs}g · F {entry.fat}g
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="font-mono-num text-sm font-bold text-[#0E1111]">
                        {entry.kcal}
                        <span className="ml-0.5 text-[11px] font-normal text-[#5A6260]">kcal</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => startEditGrams(entry)}
                        aria-label={`Edit ${entry.name} grams`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6260] active:bg-[#F5F6F4]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        aria-label={`Delete ${entry.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6260] active:bg-[#FEF2F2] active:text-[#C81E1E]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-[#F5F6F4] p-2">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={editGrams}
                        onChange={(e) => setEditGrams(e.target.value)}
                        className="w-20 rounded-lg border border-[#D4D9D3] bg-white px-2.5 py-1.5 font-mono-num text-sm font-semibold text-[#0E1111]"
                      />
                      <span className="text-xs text-[#5A6260]">
                        g {preview ? `→ ${preview.kcal} kcal` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => commitEditGrams(entry.id)}
                        className="ml-auto rounded-lg bg-[#111414] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingEntryId(null)}
                        className="rounded-lg border border-[#D4D9D3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5A6260]"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modals */}
      {activeModal === "barcode" && (
        <BarcodeModal
          savedFoods={foods}
          onClose={() => setActiveModal(null)}
          onLogFood={onLogFood}
        />
      )}
      {activeModal === "label" && (
        <LabelPhotoModal
          geminiApiKey={geminiApiKey}
          onClose={() => setActiveModal(null)}
          onOpenSettings={onOpenSettings}
          onLogFood={onLogFood}
        />
      )}
      {activeModal === "meal" && (
        <MealPhotoModal
          geminiApiKey={geminiApiKey}
          onClose={() => setActiveModal(null)}
          onOpenSettings={onOpenSettings}
          onLogMeal={onLogMeal}
        />
      )}
      {(activeModal === "saved-meals" || activeModal === "save-today") && (
        <SavedMealsModal
          savedMeals={savedMeals}
          savedFoods={foods}
          todayEntries={dayEntries}
          initialMode={activeModal === "save-today" ? "from_today" : "list"}
          onClose={() => setActiveModal(null)}
          onLogSavedMeal={onLogSavedMeal}
          onSaveMeal={onSaveMeal}
          onDeleteSavedMeal={onDeleteSavedMeal}
        />
      )}
      {activeModal === "copy-yesterday" && (
        <CopyYesterdayModal
          yesterdayDate={yesterdayKey}
          entries={yesterdayEntries}
          onClose={() => setActiveModal(null)}
          onCopyEntries={onCopyEntries}
        />
      )}
      {activeModal === "add" && (
        <FoodAddModal
          savedFoods={foods}
          onClose={() => setActiveModal(null)}
          onLogFood={onLogFood}
        />
      )}
    </div>
  );
}
