// Scope dial limit: when a hold needs more elevation than the scope has left
// above the zero, split it into "dial the maximum" + "hold the rest". Plain
// subtraction in the shooter's unit, no ballistics maths.
import { milToRadians, moaToRadians, radiansToMil, radiansToMoa } from '../units/index.ts'
import type { RifleData } from './profiles.ts'

export interface DialSplit {
  /** Dial this much (the scope's limit), in the display unit. */
  dial: number
  /** Then hold this much more, in the display unit. */
  hold: number
}

/**
 * Splits an elevation (radians, up = +) when it is past the rifle's travel.
 * Returns undefined when there's no travel set, or the hold fits on the turret.
 */
export function dialSplit(elevationRad: number, rifle: Pick<RifleData, 'scopeTravel' | 'scopeTravelUnit'>, unit: 'mil' | 'moa'): DialSplit | undefined {
  if (!rifle.scopeTravel || !(rifle.scopeTravel > 0) || !(elevationRad > 0)) return undefined
  const travelRad = rifle.scopeTravelUnit === 'moa' ? moaToRadians(rifle.scopeTravel) : milToRadians(rifle.scopeTravel)
  if (elevationRad <= travelRad) return undefined
  const toUnit = (rad: number) => (unit === 'mil' ? radiansToMil(rad) : radiansToMoa(rad))
  return { dial: toUnit(travelRad), hold: toUnit(elevationRad - travelRad) }
}
