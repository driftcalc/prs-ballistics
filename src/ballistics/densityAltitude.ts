// Density altitude: the altitude whose standard (ICAO) air is as thick as the
// air you have. No formula here: it only asks the library for air densities and
// searches (by halving the gap) for the standard altitude with the same density,
// the way the truing assistant searches with re-runs of the engine.
import type { AirInput, BallisticsEngine } from './engine.ts'

/** Search limits, m (about −6,500 ft to +19,700 ft): past these, no answer rather than a guess. */
export const DA_MIN_M = -2000
export const DA_MAX_M = 6000

/** Density altitude in m for this air, or undefined when it is outside the search limits. */
export async function densityAltitude(engine: BallisticsEngine, air: AirInput): Promise<number | undefined> {
  const target = await engine.densityRatio(air)
  // Standard air at an altitude, dry (the library's ICAO air), as a density ratio.
  const ratioAt = async (h: number) => {
    const s = await engine.standardAir(h)
    return engine.densityRatio({ temperature: s.temperature, stationPressure: s.stationPressure, altitude: h, humidity: 0 })
  }
  let lo = DA_MIN_M
  let hi = DA_MAX_M
  // Air gets thinner going up, so the ratio falls as the altitude rises.
  if (target > (await ratioAt(lo)) || target < (await ratioAt(hi))) return undefined
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if ((await ratioAt(mid)) > target) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
