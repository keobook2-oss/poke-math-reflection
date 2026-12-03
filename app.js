import {
  POKEMON_DEX,
  MATH_UNITS_PRESET,
  MATH_UNITS_BY_GRADE,
  MISTAKE_REASONS,
  TEACHER_STAMPS,
  STADIUM_BOSSES,
  EVOLUTION_MAP,
  getPokemonById,
  getPokemonSprite,
  getPokemonFallbackSvg,
  getSquirtleStampSvg,
  generateMathQuiz,
  createPokemonInstance,
  ensurePokemonStats,
  getHighestLevelPokemon,
  getGymCooldownRemainingMs,
  formatDurationMs,
  simulatePokemonBattle
} from './pokemon.js';
import * as store from './store.js';

const state = {
  role: null, // 'student' | 'teacher'
  teacherMode: 'login', // 'login' | 'signup'
  teacher: null,
  sessions: [],
  activeSession: null,
  student: null,
  studentReflections: [],
  studentStamps: [],
  studentQuizzes: [],
  studentLogs: [],
  sessionPeers: [],
  sessionGym: null,
  sessionChallenges: [],
  friendlySelectedTeam: [],
  participationStars: 5,
  teacherStudents: [],
  teacherReflections: [],
  teacherBattles: [],
  teacherStamps: [],
  teacherQuizzes: [],
  teacherLogs: [],
  teacherGym: null,
  selectedMistake: MISTAKE_REASONS[0],
  currentQuiz: null
};

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 3200);
}

function showView(name) {
  ['landing', 'login', 'student', 'teacher'].forEach((v) => {
    $(`view-${v}`).classList.toggle('hidden', v !== name);
  });
  $('top-bar').classList.toggle('hidden', name === 'landing' || name === 'login');
}

function renderTopBar() {
  const container = $('top-bar-user');
  if (state.role === 'student' && state.student) {
    container.innerHTML = `
      <span style="font-weight:800;font-size:13px;">
        🎒 ${state.student.grade}학년 ${state.student.class_num}반 ${state.student.student_num}번 ${escapeHtml(state.student.name)}
      </span>
      <button id="logout-btn" class="btn btn-sm" type="button">로그아웃</button>
    `;
  } else if (state.role === 'teacher' && state.teacher) {
    container.innerHTML = `
      <span style="font-weight:800;font-size:13px;">
        🎓 ${escapeHtml(state.teacher.name)}
      </span>
      <button id="logout-btn" class="btn btn-sm" type="button">로그아웃</button>
    `;
  } else {
    container.innerHTML = '';
  }
  const logoutBtn = $('logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', logout);
}

function logout() {
  state.role = null;
  state.teacher = null;
  state.student = null;
  state.activeSession = null;
  localStorage.removeItem('poke_math_auth');
  showView('login');
  showToast('로그아웃되었습니다.');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Init static form options
function initFormOptions() {
  const unitSelect = $('ref-unit');
  unitSelect.innerHTML = MATH_UNITS_PRESET.map((u) => `<option value="${escapeHtml(u)}">${escapeHtml(u)}</option>`).join('');

  const chips = $('mistake-chips');
  chips.innerHTML = MISTAKE_REASONS.map(
    (m, i) => `<button type="button" class="chip ${i === 0 ? 'selected' : ''}" data-mistake="${escapeHtml(m)}">${escapeHtml(m)}</button>`
  ).join('');
  chips.addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    state.selectedMistake = btn.dataset.mistake;
    chips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('selected', c === btn));
  });

  const filterSelect = $('tch-filter-mistake');
  MISTAKE_REASONS.forEach((m) => {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = m;
    filterSelect.appendChild(opt);
  });

  const bossSelect = $('quiz-boss-select');
  if (bossSelect) {
    bossSelect.innerHTML = STADIUM_BOSSES.map(
      (b) => `<option value="${b.id}" data-name="${escapeHtml(b.name)}">${escapeHtml(b.name)} (${b.level} · ${escapeHtml(b.unit)})</option>`
    ).join('');
  }
}

// Auth UI
function switchAuthTab(tab) {
  const isStu = tab === 'student';
  $('tab-student-auth').classList.toggle('active-student', isStu);
  $('tab-teacher-auth').classList.toggle('active-teacher', !isStu);
  $('panel-student-auth').classList.toggle('hidden', !isStu);
  $('panel-teacher-auth').classList.toggle('hidden', isStu);
}

function toggleTeacherAuthMode() {
  state.teacherMode = state.teacherMode === 'login' ? 'signup' : 'login';
  const isSignup = state.teacherMode === 'signup';
  $('teacher-auth-title').textContent = isSignup ? '교사 회원가입' : '교사 로그인';
  $('teacher-name-wrap').classList.toggle('hidden', !isSignup);
  $('tch-name').required = isSignup;
  $('teacher-auth-submit').textContent = isSignup ? 'SIGN UP' : 'LOGIN';
  $('toggle-teacher-mode').textContent = isSignup
    ? '이미 계정이 있으신가요? 로그인하기'
    : '계정이 없으신가요? 간편 가입하기';
}

// Student Dashboard
function renderReflectionUnitOptions() {
  const unitSelect = $('ref-unit');
  if (!unitSelect) return;
  const gradeNum = Number(state.student?.grade);
  const units = MATH_UNITS_BY_GRADE[gradeNum] || MATH_UNITS_PRESET;
  unitSelect.innerHTML = units.map((u) => `<option value="${escapeHtml(u)}">${escapeHtml(u)}</option>`).join('');
}

async function enterStudentDashboard(session, student) {
  state.role = 'student';
  state.activeSession = session;
  state.student = student;
  localStorage.setItem('poke_math_auth', JSON.stringify({ role: 'student', sessionCode: session.code, student }));
  renderTopBar();
  showView('student');
  renderReflectionUnitOptions();
  renderStudentPartner();
  const [, , quizzes, peers, logs, gym, challenges] = await Promise.all([
    loadStudentReflections(),
    loadStudentStamps(),
    store.listSessionQuizzes(session.id),
    store.listSessionStudents(session.id),
    store.listStudentActivityLogs(student.id),
    store.getSessionGym(session.id),
    store.listSessionChallenges(session.id)
  ]);
  state.studentQuizzes = quizzes;
  state.sessionPeers = peers;
  state.studentLogs = logs;
  state.sessionGym = gym;
  state.sessionChallenges = challenges;
  renderStudentActivityLogs();
  renderStudentGym();
  renderFriendlyPanel();
  renderClassRanking();
  loadNewQuiz();
}

async function loadStudentStamps() {
  const stamps = await store.listStudentStamps(state.student.id);
  state.studentStamps = stamps;
  renderStudentStampBoard();
}

function renderStudentStampBoard() {
  const stamps = state.studentStamps || [];
  const bySlot = new Map(stamps.map((s) => [Number(s.slot_number), s]));
  $('stu-stamp-count').textContent = stamps.length;
  $('stu-stamp-progress').textContent = `${stamps.length} / 30`;

  const milestones = [5, 10, 15, 20, 25, 30];
  $('stu-stamp-milestones').innerHTML = milestones
    .map((m) => {
      const reached = stamps.length >= m;
      return `<span class="pill-badge" style="margin:0;background:${reached ? '#14532d' : '#1e293b'};color:${reached ? '#86efac' : '#94a3b8'};border-color:${reached ? '#22c55e' : '#334155'};">
        ${reached ? '✅' : '🔒'} ${m}도장 달성
      </span>`;
    })
    .join('');

  let html = '';
  for (let i = 1; i <= 30; i++) {
    const s = bySlot.get(i);
    if (s) {
      html += `
        <div class="stamp-slot stamped" title="${escapeHtml(s.reason)}">
          <img src="${getSquirtleStampSvg(i, s.stamp_style)}" alt="꼬북이 도장 #${i}" />
        </div>
      `;
    } else {
      html += `
        <div class="stamp-slot">
          <div class="stamp-slot-num">${i}</div>
          <div class="stamp-slot-hint">꼬북이</div>
        </div>
      `;
    }
  }
  $('stu-stamp-board').innerHTML = html;

  $('stu-stamp-log').innerHTML = stamps.length
    ? `<strong>최근 받은 꼬북이 도장:</strong> ` +
      stamps
        .slice(-5)
        .reverse()
        .map((s) => `<span class="pill-badge" style="margin:4px 4px 0 0;background:#0c4a6e;color:#7dd3fc;border-color:#38bdf8;">#${s.slot_number} ${escapeHtml(s.reason)}</span>`)
        .join('')
    : '<span style="color:var(--muted);">아직 받은 꼬북이 도장이 없습니다. 수학 성찰 일기를 작성하면 첫 도장이 찍혀요!</span>';
}

function renderStudentPartner() {
  const stu = state.student;
  const poke = getPokemonById(stu.partner_pokemon_id);
  const highest = getHighestLevelPokemon(stu);
  const { stats } = ensurePokemonStats(stu);
  const pStat = stats[String(poke.id)] || createPokemonInstance(poke.id, 1);
  const level = Math.floor((stu.exp || 0) / 50) + 1;
  const expInLevel = (stu.exp || 0) % 50;
  const pct = Math.round((expInLevel / 50) * 100);

  $('stu-session-badge').textContent = `SESSION: ${state.activeSession.code} (${state.activeSession.unit_name})`;
  $('stu-level-badge').textContent = `LV.${level} · EXP ${stu.exp || 0} · 최고 포켓몬: ${highest.info.name} Lv.${highest.level}`;
  const partnerImg = $('stu-partner-img');
  partnerImg.onerror = () => {
    partnerImg.onerror = null;
    partnerImg.src = getPokemonFallbackSvg(poke.id, poke.name, false);
  };
  partnerImg.src = getPokemonSprite(poke.id);
  $('stu-partner-name').textContent = `${poke.name} Lv.${pStat.level || 1} (${poke.type})`;
  $('stu-partner-role').textContent = `${poke.role} · HP ${pStat.hp} / ATK ${pStat.atk} / DEF ${pStat.def}`;
  $('stu-exp-bar').style.width = `${pct}%`;
  $('stu-exp-text').textContent = `다음 레벨까지 ${50 - expInLevel} EXP`;
  $('stu-pokeball-count').textContent = stu.pokeballs || 0;
  if ($('stu-candy-count')) $('stu-candy-count').textContent = stu.candies ?? 3;
  const coins = stu.coins ?? 50;
  if ($('stu-coin-count')) $('stu-coin-count').textContent = coins;
  if ($('stu-shop-coins')) $('stu-shop-coins').textContent = `보유: ${coins} 코인`;
  $('stu-gacha-btn').disabled = (stu.pokeballs || 0) <= 0;

  const titlesWrap = $('stu-titles-wrap');
  if (titlesWrap) {
    const titles = Array.isArray(stu.titles) ? stu.titles : [];
    titlesWrap.innerHTML = titles
      .map((t) => `<span class="pill-badge" style="margin:0;background:#78350f;color:#fef08a;border-color:#f59e0b;">👑 ${escapeHtml(t)}</span>`)
      .join('');
  }

  const evo = EVOLUTION_MAP[poke.id];
  const evolveBtn = $('stu-evolve-btn');
  if (evolveBtn) {
    if (evo && level >= evo.reqLevel) {
      const targetPoke = getPokemonById(evo.to);
      evolveBtn.textContent = `✨ ${targetPoke.name}(으)로 진화!`;
      evolveBtn.classList.remove('hidden');
    } else {
      evolveBtn.classList.add('hidden');
    }
  }
  renderStudentDex();
}

