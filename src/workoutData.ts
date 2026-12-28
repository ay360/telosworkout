import type { Exercise, ExerciseInputConfig, FreeEntryExercise, WorkoutDay } from './types'

/**
 * Upper-body muscles are trained on Tue and Thu, and the side of the hip on Wed and Sat.
 * Stretches in COMPRESSIVE_HIP_EXERCISES are left out on purpose.
 */
export const baseWorkoutTemplates: Record<string, WorkoutDay> = {
  Mon: {
    title: 'Cardio + Core',
    duration: '40 mins',
    note: 'Low-impact aerobic work only. Build towards 150 minutes of cardio a week, counting brisk walks.',
    warmup: [
      { name: 'Cat Stretch', sets: 1, reps: '8 slow', tip: 'Round the back gently, then return to flat' },
    ],
    exercises: [
      { name: 'Indoor Cycling', sets: 1, reps: '25 mins', tip: 'Saddle high so the hip never bends deeply. If the hip stays calm, add 5 mins every 2 weeks, up to 40' },
      { name: 'Dead Bug', sets: 3, reps: '10/side', tip: 'Slow and controlled' },
      { name: 'Plank', sets: 2, reps: '30–45 sec', tip: 'Neutral spine' },
    ],
    cooldown: [
      { name: 'Calf Stretch', sets: 1, reps: '30 sec/side', tip: 'Back heel down, knee straight' },
    ],
  },
  Tue: {
    title: 'Upper A (Push + Row)',
    duration: '45–60 mins',
    warmup: [
      { name: 'Band Pull-Apart', sets: 2, reps: '12', tip: 'Open the upper back and shoulders' },
    ],
    exercises: [
      { name: 'Bench Press', sets: 4, reps: '6–8', tip: 'Feet planted' },
      { name: 'Single Arm Dumbbell Row', sets: 3, reps: '8–10/side', tip: 'Brace through bench or rack' },
      { name: 'Seated Shoulder Press', sets: 3, reps: '8–10', tip: 'No back arch' },
      { name: 'Lateral Raise', sets: 3, reps: '12–15', tip: 'Soft elbows, no swing' },
      { name: 'Triceps Pushdown', sets: 3, reps: '10–12', tip: 'Elbows tucked' },
      { name: 'Cable Crunch', sets: 3, reps: '12–15', tip: 'Controlled trunk flexion. Log the weight and build it up' },
    ],
    cooldown: [
      { name: 'Doorway Pec Stretch', sets: 2, reps: '30 sec/side', tip: 'Gentle chest opening' },
      { name: 'Overhead Tricep Stretch', sets: 2, reps: '30 sec/side', tip: 'Easy range only' },
    ],
  },
  Wed: {
    title: 'Lower (Hip Safe)',
    duration: '45–60 mins',
    note: 'Mild discomfort is fine. If the hip is worse over the next 24 hours, use less weight next time.',
    warmup: [
      { name: 'Glute Bridge', sets: 1, reps: '12', tip: 'Activation only' },
    ],
    exercises: [
      { name: 'Leg Press', sets: 4, reps: '10–12', tip: 'Stop before the hip bends deeply; reduce the load if it aches' },
      { name: 'Romanian Deadlift', sets: 3, reps: '8–10', tip: 'Hip hinge' },
      { name: 'Hip Thrust / Glute Bridge', sets: 3, reps: '8–10', tip: 'Pause at top' },
      { name: 'Hip Abductor', sets: 3, reps: '12–15', tip: 'Slow and controlled. Start with the knees hip-width apart, not together' },
      { name: 'Hamstring Curl', sets: 3, reps: '10–12', tip: 'Smooth tempo' },
      { name: 'Calf Raise', sets: 3, reps: '12–15', tip: 'Full range' },
    ],
    cooldown: [
      { name: 'Calf Stretch', sets: 1, reps: '30 sec/side', tip: 'Back heel down, knee straight' },
      { name: 'Cat Stretch', sets: 1, reps: '8 slow', tip: 'Round the back gently, then return to flat' },
    ],
  },
  Thu: {
    title: 'Upper B (Pull + Incline)',
    duration: '45–60 mins',
    warmup: [
      { name: 'Band Pull-Apart', sets: 2, reps: '12', tip: 'Open the upper back and shoulders' },
    ],
    exercises: [
      { name: 'Lat Pulldown', sets: 4, reps: '8–10', tip: 'Chest up' },
      { name: 'Incline Dumbbell Press', sets: 3, reps: '8–10', tip: 'Controlled press' },
      { name: 'Seated Cable Row', sets: 3, reps: '10–12', tip: 'No swinging' },
      { name: 'Face Pull', sets: 2, reps: '12–15', tip: 'Pull high' },
      { name: 'Dumbbell Curl', sets: 3, reps: '10–12', tip: 'Strict reps' },
      { name: 'Overhead Tricep Extension', sets: 2, reps: '10–12', tip: 'Full stretch, keep ribs down' },
      { name: 'Bicycle Crunch', sets: 2, reps: '20 total', tip: 'Slow twist, no neck pull' },
    ],
    cooldown: [
      { name: 'Lat Stretch', sets: 2, reps: '30 sec/side', tip: 'Reach long through the ribcage' },
      { name: 'Cross-Body Rear Delt Stretch', sets: 2, reps: '30 sec/side', tip: 'Relax the shoulder, do not force it' },
    ],
  },
  Fri: {
    title: 'Rest',
    duration: '',
    note: 'No loaded training. An easy walk counts towards your weekly cardio.',
    exercises: [],
  },
  Sat: {
    title: 'Hip Strength + Cardio',
    duration: '40–45 mins',
    note: 'Short and light. Leave out the strength work if the hip is still sore from Wednesday.',
    exercises: [
      { name: 'Indoor Cycling', sets: 1, reps: '25 mins', tip: 'Easy to moderate, saddle high. If the hip stays calm, add 5 mins every 2 weeks, up to 40' },
      { name: 'Side-Lying Leg Raise', sets: 3, reps: '10–12/side', tip: 'Pillow between the knees so the top leg never drops across. If lying on one side hurts, swap this exercise' },
      { name: 'Banded Lateral Walk', sets: 2, reps: '10 steps each way', tip: 'Small steps; keep the feet at least hip-width apart' },
      { name: 'Goblet Squat', sets: 2, reps: '10–12', tip: 'Light, pain-free depth only' },
    ],
    cooldown: [
      { name: 'Calf Stretch', sets: 1, reps: '30 sec/side', tip: 'Back heel down, knee straight' },
      { name: 'Upper Back Stretch', sets: 1, reps: '30 sec', tip: 'Reach forward and spread the shoulder blades' },
    ],
  },
  Sun: {
    title: 'Rest',
    duration: '',
    note: 'Full rest day. If stiff from sitting, take a short walk or do the daily hip routine.',
    exercises: [],
  },
}

