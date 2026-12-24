// 所有声音都是现算的，没有一段录音。
// 没点之前一声不出；点过一下才开，随时能关。

import { speak, THIS, SLOW, LONG } from './voice.js'

let ctx, master, wet, beds = {}, clicks = [], burst, voice, chalk
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a)
export const state = { on: false, wanted: true }
export const now = () => ctx ? ctx.currentTime : 0

// ———— 底噪和环境，先在后台画好一段，首尾接上循环放

function noise(c, seconds, seed = 1, color = 0) {
  const b = c.createBuffer(1, seconds * c.sampleRate, c.sampleRate), d = b.getChannelData(0)
  let s = seed * 7919 + 1, p = 0
  for (let i = 0; i < d.length; i++) {
    s = (s * 16807) % 2147483647
    const w = s / 1073741824 - 1
    p += (w - p) * .06
    d[i] = color ? p * 3.4 * color + w * (1 - color) : w
  }
  return b
}
function chain(c, src, ...nodes) { let n = src; for (const x of nodes) { n.connect(x); n = x } return n }
const filter = (c, type, f, q = .7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n }
const gain = (c, v = 0) => { const n = c.createGain(); n.gain.value = v; return n }
const pan = (c, v = 0) => { const n = c.createStereoPanner(); n.pan.value = v; return n }