function renderStudentDex() {
  const owned = new Set((state.student.collection || [25]).map(Number));
  const { stats } = ensurePokemonStats(state.student);
  const candies = state.student.candies ?? 0;
  $('stu-dex-progress').textContent = `${owned.size} / ${POKEMON_DEX.length} 수집`;
  $('stu-dex-grid').innerHTML = POKEMON_DEX.map((p) => {
    const isOwned = owned.has(p.id);
    const isPartner = Number(state.student.partner_pokemon_id) === p.id;
    const st = isOwned ? (stats[String(p.id)] || createPokemonInstance(p.id, 1)) : null;
    const skillText = st?.skills?.length ? st.skills.join(' · ') : '';
    return `
      <div class="dex-card ${isOwned ? '' : 'locked'}">
        <span class="rarity-badge rarity-${p.rarity}">${p.rarity}</span>
        <div><img src="${isOwned ? getPokemonSprite(p.id) : getPokemonFallbackSvg(p.id, '?', true)}" alt="${isOwned ? escapeHtml(p.name) : '미해금 포켓몬'}" onerror="this.onerror=null;this.src='${getPokemonFallbackSvg(p.id, p.name, !isOwned)}'" /></div>
        <div style="font-weight:900;font-size:14px;">${isOwned ? `${escapeHtml(p.name)} <span style="color:var(--sky);">Lv.${st.level}</span>` : '???'}</div>
        <div style="font-size:11px;color:var(--muted);margin-bottom:4px;">${isOwned ? `${escapeHtml(p.type)} · ${escapeHtml(p.role)}` : '미해금 포켓몬'}</div>
        ${
          isOwned
            ? `<div class="stat-pills">
                 <span class="stat-pill">HP ${st.hp}</span>
                 <span class="stat-pill">ATK ${st.atk}</span>
                 <span class="stat-pill">DEF ${st.def}</span>
               </div>
               <div style="font-size:10px;color:#93c5fd;margin-bottom:8px;">⚡ ${escapeHtml(skillText)}</div>
               <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap;">
                 <button class="btn btn-sm ${isPartner ? 'btn-yellow' : 'btn-blue'} set-partner-btn" data-poke-id="${p.id}" type="button">
                   ${isPartner ? '★ 파트너' : '파트너'}
                 </button>
                 <button class="btn btn-sm btn-green levelup-poke-btn" data-poke-id="${p.id}" ${candies < 1 ? 'disabled' : ''} type="button">
                   🍬 Lv+1
                 </button>
               </div>`
            : ''
        }
      </div>
    `;
  }).join('');
}

async function loadStudentReflections() {
  const list = await store.listStudentReflections(state.student.id);
  state.studentReflections = list;
  $('stu-ref-count').textContent = `${list.length}건`;
  const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weeklyCount = list.filter((r) => new Date(r.created_at).getTime() >= oneWeekAgo).length;
  const weeklyGoal = state.activeSession?.weekly_goal || 3;
  const weeklyEl = $('stu-weekly-count');
  if (weeklyEl) {
    weeklyEl.textContent = Math.min(weeklyCount, weeklyGoal);
    if (weeklyEl.parentElement) {
      weeklyEl.parentElement.innerHTML = `🎯 주간 목표: <strong id="stu-weekly-count">${Math.min(weeklyCount, weeklyGoal)}</strong> / ${weeklyGoal}회`;
    }
  }
  const el = $('stu-ref-list');
  if (!list.length) {
    el.innerHTML = '<p style="color:var(--muted);margin:0;">아직 작성한 수학 성찰이 없습니다. 첫 성찰을 남겨보세요!</p>';
    return;
  }
  el.innerHTML = list
    .map(
      (r) => `
      <div class="reflection-card">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <strong>📘 ${escapeHtml(r.math_unit)} · ${escapeHtml(r.learned_concept)}</strong>
          <span style="font-size:12px;color:var(--muted);">${new Date(r.created_at).toLocaleString('ko-KR')}</span>
        </div>
        <div style="font-size:12px;margin-bottom:8px;">
          <span class="pill-badge" style="margin:0 6px 0 0;padding:2px 8px;">${escapeHtml(r.mistake_reason)}</span>
          참여도 ${'⭐'.repeat(r.participation_stars || 5)} · 이해도 ${r.understanding}/5 · 난이도 ${r.difficulty}/5 · 🍬 +${r.candies_earned || 2}
        </div>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.5;">${escapeHtml(r.reflection_text)}</p>
        ${r.next_goal ? `<div style="font-size:12px;color:var(--sky);font-weight:700;">🎯 다음 다짐: ${escapeHtml(r.next_goal)}</div>` : ''}
        ${
          r.stamp || r.teacher_feedback
            ? `<div style="margin-top:10px;padding:8px 10px;background:#1e293b;color:#fde047;border:1.5px solid #facc15;font-size:13px;">
                ${r.stamp ? `<strong>${escapeHtml(r.stamp)}</strong> ` : ''}
                ${r.teacher_feedback ? `<span>선생님 피드백: ${escapeHtml(r.teacher_feedback)}</span>` : ''}
               </div>`
            : ''
        }
      </div>
    `
    )
    .join('');
}

async function handleGacha() {
  if ((state.student.pokeballs || 0) <= 0) {
    showToast('포켓볼이 부족합니다! 수학 성찰을 작성하면 1개씩 받을 수 있어요.');
    return;
  }
  const owned = new Set((state.student.collection || [25]).map(Number));
  const { stats } = ensurePokemonStats(state.student);
  const unowned = POKEMON_DEX.filter((p) => !owned.has(p.id));
  const pool = unowned.length > 0 ? unowned : POKEMON_DEX;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  owned.add(picked.id);
  if (!stats[String(picked.id)]) {
    stats[String(picked.id)] = createPokemonInstance(picked.id, 1);
  }

  const updated = await store.updateStudent(state.student.id, {
    pokeballs: state.student.pokeballs - 1,
    collection: Array.from(owned),
    pokemon_stats: stats
  });
  state.student = updated;
  await store.addActivityLog({
    sessionId: state.activeSession.id,
    studentId: updated.id,
    studentName: `${updated.grade}-${updated.class_num} ${updated.student_num}번 ${updated.name}`,
    actionType: 'pokemon_get',
    description: `포켓볼 뽑기로 [${picked.name} (${picked.rarity})] 획득!`
  });
  state.studentLogs = await store.listStudentActivityLogs(updated.id);
  renderStudentActivityLogs();
  renderStudentPartner();
  showToast(`🎉 야생의 ${picked.name}(${picked.rarity})을(를) 잡았다!`);
}

// Math Stadium
function loadNewQuiz() {
  let quiz;
  if (state.studentQuizzes && state.studentQuizzes.length > 0) {
    const picked = state.studentQuizzes[Math.floor(Math.random() * state.studentQuizzes.length)];
    const bossObj = STADIUM_BOSSES.find((b) => b.id === Number(picked.boss_id)) || {
      id: picked.boss_id,
      name: picked.boss_name,
      level: 'TEACHER'
    };
    const choices = [picked.choice_1, picked.choice_2, picked.choice_3, picked.choice_4];
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    quiz = {
      boss: bossObj,
      question: `[선생님 출제] ${picked.question}`,
      choices,
      answer: picked.answer,
      hint: picked.hint || '배운 개념을 차근차근 적용해 보세요!'
    };
  } else {
    quiz = generateMathQuiz();
  }

  const mode = $('battle-mode-select')?.value || 'boss';
  if (mode === 'friend') {
    const others = (state.sessionPeers || []).filter((p) => p.id !== state.student.id);
    if (others.length > 0) {
      const rival = others[Math.floor(Math.random() * others.length)];
      const rivalPoke = getPokemonById(rival.partner_pokemon_id);
      quiz.boss = {
        id: rivalPoke.id,
        name: `${rival.name}의 ${rivalPoke.name}`,
        level: `LV.${rival.level || 1}`
      };
    }
  }
  state.currentQuiz = quiz;
  const partner = getPokemonById(state.student.partner_pokemon_id);
  const myImg = $('battle-my-img');
  myImg.onerror = () => { myImg.onerror = null; myImg.src = getPokemonFallbackSvg(partner.id, partner.name, false); };
  myImg.src = getPokemonSprite(partner.id);
  $('battle-my-name').textContent = `${partner.name} (LV.${state.student.level || 1})`;
  const bossImg = $('battle-boss-img');
  bossImg.onerror = () => { bossImg.onerror = null; bossImg.src = getPokemonFallbackSvg(quiz.boss.id, quiz.boss.name, false); };
  bossImg.src = getPokemonSprite(quiz.boss.id);
  $('battle-boss-name').textContent = `${quiz.boss.name} (${quiz.boss.level})`;
  $('battle-question-text').textContent = quiz.question;
  $('battle-hint-text').textContent = `💡 힌트: ${quiz.hint}`;
  $('battle-result-msg').textContent = '';

  $('battle-choices').innerHTML = quiz.choices
    .map(
      (c) => `<button class="btn btn-lg battle-choice-btn" data-choice="${escapeHtml(c)}" type="button">${escapeHtml(c)}</button>`
    )
    .join('');
}

async function handleBattleChoice(choice) {
  if (!state.currentQuiz) return;
  const isVictory = String(choice) === String(state.currentQuiz.answer);
  const partner = getPokemonById(state.student.partner_pokemon_id);

  document.querySelectorAll('.battle-choice-btn').forEach((b) => (b.disabled = true));
  const res = await store.recordBattle({
    sessionId: state.activeSession.id,
    student: state.student,
    pokemonId: partner.id,
    pokemonName: partner.name,
    bossName: state.currentQuiz.boss.name,
    mathQuestion: state.currentQuiz.question,
    isVictory
  });
  state.student = res.updatedStudent;
  renderStudentPartner();

  const msgEl = $('battle-result-msg');
  if (isVictory) {
    msgEl.style.color = 'var(--green)';
    msgEl.textContent = `🏆 승리! ${partner.name}의 수학 공격이 적중했습니다! (+25 EXP, +20 코인)`;
  } else {
    msgEl.style.color = 'var(--crimson)';
    msgEl.textContent = `💥 아쉽네요! 정답은 [${state.currentQuiz.answer}] 입니다. (+5 EXP, +5 코인)`;
  }
}

async function handleEvolve() {
  const stu = state.student;
  const poke = getPokemonById(stu.partner_pokemon_id);
  const evo = EVOLUTION_MAP[poke.id];
  const level = Math.floor((stu.exp || 0) / 50) + 1;
  if (!evo || level < evo.reqLevel) {
    showToast('아직 진화 조건을 달성하지 못했습니다.');
    return;
  }
  const evolved = getPokemonById(evo.to);
  const owned = new Set((stu.collection || [25]).map(Number));
  const { stats } = ensurePokemonStats(stu);
  owned.add(evolved.id);
  if (!stats[String(evolved.id)]) {
    stats[String(evolved.id)] = createPokemonInstance(evolved.id, Math.max(2, stats[String(poke.id)]?.level || 1));
  }
  const updated = await store.updateStudent(stu.id, {
    partner_pokemon_id: evolved.id,
    collection: Array.from(owned),
    pokemon_stats: stats
  });
  state.student = updated;
  renderStudentPartner();
  loadNewQuiz();
  showToast(`✨ 축하합니다! ${poke.name}이(가) ${evolved.name}(으)로 진화했습니다!`);
}

async function handleShopBuy(item) {
  const stu = state.student;
  const coins = stu.coins ?? 50;
  if (item === 'pokeball') {
    if (coins < 30) return showToast('코인이 부족합니다! (필요: 30 코인)');
    state.student = await store.updateStudent(stu.id, {
      coins: coins - 30,
      pokeballs: (stu.pokeballs || 0) + 1
    });
    renderStudentPartner();
    return showToast('🔴 몬스터볼 1개를 구매했습니다!');
  }
  if (item === 'candy') {
    if (coins < 40) return showToast('코인이 부족합니다! (필요: 40 코인)');
    const newExp = (stu.exp || 0) + 25;
    state.student = await store.updateStudent(stu.id, {
      coins: coins - 40,
      exp: newExp,
      level: Math.floor(newExp / 50) + 1
    });
    renderStudentPartner();
    return showToast('🍬 이상한사탕 사용! (+25 EXP)');
  }
  if (item === 'rare_candy') {
    if (coins < 35) return showToast('코인이 부족합니다! (필요: 35 코인)');
    state.student = await store.updateStudent(stu.id, {
      coins: coins - 35,
      candies: (stu.candies ?? 0) + 2
    });
    renderStudentPartner();
    return showToast('🍭 포켓몬 사탕 2개를 구매했습니다!');
  }
  if (item === 'masterball') {
    if (coins < 80) return showToast('코인이 부족합니다! (필요: 80 코인)');
    const owned = new Set((stu.collection || [25]).map(Number));
    const { stats } = ensurePokemonStats(stu);
    const rarePool = POKEMON_DEX.filter((p) => p.rarity !== 'COMMON' && !owned.has(p.id));
    const pool = rarePool.length > 0 ? rarePool : POKEMON_DEX.filter((p) => p.rarity !== 'COMMON');
    const picked = pool[Math.floor(Math.random() * pool.length)];
    owned.add(picked.id);
    if (!stats[String(picked.id)]) {
      stats[String(picked.id)] = createPokemonInstance(picked.id, 1);
    }
    state.student = await store.updateStudent(stu.id, {
      coins: coins - 80,
      collection: Array.from(owned),
      pokemon_stats: stats
    });
    renderStudentPartner();
    return showToast(`🟣 마스터볼 대성공! ${picked.name}(${picked.rarity})을(를) 얻었습니다!`);
  }
}

