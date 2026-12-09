'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Play, Sparkles } from 'lucide-react';
import type { CategoryId, QuestionType } from '@/types/game';
import { CATEGORIES, QUESTION_TYPE_META } from '@/lib/game-engine/categories';
import { gameService } from '@/lib/game-service';
import { useProfileStore } from '@/lib/store/profile-store';
import { BottomNav } from '@/components/BottomNav';
import { sound } from '@/lib/sound';

const ALL_TYPES = Object.keys(QUESTION_TYPE_META) as QuestionType[];

export default function SoloPage() {
  const router = useRouter();
  const profile = useProfileStore((s) => s.profile);

  const [selectedCategories, setSelectedCategories] = useState<CategoryId[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([]);
  const [totalRounds, setTotalRounds] = useState(10);
  const [busy, setBusy] = useState(false);

  const toggleCat = (id: CategoryId) => {
    sound.tap();
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const toggleType = (t: QuestionType) => {
    sound.tap();
    setSelectedTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const launch = async () => {
    setBusy(true);
    sound.tap();
    try {
      const matchId = await gameService.createInstantMatch(profile, 'solo', {
        categories: selectedCategories,
        types: selectedTypes,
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
    <div className="flex min-h-[100dvh] flex-col">
      <header className="pt-safe px-4 pb-3 pt-2">
        <h1 className="font-display text-2xl font-bold text-white">Solo & Entraînement</h1>
        <p className="text-xs text-slate-400">
          Composez votre quiz sur mesure parmi les 12 univers et 7 mécaniques de jeu.
        </p>
      </header>

      <main className="flex-1 space-y-4 px-4 pb-6">
        <div className="surface-card space-y-3 rounded-3xl p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-slate-200">Catégories</h2>
            {selectedCategories.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategories([])}
                className="text-xs font-semibold text-[#FF5A36]"
              >
                Tout inclure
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
                  className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                    active
                      ? 'border-[#FF5A36] bg-[#FF5A36]/20 text-white'
                      : 'border-white/10 bg-[#121822] text-slate-300'
                  }`}
                >
                  <span className="text-base">{cat.emoji}</span>
                  <span className="truncate">{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="surface-card space-y-2.5 rounded-3xl p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-slate-200">Types de questions</h2>
            <span className="text-[11px] text-slate-400">
              {selectedTypes.length === 0 ? 'Tous (mix varié)' : `${selectedTypes.length} actif(s)`}
            </span>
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
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                    active
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : 'border-white/10 bg-[#121822] text-slate-300'
                  }`}
                >
                  <span>{meta.emoji}</span>
                  <span>{meta.label}</span>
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
