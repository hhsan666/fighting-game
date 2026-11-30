// The screens around the fight: title (modes and scale), character select (move lists, traits,
// stage pick, records) and results (winner, score, stats, HP graph with marked moments, a looping
// replay of the decisive blow, and why the loser lost with what to try next).

import { drawFighter, drawPortrait } from '../fighters/draw.js';
import { drawStage, STAGES } from '../world/stages.js';
import { MODES, ROSTER, scaleFacts, SLOT_INPUT, SLOTS } from '../fighters/roster.js';
import { adviceFor } from '../match/rounds.js';
import { bigText, FONT, H, INK, panel, PAPER, txt, W } from './hud.js';

export const buttons = [];
function button(ctx, id, label, x, y, w, h, on, color = '#c94a2a') {
  buttons.push({ id, x, y, w, h });
  ctx.fillStyle = on ? color : '#2b231a'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = on ? PAPER : '#4a3c2c'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  txt(ctx, label, x + w / 2, y + h / 2 + 8, 22, PAPER, 'center');
}
export function hitButton(mx, my) {
  return buttons.find((b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h)?.id ?? null;
}

function paper(ctx, t) {
  ctx.fillStyle = '#efe3c6'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(30,22,14,0.08)'; ctx.lineWidth = 26; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath(); ctx.moveTo(-50 + i * 220, H + 40);
    ctx.quadraticCurveTo(100 + i * 220 + Math.sin(t * 0.01 + i) * 20, H / 2, 260 + i * 200, -40); ctx.stroke();
  }
}

const mock = (def, facing, state = 'idle', t = 0) => ({ def, facing, state, t, y: 0, x: 0, move: null, moveT: 0, flash: 0, blocking: false, crouching: false });

function scaleLine(ctx, x, y, align = 'center', color = '#7a2d1c') {
  const s = scaleFacts(STAGES.length).map(([n, l]) => `${n} ${l}`).join('  ·  ');
  txt(ctx, s, x, y, align === 'right' ? 15 : 20, color, align);
}

export function drawTitle(ctx, sel, t) {
  buttons.length = 0;
  paper(ctx, t);
  // The four spirits in a row.
  ROSTER.forEach((def, i) => {
    const f = mock(def, i < 2 ? 1 : -1, 'idle', t + i * 20);
    drawFighter(ctx, f, 170 + i * 310, 610, 150);
  });
  ctx.fillStyle = 'rgba(239,227,198,0.0)';
  bigText(ctx, 'INKGALE DUEL', W / 2, 120, 120, '#d6452f');
  txt(ctx, 'Four ink spirits. One storm-soaked scroll. Two players on one keyboard.', W / 2, 200, 24, INK, 'center', 'italic bold');
  scaleLine(ctx, W / 2, 236);
  MODES.forEach((m, i) => {
    button(ctx, m.id, m.label, 250 + i * 270, 650, 240, 56, sel === i);
    txt(ctx, m.blurb, 370 + i * 270, 728, 15, INK, 'center', 'normal');
  });
  txt(ctx, '← → or mouse to choose · ENTER / F / click to start', W / 2, 770, 16, '#5b3a2e', 'center', 'normal');
}

function traitBar(ctx, label, v, x, y, color) {
  txt(ctx, label, x, y + 12, 13, '#bfae90');
  for (let i = 0; i < 5; i++) { ctx.fillStyle = i < v ? color : '#3a3026'; ctx.fillRect(x + 70 + i * 26, y, 22, 14); }
}

