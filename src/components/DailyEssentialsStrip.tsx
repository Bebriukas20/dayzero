import { useState } from "react";
import type { DailyEssentials } from "../types";
import {
  DEFAULT_WATER_TARGET_ML,
  WATER_STEP_ML,
  formatSteps,
  getEssentials,
  parseStepsInput,
  parseWaterTargetInput,
} from "../lib/essentials";

interface Props {
  date: string;
  all: Record<string, DailyEssentials> | undefined;
  waterTargetMl?: number;
  onPatch: (date: string, patch: Partial<DailyEssentials>) => void;
  onAddWater: (date: string) => void;
  onChangeWaterTarget: (ml: number) => void;
}

type Panel = null | "water" | "steps";

const cellBtn = "flex min-w-0 items-center gap-1.5 rounded-[9px] px-2 py-1.5 text-left active:bg-[#EFEDE7]";
const labelCls = "text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A8F8D]";
const smallBtn = "rounded-[8px] px-2.5 py-1.5 text-[12px] font-semibold";
const fieldCls =
  "min-w-0 flex-1 rounded-[10px] border border-[rgba(17,20,20,0.12)] bg-[#F5F3EE] px-3 py-2 font-mono-num font-semibold text-[#111414] focus:border-[#111414] focus:bg-white focus:outline-none";

function litres(ml: number): string {
  const l = ml / 1000;
  return Number.isInteger(l * 10) ? l.toFixed(1) : l.toFixed(2);
}