function renderClassRanking() {
  const tbody = $('stu-ranking-tbody');
  if (!tbody) return;
  const sorted = [...(state.sessionPeers || [])].sort((a, b) => (b.exp || 0) - (a.exp || 0));
  if (!sorted.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="color:var(--muted);">아직 참여한 트레이너가 없습니다.</td></tr>';
    return;
  }
  tbody.innerHTML = sorted
    .map((s, idx) => {
      const poke = getPokemonById(s.partner_pokemon_id);
      const count = Array.isArray(s.collection) ? s.collection.length : 1;
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}위`;
      const isMe = state.student && s.id === state.student.id;
      return `
        <tr style="${isMe ? 'background:rgba(250,204,21,0.12);' : ''}">
          <td><strong>${medal}</strong></td>
          <td><strong>${s.grade}-${s.class_num} ${escapeHtml(s.name)}</strong>${isMe ? ' (나)' : ''}</td>
          <td>${escapeHtml(poke.name)}</td>
          <td>LV.${s.level || 1} (${s.exp || 0} EXP)</td>
          <td>${count} / ${POKEMON_DEX.length}</td>
        </tr>
      `;
    })
    .join('');
}

// Student Activity Logs
function renderStudentActivityLogs() {
  const list = state.studentLogs || [];
  const countEl = $('stu-log-count');
  const listEl = $('stu-activity-list');
  if (!listEl) return;
  if (countEl) countEl.textContent = `${list.length}건`;
  if (!list.length) {
    listEl.innerHTML = '<p style="color:var(--muted);margin:0;">아직 활동 기록이 없습니다.</p>';
    return;
  }
  const badgeMap = {
    reflection: '📝 성찰',
    pokemon_get: '🔴 포켓몬',
    level_up: '🍬 레벨업',
    gym_battle: '🏟️ 체육관',
    gym_reward: '🎁 방어보상',
    friendly_battle: '🤝 친선경기',
    teacher_reward: '👑 특별보상',
    teacher_confiscate: '🚨 압수'
  };
  listEl.innerHTML = list
    .map(
      (log) => `
      <div class="reflection-card" style="padding:10px 14px;">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
          <span class="pill-badge" style="margin:0;padding:2px 8px;">${badgeMap[log.action_type] || escapeHtml(log.action_type)}</span>
          <span style="font-size:12px;color:var(--muted);">${new Date(log.created_at).toLocaleString('ko-KR')}</span>
        </div>
        <div style="font-size:13px;">${escapeHtml(log.description)}</div>
      </div>
    `
    )
    .join('');
}

// Student Pokemon Gym
function renderStudentGym() {
  const statusEl = $('stu-gym-status');
  const selEl = $('gym-pokemon-select');
  const claimBtn = $('gym-claim-reward-btn');
  if (!statusEl || !selEl) return;

  const gym = state.sessionGym;
  if (!gym) {
    statusEl.innerHTML = `
      <div class="gym-card">
        <div style="font-size:36px;">🏟️</div>
        <div>
          <div style="font-weight:900;font-size:16px;">현재 체육관 관장이 없습니다!</div>
          <div style="font-size:13px;color:var(--muted);">내 포켓몬을 선택해 첫 번째 체육관 관장이 되어 보세요!</div>
        </div>
      </div>
    `;
    if (claimBtn) claimBtn.classList.add('hidden');
  } else {
    const leader = gym.poke_math_students || {};
    const poke = getPokemonById(gym.pokemon_id);
    const lStats = leader.pokemon_stats?.[String(gym.pokemon_id)] || createPokemonInstance(gym.pokemon_id, 1);
    const isMe = gym.leader_student_id === state.student?.id;
    statusEl.innerHTML = `
      <div class="gym-card">
        <img src="${getPokemonSprite(poke.id)}" alt="${escapeHtml(poke.name)}" style="width:84px;height:84px;image-rendering:pixelated;" onerror="this.onerror=null;this.src='${getPokemonFallbackSvg(poke.id, poke.name, false)}'" />
        <div style="flex:1;min-width:200px;">
          <div style="font-size:12px;font-weight:800;color:#38bdf8;">👑 현재 체육관 관장 ${isMe ? '(나!)' : ''}</div>
          <div style="font-weight:900;font-size:18px;margin:2px 0;">
            ${leader.grade || ''}-${leader.class_num || ''} ${escapeHtml(leader.name || '트레이너')} · ${escapeHtml(poke.name)} Lv.${lStats.level}
          </div>
          <div style="font-size:12px;color:#cbd5e1;">
            HP ${lStats.hp} · ATK ${lStats.atk} · DEF ${lStats.def} · 기술: ${escapeHtml((lStats.skills || []).join(', '))}
          </div>
          <div style="font-size:12px;color:#facc15;font-weight:800;margin-top:4px;">
            🛡️ 방어 횟수: ${gym.defense_count || 0}회 · 점령 시각: ${new Date(gym.occupied_at).toLocaleString('ko-KR')}
          </div>
        </div>
      </div>
    `;
    if (claimBtn) claimBtn.classList.toggle('hidden', !isMe);
  }

  const owned = Array.from(new Set((state.student?.collection || [25]).map(Number)));
  const { stats } = ensurePokemonStats(state.student);
  selEl.innerHTML = owned
    .map((id) => {
      const p = getPokemonById(id);
      const st = stats[String(id)] || createPokemonInstance(id, 1);
      const remainMs = getGymCooldownRemainingMs(st);
      const cdText = remainMs > 0 ? `⏳ 쿨타임 ${formatDurationMs(remainMs)}` : '✅ 출전 가능';
      return `<option value="${id}" ${remainMs > 0 ? 'disabled' : ''}>${escapeHtml(p.name)} (Lv.${st.level} · ${p.type} · ${cdText})</option>`;
    })
    .join('');
}

async function handleGymChallenge() {
  if (!state.activeSession || !state.student) return;
  const pokeId = Number($('gym-pokemon-select').value);
  if (!pokeId) return showToast('출전할 수 있는 포켓몬이 없습니다 (쿨타임을 확인하세요).');

  const { stats } = ensurePokemonStats(state.student);
  const myStat = stats[String(pokeId)] || createPokemonInstance(pokeId, 1);
  const remainMs = getGymCooldownRemainingMs(myStat);
  if (remainMs > 0) {
    return showToast(`이 포켓몬은 아직 쿨타임 중입니다! (${formatDurationMs(remainMs)} 남음)`);
  }

  const gym = await store.getSessionGym(state.activeSession.id);
  const myPoke = getPokemonById(pokeId);
  const stuName = `${state.student.grade}-${state.student.class_num} ${state.student.student_num}번 ${state.student.name}`;
  const logBox = $('gym-battle-log');

  if (!gym) {
    stats[String(pokeId)] = { ...myStat, last_gym_battle_at: new Date().toISOString() };
    state.student = await store.updateStudent(state.student.id, { pokemon_stats: stats });
    await store.setSessionGymLeader({
      sessionId: state.activeSession.id,
      studentId: state.student.id,
      pokemonId: pokeId,
      defenseCount: 0,
      resetOccupiedAt: true
    });
    await store.addActivityLog({
      sessionId: state.activeSession.id,
      studentId: state.student.id,
      studentName: stuName,
      actionType: 'gym_battle',
      description: `${myPoke.name}(Lv.${myStat.level})로 빈 체육관을 점령했습니다!`
    });
    logBox.classList.remove('hidden');
    logBox.innerHTML = `<div class="log-line">🏆 ${escapeHtml(myPoke.name)}이(가) 새로운 체육관 관장이 되었습니다! (12시간 쿨타임 적용)</div>`;
  } else {
    if (gym.leader_student_id === state.student.id) {
      return showToast('이미 내가 체육관 관장입니다!');
    }
    const leader = gym.poke_math_students || {};
    const leaderStats = leader.pokemon_stats || {};
    const result = simulatePokemonBattle(
      [pokeId],
      stats,
      state.student.name,
      [gym.pokemon_id],
      leaderStats,
      leader.name || '관장'
    );

    stats[String(pokeId)] = { ...myStat, last_gym_battle_at: new Date().toISOString() };
    state.student = await store.updateStudent(state.student.id, { pokemon_stats: stats });

    if (result.winner === 'A') {
      await store.setSessionGymLeader({
        sessionId: state.activeSession.id,
        studentId: state.student.id,
        pokemonId: pokeId,
        defenseCount: 0,
        resetOccupiedAt: true
      });
      await store.addActivityLog({
        sessionId: state.activeSession.id,
        studentId: state.student.id,
        studentName: stuName,
        actionType: 'gym_battle',
        description: `체육관 도전 승리! ${leader.name || '관장'}을(를) 꺾고 새 관장 등극!`
      });
      showToast('🏆 체육관 점령 성공! 새로운 관장이 되었습니다!');
    } else {
      await store.setSessionGymLeader({
        sessionId: state.activeSession.id,
        studentId: gym.leader_student_id,
        pokemonId: gym.pokemon_id,
        defenseCount: (gym.defense_count || 0) + 1,
        resetOccupiedAt: false
      });
      await store.addActivityLog({
        sessionId: state.activeSession.id,
        studentId: state.student.id,
        studentName: stuName,
        actionType: 'gym_battle',
        description: `체육관 도전 패배 (${leader.name || '관장'} 방어 성공)`
      });
      showToast('💥 아쉽게 패배했습니다! 사탕으로 포켓몬을 더 키워보세요.');
    }

    logBox.classList.remove('hidden');
    logBox.innerHTML = result.logs.map((l) => `<div class="log-line">${escapeHtml(l)}</div>`).join('');
  }

  state.sessionGym = await store.getSessionGym(state.activeSession.id);
  state.studentLogs = await store.listStudentActivityLogs(state.student.id);
  renderStudentGym();
  renderStudentActivityLogs();
  renderStudentPartner();
}

async function handleClaimGymReward() {
  if (!state.sessionGym || !state.student) return;
  const res = await store.claimGymDefenseReward(state.sessionGym, state.student);
  state.student = res.updatedStudent;
  state.sessionGym = await store.getSessionGym(state.activeSession.id);
  state.studentLogs = await store.listStudentActivityLogs(state.student.id);
  renderStudentPartner();
  renderStudentGym();
  renderStudentActivityLogs();
  showToast(`🍬 체육관 방어 보상 사탕 +${res.rewardCandies}개 수령!${res.isMasterWeek ? ' 🏆 [포켓몬 마스터] 칭호 획득!' : ''}`);
}

// Student Friendly Battles (3v3)
function renderFriendlyPanel() {
  const oppSel = $('friendly-opponent-select');
  const pickerEl = $('friendly-team-picker');
  const listEl = $('friendly-challenges-list');
  if (!oppSel || !pickerEl || !listEl) return;

  const peers = (state.sessionPeers || []).filter((p) => p.id !== state.student?.id);
  if (!peers.length) {
    oppSel.innerHTML = '<option value="">대결할 친구가 아직 없습니다.</option>';
  } else {
    oppSel.innerHTML = peers
      .map((p) => `<option value="${p.id}">${p.grade}-${p.class_num} ${p.student_num}번 ${escapeHtml(p.name)} (도감 ${(p.collection || [25]).length}종)</option>`)
      .join('');
  }

  const owned = Array.from(new Set((state.student?.collection || [25]).map(Number)));
  const { stats } = ensurePokemonStats(state.student);
  state.friendlySelectedTeam = state.friendlySelectedTeam.filter((id) => owned.includes(id)).slice(0, 3);
  if ($('friendly-team-count')) $('friendly-team-count').textContent = state.friendlySelectedTeam.length;

  pickerEl.innerHTML = owned
    .map((id) => {
      const p = getPokemonById(id);
      const st = stats[String(id)] || createPokemonInstance(id, 1);
      const isSelected = state.friendlySelectedTeam.includes(id);
      return `
        <button type="button" class="dex-card friendly-pick-btn ${isSelected ? 'selected-team' : ''}" data-poke-id="${id}" style="cursor:pointer;">
          <img src="${getPokemonSprite(p.id)}" alt="${escapeHtml(p.name)}" onerror="this.onerror=null;this.src='${getPokemonFallbackSvg(p.id, p.name, false)}'" />
          <div style="font-weight:900;font-size:13px;">${escapeHtml(p.name)} Lv.${st.level}</div>
          <div style="font-size:11px;color:var(--muted);">${escapeHtml(p.type)} · HP ${st.hp}/ATK ${st.atk}</div>
          <div style="font-size:11px;margin-top:4px;font-weight:800;color:${isSelected ? 'var(--green)' : 'var(--sky)'};">
            ${isSelected ? '✅ 출전 선택됨' : '클릭하여 선택'}
          </div>
        </button>
      `;
    })
    .join('');

  const peerMap = new Map((state.sessionPeers || []).map((p) => [p.id, p]));
  const myId = state.student?.id;
  const relevant = (state.sessionChallenges || []).filter(
    (c) => c.challenger_id === myId || c.defender_id === myId
  );

  if (!relevant.length) {
    listEl.innerHTML = '<p style="color:var(--muted);margin:0;">아직 친선경기 기록이 없습니다.</p>';
    return;
  }

  listEl.innerHTML = relevant
    .map((c) => {
      const ch = peerMap.get(c.challenger_id) || { name: '학생' };
      const df = peerMap.get(c.defender_id) || { name: '학생' };
      const isIncomingPending = c.defender_id === myId && c.status === 'pending';
      const winnerName = c.winner_id ? (peerMap.get(c.winner_id)?.name || '승자') : '';
      return `
        <div class="reflection-card" style="padding:12px 14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <strong>🤝 ${escapeHtml(ch.name)} VS ${escapeHtml(df.name)}</strong>
            <span style="font-size:12px;color:var(--muted);">${new Date(c.created_at).toLocaleString('ko-KR')}</span>
          </div>
          ${
            c.status === 'pending'
              ? isIncomingPending
                ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                     <span style="font-size:13px;color:#facc15;">도전이 도착했습니다! 위에서 포켓몬(최대 3마리)을 고른 뒤 수락하세요.</span>
                     <button class="btn btn-sm btn-green accept-challenge-btn" data-challenge-id="${c.id}" type="button">⚔️ 수락 &amp; 대결!</button>
                     <button class="btn btn-sm btn-red decline-challenge-btn" data-challenge-id="${c.id}" type="button">거절</button>
                   </div>`
                : `<div style="font-size:13px;color:var(--muted);">⏳ 상대방 수락 대기 중...</div>`
              : c.status === 'declined'
                ? `<div style="font-size:13px;color:var(--muted);">거절된 도전입니다.</div>`
                : `<div style="font-size:13px;color:var(--green);font-weight:800;">🏆 승자: ${escapeHtml(winnerName)}</div>
                   <details style="margin-top:6px;font-size:12px;">
                     <summary style="cursor:pointer;color:var(--sky);">전투 로그 보기 (${(c.battle_log || []).length}줄)</summary>
                     <div class="battle-log-box" style="margin-top:6px;">
                       ${(c.battle_log || []).map((l) => `<div class="log-line">${escapeHtml(l)}</div>`).join('')}
                     </div>
                   </details>`
          }
        </div>
      `;
    })
    .join('');
}

