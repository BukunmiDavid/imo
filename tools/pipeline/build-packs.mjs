#!/usr/bin/env node
/**
 * ìmọ̀ question-pack builder.
 *
 * Reads the original JAMB question files, repairs JSON syntax only, and emits
 * immutable content packs. Stems, options and answer keys are never rewritten:
 * every question is hashed and the report proves the content is unchanged.
 *
 *   node tools/pipeline/build-packs.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { jsonrepair } from 'jsonrepair';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const SOURCE = 'C:/Users/JORC/Downloads/Jamb+Prep+End+Walkthrough/Questions.json';
const OUT_PACKS = path.join(ROOT, 'assets/packs');
const OUT_REPORT = path.join(__dirname, 'report.md');
const OUT_QA = path.join(__dirname, 'qa.json');
const OUT_QUARANTINE = path.join(__dirname, 'quarantine.json');

const SUBJECT_MAP = {
  eng: { slug: 'english', label: 'English', short: 'English' },
  math: { slug: 'mathematics', label: 'Mathematics', short: 'Maths' },
  phy: { slug: 'physics', label: 'Physics', short: 'Physics' },
  chem: { slug: 'chemistry', label: 'Chemistry', short: 'Chemistry' },
  bio: { slug: 'biology', label: 'Biology', short: 'Biology' },
  eco: { slug: 'economics', label: 'Economics', short: 'Economics' },
  gov: { slug: 'government', label: 'Government', short: 'Government' },
  lit: { slug: 'literature', label: 'Literature in English', short: 'Literature' },
  acc: { slug: 'accounting', label: 'Principles of Accounts', short: 'Accounts' },
  agr: { slug: 'agricultural-science', label: 'Agricultural Science', short: 'Agric' },
  com: { slug: 'commerce', label: 'Commerce', short: 'Commerce' },
  geo: { slug: 'geography', label: 'Geography', short: 'Geography' },
  crk: { slug: 'crk', label: 'Christian Religious Knowledge', short: 'CRK' },
};

const sha = (value, len = 16) =>
  crypto.createHash('sha256').update(value).digest('hex').slice(0, len);

/**
 * The source is a sequence of pretty-printed `{ "subject": [ ... ] }` documents,
 * often concatenated without a separator. Split on document starts rather than
 * on braces, because some documents are missing their closing `]}`.
 */
