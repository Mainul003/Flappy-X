# 🐦 FlappyX — Neon Edition

**Game Developer:** Mainul Fuad

A modern, polished Flappy Bird clone built with **vanilla JavaScript** and the **Canvas API**. No frameworks, no dependencies, no build step — just open `index.html` and play.

[![Live Demo](https://img.shields.io/badge/Play-Live%20Demo-brightgreen)](#)
![HTML5](https://img.shields.io/badge/HTML5-Canvas-orange)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-yellow)
![Mobile](https://img.shields.io/badge/Mobile-Friendly-blue)

---

## 📸 Preview

| Day Mode | Night Mode |
|----------|------------|
| Blue sky, green pipes, yellow bird | Dark neon sky, cyan pipes, teal bird |

---

## 🚀 Getting Started

### Play instantly (no setup)
```bash
# Clone the repo
git clone https://github.com/your-username/flappyx-game.git

# Open in browser — no server needed
open index.html
```

### Or serve locally (optional, for dev)
```bash
npx serve .
# or
python3 -m http.server 8080
```

---

## 📁 Project Structure

```
flappyx-game/
├── index.html   — HTML markup & screen overlays
├── style.css    — All styles: themes, layout, buttons, HUD, responsive
├── game.js      — Full game logic (15 commented sections)
└── README.md    — This file
```

---

## 🎮 Controls

| Platform | Action |
|----------|--------|
| 🖥 Desktop | `Space` or `↑ Arrow` or **Mouse Click** to jump |
| 📱 Mobile  | **Tap** anywhere on screen to jump |
| ⏸ Pause   | `P` or `Escape` key, or the ⏸ button |

---

## ✨ Features

### Gameplay
- Smooth **delta-time physics** — runs consistently at any frame rate
- **Gravity + jump** feel natural, scaled proportionally to screen height
- **Difficulty curve**: gentle ramp from score 0–20, then significant speed + gap challenge after 20
- Pipe gap and spacing tighten progressively — never feels the same twice

### Visuals
- 🌙 **Day / Night theme toggle** — full sky, ground, pipe, bird color system switch
- **3-layer parallax background** — stars twinkle, clouds drift, mountains scroll
- Bird with **animated wing flap**, smooth tilt, motion trail, and radial gradient body
- **Screen shake** + red flash on death
- **Particle bursts** on jump and pipe-clear
- **Score pop animation** on HUD

### Audio (no files — all synthesized)
- Jump, score, hit, and death sounds via Web Audio API oscillators

### Mobile
- **Zero-delay touch** (`passive: false` + `preventDefault`)
- **Device pixel ratio** canvas scaling — crisp on retina/AMOLED screens
- Physics scaled to screen height — feels identical on phone and desktop
- Pinch-zoom blocked during gameplay
- Haptic feedback (`navigator.vibrate`) on death
- Large touch-friendly buttons on small screens

### Persistence
- Best score saved to `localStorage` — survives page refresh

### Medals
| Score | Medal |
|-------|-------|
| 5+    | 🥉    |
| 10+   | 🥈    |
| 20+   | 🥇    |
| 40+   | 🏆    |

---

## 🏗 Code Architecture

`game.js` is split into 15 clearly labelled sections:

| # | Section | Responsibility |
|---|---------|----------------|
| 1 | Canvas & Resize | DPR-aware canvas scaling, window resize handler |
| 2 | Theme | Day/Night CSS variable toggling |
| 3 | Screen Manager | Show/hide start, pause, game-over overlays |
| 4 | Game State & Constants | Physics constants, `sh()` screen-height scaler |
| 5 | Bird | Physics, tilt, wing animation, trail, drawing |
| 6 | Pipes | Spawn, move, difficulty ramp, scoring, drawing |
| 7 | Collision Detection | AABB hit-test vs pipes, ground, ceiling |
| 8 | Background | 3-layer parallax — stars/mountains, clouds, ground |
| 9 | Particles | Burst emitter for jump and score effects |
| 10 | Audio | Web Audio API synthesized SFX (no files) |
| 11 | HUD Score | Animated counter with pop effect |
| 12 | Game Lifecycle | startGame, killBird, pause, resume, menu |
| 13 | Main Loop | `requestAnimationFrame` + delta time |
| 14 | Input Handling | Keyboard, mouse, touch, pinch-zoom block |
| 15 | Boot | Initial setup and first frame |

---

## ⚙️ Physics Tuning

All constants are at the top of `game.js` and clearly commented:

```js
const GRAV  = 1600;   // gravity strength (px/s²)
const JUMPV = -470;   // jump velocity    (px/s)
const BSPD  = 150;    // base pipe speed  (px/s)
const MSPD  = 310;    // max pipe speed   (px/s)
const SACC  = 2;      // speed ramp per pipe
const GBAS  = 200;    // starting pipe gap (px)
const GMIN  = 135;    // minimum pipe gap  (px)
const PSEP  = 320;    // spacing between pipes (px)
const BR    = 24;     // bird visual radius
const HR    = 16;     // hit-box radius (forgiving)
```

> All physics values that affect vertical feel are passed through `sh(v)` which scales them proportionally to screen height — guaranteeing identical feel on any device.

---

## 🌐 Browser Support

| Browser | Support |
|---------|---------|
| Chrome 90+ | ✅ Full |
| Firefox 88+ | ✅ Full |
| Safari 15+ | ✅ Full |
| Edge 90+ | ✅ Full |
| iOS Safari 15+ | ✅ Full |
| Android Chrome | ✅ Full |

> Requires: `Canvas API`, `Web Audio API`, `requestAnimationFrame`, `localStorage`

---

## 📄 License

MIT — free to use, modify, and distribute.

---

## 🙏 Credits

Built with ❤️ using:
- [Orbitron](https://fonts.google.com/specimen/Orbitron) & [Rajdhani](https://fonts.google.com/specimen/Rajdhani) — Google Fonts
- Canvas API & Web Audio API — browser native
- Zero external dependencies
