# UniSeats — Narendra Modi Stadium 3D Ticketing

Interactive 3D stadium seating and ticket booking web app tailored for **Narendra Modi Stadium** (Ahmedabad, India).

## Features
- **3-Stage Camera Navigation:**
  1. **Aerial Overview:** Orbit around the 3D bowl surrounded by Ahmedabad night lights, Y-shaped perimeter columns, PTFE roof membrane, and the signature continuous LED floodlight ring.
  2. **Section Zoom & Seat Picker:** Click any stand or floating section pin (`101`–`112` Lower Tier, `201`–`212` Upper Tier, `VIP-1` / `VIP-2` Main Pavilion Corporate Boxes) to inspect individual instanced 3D seats.
  3. **First-Person Seat Sightline View:** Click any available seat to fly to eye-level in that exact row and seat, look around toward the 22-yard cricket pitch, and add it to your Match Pass.
- **23,208 GPU-Instanced Seats:** Rendered via `THREE.InstancedMesh` with stand lettering (`MOTERA`, `INDIA`, `GUJARAT`), per-seat availability coloring, and instant raycast picking.
- **Cricket-Specific Details:** Mowed oval outfield, 22-yard pitch with creases & stumps, 30-yard fielding circle, perimeter LED boards, animated 360° tier fascia ribbon, sightscreens, and Day/Night match lighting toggle.
- **Digital Match Pass Checkout:** Add multiple seats, review entry gate & row details, and generate a QR match pass.

## Tech Stack
- **React 19 + TypeScript + Vite**
- **Three.js** (`OrbitControls`, `InstancedMesh`, `EffectComposer` + `UnrealBloomPass`)
- **Tailwind CSS v4** & **Lucide Icons**

## Run Locally
```bash
npm install
npm run dev
```