/** These can press the outer-hip tendon against the bone, so the app never plans or suggests them. */
export const COMPRESSIVE_HIP_EXERCISES = new Set([
  'Figure 4 Glute Stretch', 'Pigeon Pose', 'Hip 90/90 Stretch', 'Foam Roll - ITB / Glutes',
])

/** Shown every day, including rest days, and kept separate from the day's plan. */
export const dailyHipRoutine: Exercise[] = [
  { name: 'Pelvic Tilt', sets: 1, reps: '10 slow', tip: 'On your back, knees bent. Gently flatten the lower back, then release' },
  { name: 'Bent-Knee Fall-Out', sets: 1, reps: '10/side', tip: 'On your back, let one knee drift out slowly. Keep the pelvis still' },
  { name: 'Hip Flexor Stretch', sets: 2, reps: '30 sec/side', tip: 'Half kneeling, pelvis tucked. Feel it at the front of the hip' },
  { name: 'Lying Hamstring Stretch', sets: 1, reps: '30 sec/side', tip: 'Use a strap or towel, knee slightly bent. Stop before the hip pinches' },
  { name: 'Glute Bridge', sets: 2, reps: '10', tip: 'Bodyweight only. Slow lift, squeeze the glutes, no lower-back arch' },
]

/** Includes rowing so earlier logs still count as cardio. */
export const CARDIO_NAME_PATTERN = /Rowing|Incline Walk|Indoor Cycling/i

