import { hasExerciseContent, isExerciseComplete } from './entries'
import {
  CARDIO_NAME_PATTERN,
  COMPRESSIVE_HIP_EXERCISES,
  EXERCISE_ALTERNATIVES,
  FREE_ENTRY_EXERCISES,
  baseWorkoutTemplates,
  getExerciseInputConfig,
} from './workoutData'
import type { Exercise, ExerciseEntry, ExerciseRecommendation, FreeEntryExercise } from './types'

export function findExerciseDefinition(exerciseName: string): Exercise | null {
  for (const template of Object.values(baseWorkoutTemplates)) {
    const match = [...template.exercises, ...(template.warmup ?? []), ...(template.cooldown ?? [])]
      .find((exercise) => exercise.name === exerciseName)
    if (match) return { ...match }
  }

  const freeEntry = FREE_ENTRY_EXERCISES.find((exercise) => exercise.name === exerciseName)
  return freeEntry ? { name: freeEntry.name, sets: freeEntry.sets, reps: freeEntry.reps, tip: freeEntry.tip } : null
}

const PAIN_WORDS = '(?:pain|pains|painful|ache|aches|aching|achy|sore|soreness|sharp|flare|flared|pinch|pinching|limp|limping|irritated|irritation|worse|hurt|hurts|hurting)'
const NEGATED_PAIN = new RegExp(
  `\\b(?:no|not|without|zero|never|isn['’]t|wasn['’]t|didn['’]t|doesn['’]t)\\s+(?:(?:any|more|longer|real|hip|knee|back|shoulder|joint|left|right|sharp|or|and)\\s+)*${PAIN_WORDS}(?:\\s+(?:or|nor)\\s+${PAIN_WORDS})*\\b`,
  'gi',
)
const PAIN_FREE = /\b(?:pain|ache)[\s-]*free\b/gi
const PAIN_PATTERN = new RegExp(`\\b${PAIN_WORDS}\\b`, 'i')

/** An explicit difficulty choice wins; otherwise look for pain words in the notes that aren't negated. */
export function hasPainSignal(entry: ExerciseEntry) {
  if (entry.difficulty) return entry.difficulty === 'Pain'
  return PAIN_PATTERN.test(entry.notes.replace(PAIN_FREE, ' ').replace(NEGATED_PAIN, ' '))
}

export function hasEasySignal(entry: ExerciseEntry) {
  return entry.difficulty === 'Easy' || /\b(easy|fine|comfortable|strong|smooth|no pain|pain free)\b/i.test(entry.notes)
}

export function hasHardSignal(entry: ExerciseEntry) {
  return entry.difficulty === 'Hard' || /\b(hard|heavy|tough|failed|struggle|form|grind|fatigue)\b/i.test(entry.notes)
}

export function getExerciseCategory(exerciseName: string): FreeEntryExercise['category'] {
  const match = FREE_ENTRY_EXERCISES.find((exercise) => exercise.name === exerciseName)
  if (match) return match.category
  if (CARDIO_NAME_PATTERN.test(exerciseName)) return 'Cardio'
  if (/Crunch|Bug|Plank|Rollout|Knee Raise/i.test(exerciseName)) return 'Core'
  if (/Stretch|Foam|Pigeon|90\/90/i.test(exerciseName)) return 'Mobility'
  if (/Press.*Leg|Leg Press|Squat|Lunge|Deadlift|Hamstring|Calf|Glute|Hip Thrust|Hip Abductor/i.test(exerciseName)) return 'Legs'
  return 'Strength'
}

export function getExerciseAlternatives(exerciseName: string) {
  const explicit = EXERCISE_ALTERNATIVES[exerciseName] ?? []
  if (explicit.length > 0) return explicit.filter((name) => name !== exerciseName)

  const category = getExerciseCategory(exerciseName)
  return FREE_ENTRY_EXERCISES
    .filter((exercise) => exercise.category === category && exercise.name !== exerciseName)
    .slice(0, 3)
    .map((exercise) => exercise.name)
}

export function getActionableExerciseAlternatives(exerciseName: string, existingExerciseNames: string[]) {
  const existingNames = new Set(existingExerciseNames)
  const category = getExerciseCategory(exerciseName)
  // Keep this order: listed alternatives first, then the same category, then everything else.
  const candidates = [
    ...getExerciseAlternatives(exerciseName)
      .map((name) => FREE_ENTRY_EXERCISES.find((exercise) => exercise.name === name))
      .filter((exercise): exercise is FreeEntryExercise => Boolean(exercise)),
    ...FREE_ENTRY_EXERCISES.filter((exercise) => exercise.category === category),
    ...FREE_ENTRY_EXERCISES.filter((exercise) => exercise.category !== category),
  ]

  return Array.from(new Set(candidates))
    .filter((exercise) => exercise.name !== exerciseName)
    .filter((exercise) => !existingNames.has(exercise.name))
    .filter((exercise) => !COMPRESSIVE_HIP_EXERCISES.has(exercise.name))
    .filter((exercise) => Boolean(findExerciseDefinition(exercise.name)))
    .slice(0, 4)
    .map((exercise) => exercise.name)
}

