'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarDays,
  Crown,
  Flame,
  RefreshCw,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useProfileStore } from '@/lib/store/profile-store';
import { CATEGORIES, getLeagueForElo } from '@/lib/game-engine/categories';
import { gameService } from '@/lib/game-service';
import { AvatarBadge } from '@/components/AvatarBadge';
import { BottomNav } from '@/components/BottomNav';
import { InstallAppButton } from '@/components/InstallAppButton';
import { Mascot } from '@/components/Mascot';
import { sound } from '@/lib/sound';
import type { CategoryId } from '@/types/game';

const QUICK_MODES = [
  {
    id: 'duel',
    title: 'Duel 1v1',
    sub: 'Classé ELO • 7 manches',
    href: '/matchmaking?mode=duel_1v1',
    icon: Swords,
    color: 'text-[#33A8FF]',
  },
  {
    id: 'br',
    title: 'Battle Royale',
    sub: '2 vies • Dernier debout',
    href: '/matchmaking?mode=battle_royale',
    icon: Crown,
    color: 'text-[#FFC83D]',
  },
  {
    id: 'room',
    title: 'Entre Amis',
    sub: 'Salon privé • Code & QR',
    href: '/room/new',
    icon: Users,
    color: 'text-[#1FD18B]',
  },
  {
    id: 'solo',
    title: 'Solo Libre',
    sub: 'Choisis tes thèmes',
    href: '/solo',
    icon: Sparkles,
    color: 'text-[#FF5263]',
  },
] as const;

