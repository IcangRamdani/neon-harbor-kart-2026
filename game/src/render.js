// Pseudo-3D renderer: neon harbor sky, projected road segments, scenery,
// item boxes, rockets, slicks and eight distinct karts, back to front.
import { W, H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST, clamp } from './config.js';
import { segments, itemBoxes, scenery, segmentAt, wrapZ, trackLength } from './track.js';
import { state, player } from './racers.js';

let skylineSeed = [];
for (let i = 0; i < 90; i++)
  skylineSeed.push({ x: (i * 173) % W, w: 26 + (i * 37) % 60, h: 40 + (i * 53) % 150, lit: i * 29 % 7 });

function drawSky(ctx, curveShift, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#050722'); g.addColorStop(0.55, '#1b1050');
  g.addColorStop(0.85, '#4a1160'); g.addColorStop(1, '#8e2455');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Stars and moon.
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  for (let i = 0; i < 110; i++) {
    const x = (i * 337 + curveShift * 0.2) % W, y = (i * 91) % 300;
    ctx.globalAlpha = 0.35 + ((i * 13) % 10) / 16;
    ctx.fillRect((x + W) % W, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  const mx = W * 0.82 + curveShift * 0.4, my = 92;
  const mg = ctx.createRadialGradient(mx, my, 8, mx, my, 90);
  mg.addColorStop(0, 'rgba(255,248,200,.95)'); mg.addColorStop(0.35, 'rgba(255,240,180,.35)');
  mg.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 90, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff8d6'; ctx.beginPath(); ctx.arc(mx, my, 34, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8dfae'; ctx.beginPath(); ctx.arc(mx - 12, my - 6, 7, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 14, my + 12, 5, 0, 7); ctx.fill();
  // Harbor skyline with lit windows, parallax against the curve.
  const horizon = H * 0.565;
  for (const b of skylineSeed) {
    const x = ((b.x + curveShift) % (W + 120) + W + 120) % (W + 120) - 60;
    ctx.fillStyle = '#0d1233';
    ctx.fillRect(x, horizon - b.h, b.w, b.h);
    ctx.fillStyle = b.lit % 3 ? 'rgba(255,213,79,.85)' : 'rgba(128,216,255,.9)';
    for (let wy = 0; wy < b.h - 14; wy += 16)
      for (let wx = 5; wx < b.w - 6; wx += 12)
        if ((wx * 7 + wy * 13 + b.lit) % 5 < 2)
          ctx.fillRect(x + wx, horizon - b.h + 8 + wy, 5, 7);
  }
  // Distant cranes silhouetted over the water.
  ctx.strokeStyle = '#0a0f2c'; ctx.lineWidth = 7;
  for (const cx of [120, 560, 1030]) {
    const x = cx + curveShift * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, horizon); ctx.lineTo(x, horizon - 150);
    ctx.lineTo(x + 130, horizon - 150); ctx.lineTo(x + 96, horizon - 104);
    ctx.moveTo(x + 118, horizon - 150); ctx.lineTo(x + 118, horizon - 92);
    ctx.stroke();
  }
  // Light rain streaks.
  ctx.strokeStyle = 'rgba(160,210,255,.28)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const x = (i * 211 + t * 620) % W, y = (i * 167 + t * 980) % H;
    ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
  }
  ctx.stroke();
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function drawSegment(ctx, s, p1, p2) {
  const alt = s.color;
  // Quay / water verge.
  ctx.fillStyle = alt ? '#0b1e3a' : '#0d2444';
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  // Wet neon reflections hugging the rumble strips.
  ctx.fillStyle = alt ? 'rgba(0,229,255,.16)' : 'rgba(255,46,136,.16)';
  polygon(ctx, p1.x - p1.w * 1.55, p1.y, p1.x - p1.w * 1.14, p1.y,
          p2.x - p2.w * 1.14, p2.y, p2.x - p2.w * 1.55, p2.y, ctx.fillStyle);
  polygon(ctx, p1.x + p1.w * 1.14, p1.y, p1.x + p1.w * 1.55, p1.y,
          p2.x + p2.w * 1.55, p2.y, p2.x + p2.w * 1.14, p2.y, ctx.fillStyle);
  // Rumble strips in neon.
  const r1 = p1.w * 1.14, r2 = p2.w * 1.14;
  polygon(ctx, p1.x - r1, p1.y, p1.x + r1, p1.y, p2.x + r2, p2.y, p2.x - r2, p2.y,
          alt ? '#00b8d4' : '#d81b72');
  // Asphalt.
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
          alt ? '#232838' : '#272e42');
  // Edge lines.
  const e1 = Math.max(1, p1.w * 0.022), e2 = Math.max(1, p2.w * 0.022);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x - p1.w + e1 * 2, p1.y,
          p2.x - p2.w + e2 * 2, p2.y, p2.x - p2.w, p2.y, '#e0f7fa');
  polygon(ctx, p1.x + p1.w - e1 * 2, p1.y, p1.x + p1.w, p1.y,
          p2.x + p2.w, p2.y, p2.x + p2.w - e2 * 2, p2.y, '#e0f7fa');
  // Lane dashes.
  if (alt) {
    for (const lane of [-0.34, 0.34]) {
      const l1 = Math.max(1, p1.w * 0.018), l2 = Math.max(1, p2.w * 0.018);
      polygon(ctx, p1.x + lane * p1.w - l1, p1.y, p1.x + lane * p1.w + l1, p1.y,
              p2.x + lane * p2.w + l2, p2.y, p2.x + lane * p2.w - l2, p2.y,
              'rgba(255,235,59,.85)');
    }
  }
  // Start / finish checkerboard.
  if (s.index === 0 || s.index === 1) {
    const cols = 10;
    for (let c = 0; c < cols; c++) {
      const fx1 = -1 + (c / cols) * 2, fx2 = -1 + ((c + 1) / cols) * 2;
      polygon(ctx, p1.x + fx1 * p1.w, p1.y, p1.x + fx2 * p1.w, p1.y,
              p2.x + fx2 * p2.w, p2.y, p2.x + fx1 * p2.w, p2.y,
              (c + s.index) % 2 ? '#111' : '#fafafa');
    }
  }
}

