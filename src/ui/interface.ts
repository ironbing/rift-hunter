import { assistOptions, bindAssists, exitHint } from './assists'
import { animateRoster, roster, guide } from './roster'
import { heroes, roles } from '../data/heroes'
import type { Game, Screen } from '../game/expedition'
import { chapters, tiers, roomNames, rating, campSites, shopPrices } from '../data/roomTemplates'
import {
  legend,
  schoolColors,
  schoolKeys,
  schools,
  slotLabel,
  slotKeys,
  stats,
  describe,
  compare,
  colors,
  setNames,
} from '../data/gear'
import { points, talents } from '../data/marks'
import { drawActor } from '../art/actors'
import { arrows } from '../game/map'
import { Workshop, icon } from './workshop'
import './interface.css'

const el = (id: string) => document.getElementById(id)!
const hot = (key: string, hint: string) => `<span><kbd>${key}</kbd> ${hint}</span>`
const btn = (go: string, label: string, cls = '', disabled = false) =>
  `<button type="button" data-go="${go}" class="${cls}" ${disabled ? 'disabled' : ''}>${label}</button>`
const fmt = (n: number) => String(n).padStart(2, '0')
const clock = (secs: number) => fmt(Math.floor(secs / 60)) + ':' + fmt(Math.floor(secs % 60))
const coin = '<i class="pixelCoin"></i>',
  gem = '<i class="pixelGem"></i>'
const metric = (key: string, value: string | number) => `<div><small>${key}</small><b>${value}</b></div>`
const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const required = ['score', 'cards', 'marks', 'interlude', 'summary']
const workshop = ['warehouse', 'forge', 'salvage', 'overflow', 'bag', 'settings'] as const
const mapColors = {
  fight: '#f5db9d',
  boss: '#ff6a76',
  elite: '#dca0ff',
  shrine: '#bcabfa',
  shop: '#ffb469',
  treasure: '#ffd16b',
  start: '#9cdfff',
}
function network(g: Game, mini = false) {
  const xx = g.rooms.map((r) => r.x),
    yy = g.rooms.map((r) => r.y)
  const dims = (v: number[]) => Math.max(...v) - Math.min(...v) + 1
  const cols = dims(xx),
    rows = dims(yy)
  const x = (i: number) => xx[i] - Math.min(...xx),
    y = (i: number) => yy[i] - Math.min(...yy)
  let links = '',
    cells = ''
  g.rooms.forEach((r, i) => {
    for (const j of r.links)
      if (j > i)
        links += `<line x1="${x(i) + 0.5}" y1="${y(i) + 0.5}" x2="${x(j) + 0.5}" y2="${y(j) + 0.5}" stroke="${r.seen && g.rooms[j].seen ? '#5dbbb6' : '#796680'}" stroke-width=".09"/>`
    const d = g.room.links.indexOf(i),
      here = g.index === i,
      done = r.clear && r.seen
    const color = here ? '#73fff3' : done ? '#9391ab' : mapColors[r.type]
    const style = `left:${((x(i) + 0.5) * 100) / cols}%;top:${((y(i) + 0.5) * 100) / rows}%;--tone:${color}`
    if (mini) cells += `<i style="${style}" class="${here ? 'here' : ''}"></i>`
    else
      cells += `<button style="${style}" class="${here ? 'here' : ''}" data-go="travel-${d}" ${d < 0 || !g.room.clear ? 'disabled' : ''}>${here ? '当前' : roomNames[r.type] + (done ? ' ✓' : '')}</button>`
  })
  return `<div class="paths ${mini ? 'tiny' : ''}" style="width:${cols * (mini ? 1.28 : 5.5)}em;height:${rows * (mini ? 1.22 : 3.58)}em"><svg viewBox="0 0 ${cols} ${rows}" preserveAspectRatio="none">${links}</svg>${cells}</div>`
}

