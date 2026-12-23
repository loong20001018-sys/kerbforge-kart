// Crisp sunlit-enamel HUD: POS x/8, LAP x/3, Named Corner & Brake Grade banner,
// Temper Gauge I/II/III, Forged Item Slot, lap/best timer, countdown 3-2-1-GO, footer.

import { CANVAS_H, CANVAS_W, FONT_DISPLAY, FONT_MONO, PALETTE, TIER_STYLE, TOTAL_LAPS } from '../config.js';
import { ITEM_BY_ID } from '../data/items.js';
import { SURFACES } from '../data/surfaces.js';
import { roundRect } from '../track/renderer.js';

export function drawHud(ctx, state) {
  const player = state.karts.find((k) => k.isPlayer) || state.karts[0];
  if (!player) return;

  ctx.save();

  // Top-Left: POS x/8 + LAP x/3
  drawEnamelCard(ctx, 18, 14, 152, 62, PALETTE.cream, PALETTE.ink);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.slateLight; ctx.font = `800 11px ${FONT_DISPLAY}`; ctx.fillText('POS', 32, 33);
  ctx.fillStyle = player.rank === 1 ? PALETTE.vermilion : PALETTE.ink; ctx.font = `900 32px ${FONT_DISPLAY}`; ctx.fillText(`${player.rank}`, 32, 66);
  ctx.fillStyle = PALETTE.slateLight; ctx.font = `800 18px ${FONT_DISPLAY}`; ctx.fillText('/8', 58, 65);
  ctx.fillStyle = 'rgba(30,36,43,0.16)'; ctx.fillRect(92, 24, 2, 42);
  ctx.fillStyle = player.spec.body; ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(130, 46, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = PALETTE.cream; ctx.font = `900 10px ${FONT_DISPLAY}`; ctx.textAlign = 'center'; ctx.fillText(player.spec.number, 130, 50);

  drawEnamelCard(ctx, 180, 14, 152, 62, PALETTE.cobalt, PALETTE.ink);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(250,246,236,0.82)'; ctx.font = `800 11px ${FONT_DISPLAY}`; ctx.fillText('LAP', 194, 33);
  ctx.fillStyle = PALETTE.cream; ctx.font = `900 32px ${FONT_DISPLAY}`; ctx.fillText(`${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 194, 66);

  // Top-Center: Named Corner & Brake Grade
  const cx = CANVAS_W * 0.5;
  drawEnamelCard(ctx, cx - 156, 14, 312, 42, PALETTE.cream, PALETTE.ink);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.slateLight; ctx.font = `800 10px ${FONT_DISPLAY}`;
  ctx.fillText(state.hud.cornerName ? 'CORNER ZONE' : 'CIRCUIT', cx, 29);
  ctx.fillStyle = PALETTE.ink; ctx.font = `900 18px ${FONT_DISPLAY}`;
  ctx.fillText((state.hud.cornerName || state.track.circuit.name).toUpperCase(), cx, 49);

  if (state.hud.gradeTimer > 0 && state.hud.gradeText) {
    drawEnamelCard(ctx, cx - 138, 60, 276, 32, state.hud.gradeColor || PALETTE.vermilion, PALETTE.ink);
    ctx.fillStyle = PALETTE.cream; ctx.font = `900 14.5px ${FONT_DISPLAY}`;
    ctx.fillText(`${state.hud.gradeText} · ${state.hud.gradeSub}`, cx, 81);
  }

  // Top-Right: TEMPER I/II/III Gauge + Forged Item Slot
  drawTemperAndItemPanel(ctx, player, state);

  // Bottom-Left: LAP timer (or TOTAL matching classification on finish) & Best Lap
  drawEnamelCard(ctx, 18, CANVAS_H - 46, 276, 32, PALETTE.cream, PALETTE.ink);
  const isFinished = state.mode === 'finished' || player.finished;
  const primaryLabel = isFinished ? 'TOTAL' : 'LAP';
  const primaryTime = isFinished
    ? (Number.isFinite(player.finishTime) ? player.finishTime : state.raceTime)
    : Math.max(0, state.raceTime - player.lapStartTime);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.slateLight; ctx.font = `800 10px ${FONT_DISPLAY}`; ctx.fillText(primaryLabel, 28, CANVAS_H - 26);
  ctx.fillStyle = PALETTE.ink; ctx.font = `800 13px ${FONT_MONO}`; ctx.fillText(formatTime(primaryTime), 70, CANVAS_H - 26);
  ctx.fillStyle = PALETTE.slateLight; ctx.font = `800 10px ${FONT_DISPLAY}`; ctx.fillText('BEST', 162, CANVAS_H - 26);
  ctx.fillStyle = PALETTE.cobalt; ctx.font = `800 13px ${FONT_MONO}`;
  ctx.fillText(Number.isFinite(player.bestLapTime) ? formatTime(player.bestLapTime) : '--:--.--', 198, CANVAS_H - 26);

  // Bottom-Right: Circuit / Layout / Surface / Mute footer
  const { circuit, reverse } = state.track;
  const muted = state.audio ? state.audio.muted : true;
  drawEnamelCard(ctx, CANVAS_W - 386, CANVAS_H - 46, 368, 32, PALETTE.cream, PALETTE.ink);
  ctx.fillStyle = PALETTE.slate; ctx.font = `800 11.5px ${FONT_DISPLAY}`; ctx.textAlign = 'center';
  ctx.fillText(`${circuit.name.toUpperCase()} · ${reverse ? 'REV' : 'FWD'} · ${SURFACES[circuit.surface].name.toUpperCase()} · ${muted ? 'MUTE [M]' : 'SFX [M]'}`, CANVAS_W - 202, CANVAS_H - 26);

  // Countdown 3-2-1-GO overlay
  if (state.mode === 'countdown' || state.goBannerTimer > 0) {
    const isGo = state.mode === 'racing' || state.countdownTimer <= 0.4;
    const label = isGo ? 'GO!' : `${Math.max(1, Math.ceil(state.countdownTimer - 0.35))}`;
    const w = isGo ? 220 : 148;
    drawEnamelCard(ctx, cx - w * 0.5, CANVAS_H * 0.47 - 56, w, 112, isGo ? PALETTE.forest : PALETTE.vermilion, PALETTE.ink);
    ctx.fillStyle = PALETTE.cream; ctx.font = `900 72px ${FONT_DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, CANVAS_H * 0.47 + 4);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
}

function drawTemperAndItemPanel(ctx, player, state) {
  const tier = player.temper;
  const style = TIER_STYLE[tier];
  const gx = CANVAS_W - 438;
  drawEnamelCard(ctx, gx, 14, 212, 62, PALETTE.cream, PALETTE.ink);
  ctx.fillStyle = PALETTE.slate; ctx.font = `900 11px ${FONT_DISPLAY}`; ctx.textAlign = 'left'; ctx.fillText('TEMPER', gx + 12, 34);
  ctx.fillStyle = style.fill; ctx.font = `900 13px ${FONT_DISPLAY}`; ctx.textAlign = 'right'; ctx.fillText(`TEMPER ${style.roman}`, gx + 198, 34);

  for (let i = 1; i <= 3; i++) {
    const bx = gx + 12 + (i - 1) * 64;
    const active = i <= tier;
    const bs = TIER_STYLE[i];
    ctx.fillStyle = active ? bs.fill : PALETTE.boneDark;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = active ? 2.4 : 1.5;
    roundRect(ctx, bx, 40, 56, 28, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = active ? bs.text : PALETTE.slateLight;
    ctx.font = `900 16px ${FONT_DISPLAY}`; ctx.textAlign = 'center';
    ctx.fillText(bs.roman, bx + 28, 60);
  }

  const ix = CANVAS_W - 216;
  const item = player.heldItem;
  const itemSpec = item ? ITEM_BY_ID[item.id] : null;
  const its = item ? TIER_STYLE[item.tier] : null;
  drawEnamelCard(ctx, ix, 14, 198, 62, item ? its.fill : PALETTE.boneDark, PALETTE.ink);

  if (item && itemSpec) {
    ctx.fillStyle = PALETTE.cream; ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ix + 30, 45, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawItemGlyph(ctx, item.id, ix + 30, 45, itemSpec.color);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold; ctx.font = `900 11px ${FONT_DISPLAY}`; ctx.fillText(`FORGED ${its.label}`, ix + 58, 36);
    ctx.fillStyle = PALETTE.cream; ctx.font = `900 19px ${FONT_DISPLAY}`; ctx.fillText(`${itemSpec.name} ${its.roman}`, ix + 58, 57);
    ctx.fillStyle = 'rgba(250,246,236,0.86)'; ctx.font = `700 10px ${FONT_DISPLAY}`; ctx.fillText('[SPACE] FIRE', ix + 58, 70);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.slate; ctx.font = `900 13px ${FONT_DISPLAY}`; ctx.fillText('EXIT CRATE SLOT', ix + 99, 43);
    ctx.fillStyle = PALETTE.slateLight; ctx.font = `700 11px ${FONT_DISPLAY}`; ctx.fillText('BRAKE EARLY TO FORGE', ix + 99, 62);
  }

  if (state.hud.itemAlertTimer > 0 && state.hud.itemAlert) {
    drawEnamelCard(ctx, ix + 10, 80, 188, 24, PALETTE.gold, PALETTE.ink);
    ctx.fillStyle = PALETTE.ink; ctx.font = `900 11.5px ${FONT_DISPLAY}`; ctx.textAlign = 'center';
    ctx.fillText(state.hud.itemAlert, ix + 104, 96);
  }
}

function drawItemGlyph(ctx, id, cx, cy, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color; ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 1.8;
  if (id === 'bolt') {
    ctx.beginPath(); ctx.moveTo(4, -11); ctx.lineTo(-7, 1); ctx.lineTo(0, 1); ctx.lineTo(-4, 11); ctx.lineTo(7, -1); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (id === 'jet') {
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (id === 'tar') {
    ctx.beginPath(); ctx.ellipse(0, 2, 10, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (id === 'pulse') {
    ctx.strokeStyle = color; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.stroke();
  } else if (id === 'shield') {
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(9, -5); ctx.lineTo(7, 5); ctx.lineTo(0, 11); ctx.lineTo(-7, 5); ctx.lineTo(-9, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (id === 'magnet') {
    ctx.strokeStyle = color; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.arc(0, -1, 7, Math.PI, 0, false); ctx.lineTo(7, 8); ctx.moveTo(-7, -1); ctx.lineTo(-7, 8); ctx.stroke();
  }
  ctx.restore();
}

export function drawEnamelCard(ctx, x, y, w, h, fill, stroke) {
  ctx.save();
  ctx.fillStyle = PALETTE.shadow;
  roundRect(ctx, x + 3, y + 4, w, h, 8); ctx.fill();
  ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = 2.4;
  roundRect(ctx, x, y, w, h, 8); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00.00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec * 100) % 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
