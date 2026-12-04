// Public entry point for the ballistics module. The UI imports from here only.
//
// The engine itself (and its ~250 KB WebAssembly) is loaded the first time it
// is needed, as a separate file, so the app opens fast.
import type { BallisticsEngine } from './engine.ts'

export type { AirInput, BallisticsEngine, DragModelName, RangeSolution, ShotInput, StandardAir } from './engine.ts'
export { BallisticsError } from './engine.ts'

let engine: Promise<BallisticsEngine> | undefined

export function getEngine(): Promise<BallisticsEngine> {
  engine ??= import('./jsBallisticsEngine.ts')
    .then((m) => m.createJsBallisticsEngine())
    .catch((e) => {
      engine = undefined // allow a retry next time instead of staying broken
      throw e
    })
  return engine
}
