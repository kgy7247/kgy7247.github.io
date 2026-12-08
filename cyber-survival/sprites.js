/* 네온 아포칼립스: 벙커 77 — SD 도트 캐릭터 스프라이트 */
(function (root) {
  'use strict';

  var PAL = {
    k: '#070910', h: '#3a3152', H: '#6b5a90', s: '#f2c9a0', S: '#c08a62',
    c: '#2b4f66', C: '#4c809c', y: '#ffb454', g: '#5cffe8', m: '#9fb0c4',
    M: '#5b6878', b: '#242c3c', B: '#4a5872', w: '#e8f6ff'
  };

  /* 16 x 24 : 머리 큰 2.5등신 */
  var BODY = [
    '................',
    '.....kkkkkk.....',
    '....khhhhhhk....',
    '...khHHHHHHhk...',
    '...khhhhhhhhk...',
    '...khsssssshk...',
    '...khkgssgkhk...',
    '...kssssssssk...',
    '...kSssssssSk...',
    '....ksssssk.....',
    '.....kkkkk......',
    '...kkCCCCkk.....',
    '..kcCCyyCCck....',
    '..kcCCCCCCck....',
    '.kskCCCCCCksk...',
    '.kSkcCCCCckSk...',
    '..kkcCCCCckk....',
    '...kcccccck.....',
    '...kbkkkkbk.....'
  ];
  var LEGS = {
    stand: [
      '...kbk..kbk.....',
      '...kBBk.kBBk....',
      '..kkbk..kbkk....',
      '..kbbk..kbbk....',
      '..kkkk..kkkk....'
    ],
    stride: [
      '...kbk..kbk.....',
      '..kBBk..kbk.....',
      '.kkbk....kbk....',
      '.kbbk....kBBk...',
      '.kkkk....kkkk...'
    ],
    climbA: [
      '...kbk..kbk.....',
      '...kbbk.kbk.....',
      '...kbk..kbk.....',
      '..kkbk..kbkk....',
      '..kbbk..kbbk....'
    ],
    climbB: [
      '...kbk..kbk.....',
      '..kbbk..kbbk....',
      '..kbk....kbk....',
      '..kbk....kbk....',
      '.kkkk...kkkk....'
    ]
  };

  /* 작업 자세: 오른팔을 들어 공구질 */
  var BODY_WORK = BODY.slice(0, 13).concat([
    '..kcCCCCCCkmk...',
    '.kskCCCCCCkmk...',
    '.kSkcCCCCckmk...',
    '..kkcCCCCckk....',
    '...kcccccck.....',
    '...kbkkkkbk.....'
  ]);

  /* 루나: 14 x 12 호버 드론 */
  var LUNA = [
    '......kk......',
    '....kkmmkk....',
    '...kmmmmmmk...',
    '..kmmkkkkmmk..',
    '.kmmkggggkmmk.',
    '.kmkggwwggkmk.',
    '.kmkggwwggkmk.',
    '.kmmkggggkmmk.',
    '..kmmkkkkmmk..',
    '...kmmmmmmk...',
    '....kmmmmk....',
    '.....kkkk.....'
  ];
  var LUNA_BLINK = [
    '......kk......',
    '....kkmmkk....',
    '...kmmmmmmk...',
    '..kmmkkkkmmk..',
    '.kmmkggggkmmk.',
    '.kmkggkkggkmk.',
    '.kmkggkkggkmk.',
    '.kmmkggggkmmk.',
    '..kmmkkkkmmk..',
    '...kmmmmmmk...',
    '....kmmmmk....',
    '.....kkkk.....'
  ];

  function make(rows, pal) {
    var w = 0, i, j;
    for (i = 0; i < rows.length; i++) w = Math.max(w, rows[i].length);
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = rows.length;
    var ctx = cv.getContext('2d');
    for (i = 0; i < rows.length; i++) {
      for (j = 0; j < rows[i].length; j++) {
        var ch = rows[i][j];
        if (ch === '.' || !pal[ch]) continue;
        ctx.fillStyle = pal[ch];
        ctx.fillRect(j, i, 1, 1);
      }
    }
    return cv;
  }

  function validate(rows, name, w) {
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].length !== w) {
        if (root.console) console.warn('[sprite] ' + name + ' row ' + i + ' width ' + rows[i].length + ' != ' + w);
      }
    }
  }

  var S = {
    pal: PAL,
    build: function () {
      validate(BODY, 'body', 16);
      validate(BODY_WORK, 'bodyWork', 16);
      validate(LUNA, 'luna', 14);
      var out = {
        kai: {
          idle: make(BODY.concat(LEGS.stand), PAL),
          walkA: make(BODY.concat(LEGS.stride), PAL),
          walkB: make(BODY.concat(LEGS.stand), PAL),
          climbA: make(BODY.concat(LEGS.climbA), PAL),
          climbB: make(BODY.concat(LEGS.climbB), PAL),
          workA: make(BODY_WORK.concat(LEGS.stand), PAL),
          workB: make(BODY.concat(LEGS.stand), PAL)
        },
        luna: {
          open: make(LUNA, PAL),
          blink: make(LUNA_BLINK, PAL)
        }
      };
      this.sheets = out;
      return out;
    },
    sheets: null
  };

  root.CSG_SPRITES = S;
})(typeof window !== 'undefined' ? window : globalThis);
