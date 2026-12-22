// Neon Harbor Kart — game loop, phases (menu/countdown/race/finish),
// difficulty select, pause, and staged screenshot scenes (?shot=cover etc).
import { DIFFICULTIES, LAPS, MAX_SPEED } from './config.js';
import { buildTrack, trackLength, wrapZ } from './track.js';
import { initInput, consumePress, clearPresses } from './input.js';
import { state, resetRace, updateRace, player, rankRacers, banner } from './racers.js';
import { render } from './render.js';
import { drawHUD, drawCountdown, drawMenu, drawFinish } from './hud.js';
import { initSound, engine, sfx, toggleMute } from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
buildTrack();
resetRace();

let paused = false;
let lastCount = 4;
let finishShownAt = 0;
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

initInput(canvas, () => initSound());

function startRace() {
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.6;
  lastCount = 4;
  paused = false;
  clearPresses();
}

// Stage a dense, honest mid-race moment for screenshots: the same state the
// race reaches naturally — pack ahead, rocket out, boost lit, lap 2.
function stageShot(kind) {
  resetRace();
  const p = player();
  if (kind === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.4;
    return;
  }
  state.phase = 'race';
  const base = trackLength * 1.35 + 1300;      // lap 2, item row just ahead
  const gaps = [0, 4600, 3800, 3000, 2250, 1500, 750, -1600];
  const lanes = [0.1, -0.45, 0.5, -0.15, 0.62, -0.62, 0.28, -0.3];
  state.racers.forEach((r, i) => {
    r.progress = base + gaps[i];
    r.z = wrapZ(r.progress);
    r.x = lanes[i];
    r.speed = MAX_SPEED * (0.86 + (i % 3) * 0.05);
    r.lap = 2;
    r.steerVis = i % 2 ? 0.5 : -0.4;
    r.drift = i % 3 === 0 ? 1 : 0;
  });
  p.progress = base; p.z = wrapZ(base); p.x = 0.1;
  p.speed = MAX_SPEED * 1.08; p.boostT = 1.2; p.item = 'rocket';
  p.driftCharge = 1.25;
  state.racers[2].shieldT = 6;
  state.racers[4].item = 'banana';
  state.racers[1].item = 'boost';
  state.rockets.push({ z: wrapZ(base + 1750), x: -0.12, owner: 0, life: 5, progress: base + 1750 });
  state.slicks.push({ z: wrapZ(base + 5200), x: -0.45, life: 20, owner: 3 });
  state.time = 74.6; state.lapStart = 38.2; state.lastLap = 36.4; state.bestLap = 35.9;
  if (kind === 'items') {
    p.item = 'star'; p.boostT = 0; p.driftCharge = 0;
    state.racers[3].shieldT = 6;
    banner('FINAL LAP!', 9);
    state.racers.forEach(r => { r.lap = LAPS; });
  }
  if (kind === 'finish') {
    state.phase = 'finish';
    finishShownAt = performance.now() / 1000;
    state.racers.forEach((r, i) => {
      r.finished = true;
      r.finishTime = 108.4 + i * 2.7;
      r.progress = trackLength * LAPS + (8 - i) * 1700;
      r.lap = LAPS; r.item = null; r.boostT = 0; r.driftCharge = 0;
    });
    p.finishTime = 108.4; p.progress = trackLength * LAPS + 13600;
    p.speed = MAX_SPEED * 0.55;
    state.time = 108.4; state.bestLap = 34.8; state.lastLap = 35.6;
  }
  rankRacers();
  if (kind === 'cover' || kind === 'items') state.message = '';
}
if (shot) stageShot(shot);

let last = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  const t = now;

  if (!shot) {
    if (consumePress('KeyM')) toggleMute();
    if (state.phase === 'menu') {
      for (let i = 0; i < 3; i++)
        if (consumePress('Digit' + (i + 1))) state.difficulty = i;
      if (consumePress('Enter') || consumePress('Space') || consumePress('MouseClick'))
        startRace();
    } else if (state.phase === 'countdown') {
      state.countdown -= dt;
      const n = Math.ceil(state.countdown - 0.6);
      if (n !== lastCount && n >= 0) {
        lastCount = n;
        if (n > 0) sfx.count(); else sfx.go();
      }
      if (state.countdown <= 0) {
        state.phase = 'race';
        banner('GO!', 1.1);
      }
    } else if (state.phase === 'race') {
      if (consumePress('KeyP') || consumePress('Escape')) paused = !paused;
      if (consumePress('KeyR')) startRace();
      if (!paused) {
        const beforeLap = player().lap;
        updateRace(dt, DIFFICULTIES[state.difficulty].ai);
        if (player().lap > beforeLap) sfx.lap();
        if (player().finished) {
          state.phase = 'finish';
          finishShownAt = t;
          sfx.win();
        }
      }
    } else if (state.phase === 'finish') {
      updateRace(dt * 0.4, DIFFICULTIES[state.difficulty].ai);
      if (consumePress('KeyR') || consumePress('Enter')) startRace();
    }
  } else if (state.phase === 'race') {
    // Screenshots: hold the staged moment, only particles/flames animate.
    state.bannerT = Math.max(state.bannerT, 0);
  }

  const p = player();
  engine(state.phase === 'race' ? p.speed / MAX_SPEED : 0, p.boostT > 0);
  render(ctx, t);
  if (state.phase === 'menu') drawMenu(ctx, t);
  else if (state.phase === 'finish') drawFinish(ctx, t - finishShownAt + 2);
  else {
    drawHUD(ctx);
    if (state.phase === 'countdown')
      drawCountdown(ctx, Math.max(0, Math.ceil(state.countdown - 0.6)));
    if (paused) {
      ctx.fillStyle = 'rgba(4,8,28,.55)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.font = '900 72px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED — P to resume', canvas.width / 2, canvas.height / 2);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