const SCENES = {
  // 傍晚的海：隔六七秒一道，先闷后散，退的时候带一点沫子
  sea(c, L) {
    const n = noise(c, 6, 3), low = noise(c, 6, 5, 1)
    const play = (b, at, len, rate = 1) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.start(at, (at * 1.7) % 5); s.stop(at + len); return s }
    chain(c, play(low, 0, L), filter(c, 'lowpass', 380), gain(c, .30), c.destination)
    for (const [t, big, side] of [[-2.5, .8, .3], [3.6, 1, -.35], [10.4, .7, .4], [16.2, 1.1, -.1], [23.4, .85, .45], [29.5, .8, .3]]) for (const w of [0, 1]) {
      const at = Math.max(0, t), body = gain(c), lp = filter(c, 'lowpass', 300), p = pan(c, side * (w ? 1 : -.4)), wash = gain(c), hp = filter(c, 'highpass', 900), lp2 = filter(c, 'lowpass', 5200), fizz = gain(c)
      const env = (g, pts) => pts.forEach(([x, v], i) => { const y = Math.max(0, t + x); i ? g.linearRampToValueAtTime(v, y) : g.setValueAtTime(v, y) })
      env(body.gain, [[0, 0], [1.4, .10 * big], [2.5, .42 * big], [3.6, .22 * big], [7.4, 0]])
      env(lp.frequency, [[0, 240], [2.5, 1500], [7, 380]])
      env(wash.gain, [[1.5, 0], [2.7, .085 * big], [4.2, .04 * big], [8, 0]])
      env(lp2.frequency, [[1.5, 3000], [2.8, 7200], [8, 2600]])
      env(fizz.gain, [[2.4, 0], [3.2, .018 * big], [8.6, 0]])
      chain(c, play(w ? n : low, at, 9, w ? .55 : .9), lp, body, p, c.destination)
      chain(c, play(n, at, 9, w ? 1 : 1.13), hp, lp2, wash, p)
      chain(c, play(n, at, 9.4, 1.31), filter(c, 'highpass', 6200), fizz, p)
    }
  },
  // 石头滩：浪撞进来，退的时候卵石一片响
  cove(c, L) {
    const n = noise(c, 6, 13), low = noise(c, 6, 15, 1), src = (b, r = 1) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = r; s.start(); return s }
    chain(c, src(low), filter(c, 'lowpass', 420), gain(c, .34), c.destination)
    for (const [t, big] of [[1, 1], [8.2, .8], [14.6, 1.1]]) {
      const g = gain(c), lp = filter(c, 'lowpass', 500), w = gain(c)
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.62 * big, t + .9); g.gain.exponentialRampToValueAtTime(.05, t + 4.2); g.gain.linearRampToValueAtTime(0, t + 6)
      lp.frequency.setValueAtTime(260, t); lp.frequency.linearRampToValueAtTime(2600, t + 1); lp.frequency.linearRampToValueAtTime(500, t + 5)
      w.gain.setValueAtTime(0, t + .5); w.gain.linearRampToValueAtTime(.12 * big, t + 1.2); w.gain.linearRampToValueAtTime(0, t + 5)
      chain(c, src(n, .7), lp, g, c.destination); chain(c, src(n, 1.1), filter(c, 'highpass', 1800), w, c.destination)
    }
    const b = c.createBuffer(2, L * c.sampleRate, c.sampleRate), l = b.getChannelData(0), r = b.getChannelData(1)
    let s = 99; const q = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (const t of [3.1, 10.2, 16.8]) for (let k = 0; k < 420; k++) {     // 卵石：每颗是一声很短的响
      const at = t + Math.pow(q(), 1.5) * 3.2, f = 700 + q() * 2600, a = (.012 + q() * .03) * (1 - (at - t) / 3.6), side = q(), i0 = at * c.sampleRate | 0, len = (.010 + q() * .02) * c.sampleRate | 0
      for (let i = 0; i < len * 4 && i0 + i < b.length; i++) { const v = Math.sin(i / c.sampleRate * 6.283 * f) * Math.exp(-i / len * 1.8) * a; l[i0 + i] += v * (1 - side); r[i0 + i] += v * side }
    }
    const p = c.createBufferSource(); p.buffer = b; chain(c, p, gain(c, 1.5), c.destination); p.start()
  },
  // 楼底下，风过杨树叶子
  leaves(c, L) {
    const n = noise(c, 6, 23), low = noise(c, 6, 25, 1)
    for (const [f, q, side, seed, level] of [[2600, .8, -.6, 1, .105], [4200, .9, .5, 2, .08], [1500, .7, .1, 3, .07]]) {
      const s = c.createBufferSource(); s.buffer = n; s.loop = true; s.playbackRate.value = .8 + seed * .13; s.start()
      const g = gain(c), flick = gain(c, 1); let k = seed * 31; const q2 = () => (k = (k * 16807) % 2147483647) / 2147483647
      for (let t = 0; t < L; t += .09) { const gust = .35 + .65 * Math.pow(.5 + .5 * Math.sin(t * 6.283 / L * 3 + seed * 1.1), 2); g.gain.linearRampToValueAtTime(level * gust * (.25 + 1.5 * q2() * q2()), t) }
      chain(c, s, filter(c, 'bandpass', f, q), g, flick, pan(c, side), c.destination)
    }
    const s = c.createBufferSource(); s.buffer = low; s.loop = true; s.start(); chain(c, s, filter(c, 'lowpass', 160), gain(c, .06), c.destination)
  },
  // 九月半夜的虫子，三只，一只近两只远
  night(c, L) {
    const b = c.createBuffer(2, L * c.sampleRate, c.sampleRate), l = b.getChannelData(0), r = b.getChannelData(1), R = c.sampleRate
    let s = 7; const q = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (const [f, rate, many, rest, side, a] of [[4350, 58, 5, .62, .25, .105], [3980, 44, 3, 1.05, .82, .05], [4800, 72, 22, 1.9, .1, .026]]) {
      for (let t = .1 + q() * .5; t < L - 1; t += many / rate + rest * (.8 + q() * .5)) for (let k = 0; k < many; k++) {
        const i0 = (t + k / rate) * R | 0, len = R / rate * .62 | 0, v0 = a * (.55 + .45 * Math.sin((k + .5) / many * 3.14)), d = f * (1 + (q() - .5) * .006)
        for (let i = 0; i < len; i++) { const v = Math.sin(i / R * 6.283 * d) * Math.sin(i / len * 3.14) * v0; l[i0 + i] += v * (1 - side); r[i0 + i] += v * side }
      }
    }
    const p = c.createBufferSource(); p.buffer = b; p.connect(c.destination); p.start()
    const n = c.createBufferSource(); n.buffer = noise(c, 6, 35, 1); n.loop = true; n.start(); chain(c, n, filter(c, 'lowpass', 140), gain(c, .05), c.destination)
  },
}
const LENGTH = { sea: 27, cove: 19, leaves: 16, night: 14 }

