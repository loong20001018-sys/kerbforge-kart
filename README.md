# BANKSURGE KART — Ride High Banked Walls to Charge Overdrive Items (Tiers I–III) · 8 Banked Circuits, 16 Layouts, 6 Tiered Items, 8 Karts

**Carve the tilted, glowing high-banked outer wall of each corner to charge Surge Tiers I–III for Overcharged exit items, or dive the low inner apex shortcut to steal positions off-line.** The high line is longer and charges your arsenal; the low line is shorter and charges nothing.

Built as a classic chase-camera segmented pseudo-3D arcade kart racer (`1280×800`, 60fps, zero external assets, libraries, fonts, or network requests) with perspective road curves, rolling hills, tilted glowing bank walls, parallax mountain skylines, crowded grandstands, checkered gantries, and a chunky rear-3/4 player kart with drift yaw, tire smoke, bank sparks, and twin exhaust boost flames.

## How to Play

1. Serve locally with `node serve.ts` and open `http://localhost:8080` in a desktop browser.
2. Choose one of **8 banked circuits**, toggle **Forward / Reverse** (**16 layouts**), pick any of **8 karts**, and press **START RACE** (or `Enter`).
3. Launch off the staggered 8-kart grid under the checkered gantry on `3-2-1-GO!` for a **3-lap race**.
4. In banked corners, make the core risk-reward choice:
   - **High Bank Wall (Outer Line):** Ride up onto the glowing amber/cyan outer wall and hold **Drift (`Shift`)** to charge **SURGE I → II → III** with sparks and rising chimes.
   - **Inner Apex Shortcut (Low Line):** Dive inside onto the dirt-chevron shortcut apron for a shorter-arc speed edge that steals positions immediately — but charges **zero** Surge.
5. Release **`Shift`** after a charged drift for a **Mini-Turbo** burst, grab corner-exit **item crate rows** to Overcharge a weapon at your current Surge tier (spending one tier), and press **`Space`** to fire.

## Bank Surge & Drift Mini-Turbo Systems

- **High-Bank Surge Charging:** Riding the outer banked lane (`|lateral|` in the outer wall band) fills your Surge gauge (`I → II → III`), charging faster while drifting (`1.65×`).
- **Low-Apex Shortcut:** Cutting the inner apex chevron strip grants a `+12%` forward arc progress bonus without off-road slowdown, while adding zero Surge charge.
- **Overdrive Exit Crates:** Grabbing a glowing crate row at a banked corner exit grants an item Overcharged at your current Surge tier (`I`, `II`, or `III`) and spends one Surge tier (`III → II`, `II → I`, `I → I`).
- **Drift Mini-Turbo:** Holding `Shift` at speed yaws the kart, emits tire smoke and sparks, and builds drift charge; releasing `Shift` unleashes a twin-flame Mini-Turbo boost with radial speed lines and FOV kick.
- **Clean Hit Recovery:** Taking a hit executes **exactly one 360° spin** with impact ring, stars, and a brief slowdown, followed by clean recovery invulnerability so spin-locking cannot occur.

## 6 Overdrive Items × 3 Surge Tiers

| Item | Tier I | Tier II | Tier III (Overdrive) |
| --- | --- | --- | --- |
| **BOLT** | Single homing bolt | Twin homing bolts | Triple homing bolts + warning lock |
| **JET** | Short speed boost | Long flame boost | Invincible super-surge + FOV kick |
| **TAR** | Single slick behind | Twin wide slicks | 3-slick roadblock barrier |
| **PULSE** | Small knockback ring | Medium ring + speed steal | Mega knockback ring + 360° spin hit |
| **SHIELD** | 1-hit energy dome | Barrier + bump boost | 2-hit dome + 3 orbital knockers |
| **MAGNET** | Pulls nearest crate ahead | Siphons speed from rival | Steals rival's held item + boost |

## 8 Banked Circuits (16 Forward & Reverse Layouts)

1. **Apex Bay** — Sunlit seawall superbanks, coastal palms, harbor grandstands
2. **Solara Bowl** — Floodlit twin-wall arena bowl with long high-speed amber banks
3. **Redrock Surge** — Canyon mesas, terracotta terrain, cyan-glow wall-rides
4. **Emerald Ridge** — Alpine roller-coaster crests, pine hills, sweeping switchbacks
5. **Cobalt Marina** — Tropical cliffside turquoise S-banks
6. **Volt Viaduct** — Electric skyline rapid-fire banked chicanes
7. **Tropicana Loop** — Lagoon palm downhill banked drops
8. **Summit Citadel** — High-altitude snow-capped triple-bank finale

## Controls

- **Drive:** `W` / `Up` Accelerate · `S` / `Down` Brake · `A`/`D` or `Left`/`Right` Steer
- **Drift & Mini-Turbo:** Hold `Shift` in turns to drift & charge; release for Mini-Turbo
- **Use Overdrive Item:** `Space`
- **Audio Mute Toggle:** `M` (continuous engine hum, Surge chimes, item & hit synth)
- **Menus:** Mouse click cards/buttons, `Enter` Start / Rematch, `R` Toggle Forward/Reverse, `Esc` Menu

## Source Architecture (`game/src/`)

- **Core:** `config.js`, `rng.js`, `input.js`, `loop.js`, `main.js`
- **Data:** `data/circuits.js` (8 circuits), `data/karts.js` (8 drivers), `data/items.js` (6×3 tiers)
- **Pseudo-3D Road:** `road/segments.js` (curves/hills/reverse layouts/minimap), `road/bankedCorners.js` (high bank vs low apex & exit crates), `road/projector.js` (perspective projection, boost FOV kick, bank roll)
- **Rendering:** `render/skyline.js` (sky/sun/clouds/parallax mountains), `render/roadRenderer.js` (tilted road & glowing bank walls), `render/roadside.js` (grandstands, gantries, trees, billboards, crates, bolts, tar, pulses), `render/kartSprite.js` (224px rear-3/4 player kart & depth-scaled rivals), `render/particles.js` (smoke, bank sparks, speed lines, confetti)
- **Simulation:** `sim/drift.js` (driving, centrifugal force, drift mini-turbo, exact 360° spin), `sim/surgeCharge.js` (high-bank charging, low-apex bonus, crate overcharge), `sim/items.js` (6×3 item behaviors & warning lock), `sim/aiRacers.js` (bank/apex AI & bumps), `sim/raceState.js` (countdown, grid, laps, 1–8 standings)
- **UI, Audio & Capture:** `ui/hud.js`, `ui/minimap.js`, `ui/menus.js`, `audio/synth.js`, `capture/shots.js`

<!-- badges -->

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/loong20001018-sys/kerbforge-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/loong20001018-sys/kerbforge-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