/** Extra stretches to browse in the library or add to any day. */
export const stretchLibrary: FreeEntryExercise[] = [
  { name: 'Standing Hip Flexor Stretch', category: 'Stretches', sets: 1, reps: '30 sec/side', tip: 'Short split stance, pelvis tucked, back heel up' },
  { name: 'Side-Lying Quad Stretch', category: 'Stretches', sets: 1, reps: '30 sec/side', tip: 'Lie on the comfortable side and draw the heel back gently' },
  { name: 'Seated Hamstring Stretch', category: 'Stretches', sets: 1, reps: '30 sec/side', tip: 'Reach with a long back; stop before the hip pinches' },
  { name: 'Calf Stretch', category: 'Stretches', sets: 1, reps: '30 sec/side', tip: 'Back heel down, knee straight' },
  { name: 'Soleus Stretch', category: 'Stretches', sets: 1, reps: '30 sec/side', tip: 'Both knees slightly bent, back heel down' },
  { name: 'Single Knee-to-Chest', category: 'Stretches', sets: 1, reps: '20 sec/side', tip: 'Only as far as is comfortable; skip if the front of the hip pinches' },
  { name: "Child's Pose", category: 'Stretches', sets: 1, reps: '30 sec', tip: 'Sit back only as far as the hips allow' },
  { name: 'Cat Stretch', category: 'Stretches', sets: 1, reps: '8 slow', tip: 'Round the back gently, then return to flat' },
  { name: 'Seated Spinal Stretch', category: 'Stretches', sets: 1, reps: '20 sec/side', tip: 'Slow side bend, both hips stay on the chair' },
  { name: 'Standing Trunk Rotation', category: 'Stretches', sets: 1, reps: '8/side', tip: 'Turn from the ribs, keep the hips facing forward' },
  { name: 'Upper Back Stretch', category: 'Stretches', sets: 1, reps: '30 sec', tip: 'Reach forward and spread the shoulder blades' },
  { name: 'Side Neck Stretch', category: 'Stretches', sets: 1, reps: '20 sec/side', tip: 'Light hand pressure, shoulders relaxed' },
  { name: 'Standing Biceps Stretch', category: 'Stretches', sets: 1, reps: '30 sec', tip: 'Hands clasped behind you, lift gently' },
  { name: 'Forearm Stretch', category: 'Stretches', sets: 1, reps: '30 sec', tip: 'Palms down, lean back slowly' },
  { name: 'Shoulder Circles', category: 'Stretches', sets: 1, reps: '10 each way', tip: 'Slow, easy circles' },
]

export const supportOnlyExercises: FreeEntryExercise[] = [
  { name: 'Band Pull-Apart', category: 'Mobility', sets: 2, reps: '12', tip: 'Upper-back activation' },
  { name: 'Doorway Pec Stretch', category: 'Stretches', sets: 2, reps: '30 sec/side', tip: 'Gentle chest stretch' },
  { name: 'Overhead Tricep Stretch', category: 'Stretches', sets: 2, reps: '30 sec/side', tip: 'Easy range only' },
  { name: 'Lat Stretch', category: 'Stretches', sets: 2, reps: '30 sec/side', tip: 'Reach and breathe' },
  { name: 'Cross-Body Rear Delt Stretch', category: 'Stretches', sets: 2, reps: '30 sec/side', tip: 'Keep shoulder down' },
]

const PLANNED_LEG_EXERCISE_NAMES = new Set([
  'Leg Press', 'Goblet Squat', 'Romanian Deadlift', 'Hip Thrust / Glute Bridge',
  'Hip Abductor', 'Hamstring Curl', 'Calf Raise', 'Side-Lying Leg Raise', 'Banded Lateral Walk',
])

const plannedExerciseEntries: FreeEntryExercise[] = Object.values(baseWorkoutTemplates).flatMap((template) =>
  template.exercises.map((exercise) => ({
    name: exercise.name,
    category: PLANNED_LEG_EXERCISE_NAMES.has(exercise.name) ? 'Legs'
      : CARDIO_NAME_PATTERN.test(exercise.name) ? 'Cardio'
      : 'Strength',
    sets: exercise.sets,
    reps: exercise.reps,
    tip: exercise.tip,
  } satisfies FreeEntryExercise)),
)

