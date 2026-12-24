// 学校，四页。天黑，亮灯，推到塔尖那颗星；月亮从叶子后面过来，看的人自己按。
// 然后是没挑的那一回：八个月亮，全留着了。

import { paint, photos, load, cover, view, canvas as stage } from '../stage.js'
import { ring, words, writer, fit } from '../pencil.js'
import * as sound from '../sound.js'
import { $, clamp, span, ease, mix, show, tell, want, cut, keep, still, follow } from '../app.js'

const DUSK = 5464 / 3070, MOON = 4882 / 3254, TRAIL = 2200 / 1476
const STAR = [.5059, .4111], TIP = [.4813, .2551], MINE = [.47996, .1719], SIZE = .02192       // 航拍里的星；长焦里的星；我按下时月亮在哪；月亮小图的半宽
const A_MIN = .0395 / 2.3, FALL = .42                   // 一分钟走多远；一边走一边往下落多少
const TRACK = [[-1, -1], [.4, .36], [1.4, 2.45], [2.4, 3.6], [2.42, 4.95], [3.4, 5.87], [3.42, 7.2], [3.7, 7.62], [4.7, 8.62]]      // 左边是滚了几屏，右边是演到几。四页停在 .4、1.4、2.4、3.4
const NOTES = [587.33, 493.88, 440, 369.99, 329.63, 293.66, 246.94, 220]

