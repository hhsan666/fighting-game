// The fight itself: two fighters, their states, hitboxes and hurtboxes, and what happens when a
// move connects, is blocked, or meets the other move head-on (a CLASH, which opens the risk menu).
// Everything advances in fixed 1/60 s frames; positions are metres, x along the stage, y up.

import { HP_MAX, METER_MAX, SPECIAL_COST, SLOT_AIR, SLOT_HEAVY, SLOT_JAB, SLOT_SPECIAL, SLOT_SWEEP } from '../fighters/roster.js';

export const GRAVITY = 30;
export const STAGE_W = 11;
const BODY_HALF = 0.32;

/** Fighter states the HUD and the renderer read. */
export const ST = { IDLE: 'idle', WALK: 'walk', CROUCH: 'crouch', JUMP: 'jump', ATTACK: 'attack', HIT: 'hit', BLOCK: 'block', DOWN: 'down', KO: 'ko', WIN: 'win' };

export function createFighter(def, side) {
  return {
    def, side,
    x: side === 0 ? STAGE_W / 2 - 1.8 : STAGE_W / 2 + 1.8,
    y: 0, vx: 0, vy: 0,
    facing: side === 0 ? 1 : -1,
    hp: HP_MAX, meter: 0,
    state: ST.IDLE, t: 0,
    move: null, slot: null, moveT: 0, hasHit: false, whiffed: false,
    stun: 0, combo: 0, comboDmg: 0, blocking: false, crouching: false,
    buffer: null, bufferT: 0,
    flash: 0, invuln: 0, downT: 0,
    lastMoveUsed: null,
  };
}

export function resetFighter(f) {
  Object.assign(f, createFighter(f.def, f.side), { meter: f.meter });
}

/** Phase of the current move: startup, active or recovery. */
export function movePhase(f) {
  if (!f.move) return null;
  const mv = f.move;
  if (f.moveT < mv.startup) return 'startup';
  if (f.moveT < mv.startup + mv.active) return 'active';
  return 'recovery';
}

/** Vertical band of a move's hitbox, by its height class (metres above the floor). */
function band(f, mv) {
  const h = f.def.height;
  if (mv.height === 'low') return [0, 0.55];
  if (mv.height === 'over') return [f.y + 0.1, f.y + h * 0.75];
  return [h * 0.35, h * 0.85];
}

/** The hitbox of the fighter's active move, or null. */
export function hitbox(f) {
  if (movePhase(f) !== 'active' || f.move.projectile) return null;
  const front = f.x + f.facing * BODY_HALF;
  const end = front + f.facing * f.move.reach;
  const [y0, y1] = band(f, f.move);
  return { x0: Math.min(front, end), x1: Math.max(front, end), y0, y1 };
}

export function hurtbox(f) {
  const h = f.crouching ? f.def.height * 0.62 : f.def.height;
  return { x0: f.x - BODY_HALF, x1: f.x + BODY_HALF, y0: f.y, y1: f.y + h };
}

const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

function canAct(f) {
  return f.state === ST.IDLE || f.state === ST.WALK || f.state === ST.CROUCH;
}

function pickSlot(f, pad) {
  if (pad.pressed.special) return SLOT_SPECIAL;
  if (f.y > 0.05 && (pad.pressed.light || pad.pressed.heavy)) return SLOT_AIR;
  if (pad.pressed.light) return pad.down ? SLOT_SWEEP : SLOT_JAB;
  if (pad.pressed.heavy) return pad.down ? SLOT_SWEEP : SLOT_HEAVY;
  return null;
}

function startMove(f, slot, fight) {
  const mv = f.def.moves[slot];
  if (slot === SLOT_SPECIAL) {
    if (!fight.training && f.meter < SPECIAL_COST) return false;
    if (!fight.training) f.meter -= SPECIAL_COST;
  }
  f.state = ST.ATTACK; f.move = mv; f.slot = slot; f.moveT = 0; f.hasHit = false; f.whiffed = false;
  f.lastMoveUsed = slot;
  if (slot !== SLOT_AIR) f.vx = 0;
  fight.emit('attack', { f, slot, mv });
  return true;
}