async function bake(name) {      // 后台画一段，尾巴叠到开头上，循环时听不出接口
  const L = LENGTH[name], lap = 2.4, rate = 32000, c = new OfflineAudioContext(2, (L + lap) * rate, rate)
  SCENES[name](c, L + lap)
  const b = await c.startRendering(), out = new AudioBuffer({ length: L * rate, numberOfChannels: 2, sampleRate: rate })
  for (const k of [0, 1]) {
    const a = b.getChannelData(k), o = out.getChannelData(k), n = lap * rate
    o.set(a.subarray(0, o.length))
    for (let i = 0; i < n; i++) { const u = i / n; o[i] = a[i] * Math.sin(u * 1.5708) + a[o.length + i] * Math.cos(u * 1.5708) }
  }
  return out
}

// ———— 快门。两声：开、合；中间隔着那张照片真正的曝光时间

function clack(rate, seed, close) {
  const n = rate * .16 | 0, d = new Float32Array(n); let s = seed * 733 + 5, hp = 0, last = 0
  const q = () => (s = (s * 16807) % 2147483647) / 1073741824 - 1, det = 1 + q() * .05
  for (let i = 0; i < n; i++) {
    const t = i / rate, w = q(); hp = .72 * (hp + w - last); last = w
    d[i] = hp * (Math.exp(-t * 900) * .9 + Math.exp(-Math.abs(t - .009) * 700) * .45 + Math.exp(-t * 90) * .05)
      + Math.sin(6.283 * (close ? 148 : 182) * det * t) * Math.exp(-t * 62) * .5
      + (Math.sin(6.283 * 1870 * det * t) * .10 + Math.sin(6.283 * 3140 * det * t) * .07 + Math.sin(6.283 * 5230 * det * t) * .04) * Math.exp(-t * 130)
  }
  return d
}
const buffer = (d, rate = ctx.sampleRate) => { const b = ctx.createBuffer(1, d.length, rate); b.copyToChannel(d, 0); return b }

function play(b, { at = 0, to = master, level = 1, side = 0, rate = 1, send = 0 } = {}) {
  if (!state.on || !b) return
  const s = ctx.createBufferSource(), g = gain(ctx, level), p = pan(ctx, side), t = ctx.currentTime + at
  s.buffer = b; s.playbackRate.value = rate; chain(ctx, s, g, p, to)
  if (send) { const w = gain(ctx, send); p.connect(w); w.connect(wet) }
  s.start(t)
  return s
}
export function shutter(exposure = 1 / 200, { at = 0, level = .9, side = 0 } = {}) {
  if (!state.on) return
  const v = Math.random() * clicks.length / 2 | 0
  play(clicks[v * 2], { at, level, side, send: .05, rate: rnd(.97, 1.03) })
  play(clicks[v * 2 + 1], { at: at + .052 + exposure, level: level * .85, side, send: .05, rate: rnd(.97, 1.03) })
}

// 一面墙的快门：两千零四十三下，按真实的先后疏密，先混成一条
export function mixBurst(times, long) {
  if (!ctx) return
  const rate = ctx.sampleRate, n = (long + 1) * rate | 0, b = ctx.createBuffer(2, n, rate), l = b.getChannelData(0), r = b.getChannelData(1)
  const src = clicks.map(c => c.getChannelData(0)); let s = 41; const q = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < times.length; i++) {
    const thick = times[Math.min(times.length - 1, i + 6)] - times[Math.max(0, i - 6)], rateNow = 12 / Math.max(.02, thick)
    const a = .55 / Math.sqrt(1 + rateNow / 14), side = .5 + (q() - .5) * Math.min(1, rateNow / 30), i0 = times[i] * rate | 0
    for (const [k, off] of [[0, 0], [1, .055 * rate | 0]]) { const d = src[(q() * src.length / 2 | 0) * 2 + k], step = .72 + q() * .62, m = Math.min(rateNow > 90 ? 2200 : d.length, d.length / step - 2 | 0); for (let j = 0; j < m && i0 + off + j < n; j++) { const x = j * step, h = x | 0, v = (d[h] + (d[h + 1] - d[h]) * (x - h)) * a; l[i0 + off + j] += v * (1 - side); r[i0 + off + j] += v * side } }     // 每一下快慢高低都差一点，叠多了才不会嗡成一个音
  }
  burst = b
}
let bursting
export function playBurst(from = 0) {
  stopBurst()
  if (!state.on || !burst) return
  const s = ctx.createBufferSource(), g = gain(ctx, .8); s.buffer = burst; chain(ctx, s, g, master); s.start(0, from); bursting = [s, g]
}
export function stopBurst(fade = .15) { if (!bursting) return; const [s, g] = bursting; bursting = null; g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); s.stop(ctx.currentTime + fade * 2) }

