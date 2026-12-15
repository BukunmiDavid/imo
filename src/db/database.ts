import * as SQLite from 'expo-sqlite';
import { packs } from '@/packs/packs';

const DATABASE_NAME = 'imo.db';
const SCHEMA_VERSION = 1;

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) databasePromise = openAndPrepare();
  return databasePromise;
}

async function openAndPrepare(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL');
  await db.execAsync('PRAGMA foreign_keys = ON');
  await migrate(db);
  await installPacks(db);
  return db;
}

async function migrate(db: SQLite.SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current >= SCHEMA_VERSION) return;

  if (current === 0) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS profiles (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        school TEXT,
        state TEXT NOT NULL,
        phone TEXT,
        subjects_json TEXT NOT NULL DEFAULT '["english","mathematics","physics","chemistry"]',
        practice_minutes INTEGER NOT NULL DEFAULT 60,
        daily_goal INTEGER NOT NULL DEFAULT 20,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS packs (
        subject_id TEXT PRIMARY KEY NOT NULL,
        label TEXT NOT NULL,
        version INTEGER NOT NULL,
        checksum TEXT NOT NULL,
        question_count INTEGER NOT NULL,
        installed_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY NOT NULL,
        subject_id TEXT NOT NULL,
        stem TEXT NOT NULL,
        options_json TEXT NOT NULL,
        answer_index INTEGER NOT NULL,
        option_count INTEGER NOT NULL,
        content_hash TEXT NOT NULL,
        pack_version INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_questions_subject ON questions(subject_id);

      CREATE TABLE IF NOT EXISTS explanations (
        question_id TEXT PRIMARY KEY NOT NULL,
        text TEXT NOT NULL,
        verified INTEGER NOT NULL DEFAULT 0,
        reviewer TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS attempts (
        id TEXT PRIMARY KEY NOT NULL,
        profile_id TEXT NOT NULL,
        mode TEXT NOT NULL DEFAULT 'practice',
        minutes INTEGER NOT NULL,
        subject_ids_json TEXT NOT NULL,
        question_ids_json TEXT NOT NULL,
        started_at TEXT NOT NULL,
        deadline_at TEXT NOT NULL,
        finished_at TEXT,
        total INTEGER NOT NULL,
        correct INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active',
        current_index INTEGER NOT NULL DEFAULT 0,
        synced_at TEXT,
        FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_attempts_profile ON attempts(profile_id, started_at);

      CREATE TABLE IF NOT EXISTS answers (
        attempt_id TEXT NOT NULL,
        question_id TEXT NOT NULL,
        chosen_index INTEGER,
        correct INTEGER NOT NULL DEFAULT 0,
        time_ms INTEGER NOT NULL DEFAULT 0,
        flagged INTEGER NOT NULL DEFAULT 0,
        answered_at TEXT NOT NULL,
        PRIMARY KEY (attempt_id, question_id),
        FOREIGN KEY (attempt_id) REFERENCES attempts(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS game_plays (
        id TEXT PRIMARY KEY NOT NULL,
        profile_id TEXT NOT NULL,
        attempt_id TEXT NOT NULL UNIQUE,
        score INTEGER NOT NULL,
        lines INTEGER NOT NULL,
        level INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE,
        FOREIGN KEY (attempt_id) REFERENCES attempts(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS outbox (
        id TEXT PRIMARY KEY NOT NULL,
        entity TEXT NOT NULL,
        op TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        last_error TEXT
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
  }

  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}

async function installPacks(db: SQLite.SQLiteDatabase) {
  const installed = await db.getAllAsync<{ subject_id: string; checksum: string }>(
    'SELECT subject_id, checksum FROM packs',
  );
  const installedBySubject = new Map(installed.map((row) => [row.subject_id, row.checksum]));

  for (const pack of packs) {
    if (installedBySubject.get(pack.subject) === pack.checksum) continue;

    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM questions WHERE subject_id = ?', pack.subject);

      const statement = await db.prepareAsync(
        `INSERT INTO questions
          (id, subject_id, stem, options_json, answer_index, option_count, content_hash, pack_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      try {
        for (const question of pack.questions) {
          await statement.executeAsync([
            question.id,
            pack.subject,
            question.text,
            JSON.stringify(question.options),
            question.answer,
            question.options.length,
            question.hash,
            pack.version,
          ]);
        }
      } finally {
        await statement.finalizeAsync();
      }

      await db.runAsync(
        `INSERT INTO packs (subject_id, label, version, checksum, question_count, installed_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(subject_id) DO UPDATE SET
           label = excluded.label,
           version = excluded.version,
           checksum = excluded.checksum,
           question_count = excluded.question_count,
           installed_at = excluded.installed_at`,
        pack.subject,
        pack.label,
        pack.version,
        pack.checksum,
        pack.count,
        new Date().toISOString(),
      );
    });
  }
}

/** Test helper: forget the cached connection (not used by the app itself). */
export function resetDatabaseCacheForTests() {
  databasePromise = null;
}
