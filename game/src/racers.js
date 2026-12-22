// Racers, items and race physics: 8 karts, drift mini-turbo, slipstream,
// rockets that spin you exactly once, slicks, shields and comeback items.
import { RACERS, ITEMS, MAX_SPEED, LAPS, clamp, overlap } from './config.js';
import { segments, itemBoxes, segmentAt, wrapZ, deltaZ, trackLength } from './track.js';
import { steerInput, throttleInput, driftHeld, consumePress } from './input.js';

export const state = {
  phase: 'menu',           // menu | countdown | race | finish
  countdown: 0, time: 0, difficulty: 1,
  racers: [], rockets: [], slicks: [], particles: [], banner: '', bannerT: 0,
  lapStart: 0, lastLap: 0, bestLap: Infinity, message: '', messageT: 0,
};

export function makeRacer(i) {
  const row = Math.floor(i / 2), col = i % 2;
  return {
    i, name: RACERS[i].name, color: RACERS[i].color, suit: RACERS[i].suit,
    skill: RACERS[i].skill, isPlayer: i === 0,
    x: col === 0 ? -0.42 : 0.42,           // lateral, road half-width = 1
    z: 0, progress: -(row * 900 + col * 250), // grid behind the line
    speed: 0, steerVis: 0, drift: 0, driftCharge: 0, boostT: 0,
    spinT: 0, shieldT: 0, starT: 0, item: null, itemT: 0,
    lap: 1, finished: false, finishTime: 0, place: i + 1,
    aiTargetX: 0, aiThink: Math.random() * 2, aiItemT: 4 + Math.random() * 6,
    slipT: 0, wheelSpin: 0,
  };
}

export function resetRace() {
  state.racers = RACERS.map((_, i) => makeRacer(i));
  // Player starts 8th on the grid: the comeback is the game.
  const order = [1, 2, 3, 4, 5, 6, 7, 0];
  order.forEach((racerIdx, gridPos) => {
    const r = state.racers[racerIdx];
    const row = Math.floor(gridPos / 2), col = gridPos % 2;
    r.x = col === 0 ? -0.42 : 0.42;
    r.progress = 600 - row * 1250 - col * 300;
    r.z = wrapZ(r.progress);
  });
  state.rockets = []; state.slicks = []; state.particles = [];
  state.time = 0; state.lapStart = 0; state.lastLap = 0; state.bestLap = Infinity;
  state.banner = ''; state.message = '';
  for (const b of itemBoxes) { b.taken = false; b.respawn = 0; }
  rankRacers();
}

export function player() { return state.racers[0]; }

export function rankRacers() {
  const sorted = [...state.racers].sort((a, b) =>
    (b.finished - a.finished) || (a.finishTime && b.finishTime
      ? a.finishTime - b.finishTime : b.progress - a.progress));
  sorted.forEach((r, idx) => { r.place = idx + 1; });
  return sorted;
}

function say(text, secs = 2.2) { state.message = text; state.messageT = secs; }
export function banner(text, secs = 2.4) { state.banner = text; state.bannerT = secs; }

function giveItem(r) {
  // Comeback weighting: the further back you are, the stronger the pull.
  const pool = r.place <= 2 ? ['banana', 'shield', 'boost', 'banana']
    : r.place <= 5 ? ['boost', 'rocket', 'banana', 'shield']
    : ['rocket', 'star', 'boost', 'rocket', 'shield'];
  r.item = pool[Math.floor(Math.random() * pool.length)];
  if (r.isPlayer) say(ITEMS[r.item].label + ' — SPACE to use!');
}

export function useItem(r) {
  if (!r.item || r.spinT > 0) return;
  const item = r.item; r.item = null;
  if (item === 'boost') { r.boostT = Math.max(r.boostT, 1.6); burst(r, '#ff9100', 18); }
  if (item === 'shield') { r.shieldT = 8; }
  if (item === 'star') { r.starT = 5; r.boostT = Math.max(r.boostT, 2.2); burst(r, '#ffff8d', 26); }
  if (item === 'banana') {
    state.slicks.push({ z: wrapZ(r.progress - 500), x: r.x, life: 25, owner: r.i });
    if (r.isPlayer) say('Slick dropped behind you');
  }
  if (item === 'rocket') {
    state.rockets.push({ z: wrapZ(r.progress + 600), x: r.x, owner: r.i, life: 6,
                         progress: r.progress + 600 });
    if (r.isPlayer) say('Rocket away!');
  }
}

function burst(r, color, n) {
  for (let k = 0; k < n; k++)
    state.particles.push({ z: wrapZ(r.progress), x: r.x, vx: (Math.random() - 0.5) * 1.6,
      vz: -Math.random() * 900, life: 0.5 + Math.random() * 0.5, color, size: 3 + Math.random() * 5 });
}

