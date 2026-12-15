import { getDatabase } from '@/db/database';
import type { Question } from '@/packs/types';
import { subjectLabel, subjectRows } from '@/packs/packs';

export type Profile = {
  id: string;
  name: string;
  school: string | null;
  state: string;
  phone: string | null;
  subjects: string[];
  practiceMinutes: number;
  dailyGoal: number;
  createdAt: string;
  updatedAt: string;
};

export type ProfileInput = {
  name: string;
  school?: string | null;
  state: string;
  phone?: string | null;
  subjects: string[];
  practiceMinutes: number;
  dailyGoal?: number;
};

export type AttemptStatus = 'active' | 'finished' | 'abandoned';

export type Attempt = {
  id: string;
  profileId: string;
  mode: string;
  minutes: number;
  subjectIds: string[];
  questionIds: string[];
  startedAt: string;
  deadlineAt: string;
  finishedAt: string | null;
  total: number;
  correct: number;
  status: AttemptStatus;
  currentIndex: number;
};

export type AnswerRecord = {
  attemptId: string;
  questionId: string;
  chosenIndex: number | null;
  correct: boolean;
  timeMs: number;
  flagged: boolean;
  answeredAt: string;
};

export type SubjectStat = {
  subjectId: string;
  label: string;
  answered: number;
  correct: number;
  accuracy: number;
};

export type Stats = {
  totalAttempts: number;
  bestCorrect: number | null;
  bestTotal: number | null;
  latestCorrect: number | null;
  latestTotal: number | null;
  latestAccuracy: number | null;
  previousCorrect: number | null;
  answered: number;
  correct: number;
  accuracy: number | null;
  streakDays: number;
  todayAnswered: number;
  dailyGoal: number;
  weekly: { label: string; count: number; isToday: boolean }[];
  perSubject: SubjectStat[];
  weakSubjects: SubjectStat[];
};

export type PackInfo = {
  totalQuestions: number;
  subjects: number;
  installedAt: string | null;
};

type ProfileRow = {
  id: string;
  name: string;
  school: string | null;
  state: string;
  phone: string | null;
  subjects_json: string;
  practice_minutes: number;
  daily_goal: number;
  created_at: string;
  updated_at: string;
  is_active: number;
};

type AttemptRow = {
  id: string;
  profile_id: string;
  mode: string;
  minutes: number;
  subject_ids_json: string;
  question_ids_json: string;
  started_at: string;
  deadline_at: string;
  finished_at: string | null;
  total: number;
  correct: number;
  status: string;
  current_index: number;
};

type QuestionRow = {
  id: string;
  subject_id: string;
  stem: string;
  options_json: string;
  answer_index: number;
  option_count: number;
  content_hash: string;
};

type AnswerRow = {
  attempt_id: string;
  question_id: string;
  chosen_index: number | null;
  correct: number;
  time_ms: number;
  flagged: number;
  answered_at: string;
};

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function parseStringArray(value: string, fallback: string[]): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : fallback;
  } catch {
    return fallback;
  }
}

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    name: row.name,
    school: row.school,
    state: row.state,
    phone: row.phone,
    subjects: parseStringArray(row.subjects_json, ['english', 'mathematics', 'physics', 'chemistry']),
    practiceMinutes: row.practice_minutes,
    dailyGoal: row.daily_goal,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAttempt(row: AttemptRow): Attempt {
  return {
    id: row.id,
    profileId: row.profile_id,
    mode: row.mode,
    minutes: row.minutes,
    subjectIds: parseStringArray(row.subject_ids_json, []),
    questionIds: parseStringArray(row.question_ids_json, []),
    startedAt: row.started_at,
    deadlineAt: row.deadline_at,
    finishedAt: row.finished_at,
    total: row.total,
    correct: row.correct,
    status: (row.status as AttemptStatus) ?? 'active',
    currentIndex: row.current_index,
  };
}

function mapQuestion(row: QuestionRow): Question {
  let options: string[] = [];
  try {
    const parsed = JSON.parse(row.options_json);
    if (Array.isArray(parsed)) options = parsed.map((item) => String(item));
  } catch {
    options = [];
  }
  return {
    id: row.id,
    subjectId: row.subject_id,
    text: row.stem,
    options,
    answer: row.answer_index,
    optionCount: row.option_count,
    hash: row.content_hash,
  };
}

