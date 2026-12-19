// Standard button positions. Xbox labels are used for the on-screen hints.
type Pad = Pick<Gamepad, 'axes' | 'buttons'>
type KeyEvent = (code: string, down: boolean) => void
const actions = [
  'KeyK',
  'KeyL',
  'KeyJ',
  'KeyF',
  'KeyU',
  'KeyH',
  'KeyI',
  'KeyO',
  'Tab',
  'Escape',
  'KeyR',
  'Space',
]
const directions = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

export function readPad(p: Pad) {
  const keys = new Set<string>()
  const pressed = (i: number) => p.buttons[i]?.pressed || p.buttons[i]?.value > 0.55
  const [x = 0, y = 0, rx = 0, ry = 0] = p.axes
  // Emit directions before attack keys so simultaneous chords work.
  for (const [i, axis] of [-y, y, -x, x].entries()) if (pressed(i + 12) || axis > 0.46) keys.add(directions[i])
  actions.forEach((code, i) => {
    if (pressed(i)) keys.add(code)
  })
  if (Math.max(Math.abs(rx), Math.abs(ry)) > 0.76) {
    keys.add(Math.abs(rx) > Math.abs(ry) ? (rx > 0 ? 'bar' : 'KeyV') : ry > 0 ? 'KeyQ' : 'KeyG')
  }
  return keys
}

/** Release held keys before changing context. A held jump must never confirm a reward. */
export class PadEdges {
  private held = new Set<string>()
  private sent = new Set<string>()
  private context = ''
  private nextRepeat = 0
  update(p: Pad | null, context: string, now: number, send: KeyEvent, select: (code: string) => void) {
    const keys = p ? readPad(p) : new Set<string>()
    for (const code of this.sent)
      if (context || !keys.has(code)) {
        send(code, false)
        this.sent.delete(code)
      }
    const fresh = [...keys].filter((code) => !this.held.has(code))
    this.held = keys
    if (context !== this.context) {
      this.context = context
      this.nextRepeat = Infinity
    }
    if (context) {
      if (fresh.length) {
        select(fresh[0])
        this.nextRepeat = now + 370
      } else if (now >= this.nextRepeat) {
        const arrow = directions.find((code) => keys.has(code))
        if (arrow) {
          select(arrow)
          this.nextRepeat = now + 108
        }
      }
    } else
      for (const code of fresh) {
        if (code === 'bar') {
          select(code)
          break
        }
        this.sent.add(code)
        send(code, true)
      }
  }
}

