import { hasExerciseContent } from './entries'
import { baseWorkoutTemplates } from './workoutData'
import type { ExerciseEntry, Goal, Metrics, PersistedDataV4, WorkoutDay } from './types'

export const STORAGE_KEY = 'hipsafe-fitness-tracker-v2'

export const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

export const DEFAULT_DAY_BY_WEEKDAY: Record<number, string> = {
  0: 'Sun',
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
}

export type GoalFilter = 'All' | Goal

export const defaultMetrics: Metrics = {
  weight: '',
  waist: '',
  sleep: '',
  steps: '',
  notes: '',
  hipPain: '',
  kneePain: '',
}

export function getDefaultWorkoutDay() {
  return DEFAULT_DAY_BY_WEEKDAY[new Date().getDay()] ?? 'Tue'
}

export function parseWorkoutKey(workoutKey: string) {
  const match = workoutKey.match(/^week-(\d{4}-\d{2}-\d{2})-(.+)$/)
  if (!match) return null
  const dayIndex = DAY_ORDER.indexOf(match[2] as (typeof DAY_ORDER)[number])
  if (dayIndex < 0) return null
  return { weekMonday: match[1], day: match[2], sortKey: `${match[1]}-${dayIndex}` }
}

export function parseLegacyWorkoutKey(workoutKey: string) {
  const match = workoutKey.match(/^week-(\d+)-(.+)$/)
  if (!match) return null
  const parsedWeek = Number.parseInt(match[1], 10)
  if (Number.isNaN(parsedWeek)) return null
  return { week: parsedWeek, day: match[2] }
}

export function formatWorkoutKey(weekMonday: string, day: string) {
  return `week-${weekMonday}-${day}`
}

export function getWeekStartISO(date: Date) {
  const copy = new Date(date)
  const daysSinceMonday = (copy.getDay() + 6) % 7
  copy.setDate(copy.getDate() - daysSinceMonday)
  copy.setHours(0, 0, 0, 0)
  const year = copy.getFullYear()
  const month = String(copy.getMonth() + 1).padStart(2, '0')
  const dayOfMonth = String(copy.getDate()).padStart(2, '0')
  return `${year}-${month}-${dayOfMonth}`
}

export function weekMondayForNumber(weekNumber: number, storedWeek: number, storedWeekStartISO: string): string {
  // Calendar-day arithmetic: adding milliseconds lands on the wrong day across a clock change.
  const date = new Date(`${storedWeekStartISO}T00:00:00`)
  date.setDate(date.getDate() + (weekNumber - storedWeek) * 7)
  return getWeekStartISO(date)
}

