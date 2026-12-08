/* NEON BUNKER DEFENSE — 절차 생성 오디오 (Web Audio) */
(function (root) {
  'use strict';
  var AC = root.AudioContext || root.webkitAudioContext || null;

  var A = {
    available: !!AC, ctx: null, master: null, delay: null,
    muted: false, musicOn: false, music: null, noiseBuf: null, lastSfx: {}
  };

  A.init = function () {
    if (A.ctx || !AC) return A.ctx;
    try {
      A.ctx = new AC();
      A.master = A.ctx.createGain();
      A.master.gain.value = A.muted ? 0 : 0.7;
      A.master.connect(A.ctx.destination);

      /* 음악 전용 버스 — 보이스 재생 시 더킹, 보스전 시 볼륨 상승 */
      A.musicBus = A.ctx.createGain();
      A.musicBus.gain.value = 0.85;
      A.musicBus.connect(A.master);
      A.bossMode = false;

      A.delay = A.ctx.createDelay();
      A.delay.delayTime.value = 0.23;
      var fb = A.ctx.createGain(); fb.gain.value = 0.24;
      var wet = A.ctx.createGain(); wet.gain.value = 0.18;
      A.delay.connect(fb); fb.connect(A.delay);
      A.delay.connect(wet); wet.connect(A.master);

      var len = Math.floor(A.ctx.sampleRate * 0.5);
      A.noiseBuf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
      var d = A.noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { A.available = false; }
    return A.ctx;
  };

  A.resume = function () {
    if (!A.ctx) A.init();
    if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume();
  };

  A.setMuted = function (m) {
    A.muted = !!m;
    if (A.master) A.master.gain.value = A.muted ? 0 : 0.7;
    if (A.muted) A.stopMusic(); else if (A.ctx) { A.startMusic(); A.setBossMode(A.bossMode); }
  };

  /* 보이스가 나오는 동안 BGM을 낮춘다 */
  A.duckMusic = function (sec) {
    if (!A.ctx || !A.musicBus || A.muted) return;
    var t = A.ctx.currentTime, g = A.musicBus.gain;
    var target = A.bossMode ? 1.0 : 0.85;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.02, g.value), t);
    g.linearRampToValueAtTime(0.14, t + 0.08);
    g.linearRampToValueAtTime(target, t + Math.max(1.2, sec || 2.4));
  };

  /* 일반 웨이브 ↔ 보스 웨이브 분위기 전환 */
  A.setBossMode = function (on) {
    A.bossMode = !!on;
    if (!A.ctx || !A.musicBus) return;
    var t = A.ctx.currentTime, g = A.musicBus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.02, g.value), t);
    g.linearRampToValueAtTime(A.bossMode ? 1.0 : 0.85, t + 0.6);
  };

  function tone(freq, dur, type, gain, lpf, when, attack) {
    if (!A.ctx || A.muted) return;
    var t = when || A.ctx.currentTime;
    var o = A.ctx.createOscillator(), g = A.ctx.createGain(), f = A.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lpf || 4000;
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    var a = attack === undefined ? 0.004 : attack;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain === undefined ? 0.15 : gain, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(A.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function glide(f1, f2, dur, type, gain, lpf, when) {
    if (!A.ctx || A.muted) return;
    var t = when || A.ctx.currentTime;
    var o = A.ctx.createOscillator(), g = A.ctx.createGain(), f = A.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lpf || 3000;
    o.type = type || 'sawtooth';
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(gain || 0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(A.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, gain, lpf, hp, when) {
    if (!A.ctx || A.muted || !A.noiseBuf) return;
    var t = when || A.ctx.currentTime;
    var s = A.ctx.createBufferSource(); s.buffer = A.noiseBuf;
    var g = A.ctx.createGain();
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var f = A.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lpf || 2600;
    var tail = f;
    if (hp) {
      var h = A.ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp;
      f.connect(h); tail = h;
    }
    s.connect(f); tail.connect(g); g.connect(A.master);
    s.start(t); s.stop(t + dur);
  }

  function seq(notes, gap, dur, type, gain, lpf) {
    if (!A.ctx || A.muted) return;
    var t = A.ctx.currentTime;
    for (var i = 0; i < notes.length; i++) tone(notes[i], dur, type, gain, lpf, t + i * gap);
  }

  var N = {
    A1: 55, C2: 65.41, D2: 73.42, E2: 82.41, F1: 43.65, G1: 49,
    A2: 110, B2: 123.47, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196,
    A3: 220, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392,
    A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5
  };

  var SFX = {
    click: function () { tone(680, 0.04, 'sine', 0.06, 5000); },
    build: function () { noise(0.12, 0.1, 1800, 300); seq([N.C4, N.G4, N.C5], 0.05, 0.12, 'square', 0.1, 3600); },
    upgrade: function () { seq([N.E4, N.A4, N.C5, N.E5], 0.06, 0.16, 'square', 0.11, 4600); },
    sell: function () { seq([N.G4, N.E4, N.C4], 0.06, 0.14, 'triangle', 0.1, 3000); },
    deny: function () { tone(150, 0.11, 'square', 0.1, 800); },
    gatling: function () { noise(0.045, 0.09, 5200, 900); tone(210, 0.035, 'square', 0.05, 1800); },
    laser: function () { glide(1800, 420, 0.16, 'sawtooth', 0.1, 5200); noise(0.07, 0.05, 7000, 2400); },
    emp: function () { glide(90, 1400, 0.3, 'sine', 0.1, 4000); noise(0.28, 0.1, 4200, 700); },
    missile: function () { noise(0.3, 0.13, 1500, 260); glide(320, 900, 0.3, 'sawtooth', 0.07, 1800); },
    explode: function () { noise(0.5, 0.22, 900); glide(160, 40, 0.45, 'sawtooth', 0.16, 700); },
    hit: function () { noise(0.05, 0.05, 3400, 700); },
    kill: function () { noise(0.12, 0.1, 1600, 200); tone(120, 0.12, 'triangle', 0.08, 900); },
    boss: function () { var t = A.ctx ? A.ctx.currentTime : 0; for (var i = 0; i < 3; i++) { tone(140, 0.3, 'sawtooth', 0.14, 900, t + i * 0.42); tone(210, 0.3, 'square', 0.08, 800, t + i * 0.42 + 0.2); } },
    wave: function () { seq([N.A3, N.C4, N.E4, N.A4], 0.09, 0.2, 'square', 0.1, 3600); },
    clear: function () { seq([N.C5, N.E5, N.G5, N.C6], 0.08, 0.22, 'triangle', 0.12, 5200); },
    card: function () { seq([N.G5, N.C6, N.E6], 0.06, 0.18, 'sine', 0.1, 6000); },
    ion: function () { glide(1600, 60, 0.6, 'sawtooth', 0.16, 2600); noise(0.8, 0.2, 1200, 120); },
    ionReady: function () { seq([N.A4, N.E5, N.A5], 0.07, 0.2, 'sine', 0.09, 6000); },
    shieldHit: function () { noise(0.3, 0.18, 900); glide(180, 60, 0.35, 'sawtooth', 0.15, 700); },
    gameover: function () { seq([392, 329.63, 261.63, 196, 130.81, 98], 0.15, 0.35, 'sawtooth', 0.13, 1600); },
    coin: function () { tone(1046, 0.05, 'square', 0.05, 6000); tone(1568, 0.08, 'square', 0.045, 6000, A.ctx ? A.ctx.currentTime + 0.045 : 0); },
    speed: function () { tone(520, 0.05, 'square', 0.07, 3000); tone(760, 0.06, 'square', 0.06, 3000, A.ctx ? A.ctx.currentTime + 0.04 : 0); }
  };

  /* 전투 BGM — 96 BPM, 단조 베이스 + 아르페지오 */
  var BASS = ['A1', 0, 'A1', 0, 'A1', 0, 'C2', 0, 'G1', 0, 'G1', 0, 'F1', 0, 'F1', 0];
  var ARP = [N.A3, N.E4, N.A4, N.C5, N.E5, N.C5, N.A4, N.E4, N.G3, N.D4, N.G4, N.B4, N.D5, N.B4, N.G4, N.D4];
  var PAD = [[N.A2, N.C3, N.E3], [N.F1 * 2, N.A2, N.C3], [N.C3, N.E3, N.G3], [N.G1 * 2, N.B2, N.D3]];

  A.startMusic = function () {
    if (!A.available || A.muted || A.musicOn) return;
    A.init(); if (!A.ctx) return;
    A.musicOn = true;
    var step = 0, beat = 60 / 96 / 2, next = A.ctx.currentTime + 0.1;

    function schedule() {
      if (!A.musicOn) return;
      try {
      while (next < A.ctx.currentTime + 0.5) {
        var t = next;
        var b = BASS[step % 16];
        if (b) {
          var bo = A.ctx.createOscillator(), bg = A.ctx.createGain(), bf = A.ctx.createBiquadFilter();
          bf.type = 'lowpass'; bf.frequency.value = 380;
          bo.type = 'triangle'; bo.frequency.value = N[b];
          bg.gain.setValueAtTime(0.0001, t);
          bg.gain.linearRampToValueAtTime(0.14, t + 0.02);
          bg.gain.exponentialRampToValueAtTime(0.0001, t + beat * 0.95);
          bo.connect(bf); bf.connect(bg); bg.connect(A.musicBus);
          bo.start(t); bo.stop(t + beat);
        }
        if (step % 16 >= 8) {
          var ar = ARP[step % 16];
          var ao = A.ctx.createOscillator(), ag = A.ctx.createGain(), af = A.ctx.createBiquadFilter();
          af.type = 'lowpass'; af.frequency.value = 2200;
          ao.type = 'square'; ao.frequency.value = ar;
          ag.gain.setValueAtTime(0.0001, t);
          ag.gain.linearRampToValueAtTime(0.028, t + 0.01);
          ag.gain.exponentialRampToValueAtTime(0.0001, t + beat * 1.5);
          ao.connect(af); af.connect(ag); ag.connect(A.musicBus); ag.connect(A.delay);
          ao.start(t); ao.stop(t + beat * 1.7);
        }
        if (step % 8 === 0) {
          var ch = PAD[Math.floor(step / 8) % 4];
          for (var c = 0; c < ch.length; c++) {
            var po = A.ctx.createOscillator(), pg = A.ctx.createGain(), pf = A.ctx.createBiquadFilter();
            pf.type = 'lowpass'; pf.frequency.value = 1100;
            po.type = 'sine'; po.frequency.value = ch[c];
            pg.gain.setValueAtTime(0.0001, t);
            pg.gain.linearRampToValueAtTime(0.035, t + 0.4);
            pg.gain.linearRampToValueAtTime(0.0001, t + beat * 7.5);
            po.connect(pf); pf.connect(pg); pg.connect(A.musicBus);
            po.start(t); po.stop(t + beat * 8);
          }
        }
        if (step % 8 === 0 || step % 8 === 3 || step % 8 === 6) {
          var ko = A.ctx.createOscillator(), kg = A.ctx.createGain();
          ko.type = 'sine';
          ko.frequency.setValueAtTime(100, t);
          ko.frequency.exponentialRampToValueAtTime(40, t + 0.15);
          kg.gain.setValueAtTime(0.17, t);
          kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
          ko.connect(kg); kg.connect(A.musicBus);
          ko.start(t); ko.stop(t + 0.22);
        }
        if (step % 4 === 2 && A.noiseBuf) {
          var hs = A.ctx.createBufferSource(); hs.buffer = A.noiseBuf;
          var hg = A.ctx.createGain(), hf2 = A.ctx.createBiquadFilter();
          hf2.type = 'highpass'; hf2.frequency.value = 6500;
          hg.gain.setValueAtTime(0.018, t);
          hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
          hs.connect(hf2); hf2.connect(hg); hg.connect(A.musicBus);
          hs.start(t); hs.stop(t + 0.06);
        }

        /* 보스 모드 — 서브 베이스와 긴장감 있는 고음 스팅 추가 */
        if (A.bossMode) {
          var bossStep = step % 16;
          if (bossStep % 2 === 0) {
            var so = A.ctx.createOscillator(), sg = A.ctx.createGain(), sf = A.ctx.createBiquadFilter();
            sf.type = 'lowpass'; sf.frequency.value = 900;
            so.type = 'sawtooth'; so.frequency.value = N.A2;
            sg.gain.setValueAtTime(0.0001, t);
            sg.gain.linearRampToValueAtTime(0.05, t + 0.01);
            sg.gain.exponentialRampToValueAtTime(0.0001, t + beat * 0.8);
            so.connect(sf); sf.connect(sg); sg.connect(A.musicBus);
            so.start(t); so.stop(t + beat);
          }
          if (bossStep === 0 || bossStep === 8) {
            var eo = A.ctx.createOscillator(), eg = A.ctx.createGain(), ef = A.ctx.createBiquadFilter();
            ef.type = 'bandpass'; ef.frequency.value = 1800; ef.Q.value = 2;
            eo.type = 'square';
            eo.frequency.setValueAtTime(N.E5, t);
            eo.frequency.exponentialRampToValueAtTime(N.E4, t + beat * 2);
            eg.gain.setValueAtTime(0.0001, t);
            eg.gain.linearRampToValueAtTime(0.035, t + 0.04);
            eg.gain.exponentialRampToValueAtTime(0.0001, t + beat * 2);
            eo.connect(ef); ef.connect(eg); eg.connect(A.musicBus); eg.connect(A.delay);
            eo.start(t); eo.stop(t + beat * 2.1);
          }
          if (step % 8 === 4 && A.noiseBuf) {
            var sn = A.ctx.createBufferSource(); sn.buffer = A.noiseBuf;
            var sng = A.ctx.createGain(), snf = A.ctx.createBiquadFilter();
            snf.type = 'bandpass'; snf.frequency.value = 3200; snf.Q.value = 0.8;
            sng.gain.setValueAtTime(0.05, t);
            sng.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
            sn.connect(snf); snf.connect(sng); sng.connect(A.musicBus);
            sn.start(t); sn.stop(t + 0.2);
          }
        }
        step++; next += beat;
      }
      } catch (e) { /* 한 음이 실패해도 음악은 계속 */ }
      A.music = setTimeout(schedule, 130);
    }
    schedule();
  };

  A.stopMusic = function () {
    A.musicOn = false;
    if (A.music) { clearTimeout(A.music); A.music = null; }
  };

  A.play = function (name) {
    if (!A.available || A.muted) return;
    if (!A.ctx) A.init();
    var fn = SFX[name]; if (!fn) return;
    var now = Date.now();
    if (A.lastSfx[name] && now - A.lastSfx[name] < 45) return;
    A.lastSfx[name] = now;
    try { fn(); } catch (e) { }
  };

  root.ND_AUDIO = A;
})(typeof window !== 'undefined' ? window : globalThis);