export function hitRacer(r, cause) {
  if (r.shieldT > 0 || r.starT > 0) {
    r.shieldT = 0;
    if (r.isPlayer) say('Aegis blocked the ' + cause + '!');
    burst(r, '#40c4ff', 16);
    return;
  }
  if (r.spinT > 0) return;               // spun exactly once per hit
  r.spinT = 1.15;
  r.speed *= 0.25;
  burst(r, '#ffffff', 20);
  if (r.isPlayer) say('Spun by ' + cause + '!');
}

function updatePlayer(r, dt) {
  const seg = segmentAt(r.progress);
  const speedPct = r.speed / MAX_SPEED;
  const steer = steerInput();
  r.steerVis = steer;
  const dx = dt * 2.1 * Math.min(1, speedPct + 0.25);
  // Drift: hold Shift while steering at speed to charge a mini-turbo.
  if (driftHeld() && steer !== 0 && speedPct > 0.45 && r.spinT <= 0) {
    r.drift = steer;
    r.driftCharge = Math.min(1.6, r.driftCharge + dt);
    if (Math.random() < 0.7) burst(r, r.driftCharge > 0.9 ? '#ff9100' : '#80d8ff', 2);
  } else {
    if (r.drift !== 0 && r.driftCharge > 0.55) {
      r.boostT = Math.max(r.boostT, r.driftCharge > 1.1 ? 1.5 : 0.8);
      say(r.driftCharge > 1.1 ? 'SUPER mini-turbo!' : 'Mini-turbo!');
      burst(r, '#ff9100', 16);
    }
    r.drift = 0; r.driftCharge = 0;
  }
  r.x += steer * dx * (r.drift ? 1.35 : 1);
  r.x -= seg.curve * speedPct * dt * 0.55;          // centrifugal push
  const throttle = throttleInput();
  const offroad = Math.abs(r.x) > 1.05;
  let top = MAX_SPEED * (r.boostT > 0 || r.starT > 0 ? 1.32 : 1);
  if (offroad && r.boostT <= 0) top = MAX_SPEED * 0.42;
  if (r.spinT > 0) top = MAX_SPEED * 0.12;
  if (throttle > 0) r.speed += MAX_SPEED * 0.55 * dt * (1 - r.speed / (top * 1.15));
  else if (throttle < 0) r.speed -= MAX_SPEED * 1.1 * dt;
  else r.speed -= MAX_SPEED * 0.16 * dt;
  if (r.boostT > 0) r.speed += MAX_SPEED * 0.9 * dt;
  r.speed = clamp(r.speed, 0, top);
  r.x = clamp(r.x, -2.4, 2.4);
  if (consumePress('Space') || consumePress('MouseClick')) useItem(r);
  // Slipstream: tuck in behind a rival to charge a slingshot.
  r.slipT = 0;
  for (const o of state.racers) {
    if (o === r) continue;
    const d = o.progress - r.progress;
    if (d > 500 && d < 2600 && Math.abs(o.x - r.x) < 0.35 && speedPct > 0.6) {
      r.slipT = 1;
      r.speed = Math.min(MAX_SPEED * 1.18, r.speed + MAX_SPEED * 0.22 * dt);
      if (Math.random() < 0.4) burst(r, '#b3e5fc', 1);
    }
  }
}

function updateAI(r, dt, aiScale) {
  const seg = segmentAt(r.progress);
  r.aiThink -= dt;
  if (r.aiThink <= 0) {
    r.aiThink = 0.8 + Math.random() * 1.6;
    // Racing line: apex toward the inside of the coming curve, with jitter.
    const ahead = segments[(seg.index + 14) % segments.length];
    r.aiTargetX = clamp(-ahead.curve * 0.16 + (Math.random() - 0.5) * 0.7, -0.8, 0.8);
    // Sometimes dive for an item box row.
    if (!r.item && Math.random() < 0.45) {
      const box = itemBoxes.find(b => !b.taken &&
        deltaZ(r.progress, b.seg * 200) > 0 && deltaZ(r.progress, b.seg * 200) < 9000);
      if (box) r.aiTargetX = box.x;
    }
  }
  const steer = clamp((r.aiTargetX - r.x) * 2.2, -1, 1);
  r.steerVis = steer;
  r.drift = Math.abs(seg.curve) > 3.4 && r.speed > MAX_SPEED * 0.7 ? Math.sign(seg.curve) : 0;
  r.x += steer * dt * 1.5;
  r.x -= seg.curve * (r.speed / MAX_SPEED) * dt * 0.4;
  r.x = clamp(r.x, -1.15, 1.15);
  // Rubber-banding keeps the pack honest but beatable.
  const gap = player().progress - r.progress;
  const rubber = clamp(1 + gap / 900000, 0.96, 1.05);
  let top = MAX_SPEED * r.skill * aiScale * rubber;
  top *= 1 - Math.min(0.30, Math.abs(seg.curve) * 0.045);
  if (r.boostT > 0 || r.starT > 0) top *= 1.3;
  if (r.spinT > 0) top = MAX_SPEED * 0.12;
  r.speed += clamp(top - r.speed, -MAX_SPEED * dt, MAX_SPEED * 0.5 * dt);
  r.aiItemT -= dt;
  if (r.item && r.aiItemT <= 0) { useItem(r); r.aiItemT = 5 + Math.random() * 7; }
}

