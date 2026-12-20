import { planLabel, plannedTileStyle, resolvePlanForDate, templateIdsInPlan } from "../lib/datePlans";
import { useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Play,
  Trash2,
  X,
} from "lucide-react";
import type {
  DatePlan,
  FightSession,
  WeekdayKey,
  WeeklySchedule,
  WorkoutSession,
  WorkoutTemplate,
} from "../types";
import { formatShortDate, shiftDateKey, toDateKey } from "../lib/date";
import { getWeekDates, getWeekdayKey } from "../lib/planner";
import { getMuscleGroupForExercise } from "../lib/exercises";
import { MuscleIcon } from "./MuscleIcon";

interface WeeklyCalendarCardProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  templates: WorkoutTemplate[];
  schedule: WeeklySchedule;
  workouts: WorkoutSession[];
  fightSessions: FightSession[];
  completedPlanExercises: string[];
  onTogglePlanExercise: (exerciseName: string) => void;
  onAssignDay: (day: WeekdayKey, templateId: string | null) => void;
  onSwapDays: (dayA: WeekdayKey, dayB: WeekdayKey) => void;
  onStartTemplate: (template: WorkoutTemplate) => void;
  onQuickLogExercise: (exerciseName: string) => void;
  onOpenTemplates: () => void;
  onDeleteTemplate: (templateId: string) => void;
  datePlans?: Record<string, DatePlan[]>;
}

const TWO_LETTER_DAY: Record<WeekdayKey, string> = {
  mon: "Mo",
  tue: "Tu",
  wed: "We",
  thu: "Th",
  fri: "Fr",
  sat: "Sa",
  sun: "Su",
};

// Sogningar-inspired muted-bold calendar fills
const COLOR_GYM = "#88AB62";      // sage green (logged strength)
const COLOR_FIGHT = "#DE7E5D";    // warm terracotta (logged fight/cond)

function tileBackground(hasGym: boolean, hasFight: boolean): string | undefined {
  if (hasGym && hasFight) {
    return `linear-gradient(135deg, ${COLOR_GYM} 50%, ${COLOR_FIGHT} 50%)`;
  }
  if (hasGym) return COLOR_GYM;
  if (hasFight) return COLOR_FIGHT;
  return undefined;
}

