// Segmented pseudo-3D road builder: curves, hills, smooth ease ramps, forward/reverse
// 16-layout generator, rich trackside prop placement, and minimap outline integration.

import { ROAD_WIDTH, RUMBLE_SEGMENTS, SEGMENT_LEN } from '../config.js';
import { CIRCUIT_BY_ID } from '../data/circuits.js';
import { createRng } from '../rng.js';
import { attachBankedCornerFeatures } from './bankedCorners.js';

function easeIn(a, b, p) { return a + (b - a) * (p * p); }
function easeInOut(a, b, p) { return a + (b - a) * (-Math.cos(p * Math.PI) * 0.5 + 0.5); }

export function buildRoadTrack(circuitId, reverse = false) {
  const circuit = CIRCUIT_BY_ID[circuitId];
  const segments = [];
  const pal = circuit.palette;

  // Build section list (reverse truly reverses traversal order and flips curves & hills)
  const rawSections = reverse
    ? [...circuit.sections].reverse().map(([en, ho, lv, curve, hill, bank, crates]) => [
        lv, ho, en, -curve, -hill, -bank, crates,
      ])
    : circuit.sections;

  let curY = 0;

  function addSegment(curve, nextY, bankSide, bankStrength) {
    const n = segments.length;
    const isLight = Math.floor(n / RUMBLE_SEGMENTS) % 2 === 0;
    segments.push({
      index: n,
      p1: { world: { x: 0, y: curY, z: n * SEGMENT_LEN }, camera: {}, screen: {} },
      p2: { world: { x: 0, y: nextY, z: (n + 1) * SEGMENT_LEN }, camera: {}, screen: {} },
      curve,
      bankSide,       // -1 = high outer bank wall on LEFT, +1 = on RIGHT, 0 = flat
      bankStrength,   // 0..1 smooth bank ramp
      hasShortcut: false,
      shortcutSide: 0,
      hasGantry: false,
      hasArch: false,
      archLabel: '',
      props: [],
      color: {
        road: isLight ? pal.roadA : pal.roadB,
        grass: isLight ? pal.grassA : pal.grassB,
        rumble: isLight ? pal.rumbleA : pal.rumbleB,
        lane: isLight ? '#FFFFFF' : null,
      },
    });
    curY = nextY;
  }

  const exitCrateAnchors = [];

  for (const [enter, hold, leave, curve, hillDelta, bankFlag, cratesAfter] of rawSections) {
    const startY = curY;
    const endY = startY + hillDelta * SEGMENT_LEN;
    const total = Math.max(1, enter + hold + leave);
    // Outer high bank wall always sits opposite the turn direction (where centrifugal force pushes)
    const bankSide = bankFlag !== 0 && curve !== 0 ? -Math.sign(curve) : 0;

    for (let i = 0; i < enter; i++) {
      const t = i / Math.max(1, enter);
      const frac = i / total;
      addSegment(easeIn(0, curve, t), easeInOut(startY, endY, frac), bankSide, easeInOut(0, 1, t));
    }
    for (let i = 0; i < hold; i++) {
      const frac = (enter + i) / total;
      addSegment(curve, easeInOut(startY, endY, frac), bankSide, bankSide !== 0 ? 1 : 0);
    }
    for (let i = 0; i < leave; i++) {
      const t = i / Math.max(1, leave);
      const frac = (enter + hold + i) / total;
      addSegment(easeInOut(curve, 0, t), easeInOut(startY, endY, frac), bankSide, easeInOut(1, 0, t));
    }

    if (cratesAfter && bankSide !== 0) {
      exitCrateAnchors.push({ segIndex: Math.max(12, segments.length - 4), bankSide });
    }
  }

  // Close elevation loop smoothly over final 26 segments so lap seam is seamless
  const closeCount = Math.min(26, Math.floor(segments.length * 0.1));
  const yErr = curY;
  if (Math.abs(yErr) > 1 && closeCount > 4) {
    const startIdx = segments.length - closeCount;
    for (let i = 0; i < closeCount; i++) {
      const t1 = i / closeCount;
      const t2 = (i + 1) / closeCount;
      const seg = segments[startIdx + i];
      seg.p1.world.y -= easeInOut(0, yErr, t1);
      seg.p2.world.y -= easeInOut(0, yErr, t2);
    }
    segments[segments.length - 1].p2.world.y = 0;
  }

  // Mark start/finish checkered gantry & start-line stripes
  segments[0].hasGantry = true;
  for (let i = 0; i < 4; i++) {
    segments[i].isStartLine = true;
  }

  // Attach banked corner shortcuts & exit crate rows
  const crates = attachBankedCornerFeatures(segments, exitCrateAnchors);

  // Populate dense trackside scenery (trees, grandstands with crowd, billboards, arches, floodlights)
  populateTracksideScenery(segments, circuit, reverse);

  // Integrate approximate 2D closed minimap path from segment curves
  const minimap = buildMinimapPath(segments);

  return {
    circuit,
    reverse,
    segments,
    segmentCount: segments.length,
    trackLength: segments.length * SEGMENT_LEN,
    roadWidth: ROAD_WIDTH,
    initialCrates: crates,
    minimap,
  };
}

