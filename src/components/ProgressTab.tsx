import { useMemo, useRef, useState } from "react";
import type { AppSettings, FoodLogEntry, WorkoutSession } from "../types";
import { WeeklyCheckIn } from "./WeeklyCheckIn";
import { StrengthView } from "./StrengthView";
import { ProgressPhotos } from "./ProgressPhotos";
import type { MeasurementKey, MeasurementLog, WeightLog } from "../types";
import { formatShortDate, makeId, toDateKey } from "../lib/date";
import {
  MEASUREMENT_KEYS,
  MEASUREMENT_LABELS,
  chartScale,
  dayIndex,
  deleteById,
  filterRange,
  formatDelta,
  formatKg,
  hasAnyMeasurement,
  isDateKey,
  measurementSnapshot,
  parseCmInput,
  parseWeightInput,
  sortByDate,
  summarizeWeights,
  updateWeight,
  upsertMeasurement,
  upsertWeight,
  withRollingAverage,
  type ProgressRange,
} from "../lib/progress";

interface ProgressTabProps {
  weightLogs: WeightLog[];
  measurementLogs: MeasurementLog[];
  goalWeightKg?: number;
  onChangeWeights: (logs: WeightLog[]) => void;
  onChangeMeasurements: (logs: MeasurementLog[]) => void;
  onChangeGoal: (goal: number | undefined) => void;
  foodLogs: FoodLogEntry[];
  workouts: WorkoutSession[];
  settings: AppSettings;
  onUpdateSettings: (s: AppSettings) => void;
}

const RANGES: ProgressRange[] = ["14D", "30D", "90D", "ALL"];

const inputCls =
  "w-full rounded-[10px] border border-[rgba(17,20,20,0.12)] bg-[#F5F3EE] px-3 py-2.5 font-mono-num font-semibold text-[#111414] placeholder:font-normal placeholder:text-[#8A8F8D] focus:border-[#111414] focus:bg-white focus:outline-none";
const labelCls = "mb-1 block text-[11px] font-medium text-[#555A58]";
const kickerCls = "text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A8F8D]";
const primaryBtn =
  "w-full rounded-[12px] bg-[#E85D26] py-3 text-[15px] font-semibold text-white active:opacity-90 disabled:opacity-40";
const smallBtn = "rounded-[8px] px-2.5 py-1.5 text-[12px] font-semibold";

function segCls(active: boolean) {
  return (
    "rounded-[8px] py-2 text-[13px] transition-all " +
    (active
      ? "bg-white font-semibold text-[#111414] shadow-[0_1px_2px_rgba(17,20,20,0.06)]"
      : "font-medium text-[#555A58]")
  );
}

function longDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

