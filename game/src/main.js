// Inkgale Duel: boot and the one loop. Input is read every frame, the match advances in fixed
// 1/60 s steps, and the current screen is painted: title → character select → fight → results →
// rematch. ?seed=N fixes the CPU's and the clash rolls' random stream.

import { createKeys, menuInput } from './input/keys.js';
import { createHud, H, W } from './ui/hud.js';
import { drawResults, drawSelect, drawTitle, hitButton } from './ui/screens.js';
import { createMatch } from './match/rounds.js';
import { MODES, ROSTER } from './fighters/roster.js';
import { STAGES } from './world/stages.js';
import { sfx, unlockAudio } from './audio/synth.js';

const STEP = 1 / 60;
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let seed = Number.isInteger(seedParam) ? seedParam : 20261130;

const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const keys = createKeys(canvas);
const status = document.getElementById('status');

const RECORDS_KEY = 'inkgale.records.v1';
function loadRecords() {
  try { return JSON.parse(window.localStorage.getItem(RECORDS_KEY) ?? '{}') ?? {}; } catch { return {}; }
}
function saveRecords(r) {
  try { window.localStorage.setItem(RECORDS_KEY, JSON.stringify(r)); } catch { /* storage off: records last this visit */ }
}

const game = {
  scene: 'title',
  titleSel: 1,
  sel: { mode: 'cpu', cursor: [0, 3], locked: [false, false], stage: 0, records: loadRecords() },
  match: null,
  hud: null,
  paused: false,
  freeze: false,
  t: 0,
};
window.__inkgale = game;

function say(text) { if (status.textContent !== text) status.textContent = text; }

function startMatch() {
  const defs = [ROSTER[game.sel.cursor[0]], ROSTER[game.sel.cursor[1]]];
  game.match = createMatch({ defs, mode: game.sel.mode, stage: STAGES[game.sel.stage], seed: seed++ });
  game.hud = createHud();
  game.match.fight.on(game.hud.onEvent);
  game.scene = 'fight';
  game.paused = false;
  say(`${defs[0].name} versus ${defs[1].name} on ${STAGES[game.sel.stage].name}. Round 1.`);
}

function finishMatch() {
  const m = game.match;
  if (m.mode !== 'training') {
    const r = game.sel.records;
    m.defs.forEach((d, i) => {
      r[d.id] = r[d.id] ?? { w: 0, l: 0 };
      if (i === m.winner) r[d.id].w++; else r[d.id].l++;
    });
    saveRecords(r);
  }
  game.scene = 'results';
  say(`${m.defs[m.winner].name} wins ${m.wins[m.winner]} to ${m.wins[1 - m.winner]}.`);
}

function updateTitle(mi, click) {
  if (mi.left) { game.titleSel = (game.titleSel + 2) % 3; sfx.menu(); }
  if (mi.right) { game.titleSel = (game.titleSel + 1) % 3; sfx.menu(); }
  const hit = click ? hitButton(keys.mouse.x, keys.mouse.y) : null;
  const idx = MODES.findIndex((m) => m.id === hit);
  if (idx >= 0) game.titleSel = idx;
  if (mi.confirm || idx >= 0) {
    game.sel.mode = MODES[game.titleSel].id;
    game.sel.locked = [false, false];
    game.scene = 'select';
    sfx.confirm();
    say('Character select.');
  }
}

