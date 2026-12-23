// Interactive sunlit-enamel Menu (12 circuits, Forward/Reverse, 8 karts, START RACE)
// and Finish Results overlay (place, times, forge telemetry, REMATCH / NEXT / MENU).

import { CANVAS_H, CANVAS_W, FONT_DISPLAY, FONT_MONO, HOOK_LINE, PALETTE, SHORT_TITLE } from '../config.js';
import { CIRCUITS } from '../data/circuits.js';
import { KARTS } from '../data/karts.js';
import { SURFACES } from '../data/surfaces.js';
import { drawEnamelCard, formatTime } from '../render/hud.js';
import { roundRect } from '../track/renderer.js';

export function buildMenuHitboxes() {
  const boxes = [];
  CIRCUITS.forEach((_, i) => {
    boxes.push({ action: 'selectCircuit', index: i, x: 48 + (i % 4) * 206, y: 176 + Math.floor(i / 4) * 118, w: 192, h: 104 });
  });
  boxes.push({ action: 'setReverse', value: false, x: 886, y: 176, w: 168, h: 42 });
  boxes.push({ action: 'setReverse', value: true, x: 1064, y: 176, w: 168, h: 42 });
  KARTS.forEach((_, i) => {
    boxes.push({ action: 'selectKart', index: i, x: 886 + (i % 2) * 178, y: 256 + Math.floor(i / 2) * 64, w: 168, h: 54 });
  });
  boxes.push({ action: 'startRace', x: 886, y: 540, w: 346, h: 68 });
  return boxes;
}

export function buildFinishHitboxes() {
  const cx = CANVAS_W * 0.5;
  return [
    { action: 'rematch', x: cx - 294, y: 488, w: 184, h: 46 },
    { action: 'nextCircuit', x: cx - 92, y: 488, w: 184, h: 46 },
    { action: 'menu', x: cx + 110, y: 488, w: 184, h: 46 },
  ];
}

export function drawMenuScreen(ctx, state, hover) {
  ctx.save();
  ctx.fillStyle = 'rgba(243,237,224,0.91)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, CANVAS_W - 36, CANVAS_H - 36);

  drawEnamelCard(ctx, 48, 36, CANVAS_W - 96, 114, PALETTE.cream, PALETTE.ink);
  ctx.fillStyle = PALETTE.vermilion;
  ctx.fillRect(52, 40, 14, 106);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `900 40px ${FONT_DISPLAY}`;
  ctx.fillText(SHORT_TITLE, 82, 84);
  ctx.fillStyle = PALETTE.cobalt;
  ctx.font = `900 13.5px ${FONT_DISPLAY}`;
  ctx.fillText('12 CIRCUITS · 24 LAYOUTS · 96 NAMED CORNERS · 6 TIERED ITEMS · 8 KARTS', 82, 108);
  ctx.fillStyle = PALETTE.slate;
  ctx.font = `700 13.5px ${FONT_DISPLAY}`;
  ctx.fillText(HOOK_LINE, 82, 132);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = `900 14px ${FONT_DISPLAY}`;
  ctx.fillText('SELECT CIRCUIT (12)', 48, 168);
  ctx.fillText('LAYOUT DIRECTION (24)', 886, 168);
  ctx.fillText('SELECT KART & DRIVER (8)', 886, 246);

  for (const box of buildMenuHitboxes()) {
    const isHover = hitTest(box, hover.x, hover.y);
    if (box.action === 'selectCircuit') {
      drawCircuitCard(ctx, CIRCUITS[box.index], box, state.selectedCircuitIndex === box.index, isHover);
    } else if (box.action === 'setReverse') {
      const sel = state.selectedReverse === box.value;
      drawEnamelCard(ctx, box.x, box.y, box.w, box.h, sel ? PALETTE.cobalt : isHover ? PALETTE.boneLight : PALETTE.cream, PALETTE.ink);
      ctx.fillStyle = sel ? PALETTE.cream : PALETTE.ink;
      ctx.font = `900 14px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText(box.value ? 'REVERSE (CCW)' : 'FORWARD (CW)', box.x + box.w * 0.5, box.y + 26);
    } else if (box.action === 'selectKart') {
      drawKartCard(ctx, KARTS[box.index], box, state.selectedKartIndex === box.index, isHover);
    } else if (box.action === 'startRace') {
      drawEnamelCard(ctx, box.x, box.y, box.w, box.h, isHover ? '#E85334' : PALETTE.vermilion, PALETTE.ink);
      ctx.fillStyle = PALETTE.cream;
      ctx.font = `900 26px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText('START RACE  ▶', box.x + box.w * 0.5, box.y + 43);
    }
  }

  drawEnamelCard(ctx, 48, 634, CANVAS_W - 96, 122, PALETTE.cream, PALETTE.ink);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.vermilion;
  ctx.font = `900 14px ${FONT_DISPLAY}`;
  ctx.fillText('HOW TEMPER FORGING WORKS', 70, 662);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `700 13.5px ${FONT_DISPLAY}`;
  ctx.fillText('1. Brake (S / Down) or Drift (Shift) BEFORE the chevron board & exit clean → Temper rises I → II → III.', 70, 688);
  ctx.fillText('2. Grab glowing corner-exit crates to FORGE a weapon at your current Temper tier (forging spends 1 tier).', 70, 710);
  ctx.fillStyle = PALETTE.cobalt;
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  ctx.fillText('CONTROLS:  WASD / ARROWS Drive  ·  SHIFT Drift  ·  S / DOWN Brake  ·  SPACE Item  ·  M Mute  ·  ENTER Start', 70, 738);
  ctx.restore();
}

