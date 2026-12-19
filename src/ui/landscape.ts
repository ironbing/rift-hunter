import './landscape.css'

import { type Turn, landscapeTurn } from './touchGeometry'

type MobileScreen = ScreenOrientation & { lock?: (orientation: 'landscape') => Promise<void> }

/** The physical safe area is applied before rotation so the notch always stays outside the pad. */
export function landscape(release: () => void, changed: () => void) {
  const coarse = matchMedia('(pointer: coarse)')
  const noHover = matchMedia('(hover: none)')
  const fit = document.getElementById('screenfit')!
  const field = document.getElementById('playfield')!
  const note = document.getElementById('rotationNote')!
  let mobile = false,
    turn: Turn = 0,
    reverse = false,
    lastSize = '',
    timer = 0
  let locked = false
  const announce = (text: string) => {
    note.textContent = text
    note.hidden = false
    window.clearTimeout(timer)
    timer = window.setTimeout(() => (note.hidden = true), 2200)
  }
  function layout() {
    const next = coarse.matches || (navigator.maxTouchPoints > 0 && noHover.matches)
    document.body.classList.toggle('touch-layout', next)
    const w = fit.clientWidth,
      h = fit.clientHeight
    const rotation = next ? landscapeTurn(w, h, reverse) : 0
    const key = [w, h, rotation, next, !!document.fullscreenElement].join('/')
    if (lastSize === key) return
    lastSize = key
    release()
    mobile = next
    turn = rotation
    field.dataset.turn = String(turn)
    note.hidden = true
    changed()
  }
  function flip() {
    if (!turn) return
    reverse = !reverse
    layout()
  }
  function unlock() {
    if (!locked) return
    locked = false
    try {
      screen.orientation?.unlock?.()
    } catch {
      /* The browser may have already released the lock. */
    }
  }
  async function fullscreen() {
    if (document.fullscreenElement) {
      unlock()
      try {
        await document.exitFullscreen()
      } catch {
        announce('可用系统返回键退出全屏')
      }
      return
    }
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    } catch {
      announce('此浏览器未开启全屏，可直接横握游玩')
      return
    }
    const orientation = screen.orientation as MobileScreen | undefined
    if (mobile && document.fullscreenElement && orientation?.lock) {
      try {
        await orientation.lock('landscape')
        locked = true
        if (!document.fullscreenElement) unlock()
      } catch {
        /* Keep rotating the game itself when the browser declines native rotation. */
      }
    }
    layout()
  }
  const observe = new ResizeObserver(layout)
  observe.observe(fit)
  for (const source of [coarse, noHover]) source.addEventListener('change', layout)
  window.addEventListener('resize', layout)
  window.addEventListener('pagehide', unlock)
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) unlock()
    layout()
  })
  // setupTouch reads this state in its first update, after construction.
  return {
    get mobile() {
      return mobile
    },
    get turn() {
      return turn
    },
    flip,
    layout,
    fullscreen,
  }
}