export function getSwapOptionsForExercise(exercise: Exercise, existingExerciseNames: string[]) {
  const originalName = exercise.swappedFrom ?? exercise.name
  const restoreOption = exercise.swappedFrom && !existingExerciseNames.includes(exercise.swappedFrom)
    ? [exercise.swappedFrom]
    : []

  const comparableOptions = getActionableExerciseAlternatives(originalName, existingExerciseNames)
    .filter((name) => name !== exercise.name)

  return Array.from(new Set([...restoreOption, ...comparableOptions])).slice(0, 5)
}

function parseNumber(value: string) {
  const match = value.replace(',', '.').match(/\d+(?:\.\d+)?/)
  return match ? Number(match[0]) : null
}

/** Top of a rep target such as "8–10/side". Null for times, distances and steps. */
export function getTargetReps(reps: string) {
  const match = reps.trim().match(/^(\d+)(?:\s*[–-]\s*(\d+))?(?:\s*(?:\/side|total|slow))?$/)
  return match ? Number(match[2] ?? match[1]) : null
}

/** Whether every planned set reached the top of the rep target, at one weight. */
export function getRepTargetResult(exercise: Exercise, entry: ExerciseEntry) {
  const target = getTargetReps(exercise.reps)
  if (!target || !getExerciseInputConfig(exercise.name).primaryLabel) return null

  const sets = entry.setsData
    .map((set) => ({ weight: parseNumber(set.weight), reps: parseNumber(set.reps) }))
    .filter((set): set is { weight: number, reps: number } => set.weight !== null && set.reps !== null)
  if (sets.length < exercise.sets) return null

  const weight = Math.max(...sets.map((set) => set.weight))
  const setsAtTarget = sets.filter((set) => set.weight === weight && set.reps >= target).length
  return { target, weight, hit: setsAtTarget >= exercise.sets }
}

export function getExerciseRecommendation(
  exercise: Exercise,
  currentEntry: ExerciseEntry,
  previousEntry: ExerciseEntry | null,
): ExerciseRecommendation {
  const alternatives = getExerciseAlternatives(exercise.name)
  const hipNote = getExerciseCategory(exercise.name) === 'Legs' ? ' Only go up if the hip was calm for 24 hours afterwards.' : ''

  // Once today's sets are in, say what to do next time.
  const today = getRepTargetResult(exercise, currentEntry)
  if (today?.hit && !hasPainSignal(currentEntry) && !hasHardSignal(currentEntry)) {
    return {
      label: 'Add weight next time',
      detail: `You hit ${today.target} reps on every set at ${today.weight} kg. Go up one small step next time.${hipNote}`,
      tone: 'progress',
      alternatives,
    }
  }

  if (!previousEntry) {
    return {
      label: 'Start conservative',
      detail: 'No previous log found. Use a load or pace you can complete cleanly.',
      tone: 'hold',
      alternatives,
    }
  }

  if (hasPainSignal(previousEntry)) {
    return {
      label: 'Reduce or swap',
      detail: 'Last note suggests pain or irritation. Reduce load/range or choose a gentler alternative.',
      tone: 'reduce',
      alternatives,
    }
  }

  const previousComplete = isExerciseComplete(previousEntry, exercise.sets, exercise.name)
  if (!previousComplete || hasHardSignal(previousEntry)) {
    return {
      label: 'Repeat last effort',
      detail: 'Last session was hard or incomplete. Keep the same target before progressing.',
      tone: 'hold',
      alternatives,
    }
  }

  const last = getRepTargetResult(exercise, previousEntry)
  if (last?.hit) {
    return {
      label: 'Add weight today',
      detail: `Last time you hit ${last.target} reps on every set at ${last.weight} kg. Go up one small step.${hipNote}`,
      tone: 'progress',
      alternatives,
    }
  }
  if (last) {
    return {
      label: `Stay at ${last.weight} kg`,
      detail: `Aim for ${last.target} reps on all ${exercise.sets} sets at ${last.weight} kg, then add weight.`,
      tone: 'hold',
      alternatives,
    }
  }

  if (hasEasySignal(previousEntry)) {
    return {
      label: 'Small progression',
      detail: getExerciseInputConfig(exercise.name).primaryLabel
        ? 'Add a small load increase or keep the load and add 1 rep per set.'
        : 'Add a little time, range, or control if it still feels clean.',
      tone: 'progress',
      alternatives,
    }
  }

  if (hasExerciseContent(currentEntry)) {
    return {
      label: 'Log and compare',
      detail: 'Use the current notes to decide whether to progress next time.',
      tone: 'hold',
      alternatives,
    }
  }

  return {
    label: 'Autofill available',
    detail: 'Use the last completed values, then adjust based on today’s warm-up.',
    tone: 'hold',
    alternatives,
  }
}
