'use client';

import { useState } from 'react';
import type { AnswerPayload, OrderingPrompt, OrderingSolution } from '@/types/game';
import { ArrowDownUp, Check, RotateCcw, X } from 'lucide-react';
import { sound } from '@/lib/sound';

interface Props {
  prompt: OrderingPrompt;
  solution?: OrderingSolution;
  revealed: boolean;
  disabled: boolean;
  submittedAnswer?: AnswerPayload;
  onSubmit: (answer: AnswerPayload) => void;
}

export function OrderingQuestion({ prompt, solution, revealed, disabled, submittedAnswer, onSubmit }: Props) {
  const [selectedOrder, setSelectedOrder] = useState<string[]>([]);

  const submittedOrder =
    submittedAnswer && submittedAnswer.type === 'ordering' ? submittedAnswer.order : null;
  const activeOrder = submittedOrder ?? selectedOrder;
  const locked = disabled || revealed || submittedOrder !== null;

  const toggleItem = (id: string) => {
    if (locked) return;
    sound.tap();
    if (selectedOrder.includes(id)) {
      setSelectedOrder((prev) => prev.filter((item) => item !== id));
    } else {
      setSelectedOrder((prev) => [...prev, id]);
    }
  };

  // À la révélation, affiche dans le bon ordre si le joueur n'avait pas fini
  const displayItems =
    revealed && solution
      ? solution.correctOrder
          .map((id) => prompt.items.find((it) => it.id === id))
          .filter((x): x is NonNullable<typeof x> => Boolean(x))
      : prompt.items;

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="surface-card rounded-3xl p-4">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-teal-300">
            <ArrowDownUp className="h-3.5 w-3.5" /> {prompt.directionLabel}
          </span>
          {!locked && selectedOrder.length > 0 && (
            <button
              type="button"
              onClick={() => {
                sound.tap();
                setSelectedOrder([]);
              }}
              className="flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-xs font-semibold text-slate-300 hover:bg-white/10"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          )}
        </div>
        <h2 className="font-display text-lg font-bold leading-snug text-slate-50 sm:text-xl">
          {prompt.question}
        </h2>
        {!revealed && (
          <p className="mt-1 text-xs text-slate-400">
            Touchez les cartes dans l&apos;ordre de 1 à {prompt.items.length}.
          </p>
        )}
      </div>

      <div className="space-y-2.5">
        {displayItems.map((item, displayIdx) => {
          const pickedPos = activeOrder.indexOf(item.id);
          const correctPos = solution ? solution.correctOrder.indexOf(item.id) : -1;
          const isExactMatch = revealed && pickedPos !== -1 && pickedPos === correctPos;
          const isWrongPos = revealed && pickedPos !== -1 && pickedPos !== correctPos;

          let style = 'bg-[#1C2431] border-white/10 border-b-[#0B0F17] text-slate-100';
          if (revealed) {
            style = isExactMatch
              ? 'bg-emerald-500/20 border-emerald-400 border-b-emerald-700 text-emerald-100'
              : isWrongPos
              ? 'bg-amber-500/15 border-amber-400/50 border-b-amber-800 text-amber-100'
              : 'bg-[#151B24] border-white/10 border-b-[#0B0F17] text-slate-300';
          } else if (pickedPos !== -1) {
            style = 'bg-[#FF5A36]/20 border-[#FF5A36] border-b-[#C73717] text-white';
          }

          return (
            <button
              key={item.id}
              type="button"
              disabled={locked}
              onClick={() => toggleItem(item.id)}
              className={`btn-tactile flex w-full items-center gap-3 rounded-2xl border border-b-4 px-4 py-3 text-left font-semibold ${style}`}
            >
              <span
                className={`font-display flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                  revealed
                    ? isExactMatch
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/15 text-white'
                    : pickedPos !== -1
                    ? 'bg-[#FF5A36] text-white'
                    : 'bg-white/10 text-slate-400'
                }`}
              >
                {revealed ? displayIdx + 1 : pickedPos !== -1 ? pickedPos + 1 : '•'}
              </span>
              <span className="flex-1 text-[15px]">{item.label}</span>
              {revealed && solution?.labelsByValue?.[item.id] && (
                <span className="rounded-lg bg-black/30 px-2 py-0.5 font-display text-xs font-bold text-emerald-300">
                  {solution.labelsByValue[item.id]}
                </span>
              )}
              {revealed &&
                (isExactMatch ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : isWrongPos ? (
                  <X className="h-4 w-4 text-red-400" />
                ) : null)}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={locked || selectedOrder.length < prompt.items.length}
        onClick={() => {
          sound.tap();
          onSubmit({ type: 'ordering', order: selectedOrder });
        }}
        className="btn-tactile flex h-13 w-full items-center justify-center rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-base font-bold text-white disabled:opacity-40"
      >
        {submittedOrder
          ? 'Ordre verrouillé !'
          : selectedOrder.length < prompt.items.length
          ? `Sélectionnez encore ${prompt.items.length - selectedOrder.length} élément(s)`
          : 'Valider cet ordre'}
      </button>
    </div>
  );
}
