// Range card (#/card/<rifle id>): elevation and wind both sides at the card
// wind speeds, every 25 or 50 yd from 100 yd to the max. Worked out live from
// the current conditions, so it is never out of date. Printable.
import { soundLabel, soundZone, type SoundZone } from '../ballistics/soundBarrier.ts'
import { segmented, setSelected, stepper, emptyState } from '../design/components.ts'
import type { CardRow } from '../data/match.ts'
import { dialSplit } from '../data/dialLimit.ts'
import { guessedText, guessNote, type RifleData, type RifleProfile } from '../data/profiles.ts'
import { currentProfile, getData, RANGE_CARD_MAX_YD, RANGE_CARD_MIN_YD, updateData } from '../data/store.ts'
import { computeRangeCard, type RangeCard } from '../match/rangeCard.ts'
import { conditionsSummary, openConditionsSheet } from './conditionsSheet.ts'
import { elevWord, escapeHtml, holdParts } from './format.ts'
import { printArea } from './print.ts'
import { keepScreenAwake } from './wakeLock.ts'
import { icon } from '../design/icons.ts'

type Unit = 'mil' | 'moa'

function hold(rad: number, unit: Unit, kind: 'elevation' | 'windage', mode: 'dial' | 'hold'): string {
  const p = holdParts(rad, unit, kind)
  const dir = kind === 'elevation' ? elevWord(p.dir, mode) : p.dir
  return dir ? `${dir} ${p.value}` : p.value
}

/** The table, used on screen and (once per unit) in print. */
export function rangeTableHtml(card: RangeCard, unit: Unit, mode: 'dial' | 'hold', windsMph: number[], rifle?: RifleData): string {
  // Past the scope's travel (Dial mode): what to dial, then what to hold.
  const elev = (rad: number) => {
    const split = mode === 'dial' && rifle ? dialSplit(rad, rifle, unit) : undefined
    return split ? `<span>${split.dial.toFixed(1)} max</span><span>+ ${split.hold.toFixed(1)}</span>` : hold(rad, unit, 'elevation', mode)
  }
  const row = (r: CardRow) => `<tr>
      <th scope="row">${r.rangeYd}</th>
      <td class="tone-elev">${elev(r.elevationRad)}</td>
      ${r.wind.map((w) => `<td class="tone-wind"><span>${hold(w.fromLeftRad, unit, 'windage', mode)}</span><span>${hold(w.fromRightRad, unit, 'windage', mode)}</span></td>`).join('')}
    </tr>`
  const missing = (yd: number) => `<tr><th scope="row">${yd}</th><td>—</td>${windsMph.map(() => '<td>—</td>').join('')}</tr>`
  // A full-width line where the bullet first nears, and first drops below, the speed of sound.
  const divider = (zone: SoundZone) =>
    `<tr class="range-divider" data-sound-divider="${zone}"><td colspan="${2 + windsMph.length}">${soundLabel(zone)} from here — holds less reliable</td></tr>`
  let last: SoundZone = 'ok'
  const rows = card.rows.map((r) => {
    const zone = r.mach === undefined || r.muzzleMach === undefined ? 'ok' : soundZone(r.mach, r.muzzleMach)
    const line = zone !== 'ok' && zone !== last ? divider(zone) : ''
    if (zone !== 'ok') last = zone
    return line + row(r)
  })
  return `<table class="range-table">
      <caption class="range-caption">Flat ground. For uphill or downhill shots, use Shoot.</caption>
      <thead><tr><th scope="col">Yd</th><th scope="col" class="tone-elev">Elev ${unit === 'mil' ? 'MIL' : 'MOA'}</th>
        ${windsMph.map((m) => `<th scope="col" class="tone-wind">${m} mph<br />L · R</th>`).join('')}</tr></thead>
      <tbody>${rows.join('')}${card.unreachableYd.map(missing).join('')}</tbody>
    </table>`
}

/** Says which of the rifle's values are still the app's guesses (every row depends on them). */
const guessedNoteHtml = (p: RifleProfile, print = false) => {
  const what = print ? guessedText(p) : guessNote(p)
  return what ? `<p class="range-note" data-card-guessed>${escapeHtml(print ? `Guessed: ${what}` : what)}</p>` : ''
}

const unreachableNote = (card: RangeCard) =>
  card.unreachableYd.length
    ? `<p class="range-note">— from ${card.unreachableYd[0]} yd: the bullet doesn't get there with these inputs, so no numbers are shown.</p>`
    : ''

