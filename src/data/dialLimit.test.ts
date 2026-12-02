import { describe, expect, it } from 'vitest'
import { milToRadians, moaToRadians } from '../units/index.ts'
import { dialSplit } from './dialLimit.ts'
import { angleLabel, stepAngle } from './shootControls.ts'

describe('scope dial limit', () => {
  it('no travel set, or the hold fits: nothing to split', () => {
    expect(dialSplit(milToRadians(12), {}, 'mil')).toBeUndefined()
    expect(dialSplit(milToRadians(12), { scopeTravel: 30, scopeTravelUnit: 'mil' }, 'mil')).toBeUndefined()
    expect(dialSplit(milToRadians(30), { scopeTravel: 30, scopeTravelUnit: 'mil' }, 'mil')).toBeUndefined()
  })

  it('past the travel: dial the maximum, hold the rest', () => {
    const s = dialSplit(milToRadians(32.4), { scopeTravel: 30, scopeTravelUnit: 'mil' }, 'mil')!
    expect(s.dial).toBeCloseTo(30, 9)
    expect(s.hold).toBeCloseTo(2.4, 9)
  })

  it('travel in MOA with holds shown in mil (and the other way round)', () => {
    const s = dialSplit(moaToRadians(110), { scopeTravel: 100, scopeTravelUnit: 'moa' }, 'mil')!
    expect(s.dial).toBeCloseTo(29.09, 2) // 100 MOA in mil
    expect(s.hold).toBeCloseTo(2.91, 2)
    const t = dialSplit(milToRadians(32), { scopeTravel: 30 }, 'moa')! // units missing = mil
    expect(t.dial).toBeCloseTo(103.13, 1)
  })

  it('never splits a downward hold', () => {
    expect(dialSplit(-milToRadians(40), { scopeTravel: 30, scopeTravelUnit: 'mil' }, 'mil')).toBeUndefined()
  })
})

describe('angle control', () => {
  it('moves one degree and stays within ±45', () => {
    expect(stepAngle(0, 1)).toBe(1)
    expect(stepAngle(-44, -1)).toBe(-45)
    expect(stepAngle(-45, -1)).toBe(-45)
    expect(stepAngle(45, 1)).toBe(45)
  })

  it('reads Flat, uphill or downhill', () => {
    expect(angleLabel(undefined)).toBe('Flat')
    expect(angleLabel(0)).toBe('Flat')
    expect(angleLabel(8)).toBe('8° uphill')
    expect(angleLabel(-5)).toBe('5° downhill')
  })
})
