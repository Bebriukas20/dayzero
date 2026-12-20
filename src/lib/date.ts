export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toDateKey(dt);
}

export function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatDayHeading(dateKey: string, todayKey: string = toDateKey()): string {
  const short = formatShortDate(dateKey);
  if (dateKey === todayKey) return `Today · ${short}`;
  if (dateKey === shiftDateKey(todayKey, -1)) return `Yesterday · ${short}`;
  if (dateKey === shiftDateKey(todayKey, 1)) return `Tomorrow · ${short}`;
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = dt.toLocaleDateString("en-US", { weekday: "short" });
  return `${weekday} · ${short}`;
}

export function getLocalTimeContext(now: Date = new Date()): {
  localTime: string;
  timeOfDay: "morning" | "midday" | "afternoon" | "evening" | "late night";
} {
  const h = now.getHours();
  const m = String(now.getMinutes()).padStart(2, "0");
  const localTime = `${String(h).padStart(2, "0")}:${m}`;
  let timeOfDay: "morning" | "midday" | "afternoon" | "evening" | "late night" = "evening";
  if (h >= 5 && h < 11) timeOfDay = "morning";
  else if (h >= 11 && h < 14) timeOfDay = "midday";
  else if (h >= 14 && h < 17) timeOfDay = "afternoon";
  else if (h >= 17 && h < 22) timeOfDay = "evening";
  else timeOfDay = "late night";
  return { localTime, timeOfDay };
}

export function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
