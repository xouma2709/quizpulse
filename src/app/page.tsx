'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  Crown,
  Flame,
  KeyRound,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useProfileStore } from '@/lib/store/profile-store';
import { getLeagueForElo } from '@/lib/game-engine/categories';
import { AvatarBadge } from '@/components/AvatarBadge';
import { BottomNav } from '@/components/BottomNav';
import { Mascot } from '@/components/Mascot';
import { sound } from '@/lib/sound';

export default function HomePage() {
  const profile = useProfileStore((s) => s.profile);
  const dailyAttempt = useProfileStore((s) => s.dailyAttemptToday);
  const [muted, setMuted] = useState(() => sound.isMuted());

  const league = getLeagueForElo(profile.eloRating);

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
      <main className="relative z-10 flex min-h-0 flex-1 flex-col justify-between px-4 pb-7 pt-2">
        {/* Scène Centrale : Logo + Daisy sur Podium */}
        <section className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
          <h1 className="font-display text-4xl font-black tracking-tight text-white">
            Quiz<span className="text-[#FFC83D]">Pulse</span>
          </h1>

          <div className="mt-3">
            <Mascot
              mood="idle"
              size="hero"
              withPodium
              speech={
                dailyAttempt
                  ? `Bravo ! ${dailyAttempt.correctCount}/10 au Défi du jour !`
                  : 'Prêt pour une partie ?'
              }
            />
          </div>
        </section>

        {/* 3 raccourcis rapides au-dessus de la barre du bas */}
        <section className="shrink-0">
          <div className="grid grid-cols-3 gap-2.5">
            <Link
              href="/daily"
              onClick={() => sound.tap()}
              className="btn-tactile btn-coral flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center"
            >
              <CalendarDays className="h-5 w-5" />
              <span className="font-display text-xs font-extrabold leading-tight">
                Défi du Jour
              </span>
            </Link>

            <Link
              href="/room/new"
              onClick={() => sound.tap()}
              className="btn-tactile btn-mint flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center"
            >
              <KeyRound className="h-5 w-5" />
              <span className="font-display text-xs font-extrabold leading-tight">
                Partie Privée
              </span>
            </Link>

            <Link
              href="/matchmaking?mode=battle_royale"
              onClick={() => sound.tap()}
              className="btn-tactile btn-sky flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center"
            >
              <Crown className="h-5 w-5" />
              <span className="font-display text-xs font-extrabold leading-tight">
                Battle Royale
              </span>
            </Link>
          </div>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