export const libraryExerciseEntries: FreeEntryExercise[] = [
  { name: 'Cable Crunch', category: 'Core', sets: 3, reps: '12–15', tip: 'Round through abs', goalTags: ['Cut'] },
  { name: 'Hanging Knee Raise', category: 'Core', sets: 3, reps: '10–15', tip: 'Controlled lift' },
  { name: 'Ab Rollout', category: 'Core', sets: 3, reps: '8–10', tip: 'Keep ribs down' },
  { name: 'Bicycle Crunch', category: 'Core', sets: 2, reps: '20 total', tip: 'Slow twist', goalTags: ['Cut'] },
  { name: 'Dead Bug', category: 'Core', sets: 2, reps: '10/side', tip: 'Brace core' },
  { name: 'Plank', category: 'Core', sets: 2, reps: '30–60 sec', tip: 'Neutral spine' },
  { name: 'Glute Bridge', category: 'Legs', sets: 2, reps: '12', tip: 'Squeeze glutes' },
  { name: 'Hip Thrust / Glute Bridge', category: 'Legs', sets: 3, reps: '10', tip: 'Pause at top', goalTags: ['Bulk'] },
  { name: 'Banded Lateral Walk', category: 'Mobility', sets: 2, reps: '10 steps each way', tip: 'Stay low' },
  { name: 'Side-Lying Leg Raise', category: 'Legs', sets: 2, reps: '12/side', tip: 'Strict glute med form' },
  { name: 'Hip 90/90 Stretch', category: 'Stretches', sets: 2, reps: '45 sec/side', tip: 'Not advised for outer-hip tendon pain unless a physio okays it' },
  { name: 'Pigeon Pose', category: 'Stretches', sets: 2, reps: '30 sec/side', tip: 'Not advised for outer-hip tendon pain unless a physio okays it' },
  { name: 'Foam Roll - ITB / Glutes', category: 'Mobility', sets: 1, reps: '3–4 mins', tip: 'Not advised for outer-hip tendon pain unless a physio okays it' },
  { name: 'Hip Flexor Stretch', category: 'Stretches', sets: 2, reps: '30 sec/side', tip: 'Pelvis tucked' },
  { name: 'Figure 4 Glute Stretch', category: 'Stretches', sets: 2, reps: '30 sec/side', tip: 'Not advised for outer-hip tendon pain unless a physio okays it' },
  { name: 'Pelvic Tilt', category: 'Mobility', sets: 1, reps: '10 slow', tip: 'Small, controlled movement' },
  { name: 'Bent-Knee Fall-Out', category: 'Mobility', sets: 1, reps: '10/side', tip: 'Keep the pelvis still' },
  { name: 'Lying Hamstring Stretch', category: 'Stretches', sets: 1, reps: '30 sec/side', tip: 'Knee slightly bent, gentle range' },
  { name: 'Single-Leg RDL', category: 'Legs', sets: 2, reps: '8/side', tip: 'Balance and hinge' },
  // ---- Bulk-focused additions (heavy, low-impact, hip-safe) ----
  { name: 'Cable Chest Fly', category: 'Strength', sets: 3, reps: '12', tip: 'Slow squeeze' },
  { name: 'Hammer Curl', category: 'Strength', sets: 3, reps: '10', tip: 'Control lowering' },
  { name: 'Machine Chest Press', category: 'Strength', sets: 3, reps: '8–10', tip: 'Seated and supported, no hip strain', goalTags: ['Bulk'] },
  { name: 'Close-Grip Bench Press', category: 'Strength', sets: 3, reps: '8', tip: 'Elbows tucked, triceps focus', goalTags: ['Bulk'] },
  { name: 'Chest-Supported Row', category: 'Strength', sets: 3, reps: '8–10', tip: 'Chest on pad protects the lower back and hip', goalTags: ['Bulk'] },
  { name: 'Preacher Curl', category: 'Strength', sets: 3, reps: '8–10', tip: 'Strict, seated, full control', goalTags: ['Bulk'] },
  { name: 'Lying Tricep Extension', category: 'Strength', sets: 3, reps: '8–10', tip: 'Lower slowly to forehead level', goalTags: ['Bulk'] },
  { name: 'Box Squat', category: 'Legs', sets: 3, reps: '8', tip: 'Sit back to a box at pain-free depth', goalTags: ['Bulk'] },
  { name: 'Seated Calf Raise', category: 'Legs', sets: 3, reps: '12–15', tip: 'Pause at the stretch, no bouncing', goalTags: ['Bulk'] },
  // ---- Leg additions (hip-safe: machine-based or supported, no jumping or deep loaded flexion) ----
  { name: 'Leg Extension', category: 'Legs', sets: 3, reps: '10–12', tip: 'Machine quad isolation, hip stays neutral', goalTags: ['Bulk'] },
  { name: 'Adductor Machine', category: 'Legs', sets: 3, reps: '12–15', tip: 'Light to moderate, easy range, never force the stretch' },
  { name: 'Cable Glute Kickback', category: 'Legs', sets: 3, reps: '10/side', tip: 'Small controlled arc, squeeze the glute, no arching', goalTags: ['Bulk'] },
  { name: 'Wall Sit', category: 'Legs', sets: 3, reps: '30–45 sec', tip: 'Isometric hold at a pain-free knee angle', goalTags: ['Cut'] },
  { name: 'Single-Leg Press (Light)', category: 'Legs', sets: 3, reps: '10/side', tip: 'Light load, controlled depth, stop if the hip pinches', goalTags: ['Bulk'] },
  { name: 'Reverse Lunge (Supported)', category: 'Legs', sets: 2, reps: '8/side', tip: 'Hold a support, short step, pain-free range only', goalTags: ['Cut'] },
  // ---- Cut-focused additions (higher-volume, low-impact conditioning) ----
  { name: 'Rowing Machine', category: 'Cardio', sets: 1, reps: '20 mins', tip: 'Steady pace; choose cycling instead if the hip aches' },
  { name: 'Rowing Intervals', category: 'Cardio', sets: 6, reps: '1 min hard / 1 min easy', tip: 'Low-impact intervals, smooth drive through the legs', goalTags: ['Cut'] },
  { name: 'Ski Erg', category: 'Cardio', sets: 5, reps: '1 min on / 1 min off', tip: 'Upper-body driven, zero hip impact', goalTags: ['Cut'] },
  { name: 'Incline Treadmill Walk', category: 'Cardio', sets: 1, reps: '20–30 mins', tip: 'Brisk walk, no running — keep the hip happy', goalTags: ['Cut'] },
  { name: 'Assault Bike Intervals', category: 'Cardio', sets: 6, reps: '30 sec on / 90 sec easy', tip: 'Low-impact, drop resistance if the hip pinches', goalTags: ['Cut'] },
  { name: "Farmer's Carry", category: 'Strength', sets: 3, reps: '30–40 m', tip: 'Tall posture, even steps, moderate load', goalTags: ['Cut', 'Bulk'] },
  { name: 'Cable Woodchop', category: 'Core', sets: 3, reps: '10/side', tip: 'Rotate through the trunk, hips stay quiet', goalTags: ['Cut'] },
  { name: 'Step-Ups (Low Box)', category: 'Legs', sets: 3, reps: '10/side', tip: 'Low box only, push through the heel, no jump down', goalTags: ['Cut'] },
  ...supportOnlyExercises,
  ...stretchLibrary,
]

