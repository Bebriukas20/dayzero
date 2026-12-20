import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  History,
  Plus,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from "lucide-react";
import type {
  FightSession,
  WeekdayKey,
  WeeklySchedule,
  WorkoutSession,
  WorkoutTemplate,
} from "../types";
import { formatDayHeading, formatShortDate, makeId, shiftDateKey, toDateKey } from "../lib/date";
import {
  COMMON_EXERCISES,
  estimate1RM,
  getExerciseHistory,
  getExercisePRs,
  getLoggedExerciseNames,
  getPreviousExerciseSession,
  normalizeExerciseName,
} from "../lib/gym";
import { parseNum } from "../lib/macros";
import { WeeklyCalendarCard } from "./WeeklyCalendarCard";
import { WorkoutTemplatesModal } from "./WorkoutTemplatesModal";
import { RestTimerBar } from "./RestTimerBar";
import { FightLogView } from "./FightLogView";

interface GymTabProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  workouts: WorkoutSession[];
  templates: WorkoutTemplate[];
  weeklySchedule: WeeklySchedule;
  fightSessions: FightSession[];
  onUpsertWorkout: (session: WorkoutSession) => void;
  onSaveTemplate: (template: WorkoutTemplate) => void;
  onDeleteTemplate: (templateId: string) => void;
  onAssignDay: (day: WeekdayKey, templateId: string | null) => void;
  onSwapDays: (dayA: WeekdayKey, dayB: WeekdayKey) => void;
  onAddFightSession: (session: FightSession) => void;
  onDeleteFightSession: (id: string) => void;
}