function fighterInfo(ctx, def, x, y, w, tag, color, t) {
  panel(ctx, x, y, w, 430, `${tag} · ${def.name}`, color);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 2, y + 28, 200, 400); ctx.clip();
  drawFighter(ctx, mock(def, 1, 'idle', t), x + 100, y + 400, Math.min(175, 320 / def.height));
  ctx.restore();
  txt(ctx, def.title, x + 210, y + 54, 18, def.color);
  ctx.font = `normal 14px ${FONT}`;
  const words = def.style.split(' ');
  let line = '', ly = y + 78;
  for (const wd of words) { if (ctx.measureText(line + wd).width > w - 225) { txt(ctx, line, x + 210, ly, 14, PAPER, 'left', 'normal'); line = ''; ly += 18; } line += wd + ' '; }
  txt(ctx, line, x + 210, ly, 14, PAPER, 'left', 'normal');
  traitBar(ctx, 'SPEED', def.traits.speed, x + 210, y + 116, def.color);
  traitBar(ctx, 'POWER', def.traits.power, x + 210, y + 136, def.color);
  traitBar(ctx, 'REACH', def.traits.reach, x + 210, y + 156, def.color);
  txt(ctx, 'MOVE', x + 210, y + 198, 12, '#bfae90');
  txt(ctx, 'REACH', x + w - 110, y + 198, 12, '#bfae90', 'right');
  txt(ctx, 'DMG', x + w - 60, y + 198, 12, '#bfae90', 'right');
  txt(ctx, 'START', x + w - 10, y + 198, 12, '#bfae90', 'right');
  SLOTS.forEach((slot, i) => {
    const mv = def.moves[slot], ry = y + 214 + i * 40;
    txt(ctx, mv.name, x + 210, ry + 12, 16, PAPER);
    txt(ctx, SLOT_INPUT[slot], x + 210, ry + 28, 11, '#9c8b70', 'left', 'normal');
    ctx.fillStyle = '#3a3026'; ctx.fillRect(x + 330, ry + 2, 60, 6);
    ctx.fillStyle = def.color; ctx.fillRect(x + 330, ry + 2, 60 * Math.min(1, mv.reach / 3), 6);
    txt(ctx, `${mv.reach.toFixed(1)}m`, x + w - 110, ry + 14, 15, PAPER, 'right');
    txt(ctx, String(mv.dmg), x + w - 60, ry + 14, 15, PAPER, 'right');
    txt(ctx, `${mv.startup}f`, x + w - 10, ry + 14, 15, PAPER, 'right');
  });
}

/** sel: { mode, cursor:[i,j], locked:[bool,bool], stage, records } */
export function drawSelect(ctx, sel, t) {
  buttons.length = 0;
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  bigText(ctx, 'CHOOSE YOUR SPIRIT', W / 2, 40, 48, '#d6452f');
  scaleLine(ctx, W - 16, 690, 'right', '#ffd34d');
  txt(ctx, `MODE: ${MODES.find((m) => m.id === sel.mode).label}`, 20, 30, 16, '#bfae90');
  const size = 120, gap = 16, x0 = W / 2 - (ROSTER.length * (size + gap) - gap) / 2;
  ROSTER.forEach((def, i) => {
    const x = x0 + i * (size + gap), y = 74;
    drawPortrait(ctx, def, x, y, size, 'calm', 1);
    buttons.push({ id: `fighter${i}`, x, y, w: size, h: size });
    txt(ctx, def.name.split(' ')[0], x + size / 2, y + size + 18, 15, def.color, 'center');
    const rec = sel.records[def.id];
    if (rec) txt(ctx, `${rec.w}W ${rec.l}L`, x + size / 2, y + size + 34, 12, '#9c8b70', 'center', 'normal');
    for (let p = 0; p < 2; p++) {
      if (sel.cursor[p] !== i) continue;
      ctx.strokeStyle = p === 0 ? '#ff5a3a' : '#5fa0ff'; ctx.lineWidth = sel.locked[p] ? 7 : 4;
      ctx.strokeRect(x - 4 - p * 6, y - 4 - p * 6, size + 8 + p * 12, size + 8 + p * 12);
      txt(ctx, p === 0 ? 'P1' : sel.mode === 'versus' ? 'P2' : 'CPU', p === 0 ? x + 4 : x + size - 4, y + 18, 16, p === 0 ? '#ff5a3a' : '#5fa0ff', p === 0 ? 'left' : 'right');
    }
  });
  fighterInfo(ctx, ROSTER[sel.cursor[0]], 16, 236, 616, sel.locked[0] ? 'P1 LOCKED' : 'P1', '#a8321e', t);
  fighterInfo(ctx, ROSTER[sel.cursor[1]], W - 632, 236, 616, (sel.mode === 'versus' ? 'P2' : sel.mode === 'training' ? 'DUMMY' : 'CPU') + (sel.locked[1] ? ' LOCKED' : ''), '#24489a', t);
  // Stage row.
  txt(ctx, 'STAGE  (Q / E or click)', 16, 690, 15, '#bfae90');
  STAGES.forEach((st, i) => {
    const x = 16 + i * 236, y = 698, w = 224, h = 86;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.translate(x, y); ctx.scale(w / 920, w / 920);
    drawStage(ctx, st, 0, 0, 920, h * 920 / w, 5.5, h * 920 / w - 40, t);
    ctx.restore();
    ctx.strokeStyle = sel.stage === i ? '#ffd34d' : '#4a3c2c'; ctx.lineWidth = sel.stage === i ? 5 : 2; ctx.strokeRect(x, y, w, h);
    txt(ctx, st.name, x + 8, y + 22, 14, PAPER);
    txt(ctx, st.time, x + 8, y + 40, 12, PAPER, 'left', 'normal');
    buttons.push({ id: `stage${i}`, x, y, w, h });
  });
  const ready = sel.locked[0] && sel.locked[1];
  button(ctx, 'fight', ready ? 'FIGHT! (ENTER)' : 'LOCK BOTH', 740, 706, 250, 70, ready);
  ctx.font = `normal 13px ${FONT}`;
  txt(ctx, 'P1: A/D choose · F lock · G unlock', 1000, 722, 13, PAPER, 'left', 'normal');
  txt(ctx, sel.mode === 'versus' ? 'P2: ←/→ choose · , lock · . unlock' : 'CPU: P1 picks it after locking', 1000, 742, 13, PAPER, 'left', 'normal');
  txt(ctx, 'Click a portrait to pick · ESC back', 1000, 762, 13, PAPER, 'left', 'normal');
}

