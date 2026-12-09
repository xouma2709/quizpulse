'use client';

import { useState } from 'react';
import type { AnswerPayload, SliderEstimatePrompt, SliderEstimateSolution } from '@/types/game';
import { Target } from 'lucide-react';
import { sound } from '@/lib/sound';

interface Props {
  prompt: SliderEstimatePrompt;
  solution?: SliderEstimateSolution;
  revealed: boolean;
  disabled: boolean;
  submittedAnswer?: AnswerPayload;
  onSubmit: (answer: AnswerPayload) => void;
}

export function SliderEstimateQuestion({ prompt, solution, revealed, disabled, submittedAnswer, onSubmit }: Props) {
  const midpoint = Math.round(((prompt.min + prompt.max) / 2) / prompt.step) * prompt.step;
  const [val, setVal] = useState<number>(midpoint);

  const submittedVal =
    submittedAnswer && submittedAnswer.type === 'slider_estimate' ? submittedAnswer.value : null;
  const displayVal = submittedVal ?? val;
  const locked = disabled || revealed || submittedVal !== null;

  const pct = ((displayVal - prompt.min) / Math.max(1, prompt.max - prompt.min)) * 100;
  const targetPct = solution
    ? ((solution.target - prompt.min) / Math.max(1, prompt.max - prompt.min)) * 100
    : null;

  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      <div className="surface-card rounded-3xl p-5">
        <span className="mb-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
          <Target className="h-3.5 w-3.5" /> Estimation au plus juste
        </span>
        <h2 className="font-display text-xl font-bold leading-snug text-slate-50">
          {prompt.question}
        </h2>
      </div>

      <div className="surface-card flex flex-col items-center rounded-3xl px-5 py-6">
        <div className="font-display text-5xl font-bold text-[#FF5A36]">
          {displayVal.toLocaleString('fr-FR')}
          {prompt.unit && <span className="ml-1.5 text-2xl text-slate-300">{prompt.unit}</span>}
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Glissez le curseur entre {prompt.min.toLocaleString('fr-FR')} et {prompt.max.toLocaleString('fr-FR')}
          {prompt.unit ? ` ${prompt.unit}` : ''}
        </p>

        <div className="relative mt-7 w-full">
          <input
            type="range"
            min={prompt.min}
            max={prompt.max}
            step={prompt.step}
            value={displayVal}
            disabled={locked}
            onChange={(e) => setVal(Number(e.target.value))}
            className="pulse-slider"
            aria-label="Votre estimation"
          />

          {/* Marqueur de la vraie valeur à la révélation */}
          {revealed && solution && targetPct !== null && (
            <div
              className="pointer-events-none absolute -top-9 flex -translate-x-1/2 flex-col items-center"
              style={{ left: `${Math.max(4, Math.min(96, targetPct))}%` }}
            >
              <span className="rounded-lg bg-emerald-500 px-2 py-0.5 font-display text-xs font-bold text-slate-950 shadow-lg whitespace-nowrap">
                {solution.target.toLocaleString('fr-FR')} {prompt.unit}
              </span>
              <div className="h-3 w-0.5 bg-emerald-400" />
            </div>
          )}

          {/* Marqueur de la position joueur */}
          {revealed && (
            <div
              className="pointer-events-none absolute top-4 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#FF5A36]"
              style={{ left: `${Math.max(2, Math.min(98, pct))}%` }}
            />
          )}

          <div className="mt-2.5 flex justify-between text-xs font-semibold text-slate-400">
            <span>
              {prompt.min.toLocaleString('fr-FR')} {prompt.unit}
            </span>
            <span>
              {prompt.max.toLocaleString('fr-FR')} {prompt.unit}
            </span>
          </div>
        </div>

        {revealed && solution && (
          <div className="mt-4 w-full rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-center text-sm text-emerald-200">
            Cible exacte :{' '}
            <strong className="font-display text-base text-white">
              {solution.target.toLocaleString('fr-FR')} {prompt.unit}
            </strong>
            {submittedVal !== null && (
              <span className="ml-2 text-xs text-emerald-300">
                (écart : {Math.abs(submittedVal - solution.target).toLocaleString('fr-FR')} {prompt.unit})
              </span>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={locked}
        onClick={() => {
          sound.tap();
          onSubmit({ type: 'slider_estimate', value: val });
        }}
        className="btn-tactile flex h-14 w-full items-center justify-center rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-lg font-bold text-white disabled:opacity-45"
      >
        {submittedVal !== null ? 'Estimation enregistrée !' : `Verrouiller ${val.toLocaleString('fr-FR')} ${prompt.unit}`}
      </button>
    </div>
  );
}
