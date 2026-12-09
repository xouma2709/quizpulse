'use client';

import type { AnswerPayload, McqPrompt, McqSolution } from '@/types/game';
import { Check, X } from 'lucide-react';
import { sound } from '@/lib/sound';

const LETTERS = ['A', 'B', 'C', 'D'];

interface Props {
  prompt: McqPrompt;
  solution?: McqSolution;
  revealed: boolean;
  disabled: boolean;
  submittedAnswer?: AnswerPayload;
  onSubmit: (answer: AnswerPayload) => void;
}

export function McqQuestion({ prompt, solution, revealed, disabled, submittedAnswer, onSubmit }: Props) {
  const pickedIndex =
    submittedAnswer && submittedAnswer.type === 'mcq' ? submittedAnswer.choiceIndex : null;

  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      <div className="surface-card rounded-3xl p-5">
        {prompt.visualEmoji && (
          <div className="mb-3 text-4xl" aria-hidden>
            {prompt.visualEmoji}
          </div>
        )}
        <h2 className="font-display text-xl font-bold leading-snug text-slate-50 sm:text-2xl">
          {prompt.question}
        </h2>
        {prompt.subtitle && <p className="mt-2 text-sm text-slate-400">{prompt.subtitle}</p>}
      </div>

      <div className="grid grid-cols-1 gap-3">
        {prompt.choices.map((choice, idx) => {
          const isPicked = pickedIndex === idx;
          const isCorrect = revealed && solution?.correctIndex === idx;
          const isWrongPick = revealed && isPicked && solution?.correctIndex !== idx;

          let stateStyle =
            'bg-[#1C2431] border-white/10 border-b-[#0B0F17] text-slate-100 hover:bg-[#232E3F]';
          if (isCorrect) {
            stateStyle = 'bg-emerald-500/20 border-emerald-400 border-b-emerald-600 text-emerald-100';
          } else if (isWrongPick) {
            stateStyle = 'bg-red-500/20 border-red-400 border-b-red-700 text-red-100';
          } else if (isPicked && !revealed) {
            stateStyle = 'bg-[#FF5A36]/20 border-[#FF5A36] border-b-[#C73717] text-white';
          } else if (revealed) {
            stateStyle = 'bg-[#151B24]/60 border-white/5 border-b-[#0B0F17] text-slate-500 opacity-70';
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={disabled || revealed}
              onClick={() => {
                sound.tap();
                onSubmit({ type: 'mcq', choiceIndex: idx });
              }}
              className={`btn-tactile flex w-full items-center gap-3.5 rounded-2xl border border-b-4 px-4 py-3.5 text-left font-semibold ${stateStyle}`}
            >
              <span
                className={`font-display flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                  isCorrect
                    ? 'bg-emerald-500 text-slate-950'
                    : isWrongPick
                    ? 'bg-red-500 text-white'
                    : isPicked
                    ? 'bg-[#FF5A36] text-white'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                {isCorrect ? <Check className="h-4 w-4" /> : isWrongPick ? <X className="h-4 w-4" /> : LETTERS[idx]}
              </span>
              <span className="flex-1 text-[15px] leading-snug">{choice}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
