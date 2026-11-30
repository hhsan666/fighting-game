// The CPU brain: a seven-state machine that reads the distance, the other fighter's move phase and
// its own reach table, then presses the same pad buttons a player would. The HUD lists the states
// and lights the current one, so the player can see what the CPU is thinking.

import { emptyPad } from '../input/keys.js';
import { movePhase, ST } from '../combat/engine.js';
import { SLOT_HEAVY, SLOT_JAB, SLOT_SPECIAL, SLOT_SWEEP, SPECIAL_COST } from '../fighters/roster.js';

export const CPU_STATES = [
  { id: 'OBSERVE', note: 'read the gap' },
  { id: 'APPROACH', note: 'walk / jump in' },
  { id: 'POKE', note: 'tip of best reach' },
  { id: 'GUARD', note: 'hold back' },
  { id: 'PUNISH', note: 'hit their recovery' },
  { id: 'COMBO', note: 'chain on hit' },
  { id: 'RETREAT', note: 'low HP, make space' },
];

export function createCpu(rng, level = 0.75) {
  const brain = { state: 'OBSERVE', hold: 0, plan: null, lastStateT: 0, history: [] };
  const setState = (s) => {
    if (brain.state !== s) { brain.state = s; brain.history.push(s); if (brain.history.length > 6) brain.history.shift(); }
  };

  /** The pad for fighter `me` against `them` this frame. */
  brain.think = (me, them) => {
    const pad = emptyPad();
    const dist = Math.abs(them.x - me.x) - 0.64;
    const fwd = me.facing === 1 ? 'right' : 'left';
    const back = me.facing === 1 ? 'left' : 'right';
    const press = (b) => { pad[b] = true; pad.pressed[b] = true; };
    const fits = (slot) => me.def.moves[slot].reach >= dist - 0.05;
    if (me.state === ST.KO || me.state === ST.WIN) return pad;

    // Chain on hit regardless of the reaction timer.
    if (me.state === ST.ATTACK && me.hasHit && them.state === ST.HIT) {
      setState('COMBO');
      const next = { jab: SLOT_SWEEP, sweep: SLOT_HEAVY, heavy: SLOT_SPECIAL }[me.slot];
      if (next && rng() < level && me.moveT > me.move.startup + 1) {
        if (next === SLOT_SPECIAL && me.meter < SPECIAL_COST) return pad;
        if (next === SLOT_SWEEP) { pad.down = true; press('light'); } else if (next === SLOT_HEAVY) press('heavy'); else press('special');
      }
      return pad;
    }
    if (me.state !== ST.IDLE && me.state !== ST.WALK && me.state !== ST.CROUCH && me.state !== ST.BLOCK) return pad;

    // Reactions that skip the decision timer: read each new attack once and guard it (chance
    // `level`), then punish it as soon as it is recovering.
    const phaseNow = movePhase(them);
    if (them.state === ST.ATTACK && them.move) {
      if (brain.read !== them.move || them.moveT < brain.readT) {
        brain.read = them.move;
        if (phaseNow !== 'recovery' && dist < them.move.reach + 0.5 && rng() < level) {
          setState('GUARD');
          brain.hold = Math.max(4, them.move.startup + them.move.active + 6 - them.moveT);
          brain.plan = null;
        }
      }
      brain.readT = them.moveT;
      if (phaseNow === 'recovery' && brain.state === 'GUARD' && me.state !== ST.BLOCK) {
        setState('PUNISH'); brain.hold = 10; brain.plan = null;
      }
    } else brain.read = null;

    if (brain.hold > 0) brain.hold--;
    else {
      brain.hold = Math.round(6 + rng() * 10 * (1.4 - level));
      const theirPhase = movePhase(them);
      const theirReach = them.move ? them.move.reach : 0;
      if (them.state === ST.ATTACK && theirPhase !== 'recovery' && dist < theirReach + 0.4 && rng() < level) setState('GUARD');
      else if (them.state === ST.ATTACK && theirPhase === 'recovery' && rng() < level) setState('PUNISH');
      else if ((them.state === ST.HIT || them.state === ST.DOWN) && dist < 1.2) setState('OBSERVE');
      else if (me.hp < 300 && dist < 1.2 && rng() < 0.5) setState('RETREAT');
      else if (dist > me.def.moves.heavy.reach + 0.6) setState(rng() < 0.85 ? 'APPROACH' : 'OBSERVE');
      else if (rng() < 0.6) setState('POKE');
      else setState(rng() < 0.5 ? 'OBSERVE' : 'APPROACH');
      brain.plan = null;
    }

    switch (brain.state) {
      case 'APPROACH':
        pad[fwd] = true;
        if (rng() < 0.012) press('up');
        break;
      case 'GUARD':
        pad[back] = true;
        if (them.move && them.move.height === 'low') pad.down = true;
        break;
      case 'RETREAT':
        pad[back] = true;
        if (rng() < 0.02) press('up');
        break;
      case 'PUNISH': {
        if (brain.plan === 'fired') break; // one punish per decision; the state stays lit while it lands
        const order = me.meter >= SPECIAL_COST ? [SLOT_SPECIAL, SLOT_JAB, SLOT_SWEEP, SLOT_HEAVY] : [SLOT_JAB, SLOT_SWEEP, SLOT_HEAVY];
        const slot = order.find(fits);
        if (slot) { fire(slot, pad, press); brain.hold = 10; brain.plan = 'fired'; } else pad[fwd] = true;
        break;
      }
      case 'POKE': {
        if (brain.plan === 'fired') break;
        // The move whose reach best matches the gap (the tip of the longest one that still lands).
        const slots = [SLOT_HEAVY, SLOT_SWEEP, SLOT_JAB].filter(fits);
        if (slots.length) {
          const slot = slots[Math.floor(rng() * slots.length)];
          fire(slot, pad, press);
          brain.hold = 14;
          brain.plan = 'fired';
        } else pad[fwd] = true;
        break;
      }
      case 'OBSERVE':
        if (dist < 0.5) pad[back] = true;
        else if (rng() < 0.05) pad[fwd] = true;
        break;
      default: break;
    }
    return pad;
  };
  return brain;
}

function fire(slot, pad, press) {
  if (slot === SLOT_SWEEP) { pad.down = true; press('light'); }
  else if (slot === SLOT_HEAVY) press('heavy');
  else if (slot === SLOT_SPECIAL) press('special');
  else press('light');
}
