// 几段共用的小东西

import { canvas as stage, view } from './stage.js'

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const span = (v, a, b) => clamp((v - a) / (b - a))          // v 在 a 到 b 之间走了多少
export const ease = u => u * u * (3 - 2 * u)
export const mix = (a, b, u) => a + (b - a) * u
export const $ = (q, el = document) => el.querySelector(q)
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches
export const pause = ms => new Promise(r => setTimeout(r, ms))

export const want = {}          // 这一刻要听见什么，多响
export const cut = { now: false }  // 按快门的一下，声音要立刻断

// 文字在 a 到 b 浮出来，c 到 d 退下去
export function show(el, y, a, b, c = 1e9, d = 1e9) {
  const v = Math.min(span(y, a, b), 1 - span(y, c, d))
  if (el._v !== v) { el._v = v; el.style.opacity = v; el.classList.toggle('on', v > .5) }
}
export function tell(el, text) { if (el._t !== text) { el._t = text; if (text) el.textContent = text; el.classList.toggle('on', !!text) } }

// Safari 连标点后面都不换行，替它把能换的地方标出来
const STOP = /[，。；：？！、”]+(?=[^，。；：？！、”\s])/g
export function breakable(root) {
  const mark = n => {
    if (n.nodeType === 1) return [...n.childNodes].forEach(mark)
    if (n.nodeType !== 3 || !n.parentElement || n.parentElement.closest('.log, .one')) return
    const out = []; let from = 0
    for (const m of n.data.matchAll(STOP)) { const to = m.index + m[0].length; out.push(n.data.slice(from, to), document.createElement('wbr')); from = to }
    if (out.length) n.replaceWith(...out, n.data.slice(from))
  }
  mark(root)
  new MutationObserver(list => { for (const m of list) m.addedNodes.forEach(mark) }).observe(root, { childList: true, subtree: true })
}

// 把一段钉在屏幕上，多滚一截（--more）才放走；内容比屏幕高，就先滚到底再钉。回来的是滚了多少，0 到 1
export function pin(el) {
  const stay = $('.stay', el); let h = 0
  const fit = () => { h = stay.offsetHeight; el.style.setProperty('--h', h + 'px') }
  new ResizeObserver(fit).observe(stay); fit()
  return r => { const over = Math.max(0, h - innerHeight); return span(-r.top, over, over + Math.max(1, r.height - h)) }
}

// 按下的每一张，都从大画布上原样抄一份，右下角排着
export const taken = []
const roll = document.getElementById('roll')
export function keep(name, source, x = view.w / 2, y = view.h / 2) {
  const c = document.createElement('canvas'), W = c.width = 840, H = c.height = 560, g = c.getContext('2d')
  const own = source === stage, sw = own ? stage.width : source.naturalWidth || source.width, sh = own ? stage.height : source.naturalHeight || source.height, k = own ? view.ratio : 1
  const w = Math.min(sw, sh * 1.5, own && sw > sh ? sh * 1.32 : 1e9), h = w / 1.5
  const px = own ? x * k : sw / 2, py = own ? y * k : sh / 2
  g.imageSmoothingQuality = 'high'
  g.drawImage(source, clamp(px - w / 2, 0, sw - w), clamp(py - h / 2, 0, sh - h), w, h, 0, 0, W, H)
  const old = taken.findIndex(f => f.name === name)
  if (old >= 0) taken.splice(old, 1)[0].small.remove()
  const small = document.createElement('canvas'); small.width = 162; small.height = 108; small.getContext('2d').drawImage(c, 0, 0, 162, 108)
  roll.append(small); taken.push({ name, picture: c, small }); roll.classList.add('fresh'); clearTimeout(keep.timer); keep.timer = setTimeout(() => roll.classList.remove('fresh'), 2800)
}
export const rollShown = on => { roll.style.opacity = on ? 1 : 0 }