// ———— 环境声：要哪段、多响、多久到

export function bed(name, level, seconds = 1.5) {
  const b = beds[name] ??= { level: 0 }
  b.level = level
  if (!ctx || !b.gain) return
  b.gain.gain.cancelScheduledValues(ctx.currentTime)
  b.gain.gain.setTargetAtTime(level, ctx.currentTime, Math.max(.004, seconds / 3))
}
export function hush(seconds = .02) { for (const k in beds) bed(k, 0, seconds) }

// ———— 零碎的

export function chalkAt(speed) { if (chalk) chalk.gain.setTargetAtTime(state.on ? Math.min(.16, speed) : 0, ctx.currentTime, .012) }
export const key = (side = rnd(-.8, .8), level = .3) => play(clicks.keys?.[Math.random() * 6 | 0], { level: level * rnd(.5, 1), side, rate: rnd(.85, 1.15), send: .12 })
export function knock(f = 110, level = .5, side = 0) {
  if (!state.on) return
  const t = ctx.currentTime, o = ctx.createOscillator(), g = gain(ctx, 0), p = pan(ctx, side)
  o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f, t + .05); g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(.001, t + .22)
  chain(ctx, o, g, p, master); o.start(t); o.stop(t + .25)
}
export function tone(f, { level = .1, at = 0, hold = 5, side = 0 } = {}) {      // 一个月亮一个音，敲得很轻，拖得很长
  if (!state.on) return
  const t = ctx.currentTime + at, p = pan(ctx, side), w = gain(ctx, .8); p.connect(master); p.connect(w); w.connect(wet)
  for (const [m, a, d] of [[1, 1, 1], [2.003, .22, .6], [3.01, .10, .35], [.5, .18, 1.2]]) {
    const o = ctx.createOscillator(), g = gain(ctx, 0); o.frequency.value = f * m
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level * a, t + .02); g.gain.setTargetAtTime(level * a * .42, t + .05, .35); g.gain.setTargetAtTime(0, t + hold * d, 1.1)
    chain(ctx, o, g, p); o.start(t); o.stop(t + hold * d + 6)
  }
}
export function drop(size = .5, side = 0) {      // 一滴水：气泡的音越来越高
  if (!state.on) return
  const t = ctx.currentTime, p = pan(ctx, side), w = gain(ctx, .5); p.connect(master); p.connect(w); w.connect(wet)
  for (const [d, f, a] of [[0, 520 - size * 180, .16], [.055, 760 - size * 200, .09], [.12, 980 - size * 200, .04]]) {
    const o = ctx.createOscillator(), g = gain(ctx, 0); o.frequency.setValueAtTime(f, t + d); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + d + .07)
    g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(a * (.5 + size), t + d + .006); g.gain.exponentialRampToValueAtTime(.0004, t + d + .14); chain(ctx, o, g, p); o.start(t + d); o.stop(t + d + .16)
  }
}
export function grain(seconds = .7, level = .1) {   // 画面从噪点里出来
  if (!state.on) return
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = filter(ctx, 'bandpass', 5200, .8), g = gain(ctx, level); s.buffer = clicks.hiss; s.loop = true
  for (let i = 0; i <= 9; i++) { f.frequency.setValueAtTime(6400 * Math.pow(.72, i), t + seconds * i / 10); g.gain.setValueAtTime(level * (1 - i / 11), t + seconds * i / 10) }
  g.gain.linearRampToValueAtTime(0, t + seconds); chain(ctx, s, f, g, master); s.start(t); s.stop(t + seconds + .05)
}