export function renderRangeCardPage(root: HTMLElement, param?: string): void {
  const d0 = getData()
  const profile = d0.profiles.find((p) => p.id === param) ?? currentProfile(d0)
  if (!profile) {
    root.innerHTML = emptyState({ icon: 'table', text: 'Add your rifle first to get a range card.', label: '+ Add rifle', href: '#/rifles' })
    return
  }

  root.innerHTML = `
    <div class="match-head">
      <a class="btn info-btn" href="#/rifles/${profile.id}"><span><strong>${escapeHtml(profile.name)}</strong></span>${icon('next')}</a>
      <button class="btn info-btn" type="button" data-action="conditions" aria-haspopup="dialog" aria-label="Edit conditions">
        <span data-conditions></span>${icon('next')}</button>
    </div>
    <div data-table aria-live="polite"><p class="card-working">Working out the card…</p></div>
    <div class="range-controls">
      <section class="control" aria-label="Rows every">
        <h2 class="control-label">Step (yd)</h2>
        ${segmented({ name: 'rcstep', label: 'Rows every', selected: String(d0.settings.rangeCard.stepYd), options: [{ value: '25', label: '25' }, { value: '50', label: '50' }] })}
      </section>
      <section class="control" aria-label="Units">
        <h2 class="control-label">Units</h2>
        ${segmented({ name: 'unit', label: 'Units', selected: d0.settings.angleUnit, options: [{ value: 'mil', label: 'MIL' }, { value: 'moa', label: 'MOA' }] })}
      </section>
    </div>
    <section class="control" aria-label="Max range">
      <h2 class="control-label">Out to</h2>
      ${stepper({ name: 'rcmax', label: 'Max range', value: String(d0.settings.rangeCard.maxYd), unit: 'yd', minusLabel: 'Shorter', plusLabel: 'Farther' })}
    </section>
    <button class="btn big-button" type="button" data-action="print" disabled>Print</button>`

  let latest = 0
  let shown: RangeCard | undefined

  async function show() {
    const run = ++latest
    const d = getData()
    const p = d.profiles.find((x) => x.id === profile!.id)
    if (!p) return
    const { stepYd, maxYd } = d.settings.rangeCard
    root.querySelector('[data-conditions]')!.textContent = conditionsSummary(d.conditions)
    root.querySelector('[data-stepper-value="rcmax"]')!.textContent = String(maxYd)
    setSelected(root, 'data-segment', 'rcstep', String(stepYd))
    setSelected(root, 'data-segment', 'unit', d.settings.angleUnit)
    const box = root.querySelector<HTMLElement>('[data-table]')!
    try {
      const card = await computeRangeCard(p, d.conditions, d.settings.cardWindsMph, stepYd, maxYd)
      if (run !== latest) return
      shown = card
      box.innerHTML =
        guessedNoteHtml(p) + rangeTableHtml(card, d.settings.angleUnit, d.settings.holdMode, d.settings.cardWindsMph, p.rifle) + unreachableNote(card)
      root.querySelector<HTMLButtonElement>('[data-action="print"]')!.disabled = false
    } catch (e) {
      if (run !== latest) return
      console.error(e)
      box.innerHTML = `<p class="field-error">Couldn't work out this card. Check the rifle's numbers.</p>`
    }
  }

  root.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button')
    if (!btn) return
    if (btn.dataset.action === 'conditions') return openConditionsSheet(() => void show())
    if (btn.dataset.action === 'print' && shown) {
      const p = getData().profiles.find((x) => x.id === profile!.id) ?? profile!
      return printRangeCard(p, shown)
    }
    if (btn.dataset.segment === 'rcstep') {
      updateData((d) => void (d.settings.rangeCard.stepYd = btn.dataset.value === '25' ? 25 : 50))
      return void show()
    }
    const unit = btn.dataset.segment === 'unit' ? btn.dataset.value : undefined
    if (unit === 'mil' || unit === 'moa') {
      updateData((d) => void (d.settings.angleUnit = unit))
      return void show()
    }
    if (btn.dataset.stepper === 'rcmax') {
      const dir = Number(btn.dataset.dir)
      updateData((d) => {
        const next = d.settings.rangeCard.maxYd + dir * 50
        d.settings.rangeCard.maxYd = Math.min(RANGE_CARD_MAX_YD, Math.max(RANGE_CARD_MIN_YD, next))
      })
      return void show()
    }
  })

  const release = keepScreenAwake()
  window.addEventListener('hashchange', release, { once: true })
  void show()
}

function printRangeCard(p: RifleProfile, card: RangeCard): void {
  const d = getData()
  const head = `<p class="print-head"><strong>${escapeHtml(p.name)}</strong> · ${escapeHtml(conditionsSummary(d.conditions))} ·
    wind full value, L = from the left, R = from the right · ${new Date().toLocaleDateString()}</p>`
  const table = (unit: Unit) =>
    `<section class="print-range">${head}${guessedNoteHtml(p, true)}${rangeTableHtml(card, unit, d.settings.holdMode, d.settings.cardWindsMph, p.rifle)}${unreachableNote(card)}</section>`
  printArea(table('mil') + table('moa'), 'margin: 0.5in;')
}