/** The looping replay of the decisive blow, drawn inside (x, y, w, h). */
function drawReplay(ctx, match, x, y, w, h, t) {
  panel(ctx, x, y, w, h, 'DECISIVE BLOW · REPLAY', '#a8321e');
  const dec = match.decisive;
  const ix = x + 6, iy = y + 30, iw = w - 12, ih = h - 36;
  ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
  const ground = iy + ih - 22;
  if (!dec || dec.frames.length === 0) { ctx.restore(); txt(ctx, 'No replay', ix + 10, iy + 30, 16, PAPER); return; }
  const frames = dec.frames;
  const k = Math.floor(t / 2) % (frames.length + 30);
  const fr = frames[Math.min(k, frames.length - 1)];
  const [a, b] = fr.f;
  const s = Math.min(70, ih / 2.6);
  const camX = (a.x + b.x) / 2;
  const scale = iw / 920;
  ctx.save(); ctx.translate(ix, iy); ctx.scale(scale, scale);
  drawStage(ctx, match.stage, 0, 0, 920, ih / scale, camX, (ground - iy) / scale, t);
  ctx.restore();
  for (const f of [a, b]) drawFighter(ctx, f, ix + iw / 2 + (f.x - camX) * s, ground, s);
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(ix, iy, iw, 24);
  txt(ctx, `ROUND ${dec.round} · ${match.defs[dec.winner].name} · ${dec.how.toUpperCase()}`, ix + 8, iy + 17, 13, PAPER);
  txt(ctx, `${k < frames.length ? '▶ ' : '■ '}${Math.min(k, frames.length)}/${frames.length}`, ix + iw - 8, iy + 17, 13, '#ffd34d', 'right');
  if (k >= frames.length - 45 && k < frames.length + 30) bigText(ctx, 'K.O.!', ix + iw / 2, iy + 70, 54, '#ff4b3a');
  ctx.restore();
}

function drawGraph(ctx, match, x, y, w, h) {
  panel(ctx, x, y, w, h, 'HP OVER THE MATCH  (● big moments)', '#5b3a2e');
  const gx = x + 44, gy = y + 40, gw = w - 60, gh = h - 74;
  ctx.strokeStyle = '#4a3c2c'; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const yy = gy + gh * i / 4;
    ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
    txt(ctx, String(1000 - i * 250), gx - 6, yy + 4, 11, '#9c8b70', 'right', 'normal');
  }
  const tl = match.timeline;
  if (tl.length < 2) return;
  const f0 = tl[0].frame, f1 = tl[tl.length - 1].frame;
  const X = (f) => gx + ((f - f0) / Math.max(1, f1 - f0)) * gw;
  const Y = (hp) => gy + gh * (1 - hp / 1000);
  // Round boundaries.
  for (let i = 1; i < tl.length; i++) {
    if (tl[i].round !== tl[i - 1].round) {
      ctx.strokeStyle = '#bfae90'; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(X(tl[i].frame), gy); ctx.lineTo(X(tl[i].frame), gy + gh); ctx.stroke(); ctx.setLineDash([]);
      txt(ctx, `R${tl[i].round}`, X(tl[i].frame) + 4, gy + 12, 11, '#bfae90', 'left', 'normal');
    }
  }
  for (let p = 0; p < 2; p++) {
    ctx.strokeStyle = match.defs[p].color; ctx.lineWidth = 3; ctx.beginPath();
    tl.forEach((s, i) => { const xx = X(s.frame), yy = Y(s.hp[p]); if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy); });
    ctx.stroke();
  }
  let lastX = -99;
  for (const m of match.marks) {
    if (m.frame < f0 || m.frame > f1) continue;
    const victim = m.side === -1 ? 0 : 1 - m.side;
    const xx = X(m.frame), yy = Y(m.hp[victim]);
    ctx.fillStyle = m.side === -1 ? '#9fe8ff' : match.defs[m.side].color; ctx.strokeStyle = PAPER; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(xx, yy, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (xx - lastX > 34) { txt(ctx, m.label, xx, yy - 10, 11, PAPER, 'center'); lastX = xx; }
  }
  txt(ctx, `— ${match.defs[0].name}`, gx, y + h - 10, 12, match.defs[0].color);
  txt(ctx, `— ${match.defs[1].name}`, gx + gw, y + h - 10, 12, match.defs[1].color, 'right');
}

