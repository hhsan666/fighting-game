// Plays the game in headless Chromium with ordinary keyboard input, offline (every request that is
// not to the local server is blocked and counted), and takes the four screenshots.
// usage: node dev/play.mjs <out dir> [smoke|shots|random]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';

const root = new URL('../game/', import.meta.url).pathname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((req, res) => {
  const p = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const f = p.endsWith('/') ? join(p, 'index.html') : p;
  if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f));
}).listen(0);
const port = server.address().port;
const out = process.argv[2] ?? 'shots';
const mode = process.argv[3] ?? 'smoke';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 640 }, deviceScaleFactor: 1 });
const errors = [], external = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.route('**/*', (r) => {
  const u = r.request().url();
  if (u.startsWith(`http://localhost:${port}/`)) return r.continue();
  external.push(u); return r.abort();
});
await page.goto(`http://localhost:${port}/?seed=7`);
await page.waitForTimeout(400);
const k = page.keyboard;
const tap = async (key, ms = 40) => { await k.down(key); await page.waitForTimeout(ms); await k.up(key); await page.waitForTimeout(30); };
const st = () => page.evaluate(() => { const g = window.__inkgale; const m = g.match; return { scene: g.scene, phase: m?.phase, round: m?.round, wins: m?.wins, hp: m?.fight.fighters.map((f) => f.hp), combo: m?.fight.fighters.map((f) => f.combo), clash: !!m?.fight.clash, banners: m?.banners.map((b) => b.text), states: m?.fight.fighters.map((f) => f.state), x: m?.fight.fighters.map((f) => +f.x.toFixed(2)), cpu: m?.cpu?.state }; });
const shot = (name, q = 80) => page.screenshot({ path: join(out, name), type: 'jpeg', quality: q });

async function pickAndFight(modeIdx, p1, p2, stage) {
  // Step each cursor from where it is to the wanted index with ordinary key presses.
  const g0 = await page.evaluate(() => ({ t: window.__inkgale.titleSel }));
  for (let i = 0; i < (modeIdx - g0.t + 3) % 3; i++) await tap('KeyD');
  await tap('Enter');
  const sel = await page.evaluate(() => ({ c: window.__inkgale.sel.cursor, s: window.__inkgale.sel.stage }));
  for (let i = 0; i < (p1 - sel.c[0] + 4) % 4; i++) await tap('KeyD');
  await tap('KeyF');
  if (modeIdx === 0) { for (let i = 0; i < (p2 - sel.c[1] + 4) % 4; i++) await tap('ArrowRight'); await tap('Comma'); }
  else { for (let i = 0; i < (p2 - sel.c[1] + 4) % 4; i++) await tap('KeyD'); await tap('KeyF'); }
  for (let i = 0; i < (stage - sel.s + 3) % 3; i++) await tap('KeyE');
}
export { pickAndFight };


