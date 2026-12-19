import './workshop.css'
import { enhanceRules as rules } from '../data/enhance'
import {
  colors,
  gearRules,
  legend,
  mainStats,
  qualityNames,
  roleNames,
  roleKeys,
  schoolColors,
  schoolKeys,
  schools,
  setEffects,
  setNames,
  slotKeys,
  slotLabel,
  statLabels,
  stats,
  statValue,
} from '../data/gear'
import { marks } from '../data/marks'
import { heroes, markFor } from '../data/heroes'
import type { Bonuses, HeroClass, Item, Save, School, Stats } from '../data/types'
import {
  applyLoadout,
  enhance,
  equip,
  fresh,
  migrate,
  outfit,
  owner,
  referenced,
  salvage,
  salvageValue,
  snapshot,
  tidy,
  unequip,
  upgradeInfo,
} from '../game/storage'
import { icon } from './gearIcon'
export { icon } from './gearIcon'

type Mode = 'warehouse' | 'forge' | 'salvage' | 'overflow' | 'settings' | 'bag'
type API = {
  close(): void
  changed(): void
  sound(id: string): void
  marks: string[]
  gold?: number
  stones?: number
}
const tabs: Record<Mode, string> = {
  warehouse: '仓库',
  forge: '强化',
  salvage: '分解',
  overflow: '待整理',
  settings: '存档',
  bag: '随身背包',
}
const glyphs = { blood: '♦', soul: '◈', crit: '✦', element: '✧' }
const attributes: (keyof Bonuses)[] = [
  'hp',
  'mp',
  'attack',
  'defense',
  'crit',
  'critDamage',
  'haste',
  'speed',
  'cdr',
  'leech',
  'element',
  'summon',
  'killHeal',
  'mpRegen',
]
const autoNames = ['关闭', '普通', '普通和稀有']
const sortNames = ['品质', '战力', '装备等级', '强化等级', '获得时间']
const esc = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
const coin = '<i class="ws-coin"></i>',
  gem = '<i class="ws-gem"></i>'
const tint = (item: Item) => (item.quality === 2 ? '#d893ff' : colors[item.quality])
const label = (item: Item) => esc(item.name) + (item.enhanceLevel ? ' +' + item.enhanceLevel : '')
const fmt = (n: number) => n.toLocaleString('en-US')
const options = (names: Record<string, string> | string[], selected: string) =>
  Object.entries(names)
    .map(([k, name]) => `<option value="${k}" ${k === selected ? 'selected' : ''}>${name}</option>`)
    .join('')
const btn = (cmd: string, name: string, cls = '', disabled = false, title = '') =>
  `<button type="button" data-do="${cmd}" class="${cls}" ${disabled ? 'disabled' : ''} ${title ? 'title="' + title + '"' : ''}>${name}</button>`
const change = (diff: number, value = String(Math.abs(diff))) =>
  Math.abs(diff) < 0.00001
    ? ''
    : `<b class="${diff > 0 ? 'ws-plus' : 'ws-minus'}">${diff > 0 ? '↑' : '↓'}${value}</b>`
