// Adapter: connects js-ballistics to the BallisticsEngine interface.
// This is the ONLY file in the app allowed to import 'js-ballistics'.
// It only translates units and conventions; all the physics is the library's.
//
// WARNING: the library's Unit.MIL is the NATO mil (1/6400 of a circle), NOT the
// milliradian used by scopes, Hornady and AB (that is Unit.MRad). We always read
// angles in Unit.Radian and convert in src/units/ to avoid mixing them up.

import {
  Ammo,
  Atmo,
  Calculator,
  DragModel,
  DragTables,
  RangeError as LibraryRangeError,
  Shot,
  UNew,
  Unit,
  Weapon,
  Wind,
} from 'js-ballistics'
import { BallisticsError, type AirInput, type BallisticsEngine, type RangeSolution, type ShotInput } from './engine.ts'

// Ranges closer than this to the requested one count as "reached".
const RANGE_MATCH_M = 0.01
/** The library's own key for "distance along the line of sight" in HitResult.getAt (feet). */
const SLANT_DISTANCE = 9

function atmoOf(input: AirInput): Atmo {
  return new Atmo({
    altitude: UNew.Meter(input.altitude ?? 0),
    // Library has no pascal unit; hPa = Pa / 100. Undefined = standard pressure at altitude.
    pressure: input.stationPressure === undefined ? undefined : UNew.hPa(input.stationPressure / 100),
    temperature: UNew.Kelvin(input.temperature),
    humidity: input.humidity,
  })
}

function buildShot(input: ShotInput): Shot {
  const dm = new DragModel({
    bc: input.ballisticCoefficient,
    dragTable: input.dragModel === 'G1' ? DragTables.G1 : DragTables.G7,
    weight: UNew.Kilogram(input.bulletMass),
    diameter: UNew.Meter(input.bulletDiameter ?? 0),
    length: UNew.Meter(input.bulletLength ?? 0),
  })
  const ammo = new Ammo({ dm, mv: UNew.MPS(input.muzzleVelocity) })
  const weapon = new Weapon({
    sightHeight: UNew.Meter(input.sightHeight),
    twist: UNew.Meter(input.twistRate ?? 0),
  })
  const atmo = atmoOf(input)
  // Library wind angle: 0 = from behind the shooter, 90 deg = from the left.
  // Ours: 0 = from straight ahead, clockwise. The two differ by half a turn.
  const winds =
    input.windSpeed > 0
      ? [new Wind({ velocity: UNew.MPS(input.windSpeed), directionFrom: UNew.Radian(input.windDirection - Math.PI) })]
      : []
  return new Shot({ weapon, ammo, atmo, winds })
}

export function createJsBallisticsEngine(): BallisticsEngine {
  const calc = new Calculator()

  return {
    name: 'js-ballistics',

    async standardAir(altitude: number) {
      const a = Atmo.icao({ altitude: UNew.Meter(altitude) })
      return { temperature: a.temperature.In(Unit.Kelvin), stationPressure: a.pressure.In(Unit.hPa) * 100 }
    },

    async densityRatio(air: AirInput) {
      return atmoOf(air).densityRatio
    },

    async solve(input: ShotInput, ranges: number[]): Promise<RangeSolution[]> {
      const shot = buildShot(input)
      try {
        await calc.setWeaponZero(shot, UNew.Meter(input.zeroRange))
      } catch (e) {
        throw new BallisticsError(`Could not find a zero at that zero range (${(e as Error).message})`)
      }

      // Zeroed on flat ground (above); an uphill/downhill shot then tilts the line of sight.
      const angled = !!input.lookAngle
      if (angled) shot.lookAngle = UNew.Radian(input.lookAngle!)

      const results: RangeSolution[] = []
      for (const range of ranges) {
        let hit: Awaited<ReturnType<typeof calc.fire>>
        let point: Awaited<ReturnType<typeof hit.getAt>> | undefined
        try {
          if (!angled) {
            // Flat: one run per range so the last sample lands exactly on the target distance.
            hit = await calc.fire({ shot, trajectoryRange: UNew.Meter(range), trajectoryStep: UNew.Meter(range) })
          } else {
            // Angled: the target is `range` along the line of sight (what a rangefinder reads),
            // which is never farther across the ground. Sample finely, then let the library
            // find the point at that line-of-sight distance.
            hit = await calc.fire({ shot, trajectoryRange: UNew.Meter(range), trajectoryStep: UNew.Meter(range / 50) })
            point = await hit.getAt(SLANT_DISTANCE, UNew.Meter(range).In(Unit.Foot))
          }
        } catch (e) {
          // The library stops when the bullet falls too far or too slow ("Max range not reached").
          // Same plain message as the check below; the numbers themselves are untouched.
          if (e instanceof LibraryRangeError) throw new BallisticsError('The bullet does not reach that distance with these inputs.')
          if (angled) throw new BallisticsError('The bullet does not reach that distance at this angle.')
          throw e
        }
        if (!angled) {
          point = hit.samples.at(-1)
          if (!point || Math.abs(point.distance.In(Unit.Meter) - range) > RANGE_MATCH_M) {
            throw new BallisticsError('The bullet does not reach that distance with these inputs.')
          }
        }
        if (!point) throw new BallisticsError('The bullet does not reach that distance with these inputs.')
        results.push({
          range,
          // Library angles say where the bullet lands; the scope correction is the opposite.
          elevation: -point.dropAngle.In(Unit.Radian),
          windage: -point.windageAngle.In(Unit.Radian),
          velocity: point.velocity.In(Unit.MPS),
          timeOfFlight: point.time,
          // The library's own Mach figures (local speed of sound); the first sample is the muzzle.
          mach: point.mach,
          muzzleMach: hit.samples[0].mach,
        })
      }
      return results
    },
  }
}
