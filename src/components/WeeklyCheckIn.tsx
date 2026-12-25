import { useMemo, useState } from "react";
import type { AppSettings, FoodLogEntry, WeightLog } from "../types";
import { toDateKey } from "../lib/date";
import { applyKcalAdjustment, buildCheckIn, formatTrend } from "../lib/checkin";

interface Props {
  foodLogs: FoodLogEntry[];
  weightLogs: WeightLog[];
  settings: AppSettings;
  onUpdateSettings: (s: AppSettings) => void;
}

const GOAL_NAMES = { cut: "Cut", maintain: "Maintain", bulk: "Bulk", custom: "Custom" } as const;

export function WeeklyCheckIn({ foodLogs, weightLogs, settings, onUpdateSettings }: Props) {
  const today = toDateKey();
  const goal = settings.nutritionGoal ?? "custom";
  const check = useMemo(
    () => buildCheckIn(foodLogs, weightLogs, goal, settings.targets.kcal, today),
    [foodLogs, weightLogs, goal, settings.targets.kcal, today]
  );
  const [applied, setApplied] = useState<string | null>(null);

  return (
    <section className="dz-card p-[15px]" data-testid="checkin-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A8F8D]">Weekly check-in</h2>
        <span className="text-[11px] font-medium text-[#555A58]" data-testid="checkin-goal">{GOAL_NAMES[goal]}</span>
      </div>
      {check.status === "not_ready" ? (
        <p className="mt-2 text-[13px] leading-snug text-[#555A58]" data-testid="checkin-empty">{check.message}</p>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="min-w-0 rounded-[12px] bg-[#F5F3EE] px-3 py-2">
              <div className="text-[10px] font-medium text-[#555A58]">Avg daily kcal</div>
              <div className="mt-0.5 font-mono-num text-[17px] font-semibold text-[#111414]" data-testid="checkin-kcal">
                {check.avgKcal.toLocaleString("en-US")}
                <span className="ml-1.5 text-[11px] font-medium text-[#8A8F8D]">{check.foodDays}/7 days</span>
              </div>
            </div>
            <div className="min-w-0 rounded-[12px] bg-[#F5F3EE] px-3 py-2">
              <div className="text-[10px] font-medium text-[#555A58]">7-day weight trend</div>
              <div className="mt-0.5 font-mono-num text-[17px] font-semibold text-[#111414]" data-testid="checkin-trend">{formatTrend(check.trendPerWeek)}</div>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-3">
            <p className="min-w-0 text-[13px] leading-snug text-[#111414]" data-testid="checkin-verdict">{check.verdict}</p>
            {check.adjustKcal !== 0 && (
              applied ? (
                <span className="shrink-0 rounded-[9px] bg-[#EFEDE7] px-2.5 py-1.5 text-[12px] font-semibold text-[#555A58]" data-testid="checkin-applied">{applied}</span>
              ) : (
                <button type="button" data-testid="checkin-apply"
                  onClick={() => {
                    const next = applyKcalAdjustment(settings, check.adjustKcal);
                    onUpdateSettings(next);
                    setApplied(`Applied · ${next.targets.kcal.toLocaleString("en-US")} kcal`);
                  }}
                  className="shrink-0 rounded-[9px] border border-[#E85D26] px-2.5 py-1.5 font-mono-num text-[12px] font-semibold text-[#E85D26] active:bg-[#FBEDE6]">
                  Apply ({check.adjustKcal > 0 ? "+" : "−"}{Math.abs(check.adjustKcal)} kcal)
                </button>
              )
            )}
          </div>
        </>
      )}
    </section>
  );
}
