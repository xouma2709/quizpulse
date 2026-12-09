'use client';

import type {
  ActiveRoundState,
  AnswerPayload,
  GeoPinPrompt,
  GeoPinSolution,
  McqPrompt,
  McqSolution,
  OrderingPrompt,
  OrderingSolution,
  QuickInputPrompt,
  QuickInputSolution,
  SliderEstimatePrompt,
  SliderEstimateSolution,
  TrueFalsePrompt,
  TrueFalseSolution,
  VisualLogicPrompt,
  VisualLogicSolution,
} from '@/types/game';
import { McqQuestion } from './McqQuestion';
import { TrueFalseQuestion } from './TrueFalseQuestion';
import { QuickInputQuestion } from './QuickInputQuestion';
import { SliderEstimateQuestion } from './SliderEstimateQuestion';
import { OrderingQuestion } from './OrderingQuestion';
import { GeoPinMapQuestion } from './GeoPinMapQuestion';
import { VisualLogicQuestion } from './VisualLogicQuestion';

interface Props {
  round: ActiveRoundState;
  disabled: boolean;
  submittedAnswer?: AnswerPayload;
  onSubmit: (answer: AnswerPayload) => void;
}

export function QuestionRenderer({ round, disabled, submittedAnswer, onSubmit }: Props) {
  switch (round.type) {
    case 'mcq':
      return (
        <McqQuestion
          key={round.id}
          prompt={round.prompt as McqPrompt}
          solution={round.solution as McqSolution | undefined}
          revealed={round.revealed}
          disabled={disabled}
          submittedAnswer={submittedAnswer}
          onSubmit={onSubmit}
        />
      );
    case 'true_false':
      return (
        <TrueFalseQuestion
          key={round.id}
          prompt={round.prompt as TrueFalsePrompt}
          solution={round.solution as TrueFalseSolution | undefined}
          revealed={round.revealed}
          disabled={disabled}
          submittedAnswer={submittedAnswer}
          onSubmit={onSubmit}
        />
      );
    case 'quick_input':
      return (
        <QuickInputQuestion
          key={round.id}
          prompt={round.prompt as QuickInputPrompt}
          solution={round.solution as QuickInputSolution | undefined}
          revealed={round.revealed}
          disabled={disabled}
          submittedAnswer={submittedAnswer}
          onSubmit={onSubmit}
        />
      );
    case 'slider_estimate':
      return (
        <SliderEstimateQuestion
          key={round.id}
          prompt={round.prompt as SliderEstimatePrompt}
          solution={round.solution as SliderEstimateSolution | undefined}
          revealed={round.revealed}
          disabled={disabled}
          submittedAnswer={submittedAnswer}
          onSubmit={onSubmit}
        />
      );
    case 'ordering':
      return (
        <OrderingQuestion
          key={round.id}
          prompt={round.prompt as OrderingPrompt}
          solution={round.solution as OrderingSolution | undefined}
          revealed={round.revealed}
          disabled={disabled}
          submittedAnswer={submittedAnswer}
          onSubmit={onSubmit}
        />
      );
    case 'geo_pin':
      return (
        <GeoPinMapQuestion
          key={round.id}
          prompt={round.prompt as GeoPinPrompt}
          solution={round.solution as GeoPinSolution | undefined}
          revealed={round.revealed}
          disabled={disabled}
          submittedAnswer={submittedAnswer}
          onSubmit={onSubmit}
        />
      );
    case 'visual_logic':
      return (
        <VisualLogicQuestion
          key={round.id}
          prompt={round.prompt as VisualLogicPrompt}
          solution={round.solution as VisualLogicSolution | undefined}
          revealed={round.revealed}
          disabled={disabled}
          submittedAnswer={submittedAnswer}
          onSubmit={onSubmit}
        />
      );
  }
}
