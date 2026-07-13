import { type CSSProperties, ChangeEvent, useEffect, useMemo, useRef, useState } from 'react'
import {
  User,
  browserLocalPersistence,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  setPersistence,
  signOut,
} from 'firebase/auth'
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'
import {
  auth,
  db,
  firebaseConfigError,
  firebaseConfigReady,
  googleProvider,
} from './firebase'
import ExerciseGallery from './components/ExerciseGallery'
import {
  EXERCISE_ALTERNATIVES,
  FREE_ENTRY_EXERCISES,
  NO_PRIMARY_INPUT_EXERCISES,
  baseWorkoutTemplates,
  getExerciseInputConfig,
  uniqueExercisesByName,
} from './workoutData'
import type {
  CustomExerciseDraft,
  DaySwapDraft,
  Exercise,
  ExerciseDifficulty,
  ExerciseEntry,
  ExerciseRecommendation,
  FreeEntryExercise,
  Goal,
  LegacyData,
  Metrics,
  PersistedDataV3,
  PersistedDataV4,
  PreviewDevice,
  SetEntry,
  WorkoutDay,
} from './types'

const STORAGE_KEY = 'hipsafe-fitness-tracker-v2'
const EXPORT_PREFIX = 'hipsafe-fitness-backup'
const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
const MAIN_DAYS = ['Tue', 'Wed', 'Thu']
const TABS = ['Workout', 'Exercise Library', 'Weekly Review', 'History', 'Progress'] as const
const TAB_ICONS: Record<(typeof TABS)[number], string> = {
  Workout: '🏋',
  'Exercise Library': '📚',
  'Weekly Review': '📝',
  History: '🕘',
  Progress: '📈',
}
const REMOTE_DOC_ID = 'primary'
const DIFFICULTY_OPTIONS: ExerciseDifficulty[] = ['', 'Easy', 'OK', 'Hard', 'Pain']
const PREVIEW_DEVICES: PreviewDevice[] = [
  { id: 'desktop', label: 'Desktop', width: 1440, height: 1024 },
  { id: 'tablet', label: 'Tablet', width: 834, height: 1112 },
  { id: 'mobile', label: 'Mobile', width: 390, height: 844 },
]

const DEFAULT_DAY_BY_WEEKDAY: Record<number, string> = {
  0: 'Sun',
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
}

type GoalFilter = 'All' | Goal

const GOAL_OPTIONS: GoalFilter[] = ['All', 'Cut', 'Bulk', 'Maintain']

const GOAL_HINTS: Record<GoalFilter, string> = {
  All: 'No specific goal — all exercises shown.',
  Maintain: 'Keep loads steady and focus on clean, comfortable reps.',
  Cut: 'Shorter rests, add the Cut-tagged conditioning finishers to your days.',
  Bulk: 'Small load increases on main lifts, add the Bulk-tagged accessories.',
}



const defaultMetrics: Metrics = {
  weight: '83',
  waist: '',
  sleep: '6.5',
  steps: '',
  notes: '',
  hipPain: '',
  kneePain: '',
}

function getInitialSetEntries(count: number): SetEntry[] {
  return Array.from({ length: count }, () => ({ weight: '', reps: '' }))
}

function hasExerciseContent(entry: ExerciseEntry) {
  return entry.done || entry.notes.trim().length > 0 || countLoggedSets(entry) > 0
}

function isSetLogged(set: SetEntry, exerciseName?: string) {
  const hasPrimaryRequirement = exerciseName ? Boolean(getExerciseInputConfig(exerciseName).primaryLabel) : false
  const hasWeight = set.weight.trim().length > 0
  const hasReps = set.reps.trim().length > 0

  return hasPrimaryRequirement ? hasWeight && hasReps : hasWeight || hasReps
}

function countLoggedSets(entry: ExerciseEntry, exerciseName?: string) {
  return entry.setsData.filter((set) => isSetLogged(set, exerciseName)).length
}

function isExerciseComplete(entry: ExerciseEntry, plannedSetCount: number, exerciseName?: string) {
  return entry.done || countLoggedSets(entry, exerciseName) >= Math.max(1, plannedSetCount)
}

function getDefaultExpandedState(_entry: ExerciseEntry) {
  return false
}

const SESSION_EXPANDED_KEY = 'hipsafe-expanded-v1'

