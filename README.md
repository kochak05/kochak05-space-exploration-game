# kochak05-space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/kochak05/kochak05-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/kochak05/kochak05-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Voidfarer — Jelajah Sabuk Nusantara: pilot a survey ship across a procedurally seeded star system, scan and survey seven Indonesian-named worlds, manage fuel and hull, and bring the completed survey home to Pelabuhan station.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network requests — the game is plain static files under `game/`.

## How to play

- **Goal:** survey all 7 sites (Merapi, Rinjani, Komodo, Banda, Krakatau, Toba, Cendrawasih), then dock at Pelabuhan station. Win when the survey is complete and you are docked.
- **Lose** if your hull reaches 0 (asteroid hits, hard planet impacts) or your fuel runs out and you drift stranded for 12 seconds.
- **W / ↑** thrust · **A / D** or **← / →** rotate · **S / ↓** brake
- **E** (hold) survey a site — fly close and slow, inside its survey ring
- **Q** scan — pings the nearest uncharted site within range
- **Click & hold** on the map — the ship navigates toward that point itself
- **P / Esc** pause · **Space** start / restart
- Dock at **Pelabuhan** to refuel and repair. Surveying **Rinjani** (fuel ice) also refills +35 fuel.
- Resources: Ferum, Es Bahan Bakar, Biomassa, Kristal, Artefak — each survey pays credits and fills the discovery log.

## What is inside

- `game/` — the playable game: `index.html` plus ES modules under `game/src/` (world rules, renderer, input, synthesised WebAudio sounds, screenshot scenes)
- `main.ts` — builds `dossier.json` for the make.fun judge
- `screenshots/` — real renders of this game's own code (title, flight, discovery, victory)
- `vendor/makefun-game.ts` — the make.fun library, unchanged from the kit

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