/** One frame of one fighter's own control and movement (no contact with the other yet). */
function control(f, o, pad, fight) {
  f.downT = f.state === ST.DOWN || f.state === ST.KO ? f.downT + 1 : 0;
  if (f.flash > 0) f.flash--;
  if (f.invuln > 0) f.invuln--;
  const back = f.facing === 1 ? pad.left : pad.right;
  const fwd = f.facing === 1 ? pad.right : pad.left;
  const slot = pickSlot(f, pad);
  if (slot) { f.buffer = slot; f.bufferT = 8; } else if (f.bufferT > 0 && --f.bufferT === 0) f.buffer = null;

  f.t++;
  switch (f.state) {
    case ST.HIT:
    case ST.BLOCK:
      if (--f.stun <= 0) { f.state = ST.IDLE; f.combo = 0; o.combo = 0; o.comboDmg = 0; }
      f.vx *= 0.82;
      break;
    case ST.DOWN:
      f.vx *= 0.85;
      if (--f.stun <= 0) { f.state = ST.IDLE; f.invuln = 12; o.combo = 0; o.comboDmg = 0; }
      break;
    case ST.KO:
    case ST.WIN:
      f.vx *= 0.9;
      break;
    case ST.ATTACK: {
      f.moveT++;
      const mv = f.move;
      if (mv.dash && movePhase(f) !== 'recovery') f.vx = f.facing * mv.dash;
      else if (f.y <= 0) f.vx *= 0.7;
      if (mv.projectile && f.moveT === mv.startup) fight.spawnDart(f);
      const total = mv.startup + mv.active + mv.recovery;
      // Cancels: a move that touched (hit or block) may chain into a higher-level move during recovery.
      if (f.hasHit && f.buffer && movePhase(f) !== 'startup') {
        const next = f.def.moves[f.buffer];
        if (f.buffer !== SLOT_AIR && next.level > mv.level && startMove(f, f.buffer, fight)) { f.buffer = null; break; }
      }
      if (f.moveT >= total) {
        if (!f.hasHit) f.whiffed = true;
        f.state = f.y > 0 ? ST.JUMP : ST.IDLE; f.move = null; f.slot = null;
      }
      break;
    }
    case ST.JUMP:
      if (f.buffer === SLOT_AIR) { startMove(f, SLOT_AIR, fight); f.buffer = null; }
      break;
    default: {
      f.crouching = pad.down && f.y <= 0;
      f.blocking = back && !pad.up;
      if (f.buffer && f.buffer !== SLOT_AIR) {
        if (startMove(f, f.buffer, fight)) { f.buffer = null; f.crouching = false; break; }
        f.buffer = null;
      }
      if (pad.up && f.y <= 0) {
        f.vy = f.def.jump; f.vx = (fwd ? 1 : back ? -1 : 0) * f.facing * f.def.walk * 1.1;
        f.state = ST.JUMP; f.crouching = false;
        fight.emit('jump', { f });
      } else if (f.crouching) {
        f.state = ST.CROUCH; f.vx = 0;
      } else if (fwd || back) {
        f.state = ST.WALK; f.vx = (fwd ? 1 : -0.8) * f.facing * f.def.walk;
      } else {
        f.state = ST.IDLE; f.vx = 0;
      }
    }
  }
  if (f.state !== ST.IDLE && f.state !== ST.WALK && f.state !== ST.CROUCH) {
    f.blocking = f.state === ST.BLOCK ? f.blocking : false;
  }

  // Physics.
  const dt = 1 / 60;
  f.x += f.vx * dt;
  if (f.y > 0 || f.vy > 0) {
    f.vy -= GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y <= 0) {
      f.y = 0; f.vy = 0;
      if (f.state === ST.JUMP) f.state = ST.IDLE;
      if (f.state === ST.ATTACK && f.slot === SLOT_AIR) { f.state = ST.IDLE; f.move = null; f.slot = null; }
      fight.emit('land', { f });
    }
  }
  f.x = Math.max(0.4, Math.min(STAGE_W - 0.4, f.x));
}

