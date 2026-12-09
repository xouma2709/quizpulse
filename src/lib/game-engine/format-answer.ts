import type {
  AnswerPayload,
  GeoPinSolution,
  McqPrompt,
  McqSolution,
  OrderingPrompt,
  OrderingSolution,
  PromptPayload,
  QuestionType,
  QuickInputSolution,
  SliderEstimatePrompt,
  SliderEstimateSolution,
  SolutionPayload,
  TrueFalseSolution,
  VisualLogicPrompt,
  VisualLogicSolution,
} from '@/types/game';
import { haversineKm } from './scoring';

const LETTERS = ['A', 'B', 'C', 'D'];

export function formatCorrectAnswer(
  type: QuestionType,
  prompt: PromptPayload,
  solution?: SolutionPayload
): string {
  if (!solution) return '—';

  switch (type) {
    case 'mcq': {
      const p = prompt as McqPrompt;
      const s = solution as McqSolution;
      const text = p.choices[s.correctIndex] ?? '';
      return `${LETTERS[s.correctIndex] ?? ''} • ${text}`;
    }
    case 'visual_logic': {
      const p = prompt as VisualLogicPrompt;
      const s = solution as VisualLogicSolution;
      const text = p.choices[s.correctIndex] ?? '';
      return `${LETTERS[s.correctIndex] ?? ''} • ${text}`;
    }
    case 'true_false': {
      const s = solution as TrueFalseSolution;
      return s.correctBoolean ? 'VRAI' : 'FAUX';
    }
    case 'quick_input': {
      const s = solution as QuickInputSolution;
      return s.displayAnswer || s.acceptedAnswers[0] || '—';
    }
    case 'slider_estimate': {
      const p = prompt as SliderEstimatePrompt;
      const s = solution as SliderEstimateSolution;
      return `${s.target.toLocaleString('fr-FR')}${p.unit ? ' ' + p.unit : ''}`;
    }
    case 'ordering': {
      const p = prompt as OrderingPrompt;
      const s = solution as OrderingSolution;
      return s.correctOrder
        .map((id) => {
          const item = p.items.find((it) => it.id === id);
          const val = s.labelsByValue?.[id];
          return item ? (val ? `${item.label} (${val})` : item.label) : id;
        })
        .join(' → ');
    }
    case 'geo_pin': {
      const s = solution as GeoPinSolution;
      return `📍 ${s.placeName}`;
    }
  }
}

export function formatPlayerAnswer(
  type: QuestionType,
  prompt: PromptPayload,
  solution: SolutionPayload | undefined,
  answer: AnswerPayload | undefined
): string {
  if (!answer) return 'Pas répondu';

  switch (type) {
    case 'mcq': {
      const p = prompt as McqPrompt;
      if (answer.type === 'mcq') {
        const text = p.choices[answer.choiceIndex] ?? '';
        return `${LETTERS[answer.choiceIndex] ?? ''} • ${text}`;
      }
      return 'Répondu';
    }
    case 'visual_logic': {
      const p = prompt as VisualLogicPrompt;
      if (answer.type === 'visual_logic' || answer.type === 'mcq') {
        const text = p.choices[answer.choiceIndex] ?? '';
        return `${LETTERS[answer.choiceIndex] ?? ''} • ${text}`;
      }
      return 'Répondu';
    }
    case 'true_false': {
      if (answer.type === 'true_false') {
        return answer.value ? 'VRAI' : 'FAUX';
      }
      return 'Répondu';
    }
    case 'quick_input': {
      if (answer.type === 'quick_input') {
        return answer.text.trim() || 'Vide';
      }
      return 'Répondu';
    }
    case 'slider_estimate': {
      const p = prompt as SliderEstimatePrompt;
      const s = solution as SliderEstimateSolution | undefined;
      if (answer.type === 'slider_estimate') {
        const base = `${answer.value.toLocaleString('fr-FR')}${p.unit ? ' ' + p.unit : ''}`;
        if (s) {
          const diff = Math.abs(answer.value - s.target);
          return diff === 0 ? `${base} (Exact !)` : `${base} (écart ${diff.toLocaleString('fr-FR')})`;
        }
        return base;
      }
      return 'Répondu';
    }
    case 'ordering': {
      const s = solution as OrderingSolution | undefined;
      if (answer.type === 'ordering' && s) {
        let exact = 0;
        for (let i = 0; i < s.correctOrder.length; i++) {
          if (answer.order[i] === s.correctOrder[i]) exact++;
        }
        return `${exact}/${s.correctOrder.length} bien placés`;
      }
      return 'Ordre soumis';
    }
    case 'geo_pin': {
      const s = solution as GeoPinSolution | undefined;
      if (answer.type === 'geo_pin' && s) {
        const dist = Math.round(haversineKm(answer.lat, answer.lng, s.lat, s.lng));
        return `À ${dist.toLocaleString('fr-FR')} km`;
      }
      return 'Pin posé';
    }
  }
}
