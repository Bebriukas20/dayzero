import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Dumbbell, Flame, Trophy, Utensils } from "lucide-react";
import type { AppData } from "../types";
import { formatShortDate, toDateKey } from "../lib/date";
import { computeMonthlySummary, shiftMonth } from "../lib/monthly";
import { fightActivityLabel, WEEKDAYS } from "../lib/planner";

interface MonthTabProps {
  data: AppData;
  selectedDate: string;
  onJumpToDate: (date: string, tab: "food" | "gym") => void;
}

export function MonthTab({ data, selectedDate, onJumpToDate }: MonthTabProps) {
  const [initY, initM] = selectedDate.split("-").map(Number);
  const [viewYear, setViewYear] = useState(initY);
  const [viewMonth, setViewMonth] = useState(initM);
  const [pickedDate, setPickedDate] = useState<string>(selectedDate);

  const todayKey = toDateKey();
  const summary = useMemo(
    () => computeMonthlySummary(data, viewYear, viewMonth),
    [data, viewYear, viewMonth]
  );

  const pickedCell = useMemo(
    () => summary.days.find((d) => d.date === pickedDate) ?? summary.days[summary.days.length - 1],
    [summary.days, pickedDate]
  );

  function goMonth(delta: number) {
    const next = shiftMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
    const first = `${next.year}-${String(next.month).padStart(2, "0")}-01`;
    setPickedDate(todayKey.startsWith(`${next.year}-${String(next.month).padStart(2, "0")}`) ? todayKey : first);
  }

  return (
    <div className="space-y-4">
      {/* Header + Month Switcher */}
      <div className="flex items-center justify-between">
        <div>
          <div className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#5A6260]">
            Monthly Overview
          </div>
          <h1 className="font-display text-xl font-extrabold tracking-tight text-[#0E1111]">
            {summary.label}
          </h1>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[#E2E5E0] bg-white p-1">
          <button
            type="button"
            onClick={() => goMonth(-1)}
            aria-label="Previous month"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#0E1111] active:bg-[#F5F6F4]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => goMonth(1)}
            aria-label="Next month"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#0E1111] active:bg-[#F5F6F4]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Full-Month Calendar Grid (Matte-Black Instrument Panel) */}
      <section className="rounded-2xl bg-[#111414] p-3.5 text-white">
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd.key}
              className="pb-1 text-[10px] font-bold uppercase tracking-wider text-[#7D8582]"
            >
              {wd.short}
            </div>
          ))}

          {Array.from({ length: summary.leadingEmptyCells }).map((_, i) => (
            <div key={`empty-${i}`} />
          ))}

          {summary.days.map((cell) => {
            const isPicked = pickedCell?.date === cell.date;
            const isToday = cell.date === todayKey;
            const barColor =
              cell.nutritionStatus === "on_target"
                ? "bg-[#10B981]"
                : cell.nutritionStatus === "over"
                  ? "bg-[#EF4444]"
                  : cell.nutritionStatus === "under"
                    ? "bg-[#94A3B8]"
                    : "bg-transparent";

            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => setPickedDate(cell.date)}
                aria-label={`${cell.date}`}
                className={`flex flex-col items-center rounded-xl border px-0.5 py-1.5 transition-colors ${
                  isPicked
                    ? "border-[#E64815] bg-[#222828] text-white"
                    : "border-[#1D2222] bg-[#171B1B] text-[#C5CCC9] active:bg-[#222828]"
                }`}
              >
                <span
                  className={`font-mono-num text-xs font-bold ${
                    isToday ? "text-[#E64815]" : cell.isOffDay && cell.foodEntriesCount === 0 ? "text-[#68706D]" : "text-white"
                  }`}
                >
                  {cell.dayNum}
                </span>

                {/* Gym & Fight dots */}
                <div className="mt-1 flex h-1.5 items-center justify-center gap-0.5">
                  {cell.hasGym && <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />}
                  {cell.hasFight && <span className="h-1.5 w-1.5 rounded-full bg-[#E64815]" />}
                </div>

                {/* Nutrition target bar */}
                <div className={`mt-1 h-0.5 w-5 rounded-full ${barColor}`} />
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#242A2A] pt-2.5 text-[10px] text-[#9BA3A0]">
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" /> Gym
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E64815]" /> Fight/Cond.
          </span>
          <span className="flex items-center gap-1">
            <span className="h-0.5 w-3 rounded-full bg-[#10B981]" /> Kcal on target
          </span>
          <span className="flex items-center gap-1">
            <span className="h-0.5 w-3 rounded-full bg-[#EF4444]" /> Over
          </span>
        </div>

        {/* Selected Day Compact Summary */}
        {pickedCell && (
          <div className="mt-3 rounded-xl border border-[#242A2A] bg-[#181C1C] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-display text-sm font-bold text-white">
                {formatShortDate(pickedCell.date)}
                {pickedCell.isOffDay && (
                  <span className="ml-2 rounded bg-[#262C2C] px-1.5 py-0.5 font-mono-num text-[10px] font-medium text-[#9BA3A0]">
                    OFF DAY
                  </span>
                )}
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onJumpToDate(pickedCell.date, "food")}
                  className="rounded-md border border-[#2E3535] px-2 py-0.5 text-[10px] font-semibold text-[#C5CCC9]"
                >
                  Food
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToDate(pickedCell.date, "gym")}
                  className="rounded-md border border-[#2E3535] px-2 py-0.5 text-[10px] font-semibold text-[#C5CCC9]"
                >
                  Gym
                </button>
              </div>
            </div>

            <div className="mt-2 space-y-1 text-xs">
              <div className="font-mono-num text-[#C5CCC9]">
                {pickedCell.foodEntriesCount > 0 ? (
                  <>
                    <strong className="text-white">{pickedCell.consumed.kcal}</strong> /{" "}
                    {pickedCell.target.kcal} kcal · P {pickedCell.consumed.protein}g · C{" "}
                    {pickedCell.consumed.carbs}g · F {pickedCell.consumed.fat}g
                  </>
                ) : (
                  <span className="text-[#7D8582]">No food logged</span>
                )}
              </div>
              {pickedCell.gymExercises.length > 0 && (
                <div className="text-[#10B981]">
                  Gym: {pickedCell.gymExercises.join(" · ")}
                </div>
              )}
              {pickedCell.fightSessions.length > 0 && (
                <div className="text-[#F88B66]">
                  Fight:{" "}
                  {pickedCell.fightSessions
                    .map((f) => `${fightActivityLabel(f.activity)} ${f.durationMin}m`)
                    .join(" · ")}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Training Totals */}
      <section className="space-y-3 rounded-2xl border border-[#E2E5E0] bg-white p-4">
        <div className="flex items-center gap-2">
          <Dumbbell className="h-4 w-4 text-[#0E1111]" />
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#0E1111]">
            Training Totals
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-[#E2E5E0] bg-[#F9FAF8] p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
              Gym Sessions
            </div>
            <div className="mt-0.5 font-display text-2xl font-extrabold text-[#0E1111] tabular-nums">
              {summary.training.gymSessions}
            </div>
            <div className="font-mono-num text-[11px] text-[#5A6260]">
              {summary.training.totalSets} sets · {summary.training.totalVolumeKg.toLocaleString()} kg
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E5E0] bg-[#F9FAF8] p-3">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
              <Flame className="h-3 w-3 text-[#E64815]" />
              Fight &amp; Cond.
            </div>
            <div className="mt-0.5 font-display text-2xl font-extrabold text-[#0E1111] tabular-nums">
              {summary.training.fightSessions}
            </div>
            <div className="font-mono-num text-[11px] text-[#5A6260]">
              {summary.training.fightMinutes} min total
            </div>
          </div>
        </div>

        {summary.training.fightByActivity.length > 0 && (
          <div className="space-y-1.5 border-t border-[#E2E5E0] pt-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
              Fight &amp; Conditioning Breakdown
            </div>
            <div className="flex flex-wrap gap-1.5">
              {summary.training.fightByActivity.map((a) => (
                <span
                  key={a.id}
                  className="rounded-lg border border-[#E2E5E0] bg-[#F5F6F4] px-2.5 py-1 font-mono-num text-[11px] font-semibold text-[#0E1111]"
                >
                  {a.label}: {a.sessions}× ({a.minutes}m)
                </span>
              ))}
            </div>
          </div>
        )}

        {summary.training.newPRs.length > 0 && (
          <div className="space-y-1.5 border-t border-[#E2E5E0] pt-3">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
              <Trophy className="h-3 w-3 text-[#E64815]" />
              New PRs This Month ({summary.training.newPRs.length})
            </div>
            <div className="divide-y divide-[#E2E5E0] overflow-hidden rounded-xl border border-[#E2E5E0]">
              {summary.training.newPRs.slice(0, 5).map((pr) => (
                <div
                  key={pr.exercise}
                  className="flex items-center justify-between px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#0E1111]">{pr.exercise}</span>
                    <span className="ml-2 font-mono-num text-[11px] text-[#5A6260]">
                      {formatShortDate(pr.date)}
                    </span>
                  </div>
                  <div className="font-mono-num font-bold text-[#0E7C5B]">
                    {pr.weightKg}kg <span className="font-normal text-[#5A6260]">(1RM {pr.best1RM})</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Nutrition Totals */}
      <section className="space-y-3 rounded-2xl border border-[#E2E5E0] bg-white p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Utensils className="h-4 w-4 text-[#0E1111]" />
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#0E1111]">
              Nutrition Totals
            </h2>
          </div>
          <span className="font-mono-num text-xs font-semibold text-[#5A6260]">
            {summary.nutrition.daysLogged} days logged
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-[#E2E5E0] bg-[#F9FAF8] p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
              Avg Daily Kcal
            </div>
            <div className="mt-0.5 font-display text-2xl font-extrabold text-[#0E1111] tabular-nums">
              {summary.nutrition.avgKcal}
            </div>
            <div className="font-mono-num text-[11px] text-[#5A6260]">
              P {summary.nutrition.avgProtein} · C {summary.nutrition.avgCarbs} · F{" "}
              {summary.nutrition.avgFat}g
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E5E0] bg-[#F9FAF8] p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
              On Target (±10%)
            </div>
            <div className="mt-0.5 font-display text-2xl font-extrabold text-[#0E7C5B] tabular-nums">
              {summary.nutrition.onTargetPct}%
            </div>
            <div className="font-mono-num text-[11px] text-[#5A6260]">
              {summary.nutrition.onTargetDays} hit · {summary.nutrition.overDays} over ·{" "}
              {summary.nutrition.underDays} under
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