export function setupGamepad() {
  if (!navigator.getGamepads) return
  const panels = document.getElementById('panels')!,
    veil = document.getElementById('veil')!
  const edges = new PadEdges()
  let shortcuts = false,
    connected = -1,
    cursor: HTMLElement | undefined,
    hint: HTMLElement | undefined
  let timer = 0,
    lastScreen: Element | null = null,
    waitForRelease = false
  const key: KeyEvent = (code, down) =>
    window.dispatchEvent(
      new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })
    )
  function show(message: string) {
    if (!hint) {
      hint = document.createElement('div')
      hint.setAttribute('role', 'status')
      hint.style.cssText =
        'position:fixed;bottom:5px;left:50%;transform:translateX(-50%);width:max-content;max-width:95vw;text-align:center;z-index:999;pointer-events:none;padding:5px 10px;color:#ffe2a2;background:#191227ef;border:1px solid #996744;font:600 12px/1.55 sans-serif;white-space:pre-line'
      document.body.appendChild(hint)
    }
    hint.textContent = message
    hint.hidden = false
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      if (hint) hint.hidden = true
    }, 6500)
  }
  function focus(next?: HTMLElement) {
    if (cursor) {
      cursor.style.removeProperty('outline')
      cursor.style.removeProperty('outline-offset')
      if (cursor !== next) cursor.blur()
    }
    cursor = next
    if (!next) return
    next.style.setProperty('outline', '3px solid #ffcd63', 'important')
    next.style.outlineOffset = '-2px'
    next.focus({ preventScroll: true })
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  function reset() {
    if (connected >= 0) waitForRelease = true
    edges.update(null, '', 0, key, () => {})
    shortcuts = false
    connected = -1
    lastScreen = null
    focus()
    if (hint) hint.hidden = true
  }
  window.addEventListener('blur', reset)
  window.addEventListener('gamepaddisconnected', (e) => {
    if (e.gamepad.index === connected) reset()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) reset()
  })
  document.addEventListener('pointerdown', () => {
    if (connected >= 0) {
      focus()
      shortcuts = false
    }
  })
  function frame(now: number) {
    requestAnimationFrame(frame)
    if (document.hidden || !document.hasFocus()) return
    let pad: Gamepad | undefined
    try {
      const pads = navigator.getGamepads()
      pad =
        pads[connected] ?? Array.from(pads).find((p) => p?.connected && p.mapping === 'standard') ?? undefined
    } catch {
      if (connected >= 0) reset()
      return
    }
    if (!pad?.connected || pad.mapping !== 'standard') {
      if (connected >= 0) reset()
      return
    }
    if (connected !== pad.index) {
      reset()
      connected = pad.index
      show(
        '手柄已连接　X 连斩　A 跳跃　B 闪避　Y 互动　LB / LT / RT / RB 技能　按右杆觉醒\n按左杆喝药　右杆 ↑ 拾取 ↓ 地图 → 快捷栏 ← 出招表　View 背包　Menu 暂停'
      )
    }
    // A button held while switching windows must not trigger a purchase on return.
    if (waitForRelease) {
      if (readPad(pad).size) return
      waitForRelease = false
    }
    const dialog = !panels.hidden
      ? (panels.querySelector('.ws-modal') ?? panels.firstElementChild)
      : !veil.hidden
        ? veil.querySelector('article:not([hidden])')
        : null
    if (dialog) shortcuts = false
    const screen = dialog ?? (shortcuts ? document.body : null)
    const choices = () =>
      Array.from(
        (screen ?? document).querySelectorAll<HTMLElement>(
          shortcuts
            ? '#journeyBar button,#practiceBar button,#gameHud .plaque,#gameHud .swapHero,nav button'
            : 'button,select,input[type=range],input[type=checkbox]'
        )
      ).filter((e) => !e.matches(':disabled') && e.getClientRects().length)
    if (screen !== lastScreen || (screen && cursor && !cursor.isConnected)) {
      lastScreen = screen
      if (!screen) focus()
      else {
        const items = choices()
        const preferred = shortcuts
          ? '[data-go=portal],[data-go=bag],[data-act="1"]'
          : '[data-do=cancel],[data-go=start],[data-go=proceed],.resume'
        focus(
          items.find((e) => e.matches(preferred)) ??
            items.find((e) => !e.matches('.quit,[data-do=close],.danger')) ??
            items[0]
        )
        show('方向键选择　A 确认　B 返回　LB / RB 调节选项')
      }
    }
    edges.update(pad, screen ? 'menu' : '', now, key, (code) => {
      if (code === 'bar' || code === 'KeyL' || code === 'Escape' || code === 'Tab') {
        if (shortcuts || !screen) shortcuts = !shortcuts
        else {
          key('Escape', true)
          key('Escape', false)
        }
        return
      }
      const list = choices()
      if (!list.length) return
      if (code === 'KeyK' || code === 'KeyF') {
        if (cursor && list.includes(cursor)) {
          cursor.click()
          if (shortcuts) shortcuts = false
        }
      } else if (directions.includes(code)) {
        const step = code === 'ArrowLeft' || code === 'ArrowUp' ? -1 : 1
        focus(list[(list.indexOf(cursor!) + step + list.length) % list.length])
      } else if (code === 'KeyU' || code === 'KeyH') {
        const n = code === 'KeyH' ? 1 : -1
        if (cursor instanceof HTMLSelectElement)
          cursor.selectedIndex = (cursor.selectedIndex + n + cursor.length) % cursor.length
        else if (cursor instanceof HTMLInputElement && cursor.type === 'range') cursor.stepUp(n)
        else return
        cursor.dispatchEvent(new Event('input', { bubbles: true }))
        cursor.dispatchEvent(new Event('change', { bubbles: true }))
      }
    })
  }
  requestAnimationFrame(frame)
}
