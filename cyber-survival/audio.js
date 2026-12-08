/* 네온 아포칼립스: 벙커 77 — 절차 생성 오디오 (BGM + SFX) */
(function (root) {
  'use strict';

  var AC = root.AudioContext || root.webkitAudioContext || null;

  var N = {
    A1: 55.00, C2: 65.41, D2: 73.42, E2: 82.41, F1: 43.65, G1: 49.00,
    A2: 110.00, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.00, C6: 1046.50, E6: 1318.51
  };

  var A = {
    available: !!AC,
    ctx: null,
    master: null,
    delay: null,
    muted: false,
    musicOn: false,
    music: null,
    noiseBuf: null,
    lastSfx: {}
  };

  A.init = function () {
    if (A.ctx || !AC) return A.ctx;
    try {
      A.ctx = new AC();
      A.master = A.ctx.createGain();
      A.master.gain.value = A.muted ? 0 : 0.75;
      A.master.connect(A.ctx.destination);

      A.delay = A.ctx.createDelay();
      A.delay.delayTime.value = 0.28;
      var fb = A.ctx.createGain(); fb.gain.value = 0.28;
      var wet = A.ctx.createGain(); wet.gain.value = 0.22;
      A.delay.connect(fb); fb.connect(A.delay);
      A.delay.connect(wet); wet.connect(A.master);

      var len = Math.floor(A.ctx.sampleRate * 0.4);
      A.noiseBuf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
      var data = A.noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { A.available = false; }
    return A.ctx;
  };

  A.resume = function () {
    if (!A.ctx) A.init();
    if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume();
  };

  A.setMuted = function (m) {
    A.muted = !!m;
    if (A.master) A.master.gain.value = A.muted ? 0 : 0.75;
    if (A.muted) A.stopMusic();
  };

  /* ---------- 단음 ---------- */
  function tone(freq, dur, type, gain, lpf, when, attack) {
    if (!A.ctx || A.muted) return;
    var t = when || A.ctx.currentTime;
    var osc = A.ctx.createOscillator();
    var g = A.ctx.createGain();
    var f = A.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lpf || 4000;
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    var a = attack === undefined ? 0.004 : attack;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain === undefined ? 0.2 : gain, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(f); f.connect(g); g.connect(A.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function glide(f1, f2, dur, type, gain, lpf) {
    if (!A.ctx || A.muted) return;
    var t = A.ctx.currentTime;
    var osc = A.ctx.createOscillator();
    var g = A.ctx.createGain();
    var f = A.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lpf || 3000;
    osc.type = type || 'sawtooth';
    osc.frequency.setValueAtTime(f1, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(gain || 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(f); f.connect(g); g.connect(A.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, lpf, hp) {
    if (!A.ctx || A.muted || !A.noiseBuf) return;
    var t = A.ctx.currentTime;
    var src = A.ctx.createBufferSource();
    src.buffer = A.noiseBuf;
    var g = A.ctx.createGain();
    g.gain.setValueAtTime(gain || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var f = A.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lpf || 2600;
    var chain = src.connect(f);
    if (hp) {
      var h = A.ctx.createBiquadFilter();
      h.type = 'highpass'; h.frequency.value = hp;
      chain = f.connect(h);
      h.connect(g);
    } else { f.connect(g); }
    g.connect(A.master);
    src.start(t); src.stop(t + dur);
  }

  function seq(notes, gap, dur, type, gain, lpf) {
    if (!A.ctx || A.muted) return;
    var t = A.ctx.currentTime;
    for (var i = 0; i < notes.length; i++) {
      tone(notes[i], dur, type, gain, lpf, t + i * gap);
    }
  }

  /* ---------- SFX ---------- */
  var SFX = {
    click: function () { tone(760, 0.05, 'sine', 0.09, 5000); },
    buy: function () { seq([N.C5, N.E5, N.G5], 0.055, 0.14, 'square', 0.12, 3600); },
    upgrade: function () { seq([N.C5, N.G5, N.C6], 0.06, 0.18, 'square', 0.13, 4200); },
    expStart: function () { glide(520, 160, 0.42, 'sawtooth', 0.12, 2200); noise(0.35, 0.10, 3000, 600); },
    expDone: function () { seq([N.E5, N.G5, N.B4, N.C6], 0.075, 0.2, 'square', 0.13, 4200); },
    warn: function () { tone(680, 0.1, 'square', 0.12, 3000); tone(520, 0.14, 'square', 0.12, 2600, A.ctx ? A.ctx.currentTime + 0.13 : 0); },
    damage: function () { noise(0.22, 0.2, 1200); glide(180, 70, 0.26, 'sawtooth', 0.16, 900); },
    heal: function () { seq([N.A4, N.C5, N.E5], 0.07, 0.22, 'sine', 0.12, 3000); },
    level: function () { seq([N.C5, N.D5, N.G5, N.C6, N.E6], 0.075, 0.24, 'triangle', 0.14, 5000); },
    item: function () { seq([N.C6, N.E6, N.G5], 0.06, 0.2, 'sine', 0.1, 6000); },
    raid: function () {
      var t = A.ctx ? A.ctx.currentTime : 0;
      for (var i = 0; i < 4; i++) {
        tone(740, 0.16, 'square', 0.13, 3000, t + i * 0.3);
        tone(560, 0.16, 'square', 0.11, 2400, t + i * 0.3 + 0.15);
      }
    },
    death: function () { seq([392, 329.63, 261.63, 196, 130.81], 0.13, 0.3, 'sawtooth', 0.14, 1800); },
    coin: function () { tone(988, 0.06, 'square', 0.08, 6000); tone(1318, 0.1, 'square', 0.07, 6000, A.ctx ? A.ctx.currentTime + 0.05 : 0); },
    scan: function () { glide(300, 900, 0.18, 'sine', 0.07, 4000); },
    deny: function () { tone(180, 0.12, 'square', 0.12, 900); },
    crit: function () { seq([N.E6, N.A5, N.E5, N.C6], 0.05, 0.16, 'square', 0.15, 5200); noise(0.12, 0.14, 6000, 2200); }
  };

  /* ---------- BGM (다크 신스, 16스텝 시퀀서) ---------- */
  var BASS = ['A1', 0, 'A1', 0, 'A1', 'A1', 0, 'A1', 0, 'F1', 0, 'F1', 0, 'G1', 0, 'G1', 0, 'C2', 0, 'C2'];
  var LEAD = [
    [N.A4, 0, 0, N.C5, 0, N.E5, 0, 0, N.D5, 0, 0, N.C5, 0, 0, N.A4, 0],
    [N.E5, 0, N.D5, 0, N.C5, 0, 0, N.A4, 0, N.C5, 0, 0, N.G4, 0, 0, 0],
    [N.C5, 0, N.D5, N.E5, 0, 0, N.G5, 0, N.E5, 0, N.D5, 0, N.C5, 0, N.A4, 0]
  ];
  var CHORDS = [[N.A2, N.C3, N.E3], [N.F1 * 2, N.A2, N.C3], [N.C3, N.E3, N.G3], [N.G1 * 2, N.B3 / 2, N.D3]];

  A.startMusic = function () {
    if (!A.available || A.muted || A.musicOn) return;
    A.init();
    if (!A.ctx) return;
    A.musicOn = true;

    var step = 0, beat = 60 / 78 / 2; /* 78 BPM, 8분음표 */
    var nextTime = A.ctx.currentTime + 0.08;
    var bar = 0;

    function schedule() {
      if (!A.musicOn) return;
      while (nextTime < A.ctx.currentTime + 0.45) {
        var t = nextTime;
        /* 베이스 */
        var b = BASS[step % BASS.length];
        if (b) {
          var bo = A.ctx.createOscillator(), bg = A.ctx.createGain(), bf = A.ctx.createBiquadFilter();
          bf.type = 'lowpass'; bf.frequency.value = 420;
          bo.type = 'triangle';
          bo.frequency.value = N[b];
          bg.gain.setValueAtTime(0.0001, t);
          bg.gain.linearRampToValueAtTime(0.17, t + 0.02);
          bg.gain.exponentialRampToValueAtTime(0.0001, t + beat * 0.95);
          bo.connect(bf); bf.connect(bg); bg.connect(A.master);
          bo.start(t); bo.stop(t + beat);
        }
        /* 패드 (4스텝마다 코드) */
        if (step % 4 === 0) {
          var ch = CHORDS[Math.floor(step / 4) % CHORDS.length];
          for (var c = 0; c < ch.length; c++) {
            var po = A.ctx.createOscillator(), pg = A.ctx.createGain(), pf = A.ctx.createBiquadFilter();
            pf.type = 'lowpass'; pf.frequency.value = 1200;
            po.type = 'sine'; po.frequency.value = ch[c];
            pg.gain.setValueAtTime(0.0001, t);
            pg.gain.linearRampToValueAtTime(0.045, t + 0.35);
            pg.gain.linearRampToValueAtTime(0.0001, t + beat * 3.9);
            po.connect(pf); pf.connect(pg); pg.connect(A.master);
            po.start(t); po.stop(t + beat * 4);
          }
        }
        /* 리드 멜로디 */
        var phrase = LEAD[Math.floor(step / 16) % LEAD.length];
        var f = phrase[step % 16];
        if (f && Math.random() > 0.06) {
          var lo = A.ctx.createOscillator(), lg = A.ctx.createGain(), lf2 = A.ctx.createBiquadFilter();
          lf2.type = 'lowpass'; lf2.frequency.value = 1800;
          lo.type = 'square'; lo.frequency.value = f;
          lg.gain.setValueAtTime(0.0001, t);
          lg.gain.linearRampToValueAtTime(0.05, t + 0.01);
          lg.gain.exponentialRampToValueAtTime(0.0001, t + beat * 1.6);
          lo.connect(lf2); lf2.connect(lg); lg.connect(A.master); lg.connect(A.delay);
          lo.start(t); lo.stop(t + beat * 1.8);
        }
        /* 로우파이 킥 */
        if (step % 8 === 0 || step % 8 === 6) {
          if (A.noiseBuf) {
            var ko = A.ctx.createOscillator(), kg = A.ctx.createGain();
            ko.type = 'sine';
            ko.frequency.setValueAtTime(95, t);
            ko.frequency.exponentialRampToValueAtTime(42, t + 0.14);
            kg.gain.setValueAtTime(0.2, t);
            kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
            ko.connect(kg); kg.connect(A.master);
            ko.start(t); ko.stop(t + 0.22);
          }
        }
        /* 하이햇 */
        if (step % 4 === 2) {
          var hs = A.ctx.createBufferSource(); hs.buffer = A.noiseBuf;
          var hg = A.ctx.createGain(), hf = A.ctx.createBiquadFilter();
          hf.type = 'highpass'; hf.frequency.value = 6000;
          hg.gain.setValueAtTime(0.02, t);
          hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
          hs.connect(hf); hf.connect(hg); hg.connect(A.master);
          hs.start(t); hs.stop(t + 0.06);
        }
        step++;
        if (step % 64 === 0) bar++;
        nextTime += beat;
      }
      A.music = setTimeout(schedule, 120);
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
    var fn = SFX[name];
    if (!fn) return;
    var now = Date.now();
    if (A.lastSfx[name] && now - A.lastSfx[name] < 80) return;
    A.lastSfx[name] = now;
    try { fn(); } catch (e) { /* 사운드 실패는 무시 */ }
  };

  A.SFX = SFX;
  root.CSG_AUDIO = A;
})(typeof window !== 'undefined' ? window : globalThis);
