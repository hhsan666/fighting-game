// The three stages of the Inkgale scroll, painted with seeded brush marks so they never change.

export function createRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const STAGES = [
  { id: 'pier', name: 'LANTERN PIER', time: 'Night', sky: ['#1b2142', '#47355e'], floor: '#3a2c24', accent: '#ffb347', seed: 11 },
  { id: 'roof', name: 'SCRIPTORIUM ROOF', time: 'Dusk', sky: ['#f08a4b', '#f7d79a'], floor: '#5b3a2e', accent: '#7a2d1c', seed: 23 },
  { id: 'gorge', name: 'INKFALL GORGE', time: 'Dawn', sky: ['#a9d6c2', '#eef3dc'], floor: '#3d4a3a', accent: '#1d2b2a', seed: 37 },
];

/** Paint a stage into the arena rect (x, y, w, h). `camX` (metres) gives a little parallax. */
export function drawStage(ctx, stage, x, y, w, h, camX, groundY, t) {
  const rng = createRng(stage.seed);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, stage.sky[0]); g.addColorStop(1, stage.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  const par = (k) => -camX * k;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (stage.id === 'pier') {
    // Moon and far lantern towers.
    ctx.fillStyle = '#f4ecd8'; ctx.beginPath(); ctx.arc(x + w * 0.78 + par(4), y + h * 0.2, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#13183a';
    for (let i = 0; i < 9; i++) {
      const bx = x + i * 130 + par(10) - 60, bh = 120 + rng() * 140;
      ctx.fillRect(bx, groundY - 60 - bh, 70 + rng() * 30, bh);
    }
    // Water.
    ctx.fillStyle = '#1a2347'; ctx.fillRect(x, groundY - 60, w, 60);
    ctx.strokeStyle = 'rgba(255,190,110,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) { const wx = x + rng() * w; ctx.beginPath(); ctx.moveTo(wx, groundY - 50 + rng() * 40); ctx.lineTo(wx + 30 + rng() * 40, groundY - 50 + rng() * 40); ctx.stroke(); }
    // Lantern string.
    ctx.strokeStyle = '#0d1028'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y + 60); ctx.quadraticCurveTo(x + w / 2 + par(18), y + 140, x + w, y + 50); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const u = (i + 0.5) / 8;
      const lx = x + w * u + par(18) * (1 - Math.abs(u - 0.5) * 2) * 0.5;
      const ly = y + 60 + Math.sin(u * Math.PI) * 70 + Math.sin(t * 0.03 + i) * 3;
      ctx.fillStyle = i % 2 ? '#ff8c42' : '#ffcf5a';
      ctx.beginPath(); ctx.ellipse(lx, ly + 18, 13, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,110,0.18)'; ctx.beginPath(); ctx.arc(lx, ly + 18, 34, 0, Math.PI * 2); ctx.fill();
    }
  } else if (stage.id === 'roof') {
    ctx.fillStyle = 'rgba(255,240,200,0.8)'; ctx.beginPath(); ctx.arc(x + w * 0.25 + par(3), y + h * 0.55, 70, 0, Math.PI * 2); ctx.fill();
    // Far roofs.
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = layer ? '#8c3b22' : '#b35a35';
      for (let i = -1; i < 8; i++) {
        const rx = x + i * 170 + par(layer ? 16 : 8) + layer * 60, rw = 150 + rng() * 40, ry = groundY - 40 - (layer ? 70 : 140) - rng() * 40;
        ctx.beginPath(); ctx.moveTo(rx - 20, ry + 30); ctx.quadraticCurveTo(rx + rw / 2, ry - 30, rx + rw + 20, ry + 30); ctx.lineTo(rx + rw, groundY); ctx.lineTo(rx, groundY); ctx.fill();
      }
    }
    // Hanging scrolls with brush glyphs.
    for (let i = 0; i < 3; i++) {
      const sx = x + 120 + i * 300 + par(22);
      ctx.fillStyle = '#f4ecd8'; ctx.fillRect(sx, y + 20, 46, 150);
      ctx.fillStyle = '#5b3a2e'; ctx.fillRect(sx - 6, y + 16, 58, 8); ctx.fillRect(sx - 6, y + 168, 58, 8);
      ctx.strokeStyle = '#1a1208'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(sx + 10 + rng() * 10, y + 40 + k * 40); ctx.lineTo(sx + 30 + rng() * 10, y + 52 + k * 40 + rng() * 10); ctx.stroke(); }
    }
  } else {
    // Gorge walls and the ink waterfall.
    ctx.fillStyle = '#6f8f7d';
    ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + 40); ctx.lineTo(x + 180 + par(8), y + 120); ctx.lineTo(x + 260 + par(8), groundY); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + w, y + h); ctx.lineTo(x + w, y + 30); ctx.lineTo(x + w - 200 + par(8), y + 140); ctx.lineTo(x + w - 280 + par(8), groundY); ctx.fill();
    const fx = x + w * 0.5 + par(12);
    const fg = ctx.createLinearGradient(fx - 80, 0, fx + 80, 0);
    fg.addColorStop(0, 'rgba(29,43,42,0)'); fg.addColorStop(0.3, '#1d2b2a'); fg.addColorStop(0.7, '#1d2b2a'); fg.addColorStop(1, 'rgba(29,43,42,0)');
    ctx.fillStyle = fg; ctx.fillRect(fx - 90, y, 180, groundY - y);
    ctx.strokeStyle = 'rgba(238,243,220,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) { const lx = fx - 60 + i * 13; const off = (t * 4 + i * 37) % 200; ctx.beginPath(); ctx.moveTo(lx, y + off); ctx.lineTo(lx, y + off + 60); ctx.stroke(); }
    // Pines.
    ctx.fillStyle = '#24372f';
    for (let i = 0; i < 7; i++) {
      const px = x + 40 + i * 150 + par(20), ph = 90 + rng() * 80;
      ctx.beginPath(); ctx.moveTo(px, groundY - 30 - ph); ctx.lineTo(px - 34, groundY - 30); ctx.lineTo(px + 34, groundY - 30); ctx.fill();
    }
  }
  // Floor: planks of brushed ink.
  ctx.fillStyle = stage.floor; ctx.fillRect(x, groundY, w, y + h - groundY);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
  for (let i = 0; i < 20; i++) { const lx = x + ((i * 97 + par(60)) % (w + 100) + w + 100) % (w + 100) - 50; ctx.beginPath(); ctx.moveTo(lx, groundY + 6); ctx.lineTo(lx - 60, y + h); ctx.stroke(); }
  ctx.strokeStyle = stage.accent; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, groundY); ctx.lineTo(x + w, groundY); ctx.stroke();
  // Paper grain.
  ctx.fillStyle = 'rgba(255,250,235,0.05)';
  for (let i = 0; i < 160; i++) ctx.fillRect(x + rng() * w, y + rng() * h, 2 + rng() * 3, 1);
  ctx.restore();
}
