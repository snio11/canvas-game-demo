export type Phase = 'intro' | 'playing' | 'won' | 'lost';

export interface MoveInput {
  x: number;
  y: number;
}

export interface Treasure {
  id: number;
  x: number;
  y: number;
  value: number;
  name: string;
  kind: 'shard' | 'relic' | 'core';
  collected: boolean;
}

export interface OilDrop {
  id: number;
  x: number;
  y: number;
  amount: number;
  collected: boolean;
}

export interface Shade {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
}

export interface RunResult {
  score: number;
  carried: number;
  carriedValue: number;
  oilLeft: number;
  shadeHits: number;
  reason: 'extracted' | 'oil';
}

export interface GameState {
  phase: Phase;
  seed: number;
  time: number;
  oil: number;
  maxOil: number;
  player: { x: number; y: number; vx: number; vy: number };
  facing: number;
  treasures: Treasure[];
  oilDrops: OilDrop[];
  shades: Shade[];
  carried: number;
  carriedValue: number;
  oilFound: number;
  shadeHits: number;
  extract: number;
  inGate: boolean;
  invuln: number;
  flash: number;
  shake: number;
  message: string;
  messageTtl: number;
  result: RunResult | null;
}

export const WORLD = { width: 360, height: 640 };
export const PLAYER_SPEED = 118;
export const MAX_OIL = 100;
export const BASE_OIL_DRAIN = 1.55;
export const EXTRA_OIL_DRAIN_PER_TREASURE = 0.28;
export const EXTRACT_SECONDS = 1.6;
export const GATE = { x: 180, y: 580, radius: 32 };
export const PLAY_BOUNDS = { left: 20, right: 340, top: 74, bottom: 610 };

const TREASURE_SITES: Omit<Treasure, 'id' | 'collected'>[] = [
  { x: 82, y: 158, value: 12, name: '碎星', kind: 'shard' },
  { x: 270, y: 146, value: 14, name: '旧铜铃', kind: 'relic' },
  { x: 134, y: 242, value: 18, name: '雾晶', kind: 'shard' },
  { x: 302, y: 298, value: 22, name: '琥珀芯', kind: 'relic' },
  { x: 60, y: 344, value: 24, name: '月砂', kind: 'shard' },
  { x: 192, y: 396, value: 30, name: '长明核', kind: 'core' },
  { x: 94, y: 480, value: 26, name: '鎏金羽', kind: 'relic' },
  { x: 284, y: 500, value: 38, name: '烛龙心', kind: 'core' },
];

const OIL_SITES: Omit<OilDrop, 'id' | 'collected'>[] = [
  { x: 52, y: 216, amount: 24 },
  { x: 316, y: 218, amount: 24 },
  { x: 236, y: 322, amount: 24 },
  { x: 132, y: 538, amount: 24 },
];

const SHADE_SITES = [
  { x: 38, y: 90 },
  { x: 322, y: 92 },
  { x: 180, y: 110 },
  { x: 38, y: 590 },
  { x: 322, y: 590 },
];

function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

function createMessage(state: GameState, text: string, ttl = 2.2): void {
  state.message = text;
  state.messageTtl = ttl;
}

export function createGame(seed = 20261219): GameState {
  const random = mulberry32(seed);
  const treasureSites = shuffle(TREASURE_SITES, random);
  const oilSites = shuffle(OIL_SITES, random);

  return {
    phase: 'intro',
    seed,
    time: 0,
    oil: MAX_OIL,
    maxOil: MAX_OIL,
    player: { x: GATE.x, y: GATE.y - 6, vx: 0, vy: 0 },
    facing: -Math.PI / 2,
    treasures: treasureSites.map((site, index) => ({ ...site, id: index + 1, collected: false })),
    oilDrops: oilSites.map((site, index) => ({ ...site, id: index + 1, collected: false })),
    shades: SHADE_SITES.slice(0, 3).map((site, index) => ({
      ...site,
      id: index + 1,
      vx: 0,
      vy: 0,
      active: false,
    })),
    carried: 0,
    carriedValue: 0,
    oilFound: 0,
    shadeHits: 0,
    extract: 0,
    inGate: true,
    invuln: 0,
    flash: 0,
    shake: 0,
    message: '',
    messageTtl: 0,
    result: null,
  };
}

export function startGame(state: GameState): void {
  state.phase = 'playing';
  state.time = 0;
  createMessage(state, '提灯已亮：拾一珍，便回头。', 3);
}

