/* 네온 아포칼립스: 벙커 77 — UI */
(function () {
  'use strict';

  var C = window.CSG_CONTENT, K = window.CSG_CORE, A = window.CSG_AUDIO, SP = window.CSG_SPRITES;
  var SAVE_KEY = 'csg77.save.v3';
  var MUTE_KEY = 'csg77.muted';
  var $ = function (id) { return document.getElementById(id); };

  var S;
  var tab = 'base';
  var selFac = 'gen';
  var sheetOpen = false;
  var lastTick = Date.now();
  var lastHud = 0;
  var firstExpDone = false;
  var lastExpResult = null;
  var bossReady = false;
  var resetting = false;
  var lastRoomSig = '';
  var pendingChoice = null;
  var choiceTries = 0;
  var lastMood = '';

  /* ================= 유틸 ================= */
  function fmt(n) {
    n = n || 0;
    if (n >= 1e12) return (n / 1e12).toFixed(1) + '조';
    if (n >= 1e8) return (n / 1e8).toFixed(1) + '억';
    if (n >= 1e4) return (n / 1e4).toFixed(1) + '만';
    if (n >= 1000) return Math.floor(n).toLocaleString('ko-KR');
    if (n >= 100) return String(Math.round(n));
    return String(Math.round(n * 10) / 10);
  }
  function rate(n) { return n < 1 ? n.toFixed(2) : n.toFixed(1); }
  function pct(a, b) { return Math.max(0, Math.min(100, (a / b) * 100)); }
  function ico(name) { return '<svg class="ico"><use href="#i-' + name + '"></use></svg>'; }
  function tsec(sec) {
    sec = Math.max(0, Math.ceil(sec));
    if (sec >= 3600) {
      var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
      return h + '시간 ' + m + '분';
    }
    var mm = Math.floor(sec / 60), ss = sec % 60;
    return mm + ':' + (ss < 10 ? '0' : '') + ss;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  var RES = [
    { k: 'scrap', name: '고철', icon: 'scrap' },
    { k: 'cell', name: '네온셀', icon: 'cell' },
    { k: 'ration', name: '배급', icon: 'ration' },
    { k: 'chip', name: '데이터칩', icon: 'chip' },
    { k: 'core', name: '코어', icon: 'core' }
  ];

  /* ================= 저장 ================= */
  function save() {
    if (resetting) return;
    try {
      S.last = Date.now();
      localStorage.setItem(SAVE_KEY, K.serialize(S));
      localStorage.setItem(MUTE_KEY, S.settings.muted ? '1' : '0');
    } catch (e) { /* 저장 실패 무시 */ }
  }
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { }
    var muted = false;
    try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { }
    var s = raw ? K.hydrate(raw, Date.now()) : K.newState(Date.now());
    if (!s.settings) s.settings = {};
    s.settings.muted = muted;
    return s;
  }

  /* ================= 사운드 ================= */
  var audioUnlocked = false;
  function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    if (!A.available) return;
    A.init();
    A.resume();
    if (!S.settings.muted) { A.startMusic(); A.startAmbient(); }
  }
  function setMuted(m) {
    S.settings.muted = !!m;
    A.setMuted(S.settings.muted);
    if (!S.settings.muted && audioUnlocked) { A.resume(); A.startMusic(); A.startAmbient(); }
    var b = $('btnMute');
    b.innerHTML = ico(S.settings.muted ? 'mute' : 'sound');
    b.classList.toggle('muted', S.settings.muted);
    b.classList.toggle('on', !S.settings.muted);
    save();
    renderSettings();
  }

  /* ================= 토스트 / 숫자 ================= */
  function toast(text, kind, icon) {
    var box = $('toasts');
    while (box.children.length >= 3) box.removeChild(box.firstChild);
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = ico(icon || 'star') + '<span>' + esc(text) + '</span>';
    box.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2900);
  }

  function floatText(text, x, y, cls) {
    var scene = $('scene');
    var el = document.createElement('div');
    el.className = 'float ' + (cls || '');
    el.textContent = text;
    var r = scene.getBoundingClientRect();
    el.style.left = Math.round(x) + 'px';
    el.style.top = Math.round(y) + 'px';
    scene.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1200);
  }

  function floatAtRes(key, amount) {
    var el = document.querySelector('.res[data-k="' + key + '"]');
    if (!el) return;
    var r = el.getBoundingClientRect(), sr = $('scene').getBoundingClientRect();
    floatText('+' + fmt(amount), r.left - sr.left + r.width / 2, r.top - sr.top, 'cyan');
  }

  function shake() {
    var sc = $('scene');
    sc.style.animation = 'none';
    // 강제 리플로우
    void sc.offsetWidth;
    sc.style.animation = 'critshake .4s steps(3)';
    setTimeout(function () { sc.style.animation = ''; }, 420);
  }

  /* ================= 모달 ================= */
  var modalSeq = 0;
  function modal(title, bodyHtml, buttons, opts) {
    opts = opts || {};
    modalSeq++;
    var m = $('modal');
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = bodyHtml;
    var foot = $('modalFoot');
    foot.innerHTML = '';
    foot.style.display = (buttons && buttons.length === 0) ? 'none' : '';
    (buttons || [{ label: '확인', cls: 'primary' }]).forEach(function (b) {
      var btn = document.createElement('button');
      btn.className = 'btn ' + (b.cls || '');
      btn.textContent = b.label;
      btn.addEventListener('click', function () {
        if (b.keepOpen) { if (b.action) b.action(); return; }
        closeModal();
        if (b.action) b.action();
      });
      foot.appendChild(btn);
    });
    m.hidden = false;
    requestAnimationFrame(function () { m.classList.add('show'); });
    if (opts.dismissible === false) $('modalX').style.visibility = 'hidden';
    else $('modalX').style.visibility = 'visible';
  }
  function closeModal() {
    var m = $('modal');
    m.classList.remove('show');
    var seq = ++modalSeq;
    setTimeout(function () { if (seq === modalSeq) { m.hidden = true; pumpModalQueue(); } }, 200);
  }

  /* 모달 큐: 결과·챕터 연출이 겹칠 때 서로 덮어쓰지 않게 순서대로 띄운다 */
  var modalQueue = [];
  function queueModal(title, body, buttons, opts) {
    var open = function () { modal(title, body, buttons, opts); };
    if ($('modal').hidden) open();
    else modalQueue.push(open);
  }
  function pumpModalQueue() {
    if (!modalQueue.length || !$('modal').hidden) return;
    var fn = modalQueue.shift();
    fn();
  }

  /* ================= HUD ================= */
  function buildVitals() {
    var html = '';
    var defs = [
      { k: 'hp', name: '체력', icon: 'hp', maxKey: 'hpMax', bar: 'hp' },
      { k: 'bat', name: '전력', icon: 'bat', maxKey: 'batMax', bar: 'bat' },
      { k: 'pur', name: '정화', icon: 'pur', maxKey: null, bar: 'pur' }
    ];
    defs.forEach(function (d) {
      html += '<div class="vital" data-v="' + d.k + '">' + ico(d.icon) +
        '<div class="bar ' + d.bar + '"><i></i></div>' +
        '<div class="num"><b>0</b> / <span>100</span></div></div>';
    });
    $('vitals').innerHTML = html;
  }

  function buildResbar() {
    var keys = S.res.core > 0 || S.chap >= 5 ? 5 : 4;
    var html = '';
    RES.slice(0, keys).forEach(function (r) {
      html += '<div class="res" data-k="' + r.k + '">' + ico(r.icon) +
        '<div class="v">0</div><div class="r"><span class="n">' + r.name + '</span><span class="rt">+0/s</span></div></div>';
    });
    var bar = $('resbar');
    bar.style.gridTemplateColumns = 'repeat(' + keys + ', 1fr)';
    bar.innerHTML = html;
  }

  function updateHUD(force) {
    var t = Date.now();
    if (!force && t - lastHud < 120) return;
    lastHud = t;
    var d = K.derived(S);

    $('dayNum').textContent = (S.day < 100 ? ('00' + S.day).slice(-3) : S.day);
    $('lvText').textContent = 'Lv.' + S.kai.lv;
    var ch = K.chapter(S.chap);
    var gc = $('goalChap');
    if (gc) { gc.textContent = ch ? ch.name : '무한'; gc.title = ch ? (ch.title + ' · ' + ch.place) : '무한 생존'; }
    syncMood();

    /* 생존 수치 */
    var vmap = { hp: [S.hp, d.hpMax], bat: [S.bat, d.batMax], pur: [S.pur, 100] };
    Object.keys(vmap).forEach(function (k) {
      var el = document.querySelector('.vital[data-v="' + k + '"]');
      if (!el) return;
      var val = Math.max(0, vmap[k][0]), max = vmap[k][1];
      var p = pct(val, max);
      el.querySelector('.bar > i').style.width = p.toFixed(1) + '%';
      el.querySelector('.num b').textContent = Math.round(val);
      el.querySelector('.num span').textContent = Math.round(max);
      var low = p < 25;
      el.classList.toggle('low', low);
      el.querySelector('.bar').classList.toggle('low', low);
    });
    var crit = (S.hp / d.hpMax) < 0.25 || S.pur < 20;
    document.body.classList.toggle('crit', crit);

    /* 자원 */
    var rates = d.rates;
    RES.forEach(function (r) {
      var el = document.querySelector('.res[data-k="' + r.k + '"]');
      if (!el) return;
      el.querySelector('.v').textContent = fmt(S.res[r.k]);
      var rr = rates[r.k] || 0;
      var rt = el.querySelector('.rt');
      if (rt) rt.textContent = (rr > 0 ? '+' + rate(rr) + '/s' : (S.res[r.k] >= 1e4 ? '비축' : '—'));
    });

    /* 목표 */
    var cp = K.chapterProgress(S);
    if (cp) {
      var g = null;
      for (var i = 0; i < cp.goals.length; i++) if (!cp.goals[i].done) { g = cp.goals[i]; break; }
      if (g) {
        $('goalText').textContent = g.label;
        $('goalNum').textContent = Math.min(g.cur, g.max) + '/' + g.max;
      } else {
        $('goalText').textContent = '챕터 완료 처리 중…';
        $('goalNum').textContent = '';
      }
    } else {
      $('goalText').textContent = '무한 생존 — 기록을 세워라 (DAY ' + S.day + ')';
      $('goalNum').textContent = '이주 ' + S.prestige + '회';
    }

    updateRoomTags();
    renderRoomFx();
    updateAdButtons();
    updateTabDots();
    $('sceneImg').style.filter = S.buff.mult > 1
      ? 'saturate(1.2) contrast(1.06) brightness(1.04)'
      : '';
  }

  /* ================= 배경 무드 (챕터 구간) ================= */
  function syncMood() {
    var m = S.chap <= 3 ? 'bunker' : (S.chap <= 5 ? 'neon' : 'sky');
    if (m === lastMood) return;
    lastMood = m;
    var app = $('app');
    if (app) app.setAttribute('data-mood', m);
    var lab = $('moodName');
    if (lab) {
      lab.textContent = m === 'bunker' ? '지하 4층 · 벙커 77'
        : m === 'neon' ? '네온 지상 · 사거리'
          : (S.chap >= 7 ? '궤도 · 정거장 07' : '상층 · 스카이 브릿지');
      lab.classList.remove('flash');
      void lab.offsetWidth;
      lab.classList.add('flash');
    }
  }

  function updateTabDots() {
    var map = { exp: !!S.exp.zone, up: S.kai.sp > 0, log: false, base: anyMissionReady() };
    document.querySelectorAll('#tabs .tab').forEach(function (b) {
      var d = b.querySelector('.dot');
      if (!d) return;
      var on = map[b.getAttribute('data-tab')] && !(tab === b.getAttribute('data-tab') && sheetOpen);
      d.style.display = on ? 'block' : 'none';
    });
  }

  function anyMissionReady() {
    var l = K.missionState(S, Date.now());
    for (var i = 0; i < l.length; i++) if (l[i].done && !l[i].claimed) return true;
    return false;
  }

  function updateAdButtons() {
    var b = $('btnBoost');
    var up = S.buff.mult > 1;
    b.classList.toggle('hot', up);
    b.classList.toggle('cool', up);
    var cd = b.querySelector('.cd');
    if (up) {
      if (!cd) { cd = document.createElement('div'); cd.className = 'cd'; b.appendChild(cd); }
      cd.textContent = Math.ceil((S.buff.until - Date.now()) / 60000) + '분';
    } else if (cd) { cd.remove(); }

    var s = $('btnSupply');
    var now = Date.now();
    var rem = S.adCd.supply ? Math.ceil((S.adCd.supply - now) / 1000) : 0;
    var sc = s.querySelector('.cd');
    if (rem > 0) {
      s.classList.add('cool');
      if (!sc) { sc = document.createElement('div'); sc.className = 'cd'; s.appendChild(sc); }
      sc.textContent = Math.ceil(rem / 60) + '분';
    } else {
      s.classList.remove('cool');
      if (sc) sc.remove();
    }
  }

  /* ================= 방(층) ================= */
  var ROOMS = [
    { fac: 'cyber', name: '개조 랩', icon: 'cyber', top: 18.6, left: 14.6, w: 62.5, h: 16.6, feet: 34.8, tagTop: 5 },
    { fac: 'gen', name: '발전기', icon: 'gen', top: 37.8, left: 14.6, w: 62.5, h: 16.4, feet: 54.0, tagTop: 5 },
    { fac: 'drone', name: '드론 격납고', icon: 'drone', top: 56.6, left: 14.6, w: 62.5, h: 16.4, feet: 72.8, tagTop: 5 },
    { fac: 'filter', name: '정수·수경', icon: 'filter', top: 75.4, left: 14.6, w: 62.5, h: 17.4, feet: 92.6, tagTop: 5 }
  ];
  var ROOF = { fac: 'turret', name: '방어 터렛', icon: 'turret', top: 1.4, left: 28, w: 30, h: 12.5, feet: 13.5, tagTop: 118 };

  var FLOORS = [
    { y: 0.348, x0: 0.228, x1: 0.72 },
    { y: 0.540, x0: 0.228, x1: 0.72 },
    { y: 0.728, x0: 0.228, x1: 0.72 },
    { y: 0.926, x0: 0.228, x1: 0.72 }
  ];
  var LADDER_X = 0.152;

  function buildFloors() {
    var box = $('floors');
    var html = '';
    ROOMS.forEach(function (r) {
      html += '<button class="hotspot" data-fac="' + r.fac + '" style="left:' + r.left + '%;top:' + r.top + '%;width:' + r.w + '%;height:' + r.h + '%" aria-label="' + r.name + '">' +
        '<span class="roomtag" id="tag-' + r.fac + '"></span></button>';
    });
    html += '<button class="hotspot" data-fac="' + ROOF.fac + '" style="left:' + ROOF.left + '%;top:' + ROOF.top + '%;width:' + ROOF.w + '%;height:' + ROOF.h + '%" aria-label="' + ROOF.name + '">' +
      '<span class="roomtag" id="tag-' + ROOF.fac + '"></span></button>';
    box.innerHTML = html;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.hotspot');
      if (!b) return;
      focusRoom(b.getAttribute('data-fac'));
    });
    buildRoomFx();
  }

  /* ---------- 방 성장 오버레이 (Lv 구간별 점등 → 장비 → 오버드라이브) ---------- */
  var TIER_NAME = ['꺼짐', '점등', '풀가동', '오버드라이브'];
  function roomTier(lv) { return lv <= 0 ? 0 : (lv <= 3 ? 1 : (lv <= 7 ? 2 : 3)); }

  function buildRoomFx() {
    var box = $('roomfx');
    if (!box) return;
    var html = '';
    ROOMS.concat([ROOF]).forEach(function (r) {
      html += '<div class="rfx f-' + r.fac + '" id="rfx-' + r.fac + '" data-fac="' + r.fac + '" data-tier="0"' +
        ' style="left:' + r.left + '%;top:' + r.top + '%;width:' + r.w + '%;height:' + r.h + '%">' +
        '<i class="rg"></i><i class="rl"></i>' +
        '<b class="e1"></b><b class="e2"></b><b class="e3"></b><b class="e4"></b>' +
        '<i class="ov"></i><span class="rt"></span></div>';
    });
    box.innerHTML = html;
    lastRoomSig = '';
    renderRoomFx();
  }

  function renderRoomFx() {
    var sig = '';
    ROOMS.concat([ROOF]).forEach(function (r) { sig += (S.fac[r.fac] || 0) + ','; });
    if (sig === lastRoomSig) return;
    lastRoomSig = sig;
    ROOMS.concat([ROOF]).forEach(function (r) {
      var el = document.getElementById('rfx-' + r.fac);
      if (!el) return;
      var lv = S.fac[r.fac] || 0;
      var t = roomTier(lv);
      el.setAttribute('data-tier', t);
      el.setAttribute('data-lv', lv);
      var lab = el.querySelector('.rt');
      if (lab) lab.textContent = lv > 0 ? TIER_NAME[t] : '';
    });
  }

  function updateRoomTags() {
    ROOMS.concat([ROOF]).forEach(function (r) {
      var f = K.facById(r.fac);
      if (!f) return;
      var tag = $('tag-' + r.fac);
      if (!tag) return;
      var lv = S.fac[r.fac] || 0;
      var cost = K.facilityCost(S, r.fac);
      var canBuy = lv < f.max && K.canAfford(S, cost);
      var sel = (tab === 'base' && selFac === r.fac && sheetOpen) || (tab === 'base' && selFac === r.fac);
      tag.className = 'roomtag' + (canBuy ? ' up' : '') + (sel ? ' sel' : '');
      tag.innerHTML = (canBuy ? '<i class="updot"></i>' : '') + r.name + ' <span class="lv">Lv.' + lv + '</span>';
      tag.style.top = 'auto';
      tag.style.bottom = 'auto';
      tag.style.top = r.tagTop + '%';
      tag.style.left = r.fac === 'turret' ? '50%' : 'auto';
      tag.style.right = r.fac === 'turret' ? 'auto' : '5px';
      if (r.fac === 'turret') tag.style.transform = 'translateX(-50%)';
      var hot = document.querySelector('.hotspot[data-fac="' + r.fac + '"]');
      if (hot) hot.classList.toggle('active', tab === 'base' && selFac === r.fac);
    });
  }

  function focusRoom(fac) {
    selFac = fac;
    var r = null;
    ROOMS.concat([ROOF]).forEach(function (x) { if (x.fac === fac) r = x; });
    if (r) {
      var idx = 0;
      for (var i = 0; i < FLOORS.length; i++) if (Math.abs(FLOORS[i].y - r.feet / 100) < 0.05) idx = i;
      moveActorTo(idx, r.fac === 'turret' ? 0.38 : 0.42 + Math.random() * 0.16);
    }
    setTab('base');
    A.play('click');
    setTimeout(function () {
      var card = document.querySelector('#fac-' + fac);
      if (card) card.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 280);
  }

  /* ================= 시트 ================= */
  function setTab(t) {
    tab = t;
    document.querySelectorAll('#tabs .tab').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === t);
    });
    $('app').setAttribute('data-tab', t);
    renderSheet();
    openSheet();
  }

  function syncDock() {
    var d = document.querySelector('.dock');
    if (d) document.documentElement.style.setProperty('--dock-h', d.offsetHeight + 'px');
  }

  /* 시트 아래로 드래그해서 닫기 */
  function bindSheetDrag() {
    var sheet = $('sheet');
    var start = null;
    function down(e) {
      if (!sheetOpen || e.button > 0) return;
      start = { y: e.clientY };
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { }
      sheet.classList.add('dragging');
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    }
    function move(e) {
      if (!start) return;
      var dy = Math.max(0, e.clientY - start.y);
      sheet.style.transform = 'translateY(' + dy + 'px)';
    }
    function up(e) {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (!start) return;
      var dy = Math.max(0, e.clientY - start.y);
      sheet.classList.remove('dragging');
      sheet.style.transform = '';
      if (dy > 70) closeSheet();
      start = null;
    }
    var grip = $('sheetGrip');
    var head = document.querySelector('.sheet-head');
    if (grip) grip.addEventListener('pointerdown', down);
    if (head) head.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      down(e);
    });
  }

  function openSheet() {
    sheetOpen = true;
    var sh = $('sheet');
    sh.classList.remove('dragging');
    sh.style.transform = '';
    sh.classList.add('open');
    $('sheet').setAttribute('aria-hidden', 'false');
    var bg = $('sheetBg');
    bg.hidden = false;
    requestAnimationFrame(function () { bg.classList.add('show'); });
    updateRoomTags();
  }
  function closeSheet() {
    sheetOpen = false;
    $('sheet').classList.remove('open', 'dragging');
    $('sheet').style.transform = '';
    $('sheet').setAttribute('aria-hidden', 'true');
    var bg = $('sheetBg');
    bg.classList.remove('show');
    setTimeout(function () { bg.hidden = true; }, 250);
    updateRoomTags();
  }

  var TITLES = { base: '기지 · 벙커 77', exp: '폐허 탐색', up: '카이-07 강화', log: '생존 일지' };

  function renderSheet() {
    $('sheetTitle').textContent = TITLES[tab] || '기지';
    $('sheetSub').textContent = tab === 'base' ? ('DAY ' + S.day) : '';
    var body = $('sheetBody');
    if (tab === 'base') body.innerHTML = renderBase();
    else if (tab === 'exp') body.innerHTML = renderExp();
    else if (tab === 'up') body.innerHTML = renderUp();
    else body.innerHTML = renderLog();
    if (tab === 'log') {
      setTimeout(function () { body.scrollTop = body.scrollHeight; }, 30);
    }
  }

  /* ---------- 기지 ---------- */
  function renderMissions() {
    var list = K.missionState(S, Date.now());
    var mult = K.missionScaleOf(S);
    var html = '<div class="card mission"><div class="spread"><b style="font-size:12px">오늘의 임무</b>' +
      '<span class="tag amber">DAY·Lv 보상 ×' + mult.toFixed(2) + '</span></div><div class="mislist">';
    list.forEach(function (m) {
      var ic = m.id === 'm_crit' || m.id === 'm_raid' ? 'shield' : m.id === 'm_buy' ? 'up' : m.id === 'm_item' ? 'bag' : 'exp';
      html += '<div class="mis ' + (m.done ? 'done' : '') + ' ' + (m.claimed ? 'claimed' : '') + '">' +
        '<div class="mi">' + ico(ic) + '</div>' +
        '<div class="mb"><div class="mn">' + esc(m.name) + '</div>' +
        '<div class="md">' + esc(m.desc) + '</div>' +
        '<div class="md mrew">' + miniReward(m.reward) + '<span class="cost">' + ico('star') + 'XP ' + m.xp + '</span></div>' +
        '<div class="mp"><i style="width:' + pct(m.cur, m.n).toFixed(1) + '%"></i></div></div>' +
        '<div class="mr">' + (m.claimed ? '<span class="tag">✓</span>' :
          (m.done ? '<button class="btn sm primary" data-act="claim" data-mid="' + m.id + '">수령</button>' :
            '<span class="tiny dim">' + m.cur + '/' + m.n + '</span>')) + '</div></div>';
    });
    html += '</div></div>';
    return html;
  }

  function renderBase() {
    var d = K.derived(S);
    var html = renderMissions();

    html += '<div class="card amber"><div class="spread">' +
      '<div><div class="tiny" style="color:var(--amber)">수동 조작</div>' +
      '<div class="tiny dim">자원을 써서 지금 바로 회복</div></div>' +
      '<span class="tag cyan">가동률 ' + Math.round(d.prodMult * 100) + '%</span></div>' +
      '<div class="actgrid" style="margin-top:8px">' +
      '<button class="btn sm" data-act="feed">' + ico('ration') + '배급 <span class="tiny dim">1</span></button>' +
      '<button class="btn sm" data-act="repair">' + ico('scrap') + '수리 <span class="tiny dim">3</span></button>' +
      '<button class="btn sm" data-act="purge">' + ico('filter') + '정화 <span class="tiny dim">2+1</span></button>' +
      '<button class="btn sm" data-act="trade">' + ico('scrap') + '배급 합성 <span class="tiny dim">' + K.tradeCost(S) + '</span></button>' +
      '</div></div>';

    C.facilities.forEach(function (f) {
      var lv = S.fac[f.id] || 0;
      var maxed = lv >= f.max;
      var cost = K.facilityCost(S, f.id);
      var afford = K.canAfford(S, cost) && !maxed;
      var on = selFac === f.id;
      var costHtml = '';
      for (var k in cost) {
        var enough = (S.res[k] || 0) >= cost[k];
        var ric = (RES.filter(function (r) { return r.k === k; })[0] || { icon: 'scrap' }).icon;
        costHtml += '<span class="cost ' + (enough ? '' : 'no') + '">' + ico(ric) + fmt(cost[k]) + '</span>';
      }
      html += '<div class="fac' + (on ? ' on' : '') + '" id="fac-' + f.id + '">' +
        '<div class="ficon">' + ico(f.icon) + '</div>' +
        '<div class="fmain"><div class="fname">' + f.name + ' <span class="lv">Lv.' + lv + '</span></div>' +
        '<div class="feff">' + (lv > 0 ? f.effect(lv) : '<span class="dim">미건설</span>') + '</div>' +
        (maxed ? '<div class="fdesc">최대 레벨</div>' : '<div class="fdesc">→ ' + f.effect(lv + 1) + '</div>') +
        '</div>' +
        '<div class="fside"><div class="costs">' + costHtml + '</div>' +
        '<button class="buybtn" data-act="buy" data-fac="' + f.id + '" ' + (afford ? '' : 'disabled') + '>' +
        (maxed ? 'MAX' : '강화') + '</button></div></div>';
    });

    html += '<div class="card"><div class="spread"><b style="font-size:12px">시설 시너지</b><span class="tiny dim">같이 올리면 더 빨라짐</span></div><div class="synlist">' +
      C.synergy.map(function (sy) {
        var lv = S.fac[sy.from] || 0;
        return '<div class="syn"><span class="syl">' + esc(sy.text) + '</span>' +
          '<span class="syv">+' + (lv * sy.per).toFixed(1) + '%</span></div>';
      }).join('') + '</div></div>';

    html += '<div class="tiny dim" style="text-align:center;padding:6px 0 2px">' +
      '전력이 낮으면 모든 생산이 느려집니다. 수리로 발전기를 돌리세요.</div>';
    return html;
  }

  /* ---------- 탐색 ---------- */
  function zoneUnlocked(z) { return S.chap >= z.unlockChapter; }

  function renderExp() {
    var html = '';
    if (S.exp.zone) {
      var z = K.zoneById(S.exp.zone);
      var left = (S.exp.end - Date.now()) / 1000;
      var p = 100 - pct(left, S.exp.dur);
      html += '<div class="card amber"><div class="spread"><div>' +
        '<div class="tiny" style="color:var(--magenta)">탐색 중</div>' +
        '<div style="font-size:13px;margin-top:2px">' + (z ? z.name : '') + '</div>' +
        '<div class="tiny dim" id="expLeft">' + tsec(left) + ' 남음</div></div>' +
        '<div style="text-align:right" class="tiny dim">' + ico('exp') + '</div></div>' +
        '<div class="prog" style="margin-top:8px"><i style="width:' + p.toFixed(1) + '%"></i><span>' + Math.floor(p) + '%</span></div>' +
        '<div class="tiny dim" style="margin-top:6px">루나: “생존 신호 계속 보내고 있어. 돌아올 때까지 기다릴게.”</div></div>';
    } else if (lastExpResult) {
      var r = lastExpResult;
      html += '<div class="card"><div class="spread"><div class="tiny" style="color:var(--green)">최근 수확 · ' + esc(r.zoneName) + '</div>' +
        '<span class="tag">' + tsec((Date.now() - r.at) / 1000) + ' 전</span></div>' +
        '<div class="rewards" style="margin-top:7px">' + rewardHtml(r.gained) + '</div>' +
        (r.item ? '<div class="tiny" style="margin-top:6px;color:' + C.rarity[r.item.tier].color + '">장비: ' + esc(r.item.name) + '</div>' : '') +
        '</div>';
    }

    C.zones.forEach(function (z) {
      var unlocked = zoneUnlocked(z);
      var active = S.exp.zone === z.id;
      var busy = !!S.exp.zone;
      var dur = K.expDuration(S, z);
      var loot = '';
      for (var k in z.loot) {
        var ric = (RES.filter(function (r) { return r.k === k; })[0] || { icon: 'scrap' }).icon;
        var rngv = z.loot[k];
        var txt = (rngv[0] === 0 && rngv[1] <= 1) ? '?' : (rngv[0] + '~' + rngv[1]);
        loot += '<span class="cost">' + ico(ric) + txt + '</span>';
      }
      var risk = (z.hp && z.hp[1] > 0) ? '<span class="tag red">위험</span>' : '<span class="tag green">안전</span>';
      var rcost = z.rationCost || 0;
      var canPay = S.res.ration >= rcost;
      html += '<div class="zone ' + (unlocked ? '' : 'locked') + (active ? ' active' : '') + '">' +
        '<div class="zone-top"><div class="zone-ic">' + ico(z.icon) + '</div>' +
        '<div style="min-width:0"><div class="zone-name">' + z.name + '</div>' +
        '<div class="zone-sub">' + z.sub + '</div></div>' +
        '<div class="zone-meta">' + tsec(dur) + '<br>' + risk + '</div></div>' +
        '<div class="zone-loot">' + loot + '<span class="tag">장비 ' + Math.round(z.itemChance * 100) + '%</span>' +
        '<span class="cost ' + (canPay ? '' : 'no') + '">' + ico('ration') + (rcost ? '-' + rcost : '무료') + '</span></div>' +
        '<div class="zone-foot">' +
        (unlocked
          ? '<button class="btn ' + (busy ? '' : 'primary') + '" data-act="start" data-zone="' + z.id + '" ' + (busy || S.hp <= 12 || !canPay ? 'disabled' : '') + '>' +
          (active ? '탐색 중…' : (busy ? '다른 구역 탐색 중' : (!canPay ? '배급 부족' : ico('play') + ' 파견')))
          + '</button>'
          : '<button class="btn" disabled>' + ico('lock') + ' ' + z.unlockChapter + '장 해금</button>') +
        '</div></div>';
    });
    html += '<div class="tiny dim" style="text-align:center;padding:4px">탐색 중에도 벙커는 돌아갑니다. 앱을 닫아도 시간은 흐릅니다.</div>';
    return html;
  }

  function miniReward(rew) {
    var out = '';
    for (var k in rew) {
      var ric = (RES.filter(function (r) { return r.k === k; })[0] || { icon: 'scrap' }).icon;
      out += '<span class="cost">' + ico(ric) + fmt(rew[k]) + '</span>';
    }
    return out;
  }

  function rewardHtml(gained) {
    var out = '';
    for (var k in gained) {
      var ric = (RES.filter(function (r) { return r.k === k; })[0] || { icon: 'scrap' }).icon;
      out += '<span class="reward">' + ico(ric) + '+' + fmt(gained[k]) + '</span>';
    }
    return out || '<span class="tiny dim">수확 없음</span>';
  }

  /* ---------- 강화 ---------- */
  function renderUp() {
    var d = K.derived(S);
    var need = K.xpNeed(S.kai.lv);
    var html = '';

    html += '<div class="card amber"><div class="herohead">' +
      '<div class="ph"><img src="kai.jpg" alt="카이-07"></div>' +
      '<div style="flex:1;min-width:0"><h3>' + C.hero.name + ' <span class="tiny" style="color:var(--cyan)">Lv.' + S.kai.lv + '</span></h3>' +
      '<div class="tiny dim">벙커 77 관리자 · 사이버네틱 3급</div>' +
      '<div class="xpbar"><i style="width:' + pct(S.kai.xp, need).toFixed(1) + '%"></i></div>' +
      '<div class="tiny dim" style="display:flex;justify-content:space-between;margin-top:2px"><span>XP ' + Math.floor(S.kai.xp) + '/' + need + '</span>' +
      '<span style="color:' + (S.kai.sp > 0 ? 'var(--amber)' : 'var(--dim)') + '">스킬 포인트 ' + S.kai.sp + '</span></div>' +
      '</div></div></div>';

    html += '<div class="card"><div class="spread"><b style="font-size:12px">스킬</b><span class="tiny dim">레벨업마다 +1</span></div>';
    C.skills.forEach(function (sk) {
      var lv = S.kai.skill[sk.id] || 0;
      var pips = '';
      for (var i = 0; i < sk.max; i++) pips += '<i class="' + (i < lv ? 'on' : '') + '"></i>';
      var can = S.kai.sp > 0 && lv < sk.max;
      html += '<div class="skill"><div class="si">' + ico(sk.icon) + '</div>' +
        '<div><div class="sn">' + sk.name + '</div><div class="sd">' + (lv > 0 ? sk.line(lv) : sk.desc) + '</div>' +
        '<div class="pips">' + pips + '</div></div>' +
        '<button class="btn sm" data-act="skill" data-skill="' + sk.id + '" ' + (can ? '' : 'disabled') + '>+</button></div>';
    });
    html += '</div>';

    html += '<div class="card"><div class="spread"><b style="font-size:12px">장비</b><span class="tiny dim">최대 16개</span></div>' +
      '<div class="slots" style="margin-top:8px">';
    C.slots.forEach(function (slot) {
      var uid = S.eq[slot.id];
      var it = uid ? K.findItem(S, uid) : null;
      if (it) {
        html += '<button class="slot filled r' + it.tier + '" data-act="unequip" data-slot="' + slot.id + '">' +
          '<span class="sl">' + slot.name + '</span>' +
          '<span class="so">' + esc(it.name) + (it.plus ? ' <b class="pl">+' + it.plus + '</b>' : '') + '</span>' +
          '<span class="st">' + statLine(it) + '</span></button>';
      } else {
        html += '<div class="slot"><span class="sl">' + slot.name + '</span>' + ico(slot.icon) +
          '<span class="st dim">비어 있음</span></div>';
      }
    });
    html += '</div>';

    html += '<div class="tiny dim" style="margin-top:8px;line-height:1.5">장비 강화 +1당 스탯 <b style="color:var(--cyan)">+12%</b> (최대 +' + C.upgrade.max + ') · 리롤 최대 ' + C.upgrade.rerollMax + '회</div>';

    var inv = S.inv.slice().sort(function (a, b) { return b.score - a.score; });
    if (inv.length) {
      html += '<div class="spread" style="margin-top:9px"><span class="tiny dim">보관함 ' + inv.length + '/16</span>' +
        '<button class="btn sm" data-act="clean">약한 장비 정리</button></div><div class="inv" style="margin-top:6px">';
      inv.forEach(function (it) {
        var eq = K.isEquipped(S, it.uid);
        var plus = it.plus || 0;
        var maxed = plus >= C.upgrade.max;
        var ucost = K.upgradeCost(S, it);
        var rcost = K.rerollCost(S, it);
        var canUp = !maxed && K.canAfford(S, ucost);
        var canRr = (it.rolls || 0) < C.upgrade.rerollMax && K.canAfford(S, rcost);
        html += '<div class="item r' + it.tier + (eq ? ' eq' : '') + '" data-act="equip" data-uid="' + it.uid + '">' +
          (eq ? '<span class="eqmark">장착</span>' : '') +
          '<span class="in">' + esc(it.name) + (plus ? ' <b class="pl">+' + plus + '</b>' : '') + '</span>' +
          '<span class="is">' + statLine(it) + '</span>' +
          '<span class="im">' + C.rarity[it.tier].name + ' · ' + statScore(it) + (it.rolls ? ' · 리롤 ' + it.rolls : '') + '</span>' +
          '<span class="irow">' +
          '<button class="ibtn' + (canUp ? ' on' : '') + '" data-act="upitem" data-uid="' + it.uid + '"' + (canUp ? '' : ' disabled') + '>강화 ' +
          (maxed ? 'MAX' : costMini(ucost)) + '</button>' +
          '<button class="ibtn" data-act="reroll" data-uid="' + it.uid + '"' + (canRr ? '' : ' disabled') + '>리롤 ' +
          ((it.rolls || 0) >= C.upgrade.rerollMax ? '한도' : costMini(rcost)) + '</button>' +
          '</span></div>';
      });
      html += '</div>';
    } else {
      html += '<div class="tiny dim" style="margin-top:9px">탐색에서 장비를 얻을 수 있습니다.</div>';
    }
    html += '</div>';

    html += '<div class="statgrid">' +
      statBox('생산 배율', '×' + d.prodMult.toFixed(2)) +
      statBox('방어력', Math.round(d.def) + '%') +
      statBox('최대 체력', Math.round(d.hpMax)) +
      statBox('최대 전력', Math.round(d.batMax)) +
      '</div>';
    return html;
  }

  function costMini(cost) {
    var out = '';
    for (var k in cost) {
      var ric = (RES.filter(function (r) { return r.k === k; })[0] || { icon: 'scrap' }).icon;
      out += '<span class="cm">' + ico(ric) + fmt(cost[k]) + '</span>';
    }
    return out;
  }

  function statLine(it) {
    var st = K.itemStats(it), out = [];
    for (var k in st) out.push(C.statNames[k] + ' +' + st[k] + (C.statUnits[k] || ''));
    return out.join(' · ');
  }
  function statScore(it) { return '전투력 ' + Math.round(it.score * 10); }
  function statBox(k, v) { return '<div class="stat"><div class="sl">' + k + '</div><div class="sv">' + v + '</div></div>'; }

  /* ---------- 일지 ---------- */
  function renderLog() {
    var cp = K.chapterProgress(S);
    var html = '';
    if (cp) {
      html += '<div class="chapcard"><div class="cc-top"><div class="cc-sub">' + cp.name + ' · ' + (K.chapter(S.chap) ? K.chapter(S.chap).place : '') + '</div>' +
        '<h3>' + cp.title + '</h3></div>';
      cp.goals.forEach(function (g) {
        html += '<div class="goal ' + (g.done ? 'done' : '') + '"><span class="gl">' + (g.done ? '✔ ' : '· ') + g.label + '</span>' +
          '<span class="gn">' + Math.min(g.cur, g.max) + '/' + g.max + '</span>' +
          '<span class="gb"><i style="width:' + pct(Math.min(g.cur, g.max), g.max) + '%"></i></span></div>';
      });
      html += '</div>';
    } else {
      html += '<div class="card amber"><b style="color:var(--amber)">무한 생존</b>' +
        '<div class="tiny dim">모든 챕터를 완료했습니다. 이주하면 section이 바뀌고 영구 생산 보너스가 붙습니다.</div>' +
        '<button class="btn primary wide" style="margin-top:8px" data-act="migrate">섹터 이주 (' + S.prestige + ' → ' + (S.prestige + 1) + ')</button></div>';
    }

    html += renderMissions();

    html += '<div class="statgrid">' +
      statBox('생존 일수', 'DAY ' + S.day) +
      statBox('탐색 횟수', S.cnt.exp) +
      statBox('습격 생존', S.cnt.raidsSurvived + '/' + S.cnt.raids) +
      statBox('크리티컬', S.cnt.crits) +
      statBox('결단', S.cnt.choice) +
      statBox('심정지', S.cnt.deaths) +
      '</div>';

    html += '<div class="card"><div class="spread"><b style="font-size:12px">루나 무전</b><span class="tag cyan">AI 동반</span></div>' +
      '<div class="radio" style="margin-top:8px">';
    var logs = S.log.slice(-16);
    logs.forEach(function (m) {
      var who = m.who;
      if (who === 'sys') {
        html += '<div class="msg sys"><div class="bub">' + esc(m.text) + '</div></div>';
        return;
      }
      var isKai = who === 'kai';
      html += '<div class="msg ' + (isKai ? 'kai' : '') + '">' +
        '<div class="av"><img src="' + (isKai ? 'kai.jpg' : 'luna.jpg') + '" alt=""></div>' +
        '<div><div class="who">' + (isKai ? '카이-07' : '루나') + '</div>' +
        '<div class="bub">' + esc(m.text) + '</div></div></div>';
    });
    html += '</div></div>';

    html += '<div class="tiny dim" style="text-align:center;line-height:1.6">' + C.credit + '</div>';
    return html;
  }

  /* ================= 액션 ================= */
  function onSheetClick(e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    var ev = [];
    if (act === 'buy') {
      var id = el.getAttribute('data-fac');
      var r = K.buyFacility(S, id, ev);
      if (r.ok) { A.play('buy'); selFac = id; }
      else { A.play('deny'); toast(r.reason || '자원 부족', 'warn'); }
    } else if (act === 'feed') {
      var f = K.actionFeed(S, ev);
      if (!f.ok) { A.play('deny'); toast(f.reason || '불가', 'warn'); }
    } else if (act === 'repair') {
      var rp = K.actionRepair(S, ev);
      if (!rp.ok) { A.play('deny'); toast(rp.reason || '불가', 'warn'); }
    } else if (act === 'purge') {
      var pg = K.actionPurge(S, ev);
      if (!pg.ok) { A.play('deny'); toast(pg.reason || '불가', 'warn'); }
    } else if (act === 'trade') {
      var tr = K.actionTrade(S, ev);
      if (!tr.ok) { A.play('deny'); toast(tr.reason || '불가', 'warn'); }
    } else if (act === 'claim') {
      var cm = K.claimMission(S, el.getAttribute('data-mid'), ev);
      if (!cm.ok) { A.play('deny'); toast(cm.reason || '불가', 'warn'); }
    } else if (act === 'start') {
      var zone = el.getAttribute('data-zone');
      var st = K.startExp(S, zone, Date.now(), ev);
      if (!st.ok) { A.play('deny'); toast(st.reason || '불가', 'warn'); }
    } else if (act === 'skill') {
      var sk = K.upSkill(S, el.getAttribute('data-skill'), ev);
      if (!sk.ok) { A.play('deny'); toast(sk.reason || '불가', 'warn'); }
    } else if (act === 'equip') {
      K.equipItem(S, el.getAttribute('data-uid'), ev);
    } else if (act === 'upitem') {
      var up = K.upItem(S, el.getAttribute('data-uid'), ev);
      if (!up.ok) { A.play('deny'); toast(up.reason || '불가', 'warn'); }
      else { A.play('upgrade'); toast('장비 강화 +' + up.plus + ' · 스탯 +' + (up.plus * 12) + '%', 'up', 'up'); }
    } else if (act === 'reroll') {
      var rr = K.rerollItem(S, el.getAttribute('data-uid'), ev);
      if (!rr.ok) { A.play('deny'); toast(rr.reason || '불가', 'warn'); }
      else {
        A.play('item');
        toast('옵션 리롤 · 전투력 ' + Math.round(rr.before * 10) + ' → ' + Math.round(rr.after * 10),
          rr.after >= rr.before ? 'up' : 'warn', 'star');
      }
    } else if (act === 'unequip') {
      var slot = el.getAttribute('data-slot');
      if (S.eq[slot]) { S.eq[slot] = null; A.play('click'); }
    } else if (act === 'clean') {
      cleanInventory();
    } else if (act === 'migrate') {
      doMigrate();
    }
    handleEvents(ev);
    save();
    renderSheet();
    updateHUD(true);
  }

  function cleanInventory() {
    var removed = 0, scrap = 0;
    for (var i = S.inv.length - 1; i >= 0; i--) {
      var it = S.inv[i];
      if (K.isEquipped(S, it.uid)) continue;
      var cur = S.eq[it.slot] ? K.findItem(S, S.eq[it.slot]) : null;
      if (!cur || it.score < cur.score) {
        S.inv.splice(i, 1);
        removed++;
        scrap += 3 * it.tier;
      }
    }
    if (removed) {
      K.addRes(S, 'scrap', scrap);
      A.play('coin');
      toast(removed + '개 정리 · 고철 +' + fmt(scrap), 'up', 'scrap');
    } else {
      A.play('deny');
      toast('정리할 장비가 없어', 'warn');
    }
  }

  /* ================= 이벤트 ================= */
  function handleEvents(ev) {
    if (!ev || !ev.length) return;
    ev.forEach(function (e) {
      switch (e.type) {
        case 'buy':
          toast('시설 강화 완료', 'up', 'up');
          break;
        case 'level':
          A.play('level');
          toast('레벨 업! Lv.' + e.lv + ' · 스킬 포인트 +1', 'up', 'star');
          break;
        case 'luna':
          lunaSay(e.text);
          break;
        case 'expStart':
          A.play('expStart');
          renderSheet();
          break;
        case 'expDone':
          A.play('expDone');
          lastExpResult = { zoneName: e.zoneName, gained: e.gained, item: e.item, at: Date.now(), text: e.text, hpDmg: e.hpDmg };
          showExpResult(e);
          break;
        case 'expChoice':
          queueChoice(e.event);
          break;
        case 'choiceDone':
          break;
        case 'mission':
          A.play('level');
          toast('임무 완료 · ' + e.name, 'up', 'star');
          break;
        case 'missionReset':
          toast('새로운 일일 임무 3개', '', 'log');
          if (sheetOpen) renderSheet();
          break;
        case 'trade':
          A.play('coin');
          break;
        case 'raidAlert':
          A.play('raid');
          showRaidBanner(e.boss);
          if (aimOn()) {
            showRaidGame(e.endsAt, e.boss);
            toast(e.boss ? '정예 습격! 2단 조준으로 두 번 맞춰' : '습격 경보! 게이지가 노란 존에 올 때 발사', 'warn', 'shield');
          } else {
            toast(e.boss ? '정예 습격! 자동 방어로 전환' : '습격 경보! 자동 방어로 전환', 'warn', 'shield');
          }
          shake();
          break;
        case 'raidPhase':
          A.play('warn');
          toast('정예 습격 — 2단 조준! 한 번 더', 'warn', 'shield');
          raidPhase2(e.endsAt);
          break;
        case 'raid':
          hideRaidGame();
          if (e.won) {
            A.play('upgrade');
            toast((e.boss ? (e.crit ? '정예 크리티컬 격퇴!' : '정예 격퇴!') : '습격 격퇴') + ' · 고철 +' + e.loot, 'up', 'shield');
          } else {
            A.play('damage');
            toast((e.boss ? '정예 습격 피해' : '습격 피해') + ' · 체력 -' + e.dmg, 'warn', 'hp');
            shake();
          }
          break;
        case 'death':
          A.play('death');
          setTimeout(function () { showDeath(); }, 350);
          break;
        case 'chapter':
          showChapterClear(e.chapter);
          break;
        case 'chapterStart':
          setTimeout(function () { showChapterIntro(e.chapter); }, 900);
          break;
        case 'heal':
          A.play('heal');
          break;
        case 'repair':
          A.play('scan');
          break;
        case 'purge':
          A.play('scan');
          break;
        case 'supply':
          A.play('item');
          toast('긴급 보급 투하 완료', 'up', 'star');
          break;
        case 'buffStart':
          A.play('upgrade');
          break;
        case 'buffEnd':
          toast('생산 2배 종료', '', 'star');
          break;
        case 'item':
          A.play('item');
          break;
        case 'upitem':
          break;
        case 'reroll':
          break;
        case 'equip':
          A.play('click');
          break;
        case 'sell':
          A.play('coin');
          break;
        case 'migrate':
          A.play('level');
          break;
      }
    });
    updateHUD(true);
  }

  function lunaSay(text) {
    K.pushLog(S, 'luna', text, 'luna');
    if (document.querySelectorAll('#toasts .toast').length < 2) {
      toast(text, 'luna', 'exp');
    }
  }

  function showRaidBanner(boss) {
    var old = document.querySelector('.raidden');
    if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'raidden' + (boss ? ' boss' : '');
    el.textContent = boss ? '⚠ 상층부 정예 습격 — 2단 조준' : '⚠ 습격 경보 — 터렛 가동';
    $('scene').appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, boss ? 4600 : 4200);
  }

  /* ---------- 4.2초 타이밍 방어 미니게임 (정예는 2단) ---------- */
  var raidMini = null, raidRaf = 0, raidT0 = 0, raidEnd = 0, raidLock = false;
  var RAID_PERIOD = 1150, RAID_ZONE = 26, RAID_MS = 4200;

  function raidPos() {
    var t = (Date.now() - raidT0) % RAID_PERIOD;
    var half = RAID_PERIOD / 2;
    var p = t < half ? t / half : 1 - (t - half) / half;
    return p * 100;
  }

  function showRaidGame(endsAt, boss) {
    hideRaidGame();
    raidLock = false;
    RAID_PERIOD = 1150;
    raidT0 = Date.now();
    raidEnd = endsAt || (raidT0 + RAID_MS);
    var el = document.createElement('div');
    el.className = 'raidmini' + (boss ? ' boss' : '');
    el.innerHTML = '<div class="rm-h">' + (boss ? '정예 습격 · 2단 조준' : '습격 경보 · 터렛 수동 조준') + '</div>' +
      '<div class="rm-track"><i class="rm-zone"></i><i class="rm-cur"></i></div>' +
      '<div class="rm-foot"><span class="rm-t">4.0</span><button class="rm-fire">발사!</button></div>';
    $('scene').appendChild(el);
    raidMini = el;
    el.querySelector('.rm-fire').addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      fireRaid();
    });
    tickRaid();
  }

  /* 정예 2단: 미니게임을 유지한 채 게이지를 다시 돌린다 */
  function raidPhase2(endsAt) {
    if (!raidMini) return;
    raidLock = false;
    RAID_PERIOD = 980;
    raidT0 = Date.now();
    raidEnd = endsAt || (Date.now() + 3000);
    raidMini.classList.add('phase2');
    var h = raidMini.querySelector('.rm-h');
    if (h) h.textContent = '정예 습격 · 2단 조준 — 한 번 더!';
    if (!raidRaf) tickRaid();
  }

  function tickRaid() {
    if (!raidMini) return;
    var cur = raidMini.querySelector('.rm-cur');
    if (cur) cur.style.left = raidPos().toFixed(1) + '%';
    var left = (raidEnd - Date.now()) / 1000;
    var tt = raidMini.querySelector('.rm-t');
    if (tt) tt.textContent = Math.max(0, left).toFixed(1);
    if (left <= 0) { hideRaidGame(); return; }
    raidRaf = requestAnimationFrame(tickRaid);
  }

  function hideRaidGame() {
    if (raidRaf) { cancelAnimationFrame(raidRaf); raidRaf = 0; }
    if (raidMini && raidMini.parentNode) raidMini.parentNode.removeChild(raidMini);
    raidMini = null;
  }

  function fireRaid() {
    if (!raidMini || raidLock) return;
    raidLock = true;
    var pos = raidPos();
    var hit = Math.abs(pos - 50) <= RAID_ZONE / 2;
    if (!hit) {
      hideRaidGame();
      A.play('deny');
      toast('빗나갔다 — 자동 방어 판정으로 전환', 'warn', 'shield');
      return;
    }
    var ev = [];
    var r = K.raidStrike(S, Date.now(), ev);
    if (!r.ok) { hideRaidGame(); return; }
    if (r.phase === 2) {
      A.play('crit');
      handleEvents(ev);
      save();
      updateHUD(true);
      return;              /* 2단: 미니게임 유지 */
    }
    hideRaidGame();
    A.play('crit');
    toast(r.boss ? '정예 크리티컬 명중! 고철 +' + r.loot : '크리티컬 명중! 피해 0 · 고철 +' + r.loot, 'up', 'shield');
    handleEvents(ev);
    save();
    updateHUD(true);
    renderSheet();
  }

  /* ---------- 탐색 선택지 ---------- */
  function queueChoice(evt) {
    if (!evt) return;
    pendingChoice = evt;
    choiceTries = 0;
    setTimeout(pumpChoice, 380);
  }

  function pumpChoice() {
    if (!pendingChoice) return;
    if (!$('modal').hidden) { setTimeout(pumpChoice, 420); return; }
    var evt = pendingChoice;
    pendingChoice = null;
    showChoice(evt);
  }

  function showChoice(evt) {
    if (!evt || !evt.choices) return;
    var z = S.expChoiceZone ? K.zoneById(S.expChoiceZone) : null;
    var sc = K.choiceScale(S, z);
    var body = '<div class="tiny dim">' + esc(evt.text) + '</div>' +
      (sc > 1.01 ? '<div class="tiny" style="color:var(--cyan)">' + (z ? esc(z.name) : '현재 구역') + ' · 보상 배율 ×' + sc.toFixed(2) + '</div>' : '') +
      '<div class="choicewrap">';
    evt.choices.forEach(function (c, i) {
      var hint = typeof c.hint === 'function'
        ? c.hint(function (v) { return Math.max(1, Math.round(v * sc)); })
        : c.hint;
      body += '<button class="choicebtn ' + (c.risk || '') + '" data-choice="' + i + '">' +
        '<span class="cl">' + esc(c.label) + '</span>' +
        '<span class="ch">' + esc(hint) + '</span>' +
        (c.costRation ? '<span class="cc">' + ico('ration') + '배급 -' + c.costRation + '</span>' : '') +
        '</button>';
    });
    body += '</div>';
    modal(evt.title, body, [], { dismissible: false });
    A.play('warn');
    var box = $('modalBody');
    Array.prototype.forEach.call(box.querySelectorAll('.choicebtn'), function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-choice'), 10) || 0;
        var label = evt.choices[idx] ? evt.choices[idx].label : '';
        var ev = [];
        var r = K.chooseExpChoice(S, idx, Date.now(), ev);
        if (!r.ok) { A.play('deny'); toast(r.reason || '불가', 'warn'); return; }
        closeModal();
        A.play(r.hpDmg > 0 ? 'damage' : 'coin');
        handleEvents(ev);
        save();
        updateHUD(true);
        renderSheet();
        showChoiceResult(evt, r, label);
      });
    });
  }

  function showChoiceResult(evt, r, label) {
    var body = '<div class="tiny dim">' + esc(evt.title) + ' · ' + esc(label) + '</div>' +
      '<div class="tiny" style="font-size:11.5px;color:' + (r.hpDmg ? '#ffb1a8' : '#dbe3ea') + '">' + esc(r.text) + '</div>' +
      '<div class="rewards">' + rewardHtml(r.gained) +
      (r.xp ? '<span class="reward">' + ico('star') + 'XP +' + r.xp + '</span>' : '') +
      (r.hpDmg ? '<span class="reward" style="color:var(--red)">체력 -' + r.hpDmg + '</span>' : '') + '</div>';
    modal(r.hpDmg ? '결과 — 손실' : '결과 — 확보', body, [{ label: '확인', cls: 'primary' }]);
    if (r.gained) for (var k in r.gained) floatAtRes(k, r.gained[k]);
  }

  function showExpResult(e) {
    var body = '<div class="tiny dim">' + esc(e.text) + '</div>' +
      '<div class="rewards">' + rewardHtml(e.gained) + '<span class="reward">' + ico('star') + 'XP +' + e.xp + '</span></div>';
    if (e.hpDmg > 0) body += '<div class="tiny" style="color:var(--red)">위험 구역 피해: 체력 -' + e.hpDmg + '</div>';
    if (e.item) {
      body += '<div class="itemdrop r' + e.item.tier + '"><div class="ic">' + ico(e.item.slot === 'weapon' ? 'weapon' : e.item.slot === 'armor' ? 'armor' : 'module') + '</div>' +
        '<div><div class="nm" style="color:' + C.rarity[e.item.tier].color + '">' + esc(e.item.name) + '</div>' +
        '<div class="st">' + statLine(e.item) + '</div><div class="fl">' + esc(e.item.flavor) + '</div></div></div>';
      A.play('item');
    }
    for (var k in e.gained) floatAtRes(k, e.gained[k]);
    if (!firstExpDone) {
      firstExpDone = true;
      queueModal('첫 수확', body + '<div class="tiny dim">장비는 [강화] 탭에서 장착할 수 있습니다.</div>',
        [{ label: '좋아', cls: 'primary' }]);
    } else {
      var sum = [];
      for (var k2 in e.gained) sum.push(fmt(e.gained[k2]));
      toast((e.zoneName || '탐색') + ' 완료' + (e.item ? ' · 장비 획득!' : ''), 'up', 'exp');
    }
    renderSheet();
  }

  function showDeath() {
    var d = K.derived(S);
    modal('심정지 — 재기동',
      '<div class="dialogue"><div class="dlg"><div class="av"><img src="luna.jpg" alt=""></div>' +
      '<div><div class="who">루나</div><div class="txt">카이! …심정지 3초. 다시 뛰어. 제발.</div></div></div></div>' +
      '<div class="tiny dim">체력 ' + Math.round(S.hp) + '/' + Math.round(d.hpMax) + '으로 재기동했습니다. 자원 일부를 잃었습니다.</div>',
      [{ label: '다시 일어선다', cls: 'primary' }], { dismissible: false });
  }

  function showChapterIntro(ch) {
    if (!ch) return;
    var body = '<div class="tiny dim">' + ch.name + ' · ' + ch.place + '</div><div class="dialogue" style="margin-top:8px">';
    ch.intro.forEach(function (line) {
      var kai = line.who === 'kai';
      body += '<div class="dlg ' + (kai ? 'kai' : '') + '"><div class="av"><img src="' + (kai ? 'kai.jpg' : 'luna.jpg') + '" alt=""></div>' +
        '<div><div class="who">' + (kai ? '카이-07' : '루나') + '</div><div class="bub"><div class="txt">' + esc(line.text) + '</div></div></div></div>';
    });
    body += '</div><div class="rewards" style="margin-top:10px">' + ch.goals.map(function (g) {
      return '<span class="reward">' + ico('star') + esc(g.label) + '</span>';
    }).join('') + '</div>';
    queueModal(ch.name + ' · ' + ch.title, body, [{ label: '출발', cls: 'primary' }]);
    A.play('level');
  }

  function showChapterClear(ch) {
    if (!ch) return;
    var next = K.chapter(S.chap);
    var body = '';
    if (ch.outro) {
      body += '<div class="dialogue">';
      ch.outro.forEach(function (line) {
        var kai = line.who === 'kai';
        body += '<div class="dlg ' + (kai ? 'kai' : '') + '"><div class="av"><img src="' + (kai ? 'kai.jpg' : 'luna.jpg') + '" alt=""></div>' +
          '<div><div class="who">' + (kai ? '카이-07' : '루나') + '</div><div class="bub"><div class="txt">' + esc(line.text) + '</div></div></div></div>';
      });
      body += '</div>';
    }
    body += '<div class="hr"></div><div class="tiny dim">보상</div><div class="rewards">' + rewardHtml(ch.reward) +
      '<span class="reward">' + ico('star') + 'XP +' + ch.xp + '</span></div>';
    if (next) body += '<div class="tiny" style="color:var(--amber)">다음: ' + next.name + ' · ' + next.title + '</div>';
    queueModal(ch.name + ' 완료 — ' + ch.title, body, [{ label: '계속', cls: 'primary' }], { dismissible: false });
    A.play('level');
  }

  function showOffline(rep) {
    var gained = rep.gained || {};
    var any = false;
    var body = '<div class="dialogue"><div class="dlg"><div class="av"><img src="luna.jpg" alt=""></div>' +
      '<div><div class="who">루나</div><div class="txt">' + esc(rep.seconds > 3600 ? '오래 비웠네. 벙커는 내가 지켰어.' : '돌아왔네. 보고할 게 있어.') + '</div></div></div></div>';
    body += '<div class="tiny dim">부재 시간 ' + tsec(rep.seconds) + (rep.capped ? ' (최대 8시간)' : '') + ' · 오프라인 효율 60%</div>';
    body += '<div class="rewards">';
    for (var k in gained) { any = true; body += '<span class="reward">' + ico((RES.filter(function (r) { return r.k === k; })[0] || { icon: 'scrap' }).icon) + '+' + fmt(gained[k]) + '</span>'; }
    body += '</div>';
    if (!any) body += '<div class="tiny dim">생산된 자원이 없습니다.</div>';
    body += '<div class="tiny dim">DAY ' + S.day + ' · 체력은 안전선까지 자동 회복되었습니다.</div>';
    queueModal('부재 중 정산', body, [{ label: '수령', cls: 'primary' }]);
  }

  /* ================= 광고 훅 ================= */
  /* 실제 APK에서는 이 객체만 AdMob 보상형 광고 SDK 호출로 교체하면 됩니다. */
  window.CSG_ADS = {
    ready: true,
    showRewarded: function (type, onReward, onCancel) {
      showAdSim(type, onReward, onCancel);
    }
  };

  function showAdSim(type, onReward, onCancel) {
    var label = type === 'boost' ? '생산 2배 (5분)' : '긴급 보급';
    var n = 3;
    var body = '<div style="text-align:center;padding:10px 0">' +
      '<div class="tiny dim">보상형 광고 시뮬레이션</div>' +
      '<div style="font-size:15px;color:var(--amber);margin:8px 0">' + label + '</div>' +
      '<div id="adCount" style="font-size:30px;color:var(--cyan)">' + n + '</div>' +
      '<div class="tiny dim" style="margin-top:6px">실제 앱에서는 AdMob 보상형 광고가 재생됩니다.</div></div>';
    modal('광고 시청', body, [{ label: '닫기', cls: 'ghost', action: function () { if (onCancel) onCancel(); } }], { dismissible: false });
    var timer = setInterval(function () {
      n--;
      var el = $('adCount');
      if (el) el.textContent = Math.max(0, n);
      if (n <= 0) {
        clearInterval(timer);
        closeModal();
        if (onReward) onReward();
      }
    }, 1000);
  }

  function doBoost() {
    if (S.buff.mult > 1) return;
    window.CSG_ADS.showRewarded('boost', function () {
      var ev = [];
      K.adsDouble(S, Date.now(), ev);
      handleEvents(ev);
      toast('생산 2배 · 5분간', 'up', 'star');
      save();
      updateHUD(true);
    });
  }

  function doSupply() {
    if (S.adCd.supply && Date.now() < S.adCd.supply) {
      A.play('deny');
      toast('아직 쿨다운입니다', 'warn');
      return;
    }
    window.CSG_ADS.showRewarded('supply', function () {
      var ev = [];
      var r = K.adsSupply(S, Date.now(), ev);
      if (r.ok) { handleEvents(ev); toast('긴급 보급 투하!', 'up', 'star'); }
      save();
      updateHUD(true);
    });
  }

  /* ================= 설정 ================= */
  function aimOn() { return S.settings.manualAim !== false; }
  function setManualAim(on) {
    S.settings.manualAim = !!on;
    var b = $('btnAim');
    if (b) {
      b.classList.toggle('on', !!on);
      b.classList.toggle('off', !on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.title = on ? '수동 조준 ON' : '수동 조준 OFF (자동 방어)';
    }
    save();
    renderSettings();
  }

  function renderSettings() {
    if ($('modal').hidden) return;
    if ($('modalTitle').textContent !== '설정') return;
    var body = '<div class="spread"><span>사운드</span><button class="btn sm" id="setSound">' + (S.settings.muted ? 'OFF' : 'ON') + '</button></div>' +
      '<div class="spread"><span>수동 조준</span><button class="btn sm" id="setAim">' + (aimOn() ? 'ON' : 'OFF') + '</button></div>' +
      '<div class="tiny dim">끄면 습격이 자동 방어로 처리됩니다. 4.2초 타이밍은 그대로 동작합니다.</div>' +
      '<div class="hr"></div>' +
      '<div class="tiny dim">버전 0.9.3 · 웹 프로토타입 (3차 개선)<br>아트·사운드 절차 생성 · ' + esc(C.credit) + '</div>' +
      '<div class="hr"></div>' +
      '<div class="tiny" style="color:var(--red)">데이터 초기화</div>' +
      '<div class="tiny dim">모든 진행 상황이 사라집니다.</div>' +
      '<button class="btn danger wide" id="btnReset">처음부터 다시 시작</button>';
    $('modalBody').innerHTML = body;
    $('setSound').addEventListener('click', function () { setMuted(!S.settings.muted); });
    $('setAim').addEventListener('click', function () { setManualAim(!aimOn()); A.play('click'); });
    $('btnReset').addEventListener('click', function () {
      modal('정말 초기화?', '<div class="tiny">벙커 77의 모든 기록이 삭제됩니다. 되돌릴 수 없습니다.</div>',
        [
          { label: '취소', cls: 'ghost' },
          {
            label: '삭제하고 시작', cls: 'danger', action: function () {
              resetting = true;
              try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
              setTimeout(function () { location.reload(); }, 60);
            }
          }
        ], { dismissible: false });
    });
  }

  function openSettings() {
    modal('설정', '', [{ label: '닫기', cls: 'ghost' }], { dismissible: true });
    renderSettings();
    A.play('click');
  }

  function doMigrate() {
    modal('섹터 이주', '<div class="tiny">벙커 77의 시설과 자원을 정리하고 새 섹터로 이주합니다.<br>' +
      '레벨·스킬·장비는 유지되고, <b style="color:var(--amber)">영구 생산 +' + ((S.prestige + 1) * 25) + '%</b>가 붙습니다.</div>',
      [
        { label: '취소', cls: 'ghost' },
        {
          label: '이주', cls: 'primary', action: function () {
            var ev = [];
            var r = K.migrate(S, Date.now(), ev);
            if (r.ok) {
              handleEvents(ev);
              toast('섹터 이주 완료 · 영구 생산 +' + (r.prestige * 25) + '%', 'up', 'star');
              save();
              setTab('base');
              updateHUD(true);
            }
          }
        }
      ]);
  }

  /* ================= 스프라이트 배우 ================= */
  var ACT = {
    floor: 0, x: 0.52, y: FLOORS[0].y, mode: 'idle', facing: -1, t: 0, frame: 0,
    path: [], idleT: 4, workT: 0,
    luna: { x: 0.45, y: 0.22, blink: 2 }
  };
  var cv, cx, W = 390, H = 640;

  function resizeCanvas() {
    var r = $('scene').getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.imageSmoothingEnabled = false;
  }

  function moveActorTo(floor, x) {
    var ax = ACT.x;
    ACT.path = [];
    if (Math.abs(ACT.y - FLOORS[floor].y) > 0.01) {
      if (Math.abs(ax - LADDER_X) > 0.01) ACT.path.push({ t: 'walk', x: LADDER_X });
      ACT.path.push({ t: 'climb', f: floor });
      ACT.path.push({ t: 'walk', x: Math.max(FLOORS[floor].x0, Math.min(FLOORS[floor].x1, x)) });
    } else {
      ACT.floor = floor;
      ACT.path.push({ t: 'walk', x: Math.max(FLOORS[floor].x0, Math.min(FLOORS[floor].x1, x)) });
    }
    ACT.mode = 'walk';
  }

  function planIdle() {
    var f = Math.floor(Math.random() * FLOORS.length);
    var x = FLOORS[f].x0 + Math.random() * (FLOORS[f].x1 - FLOORS[f].x0);
    moveActorTo(f, x);
    ACT.workT = 4 + Math.random() * 7;
    ACT.idleT = 14 + Math.random() * 12;
  }

  function updateActor(dt) {
    ACT.t += dt;
    var step = ACT.path[0];
    if (step) {
      if (step.t === 'walk') {
        var dx = step.x - ACT.x;
        var sp = 0.085 * dt;
        ACT.facing = dx < 0 ? -1 : 1;
        ACT.mode = 'walk';
        if (Math.abs(dx) <= sp) { ACT.x = step.x; ACT.path.shift(); }
        else ACT.x += dx > 0 ? sp : -sp;
      } else if (step.t === 'climb') {
        var ty = FLOORS[step.f].y;
        var dy = ty - ACT.y;
        var sp2 = 0.10 * dt;
        ACT.mode = 'climb';
        ACT.x += (LADDER_X - ACT.x) * Math.min(1, dt * 8);
        if (Math.abs(dy) <= sp2) { ACT.y = ty; ACT.floor = step.f; ACT.path.shift(); }
        else ACT.y += dy > 0 ? sp2 : -sp2;
      }
      if (!ACT.path.length) {
        ACT.mode = 'work';
        ACT.idleT = Math.min(ACT.idleT, ACT.workT || 5);
      }
    } else {
      if (ACT.idleT > 0) {
        ACT.idleT -= dt;
        if (ACT.mode === 'work' && ACT.idleT <= 0) ACT.mode = 'idle';
      } else {
        planIdle();
      }
    }
    /* 루나 */
    var tx = Math.max(0.09, Math.min(0.94, ACT.x + 0.108)), ty = ACT.y - 0.082;
    ACT.luna.x += (tx - ACT.luna.x) * Math.min(1, dt * 3.2);
    ACT.luna.y += (ty - ACT.luna.y) * Math.min(1, dt * 3.2);
    ACT.luna.blink -= dt;
    if (ACT.luna.blink < -0.18) ACT.luna.blink = 2.5 + Math.random() * 3;
  }

  var KAI_FRAMES = ['idle', 'walkA', 'walkB', 'climb', 'workA', 'workB'];
  var KAI_PRELOADED = null;

  function preloadSprites() {
    if (KAI_PRELOADED) return;
    KAI_PRELOADED = SP.build();
    /* 첫 장이 늦게 떠도 이후 프레임은 캐시에서 즉시 그려지도록 미리 요청 */
    KAI_FRAMES.forEach(function (k) {
      var s = KAI_PRELOADED.kai[k];
      if (s && s.img.decode) s.img.decode().catch(function () {});
    });
    ['open', 'blink'].forEach(function (k) {
      var s = KAI_PRELOADED.luna[k];
      if (s && s.img.decode) s.img.decode().catch(function () {});
    });
  }

  /* 발밑 타원 그림자 */
  function drawShadow(x, y) {
    cx.save();
    cx.translate(Math.round(x), Math.round(y) + 1);
    cx.scale(1, 0.34);
    var g = cx.createRadialGradient(0, 0, 0, 0, 0, 15);
    g.addColorStop(0, 'rgba(0,0,0,.55)');
    g.addColorStop(0.6, 'rgba(0,0,0,.26)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g;
    cx.beginPath();
    cx.arc(0, 0, 15, 0, Math.PI * 2);
    cx.fill();
    cx.restore();
  }

  function drawActors(dt) {
    if (!cx || !SP.sheets) return;
    cx.clearRect(0, 0, W, H);
    var sheets = SP.sheets;
    var walking = ACT.mode === 'walk';
    var sp;
    if (walking) sp = (Math.floor(ACT.t * 8) % 2) ? sheets.kai.walkA : sheets.kai.walkB;
    else if (ACT.mode === 'climb') sp = sheets.kai.climb;
    else if (ACT.mode === 'work') sp = sheets.kai.workA;
    else sp = sheets.kai.idle;
    if (!sp || !sp.ready()) return;
    var img = sp.img;
    var iw = img.naturalWidth, ih = img.naturalHeight;

    /* 걷기 바운스 / 대기 숨쉬기 / 작업 리듬 / 사다리 오르내림 */
    var off = 0;
    if (walking) off = -Math.abs(Math.sin(ACT.t * 8 * Math.PI)) * 1.5;
    else if (ACT.mode === 'climb') off = Math.sin(ACT.t * 9) * 1.2;
    else if (ACT.mode === 'work') off = Math.sin(ACT.t * 4.5) > 0 ? -1 : 0;
    else off = Math.sin(ACT.t * 2.2) > 0.85 ? -1 : 0;

    var x = ACT.x * W, y = ACT.y * H + off;
    if (ACT.mode !== 'climb') drawShadow(x, ACT.y * H);

    var dx = Math.round(x - sp.ax), dy = Math.round(y - sp.ay);
    cx.save();
    cx.translate(dx, dy);
    if (ACT.facing > 0) cx.scale(-1, 1);
    cx.drawImage(img, 0, 0, iw, ih);
    cx.restore();

    /* 작업 스파크 (구조물 쪽 손끝) */
    if (ACT.mode === 'work' && Math.random() < 0.25) {
      cx.fillStyle = Math.random() < 0.5 ? '#ffb454' : '#fff2c8';
      var sx = x + (ACT.facing > 0 ? -1 : 1) * (iw * 0.34) + (Math.random() * 8 - 4);
      var sy = y - ih * 0.35 + (Math.random() * 8 - 4);
      cx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
    }

    /* 루나 */
    var li = ACT.luna.blink < 0 ? sheets.luna.blink : sheets.luna.open;
    var lx = ACT.luna.x * W, ly = ACT.luna.y * H + Math.sin(ACT.t * 2.4) * 3;
    var lw = li.ready() ? li.img.naturalWidth : 45;
    var lh = li.ready() ? li.img.naturalHeight : 40;
    /* 글로우를 먼저 깔고 드론을 얹는다 */
    var g = cx.createRadialGradient(lx, ly, 1, lx, ly, lw * 0.95);
    g.addColorStop(0, 'rgba(79,240,224,.20)');
    g.addColorStop(1, 'rgba(79,240,224,0)');
    cx.fillStyle = g;
    cx.fillRect(lx - lw, ly - lw, lw * 2, lw * 2);
    if (li.ready()) {
      cx.save();
      cx.globalAlpha = 0.97;
      cx.drawImage(li.img, Math.round(lx - lw / 2), Math.round(ly - lh / 2), lw, lh);
      cx.restore();
    }
  }

  /* ================= 메인 루프 ================= */
  var lastFrame = 0;
  function loop(ts) {
    var now = Date.now();
    var dt = lastFrame ? Math.min(2.5, (ts - lastFrame) / 1000) : 0.016;
    lastFrame = ts;
    if (dt > 0) {
      var ev = K.step(S, dt, now, Math.random, false);
      if (ev.length) handleEvents(ev);
      /* 탐색 타이머 갱신 */
      if (sheetOpen && tab === 'exp') {
        var leftEl = $('expLeft');
        if (leftEl && S.exp.zone) leftEl.textContent = tsec((S.exp.end - now) / 1000) + ' 남음';
        var prog = document.querySelector('#sheetBody .prog > i');
        var progTxt = document.querySelector('#sheetBody .prog > span');
        if (prog && S.exp.zone) {
          var left = (S.exp.end - now) / 1000;
          var p = 100 - pct(left, S.exp.dur);
          prog.style.width = p.toFixed(1) + '%';
          if (progTxt) progTxt.textContent = Math.floor(p) + '%';
        }
      }
      updateActor(dt);
      drawActors(dt);
      updateHUD(false);
    }
    requestAnimationFrame(loop);
  }

  /* ================= 초기화 ================= */
  function init() {
    S = load();
    if (S.settings.manualAim === undefined) S.settings.manualAim = true;
    cv = $('actors');
    cx = cv.getContext('2d');
    preloadSprites();

    buildVitals();
    buildResbar();
    buildFloors();
    resizeCanvas();
    syncDock();
    A.setMuted(!!S.settings.muted);
    $('btnMute').innerHTML = ico(S.settings.muted ? 'mute' : 'sound');
    $('btnMute').classList.toggle('muted', !!S.settings.muted);
    /* 오프라인 정산 전에 save()를 부르지 않도록 버튼 상태만 직접 반영 */
    var aimBtn = $('btnAim');
    aimBtn.innerHTML = ico('aim');
    aimBtn.classList.toggle('on', aimOn());
    aimBtn.classList.toggle('off', !aimOn());
    aimBtn.setAttribute('aria-pressed', aimOn() ? 'true' : 'false');
    aimBtn.title = aimOn() ? '수동 조준 ON' : '수동 조준 OFF (자동 방어)';
    lastMood = '';
    syncMood();

    /* 첫 실행 */
    if (!S.flags.seenBoot) {
      S.flags.seenBoot = 1;
      K.pushLog(S, 'luna', C.luna.boot[0], 'story');
      K.pushLog(S, 'kai', '루나. 6년 만이네.', 'story');
      for (var i = 0; i < C.chapters[0].intro.length; i++) {
        K.pushLog(S, C.chapters[0].intro[i].who, C.chapters[0].intro[i].text, 'story');
      }
      setTimeout(function () { showChapterIntro(C.chapters[0]); }, 700);
    }

    /* 오프라인 정산 */
    var rep = null;
    try { rep = K.offline(S, Date.now(), Math.random); } catch (e) { rep = null; }
    S.last = Date.now();
    lastTick = Date.now();

    updateHUD(true);
    renderSheet();
    setTab('base');
    if (window.innerWidth < 900) closeSheet();

    if (rep && rep.seconds > 60) setTimeout(function () { showOffline(rep); }, 900);
    else if (S.expChoice) {
      var pendingEvt = null;
      for (var ei = 0; ei < C.expEvents.length; ei++) if (C.expEvents[ei].id === S.expChoice) pendingEvt = C.expEvents[ei];
      if (pendingEvt) { S.expChoiceData = pendingEvt; setTimeout(function () { queueChoice(pendingEvt); }, 1200); }
    }

    setTimeout(function () {
      $('boot').classList.add('gone');
      setTimeout(function () { $('boot').style.display = 'none'; }, 500);
    }, 550);

    /* 이벤트 */
    document.addEventListener('pointerdown', unlockAudio, { once: true });
    $('tabs').addEventListener('click', function (e) {
      var b = e.target.closest('.tab');
      if (!b) return;
      unlockAudio();
      setTab(b.getAttribute('data-tab'));
      A.play('click');
    });
    $('sheetBody').addEventListener('click', onSheetClick);
    $('sheetClose').addEventListener('click', function () { closeSheet(); A.play('click'); });
    $('sheetBg').addEventListener('click', function () { closeSheet(); });
    $('sheetGrip').addEventListener('click', function () { closeSheet(); });
    $('goalBar').addEventListener('click', function () { setTab('log'); openSheet(); });
    $('idcard').addEventListener('click', function () { setTab('up'); openSheet(); });
    $('btnMute').addEventListener('click', function () { unlockAudio(); setMuted(!S.settings.muted); A.play('click'); });
    $('btnAim').addEventListener('click', function () {
      unlockAudio();
      setManualAim(!aimOn());
      A.play('click');
      toast(aimOn() ? '수동 조준 ON — 경보 시 직접 발사' : '수동 조준 OFF — 자동 방어로 처리', '', 'shield');
    });
    $('btnMenu').addEventListener('click', openSettings);
    $('modalX').addEventListener('click', closeModal);
    document.querySelectorAll('#tabs .tab').forEach(function (b) {
      var d = document.createElement('span');
      d.className = 'dot';
      d.style.display = 'none';
      b.appendChild(d);
    });
    $('btnBoost').addEventListener('click', function () { unlockAudio(); doBoost(); });
    $('btnSupply').addEventListener('click', function () { unlockAudio(); doSupply(); });

    window.addEventListener('resize', function () { resizeCanvas(); syncDock(); });
    window.addEventListener('orientationchange', function () { setTimeout(function () { resizeCanvas(); syncDock(); }, 250); });
    bindSheetDrag();

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { save(); }
      else {
        var now = Date.now();
        var gap = (now - S.last) / 1000;
        if (gap > 30) {
          var r2 = K.offline(S, now, Math.random);
          if (r2 && r2.seconds > 60) showOffline(r2);
          updateHUD(true);
          renderSheet();
        }
        lastFrame = 0;
      }
    });
    window.addEventListener('pagehide', save);
    setInterval(save, 6000);

    requestAnimationFrame(loop);

    /* 개발용 훅 */
    window.__CSG = {
      S: S, K: K, C: C, save: save, setTab: setTab, openSheet: openSheet, closeSheet: closeSheet,
      showChoice: showChoice, roomFx: renderRoomFx, strike: fireRaid, raidGame: showRaidGame,
      phase2: function (ms) { raidPhase2(Date.now() + (ms || 3000)); },
      upgrade: function (uid) { var ev = []; var r = K.upItem(S, uid, ev); handleEvents(ev); save(); renderSheet(); updateHUD(true); return r; },
      refresh: function () { updateHUD(true); renderSheet(); }
    };
  }

  /* 스타일: 흔들림 */
  var st = document.createElement('style');
  st.textContent = '@keyframes critshake{0%{transform:translate(0,0)}33%{transform:translate(-3px,2px)}66%{transform:translate(3px,-2px)}100%{transform:translate(0,0)}}';
  document.head.appendChild(st);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
