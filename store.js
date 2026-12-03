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

export async function createSession({ teacherId, code, title, gradeLevel, unitName }) {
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
        is_active: true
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

// Students
export async function enterStudent({ sessionId, grade, classNum, studentNum, name }) {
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
  if (existing) return existing;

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
        partner_pokemon_id: 25,
        collection: [25]
      }
    ])
    .select()
    .single();
  if (insErr) throw new Error(insErr.message);
  return created;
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
export async function submitReflection({
  sessionId,
  student,
  mathUnit,
  learnedConcept,
  mistakeReason,
  understanding,
  difficulty,
  reflectionText,
  nextGoal
}) {
  const sb = getClient();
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
        reflection_text: reflectionText,
        next_goal: nextGoal || '',
        exp_earned: expEarned
      }
    ])
    .select()
    .single();
  if (error) throw new Error(error.message);

  const newExp = (student.exp || 0) + expEarned;
  const newLevel = Math.floor(newExp / 50) + 1;
  const newPokeballs = (student.pokeballs || 0) + 1;
  const newCoins = (student.coins ?? 50) + 30;
  const updatedStudent = await updateStudent(student.id, {
    exp: newExp,
    level: newLevel,
    pokeballs: newPokeballs,
    coins: newCoins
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

  return { reflection, updatedStudent };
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