function updateSelect(mi, click) {
  const sel = game.sel;
  const n = ROSTER.length;
  const versus = sel.mode === 'versus';
  // P1 keys drive cursor 0, then (outside versus) cursor 1 once P1 is locked.
  const p1Target = sel.locked[0] && !versus ? 1 : 0;
  if (keys.hit('KeyA')) { if (!sel.locked[p1Target]) sel.cursor[p1Target] = (sel.cursor[p1Target] + n - 1) % n; sfx.menu(); }
  if (keys.hit('KeyD')) { if (!sel.locked[p1Target]) sel.cursor[p1Target] = (sel.cursor[p1Target] + 1) % n; sfx.menu(); }
  if (keys.hit('KeyF')) { if (!sel.locked[p1Target]) { sel.locked[p1Target] = true; sfx.confirm(); } else if (sel.locked[0] && sel.locked[1]) { startMatch(); return; } }
  if (keys.hit('KeyG')) { if (sel.locked[1] && !versus) sel.locked[1] = false; else sel.locked[0] = false; sfx.menu(); }
  if (versus) {
    if (keys.hit('ArrowLeft') && !sel.locked[1]) { sel.cursor[1] = (sel.cursor[1] + n - 1) % n; sfx.menu(); }
    if (keys.hit('ArrowRight') && !sel.locked[1]) { sel.cursor[1] = (sel.cursor[1] + 1) % n; sfx.menu(); }
    if (keys.anyHit('Comma', 'Numpad1', 'KeyK')) { if (!sel.locked[1]) { sel.locked[1] = true; sfx.confirm(); } }
    if (keys.anyHit('Period', 'Numpad2', 'KeyL')) { sel.locked[1] = false; sfx.menu(); }
  }
  if (keys.hit('KeyQ')) { sel.stage = (sel.stage + STAGES.length - 1) % STAGES.length; sfx.menu(); }
  if (keys.hit('KeyE')) { sel.stage = (sel.stage + 1) % STAGES.length; sfx.menu(); }
  if (click) {
    const hit = hitButton(keys.mouse.x, keys.mouse.y);
    if (hit?.startsWith('fighter')) {
      const i = Number(hit.slice(7));
      const p = !sel.locked[0] ? 0 : !sel.locked[1] ? 1 : 0;
      if (p === 0 && sel.locked[0] && sel.locked[1]) { sel.locked = [false, false]; }
      sel.cursor[p] = i; sel.locked[p] = true; sfx.confirm();
    } else if (hit?.startsWith('stage')) { sel.stage = Number(hit.slice(5)); sfx.menu(); }
    else if (hit === 'fight') { sel.locked = [true, true]; startMatch(); return; }
  }
  if (keys.hit('Enter') && sel.locked[0] && sel.locked[1]) { startMatch(); return; }
  if (mi.back) { game.scene = 'title'; sfx.menu(); }
}

function updateFight() {
  if (keys.anyHit('Escape', 'KeyP')) {
    if (game.paused && keys.hit('Escape')) { game.scene = 'select'; game.sel.locked = [false, false]; return; }
    game.paused = !game.paused;
  }
  if (game.paused && keys.hit('Enter')) game.paused = false;
  if (game.paused) return;
  game.match.step([keys.pad(0), keys.pad(1)]);
  if (game.match.phase === 'over' && game.match.phaseT > 120) finishMatch();
}

function updateResults(mi, click) {
  const hit = click ? hitButton(keys.mouse.x, keys.mouse.y) : null;
  if (keys.hit('Enter') || hit === 'rematch') { sfx.confirm(); startMatch(); }
  else if (mi.back || hit === 'select') { game.scene = 'select'; game.sel.locked = [false, false]; sfx.menu(); }
  else if (keys.hit('KeyT') || hit === 'title') { game.scene = 'title'; sfx.menu(); }
}

function update() {
  const mi = menuInput(keys);
  const click = keys.mouse.clicked;
  if (click || keys.anyHit('Enter', 'Space', 'KeyF', 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight')) unlockAudio();
  game.t++;
  if (game.scene === 'title') updateTitle(mi, click);
  else if (game.scene === 'select') updateSelect(mi, click);
  else if (game.scene === 'fight') updateFight();
  else if (game.scene === 'results') updateResults(mi, click);
  keys.endFrame();
}

function draw() {
  if (game.scene === 'title') drawTitle(ctx, game.titleSel, game.t);
  else if (game.scene === 'select') drawSelect(ctx, game.sel, game.t);
  else if (game.scene === 'fight') game.hud.draw(ctx, game.match, game.paused);
  else drawResults(ctx, game.match, game.t);
}

let last = performance.now();
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame); // asked first, so the loop keeps going whatever this frame does
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  let steps = 0;
  // `freeze` holds the frame still (the screenshot script sets it for the camera; play is unchanged).
  while (acc >= STEP && steps < 5 && !game.freeze) { update(); acc -= STEP; steps++; }
  if (steps === 5) acc = 0;
  draw();
}
say('Inkgale Duel. Choose a mode.');
requestAnimationFrame(frame);
