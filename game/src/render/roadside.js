// Back-to-front depth-scaled roadside scenery & 3D road entities:
// trees/palms/pines/cactus, grandstands with crowd dots, checkered gantry, banner arches,
// billboards, floodlights, glowing item crate rows, tar slicks, bolts, pulse rings, rival karts.

import { CANVAS_W, FONT_DISPLAY, PALETTE, SEGMENT_LEN } from '../config.js';
import { bankedEdgeYs, lateralScreenPos } from '../road/projector.js';
import { drawRivalKart } from './kartSprite.js';

export function drawRoadsideAndEntities(ctx, state, visibleSegs, cam) {
  const { track, karts, crates, hazards, elapsed } = state;
  const { segmentCount } = track;
  const pal = track.circuit.palette;

  // Bucket dynamic road entities by segment index for exact back-to-front Painter's depth
  const bySeg = new Map();
  const pushEntity = (segIdx, item) => {
    const k = ((segIdx % segmentCount) + segmentCount) % segmentCount;
    let arr = bySeg.get(k);
    if (!arr) { arr = []; bySeg.set(k, arr); }
    arr.push(item);
  };

  for (const c of crates) {
    if (c.active) pushEntity(Math.floor(c.z / SEGMENT_LEN), { kind: 'crate', obj: c });
  }
  for (const t of hazards.tars) {
    pushEntity(Math.floor(t.z / SEGMENT_LEN), { kind: 'tar', obj: t });
  }
  for (const b of hazards.bolts) {
    pushEntity(Math.floor(b.z / SEGMENT_LEN), { kind: 'bolt', obj: b });
  }
  for (const p of hazards.pulses) {
    pushEntity(Math.floor(p.z / SEGMENT_LEN), { kind: 'pulse', obj: p });
  }
  for (const k of karts) {
    if (k.isPlayer) continue;
    pushEntity(Math.floor(k.z / SEGMENT_LEN), { kind: 'rival', obj: k });
  }

  // Draw from farthest visible segment to nearest
  for (let i = visibleSegs.length - 1; i >= 0; i--) {
    const seg = visibleSegs[i];
    const p1 = seg.p1.screen;
    if (p1.w < 10) continue;

    ctx.save();
    // Clip sprites cleanly at the segment's hill occlusion horizon
    ctx.beginPath();
    ctx.rect(0, 0, CANVAS_W, seg.clipY);
    ctx.clip();

    // 1. Trackside scenery props (trees, grandstands, billboards, floodlights)
    for (const prop of seg.props) {
      drawSceneryProp(ctx, seg, prop, pal);
    }

    // 2. Overhead checkered start/finish gantry or banner arch
    if (seg.hasGantry) {
      drawStartGantry(ctx, seg, p1);
    } else if (seg.hasArch) {
      drawBannerArch(ctx, seg, p1, pal);
    }

    // 3. Dynamic entities on this segment (tar -> pulse -> crates -> rivals -> bolts)
    const entities = bySeg.get(seg.index);
    if (entities) {
      for (const e of entities) {
        if (e.kind === 'tar') drawTarOnRoad(ctx, seg, e.obj);
      }
      for (const e of entities) {
        if (e.kind === 'pulse') drawPulseOnRoad(ctx, seg, e.obj);
      }
      for (const e of entities) {
        if (e.kind === 'crate') drawCrateSprite(ctx, seg, e.obj, elapsed);
      }
      for (const e of entities) {
        if (e.kind === 'rival') drawRivalKart(ctx, seg, e.obj, cam, elapsed);
      }
      for (const e of entities) {
        if (e.kind === 'bolt') drawBoltSprite(ctx, seg, e.obj, elapsed);
      }
    }

    ctx.restore();
  }
}