function getSelectedOrTopTeam(student, selectedIds = []) {
  const owned = Array.from(new Set((student.collection || [25]).map(Number)));
  if (selectedIds.length > 0) return selectedIds.slice(0, 3);
  const { stats } = ensurePokemonStats(student);
  return [...owned]
    .sort((a, b) => (stats[String(b)]?.level || 1) - (stats[String(a)]?.level || 1))
    .slice(0, 3);
}

async function handleSendFriendlyChallenge() {
  const oppId = $('friendly-opponent-select')?.value;
  if (!oppId) return showToast('대결할 친구를 선택하세요.');
  const myTeam = getSelectedOrTopTeam(state.student, state.friendlySelectedTeam);
  await store.createFriendlyChallenge({
    sessionId: state.activeSession.id,
    challengerId: state.student.id,
    defenderId: oppId,
    challengerTeam: myTeam,
    status: 'pending'
  });
  state.sessionChallenges = await store.listSessionChallenges(state.activeSession.id);
  renderFriendlyPanel();
  showToast('📨 친선경기 도전장을 보냈습니다!');
}

async function handleQuickFriendlyBattle() {
  const oppId = $('friendly-opponent-select')?.value;
  if (!oppId) return showToast('대결할 친구를 선택하세요.');
  const opponent = (state.sessionPeers || []).find((p) => p.id === oppId);
  if (!opponent) return;

  const myTeam = getSelectedOrTopTeam(state.student, state.friendlySelectedTeam);
  const oppTeam = getSelectedOrTopTeam(opponent, []);
  const { stats: myStats } = ensurePokemonStats(state.student);
  const { stats: oppStats } = ensurePokemonStats(opponent);

  const res = simulatePokemonBattle(myTeam, myStats, state.student.name, oppTeam, oppStats, opponent.name);
  const winnerId = res.winner === 'A' ? state.student.id : opponent.id;

  await store.createFriendlyChallenge({
    sessionId: state.activeSession.id,
    challengerId: state.student.id,
    defenderId: opponent.id,
    challengerTeam: myTeam,
    defenderTeam: oppTeam,
    status: 'completed',
    winnerId,
    battleLog: res.logs
  });
  await store.addActivityLog({
    sessionId: state.activeSession.id,
    studentId: state.student.id,
    studentName: `${state.student.grade}-${state.student.class_num} ${state.student.student_num}번 ${state.student.name}`,
    actionType: 'friendly_battle',
    description: `${opponent.name}과(와) 친선경기 3vs3 대결 (${res.winner === 'A' ? '승리!' : '패배'})`
  });

  const logBox = $('friendly-battle-log');
  logBox.classList.remove('hidden');
  logBox.innerHTML = res.logs.map((l) => `<div class="log-line">${escapeHtml(l)}</div>`).join('');

  state.sessionChallenges = await store.listSessionChallenges(state.activeSession.id);
  state.studentLogs = await store.listStudentActivityLogs(state.student.id);
  renderFriendlyPanel();
  renderStudentActivityLogs();
  showToast(res.winner === 'A' ? `🏆 ${opponent.name}과의 친선경기에서 승리했습니다!` : `💥 ${opponent.name}에게 아쉽게 패배했습니다!`);
}

async function handleAcceptChallenge(challengeId) {
  const challenge = (state.sessionChallenges || []).find((c) => c.id === challengeId);
  if (!challenge) return;
  const challenger = (state.sessionPeers || []).find((p) => p.id === challenge.challenger_id);
  if (!challenger) return;

  const myTeam = getSelectedOrTopTeam(state.student, state.friendlySelectedTeam);
  const chTeam = challenge.challenger_team?.length ? challenge.challenger_team : getSelectedOrTopTeam(challenger, []);
  const { stats: chStats } = ensurePokemonStats(challenger);
  const { stats: myStats } = ensurePokemonStats(state.student);

  const res = simulatePokemonBattle(chTeam, chStats, challenger.name, myTeam, myStats, state.student.name);
  const winnerId = res.winner === 'A' ? challenger.id : state.student.id;

  await store.updateFriendlyChallenge(challengeId, {
    defender_team: myTeam,
    status: 'completed',
    winner_id: winnerId,
    battle_log: res.logs
  });

  const logBox = $('friendly-battle-log');
  logBox.classList.remove('hidden');
  logBox.innerHTML = res.logs.map((l) => `<div class="log-line">${escapeHtml(l)}</div>`).join('');

  state.sessionChallenges = await store.listSessionChallenges(state.activeSession.id);
  renderFriendlyPanel();
  showToast(winnerId === state.student.id ? '🏆 친선경기 승리!' : '💥 아쉽게 패배했습니다!');
}

// Teacher Dashboard
async function enterTeacherDashboard(teacher) {
  state.role = 'teacher';
  state.teacher = teacher;
  localStorage.setItem('poke_math_auth', JSON.stringify({ role: 'teacher', teacher }));
  renderTopBar();
  showView('teacher');
  await refreshTeacherSessions();
}

async function refreshTeacherSessions() {
  const sessions = await store.listTeacherSessions(state.teacher.id);
  state.sessions = sessions;
  const sel = $('tch-session-select');
  if (!sessions.length) {
    sel.innerHTML = '<option value="">세션이 없습니다. 새 세션을 만들어 주세요.</option>';
    state.activeSession = null;
    renderTeacherEmpty();
    return;
  }
  sel.innerHTML = sessions
    .map((s) => `<option value="${s.id}">[${escapeHtml(s.code)}] ${escapeHtml(s.title)} (${escapeHtml(s.grade_level)})${s.is_active ? '' : ' [마감]'}</option>`)
    .join('');
  if (!state.activeSession || !sessions.some((s) => s.id === state.activeSession.id)) {
    state.activeSession = sessions[0];
  }
  sel.value = state.activeSession.id;
  const toggleBtn = $('toggle-session-active-btn');
  if (toggleBtn) {
    toggleBtn.textContent = state.activeSession.is_active ? '🔒 세션 마감' : '🔓 세션 재개';
  }
  const rosterBtn = $('toggle-roster-only-btn');
  if (rosterBtn) {
    rosterBtn.textContent = state.activeSession.roster_only ? '📋 명렬표 제한: ON' : '📋 명렬표 제한: OFF';
    rosterBtn.classList.toggle('btn-green', Boolean(state.activeSession.roster_only));
  }
  await loadTeacherSessionData();
}

function renderTeacherEmpty() {
  $('kpi-students').textContent = '0명';
  $('kpi-reflections').textContent = '0건';
  $('kpi-understanding').textContent = '-';
  $('kpi-battles').textContent = '0회';
  $('tch-feed-list').innerHTML = '<p style="color:var(--muted);">새 세션을 생성하면 학생들의 성찰이 여기에 표시됩니다.</p>';
}

async function loadTeacherSessionData() {
  if (!state.activeSession) return;
  const [students, reflections, battles, stamps, quizzes, logs, gym] = await Promise.all([
    store.listSessionStudents(state.activeSession.id),
    store.listSessionReflections(state.activeSession.id),
    store.listSessionBattles(state.activeSession.id),
    store.listSessionStamps(state.activeSession.id),
    store.listSessionQuizzes(state.activeSession.id),
    store.listSessionActivityLogs(state.activeSession.id),
    store.getSessionGym(state.activeSession.id)
  ]);
  state.teacherStudents = students;
  state.teacherReflections = reflections;
  state.teacherBattles = battles;
  state.teacherStamps = stamps;
  state.teacherQuizzes = quizzes;
  state.teacherLogs = logs;
  state.teacherGym = gym;

  $('kpi-students').textContent = `${students.length}명`;
  $('kpi-reflections').textContent = `${reflections.length}건`;
  const avgU = reflections.length
    ? (reflections.reduce((acc, r) => acc + Number(r.understanding || 0), 0) / reflections.length).toFixed(1)
    : '-';
  $('kpi-understanding').textContent = avgU === '-' ? '-' : `${avgU} / 5.0`;
  $('kpi-battles').textContent = `${battles.length}회`;

  renderTeacherFeed();
  renderTeacherStampManager();
  renderTeacherStudents();
  renderTeacherStatusBoard();
  renderTeacherGymAndLogs();
  renderTeacherQuizzes();
  renderTeacherBattles();
}

function renderTeacherQuizzes() {
  const list = state.teacherQuizzes || [];
  $('tch-quiz-count').textContent = `${list.length}문제`;
  const el = $('tch-quiz-list');
  if (!list.length) {
    el.innerHTML = '<p style="color:var(--muted);margin:0;">아직 선생님이 등록한 문제가 없습니다. 등록하지 않으면 기본 수학 문제가 자동 출제됩니다.</p>';
    return;
  }
  el.innerHTML = list
    .map(
      (q) => `
      <div class="reflection-card" style="padding:12px 14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <strong>👾 ${escapeHtml(q.boss_name)} · ${escapeHtml(q.question)}</strong>
          <button class="btn btn-sm btn-red delete-quiz-btn" data-quiz-id="${q.id}" type="button">삭제</button>
        </div>
        <div style="font-size:12px;color:var(--muted);">
          보기: ${[q.choice_1, q.choice_2, q.choice_3, q.choice_4].map((c) => escapeHtml(c)).join(' / ')}
          · <strong style="color:var(--green);">정답: ${escapeHtml(q.answer)}</strong>
          ${q.hint ? ` · 힌트: ${escapeHtml(q.hint)}` : ''}
        </div>
      </div>
    `
    )
    .join('');
}