function mapAnswer(row: AnswerRow): AnswerRecord {
  return {
    attemptId: row.attempt_id,
    questionId: row.question_id,
    chosenIndex: row.chosen_index,
    correct: row.correct === 1,
    timeMs: row.time_ms,
    flagged: row.flagged === 1,
    answeredAt: row.answered_at,
  };
}

/* ------------------------------------------------------------------ profile */

export async function getActiveProfile(): Promise<Profile | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ProfileRow>(
    'SELECT * FROM profiles WHERE is_active = 1 ORDER BY updated_at DESC LIMIT 1',
  );
  return row ? mapProfile(row) : null;
}

export async function listProfiles(): Promise<Profile[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ProfileRow>('SELECT * FROM profiles ORDER BY created_at ASC');
  return rows.map(mapProfile);
}

export async function createProfile(input: ProfileInput): Promise<Profile> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = newId('prof');
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE profiles SET is_active = 0');
    await db.runAsync(
      `INSERT INTO profiles
        (id, name, school, state, phone, subjects_json, practice_minutes, daily_goal,
         created_at, updated_at, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      id,
      input.name.trim(),
      input.school?.trim() ? input.school.trim() : null,
      input.state,
      input.phone?.trim() ? input.phone.trim() : null,
      JSON.stringify(input.subjects),
      input.practiceMinutes,
      input.dailyGoal ?? 20,
      now,
      now,
    );
  });
  return {
    id,
    name: input.name.trim(),
    school: input.school?.trim() ? input.school.trim() : null,
    state: input.state,
    phone: input.phone?.trim() ? input.phone.trim() : null,
    subjects: input.subjects,
    practiceMinutes: input.practiceMinutes,
    dailyGoal: input.dailyGoal ?? 20,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateProfile(id: string, input: Partial<ProfileInput>): Promise<Profile | null> {
  const db = await getDatabase();
  const current = await db.getFirstAsync<ProfileRow>('SELECT * FROM profiles WHERE id = ?', id);
  if (!current) return null;

  const merged = {
    name: input.name?.trim() || current.name,
    school: input.school === undefined ? current.school : input.school?.trim() || null,
    state: input.state ?? current.state,
    phone: input.phone === undefined ? current.phone : input.phone?.trim() || null,
    subjects: input.subjects ?? parseStringArray(current.subjects_json, []),
    practiceMinutes: input.practiceMinutes ?? current.practice_minutes,
    dailyGoal: input.dailyGoal ?? current.daily_goal,
  };
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE profiles SET name = ?, school = ?, state = ?, phone = ?, subjects_json = ?,
       practice_minutes = ?, daily_goal = ?, updated_at = ? WHERE id = ?`,
    merged.name,
    merged.school,
    merged.state,
    merged.phone,
    JSON.stringify(merged.subjects),
    merged.practiceMinutes,
    merged.dailyGoal,
    now,
    id,
  );
  return {
    id,
    name: merged.name,
    school: merged.school,
    state: merged.state,
    phone: merged.phone,
    subjects: merged.subjects,
    practiceMinutes: merged.practiceMinutes,
    dailyGoal: merged.dailyGoal,
    createdAt: current.created_at,
    updatedAt: now,
  };
}

export async function setActiveProfile(id: string): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE profiles SET is_active = 0');
    await db.runAsync('UPDATE profiles SET is_active = 1 WHERE id = ?', id);
  });
}

/**
 * Removes a student and everything they answered. Attempts, answers and game
 * plays cascade from the profile row, but we clear them explicitly so the
 * delete also works on installs created before foreign keys were enforced.
 * If the deleted student was active, the most recently created survivor is
 * promoted so the app never lands on an empty profile.
 */
