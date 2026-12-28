import { dailyHipRoutine } from './workoutData'
import type { ExerciseEntry } from './types'

/** The routine is stored beside the day's exercises, so it syncs and exports with them. */
export const DAILY_ROUTINE_NAME = 'Daily Hip Routine'

type DayEntries = Record<string, ExerciseEntry>

/** The day's exercise entries without the routine, for anything that counts or lists gym work. */
export function withoutDailyRoutine(entries: DayEntries): DayEntries {
  const { [DAILY_ROUTINE_NAME]: _routine, ...exercises } = entries
  return exercises
}

export function getDoneStretches(entry: ExerciseEntry | undefined): string[] {
  return (entry?.setsData ?? []).filter((set) => set.reps === 'done').map((set) => set.weight)
}

/** Each finished stretch is saved by name, so changing the routine later doesn't alter old logs. */
export function createRoutineEntry(doneStretches: string[]): ExerciseEntry {
  return {
    setsData: doneStretches.map((name) => ({ weight: name, reps: 'done' })),
    notes: '',
    done: dailyHipRoutine.every((item) => doneStretches.includes(item.name)),
  }
}

export function toggleStretch(entry: ExerciseEntry | undefined, name: string): ExerciseEntry {
  const done = getDoneStretches(entry)
  return createRoutineEntry(done.includes(name) ? done.filter((item) => item !== name) : [...done, name])
}
