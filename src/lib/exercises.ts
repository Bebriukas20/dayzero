import type { MuscleGroup } from "../types";
export type { MuscleGroup };

export interface MuscleGroupMeta {
  id: MuscleGroup;
  label: string;
  short: string;
}

export interface ExerciseLibraryItem {
  name: string;
  group: MuscleGroup;
}

export const MUSCLE_GROUPS: MuscleGroupMeta[] = [
  { id: "legs", label: "Legs", short: "Legs" },
  { id: "glutes", label: "Glutes", short: "Glutes" },
  { id: "chest", label: "Chest", short: "Chest" },
  { id: "back", label: "Back", short: "Back" },
  { id: "shoulders", label: "Shoulders", short: "Shoulders" },
  { id: "biceps", label: "Biceps", short: "Biceps" },
  { id: "triceps", label: "Triceps", short: "Triceps" },
  { id: "abs", label: "Abs / Core", short: "Abs" },
  { id: "fight", label: "Fight / Power", short: "Fight" },
  { id: "cardio", label: "Cardio", short: "Cardio" },
];

export const EXERCISE_LIBRARY: ExerciseLibraryItem[] = [
  // Legs (15)
  { name: "Back Squat", group: "legs" },
  { name: "Front Squat", group: "legs" },
  { name: "Hack Squat", group: "legs" },
  { name: "Leg Press", group: "legs" },
  { name: "Romanian Deadlift", group: "legs" },
  { name: "Conventional Deadlift", group: "legs" },
  { name: "Bulgarian Split Squat", group: "legs" },
  { name: "Walking Lunges", group: "legs" },
  { name: "Leg Extension", group: "legs" },
  { name: "Seated Leg Curl", group: "legs" },
  { name: "Lying Leg Curl", group: "legs" },
  { name: "Standing Calf Raise", group: "legs" },
  { name: "Seated Calf Raise", group: "legs" },
  { name: "Adductor Machine", group: "legs" },
  { name: "Abductor Machine", group: "legs" },

  // Glutes (6)
  { name: "Barbell Hip Thrust", group: "glutes" },
  { name: "Glute Bridge", group: "glutes" },
  { name: "Cable Kickback", group: "glutes" },
  { name: "Dumbbell Step-Ups", group: "glutes" },
  { name: "Sumo Deadlift", group: "glutes" },
  { name: "Back Extension", group: "glutes" },

  // Chest (8)
  { name: "Bench Press", group: "chest" },
  { name: "Incline Bench Press", group: "chest" },
  { name: "Incline DB Press", group: "chest" },
  { name: "Flat DB Press", group: "chest" },
  { name: "Pec Deck / Chest Fly", group: "chest" },
  { name: "Cable Fly", group: "chest" },
  { name: "Chest Dips", group: "chest" },
  { name: "Push-Ups", group: "chest" },

  // Back (9)
  { name: "Pull-Ups", group: "back" },
  { name: "Chin-Ups", group: "back" },
  { name: "Lat Pulldown", group: "back" },
  { name: "Barbell Row", group: "back" },
  { name: "Seated Cable Row", group: "back" },
  { name: "Single-Arm DB Row", group: "back" },
  { name: "T-Bar Row", group: "back" },
  { name: "Face Pulls", group: "back" },
  { name: "Straight-Arm Pulldown", group: "back" },

  // Shoulders (7)
  { name: "Overhead Press", group: "shoulders" },
  { name: "DB Shoulder Press", group: "shoulders" },
  { name: "Lateral Raises", group: "shoulders" },
  { name: "Cable Lateral Raises", group: "shoulders" },
  { name: "Rear Delt Fly", group: "shoulders" },
  { name: "Arnold Press", group: "shoulders" },
  { name: "Dumbbell Shrugs", group: "shoulders" },

  // Biceps (7)
  { name: "Barbell Curl", group: "biceps" },
  { name: "Dumbbell Curl", group: "biceps" },
  { name: "Hammer Curl", group: "biceps" },
  { name: "Preacher Curl", group: "biceps" },
  { name: "Incline DB Curl", group: "biceps" },
  { name: "Cable Curl", group: "biceps" },
  { name: "EZ-Bar Curl", group: "biceps" },

  // Triceps (5)
  { name: "Tricep Rope Pushdown", group: "triceps" },
  { name: "Overhead Tricep Extension", group: "triceps" },
  { name: "Skull Crushers", group: "triceps" },
  { name: "Close-Grip Bench Press", group: "triceps" },
  { name: "Tricep Dips", group: "triceps" },

  // Abs / Core (7)
  { name: "Hanging Leg Raises", group: "abs" },
  { name: "Cable Crunch", group: "abs" },
  { name: "Ab Wheel Rollout", group: "abs" },
  { name: "Plank", group: "abs" },
  { name: "Russian Twists", group: "abs" },
  { name: "Pallof Press", group: "abs" },
  { name: "Dead Bug", group: "abs" },

  // Fight / Power (7)
  { name: "Trap Bar Deadlift", group: "fight" },
  { name: "Kettlebell Swings", group: "fight" },
  { name: "Med Ball Slams", group: "fight" },
  { name: "Sled Push", group: "fight" },
  { name: "Box Jumps", group: "fight" },
  { name: "Landmine Press", group: "fight" },
  { name: "Battle Ropes", group: "fight" },

  // Cardio
  { name: "Treadmill Run", group: "cardio" },
  { name: "Incline Treadmill Walk", group: "cardio" },
  { name: "StairMaster", group: "cardio" },
  { name: "Rowing Machine", group: "cardio" },
  { name: "Air / Assault Bike", group: "cardio" },
  { name: "Stationary Bike", group: "cardio" },
  { name: "Jump Rope", group: "cardio" },
  { name: "Elliptical", group: "cardio" },
  { name: "Hill / Treadmill Sprints", group: "cardio" },
  { name: "Swimming", group: "cardio" },
];

