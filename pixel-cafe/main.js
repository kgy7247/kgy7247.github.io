// @ts-check
// PixelCore — 「작은 카페」 미니 카페 게임 화면: the app, the moving pieces and the HUD.
// The room itself is baked in scene.js; this file runs it and draws what moves over it.
import { createApp, bakeScene, Z, DEPTH, createUiTheme, panel, uiText, hash2 } from './engine/pixelcore.js';
import { W, H, LAYERS, STAGES, ENV } from './scene.js';

const BAKED = bakeScene({ seed: 7, view: [W, H], layers: LAYERS, stages: STAGES });

/* ------------------------------------------------------------------ per-frame motion */
const PENDANTS = [{ x: 120, y: 20, len: 58, phase: 0 }, { x: 330, y: 20, len: 52, phase: 2.1 }];

const RAIN = [];
for (let i = 0; i < 78; i++) {
  RAIN.push({
    x: 300 + hash2(i, 1, 21) * 162,
    speed: 62 + hash2(i, 2, 21) * 90,
    len: 4 + Math.round(hash2(i, 3, 21) * 6),
    off: hash2(i, 4, 21) * 160,
    slant: 1.1 + hash2(i, 5, 21) * 0.8,
  });
}
const DRIPS = [];
for (let i = 0; i < 7; i++) DRIPS.push({ x: 306 + hash2(i, 6, 22) * 150, off: hash2(i, 7, 22) * 120, speed: 5 + hash2(i, 8, 22) * 7, len: 5 + Math.round(hash2(i, 9, 22) * 9) });

const PUFFS = [];
for (let i = 0; i < 12; i++) PUFFS.push({ off: hash2(i, 1, 31) * 46, sway: hash2(i, 2, 31) * 6.28, size: 2 + Math.round(hash2(i, 3, 31) * 2) });

/** the pendant: cord, cone, lit lip, bulb — a pure function of the scene time */
function drawPendant(r, p, t) {
  const a = Math.round(Math.sin(t * 0.9 + p.phase) * 2) / p.len;   // a 0–2 px swing at the shade
  const sx = p.x, sy = p.y;
  const ca = Math.cos(a), sa = Math.sin(a);
  const P = (dx, dy) => [Math.round(sx + dx * ca - dy * sa), Math.round(sy + dx * sa + dy * ca)];
  r.batch.style({ z: 0.34, occ: 0, emis: 0, outline: null, shade: 'flat' });
  const c0 = P(0, 2), c1 = P(0, p.len - 14);
  r.batch.line(c0[0], c0[1], c1[0], c1[1], 1, WOOD[2]);
  const s0 = P(-5, p.len - 14), s1 = P(5, p.len - 14), s2 = P(10, p.len - 2), s3 = P(-10, p.len - 2);
  r.batch.poly([s0[0], s0[1], s1[0], s1[1], s2[0], s2[1], s3[0], s3[1]], WOOD[4]);
  const l0 = P(-9, p.len - 3), l1 = P(9, p.len - 3);
  r.batch.style({ z: 0.34, occ: 0, emis: 96, outline: null, shade: 'flat' });
  r.batch.line(l0[0], l0[1], l1[0], l1[1], 2, WARM[8]);
  r.batch.style({ z: 0.339, occ: 0, emis: 150, outline: null, shade: 'flat' });
  const b = P(0, p.len + 1);
  r.batch.rect(b[0] - 2, b[1], 4, 3, CREAM[9]);
  return b;
}

