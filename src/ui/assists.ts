import { type Game, exitWait } from '../game/expedition'
import { arrows } from '../game/map'
import { roomNames } from '../data/roomTemplates'
import './assists.css'

export function assistOptions(g: Game) {
  const { autoPickup, autoDoor } = g.home.settings
  const option = (id: string, name: string, on: boolean, disabled = false) =>
    '<button type="button" data-assist="' +
    id +
    '" aria-pressed="' +
    on +
    '" ' +
    (disabled ? 'disabled' : '') +
    '><i></i>' +
    name +
    '</button>'
  return (
    option('pickup', '自动拾取', autoPickup) +
    option('door', '自动进战斗门', autoDoor !== 'off') +
    option('elite', '包含精英', autoDoor === 'elite', autoDoor === 'off')
  )
}
export function bindAssists(g: Game) {
  document.addEventListener('click', (ev) => {
    const button = (ev.target as Element).closest<HTMLButtonElement>('[data-assist]')
    if (!button || button.disabled) return
    const { autoPickup, autoDoor } = g.home.settings
    switch (button.dataset.assist) {
      case 'pickup':
        g.setAssist(!autoPickup, autoDoor)
        break
      case 'door':
        g.setAssist(autoPickup, autoDoor === 'off' ? 'fight' : 'off')
        break
      case 'elite':
        g.setAssist(autoPickup, autoDoor === 'elite' ? 'fight' : 'elite')
        break
      default:
        return
    }
    const container = button.parentElement!
    container.innerHTML = assistOptions(g)
    g.w.events.sound('ui')
  })
}
export function exitHint(g: Game, button: HTMLButtonElement) {
  const target = g.autoExit
  if (!target) {
    if (!button.hidden) button.hidden = true
    return
  }
  if (button.hidden) button.hidden = false
  const where =
    (target.from === g.index ? arrows[target.dir] + ' ' : '') + roomNames[g.rooms[target.index].type]
  const seconds = (Math.ceil(g.exitLeft / 6) / 10).toFixed(1)
  const text = g.staying ? '自动进门已暂停' : seconds + ' 秒后进入 ' + where
  if (button.firstElementChild!.textContent === text) return
  button.firstElementChild!.textContent = text
  button.lastElementChild!.textContent = g.staying ? '恢复' : '停留'
  button.style.setProperty('--progress', (100 * g.exitLeft) / exitWait + '%')
}