const title = (a: string, b = '') => `<div class="ws-title"><strong>${a}</strong><span>${b}</span></div>`
const initial = (role: string = '') => ({
  role,
  slot: '',
  school: '',
  quality: '',
  min: '',
  max: '',
  sort: '0',
})
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export class Workshop {
  private readonly view = document.createElement('div')
  private readonly panel = document.createElement('div')
  private selected?: Item
  private over?: Item
  private swap?: Item
  private filtered: Item[] = []
  private filter = initial()
  private readonly batch = new Set([0])
  private readonly lookup = new Map<string, Item>()
  private prior?: Stats
  private busy = false
  private accept?: () => void

  constructor(
    root: HTMLElement,
    private save: Save,
    private mode: Mode,
    private api: API
  ) {
    if (mode === 'salvage') this.filter.role = save.role
    this.view.className = 'workshop'
    this.panel.className = 'ws-panel'
    this.panel.setAttribute('role', 'dialog')
    this.view.append(this.panel)
    root.replaceChildren(this.view)
    this.view.onclick = (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-do]')
      if (!button || button.disabled || this.busy) return
      this.action(button.dataset.do!, e.shiftKey)
    }
    this.view.oncontextmenu = (e) => {
      e.preventDefault()
      const item = this.hit(e.target)
      if (item && !this.busy && !this.accept) this.lock(item)
    }
    this.view.ondblclick = (e) => {
      const item = this.hit(e.target)
      if (item && !this.busy && !this.accept && ['warehouse', 'bag'].includes(this.mode)) this.wear(item)
    }
    this.view.onchange = (e) => this.input(e.target as HTMLInputElement)
    this.view.onmouseover = (e) => this.preview(this.hit(e.target))
    this.view.addEventListener('focusin', (e) => this.preview(this.hit(e.target)))
    this.view.onmouseleave = () => this.preview(undefined)
    this.refresh()
  }
  private hit(target: EventTarget | null) {
    const id = (target as Element | null)?.closest<HTMLElement>('[data-gear]')?.dataset.gear
    return id ? this.lookup.get(id) : undefined
  }
  private preview(item?: Item) {
    if (item && (item === this.selected || item === this.swap)) item = undefined
    if (item === this.over || this.busy || this.accept || this.mode === 'settings') return
    this.over = item
    const detail = this.panel.querySelector('.ws-inspect')
    if (detail) detail.innerHTML = this.detail(item ?? this.selected)
  }
  private search() {
    const f = this.filter
    const rows = this.save.warehouse.filter(
      (i) =>
        (!f.role || owner(i) === f.role) &&
        (!f.slot || i.slot === f.slot) &&
        (!f.school || i.school === f.school) &&
        (!f.quality || i.quality === +f.quality) &&
        i.level >= (+f.min || 1) &&
        i.level <= (+f.max || gearRules.maxLevel)
    )
    const value = (i: Item) => {
      switch (f.sort) {
        case '1':
          return stats({ equipped: { [i.slot]: i } }).power
        case '2':
          return i.level
        case '3':
          return i.enhanceLevel
        case '4':
          return i.obtained
        default:
          return i.quality
      }
    }
    const ranked = rows.map((i) => ({ i, rank: value(i) }))
    return ranked
      .sort((a, b) => b.rank - a.rank || b.i.level - a.i.level || b.i.obtained - a.i.obtained)
      .map((x) => x.i)
  }
  private refresh(reset = false) {
    const s = this.save
    const oldScroll = Array.from(this.panel.querySelectorAll('.ws-grid')).map((x) => x.scrollTop)
    this.lookup.clear()
    this.over = undefined
    for (const item of [...s.warehouse, ...s.overflow, ...Object.values(s.equipped)])
      this.lookup.set(item.id, item)
    this.filtered = this.search()
    if (!this.swap || !this.filtered.includes(this.swap)) this.swap = undefined
    const overflow = this.mode === 'overflow'
    if (overflow && !s.overflow.length) this.mode = 'warehouse'
    if (this.mode === 'overflow') {
      if (!this.selected || !s.overflow.includes(this.selected)) this.selected = s.overflow[0]
    } else {
      const equipped = Object.values(s.equipped)
      if (!this.selected || (!equipped.includes(this.selected) && !this.filtered.includes(this.selected))) {
        this.selected =
          this.mode === 'forge' ? (equipped[0] ?? this.filtered[0]) : (this.filtered[0] ?? equipped[0])
      }
    }
    const bag = this.mode === 'bag'
    const nav: Mode[] = bag
      ? ['bag']
      : ['warehouse', 'forge', 'salvage', ...(s.overflow.length ? ['overflow' as const] : []), 'settings']
    const navItems = nav
      .map((id) =>
        btn(
          'tab-' + id,
          tabs[id] + (id === 'overflow' ? ' ' + s.overflow.length : ''),
          this.mode === id ? 'ws-active' : ''
        )
      )
      .join('')
    this.panel.setAttribute('aria-label', tabs[this.mode])
    this.panel.innerHTML = `<div class="ws-top">
      <div class="ws-tabs">${navItems}</div>
      <div class="ws-funds"><span>${coin}${fmt(bag ? (this.api.gold ?? s.gold) : s.gold)}</span>
        <span>${gem}${fmt(bag ? (this.api.stones ?? s.stones) : s.stones)}</span></div>
      ${btn('close', '×', 'ws-close', false, '返回 · Esc')}
    </div>
    ${
      this.mode === 'settings'
        ? this.settings()
        : `<div class="ws-body ${this.mode === 'forge' ? 'ws-forging' : ''}">
      ${
        this.mode === 'forge'
          ? this.inventory() + this.anvil()
          : (this.mode === 'overflow' ? this.pending() : this.profile()) + this.inventory()
      }
      <div class="ws-inspect ws-pane">${this.detail(this.selected)}</div>
    </div>`
    }`
    this.panel.querySelectorAll('.ws-grid').forEach((grid, i) => {
      grid.scrollTop = reset ? 0 : oldScroll[i] || 0
    })
    this.prior = undefined
  }
  private tile(item: Item) {
    const selected = this.selected === item || this.swap === item
    const school = item.school
    const id = esc(item.id)
    const role = owner(item)
    return `<button type="button" class="ws-tile${selected ? ' ws-chosen' : ''}" style="--tone:${colors[item.quality]}"
      data-gear="${id}" data-do="select:${id}" aria-label="${roleNames[role]} ${label(item)} 等级 ${item.level}${item.locked ? ' 已锁定' : ''}" aria-pressed="${selected}">
      ${icon(item)}
      ${school ? `<i class="ws-tag" style="color:${schoolColors[school]}">${glyphs[school]}</i>` : ''}
      ${item.enhanceLevel ? `<b class="ws-enh">+${item.enhanceLevel}</b>` : ''}
      <span class="ws-lv">${item.level}</span>${item.locked ? '<i class="ws-lock"></i>' : ''}</button>`
  }
  private worn() {
    return `<div class="ws-worn">${slotKeys
      .map((k) => {
        const item = this.save.equipped[k]
        return item ? this.tile(item) : `<div class="ws-empty-slot">${slotLabel(k, this.save.role)}</div>`
      })
      .join('')}</div>`
  }
  private profile() {
    const values = stats(this.save)
    const before = this.prior
    const active = schoolKeys.filter((k) => values.sets[k] > 1)
    const set = (
      k: School
    ) => `<span style="color:${values.sets[k] >= 2 ? schoolColors[k] : 'var(--ws-muted)'}">
      ${glyphs[k]} ${setNames[k]} ${values.sets[k]}/4</span>`
    return `<div class="ws-profile ws-pane">
      ${title(heroes[this.save.role].name + (this.save.role === 'sword' ? '' : ` <small style="color:${heroes[this.save.role].tone}">${roleNames[this.save.role]}</small>`), `<span class="ws-power">战力 <b>${fmt(values.power)}</b> ${before ? change(values.power - before.power) : ''}</span>`)}
      ${this.worn()}
      <div class="ws-stats">${attributes
        .map((key) => {
          const diff = before ? values[key] - before[key] : 0
          return `<span>${statLabels[key]}<b>${statValue(key, values[key])}</b>${change(diff, statValue(key, Math.abs(diff)))}</span>`
        })
        .join('')}</div>
      ${title('流派套装', '2 / 3 / 4 件')}
      <div class="ws-sets">${schoolKeys.map(set).join('')}</div>
      <div class="ws-set-scroll">${
        active.length
          ? active
              .map((k) =>
                setEffects[k]
                  .slice(0, values.sets[k] - 1)
                  .map((text, i) => `<p><b style="color:${schoolColors[k]}">${i + 2} 件</b> ${text}</p>`)
                  .join('')
              )
              .join('')
          : '<span>穿戴同一流派的两件装备，即可激活首个套装效果。</span>'
      }</div>
    </div>`
  }
  private filters() {
    const { slot, quality, school, sort, min, max } = this.filter
    const select = (key: string, name: string, values: string[] | Record<string, string>, value: string) =>
      `<select aria-label="${name}" data-filter="${key}">${key === 'sort' ? '' : '<option value="">' + name + '</option>'}${options(values, value)}</select>`
    const input = (key: string, name: string, value: string) =>
      `<input aria-label="${name}" type="number" min="1" max="${gearRules.maxLevel}" data-filter="${key}" placeholder="${key === 'min' ? 1 : gearRules.maxLevel}" value="${value}">`
    const role = this.mode === 'bag' ? this.save.role : roleKeys.find((k) => k === this.filter.role)
    const names = role
      ? Object.fromEntries(slotKeys.map((k) => [k, slotLabel(k, role)]))
      : { weapon: '武器', helm: '头部', armor: '身体', boots: '足部' }
    return `<div class="ws-filter">${select('slot', '全部位', names, slot)}${select('quality', '全品质', qualityNames, quality)}${select('school', '全流派', schools, school)}
      ${btn('reset', '重置')}</div>
      <div class="ws-order">等级 ${input('min', '最低等级', min)} — ${input('max', '最高等级', max)}
      <span>排序</span>${select('sort', '排序', sortNames, sort)}</div>`
  }
  private inventory() {
    const length = this.save.warehouse.length
    const bag = this.mode === 'bag'
    const full = length > rules.capacityWarning
    const n = `<b class="${full ? 'ws-gold' : ''}">${length}${bag ? ' 件' : ' / ' + rules.capacity}</b>`
    const shown = this.filtered.length === length ? '' : '筛出 ' + this.filtered.length + ' · '
    const grid = this.filtered.length
      ? this.filtered.map((i) => this.tile(i)).join('')
      : `<div class="ws-empty"><span>◇</span>${length ? '没有符合条件的装备' : bag ? '拾取的装备会放在这里' : '仓库暂无装备'}
      <small>${length ? '可以重置筛选条件' : bag ? '靠近掉落物，按 G 收入背包' : '冒险结算后，背包中的装备将入库'}</small></div>`
    const rolePicker = bag
      ? ''
      : `<select aria-label="角色筛选" data-filter="role">${options({ '': '全角色', ...roleNames }, this.filter.role)}</select>`
    return `<div class="ws-bag ws-pane">
      ${title((bag ? '本局战利品' : this.mode === 'overflow' ? '交换目标' : '装备仓库') + rolePicker, shown + n)}
      ${this.mode === 'forge' ? this.worn() : ''}
      ${this.filters()}
      <div class="ws-grid">${grid}</div>
      ${this.tools()}
    </div>`
  }
  private tools() {
    switch (this.mode) {
      case 'bag': {
        const list = this.api.marks
          .map((id) => {
            const original = marks.find((m) => m.key === id || m.name === id)
            const m = original ? markFor(original.key, this.save.role) : undefined
            return `<span style="color:${m ? schoolColors[m.school] : '#ffd684'}" title="${esc(m?.desc ?? id)}">${esc(m?.name ?? id)}</span>`
          })
          .join('')
        return `<div class="ws-marks"><b>刻印 · ${this.api.marks.length}</b>${list || '本局尚未获得刻印'}</div>`
      }
      case 'salvage': {
        const batch = this.batchItems()
        return `<div class="ws-row ws-checks">${qualityNames
          .map(
            (name, index) =>
              `<label style="color:${index === 2 ? '#db98ff' : colors[index]}"><input type="checkbox" data-quality="${index}" ${this.batch.has(index) ? 'checked' : ''}>${name}</label>`
          )
          .join('')}
          ${btn('batch', '分解 ' + batch.length + ' 件', 'ws-hot', !batch.length)}</div>
          <small>仅处理筛选结果，跳过锁定和方案中的装备。</small>`
      }
      case 'overflow':
        return `<small>${this.swap ? '将换出 ' + label(this.swap) : '选中仓库装备后，可与待整理区的装备互换。'}</small>`
      case 'forge':
        return '<small>上方为已穿戴装备。选中任意一件进行强化。</small>'
      default:
        return `<div class="ws-plans">装备方案${this.save.loadouts
          .map((set, i) => {
            const names = set
              ? Object.values(set)
                  .map((id) => this.lookup.get(id)?.name)
                  .filter(Boolean)
                  .join(' · ')
              : ''
            return `<span>${btn('apply' + i, '0' + (i + 1), '', !set, set ? esc(names || '空装备') : '尚未保存')}
          ${btn('save' + i, '存', '', false, '保存当前装备到方案 ' + (i + 1))}</span>`
          })
          .join('')}</div><small>方案按角色保存，右键锁定，双击穿脱。</small>`
    }
  }
  private pending() {
    return `<div class="ws-pane ws-pending">
      ${title('待整理区', String(this.save.overflow.length) + ' 件')}
      <p>出发前请清空待整理区。可将装备入库、互换或分解。</p>
      <div class="ws-grid">${this.save.overflow.map((i) => this.tile(i)).join('')}</div>
      ${btn('allIn', '填满仓库空位', '', this.save.warehouse.length >= rules.capacity)}
    </div>`
  }

  private detail(item?: Item) {
    if (!item) return '<div class="ws-empty"><span>◇</span>选择装备查看详情</div>'
    const s = this.save,
      role = owner(item),
      target = outfit(s, role),
      old = target.equipped[item.slot],
      worn = item === old
    const refs = referenced(s, item)
    const current = stats(target),
      next = stats({ equipped: { ...target.equipped, [item.slot]: item } })
    const school = item.school
    const seenBonuses = new Set<keyof Bonuses>()
    const bonus = (a: ReturnType<typeof mainStats>[number] | Item['affixes'][number]) => {
      const key = a.key
      const diffKey = key === 'attackPct' ? 'attack' : key
      const diff = next[diffKey] - current[diffKey]
      const delta = seenBonuses.has(diffKey) ? '' : change(diff, statValue(diffKey, Math.abs(diff)))
      seenBonuses.add(diffKey)
      return `<div class="ws-line"><span>${statLabels[key]}</span><b>+${statValue(key, a.value)}</b>${delta}</div>`
    }
    const names = schoolKeys
      .filter((k) => current.sets[k] !== next.sets[k])
      .map(
        (k) =>
          `<div style="color:${schoolColors[k]}">${setNames[k]}　${current.sets[k]} → ${next.sets[k]} 件</div>`
      )
      .join('')
    const newKeys = [...mainStats(item), ...item.affixes].map((a) => (a.key === 'attackPct' ? 'attack' : a.key))
    const lost = attributes
      .filter((k) => !newKeys.includes(k) && Math.abs(current[k] - next[k]) > 0.0001)
      .map(
        (k) =>
          `<span>${statLabels[k]} ${change(next[k] - current[k], statValue(k, Math.abs(current[k] - next[k])))}</span>`
      )
      .join('　')
    const preview = worn
      ? ''
      : `<div class="ws-compare">
      <div>${role === s.role ? '' : roleNames[role] + ' · '}${old ? '对比 ' + label(old) : '空装备栏'}　战力 ${change(next.power - current.power) || '持平'}</div>${lost}${names}</div>`
    const effect =
      school && item.quality === 2 ? `<p class="ws-legend">✦ ${legend(school, item.slot, role).desc}</p>` : ''
    const set = school
      ? `<div class="ws-set-detail">
      <b style="color:${schoolColors[school]}">${glyphs[school]} ${schools[school]} · ${setNames[school]}　${current.sets[school]}/4</b>
      ${setEffects[school].map((e, i) => `<p class="${current.sets[school] >= i + 2 ? 'ws-lit' : ''}">${i + 2} 件　${e}</p>`).join('')}
    </div>`
      : ''
    const recycled = salvageValue(item)
    return `<div class="ws-item-head"><div class="ws-badge" style="--tone:${colors[item.quality]}">${icon(item)}</div>
      <div><strong style="color:${tint(item)}">${label(item)}</strong><small><b style="color:${heroes[role].tone}">${roleNames[role]}</b> · ${qualityNames[item.quality]}${slotLabel(item.slot, role)} · Lv.${item.level} ${worn ? ' · 已穿戴' : ''}</small></div>
      </div>
      <div class="ws-info">
        <div class="ws-main">${mainStats(item).map(bonus).join('')}</div>
        ${item.affixes.map(bonus).join('')}
        ${effect}${preview}${set}
        <div class="ws-note">${refs.length ? '方案 ' + refs.join('、') + ' 使用中　' : ''}
        分解可得 ${recycled.total} 颗强化石${recycled.refund ? '（含返还 ' + recycled.refund + ' 颗）' : ''}</div>
      </div>
      ${this.controls(item, worn)}`
  }
  private controls(item: Item, worn: boolean) {
    const lock = btn('lock', item.locked ? '解锁' : '锁定')
    const dismantle = btn('single', '分解', 'ws-danger', worn || item.locked)
    if (this.mode === 'overflow') {
      if (!this.save.overflow.includes(item)) return '<small>点击仓库装备可选为交换目标</small>'
      return `<div class="ws-row">${btn('in', '入库', 'ws-hot', this.save.warehouse.length >= rules.capacity)}
        ${btn('swap', '交换', '', !this.swap)}${lock}${dismantle}</div>`
    }
    const upgrade =
      this.mode === 'forge'
        ? ''
        : owner(item) !== this.save.role
          ? btn('wear', roleNames[owner(item)] + '专属', '', true, '在营地切换角色后可穿戴')
          : btn('wear', worn ? '卸下' : '穿戴', 'ws-hot', worn && this.save.warehouse.length >= rules.capacity)
    return `<div class="ws-row">${upgrade}${lock}${this.mode === 'bag' || this.mode === 'forge' ? '' : dismantle}</div>`
  }
  private anvil() {
    const item = this.selected
    if (!item) return '<div class="ws-pane ws-empty">请选择强化装备</div>'
    const info = upgradeInfo(item)
    const disabled = !info || this.save.gold < info.gold || this.save.stones < info.stones
    const next = info && mainStats(item, info.target)
    const text = next
      ? mainStats(item)
          .map(
            (a, i) =>
              `<div class="ws-line">${statLabels[a.key]}<b>${statValue(a.key, a.value)} → <span class="ws-plus">${statValue(a.key, next[i].value)}</span></b></div>`
          )
          .join('')
      : ''
    return `<div class="ws-pane ws-anvil">
      <strong>${label(item)}</strong>
      <div class="ws-orbit"><div></div>${icon(item)}<i></i></div>
      <div class="ws-rank">+${item.enhanceLevel} ${info ? '→ <b>+' + info.target + '</b>' : ' · 已满级'}</div>
      ${
        info
          ? `<div class="ws-next">${text}</div>
      <div class="ws-chance">基础 ${info.chance}% + <b>保底 ${info.pity}%</b> = <strong>${info.final}%</strong></div>
      <div class="ws-progress"><i style="width:${info.chance}%"></i><b style="width:${info.pity}%"></b></div>
      <small>${info.final === 100 ? '本次强化必定成功' : '失败降至 +' + (item.enhanceLevel - rules.failureLoss) + '，本级保底 +' + rules.pityStep + '%'}</small>
      <div class="ws-cost"><span class="${this.save.gold < info.gold ? 'ws-minus' : ''}">${coin} ${info.gold}</span>
        <span class="${this.save.stones < info.stones ? 'ws-minus' : ''}">${gem} ${info.stones}</span></div>
      ${btn('upgrade', disabled ? '材料不足' : '开始强化', 'ws-hot', disabled)}
      <small>按住 Shift 点击可跳过蓄力</small>`
          : '<p>主属性已达到最高加成</p>'
      }
      </div>`
  }
  private settings() {
    const s = this.save
    const metrics = [
      ['出发次数', s.stats.runs],
      ['通关次数', s.stats.wins],
      ['传说图鉴', s.collection.length + ' / 16'],
      ['最高强化', '+' + s.stats.highestEnhance],
      ['仓库容量', s.warehouse.length + ' / ' + rules.capacity],
      ['传说保底', s.purplePity + ' / ' + gearRules.pity],
    ]
    return `<div class="ws-settings">
      <div class="ws-pane">
        ${title('冒险记录', '存档版本 ' + s.version)}
        ${metrics.map(([k, v]) => `<div class="ws-line">${k}<b>${v}</b></div>`).join('')}
        <small>连续获得 ${gearRules.pity} 件非传说装备后，下一件必为传说。计数跨局保留。</small>
      </div>
      <div class="ws-pane">
        ${title('结算时自动分解')}
        <div class="ws-row">${autoNames.map((n, i) => btn('auto' + i, n, i === s.settings.autoSalvage ? 'ws-active' : '')).join('')}</div>
        <small>仅处理本局新获装备。已穿戴、锁定、方案引用及传说装备均保留。</small>
        ${title('本地存档')}
        <p>进度保存在当前浏览器中。更换设备、移动离线文件或清除浏览数据前，请导出备份。</p>
        <div class="ws-row">${btn('export', '导出存档', 'ws-hot')}${btn('import', '导入存档')}</div>
        <input type="file" accept=".json,application/json" hidden>
        ${btn('clear', '清空存档', 'ws-danger')}
      </div>
    </div>`
  }

  private input(input: HTMLInputElement) {
    if (this.busy || this.accept) return
    const f = input.dataset.filter as keyof typeof this.filter
    if (f) {
      this.filter[f] =
        input.type === 'number' && input.value
          ? String(Math.min(gearRules.maxLevel, Math.max(1, Math.floor(+input.value))))
          : input.value
      this.refresh(true)
    } else if (input.dataset.quality) {
      const n = Number(input.dataset.quality)
      if (input.checked) this.batch.add(n)
      else this.batch.delete(n)
      this.refresh()
    } else if (input.type === 'file' && input.files?.[0]) {
      void this.importSave(input.files[0])
      input.value = ''
    }
  }
  private commit(sound = 'ui') {
    this.api.changed()
    if (sound) this.api.sound(sound)
    this.refresh()
  }
  private lock(item: Item) {
    item.locked = !item.locked
    this.commit()
    this.message(item.locked ? '已锁定 ' + label(item) : '已解锁 ' + label(item))
  }
  private wear(item: Item) {
    if (owner(item) !== this.save.role) return this.message('请先在营地切换至' + roleNames[owner(item)])
    this.prior = stats(this.save)
    if (this.save.equipped[item.slot] === item) {
      if (!unequip(this.save, item.slot)) {
        this.prior = undefined
        return this.message('仓库空间不足')
      }
    } else equip(this.save, item)
    this.selected = item
    this.commit('equip')
  }
  private action(cmd: string, shift: boolean) {
    if (this.accept) {
      if (cmd !== 'ok' && cmd !== 'cancel') return
      const fn = this.accept
      this.accept = undefined
      this.view.querySelector('.ws-modal')?.remove()
      if (cmd === 'ok') fn()
      return
    }
    const s = this.save,
      item = this.selected
    if (cmd === 'close') return this.api.close()
    if (cmd.startsWith('tab-')) {
      this.mode = cmd.slice(4) as Mode
      this.selected = this.swap = undefined
      this.filter = initial(this.mode === 'salvage' ? this.save.role : '')
      this.api.sound('ui')
      return this.refresh(true)
    }
    if (cmd.startsWith('select:')) {
      const it = this.lookup.get(cmd.slice(7))
      if (!it) return
      if (this.mode === 'overflow' && s.warehouse.includes(it)) this.swap = it
      else this.selected = it
      this.api.sound('ui')
      if (this.mode === 'overflow') return this.refresh()
      // Preserve the grid button across clicks so dblclick and focus survive.
      this.panel.querySelectorAll<HTMLButtonElement>('[data-gear]').forEach((el) => {
        const chosen = el.dataset.gear === it.id
        el.classList.toggle('ws-chosen', chosen)
        el.setAttribute('aria-pressed', String(chosen))
      })
      this.panel.querySelector('.ws-inspect')!.innerHTML = this.detail(it)
      if (this.mode === 'forge') this.panel.querySelector('.ws-anvil')!.outerHTML = this.anvil()
      return
    }
    if (cmd === 'reset') {
      this.filter = initial()
      return this.refresh(true)
    }
    if (cmd.startsWith('save')) {
      const index = Number(cmd[4])
      const store = () => {
        s.loadouts[index] = snapshot(s)
        this.commit()
        this.message('已保存装备方案 0' + (index + 1))
      }
      return s.loadouts[index]
        ? this.confirm('覆盖方案 0' + (index + 1), '以当前穿戴装备替换原方案？', store)
        : store()
    }
    if (cmd.startsWith('apply')) {
      const set = s.loadouts[Number(cmd[5])]
      if (!set) return
      const old = stats(s)
      const error = applyLoadout(s, set)
      if (error) return this.message(error)
      this.prior = old
      this.commit('equip')
      return this.message('已切换至方案 0' + (Number(cmd[5]) + 1))
    }
    if (cmd.startsWith('auto')) {
      s.settings.autoSalvage = Number(cmd[4]) as 0 | 1 | 2
      return this.commit()
    }
    if (cmd === 'export') {
      const url = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'riftHunter-' + new Date().toISOString().slice(0, 10) + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1500)
      return
    }
    if (cmd === 'import') return this.panel.querySelector<HTMLInputElement>('input[type=file]')?.click()
    if (cmd === 'clear')
      return this.confirm(
        '清空本地存档？',
        '所有装备、资源和冒险进度都会删除。建议先导出备份。',
        () =>
          this.confirm(
            '再次确认清空',
            '此操作无法撤销，确认重新开始？',
            () => this.replace(fresh(), '存档已清空'),
            true
          ),
        true
      )
    if (cmd === 'batch') return this.recycle(this.batchItems(), true)
    if (!item) return
    switch (cmd) {
      case 'wear':
        return this.wear(item)
      case 'lock':
        return this.lock(item)
      case 'single':
        return this.recycle([item], false)
      case 'upgrade':
        return void this.forge(item, shift)
      case 'allIn':
        while (s.overflow.length && tidy(s, s.overflow[0])) {
          /* move until full */
        }
        return this.commit()
      case 'in':
      case 'swap':
        if (!tidy(s, item, cmd === 'swap' ? this.swap : undefined)) return this.message('仓库已满')
        this.swap = undefined
        this.commit('equip')
        return this.message(cmd === 'in' ? '装备已入库' : '已互换装备')
    }
  }
  private replace(next: Save, text: string) {
    Object.assign(this.save, next)
    this.selected = this.swap = undefined
    this.commit()
    this.message(text)
  }
  private async importSave(file: File) {
    try {
      const next = migrate(JSON.parse(await file.text()))
      if (!this.view.isConnected || this.mode !== 'settings') return
      this.confirm(
        '导入存档',
        `出战 · ${roleNames[next.role]}　仓库 ${next.warehouse.length} 件　待整理 ${next.overflow.length} 件<br>金币 ${fmt(next.gold)}　强化石 ${fmt(next.stones)}<br>导入后将替换所有角色的存档，确认继续？`,
        () => this.replace(next, '已导入存档')
      )
    } catch {
      this.message('导入失败，请检查存档文件和版本')
    }
  }
  private confirm(name: string, text: string, fn: () => void, destructive = false) {
    this.accept = fn
    this.view.insertAdjacentHTML(
      'beforeend',
      `<div class="ws-modal"><div role="alertdialog" aria-label="${name}">
      <strong>${name}</strong><div>${text}</div><div class="ws-row">${btn('cancel', '取消')}
      ${btn('ok', '确认', destructive ? 'ws-danger' : 'ws-hot')}</div></div></div>`
    )
    this.view.querySelector<HTMLButtonElement>('[data-do=cancel]')?.focus()
  }
  private message(text: string) {
    this.view.querySelector('.ws-message')?.remove()
    const notice = document.createElement('div')
    notice.className = 'ws-message'
    notice.setAttribute('role', 'status')
    notice.innerHTML = text
    this.view.append(notice)
    setTimeout(() => notice.remove(), 1900)
  }
  private batchItems() {
    return this.filtered.filter(
      (i) => this.batch.has(i.quality) && !i.locked && !referenced(this.save, i).length
    )
  }
  private recycle(items: Item[], batch: boolean) {
    if (!items.length || items.some((i) => i.locked || this.save.equipped[i.slot] === i)) return
    let base = 0,
      refund = 0
    for (const i of items) {
      const value = salvageValue(i)
      base += value.base
      refund += value.refund
    }
    const refs = batch ? [] : referenced(this.save, items[0])
    const warning = refs.length
      ? `<p class="ws-minus">${roleNames[owner(items[0])]}方案 ${refs.join('、')} 将失去这件装备。</p>`
      : ''
    const name = batch ? items.length + ' 件装备' : label(items[0])
    const breakdown = qualityNames
      .map((q, i) => {
        const n = items.filter((x) => x.quality === i).length
        return n ? q + ' × ' + n : ''
      })
      .filter(Boolean)
      .join('　')
    this.confirm(
      '分解 ' + name,
      `${breakdown}${warning}
      <p>基础 ${base} + 强化返还 ${refund} = <b class="ws-gold">${base + refund} 颗强化石</b></p>
      <small>分解后无法恢复。</small>`,
      () => {
        const total = salvage(this.save, items, !batch)
        this.commit('salvage')
        this.effect('salvage', '获得 ' + total + ' 颗强化石', items[0])
      },
      true
    )
  }
  private async forge(item: Item, fast: boolean) {
    const old = item.enhanceLevel
    const done = enhance(this.save, item)
    if (done === null) return
    this.busy = true
    this.api.changed()
    if (!fast) {
      this.panel.classList.add('ws-heating')
      for (let i = 0; i < 3; i++) {
        if (!this.view.isConnected) return
        this.api.sound('forge')
        await wait(rules.hammerMs)
      }
      this.panel.classList.add('ws-charging')
      await wait(rules.chargeMs)
      if (!this.view.isConnected) return
      this.panel.classList.remove('ws-heating', 'ws-charging')
    }
    this.busy = false
    this.refresh()
    const rank = item.enhanceLevel
    const result = !done ? 'fail' : rank === rules.max ? 'perfect' : rank >= rules.radiant ? 'great' : 'success'
    const message = done
      ? '+' + rank + ' 强化成功！'
      : `强化失败　+${old} → +${rank}<small>保底 +${rules.pityStep}%（冲击 +${old + 1} 时共 +${item.enhancePity[old + 1]}%）</small>`
    this.api.sound(result)
    this.effect(result, message, item)
  }
  private effect(kind: string, text: string, item: Item) {
    this.view.querySelector('.ws-fx')?.remove()
    const fx = document.createElement('div')
    const strong = kind === 'great' || kind === 'perfect'
    fx.className = 'ws-fx ws-' + kind
    const sparks = Array.from({ length: strong ? 46 : 22 }, (_, i) => {
      const theta = i * 2.4,
        r = 4 + (i % 8) * 1.38
      return `<i style="--sx:${Math.cos(theta) * r}em;--sy:${Math.sin(theta) * r}em;--wait:${(i % 10) * 19}ms"></i>`
    }).join('')
    fx.innerHTML = `<div>${kind === 'salvage' ? icon(item) + gem.repeat(5) : ''}${sparks}</div><strong>${text}</strong>`
    this.view.append(fx)
    if (strong)
      this.panel.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-.22em)' },
          { transform: 'translateX(.22em)' },
          { transform: 'none' },
        ],
        { duration: 103, iterations: 2 }
      )
    setTimeout(() => fx.remove(), kind === 'perfect' ? 2100 : 1500)
  }
}