function populateTracksideScenery(segments, circuit, reverse) {
  let seed = reverse ? 911 : 103;
  for (let i = 0; i < circuit.id.length; i++) seed = (seed * 31 + circuit.id.charCodeAt(i)) >>> 0;
  const rng = createRng(seed);
  const n = segments.length;
  const theme = circuit.theme;
  const treeKind =
    theme === 'coastal' || theme === 'tropic' || theme === 'marina'
      ? 'palm'
      : theme === 'canyon'
        ? 'cactus'
        : 'pine';

  // Grandstands framing start/finish straight on both sides
  for (let i = 2; i < 34; i += 8) {
    segments[i].props.push({ kind: 'grandstand', side: -1, offset: 1.55, scale: 1.15 });
    segments[i].props.push({ kind: 'grandstand', side: 1, offset: 1.55, scale: 1.15 });
  }
  for (let i = n - 28; i < n - 4; i += 8) {
    segments[i].props.push({ kind: 'grandstand', side: -1, offset: 1.55, scale: 1.1 });
    segments[i].props.push({ kind: 'grandstand', side: 1, offset: 1.55, scale: 1.1 });
  }

  for (let i = 8; i < n - 6; i++) {
    const seg = segments[i];

    // Overhead banner arches every ~70 segments (not overlapping gantry)
    if (i > 40 && i < n - 30 && i % 68 === 0) {
      seg.hasArch = true;
      seg.archLabel = i % 136 === 0 ? circuit.name.toUpperCase() : 'BANKSURGE OVERDRIVE';
    }

    // Floodlight towers along banked walls & straights
    if (i % 24 === 0) {
      const flSide = seg.bankSide !== 0 ? seg.bankSide : (i % 48 === 0 ? -1 : 1);
      seg.props.push({ kind: 'floodlight', side: flSide, offset: 1.48, scale: 1.1 });
    }

    // Circuit billboards on clear outer curves and straights
    if (i % 30 === 12) {
      const side = seg.bankSide !== 0 ? -seg.bankSide : (i % 60 === 12 ? -1 : 1);
      seg.props.push({
        kind: 'billboard',
        side,
        offset: 1.42,
        scale: 1.0,
        text: i % 60 === 12 ? circuit.name.toUpperCase() : 'HIGH BANK = SURGE',
      });
    }

    // Mid-circuit grandstands overlooking banked walls
    if (seg.bankSide !== 0 && seg.bankStrength > 0.8 && i % 18 === 0) {
      seg.props.push({ kind: 'grandstand', side: seg.bankSide, offset: 1.72, scale: 1.08 });
    }

    // Dense arcade trees / palms / pines / mesas along both sides
    if (i % 4 === 0) {
      for (const side of [-1, 1]) {
        // Keep space outside banked wall slightly wider so glowing bank rail is never hidden
        const extra = seg.bankSide === side && seg.bankStrength > 0.2 ? 0.45 : 0;
        if (rng.next() < 0.72) {
          seg.props.push({
            kind: rng.next() < 0.18 ? 'pylon' : treeKind,
            side,
            offset: 1.32 + extra + rng.range(0, 1.35),
            scale: rng.range(0.85, 1.35),
          });
        }
      }
    }
  }
}

function buildMinimapPath(segments) {
  const n = segments.length;
  const pts = [];
  let x = 0;
  let y = 0;
  let angle = -Math.PI * 0.5;
  const raw = [];
  for (let i = 0; i < n; i++) {
    raw.push({ x, y });
    angle += segments[i].curve * 0.0046;
    x += Math.cos(angle);
    y += Math.sin(angle);
  }
  // Distribute closure drift evenly so minimap forms a clean closed loop
  const dx = x - raw[0].x;
  const dy = y - raw[0].y;
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const cx = raw[i].x - dx * t;
    const cy = raw[i].y - dy * t;
    pts.push({ x: cx, y: cy });
    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;
  }
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  const scale = 1 / Math.max(w, h);
  return pts.map((p) => ({
    x: (p.x - minX - w * 0.5) * scale,
    y: (p.y - minY - h * 0.5) * scale,
  }));
}

export function findSegment(track, z) {
  const len = track.trackLength;
  const wrapped = ((z % len) + len) % len;
  const idx = Math.floor(wrapped / SEGMENT_LEN) % track.segmentCount;
  return track.segments[idx];
}

export function wrapZ(z, trackLength) {
  const r = z % trackLength;
  return r < 0 ? r + trackLength : r;
}