function drawCircuitCard(ctx, circuit, box, selected, hovered) {
  const surface = SURFACES[circuit.surface];
  drawEnamelCard(ctx, box.x, box.y, box.w, box.h, selected ? PALETTE.gold : hovered ? PALETTE.boneLight : PALETTE.cream, selected ? PALETTE.vermilion : PALETTE.ink);
  ctx.save();
  ctx.beginPath();
  circuit.points.forEach((pt, idx) => {
    const nx = box.x + 112 + ((pt[0] - 140) / 1000) * 68;
    const ny = box.y + 16 + ((pt[1] - 140) / 530) * 46;
    if (idx === 0) ctx.moveTo(nx, ny);
    else ctx.lineTo(nx, ny);
  });
  ctx.closePath();
  ctx.strokeStyle = surface.roadColor;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = surface.kerbA;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `900 13.5px ${FONT_DISPLAY}`;
  ctx.fillText(circuit.name, box.x + 12, box.y + 26);
  ctx.fillStyle = PALETTE.slate;
  ctx.font = `700 10.5px ${FONT_DISPLAY}`;
  ctx.fillText(circuit.subtitle, box.x + 12, box.y + 44);
  ctx.fillStyle = surface.roadColor;
  roundRect(ctx, box.x + 12, box.y + 68, 76, 22, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.font = `800 10px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.fillText(surface.name.toUpperCase(), box.x + 50, box.y + 83);
}

function drawKartCard(ctx, kart, box, selected, hovered) {
  drawEnamelCard(ctx, box.x, box.y, box.w, box.h, selected ? PALETTE.ink : hovered ? PALETTE.boneLight : PALETTE.cream, PALETTE.ink);
  ctx.fillStyle = kart.body;
  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 2;
  roundRect(ctx, box.x + 10, box.y + 11, 28, 32, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = kart.stripe;
  ctx.fillRect(box.x + 21, box.y + 13, 6, 28);
  ctx.textAlign = 'left';
  ctx.fillStyle = selected ? PALETTE.cream : PALETTE.ink;
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  ctx.fillText(`${kart.number} ${kart.driver}`, box.x + 46, box.y + 25);
  ctx.fillStyle = selected ? PALETTE.gold : PALETTE.slateLight;
  ctx.font = `700 10.5px ${FONT_DISPLAY}`;
  ctx.fillText(kart.team, box.x + 46, box.y + 42);
}

export function drawFinishOverlay(ctx, state, hover) {
  const player = state.karts.find((k) => k.isPlayer) || state.karts[0];
  const standings = state.standings.length ? state.standings : state.karts;
  const cx = CANVAS_W * 0.5;
  const px = cx - 318;
  const py = 144;

  ctx.save();
  drawEnamelCard(ctx, px, py, 636, 74, player.rank === 1 ? PALETTE.vermilion : PALETTE.cobalt, PALETTE.ink);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  ctx.fillText(`${state.track.circuit.name.toUpperCase()} · ${state.track.reverse ? 'REVERSE' : 'FORWARD'} · CHECKERED FLAG`, cx, py + 23);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = `900 38px ${FONT_DISPLAY}`;
  ctx.fillText(`FINISH · ${ordinal(player.rank)} PLACE`, cx, py + 60);

  drawEnamelCard(ctx, px, py + 82, 636, 250, 'rgba(250,246,236,0.96)', PALETTE.ink);
  const lx = px + 22;
  const ly = py + 110;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.vermilion;
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  ctx.fillText('FORGE TELEMETRY', lx, ly);

  const f = player.stats.itemsForged;
  const rows = [
    ['TOTAL TIME', formatTime(player.finishTime < Infinity ? player.finishTime : state.raceTime)],
    ['BEST LAP', Number.isFinite(player.bestLapTime) ? formatTime(player.bestLapTime) : '--:--.--'],
    ['EARLY / CLEAN', `${player.stats.earlyGrades} / ${player.stats.cleanGrades}  (LATE ${player.stats.lateGrades})`],
    ['FORGED I / II / III', `${f[1] || 0}  /  ${f[2] || 0}  /  ${f[3] || 0}`],
  ];
  rows.forEach(([k, v], idx) => {
    const ry = ly + 30 + idx * 44;
    ctx.fillStyle = PALETTE.slateLight;
    ctx.font = `800 10.5px ${FONT_DISPLAY}`;
    ctx.fillText(k, lx, ry);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 18px ${FONT_MONO}`;
    ctx.fillText(v, lx, ry + 20);
  });

  ctx.fillStyle = 'rgba(30,36,43,0.16)';
  ctx.fillRect(px + 294, py + 98, 2, 218);

  const rx = px + 314;
  ctx.fillStyle = PALETTE.cobalt;
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  ctx.fillText('RACE CLASSIFICATION (8 KARTS)', rx, ly);

  standings.slice(0, 8).forEach((k, idx) => {
    const ry = ly + 24 + idx * 24;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(242,193,78,0.42)';
      roundRect(ctx, rx - 6, ry - 14, 304, 21, 4);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 12.5px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${idx + 1}.`, rx, ry);
    ctx.fillStyle = k.spec.body;
    ctx.fillRect(rx + 26, ry - 10, 12, 12);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `${k.isPlayer ? 900 : 700} 12.5px ${FONT_DISPLAY}`;
    ctx.fillText(`${k.spec.driver}${k.isPlayer ? ' (YOU)' : ''}`, rx + 46, ry);
    ctx.textAlign = 'right';
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.slate;
    ctx.fillText(formatTime(k.finished ? k.finishTime : (k.estimatedFinishTime || state.raceTime)), rx + 290, ry);
  });

  for (const b of buildFinishHitboxes()) {
    const isHover = hitTest(b, hover.x, hover.y);
    const fill = b.action === 'rematch' ? (isHover ? '#E85334' : PALETTE.vermilion)
      : b.action === 'nextCircuit' ? (isHover ? '#2B6EC4' : PALETTE.cobalt)
        : (isHover ? PALETTE.boneLight : PALETTE.cream);
    drawEnamelCard(ctx, b.x, b.y, b.w, b.h, fill, PALETTE.ink);
    ctx.fillStyle = b.action === 'menu' ? PALETTE.ink : PALETTE.cream;
    ctx.font = `900 15px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText(b.action === 'rematch' ? 'REMATCH' : b.action === 'nextCircuit' ? 'NEXT CIRCUIT' : 'MENU', b.x + b.w * 0.5, b.y + 29);
  }
  ctx.restore();
}

export function hitTest(box, x, y) {
  return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
}

function ordinal(n) {
  return n === 1 ? '1ST' : n === 2 ? '2ND' : n === 3 ? '3RD' : `${n}TH`;
}
