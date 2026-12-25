import { describe, expect, it } from "vitest";
import type { AppSettings, FoodLogEntry, WeightLog, WorkoutSession } from "../../types";
import { addDays } from "../progress";
import { adjustedKcal, applyKcalAdjustment, buildCheckIn, dailyKcalLast7, verdictFor, weeklyWeightTrend } from "../checkin";
import { collectStrengthExercises, epley1rm, filterStrengthRange, strengthPRs } from "../strength";
import {
  addWater,
  getEssentials,
  parseStepsInput,
  parseWaterTargetInput,
  setEssentials,
  showEssentials,
} from "../essentials";
import { createEmptyAppData, exportBackupJson, parseBackupJson, validateAppData } from "../storage";
import { fitWithin, isImageFile, sortPhotosNewestFirst } from "../photoStore";

const TODAY = "2026-12-25";

function food(date: string, kcal: number, id = date + kcal): FoodLogEntry {
  return { id, date, name: "Meal", grams: 100, kcal, protein: 0, carbs: 0, fat: 0, loggedAt: "" };
}
function wt(date: string, weightKg: number): WeightLog {
  return { id: "w" + date, date, weightKg };
}
function foodsOn(daysAgo: number[], kcal = 2000) {
  return daysAgo.map((d) => food(addDays(TODAY, -d), kcal));
}
/** Weigh-ins: previous week avg and current week avg. */
function weightsTrend(prev: number, cur: number): WeightLog[] {
  return [wt(addDays(TODAY, -12), prev), wt(addDays(TODAY, -9), prev), wt(addDays(TODAY, -7), prev),
    wt(addDays(TODAY, -4), cur), wt(addDays(TODAY, -2), cur), wt(addDays(TODAY, 0), cur)];
}

describe("weekly check-in", () => {
  it("counts only days with kcal > 0 in the last 7 days", () => {
    const logs = [...foodsOn([0, 1, 3]), food(addDays(TODAY, -2), 0), food(addDays(TODAY, -8), 1800)];
    expect(dailyKcalLast7(logs, TODAY).map((d) => d.date)).toEqual([addDays(TODAY, -3), addDays(TODAY, -1), TODAY]);
  });

  it("is not ready with fewer than 3 food days or fewer than 3 weigh-ins", () => {
    const a = buildCheckIn(foodsOn([0, 1]), weightsTrend(85, 84.5), "cut", 2200, TODAY);
    expect(a.status).toBe("not_ready");
    if (a.status === "not_ready") expect(a.message).toContain("1 more day of food");
    const b = buildCheckIn(foodsOn([0, 1, 2, 3]), [wt(TODAY, 85), wt(addDays(TODAY, -1), 85)], "cut", 2200, TODAY);
    expect(b.status).toBe("not_ready");
    if (b.status === "not_ready") expect(b.message).toContain("1 more weigh-in");
  });

  it("compares current 7-day average with the previous 7-day average", () => {
    const r = weeklyWeightTrend(weightsTrend(85, 84.5), TODAY);
    expect(r.trend).toBe(-0.5);
    expect(r.weighIns).toBe(6);
  });

  it("falls back to earliest vs latest scaled to a week when sparse", () => {
    // Previous week present: average vs average.
    const logs = [wt(addDays(TODAY, -8), 85), wt(addDays(TODAY, -4), 84.8), wt(TODAY, 84.6)];
    expect(weeklyWeightTrend(logs, TODAY).trend).toBeCloseTo(-0.3, 1);
    // All within the last 7 days: earliest vs latest scaled to a week (4 days, -0.4 kg -> -0.7/wk).
    const sparse = [wt(addDays(TODAY, -4), 85), wt(addDays(TODAY, -2), 84.8), wt(TODAY, 84.6)];
    expect(weeklyWeightTrend(sparse, TODAY).trend).toBeCloseTo(-0.7, 1);
  });

  it("cut verdicts", () => {
    expect(verdictFor("cut", -0.5, 2000, 2200)).toMatchObject({ tone: "ok", adjustKcal: 0 });
    expect(verdictFor("cut", -1.0, 1800, 2200).adjustKcal).toBe(150);
    expect(verdictFor("cut", 0.1, 2400, 2200).adjustKcal).toBe(-150);
    expect(verdictFor("cut", -0.2, 2200, 2200).adjustKcal).toBe(0);
  });

  it("maintain verdicts", () => {
    expect(verdictFor("maintain", 0.1, 2300, 2300).tone).toBe("ok");
    expect(verdictFor("maintain", -0.4, 2000, 2300).adjustKcal).toBe(150);
    expect(verdictFor("maintain", 0.3, 2600, 2300).adjustKcal).toBe(-150);
  });

  it("bulk verdicts", () => {
    expect(verdictFor("bulk", 0.3, 2800, 2800).tone).toBe("ok");
    expect(verdictFor("bulk", 0.8, 3200, 2800).adjustKcal).toBe(-150);
    expect(verdictFor("bulk", -0.1, 2500, 2800).adjustKcal).toBe(150);
  });

  it("custom stays informational unless intake and weight clearly agree", () => {
    expect(verdictFor("custom", 0.1, 2300, 2300).adjustKcal).toBe(0);
    expect(verdictFor("custom", 0.7, 2900, 2300).adjustKcal).toBe(-150);
    expect(verdictFor("custom", -0.7, 1800, 2300).adjustKcal).toBe(150);
    expect(verdictFor("custom", 0.7, 2300, 2300).adjustKcal).toBe(0);
  });

  it("builds a ready check-in with avg kcal and day count", () => {
    const c = buildCheckIn(foodsOn([0, 1, 2, 3, 4, 5], 2100), weightsTrend(85, 85.1), "cut", 2200, TODAY);
    expect(c.status).toBe("ready");
    if (c.status === "ready") {
      expect(c.avgKcal).toBe(2100);
      expect(c.foodDays).toBe(6);
      expect(c.trendPerWeek).toBe(0.1);
      expect(c.adjustKcal).toBe(-150);
    }
  });

  it("clamps adjusted kcal at 1200 and applies only through the explicit call", () => {
    expect(adjustedKcal(1300, -150)).toBe(1200);
    expect(adjustedKcal(1200, -150)).toBe(1200);
    expect(adjustedKcal(2200, 150)).toBe(2350);
    const s: AppSettings = {
      targets: { kcal: 1250, protein: 120, carbs: 120, fat: 35 },
      geminiApiKey: "",
      nutritionGoal: "cut",
      splitTrainingTargets: true,
      trainingTargets: { kcal: 1300, protein: 120, carbs: 120, fat: 35 },
      offDayTargets: { kcal: 1100, protein: 110, carbs: 100, fat: 30 },
    };
    const next = applyKcalAdjustment(s, -150);
    expect(next.targets.kcal).toBe(1200);
    expect(next.trainingTargets?.kcal).toBe(1200);
    expect(next.offDayTargets?.kcal).toBe(1200);
    expect(next.targets.protein + next.targets.carbs).toBeGreaterThan(0);
    expect(s.targets.kcal).toBe(1250);
  });
});

