/* 네온 아포칼립스: 벙커 77 — 시뮬레이션 코어 (DOM 없이 동작) */
(function (root) {
  'use strict';

  var C = root.CSG_CONTENT;
  if (!C) throw new Error('content.js must load before core.js');

  var SAVE_VERSION = 5;

  /* ---------- helpers ---------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function ri(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function rnd(rng, a, b) { return a + rng() * (b - a); }
  function round1(v) { return Math.round(v * 10) / 10; }
  function round2(v) { return Math.round(v * 100) / 100; }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }

  function zoneById(id) {
    for (var i = 0; i < C.zones.length; i++) if (C.zones[i].id === id) return C.zones[i];
    return null;
  }
  function facById(id) {
    for (var i = 0; i < C.facilities.length; i++) if (C.facilities[i].id === id) return C.facilities[i];
    return null;
  }
  function chapter(n) { return C.chapters[n - 1] || null; }

  /* ---------- new state ---------- */
  function newState(now) {
    var s = {
      v: SAVE_VERSION,
      born: now || Date.now(),
      last: now || Date.now(),
      t: 0,            /* 경과 초 */
      day: 1, dayT: 0,
      res: {},
      earned: { scrap: 0, cell: 0, ration: 0, chip: 0, core: 0 },
      hp: C.start.hp,
      bat: C.start.bat,
      pur: C.start.pur,
      fac: { drone: 0, gen: 0, filter: 0, turret: 0, cyber: 0 },
      kai: { lv: 1, xp: 0, sp: 0, skill: { instinct: 0, scav: 0, arm: 0 } },
      inv: [],
      eq: { weapon: null, armor: null, module: null },
      exp: { zone: null, start: 0, end: 0, dur: 0 },
      chap: 1,
      cnt: { exp: 0, raids: 0, raidsWon: 0, raidsSurvived: 0, deaths: 0, zone: {}, items: 0, crits: 0, choice: 0 },
      raidNext: 130,
      raidAlert: 0,
      log: [],
      uid: 1,
      ending: false,
      prestige: 0,
      buff: { mult: 1, until: 0 },
      adCd: { supply: 0 },
      flags: {},
      stats: { deaths: 0, bestDay: 1 }
      , snap: { raids: 0 }
      , expChoice: null           /* 대기 중인 탐색 선택지 이벤트 id */
      , expChoiceData: null       /* 표시용 이벤트 객체 */
      , mission: { date: '', list: [] }
      , raid: { strike: 0, boss: 0, stage: 0 }  /* 이번 경보 상태: 정예 여부·2단 단계 */
      , expChoiceZone: null        /* 선택지가 발생한 구역(보상 배율용) */
    };
    var k;
    for (k in C.start) {
      if (k === 'hp' || k === 'bat' || k === 'pur') continue;
      s.res[k] = C.start[k];
      s.earned[k] = 0;
    }
    for (var i = 0; i < C.zones.length; i++) s.cnt.zone[C.zones[i].id] = 0;
    return s;
  }

  /* ---------- derived numbers ---------- */
  /* 장비 실효 스탯: 강화 +N 1단계당 +12% */
  function itemStats(it) {
    var out = {}, plus = it.plus || 0;
    var m = 1 + (C.upgrade.per * plus);
    for (var k in it.stats) {
      out[k] = it.stats[k] < 0 ? Math.round(it.stats[k] * m) : Math.max(1, Math.round(it.stats[k] * m));
    }
    return out;
  }
  function itemScore(it) {
    var st = itemStats(it);
    return Math.round(((st.atk || 0) * 1.0 + (st.hp || 0) * 0.35 + (st.def || 0) * 1.2 +
      (st.prod || 0) * 1.4 + (st.luck || 0) * 0.9 + (st.spd || 0) * 1.0) * 10) / 10;
  }

  function equipStats(s) {
    var out = { atk: 0, hp: 0, def: 0, prod: 0, luck: 0, spd: 0 };
    for (var slot in s.eq) {
      var uid = s.eq[slot];
      if (!uid) continue;
      var it = findItem(s, uid);
      if (!it) continue;
      var st = itemStats(it);
      for (var k in st) out[k] = (out[k] || 0) + st[k];
    }
    return out;
  }

  function findItem(s, uid) {
    for (var i = 0; i < s.inv.length; i++) if (s.inv[i].uid === uid) return s.inv[i];
    return null;
  }

  function derived(s) {
    var f = s.fac, sk = s.kai.skill, eq = equipStats(s);
    var batF = 0.6 + 0.4 * clamp(s.bat / 100, 0, 1);
    var prodMult = (1 + f.cyber * 0.06) * (1 + s.prestige * 0.25) * (1 + eq.prod / 100) * batF * (s.buff && s.buff.mult ? s.buff.mult : 1);
    var hpMax = Math.round(100 + (s.kai.lv - 1) * 4 + f.cyber * 5 + sk.instinct * 12 + eq.hp);
    var batMax = 100 + f.gen * 8;
    var def = Math.min(85, f.turret * 6 + f.cyber * 2 + sk.arm * 6 + eq.def);
    /* 시설 시너지: 서로 다른 시설을 같이 올릴 때 추가 보너스 */
    var syn = {
      genDrone: 1 + f.gen * 0.015,     /* 발전기 → 드론 고철 생산 */
      droneCell: 1 + f.drone * 0.010,  /* 드론 → 네온셀 생산 */
      filterWater: 1 + f.filter * 0.015 /* 필터 → 배급 생산·회복 */
    };
    /* 배급은 공업 생산 배율의 영향을 받지 않는다. 필터·전력·이주만. */
    var ratMult = syn.filterWater * batF * (1 + (s.prestige || 0) * 0.15);
    return {
      rates: {
        scrap: (0.42 + f.drone * 0.30) * prodMult * syn.genDrone,
        cell: (0.09 + f.gen * 0.06) * prodMult * syn.droneCell,
        ration: (0.0015 + f.filter * 0.0015) * ratMult
      },
      syn: syn,
      healMult: syn.filterWater,
      prodMult: prodMult,
      hpMax: hpMax,
      batMax: batMax,
      def: def,
      batDrain: Math.max(0.05, 0.075 + 0.004 * (f.drone + f.turret) - f.gen * 0.005),
      purRate: -(0.06 + s.day * 0.002) * (1 - Math.min(0.55, f.filter * 0.055)),
      hpDrain: 0.028 - sk.instinct * 0.008,
      eq: eq
    };
  }

  function xpNeed(lv) { return Math.round(40 + 30 * (lv - 1) + 10 * Math.pow(lv - 1, 1.7)); }

  function facilityCost(s, id) {
    var f = facById(id);
    var lv = s.fac[id] || 0;
    var out = {};
    for (var k in f.base) {
      var base = f.base[k], g = (f.growth && f.growth[k]) || 1.5;
      if (k === 'chip') out[k] = Math.floor(base + lv * 0.9);
      else out[k] = Math.floor(base * Math.pow(g, lv));
    }
    return out;
  }

  function canAfford(s, cost) {
    for (var k in cost) if ((s.res[k] || 0) < cost[k]) return false;
    return true;
  }

  /* ---------- logging ---------- */
  function pushLog(s, who, text, kind) {
    s.log.push({ d: s.day, who: who, text: text, kind: kind || 'luna' });
    if (s.log.length > 60) s.log.shift();
  }

  function emit(ev, type, data) {
    var o = { type: type };
    if (data) for (var k in data) o[k] = data[k];
    ev.push(o);
    return o;
  }

  /* ---------- 일일 미션 ---------- */
  function dayKey(now) {
    var d = new Date(now || Date.now());
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function seedOf(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function ensureMissions(s, now) {
    var key = dayKey(now);
    if (s.mission && s.mission.date === key && s.mission.list && s.mission.list.length) return false;
    var seed = seedOf(key + '|' + (s.prestige || 0));
    var pool = C.missions.slice();
    var list = [];
    for (var n = 0; n < 3 && pool.length; n++) {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      var idx = seed % pool.length;
      var def = pool.splice(idx, 1)[0];
      list.push({ id: def.id, n: def.n, cur: 0, claimed: false });
    }
    s.mission = { date: key, list: list };
    return true;
  }
  function missionDef(id) {
    for (var i = 0; i < C.missions.length; i++) if (C.missions[i].id === id) return C.missions[i];
    return null;
  }
  function missionProgress(s, type, amount) {
    if (!s.mission || !s.mission.list) return;
    for (var i = 0; i < s.mission.list.length; i++) {
      var m = s.mission.list[i];
      var def = missionDef(m.id);
      if (!def || def.type !== type || m.claimed) continue;
      m.cur = Math.min(m.n, m.cur + (amount || 1));
    }
  }
  function missionState(s, now) {
    ensureMissions(s, now);
    var out = [];
    var mult = missionScaleOf(s);
    for (var i = 0; i < s.mission.list.length; i++) {
      var m = s.mission.list[i], def = missionDef(m.id);
      if (!def) continue;
      out.push({
        id: m.id, name: def.name, desc: def.desc, n: m.n, cur: m.cur,
        done: m.cur >= m.n, claimed: m.claimed,
        reward: scaleReward(def.reward, mult),
        xp: Math.max(1, Math.round((def.xp || 0) * (1 + (mult - 1) * 0.6))), mult: mult
      });
    }
    return out;
  }
  function missionsClaimed(s, now) {
    ensureMissions(s, now);
    var n = 0;
    for (var i = 0; i < s.mission.list.length; i++) if (s.mission.list[i].claimed) n++;
    return n;
  }
  /* 일일 미션 보상 스케일링: DAY·레벨에 비례 (최대 4배) */
  function missionScaleOf(s) {
    return Math.min(4, 1 + Math.max(0, (s.day || 1) - 1) * 0.05 + Math.max(0, (s.kai ? s.kai.lv : 1) - 1) * 0.04);
  }
  function scaleReward(rew, m) {
    var out = {};
    for (var k in rew) out[k] = Math.max(1, Math.round(rew[k] * m));
    return out;
  }
  function claimMission(s, id, ev, rng, now) {
    ensureMissions(s, now || Date.now());
    for (var i = 0; i < s.mission.list.length; i++) {
      var m = s.mission.list[i];
      if (m.id !== id) continue;
      if (m.claimed) return { ok: false, reason: '이미 수령' };
      if (m.cur < m.n) return { ok: false, reason: '미완료' };
      var def = missionDef(id);
      m.claimed = true;
      var mult = missionScaleOf(s);
      var rw = scaleReward(def.reward, mult);
      var xpGain = Math.max(1, Math.round((def.xp || 0) * (1 + (mult - 1) * 0.6)));
      for (var k in rw) addRes(s, k, rw[k]);
      grantXp(s, xpGain, ev, rng);
      if (ev) emit(ev, 'mission', { id: id, reward: rw, xp: xpGain, mult: mult, name: def.name });
      return { ok: true, reward: rw, xp: xpGain, mult: mult };
    }
    return { ok: false, reason: '없는 임무' };
  }

  /* ---------- mutation ---------- */
  function addRes(s, key, amount) {
    s.res[key] = (s.res[key] || 0) + amount;
    if (s.earned[key] !== undefined) s.earned[key] += Math.max(0, amount);
  }

  function grantXp(s, amount, ev, rng) {
    s.kai.xp += amount;
    while (s.kai.xp >= xpNeed(s.kai.lv)) {
      s.kai.xp -= xpNeed(s.kai.lv);
      var d0 = derived(s).hpMax;
      s.kai.lv += 1;
      s.kai.sp += 1;
      var d1 = derived(s).hpMax;
      s.hp = Math.min(d1, s.hp + (d1 - d0) + 7);
      if (ev) {
        emit(ev, 'level', { lv: s.kai.lv });
        emit(ev, 'luna', { text: pick(rng || Math.random, C.luna.levelUp) });
      }
    }
  }

  /* ---------- actions ---------- */
  function buyFacility(s, id, ev, rng) {
    ev = ev || [];
    var f = facById(id);
    if (!f) return { ok: false, reason: '없는 시설' };
    var lv = s.fac[id] || 0;
    if (lv >= f.max) return { ok: false, reason: '최대 레벨' };
    var cost = facilityCost(s, id);
    if (!canAfford(s, cost)) return { ok: false, reason: '자원 부족' };
    for (var k in cost) s.res[k] -= cost[k];
    var before = derived(s).hpMax;
    s.fac[id] = lv + 1;
    var after = derived(s).hpMax;
    if (after > before) s.hp = Math.min(after, s.hp + (after - before));
    missionProgress(s, 'buy', 1);
    emit(ev, 'buy', { id: id, lv: lv + 1 });
    if (id === 'turret') emit(ev, 'luna', { text: '터렛 각도 조정 완료. 이제 좀 버텨줄 거야.' });
    return { ok: true, cost: cost, lv: lv + 1 };
  }

  /* 응급 배급 */
  function actionFeed(s, ev) {
    ev = ev || [];
    if (s.res.ration < 1) return { ok: false, reason: '배급 없음' };
    if (s.hp >= derived(s).hpMax - 0.5) return { ok: false, reason: '체력 최대' };
    s.res.ration -= 1;
    var dd = derived(s);
    var heal = Math.min(dd.hpMax - s.hp, Math.max(16, dd.hpMax * 0.2) * dd.healMult);
    s.hp += heal;
    s.pur = Math.min(100, s.pur + 3);
    emit(ev, 'heal', { hp: Math.round(heal) });
    return { ok: true, hp: heal };
  }

  /* 발전기 수동 가동 */
  function actionRepair(s, ev) {
    ev = ev || [];
    if (s.res.scrap < 3) return { ok: false, reason: '고철 부족' };
    var d = derived(s);
    if (s.bat >= d.batMax - 0.5) return { ok: false, reason: '전력 최대' };
    s.res.scrap -= 3;
    var gain = Math.min(d.batMax - s.bat, 25 + s.fac.gen * 2);
    s.bat += gain;
    emit(ev, 'repair', { bat: Math.round(gain) });
    return { ok: true, bat: gain };
  }

  /* 필터 정화 */
  function actionPurge(s, ev) {
    ev = ev || [];
    if (s.res.scrap < 2 || s.res.cell < 1) return { ok: false, reason: '자원 부족' };
    if (s.pur >= 99.5) return { ok: false, reason: '정화 최대' };
    s.res.scrap -= 2; s.res.cell -= 1;
    var gain = Math.min(100 - s.pur, 26 + s.fac.filter * 2);
    s.pur += gain;
    emit(ev, 'purge', { pur: Math.round(gain) });
    return { ok: true, pur: gain };
  }

  /* 비상 배급 합성: 고철을 태워 배급 1개로 (생산이 아니라 손실 교환) */
  function tradeCost(s) { return 60 + Math.floor((s.day || 1) * 4); }
  function actionTrade(s, ev) {
    ev = ev || [];
    var cost = tradeCost(s);
    if (s.res.scrap < cost) return { ok: false, reason: '고철 부족 (' + cost + ')' };
    s.res.scrap -= cost;
    addRes(s, 'ration', 1);
    emit(ev, 'trade', { cost: cost });
    return { ok: true, cost: cost };
  }

  /* ---------- 장비 ---------- */
  function rollStats(slot, rar, rng) {
    var j = 0.85 + rng() * 0.3;
    var st = {};
    if (slot === 'weapon') {
      st.atk = Math.max(2, Math.round((3 + 3.2 * rar) * j));
      st.spd = Math.max(1, Math.round((2 + 2.2 * rar) * j));
    } else if (slot === 'armor') {
      st.hp = Math.max(5, Math.round((8 + 11 * rar) * j));
      st.def = Math.max(1, Math.round((2 + 2.2 * rar) * j));
    } else {
      st.prod = Math.max(2, Math.round((2 + 2.6 * rar) * j));
      st.luck = Math.max(2, Math.round((3 + 3 * rar) * j));
    }
    return st;
  }

  function rollItem(s, tier, rng) {
    rng = rng || Math.random;
    var table = {
      1: [70, 24, 5, 1],
      2: [55, 32, 11, 2],
      3: [42, 36, 18, 4],
      4: [30, 38, 24, 8],
      5: [18, 36, 32, 14]
    };
    var w = table[clamp(tier, 1, 5) || 1];
    var roll = rng() * 100, rar = 1, acc = 0;
    for (var i = 0; i < 4; i++) { acc += w[i]; if (roll < acc) { rar = i + 1; break; } }
    var slots = ['weapon', 'armor', 'module'];
    var slot = slots[Math.floor(rng() * 3) % 3];
    var base = C.bases[slot][Math.floor(rng() * C.bases[slot].length) % C.bases[slot].length];
    var pre = C.prefixes[rar][Math.floor(rng() * C.prefixes[rar].length) % C.prefixes[rar].length];
    var it = {
      uid: 'i' + (s.uid++), slot: slot, tier: rar, name: pre + ' ' + base.name,
      flavor: base.flavor, stats: rollStats(slot, rar, rng), plus: 0, rolls: 0
    };
    it.score = itemScore(it);
    return it;
  }

  function addItem(s, item, ev) {
    s.cnt.items++;
    missionProgress(s, 'item', 1);
    var worst = -1, worstScore = Infinity;
    for (var i = 0; i < s.inv.length; i++) {
      if (s.inv[i].score < worstScore && !isEquipped(s, s.inv[i].uid)) { worstScore = s.inv[i].score; worst = i; }
    }
    if (s.inv.length >= 16 && worst >= 0 && item.score > worstScore) {
      var sold = s.inv.splice(worst, 1)[0];
      addRes(s, 'scrap', 4 * sold.tier);
      if (ev) emit(ev, 'autoSell', { name: sold.name, scrap: 4 * sold.tier });
    }
    s.inv.push(item);
    if (s.inv.length > 20) s.inv.shift();
    if (ev) emit(ev, 'item', { item: item });
    return item;
  }

  function isEquipped(s, uid) {
    return s.eq.weapon === uid || s.eq.armor === uid || s.eq.module === uid;
  }

  function equipItem(s, uid, ev) {
    var it = findItem(s, uid);
    if (!it) return { ok: false };
    var before = derived(s).hpMax;
    s.eq[it.slot] = uid;
    var after = derived(s).hpMax;
    if (after > before) s.hp = Math.min(after, s.hp + (after - before));
    if (s.hp > after) s.hp = after;
    if (ev) emit(ev, 'equip', { item: it });
    return { ok: true };
  }

  function sellItem(s, uid, ev) {
    for (var i = 0; i < s.inv.length; i++) {
      if (s.inv[i].uid === uid) {
        var it = s.inv.splice(i, 1)[0];
        if (s.eq[it.slot] === uid) s.eq[it.slot] = null;
        addRes(s, 'scrap', 3 * it.tier);
        if (ev) emit(ev, 'sell', { item: it, scrap: 3 * it.tier });
        return { ok: true };
      }
    }
    return { ok: false };
  }

  /* ---------- 장비 강화·옵션 리롤 (3차: 후반 고철·네온셀 소비처) ---------- */
  function upgradeCost(s, it) {
    var p = it.plus || 0, t = it.tier || 1, U = C.upgrade;
    return {
      scrap: Math.round((U.scrapBase + U.scrapPerTier * t) * Math.pow(U.scrapGrowth, p)),
      cell: Math.max(1, Math.round((U.cellBase + U.cellPerTier * t) * Math.pow(U.cellGrowth, p)))
    };
  }
  function rerollCost(s, it) {
    var n = it.rolls || 0, t = it.tier || 1, U = C.upgrade;
    return { cell: Math.max(1, Math.round((U.rerollBase + U.rerollPerTier * t) * Math.pow(U.rerollGrowth, n))) };
  }
  function upItem(s, uid, ev) {
    var it = findItem(s, uid);
    if (!it) return { ok: false, reason: '없는 장비' };
    var plus = it.plus || 0;
    if (plus >= C.upgrade.max) return { ok: false, reason: '최대 강화' };
    var cost = upgradeCost(s, it);
    if (!canAfford(s, cost)) return { ok: false, reason: '자원 부족' };
    for (var k in cost) s.res[k] -= cost[k];
    var before = derived(s).hpMax;
    it.plus = plus + 1;
    it.score = itemScore(it);
    var after = derived(s).hpMax;
    if (after > before) s.hp = Math.min(after, s.hp + (after - before));
    if (ev) emit(ev, 'upitem', { item: it, plus: it.plus, cost: cost });
    return { ok: true, plus: it.plus, cost: cost, item: it };
  }
  function rerollItem(s, uid, ev, rng) {
    rng = rng || Math.random;
    var it = findItem(s, uid);
    if (!it) return { ok: false, reason: '없는 장비' };
    if ((it.rolls || 0) >= C.upgrade.rerollMax) return { ok: false, reason: '리롤 한도' };
    var cost = rerollCost(s, it);
    if (!canAfford(s, cost)) return { ok: false, reason: '자원 부족' };
    for (var k in cost) s.res[k] -= cost[k];
    var before = derived(s).hpMax, oldScore = it.score, oldStats = JSON.stringify(it.stats);
    for (var tries = 0; tries < 5; tries++) {
      it.stats = rollStats(it.slot, it.tier, rng);
      if (JSON.stringify(it.stats) !== oldStats) break;   /* 같은 수치만 다시 나오면 재추첨 */
    }
    it.rolls = (it.rolls || 0) + 1;
    it.score = itemScore(it);
    var after = derived(s).hpMax;
    if (after > before) s.hp = Math.min(after, s.hp + (after - before));
    if (s.hp > after) s.hp = after;
    if (ev) emit(ev, 'reroll', { item: it, before: oldScore, after: it.score, cost: cost });
    return { ok: true, item: it, before: oldScore, after: it.score, cost: cost };
  }

  function upSkill(s, id, ev) {
    var sk = s.kai.skill;
    if (!(id in sk)) return { ok: false };
    if (sk[id] >= 5) return { ok: false, reason: '최대' };
    if (s.kai.sp < 1) return { ok: false, reason: '스킬 포인트 없음' };
    var before = derived(s).hpMax;
    s.kai.sp -= 1;
    sk[id] += 1;
    var after = derived(s).hpMax;
    if (after > before) s.hp = Math.min(after, s.hp + (after - before));
    if (ev) emit(ev, 'skill', { id: id, lv: sk[id] });
    return { ok: true };
  }

  /* ---------- 탐색 ---------- */
  function expDuration(s, z) {
    var speed = 1 + s.kai.skill.scav * 0.06 + equipStats(s).spd / 100;
    return Math.max(6, z.dur / speed);
  }

  function startExp(s, zoneId, now, ev) {
    ev = ev || [];
    if (s.exp.zone) return { ok: false, reason: '이미 탐색 중' };
    var z = zoneById(zoneId);
    if (!z) return { ok: false, reason: '없는 구역' };
    if (s.chap < z.unlockChapter) return { ok: false, reason: '잠긴 구역' };
    if (s.hp <= 12) return { ok: false, reason: '체력 부족' };
    var cost = z.rationCost || 0;
    if (cost > 0 && s.res.ration < cost) return { ok: false, reason: '배급 부족 (필요 ' + cost + ')' };
    if (cost > 0) s.res.ration -= cost;
    var dur = expDuration(s, z);
    s.exp = { zone: zoneId, start: now, end: now + dur * 1000, dur: dur };
    s.cnt.exp++;
    missionProgress(s, 'exp', 1);
    s.expChoice = null;
    s.expChoiceData = null;
    s.expChoiceZone = null;
    if (ev) {
      emit(ev, 'expStart', { zone: zoneId, endsAt: s.exp.end, dur: dur, cost: cost });
      emit(ev, 'luna', { text: pick(Math.random, C.luna.expStart) });
    }
    return { ok: true, dur: dur };
  }

  function resolveExp(s, now, ev, rng) {
    ev = ev || []; rng = rng || Math.random;
    var z = zoneById(s.exp.zone);
    s.exp = { zone: null, start: 0, end: 0, dur: 0 };
    if (!z) return;
    s.cnt.zone[z.id] = (s.cnt.zone[z.id] || 0) + 1;
    var d = derived(s);
    var mult = (1 + s.fac.cyber * 0.04) * (1 + s.kai.skill.scav * 0.10) * (1 + d.eq.luck / 200);
    var gained = {};
    for (var key in z.loot) {
      var rngv = z.loot[key];
      var amount;
      if (rngv[0] === 0 && rngv[1] <= 1) {
        var baseChance = (z.chance && z.chance[key]) || (key === 'core' ? 0.42 : 0.35);
        amount = rng() < baseChance * mult ? 1 : 0;
      } else {
        amount = Math.round(rnd(rng, rngv[0], rngv[1]));
      }
      if (amount > 0) { addRes(s, key, amount); gained[key] = amount; }
    }
    var hpDmg = 0;
    if (z.hp && z.hp[1] > 0) {
      hpDmg = Math.round(rnd(rng, z.hp[0], z.hp[1]) * (1 - d.def / 220));
      if (hpDmg > 0) s.hp -= hpDmg;
    }
    grantXp(s, Math.round(z.xp * (1 + s.fac.cyber * 0.05)), ev, rng);
    var item = null;
    var chance = z.itemChance * (1 + d.eq.luck / 100 + s.kai.skill.arm * 0.08);
    if (rng() < chance) {
      item = rollItem(s, z.tier + (rng() < 0.12 ? 1 : 0), rng);
      addItem(s, item, ev);
    }
    if (ev) {
      emit(ev, 'expDone', {
        zone: z.id, zoneName: z.name, gained: gained, item: item, hpDmg: hpDmg,
        text: pick(rng, z.events), xp: Math.round(z.xp * (1 + s.fac.cyber * 0.05))
      });
      emit(ev, 'luna', { text: pick(rng, C.luna.expDone) });
    }
    /* 갈림길 이벤트: 확률로 2지선다 선택지 생성 (선택은 UI/플레이어가 결정) */
    var cc = (z.choiceChance !== undefined ? z.choiceChance : C.choiceChance);
    if (s.hp > 0 && !s.expChoice && rng() < cc) {
      var evt = pick(rng, C.expEvents);
      s.expChoice = evt.id;
      s.expChoiceData = evt;
      s.expChoiceZone = z.id;
      if (ev) {
        emit(ev, 'expChoice', { event: evt, scale: choiceScale(s, z) });
        emit(ev, 'luna', { text: pick(rng, C.luna.choice) });
      }
    }
    if (s.hp <= 0) killSurvivor(s, ev, rng);
    return gained;
  }

  /* 선택지 보상 배율: 구역 단계·챕터에 비례 (최대 4배) */
  function choiceScale(s, z) {
    var tier = (z && z.tier) || 1;
    var chap = Math.max(1, s.chap || 1);
    return Math.min(4, 1 + (tier - 1) * 0.35 + (chap - 1) * 0.08);
  }

  /* 탐색 선택지 처리 */
  function chooseExpChoice(s, idx, now, ev, rng) {
    ev = ev || []; rng = rng || Math.random;
    var e = s.expChoiceData;
    if (!e) for (var i = 0; i < C.expEvents.length; i++) if (C.expEvents[i].id === s.expChoice) e = C.expEvents[i];
    if (!e || !e.choices || !e.choices[idx]) return { ok: false, reason: '없는 선택' };
    var ch = e.choices[idx];
    var need = ch.costRation || 0;
    if (need > 0 && s.res.ration < need) return { ok: false, reason: '배급 부족 (필요 ' + need + ')' };
    if (need > 0) s.res.ration -= need;
    var roll = rng(), acc = 0, out = ch.outcomes[ch.outcomes.length - 1];
    for (var j = 0; j < ch.outcomes.length; j++) {
      acc += ch.outcomes[j].p;
      if (roll <= acc + 1e-9) { out = ch.outcomes[j]; break; }
    }
    var z = s.expChoiceZone ? zoneById(s.expChoiceZone) : null;
    var scale = choiceScale(s, z);
    var gained = {};
    if (out.gain) for (var k in out.gain) {
      var gv = Math.max(1, Math.round(out.gain[k] * scale));
      addRes(s, k, gv); gained[k] = gv;
    }
    var hpDmg = 0;
    if (out.hp) {
      if (out.hp < 0) { hpDmg = -out.hp; s.hp += out.hp; }
      else s.hp = Math.min(derived(s).hpMax, s.hp + Math.round(out.hp * Math.min(2, scale)));
    }
    if (out.bat) s.bat = clamp(s.bat + out.bat, 0, derived(s).batMax);
    var xpGain = 0;
    if (out.xp) { xpGain = Math.max(1, Math.round(out.xp * scale)); grantXp(s, xpGain, ev, rng); }
    s.expChoice = null; s.expChoiceData = null; s.expChoiceZone = null;
    s.cnt.choice++;
    missionProgress(s, 'choice', 1);
    if (ev) {
      emit(ev, 'choiceDone', {
        event: e, choice: ch.label, risk: ch.risk, text: out.text, scale: scale,
        gained: gained, hpDmg: hpDmg, xp: xpGain, costRation: need
      });
    }
    if (s.hp <= 0) killSurvivor(s, ev, rng);
    return { ok: true, text: out.text, gained: gained, hpDmg: hpDmg, xp: xpGain, scale: scale };
  }

  /* ---------- 습격 ---------- */
  function resolveRaid(s, ev, rng, opts) {
    ev = ev || []; rng = rng || Math.random; opts = opts || {};
    var d = derived(s);
    var boss = !!opts.boss;
    var power = (10 + s.day * 2 + s.chap * 3) * (boss ? 1.35 : 1);
    var winChance = Math.min(92, 24 + d.def * 0.9 - (boss ? 8 : 0));
    s.cnt.raids++;
    var won = opts.crit ? true : rng() * 100 < winChance;
    if (won) {
      var loot = Math.round(6 + s.day * 3 + s.chap * 2);
      if (opts.crit) loot = Math.round(loot * 2 + 14);
      if (boss) loot = Math.round(loot * (opts.crit ? 1.6 : 1.35));
      addRes(s, 'scrap', loot);
      addRes(s, 'cell', 2 + Math.floor(s.chap / 2) + (opts.crit ? 3 : 0) + (boss ? 2 : 0));
      if (rng() < (opts.crit ? 0.35 : 0.10) + (boss ? 0.15 : 0)) addRes(s, 'chip', 1);
      if (boss && rng() < (opts.crit ? 0.35 : 0.15)) addRes(s, 'core', 1);
      s.cnt.raidsWon++;
      s.cnt.raidsSurvived++;
      missionProgress(s, 'raid', 1);
      if (ev) {
        emit(ev, 'raid', { won: true, loot: loot, crit: !!opts.crit, boss: boss });
        emit(ev, 'luna', { text: pick(rng, boss ? C.luna.bossWin : (opts.crit ? C.luna.crit : C.luna.raidWin)) });
      }
    } else {
      var dmg = Math.round(power * (1 - d.def / 200) * (0.7 + rng() * 0.6));
      s.hp -= dmg;
      var lost = Math.round(s.res.scrap * 0.06 * (boss ? 1.5 : 1));
      s.res.scrap = Math.max(0, s.res.scrap - lost);
      if (ev) {
        emit(ev, 'raid', { won: false, dmg: dmg, lost: lost, boss: boss });
        emit(ev, 'luna', { text: pick(rng, boss ? C.luna.bossLose : C.luna.raidLose) });
      }
      if (s.hp <= 0) killSurvivor(s, ev, rng);
      else s.cnt.raidsSurvived++;
    }
    return won;
  }

  /* 4.2초 타이밍 미니게임 — 게이지 존 적중 시 터렛 크리티컬 (피해 0 + 보너스).
     상층부 정예(6장+)는 2단 조준: 첫 명중은 단계만 올리고, 두 번째 명중에 격퇴. */
  function raidStrike(s, now, ev, rng) {
    ev = ev || []; rng = rng || Math.random;
    if (!s.raidAlert) return { ok: false, reason: '경보 없음' };
    var boss = !!(s.raid && s.raid.boss);
    if (boss && (s.raid.stage || 0) === 0) {
      s.raid.stage = 1;
      s.raidAlert = now + 3000;   /* 2단 조준 시간 3초 추가 */
      if (ev) emit(ev, 'raidPhase', { stage: 2, boss: true, endsAt: s.raidAlert });
      return { ok: true, phase: 2, boss: true, endsAt: s.raidAlert };
    }
    s.raidAlert = 0;
    s.cnt.crits++;
    missionProgress(s, 'crit', 1);
    var before = s.res.scrap;
    resolveRaid(s, ev, rng, { crit: true, boss: boss });
    var loot = Math.round(s.res.scrap - before);
    s.raid = { strike: 0, boss: 0, stage: 0 };
    return { ok: true, phase: 1, loot: loot, boss: boss };
  }

  function killSurvivor(s, ev, rng) {
    s.cnt.deaths++;
    s.stats.deaths++;
    s.expChoice = null; s.expChoiceData = null; s.expChoiceZone = null;
    s.raidAlert = 0; s.raid = { strike: 0, boss: 0, stage: 0 };
    s.hp = Math.round(derived(s).hpMax * 0.45);
    s.pur = Math.max(s.pur, 55);
    s.bat = Math.max(s.bat, 45);
    s.res.scrap = Math.round(s.res.scrap * 0.75);
    s.res.cell = Math.round(s.res.cell * 0.8);
    s.exp = { zone: null, start: 0, end: 0, dur: 0 };
    if (ev) {
      var d = derived(s);
      emit(ev, 'death', { hp: s.hp, hpMax: d.hpMax });
      emit(ev, 'luna', { text: pick(rng || Math.random, C.luna.death) });
    }
  }

  /* ---------- 챕터 ---------- */
  function goalProgress(s, g) {
    var cur = 0, max = 1;
    if (g.type === 'fac') { cur = s.fac[g.id] || 0; max = g.lv; }
    else if (g.type === 'zone') { cur = s.cnt.zone[g.id] || 0; max = g.n; }
    else if (g.type === 'res') { cur = Math.floor(s.res[g.key] || 0); max = g.n; }
    else if (g.type === 'survive') { cur = s.cnt.raidsSurvived - ((s.snap && s.snap.raids) || 0); max = g.n; }
    else if (g.type === 'hp') { cur = Math.round(s.hp / derived(s).hpMax * 100); max = g.n; }
    else if (g.type === 'lv') { cur = s.kai.lv; max = g.n; }
    else if (g.type === 'mission') { cur = missionsClaimed(s, Date.now()); max = g.n; }
    return { cur: cur, max: max, done: cur >= max };
  }

  function chapterProgress(s) {
    var ch = chapter(s.chap);
    if (!ch) return null;
    var goals = [], all = true, i;
    for (i = 0; i < ch.goals.length; i++) {
      var p = goalProgress(s, ch.goals[i]);
      goals.push({ label: ch.goals[i].label, cur: p.cur, max: p.max, done: p.done });
      if (!p.done) all = false;
    }
    return { n: ch.n, name: ch.name, title: ch.title, place: ch.place, goals: goals, all: all };
  }

  function completeChapter(s, ev, rng) {
    var ch = chapter(s.chap);
    if (!ch) return;
    var k;
    for (k in ch.reward) addRes(s, k, ch.reward[k]);
    grantXp(s, ch.xp, ev, rng);
    if (ch.item) {
      var it = rollItem(s, ch.item.tier, rng);
      addItem(s, it, ev);
    }
    s.chap++;
    s.snap = { raids: s.cnt.raidsSurvived };
    if (ev) emit(ev, 'chapter', { n: ch.n, chapter: ch });
    if (ch.ending) { s.ending = true; if (ev) emit(ev, 'ending', {}); }
    var next = chapter(s.chap);
    if (next) {
      pushLog(s, 'luna', '[' + next.name + '] ' + next.title, 'story');
      for (var i = 0; i < next.intro.length; i++) {
        pushLog(s, next.intro[i].who, next.intro[i].text, 'story');
      }
      if (ev) emit(ev, 'chapterStart', { n: next.n, chapter: next });
    }
  }

  /* ---------- main tick ---------- */
  function step(s, dt, now, rng, quiet) {
    var ev = [];
    rng = rng || Math.random;
    if (!(dt > 0)) return ev;
    if (s.buff && s.buff.mult > 1 && now >= s.buff.until) { s.buff.mult = 1; if (!quiet) emit(ev, 'buffEnd', {}); }
    var d = derived(s);

    /* 생산 */
    addRes(s, 'scrap', d.rates.scrap * dt);
    addRes(s, 'cell', d.rates.cell * dt);
    addRes(s, 'ration', d.rates.ration * dt);

    /* 생존 수치 */
    s.bat = clamp(s.bat - d.batDrain * dt, 0, d.batMax);
    s.pur = clamp(s.pur + d.purRate * dt, 0, 100);
    var hpDrain = d.hpDrain;
    if (s.pur < 45) hpDrain += (45 - s.pur) * 0.0018;
    if (s.bat <= 0) hpDrain += 0.02;
    s.hp -= hpDrain * dt;
    if (s.hp > d.hpMax) s.hp = d.hpMax;
    if (s.hp <= 0) {
      if (quiet) s.hp = 1;
      else killSurvivor(s, ev, rng);
    }

    /* 시간 / 날짜 */
    s.t += dt;
    s.dayT += dt;
    if (s.dayT >= C.daySeconds) {
      s.dayT -= C.daySeconds;
      s.day++;
      if (s.day > s.stats.bestDay) s.stats.bestDay = s.day;
      var mReset = ensureMissions(s, now);
      if (!quiet) {
        addRes(s, 'ration', 2);
        addRes(s, 'scrap', 8 + s.day * 2);
        emit(ev, 'day', { day: s.day });
        if (mReset) emit(ev, 'missionReset', {});
        pushLog(s, 'sys', 'DAY ' + s.day + ' — 생존 보급 도착', 'sys');
      }
    }

    /* 습격 */
    s.raidNext -= dt;
    if (s.raidNext <= 0 && !s.raidAlert) {
      var bossRaid = s.chap >= 6 && rng() < (s.chap >= 8 ? 0.42 : 0.34);
      s.raid = { strike: 0, boss: bossRaid ? 1 : 0, stage: 0 };
      s.raidAlert = now + 4200;
      s.raidNext = 150 + rng() * 100;
      if (!quiet) {
        emit(ev, 'raidAlert', { endsAt: s.raidAlert, boss: bossRaid });
        emit(ev, 'luna', { text: pick(rng, bossRaid ? C.luna.bossAlert : C.luna.raidAlert) });
      }
    }
    if (s.raidAlert && now >= s.raidAlert) {
      var bossNow = !!(s.raid && s.raid.boss);
      s.raidAlert = 0;
      if (quiet) {
        var def = derived(s).def;
        var pwr = (10 + s.day * 2 + s.chap * 3) * (bossNow ? 1.35 : 1);
        if (rng() * 100 >= Math.min(92, 24 + def * 0.9 - (bossNow ? 8 : 0))) {
          s.hp = Math.max(12, s.hp - pwr * 0.5);
          s.cnt.raids++;
        } else { s.cnt.raids++; s.cnt.raidsWon++; s.cnt.raidsSurvived++; }
      } else {
        resolveRaid(s, ev, rng, { boss: bossNow });
      }
      s.raid = { strike: 0, boss: 0, stage: 0 };
    }

    /* 탐색 */
    if (s.exp.zone && now >= s.exp.end) {
      if (quiet) {
        var zz = zoneById(s.exp.zone);
        s.exp = { zone: null, start: 0, end: 0, dur: 0 };
        if (zz) {
          s.cnt.zone[zz.id] = (s.cnt.zone[zz.id] || 0) + 1;
          for (var key in zz.loot) {
            var r2 = zz.loot[key];
            var amt = (r2[0] === 0 && r2[1] <= 1) ? (rng() < 0.3 ? 1 : 0)
              : Math.round(r2[0] < r2[1] ? rng() * (r2[1] - r2[0]) + r2[0] : 0);
            if (amt > 0) addRes(s, key, amt);
          }
          grantXp(s, zz.xp, null, rng);
        }
      } else {
        resolveExp(s, now, ev, rng);
      }
    }

    /* 챕터 */
    var cp = chapterProgress(s);
    if (cp && cp.all) {
      completeChapter(s, quiet ? null : ev, rng);
      if (!quiet) emit(ev, 'goalAll', {});
    }
    return ev;
  }

  /* ---------- 오프라인 ---------- */
  function offline(s, now, rng) {
    rng = rng || Math.random;
    var elapsedSec = Math.max(0, (now - s.last) / 1000);
    if (elapsedSec < 45) { s.last = now; return null; }
    var cap = 8 * 3600;
    var used = Math.min(elapsedSec, cap);
    var before = {};
    for (var k in s.res) before[k] = s.res[k];
    var startDay = s.day;

    var left = used;
    var clock = now - used * 1000;
    while (left > 0) {
      var chunk = Math.min(left, 5);
      clock += chunk * 1000;
      step(s, chunk, clock, rng, true);
      if (s.hp < 12) s.hp = 12;
      if (s.bat < 8) s.bat = 8;
      if (s.pur < 10) s.pur = 10;
      left -= chunk;
    }
    s.hp = Math.max(s.hp, 12);
    s.bat = Math.max(s.bat, 8);
    s.pur = Math.max(s.pur, 10);
    s.last = now;

    var gained = {};
    var any = false;
    for (var key in s.res) {
      var g = Math.round(s.res[key] - before[key]);
      if (g > 0) { gained[key] = g; any = true; }
    }
    return {
      seconds: elapsedSec, capped: elapsedSec > cap, gained: gained,
      days: s.day - startDay, any: any, offlineRate: 0.6
    };
  }


  /* ---------- 보상형 광고 훅 (웹 프로토타입: 시뮬레이션 보상) ---------- */
  function adsDouble(s, now, ev) {
    ev = ev || [];
    s.buff = { mult: 2, until: now + 300000 };
    if (ev) emit(ev, 'buffStart', { mult: 2, until: s.buff.until });
    return { ok: true, until: s.buff.until };
  }

  function adsSupply(s, now, ev) {
    ev = ev || [];
    if (s.adCd.supply && now < s.adCd.supply) {
      return { ok: false, reason: 'cooldown', remain: Math.ceil((s.adCd.supply - now) / 1000) };
    }
    var d = derived(s);
    s.hp = d.hpMax;
    s.pur = Math.min(100, s.pur + 45);
    s.bat = Math.min(d.batMax, s.bat + 55);
    addRes(s, 'scrap', 60); addRes(s, 'cell', 15); addRes(s, 'ration', 3);
    s.adCd.supply = now + 900000;
    if (ev) emit(ev, 'supply', {});
    return { ok: true, next: s.adCd.supply };
  }

  /* ---------- 이주(환생) ---------- */
  function prestigeReady(s) { return !!s.ending; }

  function migrate(s, now, ev) {
    ev = ev || [];
    if (!s.ending) return { ok: false, reason: '아직 엔딩 전' };
    var keepLv = s.kai.lv, keepXp = s.kai.xp, keepSp = s.kai.sp;
    var keepSkill = s.kai.skill, keepInv = s.inv, keepEq = s.eq, keepP = s.prestige + 1;
    var fresh = newState(now);
    fresh.prestige = keepP;
    fresh.kai.lv = keepLv; fresh.kai.xp = keepXp; fresh.kai.sp = keepSp; fresh.kai.skill = keepSkill;
    fresh.inv = keepInv; fresh.eq = keepEq;
    fresh.stats.deaths = s.stats.deaths;
    fresh.stats.bestDay = s.stats.bestDay;
    fresh.uid = s.uid;
    for (var k in fresh) s[k] = fresh[k];
    pushLog(s, 'luna', '섹터 ' + (s.prestige + 1) + ' 이주 완료. 영구 생산 +' + (s.prestige * 25) + '%', 'story');
    if (ev) emit(ev, 'migrate', { prestige: s.prestige });
    return { ok: true, prestige: s.prestige };
  }

  /* ---------- 저장 ---------- */
  function serialize(s) {
    var copy = {};
    for (var k in s) copy[k] = s[k];
    copy.v = SAVE_VERSION;
    return JSON.stringify(copy);
  }

  function hydrate(raw, now) {
    var s;
    try { s = JSON.parse(raw); } catch (e) { return newState(now); }
    if (!s || typeof s !== 'object' || !s.res) return newState(now);
    var base = newState(now);
    for (var k in base) if (s[k] === undefined) s[k] = base[k];
    for (var r in base.res) if (s.res[r] === undefined) s.res[r] = 0;
    for (var f in base.fac) if (s.fac[f] === undefined) s.fac[f] = 0;
    for (var z in base.cnt.zone) if (s.cnt.zone[z] === undefined) s.cnt.zone[z] = 0;
    if (!s.kai || !s.kai.skill) s.kai = base.kai;
    if (!s.eq) s.eq = base.eq;
    if (!s.inv) s.inv = [];
    if (!s.exp) s.exp = base.exp;
    if (!s.log) s.log = [];
    if (!s.cnt) s.cnt = base.cnt;
    if (s.cnt.crits === undefined) s.cnt.crits = 0;
    if (s.cnt.choice === undefined) s.cnt.choice = 0;
    if (!s.cnt.zone) s.cnt.zone = base.cnt.zone;
    if (!s.mission || !s.mission.list) s.mission = base.mission;
    if (!s.raid) s.raid = { strike: 0, boss: 0, stage: 0 };
    if (s.raid.boss === undefined) s.raid.boss = 0;
    if (s.raid.stage === undefined) s.raid.stage = 0;
    if (s.expChoiceZone === undefined) s.expChoiceZone = null;
    if (s.inv) for (var ii = 0; ii < s.inv.length; ii++) {
      var it = s.inv[ii];
      if (it.plus === undefined) it.plus = 0;
      if (it.rolls === undefined) it.rolls = 0;
      it.score = itemScore(it);
    }
    s.v = SAVE_VERSION;
    return s;
  }

  var API = {
    C: C,
    newState: newState,
    derived: derived,
    equipStats: equipStats,
    facilityCost: facilityCost,
    canAfford: canAfford,
    xpNeed: xpNeed,
    buyFacility: buyFacility,
    actionFeed: actionFeed,
    actionRepair: actionRepair,
    actionPurge: actionPurge,
    actionTrade: actionTrade,
    tradeCost: tradeCost,
    startExp: startExp,
    resolveExp: resolveExp,
    chooseExpChoice: chooseExpChoice,
    expDuration: expDuration,
    resolveRaid: resolveRaid,
    raidStrike: raidStrike,
    missionState: missionState,
    missionScaleOf: missionScaleOf,
    scaleReward: scaleReward,
    choiceScale: choiceScale,
    claimMission: claimMission,
    missionsClaimed: missionsClaimed,
    ensureMissions: ensureMissions,
    dayKey: dayKey,
    missionDef: missionDef,
    rollItem: rollItem,
    itemStats: itemStats,
    itemScore: itemScore,
    upgradeCost: upgradeCost,
    rerollCost: rerollCost,
    upItem: upItem,
    rerollItem: rerollItem,
    addItem: addItem,
    equipItem: equipItem,
    sellItem: sellItem,
    upSkill: upSkill,
    findItem: findItem,
    isEquipped: isEquipped,
    chapterProgress: chapterProgress,
    completeChapter: completeChapter,
    step: step,
    offline: offline,
    serialize: serialize,
    hydrate: hydrate,
    zoneById: zoneById,
    facById: facById,
    chapter: chapter,
    pushLog: pushLog,
    addRes: addRes,
    grantXp: grantXp,
    adsDouble: adsDouble,
    adsSupply: adsSupply,
    migrate: migrate,
    prestigeReady: prestigeReady,
    clamp: clamp
  };

  root.CSG_CORE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