function drawSceneryProp(ctx, seg, prop, pal) {
  const p = seg.p1.screen;
  const edges = bankedEdgeYs(seg, p.y, p.w);
  const baseY = prop.side < 0 ? edges.leftY : edges.rightY;
  const sx = p.x + prop.side * p.w * prop.offset;
  const unit = (p.w / 320) * (prop.scale || 1);
  if (unit < 0.05 || sx < -260 || sx > CANVAS_W + 260) return;

  if (prop.kind === 'pine') {
    const h = 118 * unit;
    const w = 52 * unit;
    ctx.fillStyle = '#5C3A21';
    ctx.fillRect(sx - w * 0.14, baseY - h * 0.25, w * 0.28, h * 0.26);
    ctx.fillStyle = '#0F7A42';
    tri(ctx, sx, baseY - h, sx - w * 0.65, baseY - h * 0.2, sx + w * 0.65, baseY - h * 0.2);
    ctx.fillStyle = '#18A957';
    tri(ctx, sx, baseY - h * 1.04, sx - w * 0.5, baseY - h * 0.45, sx + w * 0.5, baseY - h * 0.45);
  } else if (prop.kind === 'palm') {
    const h = 132 * unit;
    const lean = prop.side * 16 * unit;
    // Ground shadow + thicker curved palm trunk
    ctx.fillStyle = 'rgba(10, 16, 28, 0.26)';
    ctx.beginPath();
    ctx.ellipse(sx, baseY + 2 * unit, 22 * unit, 6 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7C4D25';
    ctx.lineWidth = Math.max(3, 14 * unit);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, baseY);
    ctx.quadraticCurveTo(sx + lean * 0.4, baseY - h * 0.55, sx + lean, baseY - h);
    ctx.stroke();
    ctx.strokeStyle = '#A66D3B';
    ctx.lineWidth = Math.max(1.5, 6 * unit);
    ctx.stroke();
    const tx = sx + lean;
    const ty = baseY - h;
    ctx.fillStyle = '#14B85A';
    for (let a = -2; a <= 2; a++) {
      ctx.beginPath();
      ctx.ellipse(tx + a * 20 * unit, ty + Math.abs(a) * 6 * unit, 28 * unit, 9 * unit, a * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (prop.kind === 'cactus') {
    const h = 88 * unit;
    const w = 16 * unit;
    ctx.fillStyle = '#1F9E54';
    ctx.fillRect(sx - w * 0.5, baseY - h, w, h);
    ctx.fillRect(sx - w * 1.6, baseY - h * 0.68, w * 1.1, w * 0.6);
    ctx.fillRect(sx - w * 1.6, baseY - h * 0.92, w * 0.65, h * 0.28);
    ctx.fillRect(sx + w * 0.5, baseY - h * 0.55, w * 1.1, w * 0.6);
    ctx.fillRect(sx + w * 0.95, baseY - h * 0.82, w * 0.65, h * 0.3);
  } else if (prop.kind === 'pylon') {
    const h = 72 * unit;
    const w = 18 * unit;
    ctx.fillStyle = '#182438';
    ctx.fillRect(sx - w * 0.5, baseY - h, w, h);
    ctx.fillStyle = pal.bankGlow;
    ctx.fillRect(sx - w * 0.35, baseY - h * 0.9, w * 0.7, h * 0.22);
  } else if (prop.kind === 'floodlight') {
    const h = 165 * unit;
    const w = 10 * unit;
    ctx.fillStyle = '#25344E';
    ctx.fillRect(sx - w * 0.5, baseY - h, w, h);
    const headX = sx - prop.side * 16 * unit;
    ctx.fillStyle = '#101828';
    ctx.fillRect(headX - 24 * unit, baseY - h - 14 * unit, 48 * unit, 20 * unit);
    ctx.fillStyle = '#FFF3A1';
    for (let b = -14; b <= 14; b += 14) {
      ctx.beginPath();
      ctx.arc(headX + b * unit, baseY - h - 4 * unit, Math.max(1.5, 4.5 * unit), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (prop.kind === 'grandstand') {
    const w = 168 * unit;
    const h = 92 * unit;
    const gx = sx - w * 0.5;
    // Grounded base shadow
    ctx.fillStyle = 'rgba(10, 16, 28, 0.36)';
    ctx.fillRect(gx - 6 * unit, baseY - 4 * unit, w + 12 * unit, 11 * unit);
    // Concrete base plinth + tiered bleacher structure
    ctx.fillStyle = '#19263D';
    ctx.fillRect(gx, baseY - h, w, h);
    ctx.fillStyle = '#33486B';
    ctx.fillRect(gx, baseY - 14 * unit, w, 14 * unit);
    // Roof canopy overhang + colored trim strip
    ctx.fillStyle = '#0F1829';
    ctx.fillRect(gx - 8 * unit, baseY - h - 14 * unit, w + 16 * unit, 16 * unit);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(gx - 8 * unit, baseY - h - 18 * unit, w + 16 * unit, 7 * unit);
    ctx.fillStyle = pal.rumbleA;
    ctx.fillRect(gx - 8 * unit, baseY - h - 22 * unit, w + 16 * unit, 5 * unit);
    // Side support pillars
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(gx, baseY - h, 5 * unit, h);
    ctx.fillRect(gx + w - 5 * unit, baseY - h, 5 * unit, h);
    // Colorful crowd dots on stepped bleacher rows
    if (unit > 0.14) {
      const crowdColors = ['#FF3B30', '#FFD43B', '#00E5FF', '#FFFFFF', '#18C964', '#FF9500'];
      const cols = 10;
      const rows = 4;
      const dotR = Math.max(1.5, 4.0 * unit);
      for (let r = 0; r < rows; r++) {
        const ry = baseY - h * (0.24 + r * 0.18);
        ctx.fillStyle = 'rgba(10, 16, 28, 0.45)';
        ctx.fillRect(gx + 5 * unit, ry + dotR * 0.4, w - 10 * unit, 3 * unit);
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = crowdColors[(r * 3 + c) % crowdColors.length];
          ctx.beginPath();
          ctx.arc(gx + w * (0.09 + (c / (cols - 1)) * 0.82), ry, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (prop.kind === 'billboard') {
    const w = 128 * unit;
    const h = 62 * unit;
    const postH = 26 * unit;
    ctx.fillStyle = '#182438';
    ctx.fillRect(sx - w * 0.36, baseY - postH, 6 * unit, postH);
    ctx.fillRect(sx + w * 0.3, baseY - postH, 6 * unit, postH);
    ctx.fillStyle = '#142038';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.5, 3 * unit);
    ctx.fillRect(sx - w * 0.5, baseY - postH - h, w, h);
    ctx.strokeRect(sx - w * 0.5, baseY - postH - h, w, h);
    ctx.fillStyle = pal.bankGlow;
    ctx.fillRect(sx - w * 0.5, baseY - postH - h, w, h * 0.22);
    if (unit > 0.28) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${Math.max(9, Math.round(14 * unit))}px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(prop.text || 'BANKSURGE', sx, baseY - postH - h * 0.42);
    }
  }
}

function drawStartGantry(ctx, seg, p) {
  const edges = bankedEdgeYs(seg, p.y, p.w);
  const lx = p.x - p.w * 1.18;
  const rx = p.x + p.w * 1.18;
  const h = p.w * 0.82;
  const pillarW = Math.max(6, p.w * 0.11);
  const beamH = Math.max(12, p.w * 0.22);
  const topY = Math.min(edges.leftY, edges.rightY) - h;

  // Pillars
  ctx.fillStyle = '#182438';
  ctx.fillRect(lx - pillarW * 0.5, topY, pillarW, edges.leftY - topY);
  ctx.fillRect(rx - pillarW * 0.5, topY, pillarW, edges.rightY - topY);

  // Checkered truss header
  const span = rx - lx + pillarW;
  const gx = lx - pillarW * 0.5;
  ctx.fillStyle = '#101828';
  ctx.fillRect(gx, topY, span, beamH);
  const cols = 14;
  const cw = span / cols;
  const ch = beamH * 0.28;
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = c % 2 === 0 ? '#FFFFFF' : '#101828';
    ctx.fillRect(gx + c * cw, topY, cw + 0.5, ch);
    ctx.fillStyle = c % 2 === 1 ? '#FFFFFF' : '#101828';
    ctx.fillRect(gx + c * cw, topY + beamH - ch, cw + 0.5, ch);
  }
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.5, p.w * 0.012);
  ctx.strokeRect(gx, topY, span, beamH);

  if (p.w > 110) {
    ctx.fillStyle = '#FFD43B';
    ctx.font = `900 ${Math.max(12, Math.round(beamH * 0.44))}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BANKSURGE · START / FINISH', p.x, topY + beamH * 0.52);
  }
}

function drawBannerArch(ctx, seg, p, pal) {
  const edges = bankedEdgeYs(seg, p.y, p.w);
  const lx = p.x - p.w * 1.15;
  const rx = p.x + p.w * 1.15;
  const h = p.w * 0.72;
  const pillarW = Math.max(4, p.w * 0.08);
  const beamH = Math.max(8, p.w * 0.16);
  const topY = Math.min(edges.leftY, edges.rightY) - h;

  ctx.fillStyle = '#1E3154';
  ctx.fillRect(lx - pillarW * 0.5, topY, pillarW, edges.leftY - topY);
  ctx.fillRect(rx - pillarW * 0.5, topY, pillarW, edges.rightY - topY);
  ctx.fillStyle = pal.bankGlow;
  ctx.fillRect(lx - pillarW * 0.5, topY, rx - lx + pillarW, beamH);
  ctx.fillStyle = '#101828';
  ctx.fillRect(lx, topY + beamH * 0.16, rx - lx, beamH * 0.68);
  if (p.w > 110) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.max(10, Math.round(beamH * 0.44))}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(seg.archLabel || 'BANKSURGE', p.x, topY + beamH * 0.52);
  }
}

function drawCrateSprite(ctx, seg, crate, elapsed) {
  const p = seg.p1.screen;
  const pos = lateralScreenPos(seg, p.x, p.y, p.w, crate.x);
  const r = Math.max(4, p.w * 0.088);
  const bob = Math.sin(elapsed * 4.5 + crate.bobPhase) * r * 0.25;
  const cy = pos.y - r * 1.35 + bob;

  // Ground shadow
  ctx.fillStyle = 'rgba(10, 16, 28, 0.38)';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y - r * 0.1, r * 0.9, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glowing cyan/gold outer aura
  ctx.fillStyle = 'rgba(0, 229, 255, 0.32)';
  ctx.beginPath();
  ctx.arc(pos.x, cy, r * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Isometric glowing overdrive crate cube
  ctx.fillStyle = '#FFB703';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const vx = pos.x + Math.cos(a) * r;
    const vy = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (r >= 9) {
    ctx.fillStyle = '#101828';
    ctx.font = `900 ${Math.round(r * 1.15)}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡', pos.x, cy + 1);
  }
}

function drawTarOnRoad(ctx, seg, tar) {
  const p = seg.p1.screen;
  const pos = lateralScreenPos(seg, p.x, p.y, p.w, tar.x);
  const rw = Math.max(8, p.w * tar.width * 0.65);
  const rh = rw * 0.36;
  ctx.fillStyle = '#121822';
  ctx.strokeStyle = '#FF9500';
  ctx.lineWidth = Math.max(1.5, rw * 0.08);
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y, rw, rh, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawBoltSprite(ctx, seg, bolt, elapsed) {
  const p = seg.p1.screen;
  const pos = lateralScreenPos(seg, p.x, p.y, p.w, bolt.x);
  // Clamped compact glowing bolt orb (max ~36px diameter — never a bullseye hiding rivals!)
  const r = Math.min(16, Math.max(5, p.w * (0.028 + bolt.tier * 0.004)));
  const cy = pos.y - r * 1.5;

  // Compact tapered motion trail behind bolt
  const tailLen = r * 2.8;
  const coreColor = bolt.tier === 3 ? '#FF4500' : bolt.tier === 2 ? '#00E5FF' : '#FFB703';
  const grad = ctx.createLinearGradient(pos.x, cy, pos.x, cy + tailLen);
  grad.addColorStop(0, coreColor);
  grad.addColorStop(0.55, 'rgba(255, 212, 59, 0.55)');
  grad.addColorStop(1, 'rgba(255, 183, 3, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(pos.x - r * 0.65, cy);
  ctx.lineTo(pos.x + r * 0.65, cy);
  ctx.lineTo(pos.x, cy + tailLen);
  ctx.closePath();
  ctx.fill();

  // Soft outer glow (no bullseye rings)
  const glowR = r * (1.25 + Math.sin(elapsed * 22) * 0.08);
  ctx.fillStyle = bolt.tier === 3 ? 'rgba(255, 84, 0, 0.34)' : 'rgba(0, 229, 255, 0.30)';
  ctx.beginPath();
  ctx.arc(pos.x, cy, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Sleek glowing bolt orb + hot white core
  ctx.fillStyle = coreColor;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.beginPath();
  ctx.arc(pos.x, cy, r * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFF9EB';
  ctx.beginPath();
  ctx.arc(pos.x, cy, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
}

function drawPulseOnRoad(ctx, seg, pulse) {
  const p = seg.p1.screen;
  const pos = lateralScreenPos(seg, p.x, p.y, p.w, pulse.x);
  const prog = 1 - Math.max(0, pulse.life / pulse.maxLife);
  const rx = Math.max(14, p.w * (0.28 + prog * (0.35 + pulse.tier * 0.16)));
  const ry = rx * 0.34;
  ctx.save();
  ctx.globalAlpha = Math.max(0.2, 1 - prog * 0.7);
  ctx.strokeStyle = pulse.tier === 3 ? '#FF5400' : '#00E5FF';
  ctx.lineWidth = Math.max(2, rx * 0.045);
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y - ry * 0.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = Math.max(1.5, rx * 0.025);
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y - ry * 0.5, rx * 0.74, ry * 0.74, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function tri(ctx, x1, y1, x2, y2, x3, y3) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
  ctx.fill();
}
