import { create } from 'zustand';
import {
  createProfile,
  deleteProfile,
  getActiveAttempt,
  getActiveProfile,
  getBestGameScore,
  getGameCredits,
  getPackInfo,
  getStats,
  listAttempts,
  listProfiles,
  listSubjects,
  resetProfileProgress,
  setActiveProfile,
  updateProfile,
  type Attempt,
  type PackInfo,
  type Profile,
  type ProfileInput,
  type Stats,
} from '@/db/repo';
import type { SubjectRow } from '@/packs/types';

type AppState = {
  ready: boolean;
  bootError: string | null;
  profile: Profile | null;
  profiles: Profile[];
  subjects: SubjectRow[];
  stats: Stats | null;
  attempts: Attempt[];
  activeAttempt: Attempt | null;
  credits: number;
  bestGameScore: number;
  packInfo: PackInfo | null;
  bootstrap: () => Promise<void>;
  refresh: () => Promise<void>;
  saveProfile: (input: ProfileInput) => Promise<Profile>;
  addProfile: (input: ProfileInput) => Promise<Profile>;
  switchProfile: (id: string) => Promise<void>;
  removeProfile: (id: string) => Promise<void>;
  resetActiveProgress: () => Promise<void>;
  editProfile: (id: string, input: Partial<ProfileInput>) => Promise<Profile | null>;
};

export const useAppStore = create<AppState>((set, get) => ({
  ready: false,
  bootError: null,
  profile: null,
  profiles: [],
  subjects: [],
  stats: null,
  attempts: [],
  activeAttempt: null,
  credits: 0,
  bestGameScore: 0,
  packInfo: null,

  bootstrap: async () => {
    try {
      const subjects = await listSubjects();
      set({ subjects });
      await get().refresh();
      set({ ready: true, bootError: null });
    } catch (error) {
      set({
        ready: true,
        bootError: error instanceof Error ? error.message : 'The offline database could not be opened.',
      });
    }
  },

  refresh: async () => {
    const profile = await getActiveProfile();
    const [subjects, profiles, packInfo] = await Promise.all([
      listSubjects(),
      listProfiles(),
      getPackInfo(),
    ]);
    if (!profile) {
      set({
        profile: null,
        profiles,
        subjects,
        stats: null,
        attempts: [],
        activeAttempt: null,
        credits: 0,
        bestGameScore: 0,
        packInfo,
      });
      return;
    }

    const [stats, attempts, activeAttempt, credits, bestGameScore] = await Promise.all([
      getStats(profile),
      listAttempts(profile.id),
      getActiveAttempt(profile.id),
      getGameCredits(profile.id),
      getBestGameScore(profile.id),
    ]);
    set({
      profile,
      profiles,
      subjects,
      stats,
      attempts,
      activeAttempt,
      credits,
      bestGameScore,
      packInfo,
    });
  },

  saveProfile: async (input) => {
    const existing = get().profile;
    const profile = existing
      ? (await updateProfile(existing.id, input)) ?? existing
      : await createProfile(input);
    await get().refresh();
    return profile;
  },

  addProfile: async (input) => {
    const profile = await createProfile(input);
    await get().refresh();
    return profile;
  },

  switchProfile: async (id) => {
    if (get().profile?.id === id) return;
    await setActiveProfile(id);
    await get().refresh();
  },

  removeProfile: async (id) => {
    await deleteProfile(id);
    await get().refresh();
  },

  resetActiveProgress: async () => {
    const profile = get().profile;
    if (!profile) return;
    await resetProfileProgress(profile.id);
    await get().refresh();
  },

  editProfile: async (id, input) => {
    const profile = await updateProfile(id, input);
    await get().refresh();
    return profile;
  },
}));
