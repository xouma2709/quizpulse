'use client';

import { create } from 'zustand';
import type { CategoryId, DailyLeaderboardEntry, PlayerProfile } from '@/types/game';
import { AVATAR_COLORS, AVATAR_EMOJIS } from '@/lib/game-engine/categories';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getTodayDateStr } from '@/lib/game-engine/question-bank';

const PROFILE_STORAGE_KEY = 'quizpulse_profile_v1';
const DAILY_STORAGE_KEY = 'quizpulse_daily_attempts_v1';

interface DailyAttemptLocal {
  date: string;
  score: number;
  correctCount: number;
  resultsGrid: string;
  completedAt: string;
}

function createDefaultProfile(): PlayerProfile {
  const num = Math.floor(1000 + Math.random() * 8999);
  const emoji = AVATAR_EMOJIS[num % AVATAR_EMOJIS.length];
  const color = AVATAR_COLORS[num % AVATAR_COLORS.length];
  return {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `guest_${Date.now()}_${num}`,
    username: `Pulse${num}`,
    avatarEmoji: emoji,
    avatarColor: color,
    eloRating: 1000,
    crowns: 0,
    xp: 0,
    gamesPlayed: 0,
    gamesWon: 0,
    dailyStreak: 0,
    lastDailyDate: null,
    categoryStats: {},
    isGuest: true,
  };
}

function loadLocalProfile(): PlayerProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerProfile;
      if (parsed && parsed.id && parsed.username) return parsed;
    }
  } catch {
    // ignore corrupted local storage
  }
  const fresh = createDefaultProfile();
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // ignore quota errors
  }
  return fresh;
}

function saveLocalProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

interface ProfileStore {
  profile: PlayerProfile;
  initialized: boolean;
  supabaseReady: boolean;
  dailyAttemptToday: DailyAttemptLocal | null;
  init: () => Promise<void>;
  updateIdentity: (patch: Partial<Pick<PlayerProfile, 'username' | 'avatarEmoji' | 'avatarColor'>>) => Promise<void>;
  recordMatchOutcome: (params: {
    won: boolean;
    eloDelta: number;
    score: number;
    isBattleRoyaleWin: boolean;
    categoryResults: Array<{ categoryId: CategoryId; correct: boolean }>;
  }) => Promise<void>;
  recordDailyAttempt: (attempt: Omit<DailyAttemptLocal, 'completedAt'>) => Promise<void>;
  getDailyLeaderboard: () => Promise<DailyLeaderboardEntry[]>;
  sendMagicLink: (email: string) => Promise<{ ok: boolean; message: string }>;
}

const INITIAL_SSR_PROFILE: PlayerProfile = {
  id: 'guest_pending',
  username: 'Joueur',
  avatarEmoji: '⚡',
  avatarColor: '#FF5A36',
  eloRating: 1000,
  crowns: 0,
  xp: 0,
  gamesPlayed: 0,
  gamesWon: 0,
  dailyStreak: 0,
  lastDailyDate: null,
  categoryStats: {},
  isGuest: true,
};

