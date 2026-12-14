import type { MatchSettings, QuestionRecord } from '@/types/game';
import { ALL_CURATED_QUESTIONS } from './questions';
import { createSeededRng, generateProceduralBatch } from './procedural';

export const CURATED_QUESTIONS: QuestionRecord[] = ALL_CURATED_QUESTIONS;

const SEEN_STORAGE_KEY = 'quizpulse_seen_questions_v1';
const MAX_SEEN_HISTORY = 1150;

/** Lit l'historique ordonné (du plus ancien au plus récent) des questions déjà jouées sur cet appareil */
export function getSeenQuestionHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Enregistre les questions jouées pour éviter qu'elles ne retombent avant d'avoir parcouru toute la banque */
export function markQuestionsAsSeen(ids: string[]): void {
  if (typeof window === 'undefined' || ids.length === 0) return;
  try {
    const existing = getSeenQuestionHistory().filter((id) => !ids.includes(id));
    const merged = [...existing, ...ids.filter((id) => !id.startsWith('proc_'))];
    const trimmed = merged.slice(-MAX_SEEN_HISTORY);
    localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors
  }
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function selectQuestionsForMatch(
  settings: MatchSettings,
  seed: string,
  seenHistory: string[] = []
): QuestionRecord[] {
  const rng = createSeededRng(seed);
  const wantCategories = new Set(settings.categories);
  const wantTypes = new Set(settings.types);

  let pool = CURATED_QUESTIONS.filter((q) => {
    const catOk = wantCategories.size === 0 || wantCategories.has(q.categoryId);
    const typeOk = wantTypes.size === 0 || wantTypes.has(q.type);
    return catOk && typeOk;
  });

  // Ajout de questions procédurales Maths & Logique (toujours uniques grâce au seed)
  const allowProcedural =
    settings.includeProcedural &&
    (wantCategories.size === 0 || wantCategories.has('maths') || wantCategories.has('logique'));

  if (allowProcedural) {
    const procCount = Math.max(2, Math.ceil(settings.totalRounds * 0.2));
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

  // Anti-répétition stricte :
  // 1) Toutes les questions JAMAIS vues mélangées aléatoirement
  // 2) Seulement si épuisées, les questions déjà vues triées de la plus ancienne à la plus récente
  const seenRank = new Map<string, number>();
  seenHistory.forEach((id, idx) => seenRank.set(id, idx));

  const unseen = shuffleWithRng(
    pool.filter((q) => !seenRank.has(q.id)),
    rng
  );
  const seenOldestFirst = pool
    .filter((q) => seenRank.has(q.id))
    .sort((a, b) => (seenRank.get(a.id) ?? 0) - (seenRank.get(b.id) ?? 0));

  const orderedPool = [...unseen, ...seenOldestFirst];

  // Sélection variée en évitant d'enchaîner 2 fois la même catégorie (sans forcer les petites mécaniques en boucle)
  const chosen: QuestionRecord[] = [];
  const usedIds = new Set<string>();

  while (chosen.length < settings.totalRounds && usedIds.size < orderedPool.length) {
    const last = chosen[chosen.length - 1];
    // On cherche dans les 40 prochaines candidates (priorité aux non-vues) une catégorie différente de la précédente
    const windowSlice = orderedPool.filter((q) => !usedIds.has(q.id)).slice(0, 40);
    let next = windowSlice.find((q) => !last || q.categoryId !== last.categoryId);
    if (!next) {
      next = windowSlice[0];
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
