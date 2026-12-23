// Bold saturated arcade HUD (all typography >= 14px, never overlapping player kart or road apex).
// Displays POS x/8, LAP x/3, lap/total timer, SURGE I/II/III pips, held Overdrive item slot,
// incoming projectile warning chevron, countdown 3-2-1-GO, and non-occluding finish standings.

import { CANVAS_H, CANVAS_W, FONT_DISPLAY, FONT_MONO, PALETTE, TIER_STYLE, TOTAL_LAPS } from '../config.js';
import { ITEM_BY_ID } from '../data/items.js';
import { roundBox } from '../render/kartSprite.js';
import { drawMinimap } from './minimap.js';

export function drawHud(ctx, state) {
  const player = state.karts.find((k) => k.isPlayer) || state.karts[0];
  if (!player) return;

  ctx.save();

  // 1. Top-Left: POS x/8 + LAP x/3 + Timer pill
  drawPanel(ctx, 20, 16, 146, 72, PALETTE.panel, '#FFFFFF');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#93C5FD';
  ctx.font = `900 14px ${FONT_DISPLAY}`;
  ctx.fillText('POS', 34, 38);
  ctx.fillStyle = player.rank === 1 ? PALETTE.gold : '#FFFFFF';
  ctx.font = `900 38px ${FONT_DISPLAY}`;
  ctx.fillText(`${player.rank}`, 34, 76);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `900 22px ${FONT_DISPLAY}`;
  ctx.fillText('/8', 66, 74);

  drawPanel(ctx, 176, 16, 148, 72, PALETTE.blue, '#FFFFFF');
  ctx.fillStyle = '#E0F2FE';
  ctx.font = `900 14px ${FONT_DISPLAY}`;
  ctx.fillText('LAP', 190, 38);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 38px ${FONT_DISPLAY}`;
  ctx.fillText(`${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 190, 76);

  // Compact Timer pill right below POS/LAP
  const isFinished = state.mode === 'finished' || player.finished;
  const shownTime = isFinished
    ? (Number.isFinite(player.finishTime) ? player.finishTime : state.raceTime)
    : Math.max(0, state.raceTime - player.lapStartTime);
  drawPanel(ctx, 20, 96, 304, 34, 'rgba(16, 24, 40, 0.86)', 'rgba(255,255,255,0.65)');
  ctx.fillStyle = '#93C5FD';
  ctx.font = `900 14px ${FONT_DISPLAY}`;
  ctx.fillText(isFinished ? 'TOTAL' : 'LAP', 34, 118);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 16px ${FONT_MONO}`;
  ctx.fillText(formatTime(shownTime), 94, 118);
  ctx.fillStyle = '#93C5FD';
  ctx.font = `900 14px ${FONT_DISPLAY}`;
  ctx.fillText('BEST', 178, 118);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `900 16px ${FONT_MONO}`;
  ctx.fillText(Number.isFinite(player.bestLapTime) ? formatTime(player.bestLapTime) : '--:--.--', 228, 118);

  // 2. Top-Right: SURGE I / II / III Pips + Held Overdrive Item Slot
  drawSurgeAndItemHud(ctx, player);

  // 3. Top-Center Event / Bank-Line Status Banner (stays high in sky, zero road overlap)
  drawTopBanner(ctx, state, player);

  // 4. Incoming Homing Bolt Warning Chevron
  if (state.hud.warningActive) {
    drawWarningChevron(ctx, state.hud.warningSide, state.elapsed);
  }

  // 5. Bottom-Left Compact Minimap & Bottom-Right Speed/Layout pill
  drawMinimap(ctx, state);
  drawSpeedAndCircuitPill(ctx, state, player);

  // 6. Countdown 3-2-1-GO Emblem (high in sky so 8-kart grid & gantry stay 100% clear)
  if (state.mode === 'countdown' || state.goBannerTimer > 0) {
    const isGo = state.mode === 'racing' || state.countdownTimer <= 0.4;
    const label = isGo ? 'GO!' : `${Math.max(1, Math.ceil(state.countdownTimer - 0.35))}`;
    const cx = CANVAS_W * 0.5;
    const cy = 205;
    const w = isGo ? 236 : 148;
    drawPanel(ctx, cx - w * 0.5, cy - 54, w, 108, isGo ? PALETTE.green : PALETTE.red, '#FFFFFF');
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 74px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 4);
    ctx.textBaseline = 'alphabetic';
  }

  ctx.restore();
}

function drawSurgeAndItemHud(ctx, player) {
  const tier = player.surgeTier;
  const style = TIER_STYLE[tier];

  // SURGE I/II/III Card
  const sx = CANVAS_W - 472;
  drawPanel(ctx, sx, 16, 224, 72, PALETTE.panel, style.stroke);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#93C5FD';
  ctx.font = `900 14px ${FONT_DISPLAY}`;
  ctx.fillText('SURGE', sx + 14, 36);
  ctx.textAlign = 'right';
  ctx.fillStyle = style.glow;
  ctx.font = `900 16px ${FONT_DISPLAY}`;
  ctx.fillText(`SURGE ${style.roman}`, sx + 210, 36);

  // 3 big glowing Surge pips
  for (let i = 1; i <= 3; i++) {
    const px = sx + 14 + (i - 1) * 66;
    const active = i <= tier;
    const ps = TIER_STYLE[i];
    ctx.fillStyle = active ? ps.fill : '#1E293B';
    ctx.strokeStyle = active ? ps.stroke : '#475569';
    ctx.lineWidth = active ? 2.6 : 1.5;
    roundBox(ctx, px, 44, 58, 32, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = active ? '#FFFFFF' : '#64748B';
    ctx.font = `900 18px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText(ps.roman, px + 29, 66);
  }

  // HELD ITEM SLOT Card
  const ix = CANVAS_W - 238;
  const item = player.heldItem;
  const spec = item ? ITEM_BY_ID[item.id] : null;
  const its = item ? TIER_STYLE[item.tier] : null;
  drawPanel(ctx, ix, 16, 218, 72, item ? its.fill : PALETTE.panel, item ? its.stroke : '#64748B');

  if (item && spec) {
    // Crisp item badge circle
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ix + 36, 52, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawItemIcon(ctx, item.id, ix + 36, 52, spec.color);

    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 14px ${FONT_DISPLAY}`;
    ctx.fillText('OVERDRIVE', ix + 68, 36);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 24px ${FONT_DISPLAY}`;
    ctx.fillText(`${spec.name} ${its.roman}`, ix + 68, 63);
    ctx.fillStyle = '#E0F2FE';
    ctx.font = `800 14px ${FONT_DISPLAY}`;
    ctx.fillText('[SPACE]', ix + 68, 81);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `900 16px ${FONT_DISPLAY}`;
    ctx.fillText('ITEM SLOT', ix + 109, 46);
    ctx.fillStyle = '#93C5FD';
    ctx.font = `800 14px ${FONT_DISPLAY}`;
    ctx.fillText('HIT EXIT CRATES', ix + 109, 70);
  }
}

