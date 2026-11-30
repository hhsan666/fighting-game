// Brush-and-paper fighters: each is a jointed ink figure posed from a small table of joint angles,
// coloured in its robe and topped with its own head (ribbons, inkwell cap, quill, bell beads).
// Attacks leave a brush trail exactly as long as the hitbox, so the reach is drawn, not labelled.

import { movePhase, ST } from '../combat/engine.js';

const D = Math.PI / 180;
// Joint angles in degrees from straight down, positive = toward the facing side.
const P = {
  idle: { lean: 6, hip: 1, fa: 45, fe: 85, ba: 25, be: 95, fl: 18, fk: -22, bl: -16, bk: -18, head: 0 },
  crouch: { lean: 22, hip: 0.62, fa: 55, fe: 80, ba: 35, be: 90, fl: 78, fk: -100, bl: 28, bk: -112, head: -6 },
  jump: { lean: 4, hip: 1, fa: 110, fe: 40, ba: 70, be: 60, fl: 70, fk: -105, bl: 20, bk: -95, head: 0 },
  punch: { lean: 14, hip: 0.97, fa: 92, fe: 0, ba: 15, be: 110, fl: 26, fk: -15, bl: -26, bk: -6, head: 4 },
  kick: { lean: -18, hip: 1, fa: 35, fe: 70, ba: -20, be: 60, fl: 98, fk: 0, bl: -4, bk: -4, head: -4 },
  sweep: { lean: 32, hip: 0.5, fa: 60, fe: 40, ba: -30, be: 40, fl: 89, fk: 0, bl: -40, bk: -80, head: 6 },
  hammer: { lean: 30, hip: 0.95, fa: 78, fe: 6, ba: 72, be: 10, fl: 30, fk: -20, bl: -24, bk: -10, head: 10 },
  hammerUp: { lean: -12, hip: 1, fa: 170, fe: 20, ba: 165, be: 25, fl: 20, fk: -15, bl: -16, bk: -10, head: -8 },
  airkick: { lean: -14, hip: 1, fa: 80, fe: 60, ba: -30, be: 50, fl: 52, fk: 0, bl: -30, bk: -85, head: 0 },
  lunge: { lean: 38, hip: 0.85, fa: 95, fe: 0, ba: 84, be: 4, fl: 55, fk: -25, bl: -55, bk: -15, head: 12 },
  quake: { lean: 45, hip: 0.72, fa: 40, fe: 0, ba: 30, be: 0, fl: 45, fk: -70, bl: -35, bk: -30, head: 15 },
  throw: { lean: 12, hip: 0.97, fa: 102, fe: 0, ba: -25, be: 70, fl: 28, fk: -14, bl: -26, bk: -8, head: 4 },
  staff: { lean: 16, hip: 0.95, fa: 88, fe: 6, ba: 62, be: 40, fl: 30, fk: -18, bl: -28, bk: -8, head: 4 },
  staffsweep: { lean: 30, hip: 0.6, fa: 80, fe: 0, ba: 58, be: 30, fl: 75, fk: -70, bl: -20, bk: -95, head: 8 },
  airstaff: { lean: -6, hip: 1, fa: 70, fe: 10, ba: 40, be: 40, fl: 60, fk: -90, bl: 10, bk: -80, head: 0 },
  wheel: { lean: 20, hip: 0.9, fa: 120, fe: 0, ba: 95, be: 20, fl: 40, fk: -30, bl: -40, bk: -20, head: 6 },
  hit: { lean: -26, hip: 0.95, fa: -25, fe: 40, ba: -40, be: 30, fl: 10, fk: -10, bl: -25, bk: -5, head: -20 },
  block: { lean: -6, hip: 0.96, fa: 125, fe: 125, ba: 110, be: 125, fl: 20, fk: -24, bl: -20, bk: -14, head: -6 },
  win: { lean: -4, hip: 1, fa: 165, fe: 10, ba: 150, be: 20, fl: 12, fk: -6, bl: -12, bk: -6, head: -10 },
};

