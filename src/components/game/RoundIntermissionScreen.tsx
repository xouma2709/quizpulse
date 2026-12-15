'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Heart,
  MapPin,
  Minus,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { ActiveRoundState, AnswerEvaluation, GeoPinSolution, MatchState, PlayerProfile } from '@/types/game';
import { CATEGORY_MAP, QUESTION_TYPE_META } from '@/lib/game-engine/categories';
import { formatCorrectAnswer } from '@/lib/game-engine/format-answer';
import { haversineKm } from '@/lib/game-engine/scoring';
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
  onMarkReady: () => Promise<void> | void;
  onTimeoutNext: () => void;
  onReaction: (emoji: string) => void;
}

export function RoundIntermissionScreen({
  match,
  round,
  profile,
  myEvaluation,
  isHost,
  onMarkReady,
  onTimeoutNext,
  onReaction,
}: Props) {
  const [fallbackRevealedAt] = useState(() => Date.now());
  const revealedAt = round.revealedAt ?? fallbackRevealedAt;
  const [remainingMs, setRemainingMs] = useState(INTERMISSION_SEC * 1000);
  const [localReady, setLocalReady] = useState(false);
  const autoTriggeredRef = useRef(false);

  const catMeta = CATEGORY_MAP[round.categoryId];
  const mechMeta = QUESTION_TYPE_META[round.type];
  const aliveCount = match.players.filter((p) => !p.isEliminated).length;
  const isFinalRound =
    round.roundIndex + 1 >= round.totalRounds ||
    (match.mode === 'battle_royale' && aliveCount <= 1);

  const humanPlayers = useMemo(() => match.players.filter((p) => !p.isBot), [match.players]);
  const mePlayer = useMemo(
    () => match.players.find((p) => p.playerId === profile.id),
    [match.players, profile.id]
  );
  const isMeReady = localReady || Boolean(mePlayer?.isReady);
  const readyHumansCount = useMemo(() => {
    let count = 0;
    for (const p of humanPlayers) {
      if (p.isReady || (p.playerId === profile.id && localReady)) count++;
    }
    return count;
  }, [humanPlayers, profile.id, localReady]);

  // Réinitialise l'état local Prêt à chaque nouvelle manche
  useEffect(() => {
    setLocalReady(false);
    autoTriggeredRef.current = false;
  }, [round.id]);

  // Compte à rebours max 10 secondes (l'hôte avance à 0s, les invités en filet de sécurité à +2s)
  useEffect(() => {
    const targetEnd = revealedAt + INTERMISSION_SEC * 1000;
    const isPrimary = isHost || match.mode === 'solo' || match.mode === 'daily';
    const triggerAt = isPrimary ? targetEnd : targetEnd + 2000;

    const tick = () => {
      const now = Date.now();
      const rem = Math.max(0, targetEnd - now);
      setRemainingMs(rem);
      if (now >= triggerAt && !autoTriggeredRef.current) {
        autoTriggeredRef.current = true;
        onTimeoutNext();
      }
    };

    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [round.id, revealedAt, isHost, match.mode, onTimeoutNext]);

  const secLeft = Math.ceil(remainingMs / 1000);
  const pct = Math.max(0, Math.min(100, (remainingMs / (INTERMISSION_SEC * 1000)) * 100));
  const correctAnswerLabel = formatCorrectAnswer(round.type, round.prompt, round.solution);

  // Fusionne classement général + résultats individuels de la manche + calcul d'évolution du rang
  const leaderboardRows = useMemo(() => {
    const ansByPlayer = new Map((round.playerAnswers ?? []).map((a) => [a.playerId, a]));

    const geoSolution = round.type === 'geo_pin' ? (round.solution as GeoPinSolution | undefined) : undefined;

    const enriched = match.players.map((p) => {
      const ans = ansByPlayer.get(p.playerId);
      const isMe = p.playerId === profile.id;
      const roundPoints = ans ? ans.pointsAwarded : isMe ? (myEvaluation?.pointsAwarded ?? p.lastPoints ?? 0) : (p.lastPoints ?? 0);
      const isCorrect = ans ? ans.isCorrect : isMe ? Boolean(myEvaluation?.isCorrect ?? p.lastCorrect) : Boolean(p.lastCorrect);
      const answered = ans ? ans.answered : isMe ? Boolean(myEvaluation) : Boolean(p.hasAnsweredCurrent);
      const responseTimeMs = ans ? ans.responseTimeMs : isMe ? (myEvaluation?.responseTimeMs ?? 0) : 0;
      const prevScore = Math.max(0, p.score - roundPoints);
      const isReady = p.isReady || (isMe && localReady);

      let distanceKm: number | undefined;
      if (round.type === 'geo_pin') {
        if (isMe && typeof myEvaluation?.distanceKm === 'number') {
          distanceKm = myEvaluation.distanceKm;
        } else if (geoSolution && ans?.answer?.type === 'geo_pin') {
          distanceKm = Math.round(
            haversineKm(ans.answer.lat, ans.answer.lng, geoSolution.lat, geoSolution.lng)
          );
        }
      }

      return {
        player: p,
        isMe,
        roundPoints,
        isCorrect,
        answered,
        responseTimeMs,
        prevScore,
        isReady,
        distanceKm,
      };
    });

    // Classement AVANT cette manche
    const prevSorted = [...enriched].sort((a, b) => b.prevScore - a.prevScore);
    const prevRankMap = new Map<string, number>();
    prevSorted.forEach((item, idx) => prevRankMap.set(item.player.playerId, idx + 1));

    // Classement APRÈS cette manche
    const currSorted = [...enriched].sort((a, b) => {
      if (match.mode === 'battle_royale' && a.player.isEliminated !== b.player.isEliminated) {
        return a.player.isEliminated ? 1 : -1;
      }
      if (b.player.score !== a.player.score) return b.player.score - a.player.score;
      return b.roundPoints - a.roundPoints;
    });

    return currSorted.map((item, idx) => {
      const currentRank = idx + 1;
      const previousRank = prevRankMap.get(item.player.playerId) ?? currentRank;
      const rankDelta = round.roundIndex === 0 ? 0 : previousRank - currentRank;
      return { ...item, currentRank, rankDelta };
    });
  }, [match.players, match.mode, round.playerAnswers, round.roundIndex, profile.id, myEvaluation, localReady]);

  const handleReadyClick = async () => {
    if (isMeReady) return;
    sound.tap();
    setLocalReady(true);
    await onMarkReady();
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0D1117] px-4 pb-5 pt-safe">
      {/* En-tête + Compte à rebours 10s max */}
      <header className="space-y-2 pb-3 pt-1">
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
              {round.roundIndex + 1}/{round.totalRounds}
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 font-display text-xs font-bold text-amber-300">
            <Clock className="h-3.5 w-3.5" />
            <span>{secLeft}s</span>
          </div>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-[#1C2431]">
          <div
            className="h-full rounded-full bg-amber-400 transition-[width] duration-100"
            style={{ width: `${pct}%` }}
          />
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-3.5 overflow-y-auto pb-3">
        {/* SPOTLIGHT : LA BONNE RÉPONSE (bien mise en évidence) */}
        <section className="rounded-3xl border-2 border-emerald-400/70 bg-gradient-to-br from-emerald-500/20 via-[#11241E] to-[#121922] p-4 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-2.5 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-slate-950">
              <CheckCircle2 className="h-3.5 w-3.5" /> Bonne réponse
            </span>
            <span className="text-[11px] font-semibold text-emerald-200/80">
              {mechMeta.emoji} {mechMeta.shortLabel}
            </span>
          </div>

          <p className="mt-2.5 font-display text-2xl font-bold leading-snug text-white">
            {correctAnswerLabel}
          </p>

          {round.explanation && (
            <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-emerald-100/80">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>{round.explanation}</span>
            </p>
          )}
        </section>

        {/* CLASSEMENT UNIFIÉ : encadré vert/rouge + temps de réponse + points + évolution */}
        <section className="surface-card flex-1 rounded-3xl p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
              <Trophy className="h-4 w-4 text-amber-400" /> Classement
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

          <div className="space-y-2.5">
            {leaderboardRows.map((row) => {
              const { player: p, isMe, isCorrect, answered, responseTimeMs, roundPoints, currentRank, rankDelta, isReady, distanceKm } = row;
              const timeLabel = answered ? `${(responseTimeMs / 1000).toFixed(1)}s` : '—';

              // Encadré VERT si bonne réponse, ROUGE si mauvaise réponse / temps écoulé
              const frameStyle = isCorrect
                ? 'border-emerald-400/75 bg-emerald-500/15'
                : 'border-red-500/70 bg-red-500/12';

              return (
                <div
                  key={p.playerId}
                  className={`flex items-center justify-between gap-2.5 rounded-2xl border-2 px-3 py-2.5 transition-colors ${frameStyle}`}
                >
                  {/* Rang + Évolution + Avatar + Infos */}
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <div className="flex w-9 shrink-0 flex-col items-center justify-center">
                      <span className="font-display text-base font-bold leading-none text-white">
                        {currentRank === 1
                          ? '🥇'
                          : currentRank === 2
                          ? '🥈'
                          : currentRank === 3
                          ? '🥉'
                          : `#${currentRank}`}
                      </span>
                      {round.roundIndex > 0 && (
                        <span
                          className={`mt-1 inline-flex items-center text-[10px] font-bold leading-none ${
                            rankDelta > 0
                              ? 'text-emerald-300'
                              : rankDelta < 0
                              ? 'text-red-300'
                              : 'text-slate-400'
                          }`}
                        >
                          {rankDelta > 0 ? (
                            <>
                              <ArrowUp className="h-2.5 w-2.5" />
                              {rankDelta}
                            </>
                          ) : rankDelta < 0 ? (
                            <>
                              <ArrowDown className="h-2.5 w-2.5" />
                              {Math.abs(rankDelta)}
                            </>
                          ) : (
                            <Minus className="h-2.5 w-2.5 opacity-60" />
                          )}
                        </span>
                      )}
                    </div>

                    <AvatarBadge emoji={p.avatarEmoji} color={p.avatarColor} size="sm" />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`truncate text-sm font-bold ${
                            p.isEliminated ? 'text-slate-400 line-through' : 'text-white'
                          }`}
                        >
                          {p.username}
                          {isMe ? ' (Vous)' : ''}
                        </span>
                        {!p.isBot && isReady && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                            <Check className="h-2.5 w-2.5" /> Prêt
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span className="inline-flex items-center gap-1 text-slate-200/90">
                          <Clock className="h-3 w-3 opacity-75" />
                          {timeLabel}
                        </span>
                        {round.type === 'geo_pin' && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/15 px-1.5 py-0.5 font-display text-[11px] font-bold text-[#FFC83D]">
                            <MapPin className="h-3 w-3" />
                            {typeof distanceKm === 'number'
                              ? `${distanceKm.toLocaleString('fr-FR')} km`
                              : '—'}
                          </span>
                        )}
                        {match.mode === 'battle_royale' && (
                          <span className="inline-flex items-center gap-0.5">
                            {[0, 1].map((i) => (
                              <Heart
                                key={i}
                                className={`h-3 w-3 ${
                                  i < p.lives ? 'fill-red-500 text-red-500' : 'text-slate-700'
                                }`}
                              />
                            ))}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Points marqués + Score total */}
                  <div className="shrink-0 text-right">
                    <div
                      className={`font-display text-sm font-bold ${
                        roundPoints > 0 ? 'text-emerald-300' : 'text-red-300'
                      }`}
                    >
                      +{roundPoints} pts
                    </div>
                    <div className="font-display text-xs font-semibold text-slate-200">
                      {p.score.toLocaleString('fr-FR')} total
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {match.reactions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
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

      {/* Bouton Prêt ! pour CHAQUE joueur (10s max) */}
      <footer className="pt-2">
        <button
          type="button"
          disabled={isMeReady}
          onClick={handleReadyClick}
          className={`btn-tactile flex h-13 w-full items-center justify-center gap-2 rounded-2xl border-b-4 font-display text-base font-bold transition-colors ${
            isMeReady
              ? 'border-emerald-700 bg-emerald-500/20 text-emerald-200'
              : 'border-[#C73717] bg-[#FF5A36] text-white'
          }`}
        >
          {isMeReady ? (
            <>
              <Check className="h-5 w-5 text-emerald-300" />
              <span>
                Prêt ! En attente ({readyHumansCount}/{Math.max(1, humanPlayers.length)}) • {secLeft}s
              </span>
            </>
          ) : (
            <span>
              {isFinalRound
                ? `Prêt pour le podium ! (${readyHumansCount}/${Math.max(1, humanPlayers.length)})`
                : `Prêt ! (${readyHumansCount}/${Math.max(1, humanPlayers.length)}) • ${secLeft}s`}
            </span>
          )}
        </button>
      </footer>
    </div>
  );
}
