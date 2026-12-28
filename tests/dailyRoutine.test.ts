import { expect, it } from 'vitest'
import { DAILY_ROUTINE_NAME, createRoutineEntry, getDoneStretches, toggleStretch, withoutDailyRoutine } from '../src/dailyRoutine'
import { isRecognisedBackup, migratePersistedData } from '../src/persistence'
import { decideSync, getFingerprint } from '../src/sync'
import { dailyHipRoutine } from '../src/workoutData'

const names = dailyHipRoutine.map((item) => item.name)

it('ticks and unticks one stretch, and is done only when all are ticked', () => {
  const one = toggleStretch(undefined, names[0])
  expect(getDoneStretches(one)).toEqual([names[0]])
  expect(one.done).toBe(false)
  expect(names.reduce<ReturnType<typeof toggleStretch> | undefined>((entry, name) => toggleStretch(entry, name), undefined)?.done).toBe(true)
  expect(getDoneStretches(toggleStretch(one, names[0]))).toEqual([])
})
it('is kept in backups and uploaded, but left out of gym work', () => {
  const empty = migratePersistedData(null)
  const logged = { ...empty, history: { 'week-2026-12-28-Mon': { [DAILY_ROUTINE_NAME]: createRoutineEntry(names) } } }
  expect(isRecognisedBackup(JSON.parse(JSON.stringify(logged)))).toBe(true)
  expect(decideSync(logged, { data: empty, token: 't' }, { uid: 'me', fingerprint: getFingerprint(empty), knownTokens: ['t'] }, 'me')).toBe('upload-device')
  expect(withoutDailyRoutine(logged.history['week-2026-12-28-Mon'])).toEqual({})
})
