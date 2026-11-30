// The Inkgale roster: four ink spirits who stepped off a storm-soaked scroll. Every number the
// combat engine uses lives here, so the move list on screen and the hitboxes in play are the same
// data. Distances are metres from the front of the body, times are frames at 60 fps.

/** Move slots: which button (and stance) starts each move. */
export const SLOT_JAB = 'jab';
export const SLOT_SWEEP = 'sweep';
export const SLOT_HEAVY = 'heavy';
export const SLOT_AIR = 'air';
export const SLOT_SPECIAL = 'special';
export const SLOTS = [SLOT_JAB, SLOT_SWEEP, SLOT_HEAVY, SLOT_AIR, SLOT_SPECIAL];

/** Input notation shown in move lists. */
export const SLOT_INPUT = {
  jab: 'LIGHT',
  sweep: 'DOWN+LIGHT',
  heavy: 'HEAVY',
  air: 'AIR+ATK',
  special: 'SPECIAL (50 INK)',
};

export const SPECIAL_COST = 50;
export const METER_MAX = 100;
export const HP_MAX = 1000;

// m(name, reach m, damage, startup f, active f, recovery f, height, extra)
function m(name, reach, dmg, startup, active, recovery, height, extra = {}) {
  return { name, reach, dmg, startup, active, recovery, height, hitstun: 14, blockstun: 9, push: 0.35, level: 1, ...extra };
}

export const ROSTER = [
  {
    id: 'kaede',
    name: 'KAEDE RUSTWING',
    title: 'Vermilion Kite Dancer',
    color: '#d6452f',
    ink: '#5a140c',
    height: 1.8,
    build: 1.0,
    walk: 2.7,
    jump: 9.4,
    style: 'Balanced kicks; dashes in with a kite-string lunge.',
    traits: { speed: 4, power: 3, reach: 3 },
    moves: {
      jab: m('Spark Jab', 0.9, 40, 5, 3, 8, 'mid', { pose: 'punch', hitstun: 22 }),
      sweep: m('Tail Sweep', 1.4, 70, 8, 4, 14, 'low', { pose: 'sweep', hitstun: 24, level: 2 }),
      heavy: m('Gale Heel', 1.5, 120, 12, 4, 18, 'mid', { pose: 'kick', hitstun: 22, push: 0.8, level: 3 }),
      air: m('Talon Drop', 1.6, 80, 6, 6, 10, 'over', { pose: 'airkick', hitstun: 18 }),
      special: m('Kite Lunge', 2.4, 160, 10, 6, 20, 'mid', { pose: 'lunge', hitstun: 30, push: 1.4, level: 4, dash: 3.2, knockdown: true }),
    },
  },
  {
    id: 'ossian',
    name: 'OSSIAN BLOT',
    title: 'Indigo Inkwell Golem',
    color: '#3557b5',
    ink: '#0d1a40',
    height: 2.0,
    build: 1.35,
    walk: 2.0,
    jump: 8.4,
    style: 'Slow and huge. Every heavy blow cracks the floor.',
    traits: { speed: 1, power: 5, reach: 3 },
    moves: {
      jab: m('Blot Palm', 1.0, 60, 7, 3, 10, 'mid', { pose: 'punch', hitstun: 23 }),
      sweep: m('Puddle Stomp', 1.2, 90, 10, 4, 16, 'low', { pose: 'sweep', hitstun: 25, level: 2 }),
      heavy: m('Inkwell Hammer', 1.7, 180, 18, 5, 22, 'mid', { pose: 'hammer', hitstun: 24, push: 1.0, level: 3 }),
      air: m('Anvil Drop', 1.3, 110, 8, 6, 12, 'over', { pose: 'airkick', hitstun: 19 }),
      special: m('Blot Quake', 3.0, 200, 16, 8, 24, 'low', { pose: 'quake', hitstun: 32, push: 1.2, level: 4, knockdown: true }),
    },
  },
  {
    id: 'tilly',
    name: 'TILLY QUILL',
    title: 'Jade Quill Sprite',
    color: '#25a06c',
    ink: '#0b3a26',
    height: 1.55,
    build: 0.85,
    walk: 3.3,
    jump: 10.2,
    style: 'Fastest hands on the scroll; throws an ink dart across the stage.',
    traits: { speed: 5, power: 2, reach: 2 },
    moves: {
      jab: m('Nib Flick', 0.7, 30, 3, 3, 6, 'mid', { pose: 'punch', hitstun: 21 }),
      sweep: m('Feather Trip', 1.1, 50, 6, 4, 11, 'low', { pose: 'sweep', hitstun: 23, level: 2 }),
      heavy: m('Nib Spiral', 1.2, 90, 9, 5, 14, 'mid', { pose: 'kick', hitstun: 21, push: 0.7, level: 3 }),
      air: m('Feather Dart', 1.4, 60, 5, 6, 8, 'over', { pose: 'airkick', hitstun: 17 }),
      special: m('Ink Dart', 6.0, 120, 12, 40, 16, 'mid', { pose: 'throw', hitstun: 26, push: 0.9, level: 4, projectile: 7.5 }),
    },
  },
  {
    id: 'marrow',
    name: 'MARROW GALE',
    title: 'Ochre Bell-Staff Monk',
    color: '#d39a22',
    ink: '#4a3005',
    height: 1.85,
    build: 1.05,
    walk: 2.4,
    jump: 9.0,
    style: 'Longest reach in the storm: a bell-staff that keeps you out.',
    traits: { speed: 2, power: 3, reach: 5 },
    moves: {
      jab: m('Staff Tap', 1.3, 50, 7, 3, 10, 'mid', { pose: 'staff', hitstun: 22 }),
      sweep: m('Root Sweep', 1.8, 80, 10, 4, 16, 'low', { pose: 'staffsweep', hitstun: 24, level: 2 }),
      heavy: m('Bell Thrust', 2.1, 130, 15, 4, 20, 'mid', { pose: 'staff', hitstun: 28, push: 1.0, level: 3 }),
      air: m('Rain Spin', 1.5, 80, 8, 6, 12, 'over', { pose: 'airstaff', hitstun: 18 }),
      special: m('Gong Wheel', 2.6, 170, 13, 7, 22, 'mid', { pose: 'wheel', hitstun: 30, push: 1.3, level: 4, knockdown: true }),
    },
  },
];

export const MODES = [
  { id: 'versus', label: '2P VERSUS', blurb: 'Two players, one keyboard' },
  { id: 'cpu', label: 'VS CPU', blurb: 'Fight the 7-state CPU brain' },
  { id: 'training', label: 'TRAINING', blurb: 'Endless ink, frame data, a still dummy' },
];

/** The scale of the game, shown on the title and select screens: only what is implemented. */
export function scaleFacts(stageCount) {
  const moves = ROSTER.reduce((n, f) => n + Object.keys(f.moves).length, 0);
  return [
    [ROSTER.length, 'FIGHTERS'],
    [moves, 'MOVES'],
    [stageCount, 'STAGES'],
    [MODES.length, 'MODES'],
    [7, 'CPU STATES'],
  ];
}

export function fighterById(id) {
  return ROSTER.find((f) => f.id === id) ?? ROSTER[0];
}

/** The longest-reaching move a fighter owns (used by the CPU and the post-match advice). */
export function longestMove(def) {
  let best = null;
  for (const slot of SLOTS) {
    const mv = def.moves[slot];
    if (slot === SLOT_AIR) continue;
    if (best === null || mv.reach > best.reach) best = { slot, ...mv };
  }
  return best;
}
