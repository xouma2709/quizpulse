import { describe, expect, it } from 'vitest';
import { computeEloDelta, evaluateAnswer, haversineKm, normalizeText } from './scoring';
import { generateLogicSequence, generateMathQuickInput, generateVisualMatrix } from './procedural';
import { CURATED_QUESTIONS, getDailyChallengeQuestions, selectQuestionsForMatch } from './question-bank';
import { CATEGORIES } from './categories';

describe('QuizPulse Game Engine — Scoring polymorphe (7 mécaniques)', () => {
  it('normalise les accents et la casse en français', () => {
    expect(normalizeText('Poséidon !')).toBe('poseidon');
    expect(normalizeText('  Égypte  ')).toBe('egypte');
  });

  it('calcule correctement la distance Haversine Paris–Tokyo', () => {
    const dist = haversineKm(48.8566, 2.3522, 35.6762, 139.6503);
    expect(dist).toBeGreaterThan(9500);
    expect(dist).toBeLessThan(9900);
  });

  it('note QCM et Vrai/Faux avec bonus de vitesse et série', () => {
    const fast = evaluateAnswer({
      type: 'mcq',
      solution: { correctIndex: 2 },
      answer: { type: 'mcq', choiceIndex: 2 },
      responseTimeMs: 1500,
      durationSec: 15,
      currentStreak: 2,
    });
    expect(fast.isCorrect).toBe(true);
    expect(fast.streak).toBe(3);
    expect(fast.pointsAwarded).toBeGreaterThan(950);

    const wrong = evaluateAnswer({
      type: 'true_false',
      solution: { correctBoolean: true },
      answer: { type: 'true_false', value: false },
      responseTimeMs: 2000,
      durationSec: 10,
      currentStreak: 4,
    });
    expect(wrong.isCorrect).toBe(false);
    expect(wrong.streak).toBe(0);
    expect(wrong.pointsAwarded).toBe(0);
  });

  it('accepte une légère faute de frappe (Levenshtein <= 1) en saisie rapide', () => {
    const res = evaluateAnswer({
      type: 'quick_input',
      solution: { acceptedAnswers: ['poseidon'], displayAnswer: 'Poséidon' },
      answer: { type: 'quick_input', text: 'posseidon' },
      responseTimeMs: 4000,
      durationSec: 15,
      currentStreak: 0,
    });
    expect(res.isCorrect).toBe(true);
  });

  it('attribue des points proportionnels pour le curseur et la carte GeoPin', () => {
    const slider = evaluateAnswer({
      type: 'slider_estimate',
      solution: { target: 1993, tolerance: 8 },
      answer: { type: 'slider_estimate', value: 1995 },
      responseTimeMs: 5000,
      durationSec: 15,
      currentStreak: 0,
    });
    expect(slider.isCorrect).toBe(true);
    expect(slider.accuracy).toBe(0.75);

    const geo = evaluateAnswer({
      type: 'geo_pin',
      solution: { lat: 48.8566, lng: 2.3522, placeName: 'Paris', maxRadiusKm: 2000 },
      answer: { type: 'geo_pin', lat: 49.0, lng: 2.5 },
      responseTimeMs: 5000,
      durationSec: 15,
      currentStreak: 0,
    });
    expect(geo.isCorrect).toBe(true);
    expect(geo.distanceKm).toBeLessThan(30);
    expect(geo.accuracy).toBeGreaterThan(0.95);
  });

  it('évalue la remise en ordre', () => {
    const perfect = evaluateAnswer({
      type: 'ordering',
      solution: { correctOrder: ['a', 'b', 'c', 'd'] },
      answer: { type: 'ordering', order: ['a', 'b', 'c', 'd'] },
      responseTimeMs: 6000,
      durationSec: 15,
      currentStreak: 0,
    });
    expect(perfect.isCorrect).toBe(true);
    expect(perfect.accuracy).toBe(1);
  });

  it('calcule un delta ELO cohérent selon le rang', () => {
    expect(computeEloDelta(1, 2)).toBeGreaterThan(0);
    expect(computeEloDelta(2, 2)).toBeLessThan(0);
    expect(computeEloDelta(1, 10)).toBeGreaterThan(computeEloDelta(5, 10));
  });
});

import { ORIGINAL_600_QUESTIONS } from './questions/original';

