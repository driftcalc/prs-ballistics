// Density-altitude (DA) range card: one elevation column per density altitude,
// so a printed card keeps working as the weather changes through the day (read
// today's DA off a Kestrel, use that column). Each column is the library's
// standard air at that altitude; only the ballistics engine is asked, no formulas.
import { getEngine } from '../ballistics/index.ts'
import { densityAltitude } from '../ballistics/densityAltitude.ts'
import type { CardRow } from '../data/match.ts'
import type { Conditions, RifleProfile } from '../data/profiles.ts'
import { DEFAULT_INPUTS, toShotInput } from '../shotInputs.ts'
import { feetToMeters, kelvinToFahrenheit, metersToFeet, paToInHg } from '../units/index.ts'
import { computeRangeCard, rangeCardDistances, type RangeCard } from './rangeCard.ts'

export const DA_STEPS_FT = [1000, 2000] as const
export type DaStepFt = (typeof DA_STEPS_FT)[number]
/** Columns on screen (fits a 375px phone) and in print. */
export const DA_COLUMNS_SCREEN = 5
export const DA_COLUMNS_PRINT = 7

/** Today's density altitude in ft (from the library's air density), or undefined when out of range. */
export async function todayDensityAltitudeFt(conditions: Conditions): Promise<number | undefined> {
  const s = toShotInput({ ...DEFAULT_INPUTS, ...conditions })
  const m = await densityAltitude(await getEngine(), { temperature: s.temperature, stationPressure: s.stationPressure, altitude: s.altitude, humidity: s.humidity })
  return m === undefined ? undefined : metersToFeet(m)
}

/** `count` columns `stepFt` apart, centred on today's DA rounded to the step (0 ft when unknown). */
export function daColumns(todayFt: number | undefined, stepFt: number, count: number): number[] {
  const centre = Math.round((todayFt ?? 0) / stepFt) * stepFt
  const first = centre - Math.floor(count / 2) * stepFt
  return Array.from({ length: count }, (_, i) => first + i * stepFt)
}

/** The weather of the library's standard air at this density altitude (dry). */
export async function standardConditions(daFt: number): Promise<Conditions> {
  const s = await (await getEngine()).standardAir(feetToMeters(daFt))
  return {
    temperatureF: kelvinToFahrenheit(s.temperature),
    atmosphereMode: 'altitude',
    altitudeFt: daFt,
    stationPressureInHg: paToInHg(s.stationPressure),
    humidityPct: 0,
  }
}

export interface DaCard {
  columnsFt: number[]
  distancesYd: number[]
  /** cells[row][column]: the calm-air row, or undefined where the bullet doesn't get there. */
  cells: (CardRow | undefined)[][]
}

/** Works out every column (calm air, flat ground). Unreachable cells stay empty, never guessed. */
export async function computeDaCard(profile: RifleProfile, columnsFt: number[], stepYd: number, maxYd: number): Promise<DaCard> {
  const distancesYd = rangeCardDistances(stepYd, maxYd)
  const columns: RangeCard[] = []
  for (const ft of columnsFt) columns.push(await computeRangeCard(profile, await standardConditions(ft), [], stepYd, maxYd))
  const cells = distancesYd.map((yd) => columns.map((c) => c.rows.find((r) => r.rangeYd === yd)))
  return { columnsFt, distancesYd, cells }
}
