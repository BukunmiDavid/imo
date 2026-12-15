/// <reference types="node" />
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { questionCountFor, selectExamQuestions, subjectQuotas } from '@/exam/engine';
import type { Pack, PackManifest } from '@/packs/types';

const packDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'packs');

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(path.join(packDir, file), 'utf8')) as T;
}

const manifest = readJson<PackManifest>('index.json');
const packs = manifest.subjects.map((subject) => readJson<Pack>(`${subject.subject}.json`));
const english = packs.find((pack) => pack.subject === 'english');

describe('offline pack integrity', () => {
  it('installs every question the manifest promises', () => {
    const total = packs.reduce((sum, pack) => sum + pack.questions.length, 0);
    expect(packs).toHaveLength(manifest.subjects.length);
    expect(total).toBe(manifest.total);

    for (const pack of packs) {
      expect(pack.questions).toHaveLength(pack.count);
      expect(pack.count).toBeGreaterThanOrEqual(130);
    }
  });

  it('keeps every answer key inside its option list', () => {
    for (const pack of packs) {
      for (const question of pack.questions) {
        expect(question.options.length).toBeGreaterThanOrEqual(2);
        expect(question.options.length).toBeLessThanOrEqual(5);
        expect(question.answer).toBeGreaterThanOrEqual(0);
        expect(question.answer).toBeLessThan(question.options.length);
        expect(question.text.trim().length).toBeGreaterThan(0);
        expect(question.hash).toMatch(/^[0-9a-f]{16,64}$/);
      }
    }
  });

  it('never repeats a question id inside the library', () => {
    const seen = new Set<string>();
    for (const pack of packs) {
      for (const question of pack.questions) {
        expect(seen.has(question.id)).toBe(false);
        seen.add(question.id);
      }
    }
    expect(seen.size).toBe(manifest.total);
  });
});

describe('papers drawn from the real library', () => {
  const others = packs.filter((pack) => pack.subject !== 'english');

  it.each([
    [30, 45],
    [60, 90],
    [90, 135],
    [120, 180],
  ])('builds a full %i-minute paper (%i questions)', (minutes, expected) => {
    for (const subject of others) {
      const combination = ['english', subject.subject, ...others.filter((item) => item.subject !== subject.subject).slice(0, 2).map((item) => item.subject)];
      const quotas = subjectQuotas(minutes, combination);
      const pool = packs
        .filter((pack) => combination.includes(pack.subject))
        .flatMap((pack) =>
          pack.questions.map((question) => ({
            id: question.id,
            subjectId: pack.subject,
            answer: question.answer,
            options: question.options,
          })),
        );

      const selected = selectExamQuestions(pool, quotas, Math.random);
      expect(selected).toHaveLength(expected);
      expect(new Set(selected.map((question) => question.id)).size).toBe(expected);
      expect(selected[0]?.subjectId).toBe('english');
    }
  });

  it('always has enough English questions for the longest paper', () => {
    expect(english?.questions.length ?? 0).toBeGreaterThanOrEqual(
      Math.round(questionCountFor(120) / 3),
    );
  });
});