export class Interface {
  root = el('panels')
  hud = el('gameHud')
  selected = 0
  private stamp = ''
  private line = ''
  private loot = ''
  constructor(public g: Game) {
    bindAssists(g)
    document.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('[data-go]')
      if (!b || b.disabled || !el('veil').hidden || (g.ui && !this.root.contains(b))) return
      b.blur()
      this.dispatch(b.dataset.go!)
    })
  }
  scene() {
    const g = this.g,
      training = g.mode === 'training',
      run = g.mode === 'run'
    document.querySelector<HTMLElement>('.brand span')!.textContent = training
      ? '训练场'
      : run
        ? g.area.name
        : '暮光营地'
    el('practiceBar').hidden = !training
    el('journeyBar').hidden = training
    el('switches').hidden = !training
    el('back').hidden = g.mode === 'camp'
    el('expeditionGuide').hidden = training
    ;(el('expeditionGuide').previousElementSibling as HTMLElement).hidden = !training
    const reset = document.querySelector<HTMLButtonElement>('nav [data-act=reset]')!
    reset.title = training ? '重置训练场 (R)' : run ? '撤离并结算' : '存档管理'
    const svg = training
      ? '<path d="M4 11a8 8 0 1 1 2 6M4 5v6h6"/>'
      : run
        ? '<path d="M13 4H4v16h9M9 12h12m-4-4 4 4-4 4"/>'
        : '<path d="M3 3h14l4 4v14H3zM7 3v6h9V3M8 21v-8h8v8"/>'
    reset.innerHTML =
      `<svg viewBox="0 0 24 24">${svg}</svg>` + (training ? '重置<kbd>R</kbd>' : run ? '撤离' : '存档')
    guide(g.w.role, g.touch)
    this.hud.replaceChildren()
    const role = g.w.role,
      atk = role === 'ranger' ? '连射' : role === 'fighter' ? '拳腿' : '连斩'
    const swap = btn('heroes', '<span>' + heroes[role].title + '</span><b>换人</b><kbd>C</kbd>', 'swapHero')
    this.line = this.stamp = this.loot = ''
    if (training) {
      this.hud.innerHTML = swap
      return
    }
    const bar = el('journeyBar')
    if (run) {
      bar.innerHTML = `<div class="keys">${hot('WASD', '移动')}${hot('J', atk)}${hot('K', '跳跃')}${hot('L', '闪避')}${hot('F', '互动')}${hot('G', '拾取')}</div>
     <div class="summon">${btn('potion', hot('R', '药水'))}${btn('bag', hot('Tab', '背包'))}${btn('map', hot('Q', '地图'))}</div>`
      this.hud.innerHTML = `<div id="mini"></div><div id="trail"></div><div id="comparison"></div><button type="button" id="battleExit" data-go="hold" hidden><span></span><strong></strong></button>`
    } else {
      bar.innerHTML = `<div class="keys">${hot('WASD', '移动')}${hot('J', '试招')}${hot('F', '互动')}${btn('warehouse', hot('Tab', '仓库'))}</div>
     <div class="summon">${btn('talents', '天赋')}${btn('atlas', '图鉴')}${btn('training', '训练场')}${btn('portal', '出发　›', 'primary')}</div>`
      this.hud.innerHTML =
        swap +
        '<div id="stock"></div>' +
        campSites
          .map(
            (s) =>
              `<button data-go="${s.id}" class="plaque" style="left:${(s.x * 100) / 480}%"><kbd>F</kbd>${s.name}</button>`
          )
          .join('')
    }
    this.tick()
  }
  tick() {
    const g = this.g
    if (g.mode === 'training' || g.ui) return
    if (g.mode === 'camp') {
      const site = g.site?.id ?? '-',
        s = g.home
      if (this.stamp !== site) {
        this.stamp = site
        this.hud
          .querySelectorAll<HTMLButtonElement>('.plaque')
          .forEach((b) => b.classList.toggle('closeBy', b.dataset.go === site))
        el('stock').innerHTML =
          `<span>战力 <strong>${g.perks.attrs.power}</strong></span><span title="金币">${coin}${s.gold}</span><span title="强化石">${gem}${s.stones}</span>` +
          (!g.saved ? '<small>保存失败，请导出存档</small>' : '')
        el('journeyBar').querySelector('[data-go=talents]')!.textContent =
          '天赋' + (points(s) > 0 ? ' +' + points(s) : '')
      }
      return
    }
    exitHint(g, el('battleExit') as HTMLButtonElement)
    const stamp = String(g.room.clear)
    if (stamp !== this.stamp) {
      this.stamp = stamp
      el('mini').innerHTML = btn(
        'map',
        network(g, true) +
          `<span>${g.touch ? '' : 'Q　'}${roomNames[g.room.type]} · ${g.rooms.filter((r) => r.seen).length}/${g.rooms.length}</span>`,
        'miniMap'
      )
    }
    const status = `<span>${coin}${g.cash}</span><span>${gem}${g.home.stones + g.stones}</span><span>${clock(g.duration / 60)}</span>`
    if (status !== this.line) {
      this.line = status
      el('trail').innerHTML = status
    }
    const item = g.nearest?.item
    if (this.loot !== (item?.id ?? '')) {
      this.loot = item?.id ?? ''
      if (!item) {
        el('comparison').innerHTML = ''
        return
      }
      const diff = stats({ equipped: { ...g.data.equipped, [item.slot]: item } }).power - g.perks.attrs.power
      const prev = g.data.equipped[item.slot]
      el('comparison').innerHTML =
        `<div>${icon(item)}<strong style="color:${item.quality === 2 ? '#df9cff' : colors[item.quality]}">${esc(item.name)} · Lv.${item.level}</strong>
     <b style="color:${diff < 0 ? '#ff9e9e' : '#86f9ce'}">战力 ${diff >= 0 ? '+' : ''}${diff}</b></div>
     <small>${describe(item)}</small><small style="color:#ffe0a2">${compare(g.data, item)}</small><small>当前${slotLabel(item.slot, g.w.role)}　${prev ? esc(prev.name) + ' +' + prev.enhanceLevel : '未穿戴'}</small><div>${hot('F', '穿戴')}${hot('G', '收进背包')}</div>`
    }
  }
  open() {
    const g = this.g,
      s = g.ui
    this.stamp = this.loot = ''
    if (g.mode === 'run' && el('comparison')) el('comparison').innerHTML = ''
    this.root.hidden = !s
    this.root.replaceChildren()
    if (!s) {
      this.tick()
      return
    }
    if (workshop.some((x) => x === s)) {
      new Workshop(this.root, g.data, s as (typeof workshop)[number], {
        gold: g.cash,
        stones: g.mode === 'run' ? g.home.stones + g.stones : g.home.stones,
        changed: () => {
          g.refresh()
          if (g.mode === 'camp') g.onSave()
        },
        close: () => {
          const back = this.preparing
          this.preparing = false
          if (g.mode === 'camp' && g.home.role !== g.w.role) g.camp()
          else g.open(back ? 'interlude' : '')
        },
        sound: (id) => g.w.events.sound(id),
        marks: g.marks,
      })
      return
    }
    const plan = this.panel()
    this.root.innerHTML = `<div class="curtain"><section class="pop ${s}" role="dialog" aria-label="${plan[0]}">
    <div class="popTitle"><h2>${plan[0]}</h2><span>${plan[1]}</span>${required.includes(s) ? '' : btn('close', '×', 'quit')}</div>
    ${plan[2]}${plan[3] ? '<div class="endrow">' + plan[3] + '</div>' : ''}
   </section></div>`
    if (s === 'heroes') {
      delete this.root.dataset.roster
      animateRoster(this.root, performance.now())
    }
    this.root.querySelectorAll<HTMLCanvasElement>('canvas[data-portrait]').forEach((c) => {
      const i = Number(c.dataset.portrait),
        ctx = c.getContext('2d')!
      ctx.translate(53, 92)
      drawActor(ctx, chapters[i].boss, 'idle', 0, -1, false, false)
    })
  }
  private panel(): string[] {
    const g = this.g,
      h = g.home
    if (g.ui === 'heroes') return roster(h, g.mode === 'training', g.touch)
    const power = g.perks.attrs.power
    const ranks = g.ranks.map((x) => rating[x]).join('  /  ')
    const portrait = (i: number) => `<canvas width="106" height="99" data-portrait="${i}"></canvas>`
    const confirm = (go: string, s: string, disabled = false) => btn(go, s + '　›', 'primary', disabled)
    const money = `<span>${coin} ${g.cash}　${gem} ${g.home.stones + g.stones}</span>`
    const metrics = `<div class="metrics">${metric('用时', clock(g.chapterSeconds))}${metric('最高连击', g.chapterBest)}${metric('受击', g.chapterHits)}${metric('反击', g.chapterCounters)}</div>`
    switch (g.ui) {
      case 'portal': {
        this.selected = Math.min(h.unlocked, this.selected)
        const tier = tiers[this.selected]
        return [
          '选择难度',
          heroes[g.w.role].title + '　·　战力　' + power,
          `<div class="road">${chapters.map((c, i) => `<div style="--tone:${c.color}">${portrait(i)}<div><small>第${'一二三'[i]}章</small><strong>${c.name}</strong><span>${c.title}</span></div></div>`).join('')}</div>
     <div class="tiles">${tiers.map((t, i) => btn('tier-' + i, `<strong>${t.name}</strong><small>${i > h.unlocked ? '通关' + tiers[i - 1].name + '解锁' : '建议战力 ' + t.power}</small>`, this.selected === i ? 'selected' : '', i > h.unlocked)).join('')}</div>
     <div class="info">掉落等级　${this.selected * 10 + 1} – ${this.selected * 10 + 10}　　 金币 × ${tier.gold}　　 传说概率 × ${tier.purple}</div><div class="assists">${assistOptions(g)}</div>`,
          `<span>${power < tier.power ? '战力偏低，仍可挑战。' : '回营自动保存。撤离保留装备，新增资源减半。'}</span>` +
            confirm('start', g.touch ? '开始远征' : '开始远征  Enter'),
        ]
      }
      case 'map':
        return [
          g.area.name + ' · 地图',
          g.tier.name + '　  种子 ' + g.seed,
          `<div class="mapLayout">${network(g)}<aside><strong>${g.room.clear ? '选择相邻房间' : '消灭全部敌人'}</strong>
      ${g.room.links.map((n, d) => (n < 0 ? '' : btn('travel-' + d, arrows[d] + '　' + roomNames[g.rooms[n].type] + (g.rooms[n].seen ? '　✓' : ''), '', !g.room.clear))).join('')}
      <small>${g.touch ? '点击相邻房间前往。' : '方向键快速前往相邻房间。'}<br>红色为首领房。离开时自动收取掉落物。</small></aside></div>`,
          `<span>已探索　${g.rooms.filter((r) => r.seen).length} / ${g.rooms.length}　　 击败　${g.kills}</span>` +
            btn('close', g.touch ? '返回' : '返回  Q'),
        ]
      case 'marks':
        return [
          '选择刻印',
          '本局生效　·　已获得 ' + g.marks.length,
          `<div class="relics">${g.choices
            .map((m, i) =>
              btn(
                'choose-' + i,
                `<div style="--tone:${schoolColors[m.school]}"><small>${schools[m.school]}${m.other ? ' × ' + schools[m.other] : m.core ? ' · 核心' : '刻印'}</small>
     <i class="rune">${{ blood: '♦', crit: '✦', soul: '◈', element: '✧' }[m.school]}</i><strong>${m.name}</strong><p>${m.desc}</p><kbd>${i + 1}</kbd></div>`
              )
            )
            .join('')}</div>`,
        ]
      case 'shop': {
        const stock = {
          green: ['稀有装备', '随机部位'],
          purple: ['传说装备', '随机部位'],
          potion: ['生命药水', '回复 40% 生命'],
          mark: ['刻印', '三选一'],
        }
        return [
          '流浪商人',
          money,
          `<div class="tiles market">${g.room
            .stock!.map((id, i) => {
              const key = id as keyof typeof stock
              return key
                ? btn(
                    'buy-' + i,
                    `<small>${i + 1}</small><strong>${stock[key][0]}</strong><small>${stock[key][1]}</small><b>${coin} ${shopPrices[key]}</b>`,
                    '',
                    g.cash < shopPrices[key]
                  )
                : btn('', '已售出', '', true)
            })
            .join('')}</div>`,
          btn('reroll', '刷新商品 ' + coin + g.shopCost, '', g.cash < g.shopCost) +
            confirm('close', '离开商店'),
        ]
      }

      case 'score':
        return [
          g.area.name + ' · 章节完成',
          g.tier.name,
          `<div class="scoreline">${portrait(g.chapter - 1)}<div><small>击败首领</small><h2>${g.area.title}</h2></div><strong>${rating[g.ranks.at(-1)!]}</strong></div>${metrics}`,
          '本章可免费翻牌 ' + g.free + ' 次' + confirm('cards', '领取奖励'),
        ]
      case 'cards':
        return [
          '命运翻牌',
          money,
          `<div class="tiles reward ${g.cards.every((c) => !c.open) ? 'deal' : ''}">${g.cards
            .map((card, i) => {
              const show = card.open || g.revealed
              return btn(
                'flip-' + i,
                show
                  ? `<small>${card.open ? '已获得' : '未选择'}</small>${card.item ? icon(card.item) : '<i class="sigil">' + { gear: '✧', gold: '◎', mark: '✦', fate: '◇' }[card.type] + '</i>'}<strong>${card.title}</strong><small>${card.detail}</small>`
                  : `<i class="rune">✧</i><kbd>${i + 1}</kbd>`,
                card.open ? 'obtained' : g.revealed ? 'passed' : 'back',
                card.open || !g.mayFlip
              )
            })
            .join('')}</div>`,
          (g.revealed
            ? '奖励已收下'
            : g.free
              ? '选择一张牌　·　免费次数 ' + g.free
              : g.paid
                ? '额外翻牌已使用'
                : '可再花费 ' + g.flipCost + ' 金币翻一张') +
            confirm('proceed', g.revealed ? (g.chapter === 3 ? '远征结算' : '下一章') : '揭晓余牌', !!g.free),
        ]
      case 'interlude':
        return [
          '整备休息',
          '章节评价　' + ranks,
          `<div class="scoreline">${portrait(g.chapter)}<div><small>即将进入　·　第${g.chapter + 1}章</small><h2>${chapters[g.chapter].name}</h2><p>首领　${chapters[g.chapter].title}</p></div></div>
    <div class="info">恢复 35% 生命，补满魔力并获得 1 瓶药水。</div>`,
          btn('prepare', '查看背包') + confirm('next', '继续远征'),
        ]
      case 'summary': {
        const r = g.result
        return [
          r.win ? '远征胜利' : '远征结束',
          g.tier.name + '　·　第 ' + g.chapter + ' 章　' + ranks,
          `<div class="metrics">${metric('总用时', clock(g.duration / 60))}${metric('击败', g.kills)}${metric('最高连击', g.maxChain)}${metric('冒险经验', '+' + r.xp)}</div>
     <div class="info">${coin} 带回金币　${r.gold}　　 ${gem} 带回强化石　${r.stones}　　 获得装备　${g.acquired.length}</div>
     <div class="haul">${g.acquired.map((a) => `<span title="${esc(a.name)}" style="border-color:${colors[a.quality]}">${icon(a)}</span>`).join('') || '未获取新装备'}</div>
     <div class="note">已入库 ${r.stored}　·　待整理 ${r.overflow}　·　自动分解 ${r.salvaged} 件，返还 ${r.refund} 颗强化石</div>`,
          (g.saved
            ? r.win
              ? g.difficulty < 3
                ? '已开放 ' + tiers[g.difficulty + 1].name + ' 难度'
                : '王者难度已通关'
              : '已保留装备和本局剩余收益的 50%'
            : '未能写入本地存档，回营后请导出备份。') + confirm('camp', '返回营地'),
        ]
      }
      case 'forfeit':
        return [
          '撤离远征',
          '第 ' + g.chapter + ' 章 · ' + g.area.name,
          '<p>确定要放弃本次远征吗？装备全部带回，刻印消失。本局剩余金币收益和强化石仅带回一半。</p>',
          btn('retreat', '确认撤离', 'danger') + confirm('close', '继续战斗'),
        ]
      case 'talents':
        return [
          '冒险天赋',
          '等级 ' +
            (1 + Math.floor(h.xp / 150)) +
            '　·　经验 ' +
            (h.xp % 150) +
            ' / 150　·　可用点数 ' +
            points(h),
          `<div class="study">${talents
            .map((t, i) => {
              const rank = h.talents[t.key] || 0
              return btn(
                'learn-' + i,
                `<span><strong>${t.name}</strong>　${rank}/${t.max}</span><small>${t.desc}</small>`,
                rank ? 'learned' : '',
                rank >= t.max || points(h) < 1
              )
            })
            .join('')}</div>`,
          '每升 1 级或收集 4 件不同传说装备，获得 1 点。' +
            btn('respec', '重置点数', '', !Object.values(h.talents).some(Boolean)),
        ]
      case 'atlas':
        return [
          heroes[h.role].name + ' · 传说图鉴',
          '已收集　' + h.collection.length + ' / 16',
          `<div class="atlasGrid">${schoolKeys
            .map(
              (s) =>
                `<div style="--tone:${schoolColors[s]}"><strong>${setNames[s]}</strong>${slotKeys
                  .map((slot) => {
                    const l = legend(s, slot, h.role),
                      owned = h.collection.includes(s + ':' + slot)
                    return `<div class="${owned ? 'found' : ''}"><b>${owned ? '◆' : '◇'} ${l.name}</b><small>${l.desc}</small></div>`
                  })
                  .join('')}</div>`
            )
            .join('')}</div>`,
          `<span>同流派、同部位跨角色共享收集进度　·　已获得 ${Math.floor(h.collection.length / 4)} 个天赋点</span>` +
            confirm('talents', '查看天赋'),
        ]
      default:
        return ['远征', '', '']
    }
  }
  private preparing = false
  close() {
    if (required.includes(this.g.ui)) return
    if (workshop.some((k) => k === this.g.ui)) {
      const b =
        this.root.querySelector<HTMLButtonElement>('[data-do=cancel]') ??
        this.root.querySelector<HTMLButtonElement>('[data-do=close]')
      if (b) {
        b.click()
        return
      }
    }
    this.g.open('')
  }
  key(code: string) {
    const g = this.g
    if (!g.ui) return
    if (code === 'KeyC' && g.ui === 'heroes') return this.close()
    if (['Escape', 'Tab'].includes(code) || (code === 'KeyQ' && g.ui === 'map')) this.close()
    else if (code === 'Enter' || code === 'NumpadEnter') {
      const action: Partial<Record<Screen, string>> = {
        heroes: 'hero-' + roles.indexOf(g.home.role),
        portal: 'start',
        score: 'cards',
        cards: 'proceed',
        interlude: 'next',
        summary: 'camp',
        forfeit: 'close',
      }
      if (action[g.ui]) this.dispatch(action[g.ui]!)
    } else if (/^(Digit|Numpad)[1-4]$/.test(code)) {
      const action: Partial<Record<Screen, string>> = {
        heroes: 'hero',
        marks: 'choose',
        shop: 'buy',
        cards: 'flip',
        portal: 'tier',
      }
      if (action[g.ui]) this.dispatch(action[g.ui] + '-' + (Number(code.slice(-1)) - 1))
    } else if (g.ui === 'map') {
      const d = [
        ['ArrowRight', 'KeyD'],
        ['ArrowDown', 'KeyS'],
        ['ArrowLeft', 'KeyA'],
        ['ArrowUp', 'KeyW'],
      ].findIndex((row) => row.includes(code))
      if (d >= 0) g.travel(d)
    }
  }
  private dispatch(action: string) {
    const [op, arg] = action.split('-'),
      i = Number(arg),
      g = this.g,
      h = g.home
    if (g.transitionTime) return
    switch (op) {
      case 'close':
        this.close()
        break
      case 'heroes':
        if (g.mode !== 'run') g.open('heroes')
        break
      case 'hero':
        if (g.ui === 'heroes' && roles[i] && g.selectHero(roles[i])) g.w.events.sound('equip')
        break
      case 'training':
        g.training()
        break
      case 'camp':
        g.camp()
        break
      case 'portal':
        g.open(h.overflow.length ? 'overflow' : 'portal')
        break
      case 'tier':
        if (i <= h.unlocked) {
          this.selected = i
          g.open('portal')
        }
        break
      case 'start': {
        const seed = new URLSearchParams(location.search).get('seed')
        g.start(this.selected, seed === null ? crypto.getRandomValues(new Uint32Array(1))[0] : Number(seed))
        break
      }
      case 'hold':
        g.holdRoom()
        this.tick()
        break
      case 'travel':
        g.travel(i)
        break
      case 'buy':
        g.buy(i)
        break
      case 'reroll':
        g.refreshShop()
        break
      case 'choose':
        if (g.choices[i]) g.choose(g.choices[i])
        break
      case 'flip':
        g.flip(i)
        break
      case 'proceed':
        g.proceed()
        break
      case 'prepare':
        this.preparing = true
        g.open('bag')
        break
      case 'next':
        g.next()
        break
      case 'retreat':
        g.settle(false)
        break
      case 'potion':
        g.potion()
        break
      case 'respec':
        h.talents = {}
        g.refresh()
        g.onSave()
        g.open('talents')
        break
      case 'learn': {
        const t = talents[i],
          rank = h.talents[t.key] || 0
        if (points(h) > 0 && rank < t.max) {
          h.talents[t.key] = rank + 1
          g.refresh()
          g.onSave()
          g.w.events.sound('success')
          g.open('talents')
        }
        break
      }
      case 'atlas':
      case 'talents':
      case 'warehouse':
      case 'forge':
      case 'salvage':
      case 'map':
      case 'bag':
      case 'cards':
        g.open(op)
        break
    }
  }
}
