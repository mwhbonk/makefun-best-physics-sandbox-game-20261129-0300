# Tumbleworks — Physics Sandbox

[![make.fun bounty](https://img.shields.io/badge/make.fun-bounty-ff5964)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Plays offline](https://img.shields.io/badge/plays-offline%20in%20your%20browser-brightgreen)](game/index.html)

Built for the [make.fun bounty: Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) — $100, top 50 paid.

## What it is

**Tumbleworks** is an original 2D physics sandbox that runs offline in a desktop browser from static files — no network requests, no build step, no libraries. Drag beams between joints and watch them hold, sag, glow red under stress, and snap. Then break what you built with wrecking balls and bombs.

- **Build:** wood beams (cheap, snap under load), steel beams (strong, heavy), ropes (pull only), wheels you drive with A/D, crates, wrecking balls, bombs with a lit fuse.
- **Physics:** a hand-written Verlet engine — points, distance constraints, ground collision, circle-vs-beam impacts, strain-based breaking with debris and synthesised sound (WebAudio, no audio files).
- **Challenges, not just free play:** Bridge the Gap (get the test cart across), Sky Tower (build past the star line), Wrecking Day (flatten a standing tower), Ring Shot (land a ball in the ring) — each with a build budget and a 1–3 star score.
- **Feel:** beams glow as they near breaking, wheels spin as they roll, the world pauses for careful building (Space), gravity flips (G), undo (Z), and every build snaps to joints and a grid so structures look built, not dumped.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Mouse builds, keyboard drives: `1–9` tools, `Space` pause, `Z` undo, `C` clear, `G` flip gravity, `A`/`D` drive wheels.

## Screenshots

Staged deterministically from the game's own code (`?shot=cover|flight|bridge|build&seed=N`):

- `1-cover.jpg` — a tower mid-collapse, wrecking ball swinging in, bomb lit
- `2-flight.jpg` — a beam-frame buggy mid-flight after jumping the gap, a damaged truss bridge below
- `3-bridge.jpg` — an underslung truss bridge with the test cart crossing mid-gap
- `4-build.jpg` — paused build mode: a crane half-built with a ghost beam preview

## Structure

- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `game/index.html` — page, top bar, challenge picker, build toolbar
- `game/src/main.js` — boot, the fixed-step loop, staged-shot mode
- `game/src/physics.js` — Verlet engine: points, sticks, circles, breaking, explosions
- `game/src/materials.js` — material and spawnable definitions with costs
- `game/src/world.js` — builders (beams, crates, carts, towers, bridges, vehicles), undo
- `game/src/input.js` — mouse + keyboard, drag-to-build, grab, erase
- `game/src/render.js` — all drawing: sky, cliffs, stressed beams, wheels, particles
- `game/src/audio.js` — synthesised WebAudio effects, no files
- `game/src/challenges.js` — challenge setup, win conditions, star scoring
- `game/src/shots.js` — deterministic staged screenshot scenes
- `game/src/config.js`, `game/src/random.js` — tuning constants, seeded RNG

## License

MIT — see [LICENSE](LICENSE).
