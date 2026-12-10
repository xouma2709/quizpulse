'use client';

import { create } from 'zustand';
import type {
  CategoryId,
  DailyLeaderboardEntry,
  GlobalLeaderboardEntry,
  PlayerProfile,
} from '@/types/game';
import { AVATAR_COLORS, AVATAR_EMOJIS } from '@/lib/game-engine/categories';
import { ensureSupabaseSession, getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client';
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

function extractCategoryStatsOnly(
  raw: Record<string, unknown> | null | undefined
): Record<string, { played: number; correct: number }> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, { played: number; correct: number }> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k.startsWith('_')) continue;
    if (v && typeof v === 'object' && 'played' in v && 'correct' in v) {
      const item = v as { played: unknown; correct: unknown };
      out[k] = { played: Number(item.played) || 0, correct: Number(item.correct) || 0 };
    }
  }
  return out;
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
  getGlobalLeaderboard: () => Promise<GlobalLeaderboardEntry[]>;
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
      const uid = await ensureSupabaseSession(sb, local.username);
      const { data: row } = await sb.from('profiles').select('*').eq('id', uid).maybeSingle();
      if (row) {
        const rawStats = (row.category_stats || {}) as Record<string, unknown>;
        const cloudDaily = rawStats._daily as DailyAttemptLocal | undefined;
        const syncedDaily =
          cloudDaily && cloudDaily.date === today ? cloudDaily : dailyToday;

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
          categoryStats: extractCategoryStatsOnly(rawStats),
          isGuest: row.is_guest,
        };
        saveLocalProfile(synced);
        set({ profile: synced, dailyAttemptToday: syncedDaily, supabaseReady: true });
      } else {
        const syncedLocal: PlayerProfile = { ...local, id: uid };
        await sb.from('profiles').upsert(
          {
            id: uid,
            username: syncedLocal.username,
            avatar_emoji: syncedLocal.avatarEmoji,
            avatar_color: syncedLocal.avatarColor,
          },
          { onConflict: 'id' }
        );
        saveLocalProfile(syncedLocal);
        set({ profile: syncedLocal, supabaseReady: true });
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
      try {
        const uid = await ensureSupabaseSession(sb, next.username);
        const synced = { ...next, id: uid };
        saveLocalProfile(synced);
        set({ profile: synced });
        await sb.from('profiles').upsert(
          {
            id: uid,
            username: synced.username,
            avatar_emoji: synced.avatarEmoji,
            avatar_color: synced.avatarColor,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      } catch {
        // ignore network error
      }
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
      try {
        const uid = await ensureSupabaseSession(sb, next.username);
        const existingDaily = get().dailyAttemptToday;
        const payloadStats: Record<string, unknown> = { ...next.categoryStats };
        if (existingDaily) payloadStats._daily = existingDaily;

        await sb.from('profiles').upsert(
          {
            id: uid,
            username: next.username,
            avatar_emoji: next.avatarEmoji,
            avatar_color: next.avatarColor,
            elo_rating: next.eloRating,
            games_played: next.gamesPlayed,
            games_won: next.gamesWon,
            crowns: next.crowns,
            xp: next.xp,
            category_stats: payloadStats,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      } catch {
        // ignore offline error
      }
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
        ? Math.max(1, cur.dailyStreak)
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
      try {
        const uid = await ensureSupabaseSession(sb, nextProfile.username);
        const payloadStats: Record<string, unknown> = {
          ...nextProfile.categoryStats,
          _daily: completed,
        };

        // 1. Sauvegarde immédiate dans profiles (fonctionne sans même exécuter la migration 003)
        await sb.from('profiles').upsert(
          {
            id: uid,
            username: nextProfile.username,
            avatar_emoji: nextProfile.avatarEmoji,
            avatar_color: nextProfile.avatarColor,
            daily_streak: nextStreak,
            last_daily_date: attempt.date,
            xp: nextProfile.xp,
            category_stats: payloadStats,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );

        // 2. Sauvegarde officielle dans daily_attempts via RPC (si migration 003 exécutée)
        await sb.rpc('submit_daily_attempt', {
          p_date: attempt.date,
          p_score: attempt.score,
          p_correct_count: attempt.correctCount,
          p_results_grid: attempt.resultsGrid,
        });
      } catch {
        // profile upsert above already persisted the score
      }
    }
  },

  getDailyLeaderboard: async () => {
    const today = getTodayDateStr();
    const cur = get().profile;
    const mine = get().dailyAttemptToday;

    const sb = getSupabaseClient();
    if (sb) {
      const byUser = new Map<string, DailyLeaderboardEntry>();

      // Source A : table dédiée daily_attempts
      const { data: attemptsData } = await sb
        .from('daily_attempts')
        .select('user_id, score, correct_count, results_grid, completed_at, profiles(username, avatar_emoji, avatar_color)')
        .eq('challenge_date', today)
        .order('score', { ascending: false })
        .limit(50);

      for (const row of (attemptsData || []) as Array<Record<string, unknown>>) {
        const p = (row.profiles || {}) as Record<string, string>;
        const userId = String(row.user_id);
        byUser.set(userId, {
          userId,
          username: p.username || 'Joueur',
          avatarEmoji: p.avatar_emoji || '⚡',
          avatarColor: p.avatar_color || '#FF5A36',
          score: Number(row.score || 0),
          correctCount: Number(row.correct_count || 0),
          resultsGrid: String(row.results_grid || ''),
          completedAt: String(row.completed_at || today),
        });
      }

      // Source B : profils ayant terminé le défi aujourd'hui (fonctionne même sans migration 003)
      const { data: profilesData } = await sb
        .from('profiles')
        .select('id, username, avatar_emoji, avatar_color, last_daily_date, category_stats, updated_at')
        .eq('last_daily_date', today)
        .limit(50);

      for (const row of (profilesData || []) as Array<Record<string, unknown>>) {
        const userId = String(row.id);
        const stats = (row.category_stats || {}) as Record<string, unknown>;
        const d = stats._daily as DailyAttemptLocal | undefined;
        if (!d || d.date !== today) continue;
        const existing = byUser.get(userId);
        if (!existing || d.score > existing.score) {
          byUser.set(userId, {
            userId,
            username: String(row.username || 'Joueur'),
            avatarEmoji: String(row.avatar_emoji || '⚡'),
            avatarColor: String(row.avatar_color || '#FF5A36'),
            score: Number(d.score || 0),
            correctCount: Number(d.correctCount || 0),
            resultsGrid: String(d.resultsGrid || ''),
            completedAt: String(d.completedAt || row.updated_at || today),
          });
        }
      }

      // Ajoute l'essai local courant si la synchro vient juste de se terminer
      if (mine && mine.date === today && !byUser.has(cur.id)) {
        byUser.set(cur.id, {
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

      return Array.from(byUser.values()).sort((a, b) => b.score - a.score);
    }

    // Mode Démo Local uniquement (quand Supabase n'est pas configuré)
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

  getGlobalLeaderboard: async () => {
    const cur = get().profile;
    const sb = getSupabaseClient();
    if (sb) {
      const { data } = await sb
        .from('profiles')
        .select('id, username, avatar_emoji, avatar_color, elo_rating, crowns, xp, games_played, games_won, daily_streak')
        .order('elo_rating', { ascending: false })
        .order('xp', { ascending: false })
        .limit(50);

      if (data) {
        return data.map((row: Record<string, unknown>) => ({
          userId: String(row.id),
          username: String(row.username || 'Joueur'),
          avatarEmoji: String(row.avatar_emoji || '⚡'),
          avatarColor: String(row.avatar_color || '#FF5A36'),
          eloRating: Number(row.elo_rating ?? 1000),
          crowns: Number(row.crowns ?? 0),
          xp: Number(row.xp ?? 0),
          gamesPlayed: Number(row.games_played ?? 0),
          gamesWon: Number(row.games_won ?? 0),
          dailyStreak: Number(row.daily_streak ?? 0),
        }));
      }
    }

    // Mode Démo Local uniquement
    const demo: GlobalLeaderboardEntry[] = [
      { userId: 'g1', username: 'SoraMath', avatarEmoji: '🧠', avatarColor: '#F59E0B', eloRating: 1420, crowns: 7, xp: 4820, gamesPlayed: 42, gamesWon: 29, dailyStreak: 12 },
      { userId: 'g2', username: 'MayaGéo', avatarEmoji: '🌍', avatarColor: '#10B981', eloRating: 1310, crowns: 5, xp: 3910, gamesPlayed: 35, gamesWon: 22, dailyStreak: 9 },
      { userId: 'g3', username: 'LunaQuiz', avatarEmoji: '🦉', avatarColor: '#0EA5E9', eloRating: 1185, crowns: 3, xp: 2650, gamesPlayed: 27, gamesWon: 15, dailyStreak: 5 },
      {
        userId: cur.id,
        username: cur.username,
        avatarEmoji: cur.avatarEmoji,
        avatarColor: cur.avatarColor,
        eloRating: cur.eloRating,
        crowns: cur.crowns,
        xp: cur.xp,
        gamesPlayed: cur.gamesPlayed,
        gamesWon: cur.gamesWon,
        dailyStreak: cur.dailyStreak,
      },
    ];
    return demo.sort((a, b) => b.eloRating - a.eloRating || b.xp - a.xp);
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
