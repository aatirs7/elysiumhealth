import type { SFSymbol } from "expo-symbols";

/**
 * Aatir's weekly plan, verbatim from aatir_weekly_plan_lifetime.md (Block 1,
 * Week 2, PPL). This is HIS routine, not a generated one: exact exercises,
 * working weights, reps, RPE and rest, for Life Time Ashburn-Sterling.
 *
 * THE RECOVERY RULES ARE HIS, and they are not the same every day:
 *   Lift days (Mon, Tue, Thu, Fri, Sat): lift, then swim easy, then sauna.
 *     NEVER a cold plunge, because cold within hours of lifting blunts the
 *     muscle-building signal.
 *   Rest days (Wed, Sun): swim steady, then cold plunge, then sauna.
 * So the plunge appears on Wednesday and Sunday only. Sauna is 15-20 min,
 * plunge is 3-5 min (not fifteen), swim is 15-20 easy on lift days and 25-30
 * steady on rest days.
 *
 * The warm-up is his: dips, heavy rope pull, farmer carry. No bike, no rower,
 * no stretching-as-cardio. The morning mobility routine is a separate daily
 * non-negotiable, shown on the plan page, not inside the gym flow.
 */

export type StepKind =
  | "strength"
  | "carry"
  | "swim"
  | "sauna"
  | "plunge"
  | "mobility";

export type Phase = "Warm-up" | "Main" | "Recovery";

export interface RoutineStep {
  kind: StepKind;
  name: string;
  /** SF Symbol. The type validates the name at compile time. */
  symbol: SFSymbol;
  /** A glanceable target: "4 × 10", "2 × 45s", "15-20 min". */
  detail: string;
  phase: Phase;
  /** Strength/carry: number of working sets, so the logger lays out rows. */
  sets?: number;
  /** Strength/carry: rep or time target per set ("10", "45s"). */
  reps?: string;
  /** Strength/carry: rest between sets, seconds. Drives the rest timer. */
  restSec?: number;
  /** Working weight as written in the plan ("35 lb ea", "light", "calibrate"). */
  weight?: string;
  /** Target effort, shown small ("7-8"). */
  rpe?: string;
  /** This step supersets with the NEXT one: no rest between the pair. */
  superset?: boolean;
  /** Timed steps (swim, sauna, plunge, mobility): default seconds. */
  durationSec?: number;
  /** One line of coaching, shown under the name. */
  cue: string;
  /** Where to do it, shown small. */
  where?: string;
  /** A structured set (swim), shown as a checklist above the timer. */
  lines?: string[];
}

export interface Session {
  key: string;
  title: string;
  /** The focus, one line. */
  focus: string;
  /** True on rest days: no lifting, recovery only. */
  rest?: boolean;
  steps: RoutineStep[];
}

const STR: SFSymbol = "figure.strengthtraining.traditional";
const FUN: SFSymbol = "figure.strengthtraining.functional";
const DB: SFSymbol = "dumbbell.fill";
const CORE: SFSymbol = "figure.core.training";

/* ---- shared warm-up (same every lift day) ------------------------------- */

const WARMUP: RoutineStep[] = [
  {
    kind: "strength",
    name: "Dips",
    symbol: FUN,
    detail: "4 × 5",
    phase: "Warm-up",
    sets: 4,
    reps: "5",
    restSec: 60,
    weight: "Bodyweight",
    cue: "Controlled, full depth. Light stretch first if you need it.",
    where: "Dip station",
  },
  {
    kind: "carry",
    name: "Heavy rope pull",
    symbol: FUN,
    detail: "2 × 45s",
    phase: "Warm-up",
    sets: 2,
    reps: "45s",
    restSec: 60,
    cue: "Hand over hand. If the rope is taken, 2 × 45s sled or rower.",
    where: "Functional",
  },
  {
    kind: "carry",
    name: "Farmer carry",
    symbol: FUN,
    detail: "2 × 60s",
    phase: "Warm-up",
    sets: 2,
    reps: "60s",
    restSec: 60,
    weight: "30 lb KB",
    cue: "Tall and braced, steady steps.",
    where: "Turf",
  },
];