/** Apply a hit of `mv` from attacker a to defender d. */
function connect(a, d, mv, fight, fromDart = false, slot = a.slot) {
  if (d.invuln > 0 || d.state === ST.KO || d.state === ST.DOWN) return;
  const towardA = Math.sign(a.x - d.x) || -d.facing;
  const holdingBack = d.blocking && d.facing === towardA;
  const canBlock = (d.state === ST.IDLE || d.state === ST.WALK || d.state === ST.CROUCH || d.state === ST.BLOCK) && d.y <= 0;
  const lowOk = mv.height !== 'low' || d.crouching;
  const overOk = mv.height !== 'over' || !d.crouching;
  if (!fromDart) a.hasHit = true;
  if (holdingBack && canBlock && lowOk && overOk) {
    d.state = ST.BLOCK; d.stun = mv.blockstun; d.vx = -towardA * mv.push * 3;
    d.meter = Math.min(METER_MAX, d.meter + 4);
    a.meter = Math.min(METER_MAX, a.meter + 3);
    if (!fight.training) d.hp = Math.max(1, d.hp - Math.round(mv.dmg * 0.08));
    fight.emit('block', { a, d, mv });
    return;
  }
  const counter = d.state === ST.ATTACK && movePhase(d) === 'startup';
  if (d.state === ST.HIT || d.state === ST.DOWN) a.combo++; else { a.combo = 1; a.comboDmg = 0; }
  const scale = Math.max(0.45, 1 - 0.1 * (a.combo - 1));
  let dmg = Math.round(mv.dmg * scale * (counter ? 1.3 : 1));
  if (fight.training) d.hp = Math.max(1, d.hp - dmg); else d.hp = Math.max(0, d.hp - dmg);
  a.comboDmg += dmg;
  a.meter = Math.min(METER_MAX, a.meter + Math.round(mv.dmg * 0.12));
  d.meter = Math.min(METER_MAX, d.meter + Math.round(mv.dmg * 0.06));
  d.move = null; d.slot = null; d.crouching = false;
  d.flash = 8;
  const knock = mv.knockdown || d.hp === 0;
  if (knock) {
    d.state = d.hp === 0 ? ST.KO : ST.DOWN; d.stun = 46; d.vx = -towardA * (2.6 + mv.push * 2); d.vy = 4.5; d.y = Math.max(d.y, 0.01);
  } else {
    d.state = ST.HIT; d.stun = mv.hitstun + (counter ? 8 : 0); d.vx = -towardA * mv.push * 3;
    if (d.y > 0) { d.vy = 3; }
  }
  fight.hitstop = mv.dmg >= 120 || counter ? 9 : 5;
  fight.emit('hit', { a, d, mv, slot, dmg, counter, combo: a.combo, ko: d.hp === 0 });
}

export function createFight(defs, opts) {
  const fighters = [createFighter(defs[0], 0), createFighter(defs[1], 1)];
  const listeners = [];
  const fight = {
    fighters,
    darts: [],
    hitstop: 0,
    training: !!opts.training,
    clash: null,
    frame: 0,
    on: (fn) => listeners.push(fn),
    emit(type, data) { for (const fn of listeners) fn(type, data); },
    spawnDart(f) {
      fight.darts.push({ owner: f, x: f.x + f.facing * 0.6, y: f.def.height * 0.62, vx: f.facing * f.move.projectile, mv: f.move, life: 50 });
    },
    resetPositions() {
      for (const f of fighters) resetFighter(f);
      fight.darts.length = 0; fight.clash = null; fight.hitstop = 0;
    },
    /** One fixed frame. `pads` are the two players' pads (keyboard or CPU). */
    step(pads) {
      fight.frame++;
      if (fight.clash) return;
      if (fight.hitstop > 0) {
        // Presses during hit-stop are kept in the buffer, so a cancel typed on the impact still comes out.
        fighters.forEach((f, i) => { const slot = pickSlot(f, pads[i]); if (slot) { f.buffer = slot; f.bufferT = 10; } });
        fight.hitstop--;
        return;
      }
      const [a, b] = fighters;
      for (const f of fighters) {
        const o = f === a ? b : a;
        if (f.state === ST.IDLE || f.state === ST.WALK || f.state === ST.CROUCH) f.facing = o.x >= f.x ? 1 : -1;
      }
      control(a, b, pads[0], fight);
      control(b, a, pads[1], fight);
      // Push boxes: bodies never overlap.
      const gap = Math.abs(a.x - b.x);
      const minGap = BODY_HALF * 2 + 0.06;
      if (gap < minGap && Math.abs(a.y - b.y) < 1.2) {
        const push = (minGap - gap) / 2;
        const dir = a.x <= b.x ? -1 : 1;
        a.x += dir * push; b.x -= dir * push;
      }
      // Two active hitboxes meeting: CLASH (only once per pair of moves).
      const ha = hitbox(a), hb = hitbox(b);
      if (ha && hb && overlap(ha, hb) && !a.hasHit && !b.hasHit && !fight.training) {
        a.hasHit = true; b.hasHit = true;
        fight.clash = { t: 0, choice: [null, null], x: (a.x + b.x) / 2, y: (ha.y0 + ha.y1) / 2 };
        fight.emit('clash', { a, b });
        return;
      }
      // Both blows can land on the same frame (a trade): each uses the move it had when the frame
      // began, since the first hit clears the other fighter's move.
      const moves = [[a, b, ha, a.move, a.slot], [b, a, hb, b.move, b.slot]];
      const lands = moves.map(([f, o, h, mv]) => !!(h && mv && !f.hasHit && overlap(h, hurtbox(o))));
      moves.forEach(([f, o, , mv, slot], i) => { if (lands[i]) connect(f, o, mv, fight, false, slot); });
      for (const d of fight.darts) {
        d.x += d.vx / 60; d.life--;
        const o = d.owner === a ? b : a;
        const box = { x0: d.x - 0.25, x1: d.x + 0.25, y0: d.y - 0.2, y1: d.y + 0.2 };
        if (overlap(box, hurtbox(o)) && o.invuln === 0) { connect(d.owner, o, d.mv, fight, true, 'special'); d.life = 0; }
      }
      fight.darts = fight.darts.filter((d) => d.life > 0 && d.x > -1 && d.x < STAGE_W + 1);
    },
  };
  return fight;
}

