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

    /* ---------------- 장비 강화(3차): +1~+5 = 스탯 +12%/단계, 옵션 리롤 = 네온셀 ---------------- */
    upgrade: {
      max: 5, per: 0.12,
      scrapBase: 16, scrapPerTier: 10, scrapGrowth: 1.72,
      cellBase: 1, cellPerTier: 0.5, cellGrowth: 1.55,
      rerollBase: 8, rerollPerTier: 5, rerollGrowth: 1.35, rerollMax: 12
    },

    /* ---------------- 탐색 구역 ---------------- */
    zones: [
      {
        id: 'mart', name: '붕괴한 편의점', sub: 'B2 · 식량과 생활용품', icon: 'mart',
        dur: 15, unlockChapter: 1, tier: 1, hp: [0, 0], rationCost: 0,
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
        dur: 30, unlockChapter: 2, tier: 2, hp: [0, 3], rationCost: 1,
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
        dur: 60, unlockChapter: 3, tier: 3, hp: [5, 12], rationCost: 2,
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
        dur: 100, unlockChapter: 4, tier: 4, hp: [8, 18], rationCost: 3,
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
        dur: 120, unlockChapter: 5, tier: 5, hp: [12, 24], rationCost: 4,
        loot: { scrap: [120, 180], cell: [50, 80], ration: [2, 4], chip: [1, 2], core: [0, 1] }, chance: { core: 0.45 },
        xp: 110, itemChance: 0.70,
        events: [
          '타워 외벽에 손바닥 모양의 흠집이 남아 있었다. 카이의 손이었다.',
          '코어 조각이 손끝에서 맥박처럼 울렸다.',
          '추적자 무리가 계단을 올라오고 있었다. 서두르자.',
          '전원이 잠깐 돌아왔다. 6년 만에 엘리베이터가 움직였다.'
        ]
      },
      {
        id: 'skyway', name: '스카이 브릿지', sub: '상층부 · 살아있는 사람들', icon: 'skyway',
        dur: 150, unlockChapter: 6, tier: 5, hp: [10, 20], rationCost: 5,
        loot: { scrap: [150, 220], cell: [60, 95], ration: [3, 5], chip: [1, 2], core: [0, 1] }, chance: { core: 0.4, chip: 0.7 },
        xp: 150, itemChance: 0.75, choiceChance: 0.5,
        events: [
          '다리 위에 걸린 낡은 현수막에 사람 손글씨로 "위에 있어요"라고 적혀 있었다.',
          '상층부 정원의 자동 물분사가 아직 돌아가고 있었다. 물이 마시고 싶었다.',
          '브릿지 난간에 촛불이 늘어서 있었다. 누군가 방금 지나갔다.',
          '바람이 6년 만에 구름을 걷어냈다. 하늘이 보였다.'
        ]
      },
      {
        id: 'orbit', name: '궤도 엘리베이터', sub: '정거장 07 · 궤도 신호', icon: 'orbit',
        dur: 190, unlockChapter: 7, tier: 5, hp: [14, 26], rationCost: 6,
        loot: { scrap: [190, 270], cell: [80, 120], ration: [3, 6], chip: [2, 3], core: [0, 1] }, chance: { core: 0.5, chip: 0.75 },
        xp: 190, itemChance: 0.8, choiceChance: 0.5,
        events: [
          '엘리베이터 카가 6년 만에 위에서 내려왔다. 문이 저절로 열렸다.',
          '정거장 벽면에 궤도 정거장의 마지막 로그가 떠 있었다. "기다리겠습니다."',
          '계단 아래에서 올려다본 궤도는 별처럼 보였다.',
          '산소가 희박하다. 루나가 호흡 주기를 세어 준다.'
        ]
      },
      {
        id: 'dawn', name: '여명 코어', sub: '지상 0m · 진정한 여명', icon: 'dawn',
        dur: 240, unlockChapter: 8, tier: 5, hp: [18, 30], rationCost: 8,
        loot: { scrap: [240, 330], cell: [110, 160], ration: [4, 7], chip: [2, 4], core: [1, 1] }, chance: { core: 0.85 },
        xp: 250, itemChance: 0.85, choiceChance: 0.55,
        events: [
          '지상 0미터. 6년 만에 햇빛이 그림자를 만들었다.',
          '코어의 외피가 벗겨지고 그 아래에서 도시의 지도가 빛났다.',
          '멀리서 종소리 같은 것이 들린다. 사람이 만든 소리다.',
          '루나가 조용해졌다. 그리고 아주 작게 말했다. "고마워."'
        ]
      }
    ],

    /* ---------------- 탐색 선택지 이벤트 (하이리스크 · 하이리턴) ---------------- */
    choiceChance: 0.42,
    expEvents: [
      {
        id: 'vault', icon: 'lock', title: '잠긴 네온 금고',
        text: '무너진 은행 뒤편, 아직 전원이 살아있는 네온 금고. 문 틈으로 데이터칩의 푸른 빛이 새어 나온다.',
        choices: [
          {
            label: '강제 돌파', risk: 'high',
            hint: function (S) { return '성공 60% · 데이터칩 +' + S(2) + ', 고철 +' + S(45) + ' / 실패 시 체력 -16'; },
            outcomes: [
              { p: 0.6, gain: { chip: 2, scrap: 45 }, text: '잠금 장치가 터지며 금고가 열렸다. 안쪽 공기는 아직 차갑다.' },
              { p: 0.4, gain: { scrap: 6 }, hp: -16, text: '경보음이 울리고 방전이 튀었다. 손을 태우고 겨우 빠져나왔다.' }
            ]
          },
          {
            label: '우회한다', risk: 'low',
            hint: function (S) { return '고철 +' + S(14) + ' 확정'; },
            outcomes: [
              { p: 1, gain: { scrap: 14 }, text: '금고는 두고 옆 창고만 털었다. 안전한 선택.' }
            ]
          }
        ]
      },
      {
        id: 'survivor', icon: 'hp', title: '부상당한 생존자',
        text: '부서진 키오스크 아래에서 사람이 신음한다. 다리가 눌려 있다. 배낭에는 아직 쓸 만한 것이 가득하다.',
        choices: [
          {
            label: '구조한다', risk: 'mid',
            hint: function (S) { return '배급 -2 · 경험치 +' + S(40) + ', 고철 +' + S(12) + ', 배급 +' + S(2); },
            costRation: 2,
            outcomes: [
              { p: 1, gain: { scrap: 12, ration: 2 }, xp: 40, text: '잔해를 들어냈다. 그는 벙커 77 좌표를 적어주고 사라졌다.' }
            ]
          },
          {
            label: '배낭을 약탈한다', risk: 'high',
            hint: function (S) { return '고철 +' + S(48) + ', 배급 +' + S(3) + ', 네온셀 +' + S(8) + ' · 체력 -6'; },
            outcomes: [
              { p: 1, gain: { scrap: 48, ration: 3, cell: 8 }, hp: -6, text: '배낭을 챙겨 돌아섰다. 루나가 아무 말도 하지 않았다.' }
            ]
          }
        ]
      },
      {
        id: 'hunter', icon: 'shield', title: '안개 속의 추적자',
        text: '붉은 안개 너머로 푸른 렌즈 두 개가 천천히 다가온다. 아직 이쪽을 보지는 못했다.',
        choices: [
          {
            label: '숨는다', risk: 'low',
            hint: function (S) { return '고철 +' + S(10) + ' 확정'; },
            outcomes: [
              { p: 1, gain: { scrap: 10 }, text: '폐차 더미에 엎드려 숨을 죽였다. 렌즈가 스쳐 지나갔다.' }
            ]
          },
          {
            label: '기습한다', risk: 'high',
            hint: function (S) { return '성공 50% · 데이터칩 +' + S(2) + ', 고철 +' + S(36) + ' / 실패 시 체력 -20'; },
            outcomes: [
              { p: 0.5, gain: { chip: 2, scrap: 36 }, text: '등 뒤에서 내려쳤다. 추적자가 무릎을 꿇으며 코어를 토해냈다.' },
              { p: 0.5, hp: -20, gain: { scrap: 8 }, text: '렌즈가 먼저 움직였다. 갈비뼈가 울리고 안개를 뚫고 도망쳤다.' }
            ]
          }
        ]
      },
      {
        id: 'medkit', icon: 'ration', title: '의료 캐비닛',
        text: '약국 창고에 잠긴 의료 캐비닛. 유리 너머로 붕대와 정제가 보인다. 봉인이 부식되어 있다.',
        choices: [
          {
            label: '뜯어서 뒤진다', risk: 'mid',
            hint: function (S) { return '성공 65% · 배급 +' + S(3) + ', 체력 +' + S(10) + ' / 실패 시 체력 -10'; },
            outcomes: [
              { p: 0.65, gain: { ration: 3 }, hp: 10, text: '붕대와 정제를 챙겼다. 상처에 감으니 숨이 쉬어졌다.' },
              { p: 0.35, hp: -10, text: '부식된 선반이 무너져 내렸다. 유리 조각이 팔을 그었다.' }
            ]
          },
          {
            label: '그냥 지나친다', risk: 'low',
            hint: function (S) { return '네온셀 +' + S(10) + ' 확정'; },
            outcomes: [
              { p: 1, gain: { cell: 10 }, text: '캐비닛은 두고 복도 끝 배터리만 챙겼다.' }
            ]
          }
        ]
      },
      {
        id: 'terminal', icon: 'chip', title: '정체불명의 단말기',
        text: '아직 켜져 있는 단말기. 화면에는 "접속하시겠습니까?"라는 문구와 깜빡이는 포트가 있다.',
        choices: [
          {
            label: '해킹한다', risk: 'high',
            hint: function (S) { return '성공 55% · 데이터칩 +' + S(2) + ', 경험치 +' + S(35) + ' / 실패 시 전력 -25, 체력 -8'; },
            outcomes: [
              { p: 0.55, gain: { chip: 2 }, xp: 35, text: '방화벽이 열렸다. 6년 전 도시 기록 일부가 흘러나왔다.' },
              { p: 0.45, hp: -8, bat: -25, text: '역추적이 걸렸다. 단말기가 타 버리며 감전됐다.' }
            ]
          },
          {
            label: '분해한다', risk: 'low',
            hint: function (S) { return '네온셀 +' + S(12) + ' 확정'; },
            outcomes: [
              { p: 1, gain: { cell: 12 }, text: '케이스를 뜯어 배터리와 구리선을 챙겼다.' }
            ]
          }
        ]
      },
      {
        id: 'bridge', icon: 'exp', title: '끊긴 다리',
        text: '반쯤 무너진 스카이 브릿지. 곧게 건너면 멀리 돌아가지 않아도 된다. 아래는 붉은 안개다.',
        choices: [
          {
            label: '뛰어넘는다', risk: 'high',
            hint: function (S) { return '성공 60% · 고철 +' + S(34) + ', 경험치 +' + S(25) + ' / 실패 시 체력 -22'; },
            outcomes: [
              { p: 0.6, gain: { scrap: 34 }, xp: 25, text: '세 걸음 만에 반대편에 착지했다. 다리가 뒤에서 무너졌다.' },
              { p: 0.4, hp: -22, gain: { scrap: 6 }, text: '발이 미끄러졌다. 난간을 잡고 겨우 매달려 올라왔다.' }
            ]
          },
          {
            label: '돌아간다', risk: 'low',
            hint: function (S) { return '고철 +' + S(8) + ' 확정'; },
            outcomes: [
              { p: 1, gain: { scrap: 8 }, text: '먼 길을 돌았다. 다리는 무사하다.' }
            ]
          }
        ]
      },
      {
        id: 'skyloft', icon: 'skyway', title: '상층부 옥상 정원',
        text: '구름 위 옥상 정원. 자동 급수 장치가 아직 돌아가고, 탱크에는 물이 절반쯤 남아 있다. 사이렌 소리가 점점 가까워진다.',
        choices: [
          {
            label: '급수 밸브를 연다', risk: 'mid',
            hint: function (S) { return '성공 70% · 배급 +' + S(4) + ', 체력 +' + S(14) + ' / 실패 시 체력 -8, 배급 +1'; },
            outcomes: [
              { p: 0.7, gain: { ration: 4 }, hp: 14, text: '탱크를 통째로 배낭에 부었다. 6년 만의 깨끗한 물맛.' },
              { p: 0.3, gain: { ration: 1 }, hp: -8, text: '밸브가 튀어 탱크가 터졌다. 젖은 몸으로 계단을 내려왔다.' }
            ]
          },
          {
            label: '정원을 지나친다', risk: 'low',
            hint: function (S) { return '네온셀 +' + S(14) + ' 확정'; },
            outcomes: [
              { p: 1, gain: { cell: 14 }, text: '관수 펌프의 셀만 뽑아 챙겼다. 정원은 다음 사람 몫으로 남겼다.' }
            ]
          }
        ]
      },
      {
        id: 'relay', icon: 'orbit', title: '궤도 중계 안테나',
        text: '정거장 외벽에 붙은 중계 안테나. 주파수를 맞추면 궤도 기록이 흘러나올 것 같다. 전력이 급격히 빨려 들어간다.',
        choices: [
          {
            label: '신호를 증폭한다', risk: 'high',
            hint: function (S) { return '성공 50% · 데이터칩 +' + S(3) + ', 경험치 +' + S(60) + ' / 실패 시 전력 -30, 체력 -12'; },
            outcomes: [
              { p: 0.5, gain: { chip: 3 }, xp: 60, text: '궤도 로그가 쏟아졌다. 여명 프로토콜의 이전 버전이었다.' },
              { p: 0.5, hp: -12, bat: -30, text: '과부하가 역류해 벙커 전력이 꺼졌다. 손이 타들어갔다.' }
            ]
          },
          {
            label: '배터리 팩만 뜯는다', risk: 'low',
            hint: function (S) { return '네온셀 +' + S(18) + ' 확정'; },
            outcomes: [
              { p: 1, gain: { cell: 18 }, text: '안테나를 분해해 배터리 팩만 회수했다. 신호는 미련 없이 껐다.' }
            ]
          }
        ]
      },
      {
        id: 'husk', icon: 'mech', title: '폐허 격납고 드론 잔해',
        text: '무너진 격납고에 옛 정찰 드론 서너 기가 기대어 있다. 하나는 아직 코어가 푸르게 맥박친다.',
        choices: [
          {
            label: '코어에 직결한다', risk: 'high',
            hint: function (S) { return '성공 55% · 코어 +1, 고철 +' + S(55) + ' / 실패 시 체력 -18, 전력 -20'; },
            outcomes: [
              { p: 0.55, gain: { core: 1, scrap: 55 }, text: '코어가 손끝에서 울렸다. 드론들이 일제히 고개를 숙였다.' },
              { p: 0.45, hp: -18, bat: -20, text: '남은 전하가 한꺼번에 터졌다. 격납고 철문을 붙잡고 버텼다.' }
            ]
          },
          {
            label: '부품만 긁어모은다', risk: 'low',
            hint: function (S) { return '고철 +' + S(26) + ' 확정'; },
            outcomes: [
              { p: 1, gain: { scrap: 26 }, text: '날개와 프레임을 뜯어 고철로 챙겼다. 코어는 건드리지 않았다.' }
            ]
          }
        ]
      },
      {
        id: 'siren', icon: 'street', title: '울리는 네온 경보 구역',
        text: '꺼진 줄 알았던 경보탑이 다시 울린다. 소리를 따라 추적자들이 몰려올지도 모른다. 탑 아래에는 부품 상자가 쌓여 있다.',
        choices: [
          {
            label: '경보를 역이용한다', risk: 'high',
            hint: function (S) { return '성공 60% · 고철 +' + S(60) + ', 데이터칩 +' + S(1) + ' / 실패 시 체력 -14'; },
            outcomes: [
              { p: 0.6, gain: { scrap: 60, chip: 1 }, text: '경보를 반대편으로 돌려 추적자를 유인하고 상자를 비웠다.' },
              { p: 0.4, hp: -14, gain: { scrap: 10 }, text: '추적자가 먼저 도착했다. 상자는 두고 지붕을 넘어 달아났다.' }
            ]
          },
          {
            label: '조용히 빠져나간다', risk: 'low',
            hint: function (S) { return '고철 +' + S(12) + ', 네온셀 +' + S(6) + ' 확정'; },
            outcomes: [
              { p: 1, gain: { scrap: 12, cell: 6 }, text: '경보를 등지고 골목을 빠져나왔다. 발소리만 남았다.' }
            ]
          }
        ]
      }
    ],

    /* ---------------- 일일 미션 풀 (매일 3개 추첨 · 자정 리셋) ---------------- */
    missions: [
      { id: 'm_exp', name: '폐허 답사', desc: '탐색 5회 완료', type: 'exp', n: 5, reward: { scrap: 140, ration: 3 }, xp: 30 },
      { id: 'm_raid', name: '문 앞의 사수', desc: '습격 3회 격퇴', type: 'raid', n: 3, reward: { cell: 45, chip: 1 }, xp: 40 },
      { id: 'm_buy', name: '기지 확장', desc: '시설 강화 4회', type: 'buy', n: 4, reward: { scrap: 120, ration: 4 }, xp: 30 },
      { id: 'm_item', name: '장비 수집', desc: '장비 2개 획득', type: 'item', n: 2, reward: { chip: 1, cell: 30 }, xp: 35 },
      { id: 'm_choice', name: '결단의 순간', desc: '탐색 선택지 2회 처리', type: 'choice', n: 2, reward: { scrap: 160 }, xp: 45 },
      { id: 'm_crit', name: '정확한 사격', desc: '터렛 크리티컬 1회 명중', type: 'crit', n: 1, reward: { scrap: 100, cell: 20 }, xp: 50 }
    ],

    /* ---------------- 시설 시너지 (레벨이 다른 시설을 밀어준다) ---------------- */
    synergy: [
      { from: 'gen', to: 'drone', per: 2.5, text: '발전기 → 드론 고철 생산' },
      { from: 'filter', to: 'ration', per: 2.0, text: '정수 필터 → 배급 생산·회복' },
      { from: 'drone', to: 'gen', per: 1.5, text: '드론 → 네온셀 생산' }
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
          { type: 'res', key: 'chip', n: 14, label: '데이터칩 14개 보유' },
          { type: 'fac', id: 'cyber', lv: 3, label: '사이버네틱 개조 Lv.3' },
          { type: 'hp', n: 70, label: '체력 70% 이상 유지' }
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
          { type: 'res', key: 'core', n: 6, label: '코어 조각 6개 회수' },
          { type: 'fac', id: 'turret', lv: 4, label: '방어 터렛 Lv.4' },
          { type: 'zone', id: 'tower', n: 3, label: '코어 타워 탐색 3회' }
        ],
        reward: { scrap: 700, cell: 260, chip: 5, ration: 14 },
        xp: 500, item: { tier: 4 },
        outro: [
          { who: 'luna', text: '코어 연결. 전력 3%… 12%… 47%…' },
          { who: 'kai', text: '숨이 쉬어진다.' },
          { who: 'luna', text: '새벽 4시 07분. 네오서울에 6년 만의 첫 불빛이 켜졌어.' },
          { who: 'luna', text: '…근데 카이. 상층부에서 응답이 왔어. 사람이야.' }
        ]
      },
      {
        n: 6, name: '6장', title: '상층부의 불빛', place: '네오서울 상층 · 스카이 브릿지',
        intro: [
          { who: 'luna', text: '전력망이 살아나자 상층부에서 신호가 올라왔어. 반복되는 구조 요청이야.' },
          { who: 'kai', text: '6년 동안 위에 사람이 있었어?' },
          { who: 'luna', text: '적어도 한 명은. 브릿지 위에 촛불이 늘어서 있어. 방금 켜졌어.' }
        ],
        goals: [
          { type: 'zone', id: 'skyway', n: 2, label: '스카이 브릿지 탐색 2회' },
          { type: 'fac', id: 'gen', lv: 11, label: '네온 발전기 Lv.11' },
          { type: 'res', key: 'chip', n: 12, label: '데이터칩 12개 보유' }
        ],
        reward: { scrap: 900, cell: 340, chip: 6, ration: 16 },
        xp: 700, item: { tier: 5 },
        outro: [
          { who: 'luna', text: '상층부 거주 구역을 찾았어. 문 앞에 사람이 서 있어.' },
          { who: 'kai', text: '…6년 만에 처음 보는 얼굴이네.' },
          { who: 'luna', text: '그 사람이 말했어. "아래에서 불이 켜진 걸 봤다"고.' }
        ]
      },
      {
        n: 7, name: '7장', title: '궤도에서 온 신호', place: '궤도 엘리베이터 · 정거장 07',
        intro: [
          { who: 'luna', text: '상층부 사람들이 알려줬어. 궤도 정거장이 아직 살아 있다고.' },
          { who: 'kai', text: '궤도에 누가 있어?' },
          { who: 'luna', text: '모르겠어. 다만 6년 내내 우리 벙커 좌표를 호출하고 있었어.' }
        ],
        goals: [
          { type: 'zone', id: 'orbit', n: 2, label: '궤도 엘리베이터 탐색 2회' },
          { type: 'fac', id: 'turret', lv: 11, label: '방어 터렛 Lv.11' },
          { type: 'survive', n: 5, label: '습격 5회 생존' }
        ],
        reward: { scrap: 1200, cell: 460, chip: 8, ration: 20 },
        xp: 900, item: { tier: 5 },
        outro: [
          { who: 'luna', text: '궤도 기록을 복원했어. 카이, 이건… 네가 남긴 거야.' },
          { who: 'kai', text: '내가? 궤도에 뭘 남겼다고.' },
          { who: 'luna', text: '여명 프로토콜. 도시를 다시 켜는 마지막 열쇠야. 지상 0미터에 있어.' }
        ]
      },
      {
        n: 8, name: '8장', title: '진정한 여명', place: '여명 코어 · 지상 0m',
        intro: [
          { who: 'luna', text: '여명 프로토콜은 코어를 한 번 더 건드려. 이번엔 되돌릴 수 없어.' },
          { who: 'kai', text: '그럼 되돌릴 필요 없는 쪽으로 하자.' },
          { who: 'luna', text: '…응. 카이. 난 네가 돌아오는 쪽에 걸게.' }
        ],
        goals: [
          { type: 'res', key: 'core', n: 10, label: '코어 조각 10개 회수' },
          { type: 'zone', id: 'dawn', n: 3, label: '여명 코어 탐색 3회' },
          { type: 'res', key: 'chip', n: 20, label: '데이터칩 20개 보유' }
        ],
        reward: { scrap: 1800, cell: 700, chip: 10, ration: 24 },
        xp: 1200, item: { tier: 5 }, ending: true,
        outro: [
          { who: 'luna', text: '여명 프로토콜 가동. 전력 100%. 도시 전체가 깨어나고 있어.' },
          { who: 'kai', text: '6년 만에, 문을 열자.' },
          { who: 'luna', text: '지상 0미터. 카이, 햇빛이야.' }
        ]
      }
    ],

    ending: {
      title: '진정한 여명',
      lines: [
        '여명 프로토콜이 끝났다. 네오서울의 모든 창에 불이 켜졌다.',
        '지상 0미터, 6년 만에 열린 문 앞에 사람들이 모여 있다.',
        '카이는 문을 나서며 뒤를 돌아봤다. 루나가 어깨 옆에서 맴돈다.'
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
      bossAlert: [
        '경보 등급 상향! 상층부 정예야 — 한 번으로 안 끝나!',
        '정예 추적자 접근. 2단 조준으로 두 번 맞춰!',
        '저건 일반이 아니야. 집중해, 카이.'
      ],
      bossWin: [
        '정예 격퇴. 상층부가 조용해졌어.',
        '저걸 혼자 잡았어. 기록해둘게.',
        '코어 조각을 토해냈어. 이건 컸어.'
      ],
      bossLose: [
        '정예에게 문이 뚫렸어! 카이, 상처부터!',
        '한 단계 위였어. 터렛을 더 올려야 해.',
        '이긴 줄 알았는데… 물러나, 지금은.'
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
      tipSkill: '레벨업하면 스킬 포인트가 생겨. 강화 탭에서 찍어.',
      choice: [
        '카이, 판단은 네가 해. 난 뒤를 볼게.',
        '갈림길이야. 어느 쪽이든 지켜볼게.',
        '여기서 갈리는 것 같아. 무리하지 마.'
      ],
      crit: [
        '명중! 완벽했어.',
        '한 발에 끝났네. 터렛이 자랑하러 왔어.',
        '크리티컬. 문 앞이 깨끗해졌어.'
      ],
      mission: [
        '오늘의 임무 완료. 보상 챙겨.',
        '임무 기록해뒀어. 수령 버튼 눌러.'
      ]
    },

    /* ---------------- 안내 문구 ---------------- */
    tutorial: {
      buy: '발전기부터 올려보자. 전력이 오르면 모든 생산이 빨라져.',
      exp: '편의점은 15초면 다녀와. 첫 수확 가보자.',
      feed: '체력이 떨어지면 배급으로 회복. 배급이 없으면 탐색으로.',
      repair: '전력이 40% 아래면 수리. 생산이 눈에 띄게 느려져.',
      purge: '정화도가 40% 아래면 필터를 돌려. 공기가 나빠지면 체력이 녹아.',
      item: '장비를 얻었어. 강화 탭에서 끼면 능력이 붙어.',
      chapter: '챕터 목표를 모두 채우면 이야기가 진행돼.',
      choice: '탐색 중 갈림길이 나오면 직접 골라. 위험할수록 보상도 커.',
      crit: '습격 경보가 뜨면 게이지가 노란 존에 올 때 발사!를 눌러.',
      mission: '오늘의 임무 3개는 매일 자정에 새로 나와. 완료하면 수령.'
    },

    credit: '아트·사운드: 절차 생성 · 폰트 Galmuri (quiple, SIL OFL 1.1)'
  };

  root.CSG_CONTENT = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
