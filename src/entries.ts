import { getExerciseInputConfig } from './workoutData'
import type { ExerciseEntry, SetEntry } from './types'

export function getInitialSetEntries(count: number): SetEntry[] {
  return Array.from({ length: count }, () => ({ weight: '', reps: '' }))
}

export function hasExerciseContent(entry: ExerciseEntry) {
  return entry.done || entry.notes.trim().length > 0 || countLoggedSets(entry) > 0
}

export function isSetLogged(set: SetEntry, exerciseName?: string) {
  const hasPrimaryRequirement = exerciseName ? Boolean(getExerciseInputConfig(exerciseName).primaryLabel) : false
  const hasWeight = set.weight.trim().length > 0
  const hasReps = set.reps.trim().length > 0

  return hasPrimaryRequirement ? hasWeight && hasReps : hasWeight || hasReps
}

export function countLoggedSets(entry: ExerciseEntry, exerciseName?: string) {
  return entry.setsData.filter((set) => isSetLogged(set, exerciseName)).length
}

export function isExerciseComplete(entry: ExerciseEntry, plannedSetCount: number, exerciseName?: string) {
  return entry.done || countLoggedSets(entry, exerciseName) >= Math.max(1, plannedSetCount)
}