/** The clash menu: each choice's label, risk and what it costs. */
export const CLASH_CHOICES = [
  { id: 'parry', key: 'LIGHT', label: 'PARRY', risk: 'RISK 70%', note: '30% to steal a counter' },
  { id: 'back', key: 'HEAVY', label: 'STEP BACK', risk: 'SAFE', note: 'hop out, no damage' },
  { id: 'burst', key: 'SPECIAL', label: 'INK BURST', risk: 'RISK 10% · 50 INK', note: 'blast through for 120' },
];
export const CLASH_FRAMES = 150;

/** Resolve a clash once both players chose (or time ran out). Returns lines for the event feed. */
export function resolveClash(fight, rng) {
  const [a, b] = fight.fighters;
  const ch = fight.clash.choice.map((c) => c ?? 'back');
  const out = [];
  const can = (f, c) => c !== 'burst' || f.meter >= SPECIAL_COST || fight.training;
  for (let i = 0; i < 2; i++) if (!can(fight.fighters[i], ch[i])) ch[i] = 'back';
  const parryOk = ch.map((c) => c === 'parry' && rng() < 0.3);
  const res = [null, null];
  for (let i = 0; i < 2; i++) {
    const me = fight.fighters[i], them = fight.fighters[1 - i];
    if (ch[i] === 'burst') me.meter -= SPECIAL_COST;
    if (ch[i] === 'back') { me.vx = -me.facing * 5; me.state = ST.IDLE; }
    void them;
  }
  for (let i = 0; i < 2; i++) {
    const me = fight.fighters[i], them = fight.fighters[1 - i];
    const mine = ch[i], theirs = ch[1 - i];
    if (mine === 'burst' && theirs !== 'burst' && !parryOk[1 - i]) {
      res[i] = 'win';
      them.hp = Math.max(fight.training ? 1 : 0, them.hp - 120);
      them.state = them.hp === 0 ? ST.KO : ST.DOWN; them.stun = 40; them.vx = -them.facing * 4; them.vy = 4; them.y = 0.01;
      out.push(`${me.def.name} INK BURST wins the clash (-120)`);
    } else if (mine === 'parry') {
      if (parryOk[i]) {
        res[i] = 'win';
        them.state = ST.HIT; them.stun = 42; them.move = null; them.flash = 8;
        out.push(`${me.def.name} PARRY lands (30% roll)`);
      } else if (theirs !== 'back') {
        res[i] = 'lose';
        me.hp = Math.max(fight.training ? 1 : 0, me.hp - 80);
        me.state = me.hp === 0 ? ST.KO : ST.HIT; me.stun = 24; me.move = null; me.flash = 8;
        out.push(`${me.def.name} PARRY fails (-80)`);
      } else {
        out.push(`${me.def.name} PARRY misses: nobody there`);
      }
    }
  }
  if (out.length === 0) out.push('Both step back from the clash');
  for (const f of fight.fighters) {
    if (f.state === ST.ATTACK) { f.state = ST.IDLE; f.move = null; f.slot = null; }
  }
  fight.clash = null;
  fight.emit('clashEnd', { ch, res, lines: out });
  return out;
}