/* ---- recovery tails ----------------------------------------------------- */

/** Lift days: swim easy, then sauna. No plunge. */
const LIFT_TAIL: RoutineStep[] = [
  {
    kind: "swim",
    name: "Swim",
    symbol: "figure.pool.swim",
    detail: "15-20 min easy",
    phase: "Recovery",
    durationSec: 18 * 60,
    cue: "Easy active recovery. Break stroke whenever you need.",
    where: "Lap pool",
    lines: [
      "Easy 300-400 yd, no clock",
      "2 × 25 warm up, then 50s at a calm pace",
      "Stop and breathe any time",
    ],
  },
  {
    kind: "sauna",
    name: "Sauna",
    symbol: "flame.fill",
    detail: "15 min",
    phase: "Recovery",
    durationSec: 15 * 60,
    cue: "170-190°F. Rehydrate after, more if you sweat hard.",
    where: "Sauna",
  },
];

/** Rest days: swim steady, then cold plunge, then sauna. */
const REST_TAIL: RoutineStep[] = [
  {
    kind: "mobility",
    name: "Morning routine",
    symbol: "figure.flexibility",
    detail: "10-20 min",
    phase: "Warm-up",
    durationSec: 12 * 60,
    cue: "Hips, glutes, thoracic, neck, forearms. Slow and full.",
    where: "Turf",
  },
  {
    kind: "swim",
    name: "Swim",
    symbol: "figure.pool.swim",
    detail: "25-30 min steady",
    phase: "Recovery",
    durationSec: 27 * 60,
    cue: "Steady conditioning pace, breathing focus.",
    where: "Lap pool",
    lines: [
      "Warm up: 4 × 25 easy, rest :20",
      "Main: 6-8 × 50 steady, rest :30",
      "Cool down: 2 × 25 easy",
    ],
  },
  {
    kind: "plunge",
    name: "Cold plunge",
    symbol: "snowflake",
    detail: "3-5 min",
    phase: "Recovery",
    durationSec: 4 * 60,
    cue: "After the swim. Build tolerance, steady breath. Rest days only.",
    where: "Cold plunge",
  },
  {
    kind: "sauna",
    name: "Sauna",
    symbol: "flame.fill",
    detail: "15 min",
    phase: "Recovery",
    durationSec: 15 * 60,
    cue: "Finish warm. Rehydrate after.",
    where: "Sauna",
  },
];

/* ---- lift builder ------------------------------------------------------- */

function lift(
  name: string,
  symbol: SFSymbol,
  sets: number,
  reps: string,
  weight: string,
  rpe: string,
  restSec: number,
  cue: string,
  where: string,
  superset = false,
): RoutineStep {
  return {
    kind: "strength",
    name,
    symbol,
    detail: `${sets} × ${reps}`,
    phase: "Main",
    sets,
    reps,
    weight,
    rpe,
    restSec,
    superset,
    cue,
    where,
  };
}

/* ---- the six training days + two rest days ------------------------------ */

const PUSH1: Session = {
  key: "push1",
  title: "Push 1",
  focus: "Chest",
  steps: [
    ...WARMUP,
    lift("DB bench press", DB, 4, "10", "35 lb ea", "7-8", 90, "Calibrate today. Shoulder blades set, control to the chest.", "DB bench"),
    lift("Incline DB press", DB, 3, "12", "30 lb ea", "7", 90, "Slight arch, press without clashing the bells.", "Incline bench"),
    lift("Machine chest press", STR, 3, "15", "40 lb", "7", 60, "Full range, steady tempo.", "Hammer Strength"),
    lift("Cable fly", DB, 3, "15", "light", "7", 60, "Soft elbows, squeeze across the chest.", "Cables"),
    lift("Lateral raise machine", STR, 3, "15", "35 lb", "7", 45, "Lead with the elbow, pause at the top.", "Machine"),
    lift("Face pull", DB, 3, "15", "light", "6", 45, "High anchor, pull to the eyes.", "Cables"),
    lift("Ab crunch machine", CORE, 3, "12", "70 lb", "7", 60, "Round the spine down, control the return.", "Machine"),
    ...LIFT_TAIL,
  ],
};

