'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarDays,
  ChevronRight,
  Crown,
  Flame,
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
import { sound } from '@/lib/sound';
import type { CategoryId } from '@/types/game';

export default function HomePage() {
  const router = useRouter();
  const profile = useProfileStore((s) => s.profile);
  const dailyAttempt = useProfileStore((s) => s.dailyAttemptToday);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [launchingCat, setLaunchingCat] = useState<CategoryId | null>(null);

  const league = getLeagueForElo(profile.eloRating);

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
    <div className="flex min-h-[100dvh] flex-col">
      {/* Header compact mobile */}
      <header className="pt-safe flex items-center justify-between px-4 pb-3">
        <Link href="/profile" className="flex items-center gap-3">
          <AvatarBadge emoji={profile.avatarEmoji} color={profile.avatarColor} size="md" />
          <div>
            <p className="font-display text-base font-bold leading-tight text-white">
              {profile.username}
            </p>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
              <span>{league.emoji}</span>
              <span style={{ color: league.color }}>{league.name}</span>
              <span>•</span>
              <span>{profile.eloRating} ELO</span>
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#151B24] px-2.5 py-1.5 text-xs font-bold text-amber-300">
            <Crown className="h-3.5 w-3.5" />
            <span>{profile.crowns}</span>
          </div>
          <button
            type="button"
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            onClick={() => setMuted(sound.toggleMute())}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#151B24] text-slate-300 hover:text-white"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 space-y-5 px-4 pb-6">
        {/* Titre éditorial épuré */}
        <section className="pt-1">
          <h1 className="font-display text-3xl font-bold leading-tight text-white">
            QuizPulse
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            1 200+ questions, 12 catégories, 7 mécaniques interactives, duels & survie en temps réel.
          </p>
        </section>

        <InstallAppButton variant="banner" />

        {/* Carte Hero — Défi Quotidien */}
        <Link
          href="/daily"
          onClick={() => sound.tap()}
          className="btn-tactile block rounded-3xl border border-amber-400/25 border-b-4 border-b-amber-700/70 bg-gradient-to-br from-[#231B12] via-[#1C1917] to-[#151B24] p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <CalendarDays className="h-3 w-3" /> Défi du jour
                </span>
                {profile.dailyStreak > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-xs font-bold text-orange-400">
                    <Flame className="h-3.5 w-3.5" /> {profile.dailyStreak}j
                  </span>
                )}
              </div>
              <h2 className="font-display text-lg font-bold text-white">
                {dailyAttempt
                  ? `Terminé : ${dailyAttempt.score.toLocaleString('fr-FR')} pts (${dailyAttempt.correctCount}/10)`
                  : '10 questions mondiales identiques'}
              </h2>
              <p className="text-xs text-slate-400">
                {dailyAttempt
                  ? 'Voir le classement du jour et partager votre grille'
                  : 'QCM, carte, logique visuelle, curseur et calcul mental'}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-slate-950 font-bold">
              <ChevronRight className="h-6 w-6" />
            </div>
          </div>
        </Link>

        {/* Les 4 Modes de Jeu */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-200">Modes de jeu</h2>
            <span className="text-xs font-medium text-slate-500">Temps réel</span>
          </div>

          {/* Bouton principal : Duel 1v1 & Arène */}
          <Link
            href="/matchmaking?mode=duel_1v1"
            onClick={() => sound.tap()}
            className="btn-tactile flex items-center justify-between rounded-3xl border border-[#FF5A36]/40 border-b-4 border-b-[#B52F12] bg-[#FF5A36] p-4 text-white"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-black/20">
                <Swords className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold leading-tight">Duel 1v1 & Arène</h3>
                <p className="text-xs text-orange-100/90">Matchmaking classé ELO • 7 ou 8 manches</p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 opacity-90" />
          </Link>

          <div className="grid grid-cols-2 gap-3">
            {/* Battle Royale */}
            <Link
              href="/matchmaking?mode=battle_royale"
              onClick={() => sound.tap()}
              className="btn-tactile surface-card flex flex-col justify-between rounded-3xl border-b-4 border-b-[#080B10] p-4"
            >
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                <Crown className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-white">Battle Royale</h3>
                <p className="mt-0.5 text-xs text-slate-400">2 vies • Dernier survivant</p>
              </div>
            </Link>

            {/* Salles Privées entre amis */}
            <Link
              href="/room/new"
              onClick={() => sound.tap()}
              className="btn-tactile surface-card flex flex-col justify-between rounded-3xl border-b-4 border-b-[#080B10] p-4"
            >
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
                <Users className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-white">Entre Amis</h3>
                <p className="mt-0.5 text-xs text-slate-400">Salle privée + code & QR</p>
              </div>
            </Link>
          </div>

          {/* Entraînement Solo sur mesure */}
          <Link
            href="/solo"
            onClick={() => sound.tap()}
            className="btn-tactile surface-card flex items-center justify-between rounded-2xl border-b-4 border-b-[#080B10] px-4 py-3.5"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/15 text-teal-400">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-white">Solo & Entraînement libre</h3>
                <p className="text-xs text-slate-400">Choisissez vos thèmes et vos mécaniques</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-500" />
          </Link>
        </section>

        {/* Lancement rapide par catégorie */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-200">
              12 Univers à explorer
            </h2>
            <Link href="/solo" className="text-xs font-semibold text-[#FF5A36]">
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
                className="btn-tactile surface-card flex flex-col items-start rounded-2xl border-b-4 border-b-[#080B10] p-3 text-left hover:bg-[#222B3A]"
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-2xl" aria-hidden>
                    {cat.emoji}
                  </span>
                  {cat.isProcedural && (
                    <span title="Questions infinies" className="text-amber-400">
                      <Zap className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
                <span className="mt-2 font-display text-xs font-bold leading-tight text-slate-100">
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
