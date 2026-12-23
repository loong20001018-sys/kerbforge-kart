# KERBFORGE KART — Brake Early to Temper Exit Items (Tiers I–III) · 12 Circuits, 24 Layouts, 96 Named Corners, 6 Tiered Items, 8 Karts

**Every corner has a painted chevron brake board. Brake before the board and hold a clean drift through the corner to raise your kart's Temper I → II → III; item crates sit on corner exits, and whatever you grab is FORGED at your current Temper tier.** Late braking = fast entry, dud items. Early braking = forged weapons. Skill at corner entry literally tempers your arsenal.

Rendered as a single-screen `1280×800` sunlit-enamel sculpted diorama — the entire circuit, all 8 chunky karts, kerbs, brake boards, corner labels, glowing hexagonal exit crates, start/finish gantry, and HUD are visible in one frame with zero scrolling, zero external assets, and zero network requests.

## How to Play

1. Run locally with `node serve.ts` and open `http://localhost:8080` in a desktop browser.
2. Pick any of the **12 circuits**, toggle **Forward / Reverse** (**24 layouts**), choose one of **8 karts**, and press **START RACE** (or `Enter`).
3. Launch off the staggered 8-kart grid on `3-2-1-GO!` for a **3-lap race**.
4. As you approach a corner's painted asphalt chevrons and roadside brake board, tap **Brake (`S`/`Down`)** or hold **Drift (`Shift`)** and keep your wheels cleanly on the road/kerbs through the exit.
5. Grab the glowing hexagonal **exit item crate** to forge a weapon at your current Temper tier, then press **`Space`** to unleash it.

## The Temper Forging System

- **Brake Zones:** Each of the 96 named corners has a dedicated entry brake zone marked by painted asphalt chevrons, a threshold bar, and a roadside chevron brake board.
- **EARLY / CLEAN Grade (`+1 Temper`, up to `III`):** Braking or drifting inside the brake zone and exiting cleanly (staying off the verge/grass) stamps **EARLY BRAKE** or **CLEAN BRAKE** in the HUD, rings an anvil chime pitched to your new tier, and raises Temper (`I → II → III`).
- **LATE Penalty (`Reset → I`):** Blowing past the brake board without braking and overshooting off-track triggers **LATE BRAKE** and drops Temper back to `I`.
- **Forging Spend:** Driving over a corner-exit crate forges a random weapon at your current Temper tier (`I`, `II`, or `III`) and spends **one** Temper tier (`III → II`, `II → I`, `I → I`), rewarding continuous corner-entry discipline. If your current Temper exceeds your held item's tier, grabbing a crate reforges a stronger weapon.
- **AI Forging:** All 7 AI rivals also brake early in corners to build visible overhead Temper pips (`I–III`) and fire tiered items.

## 6 Tiered Items × 3 Temper Tiers

| Item | Tier I (Plain) | Tier II (Tempered) | Tier III (Master-Forged) |
| --- | --- | --- | --- |
| **BOLT** | Single forward iron bolt | Twin spread bolts (light homing) | Triple homing forge bolts with shock trails |
| **JET** | Short speed burst | Long flame surge + twin plumes | Invincible super-surge + knockback shockwave |
| **TAR** | Single oil slick behind kart | Wide twin tar slicks | 3-slick roadblock barrier across track |
| **PULSE** | Small knockback ring | Medium knockback + speed steal | Mega concentric shock ring + 1.2s stun |
| **SHIELD** | 1-hit enamel barrier | Barrier + ramming bump boost | 2-hit barrier + 3 orbital forge knockers |
| **MAGNET** | Pulls nearest exit crate to you | Siphons speed from rival ahead | Snatches rival's held item + surge boost |

## 12 Circuits (24 Layouts · 96 Named Corners · 4 Surfaces)