export function drawResults(ctx, match, t) {
  buttons.length = 0;
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  const wd = match.defs[match.winner], ld = match.defs[1 - match.winner];
  drawPortrait(ctx, wd, 20, 16, 128, 'win', 1);
  bigText(ctx, `${wd.name.split(' ')[0]} WINS!`, 470, 66, 76, wd.color);
  txt(ctx, `${wd.name} · ${wd.title} · ${match.stage.name}`, 470, 132, 17, '#bfae90', 'center', 'normal');
  bigText(ctx, `${match.wins[match.winner]} – ${match.wins[1 - match.winner]}`, 900, 70, 84, PAPER);
  txt(ctx, 'ROUNDS', 900, 132, 14, '#bfae90', 'center');
  ctx.save(); ctx.beginPath(); ctx.rect(1000, 0, 280, 156); ctx.clip();
  drawFighter(ctx, mock(wd, -1, 'win', t), 1150, 150, 64);
  ctx.restore();

  // Stats.
  const sx = 16, sy = 166, sw = 600;
  panel(ctx, sx, sy, sw, 268, 'MATCH STATS', '#5b3a2e');
  txt(ctx, match.defs[0].name, sx + 390, sy + 50, 14, match.defs[0].color, 'right');
  txt(ctx, match.defs[1].name, sx + sw - 12, sy + 50, 14, match.defs[1].color, 'right');
  const [a, b] = match.stats;
  const rows = [['DAMAGE DEALT', a.dmg, b.dmg], ['HITS LANDED', a.hits, b.hits], ['BEST COMBO', a.maxCombo, b.maxCombo], ['COUNTER HITS', a.counters, b.counters], ['BLOCKS', a.blocks, b.blocks], ['CLASHES WON', a.clashWins, b.clashWins], ['SPECIALS', a.specials, b.specials], ['ATTACKS THROWN', a.attacks, b.attacks]];
  rows.forEach(([k, v0, v1], i) => {
    const ry = sy + 76 + i * 24;
    txt(ctx, k, sx + 14, ry, 15, '#bfae90');
    txt(ctx, String(v0), sx + 390, ry, 17, v0 > v1 ? '#ffd34d' : PAPER, 'right');
    txt(ctx, String(v1), sx + sw - 12, ry, 17, v1 > v0 ? '#ffd34d' : PAPER, 'right');
  });

  // Why the loser lost.
  const adv = adviceFor(match);
  const ay = 444;
  panel(ctx, sx, ay, sw, 200, `WHY ${ld.name} LOST · NEXT TIME`, '#a8321e');
  const wrap = (s, x, y, size, color, maxW) => {
    ctx.font = `normal ${size}px ${FONT}`;
    let line = '', yy = y;
    for (const word of s.split(' ')) {
      if (ctx.measureText(line + word).width > maxW) { txt(ctx, line, x, yy, size, color, 'left', 'normal'); line = ''; yy += size + 5; }
      line += word + ' ';
    }
    txt(ctx, line, x, yy, size, color, 'left', 'normal');
    return yy;
  };
  drawPortrait(ctx, ld, sx + 12, ay + 40, 64, 'hurt', 1);
  txt(ctx, 'REASON', sx + 90, ay + 54, 14, '#ff7a5a');
  const yy = wrap(adv.why, sx + 90, ay + 76, 16, PAPER, sw - 110);
  txt(ctx, 'NEXT MOVE', sx + 90, yy + 30, 14, '#6fe0a8');
  wrap(adv.next, sx + 90, yy + 52, 16, PAPER, sw - 110);

  drawGraph(ctx, match, 632, 166, 632, 268);
  drawReplay(ctx, match, 632, 444, 632, 270, t);

  button(ctx, 'rematch', 'REMATCH (ENTER)', 16, 720, 300, 60, true);
  button(ctx, 'select', 'CHARACTERS (ESC)', 330, 720, 300, 60, false);
  button(ctx, 'title', 'TITLE (T)', 644, 720, 200, 60, false);
  scaleLine(ctx, W - 16, 790, 'right', '#ffd34d');
}
