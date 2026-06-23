# Ludo — Minimal Real-time Web Demo

This repository contains a minimal Ludo implementation with:
- server/: Node + TypeScript + Socket.IO backend (game logic, rooms)
- client/: simple static HTML + JS client (connects via Socket.IO)

Features (basic gameplay)
- Create / join rooms
- Up to 4 players per game (colors assigned in join order)
- Dice roll (6 to enter a token; exact roll to finish)
- Movement of tokens, capturing on main track (sends token home)
- Turn order with extra turn on rolling a 6
- In-memory rooms (no DB); suitable for local testing/demos

Run locally
1. Install & run the server:
   cd server
   npm install
   npm run dev

2. Open the client in the browser:
   Visit http://localhost:3000

3. Simulate multiple players by opening multiple browser tabs/windows.

Notes
- This is a demo scaffold to show basic gameplay. It is not production-ready (no persistent storage, no authentication, basic UI).
- Next improvements: nicer board UI, animations, bots, persistent stats, Redis adapter for scaling, tests, CI.
