import { createGame, restartGame, startGame, updateGame, type GameState, type MoveInput } from './core';
import { fitView, hitButton, render } from './render';

const canvasElement = document.querySelector<HTMLCanvasElement>('#game');
if (!canvasElement) throw new Error('Canvas #game not found');
const context = canvasElement.getContext('2d');
if (!context) throw new Error('Canvas 2D context unavailable');

const canvas: HTMLCanvasElement = canvasElement;
const ctx: CanvasRenderingContext2D = context;

let state: GameState = createGame();
let viewWidth = 360;
let viewHeight = 640;
let dpr = 1;

const pressedKeys = new Set<string>();
const joystick = {
  pointerId: -1,
  origin: { x: 0, y: 0 },
  current: { x: 0, y: 0 },
};

const KEY_DIRECTIONS: Record<string, { x: number; y: number }> = {
  KeyW: { x: 0, y: -1 },
  ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

function resize(): void {
  const rect = canvas.getBoundingClientRect();
  viewWidth = Math.max(1, rect.width);
  viewHeight = Math.max(1, rect.height);
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pixelWidth = Math.round(viewWidth * dpr);
  const pixelHeight = Math.round(viewHeight * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
}

function toWorld(clientX: number, clientY: number): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const view = fitView(rect.width, rect.height);
  return {
    x: (clientX - rect.left - view.offsetX) / view.scale,
    y: (clientY - rect.top - view.offsetY) / view.scale,
  };
}

function resetJoystick(): void {
  joystick.pointerId = -1;
  joystick.origin.x = 0;
  joystick.origin.y = 0;
  joystick.current.x = 0;
  joystick.current.y = 0;
}

function primaryAction(): void {
  resetJoystick();
  if (state.phase === 'intro') {
    startGame(state);
  } else if (state.phase === 'won' || state.phase === 'lost') {
    state = restartGame();
  }
}

function inputFromKeys(): MoveInput {
  let x = 0;
  let y = 0;
  for (const code of pressedKeys) {
    const direction = KEY_DIRECTIONS[code];
    if (!direction) continue;
    x += direction.x;
    y += direction.y;
  }
  return { x, y };
}

function readInput(): MoveInput {
  const keyboard = inputFromKeys();
  if (Math.hypot(keyboard.x, keyboard.y) > 0) return keyboard;
  if (joystick.pointerId !== -1) {
    const dx = joystick.current.x - joystick.origin.x;
    const dy = joystick.current.y - joystick.origin.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 5) {
      const scale = Math.min(1, dist / 38) / dist;
      return { x: dx * scale, y: dy * scale };
    }
  }
  return { x: 0, y: 0 };
}

canvas.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  const point = toWorld(event.clientX, event.clientY);
  const button = hitButton(state, point.x, point.y);
  if (button === 'primary') {
    primaryAction();
    return;
  }
  if (button === 'reset') {
    state = restartGame();
    resetJoystick();
    return;
  }
  if (state.phase !== 'playing' || joystick.pointerId !== -1) return;
  joystick.pointerId = event.pointerId;
  joystick.origin.x = point.x;
  joystick.origin.y = point.y;
  joystick.current.x = point.x;
  joystick.current.y = point.y;
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener('pointermove', (event) => {
  if (joystick.pointerId !== event.pointerId) return;
  event.preventDefault();
  const point = toWorld(event.clientX, event.clientY);
  joystick.current.x = point.x;
  joystick.current.y = point.y;
});

function releasePointer(event: PointerEvent): void {
  if (joystick.pointerId !== event.pointerId) return;
  resetJoystick();
}

canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);
canvas.addEventListener('lostpointercapture', () => resetJoystick());
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('keydown', (event) => {
  if (event.code in KEY_DIRECTIONS) {
    event.preventDefault();
    pressedKeys.add(event.code);
    return;
  }
  if ((event.code === 'Enter' || event.code === 'Space') && !event.repeat) {
    if (state.phase === 'intro' || state.phase === 'won' || state.phase === 'lost') {
      event.preventDefault();
      primaryAction();
    }
  }
});

window.addEventListener('keyup', (event) => {
  pressedKeys.delete(event.code);
});

window.addEventListener('blur', () => {
  pressedKeys.clear();
  resetJoystick();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pressedKeys.clear();
    resetJoystick();
  }
});

window.addEventListener('resize', resize);
if ('ResizeObserver' in window) {
  new ResizeObserver(resize).observe(canvas);
}

let lastTime = performance.now();

function frame(now: number): void {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  updateGame(state, dt, readInput());

  const view = fitView(viewWidth, viewHeight);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, viewWidth, viewHeight);
  ctx.fillStyle = '#050912';
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.offsetX, dpr * view.offsetY);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 360, 640);
  ctx.clip();
  render(
    ctx,
    state,
    joystick.pointerId !== -1 ? { origin: joystick.origin, current: joystick.current } : null,
  );
  ctx.restore();

  requestAnimationFrame(frame);
}

resize();
canvas.focus({ preventScroll: true });
requestAnimationFrame(frame);
