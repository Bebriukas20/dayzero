import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import {
  EXERCISE_LIBRARY,
  getMuscleGroupForExercise,
  getMuscleGroupLabel,
  MUSCLE_GROUPS,
  type MuscleGroup,
} from "../lib/exercises";
import { normalizeExerciseName } from "../lib/gym";
import { MuscleIcon } from "./MuscleIcon";

interface ExercisePickerPanelProps {
  recentNames?: string[];
  onPick: (exerciseName: string, category?: MuscleGroup) => void;
  autoFocus?: boolean;
  submitLabel?: string;
}

export function ExercisePickerPanel({
  recentNames = [],
  onPick,
  autoFocus = false,
  submitLabel = "Add",
}: ExercisePickerPanelProps) {
  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState<MuscleGroup | "all">("all");

  const combined = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ name: string; group: MuscleGroup; isRecent?: boolean }> = [];

    for (const r of recentNames) {
      const k = normalizeExerciseName(r);
      if (k && !seen.has(k)) {
        seen.add(k);
        list.push({ name: r, group: getMuscleGroupForExercise(r), isRecent: true });
      }
    }
    for (const item of EXERCISE_LIBRARY) {
      const k = normalizeExerciseName(item.name);
      if (!seen.has(k)) {
        seen.add(k);
        list.push(item);
      }
    }
    return list;
  }, [recentNames]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return combined.filter((item) => {
      if (activeGroup !== "all" && item.group !== activeGroup) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.group.includes(q)) return false;
      return true;
    });
  }, [combined, activeGroup, query]);

  function handleCustomAdd(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const clean = query.trim();
    if (!clean) return;
    onPick(clean, activeGroup === "cardio" ? "cardio" : undefined);
    setQuery("");
  }

  return (
    <div className="w-full max-w-full space-y-3 overflow-x-hidden">
      {/* Search / Custom input + Add button (strict min-w-0 so Add never clips at 375px) */}
      <div className="flex w-full min-w-0 items-center gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleCustomAdd();
            }
          }}
          placeholder="Search or type any exercise..."
          autoFocus={autoFocus}
          className="min-w-0 flex-1 rounded-xl border border-[#D4D9D3] bg-white px-3 py-2.5 text-[16px] text-[#0E1111] focus:border-[#E64815] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => handleCustomAdd()}
          disabled={!query.trim()}
          className="shrink-0 rounded-xl bg-[#E64815] px-4 py-2.5 text-sm font-semibold text-white active:bg-[#CC3E10] disabled:opacity-40"
        >
          {submitLabel}
        </button>
      </div>

      {/* Muscle Group Filter Pills (flex-wrap, zero horizontal page overflow) */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setActiveGroup("all")}
          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            activeGroup === "all"
              ? "bg-[#111414] text-white"
              : "border border-[#E2E5E0] bg-[#F5F6F4] text-[#5A6260]"
          }`}
        >
          All ({combined.length})
        </button>
        {MUSCLE_GROUPS.map((g) => {
          const active = activeGroup === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGroup(g.id)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-[#111414] text-white"
                  : "border border-[#E2E5E0] bg-[#F5F6F4] text-[#0E1111]"
              }`}
            >
              <MuscleIcon group={g.id} className="h-3.5 w-3.5 shrink-0" />
              {g.short}
            </button>
          );
        })}
      </div>

      {/* Exercise List with Muscle Icons */}
      <div className="max-h-64 divide-y divide-[#ECEFED] overflow-y-auto rounded-xl border border-[#E2E5E0] bg-white">
        {filtered.length === 0 ? (
          <div className="px-3.5 py-5 text-center text-xs text-[#5A6260]">
            No library match — tap <strong>{submitLabel}</strong> above to add "{query.trim()}".
          </div>
        ) : (
          filtered.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => {
                onPick(item.name, item.group === "cardio" ? "cardio" : undefined);
                setQuery("");
              }}
              className="flex w-full min-w-0 items-center justify-between gap-2 px-3 py-2.5 text-left active:bg-[#F5F6F4]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F5F6F4] text-[#2F3A45]">
                  <MuscleIcon group={item.group} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-[#0E1111]">{item.name}</div>
                  <div className="text-[11px] text-[#5A6260]">
                    {getMuscleGroupLabel(item.group)}
                    {item.isRecent ? " · Recent" : ""}
                  </div>
                </div>
              </div>
              <Plus className="h-4 w-4 shrink-0 text-[#E64815]" />
            </button>
          ))
        )}
      </div>
    </div>
  );
}
