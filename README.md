<<<<<<< HEAD
# CampusOS — The Campus Field Guide

A localStorage-only prototype of CampusOS: Live Rooms, Timetable with room swaps, QR maintenance ticketing, Notices & Events with RSVP passes, and a schematic campus map with Dijkstra routing.

Built with Vite + React + TypeScript + Tailwind v4, Zustand (persist), Zod, Motion-ready, Lucide and qrcode.react.
(The brief named Next.js; this workspace is a Vite project, so routing uses react-router. Domain logic lives in framework-free `src/services`.)

## Run
`pnpm install && pnpm dev` (the Make preview already runs it). `pnpm build` for production.

## Demo personas (no passwords)
Aarav Sharma (student), Prof. Meera Nair (faculty), Rohan Kulkarni (club lead), Suresh Patil (maintenance), and a synthetic Campus Administrator (Demo). Switch any time from the top-right switcher.

## Things to try
- Faculty: Timetable → CS-302 → Relocate class → B-105. Switch to student to see the ROOM CHANGED banner.
- Student: Rooms → Quick Hold; the Central Library hold is rejected (booked in 45 min).
- Open `/facilities/report?building=Block_A&room=A-204` (room locked). Maintenance resolves A-301's ticket (MNT-9821) to release the room.
- Events: HackNite has 1 seat left; a second persona joins the waitlist and is promoted when the first cancels. Export `.ics`, download the QR pass.
- Map: Block A Lobby to B-105 = 80 m, ~1.2 min.
- Demo clock (top bar) jumps time for expiring holds and SLA states.

## Storage
Key `campusos.v1`, schema-versioned and Zod-validated on load (invalid data falls back to seed data). Settings offers Export/Import (validated) and Reset. Photos are compressed JPEGs, max 12. Storage errors show a warning rather than crashing. Other tabs sync via BroadcastChannel and `storage` events.

## Limits
Single browser only; no real auth or cross-device sync; client-side checks are not DB transactions; QR passes are unsigned demo identifiers; the map is schematic. To go real, replace the store actions with API calls behind the same service functions.
=======
# CampusOS
>>>>>>> cc52e684d5e63ed287d26ea96d53fc74098e0bea
