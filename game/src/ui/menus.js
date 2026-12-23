// Interactive saturated-arcade Menu (8 banked circuits, Forward/Reverse = 16 layouts,
// 8 karts, START RACE) and non-occluding Finish Standings card (never covers player kart!).

import { CANVAS_H, CANVAS_W, FONT_DISPLAY, FONT_MONO, HOOK_LINE, PALETTE, SHORT_TITLE } from '../config.js';
import { CIRCUITS } from '../data/circuits.js';
import { KARTS } from '../data/karts.js';
import { roundBox } from '../render/kartSprite.js';
import { drawPanel, formatTime } from './hud.js';

export function buildMenuHitboxes() {
  const boxes = [];
  // 8 banked circuits (2 columns x 4 rows on left side)
  CIRCUITS.forEach((_, i) => {
    boxes.push({ action: 'selectCircuit', index: i, x: 46 + (i % 2) * 324, y: 186 + Math.floor(i / 2) * 104, w: 310, h: 90 });
  });
  // Forward / Reverse layout toggle (16 layouts)
  boxes.push({ action: 'setReverse', value: false, x: 726, y: 186, w: 244, h: 46 });
  boxes.push({ action: 'setReverse', value: true, x: 984, y: 186, w: 244, h: 46 });
  // 8 karts (2 columns x 4 rows on right side)
  KARTS.forEach((_, i) => {
    boxes.push({ action: 'selectKart', index: i, x: 726 + (i % 2) * 258, y: 274 + Math.floor(i / 2) * 68, w: 244, h: 58 });
  });
  // Primary START RACE CTA
  boxes.push({ action: 'startRace', x: 726, y: 556, w: 502, h: 66 });
  return boxes;
}

export function buildFinishHitboxes() {
  const cx = CANVAS_W * 0.5;
  return [
    { action: 'rematch', x: cx - 306, y: 460, w: 192, h: 46 },
    { action: 'nextCircuit', x: cx - 96, y: 460, w: 192, h: 46 },
    { action: 'menu', x: cx + 114, y: 460, w: 192, h: 46 },
  ];
}

