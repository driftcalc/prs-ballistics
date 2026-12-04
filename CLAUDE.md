# Spin Drift — rules for Claude

(Display name "Spin Drift"; the repo, web address and backup format id stay `prs-ballistics`
so installed copies and saved data keep working.)

Ballistic calculator web app for PRS/NRL and rimfire competitors.
Live site: https://driftcalc.github.io/prs-ballistics/ (GitHub Pages), deployed by
`.github/workflows/deploy.yml` on every push to `main`.

## The user

The owner is not a programmer and relies on Claude for all code.
- Explain things in plain English. Avoid jargon, or explain it when unavoidable.
- Work in small steps. Show a plan before larger changes.

## Product rules

- Mobile-first web app. Must work well on a phone, be installable to the home
  screen (PWA), and work fully offline.
- Vite + TypeScript, no UI framework unless agreed. Keep it simple.
- No backend, no accounts. All user data is saved on the device only.
- Hosted free on GitHub Pages. Vite `base` is `/prs-ballistics/`.
- Pages (hash routes): bottom tabs Shoot (home), Match (stage cards), Log, Rifles;
  the range card (`#/card/<rifle>`) opens from Rifles and Shoot's rifle sheet;
  Check accuracy and Data & backup open from the ⚙ Settings sheet; hidden
  `#/styleguide` shows every component in all three themes.
- No ballistics logic changes during UI work.

## Design system (every screen, every session)

Look: a calm precision instrument with the original Spin Drift colours; holds are
extra-bold (900) and side by side (readoutPair), stacking when a value is 4+ characters. Clean,
flat, high contrast. **No camo, no skulls, no gradients, no shadows, no decoration.**

- **Tokens only.** Every colour, size, space and timing comes from
  `src/design/tokens.css` (`--bg`, `--surface`, `--text`, `--text-2`, `--line`,
  `--accent`, `--on-accent`, `--danger`, `--good`, `--s1 --s2 --s4 --s5 --s6`, `--touch`, `--gap`,
  `--control-primary`, `--fs-*`, `--motion`). Never hard-code a colour or px size
  in a screen.
- **8px grid:** spacing is 8 / 16 / 24 / 32 (`--s2 --s4 --s5 --s6`); `--s1` (4px)
  only for tight gaps inside text. There is no 12px step (`--s3` was retired).
- **Themes:** Sun (black on white), Dark (default; white on black, amber accent),
  Night (pure red on pure black). Set by `data-theme` on `<html>`; setting
  `auto` follows the phone. **Night has no green or blue in any colour.**
- **Contrast ≥ 4.5:1** for all text in Sun and Dark (owner changed this from 7:1 on
  2026-11-07 to allow the original orange-on-green-gray look; only the owner changes it).
  Dark = green-gray #121814 with orange #E0632B (black text on orange). Night:
  pure #FF0000 on black is 5.25:1 (the maximum possible), so all Night
  text uses full #FF0000 — hierarchy by size/weight, never dimmer text.
- **Type:** Inter (bundled, OFL), tabular digits + slashed zero everywhere.
  Minimum **16px** anywhere, **18px on field screens** (Shoot, Match, Log →
  `field: true` in `src/main.ts`), hold numbers **≥ 72px** bold.
- **Touch:** every target ≥ 48×48px with ≥ 8px gaps. Primary controls
  (steppers, tab bar, segmented toggles, pickers) use `--control-primary`:
  64px, **96px in Glove mode** (`data-glove`). **Left-handed** (`data-lefthand`)
  mirrors bottom control rows (stepper +/−, chip row, tab bar).
- **Motion:** every button has an instant pressed state (colours invert, no
  transition). No animation over 150ms; `prefers-reduced-motion` → none.
- **Components** (`src/design/components.ts` + `components.css`): readout,
  readoutPair, stepper, chipRow, segmented, clockDial (12 hours round a circle;
  a 4×4 clock-face grid of 96px buttons in Glove mode), card, tabBar (max 4
  tabs), openSheet (bottom sheet; `field: true` for 18px text), showUndoToast,
  emptyState (icon + one sentence + ONE main action, for every empty screen).
  Use these instead of one-off markup; new buttons use `.btn`, `.btn-primary`,
  `.btn-danger`. Add any new component to the style guide.
- **Icons:** only the app's own line icons, `icon(name)` from `src/design/icons.ts`
  (24-unit grid, 2-unit round lines, `currentColor`). Never typed symbols like
  ⚙ ✎ ⚠ ✓ — phones draw them differently and iPhone can turn some into colour
  emoji (which breaks Night). Arrows inside sentences (2700 → 2617) stay text.
