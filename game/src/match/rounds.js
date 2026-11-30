// A match: best of three rounds on a 60-second clock. It wires the fight's events into the
// big-text banners, the event feed, each side's statistics, the HP timeline for the results graph
// (with its big moments marked) and a rolling replay buffer that keeps the decisive blow.

import { createFight, CLASH_FRAMES, resolveClash, ST } from '../combat/engine.js';
import { emptyPad } from '../input/keys.js';
import { createCpu } from '../ai/cpu.js';
import { createRng } from '../world/stages.js';
import { HP_MAX, longestMove, SLOTS } from '../fighters/roster.js';
import { sfx } from '../audio/synth.js';

export const ROUND_SECONDS = 60;
export const WINS_NEEDED = 2;
const REPLAY_FRAMES = 150;

function newStats() {
  return { dmg: 0, hits: 0, maxCombo: 0, counters: 0, blocks: 0, clashWins: 0, specials: 0, attacks: 0, dmgBy: {}, used: {}, taken: {} };
}

const snap = (f) => ({ def: f.def, state: f.state, facing: f.facing, t: f.t, x: f.x, y: f.y, move: f.move, moveT: f.moveT, slot: f.slot, flash: f.flash, blocking: f.blocking, crouching: f.crouching, hp: f.hp, downT: f.downT });

