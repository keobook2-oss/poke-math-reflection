import {
  POKEMON_DEX,
  MATH_UNITS_PRESET,
  MISTAKE_REASONS,
  TEACHER_STAMPS,
  STADIUM_BOSSES,
  EVOLUTION_MAP,
  getPokemonById,
  getPokemonSprite,
  getPokemonFallbackSvg,
  getSquirtleStampSvg,
  generateMathQuiz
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
  sessionPeers: [],
  teacherStudents: [],
  teacherReflections: [],
  teacherBattles: [],
  teacherStamps: [],
  teacherQuizzes: [],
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
async function enterStudentDashboard(session, student) {
  state.role = 'student';
  state.activeSession = session;
  state.student = student;
  localStorage.setItem('poke_math_auth', JSON.stringify({ role: 'student', sessionCode: session.code, student }));
  renderTopBar();
  showView('student');
  renderStudentPartner();
  const [, , quizzes, peers] = await Promise.all([
    loadStudentReflections(),
    loadStudentStamps(),
    store.listSessionQuizzes(session.id),
    store.listSessionStudents(session.id)
  ]);
  state.studentQuizzes = quizzes;
  state.sessionPeers = peers;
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
  const level = Math.floor((stu.exp || 0) / 50) + 1;
  const expInLevel = (stu.exp || 0) % 50;
  const pct = Math.round((expInLevel / 50) * 100);

  $('stu-session-badge').textContent = `SESSION: ${state.activeSession.code} (${state.activeSession.unit_name})`;
  $('stu-level-badge').textContent = `LV.${level} · EXP ${stu.exp || 0}`;
  const partnerImg = $('stu-partner-img');
  partnerImg.onerror = () => {
    partnerImg.onerror = null;
    partnerImg.src = getPokemonFallbackSvg(poke.id, poke.name, false);
  };
  partnerImg.src = getPokemonSprite(poke.id);
  $('stu-partner-name').textContent = `${poke.name} (${poke.type})`;
  $('stu-partner-role').textContent = `${poke.role} · ${poke.desc}`;
  $('stu-exp-bar').style.width = `${pct}%`;
  $('stu-exp-text').textContent = `다음 레벨까지 ${50 - expInLevel} EXP`;
  $('stu-pokeball-count').textContent = stu.pokeballs || 0;
  const coins = stu.coins ?? 50;
  if ($('stu-coin-count')) $('stu-coin-count').textContent = coins;
  if ($('stu-shop-coins')) $('stu-shop-coins').textContent = `보유: ${coins} 코인`;
  $('stu-gacha-btn').disabled = (stu.pokeballs || 0) <= 0;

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
  $('stu-dex-progress').textContent = `${owned.size} / ${POKEMON_DEX.length} 수집`;
  $('stu-dex-grid').innerHTML = POKEMON_DEX.map((p) => {
    const isOwned = owned.has(p.id);
    const isPartner = Number(state.student.partner_pokemon_id) === p.id;
    return `
      <div class="dex-card ${isOwned ? '' : 'locked'}">
        <span class="rarity-badge rarity-${p.rarity}">${p.rarity}</span>
        <div><img src="${isOwned ? getPokemonSprite(p.id) : getPokemonFallbackSvg(p.id, '?', true)}" alt="${isOwned ? escapeHtml(p.name) : '미해금 포켓몬'}" onerror="this.onerror=null;this.src='${getPokemonFallbackSvg(p.id, p.name, !isOwned)}'" /></div>
        <div style="font-weight:900;font-size:14px;">${isOwned ? escapeHtml(p.name) : '???'}</div>
        <div style="font-size:11px;color:var(--muted);margin-bottom:8px;">${isOwned ? escapeHtml(p.role) : '미해금 포켓몬'}</div>
        ${
          isOwned
            ? `<button class="btn btn-sm ${isPartner ? 'btn-yellow' : 'btn-blue'} set-partner-btn" data-poke-id="${p.id}" type="button">
                ${isPartner ? '★ 현재 파트너' : '파트너 선택'}
               </button>`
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
  const weeklyEl = $('stu-weekly-count');
  if (weeklyEl) weeklyEl.textContent = Math.min(weeklyCount, 5);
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
          이해도 ${'⭐'.repeat(r.understanding)} · 난이도 ${r.difficulty}/5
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
  const unowned = POKEMON_DEX.filter((p) => !owned.has(p.id));
  const pool = unowned.length > 0 ? unowned : POKEMON_DEX;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  owned.add(picked.id);

  const updated = await store.updateStudent(state.student.id, {
    pokeballs: state.student.pokeballs - 1,
    collection: Array.from(owned)
  });
  state.student = updated;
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
  owned.add(evolved.id);
  const updated = await store.updateStudent(stu.id, {
    partner_pokemon_id: evolved.id,
    collection: Array.from(owned)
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
  if (item === 'masterball') {
    if (coins < 80) return showToast('코인이 부족합니다! (필요: 80 코인)');
    const owned = new Set((stu.collection || [25]).map(Number));
    const rarePool = POKEMON_DEX.filter((p) => p.rarity !== 'COMMON' && !owned.has(p.id));
    const pool = rarePool.length > 0 ? rarePool : POKEMON_DEX.filter((p) => p.rarity !== 'COMMON');
    const picked = pool[Math.floor(Math.random() * pool.length)];
    owned.add(picked.id);
    state.student = await store.updateStudent(stu.id, {
      coins: coins - 80,
      collection: Array.from(owned)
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
  const [students, reflections, battles, stamps, quizzes] = await Promise.all([
    store.listSessionStudents(state.activeSession.id),
    store.listSessionReflections(state.activeSession.id),
    store.listSessionBattles(state.activeSession.id),
    store.listSessionStamps(state.activeSession.id),
    store.listSessionQuizzes(state.activeSession.id)
  ]);
  state.teacherStudents = students;
  state.teacherReflections = reflections;
  state.teacherBattles = battles;
  state.teacherStamps = stamps;
  state.teacherQuizzes = quizzes;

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
  $('tch-students-tbody').innerHTML = state.teacherStudents
    .map((s) => {
      const poke = getPokemonById(s.partner_pokemon_id);
      const count = Array.isArray(s.collection) ? s.collection.length : 1;
      const stampCount = (state.teacherStamps || []).filter((st) => st.student_id === s.id).length;
      return `
        <tr>
          <td>${s.grade}-${s.class_num} ${s.student_num}번</td>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td>${escapeHtml(poke.name)}</td>
          <td>LV.${s.level || 1} (${s.exp || 0} EXP)</td>
          <td>🐢 ${stampCount} / 30</td>
          <td>${s.pokeballs || 0}개</td>
          <td>${count} / ${POKEMON_DEX.length}</td>
          <td style="display:flex;gap:4px;">
            <button class="btn btn-sm btn-green bonus-exp-btn" data-stu-id="${s.id}" type="button">+20 EXP</button>
            <button class="btn btn-sm btn-yellow bonus-ball-btn" data-stu-id="${s.id}" type="button">+1 볼</button>
          </td>
        </tr>
      `;
    })
    .join('');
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

  window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(refRows), '수학성찰기록');
  window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(stuRows), '학생도감현황');
  window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(battleRows), '스타디움로그');
  window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(stampRows), '꼬북이도장판로그');
  window.XLSX.writeFile(wb, `poke-math-report-${state.activeSession.code}.xlsx`);
  showToast('엑셀 통합 리포트(.xlsx)가 다운로드되었습니다.');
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
        name: $('stu-name').value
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
      ['write', 'stamps', 'dex', 'stadium', 'market'].forEach((p) => {
        $(`stu-panel-${p}`).classList.toggle('hidden', p !== target);
      });
    });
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
    if (cc) cc.textContent = `${e.target.value.length}자`;
  });

  $('reflection-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { updatedStudent } = await store.submitReflection({
        sessionId: state.activeSession.id,
        student: state.student,
        mathUnit: $('ref-unit').value,
        learnedConcept: $('ref-concept').value,
        mistakeReason: state.selectedMistake,
        understanding: $('ref-understanding').value,
        difficulty: $('ref-difficulty').value,
        reflectionText: $('ref-text').value,
        nextGoal: $('ref-goal').value
      });
      state.student = updatedStudent;
      $('reflection-form').reset();
      const cc = $('ref-char-count');
      if (cc) cc.textContent = '0자';
      renderStudentPartner();
      await Promise.all([loadStudentReflections(), loadStudentStamps()]);
      showToast('⚡ 수학 성찰 저장! (+30 EXP, +1 포켓볼, +1 🐢꼬북이 도장)');
    } catch (err) {
      showToast(err.message);
    }
  });

  $('stu-gacha-btn').addEventListener('click', () => {
    handleGacha().catch((err) => showToast(err.message));
  });

  $('stu-dex-grid').addEventListener('click', async (e) => {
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
      ['feed', 'stamps', 'students', 'battles', 'export'].forEach((p) => {
        $(`tch-panel-${p}`).classList.toggle('hidden', p !== target);
      });
    });
  });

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
        title: $('new-sess-title').value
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
        name: saved.student.name
      });
      await enterStudentDashboard(session, student);
    }
  } catch {
    localStorage.removeItem('poke_math_auth');
  }
}

boot();