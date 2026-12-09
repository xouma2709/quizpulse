import type { MatchSettings, QuestionRecord } from '@/types/game';
import { CORE_QUESTIONS } from './question-bank-core';
import { SPECIAL_QUESTIONS } from './question-bank-special';
import { createSeededRng, generateProceduralBatch } from './procedural';

export const CURATED_QUESTIONS: QuestionRecord[] = [...CORE_QUESTIONS, ...SPECIAL_QUESTIONS];

export function selectQuestionsForMatch(settings: MatchSettings, seed: string): QuestionRecord[] {
  const rng = createSeededRng(seed);
  const wantCategories = new Set(settings.categories);
  const wantTypes = new Set(settings.types);

  let pool = CURATED_QUESTIONS.filter((q) => {
    const catOk = wantCategories.size === 0 || wantCategories.has(q.categoryId);
    const typeOk = wantTypes.size === 0 || wantTypes.has(q.type);
    return catOk && typeOk;
  });

  // Ajout de questions procédurales Maths & Logique si autorisé
  const allowProcedural =
    settings.includeProcedural &&
    (wantCategories.size === 0 || wantCategories.has('maths') || wantCategories.has('logique'));

  if (allowProcedural) {
    const procCount = Math.max(4, Math.ceil(settings.totalRounds * 0.35));
    const proc = generateProceduralBatch(seed, procCount).filter((q) => {
      const catOk = wantCategories.size === 0 || wantCategories.has(q.categoryId);
      const typeOk = wantTypes.size === 0 || wantTypes.has(q.type);
      return catOk && typeOk;
    });
    pool = [...pool, ...proc];
  }

  // Fallback si les filtres combinés étaient trop restrictifs
  if (pool.length === 0) {
    pool = [...CURATED_QUESTIONS];
  }

  // Mélange déterministe (Fisher-Yates)
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // Sélection favorisant la diversité de catégories et de mécaniques d'une manche à l'autre
  const chosen: QuestionRecord[] = [];
  const usedIds = new Set<string>();

  while (chosen.length < settings.totalRounds && usedIds.size < shuffled.length) {
    const last = chosen[chosen.length - 1];
    // Cherche d'abord une question d'une autre catégorie ET d'une autre mécanique
    let next = shuffled.find(
      (q) => !usedIds.has(q.id) && (!last || (q.categoryId !== last.categoryId && q.type !== last.type))
    );
    if (!next) {
      next = shuffled.find((q) => !usedIds.has(q.id) && (!last || q.categoryId !== last.categoryId));
    }
    if (!next) {
      next = shuffled.find((q) => !usedIds.has(q.id));
    }
    if (!next) break;
    usedIds.add(next.id);
    chosen.push(next);
  }

  // Si besoin de plus de manches que la banque filtrée, complète avec du procédural
  let extraIdx = 0;
  while (chosen.length < settings.totalRounds) {
    const extra = generateProceduralBatch(`${seed}_extra_${extraIdx++}`, 1)[0];
    chosen.push(extra);
  }

  return chosen;
}

/** Retourne toujours exactement les mêmes 10 questions variées pour une date donnée (YYYY-MM-DD). */
export function getDailyChallengeQuestions(dateStr: string): QuestionRecord[] {
  return selectQuestionsForMatch(
    {
      categories: [],
      types: [],
      totalRounds: 10,
      durationSec: 16,
      includeProcedural: true,
    },
    `quizpulse_daily_${dateStr}`
  );
}

export function getTodayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}
