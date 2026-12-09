'use client';

import type { AnswerPayload, VisualAsset, VisualLogicPrompt, VisualLogicSolution } from '@/types/game';
import { Check, X } from 'lucide-react';
import { sound } from '@/lib/sound';

const LETTERS = ['A', 'B', 'C', 'D'];

interface Props {
  prompt: VisualLogicPrompt;
  solution?: VisualLogicSolution;
  revealed: boolean;
  disabled: boolean;
  submittedAnswer?: AnswerPayload;
  onSubmit: (answer: AnswerPayload) => void;
}

function renderShape(shape: string, color: string) {
  switch (shape) {
    case 'circle':
      return <circle cx="24" cy="24" r="14" fill={color} />;
    case 'square':
      return <rect x="10" y="10" width="28" height="28" rx="5" fill={color} />;
    case 'triangle':
      return <polygon points="24,8 40,38 8,38" fill={color} />;
    case 'diamond':
      return <polygon points="24,6 41,24 24,42 7,24" fill={color} />;
    case 'missing':
      return (
        <text x="24" y="31" textAnchor="middle" fill="#FF5A36" fontSize="22" fontWeight="800">
          ?
        </text>
      );
    default:
      return <circle cx="24" cy="24" r="12" fill={color} />;
  }
}

function VisualDisplay({ visual }: { visual: VisualAsset }) {
  if (visual.kind === 'flag') {
    const [c1, c2, c3] = visual.colors;
    return (
      <div className="mx-auto my-2 flex justify-center">
        <svg viewBox="0 0 180 112" className="h-28 w-44 rounded-xl border border-white/15 shadow-lg">
          {visual.orientation === 'vertical' && (
            <>
              <rect x="0" y="0" width="60" height="112" fill={c1} />
              <rect x="60" y="0" width="60" height="112" fill={c2} />
              <rect x="120" y="0" width="60" height="112" fill={c3 || c1} />
            </>
          )}
          {visual.orientation === 'horizontal' && (
            <>
              <rect x="0" y="0" width="180" height="37.5" fill={c1} />
              <rect x="0" y="37.5" width="180" height="37.5" fill={c2} />
              <rect x="0" y="75" width="180" height="37.5" fill={c3 || c1} />
            </>
          )}
          {visual.orientation === 'circle' && (
            <>
              <rect width="180" height="112" fill={c1} />
              <circle cx="90" cy="56" r="30" fill={c2} />
            </>
          )}
          {visual.orientation === 'cross' && (
            <>
              <rect width="180" height="112" fill={c1} />
              <rect x="76" y="22" width="28" height="68" fill={c2} />
              <rect x="56" y="42" width="68" height="28" fill={c2} />
            </>
          )}
          {visual.orientation === 'nordic' && (
            <>
              <rect width="180" height="112" fill={c1} />
              <rect x="52" y="0" width="22" height="112" fill={c2} />
              <rect x="0" y="45" width="180" height="22" fill={c2} />
            </>
          )}
        </svg>
      </div>
    );
  }

  if (visual.kind === 'emoji_rebus') {
    return (
      <div className="my-2 flex flex-col items-center rounded-2xl border border-white/10 bg-[#121822] px-4 py-4">
        <span className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-amber-400">
          {visual.tag}
        </span>
        <div className="text-4xl tracking-widest sm:text-5xl">{visual.emojis}</div>
      </div>
    );
  }

  if (visual.kind === 'sequence_cards') {
    return (
      <div className="my-2 flex flex-wrap items-center justify-center gap-2">
        {visual.tokens.map((tok, i) => (
          <div
            key={i}
            className={`font-display flex h-12 min-w-11 items-center justify-center rounded-xl border px-2.5 text-lg font-bold ${
              tok === '?'
                ? 'border-[#FF5A36] bg-[#FF5A36]/20 text-[#FF5A36]'
                : 'border-white/15 bg-[#121822] text-slate-100'
            }`}
          >
            {tok}
          </div>
        ))}
      </div>
    );
  }

  // pattern_matrix 3x3
  return (
    <div className="mx-auto my-1 grid w-fit grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-[#111722] p-2.5">
      {visual.cells.map((cell, i) => (
        <div
          key={i}
          className={`flex h-12 w-12 items-center justify-center rounded-xl border ${
            cell.shape === 'missing'
              ? 'border-dashed border-[#FF5A36] bg-[#FF5A36]/15'
              : 'border-white/10 bg-[#1B2331]'
          }`}
        >
          <svg viewBox="0 0 48 48" className="h-9 w-9">
            {renderShape(cell.shape, cell.color)}
          </svg>
        </div>
      ))}
    </div>
  );
}

export function VisualLogicQuestion({ prompt, solution, revealed, disabled, submittedAnswer, onSubmit }: Props) {
  const pickedIndex =
    submittedAnswer && submittedAnswer.type === 'visual_logic' ? submittedAnswer.choiceIndex : null;

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="surface-card rounded-3xl p-4">
        <h2 className="font-display mb-2 text-center text-lg font-bold leading-snug text-slate-50">
          {prompt.question}
        </h2>
        <VisualDisplay visual={prompt.visual} />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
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
            stateStyle = 'bg-[#151B24]/60 border-white/5 border-b-[#0B0F17] text-slate-500 opacity-65';
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={disabled || revealed}
              onClick={() => {
                sound.tap();
                onSubmit({ type: 'visual_logic', choiceIndex: idx });
              }}
              className={`btn-tactile flex min-h-16 items-center gap-2.5 rounded-2xl border border-b-4 px-3 py-2.5 text-left font-semibold ${stateStyle}`}
            >
              <span
                className={`font-display flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                  isCorrect
                    ? 'bg-emerald-500 text-slate-950'
                    : isWrongPick
                    ? 'bg-red-500 text-white'
                    : isPicked
                    ? 'bg-[#FF5A36] text-white'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                {isCorrect ? <Check className="h-3.5 w-3.5" /> : isWrongPick ? <X className="h-3.5 w-3.5" /> : LETTERS[idx]}
              </span>
              <span className="flex-1 text-sm leading-tight">{choice}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
