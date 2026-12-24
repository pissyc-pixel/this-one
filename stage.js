// 整页的照片都画在这一张画布上。照片是死的，水、天色、灯和月亮是活的。

export const canvas = document.getElementById('stage')
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
export const works = !!gl
export const view = { w: 1, h: 1, ratio: 1, scale: 1 }

const HEAD = `#version 300 es
precision highp float;
uniform vec2 view; uniform float ratio;     // 屏幕大小（CSS 像素），一个像素合几个真像素
uniform vec4 rect;                          // 整张照片摆在屏幕上的哪里：左 上 宽 高
uniform float alpha, time;
out vec4 color;
vec2 here() { return vec2(gl_FragCoord.x, view.y * ratio - gl_FragCoord.y) / ratio; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float luma(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
void show(vec3 c, float a) { color = vec4(c + (hash(gl_FragCoord.xy + fract(time) * 61.) - .5) / 170., a * alpha); }
`

const BODY = {
  flat: `uniform vec3 tone; void main() { color = vec4(tone, alpha); }`,

  // 傍晚的海。水顺着自己的方向慢慢淌，近处动得多，远处动得少，人和板不动
  sea: `
uniform sampler2D photo, mask; uniform float live, dusk;
void main() {
  vec2 uv = (here() - rect.xy) / rect.zw;
  if (min(uv.x, uv.y) < 0. || max(uv.x, uv.y) > 1.) discard;
  float d = clamp((uv.y - .4335) / .5665, 0., 1.), z = 1. / (d * 1.2 + .075), still = texture(mask, uv).r * smoothstep(.25, .95, textureLod(mask, uv, 4.6).r);
  vec2 w = vec2((uv.x - .5) * z, z * 1.5);
  float t = time, fine = smoothstep(.0, .22, d);
  float a = noise(w * vec2(7., 3.) + vec2(t * .22, t * .62)) - .5, b = noise(w * vec2(8., 3.4) + vec2(9. - t * .3, t * .5)) - .5;
  float c = (noise(w * vec2(17., 8.) + vec2(-t * .7, t * 1.5)) - .5) * fine, e = noise(w * vec2(2.1, .9) + vec2(t * .07, t * .24)) - .5;
  vec2 push = (vec2(a * .011 + c * .004, b * .0072 + c * .0032) * (d * 1.15 + .03) + vec2(0, e * .010 * d)) * still * live;
  vec2 go = vec2(-.0085, .0105) * d * smoothstep(.0, .25, d) * still * live;
  float k = t / 4.2 + noise(uv * 2.2) * .5, u = fract(k), v = fract(k + .5);
  vec3 one = texture(photo, uv + push - go * (u - .5) * 4.2).rgb, two = texture(photo, uv + push - go * (v - .5) * 4.2).rgb;
  float half1 = abs(u * 2. - 1.); vec3 p = mix(one, two, half1);
  p = mix(vec3(luma(p)), p, 1.) + (p - textureLod(photo, uv, 4.).rgb) * .55 * (1. - abs(half1 * 2. - 1.)) * step(.001, d) * smoothstep(.02, .2, d);   // 两层叠着的时候会发糊，把反差补回来
  p *= 1. + (a * .30 + c * .26 + e * .34) * still * live * (.2 + d);
  p = mix(p, p * vec3(.34, .42, .50), dusk * smoothstep(.5, 1.05, uv.y));
  show(p, 1.);
}`,

  // 一格是一下快门。亮度按那一刻是几点来，留下的几格有画面
  wall: `
uniform sampler2D births, thumbs; uniform vec3 cam; uniform vec2 grid; uniform float clock, dim, total;
vec3 hour(float h) {
  vec3 n = vec3(.050, .066, .105), a = vec3(.27, .25, .33), m = vec3(.34, .39, .43), g = vec3(.47, .35, .26), e = vec3(.17, .15, .24);
  vec3 c = mix(n, a, smoothstep(4.8, 5.6, h)); c = mix(c, m, smoothstep(5.8, 8., h)); c = mix(c, g, smoothstep(14.5, 17., h)); c = mix(c, e, smoothstep(17.3, 18.6, h)); return mix(c, n, smoothstep(18.6, 20., h));
}
void main() {
  vec2 q = (here() - view * .5) / cam.z + cam.xy, cell = vec2(1., .66667), id = floor(q / cell), f = fract(q / cell);
  float i = id.x + id.y * grid.x, px = 1. / cam.z;
  if (id.x < 0. || id.y < 0. || id.x >= grid.x || i >= total) { show(vec3(.026, .030, .034), 1.); return; }
  vec2 in2 = min(f, 1. - f) * cell - vec2(.045, .03); float inside = clamp(min(in2.x, in2.y) / px + .5, 0., 1.);
  vec4 b = texelFetch(births, ivec2(int(i) % 64, int(i) / 64), 0);
  float age = clock - b.r, born = step(0., age), slot = b.b;
  vec2 g = clamp((f * cell - vec2(.045, .03)) / (cell - vec2(.09, .06)), 0., 1.);
  vec3 c = hour(b.g) * (.86 + .28 * hash(id + 3.)) * (1.06 - .22 * g.y);
  float keep = b.a;
  if (slot > .5) { vec3 t = texture(thumbs, vec2((slot - 1. + clamp(g.x, .01, .99)) / 12., g.y)).rgb; c = mix(c, t, keep > .5 ? 1. : .75); }
  c *= mix(1., keep > .5 ? 1.15 : .46, dim);
  c += vec3(1., .97, .9) * exp(-max(age, 0.) * 7.) * .8;
  c = mix(vec3(.062, .068, .075), c, born);
  show(mix(vec3(.026, .030, .034), c, inside), 1.);
}`,

  // 四月底傍晚的学校。天从橙走到蓝，窗户一扇一扇亮
  dusk: `
uniform sampler2D photo, mask, close; uniform float night, lamps, deep; uniform vec4 nearby;     // close：塔尖那一块单独修过的夜景，推近了才换上
void main() {
  vec2 uv = (here() - rect.xy) / rect.zw;
  if (min(uv.x, uv.y) < 0. || max(uv.x, uv.y) > 1.) discard;
  vec3 c = texture(photo, uv).rgb, m = texture(mask, uv).rgb;
  vec2 n = (uv - nearby.xy) / nearby.zw, e = smoothstep(vec2(0.), vec2(.12), n) * smoothstep(vec2(0.), vec2(.12), 1. - n);
  float L = luma(c), sky = m.r;
  vec3 blue = mix(vec3(.050, .135, .265), vec3(.175, .415, .60), smoothstep(-.05, .40, uv.y)), warm = vec3(.62, .40, .33);
  blue += (L - .55) * .11 * (1. - smoothstep(.2, .36, uv.y));
  blue = mix(blue, warm, (1. - smoothstep(.0, .07, abs(uv.y - .485))) * .30 * (1. - night));
  vec3 up = mix(c, blue, smoothstep(0., 1., night * 1.25 - uv.y * .45));
  up = mix(up, textureLod(close, vec2(.04, clamp(n.y, .01, .60)), 4.5).rgb, deep);      // 推近以后，四周的天跟塔尖那块用同一种蓝
  float lit = smoothstep(.60, .82, L) * smoothstep(-.02, .06, c.r - c.b);
  vec3 down = mix(c, vec3(L) * vec3(.56, .80, 1.22), .62 * night) * mix(1., .42, night);
  down = mix(down, c * vec3(1.04, .97, .82), lit * night);
  float glow = smoothstep(.10, .5, c.r - c.b) * smoothstep(.3, .75, c.r); down += c * glow * .55 * night;
  float order = m.b, on = m.g * smoothstep(order, order + .03, lamps * .72) * (.86 + .14 * noise(vec2(order * 91., time * .7)));
  vec3 lamp = mix(vec3(1., .80, .47), vec3(.86, .95, .98), step(.74, fract(order * 57.3))) * (.40 + 1.05 * smoothstep(.12, .62, L)) * (.8 + .3 * fract(order * 31.7));
  down = mix(down, lamp, on);
  show(mix(mix(down, up, sky), texture(close, n).rgb, e.x * e.y * deep), 1.);
}`,

  // 月亮从叶子后面出来，过塔尖那颗星
  moon: `
uniform sampler2D photo, open, disc; uniform vec4 spot, mine; uniform float gain, dark;
vec3 moon(vec2 uv, vec4 at, float asp) {
  vec2 q = (uv - at.xy) * vec2(1., 1. / asp) / at.z; float r = length(q);
  vec3 m = texture(disc, clamp(q * .5 + .5, 0., 1.)).rgb / gain * (1. - smoothstep(.915, .965, r));
  return (m + vec3(.10, .12, .13) * exp(-r * 1.15) * .55) * at.w;
}
void main() {
  vec2 uv = (here() - rect.xy) / rect.zw;
  if (min(uv.x, uv.y) < 0. || max(uv.x, uv.y) > 1.) discard;
  float asp = rect.z / rect.w;
  vec2 sway = vec2(noise(vec2(time * .35, uv.y * 5.)) - .5, noise(vec2(uv.x * 5., time * .3)) - .5) * .0022 * smoothstep(.17, .36, abs(uv.x - .5));
  vec3 c = texture(photo, uv + sway).rgb; float s = texture(open, uv + sway).r;
  c = mix(textureLod(photo, uv, 4.).rgb, c, smoothstep(1.3, 1.9, length((uv - mine.xy) * vec2(1., 1. / asp)) / mine.z));          // 原来那个月亮修掉的地方有一圈噪点，抹平，不然等于先告诉人在哪儿
  c += max(moon(uv, spot, asp), moon(uv, mine, asp)) * s;
  show(c * dark, 1.);
}`,

  // 八个月亮。楼曝了十五秒，月亮一下一个
  trail: `
uniform sampler2D photo, mask; uniform float expo; uniform float lit[8];
void main() {
  vec2 uv = (here() - rect.xy) / rect.zw;
  vec3 c = vec3(.008);
  if (min(uv.x, uv.y) >= 0. && max(uv.x, uv.y) <= 1.) {
    vec3 p = texture(photo, uv).rgb; vec2 m = texture(mask, uv).rg; int k = int(m.r * 8. + .5);
    float cov = m.g, near = step(.5, m.r * 8.);
    vec3 dark = p * expo * mix(1., smoothstep(.04, .5, luma(p) * expo + .1), .7);
    dark += (noise(uv * vec2(900., 600.) + floor(time * 14.) * 7.) - .5) * .05 * (1. - expo) * step(.01, expo);
    float b = k > 0 ? lit[k - 1] : 0.;
    c = mix(dark * (1. - near * (1. - smoothstep(.02, .2, p.r - p.b)) * .98), min(p * b, vec3(1.)), cov);
    float edge = smoothstep(0., .05, uv.y) * smoothstep(0., .16, 1. - uv.y) * smoothstep(0., .04, uv.x) * smoothstep(0., .04, 1. - uv.x);
    c = mix(vec3(.008), c, edge);
  }
  show(c, 1.);
}`,

  // 半夜的湖。手碰到水就起一圈
  pond: `
uniform sampler2D photo; uniform vec4 drops[12]; uniform float glow;
void main() {
  vec2 uv = (here() - rect.xy) / rect.zw;
  vec3 c = vec3(0.);
  if (min(uv.x, uv.y) >= 0. && max(uv.x, uv.y) <= 1.) {
    float edge = .6485, d = smoothstep(edge, edge + .02, uv.y), far = max(uv.y - edge + .03, .001);
    vec2 slope = vec2(0.);
    for (int i = 0; i < 12; i++) { vec4 q = drops[i]; float age = time - q.z; if (q.w <= 0. || age < 0. || age > 9.) continue;
      vec2 v = (uv - q.xy) * vec2(rect.z / rect.w, 2.7); float r = length(v) + 1e-4, front = age * .115, x = r - front;
      float wave = sin(x * 130.) * exp(-x * x * 700. / (1. + age * 1.2)) * q.w * exp(-age * .42) / (1. + r * 2.6) * smoothstep(0., .25, age);
      slope += v / r * wave; }
    vec2 calm = vec2(noise(vec2(uv.x * 26., uv.y * 190. - time * .55)) - .5, noise(vec2(uv.x * 14. + 4., uv.y * 120. - time * .8)) - .5) * (.0016 + far * .010);
    vec2 off = (calm + slope * vec2(.016, .030)) * d;
    c = texture(photo, uv + off).rgb;
    c += (slope.y * .6 + abs(slope.x) * .3) * vec3(.20, .22, .16) * d * (.5 + luma(textureLod(photo, vec2(uv.x, edge - (uv.y - edge) * .8), 3.).rgb) * 2.6);
    c *= 1. + glow * .35;
    c *= smoothstep(0., .22, 1. - uv.y);
  }
  show(c, 1.);
}`,
}

