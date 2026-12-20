import type { AppData, DatePlan, FightActivityType, WorkoutTemplate } from "../types";
import { getWeekdayKey } from "./planner";

export type PlanSource = "date" | "weekly" | "none";

export interface ResolvedPlan {
  plan: DatePlan | null;
  source: PlanSource;
}

const FIGHT_IDS: FightActivityType[] = ["sparring", "bag_work", "grappling", "conditioning", "cardio"];

/** A date-specific plan wins over the repeating Mon–Sun schedule. */
export function resolvePlanForDate(
  dateKey: string,
  data: Pick<AppData, "weeklySchedule"> & { datePlans?: AppData["datePlans"] }
): ResolvedPlan {
  const own = data.datePlans?.[dateKey];
  if (own) return { plan: own, source: "date" };
  const tplId = data.weeklySchedule[getWeekdayKey(dateKey)];
  if (tplId) return { plan: { kind: "template", templateId: tplId }, source: "weekly" };
  return { plan: null, source: "none" };
}

export function isTrainingPlan(plan: DatePlan | null): boolean {
  return Boolean(plan && plan.kind !== "off");
}

export function planLabel(plan: DatePlan | null, templates: WorkoutTemplate[]): string {
  if (!plan) return "Off Day";
  switch (plan.kind) {
    case "template":
      return templates.find((t) => t.id === plan.templateId)?.name ?? "Saved workout";
    case "gym":
      return "Gym";
    case "cardio":
      return "Cardio";
    case "off":
      return "Off Day";
    case "fight": {
      const names: Record<string, string> = {
        sparring: "Sparring",
        bag_work: "Bag Work",
        grappling: "Grappling",
        conditioning: "Conditioning",
        cardio: "Cardio",
      };
      return plan.activity ? `Fight · ${names[plan.activity]}` : "Fight / Cond.";
    }
  }
}

export const PLAN_COLORS = {
  gym: "#88AB62",
  fight: "#DE7E5D",
  cardio: "#6F9EB8",
} as const;

/** Colour family for a planned (not yet done) day, or null for off / nothing. */
export function planColor(plan: DatePlan | null): string | null {
  if (!plan) return null;
  if (plan.kind === "template" || plan.kind === "gym") return PLAN_COLORS.gym;
  if (plan.kind === "fight") return PLAN_COLORS.fight;
  if (plan.kind === "cardio") return PLAN_COLORS.cardio;
  return null;
}

/** Light tint + dashed outline style so planned never looks like completed. */
export function plannedTileStyle(plan: DatePlan | null): { background: string; borderColor: string } | null {
  const c = planColor(plan);
  if (!c) return null;
  return { background: `${c}33`, borderColor: c };
}

export function parseDatePlan(raw: unknown, templateIds: Set<string>): DatePlan | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  switch (o.kind) {
    case "template":
      return typeof o.templateId === "string" && templateIds.has(o.templateId)
        ? { kind: "template", templateId: o.templateId }
        : null;
    case "gym":
    case "cardio":
    case "off":
      return { kind: o.kind };
    case "fight":
      return FIGHT_IDS.includes(o.activity as FightActivityType)
        ? { kind: "fight", activity: o.activity as FightActivityType }
        : { kind: "fight" };
    default:
      return null;
  }
}