export function GymTab({
  selectedDate,
  onChangeDate,
  workouts,
  templates,
  weeklySchedule,
  fightSessions,
  onUpsertWorkout,
  onSaveTemplate,
  onDeleteTemplate,
  onAssignDay,
  onSwapDays,
  onAddFightSession,
  onDeleteFightSession,
}: GymTabProps) {
  const [view, setView] = useState<"log" | "fight" | "progress">("log");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [customExercise, setCustomExercise] = useState("");
  const [selectedProgressExercise, setSelectedProgressExercise] = useState<string>("");

  const todayKey = toDateKey();
  const currentSession = useMemo(
    () => workouts.find((w) => w.date === selectedDate) ?? null,
    [workouts, selectedDate]
  );

  const loggedNames = useMemo(() => getLoggedExerciseNames(workouts), [workouts]);

  const pickerSuggestions = useMemo(() => {
    const q = customExercise.trim().toLowerCase();
    const seen = new Set<string>();
    const combined: string[] = [];
    for (const name of [...loggedNames, ...COMMON_EXERCISES]) {
      const k = normalizeExerciseName(name);
      if (!seen.has(k)) {
        seen.add(k);
        combined.push(name);
      }
    }
    if (!q) return combined;
    return combined.filter((n) => n.toLowerCase().includes(q));
  }, [loggedNames, customExercise]);

  const activeProgressExercise =
    selectedProgressExercise && loggedNames.includes(selectedProgressExercise)
      ? selectedProgressExercise
      : loggedNames[0] || "";

  const progressHistory = useMemo(
    () => (activeProgressExercise ? getExerciseHistory(workouts, activeProgressExercise) : []),
    [workouts, activeProgressExercise]
  );

  const progressPRs = useMemo(() => getExercisePRs(progressHistory), [progressHistory]);

  function ensureSession(): WorkoutSession {
    if (currentSession) return currentSession;
    return {
      id: makeId("wk"),
      date: selectedDate,
      exercises: [],
      updatedAt: new Date().toISOString(),
    };
  }

  function handleStartTemplate(template: WorkoutTemplate) {
    const session = ensureSession();
    const existingKeys = new Set(session.exercises.map((e) => normalizeExerciseName(e.name)));
    const added = template.exercises
      .filter((te) => !existingKeys.has(normalizeExerciseName(te.name)))
      .map((te) => {
        const prev = getPreviousExerciseSession(workouts, te.name, selectedDate);
        const setCount = Math.max(1, Math.min(8, te.targetSets ?? (prev?.sets.length || 3)));
        const sets = Array.from({ length: setCount }).map((_, idx) => {
          const ref = prev?.sets[idx] ?? prev?.sets[prev.sets.length - 1];
          return {
            id: makeId("set"),
            weightKg: ref?.weightKg ?? 0,
            reps: ref?.reps ?? (parseNum(te.targetReps?.split("-")[0] ?? "") || 0),
          };
        });
        return {
          id: makeId("ex"),
          name: te.name,
          sets,
        };
      });

    if (added.length > 0) {
      onUpsertWorkout({
        ...session,
        exercises: [...session.exercises, ...added],
        updatedAt: new Date().toISOString(),
      });
    }
    setView("log");
  }

  function addExercise(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const session = ensureSession();
    const prev = getPreviousExerciseSession(workouts, trimmed, selectedDate);
    const firstSet = prev?.sets[0]
      ? { id: makeId("set"), weightKg: prev.sets[0].weightKg, reps: prev.sets[0].reps }
      : { id: makeId("set"), weightKg: 0, reps: 0 };

    const updated: WorkoutSession = {
      ...session,
      exercises: [
        ...session.exercises,
        {
          id: makeId("ex"),
          name: trimmed,
          sets: [firstSet],
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    onUpsertWorkout(updated);
    setCustomExercise("");
    setPickerOpen(false);
  }

  function addSet(exerciseId: string) {
    if (!currentSession) return;
    const updated: WorkoutSession = {
      ...currentSession,
      exercises: currentSession.exercises.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        const lastSet = ex.sets[ex.sets.length - 1];
        const prev = getPreviousExerciseSession(workouts, ex.name, selectedDate);
        const nextIdx = ex.sets.length;
        const prevRef = prev?.sets[nextIdx] ?? prev?.sets[prev.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: makeId("set"),
              weightKg: lastSet ? lastSet.weightKg : prevRef?.weightKg ?? 0,
              reps: lastSet ? lastSet.reps : prevRef?.reps ?? 0,
            },
          ],
        };
      }),
      updatedAt: new Date().toISOString(),
    };
    onUpsertWorkout(updated);
  }

  function updateSet(exerciseId: string, setId: string, field: "weightKg" | "reps", raw: string) {
    if (!currentSession) return;
    const val = Math.max(0, parseNum(raw) || 0);
    const updated: WorkoutSession = {
      ...currentSession,
      exercises: currentSession.exercises.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) =>
            s.id === setId ? { ...s, [field]: field === "reps" ? Math.round(val) : val } : s
          ),
        };
      }),
      updatedAt: new Date().toISOString(),
    };
    onUpsertWorkout(updated);
  }

  function deleteSet(exerciseId: string, setId: string) {
    if (!currentSession) return;
    const updated: WorkoutSession = {
      ...currentSession,
      exercises: currentSession.exercises.map((ex) =>
        ex.id === exerciseId ? { ...ex, sets: ex.sets.filter((s) => s.id !== setId) } : ex
      ),
      updatedAt: new Date().toISOString(),
    };
    onUpsertWorkout(updated);
  }

  function deleteExercise(exerciseId: string) {
    if (!currentSession) return;
    const updated: WorkoutSession = {
      ...currentSession,
      exercises: currentSession.exercises.filter((ex) => ex.id !== exerciseId),
      updatedAt: new Date().toISOString(),
    };
    onUpsertWorkout(updated);
  }

  const totalSetsToday = useMemo(
    () =>
      currentSession
        ? currentSession.exercises.reduce(
            (acc, ex) => acc + ex.sets.filter((s) => s.weightKg > 0 && s.reps > 0).length,
            0
          )
        : 0,
    [currentSession]
  );

  const totalVolumeToday = useMemo(
    () =>
      currentSession
        ? Math.round(
            currentSession.exercises.reduce(
              (acc, ex) =>
                acc +
                ex.sets.reduce(
                  (sAcc, s) => sAcc + (s.weightKg > 0 && s.reps > 0 ? s.weightKg * s.reps : 0),
                  0
                ),
              0
            )
          )
        : 0,
    [currentSession]
  );

  return (
    <div className="space-y-4">
      {/* Header + Date Switcher */}
      <div className="flex items-center justify-between">
        <div>
          <div className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#5A6260]">
            Gym &amp; Fight Log
          </div>
          <h1 className="font-display text-xl font-extrabold tracking-tight text-[#0E1111]">
            {view === "progress" ? "PRs & Progression" : formatDayHeading(selectedDate, todayKey)}
          </h1>
        </div>

        {view !== "progress" && (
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
                className="rounded-lg px-2 py-1 text-xs font-semibold text-[#E64815]"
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
        )}
      </div>

      {/* Weekly Mon–Sun Calendar Planner (always right at top on Workout & Fight views) */}
      {view !== "progress" && (
        <WeeklyCalendarCard
          selectedDate={selectedDate}
          onSelectDate={onChangeDate}
          templates={templates}
          schedule={weeklySchedule}
          workouts={workouts}
          fightSessions={fightSessions}
          onAssignDay={onAssignDay}
          onSwapDays={onSwapDays}
          onStartTemplate={handleStartTemplate}
          onOpenTemplates={() => setTemplatesOpen(true)}
        />
      )}

      {/* 3-Way Mode Switch */}
      <div className="grid grid-cols-3 rounded-xl border border-[#E2E5E0] bg-white p-1">
        <button
          type="button"
          onClick={() => setView("log")}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
            view === "log" ? "bg-[#111414] text-white" : "text-[#5A6260]"
          }`}
        >
          <Dumbbell className="h-3.5 w-3.5" />
          Workout
        </button>
        <button
          type="button"
          onClick={() => setView("fight")}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
            view === "fight" ? "bg-[#111414] text-white" : "text-[#5A6260]"
          }`}
        >
          <Flame className="h-3.5 w-3.5" />
          Fight &amp; Cond.
        </button>
        <button
          type="button"
          onClick={() => setView("progress")}
          className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
            view === "progress" ? "bg-[#111414] text-white" : "text-[#5A6260]"
          }`}
        >
          <TrendingUp className="h-3.5 w-3.5" />
          PRs
        </button>
      </div>

      {view === "log" ? (
        <>
          {/* Compact Built-In Rest Timer */}
          <RestTimerBar />

          {/* Session Summary Strip */}
          {currentSession && currentSession.exercises.length > 0 && (
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#E2E5E0] bg-white p-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
                  Exercises
                </div>
                <div className="font-display text-xl font-extrabold text-[#0E1111] tabular-nums">
                  {currentSession.exercises.length}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
                  Working Sets
                </div>
                <div className="font-display text-xl font-extrabold text-[#0E1111] tabular-nums">
                  {totalSetsToday}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
                  Volume
                </div>
                <div className="font-display text-xl font-extrabold text-[#0E1111] tabular-nums">
                  {totalVolumeToday.toLocaleString()}
                  <span className="ml-0.5 font-mono-num text-[11px] font-normal text-[#5A6260]">
                    kg
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Exercise Cards */}
          {!currentSession || currentSession.exercises.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D4D9D3] bg-white/70 px-4 py-7 text-center">
              <div className="text-sm font-semibold text-[#0E1111]">No lifts logged for this day</div>
              <p className="mt-1 text-xs text-[#5A6260]">
                Start your scheduled workout above or add an exercise below.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {currentSession.exercises.map((ex) => {
                const prev = getPreviousExerciseSession(workouts, ex.name, selectedDate);
                return (
                  <div
                    key={ex.id}
                    className="overflow-hidden rounded-2xl border border-[#E2E5E0] bg-white"
                  >
                    <div className="flex items-center justify-between border-b border-[#E2E5E0] px-3.5 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProgressExercise(ex.name);
                          setView("progress");
                        }}
                        className="flex items-center gap-2 text-left"
                      >
                        <span className="font-display text-base font-bold tracking-tight text-[#0E1111]">
                          {ex.name}
                        </span>
                        <TrendingUp className="h-3.5 w-3.5 text-[#E64815]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteExercise(ex.id)}
                        aria-label={`Remove ${ex.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6260] active:bg-[#FEF2F2] active:text-[#C81E1E]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Previous Session Reference */}
                    <div className="flex items-start gap-2 border-b border-[#E2E5E0] bg-[#F5F6F4] px-3.5 py-2 text-xs">
                      <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5A6260]" />
                      {prev ? (
                        <div className="font-mono-num text-[11px] leading-relaxed text-[#0E1111]">
                          <span className="font-semibold text-[#5A6260]">
                            Last ({formatShortDate(prev.date)}):{" "}
                          </span>
                          {prev.sets.map((s) => `${s.weightKg}kg×${s.reps}`).join(" · ")}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#5A6260]">
                          First logged session for this lift
                        </span>
                      )}
                    </div>

                    {/* Sets Table */}
                    <div className="p-3">
                      <div className="mb-1.5 grid grid-cols-[28px_1fr_1fr_54px_32px] items-center gap-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
                        <span>Set</span>
                        <span>Weight (kg)</span>
                        <span>Reps</span>
                        <span className="text-right">1RM</span>
                        <span />
                      </div>

                      <div className="space-y-1.5">
                        {ex.sets.map((s, idx) => {
                          const e1rm = estimate1RM(s.weightKg, s.reps);
                          return (
                            <div
                              key={s.id}
                              className="grid grid-cols-[28px_1fr_1fr_54px_32px] items-center gap-2"
                            >
                              <span className="text-center font-mono-num text-xs font-semibold text-[#5A6260]">
                                {idx + 1}
                              </span>
                              <input
                                type="text"
                                inputMode="decimal"
                                defaultValue={s.weightKg || ""}
                                placeholder="0"
                                onChange={(e) => updateSet(ex.id, s.id, "weightKg", e.target.value)}
                                className="w-full rounded-lg border border-[#D4D9D3] bg-[#F9FAF8] px-2.5 py-2 font-mono-num text-sm font-semibold text-[#0E1111] focus:border-[#E64815] focus:bg-white focus:outline-none"
                              />
                              <input
                                type="text"
                                inputMode="decimal"
                                defaultValue={s.reps || ""}
                                placeholder="0"
                                onChange={(e) => updateSet(ex.id, s.id, "reps", e.target.value)}
                                className="w-full rounded-lg border border-[#D4D9D3] bg-[#F9FAF8] px-2.5 py-2 font-mono-num text-sm font-semibold text-[#0E1111] focus:border-[#E64815] focus:bg-white focus:outline-none"
                              />
                              <span className="text-right font-mono-num text-[11px] font-medium text-[#5A6260]">
                                {e1rm > 0 ? `${e1rm}` : "—"}
                              </span>
                              <button
                                type="button"
                                onClick={() => deleteSet(ex.id, s.id)}
                                aria-label="Delete set"
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7D8582] active:text-[#C81E1E]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => addSet(ex.id)}
                        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D4D9D3] bg-[#F5F6F4] py-2 text-xs font-semibold text-[#0E1111] active:bg-[#EAEDE9]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Set
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add Exercise CTA */}
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E64815] px-4 py-3.5 text-sm font-semibold text-white active:bg-[#CC3E10]"
          >
            <Plus className="h-4 w-4" />
            Add Exercise
          </button>
        </>
      ) : view === "fight" ? (
        <FightLogView
          selectedDate={selectedDate}
          fightSessions={fightSessions}
          onAddFightSession={onAddFightSession}
          onDeleteFightSession={onDeleteFightSession}
        />
      ) : (
        /* Progress & PRs View */
        <div className="space-y-4">
          {loggedNames.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D4D9D3] bg-white px-4 py-10 text-center">
              <div className="text-sm font-semibold text-[#0E1111]">No workout history yet</div>
              <p className="mt-1 text-xs text-[#5A6260]">
                Log your first exercise in Workout Log to see PRs and progression charts.
              </p>
            </div>
          ) : (
            <>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {loggedNames.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setSelectedProgressExercise(name)}
                    className={`shrink-0 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                      activeProgressExercise === name
                        ? "bg-[#111414] text-white"
                        : "border border-[#E2E5E0] bg-white text-[#5A6260]"
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl border border-[#E2E5E0] bg-white p-3">
                  <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
                    <Trophy className="h-3 w-3 text-[#E64815]" />
                    Heaviest
                  </div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-[#0E1111] tabular-nums">
                    {progressPRs.heaviestWeight}
                    <span className="ml-0.5 font-mono-num text-xs font-medium text-[#5A6260]">kg</span>
                  </div>
                </div>
                <div className="rounded-2xl border border-[#E2E5E0] bg-white p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
                    Est. 1RM
                  </div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-[#0E7C5B] tabular-nums">
                    {progressPRs.best1RM}
                    <span className="ml-0.5 font-mono-num text-xs font-medium text-[#5A6260]">kg</span>
                  </div>
                </div>
                <div className="rounded-2xl border border-[#E2E5E0] bg-white p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5A6260]">
                    Best Set Vol
                  </div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-[#0E1111] tabular-nums">
                    {progressPRs.bestSetVolume}
                    <span className="ml-0.5 font-mono-num text-xs font-medium text-[#5A6260]">kg</span>
                  </div>
                </div>
              </div>

              <ProgressionChart exerciseName={activeProgressExercise} points={progressHistory} />

              <div className="space-y-2">
                <h2 className="font-display text-xs font-bold uppercase tracking-wider text-[#5A6260]">
                  Session History ({progressHistory.length})
                </h2>
                <div className="divide-y divide-[#E2E5E0] overflow-hidden rounded-2xl border border-[#E2E5E0] bg-white">
                  {[...progressHistory].reverse().map((pt) => (
                    <div key={pt.date} className="px-3.5 py-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-[#0E1111]">
                          {formatShortDate(pt.date)}
                        </span>
                        <span className="font-mono-num text-xs font-semibold text-[#0E7C5B]">
                          Est. 1RM {pt.best1RM} kg
                        </span>
                      </div>
                      <div className="mt-1 font-mono-num text-xs text-[#5A6260]">
                        {pt.sets.map((s) => `${s.weightKg}kg × ${s.reps}`).join("  ·  ")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Add Exercise Bottom Sheet */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
          <div className="max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-t-2xl bg-white p-4 pb-8 sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E5E0] pb-3">
              <h3 className="font-display text-lg font-bold text-[#0E1111]">Add Exercise</h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E5E0] text-[#5A6260]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addExercise(customExercise);
              }}
              className="mt-3 flex gap-2"
            >
              <input
                type="text"
                value={customExercise}
                onChange={(e) => setCustomExercise(e.target.value)}
                placeholder="Type any lift (e.g. Bench Press)"
                autoFocus
                className="flex-1 rounded-xl border border-[#D4D9D3] bg-white px-3.5 py-2.5 text-sm text-[#0E1111] focus:border-[#E64815] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!customExercise.trim()}
                className="rounded-xl bg-[#E64815] px-4 text-sm font-semibold text-white disabled:opacity-40"
              >
                Add
              </button>
            </form>

            <div className="mt-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#5A6260]">
                Quick Pick
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pickerSuggestions.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => addExercise(name)}
                    className="rounded-xl border border-[#E2E5E0] bg-[#F5F6F4] px-3 py-2 text-xs font-semibold text-[#0E1111] active:bg-[#111414] active:text-white"
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Saved Workouts / Templates Modal */}
      {templatesOpen && (
        <WorkoutTemplatesModal
          templates={templates}
          onClose={() => setTemplatesOpen(false)}
          onSaveTemplate={onSaveTemplate}
          onDeleteTemplate={onDeleteTemplate}
        />
      )}
    </div>
  );
}

interface ProgressionChartProps {
  exerciseName: string;
  points: ReturnType<typeof getExerciseHistory>;
}

function ProgressionChart({ exerciseName, points }: ProgressionChartProps) {
  if (points.length === 0) return null;

  const width = 340;
  const height = 165;
  const padL = 36;
  const padR = 14;
  const padT = 18;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const allVals = points.flatMap((p) => [p.maxWeight, p.best1RM]);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const minVal = Math.max(0, Math.floor((rawMin - 5) / 5) * 5);
  const maxVal = Math.max(minVal + 10, Math.ceil((rawMax + 5) / 5) * 5);

  const xAt = (idx: number) =>
    points.length === 1 ? padL + innerW / 2 : padL + (idx / (points.length - 1)) * innerW;
  const yAt = (v: number) => padT + innerH - ((v - minVal) / (maxVal - minVal)) * innerH;

  const maxLine = points.map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i)},${yAt(p.maxWeight)}`).join(" ");
  const rmLine = points.map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i)},${yAt(p.best1RM)}`).join(" ");

  const ticks = [minVal, Math.round((minVal + maxVal) / 2), maxVal];

  return (
    <div className="rounded-2xl border border-[#E2E5E0] bg-white p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <div className="font-display text-sm font-bold text-[#0E1111]">
          {exerciseName} Progression
        </div>
        <div className="flex items-center gap-3 text-[10px] font-semibold">
          <span className="flex items-center gap-1 text-[#0E7C5B]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#0E7C5B]" />
            Est. 1RM
          </span>
          <span className="flex items-center gap-1 text-[#E64815]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#E64815]" />
            Top Weight
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full overflow-visible">
        {ticks.map((t) => {
          const y = yAt(t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#ECEFED" strokeWidth="1" />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-[#7D8582] font-mono text-[9px]"
              >
                {t}
              </text>
            </g>
          );
        })}

        {points.length > 1 && (
          <>
            <path d={rmLine} fill="none" stroke="#0E7C5B" strokeWidth="2.2" strokeLinecap="round" />
            <path d={maxLine} fill="none" stroke="#E64815" strokeWidth="2.2" strokeLinecap="round" />
          </>
        )}

        {points.map((p, i) => {
          const x = xAt(i);
          const showLabel =
            points.length <= 5 ||
            i === 0 ||
            i === points.length - 1 ||
            i === Math.floor(points.length / 2);
          return (
            <g key={p.date}>
              <circle cx={x} cy={yAt(p.best1RM)} r="3.5" fill="#0E7C5B" />
              <circle cx={x} cy={yAt(p.maxWeight)} r="3.5" fill="#E64815" />
              {showLabel && (
                <text
                  x={x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-[#7D8582] font-mono text-[9px]"
                >
                  {formatShortDate(p.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
