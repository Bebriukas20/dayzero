import { useState } from "react";
import { ArrowLeftRight, Calendar, FolderKanban, Play, X } from "lucide-react";
import type {
  FightSession,
  WeekdayKey,
  WeeklySchedule,
  WorkoutSession,
  WorkoutTemplate,
} from "../types";
import { formatShortDate, toDateKey } from "../lib/date";
import { getWeekDates, getWeekdayKey } from "../lib/planner";

interface WeeklyCalendarCardProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  templates: WorkoutTemplate[];
  schedule: WeeklySchedule;
  workouts: WorkoutSession[];
  fightSessions: FightSession[];
  onAssignDay: (day: WeekdayKey, templateId: string | null) => void;
  onSwapDays: (dayA: WeekdayKey, dayB: WeekdayKey) => void;
  onStartTemplate: (template: WorkoutTemplate) => void;
  onOpenTemplates: () => void;
}

function shortTemplateLabel(name: string): string {
  const clean = name.trim();
  if (clean.length <= 7) return clean;
  const firstWord = clean.split(/[\s/]+/)[0];
  if (firstWord.length >= 3 && firstWord.length <= 7) return firstWord;
  return clean.slice(0, 6) + "…";
}

export function WeeklyCalendarCard({
  selectedDate,
  onSelectDate,
  templates,
  schedule,
  workouts,
  fightSessions,
  onAssignDay,
  onSwapDays,
  onStartTemplate,
  onOpenTemplates,
}: WeeklyCalendarCardProps) {
  const [swapSource, setSwapSource] = useState<WeekdayKey | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);

  const todayKey = toDateKey();
  const weekDays = getWeekDates(selectedDate);
  const selectedWd = getWeekdayKey(selectedDate);
  const selectedTemplateId = schedule[selectedWd];
  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId) ?? null;

  const templateMap = new Map(templates.map((t) => [t.id, t]));
  const strengthDates = new Set(
    workouts.filter((w) => w.exercises.length > 0).map((w) => w.date)
  );
  const fightDates = new Set(fightSessions.map((f) => f.date));

  const weekRangeLabel = `${formatShortDate(weekDays[0].date)} – ${formatShortDate(weekDays[6].date)}`;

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
    onSelectDate(date);
  }

  return (
    <section className="rounded-2xl bg-[#111414] p-3.5 text-white">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-[#E64815]" />
          <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-[#9BA3A0]">
            Week · {weekRangeLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenTemplates}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B3131] bg-[#1C2020] px-2.5 py-1 text-[11px] font-semibold text-white active:bg-[#2A3030]"
        >
          <FolderKanban className="h-3.5 w-3.5 text-[#E64815]" />
          Workouts ({templates.length})
        </button>
      </div>

      {/* Active 2-tap swap banner */}
      {swapSource && (
        <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#E64815] bg-[#2A1812] px-3 py-2 text-xs text-white">
          <span>
            Tap another day to swap with{" "}
            <strong className="uppercase">{swapSource}</strong>
          </span>
          <button
            type="button"
            onClick={() => setSwapSource(null)}
            aria-label="Cancel swap"
            className="ml-2 rounded p-0.5 text-[#F8B4A0]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Mon–Sun 7-Column Calendar Strip */}
      <div className="mt-3 grid grid-cols-7 gap-1">
        {weekDays.map((day) => {
          const tplId = schedule[day.key];
          const tpl = tplId ? templateMap.get(tplId) : null;
          const isSelected = day.date === selectedDate;
          const isToday = day.date === todayKey;
          const isSwapOrigin = swapSource === day.key;
          const hasStrength = strengthDates.has(day.date);
          const hasFight = fightDates.has(day.date);

          return (
            <button
              key={day.key}
              type="button"
              onClick={() => handleDayTap(day.key, day.date)}
              aria-label={`${day.label} ${day.dayNum} ${tpl ? tpl.name : "Off Day"}`}
              className={`flex flex-col items-center rounded-xl border px-0.5 py-2 text-center transition-colors ${
                isSwapOrigin
                  ? "border-[#E64815] bg-[#E64815]/20 text-white"
                  : isSelected
                    ? "border-[#E64815] bg-[#1E2323] text-white"
                    : "border-[#222727] bg-[#171B1B] text-[#C5CCC9] active:bg-[#222727]"
              }`}
            >
              <span
                className={`text-[9px] font-bold uppercase tracking-wider ${
                  isToday ? "text-[#E64815]" : "text-[#7D8582]"
                }`}
              >
                {day.short}
              </span>
              <span className="mt-0.5 font-display text-sm leading-none font-extrabold tabular-nums">
                {day.dayNum}
              </span>
              <span
                className={`mt-1.5 max-w-full truncate px-0.5 text-[9px] font-semibold leading-tight ${
                  tpl ? "text-white" : "text-[#6B7370]"
                }`}
              >
                {tpl ? shortTemplateLabel(tpl.name) : "OFF"}
              </span>
              <div className="mt-1 flex h-1.5 items-center justify-center gap-0.5">
                {hasStrength && <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />}
                {hasFight && <span className="h-1.5 w-1.5 rounded-full bg-[#E64815]" />}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Day Action Bar */}
      <div className="mt-3 rounded-xl border border-[#242A2A] bg-[#181C1C] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9BA3A0]">
              {weekDays.find((d) => d.key === selectedWd)?.label} Plan
            </div>
            <div className="truncate font-display text-base font-bold text-white">
              {selectedTemplate ? selectedTemplate.name : "Off Day"}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSwapSource(null);
                setAssignOpen((o) => !o);
              }}
              className="rounded-lg border border-[#2E3535] bg-[#222828] px-2.5 py-1.5 text-[11px] font-semibold text-white active:bg-[#2F3636]"
            >
              {assignOpen ? "Done" : "Assign"}
            </button>
            <button
              type="button"
              onClick={() => {
                setAssignOpen(false);
                setSwapSource(selectedWd);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#2E3535] bg-[#222828] px-2.5 py-1.5 text-[11px] font-semibold text-white active:bg-[#2F3636]"
            >
              <ArrowLeftRight className="h-3 w-3 text-[#E64815]" />
              Swap
            </button>
          </div>
        </div>

        {/* 1-tap Start Workout button when a template is assigned */}
        {selectedTemplate && !assignOpen && (
          <button
            type="button"
            onClick={() => onStartTemplate(selectedTemplate)}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#E64815] px-3 py-2.5 text-xs font-semibold text-white active:bg-[#CC3E10]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Start {selectedTemplate.name} ({selectedTemplate.exercises.length} lifts)
          </button>
        )}

        {/* Inline Day Assignment Picker */}
        {assignOpen && (
          <div className="mt-2.5 space-y-1.5 border-t border-[#242A2A] pt-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onAssignDay(selectedWd, null);
                  setAssignOpen(false);
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  selectedTemplateId === null
                    ? "bg-[#E64815] text-white"
                    : "border border-[#2E3535] bg-[#222828] text-[#C5CCC9]"
                }`}
              >
                Off Day
              </button>
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    onAssignDay(selectedWd, tpl.id);
                    setAssignOpen(false);
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    selectedTemplateId === tpl.id
                      ? "bg-[#E64815] text-white"
                      : "border border-[#2E3535] bg-[#222828] text-white"
                  }`}
                >
                  {tpl.name}
                </button>
              ))}
            </div>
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

      {/* Legend */}
      <div className="mt-2 flex items-center gap-3 px-0.5 text-[10px] text-[#7D8582]">
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" /> Gym logged
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[#E64815]" /> Fight / Cond. logged
        </span>
      </div>
    </section>
  );
}
