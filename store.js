import { createPokemonInstance, ensurePokemonStats, getPokemonById } from './pokemon.js';

const SUPABASE_URL = 'https://uutqlurnevtreosvoroq.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV1dHFsdXJuZXZ0cmVvc3Zvcm9xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ1MzYzNzEsImV4cCI6MjExMDExMjM3MX0.ula4JInH0VvAFZWQah2vvfmw0jNhHckxlLAQhp7Xgm0';

let sbClient = null;

function getClient() {
  if (!sbClient) {
    if (!window.supabase || !window.supabase.createClient) {
      throw new Error('Supabase SDK가 로드되지 않았습니다.');
    }
    sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return sbClient;
}

export async function hashPassword(password) {
  const data = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Teacher Auth
export async function signUpTeacher({ name, email, password }) {
  const sb = getClient();
  const password_hash = await hashPassword(password);
  const { data, error } = await sb
    .from('poke_math_teachers')
    .insert([{ name: name.trim(), email: email.trim().toLowerCase(), password_hash }])
    .select()
    .single();
  if (error) {
    if (error.code === '23505') throw new Error('이미 등록된 이메일입니다.');
    throw new Error(error.message);
  }
  return data;
}

export async function loginTeacher({ email, password }) {
  const sb = getClient();
  const password_hash = await hashPassword(password);
  const { data, error } = await sb
    .from('poke_math_teachers')
    .select('*')
    .eq('email', email.trim().toLowerCase())
    .eq('password_hash', password_hash)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('이메일 또는 비밀번호가 올바르지 않습니다.');
  return data;
}

// Sessions
export async function listTeacherSessions(teacherId) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_sessions')
    .select('*')
    .eq('teacher_id', teacherId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createSession({ teacherId, code, title, gradeLevel, unitName, rosterOnly = false, weeklyGoal = 3 }) {
  const sb = getClient();
  const cleanCode = code.trim().toUpperCase();
  const { data, error } = await sb
    .from('poke_math_sessions')
    .insert([
      {
        teacher_id: teacherId,
        code: cleanCode,
        title: title.trim(),
        grade_level: gradeLevel,
        unit_name: unitName.trim(),
        is_active: true,
        roster_only: Boolean(rosterOnly),
        weekly_goal: Number(weeklyGoal) || 3
      }
    ])
    .select()
    .single();
  if (error) {
    if (error.code === '23505') throw new Error('이미 사용 중인 세션 코드입니다.');
    throw new Error(error.message);
  }
  return data;
}

export async function updateSessionSettings(sessionId, patch) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_sessions')
    .update(patch)
    .eq('id', sessionId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function getSessionByCode(code) {
  const sb = getClient();
  const cleanCode = code.trim().toUpperCase();
  const { data, error } = await sb
    .from('poke_math_sessions')
    .select('*')
    .eq('code', cleanCode)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('유효하지 않거나 종료된 세션 코드입니다.');
  return data;
}

export async function deleteSession(sessionId) {
  const sb = getClient();
  const { error } = await sb
    .from('poke_math_sessions')
    .delete()
    .eq('id', sessionId);
  if (error) throw new Error(error.message);
}

export async function toggleSessionActive(sessionId, isActive) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_sessions')
    .update({ is_active: Boolean(isActive) })
    .eq('id', sessionId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteReflection(reflectionId) {
  const sb = getClient();
  const { error } = await sb
    .from('poke_math_reflections')
    .delete()
    .eq('id', reflectionId);
  if (error) throw new Error(error.message);
}

// Students & Roster
export async function enterStudent({ sessionId, grade, classNum, studentNum, name, session = null }) {
  const sb = getClient();
  const cleanName = name.trim();
  const { data: existing, error: findErr } = await sb
    .from('poke_math_students')
    .select('*')
    .eq('session_id', sessionId)
    .eq('grade', Number(grade))
    .eq('class_num', Number(classNum))
    .eq('student_num', Number(studentNum))
    .eq('name', cleanName)
    .maybeSingle();
  if (findErr) throw new Error(findErr.message);

  if (existing) {
    const { stats, changed } = ensurePokemonStats(existing);
    if (changed) {
      return await updateStudent(existing.id, { pokemon_stats: stats });
    }
    return existing;
  }

  if (session?.roster_only) {
    throw new Error('명렬표에 등록되지 않은 학생입니다. 선생님께 학번과 이름을 확인해 주세요.');
  }

  const starterStats = { '25': createPokemonInstance(25, 1) };
  const { data: created, error: insErr } = await sb
    .from('poke_math_students')
    .insert([
      {
        session_id: sessionId,
        grade: Number(grade),
        class_num: Number(classNum),
        student_num: Number(studentNum),
        name: cleanName,
        exp: 0,
        level: 1,
        pokeballs: 1,
        candies: 3,
        partner_pokemon_id: 25,
        collection: [25],
        pokemon_stats: starterStats,
        titles: [],
        is_roster_verified: true
      }
    ])
    .select()
    .single();
  if (insErr) throw new Error(insErr.message);
  return created;
}

export async function registerRosterStudents(sessionId, rows) {
  const sb = getClient();
  const existing = await listSessionStudents(sessionId);
  const existingKeys = new Set(
    existing.map((s) => `${s.grade}-${s.class_num}-${s.student_num}-${String(s.name).trim()}`)
  );

  const toInsert = [];
  let skippedCount = 0;

  for (const r of rows) {
    const grade = Number(r.grade);
    const classNum = Number(r.classNum);
    const studentNum = Number(r.studentNum);
    const name = String(r.name || '').trim();
    if (!grade || !classNum || !studentNum || !name) {
      skippedCount += 1;
      continue;
    }
    const key = `${grade}-${classNum}-${studentNum}-${name}`;
    if (existingKeys.has(key)) {
      skippedCount += 1;
      continue;
    }
    existingKeys.add(key);
    toInsert.push({
      session_id: sessionId,
      grade,
      class_num: classNum,
      student_num: studentNum,
      name,
      exp: 0,
      level: 1,
      pokeballs: 1,
      candies: 3,
      partner_pokemon_id: 25,
      collection: [25],
      pokemon_stats: { '25': createPokemonInstance(25, 1) },
      titles: [],
      is_roster_verified: true
    });
  }

  let inserted = [];
  if (toInsert.length > 0) {
    const { data, error } = await sb.from('poke_math_students').insert(toInsert).select();
    if (error) throw new Error(error.message);
    inserted = data || [];
  }

  return { addedCount: inserted.length, skippedCount, students: inserted };
}

export async function deleteStudent(studentId) {
  const sb = getClient();
  const { error } = await sb.from('poke_math_students').delete().eq('id', studentId);
  if (error) throw new Error(error.message);
}

export async function updateStudent(studentId, patch) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_students')
    .update(patch)
    .eq('id', studentId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listSessionStudents(sessionId) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_students')
    .select('*')
    .eq('session_id', sessionId)
    .order('grade', { ascending: true })
    .order('class_num', { ascending: true })
    .order('student_num', { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

// Reflections
export function getKstDateKey(dateInput = new Date()) {
  const d = new Date(dateInput);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(d);
}

export async function submitReflection({
  sessionId,
  student,
  mathUnit,
  learnedConcept,
  mistakeReason,
  understanding,
  difficulty,
  participationStars = 5,
  reflectionText,
  nextGoal,
  dailyPokemon = null,
  weeklyGoal = 3
}) {
  const sb = getClient();
  const cleanText = reflectionText.trim();
  if (cleanText.length < 70) {
    throw new Error(`성찰일지는 최소 70자 이상 작성해야 합니다. (현재 ${cleanText.length}자)`);
  }

  // Prevent multiple submissions on the same day (anti-abuse)
  const existingRefs = await listStudentReflections(student.id);
  const todayKey = getKstDateKey();
  const alreadyToday = existingRefs.some((r) => getKstDateKey(r.created_at) === todayKey);
  if (alreadyToday) {
    throw new Error('오늘은 이미 성찰일지를 작성했습니다! 내일 다시 작성해 주세요.');
  }

  const candiesFromLength = cleanText.length >= 200 ? 5 : cleanText.length >= 120 ? 3 : 2;
  const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weeklyCountAfter = existingRefs.filter((r) => new Date(r.created_at).getTime() >= oneWeekAgo).length + 1;
  const weeklyBonus = weeklyCountAfter === Number(weeklyGoal) ? 3 : 0;
  const totalCandiesEarned = candiesFromLength + weeklyBonus;

  const expEarned = 30;
  const { data: reflection, error } = await sb
    .from('poke_math_reflections')
    .insert([
      {
        session_id: sessionId,
        student_id: student.id,
        math_unit: mathUnit,
        learned_concept: learnedConcept,
        mistake_reason: mistakeReason,
        understanding: Number(understanding),
        difficulty: Number(difficulty),
        participation_stars: Number(participationStars),
        candies_earned: totalCandiesEarned,
        reflection_text: cleanText,
        next_goal: nextGoal || '',
        exp_earned: expEarned
      }
    ])
    .select()
    .single();
  if (error) throw new Error(error.message);

  const owned = new Set((student.collection || [25]).map(Number));
  const { stats } = ensurePokemonStats(student);
  if (dailyPokemon) {
    owned.add(Number(dailyPokemon.id));
    if (!stats[String(dailyPokemon.id)]) {
      stats[String(dailyPokemon.id)] = createPokemonInstance(dailyPokemon.id, 1);
    }
  }

  const newExp = (student.exp || 0) + expEarned;
  const newLevel = Math.floor(newExp / 50) + 1;
  const newPokeballs = (student.pokeballs || 0) + 1;
  const newCoins = (student.coins ?? 50) + 30;
  const newCandies = (student.candies ?? 3) + totalCandiesEarned;

  const updatedStudent = await updateStudent(student.id, {
    exp: newExp,
    level: newLevel,
    pokeballs: newPokeballs,
    coins: newCoins,
    candies: newCandies,
    collection: Array.from(owned),
    pokemon_stats: stats
  });

  // Automatically award +1 Squirtle praise stamp for submitting a math reflection
  try {
    await addNextSquirtleStamp({
      sessionId,
      studentId: student.id,
      reason: `수학 성찰: ${mathUnit}`,
      stampStyle: 'squirtle_classic'
    });
  } catch {
    // Ignore if board is already full (30/30)
  }

  const stuLabel = `${student.grade}-${student.class_num} ${student.student_num}번 ${student.name}`;
  await addActivityLog({
    sessionId,
    studentId: student.id,
    studentName: stuLabel,
    actionType: 'reflection',
    description: `성찰일지 작성 (${cleanText.length}자, 참여도 ★${participationStars}) · 사탕 +${totalCandiesEarned}${dailyPokemon ? ` · 포켓몬 [${dailyPokemon.name}] 획득` : ''}`
  });

  return { reflection, updatedStudent, candiesEarned: totalCandiesEarned, weeklyBonus };
}

// Squirtle Praise Stamp Board
export async function listStudentStamps(studentId) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_praise_stamps')
    .select('*')
    .eq('student_id', studentId)
    .order('slot_number', { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function listSessionStamps(sessionId) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_praise_stamps')
    .select('*')
    .eq('session_id', sessionId)
    .order('slot_number', { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function addNextSquirtleStamp({
  sessionId,
  studentId,
  reason = '수학 성찰 완료',
  stampStyle = 'squirtle_classic'
}) {
  const sb = getClient();
  const existing = await listStudentStamps(studentId);
  const used = new Set(existing.map((s) => Number(s.slot_number)));
  let nextSlot = null;
  for (let i = 1; i <= 30; i++) {
    if (!used.has(i)) {
      nextSlot = i;
      break;
    }
  }
  if (!nextSlot) return null;

  const { data, error } = await sb
    .from('poke_math_praise_stamps')
    .insert([
      {
        session_id: sessionId,
        student_id: studentId,
        slot_number: nextSlot,
        stamp_style: stampStyle,
        reason
      }
    ])
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function toggleSquirtleStamp({
  sessionId,
  studentId,
  slotNumber,
  reason = '선생님 칭찬 도장',
  stampStyle = 'squirtle_cool'
}) {
  const sb = getClient();
  const { data: existing, error: findErr } = await sb
    .from('poke_math_praise_stamps')
    .select('*')
    .eq('student_id', studentId)
    .eq('slot_number', Number(slotNumber))
    .maybeSingle();
  if (findErr) throw new Error(findErr.message);

  if (existing) {
    const { error: delErr } = await sb
      .from('poke_math_praise_stamps')
      .delete()
      .eq('id', existing.id);
    if (delErr) throw new Error(delErr.message);
    return { action: 'removed', slotNumber };
  }

  const { data, error: insErr } = await sb
    .from('poke_math_praise_stamps')
    .insert([
      {
        session_id: sessionId,
        student_id: studentId,
        slot_number: Number(slotNumber),
        stamp_style: stampStyle,
        reason
      }
    ])
    .select()
    .single();
  if (insErr) throw new Error(insErr.message);
  return { action: 'added', stamp: data };
}

export async function listStudentReflections(studentId) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_reflections')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function listSessionReflections(sessionId) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_reflections')
    .select('*, poke_math_students(grade, class_num, student_num, name, level, partner_pokemon_id)')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function updateReflectionFeedback(reflectionId, { teacherFeedback, stamp }) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_reflections')
    .update({
      teacher_feedback: teacherFeedback,
      stamp
    })
    .eq('id', reflectionId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

// Stadium Battles
export async function recordBattle({
  sessionId,
  student,
  pokemonId,
  pokemonName,
  bossName,
  mathQuestion,
  isVictory
}) {
  const sb = getClient();
  const expGained = isVictory ? 25 : 5;
  const { data: battle, error } = await sb
    .from('poke_math_battles')
    .insert([
      {
        session_id: sessionId,
        student_id: student.id,
        student_name: `${student.grade}-${student.class_num} ${student.name}`,
        pokemon_id: pokemonId,
        pokemon_name: pokemonName,
        boss_name: bossName,
        math_question: mathQuestion,
        is_victory: isVictory,
        exp_gained: expGained
      }
    ])
    .select()
    .single();
  if (error) throw new Error(error.message);

  const newExp = (student.exp || 0) + expGained;
  const newLevel = Math.floor(newExp / 50) + 1;
  const newCoins = (student.coins ?? 50) + (isVictory ? 20 : 5);
  const updatedStudent = await updateStudent(student.id, {
    exp: newExp,
    level: newLevel,
    coins: newCoins
  });

  return { battle, updatedStudent };
}

export async function listSessionBattles(sessionId) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_battles')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

// Teacher Custom Stadium Quizzes
export async function listSessionQuizzes(sessionId) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_quizzes')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createSessionQuiz({
  sessionId,
  bossId,
  bossName,
  question,
  choices,
  answer,
  hint
}) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_quizzes')
    .insert([
      {
        session_id: sessionId,
        boss_id: Number(bossId),
        boss_name: bossName,
        question: question.trim(),
        choice_1: choices[0].trim(),
        choice_2: choices[1].trim(),
        choice_3: choices[2].trim(),
        choice_4: choices[3].trim(),
        answer: answer.trim(),
        hint: (hint || '').trim()
      }
    ])
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteSessionQuiz(quizId) {
  const sb = getClient();
  const { error } = await sb
    .from('poke_math_quizzes')
    .delete()
    .eq('id', quizId);
  if (error) throw new Error(error.message);
}

export async function giveAllStudentsStamp({
  sessionId,
  students,
  reason = '선생님 전체 칭찬 도장!',
  stampStyle = 'squirtle_cool'
}) {
  let count = 0;
  for (const s of students) {
    const res = await addNextSquirtleStamp({
      sessionId,
      studentId: s.id,
      reason,
      stampStyle
    });
    if (res) count += 1;
  }
  return count;
}


// Activity Logs
export async function addActivityLog({ sessionId, studentId = null, studentName = '', actionType, description }) {
  const sb = getClient();
  const { error } = await sb
    .from('poke_math_activity_logs')
    .insert([
      {
        session_id: sessionId,
        student_id: studentId,
        student_name: studentName,
        action_type: actionType,
        description
      }
    ]);
  if (error) console.warn('Activity log error:', error.message);
}

export async function listStudentActivityLogs(studentId) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_activity_logs')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function listSessionActivityLogs(sessionId) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_activity_logs')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return data || [];
}

// Candy Level-Up
export async function levelUpPokemonWithCandy(student, pokemonId) {
  const candies = student.candies ?? 0;
  if (candies < 1) throw new Error('사탕이 부족합니다! 성찰일지를 작성해 사탕을 모아보세요.');

  const { stats } = ensurePokemonStats(student);
  const key = String(pokemonId);
  const current = { ...(stats[key] || createPokemonInstance(pokemonId, 1)) };

  const statChoices = [
    { key: 'hp', label: '체력(HP)' },
    { key: 'atk', label: '공격력(ATK)' },
    { key: 'def', label: '방어력(DEF)' }
  ];
  const pickedStat = statChoices[Math.floor(Math.random() * statChoices.length)];
  const gain = Math.random() < 0.5 ? 1 : 2;
  current.level = (current.level || 1) + 1;
  current[pickedStat.key] = (current[pickedStat.key] || 20) + gain;
  stats[key] = current;

  const updatedStudent = await updateStudent(student.id, {
    candies: candies - 1,
    pokemon_stats: stats
  });

  const poke = getPokemonById(pokemonId);
  await addActivityLog({
    sessionId: student.session_id,
    studentId: student.id,
    studentName: `${student.grade}-${student.class_num} ${student.student_num}번 ${student.name}`,
    actionType: 'level_up',
    description: `${poke.name} Lv.${current.level} 달성! (${pickedStat.label} +${gain})`
  });

  return { updatedStudent, newLevel: current.level, statLabel: pickedStat.label, gain };
}

// Pokemon Gym
export async function getSessionGym(sessionId) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_gym')
    .select('*, poke_math_students(id, grade, class_num, student_num, name, pokemon_stats, titles)')
    .eq('session_id', sessionId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function setSessionGymLeader({ sessionId, studentId, pokemonId, defenseCount = 0, resetOccupiedAt = true }) {
  const sb = getClient();
  const existing = await getSessionGym(sessionId);
  const nowIso = new Date().toISOString();

  if (existing) {
    const patch = {
      leader_student_id: studentId,
      pokemon_id: Number(pokemonId),
      defense_count: Number(defenseCount)
    };
    if (resetOccupiedAt) {
      patch.occupied_at = nowIso;
      patch.last_reward_at = nowIso;
    }
    const { data, error } = await sb
      .from('poke_math_gym')
      .update(patch)
      .eq('id', existing.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  const { data, error } = await sb
    .from('poke_math_gym')
    .insert([
      {
        session_id: sessionId,
        leader_student_id: studentId,
        pokemon_id: Number(pokemonId),
        defense_count: Number(defenseCount),
        occupied_at: nowIso,
        last_reward_at: nowIso
      }
    ])
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function clearSessionGym(sessionId) {
  const sb = getClient();
  const { error } = await sb.from('poke_math_gym').delete().eq('session_id', sessionId);
  if (error) throw new Error(error.message);
}

export async function claimGymDefenseReward(gym, student) {
  const sb = getClient();
  const now = Date.now();
  const occupiedMs = now - new Date(gym.occupied_at).getTime();
  const lastRewardMs = now - new Date(gym.last_reward_at).getTime();
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  const ONE_WEEK_MS = 7 * ONE_DAY_MS;

  if (lastRewardMs < ONE_DAY_MS) {
    const remainH = Math.ceil((ONE_DAY_MS - lastRewardMs) / (60 * 60 * 1000));
    throw new Error(`방어 보상은 하루에 1회 수령할 수 있습니다. (약 ${remainH}시간 후 가능)`);
  }

  const isMasterWeek = occupiedMs >= ONE_WEEK_MS;
  const rewardCandies = isMasterWeek ? 3 : 1;
  const titles = new Set(Array.isArray(student.titles) ? student.titles : []);
  if (isMasterWeek) titles.add('포켓몬 마스터');

  const updatedStudent = await updateStudent(student.id, {
    candies: (student.candies ?? 0) + rewardCandies,
    titles: Array.from(titles)
  });

  await sb.from('poke_math_gym').update({ last_reward_at: new Date().toISOString() }).eq('id', gym.id);
  await addActivityLog({
    sessionId: student.session_id,
    studentId: student.id,
    studentName: `${student.grade}-${student.class_num} ${student.student_num}번 ${student.name}`,
    actionType: 'gym_reward',
    description: `체육관 방어 보상 수령 (+${rewardCandies} 사탕${isMasterWeek ? ', 칭호 [포켓몬 마스터] 획득!' : ''})`
  });

  return { updatedStudent, rewardCandies, isMasterWeek };
}

// Friendly Challenges (3v3)
export async function listSessionChallenges(sessionId) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_friendly_challenges')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createFriendlyChallenge({
  sessionId,
  challengerId,
  defenderId,
  challengerTeam,
  defenderTeam = [],
  status = 'pending',
  winnerId = null,
  battleLog = []
}) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_friendly_challenges')
    .insert([
      {
        session_id: sessionId,
        challenger_id: challengerId,
        defender_id: defenderId,
        challenger_team: challengerTeam,
        defender_team: defenderTeam,
        status,
        winner_id: winnerId,
        battle_log: battleLog
      }
    ])
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateFriendlyChallenge(challengeId, patch) {
  const sb = getClient();
  const { data, error } = await sb
    .from('poke_math_friendly_challenges')
    .update(patch)
    .eq('id', challengeId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

// Teacher Reward (Lv.50 Legendary) & Confiscation
export async function rewardLegendaryPokemon(student, pokemonId = 150, bonusCandies = 2) {
  const owned = new Set((student.collection || [25]).map(Number));
  const { stats } = ensurePokemonStats(student);
  owned.add(Number(pokemonId));
  stats[String(pokemonId)] = createPokemonInstance(pokemonId, 50);

  const updated = await updateStudent(student.id, {
    collection: Array.from(owned),
    pokemon_stats: stats,
    candies: (student.candies ?? 0) + Number(bonusCandies)
  });

  const poke = getPokemonById(pokemonId);
  await addActivityLog({
    sessionId: student.session_id,
    studentId: student.id,
    studentName: `${student.grade}-${student.class_num} ${student.student_num}번 ${student.name}`,
    actionType: 'teacher_reward',
    description: `선생님 특별 보상: Lv.50 전설 포켓몬 [${poke.name}] + 사탕 ${bonusCandies}개 지급!`
  });
  return updated;
}

export async function confiscateRandomReward(student) {
  const owned = new Set((student.collection || [25]).map(Number));
  const { stats } = ensurePokemonStats(student);
  const candidates = Array.from(owned).filter((id) => id !== 25 && id !== Number(student.partner_pokemon_id));
  let removedPoke = null;

  if (candidates.length > 0) {
    const pickedId = candidates[Math.floor(Math.random() * candidates.length)];
    owned.delete(pickedId);
    delete stats[String(pickedId)];
    removedPoke = getPokemonById(pickedId);
  }

  const currentCandies = student.candies ?? 0;
  const confiscatedCandies = Math.min(currentCandies, 2);
  const updated = await updateStudent(student.id, {
    collection: Array.from(owned),
    pokemon_stats: stats,
    candies: Math.max(0, currentCandies - confiscatedCandies)
  });

  await addActivityLog({
    sessionId: student.session_id,
    studentId: student.id,
    studentName: `${student.grade}-${student.class_num} ${student.student_num}번 ${student.name}`,
    actionType: 'teacher_confiscate',
    description: `선생님 압수 조치: ${removedPoke ? `포켓몬 [${removedPoke.name}]` : '포켓몬 없음'} / 사탕 ${confiscatedCandies}개 회수`
  });

  return { updated, removedPoke, confiscatedCandies };
}