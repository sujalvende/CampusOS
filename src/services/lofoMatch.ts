import type { LofoItem } from '@/types/lofo'

export interface LofoMatch {
  item: LofoItem
  score: number
  reasons: string[]
}

const STOP = new Set(['the', 'and', 'for', 'with', 'near', 'from', 'in', 'on', 'at', 'of', 'a', 'an', 'my', 'is', 'it'])

function tokens(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP.has(w)),
  )
}

/**
 * Compares an item against opposite-kind active items using category,
 * item name, description keywords, and campus location.
 */
export function findSmartMatches(target: LofoItem, pool: LofoItem[]): LofoMatch[] {
  if (target.status === 'resolved') return []
  const tName = tokens(target.name)
  const tDesc = tokens(target.description)
  const tLoc = tokens(target.location)

  const results: LofoMatch[] = []
  for (const cand of pool) {
    if (cand.id === target.id || cand.kind === target.kind || cand.status === 'resolved') continue

    let score = 0
    const reasons: string[] = []

    if (cand.category === target.category) {
      score += 30
      reasons.push(`Same category (${cand.category})`)
    }

    const cName = tokens(cand.name)
    const nameHits = [...tName].filter((w) => cName.has(w))
    if (nameHits.length > 0) {
      score += nameHits.length * 25
      reasons.push(`Name match: ${nameHits.slice(0, 3).join(', ')}`)
    }

    const cDesc = tokens(cand.description)
    const descHits = [...tDesc].filter((w) => cDesc.has(w) || cName.has(w))
    if (descHits.length > 0) {
      score += Math.min(30, descHits.length * 10)
      reasons.push(`Matching details: ${descHits.slice(0, 3).join(', ')}`)
    }

    const cLoc = tokens(cand.location)
    const locHits = [...tLoc].filter((w) => cLoc.has(w))
    if (cand.location === target.location) {
      score += 25
      reasons.push(`Same location (${cand.location})`)
    } else if (locHits.length > 0) {
      score += 12
      reasons.push(`Near ${cand.location}`)
    }

    if (score >= 40) {
      results.push({ item: cand, score, reasons })
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 3)
}
