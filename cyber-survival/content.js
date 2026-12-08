/* 네온 아포칼립스: 벙커 77 — 콘텐츠 데이터 */
(function (root) {
  'use strict';

  var C = {
    id: 'cyber-survival-77',
    title: '네온 아포칼립스: 벙커 77',
    tagline: 'NEO SEOUL 2087 · 마지막 생존자의 방치형 생존',
    hero: { name: '카이-07', code: 'KAI-07', role: '벙커 77 관리자' },
    drone: { name: '루나', code: 'LUNA' },

    /* 하루 = 6분 */
    daySeconds: 360,

    start: {
      scrap: 18, cell: 3, ration: 3, chip: 0, core: 0,
      hp: 100, bat: 70, pur: 85
    },

    /* ---------------- 시설 ---------------- */
    facilities: [
      {
        id: 'drone', name: '고철 수집 드론', short: '드론', icon: 'drone', tag: '채집',
        desc: '폐허를 훑어 고철을 긁어모으는 정찰 드론.',
        effect: function (lv) { return '고철 +' + (0.30 * lv).toFixed(2) + '/s'; },
        base: { scrap: 22 }, growth: { scrap: 1.52 }, max: 25
      },
      {
        id: 'gen', name: '네온 발전기', short: '발전기', icon: 'gen', tag: '전력',
        desc: '버려진 네온 사인을 뜯어 만든 발전기. 전력이 생산 속도를 좌우한다.',
        effect: function (lv) { return '네온셀 +' + (0.06 * lv).toFixed(3) + '/s · 최대 전력 +' + (8 * lv); },
        base: { scrap: 44, cell: 4 }, growth: { scrap: 1.56, cell: 1.48 }, max: 25
      },
      {
        id: 'filter', name: '정수 필터', short: '필터', icon: 'filter', tag: '생존',
        desc: '산성비와 붉은 안개를 걸러낸다. 정화도가 회복되면 체력이 버틴다.',
        effect: function (lv) { return '정화 감소 -' + (5.5 * lv) + '% · 배급 +' + (0.0015 * lv).toFixed(4) + '/s'; },
        base: { scrap: 38, cell: 3 }, growth: { scrap: 1.55, cell: 1.5 }, max: 25
      },
      {
        id: 'turret', name: '자동 방어 터렛', short: '터렛', icon: 'turret', tag: '방어',
        desc: '복도 끝에 달린 자동 사격 터렛. 습격 피해를 줄이고 격퇴 확률을 올린다.',
        effect: function (lv) { return '방어력 +' + (6 * lv) + '%'; },
        base: { scrap: 60, cell: 8 }, growth: { scrap: 1.6, cell: 1.55 }, max: 25
      },
      {
        id: 'cyber', name: '사이버네틱 개조', short: '개조', icon: 'cyber', tag: '신체',
        desc: '카이의 몸에 직접 이식하는 개조. 모든 생산과 생존력이 함께 올라간다.',
        effect: function (lv) { return '전체 생산 +' + (6 * lv) + '% · 최대 체력 +' + (5 * lv) + ' · 방어 +' + (2 * lv); },
        base: { cell: 18, chip: 1 }, growth: { cell: 1.62, chip: 1.0 }, max: 20
      }
    ],

    /* ---------------- 스킬 ---------------- */
    skills: [
      {
        id: 'instinct', name: '생존 본능', icon: 'heart', max: 5,
        desc: '최대 체력 +12, 체력 감소 -0.008/s',
        line: function (lv) { return '+최대 체력 ' + (12 * lv) + ' · 체력 감소 -' + (0.008 * lv).toFixed(3) + '/s'; }
      },
      {
        id: 'scav', name: '스캐빈저', icon: 'bag', max: 5,
        desc: '탐색 보상 +10%, 탐색 시간 -6%',
        line: function (lv) { return '탐색 보상 +' + (10 * lv) + '% · 시간 -' + (6 * lv) + '%'; }
      },
      {
        id: 'arm', name: '사이버 암', icon: 'arm', max: 5,
        desc: '방어력 +6, 장비 획득 확률 +8%',
        line: function (lv) { return '+방어 ' + (6 * lv) + ' · 장비 확률 +' + (8 * lv) + '%'; }
      }
    ],

    /* ---------------- 장비 ---------------- */
    slots: [
      { id: 'weapon', name: '무기', icon: 'weapon' },
      { id: 'armor', name: '방어구', icon: 'armor' },
      { id: 'module', name: '모듈', icon: 'module' }
    ],
    rarity: {
      1: { key: 'common', name: '일반', color: '#9aa7b8', mult: 1.0 },
      2: { key: 'rare', name: '희귀', color: '#4ff0e0', mult: 1.55 },
      3: { key: 'epic', name: '영웅', color: '#c07bff', mult: 2.3 },
      4: { key: 'legend', name: '전설', color: '#ffb454', mult: 3.4 }
    },
    prefixes: {
      1: ['녹슨', '찌그러진', '낡은', '수제'],
      2: ['경화된', '군용', '전술', '개조된'],
      3: ['네온', '크롬', '양자', '플라즈마'],
      4: ['가르간투아', '코어', '제로', '여명']
    },
    bases: {
      weapon: [
        { name: '쇠지렛대', flavor: '문도, 머리통도 열 수 있다.' },
        { name: '전기톱', flavor: '소리는 크지만 확실하다.' },
        { name: '플라즈마 커터', flavor: '메카 장갑도 버터처럼 베어낸다.' },
        { name: '이온 해머', flavor: '한 방. 그게 전부다.' }
      ],
      armor: [
        { name: '방탄 조끼', flavor: '구멍은 많아도 아직 쓸만하다.' },
        { name: '경화 섬유 재킷', flavor: '산성비를 튕겨낸다.' },
        { name: '외골격 하네스', flavor: '무겁다. 대신 안 죽는다.' },
        { name: '가르간투아 판금', flavor: '도시를 지키던 강철이 이제 너를 지킨다.' }
      ],
      module: [
        { name: '연산 모듈', flavor: '생산 라인이 조금 더 똑똑해진다.' },
        { name: '냉각 코어', flavor: '열만 잡아도 수명이 두 배.' },
        { name: '생체 칩', flavor: '루나가 싫어한다. 카이는 좋아한다.' },
        { name: '제로 시그니처', flavor: '누가 만들었는지는 아무도 모른다.' }
      ]
    },
    statNames: {
      atk: '공격', hp: '최대 체력', def: '방어', prod: '생산', luck: '행운', spd: '탐색 속도'
    },
    statUnits: { atk: '', hp: '', def: '%', prod: '%', luck: '%', spd: '%' },

    /* ---------------- 탐색 구역 ---------------- */
    zones: [
      {
        id: 'mart', name: '붕괴한 편의점', sub: 'B2 · 식량과 생활용품', icon: 'mart',
        dur: 15, unlockChapter: 1, tier: 1, hp: [0, 0],
        loot: { scrap: [8, 16], ration: [1, 2], cell: [0, 2] },
        xp: 10, itemChance: 0.18,
        events: [
          '무너진 진열대 밑에서 통조림 두 개를 건졌다.',
          '자판기 잔돈통을 털어 고철을 긁어냈다.',
          '셔터 틈으로 손을 넣어 배급 상자를 끌어냈다.',
          '바닥에 떨어진 네온셀 하나가 아직 빛나고 있었다.'
        ]
      },
      {
        id: 'street', name: '네온 사거리', sub: '교차로 · 신호의 근원', icon: 'street',
        dur: 30, unlockChapter: 2, tier: 2, hp: [0, 3],
        loot: { scrap: [20, 34], cell: [6, 12], ration: [1, 2], chip: [0, 1] }, chance: { chip: 0.28 },
        xp: 22, itemChance: 0.30,
        events: [
          '죽은 신호등이 카이를 향해 깜빡였다. 전원은 없는데.',
          '부서진 키오스크에서 데이터칩을 뽑아냈다.',
          '네온 간판이 떨어져 내렸다. 3초만 늦었어도 끝이었다.',
          '누군가 남긴 발자국이 사거리를 가로질러 사라졌다.'
        ]
      },
      {
        id: 'mech', name: '격추된 메카 잔해', sub: '가르간투아 · 블랙박스', icon: 'mech',
        dur: 60, unlockChapter: 3, tier: 3, hp: [5, 12],
        loot: { scrap: [40, 70], cell: [14, 26], ration: [1, 3], chip: [0, 1] }, chance: { chip: 0.55 },
        xp: 45, itemChance: 0.45,
        events: [
          '메카의 어깨 장갑이 통째로 떨어져 나왔다.',
          '블랙박스에서 카이의 목소리가 들린다. …기록은 거기서 끊긴다.',
          '꺼진 눈에서 마지막 붉은 빛이 한 번 번쩍였다.',
          '기어 사이에 끼인 데이터칩 더미를 캐냈다.'
        ]
      },
      {
        id: 'canal', name: '붉은 안개 수로', sub: '추적자 출몰 · 고위험', icon: 'canal',
        dur: 100, unlockChapter: 4, tier: 4, hp: [8, 18],
        loot: { scrap: [70, 110], cell: [22, 36], ration: [2, 3], chip: [0, 1] }, chance: { chip: 0.6 },
        xp: 70, itemChance: 0.55,
        events: [
          '안개 속에서 푸른 렌즈가 카이를 따라 움직였다. 뛰었다.',
          '버려진 정비소에서 아직 쓸 만한 부품을 챙겼다.',
          '추적자 한 기를 부수고 그 코어를 뜯어냈다.',
          '수로 벽에 누군가 새겨둔 좌표가 있었다. 코어 타워였다.'
        ]
      },
      {
        id: 'tower', name: '코어 타워', sub: '도시 전력망의 심장', icon: 'tower',
        dur: 120, unlockChapter: 5, tier: 5, hp: [12, 24],
        loot: { scrap: [120, 180], cell: [50, 80], ration: [2, 4], chip: [1, 2], core: [0, 1] }, chance: { core: 0.45 },
        xp: 110, itemChance: 0.70,
        events: [
          '타워 외벽에 손바닥 모양의 흠집이 남아 있었다. 카이의 손이었다.',
          '코어 조각이 손끝에서 맥박처럼 울렸다.',
          '추적자 무리가 계단을 올라오고 있었다. 서두르자.',
          '전원이 잠깐 돌아왔다. 6년 만에 엘리베이터가 움직였다.'
        ]
      }
    ],

    /* ---------------- 챕터 ---------------- */
    chapters: [
      {
        n: 1, name: '1장', title: '잿더미의 아침', place: '벙커 77 · 지하 4층',
        intro: [
          { who: 'luna', text: '벙커 77, 비상 전력 3%. 6년 만에 깨어났네, 카이.' },
          { who: 'kai', text: '…루나? 나 아직 살아있어?' },
          { who: 'luna', text: '간신히. 산소는 12시간치. 지상은 여전히 산성비야. 코어를 되살리면 숨통이 트여.' },
          { who: 'kai', text: '좋아. 손에 잡히는 것부터 긁어모으자.' }
        ],
        goals: [
          { type: 'fac', id: 'gen', lv: 1, label: '네온 발전기 가동' },
          { type: 'zone', id: 'mart', n: 1, label: '편의점 탐색 1회' },
          { type: 'fac', id: 'drone', lv: 2, label: '수집 드론 Lv.2' }
        ],
        reward: { scrap: 90, cell: 22, ration: 5 },
        xp: 60,
        outro: [
          { who: 'luna', text: '전력이 돌아왔어. 창밖이… 보여.' },
          { who: 'kai', text: '망가진 도시가 아직 숨 쉬고 있네.' },
          { who: 'luna', text: '사거리 쪽에서 신호가 잡혀. 우리를 부르는 것 같은데.' }
        ]
      },
      {
        n: 2, name: '2장', title: '죽은 거리의 신호', place: '네온 사거리 · 교차로',
        intro: [
          { who: 'luna', text: '6년 전 송신이 반복되고 있어. 좌표는… 우리 벙커야.' },
          { who: 'kai', text: '누가 우리를 부르는 거지?' },
          { who: 'luna', text: '모르겠어. 가서 확인하자. 조심하고.' }
        ],
        goals: [
          { type: 'zone', id: 'street', n: 2, label: '네온 사거리 탐색 2회' },
          { type: 'fac', id: 'filter', lv: 2, label: '정수 필터 Lv.2' },
          { type: 'res', key: 'chip', n: 2, label: '데이터칩 2개 확보' }
        ],
        reward: { scrap: 180, cell: 55, chip: 1, ration: 6 },
        xp: 120, item: { tier: 2 },
        outro: [
          { who: 'luna', text: '송신자의 목소리를 복원했어. …카이, 너야.' },
          { who: 'kai', text: '내 목소리? 6년 전에 내가 뭘 한 거지.' },
          { who: 'luna', text: '가르간투아의 블랙박스에 답이 있을 거야.' }
        ]
      },
      {
        n: 3, name: '3장', title: '강철의 무덤', place: '격추 지대 · 가르간투아',
        intro: [
          { who: 'luna', text: '가르간투아. 붕괴의 밤에 떨어진 도시 방어 메카야. 블랙박스가 아직 살아 있어.' },
          { who: 'kai', text: '내 기억이랑 관련 있나?' },
          { who: 'luna', text: '…아마도. 네가 기억 못 하는 그 밤에, 이 녀석이 거기 있었어.' }
        ],
        goals: [
          { type: 'zone', id: 'mech', n: 1, label: '메카 잔해 탐색 1회' },
          { type: 'fac', id: 'turret', lv: 2, label: '방어 터렛 Lv.2' },
          { type: 'survive', n: 3, label: '습격 3회 생존' }
        ],
        reward: { scrap: 280, cell: 95, chip: 2, ration: 8 },
        xp: 200, item: { tier: 3 },
        outro: [
          { who: 'luna', text: '블랙박스 영상이야. 네가 코어를 끄고 있어. 스스로.' },
          { who: 'kai', text: '…도시를 살리려고? 아니면 누군가 시켰거나.' },
          { who: 'luna', text: '추적자들이 움직이기 시작했어. 우리 위치가 들켰어.' }
        ]
      },
      {
        n: 4, name: '4장', title: '붉은 안개', place: '수로 · 벙커 외곽',
        intro: [
          { who: 'luna', text: '추적자들이 벙커 상공을 돌고 있어. 위치가 새어 나갔어.' },
          { who: 'kai', text: '터렛부터 손보자. 문 앞에서 끝내야 해.' },
          { who: 'luna', text: '코어 타워 좌표도 찾았어. 준비되면 알려줘.' }
        ],
        goals: [
          { type: 'res', key: 'chip', n: 6, label: '데이터칩 6개 보유' },
          { type: 'fac', id: 'cyber', lv: 2, label: '사이버네틱 개조 Lv.2' },
          { type: 'hp', n: 80, label: '체력 80% 이상 유지' }
        ],
        reward: { scrap: 420, cell: 160, chip: 3, ration: 10 },
        xp: 300, item: { tier: 4 },
        outro: [
          { who: 'luna', text: '문 앞의 추적자를 전부 태웠어. 이제 숨통이 트이네.' },
          { who: 'kai', text: '코어 타워. 거기서 끝내자.' },
          { who: 'luna', text: '카이. 이번엔 돌아올 거지?' }
        ]
      },
      {
        n: 5, name: '5장', title: '코어로 가는 길', place: '코어 타워 · 400m',
        intro: [
          { who: 'luna', text: '코어 타워까지 400미터. 조각 4개를 모으면 도시 전력망이 되살아나.' },
          { who: 'kai', text: '가자. 이번엔 내가 문을 열고 나갈 차례야.' }
        ],
        goals: [
          { type: 'res', key: 'core', n: 5, label: '코어 조각 5개 회수' },
          { type: 'fac', id: 'turret', lv: 3, label: '방어 터렛 Lv.3' },
          { type: 'zone', id: 'tower', n: 3, label: '코어 타워 탐색 3회' }
        ],
        reward: { scrap: 700, cell: 260, chip: 5, ration: 14 },
        xp: 500, item: { tier: 4 }, ending: true,
        outro: [
          { who: 'luna', text: '코어 연결. 전력 3%… 12%… 47%…' },
          { who: 'kai', text: '숨이 쉬어진다.' },
          { who: 'luna', text: '새벽 4시 07분. 네오서울에 6년 만의 첫 불빛이 켜졌어.' }
        ]
      }
    ],

    ending: {
      title: '여명',
      lines: [
        '새벽 4시 07분. 네오서울의 첫 불빛이 켜졌다.',
        '지상으로 통하는 문이, 6년 만에 열렸다.',
        '카이는 문 앞에 섰다. 루나가 어깨 옆에서 맴돈다.'
      ],
      luna: '카이. 이제, 진짜로 살아있는 거야.'
    },

    /* ---------------- 루나 무전 ---------------- */
    luna: {
      boot: [
        '시스템 재시작. 카이, 내 목소리 들려?',
        '벙커 77 관리 AI 루나, 가동 준비 완료.'
      ],
      lowHp: [
        '카이, 피가 너무 적어. 배급 챙겨.',
        '심박이 떨어지고 있어. 지금 당장 뭐라도 먹어.',
        '체력 20% 아래야. 이러다 진짜 죽는다고.'
      ],
      lowBat: [
        '전력이 바닥이야. 생산이 느려지고 있어.',
        '발전기 돌려줘. 어두워지면 아무것도 안 보여.',
        '배터리 15% 미만. 수리 키트 아껴두지 마.'
      ],
      lowPur: [
        '필터 막혔어. 공기가 나빠지고 있어.',
        '정화도가 떨어져. 폐가 버티지 못해.',
        '산성 안개가 들어오고 있어. 필터부터.'
      ],
      raidAlert: [
        '습격이다! 문 앞이야!',
        '추적자 접근. 터렛 돌려!',
        '경보. 복도에 뭔가 들어왔어.'
      ],
      raidWin: [
        '터렛이 알아서 했어. 고마워, 터렛.',
        '격퇴 완료. 부품은 내가 챙겨둘게.',
        '깔끔했어. 카이는 숨만 쉬어.'
      ],
      raidLose: [
        '뚫렸어! 카이, 괜찮아?!',
        '습격 피해 발생. 상처부터 치료해.',
        '문이 부서졌어. 다음엔 터렛 좀.'
      ],
      expStart: [
        '좋아, 생존 신호 계속 보낼게.',
        '무리하지 마. 30분마다 위치 확인할게.',
        '조심해. 안개가 짙어.'
      ],
      expDone: [
        '무사히 돌아왔네. 심장 소리 들었어.',
        '수확 확인. 나쁘지 않아.',
        '다음엔 더 멀리 가보자.'
      ],
      levelUp: [
        '근육이 아니라 회로가 강해졌네.',
        '동기화 완료. 몸이 가벼워졌지?',
        '카이-07, 출력 상승.'
      ],
      death: [
        '카이! …심정지 3초. 다시 뛰어. 제발.',
        '심정지. 재시동 중… 카이, 눈 떠.',
        '안 돼. 안 돼. …다행이다, 돌아왔어.'
      ],
      idle: [
        '벙커 위로 산성비가 내리고 있어. 소리는 좋네.',
        '6년 전엔 여기 커피가 있었대. 믿어?',
        '코어가 우리를 부르는 것 같아. 아니면 내 회로가 이상하거나.',
        '카이, 잠깐 쉬어. 방치해도 굴러가게 해놨어.',
        '수집 드론 3호가 또 벽에 부딪혔어. 놔둘게.',
        '네 왼팔, 오늘 따라 잘 움직이네.',
        '생존은 습관이야. 오늘도 잘하고 있어.'
      ],
      tipFacility: '시설을 올리면 초당 생산이 늘어나. 손이 비면 기지부터.',
      tipExpedition: '탐색은 짧은 구역부터. 보상이 쌓이면 다음 구역이 열려.',
      tipSkill: '레벨업하면 스킬 포인트가 생겨. 강화 탭에서 찍어.'
    },

    /* ---------------- 안내 문구 ---------------- */
    tutorial: {
      buy: '발전기부터 올려보자. 전력이 오르면 모든 생산이 빨라져.',
      exp: '편의점은 15초면 다녀와. 첫 수확 가보자.',
      feed: '체력이 떨어지면 배급으로 회복. 배급이 없으면 탐색으로.',
      repair: '전력이 40% 아래면 수리. 생산이 눈에 띄게 느려져.',
      purge: '정화도가 40% 아래면 필터를 돌려. 공기가 나빠지면 체력이 녹아.',
      item: '장비를 얻었어. 강화 탭에서 끼면 능력이 붙어.',
      chapter: '챕터 목표를 모두 채우면 이야기가 진행돼.'
    },

    credit: '아트·사운드: 절차 생성 · 폰트 Galmuri (quiple, SIL OFL 1.1)'
  };

  root.CSG_CONTENT = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
