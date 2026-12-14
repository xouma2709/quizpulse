'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Flame, Heart, Sparkles, Trophy, XCircle } from 'lucide-react';
import type { ActiveRoundState, AnswerEvaluation, MatchState, PlayerProfile } from '@/types/game';
import { CATEGORY_MAP, QUESTION_TYPE_META } from '@/lib/game-engine/categories';
import { formatCorrectAnswer, formatPlayerAnswer } from '@/lib/game-engine/format-answer';
import { AvatarBadge } from '@/components/AvatarBadge';
import { sound } from '@/lib/sound';

const INTERMISSION_SEC = 10;
const REACTION_EMOJIS = ['🔥', '🤯', '😂', '👏'];

interface Props {
  match: MatchState;
  round: ActiveRoundState;
  profile: PlayerProfile;
  myEvaluation?: AnswerEvaluation;
  isHost: boolean;
  onNextRound: () => void;
  onReaction: (emoji: string) => void;
}

export function RoundIntermissionScreen({
  match,
  round,
  profile,
  myEvaluation,
  isHost,
  onNextRound,
  onReaction,
}: Props) {
  const [fallbackRevealedAt] = useState(() => Date.now());
  const revealedAt = round.revealedAt ?? fallbackRevealedAt;
  const [remainingMs, setRemainingMs] = useState(INTERMISSION_SEC * 1000);
  const autoTriggeredRef = useRef(false);

  const catMeta = CATEGORY_MAP[round.categoryId];
  const mechMeta = QUESTION_TYPE_META[round.type];
  const aliveCount = match.players.filter((p) => !p.isEliminated).length;
  const isFinalRound =
    round.roundIndex + 1 >= round.totalRounds ||
    (match.mode === 'battle_royale' && aliveCount <= 1);
  const canSkip = isHost || match.mode === 'solo' || match.mode === 'daily';

  useEffect(() => {
    autoTriggeredRef.current = false;
    const targetEnd = revealedAt + INTERMISSION_SEC * 1000;
    const triggerAt = canSkip ? targetEnd : targetEnd + 2500;

    const tick = () => {
      const now = Date.now();
      const rem = Math.max(0, targetEnd - now);
      setRemainingMs(rem);
      if (now >= triggerAt && !autoTriggeredRef.current) {
        autoTriggeredRef.current = true;
        onNextRound();
      }
    };

    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [round.id, revealedAt, canSkip, onNextRound]);

  const secLeft = Math.ceil(remainingMs / 1000);
  const pct = Math.max(0, Math.min(100, (remainingMs / (INTERMISSION_SEC * 1000)) * 100));

  const correctAnswerLabel = formatCorrectAnswer(round.type, round.prompt, round.solution);

  // Réponses triées : bonnes réponses rapides d'abord, puis points décroissants
  const playerAnswers = (round.playerAnswers ?? []).slice().sort((a, b) => {
    if (b.pointsAwarded !== a.pointsAwarded) return b.pointsAwarded - a.pointsAwarded;
    if (a.answered !== b.answered) return a.answered ? -1 : 1;
    return a.responseTimeMs - b.responseTimeMs;
  });

  // Classement global trié (vivants puis score décroissant)
  const standings = [...match.players].sort((a, b) => {
    if (match.mode === 'battle_royale' && a.isEliminated !== b.isEliminated) {
      return a.isEliminated ? 1 : -1;
    }
    return b.score - a.score;
  });

  const myAnswerRow = playerAnswers.find((a) => a.playerId === profile.id);
  const myPoints = myEvaluation?.pointsAwarded ?? myAnswerRow?.pointsAwarded ?? 0;
  const myCorrect = myEvaluation?.isCorrect ?? myAnswerRow?.isCorrect ?? false;
  const didAnswer = Boolean(myEvaluation || myAnswerRow?.answered);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0D1117] px-4 pb-5 pt-safe">
      {/* En-tête + Timer 15 secondes */}
      <header className="space-y-2.5 pb-3 pt-1">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            aria-label="Quitter la partie"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#151B24] text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="flex items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold"
              style={{ backgroundColor: `${catMeta.color}22`, color: catMeta.color }}
            >
              <span>{catMeta.emoji}</span>
              <span>{catMeta.shortName}</span>
            </span>
            <span className="rounded-xl border border-white/10 bg-[#151B24] px-2.5 py-1 text-xs font-bold text-slate-300">
              Manche {round.roundIndex + 1}/{round.totalRounds}
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 font-display text-xs font-bold text-amber-300">
            <Clock className="h-3.5 w-3.5" />
            <span>{secLeft}s</span>
          </div>
        </div>

        {/* Barre de progression du compte à rebours 15s */}
        <div className="space-y-1">
          <div className="h-2 overflow-hidden rounded-full bg-[#1C2431]">
            <div
              className="h-full rounded-full bg-amber-400 transition-[width] duration-100"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-center text-[11px] font-semibold text-slate-400">
            {isFinalRound
              ? `Podium final dans ${secLeft}s`
              : `Prochaine question dans ${secLeft}s`}
          </p>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-3.5 overflow-y-auto pb-3">
        {/* Carte 1 : Verdict personnel + Bonne réponse + Explication */}
        <section
          className={`rounded-3xl border p-4 ${
            myCorrect
              ? 'border-emerald-400/40 bg-emerald-500/15'
              : myPoints > 0
              ? 'border-amber-400/40 bg-amber-500/10'
              : 'border-white/10 bg-[#151B24]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {myCorrect ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : (
                <XCircle className="h-5 w-5 text-red-400" />
              )}
              <h1 className="font-display text-lg font-bold text-white">
                {myCorrect
                  ? 'Bonne réponse !'
                  : didAnswer
                  ? myPoints > 0
                    ? 'Presque !'
                    : 'Mauvaise réponse'
                  : 'Temps écoulé !'}
              </h1>
            </div>
            <span
              className={`rounded-xl px-2.5 py-1 font-display text-sm font-bold ${
                myPoints > 0
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              +{myPoints} pts
            </span>
          </div>

          <div className="mt-3 rounded-2xl border border-emerald-400/30 bg-[#0D1117]/75 px-3.5 py-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              {mechMeta.emoji} Bonne réponse
            </p>
            <p className="mt-0.5 font-display text-base font-bold leading-snug text-white">
              {correctAnswerLabel}
            </p>
          </div>

          {round.explanation && (
            <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-slate-300">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{round.explanation}</span>
            </p>
          )}
        </section>

        {/* Carte 2 : Réponses de chaque joueur & points remportés sur cette manche */}
        <section className="surface-card rounded-3xl p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-white">
              Réponses de la manche
            </h2>
            <span className="text-[11px] font-semibold text-slate-400">
              {playerAnswers.filter((a) => a.isCorrect).length}/{playerAnswers.length} correct
              {playerAnswers.filter((a) => a.isCorrect).length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="space-y-2">
            {playerAnswers.map((ans) => {
              const isMe = ans.playerId === profile.id;
              const formatted = ans.answered
                ? formatPlayerAnswer(round.type, round.prompt, round.solution, ans.answer)
                : '⏱️ Temps écoulé';
              const secStr = ans.answered ? `${(ans.responseTimeMs / 1000).toFixed(1)}s` : '—';

              return (
                <div
                  key={ans.playerId}
                  className={`flex items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 ${
                    isMe
                      ? 'border-[#FF5A36]/45 bg-[#FF5A36]/12'
                      : 'border-white/5 bg-[#121822]'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <AvatarBadge emoji={ans.avatarEmoji} color={ans.avatarColor} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-white">
                          {ans.username}
                          {isMe ? ' (Vous)' : ''}
                        </span>
                        <span className="shrink-0 text-[10px] font-semibold text-slate-500">
                          {secStr}
                        </span>
                      </div>
                      <p
                        className={`truncate text-xs font-medium ${
                          ans.isCorrect
                            ? 'text-emerald-300'
                            : ans.answered
                            ? 'text-red-300'
                            : 'text-slate-500'
                        }`}
                      >
                        {ans.isCorrect ? '✓ ' : ans.answered ? '✗ ' : ''}
                        {formatted}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-lg px-2 py-1 font-display text-xs font-bold ${
                      ans.pointsAwarded > 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-white/5 text-slate-500'
                    }`}
                  >
                    +{ans.pointsAwarded}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Carte 3 : Classement global complet + réactions temps réel */}
        <section className="surface-card rounded-3xl p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
              <Trophy className="h-4 w-4 text-amber-400" /> Classement général
            </h2>
            <div className="flex gap-1">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    sound.tap();
                    onReaction(em);
                  }}
                  className="btn-tactile rounded-lg bg-white/8 px-2 py-0.5 text-sm hover:bg-white/15"
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            {standings.map((p, idx) => {
              const isMe = p.playerId === profile.id;
              const roundGain = playerAnswers.find((a) => a.playerId === p.playerId)?.pointsAwarded ?? p.lastPoints ?? 0;

              return (
                <div
                  key={p.playerId}
                  className={`flex items-center justify-between rounded-2xl border px-3 py-2 ${
                    isMe
                      ? 'border-[#FF5A36]/50 bg-[#FF5A36]/15'
                      : 'border-white/5 bg-[#121822]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="font-display w-6 shrink-0 text-center text-sm font-bold text-slate-400">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </span>
                    <AvatarBadge emoji={p.avatarEmoji} color={p.avatarColor} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`truncate text-sm font-bold ${
                            p.isEliminated ? 'text-slate-500 line-through' : 'text-white'
                          }`}
                        >
                          {p.username}
                        </span>
                        {p.streak >= 2 && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-bold text-orange-300">
                            <Flame className="h-2.5 w-2.5" />×{p.streak}
                          </span>
                        )}
                      </div>
                      {match.mode === 'battle_royale' && (
                        <div className="mt-0.5 flex items-center gap-0.5">
                          {[0, 1].map((i) => (
                            <Heart
                              key={i}
                              className={`h-3 w-3 ${
                                i < p.lives ? 'fill-red-500 text-red-500' : 'text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-display text-sm font-bold text-white">
                      {p.score.toLocaleString('fr-FR')} <span className="text-[10px] text-slate-400">pts</span>
                    </p>
                    {roundGain > 0 && (
                      <p className="text-[10px] font-bold text-emerald-400">+{roundGain}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {match.reactions.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {match.reactions.slice(-5).map((r) => (
                <span
                  key={r.id}
                  className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-200"
                >
                  {r.username} {r.emoji}
                </span>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Bouton bas fixe */}
      <footer className="pt-2">
        {canSkip ? (
          <button
            type="button"
            onClick={() => {
              if (autoTriggeredRef.current) return;
              autoTriggeredRef.current = true;
              onNextRound();
            }}
            className="btn-tactile flex h-13 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-base font-bold text-white"
          >
            <span>
              {isFinalRound ? 'Voir le podium final' : `Question suivante (${secLeft}s)`}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <div className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#151B24] font-display text-sm font-bold text-slate-300">
            <Clock className="h-4 w-4 text-amber-400" />
            <span>
              {isFinalRound
                ? `Podium final dans ${secLeft}s…`
                : `Prochaine question dans ${secLeft}s…`}
            </span>
          </div>
        )}
      </footer>
    </div>
  );
}
