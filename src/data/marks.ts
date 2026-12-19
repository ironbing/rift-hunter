import type { School, Save } from './types'
// Costs are passive talent ranks. Sigils exist for one expedition only.
export const talents = [
  { key: 'health', name: '坚韧', desc: '生命上限 +6%', max: 5 },
  { key: 'flask', name: '行囊', desc: '初始药水 +1', max: 2 },
  { key: 'fund', name: '行商', desc: '局内可多花 60 金币', max: 3 },
  { key: 'blood', name: '汲取', desc: '吸血 +1%', max: 3 },
  { key: 'soul', name: '唤灵', desc: '召唤伤害 +12%', max: 4 },
  { key: 'crit', name: '锐眼', desc: '暴击率 +2%', max: 5 },
  { key: 'element', name: '共鸣', desc: '元素伤害 +12%', max: 4 },
]
export const points = (s: Save) =>
  Math.floor(s.xp / 150) +
  Math.floor(s.collection.length / 4) -
  Object.values(s.talents).reduce((a, b) => a + b, 0)
export type Mark = { key: string; school: School; name: string; desc: string; other?: School; core?: boolean }
const define = (
  school: School,
  key: string,
  name: string,
  desc: string,
  other?: School,
  core = false
): Mark => ({ school, key, name, desc, other, core })
export const marks: Mark[] = [
  define('blood', 'feed', '血腥上挑', '上挑命中时回复 2% 最大生命。'),
  define('blood', 'mist', '血雾旋风', '旋风斩化为血雾，汲取造成伤害的 12%。'),
  define('blood', 'survive', '不死执念', '每章一次，致命伤害保留 1 点生命，随后无敌 2 秒。'),
  define('blood', 'rage', '狂血', '每损失 10% 生命，攻击速度提高 4%。'),
  define('soul', 'imp', '小恶魔契约', '每 12 秒召唤一只喷火的小恶魔。'),
  define('soul', 'swords', '刃灵', '施放技能时召唤两把环绕飞刃，持续 8 秒。'),
  define('soul', 'sacrifice', '献祭', '战斗中按 F 引爆所有召唤物。'),
  define('soul', 'legion', '军团', '召唤物攻击速度提高 30%。'),
  define('crit', 'charge', '蓄力斩', '在地面按住 J 蓄力 0.8 秒，松开或满蓄时重斩。满蓄必暴并击飞。'),
  define('crit', 'rhythm', '致命节奏', '每第 5 次命中必定暴击。'),
  define('crit', 'insight', '弱点洞察', '对霸体敌人的暴击率提高 30%。'),
  define('crit', 'echo', '余震', '暴击会在目标附近产生小型冲击波。'),
  define('element', 'flame', '烈焰刀', '普通攻击附着火焰，造成持续灼烧。'),
  define('element', 'frost', '冰霜裂地', '裂地斩化为冰刺，附着寒冰。'),
  define('element', 'trail', '雷霆冲刺', '冲刺斩留下持续 2 秒的带电轨迹。'),
  define('element', 'overload', '元素过载', '元素附着几率提高 20%。'),
  define('blood', 'servant', '血仆', '召唤物伤害的 10% 转为治疗。', 'soul'),
  define('blood', 'violence', '暴血', '暴击时吸血效果翻倍。', 'crit'),
  define('soul', 'elf', '元素精灵', '小恶魔轮流喷吐火、冰、雷。', 'element'),
  define('crit', 'shatter', '碎晶暴击', '攻击冻结中的敌人必定暴击。', 'element'),
  define('blood', 'pact', '血之契约', '禁用药水。技能消耗 5% 生命，伤害 +40%，吸血翻倍。', undefined, true),
  define('soul', 'horde', '万魔之主', '召唤上限 +3，召唤物继承传说加成，自身伤害 −30%。', undefined, true),
  define('crit', 'single', '一击必杀', '攻速 −40%，伤害变为 2.5 倍。暴击附加强烈冲击。', undefined, true),
  define('element', 'harmony', '元素调和', '元素反应伤害翻倍，并立即刷新剩余冷却最短的技能。', undefined, true),
]
export const getMark = (id: string) => marks.find((m) => m.key === id)!
export function drawMarks(sets: Record<School, number>, owned: string[], rng: () => number) {
  const core = owned.some((k) => getMark(k)?.core)
  const pool = marks.filter(
    (m) =>
      !owned.includes(m.key) &&
      (!m.core || (!core && sets[m.school] >= 4)) &&
      (!m.other || (sets[m.school] >= 2 && sets[m.other] >= 2))
  )
  const chosen: Mark[] = []
  while (pool.length && chosen.length < 3) {
    const weights: number[] = pool.map((m) => (m.core ? 6 : sets[m.school] >= 2 ? 2 : 1))
    let roll = rng() * weights.reduce((a, b) => a + b)
    const index = weights.findIndex((n) => (roll -= n) < 0)
    chosen.push(...pool.splice(index, 1))
  }
  return chosen
}
