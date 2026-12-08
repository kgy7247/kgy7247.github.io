// @ts-check
// PixelCore — 「작은 카페」 미니 카페 게임 화면
//
// A cosy late-night cafe seen as a mini-game screen:
//   layers   sky (rainy night) · far (city blocks) · mid (across the street) · street (near pavement)
//            play (the room) · fore (a stool back and a hanging plant, framing)
//   light    a cool moon through the window on the right, two warm pendants over the counter,
//            a candle on the sill, the wet street's spills (env.areas), bloom, contact shade, counter reflection
//   motion   rain outside, dripping panes, steam, a swinging pendant lamp, a cat's tail, a candle flame
// Every painted px is unlit mid-tone albedo; the engine computes the light.
import {
  createApp, setFrame, bakeScene, Z, PARALLAX, DEPTH, rampFrom, buildPalette, registerPalette, hexToLinear, mixRamps,
  mixHex, keyLight, mergeEnv, skyGradient, hash2, shapeRect, shapePoly, shapeEllipse, shapeBlob, shapeOp, shapeEdge,
  formFlat, formPlane, formRound, formBevel, patternOf, paintSurface, bakeOcclusion, bakeReflection, stampText,
  FONT_TINY, FONT_BOLD, createUiTheme, panel, uiText,
} from './engine/pixelcore.js';

const W = 480, H = 270;
setFrame(W, H);

/* ------------------------------------------------------------------ palette */
// Fill and light the scene is lit by (linear rgb, read again by the lit ramps).
const AMB_NEAR = [0.085, 0.072, 0.076];
const AMB_FAR = [0.14, 0.16, 0.23];
const LAMP_COLOR = hexToLinear(0xffb070), LAMP_POWER = 1.5;
const COOL_COLOR = hexToLinear(0x95baff), COOL_POWER = 0.55;
const CANDLE_COLOR = hexToLinear(0xffc060);

const WOOD = rampFrom([0x120c09, 0x271810, 0x452b1b, 0x68442b, 0x8e6238, 0xbb8c54], 14); // boards, shelves, counter
const WARM = rampFrom([0x3a1a0a, 0x8a4a18, 0xd8842c, 0xffc069, 0xfff0cc], 12);              // lamp metal, brass, bread
const CHROME = rampFrom([0x191b21, 0x3d434d, 0x7c8794, 0xb7c1cd, 0xeef3f8], 12);            // the espresso machine
const NIGHT = rampFrom([0x070b16, 0x111a30, 0x22324b, 0x3b5476, 0x6786a6], 12);             // outside blues
const SLATE = rampFrom([0x0b0f0d, 0x1a221e, 0x2c3630], 6);                                  // the chalkboard
const CREAM = rampFrom([0x4a3f36, 0x8a7562, 0xc4ab8e, 0xead8bc, 0xfff2dc], 10);             // cake, apron, cups
const GREEN = rampFrom([0x0a120a, 0x1a2a16, 0x33502a, 0x5c7a3c], 8);                        // plants
const PINK = rampFrom([0x3a0c1e, 0x8a1c44, 0xd8407a, 0xff9ec0], 6);                         // the neon sign, icing
const METAL = rampFrom([0x0b0c0f, 0x22252b, 0x43474e], 6);                                  // dark steel, grill, register
const SKIN = rampFrom([0x2a1712, 0x6b3a2c, 0xa8684c, 0xd79b74, 0xf0c6a4], 8);               // the barista

// The colours the two lights make of the big materials (light.md 14): without them a lamp's
// pool steps into a foreign hue.
const LAMP_CORE = LAMP_COLOR.map((c) => c * LAMP_POWER * 3 * 1.15);
const COOL_CORE = COOL_COLOR.map((c) => c * COOL_POWER * 3);
const LIT_WARM = mixRamps([WOOD.slice(2, 11), CREAM.slice(3, 9), CHROME.slice(3, 10), SKIN.slice(2, 7)],
  [LAMP_CORE], { fill: AMB_NEAR, steps: 6, from: 0, to: 1, litClamp: 0.74 });
const LIT_COOL = mixRamps([WOOD.slice(2, 11), NIGHT.slice(2, 10)],
  [COOL_CORE], { fill: AMB_NEAR, steps: 5, from: 0, to: 1, litClamp: 0.66 });
const PALETTE = buildPalette({ ramps: [WOOD, WARM, CHROME, NIGHT, SLATE, CREAM, GREEN, PINK, METAL, SKIN, LIT_WARM, LIT_COOL] });
registerPalette('cafe', PALETTE);

/* ------------------------------------------------------------------ room layout (px of 480 x 270) */
const CEIL_H = 18;
const WIN = { x: 300, y: 36, w: 162, h: 136 };           // the shop window opening (300..462, 36..172)
const BOARD = { x: 24, y: 44, w: 104, h: 86 };           // the menu chalkboard
const SHELF_X0 = 136, SHELF_X1 = 292;
const SHELF1 = 78, SHELF2 = 116;                          // shelf top rows
const CTOP = 198;                                         // the counter's back edge (top surface starts)
const CFRONT = 210;                                       // the counter's front lip
const CBASE = 250;                                        // the counter's foot
const FLOOR = 254;

const MAT = {
  wall: { ramp: WOOD, body: 4, pattern: patternOf('boards', { cell: [84, 11], along: 'v', jitter: 0.5, seed: 11 }), wear: { amount: 0.26, run: 5 }, occ: 0 },
  wainscot: { ramp: WOOD, body: 3, pattern: patternOf('panels', { cell: [34, 26], seed: 12 }), wear: 0.2, occ: 0 },
  ceiling: { ramp: WOOD, body: 2, pattern: patternOf('boards', { cell: [120, 9], seed: 13 }), wear: 0.15, occ: 0 },
  beam: { ramp: WOOD, body: 3, occ: 0 },
  trim: { ramp: WOOD, body: 6, occ: 0 },
  shelf: { ramp: WOOD, body: 6, pattern: patternOf('boards', { cell: [64, 4], seed: 16 }), occ: 0 },
  counterTop: { ramp: WOOD, body: 6, pattern: patternOf('boards', { cell: [150, 7], seed: 17 }), occ: 255,
    light: { reflect: 0.5, receive: 0.55, gloss: 0.35 } },
  counterFront: { ramp: WOOD, body: 4, pattern: patternOf('boards', { cell: [46, 12], along: 'v', jitter: 0.4, seed: 18 }), wear: 0.3, occ: 255 },
  floor: { ramp: WOOD, body: 2, pattern: patternOf('boards', { cell: [110, 8], seed: 19 }), occ: 255,
    light: { reflect: 0.4, receive: 0.5, gloss: 0.3 } },
  slate: { ramp: SLATE, body: 2, pattern: patternOf('grain', { cell: [30, 22], seed: 21, small: 0 }), occ: 0 },
  steel: { ramp: METAL, body: 2, occ: 0 },
  chrome: { ramp: CHROME, body: 6, pattern: patternOf('grain', { cell: [26, 6], seed: 22, small: 0 }), occ: 0,
    light: { gloss: 0.7, receive: 0.45 } },
  brass: { ramp: WARM, body: 6, occ: 0, light: { gloss: 0.5, receive: 0.6 } },
  glass: { ramp: NIGHT, body: 4, occ: 0, light: { transl: 0.35, gloss: 0.6, receive: 0.35 } },
  cream: { ramp: CREAM, body: 5, occ: 0 },
  plant: { ramp: GREEN, body: 3, occ: 0 },
  pink: { ramp: PINK, body: 3, occ: 0 },
};