function renderTeacherStampManager() {
  const sel = $('tch-stamp-student-select');
  const prevVal = sel.value;
  if (!state.teacherStudents.length) {
    sel.innerHTML = '<option value="">참여한 학생이 없습니다.</option>';
    $('tch-stamp-board').innerHTML = '<p style="color:var(--muted);">학생이 입장하면 여기서 꼬북이 도장판을 관리할 수 있습니다.</p>';
    $('tch-stamp-student-count').textContent = '0 / 30';
    return;
  }
  sel.innerHTML = state.teacherStudents
    .map((s) => `<option value="${s.id}">${s.grade}-${s.class_num} ${s.student_num}번 ${escapeHtml(s.name)}</option>`)
    .join('');
  if (prevVal && state.teacherStudents.some((s) => s.id === prevVal)) {
    sel.value = prevVal;
  }
  const targetId = sel.value;
  const stuStamps = (state.teacherStamps || []).filter((st) => st.student_id === targetId);
  const bySlot = new Map(stuStamps.map((s) => [Number(s.slot_number), s]));
  $('tch-stamp-student-count').textContent = `${stuStamps.length} / 30`;

  let html = '';
  for (let i = 1; i <= 30; i++) {
    const s = bySlot.get(i);
    if (s) {
      html += `
        <button type="button" class="stamp-slot interactive stamped tch-stamp-slot" data-slot="${i}" title="클릭하여 도장 취소 (${escapeHtml(s.reason)})">
          <img src="${getSquirtleStampSvg(i, s.stamp_style)}" alt="꼬북이 도장 #${i}" />
        </button>
      `;
    } else {
      html += `
        <button type="button" class="stamp-slot interactive tch-stamp-slot" data-slot="${i}" title="클릭하여 ${i}번 칸에 꼬북이 도장 찍기">
          <div class="stamp-slot-num">${i}</div>
          <div class="stamp-slot-hint">+ 찍기</div>
        </button>
      `;
    }
  }
  $('tch-stamp-board').innerHTML = html;
}

function renderTeacherFeed() {
  const filter = $('tch-filter-mistake').value;
  const list = filter === 'ALL'
    ? state.teacherReflections
    : state.teacherReflections.filter((r) => r.mistake_reason === filter);

  const el = $('tch-feed-list');
  if (!list.length) {
    el.innerHTML = '<p style="color:var(--muted);margin:0;">표시할 성찰 기록이 없습니다.</p>';
    return;
  }

  el.innerHTML = list
    .map((r) => {
      const stu = r.poke_math_students || {};
      const stampBtns = TEACHER_STAMPS.map(
        (st) =>
          `<button class="btn btn-sm stamp-btn ${r.stamp === st.label ? 'btn-yellow' : ''}" data-ref-id="${r.id}" data-stamp="${escapeHtml(st.label)}" type="button">${escapeHtml(st.label)}</button>`
      ).join('');
      return `
        <div class="reflection-card">
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <strong>${stu.grade || ''}-${stu.class_num || ''} ${stu.student_num || ''}번 ${escapeHtml(stu.name || '학생')} · 📘 ${escapeHtml(r.math_unit)}</strong>
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="font-size:12px;color:var(--muted);">${new Date(r.created_at).toLocaleString('ko-KR')}</span>
              <button class="btn btn-sm btn-red delete-ref-btn" data-ref-id="${r.id}" type="button">삭제</button>
            </div>
          </div>
          <div style="font-size:12px;margin-bottom:8px;">
            <span class="pill-badge" style="margin:0 6px 0 0;padding:2px 8px;">${escapeHtml(r.mistake_reason)}</span>
            핵심 개념: <strong>${escapeHtml(r.learned_concept)}</strong> · 이해도 ${r.understanding}/5 · 난이도 ${r.difficulty}/5
          </div>
          <p style="margin:0 0 8px;font-size:14px;line-height:1.5;">${escapeHtml(r.reflection_text)}</p>
          ${r.next_goal ? `<div style="font-size:12px;color:var(--sky);font-weight:700;margin-bottom:10px;">🎯 다짐: ${escapeHtml(r.next_goal)}</div>` : ''}
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">${stampBtns}</div>
          <div style="display:flex;gap:8px;">
            <input type="text" class="feedback-input" data-ref-id="${r.id}" value="${escapeHtml(r.teacher_feedback || '')}" placeholder="학생에게 따뜻한 수학 피드백을 남겨주세요..." />
            <button class="btn btn-sm btn-blue save-feedback-btn" data-ref-id="${r.id}" type="button">저장</button>
          </div>
        </div>
      `;
    })
    .join('');
}

function renderTeacherStudents() {
  const countEl = $('tch-roster-count');
  if (countEl) countEl.textContent = `${state.teacherStudents.length}명`;
  if (!state.teacherStudents.length) {
    $('tch-students-tbody').innerHTML = '<tr><td colspan="8" style="color:var(--muted);">등록된 학생이 없습니다. 위 명렬표 등록 기능을 이용해 추가해 보세요.</td></tr>';
    return;
  }
  $('tch-students-tbody').innerHTML = state.teacherStudents
    .map((s) => {
      const poke = getPokemonById(s.partner_pokemon_id);
      const highest = getHighestLevelPokemon(s);
      const count = Array.isArray(s.collection) ? s.collection.length : 1;
      const stampCount = (state.teacherStamps || []).filter((st) => st.student_id === s.id).length;
      const refCount = (state.teacherReflections || []).filter((r) => r.student_id === s.id).length;
      return `
        <tr>
          <td>${s.grade}-${s.class_num} ${s.student_num}번</td>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td>${refCount}건</td>
          <td>${escapeHtml(poke.name)} / 최고 ${escapeHtml(highest.info.name)} Lv.${highest.level}</td>
          <td>🍬 ${s.candies ?? 3}</td>
          <td>🐢 ${stampCount} / 30</td>
          <td>${count} / ${POKEMON_DEX.length}</td>
          <td style="display:flex;gap:4px;flex-wrap:wrap;">
            <button class="btn btn-sm btn-blue inspect-dex-btn" data-stu-id="${s.id}" type="button">📖 도감</button>
            <button class="btn btn-sm btn-yellow reward-legend-btn" data-stu-id="${s.id}" type="button">🎁 전설(Lv.50)</button>
            <button class="btn btn-sm btn-red confiscate-btn" data-stu-id="${s.id}" type="button">🚨 압수</button>
            <button class="btn btn-sm btn-green bonus-exp-btn" data-stu-id="${s.id}" type="button">+20 EXP</button>
            <button class="btn btn-sm delete-stu-btn" data-stu-id="${s.id}" type="button" title="명렬표에서 삭제">🗑️</button>
          </td>
        </tr>
      `;
    })
    .join('');
}

function renderTeacherStudentDexInspector(studentId) {
  const stu = state.teacherStudents.find((s) => s.id === studentId);
  const panel = $('tch-student-dex-inspector');
  if (!stu || !panel) return;
  const owned = Array.from(new Set((stu.collection || [25]).map(Number)));
  const { stats } = ensurePokemonStats(stu);
  $('tch-dex-inspector-title').textContent = `📖 ${stu.grade}-${stu.class_num} ${stu.student_num}번 ${stu.name}의 도감 (${owned.length}/${POKEMON_DEX.length}종 · 사탕 ${stu.candies ?? 3}개)`;
  $('tch-dex-inspector-grid').innerHTML = owned
    .map((id) => {
      const p = getPokemonById(id);
      const st = stats[String(id)] || createPokemonInstance(id, 1);
      return `
        <div class="dex-card">
          <span class="rarity-badge rarity-${p.rarity}">${p.rarity}</span>
          <div><img src="${getPokemonSprite(p.id)}" alt="${escapeHtml(p.name)}" onerror="this.onerror=null;this.src='${getPokemonFallbackSvg(p.id, p.name, false)}'" /></div>
          <div style="font-weight:900;font-size:14px;">${escapeHtml(p.name)} <span style="color:var(--sky);">Lv.${st.level}</span></div>
          <div style="font-size:11px;color:var(--muted);">${escapeHtml(p.type)} · ${escapeHtml(p.role)}</div>
          <div class="stat-pills">
            <span class="stat-pill">HP ${st.hp}</span>
            <span class="stat-pill">ATK ${st.atk}</span>
            <span class="stat-pill">DEF ${st.def}</span>
          </div>
          <div style="font-size:10px;color:#93c5fd;">⚡ ${escapeHtml((st.skills || []).join(' · '))}</div>
        </div>
      `;
    })
    .join('');
  panel.classList.remove('hidden');
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderTeacherStatusBoard() {
  const tbody = $('tch-status-tbody');
  const summaryEl = $('tch-status-summary');
  if (!tbody) return;
  if (!state.teacherStudents.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="color:var(--muted);">명렬표에 등록된 학생이 없습니다.</td></tr>';
    if (summaryEl) summaryEl.textContent = '0 / 0명 오늘 완료';
    return;
  }

  const todayKey = store.getKstDateKey();
  let todayDoneCount = 0;

  tbody.innerHTML = state.teacherStudents
    .map((s) => {
      const refs = (state.teacherReflections || []).filter((r) => r.student_id === s.id);
      const doneToday = refs.some((r) => store.getKstDateKey(r.created_at) === todayKey);
      if (doneToday) todayDoneCount += 1;
      const avgStars = refs.length
        ? (refs.reduce((acc, r) => acc + Number(r.participation_stars || 5), 0) / refs.length).toFixed(1)
        : '-';
      const avgUnd = refs.length
        ? (refs.reduce((acc, r) => acc + Number(r.understanding || 0), 0) / refs.length).toFixed(1)
        : '-';
      return `
        <tr>
          <td>${s.grade}-${s.class_num} ${s.student_num}번</td>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td style="font-weight:800;color:${doneToday ? 'var(--green)' : '#f87171'};">${doneToday ? '✅ 완료' : '⏳ 미작성'}</td>
          <td><strong>${refs.length}회</strong></td>
          <td>${avgStars === '-' ? '-' : `⭐ ${avgStars}`}</td>
          <td>${avgUnd === '-' ? '-' : `${avgUnd} / 5.0`}</td>
          <td>🍬 ${s.candies ?? 3}</td>
        </tr>
      `;
    })
    .join('');

  if (summaryEl) summaryEl.textContent = `${todayDoneCount} / ${state.teacherStudents.length}명 오늘 완료`;
}

function renderTeacherGymAndLogs() {
  const gymEl = $('tch-gym-status');
  const logsTbody = $('tch-activity-logs-tbody');
  if (gymEl) {
    const gym = state.teacherGym;
    if (!gym) {
      gymEl.innerHTML = '<p style="color:var(--muted);margin:0;">현재 체육관 관장이 없습니다. (공석)</p>';
    } else {
      const leader = gym.poke_math_students || {};
      const poke = getPokemonById(gym.pokemon_id);
      const st = leader.pokemon_stats?.[String(gym.pokemon_id)] || createPokemonInstance(gym.pokemon_id, 1);
      gymEl.innerHTML = `
        <div class="gym-card">
          <img src="${getPokemonSprite(poke.id)}" alt="${escapeHtml(poke.name)}" style="width:72px;height:72px;image-rendering:pixelated;" />
          <div>
            <div style="font-weight:900;font-size:16px;">👑 관장: ${leader.grade || ''}-${leader.class_num || ''} ${escapeHtml(leader.name || '')} (${escapeHtml(poke.name)} Lv.${st.level})</div>
            <div style="font-size:13px;color:#facc15;">🛡️ 방어 횟수: ${gym.defense_count || 0}회 · 점령 시각: ${new Date(gym.occupied_at).toLocaleString('ko-KR')}</div>
          </div>
        </div>
      `;
    }
  }
  if (logsTbody) {
    const logs = state.teacherLogs || [];
    if (!logs.length) {
      logsTbody.innerHTML = '<tr><td colspan="4" style="color:var(--muted);">아직 기록된 활동 로그가 없습니다.</td></tr>';
    } else {
      logsTbody.innerHTML = logs
        .map(
          (l) => `
          <tr>
            <td style="font-size:12px;">${new Date(l.created_at).toLocaleString('ko-KR')}</td>
            <td><strong>${escapeHtml(l.student_name || '-')}</strong></td>
            <td><span class="pill-badge" style="margin:0;padding:2px 8px;">${escapeHtml(l.action_type)}</span></td>
            <td>${escapeHtml(l.description)}</td>
          </tr>
        `
        )
        .join('');
    }
  }
}

// Roster Parsing & Excel Sample
function parseRosterText(text, defaultGrade = 3, defaultClass = 1) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows = [];
  for (const line of lines) {
    const tokens = line.split(/[\t,\s]+/).filter(Boolean);
    if (tokens.length < 2) continue;
    // Skip header row
    if (tokens[0].includes('학년') || tokens[0].includes('학번') || tokens[0].includes('번호')) continue;

    if (tokens.length >= 4) {
      const g = parseInt(tokens[0], 10);
      const c = parseInt(tokens[1], 10);
      const n = parseInt(tokens[2], 10);
      const name = tokens.slice(3).join(' ');
      if (g && c && n && name) rows.push({ grade: g, classNum: c, studentNum: n, name });
    } else if (tokens.length === 3) {
      const c = parseInt(tokens[0], 10);
      const n = parseInt(tokens[1], 10);
      const name = tokens[2];
      if (c && n && name) rows.push({ grade: defaultGrade, classNum: c, studentNum: n, name });
    } else if (tokens.length === 2) {
      const codeStr = tokens[0].replace(/[^0-9]/g, '');
      const name = tokens[1];
      if (codeStr.length === 5) {
        // e.g. 30105 -> grade 3, class 01, num 05
        rows.push({
          grade: parseInt(codeStr.slice(0, 1), 10),
          classNum: parseInt(codeStr.slice(1, 3), 10),
          studentNum: parseInt(codeStr.slice(3, 5), 10),
          name
        });
      } else if (codeStr.length === 4) {
        // e.g. 3105 -> grade 3, class 1, num 05
        rows.push({
          grade: parseInt(codeStr.slice(0, 1), 10),
          classNum: parseInt(codeStr.slice(1, 2), 10),
          studentNum: parseInt(codeStr.slice(2, 4), 10),
          name
        });
      } else {
        const num = parseInt(codeStr, 10);
        if (num && name) rows.push({ grade: defaultGrade, classNum: defaultClass, studentNum: num, name });
      }
    }
  }
  return rows;
}

