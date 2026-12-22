// HUD and screens: position, lap, timer, live standings, minimap with all
// 8 karts, speedometer, item slot, drift charge, menu and finish podium.
import { W, H, LAPS, MAX_SPEED, ITEMS, DIFFICULTIES, clamp, fmtTime, ordinal } from './config.js';
import { minimap, segments } from './track.js';
import { state, player, rankRacers } from './racers.js';

function panel(ctx, x, y, w, h, fill = 'rgba(6,12,34,.78)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,229,255,.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

export function drawStandings(ctx, x, y, compact = true) {
  const sorted = rankRacers();
  const rowH = compact ? 27 : 40;
  panel(ctx, x, y, compact ? 196 : 430, rowH * 8 + 44);
  text(ctx, 'STANDINGS', x + 14, y + 28, compact ? 16 : 20, '#80d8ff');
  sorted.forEach((r, i) => {
    const ry = y + 40 + i * rowH;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(0,229,255,.22)';
      ctx.beginPath(); ctx.roundRect(x + 6, ry + 2, (compact ? 184 : 418), rowH - 3, 7); ctx.fill();
    }
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(x + 24, ry + rowH / 2 + 1, compact ? 8 : 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#0a1430';
    ctx.font = '900 ' + (compact ? 11 : 14) + 'px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(String(r.i + 1), x + 24, ry + rowH / 2 + (compact ? 5 : 6));
    text(ctx, (i + 1) + '  ' + r.name, x + 42, ry + rowH - (compact ? 7 : 11),
         compact ? 17 : 24, r.isPlayer ? '#a7ffeb' : '#fff');
    if (!compact)
      text(ctx, r.finished ? fmtTime(r.finishTime) : 'LAP ' + Math.min(r.lap, LAPS),
           x + 414, ry + rowH - 11, 20, '#ffe082', 'right');
    else if (r.item)
      text(ctx, ITEMS[r.item].icon, x + 178, ry + rowH - 7, 16, ITEMS[r.item].color, 'right');
  });
}

export function drawMinimap(ctx, x, y, size) {
  panel(ctx, x, y, size, size + 30);
  text(ctx, 'HARBOR CIRCUIT', x + size / 2, y + 24, 15, '#80d8ff', 'center');
  const ox = x + 14, oy = y + 36, s = size - 28;
  ctx.strokeStyle = 'rgba(255,255,255,.28)';
  ctx.lineWidth = 9; ctx.lineJoin = 'round';
  ctx.beginPath();
  minimap.forEach((p, i) => {
    const px = ox + p.x * s, py = oy + p.y * s;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#e3f2fd'; ctx.lineWidth = 3;
  ctx.stroke();
  // Start line tick.
  const start = minimap[0];
  ctx.fillStyle = '#ffee58';
  ctx.fillRect(ox + start.x * s - 7, oy + start.y * s - 3, 14, 6);
  for (const r of state.racers) {
    const idx = ((Math.floor(r.progress / 200) % segments.length) + segments.length) % segments.length;
    const p = minimap[idx];
    ctx.fillStyle = r.color;
    ctx.strokeStyle = r.isPlayer ? '#fff' : 'rgba(0,0,0,.6)';
    ctx.lineWidth = r.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(ox + p.x * s, oy + p.y * s, r.isPlayer ? 8 : 6, 0, 7);
    ctx.fill(); ctx.stroke();
  }
}

export function drawHUD(ctx) {
  const p = player();
  // Top centre: position, lap, race clock.
  panel(ctx, W / 2 - 252, 14, 504, 74);
  text(ctx, ordinal(p.place), W / 2 - 228, 68, 52, '#ffee58');
  text(ctx, '/ 8', W / 2 - 128, 68, 24, '#b0bec5');
  text(ctx, 'LAP ' + Math.min(p.lap, LAPS) + '/' + LAPS, W / 2 - 52, 52, 30, '#fff');
  text(ctx, fmtTime(state.time), W / 2 - 52, 80, 22, '#80d8ff');
  text(ctx, 'BEST ' + fmtTime(state.bestLap), W / 2 + 118, 52, 19, '#a7ffeb');
  text(ctx, 'LAST ' + fmtTime(state.lastLap), W / 2 + 118, 80, 19, '#ffccbc');
  drawStandings(ctx, 16, 14);
  drawMinimap(ctx, W - 232, 14, 216);
  // Item slot, bottom left.
  panel(ctx, 18, H - 148, 132, 132);
  text(ctx, 'ITEM', 84, H - 122, 16, '#80d8ff', 'center');
  if (p.item) {
    const it = ITEMS[p.item];
    ctx.fillStyle = it.color;
    ctx.font = '900 58px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(it.icon, 84, H - 62);
    text(ctx, it.label, 84, H - 30, 19, '#fff', 'center');
  } else {
    text(ctx, '—', 84, H - 66, 44, '#546e7a', 'center');
    text(ctx, 'hit a ? box', 84, H - 30, 15, '#90a4ae', 'center');
  }
  // Speedometer, bottom right.
  const kmh = Math.round(p.speed / MAX_SPEED * 168);
  panel(ctx, W - 196, H - 148, 178, 132);
  text(ctx, String(kmh), W - 107, H - 62, 62, p.boostT > 0 ? '#ff9100' : '#fff', 'center');
  text(ctx, 'km/h', W - 107, H - 32, 18, '#80d8ff', 'center');
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.beginPath(); ctx.roundRect(W - 178, H - 138, 142, 12, 6); ctx.fill();
  ctx.fillStyle = p.boostT > 0 ? '#ff9100' : '#00e5ff';
  ctx.beginPath();
  ctx.roundRect(W - 178, H - 138, 142 * clamp(p.speed / (MAX_SPEED * 1.32), 0, 1), 12, 6);
  ctx.fill();
  // Drift charge + slipstream tell.
  if (p.driftCharge > 0.05) {
    panel(ctx, W / 2 - 150, H - 196, 300, 40);
    text(ctx, p.driftCharge > 1.1 ? 'SUPER TURBO READY!' : 'DRIFT CHARGING…',
         W / 2, H - 184, 16, p.driftCharge > 1.1 ? '#ff9100' : '#80d8ff', 'center');
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 132, H - 176, 264, 10, 5); ctx.fill();
    ctx.fillStyle = p.driftCharge > 1.1 ? '#ff9100' : '#40c4ff';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 132, H - 176, 264 * clamp(p.driftCharge / 1.6, 0, 1), 10, 5);
    ctx.fill();
  } else if (p.slipT > 0) {
    text(ctx, 'SLIPSTREAM!', W / 2, H - 168, 26, '#b3e5fc', 'center', 900);
  }
  if (state.messageT > 0)
    text(ctx, state.message, W / 2, 140, 30, '#ffee58', 'center', 900);
  if (state.bannerT > 0) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,229,255,.9)'; ctx.shadowBlur = 26;
    text(ctx, state.banner, W / 2, H * 0.34, 84, '#fff', 'center', 900);
    ctx.restore();
  }
  text(ctx, 'WASD/arrows drive · SHIFT drift · SPACE item · P pause · R restart',
       W / 2, H - 8, 15, 'rgba(200,225,255,.75)', 'center', 600);
}

