'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  ChevronRight,
  Crown,
  Flame,
  KeyRound,
  Sparkles,
  Swords,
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
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Décor géométrique d'arène */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-[20%] top-28 h-48 w-[140%] -rotate-6 bg-[#16213D]" />
        <div className="absolute left-1/2 top-16 h-64 w-64 -translate-x-1/2 rounded-full border-[22px] border-[#33A8FF]/[0.05]" />
      </div>

      {/* HUD supérieur fixe */}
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

      {/* Zone principale sans scroll */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col justify-between px-4 pb-6 pt-1">
        {/* Scène Centrale : Logo + Daisy sur Podium */}
        <section className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
          <h1 className="font-display text-3xl font-black tracking-tight text-white">
            Quiz<span className="text-[#FFC83D]">Pulse</span>
          </h1>
          <div className="mt-1">
            <Mascot
              mood="idle"
              size="hero"
              withPodium
              speech={
                dailyAttempt
                  ? `Bravo ! ${dailyAttempt.correctCount}/10 au Défi !`
                  : 'Prêt pour une partie ?'
              }
            />
          </div>
        </section>

        {/* Accès rapides : Défi du Jour en évidence + les 4 autres modes */}
        <section className="shrink-0 space-y-2.5">
          {/* Défi du Jour mis en évidence */}
          <Link
            href="/daily"
            onClick={() => sound.tap()}
            className="btn-tactile btn-gold flex items-center justify-between rounded-2xl px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/15">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div className="text-left">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-base font-black leading-tight">
                    Défi du Jour
                  </span>
                  {profile.dailyStreak > 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-black/15 px-1.5 py-0.5 text-[10px] font-extrabold">
                      <Flame className="h-3 w-3" /> {profile.dailyStreak}j
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-bold opacity-85">
                  {dailyAttempt
                    ? `Score : ${dailyAttempt.score.toLocaleString('fr-FR')} pts (${dailyAttempt.correctCount}/10)`
                    : '10 questions mondiales identiques'}
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0" />
          </Link>

          {/* Les 4 accès rapides complets (grille 2x2) */}
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/matchmaking?mode=duel_1v1"
              onClick={() => sound.tap()}
              className="btn-tactile btn-coral flex items-center gap-2.5 rounded-2xl px-3 py-2.5"
            >
              <Swords className="h-5 w-5 shrink-0" />
              <div className="min-w-0 text-left">
                <p className="truncate font-display text-xs font-extrabold leading-tight">
                  Duel 1v1
                </p>
                <p className="truncate text-[10px] font-bold opacity-85">Classé ELO</p>
              </div>
            </Link>

            <Link
              href="/matchmaking?mode=battle_royale"
              onClick={() => sound.tap()}
              className="btn-tactile btn-sky flex items-center gap-2.5 rounded-2xl px-3 py-2.5"
            >
              <Crown className="h-5 w-5 shrink-0" />
              <div className="min-w-0 text-left">
                <p className="truncate font-display text-xs font-extrabold leading-tight">
                  Battle Royale
                </p>
                <p className="truncate text-[10px] font-bold opacity-85">2 vies • Survie</p>
              </div>
            </Link>

            <Link
              href="/room/new"
              onClick={() => sound.tap()}
              className="btn-tactile btn-mint flex items-center gap-2.5 rounded-2xl px-3 py-2.5"
            >
              <KeyRound className="h-5 w-5 shrink-0" />
              <div className="min-w-0 text-left">
                <p className="truncate font-display text-xs font-extrabold leading-tight">
                  Partie Privée
                </p>
                <p className="truncate text-[10px] font-bold opacity-80">Code & QR</p>
              </div>
            </Link>

            <Link
              href="/solo"
              onClick={() => sound.tap()}
              className="btn-tactile surface-card flex items-center gap-2.5 rounded-2xl px-3 py-2.5"
            >
              <Sparkles className="h-5 w-5 shrink-0 text-[#FFC83D]" />
              <div className="min-w-0 text-left">
                <p className="truncate font-display text-xs font-extrabold leading-tight text-white">
                  Solo Libre
                </p>
                <p className="truncate text-[10px] font-bold text-slate-400">12 thèmes</p>
              </div>
            </Link>
          </div>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