export default function HomePage() {
  const router = useRouter();
  const profile = useProfileStore((s) => s.profile);
  const dailyAttempt = useProfileStore((s) => s.dailyAttemptToday);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [launchingCat, setLaunchingCat] = useState<CategoryId | null>(null);
  const [modeIndex, setModeIndex] = useState(0);

  const league = getLeagueForElo(profile.eloRating);
  const activeMode = QUICK_MODES[modeIndex];
  const ActiveModeIcon = activeMode.icon;

  const cycleMode = () => {
    sound.tap();
    setModeIndex((i) => (i + 1) % QUICK_MODES.length);
  };

  const launchQuickCategory = async (categoryId: CategoryId) => {
    if (launchingCat) return;
    sound.tap();
    setLaunchingCat(categoryId);
    try {
      const matchId = await gameService.createInstantMatch(profile, 'solo', {
        categories: [categoryId],
        totalRounds: 7,
        durationSec: 15,
      });
      router.push(`/play/${matchId}`);
    } finally {
      setLaunchingCat(null);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden">
      {/* Décor géométrique d'arène */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-[20%] top-40 h-56 w-[140%] -rotate-6 bg-[#16213D]" />
        <div className="absolute left-1/2 top-24 h-80 w-80 -translate-x-1/2 rounded-full border-[26px] border-[#33A8FF]/[0.05]" />
      </div>

      {/* HUD supérieur */}
      <header className="pt-safe relative z-10 flex items-center justify-between gap-2 px-4 pb-2">
        <Link
          href="/profile"
          onClick={() => sound.tap()}
          className="flex items-center gap-2.5 rounded-2xl bg-[#1B2744] py-1.5 pl-1.5 pr-3 shadow-[0_4px_0_#0B1120]"
        >
          <AvatarBadge emoji={profile.avatarEmoji} color={profile.avatarColor} size="sm" />
          <div>
            <p className="font-display text-sm font-extrabold leading-tight text-white">
              {profile.username}
            </p>
            <p className="flex items-center gap-1 text-[11px] font-bold text-[#FFC83D]">
              <span>{league.name}</span>
              <span>•</span>
              <span>{profile.eloRating}</span>
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-xl bg-[#1B2744] px-2.5 py-1.5 font-display text-xs font-extrabold text-[#FFC83D] shadow-[0_4px_0_#0B1120]">
            <Crown className="h-3.5 w-3.5" />
            <span>{profile.crowns}</span>
          </div>
          {profile.dailyStreak > 0 && (
            <div className="flex items-center gap-1 rounded-xl bg-[#1B2744] px-2.5 py-1.5 font-display text-xs font-extrabold text-orange-400 shadow-[0_4px_0_#0B1120]">
              <Flame className="h-3.5 w-3.5" />
              <span>{profile.dailyStreak}j</span>
            </div>
          )}
          <button
            type="button"
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            onClick={() => setMuted(sound.toggleMute())}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1B2744] text-slate-300 shadow-[0_4px_0_#0B1120] hover:text-white"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 flex-col gap-5 px-4 pb-6">
        <InstallAppButton variant="banner" />

        {/* Scène Centrale avec Logo + Mascotte sur Podium */}
        <section className="flex flex-col items-center pt-1 text-center">
          <h1 className="font-display text-4xl font-black tracking-tight text-white">
            Quiz<span className="text-[#FFC83D]">Pulse</span>
          </h1>

          <div className="mt-2">
            <Mascot
              mood="idle"
              size="hero"
              withPodium
              speech={
                dailyAttempt
                  ? `Bravo ! ${dailyAttempt.correctCount}/10 au Défi du jour !`
                  : 'On se fait une partie entre amis ?'
              }
            />
          </div>
        </section>

        {/* Deck d'actions principales (3 tuiles + sélecteur & gros bouton JOUER) */}
        <section className="space-y-3">
          <div className="grid grid-cols-3 gap-2.5">
            <Link
              href="/daily"
              onClick={() => sound.tap()}
              className="btn-tactile btn-coral flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center"
            >
              <CalendarDays className="h-6 w-6" />
              <span className="font-display text-xs font-extrabold leading-tight">
                Défi du Jour
              </span>
            </Link>

            <Link
              href="/room/new"
              onClick={() => sound.tap()}
              className="btn-tactile btn-mint flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center"
            >
              <Users className="h-6 w-6" />
              <span className="font-display text-xs font-extrabold leading-tight">
                Entre Amis
              </span>
            </Link>

            <Link
              href="/matchmaking?mode=battle_royale"
              onClick={() => sound.tap()}
              className="btn-tactile btn-sky flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center"
            >
              <Crown className="h-6 w-6" />
              <span className="font-display text-xs font-extrabold leading-tight">
                Battle Royale
              </span>
            </Link>
          </div>

          <div className="flex items-stretch gap-2.5">
            <button
              type="button"
              onClick={cycleMode}
              className="btn-tactile flex flex-1 items-center justify-between rounded-2xl bg-[#1B2744] px-3.5 py-3 text-left shadow-[0_5px_0_#0B1120]"
            >
              <div className="flex items-center gap-2.5">
                <ActiveModeIcon className={`h-6 w-6 shrink-0 ${activeMode.color}`} />
                <div>
                  <div className="font-display text-sm font-extrabold leading-tight text-white">
                    {activeMode.title}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400">
                    {activeMode.sub}
                  </div>
                </div>
              </div>
              <RefreshCw className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            <Link
              href={activeMode.href}
              onClick={() => sound.tap()}
              className="btn-tactile btn-gold flex items-center justify-center rounded-2xl px-7 font-display text-xl font-black tracking-wide"
            >
              JOUER
            </Link>
          </div>
        </section>

        {/* Lancement rapide par catégorie */}
        <section className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold text-white">
              12 Univers à explorer
            </h2>
            <Link href="/solo" className="font-display text-xs font-bold text-[#FFC83D]">
              Tout filtrer
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                disabled={launchingCat !== null}
                onClick={() => launchQuickCategory(cat.id)}
                className="btn-tactile surface-card flex flex-col items-start rounded-2xl p-3 text-left hover:bg-[#273966]"
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-2xl" aria-hidden>
                    {cat.emoji}
                  </span>
                  {cat.isProcedural && (
                    <span title="Questions infinies" className="text-[#FFC83D]">
                      <Zap className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
                <span className="mt-2 font-display text-xs font-extrabold leading-tight text-slate-100">
                  {launchingCat === cat.id ? 'Lancement...' : cat.shortName}
                </span>
              </button>
            ))}
          </div>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
