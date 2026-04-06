/* ============================================================
   FLAPPY X — game.js
   Vanilla JS · Canvas API · Frame-rate independent (delta time)

   Sections:
     1.  Canvas & Resize
     2.  Theme
     3.  Screen Manager
     4.  Game State & Constants
     5.  Bird
     6.  Pipes
     7.  Collision Detection
     8.  Background (parallax)
     9.  Particles
    10.  Audio (Web Audio API — no external files)
    11.  HUD Score
    12.  Game Lifecycle  (start / kill / pause / resume)
    13.  Main Loop
    14.  Input Handling
    15.  Boot
   ============================================================ */

'use strict';

/* ============================================================
   1. CANVAS & RESIZE
   ============================================================ */

const cvs = document.getElementById('c');
const ctx  = cvs.getContext('2d');
let W = 0, H = 0;

function resize() {
  // Cap DPR at 2× to save GPU on high-density mobile screens
  const dpr   = Math.min(window.devicePixelRatio || 1, 2);
  W           = window.innerWidth;
  H           = window.innerHeight;
  cvs.width   = W * dpr;
  cvs.height  = H * dpr;
  cvs.style.width  = W + 'px';
  cvs.style.height = H + 'px';
  // Scale context so all game coordinates stay in logical pixels
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

resize();
window.addEventListener('resize', () => {
  resize();
  if (bird) bird.x = W * 0.22;
  resetPipes();
});

/* ============================================================
   2. THEME
   ============================================================ */

let night = false;

function applyTheme(n) {
  night = n;
  document.body.classList.toggle('night', night);
  const lbl = night ? '☀️  Day Mode' : '🌙  Night Mode';
  document.querySelectorAll('.th').forEach(b => b.textContent = lbl);
}

/** Read a CSS variable from the current theme */
function css(v) {
  return getComputedStyle(document.body).getPropertyValue(v).trim();
}

/* ============================================================
   3. SCREEN MANAGER
   ============================================================ */

const scrMap = { start: 'ss', pause: 'sp', over: 'so' };

function showScr(key) {
  document.querySelectorAll('.scr').forEach(s => s.classList.remove('on'));
  if (key) document.getElementById(scrMap[key]).classList.add('on');
}

/* ============================================================
   4. GAME STATE & CONSTANTS
   ============================================================ */

// Phases: 'start' | 'play' | 'pause' | 'dead'
let phase = 'start';
let score = 0;
let best  = parseInt(localStorage.getItem('fx2_best') || '0');
let tick  = 0;   // frame counter (used for idle animations)

// ── Physics constants ──────────────────────────────────────
// The sh() helper scales physics values proportionally to screen
// height so the game feels identical on a 375px phone and a 900px desktop.
const BASE_H = 640;
function sh(v) { return v * (H / BASE_H); }

const GRAV  = 1600;   // gravity px/s²  (used as sh(GRAV))
const JUMPV = -470;   // jump velocity   (used as sh(JUMPV))
const BSPD  = 150;    // base pipe speed px/s
const MSPD  = 310;    // max pipe speed  px/s
const SACC  = 2;      // speed increase per pipe passed (score < 20)
const GBAS  = 200;    // base pipe gap height px  (scales with sh)
const GMIN  = 135;    // minimum pipe gap px       (scales with sh)
const PW    = 62;     // pipe width px
const PSEP  = 320;    // pipe separation px (distance between pipes)
const GH    = 78;     // ground height px
const BR    = 24;     // bird visual radius px
const HR    = 16;     // bird hit-box radius px (slightly smaller = forgiving)

/* ============================================================
   5. BIRD
   ============================================================ */

const bird = {
  x: 0, y: 0,
  vy: 0,          // vertical velocity
  ang: 0,         // tilt angle (radians)
  wing: 0,        // wing animation timer
  alive: true,
  trail: [],      // motion trail points

  reset() {
    this.x     = W * 0.22;
    this.y     = H * 0.45;
    this.vy    = 0;
    this.ang   = 0;
    this.wing  = 0;
    this.alive = true;
    this.trail = [];
  },

  jump() {
    this.vy = sh(JUMPV);
    sfx.jump();
    ptBurst(this.x, this.y, 5, 'jump');
  },

  update(dt) {
    if (!this.alive) {
      // Dead — just fall and rotate nose-down
      this.vy  = Math.min(this.vy + sh(GRAV) * dt, sh(900));
      this.y   = Math.min(this.y  + this.vy  * dt, H - GH - BR);
      this.ang = Math.min(this.ang + 8 * dt, Math.PI * 0.5);
      return;
    }

    // Apply gravity
    this.vy = Math.min(this.vy + sh(GRAV) * dt, sh(900));
    this.y += this.vy * dt;

    // Smooth tilt: nose-up on ascent, nose-down proportional to fall speed
    const ta   = this.vy < 0 ? -0.42 : Math.min(Math.PI * 0.5, this.vy / 680);
    this.ang  += (ta - this.ang) * Math.min(1, 10 * dt);
    this.wing += dt * 13;

    // Motion trail
    this.trail.unshift({ x: this.x, y: this.y, a: 1 });
    if (this.trail.length > 7) this.trail.pop();
    this.trail.forEach(p => p.a -= dt * 5);
  },

  draw() {
    // Draw glowing trail
    this.trail.forEach(p => {
      if (p.a <= 0) return;
      ctx.globalAlpha = p.a * 0.2;
      ctx.fillStyle   = css('--bglow');
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, BR * 0.68, BR * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.ang);

    const s = BR;

    // Glow aura
    ctx.shadowColor = css('--bglow');
    ctx.shadowBlur  = 16;

    // Body (radial gradient egg shape)
    const bg = ctx.createRadialGradient(-s * 0.1, -s * 0.1, s * 0.05, 0, 0, s * 0.95);
    bg.addColorStop(0,   css('--b1'));
    bg.addColorStop(0.5, css('--b2'));
    bg.addColorStop(1,   css('--b3'));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 1.0, s * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flapping wing
    ctx.shadowBlur = 0;
    ctx.save();
    ctx.rotate(Math.sin(this.wing) * 0.45);
    ctx.fillStyle = css('--bw');
    ctx.beginPath();
    ctx.ellipse(-s * 0.08, s * 0.28, s * 0.55, s * 0.26, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Eye white
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(s * 0.34, -s * 0.18, s * 0.26, s * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(s * 0.40, -s * 0.16, s * 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Eye shine
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(s * 0.44, -s * 0.21, s * 0.05, 0, Math.PI * 2);
    ctx.fill();

    // Beak
    ctx.fillStyle = night ? '#ff6d00' : '#e65100';
    ctx.beginPath();
    ctx.moveTo(s * 0.80, -s * 0.10);
    ctx.lineTo(s * 1.18,  s * 0.04);
    ctx.lineTo(s * 0.80,  s * 0.14);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    ctx.shadowBlur  = 0;
    ctx.globalAlpha = 1;
  }
};

/* ============================================================
   6. PIPES
   ============================================================ */

let pipes = [], pspd = BSPD, pgap = GBAS;

function resetPipes() {
  pipes = [];
  pspd  = BSPD;
  pgap  = GBAS;
}

function spawnPipeAt(x) {
  const gy   = H - GH;
  const minT = 55;
  const maxT = gy - pgap - 55;
  const topH = minT + Math.random() * (maxT - minT);
  pipes.push({ x, topH, botY: topH + pgap, scored: false });
}

function updatePipes(dt) {
  // ── Difficulty curve ──────────────────────────────────────
  if (score < 20) {
    // Phase 1 (easy): gentle ramp in speed, gap slowly shrinks
    pspd = Math.min(220, BSPD + score * SACC);
    pgap = Math.max(sh(160), sh(GBAS) - score * 0.5);
  } else {
    // Phase 2 (hard, score ≥ 20): speed jumps, gap shrinks faster
    const over = score - 20;
    pspd = Math.min(MSPD, 220 + over * 5);
    pgap = Math.max(sh(GMIN), sh(160) - over * 1.2);
  }

  // Pipe spacing tightens gradually after score 20
  const spacing = score < 20
    ? PSEP
    : Math.max(220, PSEP - (score - 20) * 4);

  // Move pipes left
  pipes.forEach(p => p.x -= pspd * dt);

  // Remove pipes that have gone off-screen left
  while (pipes.length && pipes[0].x + PW < 0) pipes.shift();

  // Spawn: ensure a pipe is always queued just past the right edge
  if (pipes.length === 0) spawnPipeAt(W + 200);
  while (pipes[pipes.length - 1].x < W + 50) {
    spawnPipeAt(pipes[pipes.length - 1].x + spacing);
  }

  // Score: award a point each time the bird clears a pipe
  let got = 0;
  pipes.forEach(p => {
    if (!p.scored && p.x + PW < bird.x) { p.scored = true; got++; }
  });
  if (got) {
    score += got;
    hudSet(score);
    sfx.score();
    ptBurst(bird.x, bird.y, 22, 'score');
  }
}

function drawOnePipe(x, y, w, h, isTop) {
  const main = css('--pipe-main');
  const dark = css('--pipe-dark');
  const glow = css('--pipe-glow');

  // Pipe body with gradient shading
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0,   dark);
  g.addColorStop(0.3, main);
  g.addColorStop(0.7, main);
  g.addColorStop(1,   dark);
  ctx.fillStyle   = g;
  ctx.shadowColor = glow;
  ctx.shadowBlur  = 12;
  ctx.fillRect(x, y, w, h);
  ctx.shadowBlur  = 0;

  // Pipe cap (slightly wider, rounded)
  const ch = 20, cw = w + 10, cx = x - 5;
  const cy = isTop ? y + h - ch : y;
  const cg = ctx.createLinearGradient(cx, 0, cx + cw, 0);
  cg.addColorStop(0,    dark);
  cg.addColorStop(0.25, main);
  cg.addColorStop(0.75, main);
  cg.addColorStop(1,    dark);
  ctx.fillStyle   = cg;
  ctx.shadowColor = glow;
  ctx.shadowBlur  = 16;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, 4);
  ctx.fill();
  ctx.shadowBlur  = 0;
}

function drawPipes() {
  const gy = H - GH;
  pipes.forEach(p => {
    drawOnePipe(p.x, 0,      PW, p.topH,        true);   // top pipe
    drawOnePipe(p.x, p.botY, PW, gy - p.botY,   false);  // bottom pipe
  });
}

/* ============================================================
   7. COLLISION DETECTION
   ============================================================ */

function collides() {
  const bx = bird.x, by = bird.y, r = HR;

  // Ground and ceiling
  if (by + r >= H - GH || by - r <= 0) return true;

  // Pipe rectangles
  for (const p of pipes) {
    if (bx + r < p.x || bx - r > p.x + PW) continue; // quick x-axis reject
    if (by - r < p.topH || by + r > p.botY) return true;
  }
  return false;
}

/* ============================================================
   8. BACKGROUND — 3-layer parallax
   ============================================================ */

// Pre-generate star and cloud data once (random positions as fractions 0–1)
const st1 = Array.from({ length: 80 }, () => ({
  x: Math.random(), y: Math.random() * 0.75,
  r: Math.random() * 1.8 + 0.4, tw: Math.random() * Math.PI * 2
}));
const st2 = Array.from({ length: 40 }, () => ({
  x: Math.random(), y: Math.random() * 0.75,
  r: Math.random() * 2   + 0.5, tw: Math.random() * Math.PI * 2
}));
const cl = Array.from({ length: 6 }, () => ({
  x: Math.random(),
  y: 0.06 + Math.random() * 0.38,
  w: 0.10 + Math.random() * 0.13,
  h: 0.04 + Math.random() * 0.05
}));

let o1 = 0, o2 = 0, o3 = 0; // scroll offsets per layer

function updateBg(dt, spd) {
  const f = spd / 600;
  o1 = (o1 + f * 0.05 * dt) % 1;
  o2 = (o2 + f * 0.15 * dt) % 1;
  o3 = (o3 + f * 0.30 * dt) % 1;
  st1.forEach(s => s.tw += dt * 2);
  st2.forEach(s => s.tw += dt * 3);
}

function drawBg() {
  const gy = H - GH;

  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0,    css('--sky-top'));
  sky.addColorStop(0.72, css('--sky-bot'));
  sky.addColorStop(1,    css('--sky-bot'));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  if (night) {
    // Layer 1 — distant twinkling stars (slowest)
    st1.forEach(s => {
      const x = ((s.x + o1) % 1) * W;
      const y = s.y * gy;
      ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(s.tw));
      ctx.fillStyle   = '#aaddff';
      ctx.shadowColor = '#aaddff';
      ctx.shadowBlur  = 3;
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Layer 2 — closer stars
    st2.forEach(s => {
      const x = ((s.x + o2) % 1) * W;
      const y = s.y * gy;
      ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(s.tw));
      ctx.fillStyle   = '#fff';
      ctx.shadowColor = '#66ffff';
      ctx.shadowBlur  = 5;
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.shadowBlur  = 0;

  } else {
    // Day — distant mountain silhouettes
    ctx.fillStyle = css('--mtn');
    for (let i = 0; i < 8; i++) {
      const mx = (((i / 8) + o2) % 1) * W;
      const mh = 52 + (i % 3) * 28;
      ctx.beginPath();
      ctx.moveTo(mx - 54, gy);
      ctx.lineTo(mx,      gy - mh);
      ctx.lineTo(mx + 54, gy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Layer 3 — clouds (fastest)
  ctx.globalAlpha = 1;
  cl.forEach(c => {
    const x  = ((c.x + o3) % 1) * W;
    const y  = c.y * gy;
    const rw = c.w * W;
    const rh = c.h * gy;
    ctx.fillStyle = css('--cloud');
    ctx.beginPath(); ctx.ellipse(x,              y,           rw,       rh,       0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + rw * 0.40,  y - rh * 0.38, rw * 0.68, rh * 0.68, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x - rw * 0.38,  y - rh * 0.28, rw * 0.58, rh * 0.58, 0, 0, Math.PI * 2); ctx.fill();
  });

  // Ground fill
  const gg = ctx.createLinearGradient(0, gy, 0, H);
  gg.addColorStop(0,   css('--grd-top'));
  gg.addColorStop(0.2, css('--grd-bot'));
  gg.addColorStop(1,   css('--grd-bot'));
  ctx.globalAlpha = 1;
  ctx.fillStyle   = gg;
  ctx.fillRect(0, gy, W, GH);

  // Ground glow line
  ctx.strokeStyle = css('--grd-line');
  ctx.shadowColor = css('--grd-line');
  ctx.shadowBlur  = night ? 12 : 4;
  ctx.lineWidth   = 2;
  ctx.beginPath();
  ctx.moveTo(0, gy);
  ctx.lineTo(W, gy);
  ctx.stroke();
  ctx.shadowBlur  = 0;
}

/* ============================================================
   9. PARTICLES
   ============================================================ */

let pts = [];

function ptBurst(x, y, n, type) {
  for (let i = 0; i < n; i++) {
    const a  = Math.random() * Math.PI * 2;
    const sp = (type === 'score' ? 138 : 62) + Math.random() * 80;
    const cols = type === 'score'
      ? ['#ffd700', '#ff8f00', '#ffca28', '#00e676', '#00f5ff', '#ff2d78']
      : (night ? ['#00f5ff', '#80deea'] : ['#fdd835', '#fff176']);
    pts.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 1,
      decay: 1.5 + Math.random() * 0.8,
      r: 3.2 + Math.random() * 3,
      color: cols[Math.floor(Math.random() * cols.length)]
    });
  }
}

function updatePts(dt) {
  pts = pts.filter(p => {
    p.x    += p.vx * dt;
    p.y    += p.vy * dt;
    p.vy   += 200 * dt; // gravity on particles
    p.life -= p.decay * dt;
    return p.life > 0;
  });
}

function drawPts() {
  pts.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle   = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur  = 7;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.shadowBlur  = 0;
}

/* ============================================================
  10. AUDIO — Web Audio API (no external files needed)
   ============================================================ */

const sfx = (() => {
  let ac = null;

  function init() {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function tone(freq, type, dur, vol = 0.27, delay = 0) {
    try {
      const a = init();
      const o = a.createOscillator();
      const g = a.createGain();
      o.connect(g);
      g.connect(a.destination);
      o.type = type;
      o.frequency.setValueAtTime(freq, a.currentTime + delay);
      g.gain.setValueAtTime(vol, a.currentTime + delay);
      g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + delay + dur);
      o.start(a.currentTime + delay);
      o.stop(a.currentTime  + delay + dur + 0.02);
    } catch (e) { /* AudioContext may be blocked — fail silently */ }
  }

  return {
    jump()  { tone(520, 'sine',     0.12, 0.24); tone(720, 'sine',     0.08, 0.12, 0.07); },
    score() { tone(880, 'sine',     0.10, 0.20); tone(1100,'sine',     0.10, 0.20, 0.10); tone(1320,'triangle', 0.12, 0.20, 0.20); },
    hit()   { tone(180, 'sawtooth', 0.15, 0.38); tone(100, 'square',   0.20, 0.32, 0.08); },
    death() { tone(220, 'sawtooth', 0.18, 0.42); tone(140, 'sawtooth', 0.20, 0.48, 0.18); tone(80, 'square', 0.25, 0.48, 0.40); },
  };
})();

/* ============================================================
  11. HUD SCORE (animated counter)
   ============================================================ */

const svEl = document.getElementById('sv');
let hvd = 0, htgt = 0, hani = null;

function hudSet(n) {
  htgt = n;
  if (!hani) hStep();
}

function hStep() {
  if (hvd < htgt) {
    hvd++;
    svEl.textContent = hvd;
    svEl.classList.add('pop');
    setTimeout(() => svEl.classList.remove('pop'), 125);
    hani = requestAnimationFrame(hStep);
  } else {
    hani = null;
  }
}

function hudReset() {
  hvd = 0; htgt = 0;
  svEl.textContent = '0';
  if (hani) { cancelAnimationFrame(hani); hani = null; }
}

/* ============================================================
  12. GAME LIFECYCLE
   ============================================================ */

let shake = 0, flash = 0;

function startGame() {
  resize();
  score = 0; tick = 0;
  hudReset();
  bird.reset();
  resetPipes();
  pts   = [];
  shake = 0;
  flash = 0;
  phase = 'play';
  showScr(null);
  document.getElementById('hud').classList.remove('off');
}

function killBird() {
  if (!bird.alive) return;
  bird.alive = false;
  phase      = 'dead';
  shake      = 14;
  flash      = 0.6;

  sfx.death();
  if (navigator.vibrate) navigator.vibrate([80, 30, 80]); // haptic on mobile

  // Save best score
  if (score > best) {
    best = score;
    localStorage.setItem('fx2_best', best);
  }

  // Show game-over screen after brief death animation
  setTimeout(() => {
    document.getElementById('hud').classList.add('off');
    document.getElementById('vs').textContent    = score;
    document.getElementById('vb').textContent    = best;
    document.getElementById('medal').textContent = medal(score);
    showScr('over');
  }, 920);
}

function medal(s) {
  if (s >= 40) return '🏆';
  if (s >= 20) return '🥇';
  if (s >= 10) return '🥈';
  if (s >= 5)  return '🥉';
  return '';
}

function onAction() {
  if (phase === 'start') { startGame(); return; }
  if (phase === 'play')  { bird.jump(); return; }
}

function doPause() {
  phase = 'pause';
  showScr('pause');
  document.getElementById('bpause').textContent = '▶';
}

function doResume() {
  phase = 'play';
  showScr(null);
  document.getElementById('bpause').textContent = '⏸';
}

function doMenu() {
  phase = 'start';
  document.getElementById('hud').classList.add('off');
  document.getElementById('bpause').textContent = '⏸';
  showScr('start');
  resize();
  bird.reset();
  resetPipes();
}

/* ============================================================
  13. MAIN LOOP
   ============================================================ */

let lastT = 0;

function loop(ts) {
  requestAnimationFrame(loop);

  // Delta time — capped to prevent spiral-of-death on tab focus
  const dt = Math.min((ts - lastT) / 1000, 0.05);
  lastT = ts;
  tick++;

  // ── Update ────────────────────────────────────────────────
  if (phase === 'play' || phase === 'dead') {
    updateBg(dt, pspd);
    bird.update(dt);
    updatePts(dt);

    if (phase === 'play') {
      updatePipes(dt);
      if (collides()) {
        sfx.hit();
        if (navigator.vibrate) navigator.vibrate(40);
        killBird();
      }
    }

    flash = Math.max(0, flash - dt * 2.8);
    if (shake > 0) shake = Math.max(0, shake - dt * 70);

  } else if (phase === 'start') {
    // Idle animation on start screen
    updateBg(dt, BSPD * 0.4);
    bird.y    = H * 0.45 + Math.sin(tick * 0.055) * 10;
    bird.wing += dt * 10;
    bird.ang   = Math.sin(tick * 0.045) * 0.18;
    updatePts(dt);
  }

  // ── Render ────────────────────────────────────────────────
  ctx.save();
  if (shake > 0) {
    ctx.translate(
      (Math.random() * 2 - 1) * shake,
      (Math.random() * 2 - 1) * shake
    );
  }

  drawBg();
  if (phase !== 'start') drawPipes();
  bird.draw();
  drawPts();

  // Red flash on collision
  if (flash > 0) {
    ctx.globalAlpha = flash;
    ctx.fillStyle   = '#ff2d78';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/* ============================================================
  14. INPUT HANDLING
   ============================================================ */

// Desktop: keyboard
window.addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    onAction();
  }
  if ((e.code === 'Escape' || e.code === 'KeyP') && phase === 'play') doPause();
});

// Desktop: mouse click (ignore clicks on UI buttons)
window.addEventListener('mousedown', e => {
  if (e.target.closest('.btn,.ib')) return;
  if (e.button === 0) onAction();
});

// Mobile: touch tap — passive:false eliminates the 300ms delay and blocks scroll
window.addEventListener('touchstart', e => {
  if (e.target.closest('.btn,.ib')) return;
  e.preventDefault(); // blocks scroll + double-tap zoom + 300ms delay
  onAction();
}, { passive: false });

// Block pinch-to-zoom during gameplay
window.addEventListener('touchmove', e => {
  if (e.touches.length > 1) e.preventDefault();
}, { passive: false });

// ── Button click handlers ──────────────────────────────────
document.getElementById('bplay').addEventListener('click',  e => { e.stopPropagation(); startGame(); });
document.getElementById('brst').addEventListener('click',   e => { e.stopPropagation(); startGame(); });
document.getElementById('bres').addEventListener('click',   e => { e.stopPropagation(); doResume(); });
document.getElementById('bquit').addEventListener('click',  e => { e.stopPropagation(); doMenu(); });
document.getElementById('bmenu').addEventListener('click',  e => { e.stopPropagation(); doMenu(); });
document.getElementById('bpause').addEventListener('click', e => {
  e.stopPropagation();
  if (phase === 'play')  doPause();
  else if (phase === 'pause') doResume();
});

// Theme toggle buttons (start screen + HUD)
document.querySelectorAll('.th').forEach(b =>
  b.addEventListener('click', e => { e.stopPropagation(); applyTheme(!night); })
);

/* ============================================================
  15. BOOT
   ============================================================ */

applyTheme(false);   // start in Day mode
bird.reset();
resetPipes();
showScr('start');
lastT = performance.now();
requestAnimationFrame(ts => { lastT = ts; requestAnimationFrame(loop); });