export function drawMenuScreen(ctx, state, hover) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 22, 46, 0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Header Banner
  drawPanel(ctx, 46, 28, CANVAS_W - 92, 118, PALETTE.panel, PALETTE.amber);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(50, 32, 14, 110);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 42px ${FONT_DISPLAY}`;
  ctx.fillText(SHORT_TITLE, 82, 76);

  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `900 15px ${FONT_DISPLAY}`;
  ctx.fillText('8 BANKED CIRCUITS · 16 LAYOUTS · 6 TIERED OVERDRIVE ITEMS · 8 KARTS', 82, 104);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = `700 15px ${FONT_DISPLAY}`;
  ctx.fillText(HOOK_LINE, 82, 130);

  // Section titles
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `900 15px ${FONT_DISPLAY}`;
  ctx.fillText('SELECT BANKED CIRCUIT (8)', 46, 174);
  ctx.fillText('LAYOUT DIRECTION (16)', 726, 174);
  ctx.fillText('SELECT KART & DRIVER (8)', 726, 262);

  for (const box of buildMenuHitboxes()) {
    const isHover = hitTest(box, hover.x, hover.y);
    if (box.action === 'selectCircuit') {
      const c = CIRCUITS[box.index];
      const sel = state.selectedCircuitIndex === box.index;
      drawPanel(ctx, box.x, box.y, box.w, box.h, sel ? '#1D4ED8' : isHover ? PALETTE.panelLight : PALETTE.panel, sel ? PALETTE.gold : '#64748B');
      // Vivid palette swatch bar
      ctx.fillStyle = c.palette.skyMid;
      ctx.fillRect(box.x + 12, box.y + 14, 14, 28);
      ctx.fillStyle = c.palette.bankGlow;
      ctx.fillRect(box.x + 12, box.y + 42, 14, 18);
      ctx.fillStyle = c.palette.grassA;
      ctx.fillRect(box.x + 12, box.y + 60, 14, 16);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 18px ${FONT_DISPLAY}`;
      ctx.fillText(c.name, box.x + 38, box.y + 38);
      ctx.fillStyle = sel ? PALETTE.gold : '#CBD5E1';
      ctx.font = `700 14px ${FONT_DISPLAY}`;
      ctx.fillText(c.subtitle, box.x + 38, box.y + 64);
    } else if (box.action === 'setReverse') {
      const sel = state.selectedReverse === box.value;
      drawPanel(ctx, box.x, box.y, box.w, box.h, sel ? PALETTE.amber : isHover ? PALETTE.panelLight : PALETTE.panel, sel ? '#FFFFFF' : '#64748B');
      ctx.fillStyle = sel ? PALETTE.ink : '#FFFFFF';
      ctx.font = `900 16px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText(box.value ? 'REVERSE LAYOUT' : 'FORWARD LAYOUT', box.x + box.w * 0.5, box.y + 29);
    } else if (box.action === 'selectKart') {
      const k = KARTS[box.index];
      const sel = state.selectedKartIndex === box.index;
      drawPanel(ctx, box.x, box.y, box.w, box.h, sel ? '#1E3A8A' : isHover ? PALETTE.panelLight : PALETTE.panel, sel ? PALETTE.gold : '#64748B');
      ctx.fillStyle = k.body;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      roundBox(ctx, box.x + 12, box.y + 11, 32, 36, 6);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = k.stripe;
      ctx.fillRect(box.x + 25, box.y + 13, 6, 32);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 16px ${FONT_DISPLAY}`;
      ctx.fillText(`${k.number} ${k.driver}`, box.x + 54, box.y + 28);
      ctx.fillStyle = sel ? PALETTE.gold : '#94A3B8';
      ctx.font = `700 14px ${FONT_DISPLAY}`;
      ctx.fillText(k.team, box.x + 54, box.y + 48);
    } else if (box.action === 'startRace') {
      drawPanel(ctx, box.x, box.y, box.w, box.h, isHover ? '#FF6B1A' : '#FF5400', '#FFD43B');
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 28px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText('START RACE  ▶', box.x + box.w * 0.5, box.y + 43);
    }
  }

  // Controls footer bar
  drawPanel(ctx, 46, 646, CANVAS_W - 92, 118, PALETTE.panel, '#64748B');
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `900 16px ${FONT_DISPLAY}`;
  ctx.fillText('HIGH BANK vs. LOW APEX', 70, 676);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 15px ${FONT_DISPLAY}`;
  ctx.fillText('• Carve the glowing outer banked wall + hold SHIFT to charge SURGE I→II→III, then grab exit crates for Overdrive items.', 70, 704);
  ctx.fillText('• Dive the dirt-chevron inner apex shortcut for shorter arc speed (zero Surge). Release SHIFT for Mini-Turbo!', 70, 728);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `900 15px ${FONT_DISPLAY}`;
  ctx.fillText('CONTROLS:  WASD / ARROWS Drive  ·  SHIFT Drift / Mini-Turbo  ·  SPACE Fire Item  ·  M Mute  ·  ENTER Start', 70, 754);
  ctx.restore();
}

export function drawFinishOverlay(ctx, state, hover) {
  // Compact upper-frame standings card (y = 104..512) — NEVER covers the huge player kart at bottom-center!
  const player = state.karts.find((k) => k.isPlayer) || state.karts[0];
  const standings = state.standings.length ? state.standings : state.karts;
  const cx = CANVAS_W * 0.5;
  const w = 680;
  const px = cx - w * 0.5;

  ctx.save();
  // Celebratory FINISH banner header
  drawPanel(ctx, px, 102, w, 66, player.rank === 1 ? '#FF5400' : PALETTE.blue, '#FFD43B');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFF9EB';
  ctx.font = `900 36px ${FONT_DISPLAY}`;
  ctx.fillText(`FINISH · ${ordinal(player.rank)} PLACE`, cx, 147);

  // Compact 2-column standings + lap times card (ends at y=448, leaving y=520..800 totally clear for player kart!)
  drawPanel(ctx, px, 176, w, 272, 'rgba(16, 24, 40, 0.92)', '#FFFFFF');

  // Left side: Player Lap Times & Bank Surge Summary
  const lx = px + 22;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `900 15px ${FONT_DISPLAY}`;
  ctx.fillText('RACE TELEMETRY', lx, 204);

  const f = player.stats.itemsByTier;
  const stats = [
    ['TOTAL TIME', formatTime(player.finishTime < Infinity ? player.finishTime : state.raceTime)],
    ['BEST LAP', Number.isFinite(player.bestLapTime) ? formatTime(player.bestLapTime) : '--:--.--'],
    ['SURGE UPGRADES', `${player.stats.surgeUpgrades}  (MINI-TURBOS ${player.stats.miniTurbos})`],
    ['OVERDRIVE I/II/III', `${f[1] || 0} / ${f[2] || 0} / ${f[3] || 0}`],
  ];
  stats.forEach(([k, v], i) => {
    const ry = 232 + i * 52;
    ctx.fillStyle = '#93C5FD';
    ctx.font = `800 14px ${FONT_DISPLAY}`;
    ctx.fillText(k, lx, ry);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 18px ${FONT_MONO}`;
    ctx.fillText(v, lx, ry + 22);
  });

  // Divider
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(px + 318, 192, 2, 240);

  // Right side: All 8 Karts Ranked Table (14px legible)
  const rx = px + 336;
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `900 15px ${FONT_DISPLAY}`;
  ctx.fillText('STANDINGS (8 KARTS)', rx, 204);

  standings.slice(0, 8).forEach((k, idx) => {
    const ry = 230 + idx * 27;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(255, 183, 3, 0.28)';
      roundBox(ctx, rx - 6, ry - 16, 330, 23, 4);
      ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFD43B';
    ctx.font = `900 14px ${FONT_MONO}`;
    ctx.fillText(`${idx + 1}.`, rx, ry);

    ctx.fillStyle = k.spec.body;
    ctx.fillRect(rx + 28, ry - 12, 14, 14);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `${k.isPlayer ? 900 : 700} 14px ${FONT_DISPLAY}`;
    ctx.fillText(`${k.spec.driver}${k.isPlayer ? ' ★' : ''}`, rx + 50, ry);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.fillText(formatTime(k.finished ? k.finishTime : (k.estimatedFinishTime || state.raceTime)), rx + 318, ry);
  });

  // Action buttons (y = 460..506, cleanly above the 224px player kart below!)
  for (const b of buildFinishHitboxes()) {
    const isHover = hitTest(b, hover.x, hover.y);
    const fill =
      b.action === 'rematch' ? (isHover ? '#FF6B1A' : '#FF5400')
        : b.action === 'nextCircuit' ? (isHover ? '#2563EB' : PALETTE.blue)
          : (isHover ? PALETTE.panelLight : PALETTE.panel);
    drawPanel(ctx, b.x, b.y, b.w, b.h, fill, '#FFFFFF');
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 16px ${FONT_DISPLAY}`;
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
