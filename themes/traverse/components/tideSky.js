const tau = Math.PI * 2,
  clamp = (a, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, a)),
  mix = (a, b, t) => a + (b - a) * t
// Sixteen light keyframes. Articles are distributed around this cycle.
// Altitudes are relative to the horizon. Sun and moon travel on independent paths.
const day = [
  // hour, caption, Sun, Moon, sun x, moon x, starlight, zenith to sea colors
  [
    '16:50',
    '斜阳',
    1.36,
    -1.5,
    0.69,
    0.61,
    0,
    '39202a ab4721 fb9444 ffd474 fffbd2 ffc239 753619 1f1015'
  ],
  [
    '17:36',
    '日落',
    0.78,
    -1.5,
    0.726,
    0.61,
    0,
    '320f10 9c2311 f7731f ffbf45 ffef96 ffb321 761f11 200c0c'
  ],
  [
    '17:52',
    '衔日',
    0.09,
    -1.5,
    0.745,
    0.61,
    0.02,
    '2a1121 91232a f0491c ff962b ffe483 ffa627 6c1b1b 1c0d14'
  ],
  [
    '18:08',
    '沉日',
    -0.58,
    -1.5,
    0.763,
    0.61,
    0.07,
    '1d152c 552039 cf3f2a ff772c ffee9c ff8c2b 5d1e23 140d19'
  ],
  [
    '18:32',
    '余晖',
    -1.19,
    -1.5,
    0.778,
    0.61,
    0.28,
    '110e25 382343 9d4161 ff7c4b ffb374 ff7142 482236 100e1c'
  ],
  [
    '19:16',
    '暮蓝',
    -2.08,
    -1.32,
    0.791,
    0.61,
    0.67,
    '070c20 192443 4d4976 d5817b fff7da ffa779 2b2746 090d1e'
  ],
  [
    '20:10',
    '月出',
    -3,
    0.24,
    0.8,
    0.619,
    0.9,
    '05091c 111c39 3e456c 967287 fff3ce e8ac80 202740 070c17'
  ],
  [
    '21:47',
    '清辉',
    -4,
    1.1,
    0.8,
    0.65,
    1,
    '05081a 0e1935 2a3f61 677597 fffdee a9c6ff 142840 070c16'
  ],
  [
    '00:00',
    '子夜',
    -5,
    1.65,
    0.8,
    0.704,
    1,
    '030613 09142b 1c3455 536587 e7f6ff a8d5ff 12243b 050b13'
  ],
  [
    '02:12',
    '星河',
    -4,
    1.17,
    0.6,
    0.75,
    1,
    '040717 101833 283659 616683 ebf6ff a5caff 142642 070d1d'
  ],
  [
    '04:40',
    '月落',
    -3,
    0.05,
    0.6,
    0.785,
    0.84,
    '090f22 202242 4c5077 ac8287 f6f4ed dec8ca 242744 0b0e1d'
  ],
  [
    '05:24',
    '破晓',
    -1.34,
    -1.5,
    0.607,
    0.8,
    0.48,
    '142640 454771 96708c f5a486 ffeaab fda078 3a374e 0c1320'
  ],
  [
    '05:48',
    '初光',
    -0.55,
    -1.5,
    0.622,
    0.8,
    0.17,
    '292e4c 935369 e98b60 ffbc62 ffedb4 ffb043 5f3439 181423'
  ],
  [
    '06:08',
    '日出',
    0.29,
    -1.5,
    0.638,
    0.8,
    0,
    '342c41 ac5846 f99742 ffc45c fff9c6 ffc340 7a3520 23141c'
  ],
  [
    '06:40',
    '朝阳',
    1.06,
    -1.5,
    0.657,
    0.8,
    0,
    '34384a a56754 e69e65 ffd692 fffccc ffb749 754635 1d1623'
  ],
  [
    '11:54',
    '日中',
    1.84,
    -1.5,
    0.673,
    0.8,
    0,
    '122a46 41648a 90b4c9 f5debb fffcef ffd79d 29455f 09131f'
  ]
]
const colors = day.map(line =>
  line[7]
    .split(' ')
    .map(hex => [0, 2, 4].map(n => parseInt(hex.slice(n, n + 2), 16)))
)
export function phaseName(phase) {
  const i = ((phase % 16) + 16) % 16
  const a = Math.floor(i),
    b = (a + 1) % 16
  const minutes = slot => {
    const [h, m] = day[slot][0].split(':').map(Number)
    return h * 60 + m
  }
  const m = minutes(a)
  const now = Math.round(m + ((minutes(b) - m + 1440) % 1440) * (i - a)) % 1440
  return [
    String(Math.floor(now / 60)).padStart(2, '0') +
      ':' +
      String(now % 60).padStart(2, '0'),
    day[Math.round(i) % 16][1]
  ]
}

