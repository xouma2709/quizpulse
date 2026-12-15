'use client';

import type {
  ActiveRoundState,
  AnswerEvaluation,
  AnswerPayload,
  GameMode,
  MatchPlayer,
  MatchSettings,
  MatchState,
  PlayerProfile,
  QuestionRecord,
  RoundPlayerAnswer,
} from '@/types/game';
import { createBots, simulateBotRoundAnswer } from './game-engine/bots';
import {
  getDailyChallengeQuestions,
  getSeenQuestionHistory,
  getTodayDateStr,
  markQuestionsAsSeen,
  selectQuestionsForMatch,
} from './game-engine/question-bank';
import { computeEloDelta, evaluateAnswer } from './game-engine/scoring';
import { ensureSupabaseSession, getSupabaseClient } from './supabase/client';
import { useProfileStore } from './store/profile-store';

interface StoredLocalMatch {
  state: MatchState;
  questions: QuestionRecord[];
  answersByRound: Record<string, Record<string, AnswerEvaluation & { answer: AnswerPayload }>>;
  updatedAt: number;
}

const LOCAL_MATCH_PREFIX = 'quizpulse_match_';
const CHANNEL_NAME = 'quizpulse_realtime_bus';

function isLocalMatchId(matchId: string): boolean {
  return matchId.startsWith('room_') || matchId.startsWith('local_');
}

function randomRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function readLocalMatch(matchId: string): StoredLocalMatch | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${LOCAL_MATCH_PREFIX}${matchId}`);
    return raw ? (JSON.parse(raw) as StoredLocalMatch) : null;
  } catch {
    return null;
  }
}

function readLocalMatchByCode(code: string): StoredLocalMatch | null {
  if (typeof window === 'undefined') return null;
  const target = code.trim().toUpperCase();
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(LOCAL_MATCH_PREFIX)) continue;
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '') as StoredLocalMatch;
      if (parsed?.state?.code?.toUpperCase() === target && parsed.state.status === 'lobby') {
        return parsed;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

function writeLocalMatch(match: StoredLocalMatch): void {
  if (typeof window === 'undefined') return;
  match.updatedAt = Date.now();
  try {
    localStorage.setItem(`${LOCAL_MATCH_PREFIX}${match.state.id}`, JSON.stringify(match));
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage({ type: 'match_update', matchId: match.state.id, state: match.state });
      bc.close();
    }
  } catch {
    // ignore
  }
}

async function broadcastSupabaseSync(matchId: string, payload: Record<string, unknown> = {}): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || isLocalMatchId(matchId)) return;
  try {
    const existing = sb.getChannels().find((ch) => ch.topic === `realtime:match:${matchId}`);
    if (existing) {
      await existing.send({ type: 'broadcast', event: 'sync', payload: { ts: Date.now(), ...payload } });
    } else {
      const tmp = sb.channel(`match:${matchId}`);
      await new Promise<void>((resolve) => {
        tmp.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await tmp.send({ type: 'broadcast', event: 'sync', payload: { ts: Date.now(), ...payload } });
            sb.removeChannel(tmp);
            resolve();
          }
        });
        window.setTimeout(() => {
          sb.removeChannel(tmp);
          resolve();
        }, 1200);
      });
    }
  } catch {
    // non-fatal; polling + postgres_changes act as backup
  }
}

async function ensureAndSyncProfile(profile: PlayerProfile): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const uid = await ensureSupabaseSession(sb, profile.username);
  // Synchronise immédiatement l'ID du store local avec auth.uid() pour garantir isHost et me
  const store = useProfileStore.getState();
  if (store.profile.id !== uid) {
    useProfileStore.setState({
      profile: { ...store.profile, id: uid },
      supabaseReady: true,
    });
  }
  // Met à jour le pseudo/avatar sur la table profiles si nécessaire
  await sb
    .from('profiles')
    .upsert(
      {
        id: uid,
        username: profile.username,
        avatar_emoji: profile.avatarEmoji,
        avatar_color: profile.avatarColor,
      },
      { onConflict: 'id' }
    );
  return uid;
}

function buildActiveRound(
  matchId: string,
  roundIndex: number,
  totalRounds: number,
  q: QuestionRecord,
  durationSec: number,
  activePlayersCount: number,
  revealed = false,
  answeredCount = 0
): ActiveRoundState {
  const effectiveDuration =
    q.type === 'true_false'
      ? Math.min(durationSec, 10)
      : q.type === 'ordering'
        ? durationSec * 2
        : durationSec;
  const now = Date.now();
  return {
    id: `${matchId}_r${roundIndex}`,
    roundIndex,
    totalRounds,
    categoryId: q.categoryId,
    type: q.type,
    difficulty: q.difficulty,
    prompt: q.prompt,
    durationSec: effectiveDuration,
    startedAt: now,
    endsAt: now + effectiveDuration * 1000,
    revealed,
    solution: revealed ? q.solution : undefined,
    explanation: revealed ? q.explanation : undefined,
    answeredCount,
    activePlayersCount,
  };
}

function toMatchPlayer(profile: PlayerProfile, lives = 2): MatchPlayer {
  return {
    playerId: profile.id,
    username: profile.username,
    avatarEmoji: profile.avatarEmoji,
    avatarColor: profile.avatarColor,
    isBot: false,
    score: 0,
    streak: 0,
    bestStreak: 0,
    lives,
    isEliminated: false,
    isReady: true,
    eloBefore: profile.eloRating,
    eloDelta: 0,
  };
}

/**
 * Service unifié temps réel :
 * - Utilise Supabase Realtime + Postgres RPC dès que Supabase est configuré (sans jamais avaler silencieusement une erreur)
 * - Sinon, exécute le moteur local complet avec synchro multi-onglets (BroadcastChannel) + bots calibrés
 */
export const gameService = {
  async createPrivateRoom(profile: PlayerProfile, settings: MatchSettings): Promise<{ matchId: string; code: string }> {
    const sb = getSupabaseClient();
    if (sb) {
      await ensureAndSyncProfile(profile);
      const { data, error } = await sb.rpc('create_private_room', { p_settings: settings });
      if (error || !data) {
        throw new Error(
          `Impossible de créer la salle sur Supabase : ${error?.message || 'réponse vide'}. Vérifiez que 001_initial_schema.sql et 002_rpc_functions.sql ont bien été exécutés.`
        );
      }
      return { matchId: data.matchId, code: data.code };
    }

    const code = randomRoomCode();
    const matchId = `room_${code}`;
    const state: MatchState = {
      id: matchId,
      mode: 'private',
      code,
      hostId: profile.id,
      status: 'lobby',
      settings,
      currentRound: 0,
      totalRounds: settings.totalRounds,
      players: [toMatchPlayer(profile, 2)],
      reactions: [],
    };
    writeLocalMatch({ state, questions: [], answersByRound: {}, updatedAt: Date.now() });
    return { matchId, code };
  },

  async joinPrivateRoom(profile: PlayerProfile, code: string): Promise<{ matchId: string; code: string }> {
    const cleanCode = code.trim().toUpperCase();
    const sb = getSupabaseClient();
    if (sb) {
      await ensureAndSyncProfile(profile);
      const { data, error } = await sb.rpc('join_room_by_code', { p_code: cleanCode });
      if (error || !data) {
        throw new Error(
          error?.message ||
            `Salle « ${cleanCode} » introuvable sur le serveur ou partie déjà démarrée.`
        );
      }
      await broadcastSupabaseSync(data.matchId, { reason: 'player_joined' });
      return { matchId: data.matchId, code: data.code };
    }

    const found = readLocalMatchByCode(cleanCode);
    if (!found) {
      throw new Error(
        'Mode Démo Local actif (Supabase non configuré) : les salles privées locales ne fonctionnent que sur le même appareil. Connectez Supabase dans Vercel pour jouer à plusieurs téléphones !'
      );
    }

    if (!found.state.players.some((p) => p.playerId === profile.id)) {
      found.state.players.push(toMatchPlayer(profile, 2));
      writeLocalMatch(found);
    }
    return { matchId: found.state.id, code: found.state.code || cleanCode };
  },

  async addBotsToRoom(matchId: string, count = 2): Promise<MatchState | null> {
    if (!isLocalMatchId(matchId)) return this.getMatchState(matchId);
    const match = readLocalMatch(matchId);
    if (!match || match.state.status !== 'lobby') return null;
    const existingNames = new Set(match.state.players.map((p) => p.username));
    const bots = createBots(count + 4, `${matchId}_${match.state.players.length}`)
      .filter((b) => !existingNames.has(b.username))
      .slice(0, count);
    match.state.players.push(...bots);
    writeLocalMatch(match);
    return match.state;
  },

  async startMatch(matchId: string): Promise<MatchState | null> {
    const sb = getSupabaseClient();
    if (sb && !isLocalMatchId(matchId)) {
      const { error } = await sb.rpc('start_match', { p_match_id: matchId });
      if (error) throw new Error(error.message);
      await broadcastSupabaseSync(matchId, { reason: 'match_started' });
      return this.getMatchState(matchId);
    }

    const match = readLocalMatch(matchId);
    if (!match) return null;
    if (match.state.status === 'playing') return match.state;

    const questions = selectQuestionsForMatch(
      match.state.settings,
      `${matchId}_${Date.now()}`,
      getSeenQuestionHistory()
    );
    markQuestionsAsSeen(questions.map((q) => q.id));
    match.questions = questions;
    match.state.status = 'playing';
    match.state.currentRound = 0;
    match.state.totalRounds = questions.length;
    match.state.players = match.state.players.map((p) => ({
      ...p,
      hasAnsweredCurrent: false,
      lastPoints: undefined,
      lastCorrect: undefined,
    }));
    match.state.activeRound = buildActiveRound(
      matchId,
      0,
      questions.length,
      questions[0],
      match.state.settings.durationSec,
      match.state.players.length
    );

    writeLocalMatch(match);
    return match.state;
  },

  async createInstantMatch(
    profile: PlayerProfile,
    mode: Exclude<GameMode, 'private'>,
    customSettings?: Partial<MatchSettings>
  ): Promise<string> {
    const isDaily = mode === 'daily';
    const isBR = mode === 'battle_royale';
    const isDuel = mode === 'duel_1v1';
    const isArena = mode === 'arena';

    const settings: MatchSettings = {
      categories: customSettings?.categories ?? [],
      types: customSettings?.types ?? [],
      totalRounds: isDaily ? 10 : isBR ? 10 : isDuel ? 7 : isArena ? 8 : customSettings?.totalRounds ?? 8,
      durationSec: isDaily ? 16 : isBR ? 13 : customSettings?.durationSec ?? 15,
      includeProcedural: customSettings?.includeProcedural ?? true,
      fillWithBots: isDuel || isArena || isBR,
    };

    const matchId = `local_${mode}_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    const lives = isBR ? 2 : 99;
    const players: MatchPlayer[] = [toMatchPlayer(profile, lives)];

    if (isDuel) {
      players.push(...createBots(1, matchId, lives, profile.eloRating));
    } else if (isArena) {
      players.push(...createBots(5, matchId, lives, profile.eloRating));
    } else if (isBR) {
      players.push(...createBots(9, matchId, lives, profile.eloRating));
    }

    const questions = isDaily
      ? getDailyChallengeQuestions(getTodayDateStr())
      : selectQuestionsForMatch(settings, matchId, getSeenQuestionHistory());
    if (!isDaily) {
      markQuestionsAsSeen(questions.map((q) => q.id));
    }

    const state: MatchState = {
      id: matchId,
      mode,
      hostId: profile.id,
      status: 'playing',
      settings,
      currentRound: 0,
      totalRounds: questions.length,
      players,
      activeRound: buildActiveRound(
        matchId,
        0,
        questions.length,
        questions[0],
        settings.durationSec,
        players.length
      ),
      reactions: [],
    };

    writeLocalMatch({ state, questions, answersByRound: {}, updatedAt: Date.now() });
    return matchId;
  },

  async getMatchState(matchId: string): Promise<MatchState | null> {
    const sb = getSupabaseClient();
    if (sb && !isLocalMatchId(matchId)) {
      const profile = useProfileStore.getState().profile;
      try {
        await ensureAndSyncProfile(profile);
      } catch {
        // continue read attempt if session already active
      }

      const [{ data: matchRow }, { data: playersRows }, { data: roundData }] = await Promise.all([
        sb.from('matches').select('*').eq('id', matchId).maybeSingle(),
        sb.from('match_players').select('*').eq('match_id', matchId).order('score', { ascending: false }),
        sb.rpc('get_active_round', { p_match_id: matchId }),
      ]);
      if (!matchRow) return null;

      const players: MatchPlayer[] = (playersRows || []).map((p: Record<string, unknown>) => ({
        playerId: String(p.player_id),
        username: String(p.username),
        avatarEmoji: String(p.avatar_emoji),
        avatarColor: String(p.avatar_color),
        isBot: Boolean(p.is_bot),
        score: Number(p.score),
        streak: Number(p.streak),
        bestStreak: Number(p.best_streak),
        lives: Number(p.lives),
        isEliminated: Boolean(p.is_eliminated),
        isReady: Boolean(p.is_ready),
        eloBefore: Number(p.elo_before),
        eloDelta: Number(p.elo_delta),
        rank: p.rank ? Number(p.rank) : undefined,
      }));

      let activeRound: ActiveRoundState | undefined;
      if (roundData) {
        const serverNow = roundData.serverNow ? new Date(roundData.serverNow).getTime() : Date.now();
        const clockOffset = Date.now() - serverNow;
        const startedAt = new Date(roundData.startedAt || serverNow).getTime() + clockOffset;
        const endsAt = new Date(roundData.endsAt || serverNow + 15000).getTime() + clockOffset;
        const revealed = Boolean(roundData.revealedAt);
        const revealedAt = roundData.revealedAt
          ? new Date(roundData.revealedAt).getTime() + clockOffset
          : undefined;

        let playerAnswers: RoundPlayerAnswer[] | undefined;
        if (revealed) {
          if (Array.isArray(roundData.playerAnswers)) {
            playerAnswers = (roundData.playerAnswers as Array<Record<string, unknown>>).map((row) => ({
              playerId: String(row.playerId),
              username: String(row.username || 'Joueur'),
              avatarEmoji: String(row.avatarEmoji || '⚡'),
              avatarColor: String(row.avatarColor || '#FF5A36'),
              answered: Boolean(row.answered),
              answer: (row.answer ?? undefined) as AnswerPayload | undefined,
              isCorrect: Boolean(row.isCorrect),
              accuracy: Number(row.accuracy || 0),
              pointsAwarded: Number(row.pointsAwarded || 0),
              responseTimeMs: Number(row.responseTimeMs || roundData.durationSec * 1000),
            }));
            const ansByPlayer = new Map(playerAnswers.map((a) => [a.playerId, a]));
            for (const p of players) {
              const a = ansByPlayer.get(p.playerId);
              p.lastPoints = a?.pointsAwarded ?? 0;
              p.lastCorrect = a?.isCorrect ?? false;
            }
          } else {
            const { data: ansRows } = await sb
              .from('round_answers')
              .select('player_id, answer_payload, is_correct, accuracy_score, points_awarded, response_time_ms')
              .eq('round_id', roundData.id);

            const byPlayer = new Map<string, Record<string, unknown>>();
            for (const row of ansRows || []) {
              byPlayer.set(String(row.player_id), row as Record<string, unknown>);
            }

            playerAnswers = players.map((p) => {
              const row = byPlayer.get(p.playerId);
              if (!row) {
                p.lastPoints = 0;
                p.lastCorrect = false;
                return {
                  playerId: p.playerId,
                  username: p.username,
                  avatarEmoji: p.avatarEmoji,
                  avatarColor: p.avatarColor,
                  answered: false,
                  isCorrect: false,
                  accuracy: 0,
                  pointsAwarded: 0,
                  responseTimeMs: roundData.durationSec * 1000,
                };
              }
              const pts = Number(row.points_awarded || 0);
              const ok = Boolean(row.is_correct);
              p.lastPoints = pts;
              p.lastCorrect = ok;
              return {
                playerId: p.playerId,
                username: p.username,
                avatarEmoji: p.avatarEmoji,
                avatarColor: p.avatarColor,
                answered: true,
                answer: row.answer_payload as AnswerPayload,
                isCorrect: ok,
                accuracy: Number(row.accuracy_score || 0),
                pointsAwarded: pts,
                responseTimeMs: Number(row.response_time_ms || 0),
              };
            });
          }
        }

        activeRound = {
          id: roundData.id,
          roundIndex: roundData.roundIndex,
          totalRounds: roundData.totalRounds,
          categoryId: roundData.categoryId,
          type: roundData.type,
          difficulty: roundData.difficulty,
          prompt: roundData.prompt,
          durationSec: roundData.durationSec,
          startedAt,
          endsAt,
          revealed,
          revealedAt,
          solution: roundData.solution ?? undefined,
          explanation: roundData.explanation ?? undefined,
          answeredCount: roundData.answeredCount ?? 0,
          activePlayersCount: roundData.activePlayersCount ?? players.length,
          playerAnswers,
        };
      }

      const rawSettings = (matchRow.settings || {}) as Record<string, unknown>;
      return {
        id: matchRow.id,
        mode: matchRow.mode,
        code: matchRow.code ?? undefined,
        hostId: matchRow.host_id,
        status: matchRow.status,
        settings: matchRow.settings as MatchSettings,
        currentRound: matchRow.current_round,
        totalRounds: matchRow.total_rounds,
        players,
        activeRound,
        rematchMatchId: typeof rawSettings.rematchMatchId === 'string' ? rawSettings.rematchMatchId : undefined,
        reactions: [],
      };
    }

    return readLocalMatch(matchId)?.state ?? null;
  },

  async submitAnswer(
    matchId: string,
    roundId: string,
    playerId: string,
    answer: AnswerPayload
  ): Promise<{ evaluation: AnswerEvaluation; state: MatchState | null }> {
    const sb = getSupabaseClient();
    if (sb && !isLocalMatchId(matchId)) {
      const { data, error } = await sb.rpc('submit_answer', {
        p_round_id: roundId,
        p_answer: answer,
      });
      if (error) throw new Error(error.message);
      await broadcastSupabaseSync(matchId, { reason: 'answer_submitted' });
      const state = await this.getMatchState(matchId);
      return {
        evaluation: {
          isCorrect: data.isCorrect,
          accuracy: data.accuracy,
          pointsAwarded: data.pointsAwarded,
          responseTimeMs: data.responseTimeMs,
          streak: data.streak,
        },
        state,
      };
    }

    const match = readLocalMatch(matchId);
    if (!match || !match.state.activeRound) {
      throw new Error('Manche introuvable');
    }
    const round = match.state.activeRound;
    const question = match.questions[round.roundIndex];
    const player = match.state.players.find((p) => p.playerId === playerId);
    if (!player || player.isEliminated) throw new Error('Joueur inactif');

    const roundAnswers = match.answersByRound[round.id] || {};
    if (roundAnswers[playerId]) {
      return { evaluation: roundAnswers[playerId], state: match.state };
    }

    const elapsedMs = Math.max(0, Date.now() - round.startedAt);
    const evaluation = evaluateAnswer({
      type: question.type,
      solution: question.solution,
      answer,
      responseTimeMs: elapsedMs,
      durationSec: round.durationSec,
      currentStreak: player.streak,
    });

    roundAnswers[playerId] = { ...evaluation, answer };
    match.answersByRound[round.id] = roundAnswers;

    player.score += evaluation.pointsAwarded;
    player.streak = evaluation.streak;
    player.bestStreak = Math.max(player.bestStreak, evaluation.streak);
    player.hasAnsweredCurrent = true;
    player.lastPoints = evaluation.pointsAwarded;
    player.lastCorrect = evaluation.isCorrect;

    if (match.state.mode === 'battle_royale' && !evaluation.isCorrect) {
      player.lives = Math.max(0, player.lives - 1);
      if (player.lives === 0) player.isEliminated = true;
    }

    round.answeredCount = Object.keys(roundAnswers).length;
    writeLocalMatch(match);
    return { evaluation, state: match.state };
  },

  simulateBotAnswerNow(matchId: string, botId: string): MatchState | null {
    if (!isLocalMatchId(matchId)) return null;
    const match = readLocalMatch(matchId);
    if (!match || !match.state.activeRound || match.state.activeRound.revealed) return null;
    const round = match.state.activeRound;
    const question = match.questions[round.roundIndex];
    const bot = match.state.players.find((p) => p.playerId === botId && p.isBot);
    if (!bot || bot.isEliminated) return match.state;

    const roundAnswers = match.answersByRound[round.id] || {};
    if (roundAnswers[botId]) return match.state;

    const sim = simulateBotRoundAnswer(bot, question, round.durationSec, `${matchId}_${round.roundIndex}`);
    roundAnswers[botId] = { ...sim.evaluation, answer: sim.answer };
    match.answersByRound[round.id] = roundAnswers;

    bot.score += sim.evaluation.pointsAwarded;
    bot.streak = sim.evaluation.streak;
    bot.bestStreak = Math.max(bot.bestStreak, sim.evaluation.streak);
    bot.hasAnsweredCurrent = true;
    bot.lastPoints = sim.evaluation.pointsAwarded;
    bot.lastCorrect = sim.evaluation.isCorrect;

    if (match.state.mode === 'battle_royale' && !sim.evaluation.isCorrect) {
      bot.lives = Math.max(0, bot.lives - 1);
      if (bot.lives === 0) bot.isEliminated = true;
    }

    round.answeredCount = Object.keys(roundAnswers).length;
    writeLocalMatch(match);
    return match.state;
  },

  async revealRound(matchId: string): Promise<MatchState | null> {
    const sb = getSupabaseClient();
    if (sb && !isLocalMatchId(matchId)) {
      const current = await this.getMatchState(matchId);
      if (current?.activeRound && !current.activeRound.revealed) {
        await sb.rpc('finalize_round', { p_round_id: current.activeRound.id });
        await broadcastSupabaseSync(matchId, { reason: 'round_revealed' });
      }
      return this.getMatchState(matchId);
    }

    const match = readLocalMatch(matchId);
    if (!match || !match.state.activeRound) return null;
    const round = match.state.activeRound;
    if (round.revealed) return match.state;

    const question = match.questions[round.roundIndex];
    const roundAnswers = match.answersByRound[round.id] || {};

    for (const p of match.state.players) {
      if (p.isBot && !p.isEliminated && !roundAnswers[p.playerId]) {
        const sim = simulateBotRoundAnswer(p, question, round.durationSec, `${matchId}_${round.roundIndex}`);
        roundAnswers[p.playerId] = { ...sim.evaluation, answer: sim.answer };
        p.score += sim.evaluation.pointsAwarded;
        p.streak = sim.evaluation.streak;
        p.bestStreak = Math.max(p.bestStreak, sim.evaluation.streak);
        p.hasAnsweredCurrent = true;
        p.lastPoints = sim.evaluation.pointsAwarded;
        p.lastCorrect = sim.evaluation.isCorrect;
        if (match.state.mode === 'battle_royale' && !sim.evaluation.isCorrect) {
          p.lives = Math.max(0, p.lives - 1);
          if (p.lives === 0) p.isEliminated = true;
        }
      } else if (!p.isBot && !p.isEliminated && !roundAnswers[p.playerId]) {
        p.streak = 0;
        p.lastPoints = 0;
        p.lastCorrect = false;
        if (match.state.mode === 'battle_royale') {
          p.lives = Math.max(0, p.lives - 1);
          if (p.lives === 0) p.isEliminated = true;
        }
      }
    }

    match.answersByRound[round.id] = roundAnswers;
    round.revealed = true;
    round.revealedAt = Date.now();
    round.solution = question.solution;
    round.explanation = question.explanation;
    round.answeredCount = Object.keys(roundAnswers).length;
    round.playerAnswers = match.state.players.map((p) => {
      const ans = roundAnswers[p.playerId];
      if (!ans) {
        return {
          playerId: p.playerId,
          username: p.username,
          avatarEmoji: p.avatarEmoji,
          avatarColor: p.avatarColor,
          answered: false,
          isCorrect: false,
          accuracy: 0,
          pointsAwarded: 0,
          responseTimeMs: round.durationSec * 1000,
        };
      }
      return {
        playerId: p.playerId,
        username: p.username,
        avatarEmoji: p.avatarEmoji,
        avatarColor: p.avatarColor,
        answered: true,
        answer: ans.answer,
        isCorrect: ans.isCorrect,
        accuracy: ans.accuracy,
        pointsAwarded: ans.pointsAwarded,
        responseTimeMs: ans.responseTimeMs,
      };
    });

    match.state.players.forEach((p) => {
      p.isReady = p.isBot;
    });

    match.state.players.sort((a, b) => {
      if (match.state.mode === 'battle_royale' && a.isEliminated !== b.isEliminated) {
        return a.isEliminated ? 1 : -1;
      }
      return b.score - a.score;
    });

    writeLocalMatch(match);
    return match.state;
  },

  async markRoundReady(matchId: string, roundId: string, playerId: string): Promise<MatchState | null> {
    const sb = getSupabaseClient();
    if (sb && !isLocalMatchId(matchId)) {
      const { error } = await sb.rpc('mark_round_ready', { p_round_id: roundId });
      if (error) {
        // Fallback si la migration 005 n'est pas encore appliquée : mise à jour directe is_ready
        await sb
          .from('match_players')
          .update({ is_ready: true })
          .eq('match_id', matchId)
          .eq('player_id', playerId);
      }
      await broadcastSupabaseSync(matchId, { reason: 'player_ready' });
      return this.getMatchState(matchId);
    }

    const match = readLocalMatch(matchId);
    if (!match || !match.state.activeRound || match.state.activeRound.id !== roundId) return null;
    const player = match.state.players.find((p) => p.playerId === playerId);
    if (player) {
      player.isReady = true;
    }
    const humans = match.state.players.filter((p) => !p.isBot);
    const allHumansReady = humans.length > 0 && humans.every((p) => p.isReady);
    writeLocalMatch(match);

    if (allHumansReady) {
      return this.nextRound(matchId, match.state.activeRound.roundIndex);
    }
    return match.state;
  },

  async rematchMatch(matchId: string, profile: PlayerProfile): Promise<string> {
    const sb = getSupabaseClient();
    if (sb && !isLocalMatchId(matchId)) {
      await ensureAndSyncProfile(profile);
      const { data, error } = await sb.rpc('rematch_match', { p_match_id: matchId });
      if (error || !data?.matchId) {
        throw new Error(
          error?.message ||
            'Impossible de lancer la revanche. Exécutez la migration 005_rematch_and_intermission_ready.sql dans Supabase.'
        );
      }
      await broadcastSupabaseSync(matchId, { reason: 'rematch', rematchMatchId: data.matchId });
      return String(data.matchId);
    }

    const oldMatch = readLocalMatch(matchId);
    if (!oldMatch) {
      return this.createInstantMatch(profile, 'solo');
    }

    if (oldMatch.state.rematchMatchId) {
      return oldMatch.state.rematchMatchId;
    }

    const mode = oldMatch.state.mode;
    const newCode = mode === 'private' ? randomRoomCode() : undefined;
    const newMatchId =
      mode === 'private'
        ? `room_${newCode}`
        : `local_${mode}_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    const lives = mode === 'battle_royale' ? 2 : 99;

    const resetPlayers: MatchPlayer[] = oldMatch.state.players.map((p) => ({
      ...p,
      score: 0,
      streak: 0,
      bestStreak: 0,
      lives,
      isEliminated: false,
      isReady: true,
      eloDelta: 0,
      rank: undefined,
      hasAnsweredCurrent: false,
      lastPoints: undefined,
      lastCorrect: undefined,
    }));

    const questions = selectQuestionsForMatch(
      oldMatch.state.settings,
      `${newMatchId}_${Date.now()}`,
      getSeenQuestionHistory()
    );
    markQuestionsAsSeen(questions.map((q) => q.id));

    const newState: MatchState = {
      id: newMatchId,
      mode,
      code: newCode,
      hostId: oldMatch.state.hostId,
      status: 'playing',
      settings: oldMatch.state.settings,
      currentRound: 0,
      totalRounds: questions.length,
      players: resetPlayers,
      activeRound: buildActiveRound(
        newMatchId,
        0,
        questions.length,
        questions[0],
        oldMatch.state.settings.durationSec,
        resetPlayers.length
      ),
      reactions: [],
    };

    writeLocalMatch({ state: newState, questions, answersByRound: {}, updatedAt: Date.now() });

    oldMatch.state.rematchMatchId = newMatchId;
    writeLocalMatch(oldMatch);

    return newMatchId;
  },

  async nextRound(matchId: string, expectedRoundIndex?: number): Promise<MatchState | null> {
    const sb = getSupabaseClient();
    if (sb && !isLocalMatchId(matchId)) {
      if (expectedRoundIndex !== undefined) {
        const { data: row } = await sb
          .from('matches')
          .select('current_round, status')
          .eq('id', matchId)
          .maybeSingle();
        if (!row || row.status !== 'playing' || row.current_round !== expectedRoundIndex) {
          return this.getMatchState(matchId);
        }
      }
      const { error } = await sb.rpc('advance_match', {
        p_match_id: matchId,
        ...(expectedRoundIndex !== undefined ? { p_expected_round: expectedRoundIndex } : {}),
      });
      if (error && expectedRoundIndex !== undefined) {
        // Fallback rétro-compatible si la signature à 1 argument est encore en base
        await sb.rpc('advance_match', { p_match_id: matchId });
      }
      await broadcastSupabaseSync(matchId, { reason: 'next_round' });
      return this.getMatchState(matchId);
    }

    const match = readLocalMatch(matchId);
    if (!match) return null;
    if (expectedRoundIndex !== undefined && match.state.currentRound !== expectedRoundIndex) {
      return match.state;
    }

    const nextIdx = match.state.currentRound + 1;
    const alivePlayers = match.state.players.filter((p) => !p.isEliminated);
    const shouldEndBR = match.state.mode === 'battle_royale' && alivePlayers.length <= 1;

    if (nextIdx >= match.questions.length || shouldEndBR) {
      match.state.status = 'finished';
      match.state.players.sort((a, b) => {
        if (match.state.mode === 'battle_royale' && a.isEliminated !== b.isEliminated) {
          return a.isEliminated ? 1 : -1;
        }
        return b.score - a.score;
      });
      const rankedModes: GameMode[] = ['duel_1v1', 'arena', 'battle_royale'];
      match.state.players.forEach((p, idx) => {
        p.rank = idx + 1;
        p.eloDelta = rankedModes.includes(match.state.mode)
          ? computeEloDelta(idx + 1, match.state.players.length)
          : 0;
      });
      writeLocalMatch(match);
      return match.state;
    }

    match.state.currentRound = nextIdx;
    match.state.players = match.state.players.map((p) => ({
      ...p,
      hasAnsweredCurrent: false,
      isReady: false,
      lastPoints: undefined,
      lastCorrect: undefined,
    }));
    match.state.activeRound = buildActiveRound(
      matchId,
      nextIdx,
      match.questions.length,
      match.questions[nextIdx],
      match.state.settings.durationSec,
      alivePlayers.length
    );

    writeLocalMatch(match);
    return match.state;
  },

  sendReaction(matchId: string, player: PlayerProfile, emoji: string): void {
    const match = readLocalMatch(matchId);
    if (match) {
      match.state.reactions = [
        ...match.state.reactions.slice(-6),
        { id: `${Date.now()}_${Math.random()}`, playerId: player.id, username: player.username, emoji, ts: Date.now() },
      ];
      writeLocalMatch(match);
    }
    const sb = getSupabaseClient();
    if (sb && !isLocalMatchId(matchId)) {
      const existing = sb.getChannels().find((ch) => ch.topic === `realtime:match:${matchId}`);
      existing?.send({
        type: 'broadcast',
        event: 'reaction',
        payload: { id: `${Date.now()}_${Math.random()}`, playerId: player.id, username: player.username, emoji, ts: Date.now() },
      });
    }
  },

  subscribeToMatch(matchId: string, onUpdate: (state: MatchState) => void): () => void {
    const cleanups: Array<() => void> = [];

    if (typeof window !== 'undefined' && isLocalMatchId(matchId)) {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(CHANNEL_NAME);
        bc.onmessage = (ev) => {
          if (ev.data?.type === 'match_update' && ev.data?.matchId === matchId) {
            onUpdate(ev.data.state as MatchState);
          }
        };
        cleanups.push(() => bc.close());
      }
      const onStorage = (ev: StorageEvent) => {
        if (ev.key === `${LOCAL_MATCH_PREFIX}${matchId}` && ev.newValue) {
          try {
            const parsed = JSON.parse(ev.newValue) as StoredLocalMatch;
            onUpdate(parsed.state);
          } catch {
            // ignore
          }
        }
      };
      window.addEventListener('storage', onStorage);
      cleanups.push(() => window.removeEventListener('storage', onStorage));
    }

    const sb = getSupabaseClient();
    if (sb && !isLocalMatchId(matchId)) {
      let reactionsBuf: MatchState['reactions'] = [];
      const refresh = async () => {
        const fresh = await this.getMatchState(matchId);
        if (fresh) {
          onUpdate({ ...fresh, reactions: reactionsBuf });
        }
      };

      const channel = sb
        .channel(`match:${matchId}`)
        .on('broadcast', { event: 'sync' }, () => {
          refresh();
        })
        .on('broadcast', { event: 'reaction' }, ({ payload }) => {
          if (payload) {
            reactionsBuf = [...reactionsBuf.slice(-6), payload as MatchState['reactions'][number]];
            refresh();
          }
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` }, () => {
          refresh();
        })
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'match_players', filter: `match_id=eq.${matchId}` },
          () => {
            refresh();
          }
        )
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'round_answers', filter: `match_id=eq.${matchId}` },
          () => {
            refresh();
          }
        )
        .subscribe();

      // Filet de sécurité temps réel (reconnexion réseau mobile 4G/Wi-Fi)
      const pollId = window.setInterval(refresh, 2500);

      cleanups.push(() => {
        window.clearInterval(pollId);
        sb.removeChannel(channel);
      });
    }

    return () => cleanups.forEach((fn) => fn());
  },
};
