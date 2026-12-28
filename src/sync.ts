import { doc, getDocFromServer, runTransaction, serverTimestamp, type Firestore, type Timestamp } from 'firebase/firestore'
import { hasExerciseContent } from './entries'
import { migratePersistedData, parseWorkoutKey } from './persistence'
import type { Metrics, PersistedDataV4 } from './types'

const SYNC_BASE_KEY = 'hipsafe-sync-base-v1'
const BACKUPS_KEY = 'hipsafe-replaced-copies-v1'
const MAX_BACKUPS = 3
const MAX_KNOWN_TOKENS = 20
const REMOTE_DOC_ID = 'primary'

/** Identifies one saved version of the cloud copy. `null` means there is no cloud copy. */
export type CloudToken = string | null

/** What this device and the cloud last agreed on. */
export type SyncBase = {
  uid: string
  /** Content at the last sync. Empty when the device copy must be uploaded. */
  fingerprint: string
  /** Cloud versions that hold nothing new to this device, including writes whose reply may have been lost. */
  knownTokens: CloudToken[]
}

export type CloudCopy = { data: PersistedDataV4 | null; token: CloudToken }

export type SyncDecision = 'in-sync' | 'load-cloud' | 'upload-device' | 'use-cloud-dates' | 'conflict'

export type ReplacedCopy = { savedAt: string; source: 'device' | 'cloud'; data: PersistedDataV4 }

export class CloudChangedError extends Error {
  constructor() {
    super('The cloud copy changed since the last sync.')
    this.name = 'CloudChangedError'
  }
}

