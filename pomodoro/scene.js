(() => {
  "use strict";

  const PALETTES = {
    "lofi-night": {
      wall: "#252040",
      wallShade: "#1c1833",
      desk: "#4e332e",
      deskTop: "#6b473e",
      deskEdge: "#35211e",
      skyFocus: "#111029",
      skyBreak: "#2a1e47",
      moon: "#fef08a",
      star: "#e9d5ff",
      city: "#1b1838",
      cityLit: "#facc15",
      windowFrame: "#3b3461",
      rain: "#7dd3fc",
      lamp: "#f59e0b",
      lampGlow: "rgba(250, 204, 21, 0.14)",
      monitor: "#312c52",
      screen: "#152538",
      screenText: "#4ade80",
      mug: "#f87171",
      steam: "#e2e8f0",
      cat: "#f4a261",
      catDark: "#d97736",
      catEye: "#111029",
      radio: "#6366f1",
      note: "#facc15",
      eqBar: "#4ade80",
      eqPeak: "#facc15",
      eqBg: "#121022",
    },
    "cafe-warm": {
      wall: "#473228",
      wallShade: "#38261e",
      desk: "#5c3a28",
      deskTop: "#7d5039",
      deskEdge: "#3b2418",
      skyFocus: "#241926",
      skyBreak: "#542e32",
      moon: "#fde68a",
      star: "#fef3c7",
      city: "#2b1d24",
      cityLit: "#fbbf24",
      windowFrame: "#6b4737",
      rain: "#bae6fd",
      lamp: "#e9c46a",
      lampGlow: "rgba(233, 196, 106, 0.16)",
      monitor: "#3b2c26",
      screen: "#1f2421",
      screenText: "#e9c46a",
      mug: "#e76f51",
      steam: "#fdf3e7",
      cat: "#f4d5b1",
      catDark: "#cfa072",
      catEye: "#1b100c",
      radio: "#2a9d8f",
      note: "#e9c46a",
      eqBar: "#e9c46a",
      eqPeak: "#e76f51",
      eqBg: "#231611",
    },
    gameboy: {
      wall: "#8bac0f",
      wallShade: "#306230",
      desk: "#306230",
      deskTop: "#8bac0f",
      deskEdge: "#0f380f",
      skyFocus: "#0f380f",
      skyBreak: "#306230",
      moon: "#9bbc0f",
      star: "#9bbc0f",
      city: "#306230",
      cityLit: "#9bbc0f",
      windowFrame: "#0f380f",
      rain: "#9bbc0f",
      lamp: "#9bbc0f",
      lampGlow: "rgba(155, 188, 15, 0.15)",
      monitor: "#0f380f",
      screen: "#306230",
      screenText: "#9bbc0f",
      mug: "#9bbc0f",
      steam: "#9bbc0f",
      cat: "#9bbc0f",
      catDark: "#306230",
      catEye: "#0f380f",
      radio: "#0f380f",
      note: "#9bbc0f",
      eqBar: "#8bac0f",
      eqPeak: "#9bbc0f",
      eqBg: "#0f380f",
    },
  };

  class PixelSceneRenderer {
    constructor(sceneCanvas, eqCanvas) {
      this.canvas = sceneCanvas;
      this.ctx = sceneCanvas.getContext("2d");
      this.ctx.imageSmoothingEnabled = false;

      this.eqCanvas = eqCanvas;
      this.eqCtx = eqCanvas.getContext("2d");
      this.eqCtx.imageSmoothingEnabled = false;

      this.state = {
        theme: "lofi-night",
        mode: "focus",
        isRunning: false,
        radioPlaying: false,
        rainLevel: 0.35,
      };

      this.frame = 0;
      this.lastTick = 0;
      this.rainDrops = Array.from({ length: 18 }, () => ({
        x: 14 + Math.floor(Math.random() * 68),
        y: 8 + Math.floor(Math.random() * 44),
        speed: 1 + (Math.random() > 0.5 ? 1 : 0),
      }));

      this.stars = [
        [18, 12], [27, 17], [36, 11], [48, 15], [58, 10],
        [72, 14], [24, 24], [43, 22], [65, 21], [77, 18],
      ];

      this.notes = [
        { x: 22, y: 54, life: 0 },
        { x: 28, y: 48, life: 12 },
      ];
    }

    setState(partial) {
      Object.assign(this.state, partial);
    }

    start(getSpectrumFn) {
      this.getSpectrumFn = getSpectrumFn;
      const loop = (ts) => {
        if (ts - this.lastTick >= 110) {
          this.lastTick = ts;
          this.frame++;
          this.drawScene();
        }
        this.drawEqualizer();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    px(x, y, w, h, color) {
      this.ctx.fillStyle = color;
      this.ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
    }

    drawScene() {
      const p = PALETTES[this.state.theme] || PALETTES["lofi-night"];
      const isBreak = this.state.mode !== "focus";
      const f = this.frame;

      // Wall background
      this.px(0, 0, 160, 90, p.wall);
      this.px(0, 56, 160, 10, p.wallShade);

      // Bookshelf / poster on right wall
      this.px(100, 10, 48, 22, p.windowFrame);
      this.px(102, 12, 44, 18, p.wallShade);
      // Little pixel books
      this.px(104, 18, 4, 12, p.mug);
      this.px(109, 20, 4, 10, p.lamp);
      this.px(114, 17, 5, 13, p.radio);
      this.px(120, 21, 4, 9, p.cat);
      this.px(126, 19, 4, 11, p.screenText);
      // Tiny potted plant on shelf
      this.px(136, 24, 6, 6, p.mug);
      this.px(137, 20, 4, 4, p.screenText);
      this.px(135, 22, 2, 2, p.screenText);
      this.px(142, 21, 2, 3, p.screenText);

      // Window frame
      this.px(10, 6, 78, 50, p.windowFrame);
      this.px(13, 9, 72, 44, isBreak ? p.skyBreak : p.skyFocus);

      // Stars
      this.stars.forEach(([sx, sy], i) => {
        if ((f + i * 3) % 7 !== 0) {
          this.px(sx, sy, 1, 1, p.star);
        }
      });

      // Crescent moon
      this.px(66, 12, 8, 8, p.moon);
      this.px(69, 12, 6, 6, isBreak ? p.skyBreak : p.skyFocus);

      // Distant city silhouette
      const buildings = [
        [13, 38, 10, 15],
        [23, 33, 12, 20],
        [35, 41, 9, 12],
        [44, 35, 13, 18],
        [57, 39, 11, 14],
        [68, 32, 17, 21],
      ];
      buildings.forEach(([bx, by, bw, bh]) => {
        this.px(bx, by, bw, bh, p.city);
      });

      // Lit city windows
      const litWin = [
        [16, 41], [20, 45], [26, 36], [30, 40], [26, 44],
        [47, 38], [52, 42], [60, 43], [71, 36], [76, 39], [80, 44],
      ];
      litWin.forEach(([wx, wy], i) => {
        if ((i + Math.floor(f / 20)) % 4 !== 0) {
          this.px(wx, wy, 2, 2, p.cityLit);
        }
      });

      // Rain inside window if rain active
      if (this.state.rainLevel > 0.04) {
        const count = Math.max(4, Math.floor(this.rainDrops.length * this.state.rainLevel));
        for (let i = 0; i < count; i++) {
          const d = this.rainDrops[i];
          d.y += d.speed * 2;
          d.x -= 1;
          if (d.y > 51 || d.x < 13) {
            d.y = 9 + Math.floor(Math.random() * 8);
            d.x = 16 + Math.floor(Math.random() * 68);
          }
          this.px(d.x, d.y, 1, 3, p.rain);
        }
      }

      // Window crossbars
      this.px(48, 9, 2, 44, p.windowFrame);
      this.px(13, 30, 72, 2, p.windowFrame);

      // Desk surface
      this.px(0, 64, 160, 5, p.deskTop);
      this.px(0, 69, 160, 3, p.deskEdge);
      this.px(0, 72, 160, 18, p.desk);

      // Desk Lamp (right side)
      this.px(138, 61, 10, 3, p.monitor);
      this.px(142, 46, 2, 15, p.monitor);
      this.px(133, 44, 11, 2, p.monitor);
      this.px(129, 44, 8, 5, p.lamp);
      // Warm light cone
      this.ctx.fillStyle = p.lampGlow;
      this.ctx.beginPath();
      this.ctx.moveTo(129, 49);
      this.ctx.lineTo(137, 49);
      this.ctx.lineTo(148, 66);
      this.ctx.lineTo(114, 66);
      this.ctx.closePath();
      this.ctx.fill();

      // Retro Monitor (center)
      this.px(64, 38, 36, 23, p.monitor);
      this.px(67, 41, 30, 17, p.screen);
      this.px(78, 61, 8, 3, p.monitor);
      this.px(73, 63, 18, 2, p.windowFrame);

      // Monitor screen content
      if (isBreak) {
        // Cozy pixel heart on break
        this.px(79, 46, 2, 2, p.mug);
        this.px(83, 46, 2, 2, p.mug);
        this.px(78, 48, 8, 2, p.mug);
        this.px(79, 50, 6, 2, p.mug);
        this.px(81, 52, 2, 2, p.mug);
      } else {
        // Code lines + blinking cursor
        this.px(70, 44, 12, 2, p.screenText);
        this.px(70, 48, 18, 2, p.screenText);
        this.px(70, 52, 9, 2, p.screenText);
        if (this.state.isRunning && f % 4 < 2) {
          this.px(81, 52, 3, 2, p.lamp);
        }
      }

      // Keyboard in front of monitor
      this.px(68, 66, 28, 3, p.windowFrame);
      this.px(70, 67, 24, 1, p.wallShade);

      // Pixel Radio on left side of desk
      this.px(14, 52, 22, 12, p.radio);
      this.px(16, 54, 10, 5, p.screen);
      this.px(28, 55, 5, 5, p.windowFrame);
      this.px(17, 61, 3, 2, this.state.radioPlaying ? p.screenText : p.wallShade);
      // Antenna
      this.px(16, 46, 1, 6, p.steam);

      // Floating musical notes if radio is playing
      if (this.state.radioPlaying) {
        this.notes.forEach((n, idx) => {
          const offset = (f + idx * 8) % 18;
          const nx = 18 + idx * 9 + ((offset % 4 < 2) ? 0 : 1);
          const ny = 48 - offset;
          this.px(nx, ny, 2, 2, p.note);
          this.px(nx + 1, ny - 3, 1, 3, p.note);
          this.px(nx + 2, ny - 3, 2, 1, p.note);
        });
      }

      // Steaming Coffee Mug
      this.px(108, 56, 8, 8, p.mug);
      this.px(116, 58, 2, 4, p.mug);
      // Animated steam
      const sShift = f % 6;
      this.px(110 + (sShift % 2), 52 - (sShift % 3), 1, 2, p.steam);
      this.px(113 - (sShift % 2), 50 - ((sShift + 2) % 3), 1, 2, p.steam);

      // Cute Pixel Cat on desk (left-center)
      const cx = 42;
      const cy = 53;
      // Body
      this.px(cx, cy + 4, 12, 7, p.cat);
      this.px(cx + 2, cy + 6, 8, 5, p.catDark);
      // Head
      this.px(cx + 1, cy, 9, 6, p.cat);
      // Ears
      this.px(cx + 1, cy - 2, 2, 2, p.cat);
      this.px(cx + 8, cy - 2, 2, 2, p.cat);
      // Eyes (blink or sleep on break)
      const blinking = f % 18 === 0;
      if (isBreak || blinking) {
        this.px(cx + 3, cy + 3, 2, 1, p.catEye);
        this.px(cx + 7, cy + 3, 2, 1, p.catEye);
      } else {
        this.px(cx + 3, cy + 2, 1, 2, p.catEye);
        this.px(cx + 7, cy + 2, 1, 2, p.catEye);
      }
      // Tail wag
      const tailUp = f % 8 < 4;
      this.px(cx + 12, tailUp ? cy + 5 : cy + 7, 3, 2, p.cat);
      this.px(cx + 14, tailUp ? cy + 3 : cy + 6, 2, 2, p.cat);

      // Floating "z" when cat naps during break
      if (isBreak && f % 10 < 7) {
        const zOff = f % 6;
        this.px(cx + 11, cy - 4 - zOff, 3, 1, p.steam);
        this.px(cx + 12, cy - 3 - zOff, 1, 1, p.steam);
        this.px(cx + 11, cy - 2 - zOff, 3, 1, p.steam);
      }
    }

    drawEqualizer() {
      const ctx = this.eqCtx;
      const w = this.eqCanvas.width;
      const h = this.eqCanvas.height;
      const p = PALETTES[this.state.theme] || PALETTES["lofi-night"];

      ctx.fillStyle = p.eqBg;
      ctx.fillRect(0, 0, w, h);

      const bars = 16;
      const spectrum = this.getSpectrumFn ? this.getSpectrumFn(bars) : new Uint8Array(bars);
      const barW = 6;
      const gap = 2;

      for (let i = 0; i < bars; i++) {
        const val = this.state.radioPlaying ? spectrum[i] : 0;
        const blocks = this.state.radioPlaying
          ? Math.max(1, Math.min(7, Math.round((val / 210) * 7)))
          : 1;

        for (let b = 0; b < blocks; b++) {
          const bx = i * (barW + gap) + 1;
          const by = h - (b + 1) * 4;
          ctx.fillStyle = b >= 5 ? p.eqPeak : p.eqBar;
          ctx.fillRect(bx, by, barW, 3);
        }
      }
    }
  }

  window.PixelSceneRenderer = PixelSceneRenderer;
})();