export function WeeklyCalendarCard({
  selectedDate,
  onSelectDate,
  templates,
  schedule,
  workouts,
  fightSessions,
  completedPlanExercises,
  onTogglePlanExercise,
  onAssignDay,
  onSwapDays,
  onStartTemplate,
  onQuickLogExercise,
  onOpenTemplates,
  onDeleteTemplate,
  datePlans,
}: WeeklyCalendarCardProps) {
  const [swapSource, setSwapSource] = useState<WeekdayKey | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [panelHidden, setPanelHidden] = useState(false);

  const todayKey = toDateKey();
  const weekDays = getWeekDates(selectedDate);
  const selectedWd = getWeekdayKey(selectedDate);
  const selResolved = resolvePlanForDate(selectedDate, { weeklySchedule: schedule, datePlans });
  const selectedTemplateId = templateIdsInPlan(selResolved.plan)[0] ?? null;
  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId) ?? null;

  const templateMap = new Map(templates.map((t) => [t.id, t]));
  const strengthDates = new Set(
    workouts.filter((w) => w.exercises.length > 0).map((w) => w.date)
  );
  const fightCountByDate = new Map<string, number>();
  for (const f of fightSessions) {
    fightCountByDate.set(f.date, (fightCountByDate.get(f.date) ?? 0) + 1);
  }

  const weekRangeLabel = `${formatShortDate(weekDays[0].date)} – ${formatShortDate(weekDays[6].date)}`;

  const completedSet = new Set(completedPlanExercises.map((n) => n.toLowerCase()));
  const doneCount = selectedTemplate
    ? selectedTemplate.exercises.filter((e) => completedSet.has(e.name.toLowerCase())).length
    : 0;

  function handleDayTap(dayKey: WeekdayKey, date: string) {
    if (swapSource) {
      if (swapSource !== dayKey) {
        onSwapDays(swapSource, dayKey);
      }
      setSwapSource(null);
      onSelectDate(date);
      return;
    }
    setAssignOpen(false);
    if (date === selectedDate) {
      // Tap the selected day again to minimise / restore the day plan
      setPanelHidden((h) => !h);
      setPlanOpen(false);
      return;
    }
    setPlanOpen(false);
    setPanelHidden(false);
    onSelectDate(date);
  }

  return (
    <section className="w-full max-w-full rounded-2xl border border-[#E2E5E0] bg-white p-3.5 shadow-2xs">
      {/* Sogningar-style centered header with < > arrows */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onSelectDate(shiftDateKey(selectedDate, -7))}
          aria-label="Previous week"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#0E1111] active:bg-[#F5F6F4]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="min-w-0 text-center">
          <div className="truncate font-display text-base font-bold tracking-tight text-[#0E1111]">
            {weekRangeLabel}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectDate(shiftDateKey(selectedDate, 7))}
          aria-label="Next week"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#0E1111] active:bg-[#F5F6F4]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Active 2-tap swap banner */}
      {swapSource && (
        <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#E64815] bg-[#FFF1EC] px-3 py-2 text-xs font-medium text-[#9A2D0B]">
          <span className="min-w-0 truncate">
            Tap another day to swap with <strong className="uppercase">{swapSource}</strong>
          </span>
          <button
            type="button"
            onClick={() => setSwapSource(null)}
            aria-label="Cancel swap"
            className="ml-2 shrink-0 rounded p-0.5 text-[#E64815]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Sogningar-style 7-column Mo..Su day tiles */}
      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {weekDays.map((day) => (
          <div
            key={`hdr-${day.key}`}
            className="text-center text-[11px] font-medium text-[#5A6260]"
          >
            {TWO_LETTER_DAY[day.key]}
          </div>
        ))}

        {weekDays.map((day) => {
          const dayResolved = resolvePlanForDate(day.date, { weeklySchedule: schedule, datePlans });
          const dayPlan = dayResolved.plan;
          const firstTplId = templateIdsInPlan(dayPlan)[0];
          const tpl = firstTplId ? templateMap.get(firstTplId) ?? null : null;
          const dayLabel = planLabel(dayPlan, templates);
          const isSelected = day.date === selectedDate;
          const isToday = day.date === todayKey;
          const isSwapOrigin = swapSource === day.key;
          const hasGym = strengthDates.has(day.date);
          const fightCount = fightCountByDate.get(day.date) ?? 0;
          const hasFight = fightCount > 0;
          const bg = tileBackground(hasGym, hasFight);
          const planned =
            bg || (dayResolved.source !== "date" && day.date < todayKey) ? null : plannedTileStyle(dayPlan);
          const dotCount = Math.min(3, (hasGym ? 1 : 0) + fightCount);

          return (
            <button
              key={day.key}
              type="button"
              onClick={() => handleDayTap(day.key, day.date)}
              aria-label={`${day.label} ${day.dayNum} ${dayLabel}`}
              style={bg ? { background: bg } : planned ?? undefined}
              className={`relative flex aspect-square w-full flex-col justify-between rounded-xl border p-1.5 text-left transition-all ${
                bg
                  ? "border-transparent text-[#0E1111]"
                  : planned
                    ? "border-dashed text-[#0E1111]"
                    : "border-[#E2E5E0] bg-white text-[#0E1111]"
              } ${
                isSwapOrigin
                  ? "ring-2 ring-[#E64815] ring-offset-1"
                  : isSelected
                    ? "ring-2 ring-[#111414]"
                    : ""
              }`}
            >
              <div className="flex flex-col items-start">
                <span className="font-mono-num text-[12px] leading-none font-bold">
                  {day.dayNum}
                </span>
                {isToday && <span className="mt-1 block h-[2px] w-3 rounded-full bg-[#111414]" />}
              </div>

              <div className="flex items-center justify-end gap-0.5">
                {dotCount > 0 ? (
                  Array.from({ length: dotCount }).map((_, idx) => (
                    <span key={idx} className="h-1 w-1 rounded-full bg-[#111414]/75" />
                  ))
                ) : tpl ? (
                  <span className="h-1 w-1 rounded-full bg-[#111414]/45" />
                ) : null}
              </div>
            </button>
          );
        })}
      </div>

      {/* Compact Sogningar-style Legend + Workouts Button */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEFED] pt-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5A6260]">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[4px]" style={{ background: COLOR_GYM }} />
            Gym
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[4px]" style={{ background: COLOR_FIGHT }} />
            Fight
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[4px] border border-dashed border-[#88AB62] bg-[#88AB6233]" />
            Planned
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[4px] border border-[#D4D9D3] bg-white" />
            Off
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenTemplates}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E2E5E0] bg-[#F5F6F4] px-2.5 py-1 text-[11px] font-semibold text-[#0E1111] active:bg-[#EAEDE9]"
        >
          <FolderKanban className="h-3.5 w-3.5 text-[#E64815]" />
          Workouts ({templates.length})
        </button>
      </div>

      {/* Selected Day Accordion Plan Card */}
      {!panelHidden && (
      <div data-testid="day-plan" className="mt-3 overflow-hidden rounded-xl border border-[#E2E5E0] bg-[#F9FAF8]">
        <div className="flex items-center justify-between gap-2 px-3 py-2.5">
          {selectedTemplate ? (
            <button
              type="button"
              onClick={() => setPlanOpen((o) => !o)}
              aria-expanded={planOpen}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
                    {weekDays.find((d) => d.key === selectedWd)?.label} Plan
                  </span>
                  {selResolved.source === "date" && (
                    <span className="rounded-md bg-[#111414] px-1.5 py-px text-[10px] font-semibold text-white">
                      This date
                    </span>
                  )}
                  <span
                    className={`rounded-md px-1.5 py-px font-mono-num text-[10px] font-bold ${
                      doneCount === selectedTemplate.exercises.length && selectedTemplate.exercises.length > 0
                        ? "bg-[#E6F4EF] text-[#0E7C5B]"
                        : "bg-[#ECEFF2] text-[#2F3A45]"
                    }`}
                  >
                    {doneCount}/{selectedTemplate.exercises.length} done
                  </span>
                </div>
                <div className="truncate font-display text-base font-bold text-[#0E1111]">
                  {selectedTemplate.name}
                </div>
                {selResolved.plan.length > 1 && (
                  <div className="truncate text-[11px] font-medium text-[#5A6260]">
                    {planLabel(selResolved.plan, templates)}
                  </div>
                )}
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#5A6260] transition-transform ${
                  planOpen ? "rotate-180" : ""
                }`}
              />
            </button>
          ) : (
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
                {weekDays.find((d) => d.key === selectedWd)?.label} Plan
              </div>
              <div className="truncate font-display text-base font-bold text-[#5A6260]">
                {planLabel(selResolved.plan, templates)}
              </div>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setSwapSource(null);
                setAssignOpen((o) => !o);
              }}
              className="rounded-lg border border-[#D4D9D3] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0E1111] active:bg-[#F5F6F4]"
            >
              {assignOpen ? "Done" : "Assign"}
            </button>
            <button
              type="button"
              onClick={() => {
                setAssignOpen(false);
                setSwapSource(selectedWd);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D4D9D3] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#0E1111] active:bg-[#F5F6F4]"
            >
              <ArrowLeftRight className="h-3 w-3 text-[#E64815]" />
              Swap
            </button>
          </div>
        </div>

        {/* Expanded Accordion Checklist */}
        {selectedTemplate && planOpen && !assignOpen && (
          <div className="border-t border-[#E2E5E0] bg-white">
            <div className="divide-y divide-[#ECEFED]">
              {selectedTemplate.exercises.map((ex) => {
                const isDone = completedSet.has(ex.name.toLowerCase());
                const group = getMuscleGroupForExercise(ex.name);
                return (
                  <div key={ex.id} className="flex items-center gap-2.5 px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => onTogglePlanExercise(ex.name)}
                      aria-label={`Mark ${ex.name} ${isDone ? "not done" : "done"}`}
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        isDone
                          ? "border-[#0E7C5B] bg-[#0E7C5B] text-white"
                          : "border-[#C5CCC7] bg-white text-transparent"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </button>

                    <button
                      type="button"
                      onClick={() => onTogglePlanExercise(ex.name)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          isDone ? "bg-[#E6F4EF] text-[#0E7C5B]" : "bg-[#F5F6F4] text-[#2F3A45]"
                        }`}
                      >
                        <MuscleIcon group={group} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`truncate text-sm font-semibold ${
                            isDone ? "text-[#7D8582] line-through" : "text-[#0E1111]"
                          }`}
                        >
                          {ex.name}
                        </div>
                        {(ex.targetSets || ex.targetReps) && (
                          <div className="font-mono-num text-[11px] text-[#5A6260]">
                            {ex.targetSets ? `${ex.targetSets} sets` : ""}
                            {ex.targetSets && ex.targetReps ? " × " : ""}
                            {ex.targetReps ? `${ex.targetReps} reps` : ""}
                          </div>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onQuickLogExercise(ex.name)}
                      className="shrink-0 rounded-lg border border-[#E2E5E0] bg-[#F5F6F4] px-2 py-1 text-[11px] font-semibold text-[#0E1111] active:bg-[#111414] active:text-white"
                    >
                      Log
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-[#ECEFED] p-2.5">
              <button
                type="button"
                onClick={() => onStartTemplate(selectedTemplate)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E64815] px-3 py-2.5 text-xs font-semibold text-white active:bg-[#CC3E10]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Load All into Workout Log ({selectedTemplate.exercises.length} lifts)
              </button>
            </div>
          </div>
        )}

        {/* Compact Start button when collapsed so 1-tap start is still right there */}
        {selectedTemplate && !planOpen && !assignOpen && (
          <div className="border-t border-[#E2E5E0] px-3 py-2">
            <button
              type="button"
              onClick={() => onStartTemplate(selectedTemplate)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E64815] px-3 py-2 text-xs font-semibold text-white active:bg-[#CC3E10]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Start {selectedTemplate.name}
            </button>
          </div>
        )}

        {/* Inline Day Assignment Picker */}
        {assignOpen && (
          <div className="space-y-2 border-t border-[#E2E5E0] bg-white p-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onAssignDay(selectedWd, null);
                  setAssignOpen(false);
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  selectedTemplateId === null
                    ? "bg-[#111414] text-white"
                    : "border border-[#D4D9D3] bg-[#F5F6F4] text-[#0E1111]"
                }`}
              >
                Off Day
              </button>
            </div>
            {templates.length > 0 && (
              <ul className="divide-y divide-[#ECEFED] rounded-lg border border-[#E2E5E0]">
                {templates.map((tpl) => (
                  <li key={tpl.id} className="flex min-w-0 items-center gap-3 pl-1 pr-1">
                    <button
                      type="button"
                      onClick={() => {
                        onAssignDay(selectedWd, tpl.id);
                        setAssignOpen(false);
                      }}
                      className={`min-w-0 flex-1 truncate rounded-md px-2 py-2 text-left text-sm font-semibold ${
                        selectedTemplateId === tpl.id ? "text-[#E64815]" : "text-[#0E1111]"
                      }`}
                    >
                      {tpl.name}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${tpl.name}`}
                      onClick={() => {
                        if (window.confirm(`Delete "${tpl.name}"? Days using it become off days.`)) {
                          onDeleteTemplate(tpl.id);
                        }
                      }}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[#9A2D0B] active:bg-[#FFF1EC]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {templates.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  setAssignOpen(false);
                  onOpenTemplates();
                }}
                className="text-xs font-semibold text-[#E64815] underline"
              >
                Create your first saved workout →
              </button>
            )}
          </div>
        )}
      </div>
      )}
    </section>
  );
}
