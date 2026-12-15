import { createAttempt, getActiveAttempt, getQuestionPool, updateProfile, abandonAttempt, type Attempt, type Profile } from '@/db/repo';
import { selectExamQuestions, subjectQuotas } from '@/exam/engine';

export type StartPracticeResult = {
  attempt: Attempt;
  subjectCounts: Record<string, number>;
};

/**
 * Creates a fresh paper. Any abandoned in-progress paper is closed first so a
 * student never has two timers running at once.
 */
export async function startPractice(
  profile: Profile,
  subjectIds: string[],
  minutes: number,
): Promise<StartPracticeResult> {
  const ordered = Array.from(new Set(['english', ...subjectIds.filter((id) => id !== 'english')]));
  const active = await getActiveAttempt(profile.id);
  if (active) await abandonAttempt(active.id);

  await updateProfile(profile.id, { subjects: ordered, practiceMinutes: minutes });

  const pool = await getQuestionPool(ordered);
  const quotas = subjectQuotas(minutes, ordered);
  const selected = selectExamQuestions(pool, quotas);

  if (selected.length === 0) {
    throw new Error('No questions are available for that subject combination yet.');
  }

  const attempt = await createAttempt({
    profileId: profile.id,
    minutes,
    subjectIds: ordered,
    questionIds: selected.map((question) => question.id),
  });

  return {
    attempt,
    subjectCounts: Object.fromEntries(quotas.map((quota) => [quota.subjectId, quota.count])),
  };
}
