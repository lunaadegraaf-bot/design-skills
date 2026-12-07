// Genereert alle PWA-iconen uit het vector-woordmerk.
// Gebruik: npm run icons
import sharp from 'sharp'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const src = readFileSync(new URL('../src/components/ui/logoPath.ts', import.meta.url), 'utf8')
const d = src.match(/LOGO_PATH =\s*'([^']+)'/)[1]
const out = new URL('../public/icons/', import.meta.url)
mkdirSync(out, { recursive: true })

/** @param {{ size: number, logoWidth: number, rounded?: boolean }} o */
function iconSvg({ size, logoWidth, rounded = false }) {
  const s = logoWidth / 202
  const lw = 202 * s
  const lh = 110 * s
  const x = (size - lw) / 2
  const y = (size - lh) / 2 - size * 0.01
  const r = rounded ? size * 0.22 : 0
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <radialGradient id="glow" cx="50%" cy="62%" r="60%">
      <stop offset="0" stop-color="#F055A8" stop-opacity="0.34"/>
      <stop offset="0.45" stop-color="#7A2E63" stop-opacity="0.18"/>
      <stop offset="1" stop-color="#09080D" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="plum" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#17131F"/>
      <stop offset="1" stop-color="#09080D"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${r}" fill="url(#plum)"/>
  <rect width="${size}" height="${size}" rx="${r}" fill="url(#glow)"/>
  <path transform="translate(${x} ${y}) scale(${s})" fill="#F5EEF4" fill-rule="evenodd" d="${d}"/>
</svg>`
}

const jobs = [
  { file: 'icon-192.png', size: 192, logoWidth: 192 * 0.7 },
  { file: 'icon-512.png', size: 512, logoWidth: 512 * 0.7 },
  // maskable: logo binnen de veilige zone (80% cirkel)
  { file: 'icon-maskable-192.png', size: 192, logoWidth: 192 * 0.56 },
  { file: 'icon-maskable-512.png', size: 512, logoWidth: 512 * 0.56 },
  { file: 'apple-touch-icon.png', size: 180, logoWidth: 180 * 0.66 },
  { file: 'favicon-32.png', size: 32, logoWidth: 32 * 0.86 },
]

for (const j of jobs) {
  await sharp(Buffer.from(iconSvg(j))).png().toFile(new URL(j.file, out).pathname)
  console.log('✓', j.file)
}
writeFileSync(new URL('icon.svg', out), iconSvg({ size: 512, logoWidth: 512 * 0.7, rounded: true }))
console.log('✓ icon.svg')