/** @param {any} app */
const cafeScene = (app) => ({
  camera: { x: 0, y: 0 },
  enter() {
    app.renderer.setEnvironment(ENV);
    app.renderer.preloadPalette('cafe');
    app.setLayers(BAKED);
  },
  render(r) {
    const t = r.time;
    // ---- the pendants, and the light of their bulbs ----
    for (const p of PENDANTS) {
      const b = drawPendant(r, p, t);
      r.addLight({ x: b[0], y: b[1] + 2, color: LAMP_COLOR, intensity: LAMP_POWER, radius: 132, kind: 'point', important: true, name: 'pendant', gi: 1.2 });
    }
    // the moon through the window: a soft, cool pool over the counter's right side
    r.addLight({ x: 380, y: 120, color: COOL_COLOR, intensity: COOL_POWER, radius: 150, kind: 'point', soft: true, aspect: 1.35, gi: 0.5, name: 'window' });
    // the candle on the sill: a small, breathing flame
    const fl = 0.85 + 0.25 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
    r.addLight({ x: 448, y: 173, color: CANDLE_COLOR, intensity: 0.55 * fl, radius: 44, kind: 'point', soft: true, name: 'candle' });
    r.fx.style({ blend: 'add', lit: false, gain: 1.2, z: 0.4 });
    r.fx.rect(447, 171 - Math.round(fl * 2), 3, 3 + Math.round(fl * 2), 0xffd08a, 0.9);
    r.fx.glow(448, 172, 7, 0xffb060, 0.35);

    // ---- steam off the machine ----
    r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: 0.36 });
    for (let i = 0; i < PUFFS.length; i++) {
      const p = PUFFS[i];
      const u = ((t * 13 + p.off) % 46) / 46;            // 0 at the spout, 1 as it fades
      const y = Math.round(168 - u * 48);
      const x = Math.round(172 + Math.sin(u * 5 + p.sway + t * 1.3) * (2 + u * 5));
      const a = (1 - u) * 0.4;
      const s = p.size + Math.round(u * 2);
      r.fx.rect(x, y, s, s - 1, 0xe8dcc8, a * 0.9);
      r.fx.rect(x + 1, y + 1, Math.max(1, s - 2), 1, 0xf8f0e0, a * 0.5);
    }

    // ---- rain outside: only over what is beyond the glass ----
    r.fx.style({ blend: 'alpha', lit: false, gain: 1, on: [0.58, 1], air: true, z: 0.58 });
    for (let i = 0; i < RAIN.length; i++) {
      const d = RAIN[i];
      const y = 30 + ((t * d.speed + d.off) % 158);
      const x = d.x + (y - 30) * 0.06 * d.slant;
      r.fx.line(Math.round(x), Math.round(y), Math.round(x + 0.5 * d.slant), Math.round(y + d.len), 1, 0xa8c4e8, i % 4 === 0 ? 0.5 : 0.3);
    }
    // drops on the pane: slow, bent, catching the room's warm light
    for (let i = 0; i < DRIPS.length; i++) {
      const d = DRIPS[i];
      const y = 40 + ((t * d.speed + d.off) % 128);
      const x = d.x + Math.sin(y * 0.13 + i) * 1.5;
      r.fx.rect(Math.round(x), Math.round(y), 1, d.len, 0xd8e4f0, 0.34);
      r.fx.rect(Math.round(x), Math.round(y + d.len - 2), 1, 2, 0xffe8c0, 0.5);
    }

    // ---- the cat's tail, swishing on the counter ----
    r.batch.style({ z: 0.408, occ: 0, emis: 0, outline: null, shade: 'flat' });
    for (let s = 0; s < 5; s++) {
      const u = s / 4;
      const ang = -2.3 + Math.sin(t * 0.8 + 1) * 0.5 + u * 1.9;
      const x0 = 406 - u * 2 - Math.cos(ang) * (2 + u * 5);
      const y0 = CTOP - 6 - Math.sin(ang) * (2 + u * 6);
      const ang2 = -2.3 + Math.sin(t * 0.8 + 1) * 0.5 + (u + 0.25) * 1.9;
      const x1 = 406 - (u + 0.25) * 2 - Math.cos(ang2) * (2 + (u + 0.25) * 5);
      const y1 = CTOP - 6 - Math.sin(ang2) * (2 + (u + 0.25) * 6);
      r.batch.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), 2 - (u > 0.7 ? 1 : 0), s > 2 ? WOOD[3] : WOOD[2]);
    }
  },
  time() {},
  inspect() {
    return { palette: PALETTE.length, layers: LAYERS.length, pendants: PENDANTS.length, rain: RAIN.length };
  },
  boxes() { return []; },
});

const THEME = createUiTheme({
  fill: 0x17100d, fillAlpha: 0.8, cell: 0x2a1c14, frame: 0x7a5634, frameLo: 0x2a1a12,
  inner: 0x120b08, text: 0xf2ddbe, textHi: 0xfff6e6, textDim: 0xa78a6c, accent: 0xffc070,
});

/** @param {any} app */
function withUi(app) {
  const scene = cafeScene(app);
  return Object.assign(scene, {
    /** @param {any} ui */
    drawUi(ui) {
      // top left: the purse
      panel(ui, 6, 6, 66, 15, THEME.panels.tag);
      ui.rect(11, 11, 5, 5, 0xe8bc72);
      ui.rect(12, 12, 3, 3, 0x7a5220);
      uiText(ui, '1,240', 20, 10, THEME);
      // top right: the shop is open
      panel(ui, 400, 6, 74, 15, THEME.panels.tag);
      ui.rect(405, 12, 3, 3, 0x7ee08a);
      uiText(ui, 'OPEN', 412, 10, THEME);
      // bottom right: the order slip
      panel(ui, 350, 244, 124, 20, THEME.panels.cell);
      uiText(ui, 'ORDER  1', 355, 247, THEME);
      uiText(ui, 'LATTE  x1', 355, 256, THEME);
    },
  });
}

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
const app = await createApp({
  canvas, width: W, height: H, seed: 7,
  scenes: { cafe: withUi }, initial: 'cafe',
  rendererOptions: { depth: DEPTH },
});
app.start();