const PULL1: Session = {
  key: "pull1",
  title: "Pull 1",
  focus: "Lat width",
  steps: [
    ...WARMUP,
    lift("Lat pulldown, wide", STR, 4, "12", "65 lb", "7", 90, "Your most important set of the week. Pull to the collarbone.", "Machine"),
    lift("Single-arm pulldown", STR, 3, "12", "50 lb", "7", 75, "One side at a time, full stretch overhead.", "Cables"),
    lift("Straight-arm pulldown", STR, 3, "15", "25 lb", "7", 60, "Arms long, drive down with the lats.", "Cables"),
    lift("Seated cable row", STR, 4, "12", "75 lb", "7", 90, "Chest tall, elbows back, squeeze.", "Cables"),
    lift("MTS row machine", STR, 3, "12", "50 lb", "7", 75, "Chest on the pad, no body English.", "Hammer Strength"),
    lift("Rear delt fly machine", STR, 3, "15", "30 lb", "7", 45, "Slow, feel the rear delts.", "Machine"),
    lift("Barbell curl", STR, 3, "12", "30 lb", "7", 60, "No swing, full range.", "Barbell"),
    ...LIFT_TAIL,
  ],
};

const LEGS: Session = {
  key: "legs",
  title: "Legs",
  focus: "Quads, hamstrings, glutes",
  steps: [
    ...WARMUP,
    lift("Leg press", STR, 4, "15", "calibrate", "7", 90, "Right knee: monitor depth, stop on any discomfort and log it.", "Machine"),
    lift("Hack squat", STR, 3, "12", "calibrate", "7", 90, "Depth you own, knee tracks the toe.", "Machine"),
    lift("Leg extension", STR, 3, "15", "calibrate", "7", 60, "Pause at the top, control down.", "Machine"),
    lift("Romanian deadlift", STR, 4, "12", "calibrate", "7", 90, "Soft knees, hips back, feel the hamstrings. RDL only, no conventional.", "Barbell"),
    lift("Seated leg curl", STR, 3, "12", "calibrate", "7", 75, "Squeeze the hamstring, slow return.", "Machine"),
    lift("Hip thrust machine", STR, 3, "15", "calibrate", "7", 60, "Chin tucked, full glute squeeze.", "Machine"),
    lift("Standing calf raise", STR, 4, "15", "calibrate", "7", 45, "Full stretch, pause at the top.", "Machine"),
    ...LIFT_TAIL,
  ],
};

const PUSH2: Session = {
  key: "push2",
  title: "Push 2",
  focus: "Shoulders",
  steps: [
    ...WARMUP,
    lift("Barbell OHP", STR, 4, "10", "50 lb", "7-8", 90, "No shrug at the top. Lats packed, press to lockout.", "Barbell"),
    lift("Lateral raise machine", STR, 4, "15", "35 lb", "7", 45, "Superset with the rear delt fly, no rest between.", "Machine", true),
    lift("Rear delt fly machine", STR, 4, "15", "30 lb", "7", 60, "Straight into this after the lateral raise. Rest 60s after the pair.", "Machine"),
    lift("Face pull", DB, 3, "15", "light", "6", 45, "High anchor, pull to the eyes.", "Cables"),
    lift("Incline DB press", DB, 3, "12", "30 lb ea", "7", 90, "Upper chest, controlled.", "Incline bench"),
    lift("Pec dec machine", STR, 3, "15", "40 lb", "7", 60, "Squeeze across, slow open.", "Machine"),
    lift("Tricep pushdown", DB, 3, "15", "40 lb", "7", 60, "Elbows pinned. Hold this weight until 3 × 15 is clean.", "Cables"),
    lift("Overhead tricep ext", DB, 3, "15", "30 lb", "7", 60, "Full stretch behind the head.", "Cables"),
    ...LIFT_TAIL,
  ],
};

