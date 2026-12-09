import type { CategoryId, OrderingItem, QuestionRecord, VisualAsset } from '@/types/game';

export const mcq = (
  id: string,
  categoryId: CategoryId,
  difficulty: 1 | 2 | 3 | 4 | 5,
  question: string,
  choices: [string, string, string, string],
  correctIndex: number,
  explanation: string
): QuestionRecord => ({
  id,
  categoryId,
  type: 'mcq',
  difficulty,
  prompt: { question, choices },
  solution: { correctIndex },
  explanation,
});

export const tf = (
  id: string,
  categoryId: CategoryId,
  difficulty: 1 | 2 | 3 | 4 | 5,
  statement: string,
  correctBoolean: boolean,
  explanation: string
): QuestionRecord => ({
  id,
  categoryId,
  type: 'true_false',
  difficulty,
  prompt: { statement },
  solution: { correctBoolean },
  explanation,
});

export const input = (
  id: string,
  categoryId: CategoryId,
  difficulty: 1 | 2 | 3 | 4 | 5,
  question: string,
  inputMode: 'numeric' | 'text',
  acceptedAnswers: string[],
  displayAnswer: string,
  explanation: string,
  unit?: string
): QuestionRecord => ({
  id,
  categoryId,
  type: 'quick_input',
  difficulty,
  prompt: { question, inputMode, unit },
  solution: { acceptedAnswers, displayAnswer },
  explanation,
});

export const slider = (
  id: string,
  categoryId: CategoryId,
  difficulty: 1 | 2 | 3 | 4 | 5,
  question: string,
  min: number,
  max: number,
  step: number,
  unit: string,
  target: number,
  tolerance: number,
  explanation: string
): QuestionRecord => ({
  id,
  categoryId,
  type: 'slider_estimate',
  difficulty,
  prompt: { question, min, max, step, unit },
  solution: { target, tolerance },
  explanation,
});

export const order = (
  id: string,
  categoryId: CategoryId,
  difficulty: 1 | 2 | 3 | 4 | 5,
  question: string,
  directionLabel: string,
  items: OrderingItem[],
  correctOrder: string[],
  labelsByValue: Record<string, string>,
  explanation: string
): QuestionRecord => ({
  id,
  categoryId,
  type: 'ordering',
  difficulty,
  prompt: { question, directionLabel, items },
  solution: { correctOrder, labelsByValue },
  explanation,
});

export const geo = (
  id: string,
  categoryId: CategoryId,
  difficulty: 1 | 2 | 3 | 4 | 5,
  question: string,
  lat: number,
  lng: number,
  placeName: string,
  maxRadiusKm: number,
  explanation: string,
  hint?: string
): QuestionRecord => ({
  id,
  categoryId,
  type: 'geo_pin',
  difficulty,
  prompt: { question, region: 'world', hint },
  solution: { lat, lng, placeName, maxRadiusKm },
  explanation,
});

export const visual = (
  id: string,
  categoryId: CategoryId,
  difficulty: 1 | 2 | 3 | 4 | 5,
  question: string,
  asset: VisualAsset,
  choices: [string, string, string, string],
  correctIndex: number,
  explanation: string
): QuestionRecord => ({
  id,
  categoryId,
  type: 'visual_logic',
  difficulty,
  prompt: { question, visual: asset, choices },
  solution: { correctIndex },
  explanation,
});