- **App icon:** `public/icon.svg` (mil reticle on #121814); the phone icons are
  generated from it at build, padded in the Dark colour (`vite.config.ts`).
- **Colour-coded holds:** ELEV uses `--elev` (orange), WIND uses `--wind` (blue);
  both pure red in Night. Labels always stay, so colour never carries meaning alone.
- **Shoot screen** (brief prompt 2): top half reads (rifle · conditions line,
  big range, ELEV/WIND), bottom half is touched (range stepper + step chips,
  wind speed, clock dial, DIAL|HOLD and MIL|MOA, Log shot). No gray text on
  Shoot. The Dial/Hold setting (`settings.holdMode`) changes labels only
  (UP/DOWN vs OVER/UNDER), never the numbers. Shoot keeps the screen awake
  (`src/ui/wakeLock.ts`), failing quietly where unsupported.
- **Stage card** (`src/ui/stageCard.ts`, in the style guide): elevation uses
  `--fs-card` (48px, not the 72px Shoot readout) so several targets fit one
  screen; a long hold drops onto its own line rather than covering the name.
  Print (3×5 in, `@media print`) is always the Sun theme and never under 16px.
- **Checks:** `src/design/design.test.ts` fails the build on contrast below the
  rules, green/blue in Night, any font size under 16px, shadows, gradients, or
  transitions over 150ms. Never weaken these checks to make them pass.
  After UI changes, audit every screen in all three themes (text size, contrast,
  48px targets) at phone width before publishing.
- **Field tests** (`e2e/`, Playwright, `npm run test:field`, run before every
  publish in the workflow): the built app in Chrome, every screen/state × Sun/Dark/
  Night × normal/Glove/Left-handed × 375/430 px — tap targets ≥ 48px and ≥ 8px
  apart (only targets a finger can reach), contrast as drawn, Night pixels with any
  green/blue, overflow, text sizes, holds ≥ 72px, and a full offline test. New
  screens or states go in `STATES` in `e2e/field.spec.ts`. Never loosen a check
  to make it pass.
- Things pinned above the tab bar (Log shot on Shoot, ◀ ▶ on stage cards) are
  solid strips from the tab bar up (`bottom: var(--tabbar-h)` + `--gap` padding):
  nothing may show through, or be tappable, between them and the tabs.
  `--tabbar-h` is the whole bar (buttons + padding + line). The Undo toast sits at
  the top of the screen. Field screens hide the footer; Licenses is also in Settings.

## Saved data

- All saved data is one bundle (`src/data/store.ts`, localStorage key `prs.data`,
  `DATA_VERSION`). Read with `getData()`, change with `updateData()`.
- If the bundle's shape changes: bump `DATA_VERSION` and add a conversion from
  the old version so nobody loses data. Old 0.1 keys are converted by `migrateLegacy`.
- Nothing may be trapped: anything new that is saved must also be included in the
  JSON backup (`src/data/backup.ts`) and covered by the round-trip test.
- Rifles CSV columns are listed in `CSV_COLUMNS`; keep import tolerant of
  missing optional columns.

## Match mode and stage cards

- Matches live in the bundle (`matches`, data version 6) with the card wind
  speeds in `settings.cardWindsMph` (default 5 and 10 mph); both are in backups.
- Stage targets are typed in one box and parsed by `src/match/parse.ts`
  (forgiving; plain distances become T1, T2…). Mistakes are explained in plain
  English, never silently dropped.
- Card holds come only from the engine (`src/match/cards.ts`): elevation from a
  calm solve, wind as full value from the left (9 o'clock) AND the right
  (3 o'clock) at each card speed, spin drift included (owner's choice).
  `cards.test.ts` checks they equal single-shot predictions.
- Each card stores the rifle, weather and wind speeds it was worked out for.
  **Cards never change silently:** when those differ, the Match screens show
  "Conditions changed — Update all cards" and printing waits for the update.
  New or edited stages get their card worked out straight away.
- Full-screen card view keeps the screen awake; ◀ ▶ stay above the tab bar.

## Range card, Rifles, first run (brief prompt 4)

- Range card (`src/match/rangeCard.ts` + `src/ui/rangeCardPage.ts`): 100 yd to
  `settings.rangeCard.maxYd` every 25/50 yd (data version 7), elevation + full-value
  wind L·R at the card speeds, worked out live (never stale). Rows the engine
  can't reach show "—" with a note, never a guess. Prints MIL and MOA tables.
  Printing goes through `src/ui/print.ts`, which sets the page size per print.
- Rifles editor is grouped Rifle / Scope / Load / Zero; advanced boxes sit in a
  closed "More" that opens itself when a box inside has a problem. Problems are
  plain English under their own box (`HELP` + `fieldErrors` in `shotForm.ts`).
  Delete offers Undo (no confirm pop-ups, per the brief).
- First run (`src/ui/firstRun.ts`) shows on Shoot when there are no rifles:
  set up (load, then scope & zero & twist; every step skippable) or a sample rifle
  built from the library's Hornady 6.5 CM 140 ELD Match, named "Sample · …".
- **Guesses are never hidden** (data version 9): `profile.guessed` lists the
  values the app filled in that nobody confirmed — twist and sight height
  (`GUESSABLE_KEYS`; new rifles, the sample, a skipped setup step, and older rifles
  still at exactly 1:8 / 2 in). Shoot, the range card and stage cards (screen,
  print, picture) say so via `guessNote`/`guessedText` in `profiles.ts` until the
  value is changed or confirmed ("These are right" in Rifles; setup step 2's Done).
  Twist only counts while spin drift is on. In backups; tested in `e2e/guesses.spec.ts`.

## Logbook and truing

- Each log entry (`src/data/log.ts`) stores a snapshot of the rifle, the
  conditions, wind, the actual hold and the prediction at the time. Never
  rewrite old entries when a rifle changes.
- The truing assistant (`src/truing/truing.ts`) only re-runs the engine with
  trial MV/BC values (golden-section search) — no ballistics formulas. It uses
  confirmed elevation holds only, never windage.
- **It must never change a rifle by itself.** Changes happen only from the
  "Apply" button (step 3 of the truing flow, `src/ui/truingFlow.ts`; the button
  names the exact change, so tapping it is the confirmation). The old value goes
  in the notes and in `profile.truingHistory` (data version 8, in backups);
  `src/truing/apply.ts` applies and reverts, and "Undo truing" appears in the
  flow and the rifle's Load section while the value is unchanged since.
- "Hit" in the UI = `confirmed: true` on the entry (only hits are used for truing).
  Logging from Shoot is a field sheet (`src/ui/logShotSheet.ts`): steppers move
  one click (0.1 mil / 0.25 MOA), Hit|Miss, Save, then a 5 s Undo toast
  (`showUndoToast` in components). The Log tab groups by day and names that
  day's match; deletes use Undo, not confirm pop-ups.
- Its "clear vs can't tell" decision accounts for the click size of the holds
  (`holdResolutionMil`). Prefer "can't tell yet" over a confident wrong answer.
  Known-answer tests in `truing.test.ts` generate holds from a hidden true MV/BC;
  don't loosen their limits to make them pass.

## Factory ammo library

- `src/library/ammo.ts`: manufacturers' published figures only, typed by hand from
  the maker's OWN product page, with `source` URL and `checked` date per entry.
  Never scrape, never copy another app's/site's database, no descriptions/photos/
  logos, no Applied Ballistics custom drag models. Leave a load out rather than
  guess a figure the maker doesn't publish; mark assumptions (e.g. `testBarrelAssumed`).
- Hornady publishes BC per speed band; use the Mach 1.75 value (their advice beyond 600 yd).
- Show the owner new library data as a table for review before adding it.
- **The one allowed exception to "no hand-written ballistics formulas"** is the
  barrel-length velocity estimate in `src/library/barrelEstimate.ts` (owner approved).
  It must always be shown as an estimate with ± and a source for each per-inch figure.
  No other hand-made formulas.
- Filling a rifle from the library sets `profile.factory.mvEstimated`; typing your
  own MV or applying a trued MV clears it.

## Ballistics rules (most important)

- **Never write ballistics formulas by hand.** All trajectory math comes from
  the open-source `js-ballistics` library.
- All ballistics code lives in `src/ballistics/`, separate from the UI, behind the
  `BallisticsEngine` interface in `src/ballistics/engine.ts` so the engine can be
  swapped later. Only `src/ballistics/jsBallisticsEngine.ts` may import `js-ballistics`.
- All math is done internally in metric/SI units. Convert to yards, fps, mil, MOA,
  etc. only for display, using helpers in `src/units/`.
- "Mil" in this app always means milliradian (what scopes, Hornady and AB use).
  The library's `Unit.MIL` is the NATO mil (1/6400 circle) — never use it; read
  angles as `Unit.Radian` and convert with `src/units/`.
- Conventions in `ShotInput`/`RangeSolution`: wind direction is where the wind
  comes FROM, clockwise from 12 o'clock (3 o'clock = from the right); elevation
  positive = dial up; windage positive = dial right. Spin drift needs twist,
  bullet diameter AND bullet length.
- US-unit inputs (`src/shotInputs.ts`) are converted to SI in `toShotInput` only.

- **Speed of sound** (`src/ballistics/soundBarrier.ts`, owner's limits): the engine
  passes on the library's own Mach figures (`mach`, `muzzleMach` in `RangeSolution`;
  never compute the speed of sound by hand). Loads leaving the muzzle at Mach 1.2+
  get "Nearing the speed of sound" at Mach 1.2–1.0 and "Below the speed of sound —
  beyond reliable range" under 1.0; rimfire (muzzle under 1.2) never does. Shown on
  Shoot, as divider lines in the range card, and per target on stage cards (screen,
  print, picture). Holds themselves never change. Card rows store mach (data version
  10); older cards count as out of date ("New in this version: speed-of-sound notes").
- **Uphill/downhill angle** (data version 11): `angleDeg` (+ up, − down, ±45°) on
  Shoot (`shoot.angleDeg`), logged shots (`wind.angleDeg`) and stage targets
  (`T1 611 +8` — an angle needs a sign or °, so plain numbers stay distances).
  The engine passes it to the library as its look angle (`ShotInput.lookAngle`):
  the rifle is zeroed flat, then the target is read at the rangefinder's
  line-of-sight distance with the library's own slant-distance lookup. 0° is
  byte-for-byte the old flat path. No cosine or other angle maths by hand.
  Cards solve each angle separately; the range card is flat ground only.
- **Density-altitude card** (data version 12, `src/match/daCard.ts`): the range card's Today | DA
  switch (`settings.rangeCard.view`, `daStepFt` 1,000/2,000 ft). Elevation only, calm, flat; one
  column per DA: 4 on screen under 420px wide, 5 above, 7 in print, around today's DA. Each column
  is the library's standard (ICAO) air at that altitude (`engine.standardAir`), given as its
  temperature + pressure (as an altitude the library can't fire below about −1,400 ft). Today's DA
  is a halving search over the library's own `densityRatio` (`src/ballistics/densityAltitude.ts`),
  never a DA formula. Past the scope's travel a cell shows "+hold" with the max said once in a key;
  "*" = below the speed of sound. Today's column: accent heading on screen, underlined in print.
- **Scope dial limit** (`src/data/dialLimit.ts`): `scopeTravel` + `scopeTravelUnit`
  on rifles = elevation left above the zero. Past it, in Dial mode, Shoot shows
  "DIAL x (max) + HOLD y OVER" and cards / range card "x max + y" (stacked on two
  lines so it fits small phones). Plain subtraction, not ballistics.

## Accuracy reference tests

- `src/accuracy/cases/*.json` are comparisons exported from the Check accuracy
  page (Hornady / Applied Ballistics answers). `src/accuracy/reference.test.ts`
  runs them all; any elevation/windage row more than `TOLERANCE_MIL` (0.1 mil)
  away fails, which blocks publishing (the owner chose this).
- Never edit the numbers in a case file or `TOLERANCE_MIL` to make it pass.
  Stop, show the owner which rows differ, and investigate inputs first
  (G1/G7 vs custom drag curves, Coriolis, zero conditions, station vs sea-level
  pressure, spin drift settings).

## Licensing

- js-ballistics is ISC; it bundles bclibc (WebAssembly), which is LGPL-3.0.
  See `THIRD_PARTY_NOTICES.md`. Keep `public/licenses/` and the in-app
  "Licenses & disclaimer" link. Never modify js-ballistics/bclibc.
- When adding or upgrading any dependency, check its license and update the notices.

## How to work

- Work in small steps. After each step works (`npm run build` and `npm test` pass),
  commit to git with a clear message.
- **Never change test tolerances (or expected values) to make a test pass.**
  If a test fails, stop and tell the user what failed and why you think it did.
- After each feature, explain in plain English what was built and what could go wrong.

## Commands

- `npm run dev` — local dev server
- `npm test` — run tests (Vitest)
- `npm run test:field` — field tests in a real browser (Playwright; builds first)
- `npm run build` — type-check and build to `dist/`
- Publishing: `gh` CLI is not signed in. Commit locally, then the owner clicks
  **Push origin** in GitHub Desktop (account `driftcalc`).
- Node, Git and GitHub CLI were installed with winget. If a command isn't found in a
  shell, refresh PATH: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`