export function createMatch({ defs, mode, stage, seed }) {
  const rng = createRng(seed);
  const fight = createFight(defs, { training: mode === 'training' });
  const match = {
    defs, mode, stage, fight, rng,
    cpu: mode === 'cpu' ? createCpu(createRng(seed + 7), 0.8) : null,
    round: 1, wins: [0, 0], phase: 'intro', phaseT: 0, timer: ROUND_SECONDS * 60,
    banners: [], callouts: [], feed: [], stats: [newStats(), newStats()],
    timeline: [], marks: [], frame: 0,
    replay: [], decisive: null, roundWinners: [], winner: null,
    clashPrompt: false, lastHit: null,
  };
  const name = (f) => f.def.name.split(' ')[0];
  const banner = (text, color = '#fff6dc', size = 96, life = 70, sub = '') => match.banners.push({ text, color, size, life, t: 0, sub });
  const feed = (text, color = '#f4ecd8') => { match.feed.unshift({ text, color, frame: match.frame }); match.feed.length = Math.min(match.feed.length, 5); };
  const mark = (side, label) => match.marks.push({ frame: match.frame, side, label, hp: fight.fighters.map((f) => f.hp) });

  fight.on((type, d) => {
    if (type === 'attack') {
      const s = match.stats[d.f.side];
      s.attacks++; s.used[d.slot] = (s.used[d.slot] ?? 0) + 1;
      if (d.slot === 'special') { s.specials++; match.callouts.push({ text: d.mv.name.toUpperCase() + '!', color: d.f.def.color, side: d.f.side, t: 0, life: 70 }); }
      sfx.whoosh();
    } else if (type === 'hit') {
      const s = match.stats[d.a.side], t = match.stats[d.d.side];
      s.dmg += d.dmg; s.hits++; s.maxCombo = Math.max(s.maxCombo, d.combo);
      const slot = d.slot ?? 'special';
      s.dmgBy[slot] = (s.dmgBy[slot] ?? 0) + d.dmg;
      t.taken[slot] = (t.taken[slot] ?? 0) + d.dmg;
      match.lastHit = { a: d.a.side, slot, reach: d.mv.reach, name: d.mv.name };
      sfx.hit(d.dmg >= 110);
      feed(`${name(d.a)} ${d.mv.name} ${d.mv.reach.toFixed(1)}m  -${d.dmg}`, d.a.def.color);
      if (d.counter) { s.counters++; banner('COUNTER HIT!', '#ffd34d', 84, 60); sfx.counter(); mark(d.a.side, 'CTR'); }
      if (d.combo >= 3 && !d.ko) {
        // One combo counter on screen: the new count replaces the last.
        match.banners = match.banners.filter((b) => !b.text.includes('HIT COMBO'));
        banner(`${d.combo} HIT COMBO!`, '#ffffff', 92, 60, `${d.a.comboDmg} DAMAGE`);
      }
      if ((d.dmg >= 120 || slot === 'special') && !d.counter) mark(d.a.side, d.mv.name.split(' ').pop().toUpperCase());
      if (d.ko) onKo(d.a.side, d.mv.name);
    } else if (type === 'block') {
      match.stats[d.d.side].blocks++;
      sfx.block();
    } else if (type === 'clash') {
      banner('CLASH!', '#9fe8ff', 110, 60, 'CHOOSE YOUR RISK');
      sfx.clash();
      match.clashPrompt = true;
      mark(-1, 'CLASH');
    } else if (type === 'clashEnd') {
      d.res.forEach((r, i) => { if (r === 'win') { match.stats[i].clashWins++; banner(`${name(fight.fighters[i])} WINS THE CLASH`, fight.fighters[i].def.color, 60, 60); } });
      for (const l of d.lines) feed(l, '#9fe8ff');
      match.clashPrompt = false;
      for (const f of fight.fighters) if (f.hp === 0) onKo(1 - f.side, 'Clash');
    } else if (type === 'jump') sfx.jump();
  });

  function onKo(winnerSide, how) {
    if (match.phase !== 'fight') return;
    match.phase = 'ko'; match.phaseT = 0;
    match.wins[winnerSide]++;
    match.roundWinners.push(winnerSide);
    const w = fight.fighters[winnerSide];
    const perfect = w.hp === HP_MAX;
    banner('K.O.!', '#ff4b3a', 170, 150, perfect ? 'PERFECT' : `${name(w)} · ${how.toUpperCase()}`);
    sfx.ko();
    mark(winnerSide, 'K.O.');
    // Keep the decisive blow: the last frames before the KO; the KO frames are appended below.
    match.decisive = { frames: match.replay.slice(-100), winner: winnerSide, how, round: match.round, tail: 40 };
  }

  function timeUp() {
    const [a, b] = fight.fighters;
    match.phase = 'ko'; match.phaseT = 0;
    banner('TIME!', '#ffd34d', 150, 150);
    if (a.hp === b.hp) { match.roundWinners.push(-1); return; }
    const w = a.hp > b.hp ? 0 : 1;
    match.wins[w]++; match.roundWinners.push(w);
    match.decisive = match.decisive ?? { frames: match.replay.slice(-100), winner: w, how: 'Time', round: match.round, tail: 0 };
  }

  match.startRound = () => {
    fight.resetPositions();
    match.phase = 'intro'; match.phaseT = 0; match.timer = ROUND_SECONDS * 60;
    banner(`ROUND ${match.round}`, '#fff6dc', 120, 70, match.wins[0] === 1 && match.wins[1] === 1 ? 'FINAL ROUND' : '');
    sfx.bell();
  };

  /** One frame. `keys` gives the human pads; the CPU fills P2's in CPU mode. */
  match.step = (pads) => {
    match.frame++;
    match.phaseT++;
    for (const b of match.banners) b.t++;
    match.banners = match.banners.filter((b) => b.t < b.life);
    for (const c of match.callouts) c.t++;
    match.callouts = match.callouts.filter((c) => c.t < c.life);
    const [a, b] = fight.fighters;
    let p = [pads[0], pads[1]];
    if (match.cpu) p[1] = match.cpu.think(b, a);
    if (mode === 'training') { p[1] = emptyPad(); }
    if (match.phase === 'intro') {
      if (match.phaseT === 72) banner('FIGHT!', '#ff7a3a', 150, 50);
      if (match.phaseT >= 80) match.phase = 'fight';
      p = [emptyPad(), emptyPad()];
    }
    if (match.phase === 'ko' || match.phase === 'over') p = [emptyPad(), emptyPad()];

    if (fight.clash) {
      fight.clash.t++;
      for (let i = 0; i < 2; i++) {
        if (fight.clash.choice[i]) continue;
        const pp = i === 1 && match.cpu ? null : p[i];
        if (pp) {
          if (pp.pressed.light) fight.clash.choice[i] = 'parry';
          else if (pp.pressed.heavy) fight.clash.choice[i] = 'back';
          else if (pp.pressed.special) fight.clash.choice[i] = 'burst';
        } else if (fight.clash.t === 40) {
          const me = fight.fighters[1];
          const r = rng();
          fight.clash.choice[1] = me.meter >= 50 && r < 0.5 ? 'burst' : r < 0.75 ? 'back' : 'parry';
        }
      }
      if ((fight.clash.choice[0] && fight.clash.choice[1] && fight.clash.t > 45) || fight.clash.t >= CLASH_FRAMES) resolveClash(fight, rng);
      return;
    }
    // Slow motion after a KO: step every third frame.
    if (match.phase === 'ko' && match.phaseT < 60 && match.phaseT % 3 !== 0) return;
    fight.step(p);

    match.replay.push({ f: fight.fighters.map(snap), darts: fight.darts.map((d) => ({ ...d })) });
    if (match.replay.length > REPLAY_FRAMES) match.replay.shift();
    if (match.decisive && match.decisive.tail > 0 && match.decisive.round === match.round) {
      match.decisive.frames.push(match.replay[match.replay.length - 1]);
      match.decisive.tail--;
    }
    if (match.frame % 20 === 0) match.timeline.push({ frame: match.frame, hp: fight.fighters.map((f) => f.hp), round: match.round });

    if (match.phase === 'fight') {
      if (mode === 'training') {
        for (const f of fight.fighters) if (f.state !== ST.HIT && f.hp < HP_MAX && match.frame % 2 === 0) f.hp = Math.min(HP_MAX, f.hp + 6);
        for (const f of fight.fighters) f.meter = Math.max(f.meter, 50);
      } else if (--match.timer <= 0) timeUp();
    }
    if (match.phase === 'ko' && match.phaseT > 170) {
      const [w0, w1] = match.wins;
      if (w0 >= WINS_NEEDED || w1 >= WINS_NEEDED || match.round >= 5) {
        match.phase = 'over';
        match.winner = w0 === w1 ? (fight.fighters[0].hp >= fight.fighters[1].hp ? 0 : 1) : w0 > w1 ? 0 : 1;
        fight.fighters[match.winner].state = ST.WIN;
      } else {
        match.round++;
        match.startRound();
      }
    }
  };
  match.startRound();
  return match;
}

