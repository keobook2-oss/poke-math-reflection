export const POKEMON_DEX = [
  { id: 25, name: '피카츄', type: '전기', role: '암산 스파크', rarity: 'COMMON', desc: '빠른 암산과 핵심 개념 포착에 강한 파트너!' },
  { id: 1, name: '이상해씨', type: '풀', role: '개념 뿌리', rarity: 'COMMON', desc: '기초 개념의 뿌리를 단단히 내려주는 파트너!' },
  { id: 4, name: '파이리', type: '불꽃', role: '풀이 열정', rarity: 'COMMON', desc: '어려운 문제도 포기하지 않는 불꽃 같은 끈기!' },
  { id: 7, name: '꼬부기', type: '물', role: '논리 방패', rarity: 'COMMON', desc: '계산 실수를 막아주는 차분한 검산의 달인!' },
  { id: 133, name: '이브이', type: '노말', role: '다중 풀이', rarity: 'COMMON', desc: '여러 가지 풀이법으로 진화할 수 있는 가능성!' },
  { id: 39, name: '푸린', type: '페어리', role: '공식 암기', rarity: 'COMMON', desc: '리듬처럼 공식을 오래 기억하게 해주는 파트너!' },
  { id: 94, name: '팬텀', type: '고스트', role: '함정 간파', rarity: 'RARE', desc: '문제 속 숨은 조건과 함정을 꿰뚫어 봅니다.' },
  { id: 143, name: '잠만보', type: '노말', role: '멘탈 수호', rarity: 'RARE', desc: '긴 서술형 문제 앞에서도 흔들리지 않는 평정심!' },
  { id: 448, name: '루카리오', type: '격투', role: '파동 추론', rarity: 'RARE', desc: '조건 사이의 논리적 파동을 읽어내는 추론가!' },
  { id: 282, name: '가디안', type: '에스퍼', role: '기하 직관', rarity: 'RARE', desc: '도형의 대칭과 보조선을 한눈에 찾아냅니다.' },
  { id: 658, name: '개굴닌자', type: '물', role: '함수 수리검', rarity: 'EPIC', desc: '그래프의 교점과 기울기를 날카롭게 포착합니다.' },
  { id: 778, name: '따라큐', type: '고스트', role: '오답 분석', rarity: 'EPIC', desc: '내가 자주 틀리는 패턴을 정확히 짚어냅니다.' },
  { id: 149, name: '망나뇽', type: '드래곤', role: '응용 비행', rarity: 'EPIC', desc: '단원 통합 응용 문제를 거침없이 돌파합니다.' },
  { id: 445, name: '한카리아스', type: '드래곤', role: '킬러 분쇄', rarity: 'EPIC', desc: '고난도 심화 문항을 정면 돌파하는 에이스!' },
  { id: 150, name: '뮤츠', type: '에스퍼', role: '초월 증명', rarity: 'LEGEND', desc: '수학적 증명과 추상화 능력이 극대화된 전설!' },
  { id: 384, name: '레쿠쟈', type: '드래곤', role: '무한 사고', rarity: 'LEGEND', desc: '수학의 모든 영역을 아우르는 최강의 파트너!' },
  { id: 26, name: '라이츄', type: '전기', role: '초고속 암산', rarity: 'RARE', desc: '피카츄가 진화해 번개처럼 빠르게 식을 세웁니다!' },
  { id: 2, name: '이상해풀', type: '풀', role: '개념 줄기', rarity: 'RARE', desc: '기초 개념을 탄탄히 연결해 응용력을 키웁니다!' },
  { id: 3, name: '이상해꽃', type: '풀', role: '개념 만개', rarity: 'EPIC', desc: '모든 수학 개념이 하나의 꽃으로 피어났습니다!' },
  { id: 5, name: '리자드', type: '불꽃', role: '열정 돌파', rarity: 'RARE', desc: '어려운 서술형 문제도 거침없이 파고듭니다!' },
  { id: 6, name: '리자몽', type: '불꽃', role: '킬러 화염', rarity: 'EPIC', desc: '최고난도 문항을 불꽃처럼 녹여버리는 에이스!' },
  { id: 8, name: '어니부기', type: '물', role: '정밀 검산', rarity: 'RARE', desc: '꼬부기가 진화해 단 하나의 계산 실수도 놓치지 않습니다!' },
  { id: 9, name: '거북왕', type: '물', role: '완벽 수호', rarity: 'EPIC', desc: '어떤 함정 문제 앞에서도 흔들리지 않는 완벽한 검산!' },
  { id: 134, name: '샤미드', type: '물', role: '유연한 사고', rarity: 'RARE', desc: '물처럼 유연하게 다양한 풀이법을 떠올립니다!' }
];

