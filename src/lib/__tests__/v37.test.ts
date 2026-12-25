import { describe, expect, it } from "vitest";
import {
  chartScale,
  filterRange,
  measurementSnapshot,
  parseCmInput,
  parseWeightInput,
  rollingAverage,
  summarizeWeights,
  updateWeight,
  upsertMeasurement,
  upsertWeight,
  withRollingAverage,
} from "../progress";
import { createEmptyAppData, exportBackupJson, parseBackupJson } from "../storage";
import type { WeightLog } from "../../types";

const w = (date: string, weightKg: number): WeightLog => ({ id: "wt_" + date, date, weightKg });

describe("v3.7 decimal input", () => {
  it("accepts Norwegian comma decimals", () => {
    expect(parseWeightInput("84,2")).toBe(84.2);
    expect(parseWeightInput("84.25")).toBe(84.3);
    expect(parseWeightInput(" 85 ")).toBe(85);
    expect(parseCmInput("91,5")).toBe(91.5);
  });
  it("rejects junk and out-of-range values", () => {
    expect(parseWeightInput("")).toBeNull();
    expect(parseWeightInput("abc")).toBeNull();
    expect(parseWeightInput("5")).toBeNull();
    expect(parseWeightInput("450")).toBeNull();
    expect(parseCmInput("2")).toBeNull();
  });
});

describe("v3.7 upsert by date", () => {
  it("replaces the entry for an existing date and keeps one per day", () => {
    let logs = upsertWeight([], w("2026-12-20", 85));
    logs = upsertWeight(logs, w("2026-12-21", 84.8));
    logs = upsertWeight(logs, { id: "new", date: "2026-12-20", weightKg: 84.6 });
    expect(logs).toHaveLength(2);
    expect(logs[0]).toMatchObject({ date: "2026-12-20", weightKg: 84.6 });
  });
  it("sorts chronologically", () => {
    const logs = upsertWeight(upsertWeight([], w("2026-12-22", 84)), w("2026-12-19", 86));
    expect(logs.map((l) => l.date)).toEqual(["2026-12-19", "2026-12-22"]);
  });
  it("editing onto another logged date replaces that date", () => {
    const logs = [w("2026-12-20", 85), w("2026-12-21", 84.8)];
    const next = updateWeight(logs, "wt_2026-12-21", { date: "2026-12-20", weightKg: 84.5 });
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ id: "wt_2026-12-21", date: "2026-12-20", weightKg: 84.5 });
  });
});

describe("v3.7 7-day rolling average", () => {
  it("is null with no entries", () => {
    expect(rollingAverage([], "2026-12-25")).toBeNull();
    expect(withRollingAverage([])).toEqual([]);
  });
  it("equals the single value with one entry", () => {
    expect(rollingAverage([w("2026-12-25", 84.2)], "2026-12-25")).toBe(84.2);
  });
  it("uses a true 7-calendar-day window across gaps", () => {
    const logs = [
      w("2026-12-10", 90), // outside window ending 12-20
      w("2026-12-14", 86), // 12-20 minus 6 = 12-14, included
      w("2026-12-17", 85),
      w("2026-12-20", 84),
      w("2026-12-21", 80), // after the date, excluded
    ];
    expect(rollingAverage(logs, "2026-12-20")).toBe(85);
  });
  it("excludes the day exactly 7 days earlier", () => {
    const logs = [w("2026-12-13", 100), w("2026-12-14", 80), w("2026-12-20", 82)];
    expect(rollingAverage(logs, "2026-12-20")).toBe(81);
  });
  it("attaches avg7 to every point", () => {
    const pts = withRollingAverage([w("2026-12-20", 84), w("2026-12-19", 86)]);
    expect(pts.map((p) => p.avg7)).toEqual([86, 85]);
  });
});

describe("v3.7 range filtering", () => {
  const logs = [w("2026-10-01", 90), w("2026-12-01", 87), w("2026-12-12", 86), w("2026-12-20", 85), w("2026-12-25", 84)];
  it("14D includes today and the 13 days before", () => {
    expect(filterRange(logs, "14D", "2026-12-25").map((l) => l.date)).toEqual(["2026-12-12", "2026-12-20", "2026-12-25"]);
  });
  it("30D and 90D", () => {
    expect(filterRange(logs, "30D", "2026-12-25").map((l) => l.date)).toEqual(["2026-12-01", "2026-12-12", "2026-12-20", "2026-12-25"]);
    expect(filterRange(logs, "90D", "2026-12-25")).toHaveLength(5);
  });
  it("ALL returns everything sorted", () => {
    expect(filterRange([...logs].reverse(), "ALL", "2026-12-25")).toHaveLength(5);
  });
  it("empty input", () => {
    expect(filterRange([], "14D", "2026-12-25")).toEqual([]);
  });
});

