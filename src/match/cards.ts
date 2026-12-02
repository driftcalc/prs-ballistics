// Works out a stage card: for every target, the elevation and the full-value
// wind holds (from the left and from the right) at the shooter's two card
// wind speeds. Only asks the ballistics engine; no formulas here.
import { getEngine, type RangeSolution } from '../ballistics/index.ts'
import type { CardRow, Match, Stage, StageCard } from '../data/match.ts'
import { combine, type Conditions, type RifleProfile } from '../data/profiles.ts'
import { toShotInput } from '../shotInputs.ts'
import { yardsToMeters } from '../units/index.ts'

const FROM_LEFT = 9
const FROM_RIGHT = 3

export async function computeCard(stage: Stage, profile: RifleProfile, conditions: Conditions, windsMph: number[], now = new Date()): Promise<StageCard> {
  const engine = await getEngine()
  // Targets at the same uphill/downhill angle are worked out together; each
  // answer is put back in the target's own place.
  const angles = [...new Set(stage.targets.map((t) => t.angleDeg ?? 0))]
  const solve = async (windSpeedMph: number, windClock: number): Promise<RangeSolution[]> => {
    const out: RangeSolution[] = new Array(stage.targets.length)
    for (const angleDeg of angles) {
      const idx = stage.targets.map((t, i) => ((t.angleDeg ?? 0) === angleDeg ? i : -1)).filter((i) => i >= 0)
      const wind = { windSpeedMph, windClock, angleDeg: angleDeg || undefined }
      const res = await engine.solve(toShotInput(combine(profile.rifle, conditions, wind)), idx.map((i) => yardsToMeters(stage.targets[i].rangeYd)))
      idx.forEach((i, k) => (out[i] = res[k]))
    }
    return out
  }

  // Elevation from a calm-air solve; wind holds from full-value wind each side.
  const calm = await solve(0, FROM_RIGHT)
  const winds = await Promise.all(windsMph.map(async (mph) => ({ mph, left: await solve(mph, FROM_LEFT), right: await solve(mph, FROM_RIGHT) })))

  const rows: CardRow[] = stage.targets.map((t, i) => ({
    name: t.name,
    rangeYd: t.rangeYd,
    ...(t.angleDeg ? { angleDeg: t.angleDeg } : {}),
    elevationRad: calm[i].elevation,
    wind: winds.map((w) => ({ mph: w.mph, fromLeftRad: w.left[i].windage, fromRightRad: w.right[i].windage })),
    mach: calm[i].mach,
    muzzleMach: calm[i].muzzleMach,
  }))
  return {
    computedAt: now.toISOString(),
    profileName: profile.name,
    rifle: { ...profile.rifle },
    conditions: { ...conditions },
    windsMph: [...windsMph],
    rows,
  }
}

/** Redoes every card in a match (the "Update all cards" button). Returns a new match. */
export async function computeAllCards(match: Match, profile: RifleProfile, conditions: Conditions, windsMph: number[]): Promise<Match> {
  const now = new Date()
  const stages = await Promise.all(match.stages.map(async (s) => ({ ...s, card: await computeCard(s, profile, conditions, windsMph, now) })))
  return { ...match, stages }
}