export async function deleteProfile(id: string): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ is_active: number }>(
      'SELECT is_active FROM profiles WHERE id = ?',
      id,
    );
    if (!row) return;

    await db.runAsync(
      'DELETE FROM answers WHERE attempt_id IN (SELECT id FROM attempts WHERE profile_id = ?)',
      id,
    );
    await db.runAsync('DELETE FROM game_plays WHERE profile_id = ?', id);
    await db.runAsync('DELETE FROM attempts WHERE profile_id = ?', id);
    await db.runAsync('DELETE FROM profiles WHERE id = ?', id);

    if (row.is_active === 1) {
      const next = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM profiles ORDER BY created_at DESC LIMIT 1',
      );
      if (next) {
        await db.runAsync('UPDATE profiles SET is_active = 1, updated_at = ? WHERE id = ?', new Date().toISOString(), next.id);
      }
    }
  });
}

/** Clears attempts, answers and game scores for one student, keeping the profile. */
export async function resetProfileProgress(profileId: string): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'DELETE FROM answers WHERE attempt_id IN (SELECT id FROM attempts WHERE profile_id = ?)',
      profileId,
    );
    await db.runAsync('DELETE FROM game_plays WHERE profile_id = ?', profileId);
    await db.runAsync('DELETE FROM attempts WHERE profile_id = ?', profileId);
  });
}

/* ----------------------------------------------------------------- subjects */

export async function listSubjects() {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ subject_id: string; question_count: number; version: number }>(
    'SELECT subject_id, question_count, version FROM packs',
  );
  const byId = new Map(rows.map((row) => [row.subject_id, row]));
  return subjectRows.map((subject) => ({
    ...subject,
    count: byId.get(subject.id)?.question_count ?? 0,
    version: byId.get(subject.id)?.version ?? subject.version,
  }));
}

export async function getPackInfo(): Promise<PackInfo> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ total: number; subjects: number; installed: string | null }>(
    'SELECT COALESCE(SUM(question_count), 0) AS total, COUNT(*) AS subjects, MAX(installed_at) AS installed FROM packs',
  );
  return {
    totalQuestions: row?.total ?? 0,
    subjects: row?.subjects ?? 0,
    installedAt: row?.installed ?? null,
  };
}

/* ---------------------------------------------------------------- questions */

export async function getQuestionPool(subjectIds: string[]): Promise<Question[]> {
  if (subjectIds.length === 0) return [];
  const db = await getDatabase();
  const placeholders = subjectIds.map(() => '?').join(', ');
  const rows = await db.getAllAsync<QuestionRow>(
    `SELECT * FROM questions WHERE subject_id IN (${placeholders})`,
    subjectIds,
  );
  return rows.map(mapQuestion);
}

export async function getQuestionsByIds(ids: string[]): Promise<Question[]> {
  if (ids.length === 0) return [];
  const db = await getDatabase();
  const found = new Map<string, Question>();
  const CHUNK = 400;
  for (let start = 0; start < ids.length; start += CHUNK) {
    const chunk = ids.slice(start, start + CHUNK);
    const placeholders = chunk.map(() => '?').join(', ');
    const rows = await db.getAllAsync<QuestionRow>(
      `SELECT * FROM questions WHERE id IN (${placeholders})`,
      chunk,
    );
    for (const row of rows) found.set(row.id, mapQuestion(row));
  }
  return ids.map((id) => found.get(id)).filter((question): question is Question => Boolean(question));
}

export async function getExplanation(questionId: string): Promise<{ text: string; verified: boolean } | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ text: string; verified: number }>(
    'SELECT text, verified FROM explanations WHERE question_id = ?',
    questionId,
  );
  return row ? { text: row.text, verified: row.verified === 1 } : null;
}

/* ----------------------------------------------------------------- attempts */

export async function createAttempt(input: {
  profileId: string;
  minutes: number;
  subjectIds: string[];
  questionIds: string[];
}): Promise<Attempt> {
  const db = await getDatabase();
  const id = newId('att');
  const startedAt = new Date();
  const deadline = new Date(startedAt.getTime() + input.minutes * 60_000);
  await db.runAsync(
    `INSERT INTO attempts
      (id, profile_id, mode, minutes, subject_ids_json, question_ids_json,
       started_at, deadline_at, total, correct, status, current_index)
     VALUES (?, ?, 'practice', ?, ?, ?, ?, ?, ?, 0, 'active', 0)`,
    id,
    input.profileId,
    input.minutes,
    JSON.stringify(input.subjectIds),
    JSON.stringify(input.questionIds),
    startedAt.toISOString(),
    deadline.toISOString(),
    input.questionIds.length,
  );
  return {
    id,
    profileId: input.profileId,
    mode: 'practice',
    minutes: input.minutes,
    subjectIds: input.subjectIds,
    questionIds: input.questionIds,
    startedAt: startedAt.toISOString(),
    deadlineAt: deadline.toISOString(),
    finishedAt: null,
    total: input.questionIds.length,
    correct: 0,
    status: 'active',
    currentIndex: 0,
  };
}

