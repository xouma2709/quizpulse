'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, Check, Flame, Play, Share2, Trophy } from 'lucide-react';
import type { DailyLeaderboardEntry } from '@/types/game';
import { useProfileStore } from '@/lib/store/profile-store';
import { gameService } from '@/lib/game-service';
import { getTodayDateStr } from '@/lib/game-engine/question-bank';
import { AvatarBadge } from '@/components/AvatarBadge';
import { BottomNav } from '@/components/BottomNav';
import { sound } from '@/lib/sound';

export default function DailyPage() {
  const router = useRouter();
  const profile = useProfileStore((s) => s.profile);
  const dailyAttempt = useProfileStore((s) => s.dailyAttemptToday);
  const getDailyLeaderboard = useProfileStore((s) => s.getDailyLeaderboard);

  const [leaderboard, setLeaderboard] = useState<DailyLeaderboardEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [today, setToday] = useState('');

  useEffect(() => {
    setToday(getTodayDateStr());
    getDailyLeaderboard().then(setLeaderboard);
  }, [getDailyLeaderboard, dailyAttempt]);

  const startDaily = async () => {
    setBusy(true);
    sound.tap();
    try {
      const matchId = await gameService.createInstantMatch(profile, 'daily');
      router.push(`/play/${matchId}`);
    } finally {
      setBusy(false);
    }
  };

  const copyGrid = async () => {
    if (!dailyAttempt) return;
    sound.tap();
    const txt = `QuizPulse Défi #${today}\nScore : ${dailyAttempt.score.toLocaleString('fr-FR')} pts (${dailyAttempt.correctCount}/10)\n${dailyAttempt.resultsGrid}`;
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="pt-safe px-4 pb-3 pt-2">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Défi Quotidien</h1>
            <p className="text-xs text-slate-400">Édition du {today} • 10 questions identiques pour tous</p>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-orange-400/30 bg-orange-500/15 px-3 py-1.5 font-display text-sm font-bold text-orange-300">
            <Flame className="h-4 w-4" />
            <span>{profile.dailyStreak}j</span>
          </div>
        </div>
      </header>

      <main className="flex-1 space-y-5 px-4 pb-6">
        {/* Carte Statut du jour */}
        <section className="surface-card rounded-3xl p-5">
          {dailyAttempt ? (
            <div className="space-y-4 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
                <Check className="h-3.5 w-3.5" /> Défi accompli aujourd&apos;hui
              </span>
              <div>
                <p className="font-display text-4xl font-bold text-white">
                  {dailyAttempt.score.toLocaleString('fr-FR')}{' '}
                  <span className="text-lg text-slate-400">pts</span>
                </p>
                <p className="text-xs text-slate-400">
                  {dailyAttempt.correctCount} bonnes réponses sur 10
                </p>
              </div>
              <div className="rounded-2xl bg-[#111722] py-3 text-2xl tracking-widest">
                {dailyAttempt.resultsGrid}
              </div>
              <button
                type="button"
                onClick={copyGrid}
                className="btn-tactile flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-amber-700 bg-amber-500 font-display text-base font-bold text-slate-950"
              >
                {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                {copied ? 'Grille copiée dans le presse-papiers !' : 'Partager mon résultat'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
                  <CalendarDays className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-white">Prêt pour la série du jour ?</h2>
                  <p className="text-xs text-slate-400">
                    Une seule tentative classée par jour. Tous les joueurs reçoivent exactement les mêmes 10 questions.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={startDaily}
                className="btn-tactile flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-lg font-bold text-white disabled:opacity-45"
              >
                <Play className="h-5 w-5 fill-current" />
                {busy ? 'Chargement...' : 'Lancer le Défi Quotidien'}
              </button>
            </div>
          )}
        </section>

        {/* Leaderboard du jour */}
        <section className="surface-card rounded-3xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
              <Trophy className="h-4 w-4 text-amber-400" /> Classement du jour
            </h2>
            <span className="text-xs text-slate-500">Top {leaderboard.length}</span>
          </div>

          <div className="space-y-2">
            {leaderboard.map((entry, idx) => {
              const isMe = entry.userId === profile.id;
              return (
                <div
                  key={`${entry.userId}_${idx}`}
                  className={`flex items-center justify-between rounded-2xl border px-3 py-2.5 ${
                    isMe ? 'border-[#FF5A36]/50 bg-[#FF5A36]/15' : 'border-white/5 bg-[#141A23]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-display w-6 text-center text-sm font-bold text-slate-400">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </span>
                    <AvatarBadge emoji={entry.avatarEmoji} color={entry.avatarColor} size="sm" />
                    <div>
                      <p className="text-sm font-bold text-white">
                        {entry.username} {isMe ? '(Vous)' : ''}
                      </p>
                      <p className="text-[10px] tracking-wider">{entry.resultsGrid}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-sm font-bold text-white">
                      {entry.score.toLocaleString('fr-FR')}
                    </p>
                    <p className="text-[11px] text-slate-400">{entry.correctCount}/10</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