// ---------- strength ----------

let sid = 0;
function session(date: string, exercises: WorkoutSession["exercises"], completed = true): WorkoutSession {
  return { id: "s" + sid++, date, exercises, completed, updatedAt: "" };
}
function ex(name: string, sets: Array<[number, number, boolean?]>, extra: Partial<WorkoutSession["exercises"][number]> = {}) {
  return {
    id: "e" + sid++,
    name,
    sets: sets.map(([w, r, c]) => ({ id: "st" + sid++, weightKg: w, reps: r, ...(c === undefined ? { completed: true } : c ? { completed: true } : { completed: false }) })),
    ...extra,
  };
}

describe("strength progress", () => {
  it("Epley 1RM", () => {
    expect(epley1rm(100, 1)).toBe(100);
    expect(epley1rm(100, 5)).toBeCloseTo(116.7, 1);
    expect(epley1rm(0, 5)).toBe(0);
  });

  it("sorts by most-logged sessions and excludes bodyweight, cardio and unticked sets", () => {
    const ws = [
      session("2026-12-01", [ex("Bench Press", [[80, 5]]), ex("Pull Up", [[0, 10]]), ex("Treadmill", [[0, 0]], { trackingType: "cardio", category: "cardio" })]),
      session("2026-12-03", [ex("Bench Press", [[82.5, 5]]), ex("Back Squat", [[120, 3]])]),
      session("2026-12-05", [ex("bench press", [[85, 3]]), ex("Back Squat", [[122.5, 3]])]),
      session("2026-12-06", [ex("Deadlift", [[140, 3, false]])], false),
    ];
    const list = collectStrengthExercises(ws);
    expect(list.map((e) => e.name.toLowerCase())).toEqual(["bench press", "back squat"]);
    expect(list[0].sessions.length).toBe(3);
  });

  it("computes best weight, best est 1RM and session volume", () => {
    const ws = [session("2026-12-01", [ex("Bench Press", [[80, 8], [85, 3], [70, 10]])])];
    const [b] = collectStrengthExercises(ws);
    const s = b.sessions[0];
    expect(s.bestWeight).toBe(85);
    expect(s.bestReps).toBe(3);
    expect(s.est1rm).toBeCloseTo(101.3, 1); // 80 x (1 + 8/30)
    expect(s.volume).toBe(80 * 8 + 85 * 3 + 70 * 10);
    const prs = strengthPRs(b.sessions)!;
    expect(prs.heaviestWeight).toBe(85);
    expect(prs.bestVolume).toBe(1595);
  });

  it("counts ticked sets in an unfinished session", () => {
    const ws = [session("2026-12-01", [ex("Bench Press", [[80, 5, true], [90, 5, false]])], false)];
    const [b] = collectStrengthExercises(ws);
    expect(b.sessions[0].bestWeight).toBe(80);
  });

  it("filters ranges 30D / 90D / ALL", () => {
    const ws = [
      session(addDays(TODAY, -120), [ex("Bench Press", [[70, 5]])]),
      session(addDays(TODAY, -60), [ex("Bench Press", [[75, 5]])]),
      session(addDays(TODAY, -10), [ex("Bench Press", [[80, 5]])]),
    ];
    const [b] = collectStrengthExercises(ws);
    expect(filterStrengthRange(b.sessions, "30D", TODAY).length).toBe(1);
    expect(filterStrengthRange(b.sessions, "90D", TODAY).length).toBe(2);
    expect(filterStrengthRange(b.sessions, "ALL", TODAY).length).toBe(3);
  });
});

