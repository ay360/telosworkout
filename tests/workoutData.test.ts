import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import { getExerciseCategory, getSwapOptionsForExercise } from '../src/recommendations'
import { getExerciseImages } from '../src/exerciseMedia'
import { CARDIO_NAME_PATTERN, EXERCISE_ALTERNATIVES, FREE_ENTRY_EXERCISES, baseWorkoutTemplates, dailyHipRoutine } from '../src/workoutData'

const library = new Set(FREE_ENTRY_EXERCISES.map((exercise) => exercise.name))

it('plans cycling instead of rowing', () => {
  const planned = Object.values(baseWorkoutTemplates).flatMap((day) => day.exercises.map((exercise) => exercise.name))
  expect(planned.filter((name) => /rowing/i.test(name))).toEqual([])
  expect(planned.filter((name) => name === 'Indoor Cycling')).toHaveLength(2)
})
it('keeps rowing available and counted as cardio', () => {
  expect(library.has('Rowing Machine')).toBe(true)
  for (const name of ['Rowing Machine', 'Rowing Machine / Incline Walk', 'Indoor Cycling']) expect(getExerciseCategory(name)).toBe('Cardio')
  expect(CARDIO_NAME_PATTERN.test('Bicycle Crunch')).toBe(false)
  expect(getSwapOptionsForExercise({ name: 'Rowing Machine', sets: 1, reps: '20 mins' }, ['Rowing Machine'])[0]).toBe('Indoor Cycling')
})
it('offers the listed alternatives first', () => {
  expect(getSwapOptionsForExercise({ name: 'Bench Press', sets: 4, reps: '6–8' }, ['Bench Press']).slice(0, 3)).toEqual(EXERCISE_ALTERNATIVES['Bench Press'])
})
it('only suggests swaps that exist in the library', () => {
  expect(Object.values(EXERCISE_ALTERNATIVES).flat().filter((name) => !library.has(name))).toEqual([])
})
it('keeps the daily hip routine gentle, loggable and free of repeats', () => {
  const names = dailyHipRoutine.map((item) => item.name)
  expect(names.filter((name) => !library.has(name))).toEqual([])
  expect(names).not.toContain('Pigeon Pose')
  expect(names).not.toContain('Figure 4 Glute Stretch')
  const cooldowns = Object.values(baseWorkoutTemplates).flatMap((day) => (day.cooldown ?? []).map((item) => item.name))
  expect(cooldowns.filter((name) => names.includes(name))).toEqual([])
})
it('has an image for every exercise, and every bundled file exists', () => {
  const names = new Set([...library, ...Object.values(baseWorkoutTemplates).flatMap((day) =>
    [...(day.warmup ?? []), ...day.exercises, ...(day.cooldown ?? [])].map((item) => item.name))])
  expect([...names].filter((name) => getExerciseImages(name).length === 0)).toEqual([])
  const files = [...names].flatMap((name) => getExerciseImages(name)).map((image) => image.thumbnailUrl).filter((url) => !url.startsWith('http'))
  expect(files.filter((url) => !existsSync(`public/exercises/${url.split('/').pop()}`))).toEqual([])
})
it('groups stretches together in the library', () => {
  const stretches = FREE_ENTRY_EXERCISES.filter((item) => item.category === 'Stretches').map((item) => item.name)
  expect(stretches.length).toBe(24)
  expect([...library].filter((name) => / Stretch$/.test(name) && !stretches.includes(name))).toEqual([])
  expect(getExerciseCategory('Dead Bug')).toBe('Core')
})
