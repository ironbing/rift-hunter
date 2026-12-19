/** Monte Carlo budget for a three-chapter route. No save files are read or written. */
import { random, shuffle } from '../src/game/map'
import { fresh, enhance, salvageValue } from '../src/game/storage'
import { roll, type Source } from '../src/data/gear'
import { rewards, templates } from '../src/data/roomTemplates'
import { enhanceRules } from '../src/data/enhance'

const size = Number(process.argv[2] ?? 20000)
if (!Number.isSafeInteger(size) || size < 1) throw Error('样本数应为正整数')
const rng = random(113580)
const save = fresh()
const round = (n: number) => Number(n.toFixed(2))
let purple = 0,
  total = 0,
  stones = 0,
  chips = 0,
  gold = 0,
  actions = 0
const drop = (source: Source) => {
  // Assume S for equipment cards and disassemble spare white/green items.
  const item = roll(save, 5, source, rng, 1, 0.05)
  total++
  if (item.quality === 2) purple++
  else chips += salvageValue(item).total
}
for (let i = 0; i < size; i++) {
  for (let ch = 0; ch < 3; ch++) {
    // Four two-wave rooms, one elite room. Do not count optional boss adds.
    for (let n = 0; n < 36; n++) if (rng() < rewards.normalChance) drop('normal')
    for (let room = 0; room < 5; room++)
      for (const _ of templates[Math.floor(rng() * templates.length)].props)
        if (rng() < rewards.propChance) drop('prop')
    drop('elite')
    if (!ch || rng() < 0.5) drop('chest')
    stones += rewards.bossStones[ch] + Number(rng() < rewards.eliteStone)
    for (const card of shuffle(['gold', 'mark', 'fate', 'card'], rng).slice(0, 1 + Number(rng() < 0.5))) {
      if (card === 'card') drop('card')
      if (card === 'fate') {
        const p = rng()
        if (p >= 0.85) drop('purple')
        else if (p >= 0.4) stones += 6
      }
    }
  }
}
let spent = 0
for (let n = 0; n < size; n++) {
  const item = save.equipped.weapon!
  item.enhanceLevel = 0
  item.stonesSpent = 0
  item.enhancePity = {}
  save.stones = save.gold = 10000000
  while (item.enhanceLevel < enhanceRules.max) {
    if (enhance(save, item, rng) === null) throw Error('insufficient test budget')
    actions++
  }
  gold += 10000000 - save.gold
  spent += item.stonesSpent
}
console.table({
  samples: size,
  gearPerRun: round(total / size),
  purplePerRun: round(purple / size),
  stonesPerRun: round(stones / size),
  ifAllWhiteAndGreenSalvaged: round((stones + chips) / size),
  attemptsToMax: round(actions / size),
  goldToMax: round(gold / size),
  stonesToMax: round(spent / size),
})