export function uniqueExercisesByName(exercises: FreeEntryExercise[]) {
  return Array.from(
    exercises.reduce((map, exercise) => {
      if (!map.has(exercise.name)) map.set(exercise.name, exercise)
      return map
    }, new Map<string, FreeEntryExercise>()).values(),
  ).sort((a, b) => a.name.localeCompare(b.name))
}

export const FREE_ENTRY_EXERCISES: FreeEntryExercise[] = uniqueExercisesByName([
  // Library entries come first because they have the right category and goal tags.
  ...libraryExerciseEntries,
  ...plannedExerciseEntries,
])

export const EXERCISE_ALTERNATIVES: Record<string, string[]> = {
  'Bench Press': ['Machine Chest Press', 'Incline Dumbbell Press', 'Cable Chest Fly'],
  'Incline Dumbbell Press': ['Bench Press', 'Machine Chest Press', 'Cable Chest Fly'],
  'Machine Chest Press': ['Bench Press', 'Incline Dumbbell Press', 'Cable Chest Fly'],
  'Close-Grip Bench Press': ['Triceps Pushdown', 'Lying Tricep Extension', 'Bench Press'],
  'Seated Shoulder Press': ['Lateral Raise', 'Incline Dumbbell Press', 'Overhead Tricep Extension'],
  'Lateral Raise': ['Seated Shoulder Press', 'Band Pull-Apart', 'Face Pull'],
  'Cable Chest Fly': ['Bench Press', 'Incline Dumbbell Press', 'Machine Chest Press'],
  'Triceps Pushdown': ['Overhead Tricep Extension', 'Lying Tricep Extension', 'Close-Grip Bench Press'],
  'Overhead Tricep Extension': ['Triceps Pushdown', 'Lying Tricep Extension', 'Close-Grip Bench Press'],
  'Lying Tricep Extension': ['Triceps Pushdown', 'Overhead Tricep Extension', 'Close-Grip Bench Press'],
  'Lat Pulldown': ['Seated Cable Row', 'Chest-Supported Row', 'Single Arm Dumbbell Row'],
  'Single Arm Dumbbell Row': ['Chest-Supported Row', 'Seated Cable Row', 'Lat Pulldown'],
  'Seated Cable Row': ['Chest-Supported Row', 'Single Arm Dumbbell Row', 'Lat Pulldown'],
  'Chest-Supported Row': ['Seated Cable Row', 'Single Arm Dumbbell Row', 'Lat Pulldown'],
  'Face Pull': ['Band Pull-Apart', 'Seated Cable Row', 'Cross-Body Rear Delt Stretch'],
  'Dumbbell Curl': ['Hammer Curl', 'Preacher Curl'],
  'Hammer Curl': ['Dumbbell Curl', 'Preacher Curl'],
  'Preacher Curl': ['Dumbbell Curl', 'Hammer Curl'],
  'Leg Press': ['Box Squat', 'Goblet Squat', 'Single-Leg Press (Light)'],
  'Leg Extension': ['Leg Press', 'Goblet Squat', 'Wall Sit'],
  'Adductor Machine': ['Hip Abductor', 'Banded Lateral Walk'],
  'Cable Glute Kickback': ['Hip Thrust / Glute Bridge', 'Glute Bridge', 'Side-Lying Leg Raise'],
  'Wall Sit': ['Leg Extension', 'Box Squat', 'Goblet Squat'],
  'Single-Leg Press (Light)': ['Leg Press', 'Step-Ups (Low Box)', 'Box Squat'],
  'Reverse Lunge (Supported)': ['Step-Ups (Low Box)', 'Box Squat', 'Goblet Squat'],
  'Goblet Squat': ['Box Squat', 'Leg Press', 'Hip Thrust / Glute Bridge'],
  'Box Squat': ['Goblet Squat', 'Leg Press', 'Step-Ups (Low Box)'],
  'Step-Ups (Low Box)': ['Box Squat', 'Goblet Squat', 'Leg Press'],
  'Romanian Deadlift': ['Hamstring Curl', 'Single-Leg RDL', 'Hip Thrust / Glute Bridge'],
  'Hip Thrust / Glute Bridge': ['Glute Bridge', 'Leg Press', 'Romanian Deadlift'],
  'Hip Abductor': ['Banded Lateral Walk', 'Side-Lying Leg Raise', 'Glute Bridge'],
  'Hamstring Curl': ['Romanian Deadlift', 'Single-Leg RDL'],
  'Calf Raise': ['Seated Calf Raise', 'Leg Press'],
  'Seated Calf Raise': ['Calf Raise', 'Leg Press'],
  'Side-Lying Leg Raise': ['Hip Abductor', 'Banded Lateral Walk', 'Glute Bridge'],
  'Indoor Cycling': ['Incline Treadmill Walk', 'Ski Erg', 'Rowing Machine'],
  'Rowing Machine': ['Indoor Cycling', 'Incline Treadmill Walk', 'Ski Erg'],
  'Rowing Machine / Incline Walk': ['Indoor Cycling', 'Incline Treadmill Walk', 'Ski Erg'],
  'Rowing Intervals': ['Indoor Cycling', 'Assault Bike Intervals', 'Ski Erg'],
  'Ski Erg': ['Rowing Intervals', 'Assault Bike Intervals', 'Rowing Machine'],
  'Incline Treadmill Walk': ['Indoor Cycling', 'Ski Erg', 'Assault Bike Intervals'],
  'Assault Bike Intervals': ['Rowing Intervals', 'Ski Erg', 'Incline Treadmill Walk'],
  "Farmer's Carry": ['Step-Ups (Low Box)', 'Chest-Supported Row'],
  'Cable Woodchop': ['Cable Crunch', 'Dead Bug', 'Bicycle Crunch'],
  'Dead Bug': ['Plank', 'Bicycle Crunch', 'Ab Rollout'],
  'Plank': ['Dead Bug', 'Bicycle Crunch', 'Ab Rollout'],
  'Cable Crunch': ['Cable Woodchop', 'Dead Bug', 'Bicycle Crunch'],
  'Hanging Knee Raise': ['Cable Crunch', 'Bicycle Crunch', 'Dead Bug'],
  'Ab Rollout': ['Plank', 'Dead Bug', 'Cable Crunch'],
  'Bicycle Crunch': ['Dead Bug', 'Cable Crunch', 'Plank'],
  'Glute Bridge': ['Hip Thrust / Glute Bridge', 'Banded Lateral Walk', 'Side-Lying Leg Raise'],
  'Banded Lateral Walk': ['Hip Abductor', 'Side-Lying Leg Raise', 'Glute Bridge'],
  'Single-Leg RDL': ['Romanian Deadlift', 'Glute Bridge', 'Hamstring Curl'],
  'Hip 90/90 Stretch': ['Bent-Knee Fall-Out', 'Hip Flexor Stretch', 'Cat Stretch'],
  'Pigeon Pose': ['Bent-Knee Fall-Out', 'Hip Flexor Stretch', 'Glute Bridge'],
  'Foam Roll - ITB / Glutes': ['Glute Bridge', 'Bent-Knee Fall-Out'],
  'Hip Flexor Stretch': ['Standing Hip Flexor Stretch', 'Side-Lying Quad Stretch'],
  'Figure 4 Glute Stretch': ['Glute Bridge', 'Bent-Knee Fall-Out', 'Hip Flexor Stretch'],
  'Band Pull-Apart': ['Face Pull', 'Cross-Body Rear Delt Stretch'],
  'Doorway Pec Stretch': ['Cable Chest Fly', 'Overhead Tricep Stretch'],
  'Overhead Tricep Stretch': ['Overhead Tricep Extension', 'Triceps Pushdown'],
  'Lat Stretch': ['Lat Pulldown', 'Seated Cable Row'],
  'Cross-Body Rear Delt Stretch': ['Face Pull', 'Band Pull-Apart'],
}