const PULL2: Session = {
  key: "pull2",
  title: "Pull 2",
  focus: "Thickness + arms",
  steps: [
    ...WARMUP,
    lift("MTS row machine", STR, 5, "12", "50 lb", "7-8", 75, "Thickness. Chest on the pad, drive the elbows back.", "Hammer Strength"),
    lift("Seated cable row", STR, 4, "12", "75 lb", "7", 90, "Chest tall, squeeze.", "Cables"),
    lift("Lat pulldown, neutral", STR, 3, "12", "65 lb", "7", 90, "Neutral grip, big stretch at the top.", "Machine"),
    lift("Barbell curl", STR, 4, "10", "30 lb", "7", 60, "Strict, no swing.", "Barbell"),
    lift("Hammer curl", DB, 3, "12", "20 lb ea", "7", 60, "Neutral grip, control the lower.", "Dumbbells"),
    lift("Incline DB curl", DB, 3, "12", "15 lb ea", "7", 60, "Arms back, deep stretch.", "Dumbbells"),
    lift("Wrist curl", DB, 3, "15", "light", "6", 45, "Forearms. Slow and full.", "Bench"),
    lift("Reverse wrist curl", DB, 3, "15", "light", "6", 45, "Straight into it after the wrist curl.", "Bench"),
    ...LIFT_TAIL,
  ],
};

const REST_WED: Session = {
  key: "rest-wed",
  title: "Rest",
  focus: "Mobility, swim, contrast",
  rest: true,
  steps: [...REST_TAIL],
};

const REST_SUN: Session = {
  key: "rest-sun",
  title: "Rest",
  focus: "Mobility, swim, contrast",
  rest: true,
  steps: [...REST_TAIL],
};

/** Weekday index 0 = Sunday through 6 = Saturday, matching his weekly table. */
export const WEEK: Session[] = [
  REST_SUN, // Sun
  PUSH1, // Mon
  PULL1, // Tue
  REST_WED, // Wed
  LEGS, // Thu
  PUSH2, // Fri
  PULL2, // Sat
];

/**
 * The DEFAULT plan, from his files. The app may override any day (see
 * routineStore), so reads go through `activeWeek`, which starts as the default
 * and is replaced when overrides load or change. WEEK stays the pristine
 * baseline so "reset to plan" always has something to reset to.
 */
export const DEFAULT_WEEK = WEEK;
let activeWeek: Session[] = WEEK;

/** Replace the active week (used by routineStore when overrides change). */
export function applyWeek(week: Session[]): void {
  activeWeek = week;
}

/** Today's session, by the app's own local weekday, after any overrides. */
export function sessionFor(date: Date): Session {
  return activeWeek[date.getDay()];
}

/** The session planned for a given weekday index (0 = Sunday). */
export function sessionForWeekday(weekday: number): Session {
  return activeWeek[weekday];
}

/** His daily non-negotiables, shown as reference on the plan page. */
export const DAILY_NON_NEGOTIABLES: string[] = [
  "Morning routine, 10 min: hips, glutes, thoracic, neck, forearms",
  "20 pushups + 10 pullups, form over reps",
  "Protein 150 g, every day",
  "Water 1 gallon on training days, more with sauna",
  "Zero added sugar (fruit is fine)",
  "~2,000 kcal, moderate deficit for recomp",
];

/**
 * The leading number in a weight string, for pre-filling the set logger.
 * "35 lb ea" and "30 lb KB" both give the number; "light", "calibrate" and
 * "Bodyweight" give nothing, because there is no number to hold you to.
 */
export function prefillWeight(weight?: string): string {
  if (!weight) return "";
  const m = weight.match(/^(\d+(?:\.\d+)?)/);
  return m ? m[1] : "";
}

/* ---- shorter sessions, for days the full circuit will not fit ----------- */

/** Express warm-up: dips and one carry, rope pull dropped. */
const EXPRESS_WARMUP: RoutineStep[] = [
  {
    kind: "strength",
    name: "Dips",
    symbol: FUN,
    detail: "2 × 5",
    phase: "Warm-up",
    sets: 2,
    reps: "5",
    restSec: 60,
    weight: "Bodyweight",
    cue: "Quick warm-up. Add the rope pull back if you have 90 seconds.",
    where: "Dip station",
  },
  {
    kind: "carry",
    name: "Farmer carry",
    symbol: FUN,
    detail: "1 × 60s",
    phase: "Warm-up",
    sets: 1,
    reps: "60s",
    restSec: 45,
    weight: "30 lb KB",
    cue: "One hard carry, tall and braced.",
    where: "Turf",
  },
];

