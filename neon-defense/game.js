/* ═══════════════════════════════════════════════════════════════
   NEON BUNKER DEFENSE — 16bit wave defense
   터렛 배치 · 증강 카드 · 궤도 이온 포격
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ───────── 유틸 ───────── */
  var $ = function (id) { return document.getElementById(id); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var randi = function (a, b) { return Math.floor(rand(a, b + 1)); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var TAU = Math.PI * 2;
  var FONT = "'Galmuri11', -apple-system, system-ui, sans-serif";

  /* ───────── 데이터 ───────── */
  var TURRETS = {
    gatling: {
      key: 'gatling', name: '개틀링 터렛', cost: 60, dmg: 5, rate: 7, range: 134,
      color: '#ffc247', spr: 'turret_gatling', sfx: 'gatling', desc: '빠른 연사 · 단일 표적'
    },
    laser: {
      key: 'laser', name: '플라즈마 레이저', cost: 100, dmg: 26, rate: 0.95, range: 186,
      color: '#43e8ff', spr: 'turret_laser', sfx: 'laser', desc: '즉발 광선 · 높은 피해'
    },
    emp: {
      key: 'emp', name: 'EMP 쇼크 코일', cost: 120, dmg: 10, rate: 0.8, range: 146,
      color: '#c07bff', spr: 'turret_emp', sfx: 'emp', desc: '광역 전격 · 이동 둔화'
    },
    missile: {
      key: 'missile', name: '미사일 런처', cost: 140, dmg: 44, rate: 0.5, range: 210,
      color: '#ff6a4d', spr: 'turret_missile', sfx: 'missile', desc: '유도 폭발 · 광역 피해'
    }
  };
  var TORDER = ['gatling', 'laser', 'emp', 'missile'];

  var ENEMY = {
    drone: { hp: 80, speed: 42, reward: 8, dmg: 4, spr: 'enemy_drone', rad: 15, sprK: 1.0, name: '정찰 드론' },
    runner: { hp: 90, speed: 64, reward: 10, dmg: 6, spr: 'enemy_runner', rad: 15, sprK: 0.95, name: '자폭 러너' },
    mech: { hp: 380, speed: 26, reward: 26, dmg: 11, spr: 'enemy_mech', rad: 21, sprK: 1.0, name: '중장갑 메카' },
    boss: { hp: 1800, speed: 16, reward: 200, dmg: 30, spr: 'enemy_boss', rad: 32, sprK: 1.25, name: '보스 워커' }
  };

  /* 슬롯 좌표: 배경 이미지 기준 비율 (u, v) */
  var SLOTS = [
    [0.262, 0.168], [0.286, 0.352], [0.300, 0.520], [0.243, 0.606],
    [0.778, 0.152], [0.756, 0.334], [0.742, 0.514], [0.757, 0.606]
  ];
  /* 적 이동 경로: 상단 차도 → 벙커 게이트 */
  var PATH = [
    [0.618, -0.03], [0.602, 0.035], [0.586, 0.135], [0.566, 0.255],
    [0.546, 0.375], [0.526, 0.495], [0.512, 0.575], [0.500, 0.640]
  ];

  /* ───────── 증강 카드 ───────── */
  var CARDS = [
    { id: 'rate', n: '과열 장전', d: '모든 터렛의 공격 속도 +25%', r: 'rare', g: '⟳', max: 4, a: function (m) { m.rate *= 1.25; } },
    { id: 'dmg', n: '고밀도 탄두', d: '모든 터렛의 피해 +22%', r: 'rare', g: '◆', max: 4, a: function (m) { m.dmg *= 1.22; } },
    { id: 'chain', n: '연쇄 번개', d: '명중 시 25% 확률로 주변 적에게 60% 피해', r: 'epic', g: '⌁', max: 3, a: function (m) { m.chain += 0.25; m.chainDmg += 0.6; } },
    { id: 'pierce', n: '관통 탄환', d: '탄환이 적 1체를 추가로 관통', r: 'epic', g: '➤', max: 2, a: function (m) { m.pierce += 1; } },
    { id: 'crit', n: '정밀 조준', d: '치명타 확률 +18%, 치명타 피해 ×2.2', r: 'rare', g: '✶', max: 3, a: function (m) { m.crit += 0.18; m.critMul = Math.max(m.critMul, 2.2); } },
    { id: 'freeze', n: '빙결 탄두', d: '명중 시 25% 확률로 적을 1.4초 둔화', r: 'rare', g: '❄', max: 3, a: function (m) { m.freeze += 0.25; } },
    { id: 'repair', n: '벙커 수리', d: '실드 30 즉시 회복, 최대 실드 +10', r: 'common', g: '⊕', max: 5, a: function (m) { m.shieldMax += 10; m.repairNow += 30; } },
    { id: 'range', n: '사거리 확장', d: '모든 터렛의 사거리 +16%', r: 'common', g: '⌖', max: 4, a: function (m) { m.range *= 1.16; } },
    { id: 'boom', n: '미사일 개량', d: '폭발 범위 +30%, 미사일 피해 +30%', r: 'rare', g: '◈', max: 3, a: function (m) { m.splash *= 1.3; m.missileDmg *= 1.3; } },
    { id: 'emp', n: 'EMP 과부하', d: 'EMP 피해 +70%, 둔화 강화', r: 'rare', g: '≋', max: 3, a: function (m) { m.empDmg *= 1.7; m.empSlow = Math.min(m.empSlow + 0.08, 0.72); } },
    { id: 'loot', n: '전리품 회수', d: '적 처치 크레딧 +40%', r: 'common', g: '▤', max: 3, a: function (m) { m.loot *= 1.4; } },
    { id: 'ion', n: '이온 충전기', d: '이온 포격 쿨타임 -30%, 피해 +40%', r: 'epic', g: '⊙', max: 2, a: function (m) { m.ionCd *= 0.7; m.ionDmg *= 1.4; } },
    { id: 'armor', n: '복합 장갑', d: '벙커가 받는 피해 -18%', r: 'rare', g: '▣', max: 3, a: function (m) { m.armor *= 0.82; } },
    { id: 'refit', n: '야전 정비', d: '무작위 터렛 2기를 즉시 1레벨 강화', r: 'epic', g: '⇈', max: 3, a: function () { refitTurrets(2); } },
    { id: 'overclock', n: '오버클럭', d: '공속 +40%, 피해 +18%, 최대 실드 -15', r: 'legend', g: '⚡', max: 1, a: function (m) { m.rate *= 1.4; m.dmg *= 1.18; m.shieldMax = Math.max(40, m.shieldMax - 15); m.repairNow -= 15; } }
  ];
  var RARITY_LABEL = { common: 'COMMON', rare: 'RARE', epic: 'EPIC', legend: 'LEGEND' };
  var RARITY_W = { common: 46, rare: 34, epic: 16, legend: 4 };

  /* ───────── DOM ───────── */
  var cv = $('stage'), ctx = cv.getContext('2d');
  var wrap = $('stageWrap');
  var elShieldFill = $('shieldFill'), elShieldText = $('shieldText'), elShieldBar = elShieldFill.parentNode;
  var elWave = $('waveNum'), elCredits = $('creditNum'), elCredWrap = elCredits.parentNode;
  var elWaveProg = $('waveProgress');
  var btnWave = $('btnWave'), btnSpeed = $('btnSpeed'), btnIon = $('btnIon'), btnMute = $('btnMute');
  var elWaveBtnLabel = $('waveBtnLabel'), elWaveBtnTimer = $('waveBtnTimer');
  var elIonRing = $('ionRing'), elIonLabel = $('ionLabel');
  var hintEl = $('hint'), toastEl = $('toast'), guideEl = $('guide');
  var radioEl = $('radio'), radioText = $('radioText');
  var sheet = $('sheet'), sheetBg = $('sheetBg'), sheetBody = $('sheetBody');
  var sheetTitle = $('sheetTitle'), sheetSub = $('sheetSub');
  var cardModal = $('cardModal'), cardsEl = $('cards'), cardWave = $('cardWave'), cardKnown = $('cardKnown');
  var overModal = $('overModal'), overWave = $('overWave'), overKills = $('overKills'), overBest = $('overBest');
  var introEl = $('intro'), titleBlock = $('titleBlock'), vnEl = $('vn');
  var vnImg = $('vnImg'), vnName = $('vnName'), vnText = $('vnText'), vnCut = $('vnCut'), vnPortrait = $('vnPortrait');
  var btnNext = $('btnNext');

  /* ───────── 캔버스/좌표 ───────── */
  var W = 390, H = 640, dpr = 1, k = 1;
  var bgX = 0, bgY = 0, bgW = 390, bgH = 690;
  var BGR = 1385 / 780;
  var pathPts = [], pathCum = [], pathLen = 0;
  var slotXY = [];

  var assets = {};
  var ASSET_LIST = {
    bg: 'assets/defense_bg.jpg',
    turret_gatling: 'assets/turret_gatling.png',
    turret_laser: 'assets/turret_laser.png',
    turret_emp: 'assets/turret_emp.png',
    turret_missile: 'assets/turret_missile.png',
    enemy_drone: 'assets/enemy_drone.png',
    enemy_runner: 'assets/enemy_runner.png',
    enemy_mech: 'assets/enemy_mech.png',
    enemy_boss: 'assets/enemy_boss.png'
  };

  function resize() {
    var r = wrap.getBoundingClientRect();
    W = Math.max(240, r.width); H = Math.max(240, r.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    k = W / 390;

    bgH = Math.max(H, W * BGR);
    bgW = bgH / BGR;
    bgX = (W - bgW) / 2;
    bgY = H - bgH;

    buildPath();
    slotXY = SLOTS.map(function (s) { return { x: bgX + s[0] * bgW, y: bgY + s[1] * bgH }; });

    /* 네온 비와 안개 */
    if (G) {
      G.rain = [];
      var rc = Math.round(42 * (W / 390));
      for (var i = 0; i < rc; i++) {
        G.rain.push({
          x: rand(0, W), y: rand(0, H), l: rand(7, 17) * k,
          s: rand(150, 280) * k, a: rand(0.045, 0.15), w: rand(0.6, 1.4) * k
        });
      }
      G.fog = [];
      for (var f = 0; f < 3; f++) {
        G.fog.push({
          x: rand(0, W), y: rand(H * 0.18, H * 0.9),
          r: rand(80, 150) * k, vx: rand(3, 8) * k * (f % 2 ? 1 : -1), a: rand(0.03, 0.065)
        });
      }
      positionGuide();
    }
  }

  function updateWeather(dt) {
    if (!G) return;
    for (var i = 0; i < G.rain.length; i++) {
      var r = G.rain[i];
      r.y += r.s * dt;
      r.x -= r.s * 0.22 * dt;
      if (r.y > H + 10 || r.x < -10) { r.y = rand(-40, -6); r.x = rand(0, W + 20); }
    }
    for (var f = 0; f < G.fog.length; f++) {
      var g = G.fog[f];
      g.x += g.vx * dt;
      if (g.x < -g.r) g.x = W + g.r;
      if (g.x > W + g.r) g.x = -g.r;
    }
  }

  function drawFog() {
    if (!G) return;
    for (var f = 0; f < G.fog.length; f++) {
      var g = G.fog[f];
      var rg = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r);
      rg.addColorStop(0, 'rgba(120, 170, 220,' + g.a + ')');
      rg.addColorStop(1, 'rgba(120, 170, 220, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, TAU); ctx.fill();
    }
  }

  function drawRain() {
    if (!G) return;
    ctx.lineWidth = 1;
    for (var i = 0; i < G.rain.length; i++) {
      var r = G.rain[i];
      ctx.strokeStyle = 'rgba(140, 220, 255,' + r.a + ')';
      ctx.lineWidth = r.w;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x + r.l * 0.22, r.y - r.l);
      ctx.stroke();
    }
  }

  function buildPath() {
    pathPts = PATH.map(function (p) { return { x: bgX + p[0] * bgW, y: bgY + p[1] * bgH }; });
    pathCum = [0]; pathLen = 0;
    for (var i = 1; i < pathPts.length; i++) {
      var dx = pathPts[i].x - pathPts[i - 1].x, dy = pathPts[i].y - pathPts[i - 1].y;
      pathLen += Math.sqrt(dx * dx + dy * dy);
      pathCum.push(pathLen);
    }
  }

  function pointAt(d, out) {
    if (d <= 0) { out.x = pathPts[0].x; out.y = pathPts[0].y; out.dx = 0; out.dy = 1; return out; }
    if (d >= pathLen) { var last = pathPts.length - 1; out.x = pathPts[last].x; out.y = pathPts[last].y; out.dx = 0; out.dy = 1; return out; }
    var i = 1;
    while (i < pathCum.length && pathCum[i] < d) i++;
    var a = pathPts[i - 1], b = pathPts[i];
    var seg = pathCum[i] - pathCum[i - 1] || 1;
    var t = (d - pathCum[i - 1]) / seg;
    out.x = a.x + (b.x - a.x) * t;
    out.y = a.y + (b.y - a.y) * t;
    var len = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y)) || 1;
    out.dx = (b.x - a.x) / len; out.dy = (b.y - a.y) / len;
    return out;
  }
  var tmpP = { x: 0, y: 0, dx: 0, dy: 0 };
  var tmpE = { x: 0, y: 0, dx: 0, dy: 0 };
  var tmpF = { x: 0, y: 0, dx: 0, dy: 0 };

  /* ───────── 게임 상태 ───────── */
  var G = null;
  function freshState() {
    return {
      phase: 'prep', wave: 0, shield: 100, shieldMax: 100, credits: 220,
      kills: 0, speed: 1, muted: false, t: 0,
      slots: SLOTS.map(function (_, i) { return { i: i, lvl: 0, key: null, cd: 0, ang: -Math.PI / 2, recoil: 0, invested: 0, flash: 0 }; }),
      enemies: [], bullets: [], fx: [], texts: [], arcs: [],
      mods: {
        dmg: 1, rate: 1, range: 1, crit: 0.04, critMul: 1.8, pierce: 0,
        chain: 0, chainDmg: 0.6, freeze: 0, slowT: 0, splash: 1, missileDmg: 1,
        empDmg: 1, empSlow: 0.45, loot: 1, ionCd: 1, ionDmg: 1, armor: 1,
        shieldMax: 0, repairNow: 0
      },
      cardCount: {},
      queue: [], spawnT: 0, waveTotal: 0, waveDone: 0,
      prepT: 0, prepDur: 12,
      ionCd: 0, ionMax: 24, ionArmed: false, ionPoint: null, ionCharge: 0,
      runId: Math.random(),
      shake: 0, flash: 0, gateFlash: 0, gateHue: 0,
      selected: -1, preview: null, boss: null, bossBar: 0,
      hintSlot: 0, best: 1, overT: 0,
      hitstop: 0, lastStop: 0, tutorial: true, rain: [], fog: [], guideShown: false
    };
  }

  function loadBest() {
    try { return parseInt(localStorage.getItem('nd_best') || '1', 10) || 1; } catch (e) { return 1; }
  }
  function saveBest(v) {
    try { localStorage.setItem('nd_best', String(v)); } catch (e) { }
  }

  /* ───────── 오디오/보이스 ───────── */
  var A = window.ND_AUDIO;
  var voicePool = {};
  function preloadVoices() {
    for (var i = 1; i <= 8; i++) {
      var a = new Audio('voice_0' + i + '.mp3');
      a.preload = 'auto'; a.volume = 0.95;
      voicePool[i] = a;
    }
  }
  function say(i) {
    if (!G || G.muted) return;
    var a = voicePool[i];
    if (!a) return;
    if (A && A.duckMusic) A.duckMusic(2.6);
    try { a.currentTime = 0; var p = a.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { }
  }
  function stopVoices() {
    for (var i in voicePool) { try { voicePool[i].pause(); voicePool[i].currentTime = 0; } catch (e) { } }
  }

  /* ───────── UI 헬퍼 ───────── */
  var toastT = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    toastT = 2.0;
  }
  function setHint(msg) {
    if (!msg) { hintEl.classList.add('gone'); return; }
    hintEl.textContent = msg;
    hintEl.classList.remove('gone');
  }

  function updateHud(force) {
    if (!G) return;
    var pct = clamp(G.shield / G.shieldMax, 0, 1);
    elShieldFill.style.width = (pct * 100).toFixed(1) + '%';
    elShieldText.textContent = Math.max(0, Math.ceil(G.shield)) + ' / ' + G.shieldMax;
    elShieldBar.classList.toggle('low', pct <= 0.55 && pct > 0.28);
    elShieldBar.classList.toggle('crit', pct <= 0.28);
    elWave.textContent = String(Math.max(1, G.wave)).padStart(2, '0');
    if (force !== false) elCredits.textContent = Math.floor(G.credits);
    elWaveProg.style.width = (G.waveTotal ? clamp((G.waveTotal - G.queue.length - G.enemies.length) / G.waveTotal, 0, 1) * 100 : 0) + '%';

    /* 이온 버튼 */
    var ready = G.ionCd <= 0;
    btnIon.classList.toggle('ready', ready && !G.ionArmed);
    btnIon.classList.toggle('armed', G.ionArmed);
    btnIon.classList.toggle('cooling', !ready && !G.ionArmed);
    var frac = ready ? 1 : 1 - (G.ionCd / (G.ionMax * G.mods.ionCd));
    elIonRing.style.strokeDashoffset = (276 * (1 - frac)).toFixed(1);
    elIonLabel.textContent = G.ionArmed ? '좌표 탭' : ready ? '이온' : Math.ceil(G.ionCd) + 's';

    /* 웨이브 버튼 */
    if (G.phase === 'prep') {
      btnWave.classList.remove('disabled');
      elWaveBtnLabel.textContent = '웨이브 시작';
      elWaveBtnTimer.textContent = G.prepT > 0 ? String(Math.ceil(G.prepT)).padStart(2, '0') : 'GO';
      btnWave.classList.toggle('hot', G.prepT > 0 && G.prepT <= 4);
    } else if (G.phase === 'wave') {
      btnWave.classList.add('disabled');
      elWaveBtnLabel.textContent = '교전 중';
      elWaveBtnTimer.textContent = G.enemies.length + '';
      btnWave.classList.remove('hot');
    } else {
      btnWave.classList.add('disabled');
      elWaveBtnLabel.textContent = '—';
      elWaveBtnTimer.textContent = '';
      btnWave.classList.remove('hot');
    }
  }

  function bumpCredits() {
    elCredWrap.classList.remove('bump');
    void elCredWrap.offsetWidth;
    elCredWrap.classList.add('bump');
  }

  /* 첫 배치 가이드 */
  function positionGuide() {
    if (!G || !guideEl || !slotXY[0]) return;
    var xy = slotXY[0];
    guideEl.style.left = Math.round(xy.x) + 'px';
    guideEl.style.top = Math.round(xy.y - 24 * k) + 'px';
  }
  function refreshGuide() {
    if (!G || !guideEl) return;
    var show = G.tutorial && G.phase === 'prep' && !G.slots.some(function (s) { return s.key; });
    if (show) {
      if (guideEl.hidden) { guideEl.hidden = false; positionGuide(); }
      hintEl.classList.add('gone');
    } else if (!guideEl.hidden) {
      guideEl.hidden = true;
    }
  }

  /* ───────── 이펙트 ───────── */
  function addFx(o) { if (G.fx.length < 520) G.fx.push(o); }
  function spark(x, y, n, color, spd, opt) {
    opt = opt || {};
    for (var i = 0; i < n; i++) {
      var a = opt.dir !== undefined ? opt.dir + rand(-0.9, 0.9) : rand(0, TAU);
      var s = rand(spd * 0.35, spd);
      addFx({
        type: 'p', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: rand(0.22, 0.55) * (opt.life || 1), max: 0.55,
        c: color, s: rand(1.4, 3.4) * k, g: opt.g === undefined ? 260 : opt.g, fade: true
      });
    }
  }
  function shockRing(x, y, r0, r1, color, life, w) {
    addFx({ type: 'ring', x: x, y: y, r: r0, r1: r1, c: color, life: life, max: life, w: w || 2 });
  }
  function beamFx(x1, y1, x2, y2, color, w, life) {
    addFx({ type: 'beam', x1: x1, y1: y1, x2: x2, y2: y2, c: color, w: w, life: life, max: life });
  }
  function textFx(x, y, txt, color, size, vy) {
    G.texts.push({ x: x, y: y, t: txt, c: color, s: size || 10, life: 0.75, vy: vy || -34 });
  }
  function shake(v) { G.shake = Math.min(14, G.shake + v); }
  function flash(v) { G.flash = Math.min(1, G.flash + v); }
  /* 히트스톱: 짧은 시간 게임 시간을 멈춘다 */
  function hitstop(ms) {
    if (!G) return;
    G.hitstop = Math.max(G.hitstop, ms / 1000);
  }

  function explode(x, y, radius, color, isBig) {
    shockRing(x, y, radius * 0.15, radius * 1.15, color, 0.4, isBig ? 4 : 2);
    shockRing(x, y, radius * 0.05, radius * 0.62, '#ffffff', 0.22, 1.5);
    spark(x, y, isBig ? 26 : 13, color, isBig ? 340 : 230);
    spark(x, y, isBig ? 12 : 6, '#fff2c4', isBig ? 260 : 180);
    addFx({ type: 'flash', x: x, y: y, r: radius * (isBig ? 1.1 : 0.8), c: color, life: 0.22, max: 0.22 });
    shake(isBig ? 8 : 2.4);
    if (isBig) flash(0.22);
  }

  function enemyDist2(e, x, y) {
    var p = enemyPos(e, tmpF);
    var dx = p.x - x, dy = p.y - y;
    return dx * dx + dy * dy;
  }

  /* ───────── 적 ───────── */
  function spawnEnemy(type, hpMul, extra) {
    var d = ENEMY[type];
    var hp = d.hp * hpMul * (extra && extra.hp ? extra.hp : 1);
    var e = {
      type: type, hp: hp, maxHp: hp, dist: -rand(0, 26) * k,
      lane: rand(-0.055, 0.055), rad: d.rad * k, flash: 0, slowT: 0, slowMul: 1,
      bob: rand(0, TAU), dead: false, boss: type === 'boss'
    };
    e.maxHp = hp;
    G.enemies.push(e);
    if (type === 'boss') {
      G.boss = e;
      G.bossBar = 1;
      bossAlert();
    } else {
      spark(pathStartX(), pathStartY(), 5, '#ff3ea5', 90);
    }
  }
  function pathStartX() { return bgX + PATH[0][0] * bgW; }
  function pathStartY() { return bgY + PATH[0][1] * bgH; }

  function bossAlert() {
    var line = (G.wave >= 10 ? '재차 대형 기동병기 접근. 전 화력 집중하세요.' : '경고. 대형 기동병기 접근. 전 화력 집중하세요.');
    radioText.textContent = line;
    radioEl.hidden = false;
    clearTimeout(bossAlert._t);
    bossAlert._t = setTimeout(function () { radioEl.hidden = true; }, 5200);
    A.play('boss');
    say(4);
    shake(6);
    if (A && A.setBossMode) A.setBossMode(true);
    setHint(null);
  }

  function enemyPos(e, out) {
    pointAt(e.dist, out);
    var nx = -out.dy, ny = out.dx;
    out.x += nx * e.lane * bgW;
    out.y += ny * e.lane * bgW;
    return out;
  }

  /* ───────── 데미지 ───────── */
  function hitEnemy(e, dmg, opt) {
    opt = opt || {};
    if (e.dead) return;
    var crit = false;
    if (!opt.noCrit && Math.random() < G.mods.crit) { crit = true; dmg *= G.mods.critMul; }
    e.hp -= dmg;
    e.flash = 0.1;
    var pp = enemyPos(e, tmpE);
    var px = pp.x, py = pp.y;
    if (opt.silent !== true) {
      textFx(px + rand(-5, 5) * k, py - e.rad * 0.9, String(Math.round(dmg)),
        crit ? '#ffd84d' : opt.color || '#eafcff', crit ? 13 : 10, crit ? -44 : -30);
    }
    if (crit) {
      spark(px, py, 4, '#ffd84d', 130);
      var now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (now - G.lastStop > 260) { G.lastStop = now; hitstop(35); }
    }

    /* 빙결 */
    if (G.mods.freeze > 0 && Math.random() < G.mods.freeze) {
      e.slowT = Math.max(e.slowT, 1.4); e.slowMul = Math.min(e.slowMul, 0.45);
      spark(px, py, 4, '#8fe8ff', 70);
    }
    /* 연쇄 번개 */
    if (G.mods.chain > 0 && !opt.noChain && Math.random() < G.mods.chain) {
      var near = null, best = 1e9, np = { x: 0, y: 0 };
      for (var i = 0; i < G.enemies.length; i++) {
        var o = G.enemies[i];
        if (o === e || o.dead) continue;
        enemyPos(o, np);
        var dd = (np.x - px) * (np.x - px) + (np.y - py) * (np.y - py);
        if (dd < best && dd < (95 * k) * (95 * k)) { best = dd; near = o; }
      }
      if (near) {
        var np2 = enemyPos(near, { x: 0, y: 0, dx: 0, dy: 0 });
        boltArc(px, py - 6, np2.x, np2.y - 6, '#8fe0ff');
        hitEnemy(near, dmg * G.mods.chainDmg, { noChain: true, color: '#8fe0ff' });
      }
    }
    if (e.hp <= 0) killEnemy(e);
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    G.kills++;
    var p = enemyPos(e, tmpE);
    var reward = Math.round(ENEMY[e.type].reward * G.mods.loot);
    G.credits += reward;
    textFx(p.x, p.y - 16 * k, '+' + reward, '#ffc247', 10, -40);
    if (e.boss) {
      explode(p.x, p.y, 120 * k, '#ff3ea5', true);
      shockRing(p.x, p.y, 10, 200 * k, '#43e8ff', 0.7, 3);
      say(5);
      hitstop(60); shake(10);
      G.bossBar = 0; G.boss = null;
      if (A) A.setBossMode(false);
      toast('보스 격추!');
    } else {
      spark(p.x, p.y, 9, '#ff9d5c', 180);
      spark(p.x, p.y, 4, '#ff3ea5', 120);
      addFx({ type: 'flash', x: p.x, y: p.y, r: 16 * k, c: '#ffd9a0', life: 0.14, max: 0.14 });
    }
    A.play('kill');
    if (G.credits >= 0) { /* 크레딧 갱신은 HUD 루프에서 */ }
  }

  function boltArc(x1, y1, x2, y2, color) {
    var pts = [{ x: x1, y: y1 }];
    var n = 5;
    for (var i = 1; i < n; i++) {
      var t = i / n;
      pts.push({ x: x1 + (x2 - x1) * t + rand(-7, 7) * k, y: y1 + (y2 - y1) * t + rand(-7, 7) * k });
    }
    pts.push({ x: x2, y: y2 });
    G.arcs.push({ pts: pts, c: color, life: 0.2, max: 0.2 });
  }

  /* ───────── 터렛 ───────── */
  function turretStat(s, key) {
    var b = TURRETS[s.key], m = G.mods;
    if (key === 'dmg') return b.dmg * (1 + 0.18 * (s.lvl - 1)) * (s.key === 'missile' ? m.missileDmg : 1) * (s.key === 'emp' ? m.empDmg : 1) * m.dmg;
    if (key === 'rate') return b.rate * (1 + 0.06 * (s.lvl - 1)) * m.rate;
    if (key === 'range') return b.range * (1 + 0.02 * (s.lvl - 1)) * m.range * k;
    return 0;
  }
  function upgradeCost(s) { return Math.round(TURRETS[s.key].cost * (0.6 + 0.35 * s.lvl)); }
  function sellValue(s) { return Math.floor(s.invested * 0.6); }

  function findTarget(x, y, range) {
    var best = null, bestD = -1, p = { x: 0, y: 0 };
    for (var i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (e.dead) continue;
      enemyPos(e, p);
      var d = Math.hypot(p.x - x, p.y - y);
      if (d <= range + e.rad * 0.6) {
        if (e.dist > bestD) { bestD = e.dist; best = e; }
      }
    }
    return best;
  }

  function fireTurret(s) {
    var xy = slotXY[s.i];
    var range = turretStat(s, 'range');
    var target = findTarget(xy.x, xy.y, range);
    if (!target) return;
    var tp = enemyPos(target, tmpE);
    var ang = Math.atan2(tp.y - (xy.y - 6 * k), tp.x - xy.x);
    s.ang = ang;

    var muzzleX = xy.x + Math.cos(ang) * 14 * k;
    var muzzleY = xy.y - 6 * k + Math.sin(ang) * 14 * k;

    if (s.key === 'gatling') {
      /* 이동 예측(리드) 후 직선 사격 */
      var spd = 760 * k;
      var tof = Math.hypot(tp.x - muzzleX, tp.y - muzzleY) / spd;
      var espeed = ENEMY[target.type].speed * k * (target.slowT > 0 ? target.slowMul : 1);
      var lead = pointAt(target.dist + espeed * tof, { x: 0, y: 0, dx: 0, dy: 0 });
      var dx2 = lead.x - muzzleX, dy2 = lead.y - muzzleY;
      var dl = Math.hypot(dx2, dy2) || 1;
      G.bullets.push({
        x: muzzleX, y: muzzleY, vx: dx2 / dl * spd, vy: dy2 / dl * spd,
        dmg: turretStat(s, 'dmg'), color: '#ffd069', pierce: G.mods.pierce,
        life: 1.1, trail: [], hit: [], homing: 0
      });
      spark(muzzleX, muzzleY, 3, '#ffd069', 120, { dir: ang, g: 0 });
      A.play('gatling');
      s.recoil = 1;
    } else if (s.key === 'laser') {
      var dmg = turretStat(s, 'dmg');
      beamFx(muzzleX, muzzleY, tp.x, tp.y, '#7df3ff', 3.4 * k, 0.18);
      beamFx(muzzleX, muzzleY, tp.x, tp.y, '#ffffff', 1.3 * k, 0.12);
      spark(tp.x, tp.y, 8, '#7df3ff', 190, { g: 0 });
      addFx({ type: 'flash', x: tp.x, y: tp.y, r: 15 * k, c: '#bff9ff', life: 0.16, max: 0.16 });
      hitEnemy(target, dmg, { color: '#7df3ff' });
      /* 레이저 관통: 뒤쪽 적 */
      if (G.mods.pierce > 0) {
        var extra = 0, p2 = { x: 0, y: 0 };
        for (var i = 0; i < G.enemies.length && extra < G.mods.pierce; i++) {
          var e = G.enemies[i];
          if (e === target || e.dead) continue;
          enemyPos(e, p2);
          var dd = (p2.x - tp.x) * (p2.x - tp.x) + (p2.y - tp.y) * (p2.y - tp.y);
          if (dd < (46 * k) * (46 * k)) { boltArc(tp.x, tp.y, p2.x, p2.y, '#7df3ff'); hitEnemy(e, dmg * 0.5, { noCrit: true, color: '#7df3ff' }); extra++; }
        }
      }
      A.play('laser');
      s.recoil = 0.8;
      shake(0.4);
    } else if (s.key === 'emp') {
      var rad = turretStat(s, 'range');
      var dmgE = turretStat(s, 'dmg');
      shockRing(xy.x, xy.y - 4 * k, 6, rad, '#c07bff', 0.42, 3);
      shockRing(xy.x, xy.y - 4 * k, 4, rad * 0.7, '#f0d4ff', 0.3, 1.5);
      for (var j = 0; j < G.enemies.length; j++) {
        var en = G.enemies[j];
        if (en.dead) continue;
        var ep = enemyPos(en, tmpE);
        if (Math.hypot(ep.x - xy.x, ep.y - xy.y) <= rad + en.rad) {
          boltArc(xy.x, xy.y - 8 * k, ep.x, ep.y - 4, '#c79bff');
          en.slowT = Math.max(en.slowT, 1.4);
          en.slowMul = Math.min(en.slowMul, 1 - G.mods.empSlow);
          hitEnemy(en, dmgE, { color: '#c07bff' });
        }
      }
      A.play('emp');
      s.recoil = 1;
      shake(1.2);
    } else if (s.key === 'missile') {
      G.bullets.push({
        x: muzzleX, y: muzzleY, target: target, tx: tp.x, ty: tp.y,
        spd: 300 * k, dmg: turretStat(s, 'dmg'), color: '#ff8a5c',
        splash: 58 * k * G.mods.splash, homing: 1, trail: [], hit: [], pierce: 0, life: 3
      });
      spark(muzzleX, muzzleY, 5, '#ffb27a', 90, { g: -40 });
      A.play('missile');
      s.recoil = 1;
    }
  }

  function updateTurrets(dt) {
    for (var i = 0; i < G.slots.length; i++) {
      var s = G.slots[i];
      s.recoil = Math.max(0, s.recoil - dt * 6);
      if (!s.key) continue;
      if (s.cd > 0) s.cd -= dt * turretStat(s, 'rate');
      if (s.cd <= 0) {
        fireTurret(s);
        s.cd = 1;  /* 정규화 쿨타임: 1 = 한 발 준비 */
      }
    }
  }

  /* ───────── 투사체 ───────── */
  function updateBullets(dt) {
    for (var i = G.bullets.length - 1; i >= 0; i--) {
      var b = G.bullets[i];
      b.life -= dt;
      if (b.life <= 0) { G.bullets.splice(i, 1); continue; }

      if (b.homing) {
        if (!b.target || b.target.dead) {
          /* 목표 소실 → 현재 위치에서 폭발 */
          missileBoom(b);
          G.bullets.splice(i, 1);
          continue;
        }
        var ep = enemyPos(b.target, tmpE);
        b.tx = ep.x; b.ty = ep.y;
        var a = Math.atan2(b.ty - b.y, b.tx - b.x);
        b.vx = (b.vx || 0) * 0.86 + Math.cos(a) * b.spd * 0.14;
        b.vy = (b.vy || 0) * 0.86 + Math.sin(a) * b.spd * 0.14;
        var bl = Math.hypot(b.vx, b.vy) || 1;
        b.vx = b.vx / bl * b.spd; b.vy = b.vy / bl * b.spd;
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 9) b.trail.shift();
        if (Math.hypot(b.tx - b.x, b.ty - b.y) < 14 * k + b.target.rad * 0.4) {
          missileBoom(b);
          G.bullets.splice(i, 1);
        }
        continue;
      }

      b.x += b.vx * dt; b.y += b.vy * dt;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 5) b.trail.shift();

      /* 충돌 */
      var removed = false;
      for (var j = 0; j < G.enemies.length; j++) {
        var e = G.enemies[j];
        if (e.dead || b.hit.indexOf(e) >= 0) continue;
        var d2 = enemyDist2(e, b.x, b.y);
        if (d2 < (e.rad + 3 * k) * (e.rad + 3 * k)) {
          b.hit.push(e);
          spark(b.x, b.y, 4, b.color, 120, { g: 0 });
          hitEnemy(e, b.dmg, { color: b.color });
          if (b.pierce > 0) { b.pierce--; }
          else { removed = true; }
          break;
        }
      }
      if (removed || b.x < -40 || b.x > W + 40 || b.y < -80 || b.y > H + 40) G.bullets.splice(i, 1);
    }
  }

  function missileBoom(b) {
    explode(b.x, b.y, b.splash, '#ff9d5c', false);
    damageArea(b.x, b.y, b.splash, b.dmg, '#ff9d5c');
    A.play('explode');
    shake(2.2);
  }

  function damageArea(x, y, radius, dmg, color) {
    for (var i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (e.dead) continue;
      var ep = enemyPos(e, tmpE);
      var d = Math.hypot(ep.x - x, ep.y - y);
      if (d <= radius + e.rad) {
        var falloff = clamp(1 - (d / (radius + e.rad)) * 0.45, 0.55, 1);
        hitEnemy(e, dmg * falloff, { color: color });
      }
    }
  }

  /* ───────── 웨이브 ───────── */
  function buildWave(n) {
    var hpMul = Math.pow(1.155, n - 1) * (1 + Math.max(0, n - 10) * 0.035);
    var list = [];
    var drones = 6 + Math.round(n * 1.3);
    var runners = n >= 3 ? Math.round((n - 2) * 0.9) : 0;
    var mechs = n >= 4 ? Math.round((n - 3) * 0.7) : 0;
    var i;
    for (i = 0; i < drones; i++) list.push('drone');
    for (i = 0; i < runners; i++) list.push('runner');
    for (i = 0; i < mechs; i++) list.push('mech');
    /* 섞기 */
    for (i = list.length - 1; i > 0; i--) {
      if (Math.random() < 0.16) continue;
      var j = Math.floor(Math.random() * (i + 1));
      var t = list[i]; list[i] = list[j]; list[j] = t;
    }
    var isBoss = n % 5 === 0;
    var interval = Math.max(0.42, 0.98 - n * 0.032);
    var q = [], at = 0;
    for (i = 0; i < list.length; i++) {
      q.push({ type: list[i], at: at, hp: hpMul });
      at += interval * rand(0.82, 1.18);
    }
    if (isBoss) {
      q.push({ type: 'boss', at: at + 1.4, hp: Math.pow(1.12, n - 1) });
      at += 1.4;
    }
    G.queue = q;
    G.spawnT = 0;
    G.waveTotal = list.length + (isBoss ? 1 : 0);
    G.waveDone = 0;
  }

  function startWave() {
    G.wave++;
    buildWave(G.wave);
    G.phase = 'wave';
    G.prepT = 0;
    G.bossBar = 0;
    G.boss = null;
    setHint(null);
    closeSheet();
    A.play('wave');
    if (G.wave === 1) say(8);
    else if (G.wave % 5 === 1) say(8);
    updateHud();
  }

  function clearWave() {
    G.phase = 'clear';
    var bonus = 30 + G.wave * 6;
    G.credits += bonus;
    toast('웨이브 ' + String(G.wave).padStart(2, '0') + ' 클리어  +' + bonus);
    A.play('clear');
    say(5);
    updateHud();
    setTimeout(showCards, 650);
  }

  /* ───────── 증강 카드 ───────── */
  function cardStacks(id) { return G.cardCount[id] || 0; }

  function drawCards() {
    var avail = CARDS.filter(function (c) { return cardStacks(c.id) < c.max; });
    var out = [], guard = 0;
    while (out.length < 3 && guard++ < 200 && avail.length) {
      var total = 0, i;
      for (i = 0; i < avail.length; i++) total += RARITY_W[avail[i].r];
      var r = Math.random() * total, pickIdx = 0;
      for (i = 0; i < avail.length; i++) {
        r -= RARITY_W[avail[i].r];
        if (r <= 0) { pickIdx = i; break; }
      }
      out.push(avail[pickIdx]);
      avail.splice(pickIdx, 1);
    }
    return out;
  }

  function showCards() {
    if (G.phase === 'over') return;
    G.phase = 'cards';
    closeSheet();
    cardWave.textContent = String(G.wave).padStart(2, '0');
    var picks = drawCards();
    cardsEl.innerHTML = '';
    picks.forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'acard ' + c.r;
      b.innerHTML =
        '<span class="acard-ico">' + c.g + '</span>' +
        '<span class="acard-txt"><span class="acard-rarity">' + RARITY_LABEL[c.r] +
        (cardStacks(c.id) ? ' · ' + (cardStacks(c.id) + 1) + '중첩' : '') + '</span>' +
        '<span class="acard-n">' + c.n + '</span>' +
        '<span class="acard-d">' + c.d + '</span></span>';
      b.addEventListener('click', function () { chooseCard(c); });
      cardsEl.appendChild(b);
    });
    var known = [];
    for (var id in G.cardCount) {
      if (!G.cardCount[id]) continue;
      var def = CARDS.filter(function (x) { return x.id === id; })[0];
      if (def) known.push(def.n + ' ×' + G.cardCount[id]);
    }
    cardKnown.innerHTML = known.length ? '보유 증강: <b>' + known.join(' · ') + '</b>' : '아직 장착한 증강이 없습니다';
    cardModal.hidden = false;
  }

  function chooseCard(c) {
    if (G.phase !== 'cards') return;
    G.cardCount[c.id] = cardStacks(c.id) + 1;
    c.a(G.mods);
    if (G.mods.shieldMax !== 0) {
      G.shieldMax = Math.max(40, 100 + G.mods.shieldMax);
      G.shieldMax = Math.min(999, G.shieldMax);
    }
    if (G.mods.repairNow) {
      G.shield = clamp(G.shield + G.mods.repairNow, 0, G.shieldMax);
      G.mods.repairNow = 0;
    }
    G.shield = clamp(G.shield, 0, G.shieldMax);
    cardModal.hidden = true;
    A.play('card');
    toast('증강 장착 · ' + c.n);
    nextPrep();
  }

  function refitTurrets(n) {
    var owned = G.slots.filter(function (s) { return s.key && s.lvl < 5; });
    for (var i = 0; i < n && owned.length; i++) {
      var idx = Math.floor(Math.random() * owned.length);
      var s = owned.splice(idx, 1)[0];
      s.lvl++;
      s.invested += upgradeCost(s);
      spark(slotXY[s.i].x, slotXY[s.i].y, 12, '#63ffab', 140);
    }
  }

  function nextPrep() {
    G.phase = 'prep';
    G.prepT = 8;
    G.prepDur = 8;
    updateHud();
    if (G.wave === 0) setHint('빈 슬롯을 탭해 터렛을 배치하세요');
    else setHint(null);
  }

  /* ───────── 시트 (배치/강화) ───────── */
  var sheetOpen = false;

  function openSlot(i) {
    var s = G.slots[i];
    G.selected = i;
    G.preview = s.key ? null : { slot: i, range: TURRETS[/*placeholder*/'gatling'].range * k };
    sheetOpen = true;
    sheetBg.classList.add('on');
    sheet.classList.add('on');
    sheet.setAttribute('aria-hidden', 'false');
    if (s.key) renderTurretPanel(s);
    else renderBuildList(s);
    A.play('click');
  }

  function closeSheet() {
    sheetOpen = false;
    sheetBg.classList.remove('on');
    sheet.classList.remove('on');
    sheet.setAttribute('aria-hidden', 'true');
    G.selected = -1;
    G.preview = null;
  }

  function renderBuildList(s) {
    sheetTitle.textContent = '터렛 배치';
    sheetSub.textContent = '슬롯 ' + (s.i + 1) + ' · 크레딧 ' + Math.floor(G.credits);
    sheetBody.innerHTML = '';
    var grid = document.createElement('div');
    grid.className = 'tgrid';
    TORDER.forEach(function (key) {
      var t = TURRETS[key];
      var poor = G.credits < t.cost;
      var b = document.createElement('button');
      b.className = 'tcard' + (poor ? ' poor' : '');
      b.innerHTML =
        '<span class="tc-ico"><img src="' + assetsPath(t.spr) + '" alt=""></span>' +
        '<span class="tc-txt"><span class="tc-n">' + t.name + '</span>' +
        '<span class="tc-d">' + t.desc + '</span>' +
        '<span class="tc-c">' + t.cost + ' C</span></span>' +
        (poor ? '<span class="tc-lock">부족</span>' : '');
      b.addEventListener('click', function () { buildTurret(s, key); });
      b.addEventListener('pointerenter', function () { G.preview = { slot: s.i, range: t.range * k * G.mods.range }; });
      grid.appendChild(b);
    });
    sheetBody.appendChild(grid);
    var note = document.createElement('div');
    note.style.cssText = 'font-size:9px;color:#6f8aa8;margin-top:8px;line-height:1.5';
    note.textContent = '터렛을 다시 탭하면 업그레이드(Lv.1~5) · 철거할 수 있습니다.';
    sheetBody.appendChild(note);
  }

  function assetsPath(name) { return ASSET_LIST[name] || ''; }

  function buildTurret(s, key) {
    var t = TURRETS[key];
    if (G.credits < t.cost) { A.play('deny'); toast('크레딧이 부족합니다'); return; }
    G.credits -= t.cost;
    s.key = key; s.lvl = 1; s.cd = 0.25; s.invested = t.cost; s.flash = 1;
    s.ang = -Math.PI / 2;
    var xy = slotXY[s.i];
    spark(xy.x, xy.y, 14, t.color, 150, { g: 120 });
    shockRing(xy.x, xy.y, 4, 34 * k, t.color, 0.35, 2);
    A.play('build');
    closeSheet();
    G.tutorial = false;
    refreshGuide();
    bumpCredits();
    updateHud();
    if (G.slots.some(function (x) { return x.key; })) setHint(null);
    toast(t.name + ' 배치 완료');
  }

  function renderTurretPanel(s) {
    var t = TURRETS[s.key];
    var max = s.lvl >= 5;
    var cost = upgradeCost(s);
    sheetTitle.textContent = t.name;
    sheetSub.textContent = 'Lv.' + s.lvl + (max ? ' · 최대' : '');
    sheetBody.innerHTML = '';
    var box = document.createElement('div');
    box.className = 'tinfo';
    box.innerHTML =
      '<div class="tinfo-top"><span class="ti-ico"><img src="' + assetsPath(t.spr) + '" alt=""></span>' +
      '<div><h3>' + t.name + '</h3><div class="ti-lv">Lv.' + s.lvl + ' / 5 · ' + t.desc + '</div></div></div>' +
      '<div class="tinfo-stats">' +
      '<div><span>피해</span><b>' + turretStat(s, 'dmg').toFixed(1) + '</b></div>' +
      '<div><span>공속</span><b>' + turretStat(s, 'rate').toFixed(1) + '/s</b></div>' +
      '<div><span>사거리</span><b>' + Math.round(turretStat(s, 'range') / k) + '</b></div>' +
      '</div>';
    var acts = document.createElement('div');
    acts.className = 'acts';
    var up = document.createElement('button');
    up.className = 'act-btn';
    up.innerHTML = max ? '최대 레벨' : '업그레이드 <b>' + cost + ' C</b>';
    if (max || G.credits < cost) up.setAttribute('disabled', '');
    up.addEventListener('click', function () {
      if (max) return;
      if (G.credits < cost) { A.play('deny'); return; }
      G.credits -= cost; s.invested += cost; s.lvl++;
      spark(slotXY[s.i].x, slotXY[s.i].y, 16, '#63ffab', 160);
      shockRing(slotXY[s.i].x, slotXY[s.i].y, 4, 40 * k, '#63ffab', 0.4, 2);
      A.play('upgrade'); bumpCredits();
      renderTurretPanel(s); updateHud();
    });
    var sellBtn = document.createElement('button');
    sellBtn.className = 'act-btn sell';
    var refund = sellValue(s);
    sellBtn.innerHTML = '철거 <b>+' + refund + ' C</b>';
    sellBtn.addEventListener('click', function () {
      G.credits += refund;
      var xy = slotXY[s.i];
      spark(xy.x, xy.y, 10, '#ff9aa6', 120);
      s.key = null; s.lvl = 0; s.invested = 0; s.cd = 0;
      A.play('sell'); closeSheet(); bumpCredits(); updateHud();
      toast('터렛 철거 · +' + refund + ' C');
    });
    acts.appendChild(up); acts.appendChild(sellBtn);
    box.appendChild(acts);
    sheetBody.appendChild(box);
    G.preview = { slot: s.i, range: turretStat(s, 'range') };
  }

  /* ───────── 이온 포격 ───────── */
  function armIon() {
    if (G.phase === 'over' || G.phase === 'cards') return;
    if (G.ionCd > 0) { A.play('deny'); toast('이온 충전 중 · ' + Math.ceil(G.ionCd) + '초'); return; }
    G.ionArmed = !G.ionArmed;
    A.play('click');
    if (G.ionArmed) { setHint('포격 좌표를 탭하세요'); closeSheet(); }
    else setHint(null);
    updateHud();
  }

  function ionStrike(x, y) {
    G.ionArmed = false;
    G.ionCd = G.ionMax * G.mods.ionCd;
    var run = G.runId;
    say(6);
    A.play('ion');
    setHint(null);
    updateHud();
    /* 조준 → 0.3초 뒤 타격 */
    addFx({ type: 'mark', x: x, y: y, life: 0.34, max: 0.34 });
    setTimeout(function () {
      if (!G || G.runId !== run || G.phase === 'over') return;
      addFx({ type: 'ion', x: x, y: y, life: 0.55, max: 0.55 });
      explode(x, y, 120 * k, '#43e8ff', 0, true);
      shockRing(x, y, 8, 210 * k, '#ffffff', 0.5, 4);
      shockRing(x, y, 8, 160 * k, '#ff3ea5', 0.62, 2);
      spark(x, y, 40, '#8ff4ff', 420, { g: 60 });
      var dmg = 190 * G.mods.ionDmg * G.mods.dmg;
      damageArea(x, y, 118 * k, dmg, '#9ff6ff');
      flash(0.6); shake(13); hitstop(45);
    }, 320);
  }

  /* ───────── 입력 ───────── */
  function canvasPoint(ev) {
    var r = cv.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }

  cv.addEventListener('pointerdown', function (ev) {
    if (!G) return;
    ev.preventDefault();
    A.resume();
    if (G.phase === 'over' || G.phase === 'intro' || introEl.style.display !== 'none') return;
    var p = canvasPoint(ev);
    if (sheetOpen) { closeSheet(); return; }
    if (G.ionArmed) { ionStrike(p.x, p.y); return; }
    /* 슬롯 탭 */
    for (var i = 0; i < slotXY.length; i++) {
      var s = slotXY[i];
      if (Math.hypot(p.x - s.x, p.y - s.y) < 30 * k) { openSlot(i); return; }
    }
    if (G.selected >= 0) { G.selected = -1; G.preview = null; }
  });

  btnWave.addEventListener('click', function () {
    A.resume();
    if (!G) return;
    if (G.phase === 'prep') { A.play('click'); startWave(); }
  });

  btnSpeed.addEventListener('click', function () {
    if (!G) return;
    G.speed = G.speed === 1 ? 2 : 1;
    btnSpeed.textContent = '×' + G.speed;
    btnSpeed.classList.toggle('on', G.speed > 1);
    A.play('speed');
  });

  btnIon.addEventListener('click', function () { A.resume(); armIon(); });

  btnMute.addEventListener('click', function () {
    if (!G) return;
    G.muted = !G.muted;
    btnMute.setAttribute('aria-pressed', G.muted ? 'false' : 'true');
    btnMute.querySelector('use').setAttribute('href', G.muted ? '#i-mute' : '#i-sound');
    if (A) { A.setMuted(G.muted); }
    if (G.muted) stopVoices(); else if (A) { A.resume(); A.startMusic(); }
    try { localStorage.setItem('nd_mute', G.muted ? '1' : '0'); } catch (e) { }
  });

  sheetClose.addEventListener('click', function () { closeSheet(); A.play('click'); });
  sheetBg.addEventListener('click', function () { closeSheet(); });

  /* ───────── 오프닝 ───────── */
  var VN = [
    { who: 'kai', name: '카이-07', img: 'kai.jpg', voice: 1, cut: '1 / 3', text: '벙커 77. 여기가 마지막 방어선이야.' },
    { who: 'luna', name: '루나 · 전술 AI', img: 'luna.jpg', voice: 2, cut: '2 / 3', text: '적성 신호 접근 중. 방어 시스템을 전개합니다.' },
    { who: 'kai', name: '카이-07', img: 'kai.jpg', voice: 3, cut: '3 / 3', text: '좋아, 터렛 올려. 하나도 못 지나가게.' }
  ];
  var vnIdx = 0, typing = null, typeTimer = null;

  function showCut(i) {
    var c = VN[i];
    vnIdx = i;
    vnImg.src = c.img;
    vnImg.alt = c.name;
    vnName.textContent = c.name;
    vnCut.textContent = c.cut;
    vnPortrait.classList.toggle('right', c.who === 'luna');
    vnPortrait.classList.remove('break');
    void vnPortrait.offsetWidth;
    vnPortrait.classList.add('break');
    btnNext.textContent = i === VN.length - 1 ? '전투 개시 ▶' : '다음 ▶';
    typeText(c.text);
    say(c.voice);
  }

  function typeText(txt) {
    clearInterval(typeTimer);
    vnText.textContent = '';
    typing = txt;
    var i = 0;
    typeTimer = setInterval(function () {
      i++;
      vnText.textContent = txt.slice(0, i);
      if (i >= txt.length) { clearInterval(typeTimer); typing = null; }
      if (i % 3 === 0) A.play('click');
    }, 32);
  }

  function advance() {
    A.resume();
    if (titleBlock && !titleBlock.hidden) {
      /* 타이틀 → 첫 컷 */
      titleBlock.hidden = true;
      vnEl.hidden = false;
      startAudio();
      showCut(0);
      return;
    }
    if (typing) { clearInterval(typeTimer); vnText.textContent = typing; typing = null; return; }
    if (vnIdx < VN.length - 1) showCut(vnIdx + 1);
    else finishIntro();
  }

  function finishIntro() {
    introEl.style.transition = 'opacity .35s';
    introEl.style.opacity = '0';
    setTimeout(function () { introEl.style.display = 'none'; }, 360);
    startRun();
  }

  function startAudio() {
    if (!A) return;
    A.resume();
    A.init();
    if (!G || !G.muted) A.startMusic();
  }

  titleBlock.addEventListener('click', advance);
  introEl.addEventListener('click', function (e) {
    if (introEl.style.display === 'none') return;
    if (e.target && e.target.closest && e.target.closest('button')) return;
    if (e.target && e.target.closest && e.target.closest('#titleBlock')) return;
    if (!titleBlock.hidden) return;
    advance();
  });
  btnNext.addEventListener('click', function (e) { e.stopPropagation(); advance(); });
  $('btnSkip').addEventListener('click', function (e) { e.stopPropagation(); A.resume(); finishIntro(); });

  /* ───────── 게임 시작/종료 ───────── */
  function startRun() {
    G = freshState();
    G.best = loadBest();
    try { G.muted = localStorage.getItem('nd_mute') === '1'; } catch (e) { }
    btnMute.querySelector('use').setAttribute('href', G.muted ? '#i-mute' : '#i-sound');
    if (A) { A.setMuted(G.muted); if (!G.muted) A.startMusic(); }
    btnSpeed.textContent = '×1'; btnSpeed.classList.remove('on');
    radioEl.hidden = true;
    cardModal.hidden = true;
    overModal.hidden = true;
    resize();
    G.phase = 'prep';
    G.prepT = 20;
    G.prepDur = 20;
    if (A && A.setBossMode) A.setBossMode(false);
    setHint('빈 슬롯을 탭해 터렛을 배치하세요');
    updateHud();
  }

  function gameOver() {
    if (G.phase === 'over') return;
    G.phase = 'over';
    G.overT = 0;
    G.shield = 0;
    stopVoices();
    say(7);
    A.play('gameover');
    A.stopMusic();
    if (A && A.setBossMode) A.setBossMode(false);
    flash(0.9); shake(14);
    var reached = Math.max(1, G.wave);
    if (reached > G.best) { G.best = reached; saveBest(reached); }
    setTimeout(function () {
      overWave.textContent = String(reached).padStart(2, '0');
      overKills.textContent = G.kills;
      overBest.textContent = String(G.best).padStart(2, '0');
      overModal.hidden = false;
      updateHud();
    }, 900);
  }

  $('btnRestart').addEventListener('click', function () {
    overModal.hidden = true;
    startRun();
    A.startMusic();
  });

  /* ───────── 업데이트 ───────── */
  function update(dt) {
    if (!G) return;
    G.t += dt;
    updateWeather(dt);

    if (toastT > 0) { toastT -= dt; if (toastT <= 0) toastEl.classList.remove('on'); }

    G.shake *= Math.pow(0.02, dt);
    G.flash *= Math.pow(0.02, dt);
    G.gateFlash *= Math.pow(0.01, dt);

    /* 이온 쿨타임 */
    if (G.ionCd > 0) { G.ionCd = Math.max(0, G.ionCd - dt); if (G.ionCd === 0) { A.play('ionReady'); updateHud(); } }

    if (G.phase === 'over') { updateEffects(dt); return; }
    if (G.phase === 'cards') { updateEffects(dt); return; }

    /* 준비 카운트다운 — 시트를 열어둔 동안은 멈춤, 첫 웨이브는 첫 터렛 전까지 대기 */
    if (G.phase === 'prep') {
      if (!sheetOpen && !(G.wave === 0 && !G.slots.some(function (s) { return s.key; }))) {
        G.prepT -= dt;
      }
      if (G.prepT <= 0) {
        if (G.wave === 0 && !G.slots.some(function (s) { return s.key; })) G.prepT = 0;
        else startWave();
      }
    }

    /* 스폰 */
    if (G.phase === 'wave') {
      G.spawnT += dt;
      while (G.queue.length && G.queue[0].at <= G.spawnT) {
        var q = G.queue.shift();
        spawnEnemy(q.type, q.hp);
      }
      if (!G.queue.length && !G.enemies.length) clearWave();
    }

    /* 적 이동 */
    var p = { x: 0, y: 0, dx: 0, dy: 0 };
    for (var i = G.enemies.length - 1; i >= 0; i--) {
      var e = G.enemies[i];
      if (e.dead) { G.enemies.splice(i, 1); continue; }
      e.flash = Math.max(0, e.flash - dt);
      if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowMul = 1; }
      var sp = ENEMY[e.type].speed * k * (e.slowT > 0 ? e.slowMul : 1);
      e.dist += sp * dt;
      if (e.dist >= pathLen) {
        /* 게이트 타격 */
        var dmg = ENEMY[e.type].dmg * G.mods.armor;
        G.shield -= dmg;
        G.gateFlash = 1;
        shake(e.boss ? 12 : 4);
        flash(e.boss ? 0.5 : 0.16);
        A.play('shieldHit');
        var gp = pathPts[pathPts.length - 1];
        spark(gp.x, gp.y, e.boss ? 30 : 10, '#ff4a5e', 220);
        shockRing(gp.x, gp.y - 4 * k, 8, 86 * k, '#ff5a6e', 0.45, 3);
        shockRing(gp.x, gp.y - 4 * k, 4, 52 * k, '#8fe8ff', 0.3, 1.5);
        textFx(gp.x, gp.y - 20 * k, '-' + Math.round(dmg), '#ff6a7a', 12, -46);
        if (e.boss) { G.bossBar = 0; G.boss = null; if (A) A.setBossMode(false); }
        G.enemies.splice(i, 1);
        if (G.shield <= 0) { G.shield = 0; updateHud(); gameOver(); return; }
        updateHud();
      }
    }

    updateTurrets(dt);
    updateBullets(dt);
    updateEffects(dt);

    /* 보스 체력바 */
    if (G.boss && (G.boss.dead || G.boss.hp <= 0)) G.boss = null;
      G.bossBar = G.boss ? clamp(G.boss.hp / G.boss.maxHp, 0, 1) : Math.max(0, G.bossBar - dt * 2);

    /* 힌트 숨김 */
    if (G.slots.some(function (s) { return s.key; })) hintEl.classList.add('gone');
    refreshGuide();

    /* HUD (0.1초 간격) */
    G._hudT = (G._hudT || 0) + dt;
    if (G._hudT > 0.1) { G._hudT = 0; updateHud(); }
  }

  function updateEffects(dt) {
    var i;
    for (i = G.fx.length - 1; i >= 0; i--) {
      var f = G.fx[i];
      f.life -= dt;
      if (f.life <= 0) { G.fx.splice(i, 1); continue; }
      if (f.type === 'p') {
        f.x += f.vx * dt; f.y += f.vy * dt;
        f.vx *= Math.pow(0.12, dt); f.vy = f.vy * Math.pow(0.12, dt) + (f.g || 0) * dt;
      }
    }
    for (i = G.texts.length - 1; i >= 0; i--) {
      var t = G.texts[i];
      t.life -= dt; t.y += t.vy * dt; t.vy *= Math.pow(0.25, dt);
      if (t.life <= 0) G.texts.splice(i, 1);
    }
    for (i = G.arcs.length - 1; i >= 0; i--) {
      G.arcs[i].life -= dt;
      if (G.arcs[i].life <= 0) G.arcs.splice(i, 1);
    }
  }

  /* ───────── 렌더 ───────── */
  function render() {
    if (!G) return;
    var sx = 0, sy = 0;
    if (G.shake > 0.05) { sx = rand(-G.shake, G.shake); sy = rand(-G.shake, G.shake); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(sx, sy);

    drawBackground();
    drawFog();
    drawLane();
    drawGate();
    drawSlots();
    drawPreview();
    drawEnemies();
    drawTurrets();
    drawBullets();
    drawEffects();
    drawTexts();
    drawBossBar();
    drawRain();

    ctx.restore();

    drawScreenFx();
    drawIonAim();
  }

  function drawBackground() {
    ctx.fillStyle = '#04060c';
    ctx.fillRect(0, 0, W, H);
    var img = assets.bg;
    if (img && img.complete && img.width) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, bgX, bgY, bgW, bgH);
      ctx.imageSmoothingEnabled = false;
    }
    /* 어두운 상단 페이드 (스폰 방향) */
    var g = ctx.createLinearGradient(0, bgY, 0, bgY + bgH * 0.25);
    g.addColorStop(0, 'rgba(4, 6, 14, .92)');
    g.addColorStop(1, 'rgba(4, 6, 14, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, Math.max(0, bgY), W, bgH * 0.25);
  }

  function drawLane() {
    /* 흐르는 네온 점선 — 적 경로를 명확하게 */
    var n = 22, off = (G.t * 0.12) % 1;
    for (var i = 0; i < n; i++) {
      var d = ((i + off) / n) * pathLen;
      pointAt(d, tmpP);
      var a = 0.10 + 0.16 * (i / n);
      ctx.fillStyle = 'rgba(255,62,165,' + a.toFixed(3) + ')';
      ctx.fillRect(tmpP.x - 1.5 * k, tmpP.y - 1.5 * k, 3 * k, 3 * k);
    }
    /* 게이트로 향하는 화살표 흐름 */
    for (var j = 0; j < 3; j++) {
      var dd = (G.t * 58 * k + j * 170 * k) % (pathLen * 0.92);
      pointAt(dd, tmpP);
      var ang = Math.atan2(tmpP.dy, tmpP.dx);
      ctx.save();
      ctx.translate(tmpP.x, tmpP.y);
      ctx.rotate(ang);
      ctx.globalAlpha = 0.16 + 0.1 * Math.sin(G.t * 3 + j);
      ctx.fillStyle = '#ff3ea5';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(-9 * k, -5 * k); ctx.lineTo(-6 * k, 0); ctx.lineTo(-9 * k, 5 * k);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawSlots() {
    var anyTurret = G.slots.some(function (s) { return s.key; });
    for (var i = 0; i < slotXY.length; i++) {
      var s = G.slots[i], xy = slotXY[i];
      var r = 21 * k;
      var pulse = 0.5 + 0.5 * Math.sin(G.t * 2.2 + i * 1.3);
      ctx.save();
      ctx.translate(xy.x, xy.y);

      /* 패드 */
      ctx.beginPath();
      for (var a = 0; a < 6; a++) {
        var ang = -Math.PI / 2 + a * TAU / 6;
        var px = Math.cos(ang) * r, py = Math.sin(ang) * r * 0.78;
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      var baseCol = s.key ? TURRETS[s.key].color : '#43e8ff';
      ctx.fillStyle = 'rgba(6, 16, 28, .55)';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = hexA(baseCol, s.key ? 0.5 : 0.32 + pulse * 0.32);
      ctx.stroke();

      /* 내부 링 */
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, TAU);
      ctx.strokeStyle = hexA(baseCol, s.key ? 0.25 : 0.18 + pulse * 0.25);
      ctx.stroke();

      if (!s.key) {
        /* + 표시 */
        ctx.strokeStyle = 'rgba(120, 230, 255,' + (0.5 + pulse * 0.4) + ')';
        ctx.lineWidth = 2;
        var q = 5 * k;
        ctx.beginPath();
        ctx.moveTo(-q, 0); ctx.lineTo(q, 0); ctx.moveTo(0, -q); ctx.lineTo(0, q);
        ctx.stroke();
        /* 첫 배치 유도 */
        if (!anyTurret && i === 0) {
          var ringR = r + 6 * k + Math.sin(G.t * 3) * 3 * k;
          ctx.beginPath(); ctx.arc(0, 0, ringR, 0, TAU);
          ctx.strokeStyle = 'rgba(255, 62, 165, .75)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      } else {
        /* 레벨 핍 */
        var lv = s.lvl;
        for (var p = 0; p < 5; p++) {
          var px2 = (p - 2) * 5 * k;
          ctx.fillStyle = p < lv ? TURRETS[s.key].color : 'rgba(120,150,180,.25)';
          ctx.fillRect(px2 - 1.4 * k, r * 0.62, 2.8 * k, 2.8 * k);
        }
      }
      ctx.restore();
    }
  }

  function drawPreview() {
    if (!G.preview) return;
    var xy = slotXY[G.preview.slot];
    ctx.save();
    ctx.setLineDash([5 * k, 5 * k]);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(67,232,255,.42)';
    ctx.beginPath(); ctx.arc(xy.x, xy.y, G.preview.range, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(67,232,255,.05)';
    ctx.beginPath(); ctx.arc(xy.x, xy.y, G.preview.range, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawGate() {
    var gp = pathPts[pathPts.length - 1];
    var w = bgW * 0.34, h = 26 * k;
    var hit = G.gateFlash;
    ctx.save();
    /* 실드 돔 */
    var g = ctx.createLinearGradient(gp.x, gp.y - h, gp.x, gp.y + 30 * k);
    g.addColorStop(0, 'rgba(67,232,255,' + (0.02 + hit * 0.22) + ')');
    g.addColorStop(1, 'rgba(67,232,255,' + (0.16 + hit * 0.5) + ')');
    ctx.beginPath();
    ctx.ellipse(gp.x, gp.y + 12 * k, w / 2, h * 0.95, 0, Math.PI, TAU);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = hit > 0.08 ? 'rgba(255,90,110,' + (0.35 + hit * 0.6) + ')' : 'rgba(67,232,255,.45)';
    ctx.stroke();

    /* 스캔 라인 */
    for (var i = 0; i < 3; i++) {
      var yy = gp.y + 12 * k - ((G.t * 26 * k + i * 9 * k) % (h * 0.95));
      ctx.globalAlpha = 0.14;
      ctx.beginPath();
      ctx.ellipse(gp.x, yy, w / 2 * (0.35 + 0.6 * ((gp.y + 12 * k - yy) / (h * 0.95))), 3 * k, 0, 0, TAU);
      ctx.strokeStyle = '#7df3ff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    /* 벙커 77 라벨 */
    ctx.font = '8px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(160,230,255,.55)';
    ctx.fillText('BUNKER 77', gp.x, gp.y - h - 4 * k);
    ctx.restore();
  }

  function drawEnemies() {
    var img, def, p = { x: 0, y: 0, dx: 0, dy: 0 };
    var list = G.enemies.slice().sort(function (a, b) { return a.dist - b.dist; });
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      def = ENEMY[e.type];
      enemyPos(e, p);
      var bob = Math.sin(G.t * (e.type === 'runner' ? 12 : 7) + e.bob) * 1.4 * k;
      var y = p.y + bob;
      var spr = assets[def.spr];
      var hgt = spr ? spr.height * k * def.sprK : 24 * k;
      var wdt = spr ? spr.width * k * def.sprK : 20 * k;

      /* 그림자 */
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 4 * k, wdt * 0.42, 3.4 * k, 0, 0, TAU);
      ctx.fill();
      ctx.restore();

      /* 보스 오라 */
      if (e.boss) {
        var pl = 0.55 + 0.45 * Math.sin(G.t * 3);
        var rg = ctx.createRadialGradient(p.x, y, 2, p.x, y, 54 * k);
        rg.addColorStop(0, 'rgba(255,62,165,' + (0.28 * pl) + ')');
        rg.addColorStop(1, 'rgba(255,62,165,0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(p.x, y, 54 * k, 0, TAU); ctx.fill();
      }

      /* 둔화 오라 */
      if (e.slowT > 0) {
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = '#8fe8ff';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(p.x, y, e.rad * 1.2, 0, TAU); ctx.stroke();
        ctx.restore();
      }

      /* 스프라이트 */
      if (spr && spr.complete && spr.width) {
        ctx.save();
        /* 적기 림라이트 — 어두운 전장에서 실루엣이 뜨게 */
        ctx.shadowColor = e.type === 'boss' ? 'rgba(255,62,165,.85)' : 'rgba(255,80,100,.55)';
        ctx.shadowBlur = (e.boss ? 12 : 6) * k;
        ctx.drawImage(spr, p.x - wdt / 2, y - hgt + 6 * k, wdt, hgt);
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        if (e.flash > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(0.9, e.flash * 6);
          ctx.drawImage(spr, p.x - wdt / 2, y - hgt + 6 * k, wdt, hgt);
        }
        ctx.restore();
      } else {
        ctx.fillStyle = '#ff4a5e';
        ctx.fillRect(p.x - 8 * k, y - 16 * k, 16 * k, 16 * k);
      }

      /* HP 바 */
      if (e.hp < e.maxHp && !e.boss) {
        var bw = Math.max(20 * k, wdt * 0.72), bh = 3 * k;
        var bx = p.x - bw / 2, by = y - hgt + 3 * k;
        ctx.fillStyle = 'rgba(0,0,0,.65)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = 'rgba(255,74,94,.9)';
        ctx.fillRect(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), bh);
        ctx.fillStyle = 'rgba(255,120,140,.35)';
        ctx.fillRect(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), bh * 0.45);
      }
    }
  }

  function drawTurrets() {
    for (var i = 0; i < G.slots.length; i++) {
      var s = G.slots[i];
      if (!s.key) continue;
      var xy = slotXY[i], t = TURRETS[s.key];
      var spr = assets[t.spr];
      var hgt = spr ? spr.height * k : 48 * k;
      var wdt = spr ? spr.width * k : 44 * k;

      /* 받침 그림자 */
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = 'rgba(0,0,0,.7)';
      ctx.beginPath();
      ctx.ellipse(xy.x, xy.y + 9 * k, wdt * 0.42, 4 * k, 0, 0, TAU);
      ctx.fill();
      ctx.restore();

      /* 발사 반동 */
      var rk = s.recoil * 2.4 * k;
      var ox = -Math.cos(s.ang) * rk, oy = -Math.sin(s.ang) * rk;

      if (spr && spr.complete && spr.width) {
        ctx.drawImage(spr, xy.x - wdt / 2 + ox, xy.y + 10 * k - hgt + oy, wdt, hgt);
      } else {
        /* 로딩 중 대비 실루엣 */
        ctx.fillStyle = '#0c1622';
        ctx.fillRect(xy.x - 9 * k, xy.y - 2 * k, 18 * k, 12 * k);
        ctx.fillRect(xy.x - 4 * k, xy.y - 20 * k, 8 * k, 18 * k);
        ctx.fillStyle = t.color;
        ctx.fillRect(xy.x - 2 * k, xy.y - 17 * k, 4 * k, 5 * k);
      }

      /* 레벨 배지 */
      ctx.font = '8px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(4,10,18,.75)';
      ctx.fillRect(xy.x - 10 * k, xy.y + 12 * k, 20 * k, 9 * k);
      ctx.fillStyle = t.color;
      ctx.fillText('L' + s.lvl, xy.x, xy.y + 19 * k);
    }
  }

  function drawBullets() {
    for (var i = 0; i < G.bullets.length; i++) {
      var b = G.bullets[i];
      ctx.save();
      if (b.homing) {
        /* 미사일 트레일 */
        for (var j = 0; j < b.trail.length; j++) {
          var tr = b.trail[j];
          var a = (j / b.trail.length) * 0.5;
          ctx.fillStyle = 'rgba(255,150,90,' + a.toFixed(3) + ')';
          ctx.fillRect(tr.x - 1.5 * k, tr.y - 1.5 * k, 3 * k, 3 * k);
        }
        var ang = Math.atan2(b.ty - b.y, b.tx - b.x);
        ctx.translate(b.x, b.y);
        ctx.rotate(ang);
        ctx.fillStyle = '#ffd0a0';
        ctx.fillRect(-5 * k, -1.6 * k, 8 * k, 3.2 * k);
        ctx.fillStyle = '#ff6a4d';
        ctx.fillRect(-7 * k, -2.4 * k, 3 * k, 4.8 * k);
      } else {
        for (var k2 = 0; k2 < b.trail.length; k2++) {
          var t2 = b.trail[k2];
          ctx.fillStyle = 'rgba(255,220,140,' + ((k2 / b.trail.length) * 0.45).toFixed(3) + ')';
          ctx.fillRect(t2.x - 1 * k, t2.y - 1 * k, 2 * k, 2 * k);
        }
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x - 2 * k, b.y - 2 * k, 4 * k, 4 * k);
        ctx.fillStyle = '#fff';
        ctx.fillRect(b.x - 1 * k, b.y - 1 * k, 2 * k, 2 * k);
      }
      ctx.restore();
    }
  }

  function drawEffects() {
    for (var i = 0; i < G.fx.length; i++) {
      var f = G.fx[i], t = f.life / f.max;
      if (f.type === 'p') {
        ctx.globalAlpha = clamp(t * 1.4, 0, 1);
        ctx.fillStyle = f.c;
        ctx.fillRect(f.x - f.s / 2, f.y - f.s / 2, f.s, f.s);
      } else if (f.type === 'ring') {
        var r = f.r + (f.r1 - f.r) * (1 - t);
        ctx.globalAlpha = clamp(t, 0, 1) * 0.9;
        ctx.strokeStyle = f.c;
        ctx.lineWidth = f.w * (0.4 + t * 0.8);
        ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, TAU); ctx.stroke();
      } else if (f.type === 'beam') {
        ctx.globalAlpha = clamp(t, 0, 1);
        ctx.strokeStyle = f.c;
        ctx.lineWidth = f.w;
        ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo(f.x2, f.y2); ctx.stroke();
      } else if (f.type === 'flash') {
        var rg = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        rg.addColorStop(0, hexA(f.c, 0.9 * t));
        rg.addColorStop(1, hexA(f.c, 0));
        ctx.globalAlpha = 1;
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill();
      } else if (f.type === 'mark') {
        var rr = 40 * k * (1 - t * 0.3);
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#43e8ff';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(f.x, f.y, rr, 0, TAU); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(f.x - rr * 1.4, f.y); ctx.lineTo(f.x - rr * 0.4, f.y);
        ctx.moveTo(f.x + rr * 0.4, f.y); ctx.lineTo(f.x + rr * 1.4, f.y);
        ctx.moveTo(f.x, f.y - rr * 1.4); ctx.lineTo(f.x, f.y - rr * 0.4);
        ctx.moveTo(f.x, f.y + rr * 0.4); ctx.lineTo(f.x, f.y + rr * 1.4);
        ctx.stroke();
      } else if (f.type === 'ion') {
        var w = 54 * k * t + 10 * k;
        var g2 = ctx.createLinearGradient(f.x, 0, f.x, f.y);
        g2.addColorStop(0, 'rgba(160,250,255,' + (0.95 * t) + ')');
        g2.addColorStop(1, 'rgba(67,232,255,' + (0.15 * t) + ')');
        ctx.globalAlpha = 1;
        ctx.fillStyle = g2;
        ctx.fillRect(f.x - w / 2, 0, w, f.y);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * t) + ')';
        ctx.fillRect(f.x - w * 0.16, 0, w * 0.32, f.y);
      }
      ctx.globalAlpha = 1;
    }
    /* 전격 아크 */
    for (var a = 0; a < G.arcs.length; a++) {
      var arc = G.arcs[a], al = arc.life / arc.max;
      ctx.globalAlpha = al;
      ctx.strokeStyle = arc.c;
      ctx.lineWidth = 2 * k;
      ctx.beginPath();
      ctx.moveTo(arc.pts[0].x, arc.pts[0].y);
      for (var q = 1; q < arc.pts.length; q++) ctx.lineTo(arc.pts[q].x, arc.pts[q].y);
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 0.8 * k;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawTexts() {
    ctx.textAlign = 'center';
    for (var i = 0; i < G.texts.length; i++) {
      var t = G.texts[i], a = clamp(t.life / 0.75, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = t.s + 'px ' + FONT;
      ctx.fillStyle = 'rgba(0,0,0,.85)';
      ctx.fillText(t.t, t.x + 1, t.y + 1);
      ctx.fillStyle = t.c;
      ctx.fillText(t.t, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawBossBar() {
    if (G.bossBar <= 0.01) return;
    var w = W * 0.62, h = 9 * k, x = (W - w) / 2, y = 22 * k;
    ctx.save();
    ctx.font = '9px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8bc4';
    ctx.fillText('BOSS — 워커', W / 2, y - 4 * k);
    ctx.fillStyle = 'rgba(0,0,0,.7)';
    ctx.fillRect(x - 2, y - 1, w + 4, h + 2);
    ctx.fillStyle = 'rgba(255,62,165,.25)';
    ctx.fillRect(x, y, w, h);
    var g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#ff3ea5');
    g.addColorStop(1, '#ff9d5c');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w * G.bossBar, h);
    ctx.strokeStyle = 'rgba(255,150,200,.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  function drawScreenFx() {
    /* 피격 플래시 */
    if (G.flash > 0.01) {
      ctx.fillStyle = 'rgba(255,60,80,' + (G.flash * 0.35) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    /* 위험 비네트 */
    var danger = 1 - clamp(G.shield / G.shieldMax, 0, 1);
    if (danger > 0.45) {
      var g = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.8);
      g.addColorStop(0, 'rgba(255,40,60,0)');
      g.addColorStop(1, 'rgba(255,40,60,' + ((danger - 0.45) * 0.7 * (0.6 + 0.4 * Math.sin(G.t * 4))) + ')');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawIonAim() {
    if (!G.ionArmed) return;
    var p = G.ionPoint || { x: W / 2, y: H * 0.45 };
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#ff3ea5';
    ctx.lineWidth = 1.5;
    var r = 26 * k + Math.sin(G.t * 6) * 2 * k;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - r * 1.8, p.y); ctx.lineTo(p.x - r * 0.5, p.y);
    ctx.moveTo(p.x + r * 0.5, p.y); ctx.lineTo(p.x + r * 1.8, p.y);
    ctx.moveTo(p.x, p.y - r * 1.8); ctx.lineTo(p.x, p.y - r * 0.5);
    ctx.moveTo(p.x, p.y + r * 0.5); ctx.lineTo(p.x, p.y + r * 1.8);
    ctx.stroke();
    ctx.font = '9px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,180,220,.9)';
    ctx.fillText('ION STRIKE', p.x, p.y - r - 6 * k);
    ctx.restore();
  }

  function hexA(hex, a) {
    if (hex.charAt(0) !== '#') return hex;
    var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  /* ───────── 루프 ───────── */
  var last = 0, raf = 0;
  function loop(ts) {
    if (!last) last = ts;
    var raw = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    if (G) {
      if (G.hitstop > 0) {
        /* 히트스톱 — 시간을 멈추고 프레임만 유지 */
        G.hitstop -= raw;
        render();
      } else {
        var steps = G.speed;
        for (var i = 0; i < steps; i++) update(raw);
        render();
      }
    }
    raf = requestAnimationFrame(loop);
  }

  /* 이온 조준 위치 추적 (터치 이동) */
  cv.addEventListener('pointermove', function (ev) {
    if (!G || !G.ionArmed) return;
    var p = canvasPoint(ev);
    G.ionPoint = p;
  });
  cv.addEventListener('pointerdown', function (ev) {
    if (G && G.ionArmed) { G.ionPoint = canvasPoint(ev); }
  }, true);

  /* ───────── 부트 ───────── */
  function preload() {
    Object.keys(ASSET_LIST).forEach(function (key) {
      var img = new Image();
      img.src = ASSET_LIST[key];
      assets[key] = img;
    });
  }

  function boot() {
    preload();
    preloadVoices();
    G = freshState();
    G.phase = 'intro';
    resize();
    updateHud();
    if ('ResizeObserver' in window) new ResizeObserver(function () { if (G) resize(); }).observe(wrap);
    window.addEventListener('resize', function () { if (G) resize(); });
    window.addEventListener('orientationchange', function () { setTimeout(function () { if (G) resize(); }, 220); });
    raf = requestAnimationFrame(loop);
  }

  boot();
})();
