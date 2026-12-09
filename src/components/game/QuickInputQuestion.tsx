'use client';

import { useState } from 'react';
import type { AnswerPayload, QuickInputPrompt, QuickInputSolution } from '@/types/game';
import { Delete, SendHorizontal } from 'lucide-react';
import { sound } from '@/lib/sound';

interface Props {
  prompt: QuickInputPrompt;
  solution?: QuickInputSolution;
  revealed: boolean;
  disabled: boolean;
  submittedAnswer?: AnswerPayload;
  onSubmit: (answer: AnswerPayload) => void;
}

const NUMPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '-', '0', 'BACK'];

export function QuickInputQuestion({ prompt, solution, revealed, disabled, submittedAnswer, onSubmit }: Props) {
  const [value, setValue] = useState('');
  const submittedText =
    submittedAnswer && submittedAnswer.type === 'quick_input' ? submittedAnswer.text : null;
  const locked = disabled || revealed || submittedText !== null;

  const handleConfirm = () => {
    const trimmed = value.trim();
    if (!trimmed || locked) return;
    sound.tap();
    onSubmit({ type: 'quick_input', text: trimmed });
  };

  const handlePadPress = (key: string) => {
    if (locked) return;
    sound.tap();
    if (key === 'BACK') {
      setValue((prev) => prev.slice(0, -1));
    } else if (key === '-') {
      setValue((prev) => (prev.startsWith('-') ? prev.slice(1) : prev.length === 0 ? '-' : prev));
    } else if (value.length < 10) {
      setValue((prev) => prev + key);
    }
  };

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="surface-card rounded-3xl p-5">
        <span className="mb-2 inline-block rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-sky-300">
          {prompt.inputMode === 'numeric' ? 'Calcul / Chiffre exact' : 'Réponse directe'}
        </span>
        <h2 className="font-display text-xl font-bold leading-snug text-slate-50">
          {prompt.question}
        </h2>
        {prompt.hint && <p className="mt-1.5 text-xs text-slate-400">Indice : {prompt.hint}</p>}
      </div>

      {/* Affichage de la saisie & solution */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between rounded-2xl border border-white/15 bg-[#151B24] px-4 py-3.5">
          {prompt.inputMode === 'numeric' ? (
            <div className="flex w-full items-baseline justify-between">
              <span className="font-display text-3xl font-bold tracking-wider text-white">
                {submittedText ?? (value || <span className="text-slate-600">?</span>)}
              </span>
              {prompt.unit && <span className="text-sm font-semibold text-slate-400">{prompt.unit}</span>}
            </div>
          ) : (
            <form
              className="flex w-full items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                handleConfirm();
              }}
            >
              <input
                type="text"
                autoComplete="off"
                autoCorrect="off"
                disabled={locked}
                value={submittedText ?? value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={prompt.placeholder || 'Tapez votre réponse...'}
                className="w-full bg-transparent text-lg font-semibold text-white placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={locked || !value.trim()}
                className="btn-tactile flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#FF5A36] px-4 font-bold text-white border-b-4 border-[#C73717] disabled:opacity-40"
              >
                <SendHorizontal className="h-4 w-4" />
                OK
              </button>
            </form>
          )}
        </div>

        {revealed && solution && (
          <div className="flex items-center justify-between rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Bonne réponse
            </span>
            <span className="font-display text-xl font-bold text-emerald-100">
              {solution.displayAnswer}
            </span>
          </div>
        )}
      </div>

      {/* Pavé numérique intégré mobile (zéro pop-up clavier natif) */}
      {prompt.inputMode === 'numeric' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            {NUMPAD_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                disabled={locked}
                onClick={() => handlePadPress(key)}
                className="btn-tactile flex h-12 items-center justify-center rounded-2xl border border-white/10 border-b-4 border-b-[#0B0F17] bg-[#1C2431] font-display text-xl font-bold text-slate-100 hover:bg-[#242F40] disabled:opacity-40"
              >
                {key === 'BACK' ? <Delete className="h-5 w-5 text-slate-300" /> : key}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={locked || !value.trim()}
            onClick={handleConfirm}
            className="btn-tactile flex h-13 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-lg font-bold text-white disabled:opacity-40"
          >
            Valider {value ? `(${value}${prompt.unit ? ' ' + prompt.unit : ''})` : ''}
          </button>
        </div>
      )}
    </div>
  );
}
