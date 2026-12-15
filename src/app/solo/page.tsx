'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Play, Sparkles } from 'lucide-react';
import type { CategoryId, QuestionType } from '@/types/game';
import { CATEGORIES, QUESTION_TYPE_META } from '@/lib/game-engine/categories';
import { gameService } from '@/lib/game-service';
import { useProfileStore } from '@/lib/store/profile-store';
import { BottomNav } from '@/components/BottomNav';
import { Mascot } from '@/components/Mascot';
import { sound } from '@/lib/sound';

const ALL_CATEGORY_IDS = CATEGORIES.map((c) => c.id);
const ALL_TYPES = Object.keys(QUESTION_TYPE_META) as QuestionType[];

export default function SoloPage() {
  const router = useRouter();
  const profile = useProfileStore((s) => s.profile);

  // Par défaut : tout est sélectionné, un clic retire le thème ou le type
  const [selectedCategories, setSelectedCategories] = useState<CategoryId[]>(ALL_CATEGORY_IDS);
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>(ALL_TYPES);
  const [totalRounds, setTotalRounds] = useState(10);
  const [busy, setBusy] = useState(false);

  const toggleCat = (id: CategoryId) => {
    sound.tap();
    setSelectedCategories((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((c) => c !== id);
      }
      return [...prev, id];
    });
  };

  const toggleType = (t: QuestionType) => {
    sound.tap();
    setSelectedTypes((prev) => {
      if (prev.includes(t)) {
        if (prev.length <= 1) return prev;
        return prev.filter((x) => x !== t);
      }
      return [...prev, t];
    });
  };

  const launch = async () => {
    setBusy(true);
    sound.tap();
    try {
      const matchId = await gameService.createInstantMatch(profile, 'solo', {
        categories: selectedCategories.length === ALL_CATEGORY_IDS.length ? [] : selectedCategories,
        types: selectedTypes.length === ALL_TYPES.length ? [] : selectedTypes,
        totalRounds,
        durationSec: 16,
        includeProcedural: true,
      });
      router.push(`/play/${matchId}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="pt-safe flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Solo & Entraînement</h1>
          <p className="text-xs text-slate-300">
            Tout est actif par défaut : touchez les thèmes ou formats que vous voulez retirer.
          </p>
        </div>
        <Mascot mood="happy" size="sm" />
      </header>

      <main className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-6">
        <div className="surface-card space-y-3 rounded-3xl p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-200">
                Catégories ({selectedCategories.length}/{ALL_CATEGORY_IDS.length})
              </h2>
              <p className="text-[11px] text-slate-400">Touchez un thème pour le retirer</p>
            </div>
            {selectedCategories.length < ALL_CATEGORY_IDS.length && (
              <button
                type="button"
                onClick={() => {
                  sound.tap();
                  setSelectedCategories(ALL_CATEGORY_IDS);
                }}
                className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-[#FF5A36]"
              >
                Tout remettre
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {CATEGORIES.map((cat) => {
              const active = selectedCategories.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCat(cat.id)}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs font-bold transition-all ${
                    active
                      ? 'border-[#FF5A36] bg-[#FF5A36]/20 text-white'
                      : 'border-white/5 bg-[#11161F] text-slate-500 line-through opacity-55'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="text-base">{cat.emoji}</span>
                    <span className="truncate">{cat.name}</span>
                  </span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#FF5A36]" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="surface-card space-y-2.5 rounded-3xl p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-200">
                Types de questions ({selectedTypes.length}/{ALL_TYPES.length})
              </h2>
              <p className="text-[11px] text-slate-400">Touchez un format pour le retirer</p>
            </div>
            {selectedTypes.length < ALL_TYPES.length && (
              <button
                type="button"
                onClick={() => {
                  sound.tap();
                  setSelectedTypes(ALL_TYPES);
                }}
                className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-emerald-300"
              >
                Tout remettre
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {ALL_TYPES.map((t) => {
              const meta = QUESTION_TYPE_META[t];
              const active = selectedTypes.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleType(t)}
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                    active
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : 'border-white/5 bg-[#11161F] text-slate-500 line-through opacity-55'
                  }`}
                >
                  <span>{meta.emoji}</span>
                  <span>{meta.label}</span>
                  {active && <Check className="h-3 w-3 text-emerald-300" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="surface-card flex items-center justify-between rounded-2xl p-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <span className="font-display text-sm font-bold text-slate-200">Longueur de session</span>
          </div>
          <div className="flex gap-1.5">
            {[5, 10, 15].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  sound.tap();
                  setTotalRounds(n);
                }}
                className={`rounded-xl px-3 py-1.5 font-display text-xs font-bold ${
                  totalRounds === n ? 'bg-[#FF5A36] text-white' : 'bg-[#121822] text-slate-400'
                }`}
              >
                {n} Q
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={launch}
          className="btn-tactile flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-lg font-bold text-white disabled:opacity-45"
        >
          <Play className="h-5 w-5 fill-current" />
          {busy ? 'Préparation...' : `Lancer (${totalRounds} questions)`}
        </button>
      </main>

      <BottomNav />
    </div>
  );
}