export const useProfileStore = create<ProfileStore>((set, get) => ({
  profile: INITIAL_SSR_PROFILE,
  initialized: false,
  supabaseReady: isSupabaseConfigured(),
  dailyAttemptToday: null,

  init: async () => {
    if (get().initialized) return;
    const local = loadLocalProfile();
    const today = getTodayDateStr();

    let dailyToday: DailyAttemptLocal | null = null;
    if (typeof window !== 'undefined') {
      try {
        const attempts = JSON.parse(localStorage.getItem(DAILY_STORAGE_KEY) || '{}') as Record<
          string,
          DailyAttemptLocal
        >;
        dailyToday = attempts[today] ?? null;
      } catch {
        dailyToday = null;
      }
    }

    set({ profile: local, dailyAttemptToday: dailyToday, initialized: true });

    const sb = getSupabaseClient();
    if (!sb) return;

    try {
      const { data: sessionData } = await sb.auth.getSession();
      let user = sessionData.session?.user ?? null;

      if (!user) {
        const { data: anonData } = await sb.auth.signInAnonymously({
          options: { data: { username: local.username } },
        });
        user = anonData.user ?? null;
      }

      if (user) {
        const { data: row } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
        if (row) {
          const synced: PlayerProfile = {
            id: row.id,
            username: row.username,
            avatarEmoji: row.avatar_emoji,
            avatarColor: row.avatar_color,
            eloRating: row.elo_rating,
            crowns: row.crowns,
            xp: row.xp,
            gamesPlayed: row.games_played,
            gamesWon: row.games_won,
            dailyStreak: row.daily_streak,
            lastDailyDate: row.last_daily_date,
            categoryStats: row.category_stats || {},
            isGuest: row.is_guest,
          };
          saveLocalProfile(synced);
          set({ profile: synced, supabaseReady: true });
        }
      }
    } catch {
      // Fall back gracefully to local profile
    }
  },

  updateIdentity: async (patch) => {
    const next: PlayerProfile = { ...get().profile, ...patch };
    saveLocalProfile(next);
    set({ profile: next });

    const sb = getSupabaseClient();
    if (sb) {
      await sb
        .from('profiles')
        .update({
          username: next.username,
          avatar_emoji: next.avatarEmoji,
          avatar_color: next.avatarColor,
          updated_at: new Date().toISOString(),
        })
        .eq('id', next.id);
    }
  },

  recordMatchOutcome: async ({ won, eloDelta, score, isBattleRoyaleWin, categoryResults }) => {
    const cur = get().profile;
    const catStats = { ...cur.categoryStats };
    for (const r of categoryResults) {
      const existing = catStats[r.categoryId] || { played: 0, correct: 0 };
      catStats[r.categoryId] = {
        played: existing.played + 1,
        correct: existing.correct + (r.correct ? 1 : 0),
      };
    }

    const next: PlayerProfile = {
      ...cur,
      eloRating: Math.max(100, cur.eloRating + eloDelta),
      gamesPlayed: cur.gamesPlayed + 1,
      gamesWon: cur.gamesWon + (won ? 1 : 0),
      crowns: cur.crowns + (isBattleRoyaleWin ? 1 : 0),
      xp: cur.xp + Math.max(25, Math.round(score / 18)),
      categoryStats: catStats,
    };
    saveLocalProfile(next);
    set({ profile: next });

    const sb = getSupabaseClient();
    if (sb) {
      await sb
        .from('profiles')
        .update({
          elo_rating: next.eloRating,
          games_played: next.gamesPlayed,
          games_won: next.gamesWon,
          crowns: next.crowns,
          xp: next.xp,
          category_stats: next.categoryStats,
          updated_at: new Date().toISOString(),
        })
        .eq('id', next.id);
    }
  },

  recordDailyAttempt: async (attempt) => {
    const completed: DailyAttemptLocal = {
      ...attempt,
      completedAt: new Date().toISOString(),
    };
    if (typeof window !== 'undefined') {
      try {
        const all = JSON.parse(localStorage.getItem(DAILY_STORAGE_KEY) || '{}') as Record<
          string,
          DailyAttemptLocal
        >;
        all[attempt.date] = completed;
        localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(all));
      } catch {
        // ignore
      }
    }

    const cur = get().profile;
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const nextStreak =
      cur.lastDailyDate === attempt.date
        ? cur.dailyStreak
        : cur.lastDailyDate === yesterday
        ? cur.dailyStreak + 1
        : 1;

    const nextProfile: PlayerProfile = {
      ...cur,
      dailyStreak: nextStreak,
      lastDailyDate: attempt.date,
      xp: cur.xp + Math.max(50, Math.round(attempt.score / 12)),
    };
    saveLocalProfile(nextProfile);
    set({ dailyAttemptToday: completed, profile: nextProfile });

    const sb = getSupabaseClient();
    if (sb) {
      await sb
        .from('profiles')
        .update({
          daily_streak: nextStreak,
          last_daily_date: attempt.date,
          xp: nextProfile.xp,
        })
        .eq('id', nextProfile.id);
    }
  },

  getDailyLeaderboard: async () => {
    const today = getTodayDateStr();
    const cur = get().profile;
    const mine = get().dailyAttemptToday;

    const sb = getSupabaseClient();
    if (sb) {
      const { data } = await sb
        .from('daily_attempts')
        .select('user_id, score, correct_count, results_grid, completed_at, profiles(username, avatar_emoji, avatar_color)')
        .eq('challenge_date', today)
        .order('score', { ascending: false })
        .limit(20);

      if (data && data.length > 0) {
        return data.map((row: Record<string, unknown>) => {
          const p = (row.profiles || {}) as Record<string, string>;
          return {
            userId: String(row.user_id),
            username: p.username || 'Joueur',
            avatarEmoji: p.avatar_emoji || '⚡',
            avatarColor: p.avatar_color || '#FF5A36',
            score: Number(row.score),
            correctCount: Number(row.correct_count),
            resultsGrid: String(row.results_grid || ''),
            completedAt: String(row.completed_at),
          };
        });
      }
    }

    // Classement communautaire réaliste pour le mode démo local
    const seedEntries: DailyLeaderboardEntry[] = [
      { userId: 'd1', username: 'MayaGéo', avatarEmoji: '🌍', avatarColor: '#10B981', score: 8940, correctCount: 9, resultsGrid: '🟩🟩🟩🟩🟥🟩🟩🟩🟩🟩', completedAt: today },
      { userId: 'd2', username: 'SoraMath', avatarEmoji: '🧠', avatarColor: '#F59E0B', score: 8420, correctCount: 9, resultsGrid: '🟩🟩🟨🟩🟩🟩🟩🟥🟩🟩', completedAt: today },
      { userId: 'd3', username: 'LunaQuiz', avatarEmoji: '🦉', avatarColor: '#0EA5E9', score: 7810, correctCount: 8, resultsGrid: '🟩🟥🟩🟩🟩🟩🟨🟩🟩🟥', completedAt: today },
      { userId: 'd4', username: 'TarekBR', avatarEmoji: '🦁', avatarColor: '#D97706', score: 7190, correctCount: 7, resultsGrid: '🟩🟩🟥🟩🟨🟩🟥🟩🟩🟥', completedAt: today },
      { userId: 'd5', username: 'AlexCiné', avatarEmoji: '🎬', avatarColor: '#EF4444', score: 6530, correctCount: 7, resultsGrid: '🟥🟩🟩🟩🟥🟩🟩🟥🟩🟨', completedAt: today },
    ];

    if (mine && mine.date === today) {
      seedEntries.push({
        userId: cur.id,
        username: cur.username,
        avatarEmoji: cur.avatarEmoji,
        avatarColor: cur.avatarColor,
        score: mine.score,
        correctCount: mine.correctCount,
        resultsGrid: mine.resultsGrid,
        completedAt: mine.completedAt,
      });
    }

    return seedEntries.sort((a, b) => b.score - a.score);
  },

  sendMagicLink: async (email) => {
    const sb = getSupabaseClient();
    if (!sb) {
      return {
        ok: false,
        message: 'Connectez Supabase (.env.local) pour activer la sauvegarde cloud par email.',
      };
    }
    const { error } = await sb.auth.updateUser({ email });
    if (error) {
      const { error: otpErr } = await sb.auth.signInWithOtp({ email });
      if (otpErr) return { ok: false, message: otpErr.message };
    }
    return {
      ok: true,
      message: 'Lien magique envoyé ! Vérifiez votre boîte mail pour lier votre compte.',
    };
  },
}));