export function formatWeekLabel(isoDate: string) {
  const date = new Date(`${isoDate}T00:00:00`)
  return `w/c ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
}

export function getTrackedWeekMondayDates(
  currentWeekMonday: string,
  history: Record<string, Record<string, ExerciseEntry>>,
  weeklyMetrics: Record<string, Metrics>,
): string[] {
  const dates = new Set<string>([currentWeekMonday])
  Object.keys(history).forEach((key) => {
    const parsed = parseWorkoutKey(key)
    if (parsed) dates.add(parsed.weekMonday)
  })
  Object.keys(weeklyMetrics).forEach((key) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key)) dates.add(key)
  })
  return Array.from(dates).sort()
}

/**
 * Converts any stored version to v4.
 * `savedAt` dates legacy data that has no `weekStartedAt`, so its weeks don't shift with today's date.
 */
export function migratePersistedData(raw: unknown, savedAt?: Date): PersistedDataV4 {
  const currentWeekStart = getWeekStartISO(new Date())

  const fallback: PersistedDataV4 = {
    version: 4,
    weekStartedAt: currentWeekStart,
    day: getDefaultWorkoutDay(),
    history: {},
    weeklyMetrics: { [currentWeekStart]: { ...defaultMetrics } },
    workoutTemplates: baseWorkoutTemplates,
    workoutOverrides: {},
    goal: undefined,
  }

  if (!raw || typeof raw !== 'object') return fallback

  type RawData = {
    version?: number
    week?: number
    weekStartedAt?: string
    day?: string
    history?: Record<string, Record<string, ExerciseEntry>>
    weeklyMetrics?: Record<string | number, Metrics>
    workoutTemplates?: Record<string, WorkoutDay>
    workoutOverrides?: Record<string, WorkoutDay>
    goal?: string
    programCompletedAt?: string
  }
  const data = raw as RawData

  if (data.version === 4) {
    return {
      version: 4,
      weekStartedAt: currentWeekStart,
      day: typeof data.day === 'string' && DAY_ORDER.includes(data.day as (typeof DAY_ORDER)[number])
        ? data.day
        : getDefaultWorkoutDay(),
      history: typeof data.history === 'object' && data.history ? data.history as Record<string, Record<string, ExerciseEntry>> : {},
      weeklyMetrics: typeof data.weeklyMetrics === 'object' && data.weeklyMetrics ? data.weeklyMetrics as Record<string, Metrics> : { [currentWeekStart]: { ...defaultMetrics } },
      workoutTemplates: baseWorkoutTemplates,
      workoutOverrides: typeof data.workoutOverrides === 'object' && data.workoutOverrides ? data.workoutOverrides as Record<string, WorkoutDay> : {},
      goal: (data.goal && (['Maintain', 'Cut', 'Bulk'] as string[]).includes(data.goal)) ? data.goal as Goal : undefined,
      programCompletedAt: typeof data.programCompletedAt === 'string' ? data.programCompletedAt : undefined,
    }
  }

  // v2 / v3 — remap integer-keyed history, weeklyMetrics, workoutOverrides to ISO date keys
  const rawHistory = typeof data.history === 'object' && data.history ? data.history as Record<string, Record<string, ExerciseEntry>> : {}
  const rawMetrics = typeof data.weeklyMetrics === 'object' && data.weeklyMetrics ? data.weeklyMetrics as Record<string | number, Metrics> : {}
  const rawOverrides = typeof data.workoutOverrides === 'object' && data.workoutOverrides ? data.workoutOverrides as Record<string, WorkoutDay> : {}

  const storedWeek = typeof data.week === 'number' ? Math.max(1, data.week) : 1
  const storedWeekStartISO = typeof data.weekStartedAt === 'string'
    ? data.weekStartedAt
    : getWeekStartISO(savedAt ?? new Date())

  const remapKey = (key: string) => {
    const legacy = parseLegacyWorkoutKey(key)
    if (!legacy) return key
    return formatWorkoutKey(weekMondayForNumber(legacy.week, storedWeek, storedWeekStartISO), legacy.day)
  }

  const history: Record<string, Record<string, ExerciseEntry>> = {}
  Object.entries(rawHistory).forEach(([key, value]) => { history[remapKey(key)] = value })

  const weeklyMetrics: Record<string, Metrics> = {}
  Object.entries(rawMetrics).forEach(([key, value]) => {
    const n = Number.parseInt(key, 10)
    const mappedKey = Number.isNaN(n) ? key : weekMondayForNumber(n, storedWeek, storedWeekStartISO)
    weeklyMetrics[mappedKey] = value
  })

  const workoutOverrides: Record<string, WorkoutDay> = {}
  Object.entries(rawOverrides).forEach(([key, value]) => { workoutOverrides[remapKey(key)] = value })

  const hasLoggedHistory = Object.values(history).some((session) => Object.keys(session ?? {}).length > 0)

  return {
    version: 4,
    weekStartedAt: currentWeekStart,
    day: typeof data.day === 'string' && DAY_ORDER.includes(data.day as (typeof DAY_ORDER)[number])
      ? data.day
      : getDefaultWorkoutDay(),
    history,
    weeklyMetrics,
    workoutTemplates: baseWorkoutTemplates,
    workoutOverrides,
    goal: (data.goal && (['Maintain', 'Cut', 'Bulk'] as string[]).includes(data.goal)) ? data.goal as Goal : undefined,
    programCompletedAt: typeof data.programCompletedAt === 'string'
      ? data.programCompletedAt
      : hasLoggedHistory ? new Date().toISOString() : undefined,
  }
}

export function buildPayload(
  weekMonday: string,
  day: string,
  history: Record<string, Record<string, ExerciseEntry>>,
  weeklyMetrics: Record<string, Metrics>,
  workoutTemplates: Record<string, WorkoutDay>,
  workoutOverrides: Record<string, WorkoutDay>,
  goal: GoalFilter,
  programCompletedAt: string | undefined,
): PersistedDataV4 {
  const storedGoal = goal !== 'All' ? goal as Goal : undefined
  return { version: 4, weekStartedAt: weekMonday, day, history, weeklyMetrics, workoutTemplates, workoutOverrides, goal: storedGoal, programCompletedAt }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isExerciseEntry(value: unknown) {
  return isPlainObject(value)
    && typeof value.notes === 'string'
    && typeof value.done === 'boolean'
    && Array.isArray(value.setsData)
    && value.setsData.every((set) => isPlainObject(set) && typeof set.weight === 'string' && typeof set.reps === 'string')
}

function isWorkoutDay(value: unknown) {
  return isPlainObject(value) && typeof value.title === 'string' && Array.isArray(value.exercises)
    && value.exercises.every((exercise) => isPlainObject(exercise) && typeof exercise.name === 'string' && typeof exercise.sets === 'number')
}

/** True only for files this app could have exported, so an unrelated JSON file can't replace real data. */
export function isRecognisedBackup(raw: unknown): boolean {
  if (!isPlainObject(raw) || ![2, 3, 4].includes(raw.version as number) || !isPlainObject(raw.history)) return false
  const parseKey = raw.version === 4 ? parseWorkoutKey : parseLegacyWorkoutKey

  const historyValid = Object.entries(raw.history).every(([key, session]) =>
    Boolean(parseKey(key)) && isPlainObject(session) && Object.values(session).every(isExerciseEntry))
  const metricsValid = raw.weeklyMetrics === undefined
    || (isPlainObject(raw.weeklyMetrics) && Object.values(raw.weeklyMetrics).every((metrics) =>
      isPlainObject(metrics) && Object.values(metrics).every((value) => typeof value === 'string')))
  const overridesValid = raw.workoutOverrides === undefined
    || (isPlainObject(raw.workoutOverrides) && Object.values(raw.workoutOverrides).every(isWorkoutDay))

  return historyValid && metricsValid && overridesValid
}

export type DataSummary = { sessions: number; latest: string | null }

/** Counts days with logged work, and dates the most recent one. */
export function summariseData(data: Pick<PersistedDataV4, 'history'>): DataSummary {
  const dates = Object.entries(data.history)
    .filter(([, session]) => Object.values(session).some(hasExerciseContent))
    .map(([key]) => parseWorkoutKey(key))
    .filter((parsed): parsed is NonNullable<typeof parsed> => Boolean(parsed))
    .map((parsed) => {
      const date = new Date(`${parsed.weekMonday}T00:00:00`)
      date.setDate(date.getDate() + DAY_ORDER.indexOf(parsed.day as (typeof DAY_ORDER)[number]))
      return date.getTime()
    })

  return {
    sessions: dates.length,
    latest: dates.length > 0
      ? new Date(Math.max(...dates)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
      : null,
  }
}

export function describeData(data: Pick<PersistedDataV4, 'history'>) {
  const { sessions, latest } = summariseData(data)
  if (!latest) return 'no logged days'
  return `${sessions} logged ${sessions === 1 ? 'day' : 'days'}, latest ${latest}`
}
