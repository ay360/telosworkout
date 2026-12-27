import { describe, expect, it } from 'vitest'
import { hasPainSignal } from '../src/recommendations'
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