export async function getAttempt(id: string): Promise<Attempt | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<AttemptRow>('SELECT * FROM attempts WHERE id = ?', id);
  return row ? mapAttempt(row) : null;
}

export async function getActiveAttempt(profileId: string): Promise<Attempt | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<AttemptRow>(
    `SELECT * FROM attempts WHERE profile_id = ? AND status = 'active'
     ORDER BY started_at DESC LIMIT 1`,
    profileId,
  );
  return row ? mapAttempt(row) : null;
}

export async function listAttempts(profileId: string, limit = 25): Promise<Attempt[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<AttemptRow>(
    `SELECT * FROM attempts WHERE profile_id = ? AND status = 'finished'
     ORDER BY finished_at DESC LIMIT ?`,
    profileId,
    limit,
  );
  return rows.map(mapAttempt);
}

export async function updateAttemptProgress(attemptId: string, currentIndex: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE attempts SET current_index = ? WHERE id = ?', currentIndex, attemptId);
}

export async function finishAttempt(attemptId: string, correct: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE attempts SET correct = ?, finished_at = ?, status = 'finished' WHERE id = ?`,
    correct,
    new Date().toISOString(),
    attemptId,
  );
}

export async function abandonAttempt(attemptId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`UPDATE attempts SET status = 'abandoned' WHERE id = ?`, attemptId);
}

/* ------------------------------------------------------------------ answers */

export async function saveAnswer(input: {
  attemptId: string;
  questionId: string;
  chosenIndex: number | null;
  correct: boolean;
  timeMs: number;
  flagged?: boolean;
}): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO answers (attempt_id, question_id, chosen_index, correct, time_ms, flagged, answered_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(attempt_id, question_id) DO UPDATE SET
       chosen_index = excluded.chosen_index,
       correct = excluded.correct,
       time_ms = excluded.time_ms,
       flagged = excluded.flagged,
       answered_at = excluded.answered_at`,
    input.attemptId,
    input.questionId,
    input.chosenIndex,
    input.correct ? 1 : 0,
    input.timeMs,
    input.flagged ? 1 : 0,
    new Date().toISOString(),
  );
}

export async function getAnswers(attemptId: string): Promise<AnswerRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<AnswerRow>('SELECT * FROM answers WHERE attempt_id = ?', attemptId);
  return rows.map(mapAnswer);
}

export async function getAnswerMap(attemptId: string): Promise<Record<string, number>> {
  const answers = await getAnswers(attemptId);
  const map: Record<string, number> = {};
  for (const answer of answers) {
    if (answer.chosenIndex !== null) map[answer.questionId] = answer.chosenIndex;
  }
  return map;
}

/* -------------------------------------------------------------------- stats */