const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s }
const programs = {}
function program(name) {
  if (programs[name]) return programs[name]
  const p = gl.createProgram()
  gl.attachShader(p, make(gl.VERTEX_SHADER, `#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`))
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, HEAD + BODY[name])); gl.linkProgram(p)
  return programs[name] = { p, at: {} }
}

// 画一层。clip 只画屏幕上的一块（左 上 宽 高）
export function paint(name, values, clip) {
  if (!gl) return
  const it = program(name), at = k => it.at[k] ??= gl.getUniformLocation(it.p, k)
  gl.useProgram(it.p)
  let unit = 0
  for (const [k, v] of Object.entries({ view: [view.w, view.h], ratio: view.ratio, alpha: 1, time: 0, ...values })) {
    if (v == null) return
    if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(at(k), unit++) }
    else if (k === 'lit') gl.uniform1fv(at(k), v)
    else if (k === 'drops') gl.uniform4fv(at(k), v)
    else if (v.length) gl[`uniform${v.length}fv`](at(k), v)
    else gl.uniform1f(at(k), v)
  }
  if (clip) { gl.enable(gl.SCISSOR_TEST); const [x, y, w, h] = clip.map(v => v * view.ratio); gl.scissor(Math.floor(x), Math.floor(canvas.height - y - h), Math.ceil(w) + 1, Math.ceil(h) + 1) }
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  if (clip) gl.disable(gl.SCISSOR_TEST)
}

