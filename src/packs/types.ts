export type PackQuestion = {
  id: string;
  text: string;
  options: string[];
  answer: number;
  hash: string;
};

export type Pack = {
  subject: string;
  label: string;
  short: string;
  version: number;
  count: number;
  checksum: string;
  questions: PackQuestion[];
};

export type PackManifestSubject = {
  subject: string;
  label: string;
  short: string;
  count: number;
  checksum: string;
  version: number;
};

export type PackManifest = {
  version: number;
  generatedAt: string;
  total: number;
  subjects: PackManifestSubject[];
};

export type SubjectRow = {
  id: string;
  label: string;
  short: string;
  count: number;
  version: number;
};

/** A question as read back from SQLite. */
export type Question = {
  id: string;
  subjectId: string;
  text: string;
  options: string[];
  answer: number;
  optionCount: number;
  hash: string;
};