/** Express tail: skip the swim, keep a short sauna if there is time. */
const EXPRESS_TAIL: RoutineStep[] = [
  {
    kind: "sauna",
    name: "Sauna",
    symbol: "flame.fill",
    detail: "10 min, optional",
    phase: "Recovery",
    durationSec: 10 * 60,
    cue: "Skip if you are truly out of time. An express session still counts.",
    where: "Sauna",
  },
];

/** The two movements that matter most for each day, everything else cut. */
const EXPRESS: Record<string, RoutineStep[]> = {
  push1: [
    ...EXPRESS_WARMUP,
    lift("DB bench press", DB, 4, "10", "35 lb ea", "8", 90, "The priority. Controlled to the chest.", "DB bench"),
    lift("Incline DB press", DB, 3, "12", "30 lb ea", "7-8", 75, "Upper chest.", "Incline bench"),
    lift("Cable fly", DB, 3, "15", "light", "7", 45, "Squeeze across the chest.", "Cables"),
    lift("Lateral raise machine", STR, 3, "15", "35 lb", "7", 45, "Lead with the elbow.", "Machine"),
    ...EXPRESS_TAIL,
  ],
  pull1: [
    ...EXPRESS_WARMUP,
    lift("Lat pulldown, wide", STR, 4, "12", "65 lb", "8", 90, "The priority set for back width.", "Machine"),
    lift("Seated cable row", STR, 4, "12", "75 lb", "7-8", 75, "Chest tall, elbows back.", "Cables"),
    lift("Straight-arm pulldown", STR, 3, "15", "25 lb", "7", 45, "Drive down with the lats.", "Cables"),
    lift("Barbell curl", STR, 3, "12", "30 lb", "7", 45, "Strict.", "Barbell"),
    ...EXPRESS_TAIL,
  ],
  legs: [
    ...EXPRESS_WARMUP,
    lift("Leg press", STR, 4, "15", "working", "8", 90, "Monitor the right knee.", "Machine"),
    lift("Romanian deadlift", STR, 3, "12", "working", "7-8", 90, "Hips back, hamstrings.", "Barbell"),
    lift("Leg extension", STR, 3, "15", "working", "7", 60, "Pause at the top.", "Machine"),
    lift("Seated leg curl", STR, 3, "12", "working", "7", 60, "Squeeze, slow return.", "Machine"),
    ...EXPRESS_TAIL,
  ],
  push2: [
    ...EXPRESS_WARMUP,
    lift("Barbell OHP", STR, 4, "10", "50 lb", "8", 90, "No shrug, press to lockout.", "Barbell"),
    lift("Lateral raise machine", STR, 4, "15", "35 lb", "7", 45, "Superset with the rear delt fly.", "Machine", true),
    lift("Rear delt fly machine", STR, 3, "15", "30 lb", "7", 45, "Straight into it after the lateral raise.", "Machine"),
    lift("Face pull", DB, 3, "15", "light", "6", 45, "Pull to the eyes.", "Cables"),
    ...EXPRESS_TAIL,
  ],
  pull2: [
    ...EXPRESS_WARMUP,
    lift("MTS row machine", STR, 4, "12", "50 lb", "8", 75, "Thickness. Drive the elbows back.", "Hammer Strength"),
    lift("Seated cable row", STR, 4, "12", "75 lb", "7-8", 75, "Chest tall, squeeze.", "Cables"),
    lift("Barbell curl", STR, 4, "10", "30 lb", "7-8", 60, "Strict.", "Barbell"),
    lift("Hammer curl", DB, 3, "12", "20 lb ea", "7", 45, "Neutral grip.", "Dumbbells"),
    ...EXPRESS_TAIL,
  ],
};