export function begin() {
  if (!gl) return
  gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
  gl.clearColor(.026, .030, .034, 1); gl.clear(gl.COLOR_BUFFER_BIT)
}
export function resize() {
  view.w = canvas.clientWidth; view.h = canvas.clientHeight
  view.ratio = Math.min(2, devicePixelRatio || 1) * view.scale
  const W = Math.round(view.w * view.ratio), H = Math.round(view.h * view.ratio)
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
}

// 照片：要用的时候再下
const shelf = {}
export const photos = new Proxy({}, { get: (_, k) => shelf[k]?.tex ?? null })
export function load(...names) {
  return Promise.all(names.map(n => (shelf[n] ??= {}).job ??= (async () => {
    const r = await fetch(new URL(`photos/${n}.webp`, import.meta.url))
    if (!r.ok) throw new Error(n)
    const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
    if (!gl) return
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b)
    const sharp = n === 'dusk-m' || n === 'trail-m'
    if (!sharp) gl.generateMipmap(gl.TEXTURE_2D)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, sharp ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, sharp ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    shelf[n].tex = t; b.close()
  })()))
}
export function table(w, h, data) {
  if (!gl) return null
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data)
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST)
  return t
}

// 照片铺满屏幕，(fx, fy) 是不能被裁掉的那一点，zoom 再放大几倍；返回 左 上 宽 高
export function cover(aspect, fx = .5, fy = .5, zoom = 1, ax = .5, ay = .5) {
  const { w, h } = view, k = Math.max(w / aspect, h) * zoom, W = k * aspect, H = k
  const x = Math.min(0, Math.max(w - W, w * ax - W * fx)), y = Math.min(0, Math.max(h - H, h * ay - H * fy))
  return [x, y, W, H]
}

canvas.addEventListener('webglcontextlost', e => e.preventDefault())
canvas.addEventListener('webglcontextrestored', () => location.reload())
