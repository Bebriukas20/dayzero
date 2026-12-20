import { parseNum } from "../lib/macros";
import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Trash2,
  Upload,
} from "lucide-react";
import type { AppData, AppSettings, MacroTargets } from "../types";
import { exportBackupJson, parseBackupJson } from "../lib/storage";
import { toDateKey } from "../lib/date";

interface SettingsTabProps {
  data: AppData;
  onUpdateSettings: (next: AppSettings) => void;
  onImportData: (next: AppData) => void;
  onClearData: () => void;
}

export function SettingsTab({
  data,
  onUpdateSettings,
  onImportData,
  onClearData,
}: SettingsTabProps) {
  const [showKey, setShowKey] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const { targets, geminiApiKey } = data.settings;
  const caloriesOnly = data.settings.trackingMode === "calories_only";
  const macroKcalSum = Math.round(targets.protein * 4 + targets.carbs * 4 + targets.fat * 9);

  function updateTarget(key: keyof MacroTargets, raw: string) {
    const val = Math.max(0, parseNum(raw) || 0);
    onUpdateSettings({
      ...data.settings,
      targets: {
        ...targets,
        [key]: key === "kcal" ? Math.round(val) : val,
      },
    });
  }

  function handleExport() {
    const json = exportBackupJson(data);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dayzero-backup-${toDateKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatus({ kind: "ok", text: "Backup JSON downloaded." });
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus(null);
    try {
      const text = await file.text();
      const restored = parseBackupJson(text);
      onImportData(restored);
      setStatus({
        kind: "ok",
        text: `Restored ${restored.foodLogs.length} food entries, ${restored.foods.length} saved foods, and ${restored.workouts.length} workouts.`,
      });
    } catch (err) {
      setStatus({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not import backup file.",
      });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#5A6260]">
          Settings
        </div>
        <h1 className="font-display text-xl font-extrabold tracking-tight text-[#0E1111]">
          Targets &amp; Device Data
        </h1>
      </div>

      {/* Daily Targets */}
      <section className="space-y-3 rounded-2xl border border-[#E2E5E0] bg-white p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#0E1111]">
            Daily Nutrition Targets
          </h2>
          {!caloriesOnly && (
            <span className="font-mono-num text-[11px] text-[#5A6260]">
              Macros = {macroKcalSum} kcal
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#E2E5E0] bg-[#F5F6F4] p-1" role="radiogroup" aria-label="Tracking mode">
          {(
            [
              { id: "macros" as const, label: "Calories + Macros" },
              { id: "calories_only" as const, label: "Calories Only" },
            ] as const
          ).map((m) => {
            const active = (data.settings.trackingMode ?? "macros") === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() =>
                  onUpdateSettings({
                    ...data.settings,
                    trackingMode: m.id === "calories_only" ? "calories_only" : undefined,
                  })
                }
                className={
                  "rounded-lg px-2 py-2 text-xs font-semibold " +
                  (active ? "bg-[#111414] text-white" : "text-[#0E1111]")
                }
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[
            { key: "kcal" as const, label: "Calories (kcal)" },
            { key: "protein" as const, label: "Protein (g)" },
            { key: "carbs" as const, label: "Carbs (g)" },
            { key: "fat" as const, label: "Fat (g)" },
          ].filter((item) => !caloriesOnly || item.key === "kcal").map((item) => (
            <div key={item.key}>
              <label className="mb-1 block text-xs font-medium text-[#5A6260]">{item.label}</label>
              <input
                type="text"
                inputMode="decimal"
                value={targets[item.key] || ""}
                onChange={(e) => updateTarget(item.key, e.target.value)}
                className="w-full rounded-xl border border-[#D4D9D3] bg-[#F9FAF8] px-3 py-2.5 font-mono-num text-base font-semibold text-[#0E1111] focus:border-[#E64815] focus:bg-white focus:outline-none"
              />
            </div>
          ))}
        </div>
      </section>


      {/* Training Day vs Off Day Targets */}
      <section className="space-y-3 rounded-2xl border border-[#E2E5E0] bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#0E1111]">
              Training vs. Off-Day Targets
            </h2>
            <p className="mt-0.5 text-xs text-[#5A6260]">
              Auto-switches from your weekly calendar &amp; logged sessions.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(data.settings.splitTrainingTargets)}
            onClick={() => {
              const nextEnabled = !data.settings.splitTrainingTargets;
              onUpdateSettings({
                ...data.settings,
                splitTrainingTargets: nextEnabled,
                trainingTargets: data.settings.trainingTargets ?? { ...targets },
                offDayTargets: data.settings.offDayTargets ?? {
                  kcal: Math.max(1200, targets.kcal - 300),
                  protein: targets.protein,
                  carbs: Math.max(60, targets.carbs - 65),
                  fat: targets.fat,
                },
              });
            }}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
              data.settings.splitTrainingTargets ? "bg-[#E64815]" : "bg-[#D4D9D3]"
            }`}
          >
            <span
              className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                data.settings.splitTrainingTargets ? "translate-x-5.5" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>

        {data.settings.splitTrainingTargets && (
          <div className="space-y-3 border-t border-[#E2E5E0] pt-3">
            {(
              [
                { group: "trainingTargets" as const, title: "Training Day" },
                { group: "offDayTargets" as const, title: "Off Day" },
              ] as const
            ).map(({ group, title }) => {
              const grp = data.settings[group] ?? targets;
              return (
                <div key={group} className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#0E1111]">
                    {title}
                  </div>
                  <div className={caloriesOnly ? "grid grid-cols-2 gap-2" : "grid grid-cols-4 gap-2"}>
                    {(
                      [
                        { key: "kcal" as const, label: "kcal" },
                        { key: "protein" as const, label: "Prot g" },
                        { key: "carbs" as const, label: "Carb g" },
                        { key: "fat" as const, label: "Fat g" },
                      ] as const
                    ).filter((f) => !caloriesOnly || f.key === "kcal").map((f) => (
                      <div key={f.key}>
                        <label className="mb-1 block text-[11px] font-medium text-[#5A6260]">
                          {f.label}
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={grp[f.key] || ""}
                          onChange={(e) => {
                            const val = Math.max(0, parseNum(e.target.value) || 0);
                            onUpdateSettings({
                              ...data.settings,
                              [group]: {
                                ...grp,
                                [f.key]: f.key === "kcal" ? Math.round(val) : val,
                              },
                            });
                          }}
                          className="w-full rounded-lg border border-[#D4D9D3] bg-[#F9FAF8] px-2 py-2 font-mono-num text-sm font-semibold text-[#0E1111] focus:border-[#E64815] focus:bg-white focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Gemini API Key */}
      <section className="space-y-3 rounded-2xl border border-[#E2E5E0] bg-white p-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#E64815]" />
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#0E1111]">
            Gemini API Key
          </h2>
        </div>

        <div className="flex gap-2">
          <input
            type={showKey ? "text" : "password"}
            value={geminiApiKey}
            onChange={(e) =>
              onUpdateSettings({
                ...data.settings,
                geminiApiKey: e.target.value,
              })
            }
            placeholder="AIza..."
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 rounded-xl border border-[#D4D9D3] bg-[#F9FAF8] px-3 py-2.5 font-mono-num text-xs text-[#0E1111] focus:border-[#E64815] focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowKey((s) => !s)}
            aria-label={showKey ? "Hide API key" : "Show API key"}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4D9D3] bg-white text-[#5A6260]"
          >
            {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[#5A6260]">
          Used for nutrition-label photo scans and the "What should I eat?" coach via Gemini Flash. Get a free or low-cost key from Google AI Studio (aistudio.google.com). Saved locally on this phone only.
        </p>
      </section>

      {/* Backup & Restore */}
      <section className="space-y-3 rounded-2xl border border-[#E2E5E0] bg-white p-4">
        <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#0E1111]">
          On-Device Backup
        </h2>
        <p className="text-xs leading-relaxed text-[#5A6260]">
          All logs live locally on this device ({data.foodLogs.length} food entries ·{" "}
          {data.foods.length} saved foods · {data.workouts.length} workouts · {data.fightSessions.length} fight/cond. · {data.savedMeals.length} saved meals). Export a JSON backup anytime.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#111414] px-3 py-3 text-xs font-semibold text-white active:bg-[#262B2B]"
          >
            <Download className="h-4 w-4" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-xl border border-[#D4D9D3] bg-white px-3 py-3 text-xs font-semibold text-[#0E1111] active:bg-[#F5F6F4]"
          >
            <Upload className="h-4 w-4" />
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImport(e)}
            className="hidden"
          />
        </div>

        {status && (
          <div
            className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
              status.kind === "ok"
                ? "border-[#B7E4D5] bg-[#EDF9F4] text-[#0E5E45]"
                : "border-[#F2C6C6] bg-[#FEF2F2] text-[#991B1B]"
            }`}
          >
            {status.kind === "ok" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{status.text}</span>
          </div>
        )}
      </section>

      {/* Danger Zone */}
      <section className="rounded-2xl border border-[#E2E5E0] bg-white p-4">
        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#F2C6C6] bg-[#FEF2F2] py-2.5 text-xs font-semibold text-[#B91C1C]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All Local Data
          </button>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-[#991B1B]">
              Delete all food logs, saved foods, workouts, and API key from this phone? Export a backup first if needed.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-xl border border-[#D4D9D3] bg-white py-2.5 text-xs font-semibold text-[#0E1111]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearData();
                  setConfirmClear(false);
                  setStatus({ kind: "ok", text: "All local data cleared." });
                }}
                className="rounded-xl bg-[#C81E1E] py-2.5 text-xs font-semibold text-white"
              >
                Confirm Clear
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
