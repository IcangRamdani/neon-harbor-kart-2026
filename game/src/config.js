// Neon Harbor Kart — shared constants, racer roster and item table.
export const W = 1280;
export const H = 800;
export const SEG_LEN = 200;          // world units per track segment
export const ROAD_W = 2100;          // half-width of the road in world units
export const CAM_H = 1150;           // camera height above the road
export const CAM_DEPTH = 0.84;       // camera focal depth
export const DRAW_DIST = 110;        // segments drawn ahead
export const LAPS = 3;
export const MAX_SPEED = SEG_LEN * 62;   // world units per second at full tilt
export const PLAYER_Z = CAM_H * CAM_DEPTH;

export const RACERS = [
  { name: 'YOU',   color: '#00e5ff', suit: '#10203a', skill: 1.00 },
  { name: 'VEX',   color: '#ff2e88', suit: '#ffffff', skill: 0.985 },
  { name: 'ORCA',  color: '#2979ff', suit: '#b3e5fc', skill: 0.972 },
  { name: 'MANGO', color: '#ff9100', suit: '#3e2723', skill: 0.965 },
  { name: 'JUNIPER', color: '#00c853', suit: '#f1f8e9', skill: 0.958 },
  { name: 'PLUM',  color: '#aa00ff', suit: '#f3e5f5', skill: 0.950 },
  { name: 'EMBER', color: '#ff3d00', suit: '#fff3e0', skill: 0.943 },
  { name: 'PICO',  color: '#ffd600', suit: '#263238', skill: 0.936 },
];

export const ITEMS = {
  boost:  { label: 'TURBO',  icon: '»', color: '#ff9100' },
  rocket: { label: 'ROCKET', icon: '▲', color: '#ff1744' },
  banana: { label: 'SLICK',  icon: '◐', color: '#ffee58' },
  shield: { label: 'AEGIS',  icon: '⬢', color: '#40c4ff' },
  star:   { label: 'COMET',  icon: '★', color: '#ffff8d' },
};

export const DIFFICULTIES = [
  { name: 'CRUISE', ai: 0.94 },
  { name: 'REGATTA', ai: 1.00 },
  { name: 'TEMPEST', ai: 1.045 },
];

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function overlap(x1, w1, x2, w2) {
  return Math.abs(x1 - x2) < (w1 + w2) / 2;
}
export function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}
export function ordinal(n) {
  return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
}
