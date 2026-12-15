'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Check, KeyRound, Plus, Sliders, Users } from 'lucide-react';
import type { CategoryId, QuestionType } from '@/types/game';
import { CATEGORIES, QUESTION_TYPE_META } from '@/lib/game-engine/categories';
import { gameService } from '@/lib/game-service';
import { useProfileStore } from '@/lib/store/profile-store';
import { BottomNav } from '@/components/BottomNav';
import { Mascot } from '@/components/Mascot';
import { sound } from '@/lib/sound';

const ALL_CATEGORY_IDS = CATEGORIES.map((c) => c.id);
const ALL_TYPES = Object.keys(QUESTION_TYPE_META) as QuestionType[];

function PrivateRoomContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const profile = useProfileStore((s) => s.profile);

  const initialCode = searchParams.get('code') || '';
  const [tab, setTab] = useState<'create' | 'join'>(initialCode ? 'join' : 'create');
  const [joinCode, setJoinCode] = useState(initialCode.toUpperCase());
  const [joinError, setJoinError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Par défaut : TOUS les thèmes et TOUS les types sont sélectionnés — un clic retire le thème/type !
  const [selectedCategories, setSelectedCategories] = useState<CategoryId[]>(ALL_CATEGORY_IDS);
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>(ALL_TYPES);
  const [totalRounds, setTotalRounds] = useState(10);
  const [durationSec, setDurationSec] = useState(15);

  useEffect(() => {
    if (initialCode) {
      const cleaned = initialCode.trim().toUpperCase();
      setTab('join');
      setJoinCode(cleaned);
    }
  }, [initialCode]);

  const toggleCat = (id: CategoryId) => {
    sound.tap();
    setSelectedCategories((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev; // garde au moins 1 thème actif
        return prev.filter((c) => c !== id);
      }
      return [...prev, id];
    });
  };

  const toggleType = (t: QuestionType) => {
    sound.tap();
    setSelectedTypes((prev) => {
      if (prev.includes(t)) {
        if (prev.length <= 1) return prev; // garde au moins 1 format actif
        return prev.filter((x) => x !== t);
      }
      return [...prev, t];
    });
  };

  const handleCreate = async () => {
    setBusy(true);
    setCreateError(null);
    sound.tap();
    try {
      const { matchId } = await gameService.createPrivateRoom(profile, {
        categories: selectedCategories.length === ALL_CATEGORY_IDS.length ? [] : selectedCategories,
        types: selectedTypes.length === ALL_TYPES.length ? [] : selectedTypes,
        totalRounds,
        durationSec,
        includeProcedural: true,
      });
      router.push(`/play/${matchId}`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Impossible de créer la salle.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    setJoinError(null);
    sound.tap();
    try {
      const { matchId } = await gameService.joinPrivateRoom(profile, joinCode);
      router.push(`/play/${matchId}`);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Impossible de rejoindre cette salle.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="pt-safe flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Soirée entre Amis</h1>
          <p className="text-xs text-slate-300">
            Créez une salle privée sur mesure ou rejoignez avec un code à 6 caractères.
          </p>
        </div>
        <Mascot mood="party" size="sm" />
      </header>

      <main className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-6">
        {/* Switch Créer / Rejoindre */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-[#1B2744] p-1.5">
          <button
            type="button"
            onClick={() => {
              sound.tap();
              setTab('create');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold transition-colors ${
              tab === 'create' ? 'bg-[#FF5A36] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Plus className="h-4 w-4" /> Créer une salle
          </button>
          <button
            type="button"
            onClick={() => {
              sound.tap();
              setTab('join');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold transition-colors ${
              tab === 'join' ? 'bg-[#FF5A36] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <KeyRound className="h-4 w-4" /> Rejoindre
          </button>
        </div>

        {tab === 'join' ? (
          <form onSubmit={handleJoin} className="surface-card space-y-4 rounded-3xl p-5">
            <div className="flex items-center gap-2 text-sky-400">
              <Users className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold text-white">Entrer le code de salle</h2>
            </div>

            <input
              type="text"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="EX: K7P4M2"
              className="w-full rounded-2xl border border-white/15 bg-[#0D1117] px-4 py-4 text-center font-display text-3xl font-bold tracking-[0.25em] text-white placeholder:text-slate-600 focus:border-[#FF5A36] focus:outline-none"
            />

            {joinError && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/15 px-3 py-2 text-xs font-medium text-red-200">
                {joinError}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || joinCode.length < 4}
              className="btn-tactile flex h-13 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-base font-bold text-white disabled:opacity-40"
            >
              Rejoindre la salle <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {/* Manches & Chrono */}
            <div className="surface-card space-y-4 rounded-3xl p-4">
              <div className="flex items-center gap-2 text-slate-200">
                <Sliders className="h-4 w-4 text-[#FF5A36]" />
                <h2 className="font-display text-sm font-bold">Paramètres de la partie</h2>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-slate-400">Nombre de manches</p>
                <div className="grid grid-cols-4 gap-2">
                  {[5, 10, 15, 20].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        sound.tap();
                        setTotalRounds(n);
                      }}
                      className={`rounded-xl py-2 font-display text-sm font-bold ${
                        totalRounds === n
                          ? 'bg-[#FF5A36] text-white'
                          : 'bg-[#121822] text-slate-300 hover:bg-[#1E2736]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-slate-400">Chrono par question</p>
                <div className="grid grid-cols-3 gap-2">
                  {[10, 15, 20].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        sound.tap();
                        setDurationSec(sec);
                      }}
                      className={`rounded-xl py-2 font-display text-sm font-bold ${
                        durationSec === sec
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-[#121822] text-slate-300 hover:bg-[#1E2736]'
                      }`}
                    >
                      {sec} sec
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sélection Catégories (tout sélectionné par défaut, clic = retirer) */}
            <div className="surface-card space-y-2.5 rounded-3xl p-4">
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
                    className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-[#FF5A36] hover:bg-white/15"
                  >
                    Tout remettre
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const active = selectedCategories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCat(cat.id)}
                      className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                        active
                          ? 'border-[#FF5A36] bg-[#FF5A36]/20 text-white'
                          : 'border-white/5 bg-[#11161F] text-slate-500 line-through opacity-55'
                      }`}
                    >
                      <span>{cat.emoji}</span>
                      <span>{cat.shortName}</span>
                      {active && <Check className="h-3 w-3 text-[#FF5A36]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sélection Mécaniques (tout sélectionné par défaut, clic = retirer) */}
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
                    className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-white/15"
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
                      <span>{meta.shortLabel}</span>
                      {active && <Check className="h-3 w-3 text-emerald-300" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {createError && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/15 px-3.5 py-2.5 text-xs font-medium text-red-200">
                {createError}
              </p>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={handleCreate}
              className="btn-tactile flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-lg font-bold text-white disabled:opacity-45"
            >
              {busy ? 'Création de la salle...' : 'Ouvrir la salle privée'}
            </button>
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}

export default function PrivateRoomPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#0D1117]" />}>
      <PrivateRoomContent />
    </Suspense>
  );
}