// 说话的嘴。每隔 every 秒说一遍；offset 是声音比嘴晚多少秒（负的就是早）
let saying
export function say(every, offset, line = 'this') {
  hushVoice()
  if (!state.on || !voice) return
  const g = gain(ctx, .5), w = gain(ctx, .07), start = ctx.currentTime + .08
  g.connect(master); g.connect(w); w.connect(wet)
  saying = { g, start, every, offset, line: voice[line], next: 0, live: [] }; feed()
  return () => ctx.currentTime - start - (ctx.outputLatency || ctx.baseLatency || 0)     // 嘴照着这个钟走，扣掉喇叭的延迟
}
function feed() {
  if (!saying) return
  const s = saying
  while (s.start + s.next * s.every + s.offset < ctx.currentTime + 1.2) {
    const t = s.start + s.next++ * s.every + s.offset, n = ctx.createBufferSource(); n.buffer = s.line; n.connect(s.g)
    if (t >= ctx.currentTime) n.start(t); else if (ctx.currentTime - t < LONG) n.start(0, ctx.currentTime - t)
    s.live.push(n); if (s.live.length > 4) s.live.shift()
  }
  s.timer = setTimeout(feed, 250)
}
export function hushVoice() { if (!saying) return; clearTimeout(saying.timer); saying.g.gain.setTargetAtTime(0, ctx.currentTime, .015); saying.live.forEach(n => { try { n.stop(ctx.currentTime + .1) } catch {} }); saying = null }

// ———— 开和关

export async function wake() {
  state.wanted = true
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' })
    const squeeze = ctx.createDynamicsCompressor(); squeeze.threshold.value = -14; squeeze.ratio.value = 5; squeeze.attack.value = .004; squeeze.release.value = .18
    master = gain(ctx, 0); chain(ctx, master, squeeze, ctx.destination)
    // 一间不大的空屋子
    const rate = ctx.sampleRate, ir = ctx.createBuffer(2, rate * 2.6, rate); for (const k of [0, 1]) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / rate; lp += ((Math.random() * 2 - 1) - lp) * (.55 * Math.exp(-t * 1.4) + .06); d[i] = lp * Math.exp(-t * 2.4) * (t < .012 ? t / .012 : 1) } }
    const room = ctx.createConvolver(); room.buffer = ir; wet = gain(ctx, .7); chain(ctx, wet, room, master)
    for (let i = 0; i < 12; i++) clicks.push(buffer(clack(rate, i + 3, i % 2)))
    clicks.hiss = noise(ctx, 1.5, 77)
    clicks.keys = [0, 1, 2, 3, 4, 5].map(i => { const n = rate * .05 | 0, d = new Float32Array(n); let s = i * 91 + 17, lp = 0; for (let k = 0; k < n; k++) { s = (s * 16807) % 2147483647; const t = k / rate, w = s / 1073741824 - 1; lp += (w - lp) * .5; d[k] = lp * (Math.exp(-t * 420) + .3 * Math.exp(-Math.abs(t - .014) * 500)) + Math.sin(6.283 * (310 + i * 34) * t) * Math.exp(-t * 170) * .35 } return buffer(d) })
    voice = { this: buffer(speak(rate, THIS)), slow: buffer(speak(rate, SLOW)) }
    const paper = ctx.createBufferSource(), rough = noise(ctx, 1.1, 51), d = rough.getChannelData(0); for (let i = 0, a = 1; i < d.length; i++) { if (i % 300 === 0) a = .3 + Math.random(); d[i] *= a }
    paper.buffer = rough; paper.loop = true; chalk = gain(ctx, 0); chain(ctx, paper, filter(ctx, 'bandpass', 3100, .9), chalk, master); paper.start()
    for (const name of Object.keys(SCENES)) bake(name).then(b => {
      const s = ctx.createBufferSource(), g = gain(ctx, 0); s.buffer = b; s.loop = true; chain(ctx, s, g, master); s.start(0, 0)
      beds[name] = { gain: g, level: beds[name]?.level || 0 }; bed(name, beds[name].level, 1.6)
    })
    document.addEventListener('visibilitychange', () => { if (!state.on) return; document.hidden ? ctx.suspend() : ctx.resume() })
  }
  await ctx.resume()
  state.on = true
  master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(.9, ctx.currentTime, .05)
  dispatchEvent(new Event('sound'))
}
export function mute() {
  state.wanted = false
  if (!ctx) return
  master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, .06)
  hushVoice(); stopBurst()
  state.on = false; dispatchEvent(new Event('sound'))
}
export const _bake = bake     // 只给检查声音用
