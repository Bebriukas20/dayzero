import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Dumbbell, Flame, Trophy, Utensils } from "lucide-react";
import type { AppData, DatePlan, FightActivityType } from "../types";
import { planLabel, plannedTileStyle, samePlan, togglePlanItem } from "../lib/datePlans";
import { formatShortDate, toDateKey } from "../lib/date";
import { computeMonthlySummary, shiftMonth } from "../lib/monthly";
import { fightActivityLabel } from "../lib/planner";

interface MonthTabProps {
  data: AppData;
  selectedDate: string;
  onJumpToDate: (date: string, tab: "food" | "gym") => void;
  onSetDatePlan: (date: string, plan: DatePlan[] | null) => void;
}

const WEEKDAY_TWO = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const COLOR_GYM = "#88AB62";
const COLOR_FIGHT = "#DE7E5D";

function cellFill(hasGym: boolean, hasFight: boolean): string | undefined {
  if (hasGym && hasFight) return `linear-gradient(135deg, ${COLOR_GYM} 50%, ${COLOR_FIGHT} 50%)`;
  if (hasGym) return COLOR_GYM;
  if (hasFight) return COLOR_FIGHT;
  return undefined;
}

const FIGHT_PICKS: Array<{ id: FightActivityType; label: string }> = [
  { id: "sparring", label: "Sparring" },
  { id: "bag_work", label: "Bag Work" },
  { id: "grappling", label: "Grappling" },
  { id: "conditioning", label: "Conditioning" },
];

function pillClass(active: boolean): string {
  return (
    "rounded-lg px-2.5 py-1.5 text-xs font-semibold " +
    (active ? "bg-[#111414] text-white" : "border border-[#D4D9D3] bg-white text-[#0E1111] active:bg-[#F5F6F4]")
  );
}