function localDayKey(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function dayKeyOffset(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export async function getStats(profile: Profile): Promise<Stats> {
  const db = await getDatabase();
  const attempts = await db.getAllAsync<AttemptRow>(
    `SELECT * FROM attempts WHERE profile_id = ? AND status = 'finished'
     ORDER BY finished_at DESC`,
    profile.id,
  );

  const best = attempts.reduce<AttemptRow | null>(
    (winner, attempt) => (!winner || attempt.correct > winner.correct ? attempt : winner),
    null,
  );
  const latest = attempts[0] ?? null;
  const previous = attempts[1] ?? null;

  const subjectRowsRaw = await db.getAllAsync<{
    subject_id: string;
    answered: number;
    correct: number;
  }>(
    `SELECT q.subject_id AS subject_id, COUNT(a.question_id) AS answered,
            COALESCE(SUM(a.correct), 0) AS correct
     FROM answers a
     JOIN attempts t ON t.id = a.attempt_id
     JOIN questions q ON q.id = a.question_id
     WHERE t.profile_id = ? AND t.status = 'finished'
     GROUP BY q.subject_id`,
    profile.id,
  );

  const perSubject: SubjectStat[] = subjectRowsRaw.map((row) => ({
    subjectId: row.subject_id,
    label: subjectLabel(row.subject_id),
    answered: row.answered,
    correct: row.correct,
    accuracy: row.answered ? row.correct / row.answered : 0,
  }));
  perSubject.sort((a, b) => a.label.localeCompare(b.label));

  const answered = perSubject.reduce((sum, item) => sum + item.answered, 0);
  const correct = perSubject.reduce((sum, item) => sum + item.correct, 0);

  const answeredRows = await db.getAllAsync<{ answered_at: string }>(
    `SELECT a.answered_at AS answered_at
     FROM answers a JOIN attempts t ON t.id = a.attempt_id
     WHERE t.profile_id = ? AND t.status = 'finished'`,
    profile.id,
  );
  const todayKey = dayKeyOffset(0);
  const todayAnswered = answeredRows.filter((row) => localDayKey(row.answered_at) === todayKey).length;

  const perDay = new Map<string, number>();
  for (const row of answeredRows) {
    const key = localDayKey(row.answered_at);
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }
  const weekdayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const weekly = Array.from({ length: 7 }, (_, index) => {
    const offset = 6 - index;
    const date = new Date();
    date.setDate(date.getDate() - offset);
    const key = dayKeyOffset(offset);
    return {
      label: weekdayLetters[date.getDay()],
      count: perDay.get(key) ?? 0,
      isToday: offset === 0,
    };
  });

  const activeDays = new Set(attempts.map((attempt) => localDayKey(attempt.finished_at ?? attempt.started_at)));
  let streakDays = 0;
  let cursor = activeDays.has(todayKey) ? 0 : 1;
  while (activeDays.has(dayKeyOffset(cursor))) {
    streakDays += 1;
    cursor += 1;
  }

  const weakSubjects = [...perSubject]
    .filter((subject) => subject.answered >= 5)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 3);

  return {
    totalAttempts: attempts.length,
    bestCorrect: best?.correct ?? null,
    bestTotal: best?.total ?? null,
    latestCorrect: latest?.correct ?? null,
    latestTotal: latest?.total ?? null,
    latestAccuracy: latest ? latest.correct / latest.total : null,
    previousCorrect: previous?.correct ?? null,
    answered,
    correct,
    accuracy: answered ? correct / answered : null,
    streakDays,
    todayAnswered,
    dailyGoal: profile.dailyGoal,
    weekly,
    perSubject,
    weakSubjects,
  };
}

/* --------------------------------------------------------------------- game */

export async function getGameCredits(profileId: string): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM attempts t
     WHERE t.profile_id = ? AND t.status = 'finished'
       AND NOT EXISTS (SELECT 1 FROM game_plays g WHERE g.attempt_id = t.id)`,
    profileId,
  );
  return row?.count ?? 0;
}

export async function getUnplayedAttempt(profileId: string): Promise<Attempt | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<AttemptRow>(
    `SELECT * FROM attempts t
     WHERE t.profile_id = ? AND t.status = 'finished'
       AND NOT EXISTS (SELECT 1 FROM game_plays g WHERE g.attempt_id = t.id)
     ORDER BY t.finished_at DESC LIMIT 1`,
    profileId,
  );
  return row ? mapAttempt(row) : null;
}

export async function recordGamePlay(input: {
  profileId: string;
  attemptId: string;
  score: number;
  lines: number;
  level: number;
}): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT OR IGNORE INTO game_plays (id, profile_id, attempt_id, score, lines, level, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    newId('game'),
    input.profileId,
    input.attemptId,
    input.score,
    input.lines,
    input.level,
    new Date().toISOString(),
  );
}

export async function getBestGameScore(profileId: string): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ best: number | null }>(
    'SELECT MAX(score) AS best FROM game_plays WHERE profile_id = ?',
    profileId,
  );
  return row?.best ?? 0;
}
