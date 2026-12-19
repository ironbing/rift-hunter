import { assistOptions } from './ui/assists'
import Phaser from 'phaser'
import './style.css'
import { Game } from './game/expedition'
import { animateRoster } from './ui/roster'
import { load, persist, saveKey } from './game/storage'
import { setupGamepad } from './ui/gamepad'
import { setupTouch } from './ui/touch'
import { Interface } from './ui/interface'
import { debugEnabled, debugKey } from './game/debug'
import { World, clamp } from './game/world'
import { keymap } from './game/input'
import { feel as F } from './data/feel'
import { Sound } from './audio/sound'
import { levels } from './audio/mix'
import { Renderer } from './art/renderer'
import { Effects } from './art/effects'
import { drawActor } from './art/actors'
import { drawMark } from './art/icons'
import './ui/mobilePanels.css'

const el = (id: string) => document.getElementById(id)!
const button = (act: string) => document.querySelector<HTMLButtonElement>('nav [data-act="' + act + '"]')!
const sound = new Sound()
const world = new World()
// Check before load() migrates a previous edition to the new slot.
let first = true
try {
  first = !localStorage.getItem(saveKey)
} catch {}
const game = new Game(world, load())
const view = new Interface(game)
let renderer: Renderer | undefined
game.onSave = () => {
  game.saved = persist(game.home)
}
game.onScreen = () => {
  carry = 0
  view.open()
}
game.onChange = () => {
  touch.clear()
  sound.scene(game.mode === 'training' ? 1 : game.chapter, game.room?.type === 'boss')
  view.scene()
  if (renderer) connect()
}
let paused = false,
  help = false,
  tuning = false,
  carry = 0
