/** Run with node --import tsx scripts/balance.ts [--gear] [--ranger | --fighter] [seed ...]
 * Each run starts a fresh save. Default seeds are 1 through 8.
 * The pilot visits every room, aligns its depth to a target, spends MP and
 * fury when available, takes the first compatible non-charge mark, buys one
 * potion per shop, and flips cards from left to right without peeking.
 * No dodges, no menu thinking time. This is a reproducible comparison of
 * mechanics across builds, not a prediction of human completion times.
 */
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { Game } from '../src/game/expedition'
import { gate } from '../src/game/map'
import { equip, fresh } from '../src/game/storage'
import { World } from '../src/game/world'
import { moves } from '../src/data/moves'
import { heroes, technique } from '../src/data/heroes'
import type { HeroClass } from '../src/data/types'
import { stats } from '../src/data/gear'
import { chapters, rating, shopPrices } from '../src/data/roomTemplates'

class Defeat extends Error {}

function outfit(g: Game) {
  for (const item of [...g.data.warehouse]) {
    const equipped = { ...g.data.equipped, [item.slot]: item }
    if (stats({ equipped }).power > g.perks.attrs.power) {
      equip(g.data, item)
      g.refresh()
    }
  }
}

// Exercise the same movement, depth alignment, MP, cooldowns and hitstop as
// the keyboard controller. Only incoming damage is disabled in the route test.
export function pilot(g: Game, autoEquip = false, fixedRewardTest = g.w.god) {
  // The benchmark manually walks a fixed route, including every optional room.
  g.home.settings.autoDoor = 'off'
  g.home.settings.autoPickup = false
  const w = g.w,
    h = w.hero
  const button = (key: string, pressed: boolean) => w.input.change(key, pressed, w.tick)
  const tap = (key: string) => {
    button(key, true)
    button(key, false)
  }
  const go = (dx: number, dy: number) => {
    button('left', dx < 0)
    button('right', dx > 0)
    button('up', dy < 0)
    button('down', dy > 0)
  }
  const arrive = () => {
    for (let i = 0; g.transition && i < 60; i++) g.step()
    assert.equal(g.transition, 0)
  }
  const walk = (x: number, y: number) => {
    for (let i = 0; i < 550; i++) {
      const dx = x - h.x,
        dy = y - h.y
      if (Math.abs(dx) < 8 && Math.abs(dy) < 6) {
        go(0, 0)
        return
      }
      go(Math.abs(dx) < 4 ? 0 : dx, Math.abs(dy) < 4 ? 0 : dy)
      g.step()
    }
    assert.fail('failed walking to ' + x + ',' + y + ' in ' + g.room.type + ' UI ' + g.ui)
  }
  const leave = (to: number) => {
    const dir = g.room.links.indexOf(to)
    assert.ok(dir >= 0)
    g.sweep()
    if (autoEquip) outfit(g)
    const exit = gate(g.room, dir)
    walk(exit.x, exit.y)
    assert.equal(g.nearGate, dir)
    g.interact()
    assert.equal(g.ui, '')
    arrive()
    assert.equal(g.index, to)
    assert.equal(w.foes.fields.length, 0)
  }
  const mark = () => {
    assert.ok(g.choices.length > 0)
    assert.equal(new Set(g.choices.map((c) => c.key)).size, g.choices.length)
    const chosen = g.choices.find((c) => c.key !== 'charge') || g.choices[0]
    assert.ok(!g.marks.includes(chosen.key))
    g.choose(chosen)
    assert.ok(g.marks.includes(chosen.key))
  }
  const combat = () => {
    const r = g.room
    assert.ok(!r.clear)
    assert.ok(!g.travel(r.links.findIndex((to) => to >= 0)))
    let bossSeen = false
    for (let i = 0; !r.clear && i < 24000; i++) {
      if (g.potions > 0 && h.hp < h.maxHp * 0.58) g.potion()
      const enemies = w.actors.filter((a) => a !== h && !a.dead && !a.prop)
      const range = (a: typeof h) => Math.abs(a.x - h.x) + Math.abs(a.y - h.y) * 1.4
      const a = enemies.find((a) => a.boss) || enemies.sort((a, b) => range(a) - range(b))[0]
      if (!a || g.ending) {
        go(0, 0)
      } else if (!w.stop) {
        if (a.boss) {
          assert.equal(a.kind, chapters[g.chapter - 1].boss)
          bossSeen = true
        }
        const dx = a.x - h.x,
          dy = a.y - h.y,
          dist = Math.abs(dx),
          near = dist < (w.role === 'ranger' ? 185 : w.role === 'fighter' ? 29 : 48)
        go(!near || dx * h.face < 0 ? dx : 0, Math.abs(dy) > 7 ? dy : 0)
        if (!h.move || h.move.id.startsWith('slash')) {
          if (w.fury >= 100 && a.x >= w.cam && a.x <= w.cam + 480) tap('space')
          else if (Math.abs(dy) < 10 && h.face * dx >= 0) {
            const ready = (id: 'spin' | 'pierce' | 'lift' | 'wave') =>
              !w.cd[id] && w.mp >= technique(w.role, id).cost
            if (w.role === 'ranger') {
              if (dist < 76 && ready('pierce')) tap('h')
              else if (dist < 225 && ready('spin')) tap('o')
              else if (dist < 225 && ready('wave')) tap('i')
              else if (dist < 225 && ready('lift')) tap('u')
              else if (near) tap('j')
            } else if (w.role === 'fighter') {
              if (dist > 40 && dist < 132 && ready('pierce')) tap('h')
              else if (dist < 44 && (w.arts.focus === 3 || enemies.length > 1) && ready('spin')) tap('o')
              else if (dist < 45 && (w.arts.focus === 3 || !near) && ready('wave')) tap('i')
              else if (near && w.arts.focus === 3 && ready('lift')) tap('u')
              else if (near) tap('j')
            } else if (!w.cd.spin && near && w.mp >= moves.spin.cost) tap('o')
            else if (!w.cd.lift && near && w.mp >= moves.lift.cost) tap('u')
            else if (!w.cd.wave && Math.abs(dx) < 210 && w.mp >= moves.wave.cost) tap('i')
            else if (near) tap('j')
          }
        }
      }
      g.step()
      if (!g.active) throw new Defeat()
    }
    assert.ok(
      r.clear,
      'clear timeout chapter ' + g.chapter + ' ' + r.type + ' hp ' + w.actors.map((a) => a.kind + ':' + a.hp)
    )
    assert.equal(g.wave, r.type === 'fight' ? 2 : 1)
    if (r.type === 'boss') {
      assert.ok(bossSeen)
      assert.equal(g.ui, 'score')
    } else {
      assert.equal(w.enemies, 0)
      if (g.ui === 'marks') mark()
      assert.equal(g.ui, '')
    }
  }
  const visit = (parent = -1) => {
    const here = g.index,
      r = g.room
    if (!r.clear) combat()
    if (['treasure', 'shrine', 'shop'].includes(r.type)) {
      walk(r.width / 2, 204)
      g.interact()
      if (r.type === 'treasure') {
        assert.ok(r.used && r.loot.some((d) => d.item))
        const n = g.acquired.length
        g.interact(true)
        assert.equal(g.acquired.length, n + 1)
      } else if (r.type === 'shrine') {
        assert.equal(g.ui, 'marks')
        mark()
      } else {
        assert.equal(g.ui, 'shop')
        const potion = r.stock!.indexOf('potion')
        assert.ok(potion >= 0)
        if (g.cash >= shopPrices.potion) {
          const count = g.potions
          g.buy(potion)
          g.buy(potion)
          assert.equal(g.potions, count + 1)
        }
        g.open('')
      }
    }
    for (const to of r.links) {
      if (to < 0 || to === parent || g.rooms[to].type === 'boss') continue
      leave(to)
      visit(here)
      leave(here)
      assert.ok(r.clear)
      assert.equal(g.wave, 0)
    }
  }
  const chapter = () => {
    arrive()
    visit()
    const boss = g.rooms.findIndex((r) => r.type === 'boss')
    const path = [boss]
    for (let i = boss; i !== 0; ) {
      const at = g.rooms[i]
      i = at.links.find((j) => j >= 0 && g.rooms[j].depth === at.depth - 1)!
      path.unshift(i)
    }
    for (const i of path.slice(1)) leave(i)
    combat()
    assert.ok(g.rooms.every((r) => r.clear && r.seen))
    assert.equal(g.cards.length, 4)
    assert.deepEqual(g.cards.map((c) => c.type).sort(), ['fate', 'gear', 'gold', 'mark'])
    assert.equal(g.free, g.ranks.at(-1) === 5 ? 2 : 1)
    assert.equal(g.revealed, false)
    g.open('cards')
    if (!fixedRewardTest) {
      // The same free picks and at most one paid extra flip available to a player.
      for (let i = 0; i < 4 && g.mayFlip; i++) {
        g.flip(i)
        if (g.ui === 'marks') mark()
      }
      assert.equal(g.free, 0)
    } else {
      const index = (type: string) => g.cards.findIndex((c) => c.type === type)
      const oldGold = g.gold
      g.flip(index('gold'))
      g.flip(index('gold'))
      assert.equal(g.gold - oldGold, g.cards[index('gold')].prize)
      if (g.free) g.flip(index('gear'))
      assert.ok(g.mayFlip)
      const cost = g.flipCost,
        before = g.used
      assert.equal(cost, 100 * g.chapter)
      g.flip(index('mark'))
      if (g.ui === 'marks') mark()
      assert.ok(g.paid && !g.mayFlip)
      g.flip(index('fate'))
      assert.equal(g.used, before + cost)
    }
    if (autoEquip) outfit(g)
    g.proceed()
    assert.equal(g.ui, 'cards')
    assert.ok(g.revealed)
    g.proceed()
  }
  return chapter
}