// ---------- essentials ----------

describe("daily essentials", () => {
  it("adds water and toggles creatine per date", () => {
    let all = addWater(undefined, TODAY);
    all = addWater(all, TODAY);
    all = setEssentials(all, TODAY, { creatine: true });
    expect(getEssentials(all, TODAY)).toEqual({ waterMl: 500, creatine: true, steps: 0 });
    expect(getEssentials(all, "2026-12-24").waterMl).toBe(0);
    all = setEssentials(all, TODAY, { waterMl: 0, creatine: false });
    expect(all[TODAY]).toBeUndefined();
  });

  it("parses steps with spaces and commas", () => {
    expect(parseStepsInput("8 500")).toBe(8500);
    expect(parseStepsInput("8,500")).toBe(8500);
    expect(parseStepsInput("8.500")).toBe(8500);
    expect(parseStepsInput("12\u00a0345")).toBe(12345);
    expect(parseStepsInput("abc")).toBeNull();
    expect(parseStepsInput("-5")).toBeNull();
    expect(parseWaterTargetInput("3 000")).toBe(3000);
    expect(parseWaterTargetInput("100")).toBeNull();
  });

  it("shows the strip by default and round-trips through backup", () => {
    expect(showEssentials(undefined)).toBe(true);
    expect(showEssentials(false)).toBe(false);
    const data = createEmptyAppData();
    expect(data.settings.showDailyEssentials).toBeUndefined();
    data.dailyEssentials = { [TODAY]: { waterMl: 1250, creatine: true, steps: 8500 } };
    data.settings.waterTargetMl = 3000;
    data.settings.showDailyEssentials = false;
    const back = parseBackupJson(exportBackupJson(data));
    expect(back.dailyEssentials?.[TODAY]).toEqual({ waterMl: 1250, creatine: true, steps: 8500 });
    expect(back.settings.waterTargetMl).toBe(3000);
    expect(back.settings.showDailyEssentials).toBe(false);
  });

  it("loads older backups without essentials", () => {
    const old = validateAppData({ version: 1, settings: { targets: { kcal: 2200, protein: 150, carbs: 220, fat: 75 } }, foods: [], foodLogs: [], workouts: [], weightLogs: [{ id: "a", date: TODAY, weightKg: 84 }] });
    expect(old.dailyEssentials).toEqual({});
    expect(old.settings.waterTargetMl).toBeUndefined();
    expect(old.settings.showDailyEssentials).toBeUndefined();
    expect(old.weightLogs?.length).toBe(1);
  });
});

// ---------- photos ----------

describe("progress photo helpers", () => {
  it("fits within 900px without upscaling", () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 900, height: 675 });
    expect(fitWithin(1000, 3000)).toEqual({ width: 300, height: 900 });
    expect(fitWithin(600, 800)).toEqual({ width: 600, height: 800 });
  });
  it("accepts image files only", () => {
    expect(isImageFile({ type: "image/jpeg" })).toBe(true);
    expect(isImageFile({ type: "", name: "IMG_1.HEIC" })).toBe(true);
    expect(isImageFile({ type: "application/pdf", name: "a.pdf" })).toBe(false);
  });
  it("sorts newest first", () => {
    const s = sortPhotosNewestFirst([
      { date: "2026-12-01", createdAt: "a" },
      { date: "2026-12-20", createdAt: "b" },
      { date: "2026-12-20", createdAt: "c" },
    ]);
    expect(s.map((p) => p.createdAt)).toEqual(["c", "b", "a"]);
  });
});