/** Why the loser lost and what to try next, from the match's own numbers. */
export function adviceFor(match) {
  const loser = 1 - match.winner;
  const me = match.defs[loser], them = match.defs[match.winner];
  const st = match.stats[loser], ot = match.stats[match.winner];
  const takenSlot = Object.entries(st.taken).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'jab';
  const usedSlot = Object.entries(st.used).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'jab';
  const theirMove = them.moves[takenSlot];
  const myMove = me.moves[usedSlot];
  const long = longestMove(me);
  if (theirMove.reach > myMove.reach + 0.05) {
    return {
      why: `Their ${theirMove.name} (${theirMove.reach.toFixed(1)}m) out-reached your ${myMove.name} (${myMove.reach.toFixed(1)}m): ${st.taken[takenSlot] ?? 0} damage taken from it.`,
      next: `Stay outside ${theirMove.reach.toFixed(1)}m and answer with ${long.name} (${long.reach.toFixed(1)}m), or block ${theirMove.height === 'low' ? 'LOW (back+down)' : 'by holding BACK'} and punish its ${theirMove.recovery}f recovery.`,
    };
  }
  if (ot.counters >= 2) {
    return {
      why: `You were counter-hit ${ot.counters} times: you pressed buttons during their attacks.`,
      next: `Block first, then punish: your ${me.moves.jab.name} starts in ${me.moves.jab.startup}f, faster than their ${theirMove.name} recovery (${theirMove.recovery}f).`,
    };
  }
  if (st.blocks < 3) {
    return {
      why: `You blocked only ${st.blocks} attack${st.blocks === 1 ? '' : 's'} while taking ${ot.dmg} damage.`,
      next: `Hold BACK when their ${theirMove.name} starts (${theirMove.startup}f), then chain ${me.moves.jab.name} > ${me.moves.sweep.name} > ${me.moves.heavy.name}.`,
    };
  }
  return {
    why: `Their best combo (${ot.maxCombo} hits) beat yours (${st.maxCombo}).`,
    next: `Cancel ${me.moves.jab.name} into ${me.moves.sweep.name} on hit and spend 50 INK on ${me.moves.special.name} (${me.moves.special.reach.toFixed(1)}m) to finish.`,
  };
}

export { SLOTS };
