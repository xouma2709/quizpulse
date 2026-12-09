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
} from '@/types/game';
import { createBots, simulateBotRoundAnswer } from './game-engine/bots';
import { getDailyChallengeQuestions, getTodayDateStr, selectQuestionsForMatch } from './game-engine/question-bank';
import { computeEloDelta, evaluateAnswer } from './game-engine/scoring';
import { getSupabaseClient } from './supabase/client';

interface StoredLocalMatch {
  state: MatchState;
  questions: QuestionRecord[];
  answersByRound: Record<string, Record<string, AnswerEvaluation & { answer: AnswerPayload }>>;
  updatedAt: number;
}

const LOCAL_MATCH_PREFIX = 'quizpulse_match_';
const CHANNEL_NAME = 'quizpulse_realtime_bus';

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
  const effectiveDuration = q.type === 'true_false' ? Math.min(durationSec, 10) : durationSec;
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
 * - Utilise Supabase Realtime + Postgres RPC dès que NEXT_PUBLIC_SUPABASE_URL est configuré
 * - Sinon, exécute un moteur local complet avec synchronisation multi-onglets (BroadcastChannel) + bots calibrés
 */
export const gameService = {
  async createPrivateRoom(profile: PlayerProfile, settings: MatchSettings): Promise<{ matchId: string; code: string }> {
    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb.rpc('create_private_room', { p_settings: settings });
      if (!error && data) {
        return { matchId: data.matchId, code: data.code };
      }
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
    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb.rpc('join_room_by_code', { p_code: code });
      if (!error && data) {
        return { matchId: data.matchId, code: data.code };
      }
    }

    const found = readLocalMatchByCode(code);
    if (!found) {
      throw new Error('Salle introuvable. Vérifiez le code à 6 caractères (ou créez une salle dans cet onglet).');
    }

    if (!found.state.players.some((p) => p.playerId === profile.id)) {
      found.state.players.push(toMatchPlayer(profile, 2));
      writeLocalMatch(found);
    }
    return { matchId: found.state.id, code: found.state.code || code.toUpperCase() };
  },

  async addBotsToRoom(matchId: string, count = 2): Promise<MatchState | null> {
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
    if (sb && !matchId.startsWith('room_') && !matchId.startsWith('local_')) {
      const { error } = await sb.rpc('start_match', { p_match_id: matchId });
      if (!error) return this.getMatchState(matchId);
    }

    const match = readLocalMatch(matchId);
    if (!match) return null;
    if (match.state.status === 'playing') return match.state;

    const questions = selectQuestionsForMatch(match.state.settings, `${matchId}_${Date.now()}`);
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
      : selectQuestionsForMatch(settings, matchId);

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
    if (sb && !matchId.startsWith('room_') && !matchId.startsWith('local_')) {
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
        activeRound = {
          id: roundData.id,
          roundIndex: roundData.roundIndex,
          totalRounds: roundData.totalRounds,
          categoryId: roundData.categoryId,
          type: roundData.type,
          difficulty: roundData.difficulty,
          prompt: roundData.prompt,
          durationSec: roundData.durationSec,
          startedAt: new Date(roundData.startedAt || Date.now()).getTime(),
          endsAt: new Date(roundData.endsAt || Date.now() + 15000).getTime(),
          revealed: Boolean(roundData.revealedAt),
          solution: roundData.solution ?? undefined,
          explanation: roundData.explanation ?? undefined,
          answeredCount: roundData.answeredCount ?? 0,
          activePlayersCount: roundData.activePlayersCount ?? players.length,
        };
      }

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
    if (sb && !matchId.startsWith('room_') && !matchId.startsWith('local_')) {
      const { data, error } = await sb.rpc('submit_answer', {
        p_round_id: roundId,
        p_answer: answer,
      });
      if (error) throw new Error(error.message);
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

  /** Simule la réponse d'un bot sur la manche courante (en mode local ou remplissage) */
  simulateBotAnswerNow(matchId: string, botId: string): MatchState | null {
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
    if (sb && !matchId.startsWith('room_') && !matchId.startsWith('local_')) {
      const current = await this.getMatchState(matchId);
      if (current?.activeRound) {
        await sb.rpc('finalize_round', { p_round_id: current.activeRound.id });
      }
      return this.getMatchState(matchId);
    }

    const match = readLocalMatch(matchId);
    if (!match || !match.state.activeRound) return null;
    const round = match.state.activeRound;
    if (round.revealed) return match.state;

    const question = match.questions[round.roundIndex];
    const roundAnswers = match.answersByRound[round.id] || {};

    // S'assure que tous les bots encore vivants ont répondu avant révélation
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
        // Joueur humain n'ayant pas répondu à temps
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
    round.solution = question.solution;
    round.explanation = question.explanation;
    round.answeredCount = Object.keys(roundAnswers).length;

    // Trie les joueurs par statut vivant puis score décroissant
    match.state.players.sort((a, b) => {
      if (match.state.mode === 'battle_royale' && a.isEliminated !== b.isEliminated) {
        return a.isEliminated ? 1 : -1;
      }
      return b.score - a.score;
    });

    writeLocalMatch(match);
    return match.state;
  },

  async nextRound(matchId: string): Promise<MatchState | null> {
    const sb = getSupabaseClient();
    if (sb && !matchId.startsWith('room_') && !matchId.startsWith('local_')) {
      await sb.rpc('advance_match', { p_match_id: matchId });
      return this.getMatchState(matchId);
    }

    const match = readLocalMatch(matchId);
    if (!match) return null;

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
    if (sb && !matchId.startsWith('room_') && !matchId.startsWith('local_')) {
      sb.channel(`match:${matchId}`).send({
        type: 'broadcast',
        event: 'reaction',
        payload: { playerId: player.id, username: player.username, emoji, ts: Date.now() },
      });
    }
  },

  subscribeToMatch(matchId: string, onUpdate: (state: MatchState) => void): () => void {
    const cleanups: Array<() => void> = [];

    // 1. Synchro locale temps réel multi-onglets (BroadcastChannel + storage event)
    if (typeof window !== 'undefined') {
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

    // 2. Synchro Supabase Realtime (Postgres Changes + Broadcast)
    const sb = getSupabaseClient();
    if (sb && !matchId.startsWith('room_') && !matchId.startsWith('local_')) {
      const channel = sb
        .channel(`match:${matchId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` }, async () => {
          const fresh = await this.getMatchState(matchId);
          if (fresh) onUpdate(fresh);
        })
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'match_players', filter: `match_id=eq.${matchId}` },
          async () => {
            const fresh = await this.getMatchState(matchId);
            if (fresh) onUpdate(fresh);
          }
        )
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'round_answers', filter: `match_id=eq.${matchId}` },
          async () => {
            const fresh = await this.getMatchState(matchId);
            if (fresh) onUpdate(fresh);
          }
        )
        .subscribe();

      cleanups.push(() => {
        sb.removeChannel(channel);
      });
    }

    return () => cleanups.forEach((fn) => fn());
  },
};
