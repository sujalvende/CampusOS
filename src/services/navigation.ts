export type NodeKind = 'walk' | 'stairs' | 'skybridge'
export interface MapNode { id: string; label: string; building: string; floor: number; x: number; y: number }
export interface MapEdge { a: string; b: string; m: number; kind: NodeKind; text: string }

// Schematic coordinates are in a 760 x 420 "section elevation" drawing - not survey data.
export const NODES: MapNode[] = [
  { id: 'N_A_LOB', label: 'Block A Lobby', building: 'Block A', floor: 1, x: 110, y: 330 },
  { id: 'N_A_102', label: 'Room A-102', building: 'Block A', floor: 1, x: 60, y: 330 },
  { id: 'N_A_G6', label: 'Room G6', building: 'Block A', floor: 1, x: 40, y: 310 },
  { id: 'N_A_104', label: 'Room 104 (FYIT)', building: 'Block A', floor: 1, x: 80, y: 310 },
  { id: 'N_A_105', label: 'Room 105 (SYIT)', building: 'Block A', floor: 1, x: 135, y: 310 },
  { id: 'N_A_106', label: 'Room 106 (TYIT)', building: 'Block A', floor: 1, x: 155, y: 330 },
  { id: 'N_A_F2', label: 'Block A 2nd Floor', building: 'Block A', floor: 2, x: 110, y: 250 },
  { id: 'N_A_204', label: 'Room A-204', building: 'Block A', floor: 2, x: 60, y: 250 },
  { id: 'N_A_107', label: 'Room 107 (SYCS)', building: 'Block A', floor: 2, x: 40, y: 230 },
  { id: 'N_A_108', label: 'Room 108', building: 'Block A', floor: 2, x: 85, y: 230 },
  { id: 'N_A_109', label: 'Room 109 (FYCS)', building: 'Block A', floor: 2, x: 135, y: 230 },
  { id: 'N_A_110', label: 'Room 110 (TYCS)', building: 'Block A', floor: 2, x: 155, y: 250 },
  { id: 'N_A_F3', label: 'Block A 3rd Floor', building: 'Block A', floor: 3, x: 110, y: 170 },
  { id: 'N_A_301', label: 'Room A-301', building: 'Block A', floor: 3, x: 60, y: 170 },
  { id: 'N_A_607', label: 'Room 607', building: 'Block A', floor: 3, x: 145, y: 170 },
  { id: 'N_B_F1', label: 'Block B 1st Floor', building: 'Block B', floor: 1, x: 330, y: 330 },
  { id: 'N_B_105', label: 'Room B-105', building: 'Block B', floor: 1, x: 385, y: 330 },
  { id: 'N_B_LAB1', label: 'IT/CS Lab 1', building: 'Block B', floor: 1, x: 310, y: 310 },
  { id: 'N_B_LAB2', label: 'IT/CS Lab 2', building: 'Block B', floor: 1, x: 430, y: 310 },
  { id: 'N_B_F2', label: 'Block B 2nd Floor', building: 'Block B', floor: 2, x: 330, y: 250 },
  { id: 'N_B_LAB3', label: 'IT/CS Lab 3', building: 'Block B', floor: 2, x: 390, y: 250 },
  { id: 'N_B_ELEC', label: 'Electronics Lab', building: 'Block B', floor: 2, x: 435, y: 230 },
  { id: 'N_C_LOB', label: 'Central Concourse', building: 'Central', floor: 1, x: 500, y: 330 },
  { id: 'N_AUD', label: 'Main Auditorium', building: 'Central', floor: 1, x: 560, y: 330 },
  { id: 'N_SPORTS', label: 'Sports Ground', building: 'Central', floor: 1, x: 530, y: 305 },
  { id: 'N_LIB_F1', label: 'Library Entrance', building: 'Library', floor: 1, x: 650, y: 330 },
  { id: 'N_LIB_F2', label: 'Library 2nd Floor', building: 'Library', floor: 2, x: 650, y: 250 },
  { id: 'N_LIB_SEM', label: 'Seminar Hall', building: 'Library', floor: 2, x: 705, y: 250 },
]
export const EDGES: MapEdge[] = [
  { a: 'N_A_LOB', b: 'N_A_102', m: 8, kind: 'walk', text: 'Walk along the Block A ground corridor' },
  { a: 'N_A_LOB', b: 'N_A_G6', m: 10, kind: 'walk', text: 'Walk to Ground Hall G6' },
  { a: 'N_A_LOB', b: 'N_A_104', m: 12, kind: 'walk', text: 'Walk to Classroom 104' },
  { a: 'N_A_LOB', b: 'N_A_105', m: 14, kind: 'walk', text: 'Walk to Classroom 105' },
  { a: 'N_A_LOB', b: 'N_A_106', m: 16, kind: 'walk', text: 'Walk to Classroom 106' },
  { a: 'N_A_LOB', b: 'N_A_F2', m: 25, kind: 'stairs', text: 'Take the stairs up to Floor 2' },
  { a: 'N_A_F2', b: 'N_A_204', m: 12, kind: 'walk', text: 'Follow the Floor 2 corridor' },
  { a: 'N_A_F2', b: 'N_A_107', m: 10, kind: 'walk', text: 'Walk to Classroom 107' },
  { a: 'N_A_F2', b: 'N_A_108', m: 8, kind: 'walk', text: 'Walk to Classroom 108' },
  { a: 'N_A_F2', b: 'N_A_109', m: 12, kind: 'walk', text: 'Walk to Classroom 109' },
  { a: 'N_A_F2', b: 'N_A_110', m: 15, kind: 'walk', text: 'Walk to Classroom 110' },
  { a: 'N_A_F2', b: 'N_A_F3', m: 20, kind: 'stairs', text: 'Take the stairs up to Floor 3' },
  { a: 'N_A_F3', b: 'N_A_301', m: 10, kind: 'walk', text: 'Follow the Floor 3 corridor' },
  { a: 'N_A_F3', b: 'N_A_607', m: 14, kind: 'walk', text: 'Walk to Room 607' },
  { a: 'N_A_F2', b: 'N_B_F1', m: 40, kind: 'skybridge', text: 'Cross the Skybridge and ramp down into Block B' },
  { a: 'N_B_F1', b: 'N_B_105', m: 15, kind: 'walk', text: 'Continue along the corridor' },
  { a: 'N_B_F1', b: 'N_B_LAB1', m: 10, kind: 'walk', text: 'Enter IT/CS Lab 1' },
  { a: 'N_B_F1', b: 'N_B_LAB2', m: 18, kind: 'walk', text: 'Walk down the hall to IT/CS Lab 2' },
  { a: 'N_B_F1', b: 'N_B_F2', m: 22, kind: 'stairs', text: 'Take the Block B stairs up to Floor 2' },
  { a: 'N_B_F2', b: 'N_B_LAB3', m: 14, kind: 'walk', text: 'Walk along Floor 2 to IT/CS Lab 3' },
  { a: 'N_B_F2', b: 'N_B_ELEC', m: 20, kind: 'walk', text: 'Continue to the Electronics Lab' },
  { a: 'N_A_LOB', b: 'N_C_LOB', m: 45, kind: 'walk', text: 'Walk the open plaza path east' },
  { a: 'N_B_F1', b: 'N_C_LOB', m: 50, kind: 'walk', text: 'Walk the covered path east' },
  { a: 'N_C_LOB', b: 'N_AUD', m: 20, kind: 'walk', text: 'Enter the Auditorium foyer' },
  { a: 'N_C_LOB', b: 'N_SPORTS', m: 25, kind: 'walk', text: 'Head out to the Sports Ground' },
  { a: 'N_C_LOB', b: 'N_LIB_F1', m: 35, kind: 'walk', text: 'Walk to the Library entrance' },
  { a: 'N_LIB_F1', b: 'N_LIB_F2', m: 18, kind: 'stairs', text: 'Take the stairs up to Floor 2' },
  { a: 'N_LIB_F2', b: 'N_LIB_SEM', m: 10, kind: 'walk', text: 'Follow the reading-room corridor' },
]
export const WALK_M_PER_MIN = 66.7
export const nodeById = (id: string) => NODES.find((n) => n.id === id)!

