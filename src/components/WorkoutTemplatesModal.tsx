import { useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import type { WorkoutTemplate, WorkoutTemplateExercise } from "../types";
import { makeId } from "../lib/date";
import { getMuscleGroupForExercise } from "../lib/exercises";
import { parseNum } from "../lib/macros";
import { ExercisePickerPanel } from "./ExercisePickerPanel";
import { MuscleIcon } from "./MuscleIcon";

interface WorkoutTemplatesModalProps {
  templates: WorkoutTemplate[];
  onClose: () => void;
  onSaveTemplate: (template: WorkoutTemplate) => void;
  onDeleteTemplate: (templateId: string) => void;
}

interface DraftExercise {
  id: string;
  name: string;
  setsText: string;
  repsText: string;
}

export function WorkoutTemplatesModal({
  templates,
  onClose,
  onSaveTemplate,
  onDeleteTemplate,
}: WorkoutTemplatesModalProps) {
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [name, setName] = useState("");
  const [exercises, setExercises] = useState<DraftExercise[]>([]);

  function startNew() {
    setEditingId("new");
    setName("");
    setExercises([]);
  }

  function startEdit(tpl: WorkoutTemplate) {
    setEditingId(tpl.id);
    setName(tpl.name);
    setExercises(
      tpl.exercises.map((e) => ({
        id: e.id,
        name: e.name,
        setsText: e.targetSets ? String(e.targetSets) : "3",
        repsText: e.targetReps ?? "8-10",
      }))
    );
  }

  function addDraftExercise(exName: string) {
    const clean = exName.trim();
    if (!clean) return;
    setExercises((prev) => [
      ...prev,
      { id: makeId("tex"), name: clean, setsText: "3", repsText: "8-10" },
    ]);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || exercises.length === 0) return;

    const cleanExercises: WorkoutTemplateExercise[] = exercises
      .filter((ex) => ex.name.trim().length > 0)
      .map((ex) => {
        const sets = Math.round(parseNum(ex.setsText) || 0);
        return {
          id: ex.id,
          name: ex.name.trim(),
          targetSets: sets > 0 ? sets : undefined,
          targetReps: ex.repsText.trim() || undefined,
        };
      });

    onSaveTemplate({
      id: editingId && editingId !== "new" ? editingId : makeId("tpl"),
      name: cleanName,
      exercises: cleanExercises,
      updatedAt: new Date().toISOString(),
    });
    setEditingId(null);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
      <div className="max-h-[92dvh] w-full max-w-[480px] overflow-x-hidden overflow-y-auto rounded-t-2xl bg-white p-4 pb-8 sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E5E0] pb-3">
          <h3 className="min-w-0 truncate font-display text-lg font-bold tracking-tight text-[#0E1111]">
            {editingId ? (editingId === "new" ? "New Saved Workout" : "Edit Workout") : "Saved Workouts"}
          </h3>
          <button
            type="button"
            onClick={editingId ? () => setEditingId(null) : onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E5E0] bg-white text-[#5A6260]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!editingId ? (
          <div className="mt-4 space-y-3">
            {templates.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4D9D3] bg-[#F9FAF8] px-4 py-8 text-center">
                <div className="text-sm font-semibold text-[#0E1111]">No saved workouts yet</div>
                <p className="mt-1 text-xs text-[#5A6260]">
                  Create workouts like "Legs / Abs / Cardio" or "Upper Push" and assign them to days on your weekly calendar.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E2E5E0] overflow-hidden rounded-xl border border-[#E2E5E0]">
                {templates.map((tpl) => (
                  <div key={tpl.id} className="flex items-center justify-between gap-2 px-3.5 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-[#0E1111]">{tpl.name}</div>
                      <div className="mt-0.5 truncate text-xs text-[#5A6260]">
                        {tpl.exercises
                          .map((e) =>
                            e.targetSets && e.targetReps
                              ? `${e.name} (${e.targetSets}×${e.targetReps})`
                              : e.name
                          )
                          .join(" · ")}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(tpl)}
                        aria-label={`Edit ${tpl.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6260] active:bg-[#F5F6F4]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${tpl.name}"? Days using it become off days.`)) onDeleteTemplate(tpl.id);
                        }}
                        aria-label={`Delete ${tpl.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6260] active:bg-[#FEF2F2] active:text-[#C81E1E]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={startNew}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E64815] px-4 py-3.5 text-sm font-semibold text-white active:bg-[#CC3E10]"
            >
              <Plus className="h-4 w-4" />
              New Workout Template
            </button>
          </div>
        ) : (
          <form noValidate onSubmit={handleSave} className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#5A6260]">
                Workout Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Legs / Abs / Cardio"
                className="w-full rounded-xl border border-[#D4D9D3] bg-white px-3.5 py-2.5 text-[16px] font-semibold text-[#0E1111] focus:border-[#E64815] focus:outline-none"
              />
            </div>

            {exercises.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#5A6260]">
                  Selected Exercises ({exercises.length})
                </div>
                {exercises.map((ex, idx) => (
                  <div
                    key={ex.id}
                    className="grid grid-cols-[minmax(0,1fr)_52px_66px_30px] items-center gap-1.5 rounded-xl border border-[#E2E5E0] bg-[#F9FAF8] p-2"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <MuscleIcon
                        group={getMuscleGroupForExercise(ex.name)}
                        className="h-3.5 w-3.5 shrink-0 text-[#5A6260]"
                      />
                      <span className="truncate text-xs font-semibold text-[#0E1111]">
                        {ex.name}
                      </span>
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={ex.setsText}
                      onChange={(e) =>
                        setExercises((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, setsText: e.target.value } : p))
                        )
                      }
                      aria-label="Target sets"
                      placeholder="Sets"
                      className="min-w-0 rounded-lg border border-[#D4D9D3] bg-white px-1.5 py-1 text-center font-mono-num text-[16px] font-semibold text-[#0E1111]"
                    />
                    <input
                      type="text"
                      value={ex.repsText}
                      onChange={(e) =>
                        setExercises((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, repsText: e.target.value } : p))
                        )
                      }
                      aria-label="Target reps"
                      placeholder="Reps"
                      className="min-w-0 rounded-lg border border-[#D4D9D3] bg-white px-1.5 py-1 text-center font-mono-num text-[16px] font-semibold text-[#0E1111]"
                    />
                    <button
                      type="button"
                      onClick={() => setExercises((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${ex.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#7D8582]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-[#5A6260]">
                Add Exercises
              </div>
              <ExercisePickerPanel onPick={addDraftExercise} />
            </div>

            <div className="sticky bottom-0 -mx-4 bg-white px-4 pt-2 pb-1">
              <button
                type="submit"
                disabled={!name.trim() || exercises.length === 0}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E64815] px-4 py-3.5 text-sm font-semibold text-white active:bg-[#CC3E10] disabled:opacity-40"
              >
                <Check className="h-4 w-4" />
                Save Workout
              </button>
              {editingId && editingId !== "new" && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete "${name || "this workout"}"? Days using it become off days.`)) {
                      onDeleteTemplate(editingId);
                      setEditingId(null);
                    }
                  }}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-[#E2E5E0] px-4 py-2.5 text-sm font-semibold text-[#9A2D0B] active:bg-[#FFF1EC]"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete Workout
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