// Everything that draws or schedules a frame is owned by this page instance.
export function createTide(canvas, noiseLayer, initial) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const sky = document.createElement('canvas'),
    g = sky.getContext('2d', { willReadFrequently: true })
  if (!ctx || !g || typeof Path2D === 'undefined') return null
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const modest =
    navigator.connection?.saveData ||
    navigator.hardwareConcurrency <= 4 ||
    navigator.deviceMemory <= 4
  let budget = modest ? 240000 : 910000
  let frameMs = modest ? 53 : 31,
    overruns = 0
  let last = 0,
    clock = 0,
    swell = 0,
    drift = 0,
    W,
    H,
    h,
    R,
    X,
    Y,
    small,
    sea,
    skyline
  let stopped = false,
    paused = false,
    raf = 0,
    cachedWidth = 0,
    cachedHeight = 0
  const wrap = x => ((x % 16) + 16) % 16
  let cols = colors[1].map(c => c.slice()),
    tx = 0,
    ty = 0,
    px = 0,
    py = 0,
    seed = 72
  let phase = initial,
    from = initial,
    goal = initial,
    origin = 0,
    duration = 0,
    dirty = true,
    playing = false
  let glint = 1,
    orb = 1,
    dusk = 0,
    skyTexture,
    terrain = [],
    lunarMap
  const smooth = x => x * x * (3 - 2 * x)
  function state() {
    const v = wrap(phase),
      i = Math.floor(v),
      f = v - i,
      j = wrap(i + 1),
      a = day[i],
      b = day[j]
    for (let k = 0; k < 8; k++)
      for (let c = 0; c < 3; c++)
        cols[k][c] = mix(colors[i][k][c], colors[j][k][c], f)
    const value = k => mix(a[k], b[k], f)
    return [value(2), value(3), value(4), value(5), value(6)]
  }
  function random() {
    seed = (48271 * seed) % 2147483647
    return seed / 2147483647
  }
  const noise = new Float32Array(65536)
  for (let i = 0; i < noise.length; i++) noise[i] = random() - 0.5
  function N(x, y) {
    let a = Math.floor(x),
      b = Math.floor(y),
      i = (b & 255) * 256,
      j = ((b + 1) & 255) * 256,
      k = a & 255,
      l = (a + 1) & 255,
      u = x - a,
      v = y - b
    u *= u * (3 - 2 * u)
    v *= v * (3 - 2 * v)
    return mix(
      mix(noise[i + k], noise[i + l], u),
      mix(noise[j + k], noise[j + l], u),
      v
    )
  }
  function grain() {
    const c = document.createElement('canvas')
    c.width = c.height = 204
    let cx = c.getContext('2d'),
      im = cx.createImageData(204, 204)
    for (let i = 0; i < im.data.length; i += 4) {
      const v = 255 * random()
      im.data[i] = im.data[i + 1] = im.data[i + 2] = v
      im.data[i + 3] = 255
    }
    cx.putImageData(im, 0, 0)
    noiseLayer.style.backgroundImage = 'url(' + c.toDataURL() + ')'
  }
  grain()
  function rgb(col, a = 1) {
    return 'rgba(' + col.map(v => Math.round(v)).join(',') + ',' + a + ')'
  }
  function profile(x, i) {
    const p = x / W
    let amp = Math.pow(1 - p, 6) * 0.54 + Math.pow(p, 12) * 0.23
    return (
      h -
      (0.029 * i + amp) *
        h *
        (0.29 + i * 0.33) *
        (0.64 +
          N(p * 8, 19 * i) * 0.45 +
          N(p * 27, 37 * i) * 0.22 +
          N(p * 129, 110 * i) * 0.07 +
          N(p * 544, 3 * i) * 0.024)
    )
  }
  function texture() {
    // Low, wind-stretched layers. The ridges are world-fixed even when the light moves.
    let c = document.createElement('canvas'),
      q = c.getContext('2d')
    c.width = 720
    c.height = 256
    let im = q.createImageData(c.width, c.height)
    for (let y = 0, k = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++, k += 4) {
        const u = x / 112,
          v = y / 18 + 0.23 * Math.sin(u * 0.72) + 0.57 * N(u * 0.56, y / 132)
        let f =
          N(u, v) +
          0.52 * N(u * 2.2, v * 2.8) +
          0.4 * N(u * 4, v * 5) +
          0.24 * N(u * 9, v * 12)
        im.data[k] = im.data[k + 1] = im.data[k + 2] = 255
        im.data[k + 3] =
          clamp((f - 0.06) * 1.8) * 130 * clamp(y / 80) * clamp((243 - y) / 70)
      }
    q.putImageData(im, 0, 0)
    skyTexture = c
    c = document.createElement('canvas')
    c.width = c.height = 240
    q = c.getContext('2d')
    im = q.createImageData(240, 240)
    for (let y = 0, k = 0; y < 240; y++)
      for (let x = 0; x < 240; x++, k += 4) {
        let u = x / 120 - 1,
          v = y / 120 - 1,
          r = Math.sqrt(u * u + v * v)
        let f =
          N(u * 2.7, v * 2.7) +
          0.38 * N(u * 7, v * 7) +
          0.23 * N(u * 22, v * 22) +
          0.13 * N(u * 45, v * 45) +
          0.09 * N(u * 80, v * 80)
        im.data[k] = 18
        im.data[k + 1] = 30
        im.data[k + 2] = 70
        im.data[k + 3] =
          clamp((f + 0.08) * 3) * 50 + 26 * r * r + 11 * Math.max(0, v)
      }
    q.putImageData(im, 0, 0)
    lunarMap = c
  }
  texture()
  function mountains() {
    terrain = []
    for (let i = 3; i >= 1; i--) {
      const path = new Path2D()
      path.moveTo(-1, h + 1)
      for (let x = 0; x <= W; x++) {
        let p = x / W,
          y = profile(x, i)
        if (small) {
          // Look across the inlet and keep both banks entirely in the shot.
          const cut = clamp((0.53 - p) / 0.26) + clamp((p - 0.76) / 0.21)
          const height =
            Math.pow(1 - p, 6) * 0.31 +
            Math.pow(p, 7) * 0.21 +
            0.058 * cut +
            0.009
          const detail =
            0.84 +
            N(p * 9, 12 * i) * 0.48 +
            N(p * 30, 4 * i) * 0.21 +
            N(p * 85, i * 55) * 0.112 +
            N(p * 238, i * 61) * 0.056
          y =
            h -
            (0.42 + 0.29 * i) *
              height *
              detail *
              Math.min(0.93 * W, h) *
              clamp(Math.abs(p - 0.635) * 3.2 - 0.27 * (3 - i))
        } else
          y = mix(
            y,
            h + 1,
            clamp(
              1.4 -
                (Math.abs(x - W * 0.72) / Math.min(W * 0.165, H * 0.216)) * 0.96
            )
          )
        path.lineTo(x, Math.min(h + 1, y + 0.5))
      }
      path.lineTo(W + 1, h + 1)
      path.closePath()
      terrain.push(path)
    }
  }
  function backdrop() {
    const [sunAlt, moonAlt, sx, mx, stars] = state()
    dusk = stars
    const night = moonAlt >= -1 || sunAlt < -2.12

    const big = Math.min(
      small ? W * 0.134 : W * 0.165,
      H * (small ? 0.142 : 0.216)
    )
    const where = (x, isMoon) =>
      W *
      ((small
        ? isMoon
          ? 0.54 + (x - 0.69) * 2.55
          : 0.59 + (x - 0.688) * 1.65
        : x) +
        0.011 * px)
    const sunR = big * (1 - clamp((sunAlt - 1.06) / 0.78) * 0.43)
    const moonR = big * (small ? 0.54 : 0.46)
    const top = (a, r, moon) => {
      let t = moon ? a * big * 0.94 : a * big
      if (small && a > 0)
        t += Math.max(0, h * 0.67 - 1.75 * big) * Math.pow(a / 1.9, 1.8)
      if (moon && a < 0) t = a * r
      return h - t - py * r * 0.032 * clamp(a)
    }
    const sunX = where(sx, false),
      sunY = top(sunAlt, sunR, false),
      moonX = where(mx, true),
      moonY = top(moonAlt, moonR, true)
    R = night ? moonR : sunR
    X = night ? moonX : sunX
    Y = night ? moonY : sunY
    orb = clamp((h - Y) / R + 1)
    glint = smooth(orb) * (night ? 0.78 : 1)
    if (sunAlt < -1 && moonAlt < -1) {
      const transfer = smooth(clamp((moonAlt + 1.5) * 2))
      X = mix(sunX, moonX, transfer)
      R = mix(sunR, moonR, transfer)
    }
    let bg = g.createLinearGradient(0, 0, 0, h)
    ;[0, small ? 0.42 : 0.38, small ? 0.79 : 0.77, 1].forEach((a, i) =>
      bg.addColorStop(a, rgb(cols[i]))
    )
    g.fillStyle = bg
    g.fillRect(0, 0, W, h)
    function aura(x, y, r, opacity, moon) {
      if (opacity <= 0.001) return
      let glow = g.createRadialGradient(
        x,
        y,
        0,
        x,
        y,
        (moon ? 4.7 : small ? 4.55 : 3.2) * r
      )
      glow.addColorStop(0, rgb(cols[4], opacity))
      glow.addColorStop(
        moon ? 0.22 : small ? 0.22 : 0.31,
        rgb(cols[5], (moon ? 0.45 : 0.79) * opacity)
      )
      glow.addColorStop(0.55, rgb(cols[5], (moon ? 0.13 : 0.29) * opacity))
      glow.addColorStop(1, rgb(cols[5], 0))
      g.fillStyle = glow
      g.fillRect(0, 0, W, h)
    }
    aura(sunX, sunY, sunR, clamp((sunAlt + 2.3) / 1.4), false)
    aura(moonX, moonY, moonR, clamp((moonAlt + 1.27) * 1.03), true)
    if (stars > 0.02) {
      g.fillStyle = '#fff7ed'
      let scale = clamp(W / 970, 0.67, 1.2)
      for (let i = 0; i < (small ? 340 : 820); i++) {
        let x = (0.5 + noise[4010 + i]) * W,
          y = (0.5 + noise[5210 + i]) * h,
          b = (0.5 + noise[7854 + i]) ** 5
        g.globalAlpha =
          stars *
          (0.32 + b * 0.63) *
          clamp(1.5 - (1.45 * y) / h) *
          clamp(Math.hypot(x - moonX, y - moonY) / moonR - 1)
        let s = scale * (0.83 + b * 1.07)
        g.fillRect(x, y, s, s)
        if (b > 0.9) {
          g.globalAlpha *= 0.28
          g.fillRect(x - s * 1.5, y + s * 0.25, s * 4, s * 0.5)
          g.fillRect(x + s * 0.25, y - s * 1.5, s * 0.5, s * 4)
        }
      }
      g.globalAlpha = 1
    }
    function body(x, y, r, isMoon) {
      if (y - r > h) return
      g.save()
      const sun = g.createLinearGradient(x, y - r, x, y + r)
      sun.addColorStop(0, rgb(cols[4]))
      sun.addColorStop(0.57, rgb(cols[4]))
      sun.addColorStop(1, rgb(isMoon ? cols[4] : cols[5]))
      g.fillStyle = sun
      g.shadowColor = rgb(cols[4], 0.62)
      g.shadowBlur = 0.115 * r
      g.beginPath()
      g.arc(x, y, r, 0, tau)
      g.fill()
      g.shadowBlur = 0
      if (isMoon) {
        g.clip()
        g.drawImage(lunarMap, x - r, y - r, 2 * r, 2 * r)
      }
      g.restore()
    }
    body(sunX, sunY, sunR, false)
    body(moonX, moonY, moonR, true)
    g.globalCompositeOperation = 'soft-light'
    g.globalAlpha = small ? 0.54 : 0.28
    g.drawImage(skyTexture, -W * 0.05, 0, W * 1.1, h)
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
    for (let i = 0; i < 80; i++) {
      let x = (noise[542 + i] + 0.5) * W,
        y = (noise[7 + i] + 0.5) * h * 0.85,
        rx = W * 0.19 * (noise[i + 70] + 0.52)
      g.fillStyle = rgb(cols[1], 0.04)
      g.beginPath()
      g.ellipse(
        x,
        y,
        rx,
        (1 + noise[i + 27] * 2) * (small ? 0.71 : 1),
        -0.032,
        0,
        tau
      )
      g.fill()
    }
    for (let i = 0; i < terrain.length; i++) {
      g.fillStyle = rgb(i === 2 ? cols[7] : cols[0], [0.25, 0.52, 0.86][i])
      g.fill(terrain[i])
    }
    skyline = g.getImageData(0, 0, W, h).data
  }
  function resize() {
    const r = canvas.getBoundingClientRect()
    if (!r.width || !r.height || document.hidden || stopped) return
    small = r.width <= r.height
    const k = Math.min(
      small ? 1.65 : 1.1,
      1240 / r.width,
      1150 / r.height,
      Math.sqrt(budget / (r.width * r.height))
    )
    W = canvas.width = sky.width = Math.floor(r.width * k)
    H = canvas.height = Math.floor(r.height * k)
    h = sky.height = Math.round(H * (small ? 0.453 : 0.564))
    sea = ctx.createImageData(W, H - h)
    mountains()
    backdrop()
    draw(clock)
    dirty = false
    canvas.style.opacity = '1'
  }
  function water(t) {
    const data = sea.data,
      L = H - h,
      base = cols[6],
      deep = cols[7],
      light = cols[4]
    const beam = 1 / Math.max(R, W * 0.063),
      chop = small ? 1.58 : 1,
      shadeR = 0.44 + 0.56 * glint
    let j = 0
    for (let row = 0; row < L; row++) {
      let q = row / L,
        d = 1 / (0.17 + q),
        amp = 0.018 + 0.31 * q,
        st = (small ? 1.5 : 1) / (14 + q * W * 0.06),
        b = Math.sqrt(q)
      let red = mix(base[0], deep[0], b),
        green = mix(base[1], deep[1], b),
        blue = mix(base[2], deep[2], b)
      const ny = 31 * d * chop + 2 * t,
        wy = 8 * d * chop - t * 0.7
      const wind = 0.04 * drift * Math.sin(16 * q - 4 * t)
      for (let x = 0; x < W; x++) {
        let fx = (x - X) * beam
        let w =
          N(x * st, ny) * 0.82 +
          N(x * st * 0.42, wy) * 0.7 +
          N(x * st * 2.82, ny * 2.2 - t * 5) * 0.32 +
          N(x * st * 8, ny * 2.4 - t) * 0.17
        let lean = Math.abs(fx + w * 0.31 + wind)
        let a = 1 / (1 + lean * lean * (2 + 13 * q)),
          patch = w + 0.17 * N(x * 0.06, ny * 2)
        let l =
          glint *
          clamp((patch - 0.16 - 0.225 * q - 0.55 * lean + swell * 0.1) * 13) *
          (0.95 - 0.37 * q)
        let r = clamp(
          (0.75 - q + w * 0.62) * (a * 0.9 * shadeR + 0.18) + 0.25 * w,
          0,
          0.77
        )
        let yy = Math.max(
          0,
          h -
            1 -
            Math.floor(q * h * 0.9 * (0.84 + w * 0.64) + Math.abs(w) * amp * h)
        )
        let id =
          (yy * W +
            clamp(Math.floor(x + w * W * (0.004 + q * 0.085)), 0, W - 1)) *
          4
        let lum = 1 + w * 0.52 - q * 0.09
        data[j++] = mix(mix(red * lum, skyline[id], r), light[0], l)
        data[j++] = mix(
          mix(green * lum, skyline[id + 1] * 0.91, r),
          light[1],
          l
        )
        data[j++] = mix(mix(blue * lum, skyline[id + 2] * 0.79, r), light[2], l)
        data[j++] = 255
      }
    }
    ctx.putImageData(sea, 0, h)
  }
  function birds(t) {
    if (dusk > 0.68) return
    ctx.strokeStyle = rgb(cols[0], 0.75 * clamp(1 - dusk * 1.46))
    ctx.lineWidth = Math.max(1, W / 1280)
    ctx.lineCap = 'round'
    for (let i = 0; i < 9; i++) {
      let x =
          W *
          ((small ? 0.28 : 0.49) +
            0.24 * Math.sin(t * 0.058) +
            noise[31 + i] * 0.16),
        y =
          h *
          ((small ? 0.61 : 0.39) +
            0.09 * Math.sin(t * 0.15) +
            0.17 * noise[55 + i])
      let a =
          (0.0048 + 0.0023 * Math.sin(i * 4)) *
          Math.min(1450, W + (small ? 84 : 310)),
        b = a * Math.sin(t * (1.7 + noise[i]) + i * 3) * 0.45
      ctx.beginPath()
      ctx.moveTo(x - a, y - b)
      ctx.quadraticCurveTo(x - a * 0.35, y - a * 0.24, x, y)
      ctx.quadraticCurveTo(x + a * 0.5, y - a * 0.28, x + a, y - b)
      ctx.stroke()
    }
  }
  function draw(t) {
    ctx.drawImage(sky, 0, 0)
    water(t)
    birds(t)
  }
  function tick(ms) {
    raf = 0
    if (stopped || paused || document.hidden) return
    if (ms - last < frameMs && !motion.matches) {
      schedule()
      return
    }
    const begin = performance.now()
    clock += Math.min(90, ms - last) / 1650
    last = ms
    if (duration) {
      const f = clamp((ms - origin) / duration)
      phase = mix(from, goal, playing ? f : smooth(f))
      if (f >= 1) {
        duration = 0
        phase = goal
      }
      dirty = true
    }
    if (Math.abs(px - tx) + Math.abs(py - ty) > 0.006) {
      px = mix(px, tx, 0.11)
      py = mix(py, ty, 0.11)
      dirty = true
    }
    swell *= 0.86
    drift *= 0.87
    if (dirty) {
      backdrop()
      dirty = false
    }
    draw(clock)
    // Repeated slow draws lower resolution first, then lower the refresh rate.
    overruns =
      performance.now() - begin > frameMs * 0.82
        ? overruns + 1
        : Math.max(0, overruns - 1)
    if (overruns >= 7) {
      overruns = 0
      if (budget > 190000) {
        budget = Math.max(175000, budget * 0.68)
        resize()
      }
      frameMs = Math.min(82, frameMs + 9)
    }
    schedule()
  }
  function schedule() {
    if (!raf && !stopped && !paused && !document.hidden && !motion.matches)
      raf = requestAnimationFrame(tick)
  }
  function halt() {
    cancelAnimationFrame(raf)
    raf = 0
  }
  function resume() {
    halt()
    if (stopped || paused || document.hidden) return
    last = performance.now()
    if (motion.matches) {
      phase = goal
      duration = 0
    }
    resize()
    schedule()
  }
  function measure() {
    if (
      cachedWidth === canvas.clientWidth &&
      cachedHeight === canvas.clientHeight
    )
      return
    cachedWidth = canvas.clientWidth
    cachedHeight = canvas.clientHeight
    if (!paused) resize()
  }
  function change(next, ms, auto) {
    if (goal === next) return
    goal = next
    playing = auto
    from = phase
    origin = performance.now()
    duration = motion.matches ? 0 : ms
    swell = 1
    drift = 1
    if (!duration) {
      phase = goal
      if (!paused && !document.hidden) {
        backdrop()
        draw(clock)
      }
    }
    schedule()
  }
  function point(evt) {
    if (evt.pointerType !== 'mouse' || motion.matches) return
    const r = canvas.getBoundingClientRect()
    tx = ((evt.clientX - r.left) / r.width) * 2 - 1
    ty = ((evt.clientY - r.top) / r.height) * 2 - 1
    if (evt.clientY > r.top + (r.height * h) / H)
      drift = clamp((evt.movementX || 0) * 0.45, -3, 3)
  }
  function suspend(value) {
    paused = value
    if (value) halt()
    else resume()
  }
  function visibility() {
    if (document.hidden) halt()
    else resume()
  }

  measure()
  window.visualViewport?.addEventListener('resize', measure)
  window.addEventListener('resize', measure)
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pagehide', halt)
  window.addEventListener('pageshow', resume)
  motion.addEventListener?.('change', resume)
  schedule()
  return {
    change,
    point,
    suspend,
    dispose() {
      stopped = true
      halt()
      window.visualViewport?.removeEventListener('resize', measure)
      window.removeEventListener('resize', measure)
      window.removeEventListener('pagehide', halt)
      window.removeEventListener('pageshow', resume)
      motion.removeEventListener?.('change', resume)
      document.removeEventListener('visibilitychange', visibility)
      sky.width = 0
      canvas.width = 0
      canvas.style.opacity = '0'
      sea = null
      skyline = null
    }
  }
}