| # | Circuit | Surface | Theme | 8 Named Corners |
| --- | --- | --- | --- | --- |
| 1 | **Terrazza Corso** | Tarmac | Sunlit Grand Prix Terrace | Piazza Sweep, Kiln Hairpin, Cypress Chicane, Ochre Bend, Foundry S, Loggia Curve, Archway Switch, Gantry Kink |
| 2 | **Sienna Bowl** | Baked Clay | Terracotta Kiln Basin | Adobe Entry, Kiln Wall, Cactus Fork, Mesa Switch, Canyon Dip, Redrock Sweep, Pottery Hook, Dusty Return |
| 3 | **Pietra Piazza** | Cobblestone | Old-Town Cobble Square | Fountain Square, Bell Tower, Bakers Lane, Cobble Pinch, Wellhead Turn, Archway Cut, Market Chicane, Clock Gate |
| 4 | **Cava Azzurra** | Quarry Slate | Cobalt Slate Quarry | Quarry Drop, Cobalt Basin, Chisel Hairpin, Ledge Sweep, Sluice Chicane, Crane Bend, Derrick Loop, Rift Exit |
| 5 | **Bosco Verde** | Tarmac | Pinewood Ridge Ribbon | Timber Gate, Fern Hollow, Sawmill Hook, Pine Crest, Mossy S, Canopy Arc, Brook Bridge, Glade Return |
| 6 | **Fornace Rossa** | Baked Clay | Brick Kiln Foundry | Bellows Turn, Anvil Corner, Slag Chute, Hearth Loop, Tongs Chicane, Ember Bend, Hammer Sweep, Quench Exit |
| 7 | **Porto Vecchio** | Cobblestone | Limestone Harbor Breakwater | Harbor Wall, Slipway Hook, Beacon Hairpin, Jetty S, Tidewater Arc, Bollard Pinch, Customhouse, Mooring Sweep |
| 8 | **Monte Grigio** | Quarry Slate | Alpine Switchback Pass | Ridge Entry, Cairn Hairpin, Scree Switch, Summit Arc, Gorge Notch, Talus Bend, Pass Chicane, Chalet Return |
| 9 | **Vigna d'Oro** | Tarmac | Golden Vineyard Estate | Cellar Bend, Trellis S, Press Hairpin, Sunlit Crest, Barrels Turn, Terrace Hook, Arbor Chicane, Manor Sweep |
| 10 | **Cratere Ocra** | Baked Clay | Ochre Caldera Bowl | Rim Entry, Caldera Arc, Silt Switch, Butte Hairpin, Arroyo S, Flint Bend, Gully Cut, Basin Return |
| 11 | **Ponte Antico** | Cobblestone | Stone Arch Riverfront | Arch Entry, Millrace Bend, Weir Hairpin, Cobble S, Keystone Turn, Towpath Sweep, Lock Chicane, Parapet Curve |
| 12 | **Bastione Ferro** | Quarry Slate | Iron Citadel Ramparts | Rampart Entry, Iron Gate, Turret Hairpin, Moat S, Foundry Notch, Parapet Sweep, Forge Chicane, Citadel Curve |

Every circuit supports both **Forward** and **Reverse** layouts (24 total), reversing track traversal, start grid heading, corner order, brake boards, and exit crates.

## Controls

- **Drive:** `W` / `Up` Accelerate · `S` / `Down` Brake · `A`/`D` or `Left`/`Right` Steer
- **Drift / Early Brake:** `Shift` (hold through turns with steering to drift & build Temper)
- **Use Forged Item:** `Space`
- **Audio Mute Toggle:** `M` (starts muted until first user input)
- **Menu / Finish Navigation:** Mouse click anywhere on cards/buttons, `Enter` Start / Rematch, `R` Toggle Forward/Reverse, `Esc` Return to Menu

## File Map

- `game/index.html`, `game/style.css` — Static shell and `1280×800` responsive stage
- `game/src/config.js`, `game/src/rng.js`, `game/src/input.js`, `game/src/state.js`, `game/src/loop.js`, `game/src/main.js` — Core constants, seeded PRNG, keyboard+mouse input, game state, fixed-timestep loop, entrypoint
- `game/src/data/` — `surfaces.js` (4 surfaces), `items.js` (6 items × 3 tiers), `karts.js` (8 drivers/liveries), `corners.js` (96 named corners), `circuits.js` (12 spline circuits)
- `game/src/track/` — `spline.js` (closed Catmull-Rom + reverse transform), `geometry.js` (ribbon, kerbs, grid, projection), `brakeZones.js` (brake boards, chevrons, exit crates, corner labels), `deco.js` (enamel diorama props), `renderer.js` (offscreen cached diorama renderer)
- `game/src/sim/` — `physics.js` (arcade driving, drift, surfaces, spin-out), `temper.js` (brake grading & forging state machine), `collision.js` (kart bumps, shield orbitals), `items.js` (crate forging & 18 item-tier behaviors), `ai.js` (racing line, early-brake AI, item tactics), `race.js` (countdown, laps, live 1–8 standings, finish)
- `game/src/render/` — `karts.js` (chunky enamel karts + Temper pips), `fx.js` (hex crates, bolts, tar, pulse, magnet beams, sparks, confetti), `hud.js` (POS/LAP, corner banner, Temper gauge, item slot, timers)
- `game/src/ui/menus.js` — Clickable circuit/layout/kart menu and finish results overlay
- `game/src/audio/synth.js` — Zero-asset WebAudio synthesizer
- `game/src/capture/shots.js` — Deterministic `?shot=cover|grid|finish|variety` scene presets
- `main.ts`, `serve.ts`, `shots.json`, `tools/sim-test.mjs` — Packaging script, local dev server, shot manifest, headless 24-layout race test harness

<!-- badges -->

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/loong20001018-sys/kerbforge-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/loong20001018-sys/kerbforge-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
