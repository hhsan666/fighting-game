# fighting-game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/hhsan666/fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/hhsan666/fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Inkgale Duel** is a two-player fighting game for the desktop browser. Four ink spirits stepped off a storm-soaked scroll, and they fight on one keyboard (or against a 7-state CPU). Everything is hand-drawn on canvas with brush-style shapes, every sound is synthesised with Web Audio, and nothing is loaded from the network.

![Cover: a 3 hit combo](screenshots/1-cover.jpg)

- **4 fighters, 20 moves, 3 stages, 3 modes (2P Versus, VS CPU, Training), 7 CPU states**
- **Reach you can see**: every move has a reach in metres. The brush trail of an attack is exactly as long as its hitbox, and the side panel lists reach, damage and startup frames.
- **Best of 3 rounds** on a 60 s clock, with HP bars, an INK meter for specials, round stars, and big text for ROUND / FIGHT! / COUNTER HIT! / N HIT COMBO! / K.O.!
- **CLASH**: when two blows meet, the fight freezes and each player picks a risk: PARRY (risk 70%), STEP BACK (safe) or INK BURST (50 INK, risk 10%).
- **Results**: winner and score (e.g. 2-1), match stats, an HP graph with the big moments marked, a looping replay of the decisive blow, and for the loser, why they lost and what to try next.

### Controls

| | Move | Jump | Crouch / low block | Light | Heavy | Special (50 INK) |
|---|---|---|---|---|---|---|
| P1 | A / D | W | S | F | G | H |
| P2 | ← / → | ↑ | ↓ | , | . | / |

Hold BACK to block (BACK+DOWN for lows). On hit, chain LIGHT › DOWN+LIGHT › HEAVY › SPECIAL. Menus also work with the mouse. ESC pauses.

### Fighters

| Fighter | Style | Longest reach |
|---|---|---|
| KAEDE RUSTWING, Vermilion Kite Dancer | balanced kicks, dashing lunge | Kite Lunge 2.4 m |
| OSSIAN BLOT, Indigo Inkwell Golem | slow, huge damage | Blot Quake 3.0 m |
| TILLY QUILL, Jade Quill Sprite | fastest hands, ink dart | Ink Dart (projectile) |
| MARROW GALE, Ochre Bell-Staff Monk | longest normals with a bell-staff | Gong Wheel 2.6 m |

Code map: `game/src/combat/engine.js` (states, hitboxes, clash), `fighters/roster.js` (all move data), `fighters/draw.js` (posed brush figures, reach trails), `ai/cpu.js` (CPU brain), `match/rounds.js` (rounds, stats, replay, advice), `ui/hud.js`, `ui/screens.js`, `audio/synth.js`, `input/keys.js`, `world/stages.js`.

## Run it

```sh
node main.ts            # writes /output (MAKEFUN_OUTPUT_DIR=out to write elsewhere)
npx serve game          # or any static server, then open the page in Chrome
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