export function drawCountdown(ctx, n) {
  ctx.fillStyle = 'rgba(4,8,28,.28)';
  ctx.fillRect(0, 0, W, H);
  // Start lights.
  panel(ctx, W / 2 - 130, 120, 260, 84);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = n > 0 && i < 4 - n ? '#ff1744' : (n === 0 ? '#00e676' : '#37474f');
    ctx.beginPath(); ctx.arc(W / 2 - 76 + i * 76, 162, 27, 0, 7); ctx.fill();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(255,46,136,.9)'; ctx.shadowBlur = 30;
  text(ctx, n > 0 ? String(n) : 'GO!', W / 2, H * 0.46, 150, '#fff', 'center', 900);
  ctx.restore();
  text(ctx, '8 racers · 3 laps · items on — finish first!', W / 2, H * 0.46 + 56, 26, '#a7ffeb', 'center');
}

export function drawMenu(ctx, t) {
  ctx.fillStyle = 'rgba(4,8,28,.42)';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.shadowColor = 'rgba(0,229,255,.95)'; ctx.shadowBlur = 34;
  text(ctx, 'NEON HARBOR KART', W / 2, 168, 88, '#fff', 'center', 900);
  ctx.restore();
  text(ctx, '8 racers · 12 item rows · 3 laps · one wet harbor night',
       W / 2, 214, 27, '#ffee58', 'center');
  panel(ctx, W / 2 - 330, 252, 660, 252);
  const lines = [
    ['Drive', 'WASD / arrows  (hold mouse to steer)'],
    ['Drift', 'SHIFT + steer, release for mini-turbo'],
    ['Item', 'SPACE / click — rockets, slicks, aegis, comet'],
    ['Comeback', 'item boxes favour whoever is behind'],
    ['Shortcut', 'the quay verge is slow — unless you boost'],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, W / 2 - 292, 302 + i * 42, 23, '#80d8ff');
    text(ctx, v, W / 2 - 128, 302 + i * 42, 23, '#fff');
  });
  DIFFICULTIES.forEach((d, i) => {
    const x = W / 2 - 330 + i * 228;
    panel(ctx, x, 536, 204, 74,
          state.difficulty === i ? 'rgba(0,105,146,.92)' : 'rgba(6,12,34,.78)');
    text(ctx, (i + 1) + '  ' + d.name, x + 102, 584, 25,
         state.difficulty === i ? '#ffee58' : '#cfd8dc', 'center');
  });
  const pulse = 0.72 + Math.sin(t * 4) * 0.28;
  ctx.globalAlpha = pulse;
  text(ctx, 'Press ENTER or click to race', W / 2, 690, 34, '#a7ffeb', 'center', 900);
  ctx.globalAlpha = 1;
}

export function drawFinish(ctx, t) {
  const p = player();
  ctx.fillStyle = 'rgba(4,8,28,.45)';
  ctx.fillRect(0, 0, W, H);
  // Confetti rain in kart colours.
  const cols = state.racers.map(r => r.color);
  for (let i = 0; i < 130; i++) {
    ctx.fillStyle = cols[i % cols.length];
    const x = (i * 173 + t * (40 + i % 5 * 22)) % W;
    const y = (i * 211 + t * (150 + i % 7 * 36)) % H;
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3 + i);
    ctx.fillRect(-6, -3, 12, 6); ctx.restore();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(255,238,88,.95)'; ctx.shadowBlur = 32;
  text(ctx, p.place === 1 ? '🏆 YOU WIN THE HARBOR GP!' : 'FINISH — ' + ordinal(p.place),
       W / 2, 118, 64, '#fff', 'center', 900);
  ctx.restore();
  text(ctx, 'Race ' + fmtTime(p.finishTime || state.time) +
            ' · best lap ' + fmtTime(state.bestLap) + ' · ' + LAPS + ' laps',
       W / 2, 162, 26, '#a7ffeb', 'center');
  drawStandings(ctx, W / 2 - 215, 196, false);
  text(ctx, 'Press R or ENTER to race again', W / 2, 730, 30, '#ffee58', 'center', 900);
}