export default el => {
  const say = Object.fromEntries([...el.querySelectorAll('[data-s]')].map(n => [n.dataset.s, n])), hint = $('[data-hint]', el), gap = $('[data-gap]', el)
  const ink = $('.ink', el), pen = writer(ink, { seed: 19 })
  let time = 0, state = 'wait', mine = 0, yours = null, black = 0, since = 0, inkOn = false, part = 0, trail = -1, rung = 0, rungAt = 0, y = 0, missed = 0, closed = false, rush = false

  const first = () => { const r = cover(MOON, TIP[0], .30); return Math.max(.285, (view.w * .07 - r[0]) / r[2]) }          // 月亮从哪儿出来：叶子后面，手机上就从屏幕边上
  const last = () => { const r = cover(MOON, TIP[0], .30); return Math.min(13, ((view.w - r[0]) / r[2] + .0197 - MINE[0]) / A_MIN) }          // 走到哪儿算过了；手机上出了屏幕就算，不然按下去看不见自己那个
  const reset = () => { state = 'go'; time = -(MINE[0] - first()) / A_MIN; yours = null; mine = 0; part = 0; if (inkOn) { pen.clear(); inkOn = false } }
  const where = m => { const u = MINE[0] + m * A_MIN; return [u, MINE[1] + (u - MINE[0]) * FALL] }
  const long = m => { const s = Math.round(Math.abs(m) * 60), a = Math.floor(s / 60), b = s % 60; return (a ? `\u00a0${a}\u00a0分` : '') + (b ? `\u00a0${b}\u00a0秒` : a ? '钟' : '') }

  function press() {
    const [u, v] = yours = where(time), d = time; state = 'got'; since = 0; black = 1; cut.now = true; sound.shutter(1 / 100)
    gap.textContent = Math.abs(d) < .12 ? '咱俩按在同一下了。' : `${d < 0 ? '左' : '右'}边那个是你按的，塔尖正上头那个是我按的，隔了${long(d)}。`
  }
  function draw() {       // 两个圈，两个字
    const r = cover(MOON, TIP[0], .30), spot = ([u, v]) => [r[0] + u * r[2], r[1] + v * r[3]], R = Math.max(26, r[2] * .0197 * 1.5), a = spot(yours), b = spot(MINE), s = Math.max(30, R * .86), near = Math.abs(yours[0] - MINE[0]) < .06, side = yours[0] < MINE[0] ? -1 : 1, edge = a[0] + side * (R + s * 1.3)
    const you = edge < 6 || edge > view.w - 6 ? [clamp(a[0], s * .7, view.w - s * .7), a[1] + R + s * .8] : [a[0] + side * (R + s * .75), a[1] + (near ? -s * .2 : 0)]       // 手机上贴着边，旁边写不下，就写到底下
    fit(ink, view.w, view.h); pen.clear(); inkOn = true
    pen.set([...ring(...a, R, R, { seed: 6, width: Math.max(3.6, R * .1) }), ...words('你', ...you, s, { seed: 3 }), ...ring(...b, R * 1.06, R * 1.06, { seed: 15, width: Math.max(3.6, R * .1) }), ...words('我', near ? b[0] - side * (R + s * .75) : b[0], near ? b[1] : b[1] - R - s * .75, s, { seed: 4 })])
  }

  el.addEventListener('click', async e => {
    if (e.target.closest('a')) return
    if (!sound.state.on && sound.state.wanted) await sound.wake()
    if (y < 3 || y > 5.15) return
    if (state === 'go' && time > -(MINE[0] - first()) / A_MIN + .6) press()
    else if (state === 'got' && since > 3.4) reset()
  })

  return {
    pages: [
      { el, y: .4, ms: 1500 },
      { el, y: 1.4, ms: 3300, slow: true },
      { el, y: 2.4, ms: 2300, slow: true, done: () => state === 'gone' || state === 'got' && since > 2, finish: () => state === 'go' && press(), act: () => state === 'go' && (press(), true) },
      { el, y: 3.4, ms: 2200, slow: true, done: () => closed, finish: () => { rush = true } },
    ],
    more: () => load('dusk', 'dusk-m', 'dusk-near', 'moon', 'moon-sky', 'moon-disc', 'trail', 'trail-m'),
    resize() { if (state === 'got' && inkOn) { draw(); pen.draw(part) } },
    frame({ t, dt, y: now, seen }) {
      y = follow(TRACK, now)
      if (!seen) { if (inkOn && y < 2) { pen.clear(); inkOn = false } return }
      const { w, h } = view, P = photos, tall = w / h < .8

      // 天黑
      const rm = cover(MOON, TIP[0], .30), tip = [rm[0] + TIP[0] * rm[2], rm[1] + TIP[1] * rm[3]]
      if (y < 3.12) {
        const night = ease(span(y, .3, 1.75)), z = ease(span(y, 1.85, 3.1)), zoom = Math.exp(mix(0, Math.log(tall ? 3.4 : 5.6), z)), r0 = cover(DUSK, STAR[0], .42), s0 = [r0[0] + STAR[0] * r0[2], r0[1] + STAR[1] * r0[3]]
        const at = [mix(s0[0], tip[0], z), mix(s0[1], tip[1], z)], W = r0[2] * zoom, H = r0[3] * zoom
        paint('dusk', { photo: P.dusk, mask: P['dusk-m'], close: P['dusk-near'], nearby: [1965 / 5464, 728 / 3070, 1600 / 5464, 1067 / 3070], rect: [at[0] - STAR[0] * W, at[1] - STAR[1] * H, W, H], night, lamps: span(y, .55, 1.95), deep: ease(span(zoom, 1.02, 1.7)) * night, time: t })
      }

      // 月亮
      const into = span(y, 2.78, 3.1), out = span(y, 5.15, 5.5)
      if (into > 0 && out < 1) {
        if (state === 'wait' && y > 3) reset()
        if (state === 'go' && y > 3 && y < 5.15) time += dt * (still ? .4 : 1)
        if (state === 'go' && time > last()) { state = 'gone'; missed = 0 }
        if (state === 'gone') { missed += dt; if (missed > 4.2) reset() }
        if (state === 'got') { since += dt; mine = ease(span(since, 1.6, 2.5)) }
        const p = yours || where(time), on = state === 'wait' ? 0 : 1
        paint('moon', { photo: P.moon, open: P['moon-sky'], disc: P['moon-disc'], rect: rm, spot: [...p, SIZE, on], mine: [...MINE, SIZE, mine], gain: 1.6, dark: 1 - out, alpha: into, time: state === 'got' ? 0 : t })
        if (black > 0) { if (black === 1) keep('moon', stage, rm[0] + (p[0] + MINE[0]) / 2 * rm[2], rm[1] + .235 * rm[3]); black -= dt / .09; if (black > .15) paint('flat', { tone: [.01, .01, .012] }) }
        if (state === 'got' && since > .9) { if (!inkOn) { draw(); part = 0 } if (part < 1) { part = Math.min(1, part + dt / 2.3); pen.draw(part); sound.chalkAt(part < 1 ? pen.speed(part) * .12 : 0) } }
      }
      if (inkOn) ink.style.opacity = 1 - span(y, 4.95, 5.2)

      // 八个月亮
      if (y > 5.45) {
        if (trail < 0 && y > 5.5) { trail = 0; rung = 0; closed = false; sound.shutter(2.5, { level: .8 }) }
        if (trail >= 0) trail += dt * (rush ? 5 : 1)
        const wide = tall ? w / .80 : 0, r = tall ? [-.1 * wide, h * .44 - wide / TRAIL * .5, wide, wide / TRAIL] : cover(TRAIL, .5, .46), from = 3.5, step = .66, lit = new Float32Array(8)
        for (let i = 0; i < 8; i++) { const a = trail - from - i * step; lit[i] = a < 0 ? 0 : 1 + 2.4 * Math.exp(-a * 5); if (a >= 0 && rung === i && t - rungAt > .07) { rung++; rungAt = t; if (y < 7.5) { sound.shutter(1 / 125, { level: .5, side: (i - 3.5) / 5 }); sound.tone(NOTES[i], { level: .085, side: (i - 3.5) / 5 }) } } }
        paint('trail', { photo: P.trail, mask: P['trail-m'], rect: r, expo: trail < 0 ? 0 : Math.min(1, Math.pow(trail / 2.55, 1.3)), lit, time: t, alpha: span(y, 5.45, 5.6) * (1 - span(y, 7.3, 7.6)) })
        if (trail > from + 8 * step + .4 && !closed) { closed = true; keep('eight', stage, r[0] + r[2] * .5, r[1] + r[3] * .44) }
      }

      show(say.dusk, y, .12, .35, 1.7, 1.95); show(say.star, y, 2.05, 2.3, 2.8, 3.0)
      show(say.moon, state === 'got' ? 9 : y, 3.12, 3.3, 5.0, 5.2); show(say.got, state === 'got' && since > 1.6 ? y : 0, 3, 3.1, 5.0, 5.2); show(say.eight, trail > 1.9 ? y : 0, 5.6, 5.7, 7.25, 7.5)
      tell(hint, y < 3.05 || y > 5.1 ? '' : state === 'gone' ? '过了。下一回得等一个月。' : state === 'got' && since > 6 ? '再点一下，重来一回' : '')
      want.night = Math.max(want.night || 0, .95 * (1 - span(y, 2.4, 3)) * span(y, .2, 1.4) + span(y, 5.5, 6)); want.leaves = y > 2.6 && y < 5.4 ? (state === 'got' && since < 1.5 ? 0 : 1) : 0
    },
  }
}