function downloadRosterSampleExcel() {
  if (!window.XLSX) return showToast('엑셀 라이브러리를 불러오는 중입니다.');
  const sampleRows = [
    { 학년: 3, 반: 1, 번호: 1, 이름: '김민준' },
    { 학년: 3, 반: 1, 번호: 2, 이름: '이서연' },
    { 학년: 3, 반: 1, 번호: 3, 이름: '박도윤' }
  ];
  const wb = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(sampleRows), '학생명렬표');
  window.XLSX.writeFile(wb, '학생명렬표_샘플.xlsx');
  showToast('명렬표 샘플 엑셀 파일이 다운로드되었습니다.');
}

async function handleRosterExcelUpload(file) {
  if (!file || !state.activeSession) return;
  if (!window.XLSX) return showToast('엑셀 라이브러리를 불러오는 중입니다.');
  const buf = await file.arrayBuffer();
  const wb = window.XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const jsonRows = window.XLSX.utils.sheet_to_json(sheet, { defval: '' });

  const defaultGrade = Number($('roster-single-grade')?.value || 3);
  const defaultClass = Number($('roster-single-class')?.value || 1);
  const parsed = [];

  for (const r of jsonRows) {
    const keys = Object.keys(r);
    const name = String(r['이름'] ?? r['성명'] ?? r['name'] ?? r[keys[keys.length - 1]] ?? '').trim();
    if (!name || name === '이름' || name === '성명') continue;

    if (r['학년'] && r['반'] && r['번호']) {
      parsed.push({
        grade: parseInt(r['학년'], 10),
        classNum: parseInt(r['반'], 10),
        studentNum: parseInt(r['번호'], 10),
        name
      });
    } else if (r['학번']) {
      const lines = parseRosterText(`${r['학번']} ${name}`, defaultGrade, defaultClass);
      parsed.push(...lines);
    } else if (r['번호']) {
      parsed.push({
        grade: parseInt(r['학년'] || defaultGrade, 10),
        classNum: parseInt(r['반'] || defaultClass, 10),
        studentNum: parseInt(r['번호'], 10),
        name
      });
    } else if (keys.length >= 4) {
      parsed.push({
        grade: parseInt(r[keys[0]], 10) || defaultGrade,
        classNum: parseInt(r[keys[1]], 10) || defaultClass,
        studentNum: parseInt(r[keys[2]], 10),
        name: String(r[keys[3]]).trim()
      });
    }
  }

  if (!parsed.length) {
    return showToast('엑셀에서 유효한 학생 명렬표 행을 찾지 못했습니다. 샘플 형식을 확인해 주세요.');
  }

  const res = await store.registerRosterStudents(state.activeSession.id, parsed);
  await loadTeacherSessionData();
  showToast(`📥 명렬표 등록 완료: ${res.addedCount}명 추가 (${res.skippedCount}명 중복/건너뜀)`);
}

function renderTeacherBattles() {
  $('tch-battles-tbody').innerHTML = state.teacherBattles
    .map(
      (b) => `
      <tr>
        <td>${new Date(b.created_at).toLocaleString('ko-KR')}</td>
        <td><strong>${escapeHtml(b.student_name)}</strong></td>
        <td>${escapeHtml(b.pokemon_name)}</td>
        <td>${escapeHtml(b.boss_name)}</td>
        <td>${escapeHtml(b.math_question)}</td>
        <td style="font-weight:800;color:${b.is_victory ? 'var(--green)' : 'var(--crimson)'};">
          ${b.is_victory ? '승리 (+25)' : '패배 (+5)'}
        </td>
      </tr>
    `
    )
    .join('');
}

// Export Excel / CSV
function exportXlsx() {
  if (!window.XLSX || !state.activeSession) {
    showToast('엑셀 라이브러리를 불러오는 중입니다.');
    return;
  }
  const wb = window.XLSX.utils.book_new();
  const refRows = state.teacherReflections.map((r) => {
    const stu = r.poke_math_students || {};
    return {
      작성일시: new Date(r.created_at).toLocaleString('ko-KR'),
      학년: stu.grade || '',
      반: stu.class_num || '',
      번호: stu.student_num || '',
      이름: stu.name || '',
      단원: r.math_unit,
      핵심개념: r.learned_concept,
      오답원인: r.mistake_reason,
      참여도별점: r.participation_stars || 5,
      이해도: r.understanding,
      난이도: r.difficulty,
      성찰내용: r.reflection_text,
      다음다짐: r.next_goal || '',
      도장: r.stamp || '',
      교사피드백: r.teacher_feedback || ''
    };
  });
  const stuRows = state.teacherStudents.map((s) => {
    const stampCount = (state.teacherStamps || []).filter((st) => st.student_id === s.id).length;
    return {
      학년: s.grade,
      반: s.class_num,
      번호: s.student_num,
      이름: s.name,
      레벨: s.level,
      경험치: s.exp,
      꼬북이도장: `${stampCount} / 30`,
      포켓볼: s.pokeballs,
      수집포켓몬수: Array.isArray(s.collection) ? s.collection.length : 1
    };
  });
  const battleRows = state.teacherBattles.map((b) => ({
    일시: new Date(b.created_at).toLocaleString('ko-KR'),
    학생: b.student_name,
    출전포켓몬: b.pokemon_name,
    보스: b.boss_name,
    수학문제: b.math_question,
    결과: b.is_victory ? '승리' : '패배'
  }));
  const stuMap = new Map(state.teacherStudents.map((s) => [s.id, `${s.grade}-${s.class_num} ${s.name}`]));
  const stampRows = (state.teacherStamps || []).map((st) => ({
    일시: new Date(st.created_at).toLocaleString('ko-KR'),
    학생: stuMap.get(st.student_id) || '',
    도장번호: st.slot_number,
    종류: st.stamp_style === 'squirtle_cool' ? '선글라스 꼬북이' : '기본 꼬북이',
    사유: st.reason
  }));

  const statusRows = state.teacherStudents.map((s) => {
    const refs = (state.teacherReflections || []).filter((r) => r.student_id === s.id);
    const avgStars = refs.length
      ? (refs.reduce((acc, r) => acc + Number(r.participation_stars || 5), 0) / refs.length).toFixed(1)
      : '-';
    return {
      학번: `${s.grade}-${s.class_num} ${s.student_num}번`,
      이름: s.name,
      누적성찰횟수: refs.length,
      평균참여도: avgStars,
      보유사탕: s.candies ?? 3
    };
  });
  const logRows = (state.teacherLogs || []).map((l) => ({
    시간: new Date(l.created_at).toLocaleString('ko-KR'),
    학생: l.student_name,
    구분: l.action_type,
    내용: l.description
  }));

  window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(refRows), '수학성찰기록');
  window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(statusRows), '성찰현황판');
  window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(stuRows), '학생도감현황');
  window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(battleRows), '스타디움로그');
  window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(stampRows), '꼬북이도장판로그');
  window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(logRows), '전체활동로그');
  window.XLSX.writeFile(wb, `poke-math-report-${state.activeSession.code}.xlsx`);
  showToast('엑셀 통합 리포트(.xlsx)가 다운로드되었습니다.');
}

function exportLogsExcel() {
  if (!window.XLSX || !state.activeSession) return;
  const wb = window.XLSX.utils.book_new();
  const logRows = (state.teacherLogs || []).map((l) => ({
    시간: new Date(l.created_at).toLocaleString('ko-KR'),
    학생: l.student_name,
    구분: l.action_type,
    내용: l.description
  }));
  window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(logRows), '전체활동로그');
  window.XLSX.writeFile(wb, `poke-math-logs-${state.activeSession.code}.xlsx`);
  showToast('활동 로그 엑셀(.xlsx)이 다운로드되었습니다.');
}