export function simulate(seed: number, autoEquip = false, role: HeroClass = 'sword') {
  const w = new World(),
    g = new Game(w, fresh(role))
  assert.ok(g.start(0, seed))
  assert.equal(w.role, role)
  const runChapter = pilot(g, autoEquip)
  let bossStart = -1,
    taken = 0,
    bossDamage = 0
  g.onChange = () => {
    if (g.room.type === 'boss') bossStart = g.duration
  }
  w.events.impact = (hit) => {
    if (hit.target !== w.hero) return
    taken += hit.amount
    if (hit.source.boss) bossDamage += hit.amount
  }
  const chapters = []
  for (let i = 1; i <= 3; i++) {
    if (i > 1) g.next()
    assert.ok(!w.god && !w.free && !w.slow)
    const collected = g.gold,
      spent = g.used
    taken = bossDamage = 0
    bossStart = -1
    try {
      runChapter()
    } catch (e) {
      if (!(e instanceof Defeat)) throw e
    }
    const cleared = g.ranks.length === i
    chapters.push({
      seed,
      chapter: i,
      rank: cleared ? rating[g.ranks[i - 1]] : 'KO',
      seconds: g.chapterSeconds,
      bossSec: bossStart < 0 ? 0 : Math.round((g.duration - bossStart) / 60),
      combo: g.chapterBest,
      hits: g.chapterHits,
      counters: g.chapterCounters,
      damageTaken: taken,
      fromBoss: bossDamage,
      hp: Math.round(w.hero.hp),
      potions: g.potions,
      power: g.perks.attrs.power,
      marks: g.marks.length,
      coins: g.gold - collected,
      spent: g.used - spent,
    })
    if (!cleared) break
  }
  assert.equal(g.ui, 'summary')
  return {
    seed,
    chapters,
    win: g.result.win,
    seconds: Math.round(g.duration / 60),
    gold: g.result.gold,
    stones: g.result.stones,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2),
    gear = args.includes('--gear')
  const archer = args.includes('--ranger'),
    fighter = args.includes('--fighter')
  assert.ok(!(archer && fighter), 'Choose either --ranger or --fighter')
  const role: HeroClass = archer ? 'ranger' : fighter ? 'fighter' : 'sword'
  const seeds = args.filter((a) => !['--gear', '--ranger', '--fighter'].includes(a)).map(Number)
  if (!seeds.length) seeds.push(1, 2, 3, 4, 5, 6, 7, 8)
  assert.ok(
    seeds.every((n) => Number.isSafeInteger(n) && n >= 0),
    'Provide nonnegative integer seeds'
  )
  const results = seeds.map((seed) => simulate(seed, gear, role))
  console.log(
    heroes[role].title +
      ' · 普通难度 · ' +
      (gear ? '自动换上战力更高的装备' : '全程穿初始装备') +
      ' · 不启用无敌、无限技能或慢放'
  )
  console.table(results.flatMap((r) => r.chapters))
  console.table(results.map(({ chapters, ...summary }) => summary))
  console.log(
    '三章通关 ' +
      results.filter((r) => r.win).length +
      ' / ' +
      results.length +
      '。耗时按游戏帧计算，菜单停留时间不计。'
  )
}