export const EVOLUTION_MAP = {
  25: { to: 26, reqLevel: 3 },
  1: { to: 2, reqLevel: 3 },
  2: { to: 3, reqLevel: 5 },
  4: { to: 5, reqLevel: 3 },
  5: { to: 6, reqLevel: 5 },
  7: { to: 8, reqLevel: 3 },
  8: { to: 9, reqLevel: 5 },
  133: { to: 134, reqLevel: 3 }
};

export function getPokemonSprite(id) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

export function getPokemonFallbackSvg(id, name = 'POKE', locked = false) {
  const palette = ['#facc15', '#4ade80', '#f87171', '#60a5fa', '#c084fc', '#f472b6'];
  const bg = locked ? '#d1d5db' : palette[Number(id) % palette.length];
  const label = locked ? '?' : `#${id}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
    <rect x="4" y="4" width="72" height="72" rx="14" fill="${bg}" stroke="#111827" stroke-width="4"/>
    <path d="M12 40 H68" stroke="#111827" stroke-width="4"/>
    <circle cx="40" cy="40" r="10" fill="#ffffff" stroke="#111827" stroke-width="4"/>
    <text x="40" y="24" text-anchor="middle" font-family="monospace" font-size="13" font-weight="bold" fill="#111827">${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function getSquirtleStampSvg(slotNumber, style = 'squirtle_classic') {
  const isSpecial = style === 'squirtle_cool';
  const ink = isSpecial ? '#dc2626' : '#0066cc';
  const paper = isSpecial ? '#fff5f5' : '#f0f7ff';
  const pid = `dots_${slotNumber}_${isSpecial ? 'r' : 'b'}`;
  const eyes = isSpecial
    ? `<polygon points="29,34 45,34 43,42 31,42" fill="${ink}"/>
       <polygon points="55,34 71,34 69,42 57,42" fill="${ink}"/>
       <line x1="45" y1="36" x2="55" y2="36" stroke="${ink}" stroke-width="2.6"/>`
    : `<!-- Left big eye -->
       <ellipse cx="36" cy="39" rx="5.5" ry="7.8" fill="${ink}"/>
       <ellipse cx="34.5" cy="36.2" rx="1.8" ry="2.8" fill="${paper}"/>
       <path d="M40 31 L43 29" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
       <!-- Right winking eye -->
       <path d="M58 33 C55 37 55 41 61 44" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
       <path d="M62 36 L65 34" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100">
    <defs>
      <pattern id="${pid}" width="4" height="4" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="0.9" fill="${ink}" opacity="0.55"/>
      </pattern>
    </defs>
    <!-- Stamp base circle -->
    <circle cx="50" cy="50" r="46" fill="${paper}" stroke="${ink}" stroke-width="4"/>
    <!-- Halftone dot ring accent (top-left & bottom) -->
    <path d="M12 45 A39 39 0 0 1 56 11" fill="none" stroke="url(#${pid})" stroke-width="6"/>
    <path d="M24 84 A39 39 0 0 0 78 82" fill="none" stroke="url(#${pid})" stroke-width="6"/>
    <!-- Geometric side framing arcs like ZENIGAME stamp -->
    <path d="M15 36 Q27 48 16 68" fill="none" stroke="${ink}" stroke-width="2.5"/>
    <path d="M85 36 Q73 48 84 68" fill="none" stroke="${ink}" stroke-width="2.5"/>
    <line x1="12" y1="54" x2="25" y2="48" stroke="${ink}" stroke-width="2.2"/>
    <line x1="88" y1="54" x2="75" y2="48" stroke="${ink}" stroke-width="2.2"/>
    <!-- Squirtle head outline -->
    <path d="M27 42 C25 26 36 18 50 18 C64 18 75 26 73 42 C72 52 64 58 50 58 C36 58 28 52 27 42 Z" fill="${paper}" stroke="${ink}" stroke-width="3"/>
    ${eyes}
    <!-- Nostrils -->
    <circle cx="47" cy="46" r="1.1" fill="${ink}"/>
    <circle cx="53" cy="46" r="1.1" fill="${ink}"/>
    <!-- Big happy smile -->
    <path d="M35 49 Q50 53 65 49 Q59 58 50 58 Q41 58 35 49 Z" fill="${paper}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
    <!-- Shell collar lines -->
    <path d="M35 58 L32 70 M65 58 L68 70 M33 65 L67 65 M50 65 L50 72" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
    <!-- Bottom KEOBOOK2 banner -->
    <rect x="20" y="71" width="60" height="14" rx="3" fill="${ink}"/>
    <text x="50" y="81.5" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="9.5" font-weight="900" letter-spacing="0.7" fill="${paper}">KEOBOOK2</text>
    <text x="50" y="93" text-anchor="middle" font-family="monospace" font-size="7.5" font-weight="900" fill="${ink}">#${slotNumber}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function getPokemonById(id) {
  return POKEMON_DEX.find((p) => p.id === Number(id)) || POKEMON_DEX[0];
}