export const DEFAULT_EXERCISE_INPUT_CONFIG: ExerciseInputConfig = {
  primaryLabel: 'Weight',
  primaryPlaceholder: 'kg',
  primaryInputMode: 'decimal',
  secondaryLabel: 'Reps / time',
}

export const EXERCISE_INPUT_CONFIG: Record<string, ExerciseInputConfig> = {
  'Incline Dumbbell Press': {
    primaryLabel: 'DB weight',
    primaryPlaceholder: 'kg each',
    secondaryLabel: 'Reps',
  },
  'Seated Shoulder Press': {
    primaryLabel: 'DB / machine weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps',
  },
  'Lateral Raise': {
    primaryLabel: 'DB weight',
    primaryPlaceholder: 'kg each',
    secondaryLabel: 'Reps',
  },
  'Band Pull-Apart': {
    secondaryLabel: 'Reps',
  },
  'Overhead Tricep Extension': {
    primaryLabel: 'DB / cable weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps',
  },
  'Indoor Cycling': {
    primaryLabel: 'Level',
    primaryPlaceholder: 'Resistance',
    primaryInputMode: 'numeric',
    secondaryLabel: 'Time / distance',
  },
  'Rowing Machine': {
    primaryLabel: 'Level',
    primaryPlaceholder: 'Damper / level',
    primaryInputMode: 'numeric',
    secondaryLabel: 'Time / distance',
  },
  'Rowing Machine / Incline Walk': {
    primaryLabel: 'Level',
    primaryPlaceholder: 'Resistance / incline',
    primaryInputMode: 'numeric',
    secondaryLabel: 'Time / distance',
  },
  'Goblet Squat': {
    primaryLabel: 'DB / KB weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps',
  },
  'Hip Abductor': {
    secondaryLabel: 'Reps',
  },
  'Single Arm Dumbbell Row': {
    primaryLabel: 'DB weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps / side',
  },
  'Dumbbell Curl': {
    primaryLabel: 'DB weight',
    primaryPlaceholder: 'kg each',
    secondaryLabel: 'Reps',
  },
  'Hammer Curl': {
    primaryLabel: 'DB weight',
    primaryPlaceholder: 'kg each',
    secondaryLabel: 'Reps',
  },
  'Preacher Curl': {
    primaryLabel: 'Bar / DB weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps',
  },
  'Machine Chest Press': {
    primaryLabel: 'Machine weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps',
  },
  'Chest-Supported Row': {
    primaryLabel: 'DB / machine weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps',
  },
  'Lying Tricep Extension': {
    primaryLabel: 'Bar / DB weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps',
  },
  'Box Squat': {
    primaryLabel: 'Bar / DB weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps',
  },
  'Seated Calf Raise': {
    primaryLabel: 'Machine weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps',
  },
  "Farmer's Carry": {
    primaryLabel: 'DB / KB weight',
    primaryPlaceholder: 'kg each',
    secondaryLabel: 'Distance / time',
  },
  'Cable Woodchop': {
    primaryLabel: 'Cable weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps / side',
  },
  'Step-Ups (Low Box)': {
    primaryLabel: 'DB weight',
    primaryPlaceholder: 'kg each',
    secondaryLabel: 'Reps / side',
  },
  'Leg Extension': {
    primaryLabel: 'Machine weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps',
  },
  'Adductor Machine': {
    primaryLabel: 'Machine weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps',
  },
  'Cable Glute Kickback': {
    primaryLabel: 'Cable weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps / side',
  },
  'Wall Sit': {
    secondaryLabel: 'Time',
  },
  'Single-Leg Press (Light)': {
    primaryLabel: 'Machine weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps / side',
  },
  'Reverse Lunge (Supported)': {
    primaryLabel: 'DB weight',
    primaryPlaceholder: 'kg each (optional)',
    secondaryLabel: 'Reps / side',
  },
  'Rowing Intervals': {
    primaryLabel: 'Level',
    primaryPlaceholder: 'Damper / level',
    primaryInputMode: 'numeric',
    secondaryLabel: 'Intervals / time',
  },
  'Ski Erg': {
    primaryLabel: 'Level',
    primaryPlaceholder: 'Damper / level',
    primaryInputMode: 'numeric',
    secondaryLabel: 'Intervals / time',
  },
  'Incline Treadmill Walk': {
    primaryLabel: 'Incline',
    primaryPlaceholder: '%',
    primaryInputMode: 'numeric',
    secondaryLabel: 'Time',
  },
  'Assault Bike Intervals': {
    primaryLabel: 'Level',
    primaryPlaceholder: 'Resistance',
    primaryInputMode: 'numeric',
    secondaryLabel: 'Intervals / time',
  },
  'Dead Bug': {
    secondaryLabel: 'Reps',
  },
  'Plank': {
    secondaryLabel: 'Time',
  },
  'Hanging Knee Raise': {
    secondaryLabel: 'Reps',
  },
  'Cable Crunch': {
    primaryLabel: 'Cable weight',
    primaryPlaceholder: 'kg',
    secondaryLabel: 'Reps',
  },
  'Ab Rollout': {
    secondaryLabel: 'Reps',
  },
  'Bicycle Crunch': {
    secondaryLabel: 'Reps',
  },
  'Glute Bridge': {
    secondaryLabel: 'Reps',
  },
  'Banded Lateral Walk': {
    secondaryLabel: 'Steps / reps',
  },
  'Side-Lying Leg Raise': {
    secondaryLabel: 'Reps',
  },
  'Single-Leg RDL': {
    secondaryLabel: 'Reps',
  },
  'Hip 90/90 Stretch': {
    secondaryLabel: 'Time',
  },
  'Pigeon Pose': {
    secondaryLabel: 'Time',
  },
  'Foam Roll - ITB / Glutes': {
    secondaryLabel: 'Time',
  },
  'Doorway Pec Stretch': {
    secondaryLabel: 'Time',
  },
  'Overhead Tricep Stretch': {
    secondaryLabel: 'Time',
  },
  'Lat Stretch': {
    secondaryLabel: 'Time',
  },
  'Cross-Body Rear Delt Stretch': {
    secondaryLabel: 'Time',
  },
  'Hip Flexor Stretch': {
    secondaryLabel: 'Time',
  },
  'Lying Hamstring Stretch': {
    secondaryLabel: 'Time',
  },
  'Pelvic Tilt': {
    secondaryLabel: 'Reps',
  },
  'Bent-Knee Fall-Out': {
    secondaryLabel: 'Reps',
  },
  'Figure 4 Glute Stretch': {
    secondaryLabel: 'Time',
  },
  ...Object.fromEntries(stretchLibrary.map((item) => [item.name, { secondaryLabel: 'Time / reps' }])),
}