describe("v3.7 summary deltas", () => {
  it("empty", () => {
    expect(summarizeWeights([])).toEqual({ latest: null, first: null, avg7: null, delta7: null, deltaStart: null, toGoal: null });
  });
  it("one entry has no deltas", () => {
    const s = summarizeWeights([w("2026-12-25", 84.2)], 80);
    expect(s.delta7).toBeNull();
    expect(s.deltaStart).toBeNull();
    expect(s.avg7).toBe(84.2);
    expect(s.toGoal).toBe(-4.2);
  });
  it("vs 7 days ago uses the latest entry on or before latest-7, vs start uses the first", () => {
    const logs = [w("2026-12-01", 88), w("2026-12-15", 86), w("2026-12-17", 85.5), w("2026-12-24", 84.9)];
    const s = summarizeWeights(logs);
    expect(s.latest?.date).toBe("2026-12-24");
    expect(s.delta7).toBe(-0.6); // 84.9 - 85.5 on 12-17 (latest minus 7 days)
    expect(s.deltaStart).toBe(-3.1);
  });
  it("vs 7 days ago is null when nothing is old enough", () => {
    expect(summarizeWeights([w("2026-12-22", 85), w("2026-12-25", 84.6)]).delta7).toBeNull();
  });
});

describe("v3.7 measurements", () => {
  it("merges same-date entries, new values win", () => {
    let logs = upsertMeasurement([], { id: "a", date: "2026-12-20", waistCm: 92, chestCm: 104 });
    logs = upsertMeasurement(logs, { id: "b", date: "2026-12-20", waistCm: 91.5 });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ id: "a", waistCm: 91.5, chestCm: 104 });
  });
  it("snapshot gives latest value and delta vs previous recorded value", () => {
    const snap = measurementSnapshot([
      { id: "a", date: "2026-12-01", waistCm: 94, armsCm: 38 },
      { id: "b", date: "2026-12-10", waistCm: 92.5 },
      { id: "c", date: "2026-12-20", chestCm: 103 },
    ]);
    expect(snap.waistCm).toEqual({ value: 92.5, date: "2026-12-10", delta: -1.5 });
    expect(snap.armsCm).toEqual({ value: 38, date: "2026-12-01", delta: null });
    expect(snap.chestCm.value).toBe(103);
    expect(snap.thighsCm).toEqual({ value: null, date: null, delta: null });
  });
});

describe("v3.7 chart scale", () => {
  it("includes the goal and produces ticks", () => {
    const sc = chartScale([10, 20], [84, 85], 80);
    expect(sc.yMin).toBeLessThanOrEqual(80);
    expect(sc.yMax).toBeGreaterThanOrEqual(85);
    expect(sc.ticks.length).toBeGreaterThan(1);
  });
  it("handles a single point", () => {
    const sc = chartScale([5], [84]);
    expect(sc.minDay).toBeLessThan(5);
    expect(sc.maxDay).toBeGreaterThan(5);
    expect(sc.yMax - sc.yMin).toBeGreaterThanOrEqual(2);
  });
});

describe("v3.7 storage + backup", () => {
  it("fresh data has empty progress lists", () => {
    const d = createEmptyAppData();
    expect(d.weightLogs).toEqual([]);
    expect(d.measurementLogs).toEqual([]);
    expect(d.goalWeightKg).toBeUndefined();
  });
  it("older backups without progress fields still load", () => {
    const legacy = { version: 1, settings: { targets: { kcal: 2000, protein: 150, carbs: 200, fat: 70 }, geminiApiKey: "" }, foods: [], foodLogs: [], workouts: [] };
    const d = parseBackupJson(JSON.stringify(legacy));
    expect(d.weightLogs).toEqual([]);
    expect(d.measurementLogs).toEqual([]);
    expect(d.settings.targets.kcal).toBe(2000);
  });
  it("round-trips progress data and drops invalid rows / duplicate dates", () => {
    const d = createEmptyAppData();
    d.weightLogs = [w("2026-12-20", 85), w("2026-12-21", 84.8)];
    d.goalWeightKg = 80;
    d.measurementLogs = [{ id: "m1", date: "2026-12-20", waistCm: 91.5 }];
    const back = parseBackupJson(exportBackupJson(d));
    expect(back.weightLogs).toHaveLength(2);
    expect(back.goalWeightKg).toBe(80);
    expect(back.measurementLogs?.[0].waistCm).toBe(91.5);

    const messy = parseBackupJson(JSON.stringify({
      ...d,
      weightLogs: [w("2026-12-20", 85), { id: "x", date: "2026-12-20", weightKg: 84 }, { id: "bad", date: "nope", weightKg: 80 }, { id: "neg", date: "2026-12-22", weightKg: -3 }],
      measurementLogs: [{ id: "e", date: "2026-12-20" }, { id: "ok", date: "2026-12-21", thighsCm: 58 }],
      goalWeightKg: -1,
    }));
    expect(messy.weightLogs).toHaveLength(1);
    expect(messy.weightLogs?.[0].weightKg).toBe(84);
    expect(messy.measurementLogs).toHaveLength(1);
    expect(messy.goalWeightKg).toBeUndefined();
  });
});
