'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CalendarDays, ChevronRight, Crown, Flame, KeyRound, Swords, Users } from 'lucide-react';
import { useProfileStore } from '@/lib/store/profile-store';
import { getLeagueForElo } from '@/lib/game-engine/categories';
import { gameService } from '@/lib/game-service';
import { BottomNav } from '@/components/BottomNav';
import { Mascot } from '@/components/Mascot';
import { sound } from '@/lib/sound';

type CompetitiveMode = 'duel_1v1' | 'arena' | 'battle_royale';

const MODES: Array<{
  id: CompetitiveMode;
  title: string;
  subtitle: string;
  badge: string;
  icon: typeof Swords;
  accent: string;
  selectedClasses: string;
  idleClasses: string;
}> = [
  {
    id: 'duel_1v1',
    title: 'Duel 1v1 Classé',
    subtitle: 'Face-à-face rapide • 7 manches',
    badge: '2 joueurs',
    icon: Swords,
    accent: '#FF5263',
    selectedClasses: 'border-[#FF5263] border-b-[#C72C3D] bg-[#2C1A28]',
    idleClasses: 'border-[#FF5263]/30 border-b-[#0B1120] bg-[#1A223B]',
  },
  {
    id: 'battle_royale',
    title: 'Battle Royale',
    subtitle: '2 vies • Dernier survivant',
    badge: '10 joueurs',
    icon: Crown,
    accent: '#33A8FF',
    selectedClasses: 'border-[#33A8FF] border-b-[#0D74C4] bg-[#162947]',
    idleClasses: 'border-[#33A8FF]/30 border-b-[#0B1120] bg-[#1A223B]',
  },
  {
    id: 'arena',
    title: 'Arène Publique',
    subtitle: 'Course aux points • 8 manches',
    badge: '6 joueurs',
    icon: Users,
    accent: '#FFC83D',
    selectedClasses: 'border-[#FFC83D] border-b-[#C98A00] bg-[#292622]',
    idleClasses: 'border-[#FFC83D]/25 border-b-[#0B1120] bg-[#1A223B]',
  },
];

function MatchmakingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const profile = useProfileStore((s) => s.profile);
  const dailyAttempt = useProfileStore((s) => s.dailyAttemptToday);

  const paramMode = searchParams.get('mode') as CompetitiveMode | null;
  const [selected, setSelected] = useState<CompetitiveMode>(
    paramMode && ['duel_1v1', 'arena', 'battle_royale'].includes(paramMode) ? paramMode : 'duel_1v1'
  );
  const [searching, setSearching] = useState(false);
  const [statusText, setStatusText] = useState("Recherche d'adversaires calibrés...");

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
    <div className="flex h-full flex-col overflow-hidden">
      <header className="pt-safe flex shrink-0 items-center justify-between px-4 pb-2 pt-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Jouer</h1>
          <p className="text-[11px] font-semibold text-slate-300">
            {league.emoji}{' '}
            <span style={{ color: league.color }}>{league.name}</span> • {profile.eloRating} ELO
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-[#1B2744] px-2.5 py-1.5 font-display text-xs font-extrabold text-[#FFC83D] shadow-[0_3px_0_#0B1120]">
          <Crown className="h-3.5 w-3.5" />
          <span>{profile.crowns}</span>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col justify-between gap-2.5 overflow-hidden px-4 pb-5 pt-1">
        {searching ? (
          <div className="surface-card flex flex-1 flex-col items-center justify-center gap-4 rounded-3xl p-6 text-center">
            <Mascot mood="thinking" size="lg" withPodium speech={statusText} />
            <div>
              <h2 className="font-display text-xl font-extrabold text-white">
                Matchmaking en cours
              </h2>
              <p className="mt-1 text-xs text-slate-300">Prépare-toi, la partie va démarrer !</p>
            </div>
            <button
              type="button"
              onClick={() => setSearching(false)}
              className="rounded-xl border border-white/15 bg-[#1B2744] px-4 py-2 text-xs font-bold text-slate-300 hover:text-white"
            >
              Annuler
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-1 flex-col justify-center gap-2">
              {/* Défi du Jour (Or, identique à l'accueil) */}
              <Link
                href="/daily"
                onClick={() => sound.tap()}
                className="btn-tactile btn-gold flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/15">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h2 className="truncate font-display text-sm font-black">Défi du Jour</h2>
                    {profile.dailyStreak > 0 && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-black/15 px-1.5 py-0.5 text-[10px] font-extrabold">
                        <Flame className="h-3 w-3" /> {profile.dailyStreak}j
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] font-bold opacity-85">
                    {dailyAttempt
                      ? `Terminé : ${dailyAttempt.score.toLocaleString('fr-FR')} pts (${dailyAttempt.correctCount}/10)`
                      : '10 questions mondiales identiques'}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0" />
              </Link>

              {/* Modes compétitifs (couleurs harmonisées avec l'accueil) */}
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
                    className={`btn-tactile flex w-full items-center gap-3 rounded-2xl border border-b-4 px-3.5 py-2.5 text-left transition-colors ${
                      isSelected ? m.selectedClasses : m.idleClasses
                    }`}
                  >
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${m.accent}22`, color: m.accent }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="truncate font-display text-sm font-extrabold text-white">
                          {m.title}
                        </h2>
                        <span className="shrink-0 rounded-lg bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                          {m.badge}
                        </span>
                      </div>
                      <p className="truncate text-[11px] font-semibold text-slate-300">
                        {m.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}

              {/* Partie Privée (Menthe, identique à l'accueil) */}
              <Link
                href="/room/new"
                onClick={() => sound.tap()}
                className="btn-tactile flex w-full items-center gap-3 rounded-2xl border border-[#1FD18B]/40 border-b-4 border-b-[#0E9660] bg-[#142B30] px-3.5 py-2.5 text-left transition-colors hover:bg-[#19363C]"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1FD18B]/20 text-[#1FD18B]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="truncate font-display text-sm font-extrabold text-white">
                      Partie Privée
                    </h2>
                    <span className="shrink-0 rounded-lg bg-[#1FD18B]/20 px-2 py-0.5 text-[10px] font-bold text-[#1FD18B]">
                      Entre Amis
                    </span>
                  </div>
                  <p className="truncate text-[11px] font-semibold text-slate-300">
                    Créer ou rejoindre une salle avec code & QR
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#1FD18B]" />
              </Link>
            </div>

            <button
              type="button"
              onClick={startQueue}
              className="btn-tactile btn-gold flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-2xl font-display text-base font-black"
            >
              Trouver une partie
            </button>
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
}

export default function MatchmakingPage() {
  return (
    <Suspense fallback={<div className="h-full bg-[#11192E]" />}>
      <MatchmakingContent />
    </Suspense>
  );
}
