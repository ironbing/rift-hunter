import type { HeroClass, Save } from '../data/types'
import { heroes, roles, technique } from '../data/heroes'
import { bindings } from '../data/moves'
import { drawActor } from '../art/actors'
import { drawSkill } from '../art/icons'
import { type Ctx, rect, line, diamond } from '../art/ink'
import { outfit } from '../game/storage'
import { stats } from '../data/gear'
import { icon } from './gearIcon'
import './roster.css'
import { touchLabels } from './controlLabels'
function heroHint(role: HeroClass, touch: boolean) {
  return touch && role === 'fighter' ? '普攻命中三招蓄满「势」，下一次普通技能增伤 35%。' : heroes[role].hint
}

export function roster(h: Save, training: boolean, touch = false) {
  return [
    '选择角色',
    training ? '切换后重置训练场' : '装备与方案各自保留　·　仓库和资源共享',
    `<div class="team">${roles
      .map((role, i) => {
        const hero = heroes[role],
          set = outfit(h, role),
          weapon = set.equipped.weapon
        return `<button data-go="hero-${i}" style="--accent:${hero.tone}" class="pickHero">
     <canvas width="116" height="84" data-cast="${role}"></canvas>
     <span class="numKey">${i + 1}</span>
     <strong>${hero.title}</strong><small>${hero.tag}</small>
     <span class="weapon">${weapon ? icon(weapon) + weapon.name + (weapon.enhanceLevel ? ' +' + weapon.enhanceLevel : '') : '空置'}<span>战力 ${stats(set).power}</span></span>
     <span class="talent">${heroHint(role, touch)}</span>
     <span class="ability">${['u', 'i', 'o', 'h'].map((k) => `<span><canvas width="18" height="18" data-skill="${k}"></canvas>${technique(role, bindings[k as keyof typeof bindings]).name}</span>`).join('')}</span>
   </button>`
      })
      .join('')}</div>`,
    `<span>点击角色或按数字键 1 – 3 选择　·　C 重新选人</span><span>当前　${heroes[h.role].title}</span>`,
  ]
}
const background = new Map<HeroClass, HTMLCanvasElement>()
function backdrop(role: HeroClass) {
  const cached = background.get(role)
  if (cached) return cached
  const tile = document.createElement('canvas')
  tile.width = 116
  tile.height = 84
  const c = tile.getContext('2d')!,
    i = roles.indexOf(role)
  const colors = [
    ['#201945', '#503c79', '#8666ac', '#69c9df', '#c0ffff', '#343768', '#191f47', '#24355a'],
    ['#622043', '#b4394c', '#ec6461', '#ffa86c', '#ffdf8f', '#ab3e53', '#602440', '#431d3b'],
    ['#362039', '#77304c', '#bb4653', '#f67664', '#ffc88d', '#8f3746', '#57233e', '#321d32'],
  ][i]
  for (let k = 0; k < 4; k++) rect(c, 0, 18 * k, 116, 18, colors[k])
  for (let k = 0; k < 63; k++)
    rect(c, (k * 71) % 116, 17 + 18 * (k % 3) - (k % 5), (k % 17) + 3, (k % 3) + 1, colors[(k % 3) + 1])
  const cx = [83, 81, 37][i],
    cy = 31,
    r = [15, 21, 19][i]
  for (let y = -r; y <= r; y++) {
    const d = Math.round(Math.sqrt(r * r - y * y))
    rect(c, cx - d, cy + y, d * 2 + 1, 1, colors[4])
  }
  if (!i)
    for (let y = -11; y <= 11; y++)
      rect(
        c,
        77 - Math.round(Math.sqrt(121 - y * y)),
        27 + y,
        Math.round(Math.sqrt(121 - y * y)) * 2,
        1,
        colors[1]
      )
  for (let j = 0; j < 18; j++) {
    rect(c, (j * 41) % 112, 11 + ((j * 11) % 36), 8 + (j % 12), 1, colors[4] + '88')
    rect(c, (j * 17) % 116, (j * 15) % 30, 1, 1, colors[4])
  }
  for (let k = 0; k < 2; k++)
    for (let x = 0; x < 116; x++) {
      const y = 39 + k * 12 + Math.round(7 * Math.sin(x * 0.13 + k * 3) + Math.sin(x * 0.24) * 3 + (x % 3))
      rect(c, x, y, 1, 80 - y, colors[5 + k])
    }
  const ink = colors[7]
  if (i === 0) {
    for (let j = 0; j < 5; j++) {
      const x = j * 25 - 1,
        y = 36 - (j % 3) * 7
      rect(c, x, y, 9, 36, ink)
      for (let k = 0; k < 9; k++) rect(c, x + k / 2, y - k, 9 - k, 1, ink)
      rect(c, x + 3, y + 4, 2, 5, colors[3])
    }
  } else if (i === 1) {
    for (const x of [7, 33, 92, 108]) rect(c, x, x < 50 ? 27 : 48, x < 50 ? 4 : 2, 44, ink)
    for (const side of [0, 1]) {
      const x = side ? 85 : 0,
        y = side ? 43 : 23
      rect(c, x, y, side ? 31 : 44, 4, ink)
      rect(c, x + 3, y + 9, 34, 2, ink)
      line(c, x - 2, y - 3, x + 6, y, ink, 2)
      line(c, x + 36, y, x + 44, y - 3, ink, 2)
    }
  } else {
    for (let x = 0; x < 116; x += 10) rect(c, x, 54, 3, 19, ink)
    rect(c, 0, 55, 116, 2, colors[2])
    rect(c, 0, 57, 116, 4, ink)
    for (const x of [7, 99]) {
      rect(c, x, 9, 5, 65, ink)
      rect(c, x - 7, 8, 19, 4, ink)
      rect(c, x - 2, 21, 9, 12, '#fe7154')
      rect(c, x + 1, 22, 3, 10, '#fff3b0')
      rect(c, x - 2, 20, 9, 2, ink)
      rect(c, x - 2, 32, 9, 2, ink)
    }
  }
  rect(c, 0, 69, 116, 15, ink)
  for (let k = 0; k < 23; k++)
    rect(c, (k * 31) % 116, 69 + ((k * 5) % 14), (k % 12) + 3, (k % 2) + 1, colors[5] + '88')
  for (let k = -3; k <= 3; k++) rect(c, 36 + Math.abs(k * 3), 75 + k, 45 - Math.abs(k * 6), 1, '#120c24cc')
  background.set(role, tile)
  return tile
}
export function animateRoster(root: HTMLElement, t: number) {
  const n = Math.floor(t / 125)
  if (root.dataset.roster === String(n)) return
  root.dataset.roster = String(n)
  for (const canvas of root.querySelectorAll<HTMLCanvasElement>('canvas[data-cast]')) {
    const c = canvas.getContext('2d')!,
      role = canvas.dataset.cast as HeroClass
    const card = canvas.parentElement!
    c.drawImage(backdrop(role), 0, 0)
    for (let j = 0; j < 15; j++) {
      const x = ((23 * j + n) % 123) - 3,
        y = (17 * j + (n >> 1)) % 81
      rect(c, x, y, role === 'sword' ? 1 : 2, 1, role === 'ranger' ? '#ffc0be' : '#ffe5a2')
    }
    c.save()
    c.translate(role === 'sword' ? 55 : 58, 75)
    const hover = card.matches(':hover,:focus-visible')
    drawActor(c, 'hero', hover ? 'slash1' : 'idle', n % 4, 1, false, false, role)
    c.restore()
    if (!canvas.dataset.ready) {
      card
        .querySelectorAll<HTMLCanvasElement>('[data-skill]')
        .forEach((el, i) => drawSkill(el.getContext('2d')!, i, role))
      canvas.dataset.ready = '1'
    }
  }
}