const defaults = { ...world.tuning, buffer: F.input.buffer }
const stepMs = 1000 / F.hz
function resize() {
  const w = innerWidth,
    h = innerHeight,
    full = !!document.fullscreenElement
  const margin = full ? 0 : 32,
    needed = full ? 0 : 106
  const fit = Math.min((w - margin) / F.width, (h - needed) / F.height)
  let scale = Math.floor(fit)
  if (scale < 2) scale = Math.min(2, fit)
  if (w >= 960 && w < 992 && h >= 653) scale = 2
  const compact = full || h < 435
  if (compact) scale = Math.min(w / F.width, h / F.height)
  if (compact && scale >= 2) scale = Math.floor(scale)
  const width = Math.max(280, Math.floor(F.width * scale))
  el('shell').style.width = width + 'px'
  const s = clamp(width / 960, 0.68, 1.46)
  el('shell').style.setProperty('--s', String(Math.min(s, Math.max(0.72, (h - (width * 9) / 16 - 4) / 130))))
  document.body.classList.toggle('tight', h - (width * 9) / 16 < 150 * s)
  document.body.classList.toggle('compact', compact)
  button('full').classList.toggle('active', full)
}
function decorations() {
  const mark = el('mark') as HTMLCanvasElement
  drawMark(mark.getContext('2d')!)
  document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href = mark.toDataURL()
  const kinds = ['goblin', 'archer', 'elite'] as const
  document.querySelectorAll<HTMLCanvasElement>('.summon canvas').forEach((canvas, i) => {
    const c = canvas.getContext('2d')!
    c.imageSmoothingEnabled = false
    c.translate(12, [34, 42, 45][i])
    c.scale(0.78, 0.78)
    drawActor(c, kinds[i], 'idle', 0, 1, false, false)
  })
}
function connect() {
  const r = renderer!
  r.w = world
  const fx = (r.fx = new Effects(world))
  world.events = {
    sound: (id) => sound.play(id),
    impact: (h) => {
      fx.impact(h)
      sound.impact(h, (h.target.x - world.cam) / F.width)
    },
    dust: (x, y, b) => fx.dust(x, y, b),
    echo: (a) => fx.echo(a),
  }
  r.draw()
  if (debugEnabled) Object.assign(window, { training: world, journey: game })
}
function audioButtons() {
  const music = button('music'),
    master = button('sound')
  const on = sound.musicEnabled && sound.bgm > 0
  music.title = on ? '关闭配乐 (B)' : '开启配乐 (B)'
  music.classList.toggle('active', !on)
  music.setAttribute('aria-pressed', String(on))
  master.title = sound.muted ? '恢复声音 (M)' : '全部静音 (M)'
  master.classList.toggle('active', sound.muted)
  master.setAttribute('aria-pressed', String(sound.muted))
  document.querySelector<HTMLElement>('.touchSound [data-act=music]')!.textContent = on
    ? '关闭配乐'
    : '开启配乐'
  document.querySelector<HTMLElement>('.touchSound [data-act=sound]')!.textContent = sound.muted
    ? '恢复声音'
    : '全部静音'
}
function audioSettings() {
  for (const id of ['sfx', 'bgm'] as const) {
    const slider = el(id) as HTMLInputElement
    slider.value = String(sound[id])
    slider.nextElementSibling!.textContent = sound[id] + '%'
    slider.oninput = () => {
      const level = slider.valueAsNumber
      if (id === 'bgm' && level > 0 && !sound.musicEnabled) sound.setMusic(true)
      sound.setLevels(id === 'sfx' ? level : sound.sfx, id === 'bgm' ? level : sound.bgm)
      slider.nextElementSibling!.textContent = level + '%'
      audioButtons()
    }
    if (id === 'sfx') slider.onchange = () => sound.play('swing')
  }
}
function settings() {
  audioSettings()
  el('assistSettings').hidden = game.mode === 'training'
  el('assistSettings').innerHTML = assistOptions(game)
  const values = { ...world.tuning, buffer: F.input.buffer }
  for (const id of Object.keys(values) as (keyof typeof values)[]) {
    const input = el(id) as HTMLInputElement
    input.value = String(values[id])
    input.nextElementSibling!.textContent =
      id === 'buffer'
        ? Math.round(values.buffer * stepMs) + ' ms'
        : id === 'shake'
          ? values.shake + '%'
          : values[id] + ' 帧'
    input.oninput = () => {
      if (id === 'buffer') F.input.buffer = input.valueAsNumber
      else world.tuning[id] = input.valueAsNumber
      settings()
    }
  }
  const flags = [world.debug, world.god, world.free, world.fury === F.damage.maxFury, world.slow]
  document.querySelectorAll('#switches button').forEach((b, i) => b.classList.toggle('active', flags[i]))
}
function overlay() {
  world.input.clear()
  carry = 0
  sound.setPaused(paused && !tuning)
  el('veil').hidden = !(paused || help || tuning)
  el('pausePane').hidden = !paused || help || tuning
  el('tune').hidden = !tuning
  button('tune').classList.toggle('active', tuning)
  if (tuning) settings()
  el('help').hidden = !help
  el('record').textContent = '最高连击 ' + world.best + '　·　累计伤害 ' + world.total
  button('pause').classList.toggle('active', paused)
  button('help').classList.toggle('active', help)
}
function action(id: string) {
  if (!renderer || ((game.ui || game.transitionTime) && !['full', 'sound', 'music'].includes(id))) return
  if (id === 'sound') {
    sound.setMuted(!sound.muted)
    audioButtons()
    if (!sound.muted) sound.play('ui')
  } else if (id === 'music') {
    if (!sound.bgm) {
      sound.setLevels(sound.sfx, levels.bgm)
      sound.setMusic(true)
    } else sound.setMusic(!sound.musicEnabled)
    audioButtons()
    if (tuning) audioSettings()
  } else if (id === 'full') {
    if (touch.display.mobile) void touch.display.fullscreen()
    else if (document.fullscreenElement) void document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => world.tell('当前窗口不支持全屏'))
  } else if (id === 'help') {
    tuning = false
    help = !help
    overlay()
  } else if (id === 'tune') {
    help = false
    tuning = !tuning
    overlay()
  } else if (id === 'defaults') {
    const { buffer, ...tune } = defaults
    world.tuning = tune
    F.input.buffer = buffer
    sound.setLevels(levels.sfx, levels.bgm)
    sound.setMusic(true)
    audioButtons()
    world.debug = world.slow = world.free = world.god = false
    settings()
  } else if (id === 'pause') {
    if (help || tuning) help = tuning = false
    else paused = !paused
    overlay()
  } else if (id === 'back') {
    paused = help = tuning = false
    overlay()
    if (game.mode === 'training') game.camp()
    else if (game.mode === 'run') game.open('forfeit')
  } else if (id === 'reset') {
    if (paused || help || tuning) return
    if (game.mode === 'camp') return game.open('settings')
    if (game.mode === 'run') return game.open('forfeit')
    const { god, debug, free, slow } = world
    game.training()
    Object.assign(world, { god, debug, free, slow })
    sound.play('ui')
  } else if (game.mode === 'training') {
    if (tuning && /^F[1-5]$/.test(id)) {
      world.control(id)
      settings()
    } else if (!paused && !help && !tuning) world.control(id)
  }
}
const shortcuts: Record<string, string> = {
  Escape: 'pause',
  KeyM: 'sound',
  KeyB: 'music',
  KeyV: 'help',
  KeyP: 'pause',
  KeyT: 'tune',
  KeyZ: 'full',
}
function key(e: KeyboardEvent, down: boolean) {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
    if (!tuning && game.ui && e.code !== 'Escape') return
    if (tuning && e.code.startsWith('Arrow')) return
  }
  const code = e.code,
    training = game.mode === 'training',
    run = game.mode === 'run'
  const cmd = shortcuts[code],
    move = keymap[code],
    fn = /^F([1-9]|1[012])$/.test(code)
  if (
    !(
      cmd ||
      move ||
      (fn && ((training && code.length === 2 && Number(code[1]) <= 5) || debugEnabled)) ||
      ['KeyC', 'KeyF', 'KeyG', 'KeyQ', 'KeyR', 'Tab', 'Enter', 'NumpadEnter'].includes(code) ||
      /^(Digit|Numpad)[0-4]$/.test(code)
    )
  )
    return
  e.preventDefault()
  if (!down) {
    if (move) world.input.change(move, false, world.tick)
    return
  }
  if (e.repeat || !renderer) return
  sound.unlock()
  if (cmd === 'sound' || cmd === 'music' || cmd === 'full') return action(cmd)
  if (game.ui) return view.key(code)
  if (game.ending) return
  if (game.transition) {
    if (move) world.input.change(move, true, world.tick)
    return
  }
  if (cmd) return action(cmd)
  if (training && code === 'Tab') return action('help')
  if (training && fn) return action(code)
  if (paused || help || tuning) return
  if (code === 'KeyC' && !run) return game.open('heroes')
  if (move) return world.input.change(move, true, world.tick)
  if (training) {
    if (code === 'KeyR') action('reset')
    else if (code === 'KeyF') action('full')
    else if (/^(Digit|Numpad)[0-3]$/.test(code)) action(code.slice(-1))
    return
  }
  if (fn && debugEnabled) return debugKey(game, code)
  if (code === 'Tab') game.open(run ? 'bag' : 'warehouse')
  else if (code === 'KeyF') game.interact()
  else if (code === 'KeyG' && run) game.interact(true)
  else if (code === 'KeyQ' && run) game.open('map')
  else if (code === 'KeyR' && run) game.potion()
  else if ((code === 'Enter' || code === 'NumpadEnter') && !run)
    game.open(game.home.overflow.length ? 'overflow' : 'portal')
}
window.addEventListener('keydown', (e) => key(e, true))
window.addEventListener('keyup', (e) => key(e, false))
window.addEventListener('blur', () => {
  world.input.clear()
  if (
    !game.ui &&
    !game.ending &&
    (world.enemies > 0 || (game.mode === 'run' && (!game.room.clear || (game.autoExit && !game.staying)))) &&
    !paused &&
    !help &&
    !tuning
  ) {
    paused = true
    overlay()
  }
})
document.addEventListener('pointerdown', () => sound.unlock())
document.addEventListener('visibilitychange', () => sound.setHidden(document.hidden))
document.querySelectorAll<HTMLButtonElement>('button[data-act]').forEach((b) =>
  b.addEventListener('click', () => {
    b.blur()
    action(b.dataset.act!)
  })
)
el('veil').addEventListener('click', (e) => {
  if (e.target === el('veil')) action('pause')
})
window.addEventListener('resize', resize)
document.addEventListener('fullscreenchange', resize)
decorations()
resize()

const touch = setupTouch(game)
class Adventure extends Phaser.Scene {
  create() {
    const surface = this.textures.createCanvas('arena', F.width, F.height)!
    this.add.image(0, 0, surface).setOrigin(0)
    renderer = new Renderer(surface.getContext(), world, game)
    game.onChange()
    if (!game.ui && first) game.open('heroes')
    else game.onScreen()
  }
  update(_time: number, delta: number) {
    if (game.ui === 'heroes') animateRoster(view.root, _time)
    if (document.hidden || paused || help || tuning || game.ui || !renderer) return
    carry += Math.min(100, delta) * (world.slow ? F.slow : 1)
    if (carry < stepMs) return
    while (carry >= stepMs && !game.ui) {
      carry -= stepMs
      renderer.fx.step()
      game.step()
      sound.flush()
    }
    view.tick()
    touch.draw()
    renderer.draw()
  }
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: F.width,
  height: F.height,
  parent: 'game',
  scene: Adventure,
  pixelArt: true,
  roundPixels: true,
  transparent: false,
  backgroundColor: '#171122',
  audio: { noAudio: true },
  input: { keyboard: false, mouse: false, touch: false, gamepad: false },
  fps: { target: 60, smoothStep: false },
  banner: false,
})
setupGamepad()
