'use client';

import type { AnswerPayload, TrueFalsePrompt, TrueFalseSolution } from '@/types/game';
import { CheckCircle2, XCircle } from 'lucide-react';
import { sound } from '@/lib/sound';

interface Props {
  prompt: TrueFalsePrompt;
  solution?: TrueFalseSolution;
  revealed: boolean;
  disabled: boolean;
  submittedAnswer?: AnswerPayload;
  onSubmit: (answer: AnswerPayload) => void;
}

export function TrueFalseQuestion({ prompt, solution, revealed, disabled, submittedAnswer, onSubmit }: Props) {
  const picked =
    submittedAnswer && submittedAnswer.type === 'true_false' ? submittedAnswer.value : null;

  const buttons = [
    { value: true, label: 'VRAI', icon: CheckCircle2, base: 'emerald' as const },
    { value: false, label: 'FAUX', icon: XCircle, base: 'red' as const },
  ];

  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <div className="surface-card flex flex-1 flex-col justify-center rounded-3xl p-6 text-center">
        <span className="mx-auto mb-3 rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
          Manche Éclair • Vrai ou Faux
        </span>
        <h2 className="font-display text-2xl font-bold leading-snug text-slate-50">
          {prompt.statement}
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-3.5">
        {buttons.map(({ value, label, icon: Icon, base }) => {
          const isPicked = picked === value;
          const isCorrect = revealed && solution?.correctBoolean === value;
          const isWrong = revealed && isPicked && solution?.correctBoolean !== value;

          let cls =
            base === 'emerald'
              ? 'bg-emerald-600/20 border-emerald-500/40 border-b-emerald-800 text-emerald-200 hover:bg-emerald-600/30'
              : 'bg-red-600/20 border-red-500/40 border-b-red-900 text-red-200 hover:bg-red-600/30';

          if (isCorrect) {
            cls = 'bg-emerald-500 border-emerald-300 border-b-emerald-700 text-slate-950 scale-[1.02]';
          } else if (isWrong) {
            cls = 'bg-red-500 border-red-300 border-b-red-800 text-white';
          } else if (isPicked && !revealed) {
            cls =
              base === 'emerald'
                ? 'bg-emerald-500 border-emerald-300 border-b-emerald-700 text-slate-950'
                : 'bg-red-500 border-red-300 border-b-red-800 text-white';
          } else if (revealed) {
            cls = 'bg-[#151B24] border-white/5 border-b-[#0B0F17] text-slate-500 opacity-50';
          }

          return (
            <button
              key={label}
              type="button"
              disabled={disabled || revealed}
              onClick={() => {
                sound.tap();
                onSubmit({ type: 'true_false', value });
              }}
              className={`btn-tactile flex h-32 flex-col items-center justify-center gap-2 rounded-3xl border border-b-4 font-display text-xl font-bold tracking-wide ${cls}`}
            >
              <Icon className="h-9 w-9" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