export function guide(role: HeroClass, touch = false) {
  const page = document.querySelector<HTMLElement>('#help')!,
    profile = heroes[role]
  const c = page.querySelectorAll<HTMLElement>('.columns>div')
  const p = (key: string, s: string) => `<p><kbd>${key}</kbd> ${s}</p>`
  const basics =
    role === 'ranger'
      ? ['四箭连射，第四箭贯穿', '挑空箭', '空中连射', '俯射', '疾行箭']
      : role === 'fighter'
        ? ['两拳两踢，第三击挑空', '上勾拳', '膝击接飞踢', '下劈踢', '飞身正踢']
        : ['四段连斩，可按住', '上挑', '空中连斩', '下劈', '冲斩']
  page.querySelector('h2')!.textContent = profile.title + ' · 出招表'
  c[0].innerHTML =
    '<h3>基础动作</h3>' +
    p('WASD', '移动，上下换线') +
    p('← ← / → →', '跑步接 J ' + basics[4]) +
    p('J', basics[0]) +
    p('↑ J', basics[1] + '　接 K 追击') +
    p('K', '跳跃，倒地受身') +
    p('J J', basics[2] + '　↓ J ' + basics[3]) +
    p('L', '后跳闪避，取消后摇')
  c[1].innerHTML =
    '<h3>技能与觉醒</h3>' +
    (['u', 'i', 'o', 'h', 'space'] as const)
      .map((key, i) =>
        p(
          key === 'space' ? '空格' : key.toUpperCase(),
          technique(role, bindings[key]).name + '　' + profile.tips[i]
        )
      )
      .join('') +
    p('↓ → J', '发动 H　→ ↓ ↘ J 发动 U') +
    '<p class="dim">搓招冷却缩短 20%，向左时镜像输入。</p>'
  page.querySelector('.route')!.innerHTML = '<strong>推荐连招</strong>' + profile.chain
  page.querySelector('section.route + small')!.textContent = profile.hint + '　营地或训练场按 C 换人。'
  const name = role === 'ranger' ? '连射' : role === 'fighter' ? '拳腿' : '连斩'
  const mobileTips = page.querySelector<HTMLElement>('.mobileHints')
  if (mobileTips) mobileTips.remove()
  if (touch) {
    const [u, i, o, h, j] = touchLabels[role]
    const buttons: Record<string, string> = { U: u, I: i, O: o, H: h, J: j, K: '跳跃' }
    const translate = (text: string) => text.replace(/[UIOHJK]/g, (key) => buttons[key])
    c[0].innerHTML =
      '<h3>移动与攻击</h3>' +
      p('摇杆', '移动，上下换线') +
      p('连推两次', '横向跑步接' + basics[4]) +
      p(j, '按住连击') +
      p('↑ + ' + j, basics[1]) +
      p('跳跃', '倒地时可受身') +
      p('空中' + j, basics[2]) +
      p('↓ + ' + j, basics[3]) +
      p('闪避', '后跳，取消后摇')
    c[1].innerHTML =
      '<h3>技能与觉醒</h3>' +
      [u, i, o, h, '觉醒'].map((name, k) => p(name, translate(profile.tips[k]))).join('') +
      '<p class="dim">技能上的数字是剩余冷却秒数。怒气满时，觉醒键会亮起。</p>'
    const training = c[3].hidden
    c[2].hidden = c[3].hidden = true
    const tips = document.createElement('div')
    tips.className = 'mobileHints'
    tips.innerHTML = training
      ? '<h3>训练设置</h3>' +
        p('角色', '更换角色') +
        p('战士等', '召唤不同敌人') +
        p('清场', '清除训练敌人') +
        p('复位', '重置训练场') +
        p('调节', '开启无敌、满怒等') +
        p('回营', '返回营地')
      : '<h3>探索与回营</h3>' +
        p('互动', '使用设施或进门') +
        p('穿戴', '换上附近的装备') +
        p('拾取', '收入背包') +
        p('药水', '恢复生命') +
        p('地图', '清场后选择邻室') +
        p('暂停', '继续战斗或回营')
    c[0].parentElement!.append(tips)
    page.querySelector('.route')!.innerHTML = '<strong>推荐连招</strong>' + translate(profile.chain)
    page.querySelector('section.route + small')!.textContent =
      heroHint(role, true) + '　点「角色」可在营地或训练场换人。'
  }
  const practice = document.querySelector<HTMLElement>('#practiceBar .keys span:nth-child(2)')!
  practice.innerHTML = '<kbd>J</kbd> ' + name
}
