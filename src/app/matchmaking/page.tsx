'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Crown, Radio, Swords, Users } from 'lucide-react';
import { useProfileStore } from '@/lib/store/profile-store';
import { getLeagueForElo } from '@/lib/game-engine/categories';
import { gameService } from '@/lib/game-service';
import { BottomNav } from '@/components/BottomNav';
import { sound } from '@/lib/sound';

type CompetitiveMode = 'duel_1v1' | 'arena' | 'battle_royale';

const MODES: Array<{
  id: CompetitiveMode;
  title: string;
  subtitle: string;
  players: string;
  rounds: string;
  icon: typeof Swords;
  accent: string;
}> = [
  {
    id: 'duel_1v1',
    title: 'Duel 1v1 Classé',
    subtitle: 'Face-à-face rapide contre un adversaire de votre niveau ELO.',
    players: '2 joueurs',
    rounds: '7 manches variées',
    icon: Swords,
    accent: '#FF5A36',
  },
  {
    id: 'arena',
    title: 'Arène Publique',
    subtitle: 'Course aux points à 6 joueurs sur toutes les catégories.',
    players: '6 joueurs',
    rounds: '8 manches',
    icon: Users,
    accent: '#0EA5E9',
  },
  {
    id: 'battle_royale',
    title: 'Battle Royale Survie',
    subtitle: '2 vies au départ. Chaque erreur vous rapproche de l\'élimination !',
    players: '10 joueurs',
    rounds: 'Jusqu\'au dernier survivant',
    icon: Crown,
    accent: '#10B981',
  },
];

function MatchmakingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const profile = useProfileStore((s) => s.profile);

  const paramMode = searchParams.get('mode') as CompetitiveMode | null;
  const [selected, setSelected] = useState<CompetitiveMode>(
    paramMode && ['duel_1v1', 'arena', 'battle_royale'].includes(paramMode) ? paramMode : 'duel_1v1'
  );
  const [searching, setSearching] = useState(false);
  const [statusText, setStatusText] = useState('Recherche d\'adversaires calibrés...');

  useEffect(() => {
    if (paramMode && ['duel_1v1', 'arena', 'battle_royale'].includes(paramMode)) {
      setSelected(paramMode);
    }
  }, [paramMode]);

  const league = getLeagueForElo(profile.eloRating);

  const startQueue = () => {
    if (searching) return;
    sound.tap();
    setSearching(true);
    setStatusText(`Recherche en ligue ${league.name} (${profile.eloRating} ELO)...`);

    window.setTimeout(() => {
      setStatusText('Adversaires trouvés ! Préparation des questions...');
    }, 800);

    window.setTimeout(async () => {
      const matchId = await gameService.createInstantMatch(profile, selected);
      router.push(`/play/${matchId}`);
    }, 1550);
  };

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="pt-safe px-4 pb-3 pt-2">
        <h1 className="font-display text-2xl font-bold text-white">Arène Compétitive</h1>
        <p className="text-xs text-slate-400">
          Grimpez dans les ligues grâce à votre classement ELO et remportez des couronnes.
        </p>
      </header>

      <main className="flex flex-1 flex-col justify-between gap-5 px-4 pb-6">
        {/* Carte Ligue actuelle */}
        <div className="surface-card flex items-center justify-between rounded-3xl p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-2xl">
              {league.emoji}
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400">Votre ligue actuelle</p>
              <p className="font-display text-xl font-bold" style={{ color: league.color }}>
                {league.name} • {profile.eloRating} ELO
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-display text-lg font-bold text-amber-300">{profile.crowns} 👑</p>
            <p className="text-[11px] text-slate-400">Couronnes BR</p>
          </div>
        </div>

        {/* Sélecteur des 3 modes compétitifs */}
        {searching ? (
          <div className="surface-card flex flex-1 flex-col items-center justify-center gap-5 rounded-3xl p-8 text-center">
            <div className="relative flex h-24 w-24 items-center justify-center">
              <div className="absolute inset-0 animate-ping rounded-full bg-[#FF5A36]/25" />
              <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[#FF5A36]/20 text-[#FF5A36]">
                <Radio className="h-9 w-9" />
              </div>
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white">Matchmaking en cours</h2>
              <p className="mt-1 text-sm text-slate-400">{statusText}</p>
            </div>
            <button
              type="button"
              onClick={() => setSearching(false)}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-bold text-slate-400 hover:text-white"
            >
              Annuler
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {MODES.map((m) => {
              const Icon = m.icon;
              const isSelected = selected === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    sound.tap();
                    setSelected(m.id);
                  }}
                  className={`btn-tactile flex w-full items-start gap-3.5 rounded-3xl border border-b-4 p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-[#FF5A36] border-b-[#B52F12] bg-[#211A1B]'
                      : 'border-white/10 border-b-[#080B10] bg-[#161C26]'
                  }`}
                >
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: `${m.accent}22`, color: m.accent }}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-base font-bold text-white">{m.title}</h2>
                      <span className="rounded-lg bg-white/5 px-2 py-0.5 text-[11px] font-bold text-slate-300">
                        {m.players}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{m.subtitle}</p>
                    <p className="mt-1.5 text-[11px] font-bold text-slate-300">{m.rounds}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {!searching && (
          <button
            type="button"
            onClick={startQueue}
            className="btn-tactile flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-lg font-bold text-white"
          >
            Trouver une partie maintenant
          </button>
        )}
      </main>

      <BottomNav />
    </div>
  );
}

export default function MatchmakingPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#0D1117]" />}>
      <MatchmakingContent />
    </Suspense>
  );
}