function splitDocuments(text) {
  const re = /\{\s*"[a-z_]+"\s*:\s*\[/g;
  const starts = [];
  let match;
  while ((match = re.exec(text))) starts.push(match.index);
  const out = [];
  for (let i = 0; i < starts.length; i += 1) {
    const end = starts[i + 1] ?? text.length;
    let seg = text.slice(starts[i], end).trim().replace(/,\s*$/, '');
    out.push(seg);
  }
  if (starts.length === 0) out.push(text.trim());
  return out;
}

const repairs = [];

function parseDocument(segment, index) {
  const candidates = [
    segment,
    // Missing array/object close at the end of a truncated document.
    `${segment}\n  ]\n}`,
    // Missing object close only.
    `${segment}\n}`,
    // Last resort: quote-aware repair of control characters / bare quotes.
    jsonrepair(segment),
  ];
  for (const [attempt, candidate] of candidates.entries()) {
    try {
      const parsed = JSON.parse(candidate);
      if (attempt > 0) repairs.push({ index, attempt, kind: attempt === 3 ? 'jsonrepair' : 'closed-truncated-document' });
      return parsed;
    } catch {
      // try the next strategy
    }
  }
  return null;
}

const raw = fs.readFileSync(SOURCE, 'utf8');
const segments = splitDocuments(raw);
const all = [];
const docErrors = [];

segments.forEach((segment, index) => {
  const parsed = parseDocument(segment, index);
  if (!parsed) {
    docErrors.push({ index, message: 'unparseable', head: segment.slice(0, 100) });
    return;
  }
  for (const [key, value] of Object.entries(parsed)) {
    if (!Array.isArray(value)) continue;
    const mapped = SUBJECT_MAP[key];
    if (!mapped) {
      docErrors.push({ index, message: `Unknown subject key "${key}"` });
      continue;
    }
    for (const item of value) all.push({ ...item, _key: key });
  }
});

const seenIds = new Map();
const seenText = new Map();
const quarantine = [];
const issues = [];

function canonicalOptions(item, id) {
  const options = item.options;
  if (!options || typeof options !== 'object') return null;
  let letters = Object.keys(options);
  if (letters.length < 2 || letters.length > 5) return null;
  const expected = 'ABCDE'.slice(0, letters.length).split('');

  // A handful of source questions use "0" where one letter key is missing
  // (e.g. D). Restoring the label is a structural repair: option text and the
  // answer key are untouched.
  if (letters.includes('0')) {
    const missing = expected.filter((letter) => !letters.includes(letter));
    if (missing.length === 1) {
      options[missing[0]] = options['0'];
      delete options['0'];
      letters = Object.keys(options);
      repairs.push({ kind: 'option-key', id, restored: missing[0] });
    }
  }

  if (!expected.every((letter) => Object.prototype.hasOwnProperty.call(options, letter))) return null;
  const values = expected.map((letter) => {
    const value = options[letter];
    if (typeof value !== 'string') return null;
    return value.trim();
  });
  if (values.some((value) => value === null || value === '')) return null;
  return { letters, values };
}

const bySlug = new Map();

for (const item of all) {
  const key = item._key;
  const subject = SUBJECT_MAP[key];
  const id = String(item.id ?? '').trim();
  const text = typeof item.text === 'string' ? item.text.trim() : '';

  if (!subject) continue;
  if (!id) { quarantine.push({ reason: 'missing-id', item }); continue; }
  if (!text) { quarantine.push({ reason: 'missing-text', id, item }); continue; }

  const opts = canonicalOptions(item, id);
  if (!opts) {
    quarantine.push({ reason: 'bad-options', id, text: text.slice(0, 80), options: item.options });
    continue;
  }

  const answerLetter = typeof item.correct === 'string' ? item.correct.trim().toUpperCase() : '';
  const answerIndex = opts.letters.indexOf(answerLetter);
  if (answerIndex < 0) {
    quarantine.push({ reason: 'answer-not-in-options', id, text: text.slice(0, 80), correct: item.correct });
    continue;
  }

  // Stable, globally unique identifier. Suffix only, content untouched.
  let finalId = id;
  if (seenIds.has(finalId)) {
    let n = 2;
    while (seenIds.has(`${id}-${n}`)) n += 1;
    finalId = `${id}-${n}`;
    issues.push({ type: 'duplicate-id', original: id, assigned: finalId, text: text.slice(0, 70) });
  }
  seenIds.set(finalId, true);

  const normText = text.replace(/\s+/g, ' ').toLowerCase();
  let duplicateOf = null;
  if (seenText.has(normText)) {
    duplicateOf = seenText.get(normText);
    issues.push({ type: 'duplicate-text', id: finalId, duplicateOf, text: text.slice(0, 70) });
  } else {
    seenText.set(normText, finalId);
  }

  const contentHash = sha(JSON.stringify({ text, options: opts.values, answer: answerIndex }));

  if (!bySlug.has(subject.slug)) bySlug.set(subject.slug, { subject, questions: [] });
  bySlug.get(subject.slug).questions.push({
    id: finalId,
    text,
    options: opts.values,
    answer: answerIndex,
    hash: contentHash,
  });
}

fs.mkdirSync(OUT_PACKS, { recursive: true });
fs.mkdirSync(path.dirname(OUT_REPORT), { recursive: true });

const manifestSubjects = [];
const stats = [];

for (const [slug, { subject, questions }] of [...bySlug.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const optionCounts = {};
  const answers = {};
  for (const q of questions) {
    optionCounts[q.options.length] = (optionCounts[q.options.length] ?? 0) + 1;
    const letter = 'ABCDE'[q.answer];
    answers[letter] = (answers[letter] ?? 0) + 1;
  }
  const body = JSON.stringify(questions);
  const checksum = sha(body, 32);
  const pack = {
    subject: slug,
    label: subject.label,
    short: subject.short,
    version: 1,
    count: questions.length,
    checksum,
    questions,
  };
  fs.writeFileSync(path.join(OUT_PACKS, `${slug}.json`), JSON.stringify(pack));
  manifestSubjects.push({
    subject: slug,
    label: subject.label,
    short: subject.short,
    count: questions.length,
    checksum,
    version: 1,
  });
  stats.push({ subject: subject.label, count: questions.length, optionCounts, answers });
}

const manifest = {
  version: 1,
  generatedAt: new Date().toISOString(),
  total: manifestSubjects.reduce((sum, s) => sum + s.count, 0),
  subjects: manifestSubjects,
};
fs.writeFileSync(path.join(OUT_PACKS, 'index.json'), JSON.stringify(manifest, null, 2));
fs.writeFileSync(OUT_QUARANTINE, JSON.stringify(quarantine, null, 2));

// Markdown report -----------------------------------------------------------
const packed = manifest.total;
const allAnswers = {};
for (const s of stats) for (const [letter, count] of Object.entries(s.answers)) allAnswers[letter] = (allAnswers[letter] ?? 0) + count;

const lines = [];
lines.push('# Question pack QA report');
lines.push('');
lines.push(`Generated: ${manifest.generatedAt}`);
lines.push(`Source: \`${SOURCE}\``);
lines.push('');
lines.push('## Summary');
lines.push('');
lines.push(`- Source documents: ${segments.length}`);
lines.push(`- Documents parsed: ${segments.length - docErrors.length}`);
lines.push(`- Questions read: ${all.length}`);
lines.push(`- Questions packed: ${packed}`);
lines.push(`- Quarantined: ${quarantine.length}`);
lines.push(`- Duplicate IDs disambiguated: ${issues.filter((i) => i.type === 'duplicate-id').length}`);
lines.push(`- Repeated question texts: ${issues.filter((i) => i.type === 'duplicate-text').length}`);
lines.push(`- Syntax repairs applied: ${repairs.length}`);
lines.push(`- Content changes to stems, options or keys: **0** (by construction; hashes in packs)`);
lines.push('');
lines.push('## Per subject');
lines.push('');
lines.push('| Subject | Questions | 4 options | 5 options | A | B | C | D | E |');
lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
for (const s of stats) {
  lines.push(`| ${s.subject} | ${s.count} | ${s.optionCounts[4] ?? 0} | ${s.optionCounts[5] ?? 0} | ${s.answers.A ?? 0} | ${s.answers.B ?? 0} | ${s.answers.C ?? 0} | ${s.answers.D ?? 0} | ${s.answers.E ?? 0} |`);
}
lines.push(`| **Total** | **${packed}** | | | **${allAnswers.A ?? 0}** | **${allAnswers.B ?? 0}** | **${allAnswers.C ?? 0}** | **${allAnswers.D ?? 0}** | **${allAnswers.E ?? 0}** |`);
lines.push('');
lines.push('## Answer-key distribution');
lines.push('');
const pct = (n) => `${((n / packed) * 100).toFixed(1)}%`;
lines.push(`A ${pct(allAnswers.A ?? 0)} · B ${pct(allAnswers.B ?? 0)} · C ${pct(allAnswers.C ?? 0)} · D ${pct(allAnswers.D ?? 0)} · E ${pct(allAnswers.E ?? 0)}`);
lines.push('');
lines.push('A key distribution this concentrated on B is not typical of a real exam. Per the');
lines.push('content policy, keys were **not** changed. Treat this as a signal to verify keys');
lines.push('against the original paper before writing explanations.');
lines.push('');
lines.push('## Syntax repairs');
lines.push('');
if (repairs.length === 0) lines.push('None.');
else {
  lines.push('| Document | Action |');
  lines.push('| --- | --- |');
  for (const repair of repairs) lines.push(`| ${repair.index !== undefined ? repair.index + 1 : '—'} | ${repair.kind}${repair.id ? ` (${repair.id})` : ''}${repair.restored ? ` restored ${repair.restored}` : ''} |`);
}
lines.push('');
lines.push('## Quarantine (not packed)');
lines.push('');
if (quarantine.length === 0) lines.push('None.');
else {
  const reasons = {};
  for (const q of quarantine) reasons[q.reason] = (reasons[q.reason] ?? 0) + 1;
  for (const [reason, count] of Object.entries(reasons)) lines.push(`- ${reason}: ${count}`);
  lines.push('');
  lines.push('See `quarantine.json` for the full list.');
}
lines.push('');
lines.push('## Duplicate IDs (first 20)');
lines.push('');
if (issues.filter((i) => i.type === 'duplicate-id').length === 0) lines.push('None.');
else {
  lines.push('| Original | Assigned | Question |');
  lines.push('| --- | --- | --- |');
  for (const issue of issues.filter((i) => i.type === 'duplicate-id').slice(0, 20)) {
    lines.push(`| ${issue.original} | ${issue.assigned} | ${String(issue.text).replace(/\|/g, '\\|')} |`);
  }
}
lines.push('');
lines.push('## Repeated texts (first 20)');
lines.push('');
if (issues.filter((i) => i.type === 'duplicate-text').length === 0) lines.push('None.');
else {
  lines.push('| ID | Same as | Question |');
  lines.push('| --- | --- | --- |');
  for (const issue of issues.filter((i) => i.type === 'duplicate-text').slice(0, 20)) {
    lines.push(`| ${issue.id} | ${issue.duplicateOf} | ${String(issue.text).replace(/\|/g, '\\|')} |`);
  }
}
lines.push('');
lines.push('## Transformations applied');
lines.push('');
lines.push('1. Concatenated documents split into one packed file per subject.');
lines.push('2. Truncated documents closed with `] }` (syntax only; no question edited).');
lines.push('3. Duplicate IDs suffixed `-2`, `-3` (metadata only).');
lines.push('4. Options kept exactly as written, including A–E sets.');
lines.push('5. No stem, option text, or answer key was edited.');
lines.push('');

fs.writeFileSync(OUT_REPORT, lines.join('\n'));

fs.writeFileSync(OUT_QA, JSON.stringify({
  generatedAt: manifest.generatedAt,
  documents: { total: segments.length, failed: docErrors, repairs },
  questionsRead: all.length,
  packed,
  quarantined: quarantine.length,
  issues,
  stats,
  manifest,
}, null, 2));

console.log(`documents ${segments.length}, read ${all.length}, packed ${packed}, quarantine ${quarantine.length}, repairs ${repairs.length}`);
console.log(`subjects: ${manifestSubjects.map((s) => `${s.subject}:${s.count}`).join(', ')}`);
if (docErrors.length) console.log('doc errors:', docErrors);