/** JSON with sorted keys and no undefined values, so equal content always gives an equal string. */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item ?? null)).join(',')}]`
  if (value && typeof value === 'object') {
    const fields = Object.entries(value)
      .filter(([, fieldValue]) => fieldValue !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, fieldValue]) => `${JSON.stringify(key)}:${stableStringify(fieldValue)}`)
    return `{${fields.join(',')}}`
  }
  return JSON.stringify(value)
}

function hasMetrics(metrics: Metrics) {
  return Object.values(metrics).some((value) => String(value ?? '').trim().length > 0)
}

/** Earlier versions prefilled these two values, so on their own they don't show that anyone entered data. */
function isPrefilledMetrics(metrics: Metrics) {
  return metrics.weight === '83' && metrics.sleep === '6.5' && !hasMetrics({ ...metrics, weight: '', sleep: '' })
}

/** Compares what the user entered. The selected day, current week and built-in templates are ignored. */
export function getFingerprint(data: PersistedDataV4): string {
  const history = Object.fromEntries(
    Object.entries(data.history)
      .map(([key, session]) => [
        key,
        Object.fromEntries(Object.entries(session).filter(([, entry]) => hasExerciseContent(entry) || entry.difficulty)),
      ] as const)
      .filter(([, session]) => Object.keys(session).length > 0),
  )
  const weeklyMetrics = Object.fromEntries(Object.entries(data.weeklyMetrics).filter(([, metrics]) => hasMetrics(metrics)))
  return stableStringify({ history, weeklyMetrics, workoutOverrides: data.workoutOverrides, goal: data.goal })
}

export function hasUserContent(data: PersistedDataV4): boolean {
  return Object.values(data.history).some((session) =>
    Object.values(session).some((entry) => hasExerciseContent(entry) || Boolean(entry.difficulty)))
    || Object.keys(data.workoutOverrides).length > 0
    || Object.values(data.weeklyMetrics).some((metrics) => hasMetrics(metrics) && !isPrefilledMetrics(metrics))
}

/** Content with each week numbered from the first logged week, so only the calendar dates are left out. */
function getUndatedFingerprint(data: PersistedDataV4): string | null {
  const toDays = (weekMonday: string) => Date.parse(`${weekMonday}T00:00:00Z`) / 86_400_000
  const loggedWeeks = Object.entries(data.history)
    .filter(([, session]) => Object.values(session).some(hasExerciseContent))
    .map(([key]) => parseWorkoutKey(key)?.weekMonday)
    .filter((week): week is string => Boolean(week))
  if (loggedWeeks.length === 0) return null

  const firstDay = Math.min(...loggedWeeks.map(toDays))
  const renumber = <T>(record: Record<string, T>) => Object.fromEntries(
    Object.entries(record).map(([key, value]) => [
      key.replace(/\d{4}-\d{2}-\d{2}/, (week) => String((toDays(week) - firstDay) / 7)),
      value,
    ]),
  )
  const metrics = Object.fromEntries(Object.entries(data.weeklyMetrics).filter(([, value]) => !isPrefilledMetrics(value)))
  return getFingerprint({
    ...data,
    history: renumber(data.history),
    weeklyMetrics: renumber(metrics),
    workoutOverrides: renumber(data.workoutOverrides),
  })
}

/**
 * True when two copies differ only by a whole number of weeks. Old device data has no save date, so it was
 * dated from the day it was opened, while the cloud copy has a real save date.
 */
export function isSameDataOnOtherDates(a: PersistedDataV4, b: PersistedDataV4): boolean {
  const fingerprint = getUndatedFingerprint(a)
  return fingerprint !== null && fingerprint === getUndatedFingerprint(b)
}

export function decideSync(device: PersistedDataV4, cloud: CloudCopy, base: SyncBase | null, uid: string): SyncDecision {
  const decision = compareCopies(device, cloud, base, uid)
  return decision === 'conflict' && cloud.data && isSameDataOnOtherDates(device, cloud.data) ? 'use-cloud-dates' : decision
}

function compareCopies(device: PersistedDataV4, cloud: CloudCopy, base: SyncBase | null, uid: string): SyncDecision {
  const deviceFingerprint = getFingerprint(device)
  if (cloud.data && getFingerprint(cloud.data) === deviceFingerprint) return 'in-sync'

  if (base && base.uid === uid) {
    // A missing cloud copy has nothing to load, so put the device copy back.
    if (!cloud.data) return 'upload-device'
    const deviceChanged = deviceFingerprint !== base.fingerprint
    const cloudChanged = !base.knownTokens.includes(cloud.token)
    if (deviceChanged && cloudChanged) return 'conflict'
    return deviceChanged ? 'upload-device' : 'load-cloud'
  }

  if (!hasUserContent(device)) return cloud.data ? 'load-cloud' : 'upload-device'
  // This device last synced with another account, so don't hand over its data without asking.
  if (base) return 'conflict'
  return cloud.data && hasUserContent(cloud.data) ? 'conflict' : 'upload-device'
}

export function readSyncBase(): SyncBase | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(SYNC_BASE_KEY) ?? 'null')
    return parsed && typeof parsed.uid === 'string' && typeof parsed.fingerprint === 'string' && Array.isArray(parsed.knownTokens)
      ? parsed
      : null
  } catch {
    return null
  }
}

export function writeSyncBase(base: SyncBase) {
  try {
    localStorage.setItem(SYNC_BASE_KEY, JSON.stringify(base))
  } catch (error) {
    // Without a record the next sign-in asks which copy to keep, which is safe.
    console.error(error)
    localStorage.removeItem(SYNC_BASE_KEY)
  }
}

export function clearSyncBase() {
  localStorage.removeItem(SYNC_BASE_KEY)
}

export function readReplacedCopies(): ReplacedCopy[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(BACKUPS_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/** Throws if the copy can't be stored, so callers must save before replacing anything. */
export function saveReplacedCopy(source: ReplacedCopy['source'], data: PersistedDataV4): ReplacedCopy[] {
  const copies = [{ savedAt: new Date().toISOString(), source, data }, ...readReplacedCopies()].slice(0, MAX_BACKUPS)
  localStorage.setItem(BACKUPS_KEY, JSON.stringify(copies))
  return copies
}

function getCloudRef(db: Firestore, uid: string) {
  return doc(db, 'users', uid, 'trackerData', REMOTE_DOC_ID)
}

export function getCloudToken(raw: Record<string, unknown>): CloudToken {
  if (typeof raw.revision === 'string') return raw.revision
  // Copies written by earlier versions of the app have only a timestamp.
  const updatedAt = raw.updatedAt as Timestamp | undefined
  return `updated:${updatedAt?.toMillis?.() ?? 'unknown'}`
}

export async function readCloudCopy(db: Firestore, uid: string): Promise<CloudCopy> {
  const snapshot = await getDocFromServer(getCloudRef(db, uid))
  if (!snapshot.exists()) return { data: null, token: null }
  const raw = snapshot.data()
  const updatedAt = raw.updatedAt as Timestamp | undefined
  return { data: migratePersistedData(raw, updatedAt?.toDate?.()), token: getCloudToken(raw) }
}

export function createRevision() {
  return `rev:${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/** Records a write before it is sent, so a lost reply doesn't later look like another device's change. */
export function withPendingRevision(base: SyncBase, revision: string): SyncBase {
  const [first, ...rest] = base.knownTokens
  return { ...base, knownTokens: [first, ...rest.slice(-(MAX_KNOWN_TOKENS - 2)), revision] }
}

export async function uploadCloudCopy(
  db: Firestore,
  base: SyncBase,
  data: PersistedDataV4,
  revision: string,
  updatedBy: string,
) {
  const ref = getCloudRef(db, base.uid)
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref)
    const token = snapshot.exists() ? getCloudToken(snapshot.data()) : null
    if (!base.knownTokens.includes(token)) throw new CloudChangedError()
    transaction.set(ref, { ...data, revision, updatedAt: serverTimestamp(), updatedBy })
  })
}