/** paint one flat slab (a box face) with a material — the workhorse for props */
const slab = (pb, x, y, w, h, mat, z, o) => paintSurface(pb, shapeRect(x, y, w, h), formBevel(shapeRect(x, y, w, h), { width: 1 }), mat, { z, ...(o || {}) });

/* ------------------------------------------------------------------ light environment */
const KEY = keyLight({ azimuth: 16, elevation: 27, intensity: COOL_POWER });
const ENV_TMP = mergeEnv({
  palette: 'cafe',
  sky: { top: [0.012, 0.016, 0.035], bottom: [0.05, 0.07, 0.12], gain: 1 },
  ambient: { near: AMB_NEAR, far: AMB_FAR },
  gi: { sky: [0.0, 0.0, 0.0], skyBelow: 0.1, emissiveGain: 2.4, intensity: 1.05, bgGain: 0.45 },
  fog: { near: [0.05, 0.07, 0.115], far: [0.11, 0.14, 0.2], start: 0.52, density: 0.62, form: 0.35 },
  bloom: { threshold: 0.95, intensity: 1.35, radius: 8, halo: 0, emissive: 0.55, land: 0.85,
    glow: { gain: 1.15, radius: 7, window: 10 } },
  lights: { dither: 0.02, wobble: 0.35, wobbleScale: 9, budget: 12 },
  grade: { dither: 0.035, ditherFar: 0, exposure: 1.02, contrast: 1.02, saturation: 1.05 },
  toe: [0.012, 0.014, 0.02, 5],
  fgLight: 0.16,
  rim: { plane: true, width: 2, minThick: 7, color: [0.52, 0.68, 1.0], gain: 0.85, solid: 0.34 },
  areas: [
    // the street lamp outside: its pool on the wet pavement (each background plane reads it at its own depth)
    { x: 410, y: 150, w: 120, h: 54, color: LAMP_COLOR, gain: 0.55, falloff: 0.72, onMaterial: 0.7 },
    // the neon sign across the street
    { x: 438, y: 104, w: 70, h: 44, color: hexToLinear(0xff4a8c), gain: 0.4, falloff: 0.72, onMaterial: 0.55 },
  ],
  litClamp: 0.74,
  emissiveGain: 0.55,
}, KEY);
ENV_TMP.sun.cast.floor = 0.16;
ENV_TMP.sun.cast.floorFar = 0.4;
const ENV = /** @type {any} */ (ENV_TMP);

/* ------------------------------------------------------------------ bake */
const LAYERS = [
  { name: 'sky', z: Z.SKY, parallax: PARALLAX.SKY },
  { name: 'far', z: Z.BG3, parallax: PARALLAX.BG3 },
  { name: 'mid', z: Z.BG2, parallax: PARALLAX.BG2 },
  { name: 'street', z: Z.BG1, parallax: PARALLAX.BG1 },
  { name: 'play', z: Z.SURFACE, parallax: 1, finish: true },
  { name: 'fore', z: 0.24, parallax: 1.1 },
];

/** far windows: a 2 px pane that reads at 1x, some lit, a few blown out */
function cityWindows(pb, x0, y0, cols, rows, stepX, stepY, seed, warmShare) {
  pb.brush({ z: Z.BG3, occ: 0 });
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const h = hash2(c + r * 31, x0 + y0, seed);
      if (h < 0.42) continue;
      const warm = hash2(c * 7 + 3, r * 5 + 1, seed + 3) < warmShare;
      pb.brush({ emis: warm ? 46 : 20 });
      pb.rect(x0 + c * stepX, y0 + r * stepY, 2, 2, warm ? WARM[4] : NIGHT[6]);
    }
  }
  pb.brush({ emis: 0 });
}

