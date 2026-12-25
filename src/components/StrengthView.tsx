import { useMemo, useRef, useState } from "react";
import type { WorkoutSession } from "../types";
import { formatShortDate, toDateKey } from "../lib/date";
import { chartScale, dayIndex } from "../lib/progress";
import {
  collectStrengthExercises,
  filterStrengthRange,
  strengthPRs,
  type StrengthRange,
  type StrengthSession,
} from "../lib/strength";

const RANGES: StrengthRange[] = ["30D", "90D", "ALL"];
const kickerCls = "text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A8F8D]";

function longDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

function kg(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function StrengthView({ workouts }: { workouts: WorkoutSession[] }) {
  const today = toDateKey();
  const exercises = useMemo(() => collectStrengthExercises(workouts), [workouts]);
  const [picked, setPicked] = useState<string | null>(null);
  const [range, setRange] = useState<StrengthRange>("90D");

  if (exercises.length === 0) {
    return (
      <section className="dz-card p-[15px]" data-testid="strength-empty">
        <h2 className={kickerCls}>Strength</h2>
        <p className="mt-2 text-[13px] leading-snug text-[#555A58]">
          No weighted lifts logged yet. Tick off sets with a weight in the Gym tab and they show up here.
        </p>
      </section>
    );
  }

  const current = exercises.find((e) => e.key === picked) ?? exercises[0];
  const visible = filterStrengthRange(current.sessions, range, today);
  const prs = strengthPRs(current.sessions);

  return (
    <>
      <section className="dz-card p-[15px]" data-testid="strength-card">
        <div className="flex items-center justify-between gap-3">
          <h2 className={kickerCls}>Exercise</h2>
          <span className="font-mono-num text-[11px] text-[#8A8F8D]">{current.sessions.length} session{current.sessions.length === 1 ? "" : "s"}</span>
        </div>
        <select aria-label="Exercise" data-testid="strength-select" value={current.key} onChange={(e) => setPicked(e.target.value)}
          className="mt-2 w-full rounded-[10px] border border-[rgba(17,20,20,0.12)] bg-[#F5F3EE] px-3 py-2.5 font-semibold text-[#111414] focus:border-[#111414] focus:outline-none">
          {exercises.map((e) => (
            <option key={e.key} value={e.key}>{e.name}</option>
          ))}
        </select>

        {prs && (
          <div className="mt-3 grid grid-cols-3 gap-2" data-testid="strength-prs">
            <Pr label="Heaviest set" value={`${kg(prs.heaviestWeight)} × ${prs.heaviestReps}`} sub={formatShortDate(prs.heaviestDate)} testId="pr-heaviest" />
            <Pr label="Best est. 1RM" value={`${prs.best1rm.toFixed(1)} kg`} sub={formatShortDate(prs.best1rmDate)} testId="pr-1rm" />
            <Pr label="Best volume" value={`${prs.bestVolume.toLocaleString("en-US")} kg`} sub={formatShortDate(prs.bestVolumeDate)} testId="pr-volume" />
          </div>
        )}
      </section>

      <section className="dz-card p-[15px]" data-testid="strength-chart-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className={kickerCls}>Progression</h2>
          <div className="flex rounded-[9px] bg-[#E9E6DF] p-[2px]" role="group" aria-label="Strength range">
            {RANGES.map((r) => (
              <button key={r} type="button" data-testid={`strength-range-${r}`} aria-pressed={range === r} onClick={() => setRange(r)}
                className={"rounded-[7px] px-2.5 py-1 font-mono-num text-[11px] " + (range === r ? "bg-white font-semibold text-[#111414] shadow-[0_1px_2px_rgba(17,20,20,0.06)]" : "font-medium text-[#555A58]")}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <StrengthChart sessions={visible} total={current.sessions.length} range={range} today={today} resetKey={current.key + range} />
        <div className="mt-2 flex items-center gap-4 text-[11px] text-[#555A58]" data-testid="strength-legend">
          <span className="flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full border-[1.5px] border-[#111414] bg-white" />Best weight</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-[2.5px] w-4 rounded-full bg-[#E85D26]" />Est. 1RM</span>
        </div>
      </section>
    </>
  );
}

function Pr({ label, value, sub, testId }: { label: string; value: string; sub: string; testId: string }) {
  return (
    <div className="min-w-0 rounded-[12px] bg-[#F5F3EE] px-2.5 py-2">
      <div className="truncate text-[10px] font-medium text-[#555A58]">{label}</div>
      <div className="mt-0.5 truncate font-mono-num text-[15px] font-semibold text-[#111414]" data-testid={testId}>{value}</div>
      <div className="font-mono-num text-[10px] text-[#8A8F8D]">{sub}</div>
    </div>
  );
}

function StrengthChart({ sessions, total, range, today, resetKey }: { sessions: StrengthSession[]; total: number; range: StrengthRange; today: string; resetKey: string }) {
  const [sel, setSel] = useState<{ key: string; date: string } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const W = 340, H = 200, padL = 36, padR = 12, padT = 14, padB = 24;

  if (sessions.length === 0) {
    return (
      <div className="mt-3 flex h-[170px] items-center justify-center rounded-[12px] bg-[#F5F3EE] px-6 text-center" data-testid="strength-chart-empty">
        <p className="text-[13px] text-[#555A58]">
          {total === 0 ? "No sessions yet." : `No sessions in the last ${range.replace("D", " days")}. Try ALL.`}
        </p>
      </div>
    );
  }

  const days = sessions.map((s) => dayIndex(s.date));
  if (range !== "ALL") {
    const n = range === "30D" ? 30 : 90;
    days.push(dayIndex(today), dayIndex(today) - (n - 1));
  }
  const values = sessions.flatMap((s) => [s.bestWeight, s.est1rm]);
  const sc = chartScale(days, values);
  const x = (d: number) => padL + ((d - sc.minDay) / (sc.maxDay - sc.minDay)) * (W - padL - padR);
  const y = (v: number) => padT + (1 - (v - sc.yMin) / (sc.yMax - sc.yMin)) * (H - padT - padB);
  const path = (get: (s: StrengthSession) => number) =>
    sessions.map((s, i) => `${i ? "L" : "M"}${x(dayIndex(s.date)).toFixed(1)} ${y(get(s)).toFixed(1)}`).join(" ");
  const selected = sel && sel.key === resetKey ? sessions.find((s) => s.date === sel.date) ?? null : null;
  const tickDays = [sc.minDay, Math.round((sc.minDay + sc.maxDay) / 2), sc.maxDay];
  const dayToKey = (d: number) => new Date(d * 86400000).toISOString().slice(0, 10);

  function pick(clientX: number) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * W;
    let best = sessions[0];
    let bestDist = Infinity;
    for (const s of sessions) {
      const dist = Math.abs(x(dayIndex(s.date)) - vx);
      if (dist < bestDist) { bestDist = dist; best = s; }
    }
    setSel({ key: resetKey, date: best.date });
  }

  return (
    <div className="mt-3">
      <div className="mb-1 flex min-h-[34px] items-center text-[11.5px] text-[#555A58]" data-testid="strength-readout">
        {selected ? (
          <span className="font-mono-num leading-snug">
            <span className="block">{longDate(selected.date)}</span>
            <span className="block"><span className="font-semibold text-[#111414]">{kg(selected.bestWeight)} kg × {selected.bestReps}</span>
            {" "}· 1RM <span className="font-semibold text-[#E85D26]">{selected.est1rm.toFixed(1)}</span>
            <span className="whitespace-nowrap"> · vol {selected.volume.toLocaleString("en-US")} kg</span>
          </span>
          </span>
        ) : sessions.length === 1 ? (
          <span className="font-mono-num">One session so far: {kg(sessions[0].bestWeight)} kg × {sessions[0].bestReps}</span>
        ) : (
          <span>Tap the chart to read a session.</span>
        )}
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full touch-pan-y select-none" role="img"
        aria-label="Strength progression chart" data-testid="strength-chart"
        onPointerDown={(e) => pick(e.clientX)} onPointerMove={(e) => { if (e.buttons) pick(e.clientX); }}>
        {sc.ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="rgba(17,20,20,0.08)" strokeWidth="1" />
            <text x={padL - 6} y={y(t) + 3.5} textAnchor="end" fontSize="10" fill="#8A8F8D" style={{ fontFamily: "var(--font-mono)" }}>{kg(t)}</text>
          </g>
        ))}
        {sessions.length > 1 && (
          <path d={path((s) => s.est1rm)} fill="none" stroke="#E85D26" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" data-testid="strength-1rm-line" />
        )}
        {sessions.length > 1 && (
          <path d={path((s) => s.bestWeight)} fill="none" stroke="#111414" strokeWidth="1.6" strokeLinejoin="round" data-testid="strength-weight-line" />
        )}
        {sessions.map((s) => (
          <g key={s.date}>
            <circle cx={x(dayIndex(s.date))} cy={y(s.est1rm)} r={selected?.date === s.date ? 3.6 : 2.6} fill="#E85D26" data-testid="strength-1rm-dot" />
            <circle cx={x(dayIndex(s.date))} cy={y(s.bestWeight)} r={selected?.date === s.date ? 4.2 : 3.2} fill="#FFFFFF" stroke="#111414" strokeWidth="1.6" data-testid="strength-weight-dot" />
          </g>
        ))}
        {selected && (
          <line x1={x(dayIndex(selected.date))} x2={x(dayIndex(selected.date))} y1={padT} y2={H - padB} stroke="rgba(17,20,20,0.25)" strokeWidth="1" strokeDasharray="2 3" />
        )}
        {tickDays.map((d, i) => (
          <text key={i} x={x(d)} y={H - 7} textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"} fontSize="10" fill="#8A8F8D" style={{ fontFamily: "var(--font-mono)" }}>
            {formatShortDate(dayToKey(d))}
          </text>
        ))}
      </svg>
    </div>
  );
}