export function drawKart(ctx, x, y, w, r, t) {
  const h = w * 0.78;
  ctx.save();
  ctx.translate(x, y);
  if (r.spinT > 0) ctx.rotate(Math.sin(r.spinT * 14) * 0.55);
  else ctx.rotate((r.steerVis || 0) * 0.05 + (r.drift || 0) * 0.13);
  // Shadow and wet reflection.
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.52, h * 0.13, 0, 0, 7); ctx.fill();
  ctx.fillStyle = r.color + '55';
  ctx.beginPath(); ctx.ellipse(0, h * 0.06, w * 0.44, h * 0.09, 0, 0, 7); ctx.fill();
  // Boost flames.
  if (r.boostT > 0 || r.starT > 0) {
    const fl = h * (0.34 + Math.random() * 0.22);
    for (const sx of [-0.20, 0.20]) {
      const g = ctx.createLinearGradient(0, -h * 0.12, 0, -h * 0.12 + fl);
      g.addColorStop(0, '#fff9c4'); g.addColorStop(0.4, '#ff9100'); g.addColorStop(1, 'rgba(255,61,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(w * sx - w * 0.07, -h * 0.12);
      ctx.lineTo(w * sx + w * 0.07, -h * 0.12);
      ctx.lineTo(w * sx, -h * 0.12 + fl);
      ctx.closePath(); ctx.fill();
    }
  }
  // Rear wheels with spinning hubs.
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#10131c';
    roundRect(ctx, sx * w * 0.50 - w * 0.11, -h * 0.34, w * 0.22, h * 0.34, w * 0.05);
    ctx.fillStyle = '#37474f';
    ctx.beginPath(); ctx.arc(sx * w * 0.50, -h * 0.17, w * 0.055, 0, 7); ctx.fill();
    ctx.strokeStyle = '#eceff1'; ctx.lineWidth = Math.max(1, w * 0.014);
    const a = r.wheelSpin || 0;
    ctx.beginPath();
    ctx.moveTo(sx * w * 0.50 - Math.cos(a) * w * 0.05, -h * 0.17 - Math.sin(a) * w * 0.05);
    ctx.lineTo(sx * w * 0.50 + Math.cos(a) * w * 0.05, -h * 0.17 + Math.sin(a) * w * 0.05);
    ctx.stroke();
  }
  // Body shell.
  const body = ctx.createLinearGradient(0, -h * 0.62, 0, 0);
  body.addColorStop(0, r.color); body.addColorStop(1, shade(r.color, -55));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, -h * 0.06);
  ctx.quadraticCurveTo(-w * 0.48, -h * 0.44, -w * 0.30, -h * 0.50);
  ctx.lineTo(w * 0.30, -h * 0.50);
  ctx.quadraticCurveTo(w * 0.48, -h * 0.44, w * 0.46, -h * 0.06);
  ctx.closePath(); ctx.fill();
  // Racing stripe and number roundel.
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.fillRect(-w * 0.055, -h * 0.50, w * 0.11, h * 0.44);
  ctx.beginPath(); ctx.arc(0, -h * 0.28, w * 0.115, 0, 7); ctx.fill();
  ctx.fillStyle = '#10203a';
  ctx.font = '900 ' + Math.round(w * 0.15) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(r.i + 1), 0, -h * 0.275);
  // Spoiler on struts.
  ctx.fillStyle = '#141a2a';
  ctx.fillRect(-w * 0.34, -h * 0.58, w * 0.07, h * 0.16);
  ctx.fillRect(w * 0.27, -h * 0.58, w * 0.07, h * 0.16);
  ctx.fillStyle = shade(r.color, -25);
  roundRect(ctx, -w * 0.54, -h * 0.68, w * 1.08, h * 0.12, w * 0.04);
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.font = '800 ' + Math.max(7, Math.round(w * 0.075)) + 'px system-ui, sans-serif';
  if (w > 70) ctx.fillText(r.name, 0, -h * 0.605);
  // Driver: suit, arms, helmet with visor stripe.
  ctx.fillStyle = r.suit;
  ctx.beginPath(); ctx.ellipse(0, -h * 0.52, w * 0.20, h * 0.17, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = shade(r.color, -35); ctx.lineWidth = w * 0.115; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.15, -h * 0.52); ctx.lineTo(-w * 0.27, -h * 0.43);
  ctx.moveTo(w * 0.15, -h * 0.52); ctx.lineTo(w * 0.27, -h * 0.43);
  ctx.stroke();
  ctx.fillStyle = r.suit;
  ctx.beginPath(); ctx.arc(-w * 0.27, -h * 0.43, w * 0.045, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(w * 0.27, -h * 0.43, w * 0.045, 0, 7); ctx.fill();
  const helm = ctx.createRadialGradient(-w * 0.06, -h * 0.88, w * 0.03, 0, -h * 0.80, w * 0.24);
  helm.addColorStop(0, '#ffffff'); helm.addColorStop(0.35, r.color); helm.addColorStop(1, shade(r.color, -60));
  ctx.fillStyle = helm;
  ctx.beginPath(); ctx.arc(0, -h * 0.80, w * 0.205, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(10,16,34,.92)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.83, w * 0.16, h * 0.075, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(-w * 0.035, -h * 1.005, w * 0.07, h * 0.20);
  // Exhausts.
  ctx.fillStyle = '#90a4ae';
  for (const sx of [-0.20, 0.20]) {
    ctx.beginPath(); ctx.ellipse(w * sx, -h * 0.10, w * 0.055, h * 0.045, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.ellipse(w * sx, -h * 0.10, w * 0.032, h * 0.026, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#90a4ae';
  }
  ctx.restore();
  // Shield bubble / comet aura, unrotated.
  if (r.shieldT > 0 || r.starT > 0) {
    ctx.save();
    ctx.strokeStyle = r.starT > 0 ? 'rgba(255,255,141,.95)' : 'rgba(64,196,255,.9)';
    ctx.fillStyle = r.starT > 0 ? 'rgba(255,255,141,.16)' : 'rgba(64,196,255,.14)';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.beginPath(); ctx.ellipse(x, y - h * 0.45, w * 0.62, h * 0.62, 0, 0, 7);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // Name tag for rivals close enough to read.
  if (!r.isPlayer && w > 46 && w < 260) {
    ctx.save();
    ctx.font = '800 ' + Math.max(11, Math.round(w * 0.11)) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = r.place + ' ' + r.name;
    const tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(5,10,30,.72)';
    roundRect(ctx, x - tw / 2, y - h * 1.28, tw, Math.max(18, w * 0.17), 8);
    ctx.fillStyle = '#fff';
    ctx.fillText(label, x, y - h * 1.28 + Math.max(18, w * 0.17) * 0.72);
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath(); ctx.fill();
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function drawScenery(ctx, kind, x, y, s, seed) {
  ctx.save(); ctx.translate(x, y);
  if (kind === 'lamp') {
    ctx.strokeStyle = '#26324d'; ctx.lineWidth = Math.max(2, s * 0.05);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 2.6);
    ctx.lineTo(s * 0.7, -s * 2.6); ctx.stroke();
    const g = ctx.createRadialGradient(s * 0.7, -s * 2.55, 2, s * 0.7, -s * 2.55, s * 0.85);
    g.addColorStop(0, 'rgba(255,236,170,.95)'); g.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s * 0.7, -s * 2.55, s * 0.85, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff9c4'; ctx.beginPath(); ctx.arc(s * 0.7, -s * 2.55, s * 0.13, 0, 7); ctx.fill();
  } else if (kind === 'container') {
    const cols = ['#c62828', '#1565c0', '#2e7d32', '#ef6c00', '#6a1b9a'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = cols[(seed + i * 2) % cols.length];
      ctx.fillRect(-s * 1.5, -s * (0.62 + i * 0.62), s * 3, s * 0.6);
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      for (let rib = 0; rib < 8; rib++)
        ctx.fillRect(-s * 1.5 + rib * s * 0.38, -s * (0.62 + i * 0.62), s * 0.07, s * 0.6);
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.font = '800 ' + Math.round(s * 0.3) + 'px system-ui';
      if (s > 26 && s < 85) ctx.fillText('HARBOR-' + ((seed + i) % 90 + 10), -s * 1.3, -s * (0.25 + i * 0.62));
    }
  } else if (kind === 'crane') {
    ctx.strokeStyle = '#ffb300'; ctx.lineWidth = Math.max(3, s * 0.11);
    ctx.beginPath();
    ctx.moveTo(-s * 0.9, 0); ctx.lineTo(-s * 0.4, -s * 3.4);
    ctx.moveTo(s * 0.9, 0); ctx.lineTo(s * 0.4, -s * 3.4);
    ctx.moveTo(-s * 1.7, -s * 3.4); ctx.lineTo(s * 2.1, -s * 3.4);
    ctx.moveTo(s * 1.6, -s * 3.4); ctx.lineTo(s * 1.6, -s * 2.4);
    ctx.stroke();
    ctx.fillStyle = '#00838f'; ctx.fillRect(s * 1.05, -s * 2.4, s * 1.1, s * 0.55);
    ctx.fillStyle = '#ff1744'; ctx.beginPath(); ctx.arc(-s * 1.7, -s * 3.5, s * 0.12, 0, 7); ctx.fill();
  } else if (kind === 'boat') {
    ctx.fillStyle = '#123a5e';
    ctx.beginPath();
    ctx.moveTo(-s * 1.9, 0); ctx.lineTo(s * 1.9, 0); ctx.lineTo(s * 1.3, -s * 0.55);
    ctx.lineTo(-s * 1.3, -s * 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eceff1'; ctx.fillRect(-s * 0.5, -s * 1.25, s * 1.1, s * 0.7);
    ctx.fillStyle = '#00e5ff';
    for (let i = 0; i < 4; i++) ctx.fillRect(-s * 0.38 + i * s * 0.27, -s * 1.08, s * 0.16, s * 0.2);
    ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = Math.max(2, s * 0.05);
    ctx.beginPath(); ctx.moveTo(s * 0.85, -s * 0.5); ctx.lineTo(s * 0.85, -s * 2.2); ctx.stroke();
    ctx.fillStyle = '#ff2e88';
    ctx.beginPath(); ctx.moveTo(s * 0.85, -s * 2.2); ctx.lineTo(s * 1.45, -s * 2.0);
    ctx.lineTo(s * 0.85, -s * 1.82); ctx.closePath(); ctx.fill();
  } else if (kind === 'sign') {
    ctx.fillStyle = '#1a2340'; ctx.fillRect(-s * 0.07, -s * 1.7, s * 0.14, s * 1.7);
    ctx.fillStyle = '#0d2b45'; roundRect(ctx, -s * 1.25, -s * 2.55, s * 2.5, s * 0.95, s * 0.12);
    ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = Math.max(2, s * 0.05);
    ctx.strokeRect(-s * 1.18, -s * 2.48, s * 2.36, s * 0.81);
    ctx.fillStyle = '#a7ffeb'; ctx.textAlign = 'center';
    ctx.font = '900 ' + Math.round(s * 0.42) + 'px system-ui';
    if (s > 22) ctx.fillText(seed % 2 ? 'NEON HARBOR' : 'KART GP →', 0, -s * 1.95);
  } else { // palm
    ctx.strokeStyle = '#4e342e'; ctx.lineWidth = Math.max(3, s * 0.12);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(s * 0.3, -s * 1.4, s * 0.55, -s * 2.3); ctx.stroke();
    ctx.strokeStyle = '#00c853'; ctx.lineWidth = Math.max(2, s * 0.09);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.05 + i * 0.15);
      ctx.beginPath(); ctx.moveTo(s * 0.55, -s * 2.3);
      ctx.quadraticCurveTo(s * 0.55 + Math.cos(a) * s * 0.9, -s * 2.3 - Math.sin(a) * s * 0.75,
                           s * 0.55 + Math.cos(a) * s * 1.45, -s * 2.3 - Math.sin(a) * s * 0.4 + s * 0.35);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawItemBox(ctx, x, y, s, t, spin) {
  const bob = Math.sin(t * 3.2 + spin) * s * 0.16;
  ctx.save(); ctx.translate(x, y - s * 0.85 + bob);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 1.15);
  g.addColorStop(0, 'rgba(0,229,255,.55)'); g.addColorStop(1, 'rgba(0,229,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s * 1.15, 0, 7); ctx.fill();
  ctx.rotate(Math.sin(t * 2.4 + spin) * 0.28);
  const cols = ['#00e5ff', '#ff2e88', '#ffee58', '#69f0ae'];
  ctx.fillStyle = 'rgba(10,30,60,.88)';
  roundRect(ctx, -s * 0.5, -s * 0.5, s, s, s * 0.16);
  ctx.lineWidth = Math.max(2, s * 0.09);
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = cols[(i + spin) % 4];
    ctx.beginPath();
    const a1 = i * Math.PI / 2 + t * 1.6, a2 = a1 + Math.PI / 2;
    ctx.arc(0, 0, s * 0.5, a1, a2); ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 ' + Math.round(s * 0.72) + 'px system-ui';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, s * 0.03);
  ctx.restore();
}

export function render(ctx, t) {
  const p = player();
  const camProgress = p.progress - 1500;
  const baseSeg = segmentAt(camProgress);
  const basePct = (wrapZ(camProgress) % SEG_LEN) / SEG_LEN;
  const playerSeg = segmentAt(p.progress);
  const camY = CAM_H + playerSeg.y1 + (playerSeg.y2 - playerSeg.y1) * ((wrapZ(p.progress) % SEG_LEN) / SEG_LEN);
  drawSky(ctx, -playerSeg.curve * 26 - p.x * 40, t);
  ctx.fillStyle = '#0c1f3d';
  ctx.fillRect(0, H * 0.54, W, H * 0.46);

  const projected = new Map();
  let xAcc = 0, dxAcc = -(baseSeg.curve * basePct);
  let maxY = H;
  const rows = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    const rel1 = n * SEG_LEN - basePct * SEG_LEN;
    const rel2 = rel1 + SEG_LEN;
    const loop = seg.index < baseSeg.index ? trackLength : 0;
    const proj = (rel, y, xOff) => {
      const z = Math.max(60, rel + 1500);
      const scale = CAM_DEPTH / z;
      return {
        x: W / 2 + scale * (xOff - p.x * ROAD_W) * (W / 2),
        y: H * 0.54 - scale * (y - camY) * (H / 2),
        w: scale * ROAD_W * (W / 2), scale,
      };
    };
    const p1 = proj(rel1, seg.y1, xAcc);
    xAcc += dxAcc; dxAcc += seg.curve;
    const p2 = proj(rel2, seg.y2, xAcc);
    seg._screen = p2; seg._loop = loop;
    projected.set(seg.index, { p: p2, rel: rel2 });
    rows.push({ seg, p1, p2 });
  }
  for (const { seg, p1, p2 } of rows) {
    if (p1.y <= p2.y || p2.y >= maxY) continue;
    drawSegment(ctx, seg, p1, p2);
    maxY = p2.y;
  }

  // Collect sprites and paint far to near.
  const sprites = [];
  const addSprite = (progress, x, draw, minRel = 250) => {
    const rel = progress - camProgress;
    if (rel < minRel || rel > DRAW_DIST * SEG_LEN) return;
    const seg = segmentAt(progress);
    const rec = projected.get(seg.index);
    if (!rec) return;
    const scale = CAM_DEPTH / Math.max(60, rel);
    const sx = rec.p.x + scale * x * ROAD_W * (W / 2);
    const sy = rec.p.y;
    sprites.push({ rel, draw: () => draw(sx, sy, scale) });
  };
  for (const sc of scenery)
    addSprite(Math.floor(camProgress / trackLength) * trackLength + sc.seg * SEG_LEN +
              (sc.seg * SEG_LEN < wrapZ(camProgress) ? trackLength : 0), sc.x,
              (sx, sy, scale) => drawScenery(ctx, sc.kind, sx, sy, scale * 720 * (W / 2), sc.seed), 1150);
  for (const b of itemBoxes) {
    if (b.taken) continue;
    const bp = Math.floor(camProgress / trackLength) * trackLength + b.seg * SEG_LEN +
               (b.seg * SEG_LEN < wrapZ(camProgress) ? trackLength : 0);
    addSprite(bp, b.x, (sx, sy, scale) => drawItemBox(ctx, sx, sy, scale * 430 * (W / 2), t, b.spin));
  }
  for (const s of state.slicks)
    addSprite(Math.floor(camProgress / trackLength) * trackLength + s.z +
              (s.z < wrapZ(camProgress) ? trackLength : 0), s.x, (sx, sy, scale) => {
      const w = scale * 900 * (W / 2);
      ctx.fillStyle = 'rgba(20,16,8,.88)';
      ctx.beginPath(); ctx.ellipse(sx, sy, w * 0.5, w * 0.16, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,238,88,.75)';
      ctx.beginPath(); ctx.ellipse(sx - w * 0.14, sy - w * 0.04, w * 0.16, w * 0.045, -0.3, 0, 7); ctx.fill();
    });
  for (const rk of state.rockets)
    addSprite(rk.progress, rk.x, (sx, sy, scale) => {
      const s = scale * 460 * (W / 2);
      ctx.save(); ctx.translate(sx, sy - s * 0.7);
      ctx.fillStyle = '#eceff1';
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.34, s * 0.62, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff1744';
      ctx.beginPath(); ctx.moveTo(-s * 0.34, -s * 0.25); ctx.lineTo(0, -s * 0.95);
      ctx.lineTo(s * 0.34, -s * 0.25); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff9100';
      ctx.beginPath(); ctx.moveTo(-s * 0.22, s * 0.55); ctx.lineTo(0, s * (1.25 + Math.random() * 0.4));
      ctx.lineTo(s * 0.22, s * 0.55); ctx.closePath(); ctx.fill();
      ctx.restore();
    });
  for (const pt of state.particles)
    addSprite(Math.floor(camProgress / trackLength) * trackLength + pt.z +
              (pt.z < wrapZ(camProgress) ? trackLength : 0), pt.x, (sx, sy, scale) => {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = clamp(pt.life * 1.6, 0, 1);
      ctx.beginPath(); ctx.arc(sx, sy - scale * 420 * (W / 2), Math.max(1.5, pt.size * scale * 900), 0, 7);
      ctx.fill(); ctx.globalAlpha = 1;
    });
  for (const r of state.racers) {
    if (r.isPlayer) continue;
    addSprite(r.progress, r.x, (sx, sy, scale) =>
      drawKart(ctx, sx, sy, scale * 920 * (W / 2), r, t));
  }
  sprites.sort((a, b) => b.rel - a.rel);
  for (const s of sprites) s.draw();

  // Player kart, big at the bottom centre, leaning with the steering.
  const bounce = Math.abs(p.speed) > 10 ? Math.sin(t * 31) * 2.2 * (p.speed / (SEG_LEN * 62)) : 0;
  drawKart(ctx, W / 2 + (p.steerVis || 0) * 26, H - 26 + bounce, 330, p, t);
  // Speed lines at boost pace.
  if (p.boostT > 0 || p.starT > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      const y = (i * 137 + t * 1400) % H;
      const x = W / 2 + side * (330 + (i * 53) % 260);
      ctx.moveTo(x, y); ctx.lineTo(x + side * 46, y + 90);
    }
    ctx.stroke();
  }
}