export function ProgressTab(props: ProgressTabProps) {
  const [view, setView] = useState<"weight" | "strength" | "body">("weight");
  return (
    <div className="space-y-[11px]" data-testid="progress-tab">
      <header className="pb-1">
        <div className="flex items-center gap-1.5">
          <img src="./icons/icon.svg" alt="" className="h-6 w-6 rounded-[6px]" />
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-[#555A58]">DAYZERO</span>
        </div>
        <h1 className="mt-1 font-display text-[23px] leading-tight font-bold tracking-[-0.02em] text-[#111414]">Progress</h1>
      </header>

      <div className="grid grid-cols-3 rounded-[11px] bg-[#E9E6DF] p-[3px]" role="tablist" aria-label="Progress view">
        {([["weight", "Weight"], ["strength", "Strength"], ["body", "Body"]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} data-testid={`progress-seg-${id}`}
            onClick={() => setView(id)} className={segCls(view === id)}>
            {label}
          </button>
        ))}
      </div>

      {view === "weight" ? (
        <WeightView {...props} />
      ) : view === "strength" ? (
        <StrengthView workouts={props.workouts} />
      ) : (
        <>
          <MeasurementsView {...props} />
          <ProgressPhotos weightLogs={props.weightLogs} />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Weight

function WeightView({ weightLogs, goalWeightKg, onChangeWeights, onChangeGoal, foodLogs, settings, onUpdateSettings }: ProgressTabProps) {
  const today = toDateKey();
  const logs = useMemo(() => sortByDate(weightLogs), [weightLogs]);
  const points = useMemo(() => withRollingAverage(logs), [logs]);
  const summary = useMemo(() => summarizeWeights(logs, goalWeightKg), [logs, goalWeightKg]);

  const [weight, setWeight] = useState("");
  const [date, setDate] = useState(today);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const [range, setRange] = useState<ProgressRange>("30D");

  const [goalOpen, setGoalOpen] = useState(false);
  const [goalDraft, setGoalDraft] = useState("");
  const [goalError, setGoalError] = useState<string | null>(null);

  const [editId, setEditId] = useState<string | null>(null);
  const [editWeight, setEditWeight] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const existingForDate = logs.find((l) => l.date === date);

  function logWeight() {
    const kg = parseWeightInput(weight);
    if (kg == null) {
      setFormError("Enter a weight between 20 and 400 kg.");
      return;
    }
    if (!isDateKey(date)) {
      setFormError("Pick a date.");
      return;
    }
    const prev = logs.find((l) => l.date === date);
    onChangeWeights(upsertWeight(logs, { id: prev?.id ?? makeId("wt"), date, weightKg: kg, ...(prev?.note ? { note: prev.note } : {}) }));
    setWeight("");
    setFormError(null);
    setSaved(prev ? `Updated ${longDate(date)} to ${kg.toFixed(1)} kg.` : `Logged ${kg.toFixed(1)} kg for ${longDate(date)}.`);
  }

  function saveGoal() {
    const kg = parseWeightInput(goalDraft);
    if (kg == null) {
      setGoalError("Enter a goal between 20 and 400 kg.");
      return;
    }
    onChangeGoal(kg);
    setGoalOpen(false);
    setGoalError(null);
  }

  function startEdit(l: WeightLog) {
    setEditId(l.id);
    setEditWeight(l.weightKg.toFixed(1));
    setEditDate(l.date);
    setEditError(null);
    setConfirmDeleteId(null);
  }

  function saveEdit() {
    if (!editId) return;
    const kg = parseWeightInput(editWeight);
    if (kg == null) {
      setEditError("Enter a weight between 20 and 400 kg.");
      return;
    }
    if (!isDateKey(editDate)) {
      setEditError("Pick a date.");
      return;
    }
    onChangeWeights(updateWeight(logs, editId, { date: editDate, weightKg: kg }));
    setEditId(null);
  }

  const visible = useMemo(() => filterRange(logs, range, today), [logs, range, today]);
  const newestFirst = useMemo(() => [...points].reverse(), [points]);

  return (
    <>
      {/* Summary */}
      <section className="rounded-[16px] bg-[#111414] p-[15px] text-white" data-testid="weight-summary">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#A3A8A6]">Latest weight</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono-num text-[38px] leading-none font-semibold tracking-[-0.02em]" data-testid="latest-weight">
                {summary.latest ? summary.latest.weightKg.toFixed(1) : "–"}
              </span>
              <span className="text-[14px] font-medium text-[#A3A8A6]">kg</span>
            </div>
            <div className="mt-1.5 text-[12px] text-[#A3A8A6]">
              {summary.latest ? longDate(summary.latest.date) : "No weigh-ins yet"}
            </div>
          </div>
          <div className="shrink-0 text-right">
            {goalWeightKg ? (
              <button type="button" data-testid="goal-pill"
                onClick={() => { setGoalDraft(goalWeightKg.toFixed(1)); setGoalOpen((o) => !o); setGoalError(null); }}
                className="rounded-full border border-white/15 px-3 py-1.5 text-[12px] font-medium text-white">
                Goal <span className="font-mono-num font-semibold">{goalWeightKg.toFixed(1)}</span> kg
              </button>
            ) : (
              <button type="button" data-testid="goal-pill"
                onClick={() => { setGoalDraft(""); setGoalOpen((o) => !o); setGoalError(null); }}
                className="rounded-full border border-white/15 px-3 py-1.5 text-[12px] font-medium text-[#D6D9D8]">
                Set goal
              </button>
            )}
            {goalWeightKg && summary.toGoal != null && (
              <div className="mt-1.5 font-mono-num text-[12px] text-[#A3A8A6]" data-testid="to-goal">
                {Math.abs(summary.toGoal) < 0.05
                  ? "At goal"
                  : `${Math.abs(summary.toGoal).toFixed(1)} kg ${summary.toGoal < 0 ? "to lose" : "to gain"}`}
              </div>
            )}
          </div>
        </div>

        {goalOpen && (
          <div className="mt-3 rounded-[12px] bg-white/[0.06] p-2.5" data-testid="goal-editor">
            <div className="flex items-center gap-2">
              <input type="text" inputMode="decimal" aria-label="Goal weight kg" placeholder="Goal kg"
                value={goalDraft} onChange={(e) => setGoalDraft(e.target.value)}
                className="min-w-0 flex-1 rounded-[10px] border border-white/15 bg-white px-3 py-2 font-mono-num font-semibold text-[#111414] focus:outline-none" />
              <button type="button" onClick={saveGoal} data-testid="goal-save"
                className={`${smallBtn} bg-[#E85D26] text-white`}>Save</button>
              {goalWeightKg && (
                <button type="button" data-testid="goal-clear"
                  onClick={() => { onChangeGoal(undefined); setGoalOpen(false); }}
                  className={`${smallBtn} text-[#D6D9D8]`}>Clear</button>
              )}
              <button type="button" onClick={() => setGoalOpen(false)} aria-label="Close goal editor"
                className={`${smallBtn} text-[#D6D9D8]`}>Close</button>
            </div>
            {goalError && <p className="mt-1.5 text-[12px] text-[#F2A07E]">{goalError}</p>}
          </div>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
          <Stat label="7-day avg" value={summary.avg7 != null ? `${summary.avg7.toFixed(1)} kg` : "–"} testId="stat-avg7" />
          <Stat label="vs 7 days ago" value={formatDelta(summary.delta7)} testId="stat-delta7" />
          <Stat label="vs start" value={formatDelta(summary.deltaStart)} testId="stat-deltastart" />
        </div>
      </section>

      <WeeklyCheckIn foodLogs={foodLogs} weightLogs={weightLogs} settings={settings} onUpdateSettings={onUpdateSettings} />

      {/* Quick entry */}
      <section className="dz-card space-y-3 p-[15px]" data-testid="weight-form">
        <h2 className={kickerCls}>Morning weigh-in</h2>
        <div className="grid grid-cols-[1fr_1.25fr] gap-2">
          <div className="min-w-0">
            <label className={labelCls} htmlFor="weight-input">Weight kg</label>
            <input id="weight-input" type="text" inputMode="decimal" enterKeyHint="done" data-testid="weight-input"
              placeholder={summary.latest ? summary.latest.weightKg.toFixed(1) : "0.0"}
              value={weight} onChange={(e) => { setWeight(e.target.value); setSaved(null); }}
              onKeyDown={(e) => { if (e.key === "Enter") logWeight(); }}
              className={inputCls} />
          </div>
          <div className="min-w-0">
            <label className={labelCls} htmlFor="weight-date">Date</label>
            <input id="weight-date" type="date" data-testid="weight-date" value={date}
              onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </div>
        </div>
        <p className="text-[12px] leading-snug text-[#8A8F8D]">Weigh in mornings, after bathroom, before food or water.</p>
        {existingForDate && weight.trim() && (
          <p className="text-[12px] text-[#555A58]">
            {longDate(date)} already has {existingForDate.weightKg.toFixed(1)} kg. Logging replaces it.
          </p>
        )}
        {formError && <p className="text-[12px] font-medium text-[#B4341A]" data-testid="weight-error">{formError}</p>}
        {saved && !formError && <p className="text-[12px] font-medium text-[#3F6B2A]" data-testid="weight-saved">{saved}</p>}
        <button type="button" onClick={logWeight} className={primaryBtn} data-testid="log-weight">Log Weight</button>
      </section>

      {/* Chart */}
      <section className="dz-card p-[15px]" data-testid="weight-chart-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className={kickerCls}>Weight trend</h2>
          <div className="flex rounded-[9px] bg-[#E9E6DF] p-[2px]" role="radiogroup" aria-label="Chart range">
            {RANGES.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={range === r} data-testid={`range-${r}`}
                onClick={() => setRange(r)}
                className={`rounded-[7px] px-2.5 py-1 font-mono-num text-[11px] ${
                  range === r ? "bg-white font-semibold text-[#111414] shadow-[0_1px_2px_rgba(17,20,20,0.06)]" : "font-medium text-[#555A58]"
                }`}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <WeightChart logs={visible} allLogs={logs} goal={goalWeightKg} range={range} today={today} />
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#555A58]">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full border-[1.5px] border-[#111414] bg-white" /> Daily
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-[3px] w-4 rounded-full bg-[#E85D26]" /> 7-day avg
          </span>
          {goalWeightKg && (
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 border-t-[1.5px] border-dashed border-[#555A58]" /> Goal
            </span>
          )}
        </div>
      </section>

      {/* History */}
      <section className="dz-card p-[15px]" data-testid="weight-history">
        <div className="flex items-baseline justify-between">
          <h2 className={kickerCls}>History</h2>
          <span className="font-mono-num text-[11px] text-[#8A8F8D]">{logs.length} {logs.length === 1 ? "entry" : "entries"}</span>
        </div>
        {newestFirst.length === 0 ? (
          <p className="mt-3 text-[13px] text-[#8A8F8D]">Your weigh-ins will be listed here.</p>
        ) : (
          <ul className="mt-1 divide-y divide-[rgba(17,20,20,0.085)]">
            {newestFirst.map((l) => (
              <li key={l.id} className="py-2.5" data-testid="weight-row" data-date={l.date}>
                {editId === l.id ? (
                  <div className="space-y-2 rounded-[12px] bg-[#F5F3EE] p-2.5" data-testid="weight-edit">
                    <div className="grid grid-cols-[1fr_1.25fr] gap-2">
                      <input type="text" inputMode="decimal" aria-label="Edit weight kg" data-testid="edit-weight"
                        value={editWeight} onChange={(e) => setEditWeight(e.target.value)} className={inputCls + " bg-white"} />
                      <input type="date" aria-label="Edit date" data-testid="edit-date"
                        value={editDate} onChange={(e) => setEditDate(e.target.value)} className={inputCls + " bg-white"} />
                    </div>
                    {editError && <p className="text-[12px] font-medium text-[#B4341A]">{editError}</p>}
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setEditId(null)} data-testid="edit-cancel"
                        className={`${smallBtn} border border-[rgba(17,20,20,0.14)] bg-white text-[#555A58]`}>Cancel</button>
                      <button type="button" onClick={saveEdit} data-testid="edit-save"
                        className={`${smallBtn} bg-[#111414] text-white`}>Save</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium text-[#111414]">{longDate(l.date)}</div>
                      <div className="font-mono-num text-[11px] text-[#8A8F8D]">7-day avg {formatKg(l.avg7)} kg</div>
                    </div>
                    <div className="font-mono-num text-[16px] font-semibold text-[#111414]">
                      {l.weightKg.toFixed(1)} <span className="text-[11px] font-medium text-[#8A8F8D]">kg</span>
                    </div>
                    {confirmDeleteId === l.id ? (
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => setConfirmDeleteId(null)}
                          className={`${smallBtn} text-[#555A58]`}>Cancel</button>
                        <button type="button" data-testid="delete-confirm"
                          onClick={() => { onChangeWeights(deleteById(logs, l.id)); setConfirmDeleteId(null); }}
                          className={`${smallBtn} bg-[#B4341A] text-white`}>Delete</button>
                      </div>
                    ) : (
                      <div className="flex items-center">
                        <button type="button" onClick={() => startEdit(l)} data-testid="row-edit"
                          className={`${smallBtn} text-[#555A58]`}>Edit</button>
                        <button type="button" onClick={() => { setConfirmDeleteId(l.id); setEditId(null); }} data-testid="row-delete"
                          className={`${smallBtn} text-[#B4341A]`}>Delete</button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Stat({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] font-medium text-[#A3A8A6]">{label}</div>
      <div className="mt-0.5 truncate font-mono-num text-[15px] font-semibold text-white" data-testid={testId}>{value}</div>
    </div>
  );
}

// ---------------------------------------------------------------- Chart

function WeightChart({
  logs,
  allLogs,
  goal,
  range,
  today,
}: {
  logs: WeightLog[];
  allLogs: WeightLog[];
  goal?: number;
  range: ProgressRange;
  today: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const W = 340;
  const H = 200;
  const padL = 36;
  const padR = 12;
  const padT = 14;
  const padB = 24;

  const pts = useMemo(() => {
    // avg7 is computed over all logs so the window is right even at the range edge
    const avgById = new Map(withRollingAverage(allLogs).map((p) => [p.id, p.avg7]));
    return logs.map((l) => ({ ...l, avg7: avgById.get(l.id) ?? null }));
  }, [logs, allLogs]);

  if (pts.length === 0) {
    return (
      <div className="mt-3 flex h-[170px] flex-col items-center justify-center rounded-[12px] bg-[#F5F3EE] px-6 text-center" data-testid="chart-empty">
        <svg viewBox="0 0 48 24" className="mb-2 h-6 w-12" aria-hidden="true">
          <path d="M2 18 L14 12 L24 15 L36 6 L46 8" fill="none" stroke="#C9C5BB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <p className="text-[13px] text-[#555A58]">
          {allLogs.length === 0 ? "Log your first morning weight to see the trend." : `No weigh-ins in the last ${range.replace("D", " days")}.`}
        </p>
      </div>
    );
  }

  const days = pts.map((p) => dayIndex(p.date));
  if (range !== "ALL") {
    const n = range === "14D" ? 14 : range === "30D" ? 30 : 90;
    days.push(dayIndex(today), dayIndex(today) - (n - 1));
  }
  const values = pts.flatMap((p) => (p.avg7 != null ? [p.weightKg, p.avg7] : [p.weightKg]));
  const sc = chartScale(days, values, goal);
  const x = (d: number) => padL + ((d - sc.minDay) / (sc.maxDay - sc.minDay)) * (W - padL - padR);
  const y = (v: number) => padT + (1 - (v - sc.yMin) / (sc.yMax - sc.yMin)) * (H - padT - padB);

  const dailyPath = pts.map((p, i) => `${i ? "L" : "M"}${x(dayIndex(p.date)).toFixed(1)} ${y(p.weightKg).toFixed(1)}`).join(" ");
  const avgPath = pts
    .filter((p) => p.avg7 != null)
    .map((p, i) => `${i ? "L" : "M"}${x(dayIndex(p.date)).toFixed(1)} ${y(p.avg7 as number).toFixed(1)}`)
    .join(" ");

  const tickDays = [sc.minDay, Math.round((sc.minDay + sc.maxDay) / 2), sc.maxDay];
  const dayToKey = (d: number) => new Date(d * 86400000).toISOString().slice(0, 10);
  const sel = pts.find((p) => p.id === selected) ?? null;

  function pick(clientX: number) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * W;
    let best = pts[0];
    let bestDist = Infinity;
    for (const p of pts) {
      const dist = Math.abs(x(dayIndex(p.date)) - vx);
      if (dist < bestDist) { bestDist = dist; best = p; }
    }
    setSelected(best.id);
  }

  return (
    <div className="mt-3">
      <div className="mb-1 h-[18px] text-[12px] text-[#555A58]" data-testid="chart-readout">
        {sel ? (
          <span className="font-mono-num">
            {longDate(sel.date)} · <span className="font-semibold text-[#111414]">{sel.weightKg.toFixed(1)} kg</span>
            {sel.avg7 != null && <> · avg <span className="font-semibold text-[#E85D26]">{sel.avg7.toFixed(1)}</span></>}
          </span>
        ) : pts.length === 1 ? (
          <span className="font-mono-num">One weigh-in so far: {pts[0].weightKg.toFixed(1)} kg</span>
        ) : (
          <span>Tap the chart to read a day.</span>
        )}
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full touch-pan-y select-none" role="img"
        aria-label="Weight trend chart" data-testid="weight-chart"
        onPointerDown={(e) => pick(e.clientX)} onPointerMove={(e) => { if (e.buttons) pick(e.clientX); }}>
        {sc.ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="rgba(17,20,20,0.08)" strokeWidth="1" />
            <text x={padL - 6} y={y(t) + 3.5} textAnchor="end" fontSize="10" fill="#8A8F8D"
              style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>
              {t.toFixed(1)}
            </text>
          </g>
        ))}
        {goal && goal > 0 && (
          <g data-testid="goal-line">
            <line x1={padL} x2={W - padR} y1={y(goal)} y2={y(goal)} stroke="#555A58" strokeWidth="1.2" strokeDasharray="4 4" />
            <text x={W - padR} y={y(goal) - 4} textAnchor="end" fontSize="9.5" fill="#555A58"
              style={{ fontFamily: "var(--font-mono)" }}>goal {goal.toFixed(1)}</text>
          </g>
        )}
        {pts.length > 1 && <path d={dailyPath} fill="none" stroke="rgba(17,20,20,0.28)" strokeWidth="1.3" strokeLinejoin="round" />}
        {pts.map((p) => (
          <circle key={p.id} cx={x(dayIndex(p.date))} cy={y(p.weightKg)} r={selected === p.id ? 4.2 : 3}
            fill="#FFFFFF" stroke="#111414" strokeWidth="1.5" data-testid="daily-dot" />
        ))}
        {pts.length > 1 && (
          <path d={avgPath} fill="none" stroke="#E85D26" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" data-testid="avg-line" />
        )}
        {pts.length === 1 && pts[0].avg7 != null && (
          <circle cx={x(dayIndex(pts[0].date))} cy={y(pts[0].avg7)} r="5" fill="#E85D26" data-testid="avg-line" />
        )}
        {sel && (
          <line x1={x(dayIndex(sel.date))} x2={x(dayIndex(sel.date))} y1={padT} y2={H - padB}
            stroke="rgba(17,20,20,0.25)" strokeWidth="1" strokeDasharray="2 3" />
        )}
        {tickDays.map((d, i) => (
          <text key={i} x={x(d)} y={H - 7} textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"} fontSize="10" fill="#8A8F8D"
            style={{ fontFamily: "var(--font-mono)" }}>
            {formatShortDate(dayToKey(d))}
          </text>
        ))}
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------- Measurements

function MeasurementsView({ measurementLogs, onChangeMeasurements }: ProgressTabProps) {
  const today = toDateKey();
  const logs = useMemo(() => sortByDate(measurementLogs), [measurementLogs]);
  const snap = useMemo(() => measurementSnapshot(logs), [logs]);
  const [draft, setDraft] = useState<Record<MeasurementKey, string>>({ waistCm: "", chestCm: "", armsCm: "", thighsCm: "" });
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const [editId, setEditId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Record<MeasurementKey, string>>({ waistCm: "", chestCm: "", armsCm: "", thighsCm: "" });
  const [editDate, setEditDate] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function readDraft(d: Record<MeasurementKey, string>): Partial<Record<MeasurementKey, number>> | null {
    const out: Partial<Record<MeasurementKey, number>> = {};
    for (const k of MEASUREMENT_KEYS) {
      const raw = d[k].trim();
      if (!raw) continue;
      const v = parseCmInput(raw);
      if (v == null) return null;
      out[k] = v;
    }
    return out;
  }

  function logMeasurement() {
    const vals = readDraft(draft);
    if (vals == null) { setError("Measurements must be between 10 and 300 cm."); return; }
    if (!hasAnyMeasurement(vals)) { setError("Fill in at least one measurement."); return; }
    if (!isDateKey(date)) { setError("Pick a date."); return; }
    onChangeMeasurements(upsertMeasurement(logs, { id: makeId("ms"), date, ...vals }));
    setDraft({ waistCm: "", chestCm: "", armsCm: "", thighsCm: "" });
    setError(null);
    setSaved(`Saved measurements for ${longDate(date)}.`);
  }

  function startEdit(m: MeasurementLog) {
    setEditId(m.id);
    setEditDate(m.date);
    const d = { waistCm: "", chestCm: "", armsCm: "", thighsCm: "" };
    for (const k of MEASUREMENT_KEYS) d[k] = m[k] != null ? (m[k] as number).toFixed(1) : "";
    setEditDraft(d);
    setEditError(null);
    setConfirmDeleteId(null);
  }

  function saveEdit() {
    const target = logs.find((m) => m.id === editId);
    if (!target) return;
    const vals = readDraft(editDraft);
    if (vals == null) { setEditError("Measurements must be between 10 and 300 cm."); return; }
    if (!hasAnyMeasurement(vals)) { setEditError("Fill in at least one measurement."); return; }
    if (!isDateKey(editDate)) { setEditError("Pick a date."); return; }
    const next: MeasurementLog = { id: target.id, date: editDate, ...vals };
    const rest = logs.filter((m) => m.id !== target.id && m.date !== editDate);
    onChangeMeasurements(sortByDate([...rest, next]));
    setEditId(null);
  }

  const newestFirst = [...logs].reverse();
  const anySnap = MEASUREMENT_KEYS.some((k) => snap[k].value != null);

  return (
    <>
      <section className="dz-card p-[15px]" data-testid="measurement-snapshot">
        <h2 className={kickerCls}>Latest</h2>
        {!anySnap ? (
          <p className="mt-2 text-[13px] text-[#8A8F8D]">No measurements yet. Tape measure, same spot, same time of day.</p>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-2">
            {MEASUREMENT_KEYS.map((k) => {
              const s = snap[k];
              return (
                <div key={k} className="rounded-[12px] bg-[#F5F3EE] px-3 py-2.5" data-testid={`snap-${k}`}>
                  <div className="text-[11px] font-medium text-[#555A58]">{MEASUREMENT_LABELS[k]}</div>
                  <div className="mt-0.5 flex items-baseline justify-between gap-1">
                    <span className="font-mono-num text-[20px] font-semibold text-[#111414]">
                      {s.value != null ? s.value.toFixed(1) : "–"}
                      {s.value != null && <span className="ml-0.5 text-[11px] font-medium text-[#8A8F8D]">cm</span>}
                    </span>
                    <span className="font-mono-num text-[11px] text-[#555A58]">{s.delta != null ? formatDelta(s.delta, "cm") : ""}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="dz-card space-y-3 p-[15px]" data-testid="measurement-form">
        <h2 className={kickerCls}>Log measurements</h2>
        <div className="grid grid-cols-2 gap-2">
          {MEASUREMENT_KEYS.map((k) => (
            <div key={k} className="min-w-0">
              <label className={labelCls} htmlFor={`m-${k}`}>{MEASUREMENT_LABELS[k]} cm</label>
              <input id={`m-${k}`} type="text" inputMode="decimal" data-testid={`m-${k}`} placeholder="–"
                value={draft[k]} onChange={(e) => { setDraft((d) => ({ ...d, [k]: e.target.value })); setSaved(null); }}
                className={inputCls} />
            </div>
          ))}
        </div>
        <div>
          <label className={labelCls} htmlFor="m-date">Date</label>
          <input id="m-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} data-testid="m-date" />
        </div>
        {error && <p className="text-[12px] font-medium text-[#B4341A]" data-testid="m-error">{error}</p>}
        {saved && !error && <p className="text-[12px] font-medium text-[#3F6B2A]" data-testid="m-saved">{saved}</p>}
        <button type="button" onClick={logMeasurement} className={primaryBtn} data-testid="log-measurement">Log Measurements</button>
      </section>

      <section className="dz-card p-[15px]" data-testid="measurement-history">
        <div className="flex items-baseline justify-between">
          <h2 className={kickerCls}>History</h2>
          <span className="font-mono-num text-[11px] text-[#8A8F8D]">{logs.length} {logs.length === 1 ? "entry" : "entries"}</span>
        </div>
        {newestFirst.length === 0 ? (
          <p className="mt-3 text-[13px] text-[#8A8F8D]">Logged measurements will be listed here.</p>
        ) : (
          <ul className="mt-1 divide-y divide-[rgba(17,20,20,0.085)]">
            {newestFirst.map((m) => (
              <li key={m.id} className="py-2.5" data-testid="measurement-row" data-date={m.date}>
                {editId === m.id ? (
                  <div className="space-y-2 rounded-[12px] bg-[#F5F3EE] p-2.5" data-testid="measurement-edit">
                    <div className="grid grid-cols-2 gap-2">
                      {MEASUREMENT_KEYS.map((k) => (
                        <div key={k} className="min-w-0">
                          <label className={labelCls}>{MEASUREMENT_LABELS[k]} cm</label>
                          <input type="text" inputMode="decimal" aria-label={`Edit ${MEASUREMENT_LABELS[k]} cm`}
                            value={editDraft[k]} onChange={(e) => setEditDraft((d) => ({ ...d, [k]: e.target.value }))}
                            className={inputCls + " bg-white"} />
                        </div>
                      ))}
                    </div>
                    <input type="date" aria-label="Edit measurement date" value={editDate} onChange={(e) => setEditDate(e.target.value)}
                      className={inputCls + " bg-white"} />
                    {editError && <p className="text-[12px] font-medium text-[#B4341A]">{editError}</p>}
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setEditId(null)}
                        className={`${smallBtn} border border-[rgba(17,20,20,0.14)] bg-white text-[#555A58]`}>Cancel</button>
                      <button type="button" onClick={saveEdit} data-testid="m-edit-save"
                        className={`${smallBtn} bg-[#111414] text-white`}>Save</button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[13px] font-medium text-[#111414]">{longDate(m.date)}</div>
                      {confirmDeleteId === m.id ? (
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => setConfirmDeleteId(null)} className={`${smallBtn} text-[#555A58]`}>Cancel</button>
                          <button type="button" data-testid="m-delete-confirm"
                            onClick={() => { onChangeMeasurements(deleteById(logs, m.id)); setConfirmDeleteId(null); }}
                            className={`${smallBtn} bg-[#B4341A] text-white`}>Delete</button>
                        </div>
                      ) : (
                        <div className="flex items-center">
                          <button type="button" onClick={() => startEdit(m)} data-testid="m-row-edit" className={`${smallBtn} text-[#555A58]`}>Edit</button>
                          <button type="button" onClick={() => { setConfirmDeleteId(m.id); setEditId(null); }} data-testid="m-row-delete"
                            className={`${smallBtn} text-[#B4341A]`}>Delete</button>
                        </div>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono-num text-[12px] text-[#555A58]">
                      {MEASUREMENT_KEYS.filter((k) => m[k] != null).map((k) => (
                        <span key={k}>{MEASUREMENT_LABELS[k]} <span className="font-semibold text-[#111414]">{(m[k] as number).toFixed(1)}</span></span>
                      ))}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
