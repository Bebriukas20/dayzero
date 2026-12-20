import type { DatePlan } from "../types";
import { useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import type {
  FightSession,
  MuscleGroup,
  WeekdayKey,
  WeeklySchedule,
  WorkoutSession,
  WorkoutSet,
  WorkoutTemplate,
} from "../types";
import { getCardioInclineMeta, isCardioExercise } from "../lib/exercises";
import { formatDayHeading, formatShortDate, makeId, shiftDateKey, toDateKey } from "../lib/date";
import {
  estimate1RM,
  formatCardioSetSummary,
  getExerciseHistory,
  getExercisePRs,
  getLoggedExerciseNames,
  getPreviousExerciseSession,
  normalizeExerciseName,
} from "../lib/gym";
import { parseNum } from "../lib/macros";
import { WeeklyCalendarCard } from "./WeeklyCalendarCard";
import { WorkoutTemplatesModal } from "./WorkoutTemplatesModal";
import { FightLogView } from "./FightLogView";
import { ExercisePickerPanel } from "./ExercisePickerPanel";

interface GymTabProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  workouts: WorkoutSession[];
  templates: WorkoutTemplate[];
  weeklySchedule: WeeklySchedule;
  datePlans?: Record<string, DatePlan[]>;
  fightSessions: FightSession[];
  completedPlanExercises: string[];
  onTogglePlanExercise: (exerciseName: string) => void;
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
  datePlans,
  fightSessions,
  completedPlanExercises,
  onTogglePlanExercise,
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
  const [selectedProgressExercise, setSelectedProgressExercise] = useState<string>("");

  const todayKey = toDateKey();
  const currentSession = useMemo(
    () => workouts.find((w) => w.date === selectedDate) ?? null,
    [workouts, selectedDate]
  );

  const loggedNames = useMemo(() => getLoggedExerciseNames(workouts), [workouts]);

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
        const cardio = isCardioExercise(te.name, te.category);
        const prev = getPreviousExerciseSession(workouts, te.name, selectedDate, te.category);
        if (cardio) {
          const ref = prev?.sets[0];
          const firstInterval: WorkoutSet = {
            id: makeId("set"),
            weightKg: 0,
            reps: 0,
            durationMin: te.targetMinutes ?? ref?.durationMin,
            speedKmh: te.targetSpeedKmh ?? ref?.speedKmh,
            incline: te.targetIncline ?? ref?.incline,
            intensity: te.targetIntensity ?? ref?.intensity,
          };
          return {
            id: makeId("ex"),
            name: te.name,
            ...(te.category ? { category: te.category } : {}),
            sets: [firstInterval],
          };
        }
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

  function addExercise(name: string, category?: MuscleGroup) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const session = ensureSession();
    const cardio = isCardioExercise(trimmed, category);
    const prev = getPreviousExerciseSession(workouts, trimmed, selectedDate, category);
    const firstSet: WorkoutSet = cardio
      ? {
          id: makeId("set"),
          weightKg: 0,
          reps: 0,
          ...(prev?.sets[0]?.durationMin ? { durationMin: prev.sets[0].durationMin } : {}),
          ...(prev?.sets[0]?.speedKmh ? { speedKmh: prev.sets[0].speedKmh } : {}),
          ...(prev?.sets[0]?.incline ? { incline: prev.sets[0].incline } : {}),
          ...(prev?.sets[0]?.intensity ? { intensity: prev.sets[0].intensity } : {}),
        }
      : prev?.sets[0]
        ? { id: makeId("set"), weightKg: prev.sets[0].weightKg, reps: prev.sets[0].reps }
        : { id: makeId("set"), weightKg: 0, reps: 0 };

    const updated: WorkoutSession = {
      ...session,
      exercises: [
        ...session.exercises,
        {
          id: makeId("ex"),
          name: trimmed,
          ...(category ? { category } : {}),
          sets: [firstSet],
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    onUpsertWorkout(updated);
    setPickerOpen(false);
  }

  function addSet(exerciseId: string) {
    if (!currentSession) return;
    const updated: WorkoutSession = {
      ...currentSession,
      exercises: currentSession.exercises.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        const cardio = isCardioExercise(ex.name, ex.category);
        const lastSet = ex.sets[ex.sets.length - 1];
        const prev = getPreviousExerciseSession(workouts, ex.name, selectedDate, ex.category);
        const nextIdx = ex.sets.length;
        const prevRef = prev?.sets[nextIdx] ?? prev?.sets[prev.sets.length - 1];
        if (cardio) {
          const src = lastSet ?? prevRef;
          return {
            ...ex,
            sets: [
              ...ex.sets,
              {
                id: makeId("set"),
                weightKg: 0,
                reps: 0,
                ...(src?.durationMin ? { durationMin: src.durationMin } : {}),
                ...(src?.speedKmh ? { speedKmh: src.speedKmh } : {}),
                ...(src?.incline ? { incline: src.incline } : {}),
                ...(src?.intensity ? { intensity: src.intensity } : {}),
              },
            ],
          };
        }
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

  function updateCardioSet(
    exerciseId: string,
    setId: string,
    field: "durationMin" | "speedKmh" | "incline" | "intensity",
    raw: string
  ) {
    if (!currentSession) return;
    const parsed = parseNum(raw);
    const val =
      Number.isFinite(parsed) && parsed > 0
        ? field === "intensity"
          ? Math.min(10, Math.max(1, Math.round(parsed)))
          : parsed
        : undefined;
    const updated: WorkoutSession = {
      ...currentSession,
      exercises: currentSession.exercises.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => (s.id === setId ? { ...s, [field]: val } : s)),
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

  function toggleSetCompleted(exerciseId: string, setId: string) {
    if (!currentSession) return;
    const updated: WorkoutSession = {
      ...currentSession,
      exercises: currentSession.exercises.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) =>
            s.id === setId ? { ...s, completed: !s.completed } : s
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
      exercises: currentSession.exercises
        .map((ex) => {
          if (ex.id !== exerciseId) return ex;
          return { ...ex, sets: ex.sets.filter((s) => s.id !== setId) };
        })
        .filter((ex) => ex.sets.length > 0),
      updatedAt: new Date().toISOString(),
    };
    onUpsertWorkout(updated);
  }

  function deleteExercise(exerciseId: string) {
    if (!currentSession) return;
    onUpsertWorkout({
      ...currentSession,
      exercises: currentSession.exercises.filter((ex) => ex.id !== exerciseId),
      updatedAt: new Date().toISOString(),
    });
  }

  return (
    <div className="space-y-[11px]">
      {/* Compact Header + Segmented Date Stepper */}
      <header className="flex items-end justify-between gap-2 pb-1">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <img src="./icons/icon.svg" alt="" className="h-6 w-6 rounded-[6px]" />
            <span className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-[#555A58]">
              DAYZERO
            </span>
          </div>
          <h1 className="mt-1 truncate font-display text-[23px] leading-tight font-bold tracking-[-0.02em] text-[#111414]">
            {view === "progress" ? "PRs & Progression" : formatDayHeading(selectedDate, todayKey)}
          </h1>
        </div>

        {view !== "progress" && (
          <div className="flex shrink-0 items-center divide-x divide-[rgba(17,20,20,0.085)] overflow-hidden rounded-[10px] border border-[rgba(17,20,20,0.085)] bg-white">
            <button
              type="button"
              onClick={() => onChangeDate(shiftDateKey(selectedDate, -1))}
              aria-label="Previous day"
              className="flex h-8 w-8 items-center justify-center text-[#111414] active:bg-[#EFEDE7]"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.9} />
            </button>
            {selectedDate !== todayKey && (
              <button
                type="button"
                onClick={() => onChangeDate(todayKey)}
                className="h-8 px-2.5 text-[11px] font-semibold text-[#E85D26] active:bg-[#EFEDE7]"
              >
                Today
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeDate(shiftDateKey(selectedDate, 1))}
              aria-label="Next day"
              className="flex h-8 w-8 items-center justify-center text-[#111414] active:bg-[#EFEDE7]"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.9} />
            </button>
          </div>
        )}
      </header>

      {/* Weekly Mon–Sun Calendar + Collapsible Accordion Day Plan */}
      {view !== "progress" && (
        <WeeklyCalendarCard
          selectedDate={selectedDate}
          onSelectDate={onChangeDate}
          templates={templates}
          schedule={weeklySchedule}
          datePlans={datePlans}
          workouts={workouts}
          fightSessions={fightSessions}
          completedPlanExercises={completedPlanExercises}
          onTogglePlanExercise={onTogglePlanExercise}
          onAssignDay={onAssignDay}
          onSwapDays={onSwapDays}
          onStartTemplate={handleStartTemplate}
          onQuickLogExercise={(exName, category) => {
            addExercise(exName, category);
            setView("log");
          }}
          onOpenTemplates={() => setTemplatesOpen(true)}
          onDeleteTemplate={onDeleteTemplate}
        />
      )}

      {/* Segmented Control: Workout | Fight & Cond. | PRs */}
      <div className="grid grid-cols-3 rounded-[11px] bg-[#E9E6DF] p-[3px]">
        {(
          [
            { id: "log" as const, label: "Workout" },
            { id: "fight" as const, label: "Fight & Cond." },
            { id: "progress" as const, label: "PRs" },
          ] as const
        ).map((seg) => {
          const active = view === seg.id;
          return (
            <button
              key={seg.id}
              type="button"
              onClick={() => setView(seg.id)}
              className={`rounded-[8px] py-2 text-[12px] transition-all ${
                active
                  ? "bg-white font-semibold text-[#111414] shadow-[0_1px_2px_rgba(17,20,20,0.06)]"
                  : "font-medium text-[#555A58]"
              }`}
            >
              {seg.label}
            </button>
          );
        })}
      </div>

      {view === "log" ? (
        <>
          {/* Hevy-Grade Exercise Log Cards */}
          {!currentSession || currentSession.exercises.length === 0 ? (
            <div className="rounded-[16px] border border-dashed border-[rgba(17,20,20,0.14)] bg-white/70 px-4 py-7 text-center">
              <div className="text-sm font-semibold text-[#111414]">No lifts logged for this day</div>
              <p className="mt-1 text-xs text-[#8A8F8D]">
                Start your scheduled workout above or add an exercise below.
              </p>
            </div>
          ) : (
            <div className="space-y-[11px]">
              {currentSession.exercises.map((ex) => {
                const cardio = isCardioExercise(ex.name, ex.category);
                const prev = getPreviousExerciseSession(workouts, ex.name, selectedDate, ex.category);
                const firstIncompleteIdx = ex.sets.findIndex((s) => !s.completed);

                if (cardio) {
                  const inclMeta = getCardioInclineMeta(ex.name);
                  const prevSummary = prev
                    ? prev.sets
                        .map((s) => formatCardioSetSummary(s, ex.name))
                        .filter(Boolean)
                        .join(" · ")
                    : "";

                  return (
                    <section key={ex.id} data-testid="cardio-card" className="dz-card p-[14px]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate font-display text-[17px] leading-snug font-bold tracking-tight text-[#111414]">
                            {ex.name}
                          </h2>
                          <div className="mt-0.5 truncate font-mono-num text-[11px] text-[#8A8F8D]">
                            {prevSummary ? `Prev: ${prevSummary}` : "First logged session"}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="rounded-md bg-[rgba(111,158,184,0.16)] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[#3B6B85]">
                            Cardio
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteExercise(ex.id)}
                            aria-label={`Remove ${ex.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8A8F8D] active:bg-[#FEF2F2] active:text-[#C2410C]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* 5-Column Cardio Interval Grid */}
                      <div className="mt-3">
                        <div className="mb-1.5 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_54px_32px] items-center gap-1.5 px-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#8A8F8D]">
                          <span className="text-center">Min</span>
                          <span className="text-center">km/h</span>
                          <span className="truncate text-center">{inclMeta.short}</span>
                          <span className="text-center">RPE</span>
                          <span className="text-center">✓</span>
                        </div>

                        <div className="space-y-1.5">
                          {ex.sets.map((s, idx) => {
                            const isDone = Boolean(s.completed);
                            const isActiveRow = !isDone && idx === firstIncompleteIdx;

                            return (
                              <div
                                key={s.id}
                                data-testid="cardio-row"
                                data-completed={isDone ? "true" : "false"}
                                className={`grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_54px_32px] items-center gap-1.5 rounded-[10px] px-1.5 py-1.5 transition-colors ${
                                  isDone ? "bg-[rgba(136,171,98,0.11)]" : "bg-[#F5F3EE]"
                                }`}
                              >
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  defaultValue={s.durationMin || ""}
                                  placeholder="20"
                                  aria-label={`Interval ${idx + 1} time minutes`}
                                  onChange={(e) =>
                                    updateCardioSet(ex.id, s.id, "durationMin", e.target.value)
                                  }
                                  className={`w-full min-w-0 rounded-[8px] border bg-white px-1 py-1.5 text-center font-mono-num font-semibold text-[#111414] focus:border-[#111414] focus:outline-none ${
                                    isActiveRow
                                      ? "border-[#111414]"
                                      : "border-[rgba(17,20,20,0.10)]"
                                  }`}
                                />

                                <input
                                  type="text"
                                  inputMode="decimal"
                                  defaultValue={s.speedKmh || ""}
                                  placeholder="—"
                                  aria-label={`Interval ${idx + 1} speed km/h`}
                                  onChange={(e) =>
                                    updateCardioSet(ex.id, s.id, "speedKmh", e.target.value)
                                  }
                                  className={`w-full min-w-0 rounded-[8px] border bg-white px-1 py-1.5 text-center font-mono-num font-semibold text-[#111414] focus:border-[#111414] focus:outline-none ${
                                    isActiveRow
                                      ? "border-[#111414]"
                                      : "border-[rgba(17,20,20,0.10)]"
                                  }`}
                                />

                                <input
                                  type="text"
                                  inputMode="decimal"
                                  defaultValue={s.incline || ""}
                                  placeholder={inclMeta.placeholder}
                                  aria-label={`Interval ${idx + 1} ${inclMeta.label}`}
                                  onChange={(e) =>
                                    updateCardioSet(ex.id, s.id, "incline", e.target.value)
                                  }
                                  className={`w-full min-w-0 rounded-[8px] border bg-white px-1 py-1.5 text-center font-mono-num font-semibold text-[#111414] focus:border-[#111414] focus:outline-none ${
                                    isActiveRow
                                      ? "border-[#111414]"
                                      : "border-[rgba(17,20,20,0.10)]"
                                  }`}
                                />

                                <select
                                  value={s.intensity ? String(s.intensity) : ""}
                                  onChange={(e) =>
                                    updateCardioSet(ex.id, s.id, "intensity", e.target.value)
                                  }
                                  aria-label={`Interval ${idx + 1} intensity RPE`}
                                  className={`w-full min-w-0 rounded-[8px] border bg-white px-0.5 py-1.5 text-center font-mono-num font-semibold text-[#111414] focus:border-[#111414] focus:outline-none ${
                                    isActiveRow
                                      ? "border-[#111414]"
                                      : "border-[rgba(17,20,20,0.10)]"
                                  }`}
                                >
                                  <option value="">—</option>
                                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                    <option key={n} value={String(n)}>
                                      {n}
                                    </option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  onClick={() => toggleSetCompleted(ex.id, s.id)}
                                  aria-label={`Toggle interval ${idx + 1} completed`}
                                  aria-pressed={isDone}
                                  className={`flex h-8 w-8 items-center justify-center rounded-[8px] transition-colors ${
                                    isDone
                                      ? "bg-[#88AB62] text-white"
                                      : "border border-[rgba(17,20,20,0.14)] bg-white text-[#8A8F8D] active:bg-[#EFEDE7]"
                                  }`}
                                >
                                  <Check className="h-4 w-4" strokeWidth={2.6} />
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => addSet(ex.id)}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-[rgba(17,20,20,0.12)] bg-[#F5F3EE] py-2.5 text-[12px] font-semibold text-[#111414] active:bg-[#EFEDE7]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Interval
                          </button>
                          {ex.sets.length > 1 && (
                            <button
                              type="button"
                              onClick={() => deleteSet(ex.id, ex.sets[ex.sets.length - 1].id)}
                              aria-label="Remove last interval"
                              className="flex h-[38px] items-center justify-center rounded-[10px] border border-[rgba(17,20,20,0.12)] bg-white px-3 text-[11px] font-semibold text-[#8A8F8D] active:text-[#C2410C]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </section>
                  );
                }

                const best1RM = ex.sets.reduce(
                  (best, s) => Math.max(best, estimate1RM(s.weightKg, s.reps)),
                  0
                );

                return (
                  <section key={ex.id} className="dz-card p-[14px]">
                    {/* Exercise Title + 1RM Pill + Remove */}
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProgressExercise(ex.name);
                          setView("progress");
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <h2 className="truncate font-display text-[17px] leading-snug font-bold tracking-tight text-[#111414]">
                          {ex.name}
                        </h2>
                        <div className="mt-0.5 truncate font-mono-num text-[11px] text-[#8A8F8D]">
                          {prev
                            ? `Prev: ${prev.sets.map((s) => `${s.weightKg} × ${s.reps}`).join(" · ")}`
                            : "First logged session"}
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {best1RM > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProgressExercise(ex.name);
                              setView("progress");
                            }}
                            className="rounded-md bg-[rgba(232,93,38,0.10)] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[#C2410C]"
                          >
                            1RM {best1RM} kg
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteExercise(ex.id)}
                          aria-label={`Remove ${ex.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8A8F8D] active:bg-[#FEF2F2] active:text-[#C2410C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* 5-Column Hevy-Grade Tabular Set Grid */}
                    <div className="mt-3">
                      <div className="mb-1.5 grid grid-cols-[28px_minmax(0,1fr)_64px_56px_32px] items-center gap-1.5 px-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A8F8D]">
                        <span className="text-center">Set</span>
                        <span>Previous</span>
                        <span className="text-center">Kg</span>
                        <span className="text-center">Reps</span>
                        <span className="text-center">✓</span>
                      </div>

                      <div className="space-y-1.5">
                        {ex.sets.map((s, idx) => {
                          const isDone = Boolean(s.completed);
                          const isActiveRow = !isDone && idx === firstIncompleteIdx;
                          const prevSet = prev?.sets[idx];

                          return (
                            <div
                              key={s.id}
                              data-testid="set-row"
                              data-completed={isDone ? "true" : "false"}
                              className={`grid grid-cols-[28px_minmax(0,1fr)_64px_56px_32px] items-center gap-1.5 rounded-[10px] px-1.5 py-1.5 transition-colors ${
                                isDone ? "bg-[rgba(136,171,98,0.11)]" : "bg-[#F5F3EE]"
                              }`}
                            >
                              <span className="text-center font-mono-num text-[12px] font-bold text-[#111414]">
                                {idx + 1}
                              </span>

                              <span className="truncate font-mono-num text-[12px] text-[#8A8F8D]">
                                {prevSet ? `${prevSet.weightKg} × ${prevSet.reps}` : "—"}
                              </span>

                              <input
                                type="text"
                                inputMode="decimal"
                                defaultValue={s.weightKg || ""}
                                placeholder="0"
                                aria-label={`Set ${idx + 1} weight kg`}
                                onChange={(e) => updateSet(ex.id, s.id, "weightKg", e.target.value)}
                                className={`w-full rounded-[8px] border bg-white px-1 py-1.5 text-center font-mono-num font-semibold text-[#111414] focus:border-[#111414] focus:outline-none ${
                                  isActiveRow
                                    ? "border-[#111414]"
                                    : "border-[rgba(17,20,20,0.10)]"
                                }`}
                              />

                              <input
                                type="text"
                                inputMode="decimal"
                                defaultValue={s.reps || ""}
                                placeholder="0"
                                aria-label={`Set ${idx + 1} reps`}
                                onChange={(e) => updateSet(ex.id, s.id, "reps", e.target.value)}
                                className={`w-full rounded-[8px] border bg-white px-1 py-1.5 text-center font-mono-num font-semibold text-[#111414] focus:border-[#111414] focus:outline-none ${
                                  isActiveRow
                                    ? "border-[#111414]"
                                    : "border-[rgba(17,20,20,0.10)]"
                                }`}
                              />

                              <button
                                type="button"
                                onClick={() => toggleSetCompleted(ex.id, s.id)}
                                aria-label={`Toggle set ${idx + 1} completed`}
                                aria-pressed={isDone}
                                className={`flex h-8 w-8 items-center justify-center rounded-[8px] transition-colors ${
                                  isDone
                                    ? "bg-[#88AB62] text-white"
                                    : "border border-[rgba(17,20,20,0.14)] bg-white text-[#8A8F8D] active:bg-[#EFEDE7]"
                                }`}
                              >
                                <Check className="h-4 w-4" strokeWidth={2.6} />
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => addSet(ex.id)}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-[rgba(17,20,20,0.12)] bg-[#F5F3EE] py-2.5 text-[12px] font-semibold text-[#111414] active:bg-[#EFEDE7]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Set
                        </button>
                        {ex.sets.length > 1 && (
                          <button
                            type="button"
                            onClick={() => deleteSet(ex.id, ex.sets[ex.sets.length - 1].id)}
                            aria-label="Remove last set"
                            className="flex h-[38px] items-center justify-center rounded-[10px] border border-[rgba(17,20,20,0.12)] bg-white px-3 text-[11px] font-semibold text-[#8A8F8D] active:text-[#C2410C]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {/* Add Exercise CTA */}
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-[13px] bg-[#E85D26] px-4 py-3 text-sm font-semibold text-white active:bg-[#D14F1C]"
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
        <div className="space-y-[11px]">
          {loggedNames.length === 0 ? (
            <div className="rounded-[16px] border border-dashed border-[rgba(17,20,20,0.14)] bg-white px-4 py-10 text-center">
              <div className="text-sm font-semibold text-[#111414]">No workout history yet</div>
              <p className="mt-1 text-xs text-[#8A8F8D]">
                Log your first exercise in Workout to see PRs and progression charts.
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
                    className={`shrink-0 rounded-[10px] px-3 py-2 text-xs font-semibold transition-colors ${
                      activeProgressExercise === name
                        ? "bg-[#111414] text-white"
                        : "border border-[rgba(17,20,20,0.085)] bg-white text-[#555A58]"
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="dz-card p-3">
                  <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A8F8D]">
                    <Trophy className="h-3 w-3 text-[#E85D26]" />
                    Max Wt
                  </div>
                  <div className="mt-1 font-display text-[22px] font-bold text-[#111414] tabular-nums">
                    {progressPRs.heaviestWeight}
                    <span className="ml-0.5 font-mono-num text-xs font-medium text-[#8A8F8D]">kg</span>
                  </div>
                </div>
                <div className="dz-card p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A8F8D]">
                    Est. 1RM
                  </div>
                  <div className="mt-1 font-display text-[22px] font-bold text-[#46612B] tabular-nums">
                    {progressPRs.best1RM}
                    <span className="ml-0.5 font-mono-num text-xs font-medium text-[#8A8F8D]">kg</span>
                  </div>
                </div>
                <div className="dz-card p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A8F8D]">
                    Best Vol
                  </div>
                  <div className="mt-1 font-display text-[22px] font-bold text-[#111414] tabular-nums">
                    {progressPRs.bestSetVolume}
                    <span className="ml-0.5 font-mono-num text-xs font-medium text-[#8A8F8D]">kg</span>
                  </div>
                </div>
              </div>

              <ProgressionChart exerciseName={activeProgressExercise} points={progressHistory} />

              <div className="space-y-2">
                <h2 className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A8F8D]">
                  Session History · {progressHistory.length}
                </h2>
                <div className="dz-card divide-y divide-[rgba(17,20,20,0.085)] overflow-hidden">
                  {[...progressHistory].reverse().map((pt) => (
                    <div key={pt.date} className="px-3.5 py-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-[#111414]">
                          {formatShortDate(pt.date)}
                        </span>
                        <span className="font-mono-num text-xs font-semibold text-[#46612B]">
                          1RM {pt.best1RM} kg
                        </span>
                      </div>
                      <div className="mt-1 font-mono-num text-xs text-[#8A8F8D]">
                        {pt.sets.map((s) => `${s.weightKg}kg × ${s.reps}`).join(" · ")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Add Exercise Modal */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
          <div className="max-h-[90dvh] w-full max-w-[480px] overflow-x-hidden overflow-y-auto rounded-t-2xl bg-white p-4 pb-8 sm:rounded-2xl">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-[rgba(17,20,20,0.085)] pb-3">
              <h3 className="min-w-0 truncate font-display text-lg font-bold text-[#111414]">
                Add Exercise
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[rgba(17,20,20,0.12)] text-[#555A58]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ExercisePickerPanel
              recentNames={loggedNames}
              onPick={(name, category) => addExercise(name, category)}
              autoFocus
            />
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
    <div className="dz-card p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <div className="font-display text-sm font-bold text-[#111414]">
          {exerciseName} Progression
        </div>
        <div className="flex items-center gap-3 text-[10px] font-semibold">
          <span className="flex items-center gap-1 text-[#46612B]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#88AB62]" />
            Est. 1RM
          </span>
          <span className="flex items-center gap-1 text-[#E85D26]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#E85D26]" />
            Top Weight
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full overflow-visible">
        {ticks.map((t) => {
          const y = yAt(t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#ECEAE3" strokeWidth="1" />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-[#8A8F8D] font-mono text-[9px]"
              >
                {t}
              </text>
            </g>
          );
        })}

        {points.length > 1 && (
          <>
            <path d={rmLine} fill="none" stroke="#88AB62" strokeWidth="2.2" strokeLinecap="round" />
            <path d={maxLine} fill="none" stroke="#E85D26" strokeWidth="2.2" strokeLinecap="round" />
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
              <circle cx={x} cy={yAt(p.best1RM)} r="3.5" fill="#88AB62" />
              <circle cx={x} cy={yAt(p.maxWeight)} r="3.5" fill="#E85D26" />
              {showLabel && (
                <text
                  x={x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-[#8A8F8D] font-mono text-[9px]"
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