describe('Générateur procédural & Banque de questions', () => {
  it('couvre les 12 catégories avec 100 questions uniques chacune (1 200 total) et les 7 mécaniques', () => {
    const counts = new Map<string, number>();
    const ids = new Set<string>();
    for (const q of CURATED_QUESTIONS) {
      ids.add(q.id);
      counts.set(q.categoryId, (counts.get(q.categoryId) ?? 0) + 1);
    }
    expect(CURATED_QUESTIONS.length).toBeGreaterThanOrEqual(1200);
    expect(ids.size).toBe(CURATED_QUESTIONS.length);
    for (const cat of CATEGORIES) {
      expect(counts.get(cat.id), `Catégorie ${cat.id}`).toBeGreaterThanOrEqual(100);
    }
    const types = new Set(CURATED_QUESTIONS.map((q) => q.type));
    expect(types.size).toBe(7);
  });

  it('valide les 600 nouvelles questions originales (0 QCM, 0 Vrai/Faux, structure & données 100% cohérentes)', () => {
    expect(ORIGINAL_600_QUESTIONS.length).toBe(600);
    const catCounts = new Map<string, number>();
    for (const q of ORIGINAL_600_QUESTIONS) {
      expect(q.type).not.toBe('mcq');
      expect(q.type).not.toBe('true_false');
      catCounts.set(q.categoryId, (catCounts.get(q.categoryId) ?? 0) + 1);

      if (q.type === 'slider_estimate') {
        const p = q.prompt as { min: number; max: number; step: number };
        const s = q.solution as { target: number; tolerance: number };
        expect(s.target, q.id).toBeGreaterThanOrEqual(p.min);
        expect(s.target, q.id).toBeLessThanOrEqual(p.max);
        expect(p.step, q.id).toBeGreaterThan(0);
        expect(s.tolerance, q.id).toBeGreaterThan(0);
      } else if (q.type === 'ordering') {
        const p = q.prompt as { items: Array<{ id: string }> };
        const s = q.solution as { correctOrder: string[]; labelsByValue?: Record<string, string> };
        const itemIds = p.items.map((it) => it.id).sort();
        expect([...s.correctOrder].sort(), q.id).toEqual(itemIds);
        expect(itemIds.length, q.id).toBe(4);
      } else if (q.type === 'geo_pin') {
        const s = q.solution as { lat: number; lng: number; maxRadiusKm: number };
        expect(s.lat, q.id).toBeGreaterThanOrEqual(-90);
        expect(s.lat, q.id).toBeLessThanOrEqual(90);
        expect(s.lng, q.id).toBeGreaterThanOrEqual(-180);
        expect(s.lng, q.id).toBeLessThanOrEqual(180);
      } else if (q.type === 'quick_input') {
        const s = q.solution as { acceptedAnswers: string[]; displayAnswer: string };
        expect(s.acceptedAnswers.length, q.id).toBeGreaterThan(0);
        expect(s.displayAnswer.length, q.id).toBeGreaterThan(0);
      } else if (q.type === 'visual_logic') {
        const p = q.prompt as { choices: string[] };
        const s = q.solution as { correctIndex: number };
        expect(p.choices.length, q.id).toBe(4);
        expect(s.correctIndex, q.id).toBeGreaterThanOrEqual(0);
        expect(s.correctIndex, q.id).toBeLessThanOrEqual(3);
      }
    }
    for (const cat of CATEGORIES) {
      expect(catCounts.get(cat.id), `Originales ${cat.id}`).toBe(50);
    }
  });

  it('génère des questions procédurales déterministes (même seed = même question)', () => {
    const m1 = generateMathQuickInput('match_42', 3);
    const m2 = generateMathQuickInput('match_42', 3);
    expect(m1).toEqual(m2);

    const l1 = generateLogicSequence('match_42', 2);
    const l2 = generateLogicSequence('match_42', 2);
    expect(l1).toEqual(l2);

    const mat1 = generateVisualMatrix('match_42', 3);
    const mat2 = generateVisualMatrix('match_42', 3);
    expect(mat1).toEqual(mat2);
  });

  it('produit toujours les mêmes 10 questions pour un Défi Quotidien donné', () => {
    const d1 = getDailyChallengeQuestions('2026-12-09');
    const d2 = getDailyChallengeQuestions('2026-12-09');
    expect(d1).toHaveLength(10);
    expect(d1.map((q) => q.id)).toEqual(d2.map((q) => q.id));
  });

  it('respecte les filtres de catégorie et de mécanique', () => {
    const geoMaps = selectQuestionsForMatch(
      { categories: ['geographie'], types: ['geo_pin'], totalRounds: 5, durationSec: 15, includeProcedural: false },
      'seed_geo'
    );
    expect(geoMaps).toHaveLength(5);
    expect(geoMaps.every((q) => q.categoryId === 'geographie' && q.type === 'geo_pin')).toBe(true);
  });

  it('ne répète aucune question sur 10 parties consécutives de 10 questions', () => {
    const seen: string[] = [];
    const seenSet = new Set<string>();
    for (let game = 0; game < 10; game++) {
      const qs = selectQuestionsForMatch(
        { categories: [], types: [], totalRounds: 10, durationSec: 15, includeProcedural: false },
        `match_rot_${game}`,
        seen
      );
      expect(qs).toHaveLength(10);
      for (const q of qs) {
        expect(seenSet.has(q.id)).toBe(false);
        seenSet.add(q.id);
        seen.push(q.id);
      }
    }
    expect(seenSet.size).toBe(100);
  });
});