const EXACT_MAP = new Map<string, MuscleGroup>(
  EXERCISE_LIBRARY.map((item) => [item.name.toLowerCase(), item.group])
);

export function getMuscleGroupForExercise(name: string): MuscleGroup {
  const n = name.trim().toLowerCase();
  const exact = EXACT_MAP.get(n);
  if (exact) return exact;

  if (
    /treadmill|stair|stepmill|rowing machine|rower|erg\b|ski ?erg|bike|cycling|spinning|assault|jump rope|skipping|elliptical|sprint|swim|\brun\b|running|jog|cardio|incline walk/.test(n) ||
    (/\bwalk\b|walking/.test(n) && !/lunge|carry|farmer/.test(n))
  ) {
    return "cardio";
  }

  if (/glute|hip thrust|kickback|step-up|sumo/.test(n)) return "glutes";
  if (/squat|leg |lunge|calf|adductor|abductor|rdl|romanian|deadlift/.test(n)) return "legs";
  if (/bench|chest|pec|push-up|pushup|fly/.test(n)) return "chest";
  if (/row|pulldown|pull-up|pullup|chin-up|lat |face pull/.test(n)) return "back";
  if (/shoulder|overhead|lateral|delt|arnold|shrug|ohp/.test(n)) return "shoulders";
  if (/bicep|curl/.test(n)) return "biceps";
  if (/tricep|pushdown|skull|dip/.test(n)) return "triceps";
  if (/ab |abs|crunch|plank|core|twist|pallof|dead bug|leg raise/.test(n)) return "abs";
  if (/kettlebell|sled|box jump|slam|rope|landmine|trap bar|bag|spar/.test(n)) return "fight";
  return "legs";
}

export function getMuscleGroupLabel(group: MuscleGroup): string {
  return MUSCLE_GROUPS.find((g) => g.id === group)?.short ?? group;
}

export function isCardioExercise(name: string, category?: MuscleGroup): boolean {
  if (category) return category === "cardio";
  return getMuscleGroupForExercise(name) === "cardio";
}

export interface CardioInclineMeta {
  short: string;
  label: string;
  unit: string;
  placeholder: string;
}

export function getCardioInclineMeta(name: string): CardioInclineMeta {
  const n = name.trim().toLowerCase();
  if (/treadmill|walk|run|jog|sprint|hill|incline/.test(n)) {
    return { short: "Incl %", label: "Incline (%)", unit: "%", placeholder: "12" };
  }
  if (/stair|step|bike|cycling|spinning|elliptical|row|erg|ski|assault/.test(n)) {
    return { short: "Level", label: "Level", unit: "lvl", placeholder: "8" };
  }
  return { short: "Incl/Lvl", label: "Incline / Level", unit: "", placeholder: "—" };
}
