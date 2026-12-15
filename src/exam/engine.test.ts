import { describe, expect, it } from 'vitest';
import {
  countCorrect,
  formatTime,
  questionCountFor,
  scoreMessage,
  selectExamQuestions,
  subjectQuotas,
} from '@/exam/engine';

describe('paper sizing', () => {
  it('maps practice time to the JAMB question count', () => {
    expect(questionCountFor(30)).toBe(45);
    expect(questionCountFor(60)).toBe(90);
    expect(questionCountFor(90)).toBe(135);
    expect(questionCountFor(120)).toBe(180);
  });

  it('gives English one third and splits the rest exactly', () => {
    for (const minutes of [30, 60, 90, 120]) {
      const quotas = subjectQuotas(minutes, ['english', 'mathematics', 'physics', 'chemistry']);
      expect(quotas.reduce((sum, quota) => sum + quota.count, 0)).toBe(questionCountFor(minutes));
      expect(quotas[0]).toEqual({ subjectId: 'english', count: questionCountFor(minutes) / 3 });
    }
  });

  it('keeps English first and preserves the chosen subject order', () => {
    const quotas = subjectQuotas(60, ['biology', 'english', 'government', 'literature']);
    expect(quotas.map((quota) => quota.subjectId)).toEqual([
      'english',
      'biology',
      'government',
      'literature',
    ]);
  });

  it('handles subject lists without English', () => {
    const quotas = subjectQuotas(30, ['biology', 'chemistry']);
    expect(quotas.reduce((sum, quota) => sum + quota.count, 0)).toBe(45);
  });
});

describe('question selection', () => {
  const pool = ['english', 'mathematics', 'physics', 'chemistry'].flatMap((subjectId) =>
    Array.from({ length: 60 }, (_, index) => ({
      id: `${subjectId}-${index}`,
      subjectId,
      answer: index % 4,
      options: ['a', 'b', 'c', 'd'],
    })),
  );

  it('draws the exact number per subject without duplicates', () => {
    const quotas = subjectQuotas(60, ['english', 'mathematics', 'physics', 'chemistry']);
    const selected = selectExamQuestions(pool, quotas, () => 0.42);
    expect(selected).toHaveLength(90);
    expect(new Set(selected.map((question) => question.id)).size).toBe(90);
    expect(selected.filter((question) => question.subjectId === 'english')).toHaveLength(30);
    expect(selected.filter((question) => question.subjectId === 'mathematics')).toHaveLength(20);
  });

  it('keeps subject blocks in order', () => {
    const quotas = subjectQuotas(30, ['english', 'mathematics', 'physics', 'chemistry']);
    const selected = selectExamQuestions(pool, quotas, () => 0.1);
    const blocks = selected.map((question) => question.subjectId);
    const firstMaths = blocks.indexOf('mathematics');
    const lastEnglish = blocks.lastIndexOf('english');
    expect(lastEnglish).toBeLessThan(firstMaths);
  });

  it('never repeats a question', () => {
    const quotas = subjectQuotas(120, ['english', 'biology', 'government', 'literature']);
    const selected = selectExamQuestions(pool, quotas, () => 0.73);
    expect(new Set(selected.map((question) => question.id)).size).toBe(selected.length);
  });
});

describe('scoring', () => {
  const questions = [
    { id: 'a', subjectId: 'english', answer: 1, options: ['x', 'y'] },
    { id: 'b', subjectId: 'english', answer: 2, options: ['x', 'y', 'z'] },
    { id: 'c', subjectId: 'english', answer: 0, options: ['x', 'y'] },
  ];

  it('counts only exact matches and treats blanks as wrong', () => {
    expect(countCorrect(questions, { a: 1, b: 2, c: 1 })).toBe(2);
    expect(countCorrect(questions, {})).toBe(0);
  });

  it('formats time for short and long papers', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(65)).toBe('01:05');
    expect(formatTime(3600)).toBe('1:00:00');
    expect(formatTime(7172)).toBe('1:59:32');
  });

  it('describes a score without inventing grades', () => {
    expect(scoreMessage(0, 0)).toContain('No questions');
    expect(scoreMessage(9, 10)).toContain('Excellent');
    expect(scoreMessage(2, 10)).toContain('review');
  });
});