export function restartGame(seed = Date.now()): GameState {
  const next = createGame(seed);
  startGame(next);
  return next;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function distance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function finishLost(state: GameState): void {
  state.phase = 'lost';
  state.oil = 0;
  state.extract = 0;
  state.result = {
    score: 0,
    carried: state.carried,
    carriedValue: state.carriedValue,
    oilLeft: 0,
    shadeHits: state.shadeHits,
    reason: 'oil',
  };
}

function finishWon(state: GameState): void {
  state.phase = 'won';
  state.extract = 1;
  state.result = {
    score: state.carriedValue + Math.floor(state.oil),
    carried: state.carried,
    carriedValue: state.carriedValue,
    oilLeft: state.oil,
    shadeHits: state.shadeHits,
    reason: 'extracted',
  };
}

function activateShades(state: GameState): void {
  const ordered = SHADE_SITES
    .map((site, index) => ({ site, index, distance: distance(site.x, site.y, state.player.x, state.player.y) }))
    .sort((left, right) => right.distance - left.distance || left.index - right.index)
    .slice(0, state.shades.length)
    .sort((left, right) => left.index - right.index);

  state.shades.forEach((shade, index) => {
    shade.x = ordered[index].site.x;
    shade.y = ordered[index].site.y;
    shade.vx = 0;
    shade.vy = 0;
    shade.active = true;
  });
}

function moveShades(state: GameState, dt: number): void {
  const speed = Math.min(94, 56 + state.carried * 4.5);

  for (const shade of state.shades) {
    if (!shade.active) continue;
    const dx = state.player.x - shade.x;
    const dy = state.player.y - shade.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const desiredVx = (dx / dist) * speed;
    const desiredVy = (dy / dist) * speed;
    shade.vx += (desiredVx - shade.vx) * Math.min(1, dt * 3.2);
    shade.vy += (desiredVy - shade.vy) * Math.min(1, dt * 3.2);
    shade.x = clamp(shade.x + shade.vx * dt, 12, WORLD.width - 12);
    shade.y = clamp(shade.y + shade.vy * dt, 42, WORLD.height - 12);
  }

  for (let left = 0; left < state.shades.length; left += 1) {
    for (let right = left + 1; right < state.shades.length; right += 1) {
      const first = state.shades[left];
      const second = state.shades[right];
      if (!first.active || !second.active) continue;
      const dx = second.x - first.x;
      const dy = second.y - first.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      if (dist < 20) {
        const push = (20 - dist) * 0.5;
        first.x -= (dx / dist) * push;
        first.y -= (dy / dist) * push;
        second.x += (dx / dist) * push;
        second.y += (dy / dist) * push;
      }
    }
  }
}

function resolveShadeHits(state: GameState): void {
  if (state.invuln > 0 || state.carried === 0) return;

  for (const shade of state.shades) {
    if (!shade.active) continue;
    const dx = state.player.x - shade.x;
    const dy = state.player.y - shade.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 18) continue;

    const nx = dist > 0.01 ? dx / dist : 0;
    const ny = dist > 0.01 ? dy / dist : 1;
    const damage = 15 + state.carried * 2;
    state.oil = Math.max(0, state.oil - damage);
    state.shadeHits += 1;
    state.invuln = 1.2;
    state.flash = 1;
    state.shake = 8;
    state.player.x = clamp(state.player.x + nx * 26, PLAY_BOUNDS.left, PLAY_BOUNDS.right);
    state.player.y = clamp(state.player.y + ny * 26, PLAY_BOUNDS.top, PLAY_BOUNDS.bottom);
    shade.x = clamp(shade.x - nx * 34, 12, WORLD.width - 12);
    shade.y = clamp(shade.y - ny * 34, 42, WORLD.height - 12);
    createMessage(state, `贪影啃噬灯焰 -${damage}`, 1.8);

    if (state.oil <= 0) finishLost(state);
    break;
  }
}

export function updateGame(state: GameState, deltaSeconds: number, input: MoveInput): void {
  const dt = clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, 0.05);
  state.time += dt;
  state.messageTtl = Math.max(0, state.messageTtl - dt);
  state.invuln = Math.max(0, state.invuln - dt);
  state.flash = Math.max(0, state.flash - dt * 3.2);
  state.shake = Math.max(0, state.shake - dt * 26);

  if (state.phase !== 'playing') return;

  let inputX = Number.isFinite(input.x) ? input.x : 0;
  let inputY = Number.isFinite(input.y) ? input.y : 0;
  const inputLength = Math.hypot(inputX, inputY);
  if (inputLength > 1) {
    inputX /= inputLength;
    inputY /= inputLength;
  }
  if (inputLength > 0.08) state.facing = Math.atan2(inputY, inputX);

  state.player.vx = inputX * PLAYER_SPEED;
  state.player.vy = inputY * PLAYER_SPEED;
  state.player.x = clamp(state.player.x + state.player.vx * dt, PLAY_BOUNDS.left, PLAY_BOUNDS.right);
  state.player.y = clamp(state.player.y + state.player.vy * dt, PLAY_BOUNDS.top, PLAY_BOUNDS.bottom);

  const oilDrain = BASE_OIL_DRAIN + state.carried * EXTRA_OIL_DRAIN_PER_TREASURE;
  state.oil = Math.max(0, state.oil - oilDrain * dt);
  if (state.oil <= 0) {
    finishLost(state);
    return;
  }

  for (const treasure of state.treasures) {
    if (treasure.collected) continue;
    if (distance(state.player.x, state.player.y, treasure.x, treasure.y) > 18) continue;
    treasure.collected = true;
    state.carried += 1;
    state.carriedValue += treasure.value;
    if (state.carried === 1) {
      activateShades(state);
      createMessage(state, `拾得「${treasure.name}」+${treasure.value} · 贪影苏醒`, 2.8);
    } else {
      createMessage(state, `拾得「${treasure.name}」+${treasure.value}`, 2.2);
    }
  }

  for (const drop of state.oilDrops) {
    if (drop.collected || state.oil >= state.maxOil) continue;
    if (distance(state.player.x, state.player.y, drop.x, drop.y) > 19) continue;
    drop.collected = true;
    const gained = Math.min(drop.amount, state.maxOil - state.oil);
    state.oil += gained;
    state.oilFound += gained;
    createMessage(state, `萤露入灯 +${Math.round(gained)} 灯油`, 2);
  }

  if (state.carried > 0) moveShades(state, dt);
  resolveShadeHits(state);
  if (state.phase !== 'playing') return;

  state.inGate = distance(state.player.x, state.player.y, GATE.x, GATE.y) <= GATE.radius;
  if (state.inGate && state.carried > 0) {
    state.extract = Math.min(1, state.extract + dt / EXTRACT_SECONDS);
    if (state.extract >= 1) finishWon(state);
  } else {
    state.extract = Math.max(0, state.extract - dt * 1.35);
  }
}