export const NO_PRIMARY_INPUT_EXERCISES = new Set([
  'Band Pull-Apart',
  'Wall Sit',
  'Dead Bug',
  'Plank',
  'Hanging Knee Raise',
  'Ab Rollout',
  'Bicycle Crunch',
  'Glute Bridge',
  'Banded Lateral Walk',
  'Side-Lying Leg Raise',
  'Single-Leg RDL',
  'Hip 90/90 Stretch',
  'Pigeon Pose',
  'Foam Roll - ITB / Glutes',
  'Doorway Pec Stretch',
  'Overhead Tricep Stretch',
  'Lat Stretch',
  'Cross-Body Rear Delt Stretch',
  'Hip Flexor Stretch',
  'Figure 4 Glute Stretch',
  'Pelvic Tilt',
  'Bent-Knee Fall-Out',
  'Lying Hamstring Stretch',
  ...stretchLibrary.map((item) => item.name),
])

export function getExerciseInputConfig(exerciseName: string): ExerciseInputConfig {
  return {
    ...DEFAULT_EXERCISE_INPUT_CONFIG,
    ...EXERCISE_INPUT_CONFIG[exerciseName],
    ...(NO_PRIMARY_INPUT_EXERCISES.has(exerciseName) ? { primaryLabel: undefined } : {}),
  }
}