export const MATH_UNITS_BY_GRADE = {
  1: [
    '소인수분해',
    '정수와 유리수',
    '문자와 식 · 일차방정식',
    '좌표평면과 그래프',
    '기본 도형과 작도',
    '평면도형과 입체도형',
    '자료의 정리와 해석'
  ],
  2: [
    '유리수와 순환소수',
    '지수법칙과 식의 계산',
    '일차부등식과 연립방정식',
    '일차함수',
    '도형의 성질',
    '도형의 닮음',
    '피타고라스 정리',
    '경우의 수와 확률'
  ],
  3: [
    '제곱근과 실수',
    '다항식의 곱셈과 인수분해',
    '이차방정식',
    '이차함수',
    '삼각비',
    '원의 성질',
    '통계'
  ]
};

export const MATH_UNITS_PRESET = [
  '소인수분해와 정수',
  '문자와 식 · 일차방정식',
  '좌표평면과 그래프',
  '유리수와 순환소수',
  '부등식과 연립방정식',
  '일차함수와 그래프',
  '도형의 성질과 닮음',
  '피타고라스 정리',
  '제곱근과 실수',
  '다항식의 곱셈과 인수분해',
  '이차방정식',
  '이차함수',
  '삼각비와 원의 성질',
  '확률과 통계',
  '고등 수학 · 미적분/수열'
];

export const MISTAKE_REASONS = [
  '완벽히 해결!',
  '계산 실수',
  '개념 이해 부족',
  '문제 해석 오류',
  '공식 적용 착오',
  '시간 부족'
];

export const TEACHER_STAMPS = [
  { id: 'great', label: '⚡ 참 잘했어요!' },
  { id: 'grit', label: '🔥 끈기 최고!' },
  { id: 'genius', label: '📐 수학 논리왕!' },
  { id: 'concept', label: '💡 개념 완벽!' }
];

export const STADIUM_BOSSES = [
  { id: 94, name: '함정 미궁 팬텀', level: 'LV.12', unit: '일차방정식' },
  { id: 445, name: '기울기 폭주 한카리아스', level: 'LV.18', unit: '일차함수' },
  { id: 248, name: '피타고라스 마기라스', level: 'LV.24', unit: '도형과 피타고라스' },
  { id: 150, name: '근의 공식 뮤츠', level: 'LV.30', unit: '이차방정식' }
];

export function generateMathQuiz() {
  const templates = [
    () => {
      const a = Math.floor(Math.random() * 5) + 2;
      const x = Math.floor(Math.random() * 7) + 2;
      const b = Math.floor(Math.random() * 9) + 1;
      const rhs = a * x + b;
      return {
        boss: STADIUM_BOSSES[0],
        question: `일차방정식 ${a}x + ${b} = ${rhs} 의 해 x는?`,
        choices: shuffle([x, x + 1, x - 1, x + 2]),
        answer: String(x),
        hint: `양변에서 ${b}를 뺀 뒤 ${a}로 나누어 보세요!`
      };
    },
    () => {
      const m = Math.floor(Math.random() * 4) + 2;
      const x = Math.floor(Math.random() * 4) + 1;
      const k = Math.floor(Math.random() * 5) + 1;
      const y = m * x + k;
      return {
        boss: STADIUM_BOSSES[1],
        question: `일차함수 y = ${m}x + ${k} 에서 x = ${x} 일 때, y의 값은?`,
        choices: shuffle([y, y + 2, y - 1, m + x + k]),
        answer: String(y),
        hint: `x 자리에 ${x}를 대입하여 ${m} × ${x} + ${k}를 계산하세요!`
      };
    },
    () => {
      const triples = [
        [3, 4, 5],
        [6, 8, 10],
        [5, 12, 13],
        [8, 15, 17]
      ];
      const [a, b, c] = triples[Math.floor(Math.random() * triples.length)];
      return {
        boss: STADIUM_BOSSES[2],
        question: `직각삼각형에서 직각을 낀 두 변의 길이가 ${a}, ${b}일 때 빗변의 길이는?`,
        choices: shuffle([c, c + 1, c - 1, a + b]),
        answer: String(c),
        hint: `피타고라스 정리 a² + b² = c² 를 이용해 보세요!`
      };
    },
    () => {
      const r1 = Math.floor(Math.random() * 4) + 1;
      const r2 = r1 + Math.floor(Math.random() * 4) + 1;
      const sum = r1 + r2;
      const prod = r1 * r2;
      return {
        boss: STADIUM_BOSSES[3],
        question: `이차방정식 x² - ${sum}x + ${prod} = 0 의 두 근의 합은?`,
        choices: shuffle([sum, prod, sum - 2, -sum]),
        answer: String(sum),
        hint: `(x - ${r1})(x - ${r2}) = 0 으로 인수분해하거나 근과 계수의 관계를 쓰세요!`
      };
    }
  ];

  return templates[Math.floor(Math.random() * templates.length)]();
}

