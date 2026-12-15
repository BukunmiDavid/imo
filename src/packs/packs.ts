import index from '../../assets/packs/index.json';
import accounting from '../../assets/packs/accounting.json';
import agriculturalScience from '../../assets/packs/agricultural-science.json';
import biology from '../../assets/packs/biology.json';
import chemistry from '../../assets/packs/chemistry.json';
import commerce from '../../assets/packs/commerce.json';
import crk from '../../assets/packs/crk.json';
import economics from '../../assets/packs/economics.json';
import english from '../../assets/packs/english.json';
import geography from '../../assets/packs/geography.json';
import government from '../../assets/packs/government.json';
import literature from '../../assets/packs/literature.json';
import mathematics from '../../assets/packs/mathematics.json';
import physics from '../../assets/packs/physics.json';
import type { Pack, PackManifest, SubjectRow } from '@/packs/types';

/**
 * Packs are static imports so Metro bundles them into the app. Nothing here
 * touches the network; a cold install has every question already on device.
 */
export const packs = [
  english,
  mathematics,
  physics,
  chemistry,
  biology,
  economics,
  government,
  literature,
  accounting,
  agriculturalScience,
  commerce,
  geography,
  crk,
] as unknown as Pack[];

export const manifest = index as unknown as PackManifest;

export const packBySubject = new Map(packs.map((pack) => [pack.subject, pack]));

export const subjectRows: SubjectRow[] = packs.map((pack) => ({
  id: pack.subject,
  label: pack.label,
  short: pack.short,
  count: pack.count,
  version: pack.version,
}));

/** Subjects with no source questions yet. Shown as "coming soon", never faked. */
export const comingSoonSubjects = [
  'Islamic Religious Knowledge',
  'French',
  'History',
  'Hausa',
  'Igbo',
  'Yoruba',
] as const;

export function subjectLabel(subjectId: string): string {
  return packBySubject.get(subjectId)?.label ?? subjectId;
}

export function subjectShort(subjectId: string): string {
  return packBySubject.get(subjectId)?.short ?? subjectId;
}
