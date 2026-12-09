import type {
  AnswerEvaluation,
  AnswerPayload,
  GeoPinSolution,
  McqSolution,
  OrderingSolution,
  QuestionType,
  QuickInputSolution,
  SliderEstimateSolution,
  SolutionPayload,
  TrueFalseSolution,
  VisualLogicSolution,
} from '@/types/game';

export function normalizeText(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const matrix: number[][] = Array.from({ length: b.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      const cost = a[j - 1] === b[i - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[b.length][a.length];
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

export function evaluateAnswer(params: {
  type: QuestionType;
  solution: SolutionPayload;
  answer: AnswerPayload;
  responseTimeMs: number;
  durationSec: number;
  currentStreak: number;
}): AnswerEvaluation {
  const { type, solution, answer, durationSec, currentStreak } = params;
  const durationMs = Math.max(1000, durationSec * 1000);
  const responseTimeMs = Math.max(0, Math.min(durationMs, Math.round(params.responseTimeMs)));
  const speedRatio = Math.max(0, Math.min(1, 1 - responseTimeMs / durationMs));

  let isCorrect = false;
  let accuracy = 0;
  let distanceKm: number | undefined;
  let deltaValue: number | undefined;

  switch (type) {
    case 'mcq':
    case 'visual_logic': {
      const sol = solution as McqSolution | VisualLogicSolution;
      if (answer.type === 'mcq' || answer.type === 'visual_logic') {
        if (answer.choiceIndex === sol.correctIndex) {
          isCorrect = true;
          accuracy = 1;
        }
      }
      break;
    }

    case 'true_false': {
      const sol = solution as TrueFalseSolution;
      if (answer.type === 'true_false' && answer.value === sol.correctBoolean) {
        isCorrect = true;
        accuracy = 1;
      }
      break;
    }

    case 'quick_input': {
      const sol = solution as QuickInputSolution;
      if (answer.type === 'quick_input') {
        const userNorm = normalizeText(answer.text);
        if (userNorm.length > 0) {
          for (const accepted of sol.acceptedAnswers) {
            const accNorm = normalizeText(accepted);
            if (userNorm === accNorm || (accNorm.length >= 5 && levenshtein(userNorm, accNorm) <= 1)) {
              isCorrect = true;
              accuracy = 1;
              break;
            }
          }
        }
      }
      break;
    }

    case 'slider_estimate': {
      const sol = solution as SliderEstimateSolution;
      if (answer.type === 'slider_estimate') {
        deltaValue = Math.abs(answer.value - sol.target);
        const tolerance = Math.max(1, sol.tolerance);
        accuracy = Math.max(0, 1 - deltaValue / tolerance);
        isCorrect = accuracy >= 0.45;
      }
      break;
    }

    case 'ordering': {
      const sol = solution as OrderingSolution;
      if (answer.type === 'ordering' && answer.order.length === sol.correctOrder.length) {
        let matches = 0;
        for (let i = 0; i < sol.correctOrder.length; i++) {
          if (answer.order[i] === sol.correctOrder[i]) matches++;
        }
        accuracy = matches / sol.correctOrder.length;
        isCorrect = accuracy >= 0.5;
      }
      break;
    }

    case 'geo_pin': {
      const sol = solution as GeoPinSolution;
      if (answer.type === 'geo_pin') {
        distanceKm = Math.round(haversineKm(answer.lat, answer.lng, sol.lat, sol.lng));
        const maxRadius = Math.max(200, sol.maxRadiusKm);
        accuracy = Math.max(0, 1 - distanceKm / maxRadius);
        isCorrect = accuracy >= 0.4;
      }
      break;
    }
  }

  let streak = 0;
  let pointsAwarded = 0;
  if (isCorrect) {
    streak = currentStreak + 1;
    const basePts = 500 * accuracy;
    const speedBonus = 500 * accuracy * speedRatio;
    const comboBonus = Math.min(250, (streak - 1) * 50);
    pointsAwarded = Math.round(basePts + speedBonus + comboBonus);
  } else {
    streak = 0;
    pointsAwarded = Math.round(200 * accuracy);
  }

  return {
    isCorrect,
    accuracy: Number(accuracy.toFixed(4)),
    pointsAwarded,
    responseTimeMs,
    streak,
    distanceKm,
    deltaValue,
  };
}

export function computeEloDelta(rank: number, totalPlayers: number): number {
  if (totalPlayers <= 1) return 0;
  const perf = (totalPlayers - rank) / (totalPlayers - 1); // 1 for 1st, 0 for last
  return Math.round((perf - 0.5) * 44);
}