/** The single most important movement, 5 hard sets. Almost no time. */
const EMERGENCY: Record<string, { name: string; symbol: SFSymbol; reps: string; weight: string }> = {
  push1: { name: "DB bench press", symbol: DB, reps: "10", weight: "35 lb ea" },
  pull1: { name: "Lat pulldown, wide", symbol: STR, reps: "12", weight: "65 lb" },
  legs: { name: "Leg press", symbol: STR, reps: "15", weight: "working" },
  push2: { name: "Barbell OHP", symbol: STR, reps: "10", weight: "50 lb" },
  pull2: { name: "MTS row machine", symbol: STR, reps: "12", weight: "50 lb" },
};

function emergencySteps(key: string): RoutineStep[] {
  const m = EMERGENCY[key];
  if (!m) return [];
  return [
    {
      kind: "strength",
      name: "Dips",
      symbol: FUN,
      detail: "1 × 5",
      phase: "Warm-up",
      sets: 1,
      reps: "5",
      restSec: 30,
      weight: "Bodyweight",
      cue: "One quick set, then straight into it.",
      where: "Dip station",
    },
    lift(m.name, m.symbol, 5, m.reps, m.weight, "8", 90, "Five hard sets. RPE 8 on every one.", "Gym"),
  ];
}

/** No gym at all: pull-up bar and dumbbells, 20 min. Same every day. */
const HOME_STEPS: RoutineStep[] = [
  lift("Pushups", FUN, 4, "20", "Bodyweight", "7", 45, "Form over reps. Chest to the floor.", "Home"),
  lift("Pullups", FUN, 4, "8", "Bodyweight", "7", 45, "Full hang to chin over the bar.", "Home"),
  lift("DB overhead press", DB, 3, "12", "working", "7", 45, "Ribs down, press to lockout.", "Home"),
  lift("DB curl", DB, 3, "12", "working", "7", 45, "No swing.", "Home"),
  { kind: "strength", name: "Plank", symbol: CORE, detail: "3 × 45s", phase: "Main", sets: 3, reps: "45s", restSec: 45, cue: "Ribs down, glutes tight, straight line.", where: "Home" },
];

export type WorkoutMode = "full" | "express" | "emergency" | "home";

export interface ResolvedSession {
  key: string;
  title: string;
  steps: RoutineStep[];
}

/**
 * The session for today in the chosen mode. Rest days ignore the mode (there is
 * nothing to shorten). Home works any day. Express and emergency fall back to
 * the full session if a day has no shorter variant.
 */
export function resolveSession(date: Date, mode: WorkoutMode): ResolvedSession {
  const s = sessionFor(date);
  if (mode === "home") {
    return { key: "home", title: "Home session", steps: HOME_STEPS };
  }
  if (s.rest) return { key: s.key, title: s.title, steps: s.steps };
  if (mode === "express" && EXPRESS[s.key]) {
    return { key: `${s.key}-express`, title: `${s.title} · Express`, steps: EXPRESS[s.key] };
  }
  if (mode === "emergency" && EMERGENCY[s.key]) {
    return { key: `${s.key}-15`, title: `${s.title} · 15 min`, steps: emergencySteps(s.key) };
  }
  return { key: s.key, title: s.title, steps: s.steps };
}

/** The modes offered for a given day (rest days only start recovery). */
export function modesFor(date: Date): { mode: WorkoutMode; label: string; detail: string }[] {
  const s = sessionFor(date);
  if (s.rest) return [{ mode: "full", label: "Start recovery", detail: "mobility, swim, plunge, sauna" }];
  const modes: { mode: WorkoutMode; label: string; detail: string }[] = [
    { mode: "full", label: "Full session", detail: "the whole circuit" },
  ];
  if (EXPRESS[s.key]) {
    modes.push({ mode: "express", label: "Express", detail: "25-30 min, the movements that matter" });
  }
  if (EMERGENCY[s.key]) {
    modes.push({ mode: "emergency", label: "15 minutes", detail: "one movement, five hard sets" });
  }
  modes.push({ mode: "home", label: "Home, no gym", detail: "20 min, bar and dumbbells" });
  return modes;
}
