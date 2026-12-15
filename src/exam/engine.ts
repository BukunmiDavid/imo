export type EngineQuestion = {
  id: string;
  subjectId: string;
  answer: number;
  options: string[];
};

export type SubjectQuota = {
  subjectId: string;
  count: number;
};

export const PRACTICE_OPTIONS = [
  { minutes: 30, label: '30 minutes', short: '30 min' },
  { minutes: 60, label: '1 hour', short: '1 hr' },
  { minutes: 90, label: '1 hour 30 minutes', short: '1 hr 30' },
  { minutes: 120, label: '2 hours', short: '2 hrs' },
] as const;

export const FULL_EXAM_QUESTIONS = 180;
export const FULL_EXAM_MINUTES = 120;

/** 30/60/90/120 minutes map to 45/90/135/180 questions. */
export function questionCountFor(minutes: number): number {
  return Math.round((minutes * FULL_EXAM_QUESTIONS) / FULL_EXAM_MINUTES);
}

/**
 * English takes one third of the paper; the three other subjects share the
 * rest. Remainders are handed out one by one so the total is exact.
 */
export function subjectQuotas(minutes: number, subjectIds: string[]): SubjectQuota[] {
  const total = questionCountFor(minutes);
  const unique = subjectIds.filter((id, index) => subjectIds.indexOf(id) === index);
  if (unique.length === 0) return [];

  const englishIndex = unique.indexOf('english');
  const hasEnglish = englishIndex >= 0;
  const otherIds = hasEnglish ? unique.filter((id) => id !== 'english') : unique;

  const englishCount = hasEnglish ? Math.round(total / 3) : 0;
  const rest = total - englishCount;
  const base = otherIds.length > 0 ? Math.floor(rest / otherIds.length) : 0;
  let remainder = otherIds.length > 0 ? rest - base * otherIds.length : 0;

  const quotas: SubjectQuota[] = [];
  if (hasEnglish) quotas.push({ subjectId: 'english', count: englishCount });
  for (const subjectId of otherIds) {
    const bonus = remainder > 0 ? 1 : 0;
    if (remainder > 0) remainder -= 1;
    quotas.push({ subjectId, count: base + bonus });
  }
  return quotas.filter((quota) => quota.count > 0);
}

export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Draws a fresh paper. Questions stay in subject blocks in the order the
 * student chose them, English first. Every draw is randomised.
 */
export function selectExamQuestions(
  pool: EngineQuestion[],
  quotas: SubjectQuota[],
  random: () => number = Math.random,
): EngineQuestion[] {
  const selected: EngineQuestion[] = [];
  for (const quota of quotas) {
    const subjectPool = pool.filter((question) => question.subjectId === quota.subjectId);
    selected.push(...shuffle(subjectPool, random).slice(0, quota.count));
  }
  return selected;
}

export function countCorrect(
  questions: EngineQuestion[],
  answers: Record<string, number | undefined>,
): number {
  return questions.reduce(
    (sum, question) => (answers[question.id] === question.answer ? sum + 1 : sum),
    0,
  );
}

export function accuracy(correct: number, total: number): number {
  return total > 0 ? correct / total : 0;
}

export function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function percent(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

export function optionLetter(index: number): string {
  return OPTION_LETTERS[index] ?? String(index + 1);
}

/** Human label for a score, used on results. */
export function scoreMessage(correct: number, total: number): string {
  const ratio = accuracy(correct, total);
  if (total === 0) return 'No questions were answered.';
  if (ratio >= 0.8) return 'Excellent work. Keep this pace.';
  if (ratio >= 0.6) return 'A solid result. Review the misses and go again.';
  if (ratio >= 0.4) return 'You are building. The review is where the marks come from.';
  return 'Start with the review, then retake this paper.';
}
