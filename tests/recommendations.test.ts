import { describe, expect, it } from 'vitest'
import { getExerciseRecommendation, getTargetReps, hasPainSignal } from '../src/recommendations'
import type { ExerciseDifficulty } from '../src/types'

const entry = (notes: string, difficulty: ExerciseDifficulty = '') => ({ setsData: [], notes, done: true, difficulty })

describe('pain detection', () => {
  it.each(['no pain', 'hip felt fine', 'Pain-free', 'pain free today', 'no hip or knee pain', 'without any pain', 'no longer sore', "didn't hurt", 'not sore', 'no pain or ache', 'knee drive good', ''])(
    'ignores "%s"', (notes) => expect(hasPainSignal(entry(notes))).toBe(false))
  it.each(['knee pain', 'hip ache', 'sharp on last set', 'no warm-up, knee pain', 'no hip pain but sore knee', 'not great, knee sore', 'pain got worse', 'knee hurts'])(
    'flags "%s"', (notes) => expect(hasPainSignal(entry(notes))).toBe(true))
  it('lets an explicit difficulty win over notes', () => {
    expect(hasPainSignal(entry('felt fine', 'Pain'))).toBe(true)
    expect(hasPainSignal(entry('slight ache', 'Easy'))).toBe(false)
  })
})

describe('progression', () => {
  const bench = { name: 'Bench Press', sets: 4, reps: '6–8' }
  const log = (sets: string, extra = {}) => ({ ...entry(''), ...extra, setsData: sets.split(' ').map((set) => ({ weight: set.split('x')[0], reps: set.split('x')[1] })) })
  const empty = { ...entry(''), done: false }
  const label = (previous: string, extra = {}, exercise = bench) => getExerciseRecommendation(exercise, empty, log(previous, extra)).label

  it.each([['6–8', 8], ['8-10/side', 10], ['12', 12], ['20 total', 20], ['25 mins', null], ['30–45 sec', null], ['10 steps each way', null], ['Logged entry', null]])(
    'reads "%s"', (reps, expected) => expect(getTargetReps(reps as string)).toBe(expected))
  it('adds weight only when every set hits the top of the range at one weight', () => {
    expect(label('80x8 80x8 80x8 80x9')).toBe('Add weight today')
    expect(label('80x8 80x8 80x8 80x6')).toBe('Stay at 80 kg')
    expect(label('70x8 80x8 80x8 80x8')).toBe('Stay at 80 kg')
    expect(label('80kgx8 80x8 80x8 80x8 40x15')).toBe('Add weight today')
  })
  it('does not add weight after pain, a hard session or missing sets', () => {
    expect(label('80x8 80x8 80x8 80x8', { difficulty: 'Pain' })).toBe('Reduce or swap')
    expect(label('80x8 80x8 80x8 80x8', { difficulty: 'Hard' })).toBe('Repeat last effort')
    expect(label('80x8 80x8', { done: false })).toBe('Repeat last effort')
    expect(getExerciseRecommendation(bench, log('80x8 80x8 80x8 80x8', { difficulty: 'Pain' }), null).tone).toBe('hold')
  })
  it('says so for next time as soon as the target is hit', () => {
    expect(getExerciseRecommendation(bench, log('80x8 80x8 80x8 80x8'), null).label).toBe('Add weight next time')
  })
  it('reminds leg exercises to check the hip first', () => {
    const legs = { name: 'Leg Press', sets: 1, reps: '10–12' }
    expect(getExerciseRecommendation(legs, empty, log('100x12')).detail).toContain('24 hours')
    expect(getExerciseRecommendation(bench, empty, log('80x8 80x8 80x8 80x8')).detail).not.toContain('hip')
  })
})
