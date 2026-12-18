import {
  EXTRA_OIL_DRAIN_PER_TREASURE,
  GATE,
  type GameState,
  WORLD,
} from './core';

export const UI = {
  introButton: { x: 84, y: 486, w: 192, h: 54 },
  resultButton: { x: 84, y: 498, w: 192, h: 54 },
  resetButton: { x: 290, y: 18, w: 52, h: 26 },
};

export interface ViewTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export function fitView(width: number, height: number): ViewTransform {
  const scale = Math.min(width / WORLD.width, height / WORLD.height);
  return {
    scale,
    offsetX: (width - WORLD.width * scale) / 2,
    offsetY: (height - WORLD.height * scale) / 2,
  };
}

function pointInRect(px: number, py: number, rect: { x: number; y: number; w: number; h: number }): boolean {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export function hitButton(state: GameState, x: number, y: number): 'primary' | 'reset' | null {
  if (state.phase === 'intro' && pointInRect(x, y, UI.introButton)) return 'primary';
  if ((state.phase === 'won' || state.phase === 'lost') && pointInRect(x, y, UI.resultButton)) return 'primary';
  if (state.phase === 'playing' && pointInRect(x, y, UI.resetButton)) return 'reset';
  return null;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'center',
  weight = 700,
): void {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function drawBackdrop(ctx: CanvasRenderingContext2D, state: GameState): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  gradient.addColorStop(0, '#0a1224');
  gradient.addColorStop(0.55, '#0a1526');
  gradient.addColorStop(1, '#07101d');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#4b6a91';
  ctx.lineWidth = 1;
  for (let x = 24; x < WORLD.width; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD.height);
    ctx.stroke();
  }
  for (let y = 24; y < WORLD.height; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD.width, y);
    ctx.stroke();
  }
  ctx.restore();

  const patches: [number, number, number, number, string][] = [
    [44, 122, 70, 38, '#163257'],
    [286, 190, 84, 46, '#16304f'],
    [92, 300, 76, 42, '#14304b'],
    [262, 388, 72, 44, '#153052'],
    [58, 520, 66, 34, '#122b46'],
  ];
  for (const [x, y, rx, ry, color] of patches) {
    const patch = ctx.createRadialGradient(x, y, 2, x, y, rx);
    patch.addColorStop(0, color);
    patch.addColorStop(1, 'rgba(10,20,38,0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.fillStyle = patch;
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = 'rgba(126, 164, 214, 0.14)';
  ctx.lineWidth = 2;
  roundedRect(ctx, 9, 9, WORLD.width - 18, WORLD.height - 18, 22);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(126, 164, 214, 0.06)';
  roundedRect(ctx, 14, 14, WORLD.width - 28, WORLD.height - 28, 18);
  ctx.stroke();
  ctx.restore();

  for (let index = 0; index < 26; index += 1) {
    const baseX = (index * 97 + 31) % WORLD.width;
    const drift = Math.sin(state.time * (0.35 + (index % 5) * 0.08) + index * 1.7) * 12;
    const rise = (state.time * (5 + (index % 4) * 2) + index * 43) % (WORLD.height + 30);
    const y = WORLD.height + 15 - rise;
    const alpha = 0.12 + (index % 4) * 0.05;
    ctx.fillStyle = index % 3 === 0 ? `rgba(255, 201, 112, ${alpha})` : `rgba(125, 211, 252, ${alpha * 0.8})`;
    ctx.beginPath();
    ctx.arc(baseX + drift, y, 1 + (index % 3) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGate(ctx: CanvasRenderingContext2D, state: GameState): void {
  const pulse = 0.5 + Math.sin(state.time * 2.4) * 0.5;
  const active = state.carried > 0;

  ctx.save();
  const halo = ctx.createRadialGradient(GATE.x, GATE.y, 4, GATE.x, GATE.y, 62);
  halo.addColorStop(0, active ? 'rgba(84, 230, 190, 0.3)' : 'rgba(120, 160, 210, 0.14)');
  halo.addColorStop(1, 'rgba(84, 230, 190, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(GATE.x, GATE.y, 62, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = active ? `rgba(95, 236, 198, ${0.45 + pulse * 0.35})` : 'rgba(148, 178, 220, 0.28)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.lineDashOffset = -state.time * 14;
  ctx.beginPath();
  ctx.arc(GATE.x, GATE.y, GATE.radius + 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = active ? '#5eead4' : '#64748b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(GATE.x, GATE.y, GATE.radius - 4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = active ? 'rgba(153, 246, 228, 0.9)' : 'rgba(148, 163, 184, 0.6)';
  ctx.lineWidth = 2;
  for (let index = 0; index < 6; index += 1) {
    const angle = state.time * 0.7 + (index * Math.PI) / 3;
    const inner = GATE.radius - 13;
    const outer = GATE.radius - 4;
    ctx.beginPath();
    ctx.moveTo(GATE.x + Math.cos(angle) * inner, GATE.y + Math.sin(angle) * inner);
    ctx.lineTo(GATE.x + Math.cos(angle) * outer, GATE.y + Math.sin(angle) * outer);
    ctx.stroke();
  }

  if (state.carried > 0) {
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(GATE.x, GATE.y, GATE.radius + 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.extract);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  const label = state.carried > 0 ? (state.extract > 0 ? '守住灯门' : '归灯门 · 站定撤离') : '归灯门';
  text(ctx, label, GATE.x, GATE.y + GATE.radius + 12, 11, active ? '#99f6e4' : '#8ea0bd', 'center', 700);
  ctx.restore();
}

function drawTreasures(ctx: CanvasRenderingContext2D, state: GameState): void {
  const palette = {
    shard: { core: '#7dd3fc', glow: 'rgba(56, 189, 248, 0.35)' },
    relic: { core: '#fbbf24', glow: 'rgba(251, 191, 36, 0.34)' },
    core: { core: '#f0abfc', glow: 'rgba(232, 121, 249, 0.36)' },
  };

  for (const treasure of state.treasures) {
    if (treasure.collected) continue;
    const color = palette[treasure.kind];
    const bob = Math.sin(state.time * 2.2 + treasure.id * 1.3) * 2.5;
    const y = treasure.y + bob;
    const pulse = 0.85 + Math.sin(state.time * 3 + treasure.id) * 0.15;

    ctx.save();
    const glow = ctx.createRadialGradient(treasure.x, y, 1, treasure.x, y, 24);
    glow.addColorStop(0, color.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(treasure.x, y, 24 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(treasure.x, y);
    ctx.fillStyle = color.core;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.2;
    if (treasure.kind === 'shard') {
      ctx.rotate(Math.PI / 4);
      const size = 6.5 * pulse;
      ctx.fillRect(-size, -size, size * 2, size * 2);
      ctx.strokeRect(-size, -size, size * 2, size * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(-size * 0.45, -size * 0.45, size * 0.7, size * 0.7);
    } else if (treasure.kind === 'relic') {
      ctx.beginPath();
      ctx.arc(0, 0, 7.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#78350f';
      ctx.fill();
    } else {
      ctx.beginPath();
      for (let point = 0; point < 8; point += 1) {
        const angle = (point * Math.PI) / 4 - Math.PI / 2;
        const radius = point % 2 === 0 ? 9.5 * pulse : 4.2;
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        if (point === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
    ctx.restore();

    text(ctx, `${treasure.value}`, treasure.x, y + 19, 10, 'rgba(226, 232, 240, 0.78)', 'center', 700);
  }
}

function drawOilDrops(ctx: CanvasRenderingContext2D, state: GameState): void {
  for (const drop of state.oilDrops) {
    if (drop.collected) continue;
    const bob = Math.sin(state.time * 2.6 + drop.id * 1.9) * 2;
    const y = drop.y + bob;
    ctx.save();
    const glow = ctx.createRadialGradient(drop.x, y, 1, drop.x, y, 20);
    glow.addColorStop(0, 'rgba(163, 230, 53, 0.35)');
    glow.addColorStop(1, 'rgba(163, 230, 53, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(drop.x, y, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(drop.x, y);
    ctx.fillStyle = '#bef264';
    ctx.strokeStyle = '#ecfccb';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.bezierCurveTo(7, -2, 7.5, 4, 4.8, 7);
    ctx.bezierCurveTo(1.8, 10, -2.4, 10, -5, 6.8);
    ctx.bezierCurveTo(-7.4, 3.5, -6.5, -2, 0, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(-2.2, 2, 1.6, 2.6, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawShades(ctx: CanvasRenderingContext2D, state: GameState): void {
  for (const shade of state.shades) {
    if (!shade.active) continue;
    const wobble = Math.sin(state.time * 5 + shade.id) * 1.6;

    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#0b0618';
    for (let trail = 3; trail >= 1; trail -= 1) {
      ctx.beginPath();
      ctx.arc(shade.x - shade.vx * 0.045 * trail, shade.y - shade.vy * 0.045 * trail + trail * 0.8, 12 - trail * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    const aura = ctx.createRadialGradient(shade.x, shade.y, 2, shade.x, shade.y, 24);
    aura.addColorStop(0, 'rgba(168, 85, 247, 0.4)');
    aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(shade.x, shade.y, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(shade.x, shade.y + wobble);
    const body = ctx.createLinearGradient(0, -14, 0, 14);
    body.addColorStop(0, '#6d28d9');
    body.addColorStop(1, '#1e1038');
    ctx.fillStyle = body;
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.bezierCurveTo(13, -12, 15, 2, 9, 10);
    ctx.bezierCurveTo(5, 15, -5, 15, -9, 10);
    ctx.bezierCurveTo(-15, 2, -13, -12, 0, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const eyeShift = Math.max(-2.5, Math.min(2.5, shade.vx * 0.025));
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(-4.5 + eyeShift, -2.5, 2.1, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(4.5 + eyeShift, -2.5, 2.1, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e1065';
    ctx.beginPath();
    ctx.arc(-4.2 + eyeShift, -2, 1, 0, Math.PI * 2);
    ctx.arc(4.8 + eyeShift, -2, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, state: GameState): void {
  const { x, y } = state.player;
  const flicker = 0.92 + Math.sin(state.time * 9) * 0.05 + Math.sin(state.time * 23) * 0.03;
  const oilRatio = state.oil / state.maxOil;
  const radius = 86 * (0.62 + oilRatio * 0.38) * flicker;

  ctx.save();
  const glow = ctx.createRadialGradient(x, y, 4, x, y, radius);
  glow.addColorStop(0, `rgba(255, 214, 128, ${0.28 + oilRatio * 0.1})`);
  glow.addColorStop(0.5, 'rgba(251, 191, 36, 0.1)');
  glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(253, 230, 138, ${0.16 + oilRatio * 0.12})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  if (state.invuln > 0) {
    ctx.strokeStyle = `rgba(248, 113, 113, ${0.35 + Math.sin(state.time * 30) * 0.25})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 19, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1d4ed8';
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.bezierCurveTo(9, -10, 10, 2, 8, 10);
  ctx.lineTo(0, 14);
  ctx.lineTo(-8, 10);
  ctx.bezierCurveTo(-10, 2, -9, -10, 0, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#dbeafe';
  ctx.beginPath();
  ctx.arc(0, -6, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-1.8, -6.2, 0.9, 0, Math.PI * 2);
  ctx.arc(1.8, -6.2, 0.9, 0, Math.PI * 2);
  ctx.fill();

  const lampX = Math.cos(state.facing) * 12;
  const lampY = Math.sin(state.facing) * 12 - 2;
  const lampGlow = ctx.createRadialGradient(lampX, lampY, 1, lampX, lampY, 15);
  lampGlow.addColorStop(0, 'rgba(255, 247, 200, 0.95)');
  lampGlow.addColorStop(0.35, 'rgba(253, 186, 58, 0.65)');
  lampGlow.addColorStop(1, 'rgba(253, 186, 58, 0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(lampX, lampY, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7cc';
  ctx.beginPath();
  ctx.arc(lampX, lampY, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawVignette(ctx: CanvasRenderingContext2D, state: GameState): void {
  const { x, y } = state.player;
  const oilRatio = state.oil / state.maxOil;
  const inner = 42 + oilRatio * 32;
  const outer = 190 - oilRatio * 26;
  const darkness = ctx.createRadialGradient(x, y, inner, x, y, outer);
  darkness.addColorStop(0, 'rgba(4, 8, 18, 0)');
  darkness.addColorStop(0.55, `rgba(4, 8, 18, ${0.22 + (1 - oilRatio) * 0.12})`);
  darkness.addColorStop(1, `rgba(3, 6, 14, ${0.58 + (1 - oilRatio) * 0.16})`);
  ctx.fillStyle = darkness;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  if (oilRatio < 0.28) {
    const pulse = 0.5 + Math.sin(state.time * 6) * 0.5;
    const alarm = ctx.createRadialGradient(
      WORLD.width / 2,
      WORLD.height / 2,
      130,
      WORLD.width / 2,
      WORLD.height / 2,
      360,
    );
    alarm.addColorStop(0, 'rgba(220, 38, 38, 0)');
    alarm.addColorStop(1, `rgba(220, 38, 38, ${0.12 + pulse * 0.16})`);
    ctx.fillStyle = alarm;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }
}

function drawHud(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.save();
  roundedRect(ctx, 14, 14, 264, 48, 14);
  ctx.fillStyle = 'rgba(7, 13, 26, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(147, 178, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const oilRatio = Math.max(0, state.oil / state.maxOil);
  const oilColor = oilRatio < 0.25 ? '#f87171' : oilRatio < 0.5 ? '#fbbf24' : '#fde047';

  ctx.save();
  ctx.translate(34, 31);
  ctx.fillStyle = oilColor;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.bezierCurveTo(8, 0, 7, 8, 0, 8);
  ctx.bezierCurveTo(-7, 8, -8, 0, 0, -9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(-1.5, 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  text(ctx, '灯油', 50, 31, 10, '#9fb0ca', 'left', 700);
  text(ctx, `${Math.ceil(state.oil)}`, 92, 31, 13, '#f8fafc', 'left', 800);

  roundedRect(ctx, 52, 41, 124, 7, 4);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.fill();
  if (oilRatio > 0.01) {
    roundedRect(ctx, 52, 41, Math.max(4, 124 * oilRatio), 7, 4);
    ctx.fillStyle = oilColor;
    ctx.fill();
  }

  const drainRate = 1.55 + state.carried * EXTRA_OIL_DRAIN_PER_TREASURE;
  text(ctx, `每息 -${drainRate.toFixed(1)}`, 52, 54, 8.5, '#7487a6', 'left', 600);

  text(ctx, '携珍', 194, 27, 10, '#9fb0ca', 'left', 700);
  text(ctx, `${state.carried} 件 · ${state.carriedValue} 光`, 194, 43, 12.5, '#fde68a', 'left', 800);

  roundedRect(ctx, UI.resetButton.x, UI.resetButton.y, UI.resetButton.w, UI.resetButton.h, 9);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.stroke();
  text(ctx, '重开', UI.resetButton.x + UI.resetButton.w / 2, UI.resetButton.y + UI.resetButton.h / 2 + 0.5, 10.5, '#cbd5e1', 'center', 700);

  if (state.messageTtl > 0 && state.message) {
    const alpha = Math.min(1, state.messageTtl * 1.5);
    ctx.globalAlpha = alpha;
    ctx.font = '700 12.5px system-ui, sans-serif';
    const width = Math.min(304, ctx.measureText(state.message).width + 30);
    roundedRect(ctx, (WORLD.width - width) / 2, 70, width, 30, 15);
    ctx.fillStyle = 'rgba(8, 15, 30, 0.84)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.28)';
    ctx.stroke();
    text(ctx, state.message, WORLD.width / 2, 85.5, 12.5, '#fef3c7', 'center', 700);
  }
  ctx.restore();
}

function drawButton(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  label: string,
  accent: string,
  endColor: string,
  state: GameState,
): void {
  const pulse = 0.5 + Math.sin(state.time * 3.4) * 0.5;
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 16 + pulse * 8;
  roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 16);
  const fill = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  fill.addColorStop(0, accent);
  fill.addColorStop(1, endColor);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 17, '#1c1204', 'center', 900);
  ctx.restore();
}

function drawIntro(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 18, 0.7)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  const halo = ctx.createRadialGradient(180, 164, 4, 180, 164, 120);
  halo.addColorStop(0, 'rgba(253, 186, 58, 0.28)');
  halo.addColorStop(1, 'rgba(253, 186, 58, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(180, 164, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(180, 162);
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#fff7cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -38);
  ctx.bezierCurveTo(30, -8, 28, 28, 0, 36);
  ctx.bezierCurveTo(-28, 28, -30, -8, 0, -38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff7cc';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.bezierCurveTo(12, 0, 10, 17, 0, 22);
  ctx.bezierCurveTo(-10, 17, -12, 0, 0, -14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  text(ctx, '萤灯余烬', 180, 236, 35, '#fef3c7', 'center', 900);
  text(ctx, 'GLIMMER DEPTHS', 180, 268, 10.5, '#8ea0bd', 'center', 700);
  text(ctx, '提一盏灯，取一捧光，赶在贪影之前回家。', 180, 302, 13, '#cbd5e1', 'center', 600);

  const rules = [
    ['1', '拖动或 WASD 移动，提灯会照亮洞窟。'],
    ['2', '靠近遗珍拾取，靠近萤露补充灯油。'],
    ['3', '灯油持续消耗；拾得遗珍会唤醒贪影。'],
    ['4', '回到下方归灯门站定，完成撤离即获胜。'],
  ];
  rules.forEach(([index, line], row) => {
    const y = 344 + row * 32;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.16)';
    roundedRect(ctx, 46, y - 13, 268, 25, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(61, y, 8.5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, index, 61, y + 0.5, 10.5, '#1c1204', 'center', 900);
    text(ctx, line, 77, y + 0.5, 11.2, '#dbe4f4', 'left', 600);
  });

  text(ctx, '无广告 · 无联网 · 无存档 · 单局约 1 分钟', 180, 466, 10, '#7385a3', 'center', 600);
  drawButton(ctx, UI.introButton, '点亮提灯', '#fbbf24', '#b45309', state);
  text(ctx, '桌面按 Enter 也可开始', 180, 558, 10, '#64748b', 'center', 600);
  ctx.restore();
}

function drawResult(ctx: CanvasRenderingContext2D, state: GameState): void {
  const won = state.phase === 'won';
  const result = state.result;
  if (!result) return;

  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 18, 0.78)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  const accent = won ? '#5eead4' : '#fb7185';
  const halo = ctx.createRadialGradient(180, 170, 4, 180, 170, 150);
  halo.addColorStop(0, won ? 'rgba(94, 234, 212, 0.22)' : 'rgba(251, 113, 133, 0.22)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(180, 170, 150, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(180, 152);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (won) {
    ctx.beginPath();
    ctx.moveTo(-15, 1);
    ctx.lineTo(-4, 12);
    ctx.lineTo(17, -12);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#fb7185';
    ctx.fill();
    ctx.fillStyle = '#4c0519';
    ctx.beginPath();
    ctx.arc(-4, -2, 1.6, 0, Math.PI * 2);
    ctx.arc(4, -2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  text(ctx, won ? '满载而归' : '灯焰熄灭', 180, 232, 32, won ? '#ccfbf1' : '#fecdd3', 'center', 900);
  text(
    ctx,
    won ? '你在贪影合围前守住了归灯门。' : '贪影吞没了最后一缕光，遗珍散落洞中。',
    180,
    264,
    12,
    '#b6c4dc',
    'center',
    600,
  );

  const cards = [
    { label: '携出遗珍', value: `${result.carried} 件`, color: '#fde68a' },
    { label: '遗珍光值', value: `${result.carriedValue}`, color: '#7dd3fc' },
    { label: '剩余灯油', value: `${Math.ceil(result.oilLeft)}`, color: '#bef264' },
  ];
  cards.forEach((card, index) => {
    const x = 42 + index * 96;
    roundedRect(ctx, x, 298, 84, 78, 14);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.stroke();
    text(ctx, card.value, x + 42, 326, 20, card.color, 'center', 900);
    text(ctx, card.label, x + 42, 354, 10.5, '#8ea0bd', 'center', 600);
  });

  roundedRect(ctx, 54, 396, 252, 68, 16);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.74)';
  ctx.fill();
  ctx.strokeStyle = won ? 'rgba(94, 234, 212, 0.3)' : 'rgba(251, 113, 133, 0.3)';
  ctx.stroke();
  text(ctx, '本局总评', 180, 415, 10, '#8ea0bd', 'center', 600);
  const verdict = won
    ? `${result.score} 光`
    : result.shadeHits > 0
      ? `被贪影击中 ${result.shadeHits} 次`
      : '灯油耗尽';
  text(ctx, verdict, 180, 441, 22, accent, 'center', 900);

  text(
    ctx,
    won ? '若把撤离时机提前一点，或许能带回更多。' : '下一次，给回程多留一点灯油。',
    180,
    482,
    10.5,
    '#7f8da8',
    'center',
    600,
  );
  drawButton(
    ctx,
    UI.resultButton,
    '再来一局',
    won ? '#5eead4' : '#fb7185',
    won ? '#0d9488' : '#9f1239',
    state,
  );
  text(ctx, '桌面按 Enter 一键重开', 180, 570, 10, '#64748b', 'center', 600);
  ctx.restore();
}

function drawJoystick(ctx: CanvasRenderingContext2D, origin: { x: number; y: number }, current: { x: number; y: number }): void {
  const dx = current.x - origin.x;
  const dy = current.y - origin.y;
  const dist = Math.hypot(dx, dy);
  const limit = 36;
  const scale = dist > limit ? limit / dist : 1;
  const knobX = origin.x + dx * scale;
  const knobY = origin.y + dy * scale;

  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(origin.x, origin.y, limit, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(253, 230, 138, 0.16)';
  ctx.fill();
  ctx.fillStyle = 'rgba(253, 230, 138, 0.82)';
  ctx.beginPath();
  ctx.arc(knobX, knobY, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function render(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  joystick: { origin: { x: number; y: number }; current: { x: number; y: number } } | null,
): void {
  ctx.save();
  if (state.shake > 0.2 && state.phase === 'playing') {
    const angle = state.time * 71;
    ctx.translate(Math.cos(angle) * state.shake * 0.6, Math.sin(angle * 1.3) * state.shake * 0.6);
  }
  drawBackdrop(ctx, state);
  drawGate(ctx, state);
  drawOilDrops(ctx, state);
  drawTreasures(ctx, state);
  drawShades(ctx, state);
  drawPlayer(ctx, state);
  drawVignette(ctx, state);

  if (state.flash > 0) {
    ctx.fillStyle = `rgba(248, 113, 113, ${state.flash * 0.22})`;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }

  if (state.phase !== 'intro') drawHud(ctx, state);
  if (joystick && state.phase === 'playing') drawJoystick(ctx, joystick.origin, joystick.current);
  if (state.phase === 'intro') drawIntro(ctx, state);
  if (state.phase === 'won' || state.phase === 'lost') drawResult(ctx, state);
  ctx.restore();
}
