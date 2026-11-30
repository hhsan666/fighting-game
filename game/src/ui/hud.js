// The fight screen: a top bar (portraits, names, HP, INK meter, round stars, clock), the arena
// (stage, fighters, brush trails, sparks and the big-text banners), a side panel that holds every
// number (move list with reach / damage / startup, the CPU state list or frame data), and a bottom
// strip for the event feed or, during a CLASH, the three risk-rated choices.

import { drawStage } from '../world/stages.js';
import { drawDart, drawFighter, drawPortrait, drawTrail } from '../fighters/draw.js';
import { CLASH_CHOICES, CLASH_FRAMES, movePhase, STAGE_W } from '../combat/engine.js';
import { CPU_STATES } from '../ai/cpu.js';
import { HP_MAX, METER_MAX, SLOT_INPUT, SLOTS, SPECIAL_COST } from '../fighters/roster.js';
import { WINS_NEEDED } from '../match/rounds.js';

export const W = 1280, H = 800;
export const ARENA = { x: 0, y: 108, w: 920, h: 548 };
const GROUND = ARENA.y + ARENA.h - 54;
export const PAPER = '#f4ecd8', INK = '#16120e', PANEL = '#201a14';
export const FONT = 'Georgia, "Times New Roman", serif';

export function txt(ctx, s, x, y, size, color = PAPER, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}