export function DailyEssentialsStrip({ date, all, waterTargetMl, onPatch, onAddWater, onChangeWaterTarget }: Props) {
  const e = getEssentials(all, date);
  const target = waterTargetMl && waterTargetMl > 0 ? waterTargetMl : DEFAULT_WATER_TARGET_ML;
  const [panel, setPanel] = useState<Panel>(null);
  const [targetDraft, setTargetDraft] = useState("");
  const [stepsDraft, setStepsDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  function openWater() {
    setPanel((p) => (p === "water" ? null : "water"));
    setTargetDraft(String(target));
    setError(null);
  }
  function openSteps() {
    setPanel((p) => (p === "steps" ? null : "steps"));
    setStepsDraft(e.steps > 0 ? String(e.steps) : "");
    setError(null);
  }
  function saveTarget() {
    const ml = parseWaterTargetInput(targetDraft);
    if (ml == null) {
      setError("Water target must be between 250 and 10,000 ml.");
      return;
    }
    onChangeWaterTarget(ml);
    setPanel(null);
    setError(null);
  }
  function saveSteps() {
    if (!stepsDraft.trim()) {
      onPatch(date, { steps: 0 });
      setPanel(null);
      return;
    }
    const n = parseStepsInput(stepsDraft);
    if (n == null) {
      setError("Enter steps as a whole number, e.g. 8 500.");
      return;
    }
    onPatch(date, { steps: n });
    setPanel(null);
    setError(null);
  }

  const pct = Math.min(100, Math.round((e.waterMl / target) * 100));

  return (
    <section className="dz-card px-1.5 py-1" data-testid="essentials-strip">
      <div className="flex items-stretch gap-0.5">
        <div className="flex min-w-0 flex-[1.7] items-center">
          <button type="button" onClick={openWater} data-testid="water-label" aria-expanded={panel === "water"}
            aria-label="Water, tap to edit target or reset" className="flex min-w-0 flex-1 items-center rounded-[9px] py-1.5 pr-1 pl-1.5 text-left active:bg-[#EFEDE7]">
            <span className="min-w-0">
              <span className={labelCls + " block"}>Water</span>
              <span className="block font-mono-num text-[12.5px] font-semibold whitespace-nowrap text-[#111414]" data-testid="water-value">
                {litres(e.waterMl)}<span className="font-medium text-[#8A8F8D]">/{litres(target)}L</span>
              </span>
              <span className="mt-1 block h-[3px] w-full overflow-hidden rounded-full bg-[#ECEAE3]">
                <span className="block h-full rounded-full bg-[#111414]" style={{ width: pct + "%" }} />
              </span>
            </span>
          </button>
          <button type="button" onClick={() => onAddWater(date)} data-testid="water-add" aria-label={`Add ${WATER_STEP_ML} ml water`}
            className="shrink-0 rounded-[8px] border border-[rgba(17,20,20,0.12)] mr-1 px-1.5 py-1.5 font-mono-num text-[12px] font-semibold text-[#111414] active:bg-[#EFEDE7]">
            +{WATER_STEP_ML}
          </button>
        </div>
        <span className="my-1.5 w-px shrink-0 bg-[rgba(17,20,20,0.085)]" aria-hidden="true" />
        <button type="button" onClick={() => onPatch(date, { creatine: !e.creatine })} data-testid="creatine-toggle"
          aria-pressed={e.creatine}
          className={"my-0.5 flex shrink-0 items-center gap-1 rounded-[9px] px-2 text-[12px] font-semibold " +
            (e.creatine ? "bg-[#111414] text-white" : "text-[#555A58] active:bg-[#EFEDE7]")}>
          Creatine
          {e.creatine && <span aria-hidden="true" className="text-[#E85D26]">✓</span>}
        </button>
        <span className="my-1.5 w-px shrink-0 bg-[rgba(17,20,20,0.085)]" aria-hidden="true" />
        <button type="button" onClick={openSteps} data-testid="steps-button" aria-expanded={panel === "steps"}
          className={cellBtn + " flex-1 justify-end"}>
          <span className="min-w-0 text-right">
            <span className={labelCls + " block"}>Steps</span>
            <span className="block truncate font-mono-num text-[13px] font-semibold text-[#111414]" data-testid="steps-value">
              {e.steps > 0 ? formatSteps(e.steps) : <span className="font-medium text-[#8A8F8D]">Log</span>}
            </span>
          </span>
        </button>
      </div>

      {panel === "water" && (
        <div className="mx-1 mt-1 mb-1.5 rounded-[10px] bg-[#F5F3EE] p-2" data-testid="water-editor">
          <div className="flex items-center gap-2">
            <label className="shrink-0 text-[12px] font-medium text-[#555A58]" htmlFor="water-target">Target ml</label>
            <input id="water-target" type="text" inputMode="numeric" data-testid="water-target-input" value={targetDraft}
              onChange={(ev) => setTargetDraft(ev.target.value)} className={fieldCls} />
            <button type="button" onClick={saveTarget} data-testid="water-target-save" className={smallBtn + " bg-[#111414] text-white"}>Save</button>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <button type="button" data-testid="water-reset" onClick={() => { onPatch(date, { waterMl: 0 }); setPanel(null); }}
              className={smallBtn + " text-[#B4341A]"}>Reset water</button>
            <button type="button" onClick={() => setPanel(null)} className={smallBtn + " text-[#555A58]"}>Close</button>
          </div>
          {error && <p className="mt-1 text-[12px] text-[#B4341A]">{error}</p>}
        </div>
      )}

      {panel === "steps" && (
        <div className="mx-1 mt-1 mb-1.5 rounded-[10px] bg-[#F5F3EE] p-2" data-testid="steps-editor">
          <div className="flex items-center gap-2">
            <label className="shrink-0 text-[12px] font-medium text-[#555A58]" htmlFor="steps-input">Steps</label>
            <input id="steps-input" type="text" inputMode="numeric" enterKeyHint="done" data-testid="steps-input" placeholder="8 500"
              value={stepsDraft} onChange={(ev) => setStepsDraft(ev.target.value)}
              onKeyDown={(ev) => { if (ev.key === "Enter") saveSteps(); }} className={fieldCls} />
            <button type="button" onClick={saveSteps} data-testid="steps-save" className={smallBtn + " bg-[#111414] text-white"}>Save</button>
            <button type="button" onClick={() => setPanel(null)} className={smallBtn + " text-[#555A58]"}>Cancel</button>
          </div>
          {error && <p className="mt-1 text-[12px] text-[#B4341A]">{error}</p>}
        </div>
      )}
    </section>
  );
}
