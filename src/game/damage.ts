import { feel } from '../data/feel'
import type { Move, Id } from '../data/moves'
import type { Actor } from './world'

export type Hit = {
  source: Actor
  target: Actor
  move: Move
  critical: boolean
  counter: boolean
  grounded: boolean
  amount: number
}
export class Rules {
  campaign?: (hit: Hit, random: number) => void
  // Hooks see a per-cast copy. They never mutate the shared frame table.
  engravings: Partial<Record<Id, (m: Move) => void>> = {}
  beforeDamage: ((hit: Hit) => void)[] = []
  afterDamage: ((hit: Hit) => void)[] = []
  cast(move: Move) {
    const apply = this.engravings[move.id]
    if (!apply) return move
    const m = structuredClone(move)
    apply(m)
    return m
  }
  resolve(source: Actor, target: Actor, move: Move, counter: boolean, grounded: boolean, random: number): Hit {
    const d = feel.damage
    const critical = source.kind === 'hero' && random < source.stats.crit
    const hit = {
      source,
      target,
      move,
      counter,
      grounded,
      critical,
      amount:
        move.damage *
        source.stats.power *
        (critical ? d.critFactor : 1) *
        (counter ? d.counter : 1) *
        (grounded ? feel.reaction.groundDamage : 1) *
        (1 - target.stats.defense),
    }
    this.campaign?.(hit, random)
    this.beforeDamage.forEach((fn) => fn(hit))
    hit.amount = Math.max(0, Math.round(hit.amount))
    target.hp = Math.max(0, target.hp - hit.amount)
    this.afterDamage.forEach((fn) => fn(hit))
    return hit
  }
}