const until = (fn, ms = 8000, arg = null) => page.waitForFunction(fn, arg, { timeout: ms, polling: 'raf' });
const freeze = (on) => page.evaluate((v) => { window.__inkgale.freeze = v; }, on);
const gap = () => page.evaluate(() => { const f = window.__inkgale.match.fight.fighters; return Math.abs(f[0].x - f[1].x) - 0.64; });
async function walkTo(key, dist) {
  await k.down(key);
  for (let i = 0; i < 80 && (await gap()) > dist; i++) await page.waitForTimeout(16);
  await k.up(key);
}
// P1 (or P2) chain: LIGHT > DOWN+LIGHT > HEAVY, each next button pressed once the last one connects
// (a hit-confirm, as a player does it).
async function chain(p) {
  const [L, H, D] = p === 0 ? ['KeyF', 'KeyG', 'KeyS'] : ['Comma', 'Period', 'ArrowDown'];
  const hit = (slot) => until((a) => { const f = window.__inkgale.match.fight.fighters[a[0]]; return f.slot === a[1] && f.hasHit; }, 600, [p, slot]).then(() => true, () => false);
  await tap(L, 30);
  if (!(await hit('jab'))) return false;
  await k.down(D); await tap(L, 30); await k.up(D);
  if (!(await hit('sweep'))) return false;
  await tap(H, 30);
  // With 50 INK banked, cancel the landed HEAVY into the SPECIAL.
  if (!(await hit('heavy'))) return true;
  const ink = await page.evaluate((i) => window.__inkgale.match.fight.fighters[i].meter, p);
  if (ink >= 50) await tap(p === 0 ? 'KeyH' : 'Slash', 30);
  return true;
}
// Round 2 of the results match shows every system once: a blocked chain each way, a counter hit,
// and a clash that P1 wins with INK BURST.
async function showcase() {
  await walkTo('KeyD', 0.75);
  await k.down('ArrowRight'); await chain(0); await page.waitForTimeout(600); await k.up('ArrowRight');
  await walkTo('ArrowLeft', 0.75);
  await k.down('KeyA'); await chain(1); await page.waitForTimeout(600); await k.up('KeyA');
  // Counter hit: P2 winds up its heavy, P1's jab lands inside the wind-up.
  await walkTo('KeyD', 0.75);
  await tap('Period', 30); await page.waitForTimeout(40); await tap('KeyF', 30); await page.waitForTimeout(900);
  // Clash: from 1.9 m neither blow reaches a body, but P1's HEAVY and P2's LIGHT meet in the middle.
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(300);
    const gapNow = await gap();
    if (gapNow > 1.9) await walkTo('KeyD', 1.9);
    else if (gapNow < 1.75) { await k.down('KeyA'); for (let j = 0; j < 40 && (await gap()) < 1.85; j++) await page.waitForTimeout(16); await k.up('KeyA'); }
    await tap('KeyG', 20);
    const go = await until(() => { const a = window.__inkgale.match.fight.fighters[0]; return a.slot === 'heavy' && a.moveT >= 4; }, 800).then(() => true, () => false);
    if (!go) continue;
    await k.press('Comma');
    const clash = await until(() => !!window.__inkgale.match.fight.clash, 800).then(() => true, () => false);
    if (!clash) continue;
    const ink = await page.evaluate(() => window.__inkgale.match.fight.fighters.map((f) => f.meter));
    if (ink[0] >= 50) { await tap('KeyH'); await tap('Period'); } else { await tap('KeyF'); await tap('Period'); }
    await until(() => !window.__inkgale.match.fight.clash, 4000).catch(() => {});
    await page.waitForTimeout(1200);
    return true;
  }
  return false;
}
async function fightReady() { await until(() => window.__inkgale.match?.phase === 'fight', 10000); }

if (mode === 'shots') {
  // 4: character select (2P versus, KAEDE vs OSSIAN, Lantern Pier) and 1: the cover from the fight.
  await pickAndFight(0, 0, 1, 0);
  await page.waitForTimeout(300);
  await shot('4-select.jpg', 82);
  await tap('Enter');
  await fightReady();
  let got = false;
  for (let attempt = 0; attempt < 10 && !got; attempt++) {
    await walkTo('KeyD', 0.75);
    await chain(0);
    try {
      await until(() => { const m = window.__inkgale.match; const a = m.fight.fighters[0]; return a.combo >= 4 && a.slot === 'special' && a.moveT >= a.move.startup + 1 && m.banners.some((b) => b.text.includes('COMBO')); }, 1500);
      await freeze(true); await shot('1-cover.jpg', 80); await freeze(false); got = true;
    } catch { await page.waitForTimeout(800); }
  }
  console.log('cover', got, JSON.stringify(await st()));
  // 3: results. Finish the match: P1 wins round 1, P2 round 2, P1 round 3.
  let showed = false;
  for (let r = 0; r < 40; r++) {
    const g = await st();
    if (g.scene === 'results') break;
    if (g.phase !== 'fight') { await page.waitForTimeout(300); continue; }
    if (g.round === 2 && !showed) { showed = true; console.log('showcase clash', await showcase()); continue; }
    const p = g.round === 2 ? 1 : 0;
    await walkTo(p === 0 ? 'KeyD' : 'ArrowLeft', 0.75);
    await chain(p);
    await page.waitForTimeout(500);
  }
  await until(() => window.__inkgale.scene === 'results', 20000);
  // Shoot when the looping replay reaches the K.O. itself.
  await until(() => { const g = window.__inkgale; const n = g.match.decisive.frames.length; const k = Math.floor(g.t / 2) % (n + 30); return k >= n - 30 && k < n + 10; }, 15000);
  await freeze(true); await shot('3-results.jpg', 80); await freeze(false);
  // 2: VS CPU on Inkfall Gorge, TILLY vs MARROW: a CLASH, with the CPU brain panel and the risk menu.
  await tap('Escape');
  await tap('Escape');
  await pickAndFight(1, 2, 3, 2);
  await tap('Enter');
  await fightReady();
  got = false;
  for (let i = 0; i < 80 && !got; i++) {
    await walkTo('KeyD', 1.3);
    // Watch the CPU start a move, then answer with the move whose startup makes both blows go
    // active together (a player reading the wind-up).
    const timing = await page.waitForFunction(() => {
      const m = window.__inkgale.match; const [a, b] = m.fight.fighters;
      if (m.fight.clash) return { clash: true };
      if (a.state !== 'idle' && a.state !== 'walk') return false;
      if (b.state !== 'attack' || !b.move || b.moveT >= b.move.startup) return false;
      const left = b.move.startup - b.moveT;
      for (const slot of ['heavy', 'sweep', 'jab']) {
        const mv = a.def.moves[slot];
        if (left >= mv.startup + 1 && left <= mv.startup + 2) return { slot, left };
      }
      return false;
    }, null, { timeout: 1500, polling: 'raf' }).then((h) => h.jsonValue(), () => null);
    if (!timing) continue;
    if (!timing.clash) {
      if (timing.slot === 'sweep') { await k.down('KeyS'); await k.press('KeyF'); await k.up('KeyS'); }
      else await k.press(timing.slot === 'heavy' ? 'KeyG' : 'KeyF');
    }
    try {
      await until(() => { const c = window.__inkgale.match.fight.clash; return !!c && c.t >= 41; }, 1200);
      await freeze(true); await shot('2-cpu.jpg', 80); await freeze(false); got = true;
      await tap('KeyG');
    } catch { await page.waitForTimeout(300); }
  }
  console.log('cpu', got, JSON.stringify(await st()));
}

