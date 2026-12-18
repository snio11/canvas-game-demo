import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createGame,
  EXTRACT_SECONDS,
  GATE,
  MAX_OIL,
  restartGame,
  startGame,
  updateGame,
} from '../src/core.ts';

function playingGame(seed = 7) {
  const state = createGame(seed);
  startGame(state);
  return state;
}

function moveTo(state, x, y) {
  state.player.x = x;
  state.player.y = y;
  state.player.vx = 0;
  state.player.vy = 0;
}

test('开始游戏从提示页进入游玩，重开得到干净新局', () => {
  const intro = createGame(11);
  assert.equal(intro.phase, 'intro');
  assert.equal(intro.oil, MAX_OIL);

  startGame(intro);
  assert.equal(intro.phase, 'playing');

  intro.oil = 12;
  intro.carried = 3;
  const fresh = restartGame(11);
  assert.equal(fresh.phase, 'playing');
  assert.equal(fresh.oil, MAX_OIL);
  assert.equal(fresh.carried, 0);
  assert.equal(fresh.carriedValue, 0);
  assert.ok(fresh.treasures.every((item) => !item.collected));
  assert.ok(fresh.shades.every((shade) => !shade.active));
  assert.equal(fresh.result, null);
});

test('灯油随游玩时间持续消耗，未开始时不消耗', () => {
  const intro = createGame(2);
  updateGame(intro, 0.05, { x: 0, y: 0 });
  assert.equal(intro.oil, MAX_OIL);

  const state = playingGame();
  for (let tick = 0; tick < 20; tick += 1) updateGame(state, 0.05, { x: 0, y: 0 });
  assert.ok(state.oil < MAX_OIL);
  assert.ok(state.oil > MAX_OIL - 3);
});

test('靠近遗珍会拾取并累加光值，同时唤醒远处的贪影', () => {
  const state = playingGame(3);
  const treasure = state.treasures[0];
  moveTo(state, treasure.x, treasure.y);
  updateGame(state, 0.016, { x: 0, y: 0 });

  assert.equal(treasure.collected, true);
  assert.equal(state.carried, 1);
  assert.equal(state.carriedValue, treasure.value);
  assert.ok(state.shades.every((shade) => shade.active));
  for (const shade of state.shades) {
    assert.ok(Math.hypot(shade.x - state.player.x, shade.y - state.player.y) > 60);
  }
});

test('靠近萤露补充灯油，且不会超过上限', () => {
  const state = playingGame(4);
  const drop = state.oilDrops[0];
  state.oil = 40;
  moveTo(state, drop.x, drop.y);
  updateGame(state, 0.016, { x: 0, y: 0 });
  assert.equal(drop.collected, true);
  assert.ok(state.oil > 60 && state.oil <= MAX_OIL);

  const nearFull = playingGame(5);
  const secondDrop = nearFull.oilDrops[0];
  nearFull.oil = 95;
  moveTo(nearFull, secondDrop.x, secondDrop.y);
  updateGame(nearFull, 0.016, { x: 0, y: 0 });
  assert.ok(nearFull.oil <= MAX_OIL);
  assert.ok(nearFull.oilFound > 5 && nearFull.oilFound < 5.1);
});

test('没有携带遗珍时站在归灯门不会撤离', () => {
  const state = playingGame(6);
  moveTo(state, GATE.x, GATE.y);
  for (let tick = 0; tick < 120; tick += 1) updateGame(state, 0.05, { x: 0, y: 0 });
  assert.equal(state.phase, 'playing');
  assert.equal(state.extract, 0);
});

test('携带遗珍回到归灯门站定后撤离成功并结算', () => {
  const state = playingGame(8);
  state.carried = 2;
  state.carriedValue = 30;
  state.oil = 80;
  moveTo(state, GATE.x, GATE.y);
  const ticks = Math.ceil(EXTRACT_SECONDS / 0.05) + 2;
  for (let tick = 0; tick < ticks && state.phase === 'playing'; tick += 1) {
    updateGame(state, 0.05, { x: 0, y: 0 });
  }
  assert.equal(state.phase, 'won');
  assert.equal(state.result?.reason, 'extracted');
  assert.equal(state.result?.carried, 2);
  assert.equal(state.result?.carriedValue, 30);
  assert.equal(state.result?.score, 30 + Math.floor(state.oil));
});

test('离开归灯门会回退撤离进度', () => {
  const state = playingGame(9);
  state.carried = 1;
  state.carriedValue = 12;
  moveTo(state, GATE.x, GATE.y);
  for (let tick = 0; tick < 16; tick += 1) updateGame(state, 0.05, { x: 0, y: 0 });
  const progress = state.extract;
  assert.ok(progress > 0.4 && progress < 1);

  moveTo(state, 120, 440);
  for (let tick = 0; tick < 16; tick += 1) updateGame(state, 0.05, { x: 0, y: 0 });
  assert.ok(state.extract < progress);
  assert.equal(state.phase, 'playing');
});

test('灯油耗尽判负，结算保留本局已拾取统计', () => {
  const state = playingGame(10);
  state.carried = 2;
  state.carriedValue = 26;
  state.oil = 0.02;
  updateGame(state, 0.05, { x: 0, y: 0 });
  assert.equal(state.phase, 'lost');
  assert.equal(state.oil, 0);
  assert.equal(state.result?.reason, 'oil');
  assert.equal(state.result?.score, 0);
  assert.equal(state.result?.carried, 2);
  assert.equal(state.result?.carriedValue, 26);
});

test('贪影接触会啃噬灯油并触发短暂无敌，携带越多伤害越高', () => {
  const light = playingGame(12);
  const lightShade = light.shades[0];
  light.carried = 1;
  light.oil = 90;
  lightShade.active = true;
  lightShade.x = 120;
  lightShade.y = 220;
  moveTo(light, 120, 220);
  updateGame(light, 0.016, { x: 0, y: 0 });
  const lightDamage = 90 - light.oil;
  assert.ok(lightDamage >= 16.9 && lightDamage < 18);
  assert.equal(light.shadeHits, 1);
  assert.ok(light.invuln > 1);

  const heavy = playingGame(13);
  const heavyShade = heavy.shades[0];
  heavy.carried = 5;
  heavy.oil = 90;
  heavyShade.active = true;
  heavyShade.x = 120;
  heavyShade.y = 220;
  moveTo(heavy, 120, 220);
  updateGame(heavy, 0.016, { x: 0, y: 0 });
  const heavyDamage = 90 - heavy.oil;
  assert.ok(heavyDamage >= 24.9 && heavyDamage < 26);
  assert.ok(heavyDamage > lightDamage);
});

test('移动输入归一化并限制在可行走区域', () => {
  const state = playingGame(14);
  moveTo(state, 30, 90);
  for (let tick = 0; tick < 60; tick += 1) updateGame(state, 0.05, { x: -9, y: -9 });
  assert.equal(state.player.x, 20);
  assert.equal(state.player.y, 74);

  const diagonal = playingGame(15);
  diagonal.player.x = 180;
  diagonal.player.y = 400;
  updateGame(diagonal, 0.05, { x: 1, y: 1 });
  const speed = Math.hypot(diagonal.player.vx, diagonal.player.vy);
  assert.ok(Math.abs(speed - 118) < 0.01);
});
