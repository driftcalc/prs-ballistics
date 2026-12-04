import { describe, expect, it } from 'vitest'
import { DEFAULT_RIFLE, type Conditions, type RifleProfile } from '../data/profiles.ts'
import { radiansToMil } from '../units/index.ts'
import { computeDaCard, daColumns, standardConditions, todayDensityAltitudeFt } from './daCard.ts'
import { computeRangeCard } from './rangeCard.ts'

const profile: RifleProfile = { id: 'r', name: '6.5 CM', rifle: { ...DEFAULT_RIFLE, bulletLengthIn: 1.35 }, updatedAt: '' }
// Standard sea-level weather: 59 °F, standard pressure, dry.
const seaLevel: Conditions = { temperatureF: 59, atmosphereMode: 'altitude', altitudeFt: 0, stationPressureInHg: 29.92, humidityPct: 0 }

describe('density-altitude card', () => {
  it('columns are centred on today, rounded to the step', () => {
    expect(daColumns(3840, 1000, 5)).toEqual([2000, 3000, 4000, 5000, 6000])
    expect(daColumns(3840, 2000, 5)).toEqual([0, 2000, 4000, 6000, 8000])
    expect(daColumns(undefined, 1000, 5)).toEqual([-2000, -1000, 0, 1000, 2000])
    expect(daColumns(-700, 1000, 7)).toEqual([-4000, -3000, -2000, -1000, 0, 1000, 2000])
    expect(daColumns(3840, 1000, 4)).toEqual([3000, 4000, 5000, 6000])
  })

  it('standard sea-level weather is 0 ft DA, and the 0 ft column equals the normal range card', async () => {
    expect(await todayDensityAltitudeFt(seaLevel)).toBeCloseTo(0, 0)
    const da = await computeDaCard(profile, [0], 100, 1000)
    const normal = await computeRangeCard(profile, seaLevel, [], 100, 1000)
    expect(da.cells.map((row) => row[0]?.rangeYd)).toEqual(normal.rows.map((r) => r.rangeYd))
    da.cells.forEach((row, i) => expect(radiansToMil(row[0]!.elevationRad)).toBeCloseTo(radiansToMil(normal.rows[i].elevationRad), 6))
  })

  it("the search gives back a column's own DA", async () => {
    for (const ft of [-1000, 2500, 4000, 8000]) expect(await todayDensityAltitudeFt(await standardConditions(ft))).toBeCloseTo(ft, 0)
  })

  it('a hot day at sea level is a few thousand feet of DA', async () => {
    const hot = await todayDensityAltitudeFt({ ...seaLevel, temperatureF: 95 })
    expect(hot).toBeGreaterThan(1800)
    expect(hot).toBeLessThan(3000)
  })

  it('thinner air (higher DA) needs less elevation, column by column', async () => {
    const da = await computeDaCard(profile, [0, 2000, 4000, 6000, 8000], 100, 1000)
    for (const row of da.cells.slice(2)) {
      const mils = row.map((c) => radiansToMil(c!.elevationRad))
      for (let i = 1; i < mils.length; i++) expect(mils[i]).toBeLessThan(mils[i - 1])
    }
  })

  it('very cold, thick air (DA below sea level) still has numbers', async () => {
    const da = await computeDaCard(profile, [-4000, -2000], 100, 1000)
    expect(da.cells.every((row) => row.every((c) => c !== undefined))).toBe(true)
  })

  it('cells the bullet does not reach stay empty, never guessed', async () => {
    const slow: RifleProfile = { ...profile, rifle: { ...profile.rifle, muzzleVelocityFps: 1050, bc: 0.05, dragModel: 'G1', bulletWeightGr: 40 } }
    const da = await computeDaCard(slow, [0, 8000], 100, 3000)
    expect(da.cells.at(-1)).toEqual([undefined, undefined])
    expect(da.cells[0].every((c) => c !== undefined)).toBe(true)
  })
})