/** Brush-style headline: heavy ink outline, coloured fill, slight slant. */
export function bigText(ctx, s, x, y, size, color, scale = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y); ctx.scale(scale, scale); ctx.transform(1, 0, -0.12, 1, 0, 0);
  ctx.font = `900 ${size}px Impact, "Arial Black", ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = size * 0.2; ctx.strokeText(s, 4, 6);
  ctx.strokeStyle = INK; ctx.lineWidth = size * 0.14; ctx.strokeText(s, 0, 0);
  ctx.fillStyle = color; ctx.fillText(s, 0, 0);
  ctx.globalAlpha = alpha * 0.35; ctx.fillStyle = '#ffffff'; ctx.fillText(s, -2, -size * 0.06);
  ctx.restore();
}

export function panel(ctx, x, y, w, h, title, accent = '#c94a2a') {
  ctx.fillStyle = PANEL; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#4a3c2c'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  if (title) {
    ctx.fillStyle = accent; ctx.fillRect(x, y, w, 26);
    txt(ctx, title, x + 10, y + 19, 15, PAPER);
  }
}

export function createHud() {
  const hud = { sparks: [], shake: 0, cam: { x: STAGE_W / 2, s: 140 } };
  hud.onEvent = (type, d) => {
    if (type === 'hit') {
      hud.sparks.push({ x: (d.a.x + d.d.x) / 2 + d.a.facing * 0.2, y: d.d.def.height * (d.mv.height === 'low' ? 0.2 : 0.62), t: 0, color: d.a.def.color, big: d.dmg >= 110 || d.counter });
      hud.shake = d.dmg >= 110 ? 12 : 5;
    } else if (type === 'block') {
      hud.sparks.push({ x: (d.a.x + d.d.x) / 2, y: d.d.def.height * 0.6, t: 0, color: '#9fe8ff', big: false, block: true });
    } else if (type === 'clash') {
      hud.sparks.push({ x: (d.a.x + d.b.x) / 2, y: d.a.def.height * 0.65, t: 0, color: '#9fe8ff', big: true, clash: true });
      hud.shake = 10;
    }
  };

  function camera(fs) {
    const [a, b] = fs;
    const dist = Math.abs(a.x - b.x);
    const top = Math.max(a.y + a.def.height, b.y + b.def.height) + 0.35;
    let s = Math.min(175, Math.max(92, (ARENA.w - 60) / (dist + 3.0)));
    s = Math.min(s, (GROUND - ARENA.y - 14) / top);
    const half = ARENA.w / 2 / s;
    let cx = (a.x + b.x) / 2;
    cx = STAGE_W > half * 2 ? Math.max(half, Math.min(STAGE_W - half, cx)) : STAGE_W / 2;
    hud.cam.s += (s - hud.cam.s) * 0.12;
    hud.cam.x += (cx - hud.cam.x) * 0.15;
  }

  /** Draw the whole fight screen for `match`. */
  hud.draw = (ctx, match, paused) => {
    const fight = match.fight;
    const fs = fight.fighters;
    camera(fs);
    const s = hud.cam.s;
    const shake = hud.shake > 0 ? ((hud.shake-- % 2) ? 1 : -1) * hud.shake * 0.6 : 0;
    const toScreen = (x, y) => [ARENA.x + ARENA.w / 2 + (x - hud.cam.x) * s + shake, GROUND - y * s];

    ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
    drawStage(ctx, match.stage, ARENA.x, ARENA.y, ARENA.w, ARENA.h, hud.cam.x, GROUND, match.frame);
    ctx.save();
    ctx.beginPath(); ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h); ctx.clip();
    // Stage edges.
    for (const ex of [0, STAGE_W]) {
      const [x] = toScreen(ex, 0);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(ex === 0 ? x - 40 : x, ARENA.y, 40, ARENA.h);
    }
    // Attacker drawn last so the blow reads on top.
    const order = fs[0].state === 'attack' && fs[1].state !== 'attack' ? [1, 0] : [0, 1];
    for (const i of order) drawTrail(ctx, fs[i], toScreen, s);
    drawSplats(ctx, toScreen, s);
    for (const i of order) { const [x, y] = toScreen(fs[i].x, 0); drawFighter(ctx, fs[i], x, y, s); }
    for (const d of fight.darts) drawDart(ctx, d, toScreen, s);
    drawSparks(ctx, toScreen, s);
    if (fight.clash) {
      ctx.fillStyle = `rgba(150,230,255,${0.12 + 0.06 * Math.sin(fight.clash.t * 0.3)})`;
      ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    }
    // Special-move callouts: a brush ribbon in the attacker's top corner.
    for (const c of match.callouts) {
      const k = Math.min(1, c.t / 6);
      const fade = c.t > c.life - 10 ? (c.life - c.t) / 10 : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.font = `900 34px Impact, "Arial Black", ${FONT}`;
      const tw = ctx.measureText(c.text).width + 56;
      const left = c.side === 0;
      const x0 = left ? ARENA.x - tw + (tw + 10) * k : ARENA.x + ARENA.w + tw - (tw + 10) * k - tw;
      const y0 = ARENA.y + 6;
      ctx.fillStyle = c.color; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + tw, y0); ctx.lineTo(x0 + tw - 18, y0 + 52); ctx.lineTo(x0 - 18, y0 + 52); ctx.closePath();
      ctx.fill(); ctx.stroke();
      txt(ctx, 'SPECIAL', x0 + 18, y0 + 14, 11, INK);
      bigText(ctx, c.text, x0 + tw / 2 - 6, y0 + 31, 34, PAPER);
      ctx.restore();
    }
    // Big-text banners (upper arena, above the fighters' heads).
    let by = ARENA.y + 100;
    for (const b of match.banners) {
      const k = Math.min(1, b.t / 8);
      const fade = b.t > b.life - 12 ? (b.life - b.t) / 12 : 1;
      bigText(ctx, b.text, ARENA.x + ARENA.w / 2, by, Math.min(b.size, 1400 / Math.max(4, b.text.length)), b.color, 1.6 - 0.6 * k, fade);
      if (b.sub) bigText(ctx, b.sub, ARENA.x + ARENA.w / 2, by + b.size * 0.62, 30, PAPER, 1, fade);
      by += b.size * 0.75 + (b.sub ? 34 : 0);
    }
    ctx.restore();

    topBar(ctx, match);
    sidePanel(ctx, match);
    bottomStrip(ctx, match);
    if (paused) {
      ctx.fillStyle = 'rgba(10,8,6,0.72)'; ctx.fillRect(0, 0, W, H);
      bigText(ctx, 'PAUSED', W / 2, 330, 110, PAPER);
      txt(ctx, 'ENTER / P: resume      ESC: quit to character select', W / 2, 430, 24, PAPER, 'center');
    }
  };

  /** Big hits fling an ink splat in the attacker's colour behind both fighters. */
  function drawSplats(ctx, toScreen, s) {
    for (const sp of hud.sparks) {
      if (!sp.big || sp.block) continue;
      const [x, y] = toScreen(sp.x, sp.y);
      const r = 1.6 * s * (0.35 + sp.t / 22);
      ctx.save();
      ctx.fillStyle = sp.color; ctx.globalAlpha = (1 - sp.t / 22) * 0.85;
      ctx.beginPath();
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const rr = r * (i % 2 ? 0.42 : 0.7 + 0.28 * Math.sin(i * 7.3 + sp.x * 10));
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill();
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + sp.x, d = r * (1.0 + 0.35 * Math.sin(i * 3.1));
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.05 + 0.03 * (i % 3)), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawSparks(ctx, toScreen, s) {
    for (const sp of hud.sparks) sp.t++;
    hud.sparks = hud.sparks.filter((sp) => sp.t < 22);
    for (const sp of hud.sparks) {
      const [x, y] = toScreen(sp.x, sp.y);
      const r = (sp.big ? 1.1 : 0.6) * s * (0.3 + sp.t / 22);
      ctx.save();
      ctx.globalAlpha = 1 - sp.t / 22;
      ctx.strokeStyle = sp.color; ctx.lineWidth = sp.big ? 9 : 5; ctx.lineCap = 'round';
      const n = sp.big ? 12 : 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + sp.x;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke();
      }
      ctx.fillStyle = sp.block ? '#dff6ff' : '#fff6dc';
      ctx.beginPath(); ctx.arc(x, y, r * 0.3 * (1 - sp.t / 22), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  return hud;
}

function topBar(ctx, match) {
  const fs = match.fight.fighters;
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, ARENA.y);
  for (let i = 0; i < 2; i++) {
    const f = fs[i];
    const left = i === 0;
    const px = left ? 10 : W - 94;
    drawPortrait(ctx, f.def, px, 10, 84, f.hp < HP_MAX * 0.25 ? 'hurt' : 'calm', left ? 1 : -1);
    const bx = left ? 104 : W / 2 + 64, bw = W / 2 - 64 - 104;
    txt(ctx, `${i === 0 ? 'P1' : match.mode === 'cpu' ? 'CPU' : match.mode === 'training' ? 'DUMMY' : 'P2'}  ${f.def.name}`, left ? bx : bx + bw, 26, 19, f.def.color, left ? 'left' : 'right');
    // HP bar (drains toward the clock).
    ctx.fillStyle = '#3a0f0a'; ctx.fillRect(bx, 34, bw, 28);
    const frac = f.hp / HP_MAX;
    const g = ctx.createLinearGradient(0, 34, 0, 62);
    g.addColorStop(0, frac > 0.3 ? '#ffe28a' : '#ff8a5a'); g.addColorStop(1, frac > 0.3 ? '#e0a020' : '#c8301a');
    ctx.fillStyle = g;
    const fw = bw * frac;
    ctx.fillRect(left ? bx + bw - fw : bx, 34, fw, 28);
    ctx.strokeStyle = PAPER; ctx.lineWidth = 2; ctx.strokeRect(bx, 34, bw, 28);
    txt(ctx, `HP ${f.hp}`, left ? bx + 8 : bx + bw - 8, 55, 16, frac >= 0.97 ? INK : PAPER, left ? 'left' : 'right');
    // INK meter.
    const mw = 250, mx = left ? bx : bx + bw - mw;
    ctx.fillStyle = '#10213a'; ctx.fillRect(mx, 70, mw, 14);
    ctx.fillStyle = f.meter >= SPECIAL_COST ? '#5fd0ff' : '#3f7fb0';
    ctx.fillRect(left ? mx : mx + mw - mw * f.meter / METER_MAX, 70, mw * f.meter / METER_MAX, 14);
    ctx.strokeStyle = '#8fc8ff'; ctx.strokeRect(mx, 70, mw, 14);
    ctx.beginPath(); ctx.moveTo(mx + mw / 2, 70); ctx.lineTo(mx + mw / 2, 84); ctx.stroke();
    txt(ctx, `INK ${f.meter}${f.meter >= SPECIAL_COST ? '  SPECIAL READY' : ''}`, left ? mx + mw + 10 : mx - 10, 83, 14, '#8fc8ff', left ? 'left' : 'right');
    // Round stars.
    for (let k = 0; k < WINS_NEEDED; k++) {
      const sx = left ? W / 2 - 84 - k * 26 : W / 2 + 84 + k * 26;
      star(ctx, sx, 92, 10, k < match.wins[i] ? '#ffd34d' : '#3a3026');
    }
  }
  // Clock.
  ctx.fillStyle = '#2b231a'; ctx.beginPath(); ctx.arc(W / 2, 46, 40, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c94a2a'; ctx.lineWidth = 4; ctx.stroke();
  const secs = match.mode === 'training' ? '∞' : String(Math.ceil(match.timer / 60));
  txt(ctx, secs, W / 2, 62, 44, PAPER, 'center');
  txt(ctx, `ROUND ${match.round}`, W / 2, 101, 13, '#bfae90', 'center');
}

function star(ctx, x, y, r, color) {
  ctx.fillStyle = color; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
}

function moveTable(ctx, f, x, y, w, label) {
  panel(ctx, x, y, w, 196, `${label} · ${f.def.name}`, f.def.color);
  txt(ctx, 'MOVE', x + 10, y + 44, 12, '#bfae90');
  txt(ctx, 'REACH', x + 196, y + 44, 12, '#bfae90', 'right');
  txt(ctx, 'DMG', x + 246, y + 44, 12, '#bfae90', 'right');
  txt(ctx, 'START', x + w - 10, y + 44, 12, '#bfae90', 'right');
  const maxReach = 3.0;
  SLOTS.forEach((slot, i) => {
    const mv = f.def.moves[slot];
    const ry = y + 52 + i * 28;
    const live = f.slot === slot && f.move;
    if (live) { ctx.fillStyle = f.def.color; ctx.fillRect(x + 4, ry, w - 8, 26); }
    txt(ctx, mv.name, x + 10, ry + 13, 14, live ? INK : PAPER);
    txt(ctx, SLOT_INPUT[slot], x + 10, ry + 24, 9, live ? INK : '#9c8b70', 'left', 'normal');
    // Reach bar: the same metres the brush trail draws.
    ctx.fillStyle = live ? 'rgba(0,0,0,0.3)' : '#3a3026'; ctx.fillRect(x + 130, ry + 16, 66, 5);
    ctx.fillStyle = live ? INK : f.def.color; ctx.fillRect(x + 130, ry + 16, 66 * Math.min(1, mv.reach / maxReach), 5);
    txt(ctx, `${mv.reach.toFixed(1)}m`, x + 196, ry + 13, 13, live ? INK : PAPER, 'right');
    txt(ctx, String(mv.dmg), x + 246, ry + 18, 14, live ? INK : PAPER, 'right');
    txt(ctx, `${mv.startup}f`, x + w - 10, ry + 18, 14, live ? INK : PAPER, 'right');
  });
}

function sidePanel(ctx, match) {
  const x = ARENA.w + 8, y = ARENA.y, w = W - x - 8;
  ctx.fillStyle = INK; ctx.fillRect(ARENA.w, ARENA.y, W - ARENA.w, ARENA.h);
  const [a, b] = match.fight.fighters;
  moveTable(ctx, a, x, y, w, 'P1 MOVES');
  if (match.mode === 'cpu') {
    const py = y + 204;
    panel(ctx, x, py, w, ARENA.h - 204, 'CPU BRAIN · P2 STATE', '#3557b5');
    CPU_STATES.forEach((st, i) => {
      const ry = py + 34 + i * 40;
      const on = match.cpu.state === st.id;
      ctx.fillStyle = on ? '#ffd34d' : '#2b231a'; ctx.fillRect(x + 8, ry, w - 16, 34);
      if (on) { ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(x + 14, ry + 9); ctx.lineTo(x + 26, ry + 17); ctx.lineTo(x + 14, ry + 25); ctx.fill(); }
      txt(ctx, st.id, x + 34, ry + 23, on ? 19 : 16, on ? INK : PAPER);
      txt(ctx, st.note, x + w - 16, ry + 22, 12, on ? INK : '#9c8b70', 'right', 'normal');
    });
    const hy = py + 34 + 7 * 40 + 6;
    txt(ctx, 'RECENT: ' + match.cpu.history.slice(-4).join(' › '), x + 10, hy + 12, 11, '#9c8b70', 'left', 'normal');
  } else if (match.mode === 'training') {
    const py = y + 204;
    panel(ctx, x, py, w, ARENA.h - 204, 'FRAME DATA · LAST MOVE', '#25a06c');
    const f = a;
    const mv = f.move ?? (f.lastMoveUsed ? f.def.moves[f.lastMoveUsed] : null);
    if (mv) {
      txt(ctx, mv.name.toUpperCase(), x + 12, py + 58, 22, a.def.color);
      const rows = [['STARTUP', `${mv.startup}f`], ['ACTIVE', `${mv.active}f`], ['RECOVERY', `${mv.recovery}f`], ['REACH', `${mv.reach.toFixed(1)} m`], ['DAMAGE', mv.dmg], ['HITSTUN', `${mv.hitstun}f`], ['ON HIT', `${mv.hitstun - mv.recovery >= 0 ? '+' : ''}${mv.hitstun - mv.recovery}f`], ['HEIGHT', mv.height.toUpperCase()]];
      rows.forEach(([k, v], i) => { txt(ctx, k, x + 12, py + 92 + i * 30, 15, '#bfae90'); txt(ctx, String(v), x + w - 12, py + 92 + i * 30, 17, PAPER, 'right'); });
      const ph = movePhase(f);
      if (ph) txt(ctx, `NOW: ${ph.toUpperCase()} (${f.moveT}f)`, x + 12, py + 340, 15, '#ffd34d');
    } else txt(ctx, 'Press LIGHT, HEAVY or SPECIAL', x + 12, py + 60, 15, PAPER, 'left', 'normal');
  } else {
    moveTable(ctx, b, x, y + 204, w, 'P2 MOVES');
    const py = y + 408;
    panel(ctx, x, py, w, ARENA.h - 408, 'MATCH', '#5b3a2e');
    txt(ctx, `${match.stage.name} · ${match.stage.time}`, x + 12, py + 50, 15, PAPER);
    txt(ctx, `HITS ${match.stats[0].hits} – ${match.stats[1].hits}`, x + 12, py + 78, 15, PAPER);
    txt(ctx, `BEST COMBO ${match.stats[0].maxCombo} – ${match.stats[1].maxCombo}`, x + 12, py + 104, 15, PAPER);
    txt(ctx, `CLASHES WON ${match.stats[0].clashWins} – ${match.stats[1].clashWins}`, x + 12, py + 130, 15, PAPER);
  }
}

function bottomStrip(ctx, match) {
  const y = ARENA.y + ARENA.h + 6, h = H - y - 6;
  ctx.fillStyle = INK; ctx.fillRect(0, y - 6, W, H - y + 6);
  const clash = match.fight.clash;
  if (clash) {
    panel(ctx, 8, y, W - 16, h, `CLASH! CHOOSE — ${Math.max(0, Math.ceil((CLASH_FRAMES - clash.t) / 60))}s   (P1: F / G / H   P2: , . / )`, '#2a7fa0');
    const cw = (W - 40) / 3;
    CLASH_CHOICES.forEach((c, i) => {
      const cx = 16 + i * (cw + 4), cy = y + 32;
      const risk = c.id === 'parry' ? '#c8301a' : c.id === 'back' ? '#25a06c' : '#d39a22';
      ctx.fillStyle = '#2b231a'; ctx.fillRect(cx, cy, cw, h - 40);
      ctx.fillStyle = risk; ctx.fillRect(cx, cy, 10, h - 40);
      txt(ctx, `${i + 1}  ${c.label}`, cx + 22, cy + 32, 26, PAPER);
      txt(ctx, c.risk, cx + cw - 12, cy + 30, 18, risk === '#25a06c' ? '#6fe0a8' : risk === '#c8301a' ? '#ff7a5a' : '#ffd34d', 'right');
      txt(ctx, `${c.key} · ${c.note}`, cx + 22, cy + 58, 14, '#bfae90', 'left', 'normal');
      for (let p = 0; p < 2; p++) {
        if (clash.choice[p] === c.id) txt(ctx, p === 0 ? 'P1 ✔' : (match.mode === 'cpu' ? 'CPU ✔' : 'P2 ✔'), cx + cw - 12 - p * 70, cy + 58, 15, '#ffd34d', 'right');
      }
    });
    return;
  }
  panel(ctx, 8, y, 640, h, 'FIGHT LOG', '#5b3a2e');
  match.feed.forEach((e, i) => txt(ctx, e.text, 20, y + 46 + i * 19, 15, i === 0 ? e.color : '#9c8b70', 'left', i === 0 ? 'bold' : 'normal'));
  panel(ctx, 656, y, W - 664, h, 'CONTROLS', '#3a3026');
  const lines = [
    'P1  A/D move  W jump  S crouch  F light  G heavy  H special',
    'P2  ←/→ move  ↑ jump  ↓ crouch  ,  light  .  heavy  /  special',
    'Hold BACK to block (BACK+DOWN for lows). Chain LIGHT › DOWN+LIGHT › HEAVY › SPECIAL on hit.',
    'Two blows meeting = CLASH: pick a risk.   ESC pause',
  ];
  lines.forEach((l, i) => txt(ctx, l, 668, y + 46 + i * 21, 13, PAPER, 'left', i < 2 ? 'bold' : 'normal'));
}