const lerp = (a, b, t) => a + (b - a) * t;
function mix(p, q, t) {
  const o = {};
  for (const k in p) o[k] = lerp(p[k], q[k], t);
  return o;
}
const ease = (t) => t * t * (3 - 2 * t);

/** The pose of a fighter this frame (also used by replays, which store the same fields). */
export function poseOf(f) {
  const t = f.t;
  switch (f.state) {
    case ST.WALK: {
      const s = Math.sin(t * 0.22);
      return { ...P.idle, fl: 18 + s * 26, fk: -22 - Math.max(0, -s) * 30, bl: -16 - s * 26, bk: -18 - Math.max(0, s) * 30, fa: 45 + s * 6 };
    }
    case ST.CROUCH: return f.blocking ? mix(P.crouch, P.block, 0.4) : P.crouch;
    case ST.JUMP: return P.jump;
    case ST.HIT: return P.hit;
    case ST.BLOCK: return f.crouching ? mix(P.crouch, P.block, 0.6) : P.block;
    case ST.WIN: return { ...P.win, fa: 165 + Math.sin(t * 0.1) * 8 };
    case ST.ATTACK: {
      const mv = f.move;
      if (!mv) return P.idle;
      const ext = P[mv.pose] ?? P.punch;
      const start = f.y > 0 ? P.jump : P.idle;
      const ph = movePhase(f);
      if (mv.pose === 'hammer' && ph === 'startup') return mix(start, P.hammerUp, ease(f.moveT / mv.startup));
      if (ph === 'startup') return mix(start, ext, ease(f.moveT / mv.startup) * 0.35);
      if (ph === 'active') return ext;
      const r = (f.moveT - mv.startup - mv.active) / mv.recovery;
      return mix(ext, start, ease(Math.min(1, r)));
    }
    default: {
      const b = Math.sin(t * 0.08) * 2;
      return { ...P.idle, lean: P.idle.lean + b * 0.5, fe: P.idle.fe + b * 2 };
    }
  }
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.max(0, Math.min(255, k < 0 ? v * (1 + k) : v + (255 - v) * k))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function limb(ctx, x, y, a1, l1, a2, l2, face, w, color, ink) {
  const dir = (a) => [Math.sin(a * D) * face, Math.cos(a * D)];
  const [dx1, dy1] = dir(a1);
  const jx = x + dx1 * l1, jy = y + dy1 * l1;
  const [dx2, dy2] = dir(a1 + a2);
  const ex = jx + dx2 * l2, ey = jy + dy2 * l2;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = ink; ctx.lineWidth = w + 5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(jx, jy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(jx, jy); ctx.lineTo(ex, ey); ctx.stroke();
  return [ex, ey, jx, jy];
}

/** Each fighter's head: a paper mask with ink features and its own crest. `s` is pixels per metre. */
export function drawHead(ctx, def, x, y, r, face, mood = 'calm', t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  const ink = def.ink;
  // Crest behind the head.
  if (def.id === 'kaede') {
    ctx.strokeStyle = def.color; ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      ctx.lineWidth = r * 0.34;
      ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.4 + i * r * 0.3);
      ctx.bezierCurveTo(-r * 1.8, -r * (0.9 - i * 0.4) + Math.sin(t * 0.15 + i) * r * 0.3, -r * 2.4, r * 0.2, -r * (2.9 + i * 0.4), r * (0.1 + i * 0.5) + Math.sin(t * 0.12 + i) * r * 0.4);
      ctx.stroke();
    }
  } else if (def.id === 'tilly') {
    ctx.fillStyle = def.color; ctx.strokeStyle = ink; ctx.lineWidth = r * 0.08;
    ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.8);
    ctx.quadraticCurveTo(-r * 1.6, -r * 2.2, -r * 0.4, -r * 3.0);
    ctx.quadraticCurveTo(r * 0.1, -r * 1.8, -r * 0.2, -r * 0.8); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.25, -r * 0.85); ctx.lineTo(-r * 0.45, -r * 2.8); ctx.stroke();
  }
  // Mask.
  ctx.fillStyle = '#f4ecd8'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.beginPath();
  if (def.id === 'ossian') ctx.ellipse(0, 0, r * 1.12, r * 1.02, 0, 0, Math.PI * 2);
  else if (def.id === 'tilly') ctx.ellipse(0, 0, r * 0.92, r * 1.0, 0, 0, Math.PI * 2);
  else ctx.ellipse(0, 0, r * 0.95, r * 1.08, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  // Hair / cap.
  ctx.fillStyle = def.id === 'marrow' ? '#f4ecd8' : ink;
  if (def.id === 'kaede') {
    ctx.beginPath(); ctx.moveTo(-r * 0.95, -r * 0.1); ctx.lineTo(-r * 0.7, -r * 1.25); ctx.lineTo(-r * 0.2, -r * 0.85); ctx.lineTo(r * 0.1, -r * 1.35);
    ctx.lineTo(r * 0.4, -r * 0.8); ctx.lineTo(r * 0.95, -r * 0.9); ctx.lineTo(r * 0.7, -r * 0.35); ctx.quadraticCurveTo(0, -r * 0.6, -r * 0.95, -r * 0.1); ctx.fill();
  } else if (def.id === 'ossian') {
    ctx.fillRect(-r * 0.55, -r * 1.75, r * 1.1, r * 0.85);
    ctx.fillStyle = def.color; ctx.fillRect(-r * 0.7, -r * 1.0, r * 1.4, r * 0.18);
    ctx.fillStyle = ink;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(-r * 0.5 + i * r * 0.45, -r * 0.82 + (i % 2) * r * 0.25, r * 0.09, r * 0.2, 0, 0, Math.PI * 2); ctx.fill(); }
  } else if (def.id === 'tilly') {
    ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * 0.7, r * 0.85, r * 0.42, -0.2, Math.PI, Math.PI * 2.05); ctx.fill();
  } else {
    ctx.fillStyle = ink;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-r * 0.3 + i * r * 0.3, -r * 0.62, r * 0.07, 0, Math.PI * 2); ctx.fill(); }
  }
  // Face: brows, eyes, mouth by mood.
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.5, r * 0.13);
  const ey = -r * 0.05;
  if (mood === 'hurt' || mood === 'ko') {
    for (const ex of [r * 0.12, r * 0.55]) {
      ctx.beginPath(); ctx.moveTo(ex - r * 0.14, ey - r * 0.14); ctx.lineTo(ex + r * 0.14, ey + r * 0.14);
      ctx.moveTo(ex + r * 0.14, ey - r * 0.14); ctx.lineTo(ex - r * 0.14, ey + r * 0.14); ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(r * 0.35, r * 0.5, r * 0.16, r * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    const fierce = mood === 'fierce';
    ctx.beginPath(); ctx.moveTo(r * -0.05, ey - r * (fierce ? 0.38 : 0.3)); ctx.lineTo(r * 0.3, ey - r * (fierce ? 0.2 : 0.3));
    ctx.moveTo(r * 0.42, ey - r * (fierce ? 0.2 : 0.3)); ctx.lineTo(r * 0.78, ey - r * (fierce ? 0.38 : 0.3)); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(r * 0.15, ey, r * 0.1, r * 0.15, 0, 0, Math.PI * 2); ctx.ellipse(r * 0.58, ey, r * 0.1, r * 0.15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    if (mood === 'win') ctx.arc(r * 0.38, r * 0.35, r * 0.22, 0.1, Math.PI - 0.1);
    else { ctx.moveTo(r * 0.18, r * 0.5); ctx.lineTo(r * 0.6, r * (fierce ? 0.42 : 0.5)); }
    ctx.stroke();
  }
  // Cheek mark in the fighter's colour.
  ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.ellipse(-r * 0.3, r * 0.3, r * 0.2, r * 0.1, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/**
 * Draw a fighter with its feet at screen (sx, sy), `s` pixels per metre. `f` needs def, state,
 * facing, t, y, move/moveT (for attacks), flash, blocking and crouching.
 */
export function drawFighter(ctx, f, sx, sy, s) {
  const def = f.def;
  const H = def.height * s;
  const face = f.facing;
  const pose = poseOf(f);
  const w = Math.max(4, 0.11 * s * def.build);
  ctx.save();
  // Shadow on the floor.
  ctx.fillStyle = 'rgba(20,14,8,0.28)';
  ctx.beginPath(); ctx.ellipse(sx, sy + f.y * s, H * 0.3 * Math.max(0.4, 1 - f.y * 0.25), H * 0.045, 0, 0, Math.PI * 2); ctx.fill();
  const lying = f.state === ST.DOWN || f.state === ST.KO;
  if (lying) {
    const k = Math.min(1, (f.downT ?? 10) / 10);
    ctx.translate(sx, sy - f.y * s);
    ctx.rotate(-face * (Math.PI / 2) * (f.y > 0.05 ? 0.6 : 1) * (0.4 + 0.6 * k));
    ctx.translate(-sx, -(sy - f.y * s));
  }
  const fy = sy - f.y * s;
  const hipY = fy - H * 0.5 * pose.hip;
  const hipX = sx;
  const thigh = H * 0.26, shin = H * 0.25, upper = H * 0.17, fore = H * 0.16;
  const back = shade(def.color, -0.45), ink = def.ink;
  // Back leg and arm first.
  const backFoot = limb(ctx, hipX - face * w * 0.3, hipY, pose.bl, thigh, pose.bk, shin, face, w * 1.15, back, ink);
  foot(ctx, backFoot, face, w, ink);
  const tl = H * 0.31;
  const nx = hipX + Math.sin(pose.lean * D) * face * tl, ny = hipY - Math.cos(pose.lean * D) * tl;
  const backHand = limb(ctx, nx - face * w * 0.2, ny + w * 0.4, pose.ba, upper, pose.be, fore, face, w * 0.9, back, ink);
  // Torso: a robe wedge.
  ctx.fillStyle = def.color; ctx.strokeStyle = ink; ctx.lineWidth = 3;
  const bw = H * 0.12 * def.build;
  const px = -Math.cos(pose.lean * D) * face, py = -Math.sin(pose.lean * D);
  ctx.beginPath();
  ctx.moveTo(hipX + px * bw * 1.1, hipY + py * bw * 1.1 + H * 0.06);
  ctx.lineTo(nx + px * bw, ny + py * bw);
  ctx.lineTo(nx - px * bw, ny - py * bw);
  ctx.lineTo(hipX - px * bw * 1.1, hipY - py * bw * 1.1 + H * 0.06);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Sash.
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(3, w * 0.6);
  ctx.beginPath(); ctx.moveTo(hipX + px * bw, hipY + py * bw + 2); ctx.lineTo(hipX - px * bw, hipY - py * bw + 2); ctx.stroke();
  if (def.id === 'marrow') {
    ctx.fillStyle = '#7b4a12';
    for (let i = 0; i < 5; i++) {
      const u = (i + 1) / 6;
      ctx.beginPath(); ctx.arc(lerp(nx + px * bw, nx - px * bw, u), lerp(ny + py * bw, ny - py * bw, u) + H * 0.03, H * 0.018, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Front leg.
  const frontFoot = limb(ctx, hipX + face * w * 0.3, hipY, pose.fl, thigh, pose.fk, shin, face, w * 1.15, shade(def.color, -0.15), ink);
  foot(ctx, frontFoot, face, w, ink);
  // Hakama: a pleated skirt from the hips to past both knees, so it flares with every stance.
  const hb = [hipX + px * bw * 1.15, hipY + py * bw * 1.15 + H * 0.05];
  const hf = [hipX - px * bw * 1.15, hipY - py * bw * 1.15 + H * 0.05];
  const hem = (foot0) => [lerp(hipX, foot0[2], 1.18), lerp(hipY, foot0[3], 1.18)];
  const kb = hem(backFoot), kf = hem(frontFoot);
  const mid = [(kb[0] + kf[0]) / 2, Math.max(kb[1], kf[1]) - H * 0.02];
  ctx.fillStyle = shade(def.color, -0.32); ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(hb[0], hb[1]); ctx.lineTo(kb[0], kb[1]);
  ctx.quadraticCurveTo(mid[0], mid[1] + H * 0.03, kf[0], kf[1]); ctx.lineTo(hf[0], hf[1]); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = shade(def.color, -0.55); ctx.lineWidth = 2;
  for (const u of [0.33, 0.66]) {
    ctx.beginPath(); ctx.moveTo(lerp(hb[0], hf[0], u), lerp(hb[1], hf[1], u));
    ctx.lineTo(lerp(kb[0], kf[0], u), lerp(kb[1], kf[1], u) + H * 0.02); ctx.stroke();
  }
  // Head.
  const hr = H * 0.085 * (def.id === 'ossian' ? 1.1 : 1);
  const hx = nx + Math.sin((pose.lean + pose.head) * D) * face * hr * 1.25;
  const hy = ny - Math.cos((pose.lean + pose.head) * D) * hr * 1.25;
  const mood = f.state === ST.HIT || f.state === ST.DOWN ? 'hurt' : f.state === ST.KO ? 'ko' : f.state === ST.WIN ? 'win' : f.state === ST.ATTACK ? 'fierce' : 'calm';
  drawHead(ctx, def, hx, hy, hr, face, mood, f.t);
  // Front arm (and Marrow's staff between the hands).
  const frontHand = limb(ctx, nx + face * w * 0.2, ny + w * 0.4, pose.fa, upper, pose.fe, fore, face, w * 0.95, shade(def.color, 0.1), ink);
  // Wide sleeve over the upper arm, cuffed in ink.
  const sx0 = nx + face * w * 0.2, sy0 = ny + w * 0.4;
  const ex0 = lerp(sx0, frontHand[2], 0.9), ey0 = lerp(sy0, frontHand[3], 0.9);
  ctx.lineCap = 'round';
  ctx.strokeStyle = ink; ctx.lineWidth = w * 1.9 + 5;
  ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(ex0, ey0); ctx.stroke();
  ctx.strokeStyle = def.color; ctx.lineWidth = w * 1.9;
  ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(ex0, ey0); ctx.stroke();
  if (def.id === 'marrow') drawStaff(ctx, f, backHand, frontHand, s);
  for (const [x, y] of [frontHand]) {
    ctx.fillStyle = '#f4ecd8'; ctx.strokeStyle = ink; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, w * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  if (f.flash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,255,255,${f.flash / 80})`;
    ctx.beginPath(); ctx.ellipse(nx, ny + H * 0.1, H * 0.16, H * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** An ink sandal at the end of a leg, pointing the way the shin points. */
function foot(ctx, [ex, ey, kx, ky], face, w, ink) {
  const a = Math.atan2(ey - ky, ex - kx) - (Math.PI / 2) * face;
  ctx.save();
  ctx.translate(ex, ey); ctx.rotate(a);
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.ellipse(w * 0.45, 0, w * 0.95, w * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawStaff(ctx, f, backHand, frontHand, s) {
  const [bx, by] = backHand, [fx, fy] = frontHand;
  let dx = fx - bx, dy = fy - by;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  const ph = movePhase(f);
  const reach = f.move && ph === 'active' ? f.move.reach * s * 0.75 : s * 0.85;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3b2206'; ctx.lineWidth = Math.max(4, s * 0.07);
  ctx.beginPath(); ctx.moveTo(bx - dx * s * 0.45, by - dy * s * 0.45); ctx.lineTo(fx + dx * reach, fy + dy * reach); ctx.stroke();
  ctx.strokeStyle = '#c98a2a'; ctx.lineWidth = Math.max(2, s * 0.035);
  ctx.beginPath(); ctx.moveTo(bx - dx * s * 0.45, by - dy * s * 0.45); ctx.lineTo(fx + dx * reach, fy + dy * reach); ctx.stroke();
  ctx.fillStyle = '#e0b040'; ctx.strokeStyle = '#3b2206'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(fx + dx * reach, fy + dy * reach, s * 0.07, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

/**
 * The brush trail of an active move: a tapered ink stroke from the body to exactly the move's
 * reach, at the move's height band, plus a tick on the floor where the reach ends.
 */
export function drawTrail(ctx, f, toScreen, s) {
  if (!f.move || f.move.projectile) return;
  const mv = f.move;
  const ph = movePhase(f);
  const since = f.moveT - mv.startup;
  if (ph === 'startup' || since > mv.active + 7) return;
  const alpha = ph === 'active' ? 0.85 : Math.max(0, 0.85 - (since - mv.active) * 0.12);
  const front = f.x + f.facing * 0.32;
  const end = front + f.facing * mv.reach;
  const h = f.def.height;
  let y0, y1, yEnd;
  if (mv.height === 'low') { y0 = 0.45; y1 = 0.12; yEnd = 0.1; }
  else if (mv.height === 'over') { y0 = f.y + h * 0.7; y1 = f.y + h * 0.35; yEnd = f.y + 0.15; }
  else if (mv.pose === 'hammer' || mv.pose === 'wheel') { y0 = h * 1.15; y1 = h * 0.9; yEnd = h * 0.45; }
  else { y0 = h * 0.72; y1 = h * 0.66; yEnd = h * 0.62; }
  const [ax, ay] = toScreen(f.x, y0);
  const [mx, my] = toScreen((f.x + end) / 2, y1 + (mv.height === 'low' ? 0.05 : 0.25));
  const [ex, ey] = toScreen(end, yEnd);
  const thick = s * (mv.dmg >= 120 ? 0.32 : 0.2);
  ctx.save();
  ctx.globalAlpha = alpha;
  // Outer ink crescent in the fighter's colour.
  ctx.fillStyle = f.def.color;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(mx, my - thick, ex, ey);
  ctx.quadraticCurveTo(mx, my + thick * 0.4, ax, ay + thick * 0.5);
  ctx.closePath(); ctx.fill();
  // Bright core line.
  ctx.strokeStyle = 'rgba(255,248,230,0.95)'; ctx.lineWidth = Math.max(2, thick * 0.18); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my - thick * 0.3, ex, ey); ctx.stroke();
  // Reach tick on the floor.
  const [gx, gy] = toScreen(end, 0);
  ctx.strokeStyle = f.def.color; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(gx, gy + 4); ctx.lineTo(gx, gy - s * 0.25); ctx.stroke();
  const [bx] = toScreen(front, 0);
  ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(bx, gy + 2); ctx.lineTo(gx, gy + 2); ctx.stroke();
  ctx.restore();
}

/** The ink dart projectile. */
export function drawDart(ctx, d, toScreen, s) {
  const [x, y] = toScreen(d.x, d.y);
  const dir = Math.sign(d.vx);
  ctx.save();
  ctx.fillStyle = d.owner.def.color; ctx.strokeStyle = d.owner.def.ink; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + dir * s * 0.35, y); ctx.lineTo(x - dir * s * 0.2, y - s * 0.12); ctx.lineTo(x - dir * s * 0.1, y); ctx.lineTo(x - dir * s * 0.2, y + s * 0.12); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.globalAlpha = 0.5;
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.arc(x - dir * s * (0.2 + i * 0.18), y + Math.sin(i * 2 + d.life) * 4, s * (0.07 - i * 0.01), 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

/** A square portrait card: the fighter's head on its colour. */
export function drawPortrait(ctx, def, x, y, size, mood = 'calm', flip = 1) {
  ctx.save();
  ctx.fillStyle = shade(def.color, -0.35);
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = shade(def.color, 0.15);
  ctx.beginPath(); ctx.arc(x + size / 2, y + size * 0.55, size * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
  // Shoulders.
  ctx.fillStyle = def.color; ctx.strokeStyle = def.ink; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x + size / 2, y + size * 1.02, size * 0.42, size * 0.28, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
  drawHead(ctx, def, x + size / 2 - flip * size * 0.04, y + size * 0.55, size * 0.25, flip, mood, 0);
  ctx.restore();
  ctx.strokeStyle = def.ink; ctx.lineWidth = 3; ctx.strokeRect(x, y, size, size);
}
