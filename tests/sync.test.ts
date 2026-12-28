import { describe, expect, it, vi } from 'vitest'
import { deleteApp, initializeApp } from 'firebase/app'
import { disableNetwork, doc, initializeFirestore, setDoc } from 'firebase/firestore'
import { buildPayload, defaultMetrics, migratePersistedData } from '../src/persistence'
import { createRevision, decideSync, getCloudToken, getFingerprint, hasUserContent, withPendingRevision, type SyncBase } from '../src/sync'
import type { PersistedDataV4 } from '../src/types'

const withLog = (weight: string): PersistedDataV4 => ({
  ...migratePersistedData(null),
  history: { 'week-2026-12-21-Tue': { 'Bench Press': { setsData: [{ weight, reps: '8' }], notes: '', done: false } } },
})
const empty = migratePersistedData(null)
const a = withLog('60'), b = withLog('65'), c = withLog('70')
const base = (data: PersistedDataV4, uid = 'me'): SyncBase => ({ uid, fingerprint: getFingerprint(data), knownTokens: ['t1'] })

describe('decideSync', () => {
  it.each([
    ['nothing changed', a, { data: a, token: 't1' }, base(a), 'in-sync'],
    ['same content, new version', a, { data: a, token: 't2' }, null, 'in-sync'],
    ['only the device changed', b, { data: a, token: 't1' }, base(a), 'upload-device'],
    ['only the cloud changed', a, { data: b, token: 't2' }, base(a), 'load-cloud'],
    ['both changed', b, { data: c, token: 't2' }, base(a), 'conflict'],
    ['cloud copy missing after a sync', a, { data: null, token: null }, base(a), 'upload-device'],
    ['device cleared after a sync', empty, { data: a, token: 't1' }, base(a), 'upload-device'],
    ['no record, both have data', b, { data: a, token: 't1' }, null, 'conflict'],
    ['no record, new device', empty, { data: a, token: 't1' }, null, 'load-cloud'],
    ['no record, new account', a, { data: null, token: null }, null, 'upload-device'],
    ['no record, cloud is empty', a, { data: empty, token: 't1' }, null, 'upload-device'],
    ['data from another account', a, { data: null, token: null }, base(a, 'other'), 'conflict'],
  ] as const)('%s', (_name, device, cloud, syncBase, expected) => {
    expect(decideSync(device, cloud, syncBase, 'me')).toBe(expected)
  })

  it('treats its own write as known when the reply was lost', () => {
    const revision = createRevision()
    const pending = withPendingRevision(base(a), revision)
    expect(decideSync(c, { data: b, token: revision }, pending, 'me')).toBe('upload-device')
  })
  it('keeps the original version when many writes fail', () => {
    let pending = base(a)
    for (let i = 0; i < 50; i += 1) pending = withPendingRevision(pending, `r${i}`)
    expect(pending.knownTokens).toHaveLength(20)
    expect(pending.knownTokens).toEqual(expect.arrayContaining(['t1', 'r49']))
  })
})

describe('same workouts on other dates', () => {
  const entry = (weight: string) => ({ setsData: [{ weight, reps: '8' }], notes: '', done: false })
  const prefilled = { ...defaultMetrics, weight: '83', sleep: '6.5' }
  const raw = (extra = {}) => ({ version: 2, week: 8, history: { 'week-1-Mon': { Row: entry('40') }, 'week-8-Thu': { Row: entry('45') }, ...extra }, weeklyMetrics: { 1: prefilled }, workoutOverrides: { 'week-1-Tue': { title: 'x', duration: '', exercises: [] } } })
  const cloud = { data: migratePersistedData(raw(), new Date('2026-07-02T18:00:00')), token: 't1' }

  it('uses the cloud dates when undated device data was dated from today', () => {
    expect(decideSync(migratePersistedData(raw(), new Date('2026-12-28T14:00:00')), cloud, null, 'me')).toBe('use-cloud-dates')
  })
  it('still asks when the device has another workout', () => {
    const device = migratePersistedData(raw({ 'week-8-Fri': { Row: entry('50') } }), new Date('2026-12-28T14:00:00'))
    expect(decideSync(device, cloud, null, 'me')).toBe('conflict')
  })
  it('still asks when one workout moved on its own', () => {
    const { 'week-8-Thu': last, ...rest } = raw().history as Record<string, unknown>
    const device = migratePersistedData({ ...raw(), history: { ...rest, 'week-7-Thu': last } }, new Date('2026-12-28T14:00:00'))
    expect(decideSync(device, cloud, null, 'me')).toBe('conflict')
  })
})

describe('content comparison', () => {
  it('ignores key order, undefined values, blank entries and the selected day', () => {
    const blank = { setsData: [{ weight: '', reps: '' }], notes: '', done: false }
    const other = { goal: undefined, ...a, day: 'Sun', history: { ...a.history, 'week-2026-12-21-Wed': { Row: blank } } }
    expect(getFingerprint(other)).toBe(getFingerprint(a))
  })
  it('does not count the old prefilled metrics as user data', () => {
    const prefilled = { ...defaultMetrics, weight: '83', sleep: '6.5' }
    expect(hasUserContent({ ...empty, weeklyMetrics: { '2026-07-13': prefilled } })).toBe(false)
    expect(hasUserContent({ ...empty, weeklyMetrics: { '2026-07-13': { ...prefilled, waist: '90' } } })).toBe(true)
  })
  it('identifies cloud copies from old and new versions of the app', () => {
    expect(getCloudToken({ revision: 'r1' })).toBe('r1')
    expect(getCloudToken({ updatedAt: { toMillis: () => 5 } })).toBe('updated:5')
  })
})

it('the app’s Firestore settings accept a payload with no goal', async () => {
  vi.stubEnv('VITE_FIREBASE_API_KEY', '')
  const app = initializeApp({ projectId: 'demo-test', apiKey: 'x', appId: 'x' }, 'payload-test')
  const { db: appDb } = await import('../src/firebase')
  await disableNetwork(appDb)
  const payload = buildPayload('2026-12-21', 'Tue', a.history, {}, {}, { x: { title: 't', duration: '', exercises: [{ name: 'Row', sets: 3, reps: '8', swappedFrom: undefined }] } }, 'All', undefined)
  expect(() => { void setDoc(doc(appDb, 'users/u/trackerData/primary'), payload) }).not.toThrow()

  const defaults = initializeFirestore(app, {})
  await disableNetwork(defaults)
  expect(() => { void setDoc(doc(defaults, 'users/u/trackerData/primary'), payload) }).toThrow(/undefined/)
  await deleteApp(app)
  vi.unstubAllEnvs()
})