export interface RouteStep { from: MapNode; to: MapNode; edge: MapEdge; text: string; m: number }
export interface Route { path: MapNode[]; steps: RouteStep[]; meters: number; minutes: number }

/** Dijkstra over the schematic path graph. */
export function shortestRoute(fromId: string, toId: string): Route | null {
  const dist = new Map<string, number>(NODES.map((n) => [n.id, Infinity]))
  const prev = new Map<string, { id: string; edge: MapEdge }>()
  const todo = new Set(NODES.map((n) => n.id))
  dist.set(fromId, 0)
  while (todo.size) {
    let u = ''
    let best = Infinity
    todo.forEach((id) => { if (dist.get(id)! < best) { best = dist.get(id)!; u = id } })
    if (!u) break
    todo.delete(u)
    if (u === toId) break
    for (const e of EDGES) {
      const v = e.a === u ? e.b : e.b === u ? e.a : null
      if (!v || !todo.has(v)) continue
      const alt = dist.get(u)! + e.m
      if (alt < dist.get(v)!) { dist.set(v, alt); prev.set(v, { id: u, edge: e }) }
    }
  }
  if (!isFinite(dist.get(toId)!)) return null
  const ids = [toId]
  const steps: RouteStep[] = []
  for (let c = toId; c !== fromId;) {
    const p = prev.get(c)!
    const to = nodeById(c)
    const from = nodeById(p.id)
    steps.unshift({ from, to, edge: p.edge, m: p.edge.m, text: p.edge.text })
    ids.unshift(p.id)
    c = p.id
  }
  const meters = dist.get(toId)!
  return { path: ids.map(nodeById), steps, meters, minutes: meters / WALK_M_PER_MIN }
}
