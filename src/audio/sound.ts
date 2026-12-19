import { Music } from './music'
import { Mix, levels } from './mix'
import { contact, type Contact } from './foley'
import type { Hit } from '../game/damage'

/** The output and the score belong to the page, not to a particular fight. */
export class Sound {
  private ctx?: AudioContext
  private mix?: Mix
  private score?: Music
  private silenceTimer?: number
  private hits: Contact[] = []
  private paused = false
  private hidden = false
  private region = 1
  private boss = false
  scene(region: number, boss = false) {
    this.region = region
    this.boss = boss
    if (this.score) {
      this.score.region = region
      this.score.boss = boss
    }
  }
  muted = false
  musicEnabled = true
  bgm = levels.bgm
  sfx = levels.sfx

  unlock() {
    if (typeof AudioContext === 'undefined') return
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext({ latencyHint: 'interactive' })
      } catch {
        return
      }
      this.mix = new Mix(this.ctx, this.ctx.destination)
      this.score = new Music(this.ctx, this.mix.score)
      this.scene(this.region, this.boss)
      this.mix.master.gain.value = this.muted ? 0 : 0.82
      this.mix.score.gain.value = 0
      this.apply()
    }
    if (!this.hidden && this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
  }
  private apply() {
    if (!this.ctx || !this.mix || !this.score) return
    const t = this.ctx.currentTime
    const ramp = (a: AudioParam, value: number, duration: number) => {
      a.cancelScheduledValues(t)
      a.setTargetAtTime(value, t, duration)
    }
    ramp(this.mix.master.gain, this.muted ? 0 : 0.82, 0.007)
    ramp(this.mix.effects.gain, this.sfx * 0.0058, 0.012)
    const music = this.musicEnabled && this.bgm > 0 && !this.muted
    ramp(this.mix.score.gain, music ? (this.bgm / 100) * (this.paused ? 0.35 : 1) : 0, music ? 0.055 : 0.016)
    window.clearTimeout(this.silenceTimer)
    if (music) this.score.start()
    else this.silenceTimer = window.setTimeout(() => this.score?.stop(), 150)
  }
  setMuted(value: boolean) {
    this.muted = value
    this.apply()
  }
  setMusic(value: boolean) {
    this.musicEnabled = value
    this.apply()
  }
  setLevels(sfx: number, bgm: number) {
    this.sfx = sfx
    this.bgm = bgm
    this.apply()
  }
  setPaused(value: boolean) {
    if (this.paused !== value) {
      this.paused = value
      this.apply()
    }
  }
  setHidden(hidden: boolean) {
    this.hidden = hidden
    if (!this.ctx) return
    if (hidden) void this.ctx.suspend().catch(() => {})
    else void this.ctx.resume().catch(() => {})
  }
  play(id: string) {
    if (!this.muted && !this.hidden && this.sfx) this.mix?.play(id)
  }
  impact(hit: Hit, screenX: number) {
    if (this.muted || this.hidden || !this.sfx || !this.mix) return
    this.hits.push(contact(hit, Math.min(0.45, Math.max(-0.45, (screenX - 0.5) * 0.92))))
  }
  flush() {
    if (!this.hits.length) return
    this.mix?.contacts(this.hits)
    this.hits.length = 0
  }
}