if (mode === 'smoke') {
  await shot('t-title.jpg');
  await pickAndFight(1, 0, 3, 1);
  await shot('t-select.jpg');
  await tap('Enter');
  await page.waitForTimeout(1600);
  // walk in and attack
  await k.down('KeyD'); await page.waitForTimeout(700); await k.up('KeyD');
  for (let i = 0; i < 6; i++) { await tap('KeyF'); await page.waitForTimeout(60); await tap('KeyG'); await page.waitForTimeout(120); }
  console.log(JSON.stringify(await st()));
  await shot('t-fight.jpg');
}
if (mode === 'random') {
  await pickAndFight(0, 1, 2, 2);
  await tap('Enter');
  const keysAll = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Comma', 'Period', 'Slash'];
  let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  let matches = 0;
  for (let i = 0; i < 2400 && matches < 3; i++) {
    const key = keysAll[Math.floor(rnd() * keysAll.length)];
    await k.down(key); await page.waitForTimeout(20 + rnd() * 60); await k.up(key);
    if (i % 50 === 0) {
      const g = await st();
      if (g.scene === 'results') { matches++; console.log('match', matches, JSON.stringify(g.wins)); await shot(`r-results-${matches}.jpg`); await tap('Enter'); }
    }
  }
  console.log(JSON.stringify(await st()));
}

if (mode === 'flow') {
  // Title → select → fight → results → rematch, all with keys; then results again with the mouse.
  await pickAndFight(0, 3, 2, 1);
  await tap('Enter');
  for (let n = 0; n < 2; n++) {
    await fightReady();
    for (let r = 0; r < 40; r++) {
      const g = await st();
      if (g.scene === 'results') break;
      if (g.phase !== 'fight') { await page.waitForTimeout(300); continue; }
      await walkTo('KeyD', 0.75);
      await chain(0);
      await page.waitForTimeout(500);
    }
    await until(() => window.__inkgale.scene === 'results', 20000);
    console.log('results', n, JSON.stringify(await st()));
    await page.waitForTimeout(400);
    if (n === 0) { await tap('Enter'); await page.waitForTimeout(200); console.log('rematch ->', JSON.stringify(await st())); } // REMATCH
  }
  // Mouse: click CHARACTERS, then click a portrait twice and FIGHT.
  await page.mouse.click(330 * 0.8 + 100, 720 * 0.8 + 20);
  await page.waitForTimeout(200);
  console.log('after click', (await st()).scene);
  await page.mouse.click(40 + 400, 120); await page.waitForTimeout(100);
  await page.mouse.click(40 + 520, 120); await page.waitForTimeout(100);
  await page.mouse.click(740 * 0.8 + 50, 706 * 0.8 + 20); await page.waitForTimeout(300);
  console.log('after fight click', JSON.stringify(await st()));
}
console.log('errors', JSON.stringify(errors.slice(0, 10)), 'external', external.length);
await browser.close(); server.close();