function drawTopBanner(ctx, state, player) {
  // Centered strictly inside the free gap between LAP (x=324) and SURGE (x=808) -> [366, 766]
  const cx = 566;
  let text = '';
  let fill = PALETTE.panel;

  if (state.hud.bannerTimer > 0 && state.hud.banner) {
    text = state.hud.banner;
    fill = state.hud.bannerColor || '#FF5400';
  } else if (player.bankLine === 'high_bank') {
    text = `HIGH BANK · SURGE ${TIER_STYLE[player.surgeTier].roman}`;
    fill = '#FF5400';
  } else if (player.bankLine === 'low_apex') {
    text = 'APEX SHORTCUT · FAST LINE';
    fill = '#D97706';
  }

  if (!text) return;
  const w = 388;
  drawPanel(ctx, cx - w * 0.5, 16, w, 40, fill, '#FFFFFF');
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 15px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, 41);
}

function drawWarningChevron(ctx, side, elapsed) {
  const pulse = 0.78 + Math.sin(elapsed * 22) * 0.22;
  const wx = CANVAS_W * 0.5 + side * 210;
  const wy = CANVAS_H - 220;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.red;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(wx, wy - 18);
  ctx.lineTo(wx + 20, wy + 15);
  ctx.lineTo(wx - 20, wy + 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFD43B';
  ctx.font = `900 19px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.fillText('!', wx, wy + 11);
  ctx.restore();
}

function drawSpeedAndCircuitPill(ctx, state, player) {
  const kmh = Math.round((player.speed / 11400) * 240);
  const { circuit, reverse } = state.track;
  const muted = state.audio ? state.audio.muted : true;
  const w = 384;
  const x = CANVAS_W - w - 20;
  const y = CANVAS_H - 76;

  drawPanel(ctx, x, y, w, 56, 'rgba(16, 24, 40, 0.88)', 'rgba(255,255,255,0.72)');
  // Dedicated left speed column (x+14 .. x+148)
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `900 22px ${FONT_MONO}`;
  ctx.fillText(`${String(kmh).padStart(3, ' ')} KM/H`, x + 14, y + 35);

  // Clean vertical separator
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(x + 152, y + 10, 2, 36);

  // Dedicated right circuit/layout/mute column (x+164 .. x+w-14)
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 14px ${FONT_DISPLAY}`;
  ctx.fillText(`${circuit.name.toUpperCase()} · ${reverse ? 'REV' : 'FWD'}`, x + w - 14, y + 25);
  ctx.fillStyle = '#93C5FD';
  ctx.font = `800 14px ${FONT_DISPLAY}`;
  ctx.fillText(muted ? 'MUTE [M]' : 'SFX ON [M]', x + w - 14, y + 46);
}

function drawItemIcon(ctx, id, cx, cy, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  if (id === 'bolt') {
    ctx.beginPath(); ctx.moveTo(4, -12); ctx.lineTo(-8, 1); ctx.lineTo(0, 1); ctx.lineTo(-4, 12); ctx.lineTo(8, -1); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (id === 'jet') {
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -9); ctx.lineTo(-2, 0); ctx.lineTo(-7, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (id === 'tar') {
    ctx.beginPath(); ctx.ellipse(0, 2, 11, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (id === 'pulse') {
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.stroke();
  } else if (id === 'shield') {
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(10, -5); ctx.lineTo(8, 6); ctx.lineTo(0, 12); ctx.lineTo(-8, 6); ctx.lineTo(-10, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (id === 'magnet') {
    ctx.strokeStyle = color; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(0, -1, 8, Math.PI, 0, false); ctx.lineTo(8, 9); ctx.moveTo(-8, -1); ctx.lineTo(-8, 9); ctx.stroke();
  }
  ctx.restore();
}

export function drawPanel(ctx, x, y, w, h, fill, stroke) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  roundBox(ctx, x + 3, y + 4, w, h, 10);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.6;
  roundBox(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00.00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec * 100) % 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
