import './touch.css'
import { landscape } from './landscape'
import { localDirection, stickKeys } from './touchGeometry'
import { drawSkill } from '../art/icons'
import { bindings } from '../data/moves'
import { feel } from '../data/feel'
import { touchLabels } from './controlLabels'
import type { Game } from '../game/expedition'

/** A coarse-pointer front end for the same input buffer and shortcuts as desktop. */
export function setupTouch(g: Game) {
  const pad = document.createElement('div')
  pad.id = 'touchpad'
  const key = (code: string, name: string) =>
    `<button type="button" data-pad="${code}" aria-label="${name}">${name}</button>`
  pad.innerHTML = `<div class="touch-menu"></div>
    <div class="touch-stick" role="group" aria-label="拖动方向盘移动">
      <i>▲</i><i>▶</i><i>▼</i><i>◀</i><b></b>
    </div>
    <div class="touch-use">${key('KeyR', '药水')}${key('KeyG', '拾取')}${key('KeyF', '互动')}</div>
    <div class="touch-fight">
      ${key('KeyU', '上挑')}${key('KeyI', '裂地')}${key('KeyO', '旋风')}${key('KeyH', '突进')}
      ${key('Space', '觉醒')}${key('KeyL', '闪避')}${key('KeyK', '跳跃')}${key('KeyJ', '连斩')}
    </div>`
  document.getElementById('playfield')!.append(pad)
  const display = landscape(clear, update)
  const actions = Array.from(pad.querySelectorAll<HTMLButtonElement>('.touch-fight button'))
  const slots = (['u', 'i', 'o', 'h'] as const).map((key, i) => {
    const icon = document.createElement('canvas')
    icon.width = icon.height = 18
    const button = actions[i]
    const name = document.createElement('span')
    button.replaceChildren(icon, name)
    return { icon, name, button, id: bindings[key] }
  })
  const drink = pad.querySelector<HTMLButtonElement>('.touch-use [data-pad=KeyR]')!
  const interact = pad.querySelector<HTMLButtonElement>('.touch-use [data-pad=KeyF]')!
  let role = '',
    lastPotions = -1
  function draw() {
    if (pad.hidden) return
    const w = g.w
    if (w.role !== role) {
      role = w.role
      const labels = touchLabels[w.role]
      actions[7].textContent = labels[4]
      actions[7].setAttribute('aria-label', labels[4])
      slots.forEach(({ icon, name, button }, i) => {
        const ctx = icon.getContext('2d')!
        ctx.clearRect(0, 0, 18, 18)
        drawSkill(ctx, i, w.role)
        name.textContent = labels[i]
        button.setAttribute('aria-label', labels[i])
      })
    }
    for (const { button, id } of slots) {
      const cd = w.cd[id] || 0
      const left = cd ? (Math.ceil((cd * 10) / feel.hz) / 10).toFixed(1) : ''
      if (left !== button.dataset.wait) button.dataset.wait = left
    }
    actions[4].classList.toggle('charged', w.fury >= feel.damage.maxFury)
    actions[5].classList.toggle('cooling', w.dodgeCd > 0)
    const use =
      g.mode === 'run' && g.room
        ? g.nearest
          ? '穿戴'
          : g.room?.clear && g.nearGate >= 0
            ? '进门'
            : '互动'
        : '互动'
    if (interact.textContent !== use) {
      interact.textContent = use
      interact.setAttribute('aria-label', use)
    }
    if (g.mode === 'run' && lastPotions !== g.potions) {
      lastPotions = g.potions
      drink.dataset.count = String(lastPotions)
    }
  }
  const stick = pad.querySelector<HTMLElement>('.touch-stick')!
  const menu = pad.querySelector<HTMLElement>('.touch-menu')!
  const thumb = stick.querySelector('b')!
  const panels = document.getElementById('panels')!
  const veil = document.getElementById('veil')!
  const practice = document.getElementById('practiceBar')!
  const journey = document.getElementById('journeyBar')!
  const held = new Map<number, string[]>()
  const taps = new Map<number, HTMLButtonElement>()
  const keys = new Set<string>()
  let driver: number | undefined

  const send = (code: string, down: boolean) =>
    window.dispatchEvent(
      new KeyboardEvent(down ? 'keydown' : 'keyup', { code, cancelable: true, bubbles: true })
    )
  // Two fingers may overlap the same button. Only release after the last lifts.
  function sync() {
    const wanted = new Set([...held.values()].flat())
    for (const k of keys)
      if (!wanted.has(k)) {
        keys.delete(k)
        pad.querySelector('[data-pad="' + k + '"]')?.classList.remove('pressed')
        send(k, false)
      }
    for (const k of wanted)
      if (!keys.has(k)) {
        keys.add(k)
        pad.querySelector('[data-pad="' + k + '"]')?.classList.add('pressed')
        send(k, true)
      }
  }
  function center() {
    thumb.style.transform = ''
    stick.classList.remove('tracking')
    driver = undefined
  }
  function release(id: number) {
    if (!held.delete(id)) return
    if (driver === id) center()
    sync()
  }
  function clear() {
    held.clear()
    taps.clear()
    center()
    sync()
  }
  function steer(e: PointerEvent) {
    const r = stick.getBoundingClientRect()
    if (!r.width) return
    const [x, y] = localDirection(
      ((e.clientX - r.left) * 2) / r.width - 1,
      ((e.clientY - r.top) * 2) / r.height - 1,
      display.turn
    )
    const length = Math.hypot(x, y)
    const scale = (r.width * 0.28) / Math.max(0.76, length)
    thumb.style.transform = `translate(${x * scale}px,${y * scale}px)`
    held.set(e.pointerId, stickKeys(x, y))
    sync()
  }
  pad.onpointerdown = (e) => {
    if (e.button !== 0 || pad.hidden) return
    const node = e.target as HTMLElement
    if (menu.contains(node)) return
    const button = node.closest<HTMLElement>('[data-pad]')
    if (!button && !stick.contains(node)) return
    e.preventDefault()
    if (button) {
      button.setPointerCapture(e.pointerId)
      held.set(e.pointerId, [button.dataset.pad!])
      sync()
    } else if (driver === undefined) {
      driver = e.pointerId
      stick.classList.add('tracking')
      stick.setPointerCapture(driver)
      steer(e)
    }
  }
  pad.onpointermove = (e) => {
    if (e.pointerId === driver) steer(e)
  }
  pad.onpointercancel = pad.onpointerup = pad.onlostpointercapture = (e) => release(e.pointerId)
  pad.oncontextmenu = (e) => e.preventDefault()
  // A second finger does not get a native click while the first is steering.
  // Use one pointer-up per touch, leaving mouse and keyboard clicks intact.
  for (const bar of [menu, document.getElementById('gameHud')!]) {
    bar.addEventListener(
      'touchstart',
      (e) => {
        if (e.cancelable && (e.target as Element).closest('button')) e.preventDefault()
      },
      { passive: false }
    )
    bar.onpointerdown = (e) => {
      if (e.pointerType !== 'touch') return
      const b = (e.target as Element).closest<HTMLButtonElement>('button')
      if (!b || b.disabled) return
      taps.set(e.pointerId, b)
      b.setPointerCapture(e.pointerId)
    }
    bar.onpointerup = (e) => {
      const b = taps.get(e.pointerId)
      taps.delete(e.pointerId)
      if (b?.contains(document.elementFromPoint(e.clientX, e.clientY))) b.click()
    }
    bar.onpointercancel = bar.onlostpointercapture = (e) => {
      taps.delete(e.pointerId)
    }
  }
  menu.onclick = (e) => {
    const target = (e.target as Element).closest<HTMLButtonElement>('button')
    if (!target) return
    const code = target.dataset.pad
    if (target.hasAttribute('data-flip')) display.flip()
    else if (code) {
      send(code, true)
      send(code, false)
    } else document.querySelector<HTMLButtonElement>(target.dataset.proxy!)?.click()
    target.blur()
  }

  function update() {
    const mode = !practice.hidden ? 'training' : journey.querySelector('[data-go="map"]') ? 'run' : 'camp'
    g.touch = display.mobile
    const hide = !display.mobile || !panels.hidden || !veil.hidden || document.hidden
    if (hide || pad.dataset.mode !== mode) clear()
    pad.hidden = hide
    draw()
    if (!display.mobile) return
    const signature = mode + '/' + !!document.fullscreenElement + '/' + !!display.turn
    if (pad.dataset.menu === signature) return
    pad.dataset.menu = signature
    pad.dataset.mode = mode
    const proxy = (selector: string, name: string) =>
      `<button type="button" data-proxy="${selector}">${name}</button>`
    const list =
      mode === 'camp'
        ? key('KeyC', '角色') +
          key('Tab', '仓库') +
          proxy('[data-go=talents]', '天赋') +
          proxy('[data-go=atlas]', '图鉴') +
          proxy('[data-go=training]', '训练场') +
          proxy('nav [data-act=reset]', '存档') +
          key('Enter', '出发')
        : mode === 'run'
          ? key('Tab', '背包') + key('KeyQ', '地图') + proxy('nav [data-act=reset]', '撤离')
          : key('KeyC', '角色') +
            key('Digit1', '战士') +
            key('Digit2', '弓手') +
            key('Digit3', '精英') +
            key('Digit0', '清场') +
            key('KeyR', '复位') +
            proxy('#practiceBar [data-act=back]', '回营')
    const full = document.fullscreenEnabled ? key('KeyZ', document.fullscreenElement ? '退出全屏' : '全屏') : ''
    const turn = display.turn ? '<button type="button" data-flip aria-label="翻转画面">翻转</button>' : ''
    menu.innerHTML =
      '<div>' + list + '</div><div>' + turn + full + key('KeyT', '调节') + key('Escape', '暂停') + '</div>'
  }
  const observer = new MutationObserver(update)
  for (const el of [panels, veil, practice, journey])
    observer.observe(el, {
      attributes: true,
      attributeFilter: ['hidden'],
      childList: el === journey,
    })
  window.addEventListener('blur', clear)
  window.addEventListener('pagehide', clear)
  document.addEventListener('visibilitychange', update)
  display.layout()
  return { draw, display, clear }
}