const BAKED = bakeScene({
  seed: 7, view: [W, H], layers: LAYERS,
  stages: [
    /* ---- sky: a rainy night above the roofs ---- */
    { name: 'sky', paint(ctx) {
      const P = ctx.layers.sky;
      P.brush({ z: 1, occ: 0 });
      skyGradient(P, 0, 0, W, H, [NIGHT[1], NIGHT[2], NIGHT[3], NIGHT[4], NIGHT[5]],
        { seam: 5, warp: 7, glow: { x: 392, y: 44, r: 150, ry: 90, steps: 2, toward: 'end' }, seed: 3 });
      P.brush({ emis: 30 });
      P.disc(392, 44, 7, NIGHT[7]);
      P.brush({ emis: 0 });
    } },

    /* ---- far: the city blocks behind the far roofs ---- */
    { name: 'far', paint(ctx) {
      const F = ctx.layers.far;
      F.brush({ z: Z.BG3, occ: 0 });
      F.rect(0, 96, W, H - 96, NIGHT[2]);
      // a skyline of unequal blocks: no two roofs on one line
      const roofs = [
        [0, 74, 58, 20], [54, 88, 40, 16], [90, 66, 46, 26], [132, 92, 34, 14],
        [160, 80, 52, 20], [208, 96, 30, 12], [236, 70, 44, 24], [276, 84, 38, 18],
        [310, 92, 40, 14], [346, 62, 34, 26], [378, 88, 44, 16], [418, 74, 36, 22], [450, 96, 30, 12],
      ];
      for (let i = 0; i < roofs.length; i++) {
        const r = roofs[i];
        const shape = shapeEdge(shapeRect(r[0], r[1], r[2], H - r[1]),
          { kind: 'step', sides: 'top', amp: 4, cell: 9, seed: 40 + i });
        paintSurface(F, shape, formFlat({ origin: [r[0], r[1]] }),
          { ramp: NIGHT, body: 3, pattern: patternOf('grain', { cell: [40, 26], seed: 50 + i, small: 0 }), occ: 0 }, { z: Z.BG3 });
        // a roof water tank / an aerial on some of them
        if (i % 3 === 1) { F.brush({ z: Z.BG3 + 0.002, occ: 0 }); F.rect(r[0] + 8, r[1] - 9, 7, 9, NIGHT[2]); F.rect(r[0] + 6, r[1] - 11, 11, 2, NIGHT[3]); }
        if (i % 4 === 2) { F.line(r[0] + r[2] - 9, r[1], r[0] + r[2] - 9, r[1] - 14, NIGHT[3], 1); }
        cityWindows(F, r[0] + 4, r[1] + 7, Math.max(1, (r[2] / 9) | 0), Math.max(1, ((H - r[1]) / 13) | 0), 9, 13, 60 + i, 0.28);
      }
      // a low haze band the blocks stand in
      F.brush({ z: Z.BG3, occ: 0 });
      for (let y = 120; y < 150; y++) {
        const a = (y - 120) / 30;
        for (let x = 0; x < W; x += 2) if (hash2(x, y, 9) < 0.28 + a * 0.5) F.put(x, y, NIGHT[3]);
      }
    } },

    /* ---- mid: the buildings across the street, and the neon ---- */
    { name: 'mid', paint(ctx) {
      const M2 = ctx.layers.mid;
      M2.brush({ z: Z.BG2, occ: 0 });
      // two facades with a shop front between them
      const facades = [[296, 84, 54, 92], [352, 100, 48, 76], [404, 90, 82, 86]];
      for (let i = 0; i < facades.length; i++) {
        const f = facades[i];
        const shape = shapeEdge(shapeRect(f[0], f[1], f[2], H - f[1]), { kind: 'wobble', sides: 'top', amp: 1, cell: 14, seed: 70 + i });
        paintSurface(M2, shape, formFlat({ origin: [f[0], f[1]] }),
          { ramp: NIGHT, body: 4, pattern: patternOf('panels', { cell: [11, 12], seed: 74 + i }), occ: 0 }, { z: Z.BG2 });
        cityWindows(M2, f[0] + 5, f[1] + 9, Math.max(1, ((f[2] - 8) / 12) | 0), Math.max(1, ((H - f[1]) / 15) | 0), 12, 15, 78 + i, 0.45);
      }
      // a shop front: dark window band + an awning
      M2.brush({ z: Z.BG2 - 0.004, occ: 0 });
      M2.rect(356, 138, 54, 24, NIGHT[1]);
      M2.brush({ z: Z.BG2 - 0.006, occ: 0, emis: 26 });
      M2.rect(360, 142, 46, 16, WARM[3]);
      M2.brush({ emis: 0 });
      M2.brush({ z: Z.BG2 - 0.008, occ: 0 });
      for (let x = 354; x < 412; x += 6) M2.rect(x, 132, 4, 7, WARM[1]);
      M2.rect(352, 130, 62, 3, NIGHT[5]);
      // the neon sign: a dark plate with pink bars, the street's only colour
      M2.brush({ z: Z.BG2 - 0.01, occ: 0 });
      M2.rect(428, 88, 30, 46, NIGHT[1]);
      M2.brush({ emis: 120 });
      M2.rect(431, 92, 24, 3, PINK[3]);
      M2.rect(431, 99, 16, 3, PINK[3]);
      M2.rect(431, 106, 21, 3, PINK[3]);
      M2.rect(431, 113, 11, 3, PINK[3]);
      M2.brush({ emis: 0 });
      // a hanging cable between two facades, and a lamp over the door
      M2.brush({ z: Z.BG2 - 0.002, occ: 0 });
      for (let x = 300; x < 404; x++) M2.put(x, 112 + Math.round(Math.sin((x - 300) / 33) * 2), NIGHT[1]);
    } },

    /* ---- street: the pavement outside, a lamp post, a bike, wet stone ---- */
    { name: 'street', paint(ctx) {
      const S2 = ctx.layers.street;
      // road and pavement
      S2.brush({ z: Z.BG1, occ: 0 });
      paintSurface(S2, shapeRect(0, 132, W, H - 132), formPlane({ origin: [0, 132], pitch: 8 }),
        { ramp: NIGHT, body: 2, pattern: patternOf('grain', { cell: [26, 7], seed: 90, small: 0 }), occ: 0 }, { z: Z.BG1 });
      // kerb
      S2.brush({ z: Z.BG1 - 0.004, occ: 0 });
      S2.rect(0, 130, W, 3, NIGHT[5]);
      // paving joints on the near side
      for (let x = 0; x < W; x += 22) S2.rect(x, 133, 1, 10, NIGHT[3]);
      // the lamp post
      S2.brush({ z: Z.BG1 - 0.01, occ: 0 });
      S2.rect(409, 62, 3, 74, NIGHT[1]);
      S2.rect(405, 60, 11, 3, NIGHT[2]);
      S2.rect(406, 58, 3, 3, WARM[3]);
      S2.rect(412, 58, 3, 3, WARM[3]);
      S2.brush({ z: Z.BG1 - 0.012, occ: 0, emis: 108 });
      S2.rect(406, 63, 9, 5, WARM[4]);
      S2.brush({ emis: 0 });
      S2.brush({ z: Z.BG1 - 0.014, occ: 0 });
      S2.rect(403, 56, 15, 2, NIGHT[2]);           // the cap
      // wet reflections under the lamp: broken warm rows on the stone
      for (let i = 0; i < 26; i++) {
        const y = 136 + Math.round(hash2(i, 1, 5) * 30);
        const x = 398 + Math.round((hash2(i, 2, 5) - 0.5) * 34);
        S2.brush({ z: Z.BG1 - 0.02, occ: 0, emis: i % 5 === 0 ? 26 : 0 });
        S2.rect(x, y, 2 + Math.round(hash2(i, 3, 5) * 6), 1, i % 3 === 0 ? WARM[4] : WARM[2]);
      }
      S2.brush({ emis: 0 });
      // a leaning bicycle, a silhouette that says "street"
      S2.brush({ z: Z.BG1 - 0.03, occ: 0 });
      const bx = 322, by = 140;
      S2.disc(bx, by, 6, NIGHT[1]); S2.disc(bx + 26, by, 6, NIGHT[1]);
      S2.brush({ z: Z.BG1 - 0.03, occ: 0, ztest: false });
      S2.disc(bx, by, 4, NIGHT[3]); S2.disc(bx + 26, by, 4, NIGHT[3]);
      S2.brush({ z: Z.BG1 - 0.03, occ: 0 });
      S2.disc(bx, by, 3, NIGHT[1]); S2.disc(bx + 26, by, 3, NIGHT[1]);
      S2.line(bx, by, bx + 13, by - 9, NIGHT[1], 1);
      S2.line(bx + 13, by - 9, bx + 26, by, NIGHT[1], 1);
      S2.line(bx + 13, by - 9, bx + 8, by, NIGHT[1], 1);
      S2.line(bx + 8, by, bx + 26, by, NIGHT[1], 1);
      S2.rect(bx + 11, by - 13, 6, 2, NIGHT[1]);   // saddle
      S2.line(bx + 6, by - 11, bx + 12, by - 11, NIGHT[1], 1);
    } },

    /* ---- the room ---- */
    { name: 'wall', paint(ctx) {
      const P = ctx.layers.play;
      // ceiling, and its beam
      paintSurface(P, shapeRect(0, 0, W, CEIL_H + 2), formPlane({ origin: [0, 0], pitch: -70 }),
        MAT.ceiling, { z: 0.545 });
      paintSurface(P, shapeRect(0, 12, W, 8), formBevel(shapeRect(0, 12, W, 8), { width: 2 }), MAT.beam, { z: 0.53 });
      P.brush({ z: 0.525, occ: 0 });
      P.rect(0, 12, W, 1, WOOD[8]);
      P.rect(0, 19, W, 1, WOOD[1]);
      // the back wall, with the window cut out of it
      const wall = shapeOp(shapeRect(-2, CEIL_H, W + 4, 198), shapeRect(WIN.x, WIN.y, WIN.w, WIN.h), 'sub');
      paintSurface(P, wall, formFlat({ origin: [0, CEIL_H] }), MAT.wall, { z: 0.56 });
      // wainscot below the chair rail
      const wains = shapeOp(shapeRect(-2, 146, W + 4, 70), shapeRect(WIN.x, WIN.y, WIN.w, WIN.h), 'sub');
      paintSurface(P, wains, formFlat({ origin: [0, 146] }), MAT.wainscot, { z: 0.552 });
      // the chair rail: a lit cap over a dark bed
      P.brush({ z: 0.548, occ: 0 });
      P.rect(0, 143, W, 5, WOOD[6]);
      P.rect(0, 143, W, 1, WOOD[9]);
      P.rect(0, 147, W, 1, WOOD[2]);
      // baseboard
      P.rect(0, 210, W, 6, WOOD[2]);
      P.rect(0, 210, W, 1, WOOD[5]);
      // a few nails where the boards were fixed: 2 px pairs, in the rail's shadow
      P.brush({ z: 0.547, occ: 0 });
      for (let x = 14; x < W; x += 37) P.rect(x, 128, 2, 1, WOOD[1]);
    } },

    { name: 'window', paint(ctx) {
      const P = ctx.layers.play;
      // the casing: one beveled frame round the opening
      const outer = shapeRect(WIN.x - 7, WIN.y - 7, WIN.w + 14, WIN.h + 14);
      const casing = shapeOp(outer, shapeRect(WIN.x, WIN.y, WIN.w, WIN.h), 'sub');
      paintSurface(P, casing, formBevel(casing, { width: 2 }), MAT.trim, { z: 0.52 });
      P.brush({ z: 0.512, occ: 0 });
      P.rect(WIN.x - 7, WIN.y - 7, WIN.w + 14, 1, WOOD[9]);
      P.rect(WIN.x - 7, WIN.y + WIN.h + 6, WIN.w + 14, 1, WOOD[1]);
      // the mullion and the transom
      paintSurface(P, shapeRect(WIN.x + 78, WIN.y, 4, WIN.h), formBevel(shapeRect(WIN.x + 78, WIN.y, 4, WIN.h), { width: 1 }), MAT.trim, { z: 0.508 });
      paintSurface(P, shapeRect(WIN.x, WIN.y + 62, WIN.w, 4), formBevel(shapeRect(WIN.x, WIN.y + 62, WIN.w, 4), { width: 1 }), MAT.trim, { z: 0.508 });
      // the sill: a top face and its front
      paintSurface(P, shapeRect(WIN.x - 9, WIN.y + WIN.h, WIN.w + 18, 9), formPlane({ origin: [WIN.x - 9, WIN.y + WIN.h], pitch: 62 }), MAT.trim, { z: 0.5 });
      paintSurface(P, shapeRect(WIN.x - 9, WIN.y + WIN.h + 9, WIN.w + 18, 6), formBevel(shapeRect(WIN.x - 9, WIN.y + WIN.h + 9, WIN.w + 18, 6), { width: 1 }), MAT.trim, { z: 0.505 });
      P.brush({ z: 0.499, occ: 0 });
      P.rect(WIN.x - 9, WIN.y + WIN.h, WIN.w + 18, 1, WOOD[10]);
      P.rect(WIN.x - 9, WIN.y + WIN.h + 14, WIN.w + 18, 1, WOOD[2]);
      // the latch on the mullion
      P.brush({ z: 0.5, occ: 0 });
      P.rect(WIN.x + 82, WIN.y + 96, 4, 3, WARM[5]);
    } },

    { name: 'shelf', paint(ctx) {
      const P = ctx.layers.play;
      // the clock above the shelves
      P.brush({ z: 0.542, occ: 0 });
      P.disc(212, 45, 12, WOOD[3]);
      P.brush({ z: 0.54, occ: 0 });
      P.disc(212, 45, 10, CREAM[6]);
      P.brush({ z: 0.538, occ: 0 });
      P.line(212, 45, 212, 38, WOOD[1], 1);
      P.line(212, 45, 217, 48, WOOD[1], 1);
      P.put(212, 45, WOOD[1]);
      // the two shelf planks and their brackets
      for (let i = 0; i < 2; i++) {
        const y = i === 0 ? SHELF1 : SHELF2;
        paintSurface(P, shapeRect(SHELF_X0, y, SHELF_X1 - SHELF_X0, 4), formBevel(shapeRect(SHELF_X0, y, SHELF_X1 - SHELF_X0, 4), { width: 1 }), MAT.shelf, { z: 0.53 });
        P.brush({ z: 0.528, occ: 0 });
        P.rect(SHELF_X0, y, SHELF_X1 - SHELF_X0, 1, WOOD[9]);
        P.rect(SHELF_X0, y + 3, SHELF_X1 - SHELF_X0, 1, WOOD[1]);
        for (const bx of [SHELF_X0 + 6, SHELF_X1 - 12]) {
          P.brush({ z: 0.532, occ: 0 });
          P.poly([[bx, y + 4], [bx + 6, y + 4], [bx, y + 10]], WOOD[2]);
        }
      }
      // shelf one: bean jars, a grinder, plates, a syrup bottle, a trailing plant
      const jarTones = [WOOD[7], WOOD[8], COPPER()];
      for (let i = 0; i < 3; i++) {
        const x = 146 + i * 15, h = 15 + (i === 1 ? 2 : 0);
        P.brush({ z: 0.515, occ: 0 });
        P.rect(x, SHELF1 - h, 11, h, NIGHT[5]);
        P.brush({ z: 0.512, occ: 0, emis: 0 });
        P.rect(x + 1, SHELF1 - h + 4, 9, h - 6, jarTones[i]);
        for (let k = 0; k < 6; k++) P.put(x + 2 + ((k * 3) % 8), SHELF1 - 4 - (k % 3), WOOD[2]);
        P.brush({ z: 0.51, occ: 0 });
        P.rect(x, SHELF1 - h, 11, 3, WARM[6]);      // the lid
        P.rect(x + 2, SHELF1 - h + 8, 7, 4, CREAM[5]); // the label
      }
      // hand grinder
      P.brush({ z: 0.514, occ: 0 });
      P.rect(200, SHELF1 - 15, 12, 15, METAL[2]);
      P.rect(202, SHELF1 - 18, 8, 3, METAL[3]);
      P.line(207, SHELF1 - 18, 213, SHELF1 - 22, METAL[3], 1);
      P.put(213, SHELF1 - 22, WOOD[6]);
      P.brush({ z: 0.512, occ: 0 });
      P.rect(203, SHELF1 - 12, 6, 5, WARM[4]);      // the brass hopper face
      // plates
      for (let i = 0; i < 5; i++) { P.brush({ z: 0.513 + i * 0.001, occ: 0 }); P.rect(224, SHELF1 - 3 - i * 3, 16, 2, i % 2 ? CREAM[6] : CREAM[7]); }
      // a syrup bottle
      P.brush({ z: 0.514, occ: 0 });
      P.rect(248, SHELF1 - 19, 7, 19, WARM[3]);
      P.rect(250, SHELF1 - 24, 3, 5, WOOD[2]);
      P.brush({ z: 0.512, occ: 0 });
      P.rect(249, SHELF1 - 14, 5, 6, CREAM[4]);
      // shelf two: mugs, small jars, a teapot, a plant
      for (let i = 0; i < 4; i++) mug(P, 142 + i * 13, SHELF2 - 7, i % 2 === 0 ? CREAM[6] : WARM[4], 0.514 + i * 0.0005);
      for (let i = 0; i < 4; i++) {
        P.brush({ z: 0.514, occ: 0 });
        P.rect(202 + i * 11, SHELF2 - 9, 8, 9, NIGHT[4]);
        P.brush({ z: 0.512, occ: 0 });
        P.rect(203 + i * 11, SHELF2 - 4, 6, 4, i % 2 ? WARM[2] : WARM[1]);
      }
      // the teapot
      P.brush({ z: 0.514, occ: 0 });
      P.disc(258, SHELF2 - 6, 6, CREAM[5]);
      P.rect(252, SHELF2 - 8, 12, 8, CREAM[5]);
      P.line(264, SHELF2 - 7, 267, SHELF2 - 11, CREAM[5], 2);
      P.rect(262, SHELF2 - 8, 4, 2, CREAM[5]);
      P.brush({ z: 0.512, occ: 0 });
      P.rect(255, SHELF2 - 12, 6, 3, CREAM[7]);
      // a trailing plant at the shelf's end
      P.brush({ z: 0.513, occ: 0 });
      P.rect(276, SHELF2 - 8, 11, 8, WARM[1]);
      for (let i = 0; i < 9; i++) {
        const x = 277 + Math.round(hash2(i, 1, 4) * 12), y = SHELF2 - 10 - Math.round(hash2(i, 2, 4) * 7);
        P.brush({ z: 0.512, occ: 0 });
        P.ellipse(x, y, 2, 2, i % 3 ? GREEN[3] : GREEN[4]);
      }
      // something hanging from the shelf edge: a string of dried chillies
      P.brush({ z: 0.516, occ: 0 });
      P.line(190, SHELF2 + 4, 190, SHELF2 + 14, WOOD[1], 1);
      for (let i = 0; i < 3; i++) P.rect(188, SHELF2 + 8 + i * 3, 4, 2, WARM[2]);
    } },

    { name: 'chalkboard', paint(ctx) {
      const P = ctx.layers.play;
      paintSurface(P, shapeRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h), formBevel(shapeRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h), { width: 3 }), MAT.trim, { z: 0.53 });
      P.brush({ z: 0.528, occ: 0 });
      P.rect(BOARD.x + 1, BOARD.y + 1, BOARD.w - 2, 1, WOOD[9]);
      paintSurface(P, shapeRect(BOARD.x + 5, BOARD.y + 5, BOARD.w - 10, BOARD.h - 10), formFlat({ origin: [BOARD.x, BOARD.y] }), MAT.slate, { z: 0.527 });
      // chalk: the menu, in the engine's tiny face; the smudge of a board wiped too often
      P.brush({ z: 0.5255, occ: 0 });
      P.rect(BOARD.x + 6, BOARD.y + BOARD.h - 7, BOARD.w - 12, 2, SLATE[1]);
      stampText(P, 'MENU', BOARD.x + 36, BOARD.y + 12, { color: CREAM[8], font: FONT_BOLD });
      const lines = ['LATTE   4.5', 'AMERICANO 4.0', 'CAKE    5.5', 'COOKIE  2.0'];
      for (let i = 0; i < lines.length; i++) stampText(P, lines[i], BOARD.x + 10, BOARD.y + 27 + i * 9, { color: CREAM[6], font: FONT_TINY });
      // a chalk cup drawn beside the list
      P.brush({ z: 0.5255, occ: 0 });
      P.line(BOARD.x + 72, BOARD.y + 60, BOARD.x + 86, BOARD.y + 60, CREAM[6], 1);
      P.line(BOARD.x + 72, BOARD.y + 60, BOARD.x + 74, BOARD.y + 67, CREAM[6], 1);
      P.line(BOARD.x + 86, BOARD.y + 60, BOARD.x + 84, BOARD.y + 67, CREAM[6], 1);
      P.line(BOARD.x + 74, BOARD.y + 67, BOARD.x + 84, BOARD.y + 67, CREAM[6], 1);
      P.line(BOARD.x + 87, BOARD.y + 62, BOARD.x + 89, BOARD.y + 64, CREAM[6], 1);
      // a little chalk tray
      P.brush({ z: 0.5265, occ: 0 });
      P.rect(BOARD.x + 8, BOARD.y + BOARD.h - 2, BOARD.w - 16, 2, WOOD[7]);
      P.rect(BOARD.x + 30, BOARD.y + BOARD.h - 3, 4, 2, CREAM[8]);
    } },

    { name: 'counter', paint(ctx) {
      const P = ctx.layers.play;
      // the top: a plane seen from a low eye, its boards running along the counter
      paintSurface(P, shapeRect(0, CTOP, W, CFRONT - CTOP), formPlane({ origin: [0, CTOP], pitch: 58 }), MAT.counterTop, { z: 0.46 });
      // the bullnose lip
      paintSurface(P, shapeRect(0, CFRONT - 1, W, 3), formBevel(shapeRect(0, CFRONT - 1, W, 3), { width: 1 }), MAT.trim, { z: 0.452 });
      P.brush({ z: 0.45, occ: 0 });
      P.rect(0, CFRONT - 1, W, 1, WOOD[10]);
      // the front: vertical boards, a foot rail, a dark kick
      paintSurface(P, shapeRect(0, CFRONT + 2, W, CBASE - CFRONT - 2), formFlat({ origin: [0, CFRONT] }), MAT.counterFront, { z: 0.44 });
      P.brush({ z: 0.436, occ: 0 });
      P.rect(0, CFRONT + 2, W, 1, WOOD[1]);
      paintSurface(P, shapeRect(0, CBASE - 4, W, 4), formBevel(shapeRect(0, CBASE - 4, W, 4), { width: 1 }), MAT.trim, { z: 0.435 });
      P.brush({ z: 0.434, occ: 0 });
      P.rect(0, CBASE, W, H - CBASE, WOOD[1]);          // the shadowed gap under the counter
      // the foot rail, brass, worn where boots find it
      P.brush({ z: 0.432, occ: 0 });
      P.rect(0, 236, W, 2, WARM[7]);
      P.rect(0, 236, W, 1, WARM[9]);
      for (const x of [40, 128, 216, 304, 392]) { P.rect(x, 238, 3, 3, WARM[5]); }
      // the floor: boards running to the viewer, and its sheen
      paintSurface(P, shapeRect(0, FLOOR, W, H - FLOOR), formPlane({ origin: [0, FLOOR], pitch: 74 }), MAT.floor, { z: 0.42 });
      P.brush({ z: 0.418, occ: 0 });
      P.rect(0, FLOOR, W, 1, WOOD[4]);
    } },

    { name: 'barista', paint(ctx) {
      const P = ctx.layers.play;
      const cx = 96;
      // body: a dark shirt, a canvas apron, the apron's bib
      const torso = shapeEdge(shapePoly([cx - 17, 198, cx - 14, 158, cx - 8, 150, cx + 8, 150, cx + 14, 158, cx + 17, 198]), { kind: 'wobble', amp: 1, seed: 3 });
      paintSurface(P, torso, formBevel(torso, { width: 3 }), { ramp: WOOD, body: 3, wear: 0.2, occ: 0 }, { z: 0.5 });
      const apron = shapeEdge(shapePoly([cx - 13, 198, cx - 11, 166, cx - 6, 161, cx + 6, 161, cx + 11, 166, cx + 13, 198]), { kind: 'wobble', amp: 1, seed: 4 });
      paintSurface(P, apron, formBevel(apron, { width: 3 }), { ramp: CREAM, body: 5, pattern: patternOf('weave', { cell: [5, 5], seed: 7 }), wear: 0.25, occ: 0 }, { z: 0.494 });
      // apron straps
      P.brush({ z: 0.492, occ: 0 });
      P.line(cx - 8, 166, cx - 5, 158, CREAM[6], 1);
      P.line(cx + 8, 166, cx + 5, 158, CREAM[6], 1);
      P.rect(cx - 2, 168, 5, 4, CREAM[4]);   // the pocket
      // arms: one on the counter, one holding a cloth
      paintSurface(P, shapePoly([cx - 17, 160, cx - 24, 176, cx - 24, 198, cx - 18, 198, cx - 15, 174]),
        formRound({ of: 'cylinder', box: [cx - 25, 158, 10, 42] }), { ramp: WOOD, body: 4, occ: 0 }, { z: 0.49 });
      paintSurface(P, shapePoly([cx + 15, 158, cx + 22, 170, cx + 20, 184, cx + 14, 180]),
        formRound({ of: 'cylinder', box: [cx + 13, 156, 10, 30] }), { ramp: WOOD, body: 4, occ: 0 }, { z: 0.49 });
      P.brush({ z: 0.488, occ: 0 });
      P.rect(cx - 26, 194, 9, 4, SKIN[3]);   // the hand on the counter
      P.rect(cx + 17, 180, 7, 5, SKIN[3]);
      P.rect(cx + 15, 184, 10, 3, CREAM[4]); // a cloth
      // neck and head
      P.brush({ z: 0.487, occ: 0 });
      P.rect(cx - 4, 146, 8, 8, SKIN[2]);
      paintSurface(P, shapeEllipse(cx, 138, 9, 10), formRound({ of: 'sphere', box: [cx - 9, 128, 18, 20], tilt: [0.7, -0.4] }),
        { ramp: SKIN, body: 3, occ: 0 }, { z: 0.484 });
      // hair: a dark cap and a bun at the back
      paintSurface(P, shapeOp(shapeEllipse(cx, 135, 10, 10), shapeRect(cx - 10, 136, 20, 8), 'sub'),
        formRound({ of: 'dome', box: [cx - 10, 125, 20, 13] }), { ramp: WOOD, body: 2, occ: 0 }, { z: 0.482 });
      P.brush({ z: 0.48, occ: 0 });
      P.disc(cx + 10, 132, 5, WOOD[2]);
      P.rect(cx - 9, 136, 18, 2, WOOD[1]);
      // face: two eyes, a brow, a small smile — 1–2 px each, read at 1x
      P.brush({ z: 0.478, occ: 0 });
      P.rect(cx - 5, 140, 2, 2, WOOD[1]);
      P.rect(cx + 3, 140, 2, 2, WOOD[1]);
      P.rect(cx - 5, 143, 2, 1, SKIN[1]);
      P.rect(cx + 3, 143, 2, 1, SKIN[1]);
      P.rect(cx - 1, 144, 2, 1, SKIN[1]);
      P.rect(cx - 3, 137, 7, 1, WOOD[1]);
      // an earring catches the pendant
      P.brush({ z: 0.477, occ: 0, emis: 40 });
      P.put(cx + 9, 143, WARM[8]);
      P.brush({ emis: 0 });
    } },

    { name: 'machine', paint(ctx) {
      const P = ctx.layers.play;
      const mx = 138, mw = 58, top = 160;
      // the cup tray on top, with three cups upside down
      paintSurface(P, shapeRect(mx - 3, top, mw + 6, 4), formBevel(shapeRect(mx - 3, top, mw + 6, 4), { width: 1 }), MAT.steel, { z: 0.432 });
      for (let i = 0; i < 3; i++) {
        const x = mx + 6 + i * 15;
        P.brush({ z: 0.43, occ: 0 });
        P.rect(x, top - 4, 8, 4, CREAM[6]);
        P.rect(x + 1, top - 5, 6, 1, CREAM[8]);
        P.rect(x + 7, top - 3, 2, 2, CREAM[6]);
      }
      // the body
      paintSurface(P, shapeRect(mx, top + 4, mw, 34), formBevel(shapeRect(mx, top + 4, mw, 34), { width: 3, profile: 'bevel' }), MAT.chrome, { z: 0.428 });
      // the dark front panel and its group head
      P.brush({ z: 0.424, occ: 0 });
      P.rect(mx + 5, top + 14, mw - 10, 15, METAL[2]);
      P.rect(mx + 5, top + 14, mw - 10, 1, METAL[3]);
      P.brush({ z: 0.42, occ: 0 });
      P.rect(mx + 10, top + 17, 16, 8, METAL[1]);
      P.rect(mx + 12, top + 25, 12, 2, METAL[3]);
      P.rect(mx + 15, top + 27, 2, 4, METAL[2]);
      P.rect(mx + 21, top + 27, 2, 4, METAL[2]);
      P.line(mx + 26, top + 20, mx + 33, top + 22, METAL[1], 2);   // the portafilter handle
      // gauge
      P.brush({ z: 0.422, occ: 0 });
      P.disc(mx + 43, top + 19, 5, METAL[1]);
      P.disc(mx + 43, top + 19, 4, CREAM[7]);
      P.line(mx + 43, top + 19, mx + 46, top + 17, METAL[0], 1);
      // steam wand and the pitcher under it
      P.brush({ z: 0.418, occ: 0 });
      P.line(mx + mw - 4, top + 16, mx + mw + 2, top + 30, CHROME[5], 2);
      P.brush({ z: 0.416, occ: 0 });
      P.rect(mx + mw + 1, top + 30, 6, 5, CHROME[4]);
      // drip tray: a grill of 1 px slots
      P.brush({ z: 0.414, occ: 0 });
      P.rect(mx + 4, top + 31, mw - 8, 6, METAL[1]);
      for (let x = mx + 6; x < mx + mw - 6; x += 3) P.rect(x, top + 32, 1, 4, METAL[3]);
      // the indicator lamp: the only light on the machine
      P.brush({ z: 0.412, occ: 0, emis: 120 });
      P.rect(mx + 4, top + 8, 3, 2, WARM[9]);
      P.brush({ emis: 0 });
      // the brand plate
      P.brush({ z: 0.411, occ: 0 });
      P.rect(mx + 20, top + 7, 18, 3, WARM[6]);
      P.rect(mx + 22, top + 8, 14, 1, WARM[9]);
    } },

    { name: 'case', paint(ctx) {
      const P = ctx.layers.play;
      const x0 = 212, x1 = 292, y0 = 152;
      // the base
      paintSurface(P, shapeRect(x0 - 2, 190, x1 - x0 + 4, 8), formBevel(shapeRect(x0 - 2, 190, x1 - x0 + 4, 8), { width: 1 }), MAT.trim, { z: 0.43 });
      // the two shelves of cake
      P.brush({ z: 0.418, occ: 0 });
      P.rect(x0 + 2, 172, x1 - x0 - 4, 2, CREAM[4]);
      P.brush({ z: 0.416, occ: 0 });
      // bottom shelf: cupcakes and a tart
      for (let i = 0; i < 4; i++) {
        const cx2 = x0 + 10 + i * 13;
        P.brush({ z: 0.414, occ: 0 });
        P.rect(cx2 - 4, 180, 9, 5, CREAM[4]);
        P.rect(cx2 - 5, 184, 11, 2, WARM[2]);
        P.rect(cx2 - 4, 175, 9, 4, i % 2 ? PINK[3] : CREAM[8]);
        P.put(cx2, 173, PINK[1]);
      }
      P.brush({ z: 0.414, occ: 0 });
      P.disc(272, 184, 7, WARM[5]);
      P.disc(272, 182, 6, CREAM[7]);
      for (let i = 0; i < 5; i++) P.put(268 + i * 2, 180 + (i % 2), PINK[2]);
      // top shelf: slices and a small cake
      for (let i = 0; i < 3; i++) {
        const cx2 = x0 + 12 + i * 15;
        P.brush({ z: 0.424 + i * 0.0006, occ: 0 });
        P.poly([[cx2 - 7, 170], [cx2 + 7, 170], [cx2 + 6, 160], [cx2 - 5, 161]], CREAM[7]);
        P.rect(cx2 - 5, 162, 11, 3, i === 1 ? PINK[3] : WARM[5]);
        P.put(cx2, 159, PINK[2]);
      }
      P.brush({ z: 0.422, occ: 0 });
      P.ellipse(272, 168, 9, 4, CREAM[7]);
      P.ellipse(272, 166, 9, 3, CREAM[9]);
      for (let i = 0; i < 4; i++) P.put(266 + i * 3, 164, PINK[3]);
      // the glass box: a frame, a pane the light goes through, one cold highlight
      P.brush({ z: 0.408, occ: 0 });
      P.rect(x0, y0, x1 - x0, 1, WARM[8]);
      P.rect(x0, y0, 1, 40, WARM[8]);
      P.rect(x1 - 1, y0, 1, 40, WARM[8]);
      P.rect(x0, 188, x1 - x0, 2, WARM[7]);
      paintSurface(P, shapeRect(x0 + 1, y0 + 1, x1 - x0 - 2, 188 - y0 - 1), formFlat({ origin: [x0, y0] }), MAT.glass, { z: 0.402 });
      P.brush({ z: 0.401, occ: 0 });
      P.line(x0 + 6, y0 + 4, x0 + 12, y0 + 30, NIGHT[8], 1);
      P.line(x0 + 9, y0 + 4, x0 + 15, y0 + 30, NIGHT[6], 1);
    } },

    { name: 'counter props', paint(ctx) {
      const P = ctx.layers.play;
      // the register
      paintSurface(P, shapeRect(302, 178, 30, 20), formBevel(shapeRect(302, 178, 30, 20), { width: 2 }), MAT.steel, { z: 0.418 });
      P.brush({ z: 0.412, occ: 0 });
      P.rect(306, 182, 22, 6, NIGHT[3]);
      P.rect(307, 183, 20, 4, NIGHT[6]);
      for (let r2 = 0; r2 < 2; r2++) for (let c = 0; c < 6; c++) P.rect(305 + c * 4, 190 + r2 * 3, 3, 2, METAL[0]);
      P.rect(300, 196, 34, 2, METAL[1]);
      // a paper roll beside it
      P.brush({ z: 0.412, occ: 0 });
      P.rect(334, 190, 6, 8, CREAM[7]);
      P.ellipse(337, 190, 3, 1, CREAM[9]);
      // the tip jar: glass, coins at the bottom
      P.brush({ z: 0.414, occ: 0 });
      P.rect(346, 182, 11, 16, NIGHT[5]);
      P.brush({ z: 0.41, occ: 0 });
      P.rect(347, 190, 9, 7, WARM[6]);
      for (let i = 0; i < 4; i++) P.put(348 + i * 2, 194 - (i % 2), WARM[9]);
      P.brush({ z: 0.408, occ: 0 });
      P.rect(346, 181, 11, 1, NIGHT[8]);
      // the latte that is waiting: a saucer, a cup, a heart in the foam
      P.brush({ z: 0.416, occ: 0 });
      P.ellipse(34, 196, 13, 3, CREAM[6]);
      P.brush({ z: 0.412, occ: 0 });
      P.rect(26, 184, 17, 11, CREAM[7]);
      P.ellipse(34, 184, 8, 2, CREAM[9]);
      P.brush({ z: 0.41, occ: 0 });
      P.ellipse(34, 184, 6, 1, WARM[4]);
      P.put(33, 184, CREAM[9]); P.put(35, 184, CREAM[9]); P.put(34, 185, CREAM[9]);
      P.rect(42, 187, 3, 4, CREAM[6]);
      // a small tent card: TODAY
      P.brush({ z: 0.414, occ: 0 });
      P.poly([[54, 198], [72, 198], [70, 186], [56, 186]], CREAM[5]);
      P.brush({ z: 0.412, occ: 0 });
      P.rect(57, 189, 12, 1, WOOD[4]);
      P.rect(57, 192, 8, 1, WOOD[4]);
      // three mugs stacked, drying
      for (let i = 0; i < 3; i++) mug(P, 108 + (i % 2) * 9, 188 - i * 5, i % 2 ? WARM[5] : CREAM[6], 0.416 + i * 0.0008);
      // a napkin holder
      P.brush({ z: 0.414, occ: 0 });
      P.poly([[76, 196], [86, 196], [84, 186], [78, 186]], CREAM[4]);
      P.brush({ z: 0.412, occ: 0 });
      for (let i = 0; i < 3; i++) P.rect(78 + i, 188, 1, 7, CREAM[8]);
    } },

    { name: 'cat', paint(ctx) {
      const P = ctx.layers.play;
      const cx = 418, base = CTOP;
      // sitting cat, a silhouette against the window: body, head, ears, tail
      const body = shapePoly([cx - 11, base, cx - 13, base - 14, cx - 8, base - 24, cx + 4, base - 26, cx + 12, base - 18, cx + 13, base - 6, cx + 11, base]);
      paintSurface(P, shapeEdge(body, { kind: 'wobble', amp: 1, seed: 8 }),
        formRound({ of: 'dome', box: [cx - 14, base - 28, 28, 28], tilt: [0.75, -0.5] }),
        { ramp: WOOD, body: 2, pattern: patternOf('streaks', { along: 'v', cell: [3, 14], seed: 9, amount: 0.3 }), occ: 0 }, { z: 0.418 });
      // the head, turned to the window
      paintSurface(P, shapeEllipse(cx + 6, base - 30, 8, 7), formRound({ of: 'sphere', box: [cx - 2, base - 37, 16, 14], tilt: [0.7, -0.4] }),
        { ramp: WOOD, body: 2, occ: 0 }, { z: 0.414 });
      // ears
      P.brush({ z: 0.412, occ: 0 });
      P.poly([[cx + 1, base - 35], [cx + 3, base - 42], [cx + 7, base - 35]], WOOD[2]);
      P.poly([[cx + 9, base - 35], [cx + 13, base - 41], [cx + 15, base - 34]], WOOD[2]);
      P.poly([[cx + 3, base - 36], [cx + 4, base - 40], [cx + 6, base - 36]], PINK[1]);
      // eyes catch the street lamp
      P.brush({ z: 0.411, occ: 0, emis: 30 });
      P.rect(cx + 5, base - 31, 2, 2, WARM[7]);
      P.rect(cx + 11, base - 31, 2, 2, WARM[7]);
      P.brush({ emis: 0 });
      // whiskers, two px each
      P.brush({ z: 0.411, occ: 0 });
      P.line(cx + 13, base - 29, cx + 18, base - 30, CREAM[3], 1);
      P.line(cx + 13, base - 27, cx + 18, base - 26, CREAM[3], 1);
      // the front paws on the counter
      P.brush({ z: 0.41, occ: 0 });
      P.rect(cx - 3, base - 4, 5, 4, WOOD[3]);
      P.rect(cx + 5, base - 4, 5, 4, WOOD[3]);
    } },

    { name: 'fx bake', paint(ctx) {
      const P = ctx.layers.play;
      // the candle on the sill: a jar, wax, and a flame that the frame will flicker
      P.brush({ z: 0.43, occ: 0 });
      P.rect(444, 172, 9, 9, NIGHT[5]);
      P.brush({ z: 0.426, occ: 0 });
      P.rect(445, 176, 7, 4, CREAM[6]);
      P.brush({ z: 0.424, occ: 0, emis: 20 });
      P.rect(446, 177, 5, 3, CREAM[9]);
      P.brush({ emis: 0 });
      // a plant on the sill
      P.brush({ z: 0.43, occ: 0 });
      P.rect(308, 164, 11, 9, WARM[2]);
      P.rect(307, 164, 13, 2, WARM[4]);
      for (let i = 0; i < 10; i++) {
        const x = 306 + Math.round(hash2(i, 1, 12) * 15), y = 160 - Math.round(hash2(i, 2, 12) * 10);
        P.brush({ z: 0.428, occ: 0 });
        P.ellipse(x, y, 2, 1, i % 3 ? GREEN[3] : GREEN[4]);
      }
      // contact shade and the counter's reflection, after everything is painted
      bakeOcclusion(P, { reach: 4, gap: 3, levels: 2 });
      bakeReflection(P, P, { line: CTOP, x: 0, y: CTOP, w: W, h: CFRONT - CTOP, onMat: true, gap: 0.5, jitter: 0,
        fade: 0.5, tone: (c, under, rf) => mixHex(under, c, rf * 0.5) });
      bakeReflection(P, P, { line: FLOOR, x: 0, y: FLOOR, w: W, h: H - FLOOR, onMat: true, gap: 0.55, jitter: 1,
        stretch: 1.6, fade: 0.6, tone: (c, under, rf) => mixHex(under, c, rf * 0.35) });
    } },

    /* ---- the foreground: a stool's back and a hanging plant ---- */
    { name: 'fore', paint(ctx) {
      const F = ctx.layers.fore;
      // the stool back, bottom left
      F.brush({ z: 0.24, occ: 0 });
      const top = 220;
      paintSurface(F, shapeEdge(shapeOp(shapeRect(4, top, 62, 70), shapeRect(20, top + 22, 30, 40), 'sub'), { kind: 'wobble', amp: 1, seed: 2 }),
        formBevel(shapeRect(0, top, 70, 70), { width: 3 }), { ramp: WOOD, body: 2, pattern: patternOf('boards', { cell: [40, 9], along: 'v', seed: 5 }), occ: 0 }, { z: 0.24 });
      F.brush({ z: 0.238, occ: 0 });
      F.rect(4, top, 62, 1, WOOD[5]);
      F.rect(6, top + 22, 2, 40, WOOD[1]);
      // the hanging plant, top left: three vines and their leaves
      F.brush({ z: 0.236, occ: 0 });
      F.rect(0, 0, 26, 5, WOOD[2]);
      for (let v = 0; v < 3; v++) {
        const x0 = 8 + v * 7, len = 34 + v * 12;
        for (let i = 0; i < len; i++) {
          const x = x0 + Math.round(Math.sin(i / 9 + v) * 3);
          F.put(x, 5 + i, WOOD[1]);
          if (i % 6 === 3) {
            F.brush({ z: 0.235, occ: 0 });
            F.ellipse(x + (i % 2 ? 3 : -3), 5 + i, 3, 2, v === 1 ? GREEN[1] : GREEN[2]);
            F.brush({ z: 0.236, occ: 0 });
          }
        }
      }
    } },
  ],
});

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

/** a mug: body, handle, a dark mouth */
function mug(pb, x, y, tone, z) {
  pb.brush({ z, occ: 0 });
  pb.rect(x, y, 7, 7, tone);
  pb.rect(x + 1, y - 1, 5, 1, tone);
  pb.rect(x + 7, y + 2, 2, 3, tone);
  pb.brush({ z: z - 0.001, occ: 0 });
  pb.rect(x + 1, y, 5, 2, WOOD[3]);
}
function COPPER() { return WOOD[9]; }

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