function shuffle(arr) {
  const copy = [...new Set(arr.map(String))];
  while (copy.length < 4) {
    copy.push(String(Number(copy[0]) + copy.length + 2));
  }
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Type Matchup Chart & Skills for Gym / Friendly Battles
export const TYPE_SKILLS = {
  전기: ['10만볼트', '전광석화', '볼트태클', '번개', '일렉트릭네트'],
  풀: ['덩굴채찍', '솔라빔', '리프스톰', '씨폭탄', '기가드레인'],
  불꽃: ['화염방사', '불대문자', '니트로차지', '플레어드라이브', '불꽃세례'],
  물: ['물대포', '하이드로펌프', '아쿠아테일', '파도타기', '열탕'],
  노말: ['몸통박치기', '파괴광선', '이판사판태클', '전광석화', '스피드스타'],
  페어리: ['문포스', '매지컬샤인', '치근거리기', '드레인키스', '요정의바람'],
  고스트: ['섀도볼', '섀도클로', '놀래키기', '야습', '병상첨병'],
  격투: ['파동탄', '인파이트', '마하펀치', '폭발펀치', '성스러운칼'],
  에스퍼: ['사이코키네시스', '미래예지', '사념의박치기', '사이코쇼크', '환상빔'],
  드래곤: ['용의파동', '역린', '용성군', '드래곤클로', '용의숨결']
};

const TYPE_EFFECTIVENESS = {
  물: { 불꽃: 1.5, 풀: 0.7, 드래곤: 0.7 },
  불꽃: { 풀: 1.5, 물: 0.7, 드래곤: 0.7 },
  풀: { 물: 1.5, 불꽃: 0.7, 드래곤: 0.7 },
  전기: { 물: 1.5, 풀: 0.7, 드래곤: 0.7 },
  격투: { 노말: 1.5, 에스퍼: 0.7, 고스트: 0.5 },
  에스퍼: { 격투: 1.5, 에스퍼: 0.7 },
  고스트: { 고스트: 1.5, 에스퍼: 1.5, 노말: 0.5 },
  페어리: { 드래곤: 1.5, 격투: 1.5, 불꽃: 0.7 },
  드래곤: { 드래곤: 1.5, 페어리: 0.5 }
};

export function getTypeMultiplier(attackerType, defenderType) {
  return TYPE_EFFECTIVENESS[attackerType]?.[defenderType] ?? 1.0;
}

export function createPokemonInstance(pokeId, level = 1) {
  const poke = getPokemonById(pokeId);
  const baseByRarity = {
    COMMON: { hp: 45, atk: 18, def: 15 },
    RARE: { hp: 55, atk: 24, def: 20 },
    EPIC: { hp: 68, atk: 30, def: 25 },
    LEGEND: { hp: 85, atk: 38, def: 32 }
  };
  const base = baseByRarity[poke.rarity] || baseByRarity.COMMON;
  const lv = Math.max(1, Number(level) || 1);
  const rand = (n) => Math.floor(Math.random() * n);
  const skillPool = [...(TYPE_SKILLS[poke.type] || TYPE_SKILLS.노말)];
  for (let i = skillPool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [skillPool[i], skillPool[j]] = [skillPool[j], skillPool[i]];
  }
  return {
    level: lv,
    hp: base.hp + rand(6) + (lv - 1) * 2,
    atk: base.atk + rand(4) + (lv - 1) * 1,
    def: base.def + rand(4) + (lv - 1) * 1,
    skills: skillPool.slice(0, 2),
    last_gym_battle_at: null
  };
}

export function ensurePokemonStats(student) {
  const collection = Array.isArray(student?.collection) && student.collection.length ? student.collection : [25];
  const existing = student?.pokemon_stats && typeof student.pokemon_stats === 'object' ? { ...student.pokemon_stats } : {};
  let changed = false;
  for (const id of collection) {
    const key = String(id);
    if (!existing[key] || !existing[key].hp) {
      existing[key] = createPokemonInstance(id, 1);
      changed = true;
    }
  }
  return { stats: existing, changed };
}

export function getHighestLevelPokemon(student) {
  const collection = Array.isArray(student?.collection) && student.collection.length ? student.collection : [25];
  const stats = student?.pokemon_stats || {};
  let bestId = Number(student?.partner_pokemon_id || collection[0] || 25);
  let bestLv = stats[String(bestId)]?.level || 1;
  for (const id of collection) {
    const lv = stats[String(id)]?.level || 1;
    if (lv > bestLv) {
      bestLv = lv;
      bestId = Number(id);
    }
  }
  return { id: bestId, level: bestLv, info: getPokemonById(bestId), stats: stats[String(bestId)] || createPokemonInstance(bestId, bestLv) };
}

export const GYM_COOLDOWN_MS = 12 * 60 * 60 * 1000;

export function getGymCooldownRemainingMs(stat) {
  if (!stat?.last_gym_battle_at) return 0;
  const elapsed = Date.now() - new Date(stat.last_gym_battle_at).getTime();
  return Math.max(0, GYM_COOLDOWN_MS - elapsed);
}

export function formatDurationMs(ms) {
  const totalSec = Math.ceil(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  if (h > 0) return `${h}시간 ${m}분`;
  return `${Math.max(1, m)}분`;
}

export function simulatePokemonBattle(teamAIds, statsA, nameA, teamBIds, statsB, nameB) {
  const buildUnit = (id, statsMap) => {
    const info = getPokemonById(id);
    const st = statsMap?.[String(id)] || createPokemonInstance(id, 1);
    return {
      id: Number(id),
      name: info.name,
      type: info.type,
      level: st.level || 1,
      maxHp: st.hp || 45,
      hp: st.hp || 45,
      atk: st.atk || 18,
      def: st.def || 15,
      skills: Array.isArray(st.skills) && st.skills.length ? st.skills : ['몸통박치기']
    };
  };

  const queueA = teamAIds.map((id) => buildUnit(id, statsA));
  const queueB = teamBIds.map((id) => buildUnit(id, statsB));
  const logs = [];
  let idxA = 0;
  let idxB = 0;
  let turn = 1;

  while (idxA < queueA.length && idxB < queueB.length && turn <= 60) {
    const a = queueA[idxA];
    const b = queueB[idxB];
    const aFirst = a.level >= b.level;
    const order = aFirst ? [[a, b, nameA, nameB, 'A'], [b, a, nameB, nameA, 'B']] : [[b, a, nameB, nameA, 'B'], [a, b, nameA, nameB, 'A']];

    for (const [atkUnit, defUnit, atkOwner, defOwner, side] of order) {
      if (atkUnit.hp <= 0 || defUnit.hp <= 0) continue;
      const skill = atkUnit.skills[Math.floor(Math.random() * atkUnit.skills.length)];
      const mult = getTypeMultiplier(atkUnit.type, defUnit.type);
      const crit = Math.random() < 0.12 ? 1.5 : 1.0;
      const variance = 0.85 + Math.random() * 0.3;
      const raw = Math.max(4, (atkUnit.atk * 1.15 - defUnit.def * 0.45 + atkUnit.level * 0.6) * mult * crit * variance);
      const dmg = Math.max(3, Math.round(raw));
      defUnit.hp = Math.max(0, defUnit.hp - dmg);

      const effTxt = mult >= 1.4 ? ' (효과가 굉장했다!)' : mult <= 0.75 ? ' (효과가 별로다...)' : '';
      const critTxt = crit > 1 ? ' 💥급소!' : '';
      logs.push(`[${turn}턴] ${atkOwner}의 ${atkUnit.name}(Lv.${atkUnit.level}) ▶ 「${skill}」${effTxt}${critTxt} → ${defOwner}의 ${defUnit.name}에게 ${dmg} 데미지! (남은 HP: ${defUnit.hp}/${defUnit.maxHp})`);

      if (defUnit.hp <= 0) {
        logs.push(`💫 ${defOwner}의 ${defUnit.name}이(가) 쓰러졌다!`);
        if (side === 'A') idxB += 1;
        else idxA += 1;
        break;
      }
    }
    turn += 1;
  }

  const winner = idxB >= queueB.length ? 'A' : 'B';
  return {
    winner,
    logs,
    remainingA: Math.max(0, queueA.length - idxA),
    remainingB: Math.max(0, queueB.length - idxB)
  };
}