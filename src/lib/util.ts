export const uid = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
export const cn = (...a: Array<string | false | null | undefined>) => a.filter(Boolean).join(' ')

export function download(name: string, mime: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function toCsv(rows: Array<Record<string, string | number | boolean | null>>) {
  if (!rows.length) return ''
  const keys = Object.keys(rows[0])
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n')
}

const icsDate = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
export function buildIcs(o: { id: string; title: string; description: string; start: number; end: number; location: string }) {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CampusOS//Demo//EN', 'BEGIN:VEVENT',
    `UID:${o.id}@campusos.demo`, `DTSTAMP:${icsDate(Date.now())}`, `DTSTART:${icsDate(o.start)}`, `DTEND:${icsDate(o.end)}`,
    `SUMMARY:${esc(o.title)}`, `DESCRIPTION:${esc(o.description)}`, `LOCATION:${esc(o.location)}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
}

/** Compress an image file to a small JPEG data URL (max edge 560px). */
export function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Please choose an image file.'))
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const s = Math.min(1, 560 / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * s)
      c.height = Math.round(img.height * s)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      const out = c.toDataURL('image/jpeg', 0.55)
      if (out.length > 120_000) reject(new Error('Image is still too large after compression.'))
      else resolve(out)
    }
    img.onerror = () => reject(new Error('Could not read that image.'))
    img.src = url
  })
}

export function sampleProof(label: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#EBE8DE"/><path d="M0 150h320M0 100h320M0 50h320M80 0v200M160 0v200M240 0v200" stroke="#D8D6CE"/><rect x="104" y="64" width="112" height="72" fill="#C8F169" stroke="#171C1F" stroke-width="3"/><path d="M128 100l20 20 40-40" stroke="#171C1F" stroke-width="6" fill="none"/><text x="160" y="168" font-family="monospace" font-size="12" text-anchor="middle" fill="#171C1F">${label} - DEMO PROOF</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}
