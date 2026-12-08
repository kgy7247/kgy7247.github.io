// @ts-check
// 「작은 카페」 — a mini-cafe game screen in plain pixel art.
// 480×270 internal buffer, integer-scaled, no dependencies. Static art is drawn once into an
// albedo buffer; a light map (two pendant lamps, the cold window, a candle, a counter bounce,
// with cast shadows) is baked once over it; every frame composites albedo × light, then draws
// the moving pieces (rain, dripping panes, steam, a swinging lamp, the cat's tail) and the HUD.
(() => {
  const W = 480, H = 270;
  const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  ctx.imageSmoothingEnabled = false;

  /* ---------------------------------------------------------------- ramps (dark → light) */
  const WOOD = [[0x14, 0x0d, 0x09], [0x24, 0x16, 0x10], [0x3b, 0x25, 0x17], [0x55, 0x34, 0x1f], [0x6f, 0x46, 0x29], [0x8d, 0x5f, 0x37], [0xb0, 0x80, 0x4f]];
  const WARM = [[0x3a, 0x1a, 0x08], [0x7a, 0x3f, 0x12], [0xb9, 0x6a, 0x22], [0xe8, 0x9a, 0x3c], [0xff, 0xc7, 0x6e], [0xff, 0xe6, 0xb0]];
  const CHROME = [[0x1b, 0x1d, 0x22], [0x33, 0x39, 0x41], [0x5c, 0x66, 0x72], [0x8f, 0x9a, 0xa6], [0xc3, 0xcc, 0xd6], [0xee, 0xf3, 0xf8]];
  const NIGHT = [[0x08, 0x0c, 0x16], [0x10, 0x1a, 0x2c], [0x1b, 0x2b, 0x44], [0x2b, 0x41, 0x60], [0x3f, 0x5b, 0x7e], [0x5d, 0x7f, 0xa3], [0x86, 0xa6, 0xc4]];
  const CREAM = [[0x4a, 0x3f, 0x36], [0x7d, 0x6a, 0x58], [0xa9, 0x90, 0x78], [0xcd, 0xb6, 0x9c], [0xe8, 0xd6, 0xbc], [0xff, 0xf2, 0xdc]];
  const GREEN = [[0x0a, 0x12, 0x0a], [0x17, 0x2a, 0x15], [0x2b, 0x4a, 0x24], [0x4a, 0x6b, 0x34], [0x6f, 0x8f, 0x47]];
  const PINK = [[0x3a, 0x0c, 0x1e], [0x7a, 0x18, 0x40], [0xb9, 0x2e, 0x5e], [0xe8, 0x56, 0x7f], [0xff, 0x9e, 0xc0]];
  const SKIN = [[0x3a, 0x22, 0x1a], [0x6b, 0x3a, 0x2c], [0xa0, 0x63, 0x48], [0xc9, 0x8a, 0x68], [0xe8, 0xb4, 0x90]];
  const METAL = [[0x0c, 0x0d, 0x10], [0x1e, 0x21, 0x26], [0x35, 0x39, 0x3f], [0x4d, 0x52, 0x59]];
  const SLATE = [[0x13, 0x18, 0x15], [0x1e, 0x27, 0x21], [0x2b, 0x37, 0x2e]];

  /* ---------------------------------------------------------------- buffers */
  const A = new Uint8Array(W * H * 3);           // albedo, sRGB
  const IMG = ctx.createImageData(W, H);
  const OCC = [];                                 // shadow casters: [x, y, w, h]
  const occRect = (x, y, w, h) => { OCC.push([x, y, w, h]); };

  const idx = (x, y) => (y * W + x) * 3;
  function px(x, y, c) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = idx(x, y);
    A[i] = c[0]; A[i + 1] = c[1]; A[i + 2] = c[2];
  }
  function rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c);
  }
  function line(x0, y0, x1, y1, c, w) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy, n = 0;
    const th = Math.max(1, w | 0);
    for (;;) {
      if (th === 1) px(x0, y0, c); else rect(x0 - ((th / 2) | 0), y0 - ((th / 2) | 0), th, th, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
      if (++n > 4000) break;
    }
  }
  function disc(cx, cy, r, c) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.4) px(cx + x, cy + y, c);
  }
  function ellipse(cx, cy, rx, ry, c) {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const u = x / (rx + 0.4), v = y / (ry + 0.4);
      if (u * u + v * v <= 1) px(cx + x, cy + y, c);
    }
  }
  function poly(pts, c) {
    let y0 = 1e9, y1 = -1e9;
    for (let i = 1; i < pts.length; i += 2) { if (pts[i] < y0) y0 = pts[i]; if (pts[i] > y1) y1 = pts[i]; }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i += 2) {
        const ax = pts[i], ay = pts[i + 1], j = (i + 2) % pts.length, bx = pts[j], by = pts[j + 1];
        if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) px(x, y, c);
    }
  }
  const hash = (n) => { let h = Math.imul(n | 0, 2654435761) >>> 0; h ^= h >>> 15; return ((h >>> 8) & 0xffff) / 65536; };

  /* ---------------------------------------------------------------- the night outside */
  function paintSky() {
    for (let y = 0; y < H; y++) {
      const t = Math.min(1, y / 210);
      const c = [NIGHT[0][0] + (NIGHT[3][0] - NIGHT[0][0]) * t, NIGHT[0][1] + (NIGHT[3][1] - NIGHT[0][1]) * t, NIGHT[0][2] + (NIGHT[3][2] - NIGHT[0][2]) * t];
      rect(0, y, W, 1, [c[0] | 0, c[1] | 0, c[2] | 0]);
    }
    // the moon behind its cloud
    disc(392, 44, 11, NIGHT[6]);
    disc(392, 44, 8, [0xb9, 0xc8, 0xdc]);
    for (let i = 0; i < 40; i++) {
      const x = 330 + ((hash(i * 3 + 1) * 150) | 0), y = 18 + ((hash(i * 3 + 2) * 60) | 0);
      px(x, y, hash(i * 7) > 0.6 ? [0x9f, 0xb8, 0xd8] : [0x5d, 0x74, 0x96]);
    }
  }

  function paintFar() {
    const roofs = [[0, 74, 58], [54, 90, 40], [92, 66, 46], [134, 92, 34], [166, 80, 52], [214, 96, 30], [240, 70, 44], [280, 84, 40], [316, 92, 40], [350, 62, 34], [382, 88, 44], [420, 74, 36], [452, 96, 28]];
    for (let i = 0; i < roofs.length; i++) {
      const [x, y, w] = roofs[i];
      rect(x, y, w, 210 - y, NIGHT[2]);
      rect(x, y, w, 1, NIGHT[3]);
      for (let yy = y + 6; yy < 200; yy += 13) for (let xx = x + 4; xx < x + w - 4; xx += 9) {
        if (hash(xx * 31 + yy * 7 + i) < 0.55) continue;
        const lit = hash(xx * 13 + yy * 3 + i * 5) < 0.55;
        rect(xx, yy, 2, 2, lit ? WARM[3] : NIGHT[3]);
      }
      if (i % 3 === 1) { rect(x + 8, y - 9, 7, 9, NIGHT[2]); rect(x + 6, y - 11, 11, 2, NIGHT[3]); }
      if (i % 4 === 2) line(x + w - 9, y, x + w - 9, y - 13, NIGHT[3], 1);
    }
    // haze at the roofs
    for (let y = 118; y < 150; y++) for (let x = 0; x < W; x++) if (hash(x * 3 + y * 11) < 0.10 + (y - 118) / 300) px(x, y, NIGHT[3]);
  }

  function paintMid() {
    const fac = [[296, 84, 54], [352, 100, 48], [404, 90, 82]];
    for (let i = 0; i < fac.length; i++) {
      const [x, y, w] = fac[i];
      rect(x, y, w, 210 - y, NIGHT[3]);
      rect(x, y, w, 1, NIGHT[4]);
      for (let yy = y + 8; yy < 200; yy += 15) for (let xx = x + 5; xx < x + w - 5; xx += 12) {
        if (hash(xx * 17 + yy * 5 + i * 3) < 0.42) continue;
        rect(xx, yy, 3, 4, hash(xx + yy * 7) < 0.45 ? WARM[3] : NIGHT[4]);
      }
    }
    // the shop across the street, its awning, its window
    rect(356, 132, 54, 30, NIGHT[1]);
    rect(360, 140, 46, 18, WARM[2]);
    for (let x = 360; x < 406; x += 6) rect(x, 140, 1, 18, NIGHT[1]);
    for (let x = 354; x < 412; x += 6) rect(x, 130, 4, 7, WARM[1]);
    rect(352, 128, 62, 3, NIGHT[5]);
    // the neon sign: the street's only colour
    rect(428, 86, 30, 48, NIGHT[1]);
    rect(431, 90, 24, 3, PINK[3]);
    rect(431, 97, 16, 3, PINK[3]);
    rect(431, 104, 21, 3, PINK[3]);
    rect(431, 111, 11, 3, PINK[4]);
    // a cable between the facades
    for (let x = 300; x < 404; x++) px(x, 112 + Math.round(Math.sin((x - 300) / 33) * 2), NIGHT[1]);
  }

  function paintStreet() {
    rect(0, 132, W, H - 132, NIGHT[2]);
    rect(0, 130, W, 3, NIGHT[5]);
    for (let x = 0; x < W; x += 22) rect(x, 133, 1, 10, NIGHT[3]);
    // the lamp post
    rect(409, 62, 3, 74, NIGHT[1]);
    rect(405, 60, 11, 3, NIGHT[2]);
    rect(403, 56, 15, 2, NIGHT[2]);
    rect(406, 63, 9, 5, WARM[4]);
    rect(406, 63, 9, 1, WARM[5]);
    // wet stone catching the lamp and the sign
    for (let i = 0; i < 40; i++) {
      const y = 136 + ((hash(i * 5) * 30) | 0);
      const x = 396 + (((hash(i * 5 + 1) - 0.5) * 40) | 0);
      const len = 2 + ((hash(i * 5 + 2) * 7) | 0);
      rect(x, y, len, 1, hash(i) < 0.4 ? WARM[4] : WARM[2]);
    }
    for (let i = 0; i < 18; i++) {
      const y = 140 + ((hash(i * 9) * 26) | 0);
      const x = 424 + (((hash(i * 9 + 1) - 0.5) * 30) | 0);
      rect(x, y, 2 + ((hash(i) * 5) | 0), 1, PINK[2]);
    }
    // a leaning bicycle
    disc(322, 140, 6, NIGHT[1]); disc(348, 140, 6, NIGHT[1]);
    disc(322, 140, 4, NIGHT[3]); disc(348, 140, 4, NIGHT[3]);
    disc(322, 140, 2, NIGHT[1]); disc(348, 140, 2, NIGHT[1]);
    line(322, 140, 335, 131, NIGHT[1], 1); line(335, 131, 348, 140, NIGHT[1], 1);
    line(335, 131, 330, 140, NIGHT[1], 1); line(330, 140, 348, 140, NIGHT[1], 1);
    rect(333, 127, 6, 2, NIGHT[1]);
  }

  /* ---------------------------------------------------------------- the room */
  const WINX = 300, WINY = 36, WINW = 162, WINH = 136;
  const CTOP = 198, CFRONT = 210, CBASE = 250, FLOOR = 254;

  function paintRoom() {
    // ceiling and its beam
    rect(0, 0, W, 18, WOOD[1]);
    for (let x = 0; x < W; x += 13) rect(x, 0, 1, 18, WOOD[0]);
    rect(0, 12, W, 8, WOOD[2]);
    rect(0, 12, W, 1, WOOD[4]);
    rect(0, 19, W, 1, WOOD[1]);

    // the back wall: vertical boards, each its own tone, a seam between them
    for (let x = 0; x < W; x++) {
      const board = Math.floor(x / 11), ly = x % 11;
      const tone = hash(board * 17 + 5) < 0.34 ? 4 : (hash(board * 17 + 9) < 0.3 ? 2 : 3);
      for (let y = 18; y < 214; y++) {
        if (x >= WINX && x < WINX + WINW && y >= WINY && y < WINY + WINH) continue;
        px(x, y, ly === 0 ? WOOD[tone - 1] : (ly === 10 ? WOOD[tone - 1] : WOOD[tone]));
      }
    }
    // knots and grain, sparse
    for (let i = 0; i < 90; i++) {
      const x = (hash(i * 3 + 1) * W) | 0, y = 24 + ((hash(i * 3 + 2) * 186) | 0);
      if (x >= WINX - 4 && x < WINX + WINW + 4 && y >= WINY - 4 && y < WINY + WINH + 4) continue;
      rect(x, y, 2, 1, WOOD[3]);
    }

    // wainscot below the chair rail
    for (let y = 150; y < 214; y++) for (let x = 0; x < W; x++) {
      if (x >= WINX && x < WINX + WINW && y >= WINY && y < WINY + WINH) continue;
      const panel = Math.floor(x / 34), edge = x % 34 < 1 || x % 34 > 32;
      px(x, y, edge ? WOOD[1] : (hash(panel * 13 + 2) < 0.3 ? WOOD[3] : WOOD[2]));
    }
    rect(0, 144, W, 5, WOOD[4]);
    rect(0, 144, W, 1, WOOD[6]);
    rect(0, 148, W, 1, WOOD[1]);
    rect(0, 210, W, 5, WOOD[1]);
    rect(0, 210, W, 1, WOOD[3]);

    // window casing, mullion, transom, sill
    const fx0 = WINX - 7, fy0 = WINY - 7, fw = WINW + 14, fh = WINH + 14;
    for (let y = fy0; y < fy0 + fh; y++) for (let x = fx0; x < fx0 + fw; x++) {
      const inside = x >= WINX && x < WINX + WINW && y >= WINY && y < WINY + WINH;
      if (inside) continue;
      const d = Math.min(x - fx0, y - fy0, fx0 + fw - 1 - x, fy0 + fh - 1 - y);
      px(x, y, d < 2 ? WOOD[5] : WOOD[4]);
    }
    rect(fx0, fy0, fw, 1, WOOD[6]);
    rect(fx0, fy0 + fh - 1, fw, 1, WOOD[1]);
    rect(WINX + 78, WINY, 4, WINH, WOOD[4]);
    rect(WINX + 78, WINY, 1, WINH, WOOD[5]);
    rect(WINX, WINY + 62, WINW, 4, WOOD[4]);
    rect(WINX, WINY + 62, WINW, 1, WOOD[5]);
    rect(WINX + 82, WINY + 96, 4, 3, WARM[5]);
    // the sill
    rect(WINX - 9, WINY + WINH, WINW + 18, 8, WOOD[5]);
    rect(WINX - 9, WINY + WINH, WINW + 18, 1, WOOD[6]);
    rect(WINX - 9, WINY + WINH + 8, WINW + 18, 5, WOOD[4]);
    rect(WINX - 9, WINY + WINH + 8, WINW + 18, 1, WOOD[2]);
    occRect(WINX - 9, WINY + WINH, WINW + 18, 6);

    // the clock
    disc(212, 45, 12, WOOD[2]);
    disc(212, 45, 10, CREAM[4]);
    disc(212, 45, 10, CREAM[4]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; px(212 + Math.round(Math.cos(a) * 8), 45 + Math.round(Math.sin(a) * 8), WOOD[2]); }
    line(212, 45, 212, 38, WOOD[1], 1);
    line(212, 45, 217, 48, WOOD[1], 1);

    // the two pendant lamps over the counter
    for (const L of [[172, 56], [292, 50]]) {
      const x = L[0], foot = 20 + L[1];
      rect(x, 20, 1, foot - 20 - 14, WOOD[1]);
      poly([x - 16, foot - 15, x + 16, foot - 15, x + 9, foot, x - 9, foot], WARM[1]);
      poly([x - 16, foot - 15, x + 16, foot - 15, x + 14, foot - 11, x - 14, foot - 11], WARM[2]);
      rect(x - 16, foot - 15, 33, 1, WARM[3]);
      rect(x - 10, foot - 2, 21, 2, WARM[4]);
      rect(x - 8, foot - 1, 17, 1, WARM[5]);
      rect(x - 3, foot + 1, 7, 3, CREAM[5]);
      rect(x + 2, foot + 1, 2, 1, CREAM[4]);
    }

    // the shelves
    for (const sy of [78, 116]) {
      rect(136, sy, 156, 4, WOOD[4]);
      rect(136, sy, 156, 1, WOOD[6]);
      rect(136, sy + 3, 156, 1, WOOD[1]);
      for (const bx of [142, 280]) poly([bx, sy + 4, bx + 7, sy + 4, bx, sy + 11], WOOD[1]);
    }

    // shelf one: bean jars, a grinder, plates, a bottle, a trailing plant
    for (let i = 0; i < 3; i++) {
      const x = 146 + i * 15, h = 15 + (i === 1 ? 2 : 0);
      rect(x, 78 - h, 11, h, NIGHT[5]);
      rect(x + 1, 78 - h + 4, 9, h - 5, i === 0 ? WOOD[5] : (i === 1 ? WOOD[6] : WARM[2]));
      for (let k = 0; k < 7; k++) px(x + 2 + ((k * 3) % 8), 74 - (k % 3), WOOD[1]);
      rect(x, 78 - h, 11, 3, WARM[5]);
      rect(x + 3, 78 - h + 8, 6, 4, CREAM[4]);
    }
    rect(200, 63, 12, 15, METAL[2]);
    rect(202, 60, 8, 3, METAL[3]);
    line(207, 60, 213, 56, METAL[3], 1);
    rect(203, 66, 6, 5, WARM[4]);
    for (let i = 0; i < 5; i++) rect(224, 75 - i * 3, 16, 2, i % 2 ? CREAM[5] : CREAM[4]);
    rect(248, 59, 7, 19, WARM[3]);
    rect(250, 54, 3, 5, WOOD[2]);
    rect(249, 64, 5, 6, CREAM[3]);
    rect(276, 70, 11, 8, WARM[1]);
    for (let i = 0; i < 9; i++) ellipse(277 + ((hash(i * 2) * 12) | 0), 68 - ((hash(i * 2 + 1) * 7) | 0), 2, 2, i % 3 ? GREEN[3] : GREEN[4]);

    // shelf two: mugs, jars, a teapot, a plant
    for (let i = 0; i < 4; i++) mug(142 + i * 13, 109, i % 2 === 0 ? CREAM[4] : WARM[4]);
    for (let i = 0; i < 4; i++) { rect(202 + i * 11, 107, 8, 9, NIGHT[4]); rect(203 + i * 11, 112, 6, 4, i % 2 ? WARM[2] : WARM[1]); }
    ellipse(258, 110, 6, 6, CREAM[3]); rect(252, 108, 12, 8, CREAM[3]);
    line(264, 109, 267, 105, CREAM[3], 2); rect(262, 107, 4, 2, CREAM[3]); rect(255, 104, 6, 3, CREAM[5]);
    rect(276, 108, 11, 8, WARM[1]);
    for (let i = 0; i < 8; i++) ellipse(277 + ((hash(i * 5) * 12) | 0), 106 - ((hash(i * 5 + 1) * 8) | 0), 2, 2, GREEN[3]);
    // a string of dried chillies under the shelf
    line(190, 120, 190, 131, WOOD[1], 1);
    for (let i = 0; i < 3; i++) rect(188, 124 + i * 3, 4, 2, WARM[2]);

    // the chalkboard
    rect(24, 44, 104, 86, WOOD[4]);
    rect(24, 44, 104, 1, WOOD[6]);
    rect(24, 44, 1, 86, WOOD[5]);
    rect(24, 129, 104, 1, WOOD[1]);
    rect(29, 49, 94, 76, SLATE[1]);
    for (let i = 0; i < 60; i++) px(30 + ((hash(i * 7) * 92) | 0), 50 + ((hash(i * 7 + 1) * 74) | 0), SLATE[2]);
    text('MENU', 36, 55, CREAM[5], 1);
    text('LATTE 4.5', 34, 68, CREAM[4], 1);
    text('AMERICAN 4', 34, 77, CREAM[3], 1);
    text('CAKE 5.5', 34, 86, CREAM[4], 1);
    text('COOKIE 2', 34, 95, CREAM[3], 1);
    line(100, 108, 112, 108, CREAM[4], 1); line(100, 108, 101, 115, CREAM[4], 1);
    line(112, 108, 111, 115, CREAM[4], 1); line(101, 115, 111, 115, CREAM[4], 1);
    line(113, 110, 115, 112, CREAM[4], 1);
    rect(32, 126, 88, 2, WOOD[5]);
    rect(54, 125, 4, 2, CREAM[5]);

    // the counter
    for (let y = CTOP; y < CFRONT; y++) for (let x = 0; x < W; x++) {
      const row = Math.floor((y - CTOP) / 3);
      px(x, y, (x % 150) < 1 ? WOOD[2] : (hash(row * 7 + 3) < 0.3 ? WOOD[5] : WOOD[4]));
    }
    rect(0, CTOP, W, 1, WOOD[6]);
    rect(0, CFRONT - 2, W, 3, WOOD[5]);
    rect(0, CFRONT - 2, W, 1, WOOD[6]);
    for (let x = 0; x < W; x += 12) {
      const t = hash(x * 3) < 0.35 ? 5 : 4;
      for (let y = CFRONT + 1; y < CBASE; y++) px(x, y, WOOD[t]);
      for (let y = CFRONT + 1; y < CBASE; y++) px(x + 1, y, WOOD[t - 2]);
    }
    rect(0, CFRONT, W, 1, WOOD[1]);
    rect(0, CBASE - 4, W, 4, WOOD[3]);
    rect(0, CBASE, W, H - CBASE, WOOD[0]);
    // brass foot rail
    rect(0, 236, W, 2, WARM[3]);
    rect(0, 236, W, 1, WARM[5]);
    for (const x of [40, 128, 216, 304, 392]) rect(x, 238, 3, 3, WARM[2]);
    occRect(0, CTOP, W, CBASE - CTOP + 2);
    // floor
    for (let y = FLOOR; y < H; y++) for (let x = 0; x < W; x++) px(x, y, (y % 7 === 0) ? WOOD[2] : WOOD[3]);
    rect(0, FLOOR, W, 1, WOOD[3]);

    // the barista
    barista(96);

    // the espresso machine
    machine(138, 58);

    // the cake display
    cakeCase(212, 152, 80);

    // the cat
    cat(418);

    // register, tip jar, mugs, the latte waiting, a card, napkins
    rect(302, 178, 30, 20, METAL[2]);
    rect(302, 178, 30, 1, METAL[3]);
    rect(306, 182, 22, 6, NIGHT[3]);
    rect(307, 183, 20, 4, NIGHT[6]);
    for (let r2 = 0; r2 < 2; r2++) for (let c = 0; c < 6; c++) rect(305 + c * 4, 190 + r2 * 3, 3, 2, METAL[0]);
    rect(300, 196, 34, 2, METAL[1]);
    occRect(302, 178, 30, 20);
    rect(334, 190, 6, 8, CREAM[5]);
    ellipse(337, 190, 3, 1, CREAM[5]);
    rect(346, 182, 11, 16, NIGHT[5]);
    rect(347, 190, 9, 7, WARM[3]);
    for (let i = 0; i < 4; i++) px(348 + i * 2, 194 - (i % 2), WARM[5]);
    rect(346, 181, 11, 1, NIGHT[6]);
    occRect(346, 182, 11, 16);
    // the latte on the counter
    ellipse(34, 196, 13, 3, CREAM[4]);
    rect(26, 184, 17, 11, CREAM[5]);
    ellipse(34, 184, 8, 2, CREAM[5]);
    ellipse(34, 184, 6, 1, WARM[4]);
    px(33, 184, CREAM[5]); px(35, 184, CREAM[5]); px(34, 185, CREAM[5]);
    rect(42, 187, 3, 4, CREAM[4]);
    occRect(26, 184, 19, 14);
    poly([54, 198, 72, 198, 70, 186, 56, 186], CREAM[3]);
    rect(57, 189, 12, 1, WOOD[3]); rect(57, 192, 8, 1, WOOD[3]);
    poly([76, 196, 86, 196, 84, 186, 78, 186], CREAM[2]);
    for (let i = 0; i < 3; i++) rect(78 + i * 2, 188, 1, 7, CREAM[4]);
    for (let i = 0; i < 3; i++) mug(108 + (i % 2) * 9, 193 - i * 6, i % 2 ? WARM[4] : CREAM[5]);

    // the sill: a plant and a candle
    rect(308, 164, 11, 9, WARM[2]);
    rect(307, 164, 13, 2, WARM[4]);
    for (let i = 0; i < 10; i++) ellipse(306 + ((hash(i * 2) * 15) | 0), 161 - ((hash(i * 2 + 1) * 9) | 0), 2, 1, i % 3 ? GREEN[3] : GREEN[4]);
    rect(444, 172, 9, 9, NIGHT[5]);
    rect(445, 176, 7, 4, CREAM[5]);
    rect(446, 177, 5, 3, CREAM[4]);

    // the foreground: a stool's back, and a hanging plant
    rect(4, 224, 64, 46, WOOD[2]);
    poly([4, 224, 10, 218, 62, 218, 68, 224], WOOD[3]);
    rect(4, 218, 64, 1, WOOD[4]);
    rect(4, 232, 64, 42, WOOD[1]);
    rect(8, 236, 56, 34, WOOD[2]);
    rect(8, 236, 56, 1, WOOD[4]);
    poly([8, 270, 8, 240, 18, 232, 54, 232, 64, 240, 64, 270], WOOD[2]);
    rect(16, 226, 40, 3, WOOD[3]);
    rect(0, 0, 26, 5, WOOD[2]);
    for (let v = 0; v < 3; v++) {
      const x0 = 8 + v * 7, len = 34 + v * 12;
      for (let i = 0; i < len; i++) {
        const x = x0 + Math.round(Math.sin(i / 9 + v) * 3);
        px(x, 5 + i, WOOD[1]);
        if (i % 6 === 3) ellipse(x + (i % 2 ? 3 : -3), 5 + i, 3, 2, v === 1 ? GREEN[1] : GREEN[2]);
      }
    }
  }

  function mug(x, y, c) {
    rect(x, y, 7, 7, c);
    rect(x + 1, y, 5, 1, c);
    rect(x + 7, y + 2, 2, 3, c);
    rect(x + 1, y + 1, 5, 1, WOOD[2]);
  }

  function barista(cx) {
    // torso, apron, arms
    poly([cx - 17, 198, cx - 14, 158, cx - 8, 150, cx + 8, 150, cx + 14, 158, cx + 17, 198], WOOD[2]);
    poly([cx - 13, 198, cx - 11, 166, cx - 6, 161, cx + 6, 161, cx + 11, 166, cx + 13, 198], CREAM[2]);
    for (let y = 162; y < 198; y += 3) for (let x = cx - 12; x < cx + 12; x++) if (hash(x * 5 + y) < 0.12) px(x, y, CREAM[2]);
    line(cx - 8, 166, cx - 5, 158, CREAM[4], 1);
    line(cx + 8, 166, cx + 5, 158, CREAM[4], 1);
    rect(cx - 2, 168, 5, 4, CREAM[2]);
    poly([cx - 17, 160, cx - 24, 176, cx - 24, 196, cx - 18, 196, cx - 15, 174], WOOD[3]);
    poly([cx + 15, 158, cx + 22, 170, cx + 20, 184, cx + 14, 180], WOOD[3]);
    rect(cx - 26, 193, 9, 4, SKIN[3]);
    rect(cx + 17, 180, 7, 5, SKIN[3]);
    rect(cx + 15, 184, 10, 3, CREAM[3]);
    rect(cx - 4, 146, 8, 8, SKIN[2]);
    // head, hair, bun
    disc(cx + 11, 131, 6, WOOD[2]);
    ellipse(cx, 137, 10, 11, SKIN[3]);
    for (let y = 128; y < 139; y++) for (let x = cx - 10; x <= cx + 10; x++) {
      const u = (x - cx) / 10, v = (y - 136) / 9;
      if (u * u + v * v <= 1 && y < 136) px(x, y, WOOD[2]);
    }
    rect(cx - 9, 136, 18, 2, WOOD[1]);
    px(cx - 9, 138, WOOD[2]); px(cx + 9, 138, WOOD[2]);
    // face
    rect(cx - 5, 140, 2, 2, WOOD[1]);
    rect(cx + 3, 140, 2, 2, WOOD[1]);
    px(cx - 4, 140, [0x5c, 0x6b, 0x7a]); px(cx + 4, 140, [0x5c, 0x6b, 0x7a]);
    rect(cx - 3, 137, 7, 1, WOOD[1]);
    rect(cx - 1, 144, 3, 1, SKIN[1]);
    px(cx - 3, 144, SKIN[2]); px(cx + 2, 144, SKIN[2]);
    px(cx + 9, 143, WARM[4]);
    occRect(cx - 18, 128, 36, 70);
  }

  function machine(mx, mw) {
    const top = 160;
    // cups on the tray
    rect(mx - 3, top, mt(mw + 6), 4, METAL[2]);
    rect(mx - 3, top, mw + 6, 1, METAL[3]);
    for (let i = 0; i < 3; i++) {
      const x = mx + 6 + i * 15;
      rect(x, top - 4, 8, 4, CREAM[4]);
      rect(x + 1, top - 5, 6, 1, CREAM[5]);
      rect(x + 7, top - 3, 2, 2, CREAM[4]);
    }
    // the chrome body
    rect(mx, top + 4, mw, 34, CHROME[3]);
    for (let y = top + 4; y < top + 38; y++) for (let x = mx; x < mx + mw; x++) {
      const edgeL = x - mx, edgeR = mx + mw - 1 - x;
      if (edgeL === 0 || edgeR === 0) px(x, y, CHROME[1]);
      else if (edgeL === 1) px(x, y, CHROME[5]);
      else if (edgeR === 1) px(x, y, CHROME[2]);
      else if (y === top + 5) px(x, y, CHROME[5]);
      else if (y === top + 37) px(x, y, CHROME[1]);
    }
    // the dark front panel, group head, gauge, drip tray
    rect(mx + 5, top + 14, mw - 10, 15, METAL[2]);
    rect(mx + 5, top + 14, mw - 10, 1, METAL[3]);
    rect(mx + 10, top + 17, 16, 8, METAL[1]);
    rect(mx + 12, top + 25, 12, 2, METAL[3]);
    rect(mx + 15, top + 27, 2, 4, METAL[2]);
    rect(mx + 21, top + 27, 2, 4, METAL[2]);
    line(mx + 26, top + 20, mx + 33, top + 22, METAL[0], 2);
    disc(mx + 43, top + 19, 5, METAL[1]);
    disc(mx + 43, top + 19, 4, CREAM[4]);
    line(mx + 43, top + 19, mx + 46, top + 17, METAL[0], 1);
    line(mx + mw - 4, top + 16, mx + mw + 2, top + 30, CHROME[4], 2);
    rect(mx + mw + 1, top + 30, 6, 5, CHROME[3]);
    rect(mx + 4, top + 31, mw - 8, 6, METAL[1]);
    for (let x = mx + 6; x < mx + mw - 6; x += 3) rect(x, top + 32, 1, 4, METAL[3]);
    rect(mx + 4, top + 8, 3, 2, WARM[5]);
    rect(mx + 20, top + 7, 18, 3, WARM[2]);
    rect(mx + 22, top + 8, 14, 1, WARM[5]);
    // a highlight down the chrome
    for (let y = top + 6; y < top + 12; y++) rect(mx + 4, y, 10, 1, CHROME[4]);
    occRect(mx - 3, top - 5, mw + 8, 43);
  }
  const mt = (n) => Math.max(1, Math.round(n));

  function cakeCase(x0, y0, w) {
    const x1 = x0 + w;
    rect(x0 - 2, 190, w + 4, 8, WOOD[4]);
    rect(x0 - 2, 190, w + 4, 1, WOOD[6]);
    rect(x0 + 2, 172, w - 4, 2, CREAM[3]);
    // bottom shelf
    for (let i = 0; i < 4; i++) {
      const cx2 = x0 + 10 + i * 13;
      rect(cx2 - 4, 180, 9, 5, CREAM[3]);
      rect(cx2 - 5, 184, 11, 2, WARM[2]);
      rect(cx2 - 4, 175, 9, 4, i % 2 ? PINK[3] : CREAM[5]);
      px(cx2, 173, PINK[1]);
    }
    disc(272, 184, 7, WARM[3]);
    disc(272, 182, 6, CREAM[4]);
    for (let i = 0; i < 5; i++) px(268 + i * 2, 180 + (i % 2), PINK[2]);
    // top shelf
    for (let i = 0; i < 3; i++) {
      const cx2 = x0 + 12 + i * 15;
      poly([cx2 - 7, 170, cx2 + 7, 170, cx2 + 6, 160, cx2 - 5, 161], CREAM[4]);
      rect(cx2 - 5, 162, 11, 3, i === 1 ? PINK[3] : WARM[4]);
      px(cx2, 159, PINK[2]);
    }
    ellipse(272, 168, 9, 4, CREAM[4]);
    ellipse(272, 166, 9, 3, CREAM[5]);
    for (let i = 0; i < 4; i++) px(266 + i * 3, 164, PINK[3]);
    // the glass box
    rect(x0, y0, w, 1, WARM[4]);
    rect(x0, y0, 1, 40, WARM[4]);
    rect(x1 - 1, y0, 1, 40, WARM[4]);
    rect(x0, 188, w, 2, WARM[3]);
    for (let y = y0 + 1; y < 188; y++) {
      for (let x = x0 + 1; x < x1 - 1; x++) {
        const i = idx(x, y);
        // a cool pane over the cakes: everything inside takes a little of the window
        A[i] = (A[i] * 0.86 + NIGHT[4][0] * 0.14) | 0;
        A[i + 1] = (A[i + 1] * 0.86 + NIGHT[4][1] * 0.14) | 0;
        A[i + 2] = (A[i + 2] * 0.86 + NIGHT[4][2] * 0.14) | 0;
      }
    }
    line(x0 + 6, y0 + 4, x0 + 12, y0 + 30, NIGHT[6], 1);
    line(x0 + 9, y0 + 4, x0 + 15, y0 + 30, NIGHT[5], 1);
    occRect(x0, y0, w, 46);
  }

  function cat(cx) {
    const base = CTOP;
    poly([cx - 11, base, cx - 13, base - 14, cx - 8, base - 24, cx + 4, base - 26, cx + 12, base - 18, cx + 13, base - 6, cx + 11, base], WOOD[1]);
    ellipse(cx + 6, base - 30, 8, 7, WOOD[1]);
    poly([cx + 1, base - 35, cx + 3, base - 42, cx + 7, base - 35], WOOD[1]);
    poly([cx + 9, base - 35, cx + 13, base - 41, cx + 15, base - 34], WOOD[1]);
    poly([cx + 3, base - 36, cx + 4, base - 40, cx + 6, base - 36], PINK[0]);
    rect(cx + 5, base - 31, 2, 2, WARM[4]);
    rect(cx + 11, base - 31, 2, 2, WARM[4]);
    line(cx + 13, base - 29, cx + 18, base - 30, CREAM[2], 1);
    line(cx + 13, base - 27, cx + 18, base - 26, CREAM[2], 1);
    rect(cx - 3, base - 4, 5, 4, WOOD[2]);
    rect(cx + 5, base - 4, 5, 4, WOOD[2]);
    // the warm rim the pendants leave on the back, the cold one from the window
    for (let y = base - 26; y < base - 2; y++) { px(cx + 12, y, WOOD[3]); px(cx + 11, y, WOOD[2]); }
    for (let y = base - 37; y < base - 24; y++) px(cx + 14, y, WOOD[3]);
    occRect(cx - 14, base - 37, 30, 37);
  }

  /* ---------------------------------------------------------------- the tiny 3×5 face for the HUD and the board */
  const GLYPH = {
    '0': '111,101,101,101,111', '1': '010,110,010,010,111', '2': '111,001,111,100,111', '3': '111,001,111,001,111',
    '4': '101,101,111,001,001', '5': '111,100,111,001,111', '6': '111,100,111,101,111', '7': '111,001,010,010,010',
    '8': '111,101,111,101,111', '9': '111,101,111,001,111', ',': '000,000,000,010,100', '.': '000,000,000,000,010',
    'A': '010,101,111,101,101', 'C': '011,100,100,100,011', 'D': '110,101,101,101,110', 'E': '111,100,111,100,111',
    'I': '111,010,010,010,111', 'K': '101,101,110,101,101', 'L': '100,100,100,100,111', 'M': '101,111,111,101,101',
    'N': '101,111,111,111,101', 'O': '111,101,101,101,111', 'P': '111,101,111,100,100', 'R': '111,101,111,110,101',
    'S': '011,100,010,001,110', 'T': '111,010,010,010,010', 'U': '101,101,101,101,111', 'X': '101,101,010,101,101',
    ' ': '000,000,000,000,000',
  };
  function glyph(ch, x, y, c, s) {
    const g = GLYPH[ch] || GLYPH[' '];
    const rows = g.split(',');
    for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (rows[r][k] === '1') rect(x + k * s, y + r * s, s, s, c);
  }
  function text(str, x, y, c, s) {
    for (let i = 0; i < str.length; i++) glyph(str[i], x + i * 4 * s, y, c, s);
  }

  /* ---------------------------------------------------------------- light */
  const LIGHTS = [
    { x: 172, y: 76, r: 170, i: 1.55, c: [1.0, 0.60, 0.30] },     // pendant over the machine
    { x: 292, y: 70, r: 165, i: 1.5, c: [1.0, 0.58, 0.28] },      // pendant over the cakes
    { x: 378, y: 108, r: 210, i: 0.55, c: [0.44, 0.60, 1.0] },    // the moon through the window
    { x: 449, y: 174, r: 54, i: 0.70, c: [1.0, 0.72, 0.36] },     // the candle
    { x: 240, y: 206, r: 240, i: 0.62, c: [1.0, 0.70, 0.42] },    // the counter's bounce
    { x: 340, y: 214, r: 150, i: 0.34, c: [1.0, 0.66, 0.40] },    // its warm side
    { x: 96, y: 150, r: 130, i: 0.42, c: [1.0, 0.62, 0.34] },     // the barista's side of the bar
    { x: 150, y: 246, r: 170, i: 0.22, c: [1.0, 0.60, 0.34] },    // the floor's warm wash
  ];
  const AMB = [0.195, 0.180, 0.215];

  function occluded(x, y, lx, ly) {
    // march from the px toward the light; an object between it and the lamp shades it
    let s = 1;
    for (let k = 1; k <= 9; k++) {
      const t = k / 10;
      const sx = Math.round(x + (lx - x) * t), sy = Math.round(y + (ly - y) * t);
      if (Math.abs(sx - x) + Math.abs(sy - y) < 4) continue;
      for (let o = 0; o < OCC.length; o++) {
        const r = OCC[o];
        // an object never shades itself
        const self = x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3];
        if (self) continue;
        if (sx >= r[0] && sx < r[0] + r[2] && sy >= r[1] && sy < r[1] + r[3]) { s = 0.42; k = 99; break; }
      }
    }
    return s;
  }

  const LM = new Float32Array(W * H * 3);
  function bakeLight() {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const outside = x >= WINX && x < WINX + WINW && y >= WINY && y < WINY + WINH;
        let r = AMB[0], g = AMB[1], b = AMB[2];
        if (outside) {
          // the street is lit by its own lamps, not by the room
          const dl = Math.hypot(x - 410, y - 66);
          const fl = Math.max(0, 1 - dl / 150) * 1.15;
          r += fl * 1.0; g += fl * 0.62; b += fl * 0.30;
          const dn = Math.hypot(x - 440, y - 104);
          const fn = Math.max(0, 1 - dn / 60) * 0.5;
          r += fn * 1.0; g += fn * 0.22; b += fn * 0.45;
          // a cold sky fill
          r += 0.05; g += 0.08; b += 0.17;
          const i = idx(x, y); LM[i] = r; LM[i + 1] = g; LM[i + 2] = b;
          continue;
        }
        for (let l = 0; l < LIGHTS.length; l++) {
          const L = LIGHTS[l];
          const dx = x - L.x, dy = y - L.y;
          const d = Math.sqrt(dx * dx + dy * dy * 1.35);
          if (d > L.r * 2.1) continue;
          let f = L.i / (1 + (d / L.r) * (d / L.r) * 3.4);
          if (f < 0.004) continue;
          if (L.c[2] > 0.6 && L.c[0] < 0.7) { /* the window light does not reach the back of the room */ }
          f *= occluded(x, y, L.x, L.y);
          r += L.c[0] * f; g += L.c[1] * f; b += L.c[2] * f;
        }
        const i = idx(x, y);
        LM[i] = r; LM[i + 1] = g; LM[i + 2] = b;
      }
    }
  }

  /* ---------------------------------------------------------------- build the still */
  paintSky();
  paintFar();
  paintMid();
  paintStreet();
  paintRoom();
  bakeLight();

  /* ---------------------------------------------------------------- per-frame pieces */
  const RAIN = [];
  for (let i = 0; i < 90; i++) RAIN.push({ x: WINX + 2 + hash(i * 7 + 1) * (WINW - 4), sp: 70 + hash(i * 7 + 2) * 110, len: 4 + (hash(i * 7 + 3) * 7) | 0, off: hash(i * 7 + 4) * 170, sl: 0.5 + hash(i * 7 + 5) });
  const DRIPS = [];
  for (let i = 0; i < 8; i++) DRIPS.push({ x: WINX + 4 + hash(i * 11 + 1) * (WINW - 8), off: hash(i * 11 + 2) * 130, sp: 6 + hash(i * 11 + 3) * 8, len: 5 + (hash(i * 11 + 4) * 10) | 0 });
  const STEAM = [];
  for (let i = 0; i < 16; i++) STEAM.push({ off: hash(i * 13 + 1) * 52, sw: hash(i * 13 + 2) * 6.28, sz: 2 + (hash(i * 13 + 3) * 2) | 0 });

  const ID = IMG.data;
  function ipx(x, y, c, a) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    ID[i] = ID[i] + (c[0] - ID[i]) * a;
    ID[i + 1] = ID[i + 1] + (c[1] - ID[i + 1]) * a;
    ID[i + 2] = ID[i + 2] + (c[2] - ID[i + 2]) * a;
  }
  function irect(x, y, w, h, c, a) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) ipx(x + i, y + j, c, a); }
  function iline(x0, y0, x1, y1, c, a, th) {
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy, n = 0;
    for (;;) {
      if (th && th > 1) irect(x0 - 1, y0 - 1, th, th, c, a); else ipx(x0, y0, c, a);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
      if (++n > 2000) break;
    }
  }
  function addPx(x, y, c, a) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    const d = IMG.data;
    d[i] = d[i] + (c[0] - d[i]) * a;
    d[i + 1] = d[i + 1] + (c[1] - d[i + 1]) * a;
    d[i + 2] = d[i + 2] + (c[2] - d[i + 2]) * a;
  }

  function frame(t) {
    const d = IMG.data;
    // albedo × light, quantised to 16 steps a channel: a small palette, dither-free
    for (let p = 0, i = 0; p < W * H; p++, i += 3) {
      const j = p * 4;
      const lr = LM[i], lg = LM[i + 1], lb = LM[i + 2];
      let r = A[i] * lr, g = A[i + 1] * lg, b = A[i + 2] * lb;
      // a soft shoulder so the pools keep their steps
      r = r > 210 ? 210 + (r - 210) * 0.5 : r;
      g = g > 210 ? 210 + (g - 210) * 0.5 : g;
      b = b > 210 ? 210 + (b - 210) * 0.5 : b;
      d[j] = ((r * 0.0625) | 0) * 16;
      d[j + 1] = ((g * 0.0625) | 0) * 16;
      d[j + 2] = ((b * 0.0625) | 0) * 16;
      d[j + 3] = 255;
    }
    // rain outside, only inside the glass
    for (let i = 0; i < RAIN.length; i++) {
      const r = RAIN[i];
      const y = WINY + ((t * r.sp + r.off) % WINH);
      const x = r.x + (y - WINY) * 0.05 * r.sl;
      for (let k = 0; k < r.len; k++) addPx(x + k * 0.05, y + k, [148, 184, 226], 0.34);
    }
    // drops running down the pane
    for (let i = 0; i < DRIPS.length; i++) {
      const r = DRIPS[i];
      const y = WINY + 4 + ((t * r.sp + r.off) % (WINH - 12));
      const x = r.x + Math.sin(y * 0.13 + i) * 1.6;
      for (let k = 0; k < r.len; k++) addPx(x, y + k, [176, 200, 230], 0.22);
      addPx(x, y + r.len - 1, [255, 236, 200], 0.5);
      addPx(x, y + r.len, [190, 210, 235], 0.3);
    }
    // steam off the machine
    for (let i = 0; i < STEAM.length; i++) {
      const s = STEAM[i];
      const u = ((t * 11 + s.off) % 50) / 50;
      const y = 166 - u * 50;
      const x = 172 + Math.sin(u * 5 + s.sw + t * 1.1) * (2 + u * 6);
      const a = (1 - u) * 0.34;
      const sz = s.sz + ((u * 2) | 0);
      for (let k = 0; k < sz; k++) addPx(x, y + k, [232, 222, 206], a);
      addPx(x + 1, y, [255, 246, 232], a * 0.7);
    }
    // the swing of the pendants: a bright lip and a bulb, drawn over the baked shade
    for (const p of [{ x: 172, y: 20, len: 56, ph: 0 }, { x: 292, y: 20, len: 50, ph: 2.1 }]) {
      const a = Math.round(Math.sin(t * 0.9 + p.ph) * 2) / p.len;
      const ca = Math.cos(a), sa = Math.sin(a);
      const P = (dx, dy) => [Math.round(p.x + dx * ca - dy * sa), Math.round(p.y + dx * sa + dy * ca)];
      const l0 = P(-9, p.len - 3), l1 = P(9, p.len - 3);
      iline(l0[0], l0[1], l1[0], l1[1], [255, 226, 176], 0.5, 1);
      const b = P(0, p.len + 1);
      irect(b[0] - 2, b[1], 4, 3, [255, 246, 220], 1);
      for (let k = 0; k < 3; k++) addPx(b[0] - 1 + k, b[1] - 1, [255, 230, 170], 0.5);
    }
    // the cat's tail
    for (let s = 0; s < 5; s++) {
      const u = s / 4;
      const ang = -2.4 + Math.sin(t * 0.8 + 1) * 0.45 + u * 1.9;
      const x0 = 406 - u * 2 - Math.cos(ang) * (2 + u * 5);
      const y0 = CTOP - 6 - Math.sin(ang) * (2 + u * 6);
      irect(Math.round(x0), Math.round(y0), 2, 2, WOOD[2], 1);
    }
    // the candle's flame
    const fl = 0.8 + 0.2 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
    const fh = 3 + Math.round(fl * 2);
    for (let k = 0; k < fh; k++) addPx(448, 175 - k, k > fh - 2 ? [255, 240, 190] : [255, 190, 90], 0.95);
    for (let k = 0; k < 3; k++) addPx(447 + (k & 1), 176 - k, [255, 160, 60], 0.5);
    // the HUD
    hud(t);
    ctx.putImageData(IMG, 0, 0);
  }

  function hud(t) {
    // top left: the purse
    box(6, 6, 66, 15);
    idisc(15, 13, 4, WARM[4], 1);
    idisc(15, 13, 2, WARM[2], 1);
    itext('1,240', 22, 10, CREAM[5], 1);
    // top right: the shop is open
    box(400, 6, 74, 15);
    irect(406, 12, 3, 3, [126, 224, 138], 1);
    itext('OPEN', 413, 10, CREAM[5], 1);
    // bottom right: the order slip
    box(346, 243, 128, 21);
    itext('ORDER 1', 352, 246, CREAM[4], 1);
    itext('LATTE X1', 352, 255, WARM[5], 1);
  }
  function idisc(cx, cy, r, c, a) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.4) ipx(cx + x, cy + y, c, a);
  }
  function itext(str, x, y, c, s) {
    for (let n = 0; n < str.length; n++) {
      const g = (GLYPH[str[n]] || GLYPH[' ']).split(',');
      for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (g[r][k] === '1') irect(x + n * 4 * s + k * s, y + r * s, s, s, c, 1);
    }
  }
  function box(x, y, w, h) {
    const d = IMG.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const X = x + i, Y = y + j, p = (Y * W + X) * 4;
      const edge = i === 0 || j === 0 || i === w - 1 || j === h - 1;
      if (edge) { d[p] = 0x5a; d[p + 1] = 0x3d; d[p + 2] = 0x24; d[p + 3] = 255; }
      else if (j === 1) { d[p] = 0x0c; d[p + 1] = 0x08; d[p + 2] = 0x06; d[p + 3] = 255; }
      else { d[p] = (d[p] * 0.25 + 0x17 * 0.75) | 0; d[p + 1] = (d[p + 1] * 0.25 + 0x10 * 0.75) | 0; d[p + 2] = (d[p + 2] * 0.25 + 0x0d * 0.75) | 0; d[p + 3] = 255; }
    }
  }

  /* ---------------------------------------------------------------- present */
  function resize() {
    const s = Math.max(1, Math.min(Math.floor(innerWidth / W), Math.floor(innerHeight / H)));
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = W * s + 'px';
    canvas.style.height = H * s + 'px';
    canvas.style.imageRendering = 'pixelated';
    ctx.imageSmoothingEnabled = false;
  }
  addEventListener('resize', resize);
  resize();

  let last = 0;
  function loop(ms) {
    requestAnimationFrame(loop);
    if (ms - last < 33) return;            // 30 fps: plenty for this, light on the phone too
    last = ms;
    frame(ms / 1000);
  }
  frame(0);
  requestAnimationFrame(loop);
  // a handle for the checks
  window.__cafe = { W, H, lights: LIGHTS, casters: OCC.length, ready: true };
})();
