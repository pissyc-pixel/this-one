// 海报。上一段留下的那张海湾跟着滚动收成一张竖的，字长在上面。
// 让 AI 把字画进图里，每回都是错的；字交给程序摆，每回都是对的。

import { ring, writer, fit, random } from '../pencil.js'
import * as sound from '../sound.js'
import { $, clamp, ease, mix, span, still, measured } from '../app.js'

const W = 900, H = 1200, TITLE = '打车去看海', LINE = '周末出发 当天回来', BASES = [['cove-b', .48, .5], ['sea', .53, .5], ['rock', .5, .5], ['water', .5, .5], ['cove-a', .55, .5]]
const FACE = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei UI","Microsoft YaHei","Noto Sans CJK SC",sans-serif'
const OTHERS = '到在旅游晴港滴沙船潮车着去来湾渔看每汽打扛云共'

// 一个画错的字：有时少一笔，有时多一笔，有时两个字长到一起
function wrongChar(c, size, rnd, thin) {
  const n = 150, k = document.createElement('canvas'); k.width = k.height = n
  const g = k.getContext('2d', { willReadFrequently: true }), pick = () => OTHERS[rnd() * OTHERS.length | 0]
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${thin ? 500 : 600} 112px ${FACE}`
  const half = (ch, x, y, w, h) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(n / 2, n / 2 + 4); g.scale(.94 + rnd() * .14, .92 + rnd() * .16); g.fillText(ch, 0, 0); g.restore() }
  const how = rnd()
  if (how < .42) { half(c, 0, 0, n * .5, n); half(pick(), n * .47, 0, n, n) } else if (how < .72) { half(c, 0, 0, n, n * .54); half(pick(), 0, n * .5, n, n) } else half(c, 0, 0, n, n)
  g.lineCap = 'round'; g.strokeStyle = '#fff'
  for (let i = 0; i < 1 + rnd() * 2.4; i++) { const x = 30 + rnd() * 90, y = 28 + rnd() * 92, flat = rnd() < .6; g.lineWidth = 6 + rnd() * 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (flat ? 20 + rnd() * 34 : (rnd() - .5) * 12), y + (flat ? (rnd() - .5) * 10 : 18 + rnd() * 30)); g.stroke() }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1 + rnd() * 2; i++) { g.lineWidth = 5 + rnd() * 5; const x = 30 + rnd() * 90, y = 30 + rnd() * 90; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 34, y + (rnd() - .5) * 34); g.stroke() }
  // 笔画发软、粘连：先糊开，再收紧
  const src = g.getImageData(0, 0, n, n).data, a = new Float32Array(n * n), p1 = rnd() * 9, p2 = rnd() * 9
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = clamp(Math.round(x + 4.4 * Math.sin(y * .085 + p1) + 2.2 * Math.sin(x * .13 + p2)), 0, n - 1), Y = clamp(Math.round(y + 3.8 * Math.sin(x * .075 + p2) + 2 * Math.sin(y * .16 + p1)), 0, n - 1); a[y * n + x] = src[(Y * n + X) * 4 + 3] / 255 }
  const out = g.createImageData(n, n), R = 3
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, m = 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const w = 1 / (1 + (i * i + j * j) * .5); s += a[Y * n + X] * w; m += w } const v = clamp((s / m - .33) * 3.6); out.data.set([255, 255, 255, v * 255], (y * n + x) * 4) }
  g.globalCompositeOperation = 'source-over'; g.putImageData(out, 0, 0)
  return k
}

function mark(g, x, y, r, rnd) {      // 一个轮子。AI 画的那个是歪的
  g.save(); g.translate(x, y); g.strokeStyle = '#fff'; g.lineWidth = r * .2
  const wob = rnd ? a => 1 + .16 * Math.sin(a * 2 + rnd.a) + .09 * Math.sin(a * 3 + rnd.b) : () => 1
  for (const k of [1, .36]) { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.2832 * (rnd && k < 1 ? .86 : 1), q = r * k * wob(a + k * 3); g.lineTo(Math.cos(a) * q, Math.sin(a) * q * (rnd ? .9 : 1)) } g.stroke() }
  for (let i = 0; i < 3; i++) { const a = i * 2.0944 + .5236 + (rnd ? Math.sin(rnd.a * (i + 2)) * .5 : 0); g.beginPath(); g.moveTo(Math.cos(a) * r * .36, Math.sin(a) * r * .36); g.lineTo(Math.cos(a) * r * (rnd ? .78 + .3 * Math.sin(rnd.b + i) : 1), Math.sin(a) * r * (rnd ? .8 : 1)); g.stroke() }
  g.restore()
}

export default el => {
  const [sheet, inkCanvas] = el.querySelectorAll('.sheet canvas'), g = sheet.getContext('2d'), pen = writer(inkCanvas, { seed: 8 })
  const again = $('[data-again]', el), give = $('[data-give]', el), hand = $('[data-hand]', el), doneSay = $('[data-done]', el)
  const pics = BASES.map(([f]) => { const i = new Image(); i.dataset.f = f; return i })
  const under = document.createElement('canvas'), text = document.createElement('canvas'), noise = document.createElement('canvas')
  for (const c of [under, text]) { c.width = W; c.height = H }
  noise.width = 225; noise.height = 300
  let wrong = [], turn = 0, times = 0, mode = 'ai', start = 0, busy = false, begun = false, set = 0, drawn = -1, landed = false, idle = 0, more = 2, skip = false
  const stay = $('.stay', el); measured(stay)

  // 海湾那张从自己的位置飞过来，边飞边裁成竖的
  const from = document.querySelector('.print[data-k=b]'), carry = document.createElement('div')
  carry.className = 'carry'; carry.innerHTML = '<img alt="">'; document.body.append(carry); sheet.style.opacity = 0; el.classList.add('wait')
  function travel() {
    const A = from.getBoundingClientRect(), B = sheet.getBoundingClientRect(), h = innerHeight, u = still ? +(B.top < h) : ease(span(B.top + B.height / 2, h * 1.2, h * .62)), ready = pics[0].complete && pics[0].naturalWidth
    if (u >= 1 && ready) { landed = true; carry.remove(); from.style.visibility = ''; el.classList.remove('wait'); base(0); g.drawImage(under, 0, 0); sheet.style.opacity = 1; start = performance.now() + (still ? 0 : 420); return }
    const on = u > 0 && ready; from.style.visibility = on ? 'hidden' : ''; carry.style.display = on ? 'block' : 'none'
    if (on) Object.assign(carry.style, { transform: `translate(${mix(A.left, B.left, u)}px,${mix(A.top, B.top, u)}px)`, width: mix(A.width, B.width, u) + 'px', height: mix(A.height, B.height, u) + 'px' }), carry.style.setProperty('--u', u)
  }

  function base(i) {
    const u = under.getContext('2d'), p = pics[i], [, fx, fy] = BASES[i]; if (!p.naturalWidth) return
    const k = Math.max(W / p.naturalWidth, H / p.naturalHeight), w = p.naturalWidth * k, h = p.naturalHeight * k
    u.drawImage(p, clamp(W / 2 - w * fx, W - w, 0), clamp(H / 2 - h * fy, H - h, 0), w, h)
    const f = u.createLinearGradient(0, 0, 0, H); f.addColorStop(0, 'rgba(6,16,26,.52)'); f.addColorStop(.38, 'rgba(6,16,26,.08)'); f.addColorStop(.7, 'rgba(6,16,26,0)'); f.addColorStop(1, 'rgba(6,16,26,.6)'); u.fillStyle = f; u.fillRect(0, 0, W, H)
  }
  function wrongText(seed) {
    const c = text.getContext('2d'), rnd = random(seed * 9173 + 77); c.clearRect(0, 0, W, H)
    const size = 158; wrong = []; [...TITLE].forEach((ch, i) => { const s = size * (.93 + rnd() * .17), k = rnd() < .12 ? null : wrongChar(ch, size, rnd); if (k) wrong.push(i); c.save(); c.translate(94 + i * 146 + (rnd() - .5) * 16, 214 + (rnd() - .5) * 24); c.rotate((rnd() - .5) * .09); if (k) c.drawImage(k, -s / 2 + 58, -s / 2, s, s); else { c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${s * .75}px ${FACE}`; c.fillText(ch, 58, 4) } c.restore() })
    ;[...LINE].forEach((ch, i) => { if (ch === ' ') return; const k = wrongChar(ch, 60, rnd, true); c.globalAlpha = .92; c.drawImage(k, 70 + i * 43 + (rnd() - .5) * 6, 312 + (rnd() - .5) * 8, 54, 54); c.globalAlpha = 1 })
    mark(c, 124, H - 118, 42, { a: rnd() * 6, b: rnd() * 6 })
  }
  function rightText() {
    const c = text.getContext('2d'); c.clearRect(0, 0, W, H); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.textAlign = 'left'
    c.font = `600 146px ${FACE}`; const w = c.measureText(TITLE).width, k = (W - 160) / w; c.font = `600 ${146 * k}px ${FACE}`; c.fillText(TITLE, 76, 210)
    c.font = `400 40px ${FACE}`; let x = 82; for (const ch of LINE) { c.fillText(ch, x, 338); x += ch === ' ' ? 26 : 47 }
    mark(c, 124, H - 118, 42)
  }
  function speckle(seed) { const n = noise.getContext('2d'), d = n.createImageData(225, 300); let s = seed * 131 + 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s & 255; d.data.set([v * .7 + (s >> 8 & 63), v * .8 + (s >> 14 & 50), v * .9 + (s >> 20 & 50), 255], i) } n.putImageData(d, 0, 0) }

  function halo() {           // 字的位置，糊成一团
    if (halo.c) return halo.c
    const a = document.createElement('canvas'), b = halo.c = document.createElement('canvas'), q = a.getContext('2d'), p = b.getContext('2d'); a.width = 18; a.height = 24; b.width = 225; b.height = 300
    for (let i = 0; i < 4; i++) q.drawImage(text, 0, 0, 18, 24)
    p.imageSmoothingQuality = 'high'; for (let i = 0; i < 3; i++) p.drawImage(a, 0, 0, 225, 300)
    return b
  }
  function draw(u) {          // 从噪点里一步一步出来，十步
    const step = Math.min(10, Math.floor(u * 10.99)), k = step / 10
    g.globalAlpha = 1; g.imageSmoothingEnabled = true
    if (k >= 1) { g.drawImage(under, 0, 0); if (mode === 'ai') g.drawImage(text, 0, 0) }
    else if (times === 1) {          // 头一张，图已经在了，只有字从噪点里长出来
      const small = Math.max(14, W * Math.pow(k, 1.7) * .5 + 14), sh = small * 4 / 3, tmp = noise.small ??= document.createElement('canvas'); tmp.width = small; tmp.height = sh; tmp.getContext('2d').drawImage(text, 0, 0, small, sh)
      speckle(step + 3); const n = noise.getContext('2d'); n.save(); n.globalCompositeOperation = 'destination-in'; n.filter = 'none'; n.imageSmoothingQuality = 'high'; n.drawImage(halo(), 0, 0, 225, 300); n.restore()          // 噪点只聚在要长字的地方
      g.drawImage(under, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = .8 * Math.pow(1 - k, 1.1); g.drawImage(noise, 0, 0, W, H)
      g.imageSmoothingEnabled = true; g.globalAlpha = Math.pow(k, .7); g.drawImage(tmp, 0, 0, W, H); g.globalAlpha = 1
    }
    else {
      const small = Math.max(10, W * Math.pow(k, 2.2) * .5 + 10), sh = small * 4 / 3, tmp = noise.small ??= document.createElement('canvas'); tmp.width = small; tmp.height = sh
      const q = tmp.getContext('2d'); q.drawImage(under, 0, 0, small, sh); if (mode === 'ai') q.drawImage(text, 0, 0, small, sh)
      speckle(times * 20 + step); g.imageSmoothingEnabled = false; g.drawImage(noise, 0, 0, W, H); g.imageSmoothingEnabled = true; g.globalAlpha = Math.pow(k, .8); g.drawImage(tmp, 0, 0, W, H); g.globalAlpha = 1
    }
    if (mode !== 'ai') g.drawImage(text, 0, 0)
  }

  function make() {
    if (busy) return
    busy = true; idle = 0; if (times++) { do turn = (turn + 1) % BASES.length; while (!pics[turn].naturalWidth) } base(turn); if (mode === 'ai') wrongText(times); start = performance.now(); sound.grain(still ? .1 : 1.05, .07)
    pen.clear()
  }
  const fix = () => { if (mode !== 'ai' || busy) return; mode = 'set'; set = performance.now(); hand.disabled = true; sound.knock(150, .4) }
  again.addEventListener('click', () => { if (!sound.state.on && sound.state.wanted) sound.wake(); more = 0; make() })
  hand.addEventListener('click', fix)

  return {
    pages: [{ el: stay, ms: 1500, done: () => mode === 'program', finish: () => { skip = true } }],
    more: () => { $('img', carry).src = new URL('../photos/cove-b.webp', import.meta.url); return Promise.all(pics.map(p => { p.src = new URL(`../photos/${p.dataset.f}.webp`, import.meta.url); return p.decode().catch(() => {}) })) },
    resize: () => { fit(inkCanvas); pen.clear() },
    frame({ seen, dt, r }) {
      if (!landed) travel()
      if (!seen || !landed) return
      if (!begun && performance.now() > start) { begun = true; make() }
      if (busy) {
        const u = clamp((performance.now() - start) / (still ? 80 : 1100)); draw(u)
        if (u >= 1) { busy = false; sound.shutter(1 / 200, { level: .22 }); if (mode === 'ai') { wrongRing(); setTimeout(() => { if (mode === 'ai') for (const n of [give, hand]) n.classList.add('on') }, 1500) } }
      } else if (begun) {          // 一直不按，或者往下翻，它自己往下演
        idle += dt
        if (mode === 'ai' && (idle > 9 || skip && idle > .9)) fix()
        if (mode === 'program' && more && idle > 1.7) { more--; make() }
      }
      if (mode === 'set') {       // 糊字掉下去，正字落上来
        const s = (performance.now() - set) / 1000
        if (s < .75) { pen.clear(); g.drawImage(under, 0, 0); g.save(); g.globalAlpha = 1 - ease(span(s, .1, .7)); g.translate(0, ease(clamp(s / .75)) * 130); g.drawImage(text, 0, 0); g.restore() }
        else if (drawn < 0) { rightText(); drawn = 0; sound.shutter(1 / 60, { level: .5 }) }
        else if (s < 1.6) { g.drawImage(under, 0, 0); g.save(); g.globalAlpha = ease(span(s, .75, 1)); g.drawImage(text, 0, 0); const f = 1 - span(s, 1.05, 1.6); g.globalAlpha = f; g.strokeStyle = '#e83e26'; g.lineWidth = 2; for (const q of [76, W - 84]) { g.beginPath(); g.moveTo(q, 60); g.lineTo(q, H - 50); g.stroke() } for (const q of [140, 282, 316, 360]) { g.beginPath(); g.moveTo(40, q); g.lineTo(W - 40, q); g.stroke() } g.restore() }
        else { mode = 'program'; idle = 0; g.drawImage(under, 0, 0); g.drawImage(text, 0, 0); for (const n of [give, hand]) n.classList.remove('on'); doneSay.classList.add('on') }
      }
    },
  }
  function wrongRing() {        // 红蜡笔圈出错的字
    fit(inkCanvas); const o = inkCanvas.getBoundingClientRect(), s = sheet.getBoundingClientRect(), k = s.width / W, x0 = s.left - o.left, y0 = s.top - o.top, i = wrong[times * 3 % wrong.length] ?? 0
    pen.set(ring(x0 + (152 + i * 146) * k, y0 + 214 * k, 92 * k, 98 * k, { seed: times * 13 + 2, width: Math.max(3.6, 6.6 * k) })); const t0 = performance.now()
    const go = () => { if (mode !== 'ai' || busy) return sound.chalkAt(0); const u = clamp((performance.now() - t0) / 420); pen.draw(u); sound.chalkAt(u < 1 ? pen.speed(u) * .1 : 0); if (u < 1) requestAnimationFrame(go) }
    setTimeout(go, 260)
  }
}
