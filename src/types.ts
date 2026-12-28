import type { InputHTMLAttributes } from 'react'

export type Exercise = {
  name: string
  sets: number
  reps: string
  tip?: string
  day?: string
  duration?: string
  swappedFrom?: string
}

export type SetEntry = {
  weight: string
  reps: string
}

export type ExerciseInputConfig = {
  primaryLabel?: string
  primaryPlaceholder?: string
  primaryInputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode']
  secondaryLabel?: string
  secondaryPlaceholder?: string
}

export type ExerciseDifficulty = '' | 'Easy' | 'OK' | 'Hard' | 'Pain'

export type ExerciseEntry = {
  setsData: SetEntry[]
  notes: string
  done: boolean
  difficulty?: ExerciseDifficulty
}

export type ExerciseRecommendation = {
  label: string
  detail: string
  tone: 'progress' | 'hold' | 'reduce'
  alternatives?: string[]
}

export type WorkoutDay = {
  title: string
  duration: string
  exercises: Exercise[]
  warmup?: Exercise[]
  cooldown?: Exercise[]
  note?: string
}

export type Metrics = {
  weight: string
  waist: string
  sleep: string
  steps: string
  notes: string
  hipPain: string
  kneePain: string
}

export type Goal = 'Maintain' | 'Cut' | 'Bulk'

export type FreeEntryExercise = {
  name: string
  category: 'Strength' | 'Cardio' | 'Core' | 'Mobility' | 'Stretches' | 'Legs'
  sets: number
  reps: string
  tip?: string
  goalTags?: Exclude<Goal, 'Maintain'>[]
}

export type PersistedDataV2 = {
  version: 2 | 3
  week: number
  day: string
  history: Record<string, Record<string, ExerciseEntry>>
  weeklyMetrics: Record<number, Metrics>
  workoutTemplates: Record<string, WorkoutDay>
  workoutOverrides?: Record<string, WorkoutDay>
}

export type PersistedDataV3 = Omit<PersistedDataV2, 'version'> & {
  version: 3
  goal?: Goal
  programCompletedAt?: string
  /** ISO date (yyyy-mm-dd) of the Monday of the week the counter last advanced to. */
  weekStartedAt?: string
}

export type PersistedDataV4 = {
  version: 4
  weekStartedAt: string
  day: string
  history: Record<string, Record<string, ExerciseEntry>>
  weeklyMetrics: Record<string, Metrics>
  workoutTemplates: Record<string, WorkoutDay>
  workoutOverrides: Record<string, WorkoutDay>
  goal?: Goal
  programCompletedAt?: string
}

export type LegacyData = Partial<Omit<PersistedDataV2, 'version'>>

export type PreviewDevice = {
  id: string
  label: string
  width: number
  height: number
}

export type CustomExerciseDraft = {
  name: string
  sets: string
  reps: string
}

export type DaySwapDraft = {
  fromDay: string
  toDay: string
}
