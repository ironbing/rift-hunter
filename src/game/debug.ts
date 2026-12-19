import { markFor } from '../data/heroes'
import type { Game } from './expedition'
import { marks } from '../data/marks'
import { moves } from '../data/moves'
import { roll, schoolKeys, slotKeys, setNames } from '../data/gear'
import { insert } from './storage'
export const debugEnabled = import.meta.env.DEV || new URLSearchParams(location.search).get('debug') === '1'
let cycle = 0
export function debugKey(g: Game, key: string) {
  const w = g.w,
    run = g.mode === 'run'
  const grant = (item: ReturnType<typeof roll>) => {
    if (run) g.receive(item)
    else insert(g.home, item)
  }
  switch (key) {
    case 'F1':
    case 'F2':
      w.control(key)
      return
    case 'F3':
      grant(run ? g.item('purple') : roll(g.home, 5, 'purple', Math.random))
      w.tell('已发放传说装备')
      break
    case 'F4':
      g.toBoss()
      return
    case 'F5':
      w.tell('SEED ' + g.seed)
      return
    case 'F6':
      if (run) {
        g.choices = marks.filter((m) => !g.marks.includes(m.key)).map((m) => markFor(m.key, g.w.role))
        if (g.choices.length) {
          g.markBack = ''
          g.open('marks')
        }
      }
      return
    case 'F7':
      if (run) g.gold += 500
      else g.home.gold += 5000
      w.tell('金币已发放')
      break
    case 'F8':
      if (run)
        for (const a of [...w.actors]) {
          if (a === w.hero || a.dead || a.prop) continue
          a.invuln = 0
          w.strike(w.hero, a, { ...moves.slash1, damage: 999999 }, 1)
        }
      return
    case 'F9': {
      const school = schoolKeys[cycle++ % 4]
      for (const slot of slotKeys) grant(roll(g.data, 5, 'green', g.rng, 1, 0, school, slot))
      w.tell('获得套装　' + setNames[school])
      break
    }
    case 'F10':
      if (!run) g.open('settings')
      return
    case 'F11':
      if (run) g.stones += 50
      else g.home.stones += 50
      w.tell('强化石已发放')
      break
    case 'F12':
      if (!run) {
        for (let i = 0; i < 280; i++) grant(roll(g.home, 5, 'normal', Math.random))
        w.tell('已发放 280 件装备')
      }
      break
  }
  if (!run) {
    g.onSave()
    g.onChange()
  }
}