export function MonthTab({ data, selectedDate, onJumpToDate, onSetDatePlan }: MonthTabProps) {
  function toggle(date: string, current: DatePlan[], item: DatePlan) {
    const active = current.some((p) => samePlan(p, item));
    if (item.kind === "off" && active) return onSetDatePlan(date, null);
    const next = togglePlanItem(current, item);
    onSetDatePlan(date, next.length > 0 ? next : [{ kind: "off" }]);
  }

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

  const totalSlots = summary.leadingEmptyCells + summary.days.length;
  const trailingEmptyCells = (7 - (totalSlots % 7)) % 7;

  function goMonth(delta: number) {
    const next = shiftMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
    const ym = `${next.year}-${String(next.month).padStart(2, "0")}`;
    setPickedDate(todayKey.startsWith(ym) ? todayKey : `${ym}-01`);
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#5A6260]">
          Monthly Overview
        </div>
        <h1 className="font-display text-xl font-extrabold tracking-tight text-[#0E1111]">
          {summary.label}
        </h1>
      </div>

      {/* Sogningar.no-style White Calendar Card */}
      <section className="w-full max-w-full rounded-2xl border border-[#E2E5E0] bg-white p-4 shadow-2xs">
        {/* Centered Month Switcher */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => goMonth(-1)}
            aria-label="Previous month"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#0E1111] active:bg-[#F5F6F4]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="font-display text-lg font-bold tracking-tight text-[#0E1111]">
            {summary.label}
          </div>
          <button
            type="button"
            onClick={() => goMonth(1)}
            aria-label="Next month"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#0E1111] active:bg-[#F5F6F4]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* 7-column Mo..Su Grid */}
        <div className="mt-3.5 grid grid-cols-7 gap-1.5">
          {WEEKDAY_TWO.map((wd) => (
            <div key={wd} className="pb-1 text-center text-[11px] font-medium text-[#5A6260]">
              {wd}
            </div>
          ))}

          {Array.from({ length: summary.leadingEmptyCells }).map((_, i) => (
            <div
              key={`lead-${i}`}
              className="aspect-square rounded-xl border border-dashed border-[#E5E8E3]"
            />
          ))}

          {summary.days.map((cell) => {
            const isPicked = pickedCell?.date === cell.date;
            const isToday = cell.date === todayKey;
            const bg = cellFill(cell.hasGym, cell.hasFight);
            const dotCount = Math.min(
              3,
              (cell.hasGym ? 1 : 0) + cell.fightSessions.length
            );
            const kcalDot =
              cell.nutritionStatus === "on_target"
                ? "bg-[#0E7C5B]"
                : cell.nutritionStatus === "over"
                  ? "bg-[#C81E1E]"
                  : cell.nutritionStatus === "under"
                    ? "bg-[#64748B]"
                    : null;

            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => setPickedDate(cell.date)}
                aria-label={cell.date + " " + planLabel(cell.plan, data.workoutTemplates)}
                style={bg ? { background: bg } : (cell.planSource === "date" || cell.date >= todayKey ? plannedTileStyle(cell.plan) : null) ?? undefined}
                className={`relative flex aspect-square w-full flex-col justify-between rounded-xl border p-1.5 text-left transition-all ${
                  bg
                    ? "border-transparent text-[#0E1111]"
                    : (cell.planSource === "date" || cell.date >= todayKey ? plannedTileStyle(cell.plan) : null)
                      ? "border-dashed text-[#0E1111]"
                      : "border-[#E2E5E0] bg-white text-[#0E1111]"
                } ${isPicked ? "ring-2 ring-[#111414]" : ""}`}
              >
                <div className="flex flex-col items-start">
                  <span className="font-mono-num text-[11px] leading-none font-bold">
                    {cell.dayNum}
                  </span>
                  {isToday && <span className="mt-1 block h-[2px] w-3 rounded-full bg-[#111414]" />}
                </div>

                <div className="flex items-center justify-between gap-0.5">
                  {kcalDot ? (
                    <span className={`h-1.5 w-1.5 rounded-full ${kcalDot}`} />
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: dotCount }).map((_, idx) => (
                      <span key={idx} className="h-1 w-1 rounded-full bg-[#111414]/75" />
                    ))}
                  </div>
                </div>
              </button>
            );
          })}

          {Array.from({ length: trailingEmptyCells }).map((_, i) => (
            <div
              key={`trail-${i}`}
              className="aspect-square rounded-xl border border-dashed border-[#E5E8E3]"
            />
          ))}
        </div>

        {/* Sogningar-style 2-column Legend */}
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[#ECEFED] pt-3 text-xs text-[#2F3A45]">
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: COLOR_GYM }} />
            Gym workout
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: COLOR_FIGHT }} />
            Fight / Cond.
          </span>
          <span className="flex items-center gap-2">
            <span
              className="h-3 w-3 shrink-0 rounded-[4px]"
              style={{ background: `linear-gradient(135deg, ${COLOR_GYM} 50%, ${COLOR_FIGHT} 50%)` }}
            />
            Gym + Fight
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-[4px] border border-[#D4D9D3] bg-white" />
            Off / Quiet day
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-[4px] border border-dashed border-[#88AB62] bg-[#88AB6233]" />
            Planned (not done)
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-[4px] border border-dashed border-[#6F9EB8] bg-[#6F9EB833]" />
            Planned cardio
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#0E7C5B]" />
            Kcal on target
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#C81E1E]" />
            Kcal over target
          </span>
        </div>
      </section>

      {/* Selected Day Compact Summary Card */}
      {pickedCell && (
        <section className="rounded-2xl border border-[#E2E5E0] bg-white p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-bold text-[#0E1111]">
                {formatShortDate(pickedCell.date)}
              </span>
              {pickedCell.isOffDay && (
                <span className="rounded-md bg-[#F5F6F4] px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-[#5A6260]">
                  OFF DAY
                </span>
              )}
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => onJumpToDate(pickedCell.date, "food")}
                className="rounded-lg border border-[#E2E5E0] bg-[#F5F6F4] px-2.5 py-1 text-xs font-semibold text-[#0E1111]"
              >
                Food
              </button>
              <button
                type="button"
                onClick={() => onJumpToDate(pickedCell.date, "gym")}
                className="rounded-lg border border-[#E2E5E0] bg-[#F5F6F4] px-2.5 py-1 text-xs font-semibold text-[#0E1111]"
              >
                Gym
              </button>
            </div>
          </div>

          <div className="mt-2 space-y-1 text-xs">
            <div className="font-mono-num text-[#2F3A45]">
              {pickedCell.foodEntriesCount > 0 ? (
                <>
                  <strong className="text-[#0E1111]">{pickedCell.consumed.kcal}</strong> /{" "}
                  {pickedCell.target.kcal} kcal · P {pickedCell.consumed.protein}g · C{" "}
                  {pickedCell.consumed.carbs}g · F {pickedCell.consumed.fat}g
                </>
              ) : (
                <span className="text-[#7D8582]">No food logged</span>
              )}
            </div>
            {pickedCell.gymExercises.length > 0 && (
              <div className="font-medium text-[#0E7C5B]">
                Gym: {pickedCell.gymExercises.join(" · ")}
              </div>
            )}
            {pickedCell.fightSessions.length > 0 && (
              <div className="font-medium text-[#C23B0E]">
                Fight:{" "}
                {pickedCell.fightSessions
                  .map((f) => `${fightActivityLabel(f.activity)} ${f.durationMin}m`)
                  .join(" · ")}
              </div>
            )}
          </div>

          {/* Plan This Day */}
          <div className="mt-3 space-y-2.5 border-t border-[#ECEFED] pt-3" data-testid="plan-day">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
                Plan this day
              </span>
              <span className="min-w-0 text-right text-xs font-semibold text-[#0E1111]" data-testid="plan-summary">
                {planLabel(pickedCell.plan, data.workoutTemplates)}
                {pickedCell.planSource === "weekly" ? " · weekly" : ""}
              </span>
            </div>

            {data.workoutTemplates.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {data.workoutTemplates.map((tpl) => {
                  const plan: DatePlan = { kind: "template", templateId: tpl.id };
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => toggle(pickedCell.date, pickedCell.plan, plan)}
                      aria-pressed={pickedCell.plan.some((p) => samePlan(p, plan))}
                      className={pillClass(pickedCell.plan.some((p) => samePlan(p, plan)))}
                    >
                      {tpl.name}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { plan: { kind: "gym" } as DatePlan, label: "Gym" },
                  { plan: { kind: "cardio" } as DatePlan, label: "Cardio" },
                  { plan: { kind: "off" } as DatePlan, label: "Off Day" },
                ]
              ).map((o) => (
                <button
                  key={o.label}
                  type="button"
                  onClick={() => toggle(pickedCell.date, pickedCell.plan, o.plan)}
                  aria-pressed={pickedCell.plan.some((p) => samePlan(p, o.plan))}
                  className={pillClass(pickedCell.plan.some((p) => samePlan(p, o.plan)))}
                >
                  {o.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#C23B0E]">Fight</span>
              {FIGHT_PICKS.map((f) => {
                const plan: DatePlan = { kind: "fight", activity: f.id };
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => toggle(pickedCell.date, pickedCell.plan, plan)}
                    aria-pressed={pickedCell.plan.some((p) => samePlan(p, plan))}
                      className={pillClass(pickedCell.plan.some((p) => samePlan(p, plan)))}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            {pickedCell.planSource === "date" && (
              <button
                type="button"
                onClick={() => onSetDatePlan(pickedCell.date, null)}
                className="text-xs font-semibold text-[#5A6260] underline underline-offset-2"
              >
                Clear · use weekly default
              </button>
            )}
          </div>
        </section>
      )}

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
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-semibold text-[#0E1111]">{pr.exercise}</span>
                    <span className="ml-2 font-mono-num text-[11px] text-[#5A6260]">
                      {formatShortDate(pr.date)}
                    </span>
                  </div>
                  <div className="shrink-0 font-mono-num font-bold text-[#0E7C5B]">
                    {pr.weightKg}kg{" "}
                    <span className="font-normal text-[#5A6260]">(1RM {pr.best1RM})</span>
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
