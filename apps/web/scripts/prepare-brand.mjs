import sharp from 'sharp'
import { mkdir, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'

const SRC = join(process.cwd(), 'brand-src')
const OUT = join(process.cwd(), 'public', 'brand')
const STICKERS = join(OUT, 'stickers')
// Reference-only output; kept out of public/ so it is not deployed.
const DOCS = join(process.cwd(), '..', '..', 'docs', 'brand')

async function logos() {
  for (const [name, width] of [['logo-wide', 1600], ['logo-square', 800]]) {
    await sharp(join(SRC, `${name}.png`)).trim().resize({ width }).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`))
  }
}

async function banners() {
  for (const name of ['banner-hero', 'banner-wide']) {
    await sharp(join(SRC, `${name}.png`)).resize({ width: 1800, withoutEnlargement: true }).webp({ quality: 72 }).toFile(join(OUT, `${name}.webp`))
  }
}

// --- sticker sheet ---------------------------------------------------------

const ALPHA_MIN = 16 // at 8 the faint glow glues cat-r2c7, the thought cloud and cat-r2c8 into one component
const SCALE = 2 // analyse at half resolution for speed
const ICON_ROW_Y = 860 // full-res Y: everything below is the icon row
const SMALL_AREA = 6000 // full-res px²: below this a component is a floating sprite
const ICON_GAP = 8 // real gaps between icons are 14–26 px; only the overlapping sparkle pair must merge

// labels[i] = 1-based component id for every opaque half-res pixel, 0 for background
async function components(alphaBuf, w, h, labels) {
  const seen = labels
  const comps = []
  const stack = []
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (seen[i] || alphaBuf[i] <= ALPHA_MIN) continue
      let n = 0, x0 = x, x1 = x, y0 = y, y1 = y
      const id = comps.length + 1
      stack.push(i); seen[i] = id
      while (stack.length) {
        const j = stack.pop(); n++
        const cx = j % w, cy = (j - cx) / w
        if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
          const k = ny * w + nx
          if (!seen[k] && alphaBuf[k] > ALPHA_MIN) { seen[k] = id; stack.push(k) }
        }
      }
      comps.push({ ids: [id], area: n * SCALE * SCALE, x0: x0 * SCALE, y0: y0 * SCALE, x1: x1 * SCALE, y1: y1 * SCALE })
    }
  }
  return comps
}

function union(a, b) {
  return { ids: [...a.ids, ...b.ids], area: a.area + b.area, x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }
}
const cx = (c) => (c.x0 + c.x1) / 2
const cy = (c) => (c.y0 + c.y1) / 2

// Split a box that is much wider than its neighbours at the thinnest column of its middle third.
function splitWide(box, alphaFull, W, medianWidth) {
  const width = box.x1 - box.x0
  if (width < medianWidth * 1.6) return [box]
  let best = -1, bestCount = Infinity
  const from = box.x0 + Math.floor(width / 3), to = box.x1 - Math.floor(width / 3)
  for (let x = from; x <= to; x++) {
    let count = 0
    for (let y = box.y0; y <= box.y1; y++) if (alphaFull[y * W + x] > ALPHA_MIN) count++
    if (count < bestCount) { bestCount = count; best = x }
  }
  return [{ ...box, x1: best }, { ...box, x0: best + 1 }]
}

async function stickers() {
  const img = sharp(join(SRC, 'sticker-sheet.png')).ensureAlpha()
  const { width: W, height: H } = await img.metadata()
  const alphaFull = await img.clone().extractChannel('alpha').raw().toBuffer()
  const small = await img.clone().resize({ width: Math.floor(W / SCALE) }).extractChannel('alpha').raw().toBuffer()
  const w = Math.floor(W / SCALE), h = Math.floor(H / SCALE)
  const owner = new Int32Array(w * h)
  const comps = await components(small, w, h, owner)

  const catBig = comps.filter((c) => c.y0 < ICON_ROW_Y && c.area >= SMALL_AREA)
  const catSmall = comps.filter((c) => c.y0 < ICON_ROW_Y && c.area < SMALL_AREA)
  const iconComps = comps.filter((c) => c.y0 >= ICON_ROW_Y)

  // 1) split merged cats
  const widths = catBig.map((c) => c.x1 - c.x0).sort((a, b) => a - b)
  const median = widths[Math.floor(widths.length / 2)]
  let cats = catBig.flatMap((c) => splitWide(c, alphaFull, W, median))

  // 2) attach floating sprites to the nearest cat
  for (const s of catSmall) {
    let best = null, bestD = Infinity
    for (let i = 0; i < cats.length; i++) {
      const d = Math.hypot(cx(cats[i]) - cx(s), cy(cats[i]) - cy(s))
      if (d < bestD) { bestD = d; best = i }
    }
    if (best !== null && bestD < 220) cats[best] = union(cats[best], s)
  }

  // 3) icons: merge by horizontal proximity
  iconComps.sort((a, b) => a.x0 - b.x0)
  const icons = []
  for (const c of iconComps) {
    const last = icons[icons.length - 1]
    if (last && c.x0 - last.x1 < ICON_GAP) icons[icons.length - 1] = union(last, c)
    else icons.push(c)
  }

  // 4) rows: cluster cats by vertical centre, then sort by x
  cats.sort((a, b) => cy(a) - cy(b))
  const rows = []
  for (const c of cats) {
    const row = rows.find((r) => Math.abs(cy(r[0]) - cy(c)) < 110)
    if (row) row.push(c); else rows.push([c])
  }
  rows.forEach((r) => r.sort((a, b) => a.x0 - b.x0))

  const totalCats = rows.reduce((n, r) => n + r.length, 0)
  if (totalCats !== 36 || icons.length !== 13) {
    throw new Error(`Sticker slicing produced ${totalCats} cats in ${rows.length} rows and ${icons.length} icons; expected 36 and 13. Adjust SMALL_AREA / ICON_GAP / splitWide.`)
  }

  await rm(STICKERS, { recursive: true, force: true })
  await mkdir(STICKERS, { recursive: true })
  const manifest = {}
  const PAD = 6
  async function emit(key, box) {
    const left = Math.max(0, box.x0 - PAD), top = Math.max(0, box.y0 - PAD)
    const width = Math.min(W - left, box.x1 - box.x0 + PAD * 2), height = Math.min(H - top, box.y1 - box.y0 + PAD * 2)
    const file = `${key}.png`
    // Bounding boxes of neighbours overlap: clear pixels that belong only to other stickers' components.
    const own = new Set(box.ids)
    const px = await sharp(join(SRC, 'sticker-sheet.png')).ensureAlpha().extract({ left, top, width, height }).raw().toBuffer()
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const hx = Math.floor((left + x) / SCALE), hy = Math.floor((top + y) / SCALE)
      let mine = false, foreign = false
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = hx + dx, ny = hy + dy
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
        const l = owner[ny * w + nx]
        if (l) { if (own.has(l)) mine = true; else foreign = true }
      }
      if (foreign && !mine) px[(y * width + x) * 4 + 3] = 0
    }
    const info = await sharp(px, { raw: { width, height, channels: 4 } })
      .resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true })
      .png({ compressionLevel: 9 }).toFile(join(STICKERS, file))
    manifest[key] = { file, width: info.width, height: info.height }
  }
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) await emit(`cat-r${r + 1}c${c + 1}`, rows[r][c])
  for (let i = 0; i < icons.length; i++) await emit(`icon-${String(i + 1).padStart(2, '0')}`, icons[i])
  await writeFile(join(STICKERS, 'manifest.json'), JSON.stringify(manifest, null, 2))

  // contact sheet for eyeballing
  await mkdir(DOCS, { recursive: true })
  const tiles = Object.entries(manifest).map(([key, m], i) => ({ key, m, i }))
  const cell = 160, cols = 10, rowsN = Math.ceil(tiles.length / cols)
  const composite = await Promise.all(tiles.map(async ({ key, i }) => ({
    input: await sharp(join(STICKERS, `${key}.png`)).resize({ width: cell - 20, height: cell - 40, fit: 'inside' }).toBuffer(),
    left: (i % cols) * cell + 10, top: Math.floor(i / cols) * cell + 10,
  })))
  const labels = tiles.map(({ key, i }) => ({
    input: Buffer.from(`<svg width="${cell}" height="20"><text x="4" y="14" font-family="monospace" font-size="11" fill="#fff">${key}</text></svg>`),
    left: (i % cols) * cell, top: Math.floor(i / cols) * cell + cell - 22,
  }))
  await sharp({ create: { width: cols * cell, height: rowsN * cell, channels: 4, background: '#2a1a3a' } })
    .composite([...composite, ...labels]).png().toFile(join(DOCS, 'stickers-contact-sheet.png'))
}

await mkdir(OUT, { recursive: true })
await logos()
await banners()
await stickers()
console.log('brand assets ready in public/brand')
