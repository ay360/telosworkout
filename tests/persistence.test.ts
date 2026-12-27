import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildPayload, defaultMetrics, isRecognisedBackup, migratePersistedData, summariseData, weekMondayForNumber } from '../src/persistence'

const entry = { setsData: [{ weight: '60', reps: '8' }], notes: '', done: true }
const legacy = (extra = {}) => ({ version: 2, week: 3, day: 'Tue', history: { 'week-1-Tue': { 'Bench Press': entry }, 'week-3-Thu': { 'Bench Press': entry } }, weeklyMetrics: { 1: { ...defaultMetrics, weight: '80' } }, ...extra })

beforeEach(() => { vi.stubEnv('TZ', 'Europe/London'); vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-27T12:00:00Z')) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs() })

describe('week dates', () => {
  it('counts back across the March clock change', () => {
    expect([1, 2, 3].map((n) => weekMondayForNumber(n, 3, '2026-04-06'))).toEqual(['2026-03-23', '2026-03-30', '2026-04-06'])
  })
  it('counts forward across the October clock change', () => {
    expect([1, 2, 3].map((n) => weekMondayForNumber(n, 1, '2026-10-19'))).toEqual(['2026-10-19', '2026-10-26', '2026-11-02'])
  })
})

describe('migration', () => {
  it('dates v2 data from when it was saved, whatever today is', () => {
    const savedAt = new Date('2026-05-06T10:00:00Z')
    const first = Object.keys(migratePersistedData(legacy(), savedAt).history)
    expect(first).toEqual(['week-2026-04-20-Tue', 'week-2026-05-04-Thu'])
    vi.setSystemTime(new Date('2027-02-01T12:00:00Z'))
    expect(Object.keys(migratePersistedData(legacy(), savedAt).history)).toEqual(first)
  })
  it('uses weekStartedAt for v3 data', () => {
    const data = migratePersistedData(legacy({ version: 3, weekStartedAt: '2026-04-06' }), new Date('2026-07-01'))
    expect(Object.keys(data.history)).toEqual(['week-2026-03-23-Tue', 'week-2026-04-06-Thu'])
    expect(data.weeklyMetrics['2026-03-23'].weight).toBe('80')
  })
  it('keeps v4 data as it is and moves to the current week', () => {
    const history = { 'week-2026-07-13-Tue': { 'Bench Press': entry } }
    const data = migratePersistedData({ version: 4, history, weeklyMetrics: {}, workoutOverrides: {}, goal: 'Cut' })
    expect(data).toMatchObject({ history, goal: 'Cut', weekStartedAt: '2026-12-21' })
  })
  it('starts with blank metrics', () => {
    expect(Object.values(migratePersistedData(null).weeklyMetrics['2026-12-21']).join('')).toBe('')
  })
})

describe('imports', () => {
  it('accepts exports from every version', () => {
    const v4 = buildPayload('2026-12-21', 'Tue', { 'week-2026-12-21-Tue': { Row: entry } }, {}, {}, {}, 'All', undefined)
    expect(isRecognisedBackup(JSON.parse(JSON.stringify(v4)))).toBe(true)
    expect(isRecognisedBackup(legacy())).toBe(true)
    expect(isRecognisedBackup(legacy({ version: 3 }))).toBe(true)
  })
  it.each([
    [{}], [[]], [null], ['text'], [{ version: 4 }], [{ version: 4, history: [] }], [{ version: 9, history: {} }],
    [{ version: 4, history: { other: {} } }], [{ version: 4, history: { 'week-2026-12-21-Tue': { Row: { done: true } } } }],
    [{ version: 4, history: {}, weeklyMetrics: { a: null } }], [{ version: 4, history: {}, workoutOverrides: { a: {} } }],
  ])('rejects %j', (value) => expect(isRecognisedBackup(value)).toBe(false))
})

it('summarises only days with logged work', () => {
  const blank = { setsData: [{ weight: '', reps: '' }], notes: '', done: false }
  expect(summariseData({ history: { 'week-2026-12-14-Thu': { Row: entry }, 'week-2026-12-21-Tue': { Row: blank } } })).toEqual({ sessions: 1, latest: '17 Dec 2026' })
})
