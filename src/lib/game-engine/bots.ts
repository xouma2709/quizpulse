import type { AnswerPayload, MatchPlayer, QuestionRecord, SolutionPayload } from '@/types/game';
import { createSeededRng } from './procedural';
import { evaluateAnswer } from './scoring';

const BOT_PROFILES = [
  { username: 'NéoPulse', emoji: '🦊', color: '#FF5A36', skill: 0.72 },
  { username: 'LunaQuiz', emoji: '🦉', color: '#0EA5E9', skill: 0.78 },
  { username: 'Kylian_99', emoji: '🚀', color: '#10B981', skill: 0.65 },
  { username: 'MayaGéo', emoji: '🌍', color: '#14B8A6', skill: 0.81 },
  { username: 'AlexCiné', emoji: '🎬', color: '#EF4444', skill: 0.68 },
  { username: 'SoraMath', emoji: '🧠', color: '#F59E0B', skill: 0.84 },
  { username: 'LéoFlash', emoji: '⚡', color: '#3B82F6', skill: 0.60 },
  { username: 'ChloéPop', emoji: '🌟', color: '#F97316', skill: 0.74 },
  { username: 'TarekBR', emoji: '🦁', color: '#D97706', skill: 0.76 },
  { username: 'YukiZen', emoji: '🐼', color: '#06B6D4', skill: 0.70 },
  { username: 'InèsLogic', emoji: '🎯', color: '#22C55E', skill: 0.79 },
];

export function createBots(count: number, seed: string, lives = 2, baseElo = 1000): MatchPlayer[] {
  const rng = createSeededRng(`bots_${seed}`);
  const pool = [...BOT_PROFILES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length)).map((b, idx) => ({
    playerId: `bot_${seed}_${idx}`,
    username: b.username,
    avatarEmoji: b.emoji,
    avatarColor: b.color,
    isBot: true,
    score: 0,
    streak: 0,
    bestStreak: 0,
    lives,
    isEliminated: false,
    isReady: true,
    eloBefore: Math.round(baseElo + (rng() - 0.5) * 140),
    eloDelta: 0,
  }));
}

export function simulateBotRoundAnswer(
  bot: MatchPlayer,
  question: QuestionRecord,
  durationSec: number,
  seed: string
) {
  const rng = createSeededRng(`bot_ans_${seed}_${bot.playerId}_${question.id}`);
  const profile = BOT_PROFILES.find((b) => b.username === bot.username);
  const baseSkill = profile?.skill ?? 0.7;
  // Plus la difficulté est élevée, plus la probabilité de réussite baisse légèrement
  const successProb = Math.max(0.28, Math.min(0.92, baseSkill - (question.difficulty - 2) * 0.1));
  const willSucceed = rng() < successProb;
  const responseTimeMs = Math.round((0.18 + rng() * 0.62) * durationSec * 1000);

  let answer: AnswerPayload;
  const sol: SolutionPayload = question.solution;

  switch (question.type) {
    case 'mcq':
    case 'visual_logic': {
      const correctIdx = (sol as { correctIndex: number }).correctIndex;
      const choiceIndex = willSucceed ? correctIdx : (correctIdx + 1 + Math.floor(rng() * 3)) % 4;
      answer = { type: question.type, choiceIndex };
      break;
    }
    case 'true_false': {
      const correctBool = (sol as { correctBoolean: boolean }).correctBoolean;
      answer = { type: 'true_false', value: willSucceed ? correctBool : !correctBool };
      break;
    }
    case 'quick_input': {
      const accepted = (sol as { acceptedAnswers: string[] }).acceptedAnswers[0];
      answer = { type: 'quick_input', text: willSucceed ? accepted : 'inconnu' };
      break;
    }
    case 'slider_estimate': {
      const s = sol as { target: number; tolerance: number };
      const spread = willSucceed ? s.tolerance * 0.45 : s.tolerance * 1.4;
      const value = Math.round(s.target + (rng() * 2 - 1) * spread);
      answer = { type: 'slider_estimate', value };
      break;
    }
    case 'ordering': {
      const order = [...(sol as { correctOrder: string[] }).correctOrder];
      if (!willSucceed && order.length >= 2) {
        [order[0], order[order.length - 1]] = [order[order.length - 1], order[0]];
        if (order.length >= 4) [order[1], order[2]] = [order[2], order[1]];
      }
      answer = { type: 'ordering', order };
      break;
    }
    case 'geo_pin': {
      const g = sol as { lat: number; lng: number };
      const degSpread = willSucceed ? 6 : 38;
      answer = {
        type: 'geo_pin',
        lat: Math.max(-75, Math.min(75, g.lat + (rng() * 2 - 1) * degSpread)),
        lng: Math.max(-175, Math.min(175, g.lng + (rng() * 2 - 1) * degSpread)),
      };
      break;
    }
  }

  const evaluation = evaluateAnswer({
    type: question.type,
    solution: question.solution,
    answer,
    responseTimeMs,
    durationSec,
    currentStreak: bot.streak,
  });

  return { answer, evaluation, delayMs: responseTimeMs };
}
