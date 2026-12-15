'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  Crown,
  Flame,
  Play,
  RefreshCw,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useProfileStore } from '@/lib/store/profile-store';
import { getLeagueForElo } from '@/lib/game-engine/categories';
import { AvatarBadge } from '@/components/AvatarBadge';
import { BottomNav } from '@/components/BottomNav';
import { Mascot } from '@/components/Mascot';
import { sound } from '@/lib/sound';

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
    sub: '12 thèmes au choix',
    href: '/solo',
    icon: Sparkles,
    color: 'text-[#FF5263]',
  },
] as const;

export default function HomePage() {
  const profile = useProfileStore((s) => s.profile);
  const dailyAttempt = useProfileStore((s) => s.dailyAttemptToday);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [modeIndex, setModeIndex] = useState(0);

  const league = getLeagueForElo(profile.eloRating);
  const activeMode = QUICK_MODES[modeIndex];
  const ActiveModeIcon = activeMode.icon;

  const cycleMode = () => {
    sound.tap();
    setModeIndex((i) => (i + 1) % QUICK_MODES.length);
  };

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden">
      {/* Décor géométrique d'arène */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-[20%] top-32 h-52 w-[140%] -rotate-6 bg-[#16213D]" />
        <div className="absolute left-1/2 top-20 h-72 w-72 -translate-x-1/2 rounded-full border-[24px] border-[#33A8FF]/[0.05]" />
      </div>

      {/* HUD supérieur */}
      <header className="pt-safe relative z-10 flex shrink-0 items-center justify-between gap-2 px-4 pb-1">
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

      {/* Zone principale sans scroll : tient toujours dans 100dvh */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col justify-between px-4 pb-5 pt-2">
        {/* Scène Centrale : Logo + Daisy sur Podium */}
        <section className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
          <h1 className="font-display text-3xl font-black tracking-tight text-white sm:text-4xl">
            Quiz<span className="text-[#FFC83D]">Pulse</span>
          </h1>

          <div className="mt-2">
            <Mascot
              mood="idle"
              size="lg"
              withPodium
              speech={
                dailyAttempt
                  ? `Bravo ! ${dailyAttempt.correctCount}/10 au Défi du jour !`
                  : 'On se fait une partie ?'
              }
            />
          </div>
        </section>

        {/* Deck d'actions toujours visible au-dessus de la barre du bas */}
        <section className="shrink-0 space-y-2.5">
          {/* 3 tuiles rapides */}
          <div className="grid grid-cols-3 gap-2">
            <Link
              href="/daily"
              onClick={() => sound.tap()}
              className="btn-tactile btn-coral flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-center"
            >
              <CalendarDays className="h-5 w-5" />
              <span className="font-display text-[11px] font-extrabold leading-tight">
                Défi du Jour
              </span>
            </Link>

            <Link
              href="/room/new"
              onClick={() => sound.tap()}
              className="btn-tactile btn-mint flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-center"
            >
              <Users className="h-5 w-5" />
              <span className="font-display text-[11px] font-extrabold leading-tight">
                Entre Amis
              </span>
            </Link>

            <Link
              href="/matchmaking?mode=battle_royale"
              onClick={() => sound.tap()}
              className="btn-tactile btn-sky flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-center"
            >
              <Crown className="h-5 w-5" />
              <span className="font-display text-[11px] font-extrabold leading-tight">
                Battle Royale
              </span>
            </Link>
          </div>

          {/* Sélecteur de mode + Gros bouton JOUER */}
          <div className="flex items-stretch gap-2.5">
            <button
              type="button"
              onClick={cycleMode}
              className="btn-tactile flex flex-1 items-center justify-between rounded-2xl bg-[#1B2744] px-3 py-2.5 text-left shadow-[0_5px_0_#0B1120]"
            >
              <div className="flex items-center gap-2.5">
                <ActiveModeIcon className={`h-5 w-5 shrink-0 ${activeMode.color}`} />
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
              className="btn-tactile btn-gold flex items-center justify-center gap-1.5 rounded-2xl px-6 font-display text-lg font-black tracking-wide"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>JOUER</span>
            </Link>
          </div>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