function exportCsv() {
  if (!state.activeSession) return;
  const headers = ['작성일시', '학년', '반', '번호', '이름', '단원', '핵심개념', '오답원인', '이해도', '난이도', '성찰내용', '교사피드백'];
  const rows = state.teacherReflections.map((r) => {
    const stu = r.poke_math_students || {};
    return [
      new Date(r.created_at).toLocaleString('ko-KR'),
      stu.grade || '',
      stu.class_num || '',
      stu.student_num || '',
      stu.name || '',
      r.math_unit,
      r.learned_concept,
      r.mistake_reason,
      r.understanding,
      r.difficulty,
      r.reflection_text,
      r.teacher_feedback || ''
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(',');
  });
  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `poke-math-reflections-${state.activeSession.code}.csv`;
  a.click();
  showToast('CSV 파일이 다운로드되었습니다.');
}

// Event Bindings
function bindEvents() {
  $('go-login-btn').addEventListener('click', () => showView('login'));
  $('back-to-landing-btn').addEventListener('click', () => showView('landing'));
  $('brand-home-btn').addEventListener('click', () => {
    if (state.role === 'student') showView('student');
    else if (state.role === 'teacher') showView('teacher');
    else showView('landing');
  });

  $('tab-student-auth').addEventListener('click', () => switchAuthTab('student'));
  $('tab-teacher-auth').addEventListener('click', () => switchAuthTab('teacher'));
  $('toggle-teacher-mode').addEventListener('click', toggleTeacherAuthMode);

  $('demo-student-btn').addEventListener('click', () => {
    $('stu-session-code').value = 'MATH2026';
    $('stu-grade').value = 3;
    $('stu-class').value = 1;
    $('stu-num').value = 1;
    $('stu-name').value = '지우';
  });

  $('demo-teacher-btn').addEventListener('click', () => {
    if (state.teacherMode === 'signup') toggleTeacherAuthMode();
    $('tch-email').value = 'teacher@math.edu';
    $('tch-password').value = 'math1234';
  });

  $('student-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const session = await store.getSessionByCode($('stu-session-code').value);
      const student = await store.enterStudent({
        sessionId: session.id,
        grade: $('stu-grade').value,
        classNum: $('stu-class').value,
        studentNum: $('stu-num').value,
        name: $('stu-name').value,
        session
      });
      await enterStudentDashboard(session, student);
      showToast(`${student.name} 트레이너, 환영합니다!`);
    } catch (err) {
      showToast(err.message);
    }
  });

  $('teacher-auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const email = $('tch-email').value;
      const password = $('tch-password').value;
      const teacher =
        state.teacherMode === 'signup'
          ? await store.signUpTeacher({ name: $('tch-name').value, email, password })
          : await store.loginTeacher({ email, password });
      await enterTeacherDashboard(teacher);
      const honorific = teacher.name.endsWith('님') ? teacher.name : `${teacher.name}님`;
      showToast(`${honorific}, 환영합니다!`);
    } catch (err) {
      showToast(err.message);
    }
  });

  // Student sub-tabs
  document.querySelectorAll('[data-stu-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.stuTab;
      document.querySelectorAll('[data-stu-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      ['write', 'logs', 'stamps', 'dex', 'gym', 'friendly', 'stadium', 'market'].forEach((p) => {
        const panel = $(`stu-panel-${p}`);
        if (panel) panel.classList.toggle('hidden', p !== target);
      });
    });
  });

  // Participation Star Rating
  $('ref-stars-group')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.star-btn');
    if (!btn) return;
    const val = Number(btn.dataset.star);
    state.participationStars = val;
    document.querySelectorAll('#ref-stars-group .star-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.star) <= val);
    });
    if ($('ref-stars-label')) $('ref-stars-label').textContent = `${val}점`;
  });

  $('stu-evolve-btn')?.addEventListener('click', () => {
    handleEvolve().catch((err) => showToast(err.message));
  });

  $('battle-mode-select')?.addEventListener('change', loadNewQuiz);

  $('stu-panel-market')?.addEventListener('click', (e) => {
    const buyBtn = e.target.closest('.shop-buy-btn');
    if (buyBtn) {
      handleShopBuy(buyBtn.dataset.item).catch((err) => showToast(err.message));
    }
  });

  $('refresh-ranking-btn')?.addEventListener('click', async () => {
    if (!state.activeSession) return;
    state.sessionPeers = await store.listSessionStudents(state.activeSession.id);
    renderClassRanking();
    showToast('랭킹을 새로고침했습니다.');
  });

  $('ref-text').addEventListener('input', (e) => {
    const cc = $('ref-char-count');
    if (cc) {
      const len = e.target.value.trim().length;
      const bonusMsg = len >= 200 ? '🔥 사탕 +5' : len >= 120 ? '🍬 사탕 +3' : len >= 70 ? '✅ 작성 가능 (사탕 +2)' : '최소 70자';
      cc.textContent = `${len} / 70자 (${bonusMsg})`;
      cc.style.color = len >= 70 ? 'var(--green)' : '#f87171';
    }
  });

  $('reflection-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const text = $('ref-text').value.trim();
      if (text.length < 70) {
        return showToast(`성찰일지는 최소 70자 이상 작성해야 합니다. (현재 ${text.length}자)`);
      }

      const owned = new Set((state.student.collection || [25]).map(Number));
      const roll = Math.random();
      const targetRarity = roll < 0.03 ? 'LEGEND' : roll < 0.12 ? 'EPIC' : roll < 0.35 ? 'RARE' : 'COMMON';
      const unownedPool = POKEMON_DEX.filter((p) => p.rarity === targetRarity && !owned.has(p.id));
      const fallbackPool = POKEMON_DEX.filter((p) => !owned.has(p.id));
      const pool = unownedPool.length ? unownedPool : fallbackPool.length ? fallbackPool : POKEMON_DEX;
      const dailyPokemon = pool[Math.floor(Math.random() * pool.length)];

      const { updatedStudent, candiesEarned, weeklyBonus } = await store.submitReflection({
        sessionId: state.activeSession.id,
        student: state.student,
        mathUnit: $('ref-unit').value,
        learnedConcept: $('ref-concept').value,
        mistakeReason: state.selectedMistake,
        understanding: $('ref-understanding').value,
        difficulty: $('ref-difficulty').value,
        participationStars: state.participationStars || 5,
        reflectionText: text,
        nextGoal: $('ref-goal').value,
        dailyPokemon,
        weeklyGoal: state.activeSession?.weekly_goal || 3
      });
      state.student = updatedStudent;
      $('reflection-form').reset();
      state.participationStars = 5;
      document.querySelectorAll('#ref-stars-group .star-btn').forEach((b) => b.classList.add('active'));
      if ($('ref-stars-label')) $('ref-stars-label').textContent = '5점';
      const cc = $('ref-char-count');
      if (cc) {
        cc.textContent = '0 / 70자 (최소 70자)';
        cc.style.color = '#f87171';
      }
      renderStudentPartner();
      const [, , logs] = await Promise.all([
        loadStudentReflections(),
        loadStudentStamps(),
        store.listStudentActivityLogs(state.student.id)
      ]);
      state.studentLogs = logs;
      renderStudentActivityLogs();
      showToast(
        `⚡ 성찰 완료! 오늘의 포켓몬 [${dailyPokemon.name}] + 🍬 사탕 ${candiesEarned}개${weeklyBonus ? ' (주간목표 보너스 포함!)' : ''} 획득!`
      );
    } catch (err) {
      showToast(err.message);
    }
  });

  $('stu-gacha-btn').addEventListener('click', () => {
    handleGacha().catch((err) => showToast(err.message));
  });

  $('stu-dex-grid').addEventListener('click', async (e) => {
    const levelBtn = e.target.closest('.levelup-poke-btn');
    if (levelBtn) {
      try {
        const res = await store.levelUpPokemonWithCandy(state.student, Number(levelBtn.dataset.pokeId));
        state.student = res.updatedStudent;
        renderStudentPartner();
        state.studentLogs = await store.listStudentActivityLogs(state.student.id);
        renderStudentActivityLogs();
        showToast(`🍬 레벨업! Lv.${res.newLevel} 달성 (${res.statLabel} +${res.gain} 상승!)`);
      } catch (err) {
        showToast(err.message);
      }
      return;
    }
    const btn = e.target.closest('.set-partner-btn');
    if (!btn) return;
    try {
      const updated = await store.updateStudent(state.student.id, {
        partner_pokemon_id: Number(btn.dataset.pokeId)
      });
      state.student = updated;
      renderStudentPartner();
      loadNewQuiz();
      showToast('파트너 포켓몬이 변경되었습니다!');
    } catch (err) {
      showToast(err.message);
    }
  });

  // Gym & Friendly Battles
  $('gym-challenge-btn')?.addEventListener('click', () => {
    handleGymChallenge().catch((err) => showToast(err.message));
  });
  $('gym-claim-reward-btn')?.addEventListener('click', () => {
    handleClaimGymReward().catch((err) => showToast(err.message));
  });
  $('refresh-gym-btn')?.addEventListener('click', async () => {
    if (!state.activeSession) return;
    state.sessionGym = await store.getSessionGym(state.activeSession.id);
    renderStudentGym();
    showToast('체육관 현황을 새로고침했습니다.');
  });

  $('friendly-team-picker')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.friendly-pick-btn');
    if (!btn) return;
    const id = Number(btn.dataset.pokeId);
    const idx = state.friendlySelectedTeam.indexOf(id);
    if (idx >= 0) {
      state.friendlySelectedTeam.splice(idx, 1);
    } else {
      if (state.friendlySelectedTeam.length >= 3) {
        return showToast('친선경기 팀은 최대 3마리까지 선택할 수 있습니다.');
      }
      state.friendlySelectedTeam.push(id);
    }
    renderFriendlyPanel();
  });
  $('friendly-send-btn')?.addEventListener('click', () => {
    handleSendFriendlyChallenge().catch((err) => showToast(err.message));
  });
  $('friendly-quick-btn')?.addEventListener('click', () => {
    handleQuickFriendlyBattle().catch((err) => showToast(err.message));
  });
  $('refresh-friendly-btn')?.addEventListener('click', async () => {
    if (!state.activeSession) return;
    const [peers, challenges] = await Promise.all([
      store.listSessionStudents(state.activeSession.id),
      store.listSessionChallenges(state.activeSession.id)
    ]);
    state.sessionPeers = peers;
    state.sessionChallenges = challenges;
    renderFriendlyPanel();
    showToast('친선경기 목록을 새로고침했습니다.');
  });
  $('friendly-challenges-list')?.addEventListener('click', async (e) => {
    const acceptBtn = e.target.closest('.accept-challenge-btn');
    if (acceptBtn) {
      handleAcceptChallenge(acceptBtn.dataset.challengeId).catch((err) => showToast(err.message));
      return;
    }
    const declineBtn = e.target.closest('.decline-challenge-btn');
    if (declineBtn) {
      await store.updateFriendlyChallenge(declineBtn.dataset.challengeId, { status: 'declined' });
      state.sessionChallenges = await store.listSessionChallenges(state.activeSession.id);
      renderFriendlyPanel();
      showToast('도전을 거절했습니다.');
    }
  });

  $('new-quiz-btn').addEventListener('click', loadNewQuiz);
  $('battle-choices').addEventListener('click', (e) => {
    const btn = e.target.closest('.battle-choice-btn');
    if (!btn) return;
    handleBattleChoice(btn.dataset.choice).catch((err) => showToast(err.message));
  });

  // Teacher sub-tabs
  document.querySelectorAll('[data-tch-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tchTab;
      document.querySelectorAll('[data-tch-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      ['feed', 'students', 'status', 'stamps', 'gym', 'battles', 'export'].forEach((p) => {
        const panel = $(`tch-panel-${p}`);
        if (panel) panel.classList.toggle('hidden', p !== target);
      });
    });
  });

  // Teacher Roster Management
  $('download-roster-sample-btn')?.addEventListener('click', downloadRosterSampleExcel);
  $('roster-excel-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await handleRosterExcelUpload(file);
    } catch (err) {
      showToast(err.message);
    } finally {
      e.target.value = '';
    }
  });
  $('roster-add-single-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.activeSession) return showToast('먼저 세션을 선택하거나 생성하세요.');
    try {
      const res = await store.registerRosterStudents(state.activeSession.id, [
        {
          grade: $('roster-single-grade').value,
          classNum: $('roster-single-class').value,
          studentNum: $('roster-single-num').value,
          name: $('roster-single-name').value
        }
      ]);
      if (res.addedCount > 0) {
        $('roster-single-name').value = '';
        $('roster-single-num').value = Number($('roster-single-num').value) + 1;
        await loadTeacherSessionData();
        showToast('✅ 학생이 명렬표에 등록되었습니다.');
      } else {
        showToast('이미 명렬표에 등록된 학생입니다.');
      }
    } catch (err) {
      showToast(err.message);
    }
  });
  $('roster-paste-submit-btn')?.addEventListener('click', async () => {
    if (!state.activeSession) return showToast('먼저 세션을 선택하거나 생성하세요.');
    const text = $('roster-paste-input').value;
    const defaultGrade = Number($('roster-single-grade')?.value || 3);
    const defaultClass = Number($('roster-single-class')?.value || 1);
    const rows = parseRosterText(text, defaultGrade, defaultClass);
    if (!rows.length) {
      return showToast('등록할 학생 정보를 인식하지 못했습니다. 예: "3 1 1 김철수" 또는 "30101 김철수"');
    }
    try {
      const res = await store.registerRosterStudents(state.activeSession.id, rows);
      $('roster-paste-input').value = '';
      await loadTeacherSessionData();
      showToast(`📥 명렬표 일괄 등록 완료: ${res.addedCount}명 추가 (${res.skippedCount}명 중복/건너뜀)`);
    } catch (err) {
      showToast(err.message);
    }
  });
  $('tch-close-dex-inspector')?.addEventListener('click', () => {
    $('tch-student-dex-inspector')?.classList.add('hidden');
  });
  $('toggle-roster-only-btn')?.addEventListener('click', async () => {
    if (!state.activeSession) return;
    try {
      const updated = await store.updateSessionSettings(state.activeSession.id, {
        roster_only: !state.activeSession.roster_only
      });
      state.activeSession = updated;
      await refreshTeacherSessions();
      showToast(
        updated.roster_only
          ? '📋 이제 명렬표에 등록된 학생만 입장할 수 있습니다.'
          : '🔓 명렬표 제한이 해제되어 누구나 세션 코드로 입장할 수 있습니다.'
      );
    } catch (err) {
      showToast(err.message);
    }
  });
  $('tch-reset-gym-btn')?.addEventListener('click', async () => {
    if (!state.activeSession) return;
    if (!confirm('현재 체육관 관장 기록을 초기화할까요?')) return;
    await store.clearSessionGym(state.activeSession.id);
    await loadTeacherSessionData();
    showToast('체육관이 초기화되었습니다.');
  });
  $('tch-export-logs-btn')?.addEventListener('click', exportLogsExcel);

  $('tch-stamp-student-select').addEventListener('change', renderTeacherStampManager);

  $('tch-stamp-next-btn').addEventListener('click', async () => {
    const studentId = $('tch-stamp-student-select').value;
    if (!studentId || !state.activeSession) return;
    try {
      const added = await store.addNextSquirtleStamp({
        sessionId: state.activeSession.id,
        studentId,
        stampStyle: $('tch-stamp-style').value,
        reason: $('tch-stamp-reason').value || '선생님 수학 칭찬 도장!'
      });
      if (!added) {
        showToast('이미 30칸 도장판이 모두 채워졌습니다!');
        return;
      }
      await loadTeacherSessionData();
      showToast(`🐢 ${added.slot_number}번 칸에 꼬북이 도장을 찍었습니다!`);
    } catch (err) {
      showToast(err.message);
    }
  });

  $('tch-stamp-board').addEventListener('click', async (e) => {
    const slotBtn = e.target.closest('.tch-stamp-slot');
    if (!slotBtn || !state.activeSession) return;
    const studentId = $('tch-stamp-student-select').value;
    if (!studentId) return;
    try {
      const res = await store.toggleSquirtleStamp({
        sessionId: state.activeSession.id,
        studentId,
        slotNumber: Number(slotBtn.dataset.slot),
        stampStyle: $('tch-stamp-style').value,
        reason: $('tch-stamp-reason').value || '선생님 수학 칭찬 도장!'
      });
      await loadTeacherSessionData();
      showToast(
        res.action === 'added'
          ? `🐢 ${res.stamp.slot_number}번 칸에 꼬북이 도장을 찍었습니다!`
          : `🗑️ ${res.slotNumber}번 칸 도장을 취소했습니다.`
      );
    } catch (err) {
      showToast(err.message);
    }
  });

  $('tch-stamp-all-btn')?.addEventListener('click', async () => {
    if (!state.activeSession || !state.teacherStudents.length) {
      showToast('참여한 학생이 없습니다.');
      return;
    }
    try {
      const count = await store.giveAllStudentsStamp({
        sessionId: state.activeSession.id,
        students: state.teacherStudents,
        stampStyle: $('tch-stamp-style').value,
        reason: $('tch-stamp-reason').value || '우리 반 전체 칭찬 도장!'
      });
      await loadTeacherSessionData();
      showToast(`🎉 총 ${count}명의 학생에게 꼬북이 도장을 1칸씩 찍었습니다!`);
    } catch (err) {
      showToast(err.message);
    }
  });

  $('toggle-session-active-btn')?.addEventListener('click', async () => {
    if (!state.activeSession) return;
    try {
      const updated = await store.toggleSessionActive(state.activeSession.id, !state.activeSession.is_active);
      state.activeSession = updated;
      await refreshTeacherSessions();
      showToast(updated.is_active ? '🔓 세션이 다시 열렸습니다.' : '🔒 세션이 마감되었습니다.');
    } catch (err) {
      showToast(err.message);
    }
  });

  $('tch-students-tbody')?.addEventListener('click', async (e) => {
    const inspectBtn = e.target.closest('.inspect-dex-btn');
    if (inspectBtn) {
      renderTeacherStudentDexInspector(inspectBtn.dataset.stuId);
      return;
    }
    const rewardBtn = e.target.closest('.reward-legend-btn');
    if (rewardBtn) {
      const stu = state.teacherStudents.find((s) => s.id === rewardBtn.dataset.stuId);
      if (!stu) return;
      const legendId = Math.random() < 0.5 ? 150 : 384;
      await store.rewardLegendaryPokemon(stu, legendId, 2);
      await loadTeacherSessionData();
      showToast(`🎁 ${stu.name} 학생에게 Lv.50 전설 포켓몬과 사탕 2개를 지급했습니다!`);
      return;
    }
    const confiscateBtn = e.target.closest('.confiscate-btn');
    if (confiscateBtn) {
      const stu = state.teacherStudents.find((s) => s.id === confiscateBtn.dataset.stuId);
      if (!stu) return;
      if (!confirm(`${stu.name} 학생에게서 포켓몬 1마리와 사탕을 압수할까요?`)) return;
      const res = await store.confiscateRandomReward(stu);
      await loadTeacherSessionData();
      showToast(`🚨 압수 완료: ${res.removedPoke ? res.removedPoke.name : '포켓몬 없음'}, 사탕 ${res.confiscatedCandies}개`);
      return;
    }
    const deleteStuBtn = e.target.closest('.delete-stu-btn');
    if (deleteStuBtn) {
      const stu = state.teacherStudents.find((s) => s.id === deleteStuBtn.dataset.stuId);
      if (!stu) return;
      if (!confirm(`${stu.grade}-${stu.class_num} ${stu.student_num}번 ${stu.name} 학생을 명렬표에서 삭제할까요?`)) return;
      await store.deleteStudent(stu.id);
      await loadTeacherSessionData();
      showToast('학생이 명렬표에서 삭제되었습니다.');
      return;
    }
    const expBtn = e.target.closest('.bonus-exp-btn');
    if (expBtn) {
      const stu = state.teacherStudents.find((s) => s.id === expBtn.dataset.stuId);
      if (!stu) return;
      const newExp = (stu.exp || 0) + 20;
      await store.updateStudent(stu.id, { exp: newExp, level: Math.floor(newExp / 50) + 1 });
      await loadTeacherSessionData();
      showToast(`⚡ ${stu.name} 학생에게 +20 EXP를 지급했습니다!`);
      return;
    }
    const ballBtn = e.target.closest('.bonus-ball-btn');
    if (ballBtn) {
      const stu = state.teacherStudents.find((s) => s.id === ballBtn.dataset.stuId);
      if (!stu) return;
      await store.updateStudent(stu.id, { pokeballs: (stu.pokeballs || 0) + 1 });
      await loadTeacherSessionData();
      showToast(`🔴 ${stu.name} 학생에게 포켓볼 +1개를 지급했습니다!`);
    }
  });

  $('tch-session-select').addEventListener('change', async (e) => {
    const found = state.sessions.find((s) => s.id === e.target.value);
    if (found) {
      state.activeSession = found;
      await loadTeacherSessionData();
    }
  });

  $('copy-session-code-btn').addEventListener('click', () => {
    if (!state.activeSession) return;
    navigator.clipboard.writeText(state.activeSession.code);
    showToast(`세션 코드 [${state.activeSession.code}] 가 복사되었습니다.`);
  });

  $('refresh-teacher-btn').addEventListener('click', () => {
    loadTeacherSessionData().then(() => showToast('최신 데이터로 새로고침했습니다.'));
  });

  $('open-new-session-btn').addEventListener('click', () => $('new-session-form').classList.remove('hidden'));
  $('cancel-new-session-btn').addEventListener('click', () => $('new-session-form').classList.add('hidden'));

  $('gen-sess-code-btn').addEventListener('click', () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'MATH';
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    $('new-sess-code').value = code;
  });

  $('delete-session-btn').addEventListener('click', async () => {
    if (!state.activeSession) return;
    if (!confirm(`[${state.activeSession.code}] 세션을 삭제하면 해당 세션의 성찰 및 도장 기록도 함께 삭제됩니다. 계속할까요?`)) return;
    try {
      await store.deleteSession(state.activeSession.id);
      state.activeSession = null;
      await refreshTeacherSessions();
      showToast('세션이 삭제되었습니다.');
    } catch (err) {
      showToast(err.message);
    }
  });

  $('new-session-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const created = await store.createSession({
        teacherId: state.teacher.id,
        code: $('new-sess-code').value,
        gradeLevel: $('new-sess-grade').value,
        unitName: $('new-sess-unit').value,
        title: $('new-sess-title').value,
        rosterOnly: Boolean($('new-sess-roster-only')?.checked),
        weeklyGoal: Number($('new-sess-weekly-goal')?.value || 3)
      });
      state.activeSession = created;
      $('new-session-form').reset();
      $('new-session-form').classList.add('hidden');
      await refreshTeacherSessions();
      showToast(`새 세션 [${created.code}] 가 생성되었습니다!`);
    } catch (err) {
      showToast(err.message);
    }
  });

  $('tch-filter-mistake').addEventListener('change', renderTeacherFeed);

  $('tch-feed-list').addEventListener('click', async (e) => {
    const delRefBtn = e.target.closest('.delete-ref-btn');
    if (delRefBtn) {
      if (!confirm('이 성찰 기록을 삭제할까요?')) return;
      await store.deleteReflection(delRefBtn.dataset.refId);
      await loadTeacherSessionData();
      showToast('성찰 기록이 삭제되었습니다.');
      return;
    }
    const stampBtn = e.target.closest('.stamp-btn');
    if (stampBtn) {
      const refId = stampBtn.dataset.refId;
      const input = document.querySelector(`.feedback-input[data-ref-id="${refId}"]`);
      await store.updateReflectionFeedback(refId, {
        stamp: stampBtn.dataset.stamp,
        teacherFeedback: input ? input.value : ''
      });
      await loadTeacherSessionData();
      showToast('도장이 찍혔습니다!');
      return;
    }
    const saveBtn = e.target.closest('.save-feedback-btn');
    if (saveBtn) {
      const refId = saveBtn.dataset.refId;
      const input = document.querySelector(`.feedback-input[data-ref-id="${refId}"]`);
      const existing = state.teacherReflections.find((r) => r.id === refId);
      await store.updateReflectionFeedback(refId, {
        stamp: existing?.stamp || '',
        teacherFeedback: input ? input.value : ''
      });
      await loadTeacherSessionData();
      showToast('선생님 피드백이 저장되었습니다.');
    }
  });

  $('export-xlsx-btn').addEventListener('click', exportXlsx);
  $('export-csv-btn').addEventListener('click', exportCsv);

  $('quiz-create-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.activeSession) return;
    try {
      const bossSelect = $('quiz-boss-select');
      const bossId = bossSelect.value;
      const bossName = bossSelect.options[bossSelect.selectedIndex]?.dataset?.name || '근의 공식 뮤츠';
      const choices = [
        $('quiz-choice-1').value,
        $('quiz-choice-2').value,
        $('quiz-choice-3').value,
        $('quiz-choice-4').value
      ];
      const answerIdx = Number($('quiz-answer-index').value);
      await store.createSessionQuiz({
        sessionId: state.activeSession.id,
        bossId,
        bossName,
        question: $('quiz-question-input').value,
        choices,
        answer: choices[answerIdx],
        hint: $('quiz-hint-input').value
      });
      $('quiz-create-form').reset();
      await loadTeacherSessionData();
      showToast('⚔️ 스타디움 문제가 등록되었습니다!');
    } catch (err) {
      showToast(err.message);
    }
  });

  $('tch-quiz-list').addEventListener('click', async (e) => {
    const delBtn = e.target.closest('.delete-quiz-btn');
    if (!delBtn) return;
    try {
      await store.deleteSessionQuiz(delBtn.dataset.quizId);
      await loadTeacherSessionData();
      showToast('문제가 삭제되었습니다.');
    } catch (err) {
      showToast(err.message);
    }
  });
}

// Boot
async function boot() {
  initFormOptions();
  bindEvents();

  if (window.location.pathname === '/login') {
    showView('login');
  }

  try {
    const saved = JSON.parse(localStorage.getItem('poke_math_auth') || 'null');
    if (saved?.role === 'teacher' && saved.teacher) {
      await enterTeacherDashboard(saved.teacher);
    } else if (saved?.role === 'student' && saved.sessionCode && saved.student) {
      const session = await store.getSessionByCode(saved.sessionCode);
      const student = await store.enterStudent({
        sessionId: session.id,
        grade: saved.student.grade,
        classNum: saved.student.class_num,
        studentNum: saved.student.student_num,
        name: saved.student.name,
        session
      });
      await enterStudentDashboard(session, student);
    }
  } catch {
    localStorage.removeItem('poke_math_auth');
  }
}

boot();