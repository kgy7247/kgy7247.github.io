/* 네온 아포칼립스: 벙커 77 — SD 픽셀아트 스프라이트 로더
   생성 원본: csg-tools/art_raw (마젠타 크로마키) -> csg-tools/build_sprites.py 로 투명 PNG 변환.
   앵커(ax, ay)는 각 PNG 안에서 '발바닥 중심' 픽셀 좌표. 화면에는 1픽셀 = 1 CSS px 로 그린다. */
(function (root) {
  'use strict';

  var VER = '?v=20261209b';

  var DEF = {
    kai: {
      idle:  ['kai_idle.png', 22.0, 83],
      walkA: ['kai_walk_a.png', 23.5, 81],
      walkB: ['kai_walk_b.png', 24.0, 82],
      climb: ['kai_climb.png', 14.0, 81],
      workA: ['kai_work_a.png', 21.0, 61],
      workB: ['kai_work_b.png', 21.0, 81]
    },
    luna: {
      open:  ['luna_open.png', 22.5, 20],
      blink: ['luna_blink.png', 22.5, 20]
    }
  };

  function sprite(def) {
    var img = new Image();
    var s = { img: img, ax: def[1], ay: def[2] };
    img.decoding = 'async';
    img.src = def[0] + VER;
    s.ready = function () { return img.complete && img.naturalWidth > 0; };
    s.w = function () { return img.naturalWidth; };
    s.h = function () { return img.naturalHeight; };
    return s;
  }

  var S = {
    sheets: null,
    readyCount: 0,
    total: 0,
    build: function (onReady) {
      if (this.sheets) return this.sheets;
      var out = { kai: {}, luna: {} };
      var n = 0, self = this;
      this.total = 0;
      ['kai', 'luna'].forEach(function (kind) {
        Object.keys(DEF[kind]).forEach(function (key) {
          out[kind][key] = sprite(DEF[kind][key]);
          self.total += 1;
        });
      });
      out.kaiOrder = ['idle', 'walkA', 'walkB', 'climb', 'workA', 'workB'];
      this.sheets = out;
      /* 첫 프레임이 준비되면 콜백 */
      var first = out.kai.idle.img;
      if (first.complete) { if (onReady) onReady(); }
      else first.addEventListener('load', function () { if (onReady) onReady(); });
      return out;
    }
  };

  root.CSG_SPRITES = S;
})(typeof window !== 'undefined' ? window : globalThis);