export function updateRace(dt, aiScale) {
  state.time += dt;
  if (state.messageT > 0) state.messageT -= dt;
  if (state.bannerT > 0) state.bannerT -= dt;
  for (const r of state.racers) {
    if (r.finished) { r.speed = Math.max(0, r.speed - MAX_SPEED * 0.3 * dt); }
    else if (r.isPlayer) updatePlayer(r, dt);
    else updateAI(r, dt, aiScale);
    r.boostT = Math.max(0, r.boostT - dt);
    r.spinT = Math.max(0, r.spinT - dt);
    r.shieldT = Math.max(0, r.shieldT - dt);
    r.starT = Math.max(0, r.starT - dt);
    r.wheelSpin += r.speed * dt * 0.02;
    const prevLap = Math.floor(r.progress / trackLength);
    r.progress += r.speed * dt;
    r.z = wrapZ(r.progress);
    const lap = Math.floor(r.progress / trackLength);
    if (lap > prevLap && r.progress > 0) {
      r.lap = lap + 1;
      if (r.isPlayer && lap >= 1 && lap < LAPS) {
        state.lastLap = state.time - state.lapStart;
        state.bestLap = Math.min(state.bestLap, state.lastLap);
        state.lapStart = state.time;
        banner(lap === LAPS - 1 ? 'FINAL LAP!' : 'LAP ' + (lap + 1));
      }
      if (lap >= LAPS && !r.finished) {
        r.finished = true; r.finishTime = state.time;
        if (r.isPlayer) {
          state.lastLap = state.time - state.lapStart;
          state.bestLap = Math.min(state.bestLap, state.lastLap);
        }
      }
    }
    // Item boxes.
    if (!r.item && !r.finished) {
      for (const b of itemBoxes) {
        if (b.taken) continue;
        const d = deltaZ(r.progress, b.seg * 200 + 100);
        if (Math.abs(d) < 320 && overlap(r.x, 0.55, b.x, 0.5)) {
          b.taken = true; b.respawn = 9;
          giveItem(r);
          break;
        }
      }
    }
    // Slicks.
    for (const s of state.slicks) {
      if (s.owner === r.i && state.time < 1) continue;
      if (Math.abs(deltaZ(r.progress, s.z)) < 300 && overlap(r.x, 0.5, s.x, 0.45)
          && r.speed > MAX_SPEED * 0.25) {
        s.life = 0; hitRacer(r, 'a slick');
      }
    }
  }
  for (const b of itemBoxes)
    if (b.taken) { b.respawn -= dt; if (b.respawn <= 0) b.taken = false; }
  // Rockets home along the track toward the next kart ahead.
  for (const rk of state.rockets) {
    rk.life -= dt;
    rk.progress += MAX_SPEED * 1.55 * dt;
    rk.z = wrapZ(rk.progress);
    let target = null, best = 1e9;
    for (const r of state.racers) {
      if (r.i === rk.owner || r.finished) continue;
      const d = r.progress - rk.progress;
      if (d > -200 && d < best) { best = d; target = r; }
    }
    if (target) rk.x += clamp(target.x - rk.x, -dt * 2.4, dt * 2.4);
    if (target && Math.abs(target.progress - rk.progress) < 420
        && overlap(rk.x, 0.4, target.x, 0.6)) {
      hitRacer(target, 'a rocket');
      rk.life = 0;
      burst(target, '#ff9100', 22);
    }
    if (Math.random() < 0.8)
      state.particles.push({ z: rk.z, x: rk.x, vx: 0, vz: -600, life: 0.4,
                             color: '#ffcc80', size: 5 });
  }
  state.rockets = state.rockets.filter(rk => rk.life > 0);
  state.slicks = state.slicks.filter(s => (s.life -= dt) > 0);
  // Kart-to-kart bumps: gentle push, star karts plough through.
  for (let a = 0; a < state.racers.length; a++)
    for (let b = a + 1; b < state.racers.length; b++) {
      const A = state.racers[a], B = state.racers[b];
      if (Math.abs(A.progress - B.progress) < 420 && overlap(A.x, 0.62, B.x, 0.62)) {
        const push = (A.x < B.x ? -1 : 1) * dt * 1.4;
        A.x += push; B.x -= push;
        if (A.starT > 0) hitRacer(B, 'a comet');
        if (B.starT > 0) hitRacer(A, 'a comet');
        const slower = A.speed < B.speed ? A : B;
        slower.speed *= 0.985;
      }
    }
  for (const p of state.particles) { p.life -= dt; p.x += p.vx * dt; p.z = wrapZ(p.z + p.vz * dt); }
  state.particles = state.particles.filter(p => p.life > 0);
  rankRacers();
}