function readSessionExpanded(): Record<string, boolean> {
  try {
    const raw = sessionStorage.getItem(SESSION_EXPANDED_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function getDefaultWorkoutDay() {
  return DEFAULT_DAY_BY_WEEKDAY[new Date().getDay()] ?? 'Tue'
}

function parseWorkoutKey(workoutKey: string) {
  const match = workoutKey.match(/^week-(\d{4}-\d{2}-\d{2})-(.+)$/)
  if (!match) return null
  const dayIndex = DAY_ORDER.indexOf(match[2] as (typeof DAY_ORDER)[number])
  if (dayIndex < 0) return null
  return { weekMonday: match[1], day: match[2], sortKey: `${match[1]}-${dayIndex}` }
}

function parseLegacyWorkoutKey(workoutKey: string) {
  const match = workoutKey.match(/^week-(\d+)-(.+)$/)
  if (!match) return null
  const parsedWeek = Number.parseInt(match[1], 10)
  if (Number.isNaN(parsedWeek)) return null
  return { week: parsedWeek, day: match[2] }
}

function formatWorkoutKey(weekMonday: string, day: string) {
  return `week-${weekMonday}-${day}`
}

function createLoggedExerciseFromEntry(name: string, entry: ExerciseEntry): Exercise {
  return {
    name,
    sets: Math.max(1, entry.setsData.length),
    reps: getExerciseInputConfig(name).secondaryPlaceholder ?? 'Logged entry',
    tip: 'Logged from previous data',
  }
}

function mergeLoggedExercises(workout: WorkoutDay, entries: Record<string, ExerciseEntry>) {
  const plannedNames = new Set(workout.exercises.map((exercise) => exercise.name))
  const recoveredExercises = Object.entries(entries)
    .filter(([name, entry]) => !plannedNames.has(name) && hasExerciseContent(entry))
    .map(([name, entry]) => createLoggedExerciseFromEntry(name, entry))

  if (recoveredExercises.length === 0) return workout

  return {
    ...workout,
    exercises: [...workout.exercises, ...recoveredExercises],
  }
}

function getWorkoutForWeekDay(
  weekMonday: string,
  day: string,
  templates: Record<string, WorkoutDay>,
  overrides: Record<string, WorkoutDay>,
  history: Record<string, Record<string, ExerciseEntry>>,
) {
  const key = formatWorkoutKey(weekMonday, day)
  const workout = overrides[key] ?? templates[day] ?? baseWorkoutTemplates[day]
  return mergeLoggedExercises(workout, history[key] || {})
}

function getWorkoutOverrideKey(weekMonday: string, day: string) {
  return formatWorkoutKey(weekMonday, day)
}

function setWorkoutOverrideForDay(
  overrides: Record<string, WorkoutDay>,
  weekMonday: string,
  day: string,
  workout: WorkoutDay,
) {
  return {
    ...overrides,
    [getWorkoutOverrideKey(weekMonday, day)]: workout,
  }
}

function findExerciseDefinition(exerciseName: string): Exercise | null {
  for (const template of Object.values(baseWorkoutTemplates)) {
    const match = [...template.exercises, ...(template.warmup ?? []), ...(template.cooldown ?? [])]
      .find((exercise) => exercise.name === exerciseName)
    if (match) return { ...match }
  }

  const freeEntry = FREE_ENTRY_EXERCISES.find((exercise) => exercise.name === exerciseName)
  return freeEntry ? { name: freeEntry.name, sets: freeEntry.sets, reps: freeEntry.reps, tip: freeEntry.tip } : null
}

function createRestOverride(day: string, note: string): WorkoutDay {
  return {
    ...(baseWorkoutTemplates[day] ?? { title: 'Rest', duration: '', exercises: [] }),
    title: 'Rest',
    duration: '',
    note,
    warmup: [],
    exercises: [],
    cooldown: [],
  }
}

function findPreviousExerciseEntry(
  history: Record<string, Record<string, ExerciseEntry>>,
  currentWorkoutKey: string,
  exerciseName: string,
) {
  const current = parseWorkoutKey(currentWorkoutKey)
  const entries = Object.entries(history)
    .map(([key, session]) => {
      const parsed = parseWorkoutKey(key)
      const entry = session[exerciseName]
      return parsed && entry && hasExerciseContent(entry) ? { parsed, entry } : null
    })
    .filter((item): item is { parsed: NonNullable<ReturnType<typeof parseWorkoutKey>>, entry: ExerciseEntry } => Boolean(item))
    .filter((item) => !current || item.parsed.sortKey < current.sortKey)
    .sort((a, b) => (b.parsed.sortKey > a.parsed.sortKey ? 1 : -1))

  return entries[0]?.entry ?? null
}

function hasPainSignal(entry: ExerciseEntry) {
  return entry.difficulty === 'Pain' || /\b(pain|ache|sore|hip|knee|sharp|flare|pinch|limp|irritated|worse)\b/i.test(entry.notes)
}

function hasEasySignal(entry: ExerciseEntry) {
  return entry.difficulty === 'Easy' || /\b(easy|fine|comfortable|strong|smooth|no pain|pain free)\b/i.test(entry.notes)
}

function hasHardSignal(entry: ExerciseEntry) {
  return entry.difficulty === 'Hard' || /\b(hard|heavy|tough|failed|struggle|form|grind|fatigue)\b/i.test(entry.notes)
}

function getExerciseCategory(exerciseName: string): FreeEntryExercise['category'] {
  const match = FREE_ENTRY_EXERCISES.find((exercise) => exercise.name === exerciseName)
  if (match) return match.category
  if (/Rowing|Incline Walk/i.test(exerciseName)) return 'Cardio'
  if (/Crunch|Bug|Plank|Rollout|Knee Raise/i.test(exerciseName)) return 'Core'
  if (/Stretch|Foam|Pigeon|90\/90/i.test(exerciseName)) return 'Mobility'
  if (/Press.*Leg|Leg Press|Squat|Lunge|Deadlift|Hamstring|Calf|Glute|Hip Thrust|Hip Abductor/i.test(exerciseName)) return 'Legs'
  return 'Strength'
}

function getExerciseAlternatives(exerciseName: string) {
  const explicit = EXERCISE_ALTERNATIVES[exerciseName] ?? []
  if (explicit.length > 0) return explicit.filter((name) => name !== exerciseName)

  const category = getExerciseCategory(exerciseName)
  return FREE_ENTRY_EXERCISES
    .filter((exercise) => exercise.category === category && exercise.name !== exerciseName)
    .slice(0, 3)
    .map((exercise) => exercise.name)
}

function getActionableExerciseAlternatives(exerciseName: string, existingExerciseNames: string[]) {
  const existingNames = new Set(existingExerciseNames)
  const category = getExerciseCategory(exerciseName)
  const candidates = uniqueExercisesByName([
    ...getExerciseAlternatives(exerciseName)
      .map((name) => FREE_ENTRY_EXERCISES.find((exercise) => exercise.name === name))
      .filter((exercise): exercise is FreeEntryExercise => Boolean(exercise)),
    ...FREE_ENTRY_EXERCISES.filter((exercise) => exercise.category === category),
    ...FREE_ENTRY_EXERCISES.filter((exercise) => exercise.category !== category),
  ])

  return candidates
    .filter((exercise) => exercise.name !== exerciseName)
    .filter((exercise) => !existingNames.has(exercise.name))
    .filter((exercise) => Boolean(findExerciseDefinition(exercise.name)))
    .slice(0, 4)
    .map((exercise) => exercise.name)
}

function getSwapOptionsForExercise(exercise: Exercise, existingExerciseNames: string[]) {
  const originalName = exercise.swappedFrom ?? exercise.name
  const restoreOption = exercise.swappedFrom && !existingExerciseNames.includes(exercise.swappedFrom)
    ? [exercise.swappedFrom]
    : []

  const comparableOptions = getActionableExerciseAlternatives(originalName, existingExerciseNames)
    .filter((name) => name !== exercise.name)

  return Array.from(new Set([...restoreOption, ...comparableOptions])).slice(0, 5)
}

function getExerciseRecommendation(
  exercise: Exercise,
  currentEntry: ExerciseEntry,
  previousEntry: ExerciseEntry | null,
): ExerciseRecommendation {
  const alternatives = getExerciseAlternatives(exercise.name)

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

function getDefaultRestSeconds(exerciseName: string) {
  if (/Rowing|Incline Walk|Stretch|Foam Roll|Pigeon|90\/90/i.test(exerciseName)) return 0
  if (NO_PRIMARY_INPUT_EXERCISES.has(exerciseName)) return 45
  if (/Bench|Press|Squat|Deadlift|Leg Press|Hip Thrust|Row|Pulldown/i.test(exerciseName)) return 90
  return 60
}

function formatTimer(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return `${minutes}:${String(remainder).padStart(2, '0')}`
}

function parseLoggedNumber(value: string) {
  const match = value.replace(',', '.').match(/\d+(\.\d+)?/)
  return match ? Number.parseFloat(match[0]) : 0
}

function getReadinessSummary(
  weekMonday: string,
  history: Record<string, Record<string, ExerciseEntry>>,
  metrics: Metrics,
  templates: Record<string, WorkoutDay>,
  overrides: Record<string, WorkoutDay>,
) {
  let logged = 0
  let complete = 0
  let painFlags = 0
  let hardFlags = 0
  let easyFlags = 0
  const notes: string[] = []

  DAY_ORDER.forEach((dayOption) => {
    const workoutForDay = getWorkoutForWeekDay(weekMonday, dayOption, templates, overrides, history)
    const entriesForDay = history[formatWorkoutKey(weekMonday, dayOption)] || {}

    workoutForDay.exercises.forEach((exercise) => {
      const entry = entriesForDay[exercise.name]
      if (!entry || !hasExerciseContent(entry)) return

      logged += 1
      if (isExerciseComplete(entry, exercise.sets, exercise.name)) complete += 1
      if (hasPainSignal(entry)) painFlags += 1
      if (hasHardSignal(entry)) hardFlags += 1
      if (hasEasySignal(entry)) easyFlags += 1
      if (entry.notes.trim()) notes.push(`${exercise.name}: ${entry.notes.trim()}`)
    })
  })

  const hipPain = parseLoggedNumber(metrics.hipPain)
  const kneePain = parseLoggedNumber(metrics.kneePain)
  const sleep = parseLoggedNumber(metrics.sleep)
  const painConcern = painFlags > 0 || hipPain >= 4 || kneePain >= 4
  const lowRecovery = Boolean(sleep && sleep < 6.5)

  let status = 'Ready to build'
  let guidance = 'Progress small where sets were completed and difficulty was Easy or OK.'

  if (painConcern) {
    status = 'Be conservative'
    guidance = 'Pain was flagged. Repeat, reduce, or swap irritating lower-body/core work before adding load.'
  } else if (hardFlags > easyFlags || lowRecovery) {
    status = 'Hold steady'
    guidance = 'Hard sessions or lower recovery were logged. Repeat the week’s targets before progressing.'
  } else if (logged === 0) {
    status = 'No logged signal yet'
    guidance = 'Log a few exercises with difficulty and notes before changing targets.'
  }

  return {
    status,
    guidance,
    logged,
    complete,
    painFlags,
    hardFlags,
    easyFlags,
    notes: notes.slice(0, 4),
  }
}

function shouldPreferRedirectSignIn() {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false

  const mobileUserAgent = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  const narrowViewport = window.matchMedia('(max-width: 767px)').matches

  return mobileUserAgent || narrowViewport
}

function getWeekStartISO(date: Date) {
  const copy = new Date(date)
  const daysSinceMonday = (copy.getDay() + 6) % 7
  copy.setDate(copy.getDate() - daysSinceMonday)
  copy.setHours(0, 0, 0, 0)
  const year = copy.getFullYear()
  const month = String(copy.getMonth() + 1).padStart(2, '0')
  const dayOfMonth = String(copy.getDate()).padStart(2, '0')
  return `${year}-${month}-${dayOfMonth}`
}

function weekMondayForNumber(weekNumber: number, storedWeek: number, storedWeekStartISO: string): string {
  const storedDate = new Date(`${storedWeekStartISO}T00:00:00`)
  const diffMs = (weekNumber - storedWeek) * 7 * 24 * 60 * 60 * 1000
  return getWeekStartISO(new Date(storedDate.getTime() + diffMs))
}

function formatWeekLabel(isoDate: string) {
  const date = new Date(`${isoDate}T00:00:00`)
  return `w/c ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
}

function getTrackedWeekMondayDates(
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

function migratePersistedData(raw: unknown): PersistedDataV4 {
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
  const storedWeekStartISO = typeof data.weekStartedAt === 'string' ? data.weekStartedAt : currentWeekStart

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

function buildPayload(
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

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function formatExportName() {
  const iso = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  return `${EXPORT_PREFIX}-${iso}.json`
}

function getRemoteDocRef(user: User) {
  return doc(db, 'users', user.uid, 'trackerData', REMOTE_DOC_ID)
}

function SimpleRoutineCard({
  item,
  compact = false,
}: {
  item: Exercise
  compact?: boolean
}) {
  return (
    <div className={`card subtle routine-card${compact ? ' compact-routine-card' : ''}`}>
      <ExerciseGallery exerciseName={item.name} compact hideMeta={compact} />
      <div className="exercise-title">{item.name}</div>
      {item.day && <div className="muted">Day: {item.day}</div>}
      <div className="muted">Sets/Reps: {item.sets} × {item.reps}</div>
      {item.duration && <div className="muted">Duration: {item.duration}</div>}
    </div>
  )
}

function DailySupportSection({
  title,
  items,
  expanded,
  onToggle,
}: {
  title: string
  items?: Exercise[]
  expanded: boolean
  onToggle: () => void
}) {
  if (!items?.length) return null

  return (
    <div className="card subtle support-section">
      <div className="section-head">
        <div>
          <h3>{title}</h3>
          <p className="muted">Built into the day so the hip prep and recovery are harder to skip.</p>
        </div>
        <button
          type="button"
          className="icon-toggle"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-label={expanded ? `Collapse ${title}` : `Expand ${title}`}
          title={expanded ? `Collapse ${title}` : `Expand ${title}`}
        >
          {expanded ? '−' : '+'}
        </button>
      </div>
      {expanded && (
        <div className="support-grid">
          {items.map((item) => <SimpleRoutineCard key={`${title}-${item.name}`} item={item} compact />)}
        </div>
      )}
    </div>
  )
}

function ExpandCollapseIcon({ expanded }: { expanded: boolean }) {
  return (
    <img
      className="expand-collapse-icon"
      src={expanded ? 'https://img.icons8.com/color/1200/collapse.jpg' : 'https://img.icons8.com/color/1200/expand.jpg'}
      alt=""
      aria-hidden="true"
      loading="lazy"
    />
  )
}

function ExerciseTrackerCard({
  exercise,
  entry,
  currentDay,
  isExpanded,
  canRemove,
  isPlanChange,
  previousEntry,
  existingExerciseNames,
  onChange,
  onToggleExpanded,
  onMoveExercise,
  onRemoveExercise,
  onSwapExercise,
}: {
  exercise: Exercise
  entry: ExerciseEntry
  currentDay: string
  isExpanded: boolean
  canRemove: boolean
  isPlanChange: boolean
  previousEntry: ExerciseEntry | null
  existingExerciseNames: string[]
  onChange: (value: ExerciseEntry) => void
  onToggleExpanded: () => void
  onMoveExercise: (exerciseName: string, toDay: string) => void
  onRemoveExercise: (exerciseName: string) => void
  onSwapExercise: (exerciseName: string, replacementName: string) => void
}) {
  const setsData = entry.setsData.length > 0 ? entry.setsData : getInitialSetEntries(exercise.sets)
  const normalizedEntry = { ...entry, setsData }
  const hasContent = hasExerciseContent(normalizedEntry)
  const inputConfig = getExerciseInputConfig(exercise.name)
  const showPrimaryInput = Boolean(inputConfig.primaryLabel)
  const plannedSetCount = exercise.sets
  const loggedSetCount = countLoggedSets(normalizedEntry, exercise.name)
  const isComplete = isExerciseComplete(normalizedEntry, plannedSetCount, exercise.name)
  const recommendation = getExerciseRecommendation(exercise, normalizedEntry, previousEntry)
  const alternatives = getSwapOptionsForExercise(exercise, existingExerciseNames)
  const defaultRestSeconds = getDefaultRestSeconds(exercise.name)
  const [timerSeconds, setTimerSeconds] = useState(defaultRestSeconds)
  const [timerRunning, setTimerRunning] = useState(false)
  const [showLastPlaceholders, setShowLastPlaceholders] = useState(false)

  useEffect(() => {
    setTimerSeconds(defaultRestSeconds)
    setTimerRunning(false)
  }, [defaultRestSeconds])

  useEffect(() => {
    if (!timerRunning || timerSeconds <= 0) return undefined

    const timerId = window.setInterval(() => {
      setTimerSeconds((seconds) => {
        if (seconds <= 1) {
          window.clearInterval(timerId)
          setTimerRunning(false)
          return 0
        }
        return seconds - 1
      })
    }, 1000)

    return () => window.clearInterval(timerId)
  }, [timerRunning, timerSeconds])

  return (
    <div className={`card exercise-card${isExpanded ? ' expanded' : ' collapsed'}${isPlanChange ? ' plan-change' : ''}`}>
      <div className="exercise-summary-row">
        <div className="exercise-summary-copy">
          <div className="exercise-title">{exercise.name}</div>
          <div className="muted">{loggedSetCount}/{plannedSetCount} logged · target {exercise.reps}</div>
          <div className="exercise-chip-row">
            {isPlanChange && <span className="exercise-chip plan-change-chip">{exercise.swappedFrom ? `Swapped from ${exercise.swappedFrom}` : 'Changed plan'}</span>}
            {isComplete && <span className="exercise-chip complete">Complete</span>}
            {!isComplete && loggedSetCount > 0 && <span className="exercise-chip">{loggedSetCount}/{plannedSetCount} logged</span>}
            {!hasContent && <span className="exercise-chip muted-chip">Empty</span>}
            {previousEntry && <span className="exercise-chip muted-chip">Last log found</span>}
          </div>
        </div>
        <div className="exercise-summary-actions">
          {canRemove && (
            <button
              type="button"
              className="exercise-remove-icon"
              onClick={() => onRemoveExercise(exercise.name)}
              aria-label={`Remove ${exercise.name}`}
              title={`Remove ${exercise.name}`}
            >
              ×
            </button>
          )}
          <button
            type="button"
            className="icon-toggle collapse-toggle"
            onClick={onToggleExpanded}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? `Collapse ${exercise.name}` : `Expand ${exercise.name}`}
            title={isExpanded ? `Collapse ${exercise.name}` : `Expand ${exercise.name}`}
          >
            <ExpandCollapseIcon expanded={isExpanded} />
          </button>
        </div>
      </div>

      {isExpanded && (
        <>
          <ExerciseGallery exerciseName={exercise.name} />
          {previousEntry && (
            <div className={`recommendation-line ${recommendation.tone}`} title={recommendation.detail}>
              <span className="recommendation-label">
                {recommendation.tone === 'progress' ? '▲' : recommendation.tone === 'reduce' ? '▼' : '▶'} {recommendation.label}
              </span>
              <button type="button" className="text-action" onClick={() => setShowLastPlaceholders((value) => !value)}>
                Use last
              </button>
            </div>
          )}
          {alternatives.length > 0 && (
            <div className="similar-exercise-row swap-row">
              <span className="muted">{hasContent ? 'Swap locked:' : 'Swap:'}</span>
              {alternatives.map((alternative) => (
                <button
                  type="button"
                  key={alternative}
                  className="text-action"
                  disabled={hasContent}
                  title={hasContent ? 'Logged data exists. Keep this exercise to protect the saved entry.' : exercise.swappedFrom === alternative ? `Restore ${alternative}` : `Swap to ${alternative}`}
                  onClick={() => onSwapExercise(exercise.name, alternative)}
                >
                  {exercise.swappedFrom === alternative ? `Restore ${alternative}` : alternative}
                </button>
              ))}
            </div>
          )}
          <div className="exercise-head">
            <div className="exercise-actions">
              <label className="move-label">
                Move day
                <select
                  value={currentDay}
                  disabled={hasContent}
                  title={hasContent ? 'Logged data exists. Keep this exercise on this day to protect the saved entry.' : 'Move this exercise'}
                  onChange={(event) => onMoveExercise(exercise.name, event.target.value)}
                >
                  {DAY_ORDER.map((dayOption) => <option key={dayOption} value={dayOption}>{dayOption}</option>)}
                </select>
              </label>
            </div>
          </div>

          <div className="sets-grid">
            {setsData.map((setEntry, index) => (
              <div key={`${exercise.name}-${index}`} className="set-box">
                <strong className="set-box-title">Set {index + 1}</strong>
                {index >= plannedSetCount && (
                  <button
                    type="button"
                    className="set-remove-button"
                    aria-label={`Remove set ${index + 1}`}
                    title={`Remove set ${index + 1}`}
                    onClick={() => onChange({ ...entry, setsData: setsData.filter((_, setIndex) => setIndex !== index) })}
                  >
                    ×
                  </button>
                )}
                {showPrimaryInput && (
                  <label className="set-field">
                    <span>{inputConfig.primaryLabel}</span>
                    <input
                      value={setEntry.weight}
                      placeholder={(showLastPlaceholders && previousEntry?.setsData[index]?.weight) || inputConfig.primaryPlaceholder}
                      inputMode={inputConfig.primaryInputMode}
                      onChange={(event) => {
                        const next = setsData.map((set, setIndex) => setIndex === index ? { ...set, weight: event.target.value } : set)
                        onChange({ ...entry, setsData: next })
                      }}
                    />
                  </label>
                )}
                <label className="set-field">
                  <span>{inputConfig.secondaryLabel}</span>
                  <input
                    value={setEntry.reps}
                    placeholder={(showLastPlaceholders && previousEntry?.setsData[index]?.reps) || inputConfig.secondaryPlaceholder || exercise.reps}
                    onChange={(event) => {
                      const next = setsData.map((set, setIndex) => setIndex === index ? { ...set, reps: event.target.value } : set)
                      onChange({ ...entry, setsData: next })
                    }}
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="exercise-utility-row">
            <button
              type="button"
              className="add-set-link"
              onClick={() => onChange({ ...entry, setsData: [...setsData, { weight: '', reps: '' }] })}
            >
              + Add set
            </button>
            {defaultRestSeconds > 0 && (
              <div className="timer-strip">
                <span>Rest {formatTimer(timerSeconds)}</span>
                <div className="timer-actions">
                  <button
                    type="button"
                    className="text-action"
                    onClick={() => setTimerRunning((running) => !running)}
                  >
                    {timerRunning ? 'Pause' : 'Start'}
                  </button>
                  <button
                    type="button"
                    className="text-action"
                    onClick={() => {
                      setTimerRunning(false)
                      setTimerSeconds(defaultRestSeconds)
                    }}
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="exercise-foot">
            <div className="exercise-foot-topline">
              <label className="difficulty-inline">
                Difficulty
                <select
                  value={entry.difficulty ?? ''}
                  onChange={(event) => onChange({ ...entry, setsData, difficulty: event.target.value as ExerciseDifficulty })}
                >
                  {DIFFICULTY_OPTIONS.map((option) => (
                    <option key={option || 'blank'} value={option}>{option || 'Not set'}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className={`completion-toggle${isComplete ? ' complete' : ''}`}
                aria-pressed={isComplete}
                onClick={() => onChange({ ...entry, setsData, done: !isComplete })}
              >
                {isComplete ? '✓ Complete' : 'Mark complete'}
              </button>
            </div>
            <label className="grow">
              Notes
              <input
                value={entry.notes}
                placeholder="Easy, hard, hip felt fine, knee ache..."
                onChange={(event) => onChange({ ...entry, setsData, notes: event.target.value })}
              />
            </label>
          </div>
        </>
      )}
    </div>
  )
}

function PreviewPortal() {
  return (
    <div className="preview-shell">
      <header className="preview-header card">
        <div>
          <p className="eyebrow">Local Preview Portal</p>
          <h1>Desktop, Tablet and Mobile</h1>
          <p className="hero-copy">Use this page during `npm run dev` to review the same app in three viewport classes before deploying.</p>
        </div>
        <div className="hero-actions">
          <a className="portal-link" href="./">Open main app</a>
          <a className="portal-link" href="./?preview=1">Refresh portal</a>
        </div>
      </header>

      <section className="preview-grid">
        {PREVIEW_DEVICES.map((device) => (
          <article key={device.id} className="card preview-card">
            <div className="preview-card-head">
              <div>
                <div className="exercise-title">{device.label}</div>
                <div className="muted">{device.width} × {device.height}</div>
              </div>
              <a className="portal-link secondary-link" href={`./?embedded=1&device=${device.id}`}>Open alone</a>
            </div>
            <div
              className={`device-shell device-${device.id}`}
              style={
                {
                  '--device-width': `${device.width}px`,
                  '--device-height': `${device.height}px`,
                } as CSSProperties
              }
            >
              <iframe
                className="device-frame"
                src={`./?embedded=1&device=${device.id}`}
                title={`${device.label} preview`}
              />
            </div>
          </article>
        ))}
      </section>
    </div>
  )
}

function TrackerApp({
  embedded,
  device,
}: {
  embedded: boolean
  device: string | null
}) {
  const loadedRef = useRef(false)
  const remoteReadyRef = useRef(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const syncTimerRef = useRef<number | null>(null)

  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>('Workout')
  const [libraryCategory, setLibraryCategory] = useState<'All' | FreeEntryExercise['category']>('All')

  const [libraryGoal, setLibraryGoal] = useState<'All' | 'Cut' | 'Bulk'>('All')
  const [goal, setGoal] = useState<GoalFilter>('All')
  const [programCompletedAt, setProgramCompletedAt] = useState<string | undefined>(undefined)
  const [showCompletionBanner, setShowCompletionBanner] = useState(false)
  const [showAddExercise, setShowAddExercise] = useState(false)
  const [addFilter, setAddFilter] = useState<'All' | FreeEntryExercise['category']>('All')
  const [customExerciseDraft, setCustomExerciseDraft] = useState<CustomExerciseDraft>({ name: '', sets: '3', reps: '' })
  const [daySwapDraft, setDaySwapDraft] = useState<DaySwapDraft>({ fromDay: 'Thu', toDay: 'Fri' })
  const [showAdminMenu, setShowAdminMenu] = useState(false)
  const [showBackToTop, setShowBackToTop] = useState(false)
  const [weekMonday, setWeekMonday] = useState<string>(getWeekStartISO(new Date()))
  const [day, setDay] = useState(getDefaultWorkoutDay)
  const [history, setHistory] = useState<Record<string, Record<string, ExerciseEntry>>>({})
  const [expandedExercises, setExpandedExercises] = useState<Record<string, boolean>>(readSessionExpanded)
  const [expandedSupportSections, setExpandedSupportSections] = useState<Record<string, boolean>>({
    warmup: true,
    cooldown: false,
  })
  const [weeklyMetrics, setWeeklyMetrics] = useState<Record<string, Metrics>>(() => ({ [getWeekStartISO(new Date())]: { ...defaultMetrics } }))
  const [workoutTemplates, setWorkoutTemplates] = useState<Record<string, WorkoutDay>>(baseWorkoutTemplates)
  const [workoutOverrides, setWorkoutOverrides] = useState<Record<string, WorkoutDay>>({})
  const [status, setStatus] = useState('Autosave ready')
  const [syncStatus, setSyncStatus] = useState(
    firebaseConfigReady ? 'Remote sync not connected' : 'Firebase config missing',
  )
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(firebaseConfigReady)
  const [remoteSyncEnabled, setRemoteSyncEnabled] = useState(false)
  const [authDebug, setAuthDebug] = useState({
    persistence: 'pending',
    redirect: 'idle',
    authState: 'waiting',
    method: 'idle',
    lastError: 'none',
  })

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) {
      loadedRef.current = true
      return
    }

    try {
      const parsed = JSON.parse(stored)
      const hadCompletionStamp = Boolean(
        parsed && typeof parsed === 'object' && (parsed as { programCompletedAt?: unknown }).programCompletedAt,
      )
      const migrated = migratePersistedData(parsed)
      setWeekMonday(migrated.weekStartedAt)
      setHistory(migrated.history)
      setWeeklyMetrics(migrated.weeklyMetrics)
      setWorkoutTemplates(migrated.workoutTemplates)
      setWorkoutOverrides(migrated.workoutOverrides ?? {})
      setGoal((migrated.goal as GoalFilter | undefined) ?? 'All')
      setProgramCompletedAt(migrated.programCompletedAt)
      if (!hadCompletionStamp && migrated.programCompletedAt) {
        setShowCompletionBanner(true)
      }
      setStatus('Saved local data loaded')
    } catch {
      setStatus('Saved local data could not be read. Starting fresh.')
    } finally {
      loadedRef.current = true
    }
  }, [])

  useEffect(() => {
    if (!loadedRef.current) return
    const payload = buildPayload(weekMonday, day, history, weeklyMetrics, workoutTemplates, workoutOverrides, goal, programCompletedAt)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    setStatus(`Local autosaved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)
  }, [weekMonday, day, history, weeklyMetrics, workoutTemplates, workoutOverrides, goal, programCompletedAt])

  useEffect(() => {
    try { sessionStorage.setItem(SESSION_EXPANDED_KEY, JSON.stringify(expandedExercises)) } catch {}
  }, [expandedExercises])

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 400)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!firebaseConfigReady) {
      setAuthLoading(false)
      setRemoteSyncEnabled(false)
      setSyncStatus('Firebase config missing')
      return
    }

    let unsubscribe: () => void = () => {}
    let cancelled = false

    const initAuth = async () => {
      try {
        await setPersistence(auth, browserLocalPersistence)
        if (!cancelled) {
          setAuthDebug((previous) => ({
            ...previous,
            persistence: 'browserLocalPersistence',
            redirect: 'checking',
            method: 'init',
            lastError: 'none',
          }))
        }
        const redirectResult = await getRedirectResult(auth)
        if (!cancelled && redirectResult?.user) {
          setSyncStatus(`Signed in as ${redirectResult.user.email || 'Google user'}`)
          setAuthDebug((previous) => ({
            ...previous,
            redirect: `user:${redirectResult.user.email || redirectResult.user.uid}`,
          }))
        } else if (!cancelled) {
          setAuthDebug((previous) => ({
            ...previous,
            redirect: 'none',
          }))
        }
      } catch (error) {
        const code = (error as { code?: string }).code
        console.error(error)
        if (!cancelled) {
          setAuthDebug((previous) => ({
            ...previous,
            redirect: `error:${code || 'unknown'}`,
            lastError: code || 'redirect_failed',
          }))
          if (code === 'auth/unauthorized-domain') {
            setSyncStatus('This domain is not authorised in Firebase yet. Add it in Firebase Auth settings.')
          } else {
            setSyncStatus('Google sign-in failed after redirect. Check Firebase Auth settings and authorised domains.')
          }
        }
      }

      if (cancelled) return

      unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
        setUser(nextUser)
        setAuthLoading(false)
        remoteReadyRef.current = false
        setAuthDebug((previous) => ({
          ...previous,
          authState: nextUser ? `signed-in:${nextUser.uid.slice(0, 8)}` : 'signed-out',
        }))

        if (!nextUser) {
          setRemoteSyncEnabled(false)
          setSyncStatus('Remote sync not connected')
          return
        }

        setSyncStatus('Checking remote data…')
        const payload = buildPayload(weekMonday, day, history, weeklyMetrics, workoutTemplates, workoutOverrides, goal, programCompletedAt)

        try {
          const snapshot = await getDoc(getRemoteDocRef(nextUser))
          if (snapshot.exists()) {
            const remoteData = migratePersistedData(snapshot.data())
            setWeekMonday(remoteData.weekStartedAt)
            setHistory(remoteData.history)
            setWeeklyMetrics(remoteData.weeklyMetrics)
            setWorkoutTemplates(remoteData.workoutTemplates)
            setWorkoutOverrides(remoteData.workoutOverrides ?? {})
            setGoal((remoteData.goal as GoalFilter | undefined) ?? 'All')
            setProgramCompletedAt(remoteData.programCompletedAt)
            setSyncStatus('Remote data loaded')
            setStatus('Remote data is now active on this device')
          } else {
            await setDoc(getRemoteDocRef(nextUser), {
              ...payload,
              updatedAt: serverTimestamp(),
              updatedBy: nextUser.email || nextUser.uid,
            })
            setSyncStatus('Remote profile created from local data')
          }
          setRemoteSyncEnabled(true)
        } catch (error) {
          console.error(error)
          setRemoteSyncEnabled(false)
          setSyncStatus('Remote sync failed to start. Local data is still safe on this device.')
        } finally {
          remoteReadyRef.current = true
        }
      })
    }

    initAuth().catch((error) => {
      console.error(error)
      setAuthLoading(false)
      setSyncStatus('Google sign-in setup failed.')
      setAuthDebug((previous) => ({
        ...previous,
        lastError: (error as { code?: string }).code || 'init_failed',
      }))
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!loadedRef.current || !remoteReadyRef.current || !remoteSyncEnabled || !user || !firebaseConfigReady) return

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current)
    }

    syncTimerRef.current = window.setTimeout(async () => {
      try {
        const payload = buildPayload(weekMonday, day, history, weeklyMetrics, workoutTemplates, workoutOverrides, goal, programCompletedAt)
        setSyncStatus('Syncing to Firebase…')
        await setDoc(getRemoteDocRef(user), {
          ...payload,
          updatedAt: serverTimestamp(),
          updatedBy: user.email || user.uid,
        })
        setSyncStatus(`Firebase synced ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)
      } catch (error) {
        console.error(error)
        setSyncStatus('Firebase sync failed. Your local device copy is still saved.')
      }
    }, 1200)

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current)
      }
    }
  }, [day, history, remoteSyncEnabled, user, weekMonday, weeklyMetrics, workoutTemplates, workoutOverrides, goal, programCompletedAt])

  const workoutKey = formatWorkoutKey(weekMonday, day)
  const workoutEntries = history[workoutKey] || {}
  const workout = getWorkoutForWeekDay(weekMonday, day, workoutTemplates, workoutOverrides, history)
  const metrics = weeklyMetrics[weekMonday] || defaultMetrics

  const setWorkoutEntry = (exerciseName: string, value: ExerciseEntry) => {
    setHistory((previous) => ({
      ...previous,
      [workoutKey]: {
        ...(previous[workoutKey] || {}),
        [exerciseName]: value,
      },
    }))
  }

  const setMetrics = (patch: Partial<Metrics>) => {
    setWeeklyMetrics((previous) => ({
      ...previous,
      [weekMonday]: {
        ...(previous[weekMonday] || { ...defaultMetrics }),
        ...patch,
      },
    }))
  }

  const todayProgress = useMemo(() => {
    const total = workout.exercises.length
    const done = workout.exercises.filter((exercise) => {
      const exerciseEntry = workoutEntries[exercise.name]
      return exerciseEntry ? isExerciseComplete(exerciseEntry, exercise.sets, exercise.name) : false
    }).length
    return total ? Math.round((done / total) * 100) : 0
  }, [workout, workoutEntries])

  const weeklyCompletion = useMemo(() => {
    const completed = MAIN_DAYS.filter((mainDay) => {
      const exercisesForDay = getWorkoutForWeekDay(weekMonday, mainDay, workoutTemplates, workoutOverrides, history).exercises
      const entriesForDay = history[formatWorkoutKey(weekMonday, mainDay)] || {}
      return exercisesForDay.some((exercise) => {
        const entry = entriesForDay[exercise.name]
        return entry ? isExerciseComplete(entry, exercise.sets, exercise.name) : false
      })
    }).length
    return Math.round((completed / MAIN_DAYS.length) * 100)
  }, [history, weekMonday, workoutTemplates, workoutOverrides])

  const trackedWeekMondayDates = useMemo(
    () => getTrackedWeekMondayDates(weekMonday, history, weeklyMetrics),
    [weekMonday, history, weeklyMetrics],
  )

  const allWeeksSummary = useMemo(() => {
    return trackedWeekMondayDates.map((weekMon) => {
      const sessionsDone = MAIN_DAYS.filter((mainDay) => {
        const exercisesForDay = getWorkoutForWeekDay(weekMon, mainDay, workoutTemplates, workoutOverrides, history).exercises
        const entriesForDay = history[formatWorkoutKey(weekMon, mainDay)] || {}
        return exercisesForDay.some((exercise) => {
          const entry = entriesForDay[exercise.name]
          return entry ? isExerciseComplete(entry, exercise.sets, exercise.name) : false
        })
      }).length
      const weekMetrics = weeklyMetrics[weekMon] || defaultMetrics
      return { weekMonday: weekMon, sessionsDone, ...weekMetrics }
    })
  }, [history, trackedWeekMondayDates, weeklyMetrics, workoutTemplates, workoutOverrides])

  const bestBench = useMemo(() => {
    let best = 0
    Object.values(history).forEach((session) => {
      const bench = session['Bench Press']
      bench?.setsData?.forEach((set) => {
        const weight = parseFloat(set.weight)
        if (!Number.isNaN(weight) && weight > best) best = weight
      })
    })
    return best || '-'
  }, [history])

  const progressAnalytics = useMemo(() => {
    let weeklyLoggedSets = 0
    let weeklyPlannedExercises = 0
    let weeklyCompletedExercises = 0
    let weeklyVolume = 0
    let weeklyCardioMinutes = 0
    let overallCompletedSessions = 0
    let overallLoggedSets = 0

    DAY_ORDER.forEach((dayOption) => {
      const exercisesForDay = getWorkoutForWeekDay(weekMonday, dayOption, workoutTemplates, workoutOverrides, history).exercises
      const entriesForDay = history[formatWorkoutKey(weekMonday, dayOption)] || {}
      weeklyPlannedExercises += exercisesForDay.length

      exercisesForDay.forEach((exercise) => {
        const entry = entriesForDay[exercise.name]
        if (!entry) return

        const loggedSets = countLoggedSets(entry, exercise.name)
        weeklyLoggedSets += loggedSets
        if (isExerciseComplete(entry, exercise.sets, exercise.name)) weeklyCompletedExercises += 1

        entry.setsData.forEach((set) => {
          const weight = parseLoggedNumber(set.weight)
          const reps = parseLoggedNumber(set.reps)
          if (weight && reps) weeklyVolume += weight * reps
        })

        if (/Rowing|Incline Walk/i.test(exercise.name)) {
          weeklyCardioMinutes += entry.setsData.reduce((total, set) => total + parseLoggedNumber(set.reps), 0)
        }
      })
    })

    trackedWeekMondayDates.forEach((weekMon) => {
      MAIN_DAYS.forEach((mainDay) => {
        const exercisesForDay = getWorkoutForWeekDay(weekMon, mainDay, workoutTemplates, workoutOverrides, history).exercises
        const entriesForDay = history[formatWorkoutKey(weekMon, mainDay)] || {}
        if (exercisesForDay.some((exercise) => {
          const entry = entriesForDay[exercise.name]
          return entry ? isExerciseComplete(entry, exercise.sets, exercise.name) : false
        })) {
          overallCompletedSessions += 1
        }
      })

      DAY_ORDER.forEach((dayOption) => {
        Object.values(history[formatWorkoutKey(weekMon, dayOption)] || {}).forEach((entry) => {
          overallLoggedSets += countLoggedSets(entry)
        })
      })
    })

    return {
      weeklyLoggedSets,
      weeklyPlannedExercises,
      weeklyCompletedExercises,
      weeklyVolume,
      weeklyCardioMinutes,
      overallCompletedSessions,
      overallLoggedSets,
    }
  }, [history, trackedWeekMondayDates, weekMonday, workoutTemplates, workoutOverrides])

  const readinessSummary = useMemo(
    () => getReadinessSummary(weekMonday, history, metrics, workoutTemplates, workoutOverrides),
    [history, metrics, weekMonday, workoutTemplates, workoutOverrides],
  )

  const libraryExercises = useMemo(() => {
    return FREE_ENTRY_EXERCISES
      .filter((item) => libraryCategory === 'All' || item.category === libraryCategory)
      .filter((item) => libraryGoal === 'All' || item.goalTags?.includes(libraryGoal))
  }, [libraryCategory, libraryGoal])

  const missingOriginalExercises = (baseWorkoutTemplates[day]?.exercises ?? []).filter((baseExercise) =>
    !workout.exercises.some((exercise) => exercise.name === baseExercise.name)
  )
  const missingOriginalExerciseNames = new Set(missingOriginalExercises.map((exercise) => exercise.name))
  const availableFreeExercises = FREE_ENTRY_EXERCISES.filter((item) => {
    const categoryMatch = addFilter === 'All' || item.category === addFilter
    const alreadyOnDay = workout.exercises.some((exercise) => exercise.name === item.name)
    const isRestoreOption = missingOriginalExerciseNames.has(item.name)
    return categoryMatch && !alreadyOnDay && !isRestoreOption
  })
  const goalMatchedExercises = goal !== 'All' && goal !== 'Maintain'
    ? availableFreeExercises.filter((item) => item.goalTags?.includes(goal as 'Cut' | 'Bulk'))
    : []
  const otherFreeExercises = availableFreeExercises.filter((item) => !goalMatchedExercises.includes(item))

  const allPlannerSectionsExpanded = workout.exercises.length > 0
    && workout.exercises.every((exercise) => expandedExercises[exercise.name])
    && (expandedSupportSections.warmup ?? true)
    && (expandedSupportSections.cooldown ?? false)

  const addExerciseForCurrentWeek = (item: FreeEntryExercise) => {
    if (workout.exercises.some((exercise) => exercise.name === item.name)) return

    setWorkoutOverrides((previous) => setWorkoutOverrideForDay(previous, weekMonday, day, {
      ...workout,
      exercises: [...workout.exercises, { name: item.name, sets: item.sets, reps: item.reps, tip: item.tip }],
    }))
    setStatus(`Added ${item.name} to ${day}`)
  }

  const addCustomExerciseForCurrentWeek = () => {
    const name = customExerciseDraft.name.trim()
    const reps = customExerciseDraft.reps.trim()
    const sets = Number.parseInt(customExerciseDraft.sets, 10)

    if (!name || !reps || Number.isNaN(sets) || sets < 1) {
      setStatus('Custom exercise needs a name, set count, and reps/time.')
      return
    }

    if (workout.exercises.some((exercise) => exercise.name.toLowerCase() === name.toLowerCase())) {
      setStatus(`${name} is already on ${day}.`)
      return
    }

    setWorkoutOverrides((previous) => setWorkoutOverrideForDay(previous, weekMonday, day, {
      ...workout,
      exercises: [...workout.exercises, { name, sets, reps }],
    }))
    setCustomExerciseDraft({ name: '', sets: '3', reps: '' })
    setStatus(`Added ${name} to ${day}`)
  }

  const removeExerciseForCurrentWeek = (exerciseName: string) => {
    const entry = workoutEntries[exerciseName]
    if (entry && hasExerciseContent(entry)) {
      setStatus(`${exerciseName} has logged data. It was kept to protect your saved entry.`)
      return
    }

    setWorkoutOverrides((previous) => setWorkoutOverrideForDay(previous, weekMonday, day, {
      ...workout,
      exercises: workout.exercises.filter((exercise) => exercise.name !== exerciseName),
    }))
    setStatus(`Removed ${exerciseName} from ${day}`)
  }

  const clearDayEntries = () => {
    setHistory((previous) => {
      const next = { ...previous }
      delete next[workoutKey]
      return next
    })
    setStatus(`${day} entries cleared`)
  }

  const moveExerciseForCurrentWeek = (exerciseName: string, toDay: string) => {
    if (day === toDay) return

    const entry = workoutEntries[exerciseName]
    if (entry && hasExerciseContent(entry)) {
      setStatus(`${exerciseName} has logged data. It was kept on ${day} to protect your saved entry.`)
      return
    }

    const exercise = workout.exercises.find((item) => item.name === exerciseName)
    if (!exercise) return

    const targetWorkout = getWorkoutForWeekDay(weekMonday, toDay, workoutTemplates, workoutOverrides, history)
    if (targetWorkout.exercises.some((item) => item.name === exerciseName)) {
      setStatus(`${exerciseName} is already on ${toDay}.`)
      return
    }

    setWorkoutOverrides((previous) => {
      const updatedSource = {
        ...workout,
        exercises: workout.exercises.filter((item) => item.name !== exerciseName),
      }
      const updatedTarget = {
        ...targetWorkout,
        exercises: [...targetWorkout.exercises, exercise],
      }

      return setWorkoutOverrideForDay(
        setWorkoutOverrideForDay(previous, weekMonday, day, updatedSource),
        weekMonday,
        toDay,
        updatedTarget,
      )
    })
    setDay(toDay)
    setStatus(`Moved ${exerciseName} to ${toDay}`)
  }

  const swapExerciseForCurrentWeek = (exerciseName: string, replacementName: string) => {
    const entry = workoutEntries[exerciseName]
    if (entry && hasExerciseContent(entry)) {
      setStatus(`${exerciseName} has logged data. Swap blocked to protect your saved entry.`)
      return
    }

    const replacement = findExerciseDefinition(replacementName)
    if (!replacement) return

    if (workout.exercises.some((exercise) => exercise.name === replacement.name)) {
      setStatus(`${replacement.name} is already on ${day}.`)
      return
    }

    setWorkoutOverrides((previous) => setWorkoutOverrideForDay(previous, weekMonday, day, {
      ...workout,
      exercises: workout.exercises.map((exercise) => {
        if (exercise.name !== exerciseName) return exercise
        const originalName = exercise.swappedFrom ?? exercise.name
        return {
          ...replacement,
          swappedFrom: replacement.name === originalName ? undefined : originalName,
        }
      }),
    }))
    setStatus(`Swapped ${exerciseName} for ${replacement.name} on ${day}`)
  }

  const moveDayPlanForCurrentWeek = () => {
    const fromDay = daySwapDraft.fromDay
    const toDay = daySwapDraft.toDay
    if (fromDay === toDay) return

    const sourceWorkout = getWorkoutForWeekDay(weekMonday, fromDay, workoutTemplates, workoutOverrides, history)
    const targetWorkout = getWorkoutForWeekDay(weekMonday, toDay, workoutTemplates, workoutOverrides, history)
    const sourceEntries = history[formatWorkoutKey(weekMonday, fromDay)] || {}
    const targetEntries = history[formatWorkoutKey(weekMonday, toDay)] || {}
    const sourceHasLoggedData = Object.values(sourceEntries).some(hasExerciseContent)
    const targetHasWorkout = targetWorkout.exercises.length > 0 || Object.values(targetEntries).some(hasExerciseContent)
    const mergedTargetExercises = [
      ...targetWorkout.exercises,
      ...sourceWorkout.exercises.filter((exercise) => !targetWorkout.exercises.some((item) => item.name === exercise.name)),
    ]

    setWorkoutOverrides((previous) => {
      const next = setWorkoutOverrideForDay(previous, weekMonday, toDay, {
        ...targetWorkout,
        title: targetHasWorkout ? `${targetWorkout.title} + ${sourceWorkout.title}` : sourceWorkout.title,
        duration: targetWorkout.duration || sourceWorkout.duration,
        note: targetHasWorkout
          ? `Merged ${fromDay} into ${toDay}; existing ${toDay} items were kept.`
          : sourceWorkout.note,
        warmup: targetWorkout.warmup?.length ? targetWorkout.warmup : sourceWorkout.warmup,
        exercises: mergedTargetExercises,
        cooldown: targetWorkout.cooldown?.length ? targetWorkout.cooldown : sourceWorkout.cooldown,
      })

      if (sourceHasLoggedData) {
        return next
      }

      return setWorkoutOverrideForDay(next, weekMonday, fromDay, createRestOverride(fromDay, `${sourceWorkout.title} moved to ${toDay}.`))
    })

    setDay(toDay)
    setStatus(
      targetHasWorkout
        ? `${toDay} already had work logged or planned, so I merged the days.`
        : `${fromDay} moved to ${toDay}.`,
    )
  }

  useEffect(() => {
    const nextExpanded: Record<string, boolean> = {}

    workout.exercises.forEach((exercise) => {
      const entry = workoutEntries[exercise.name] || {
        setsData: getInitialSetEntries(exercise.sets),
        notes: '',
        done: false,
      }
      nextExpanded[exercise.name] = expandedExercises[exercise.name] ?? getDefaultExpandedState(entry)
    })

    setExpandedExercises(nextExpanded)
  }, [day, workout, workoutEntries])

  const handleExport = () => {
    const payload = buildPayload(weekMonday, day, history, weeklyMetrics, workoutTemplates, workoutOverrides, goal, programCompletedAt)
    downloadJson(formatExportName(), payload)
    setStatus('Backup exported')
  }

  const handleImportClick = () => fileInputRef.current?.click()

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      const migrated = migratePersistedData(parsed)
      setWeekMonday(migrated.weekStartedAt)
      setHistory(migrated.history)
      setWeeklyMetrics(migrated.weeklyMetrics)
      setWorkoutTemplates(migrated.workoutTemplates)
      setWorkoutOverrides(migrated.workoutOverrides ?? {})
      setGoal((migrated.goal as GoalFilter | undefined) ?? 'All')
      setProgramCompletedAt(migrated.programCompletedAt)
      setStatus('Backup imported successfully')
    } catch {
      setStatus('Import failed. Please choose a valid backup JSON file.')
    } finally {
      event.target.value = ''
    }
  }

  const handleGoogleSignIn = async () => {
    if (!firebaseConfigReady) {
      setSyncStatus('Firebase config missing. Create a local .env file first.')
      return
    }

    try {
      setAuthDebug((previous) => ({
        ...previous,
        method: 'popup',
        lastError: 'none',
      }))
      setSyncStatus('Opening Google sign-in…')
      const popupResult = await signInWithPopup(auth, googleProvider)
      setSyncStatus(`Signed in as ${popupResult.user.email || 'Google user'}`)
      setAuthDebug((previous) => ({
        ...previous,
        method: 'popup-success',
      }))
    } catch (error) {
      const code = (error as { code?: string }).code
      console.error(error)
      setAuthDebug((previous) => ({
        ...previous,
        lastError: code || 'sign_in_failed',
      }))
      if (code === 'auth/unauthorized-domain') {
        setSyncStatus('This domain is not authorised in Firebase yet. Add it in Firebase Auth settings.')
        return
      }

      if (
        code === 'auth/popup-blocked'
        || code === 'auth/popup-closed-by-user'
        || code === 'auth/cancelled-popup-request'
        || code === 'auth/web-storage-unsupported'
      ) {
        try {
          setAuthDebug((previous) => ({
            ...previous,
            method: `redirect-fallback:${code}`,
          }))
          setSyncStatus('Popup unavailable. Redirecting to Google sign-in…')
          await signInWithRedirect(auth, googleProvider)
          return
        } catch (redirectError) {
          const redirectCode = (redirectError as { code?: string }).code
          console.error(redirectError)
          setAuthDebug((previous) => ({
            ...previous,
            method: 'redirect-failed',
            lastError: redirectCode || code || 'redirect_failed',
          }))
        }
      }

      setSyncStatus('Google sign-in failed. Check Firebase Auth settings and authorised domains.')
    }
  }

  const handleSignOut = async () => {
    await signOut(auth)
    setSyncStatus('Signed out. Local device data remains available.')
  }

  const appShellClassName = `app-shell${embedded ? ' embedded-shell' : ''}${device ? ` device-${device}` : ''}`

  return (
    <div className={appShellClassName}>
      {!firebaseConfigReady && !embedded && (
        <section className="warning-banner card">
          <strong>Firebase setup missing</strong>
          <p className="muted">{firebaseConfigError}</p>
        </section>
      )}

      {!embedded && (
        <header className="hero card">
          <h1>Workout Tracker</h1>
        </header>
      )}

      {showCompletionBanner && !embedded && (
        <section className="card completion-banner">
          <div>
            <strong>8-week programme complete 🎉</strong>
            <p className="muted">All your history and weekly reviews are preserved. The app now runs as an ongoing weekly plan — set a goal, swap exercises, and keep training.</p>
          </div>
          <button type="button" onClick={() => setShowCompletionBanner(false)}>Dismiss</button>
        </section>
      )}

      <section className="card controls-card sticky-controls-card">
        <div className="controls-topbar">
          <div className="admin-status muted">
            {authLoading ? 'Checking sign-in…' : (user?.email || 'Guest mode')}
          </div>
          <details
            className="admin-menu"
            open={showAdminMenu}
            onToggle={(event) => setShowAdminMenu((event.currentTarget as HTMLDetailsElement).open)}
          >
            <summary aria-label="Open account menu" title="Account menu">👤</summary>
            <div className="admin-menu-panel">
              <div className="admin-menu-meta muted">
                <div>{user ? `Signed in as ${user.email || 'Google user'}` : 'Guest mode'}</div>
                <div>{status}</div>
                <div>{syncStatus}</div>
              </div>
              <div className="admin-menu-group">
                {authLoading ? (
                  <span className="muted">Checking sign-in…</span>
                ) : user ? (
                  <button className="admin-menu-link" onClick={handleSignOut}>Sign out</button>
                ) : (
                  <>
                    <button className="admin-menu-link" onClick={handleGoogleSignIn}>Sign in</button>
                    <button className="admin-menu-link" onClick={handleGoogleSignIn}>Sign up</button>
                  </>
                )}
              </div>
              <div className="admin-menu-group">
                <button className="admin-menu-link" onClick={handleExport}>Export backup</button>
                <button className="admin-menu-link" onClick={handleImportClick}>Import backup</button>
                <input ref={fileInputRef} type="file" accept="application/json" hidden onChange={handleImport} />
              </div>
            </div>
          </details>
        </div>
        <div className="button-row wrap scroll-row">
          {TABS.map((tab) => (
            <button key={tab} className={activeTab === tab ? 'active' : ''} onClick={() => setActiveTab(tab)} aria-label={tab} title={tab}>
              <span className="tab-icon" aria-hidden="true">{TAB_ICONS[tab]}</span>
              <span className="tab-label">{tab}</span>
            </button>
          ))}
          <details
            className="admin-menu mobile-nav-admin"
            open={showAdminMenu}
            onToggle={(event) => setShowAdminMenu((event.currentTarget as HTMLDetailsElement).open)}
          >
            <summary aria-label="Open account menu" title="Account menu">👤</summary>
            <div className="admin-menu-panel">
              <div className="admin-menu-meta muted">
                <div>{user ? `Signed in as ${user.email || 'Google user'}` : 'Guest mode'}</div>
                <div>{status}</div>
                <div>{syncStatus}</div>
              </div>
              <div className="admin-menu-group">
                {authLoading ? (
                  <span className="muted">Checking sign-in…</span>
                ) : user ? (
                  <button className="admin-menu-link" onClick={handleSignOut}>Sign out</button>
                ) : (
                  <>
                    <button className="admin-menu-link" onClick={handleGoogleSignIn}>Sign in</button>
                    <button className="admin-menu-link" onClick={handleGoogleSignIn}>Sign up</button>
                  </>
                )}
              </div>
              <div className="admin-menu-group">
                <button className="admin-menu-link" onClick={handleExport}>Export backup</button>
                <button className="admin-menu-link" onClick={handleImportClick}>Import backup</button>
                <input ref={fileInputRef} type="file" accept="application/json" hidden onChange={handleImport} />
              </div>
            </div>
          </details>
        </div>
      </section>

      {activeTab === 'Workout' && (
        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2>Session Planner</h2>
            </div>
            <div className="button-row planner-actions planner-actions-inline">
              <button
                type="button"
                className="icon-toggle"
                onClick={() => setShowAddExercise((value) => !value)}
                aria-label={showAddExercise ? 'Hide add-ons' : 'Show add-ons'}
                title={showAddExercise ? 'Hide add-ons' : 'Show add-ons'}
              >
                {showAddExercise ? '▴' : '+'}
              </button>
              {workout.exercises.length > 0 && (
                <button
                  type="button"
                  className="icon-toggle"
                  onClick={() => {
                    const nextExpanded = !allPlannerSectionsExpanded
                    setExpandedExercises(Object.fromEntries(workout.exercises.map((exercise) => [exercise.name, nextExpanded])))
                    setExpandedSupportSections((previous) => ({ ...previous, warmup: nextExpanded, cooldown: nextExpanded }))
                  }}
                  aria-label={allPlannerSectionsExpanded ? 'Collapse planner sections' : 'Expand planner sections'}
                  title={allPlannerSectionsExpanded ? 'Collapse planner sections' : 'Expand planner sections'}
                >
                  <ExpandCollapseIcon expanded={allPlannerSectionsExpanded} />
                </button>
              )}
            </div>
            <div className="button-row day-selector-row scroll-row">
              {DAY_ORDER.map((dayOption) => (
                <button key={dayOption} className={day === dayOption ? 'active' : ''} onClick={() => setDay(dayOption)}>{dayOption}</button>
              ))}
              {Object.values(workoutEntries).some(hasExerciseContent) && (
                <button
                  type="button"
                  className="reset-day-btn"
                  onClick={clearDayEntries}
                  title={`Clear all logged entries for ${day}`}
                >
                  Reset day
                </button>
              )}
            </div>
          </div>

          {showAddExercise && (
            <div className="addon-filter-row top-gap">
              <label className="addon-filter-col">
                <span className="muted addon-filter-label-text">Type</span>
                <select value={addFilter} onChange={(event) => setAddFilter(event.target.value as 'All' | FreeEntryExercise['category'])}>
                  <option value="All">All</option>
                  <option value="Strength">Strength</option>
                  <option value="Legs">Legs</option>
                  <option value="Cardio">Cardio</option>
                  <option value="Core">Core</option>
                  <option value="Mobility">Mobility</option>
                </select>
              </label>
              <label className="addon-filter-col">
                <span className="muted addon-filter-label-text">Goal</span>
                <select
                  value={goal}
                  onChange={(event) => {
                    const nextGoal = event.target.value as GoalFilter
                    setGoal(nextGoal)
                    setLibraryGoal(nextGoal === 'All' || nextGoal === 'Maintain' ? 'All' : nextGoal as 'Cut' | 'Bulk')
                  }}
                >
                  {GOAL_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </label>
            </div>
          )}

          {showAddExercise && (
            <div className="card subtle add-panel">
              <strong>Add optional exercises to {day}</strong>
              {missingOriginalExercises.length > 0 && (
                <div className="restore-plan-panel top-gap">
                  <span className="muted">Original plan available to restore</span>
                  <div className="button-row wrap small-gap">
                    {missingOriginalExercises.map((item) => (
                      <button
                        key={item.name}
                        type="button"
                        className="restore-plan-button"
                        onClick={() => addExerciseForCurrentWeek({ name: item.name, category: getExerciseCategory(item.name), sets: item.sets, reps: item.reps, tip: item.tip })}
                      >
                        + Restore {item.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {goalMatchedExercises.length > 0 && (
                <div className="restore-plan-panel top-gap">
                  <span className="muted">{GOAL_HINTS[goal]} <span className="exercise-chip">{goal}</span></span>
                  <div className="button-row wrap small-gap">
                    {goalMatchedExercises.map((item) => (
                      <button key={item.name} className="restore-plan-button" onClick={() => addExerciseForCurrentWeek(item)}>+ {item.name}</button>
                    ))}
                  </div>
                </div>
              )}
              <div className="button-row wrap top-gap">
                {otherFreeExercises.length > 0 ? otherFreeExercises.map((item) => (
                  <button key={item.name} onClick={() => addExerciseForCurrentWeek(item)}>+ {item.name}</button>
                )) : goalMatchedExercises.length === 0 && <span className="muted">No more matching add-ons for this day.</span>}
              </div>
              <div className="custom-exercise-form top-gap">
                <strong>Add custom exercise</strong>
                <div className="form-grid top-gap">
                  <label>
                    Name
                    <input
                      value={customExerciseDraft.name}
                      placeholder="e.g. Machine Chest Press"
                      onChange={(event) => setCustomExerciseDraft((previous) => ({ ...previous, name: event.target.value }))}
                    />
                  </label>
                  <label>
                    Sets
                    <input
                      value={customExerciseDraft.sets}
                      inputMode="numeric"
                      placeholder="3"
                      onChange={(event) => setCustomExerciseDraft((previous) => ({ ...previous, sets: event.target.value }))}
                    />
                  </label>
                  <label className="grow">
                    Reps / time
                    <input
                      value={customExerciseDraft.reps}
                      placeholder="e.g. 10–12 or 20 mins"
                      onChange={(event) => setCustomExerciseDraft((previous) => ({ ...previous, reps: event.target.value }))}
                    />
                  </label>
                </div>
                <div className="button-row top-gap">
                  <button
                    type="button"
                    onClick={addCustomExerciseForCurrentWeek}
                  >
                    + Add custom
                  </button>
                </div>
              </div>
              <div className="day-swap-panel top-gap">
                <strong>Move all exercises from one day</strong>
                <div className="day-swap-row top-gap">
                  <select
                    value={daySwapDraft.fromDay}
                    onChange={(event) => setDaySwapDraft((previous) => ({ ...previous, fromDay: event.target.value }))}
                  >
                    {DAY_ORDER.map((dayOption) => <option key={dayOption} value={dayOption}>{dayOption}</option>)}
                  </select>
                  <span className="muted">to</span>
                  <select
                    value={daySwapDraft.toDay}
                    onChange={(event) => setDaySwapDraft((previous) => ({ ...previous, toDay: event.target.value }))}
                  >
                    {DAY_ORDER.map((dayOption) => <option key={dayOption} value={dayOption}>{dayOption}</option>)}
                  </select>
                  <button type="button" onClick={moveDayPlanForCurrentWeek}>Move all</button>
                </div>
                <p className="muted small-gap">Moves the full day plan for the current week. If the target day already has exercises, the lists are merged instead of overwritten.</p>
              </div>
            </div>
          )}

          <div className={`card subtle session-summary compact-session-summary${workout.exercises.length === 0 ? ' rest-overview' : ''}`}>
            <h3>
              {workout.title}
              {workout.duration ? ` (${workout.duration})` : ''}
            </h3>
            {workout.note && <p className="muted small-gap">{workout.note}</p>}
            {workout.exercises.length === 0 && <p className="muted small-gap">This is a full recovery day. If you need to log anything, use the add-ons above for very light core or mobility work.</p>}
          </div>

          {workout.exercises.length > 0 && (
            <DailySupportSection
              title="Pre-Exercise Prep"
              items={workout.warmup}
              expanded={expandedSupportSections.warmup ?? true}
              onToggle={() => setExpandedSupportSections((previous) => ({ ...previous, warmup: !(previous.warmup ?? true) }))}
            />
          )}

          {workout.exercises.length > 0 ? (
            <div className="workout-grid">
              {workout.exercises.map((exercise) => (
                <ExerciseTrackerCard
                  key={exercise.name}
                  exercise={exercise}
                  currentDay={day}
                  entry={workoutEntries[exercise.name] || { setsData: getInitialSetEntries(exercise.sets), notes: '', done: false }}
                  isExpanded={expandedExercises[exercise.name] ?? getDefaultExpandedState(workoutEntries[exercise.name] || { setsData: getInitialSetEntries(exercise.sets), notes: '', done: false })}
                  canRemove={!baseWorkoutTemplates[day]?.exercises.some((item) => item.name === exercise.name) && !hasExerciseContent(workoutEntries[exercise.name] || { setsData: [], notes: '', done: false })}
                  isPlanChange={!baseWorkoutTemplates[day]?.exercises.some((item) => item.name === exercise.name)}
                  previousEntry={findPreviousExerciseEntry(history, workoutKey, exercise.name)}
                  existingExerciseNames={workout.exercises.map((item) => item.name)}
                  onChange={(value) => setWorkoutEntry(exercise.name, value)}
                  onToggleExpanded={() => setExpandedExercises((previous) => ({ ...previous, [exercise.name]: !previous[exercise.name] }))}
                  onMoveExercise={moveExerciseForCurrentWeek}
                  onRemoveExercise={removeExerciseForCurrentWeek}
                  onSwapExercise={swapExerciseForCurrentWeek}
                />
              ))}
            </div>
          ) : null}

          {workout.exercises.length > 0 && (
            <DailySupportSection
              title="Post-Exercise Reset"
              items={workout.cooldown}
              expanded={expandedSupportSections.cooldown ?? false}
              onToggle={() => setExpandedSupportSections((previous) => ({ ...previous, cooldown: !(previous.cooldown ?? false) }))}
            />
          )}
        </section>
      )}

      {activeTab === 'Exercise Library' && (
        <section className="stack">
          <div className="card section-card">
            <div className="section-head">
              <div>
                <h2>Exercise Library</h2>
                <p className="muted">Browse every exercise. Filter by type or goal, then add them to any day from the Workout tab.</p>
              </div>
              <div className="library-filters">
                <div className="button-row scroll-row library-filter-row">
                  {(['All', 'Strength', 'Legs', 'Cardio', 'Core', 'Mobility'] as const).map((option) => (
                    <button key={option} className={`library-chip${libraryCategory === option ? ' active' : ''}`} onClick={() => setLibraryCategory(option)}>{option}</button>
                  ))}
                </div>
                <div className="button-row library-filter-row library-goal-row">
                  <span className="muted library-filter-label">Goal</span>
                  {(['All', 'Cut', 'Bulk'] as const).map((option) => (
                    <button key={option} className={`library-chip${libraryGoal === option ? ' active' : ''}`} onClick={() => setLibraryGoal(option)}>{option === 'All' ? 'Any' : option}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <section className="stack">
            {libraryExercises.length > 0 ? libraryExercises.map((item) => (
              <div key={item.name} className="card subtle routine-card">
                <ExerciseGallery exerciseName={item.name} compact />
                <div className="exercise-title">{item.name}</div>
                <div className="exercise-chip-row">
                  <span className="exercise-chip muted-chip">{item.category}</span>
                  {item.goalTags?.map((tag) => <span key={tag} className="exercise-chip">{tag}</span>)}
                </div>
                <div className="muted">Sets/Reps: {item.sets} × {item.reps}</div>
                {item.tip && <div className="muted">{item.tip}</div>}
              </div>
            )) : <p className="muted">No exercises match these filters.</p>}
          </section>
        </section>
      )}

      {activeTab === 'Weekly Review' && (
        <section className="review-grid">
          <div className="card section-card readiness-card">
            <h2>Readiness Summary</h2>
            <div className="badge-row wrap">
              <span className="badge">{readinessSummary.status}</span>
              <span className="badge secondary">{readinessSummary.complete}/{readinessSummary.logged || 0} logged complete</span>
            </div>
            <p className="muted top-gap">{readinessSummary.guidance}</p>
            <div className="summary-grid top-gap">
              <div><span className="muted">Pain flags:</span> {readinessSummary.painFlags}</div>
              <div><span className="muted">Hard flags:</span> {readinessSummary.hardFlags}</div>
              <div><span className="muted">Easy flags:</span> {readinessSummary.easyFlags}</div>
              <div><span className="muted">Notes read:</span> {readinessSummary.notes.length}</div>
            </div>
            {readinessSummary.notes.length > 0 && (
              <div className="analytics-list compact-list top-gap">
                {readinessSummary.notes.map((note) => <div key={note}>{note}</div>)}
              </div>
            )}
          </div>
          <div className="card section-card">
            <h2>Optional Check-In</h2>
            <p className="muted">Use these only when you want a body, recovery, or lifestyle marker for the week.</p>
            <div className="form-grid">
              <label>Weight (kg)<input value={metrics.weight} inputMode="decimal" onChange={(event) => setMetrics({ weight: event.target.value })} /></label>
              <label>Waist (cm)<input value={metrics.waist} inputMode="decimal" onChange={(event) => setMetrics({ waist: event.target.value })} /></label>
              <label>Average sleep (hours)<input value={metrics.sleep} inputMode="decimal" onChange={(event) => setMetrics({ sleep: event.target.value })} /></label>
              <label>Average steps/day<input value={metrics.steps} inputMode="numeric" onChange={(event) => setMetrics({ steps: event.target.value })} /></label>
              <label>Hip pain (0–10)<input value={metrics.hipPain} inputMode="numeric" onChange={(event) => setMetrics({ hipPain: event.target.value })} /></label>
              <label>Knee pain (0–10)<input value={metrics.kneePain} inputMode="numeric" onChange={(event) => setMetrics({ kneePain: event.target.value })} /></label>
            </div>
          </div>
          <div className="card section-card">
            <h2>Training Notes</h2>
            <label>
              Notes
              <textarea rows={14} value={metrics.notes} onChange={(event) => setMetrics({ notes: event.target.value })} placeholder="Energy, diet, best lift, pain triggers, what to change next week..." />
            </label>
          </div>
        </section>
      )}

      {activeTab === 'History' && (
        <section className="stack">
          {allWeeksSummary.map((row) => (
            <div key={row.weekMonday} className="card subtle">
              <div className="badge-row wrap">
                <span className="badge">{formatWeekLabel(row.weekMonday)}</span>
              </div>
              <div className="summary-grid top-gap">
                <div><span className="muted">Main sessions:</span> {row.sessionsDone}/3</div>
                <div><span className="muted">Weight:</span> {row.weight || '-'}</div>
                <div><span className="muted">Waist:</span> {row.waist || '-'}</div>
                <div><span className="muted">Sleep:</span> {row.sleep || '-'}</div>
                <div><span className="muted">Hip pain:</span> {row.hipPain || '-'}</div>
                <div><span className="muted">Knee pain:</span> {row.kneePain || '-'}</div>
              </div>
            </div>
          ))}
        </section>
      )}

      {activeTab === 'Progress' && (
        <section className="stack">
          <div className="top-grid">
            <div className="card stat-card"><div className="stat-label">Today</div><div className="stat-value">{todayProgress}%</div><progress max={100} value={todayProgress} /></div>
            <div className="card stat-card"><div className="stat-label">Main completion</div><div className="stat-value">{weeklyCompletion}%</div><progress max={100} value={weeklyCompletion} /></div>
            <div className="card stat-card"><div className="stat-label">Logged sets</div><div className="stat-value">{progressAnalytics.weeklyLoggedSets}</div><span className="muted">This week</span></div>
            <div className="card stat-card"><div className="stat-label">Training volume</div><div className="stat-value">{Math.round(progressAnalytics.weeklyVolume)}</div><span className="muted">kg reps</span></div>
            <div className="card stat-card"><div className="stat-label">Cardio</div><div className="stat-value">{Math.round(progressAnalytics.weeklyCardioMinutes)}</div><span className="muted">mins logged</span></div>
            <div className="card stat-card"><div className="stat-label">Best bench</div><div className="stat-value">{bestBench === '-' ? '-' : `${bestBench} kg`}</div></div>
            <div className="card stat-card"><div className="stat-label">Overall sessions</div><div className="stat-value">{progressAnalytics.overallCompletedSessions}</div><span className="muted">Main gym days</span></div>
          </div>
          <div className="card section-card">
            <h2>Trend Summary</h2>
            <div className="analytics-list">
              <div><span className="muted">Readiness:</span> {readinessSummary.status}. {readinessSummary.guidance}</div>
              <div><span className="muted">Exercise completion:</span> {progressAnalytics.weeklyCompletedExercises}/{progressAnalytics.weeklyPlannedExercises || 0} planned this week</div>
              <div><span className="muted">Sessions completed:</span> {allWeeksSummary.map((row) => `${formatWeekLabel(row.weekMonday)}: ${row.sessionsDone}/3`).join(' • ')}</div>
              <div><span className="muted">Weight entries:</span> {allWeeksSummary.filter((row) => row.weight).map((row) => `${formatWeekLabel(row.weekMonday)}: ${row.weight}kg`).join(' • ') || 'No optional entries yet'}</div>
              <div><span className="muted">Waist entries:</span> {allWeeksSummary.filter((row) => row.waist).map((row) => `${formatWeekLabel(row.weekMonday)}: ${row.waist}cm`).join(' • ') || 'No optional entries yet'}</div>
              <div><span className="muted">Pain entries:</span> {allWeeksSummary.filter((row) => row.hipPain || row.kneePain).map((row) => `${formatWeekLabel(row.weekMonday)}: hip ${row.hipPain || '-'} / knee ${row.kneePain || '-'}`).join(' • ') || 'No optional entries yet'}</div>
            </div>
          </div>
        </section>
      )}

      {showBackToTop && (
        <button
          type="button"
          className="back-to-top"
          aria-label="Back to top"
          title="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          ↑
        </button>
      )}
    </div>
  )
}

export default function App() {
  const searchParams = new URLSearchParams(window.location.search)
  const previewMode = searchParams.get('preview') === '1'
  const embedded = searchParams.get('embedded') === '1'
  const device = searchParams.get('device')

  if (previewMode) {
    return <PreviewPortal />
  }

  return <TrackerApp embedded={embedded} device={device} />
}
