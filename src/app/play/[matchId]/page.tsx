'use client';

import { Suspense, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import confetti from 'canvas-confetti';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Crown,
  Flame,
  Heart,
  Play,
  RotateCcw,
  Share2,
  Skull,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import type { AnswerEvaluation, AnswerPayload, CategoryId, MatchState } from '@/types/game';
import { gameService } from '@/lib/game-service';
import { useProfileStore } from '@/lib/store/profile-store';
import { CATEGORY_MAP, QUESTION_TYPE_META } from '@/lib/game-engine/categories';
import { QuestionRenderer } from '@/components/game/QuestionRenderer';
import { AvatarBadge } from '@/components/AvatarBadge';
import { sound } from '@/lib/sound';
import { getTodayDateStr } from '@/lib/game-engine/question-bank';

const REACTION_EMOJIS = ['🔥', '🤯', '😂', '👏'];

function PlayMatchInner({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = use(params);
  const router = useRouter();
  const profile = useProfileStore((s) => s.profile);
  const recordMatchOutcome = useProfileStore((s) => s.recordMatchOutcome);
  const recordDailyAttempt = useProfileStore((s) => s.recordDailyAttempt);

  const [match, setMatch] = useState<MatchState | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeLeftMs, setTimeLeftMs] = useState(15000);
  const [submittedByRound, setSubmittedByRound] = useState<Record<string, AnswerPayload>>({});
  const [evalByRound, setEvalByRound] = useState<Record<string, AnswerEvaluation>>({});
  const [catHistory, setCatHistory] = useState<Array<{ categoryId: CategoryId; correct: boolean; accuracy: number }>>([]);
  const [copied, setCopied] = useState(false);
  const [sharedDaily, setSharedDaily] = useState(false);

  const recordedFinishRef = useRef(false);
  const lastTickSecRef = useRef<number | null>(null);
  const revealingRoundRef = useRef<string | null>(null);

  const loadState = useCallback(async () => {
    const s = await gameService.getMatchState(matchId);
    setMatch(s);
    setLoading(false);
  }, [matchId]);

  useEffect(() => {
    loadState();
    const unsub = gameService.subscribeToMatch(matchId, (nextState) => {
      setMatch(nextState);
    });
    return unsub;
  }, [matchId, loadState]);

  const activeRound = match?.activeRound;
  const me = useMemo(
    () => match?.players.find((p) => p.playerId === profile.id),
    [match?.players, profile.id]
  );
  const isHost = match?.hostId === profile.id;
  const mySubmission = activeRound ? submittedByRound[activeRound.id] : undefined;
  const myEvaluation = activeRound ? evalByRound[activeRound.id] : undefined;

  // Chrono temps réel + auto-révélation à 0s
  useEffect(() => {
    if (!match || match.status !== 'playing' || !activeRound || activeRound.revealed) return;
    const roundId = activeRound.id;
    const endsAt = activeRound.endsAt;

    const updateTimer = () => {
      const rem = Math.max(0, endsAt - Date.now());
      setTimeLeftMs(rem);
      const sec = Math.ceil(rem / 1000);
      if (sec <= 3 && sec > 0 && lastTickSecRef.current !== sec) {
        lastTickSecRef.current = sec;
        sound.tick();
      }
      if (rem <= 0 && revealingRoundRef.current !== roundId) {
        revealingRoundRef.current = roundId;
        gameService.revealRound(matchId).then((next) => {
          if (next) setMatch({ ...next });
        });
      }
    };

    updateTimer();
    const id = window.setInterval(updateTimer, 100);
    return () => window.clearInterval(id);
  }, [match?.status, activeRound?.id, activeRound?.revealed, activeRound?.endsAt, matchId]);

  // Simulation réaliste des bots pendant la manche
  useEffect(() => {
    if (!match || match.status !== 'playing' || !activeRound || activeRound.revealed) return;
    const bots = match.players.filter((p) => p.isBot && !p.isEliminated && !p.hasAnsweredCurrent);
    if (bots.length === 0) return;

    const timers = bots.map((bot, i) => {
      const delay = Math.min(
        Math.max(1800, Math.round((0.2 + ((i * 37) % 100) / 170) * activeRound.durationSec * 1000)),
        Math.max(2200, activeRound.durationSec * 1000 - 1400)
      );
      return window.setTimeout(() => {
        const updated = gameService.simulateBotAnswerNow(matchId, bot.playerId);
        if (updated) setMatch({ ...updated });
      }, delay);
    });

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [match?.status, activeRound?.id, activeRound?.revealed, matchId]);

  // Révélation anticipée dès que tous les joueurs actifs ont répondu
  const shouldRevealEarly = Boolean(
    match &&
      match.status === 'playing' &&
      activeRound &&
      !activeRound.revealed &&
      ((activeRound.activePlayersCount > 0 &&
        activeRound.answeredCount >= activeRound.activePlayersCount) ||
        ((match.mode === 'solo' || match.mode === 'daily') &&
          match.players.some((p) => !p.isBot && !p.isEliminated && p.hasAnsweredCurrent)))
  );

  useEffect(() => {
    if (!shouldRevealEarly || !activeRound) return;
    const roundId = activeRound.id;
    const t = window.setTimeout(() => {
      if (revealingRoundRef.current === roundId) return;
      revealingRoundRef.current = roundId;
      gameService.revealRound(matchId).then((next) => {
        if (next) setMatch({ ...next });
      });
    }, 420);
    return () => window.clearTimeout(t);
  }, [shouldRevealEarly, activeRound?.id, matchId]);

  // Enregistrement des stats, ELO, couronnes et Défi Quotidien à la fin de partie
  useEffect(() => {
    if (!match || match.status !== 'finished' || recordedFinishRef.current) return;
    recordedFinishRef.current = true;

    const myPlayer = match.players.find((p) => p.playerId === profile.id);
    if (!myPlayer) return;

    const won = myPlayer.rank === 1;
    if (won || (match.mode === 'solo' && myPlayer.score > 2500) || (match.mode === 'daily' && myPlayer.score > 4000)) {
      sound.victory();
      confetti({
        particleCount: 75,
        spread: 68,
        origin: { y: 0.62 },
        colors: ['#FF5A36', '#F59E0B', '#10B981', '#0EA5E9'],
      });
    }

    recordMatchOutcome({
      won,
      eloDelta: myPlayer.eloDelta,
      score: myPlayer.score,
      isBattleRoyaleWin: match.mode === 'battle_royale' && won,
      categoryResults: catHistory.map((c) => ({ categoryId: c.categoryId, correct: c.correct })),
    });

    if (match.mode === 'daily') {
      const grid = Array.from({ length: match.totalRounds }, (_, i) => {
        const entry = catHistory[i];
        if (!entry) return '🟥';
        if (entry.correct && entry.accuracy >= 0.85) return '🟩';
        if (entry.correct) return '🟨';
        return '🟥';
      }).join('');
      const correctCount = catHistory.filter((c) => c.correct).length;
      recordDailyAttempt({
        date: getTodayDateStr(),
        score: myPlayer.score,
        correctCount,
        resultsGrid: grid,
      });
    }
  }, [match, profile.id, catHistory, recordMatchOutcome, recordDailyAttempt]);

  const handleSubmitAnswer = async (answer: AnswerPayload) => {
    if (!match || !activeRound || mySubmission || activeRound.revealed || me?.isEliminated) return;
    setSubmittedByRound((prev) => ({ ...prev, [activeRound.id]: answer }));
    try {
      const { evaluation, state } = await gameService.submitAnswer(
        match.id,
        activeRound.id,
        profile.id,
        answer
      );
      setEvalByRound((prev) => ({ ...prev, [activeRound.id]: evaluation }));
      setCatHistory((prev) => [
        ...prev,
        {
          categoryId: activeRound.categoryId,
          correct: evaluation.isCorrect,
          accuracy: evaluation.accuracy,
        },
      ]);
      if (evaluation.isCorrect) sound.correct(evaluation.streak);
      else sound.wrong();
      if (state) setMatch({ ...state });
    } catch {
      // ignore late submission
    }
  };

  const handleNextRound = async () => {
    if (!match) return;
    sound.tap();
    revealingRoundRef.current = null;
    lastTickSecRef.current = null;
    const next = await gameService.nextRound(match.id);
    if (next) setMatch({ ...next });
  };

  const [lobbyError, setLobbyError] = useState<string | null>(null);

  const handleStartRoom = async () => {
    if (!match) return;
    sound.tap();
    setLobbyError(null);
    try {
      const next = await gameService.startMatch(match.id);
      if (next) setMatch({ ...next });
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Erreur au lancement de la partie.');
    }
  };

  const handleAddBots = async () => {
    if (!match) return;
    sound.tap();
    const next = await gameService.addBotsToRoom(match.id, 2);
    if (next) setMatch({ ...next });
  };

  const shareUrl =
    typeof window !== 'undefined' && match?.code
      ? `${window.location.origin}/room/new?code=${match.code}`
      : '';

  const copyRoomLink = async () => {
    if (!match?.code) return;
    sound.tap();
    try {
      await navigator.clipboard.writeText(shareUrl || match.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const shareRoomNative = async () => {
    if (!match?.code) return;
    sound.tap();
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Rejoins ma partie QuizPulse !',
          text: `Code de la salle : ${match.code}`,
          url: shareUrl,
        });
        return;
      } catch {
        // fallback copy
      }
    }
    copyRoomLink();
  };

  const handleReplay = async () => {
    if (!match) return;
    sound.tap();
    if (match.mode === 'private') {
      router.push('/room/new');
      return;
    }
    if (match.mode === 'daily') {
      router.push('/daily');
      return;
    }
    const newId = await gameService.createInstantMatch(profile, match.mode, match.settings);
    router.push(`/play/${newId}`);
  };

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 p-6">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#FF5A36] border-t-transparent" />
        <p className="text-sm font-semibold text-slate-400">Connexion à l&apos;arène...</p>
      </div>
    );
  }

  if (!match) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="font-display text-xl font-bold text-white">Partie introuvable</p>
        <p className="text-sm text-slate-400">
          Cette salle a expiré ou n&apos;existe plus sur cet appareil.
        </p>
        <Link
          href="/"
          className="btn-tactile rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] px-6 py-3 font-display font-bold text-white"
        >
          Retour à l&apos;accueil
        </Link>
      </div>
    );
  }

  // =========================================================================
  // ÉCRAN 1 : LOBBY SALLE PRIVÉE
  // =========================================================================
  if (match.status === 'lobby') {
    return (
      <div className="flex min-h-[100dvh] flex-col px-4 pb-6 pt-safe">
        <header className="flex items-center justify-between py-3">
          <Link
            href="/"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#151B24] text-slate-300"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <span className="font-display text-base font-bold text-white">Salle Privée</span>
          <span className="rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-bold text-sky-300">
            {match.players.length} joueur{match.players.length > 1 ? 's' : ''}
          </span>
        </header>

        <div className="flex flex-1 flex-col justify-between gap-4">
          {/* Code + QR Code */}
          <div className="surface-card flex flex-col items-center rounded-3xl p-5 text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Code d&apos;invitation
            </p>
            <div className="mt-1 font-display text-4xl font-bold tracking-[0.18em] text-[#FF5A36]">
              {match.code}
            </div>

            {shareUrl && (
              <div className="mt-4 rounded-2xl bg-white p-3 shadow-lg">
                <QRCodeSVG value={shareUrl} size={124} level="M" />
              </div>
            )}

            <div className="mt-4 flex w-full gap-2.5">
              <button
                type="button"
                onClick={copyRoomLink}
                className="btn-tactile flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/10 border-b-4 border-b-[#0B0F17] bg-[#1C2431] py-2.5 text-sm font-bold text-slate-100"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copié !' : 'Copier lien'}
              </button>
              <button
                type="button"
                onClick={shareRoomNative}
                className="btn-tactile flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-sky-400/30 border-b-4 border-b-sky-800 bg-sky-500/20 py-2.5 text-sm font-bold text-sky-200"
              >
                <Share2 className="h-4 w-4" /> Partager
              </button>
            </div>
          </div>

          {/* Liste des joueurs présents */}
          <div className="surface-card flex-1 rounded-3xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-200">
                <Users className="h-4 w-4 text-sky-400" /> Joueurs prêts ({match.totalRounds} manches •{' '}
                {match.settings.durationSec}s)
              </h2>
              {isHost && match.id.startsWith('room_') && (
                <button
                  type="button"
                  onClick={handleAddBots}
                  className="flex items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-white/15"
                >
                  <Bot className="h-3.5 w-3.5" /> +2 Bots
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {match.players.map((p) => (
                <div
                  key={p.playerId}
                  className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#141A23] px-3 py-2.5"
                >
                  <AvatarBadge emoji={p.avatarEmoji} color={p.avatarColor} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 text-sm font-bold text-white">
                      <span className="truncate">{p.username}</span>
                      {p.playerId === match.hostId && <span className="shrink-0">👑</span>}
                    </div>
                    <p className="text-[11px] text-emerald-400">{p.isBot ? 'Bot IA' : 'Prêt'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {lobbyError && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/15 px-3.5 py-2.5 text-xs font-medium text-red-200">
              {lobbyError}
            </p>
          )}

          {/* Bouton Lancer */}
          <button
            type="button"
            disabled={!isHost}
            onClick={handleStartRoom}
            className="btn-tactile flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-lg font-bold text-white disabled:opacity-50"
          >
            <Play className="h-5 w-5 fill-current" />
            {isHost ? 'Lancer la partie maintenant' : "En attente de l'hôte..."}
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ÉCRAN 2 : RÉSULTATS FINAUX / PODIUM
  // =========================================================================
  if (match.status === 'finished') {
    const sorted = [...match.players].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
    const myPlayer = sorted.find((p) => p.playerId === profile.id);
    const isWin = myPlayer?.rank === 1;
    const dailyGrid = Array.from({ length: match.totalRounds }, (_, i) => {
      const entry = catHistory[i];
      if (!entry) return '🟥';
      if (entry.correct && entry.accuracy >= 0.85) return '🟩';
      if (entry.correct) return '🟨';
      return '🟥';
    }).join('');

    const shareDailyText = async () => {
      sound.tap();
      const text = `QuizPulse Défi #${getTodayDateStr()}\nScore : ${myPlayer?.score.toLocaleString('fr-FR')} pts (${
        catHistory.filter((c) => c.correct).length
      }/${match.totalRounds})\n${dailyGrid}`;
      try {
        await navigator.clipboard.writeText(text);
        setSharedDaily(true);
        setTimeout(() => setSharedDaily(false), 2200);
      } catch {
        // ignore
      }
    };

    return (
      <div className="flex min-h-[100dvh] flex-col px-4 pb-6 pt-safe">
        <div className="flex flex-1 flex-col justify-between gap-5 py-4">
          <div className="surface-card rounded-3xl p-6 text-center">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-500/20 text-amber-400">
              {match.mode === 'battle_royale' && isWin ? (
                <Crown className="h-9 w-9" />
              ) : (
                <Trophy className="h-9 w-9" />
              )}
            </div>
            <h1 className="font-display text-3xl font-bold text-white">
              {match.mode === 'solo' || match.mode === 'daily'
                ? 'Partie terminée !'
                : isWin
                ? 'Victoire !'
                : `Top ${myPlayer?.rank ?? '-'}`}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Score final :{' '}
              <strong className="font-display text-lg text-[#FF5A36]">
                {(myPlayer?.score ?? 0).toLocaleString('fr-FR')} pts
              </strong>
              {myPlayer && myPlayer.eloDelta !== 0 && (
                <span
                  className={`ml-2 rounded-lg px-2 py-0.5 font-display text-xs font-bold ${
                    myPlayer.eloDelta > 0
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-red-500/20 text-red-300'
                  }`}
                >
                  {myPlayer.eloDelta > 0 ? `+${myPlayer.eloDelta}` : myPlayer.eloDelta} ELO
                </span>
              )}
            </p>

            {match.mode === 'daily' && (
              <div className="mt-4 rounded-2xl border border-white/10 bg-[#121822] p-3.5">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Votre grille du jour
                </p>
                <div className="mt-2 text-2xl tracking-widest">{dailyGrid}</div>
                <button
                  type="button"
                  onClick={shareDailyText}
                  className="btn-tactile mt-3 inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950"
                >
                  {sharedDaily ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                  {sharedDaily ? 'Grille copiée !' : 'Partager ma grille'}
                </button>
              </div>
            )}
          </div>

          {/* Classement complet */}
          <div className="surface-card flex-1 space-y-2 rounded-3xl p-4">
            <h2 className="font-display mb-2 text-sm font-bold text-slate-300">Classement final</h2>
            {sorted.map((p, idx) => {
              const isMe = p.playerId === profile.id;
              return (
                <div
                  key={p.playerId}
                  className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 ${
                    isMe
                      ? 'border-[#FF5A36]/50 bg-[#FF5A36]/15'
                      : 'border-white/5 bg-[#141A23]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-display w-6 text-center text-sm font-bold text-slate-400">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </span>
                    <AvatarBadge emoji={p.avatarEmoji} color={p.avatarColor} size="sm" />
                    <div>
                      <p className="text-sm font-bold text-white">
                        {p.username} {isMe ? '(Vous)' : ''}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Série max : {p.bestStreak}
                        {match.mode === 'battle_royale' && p.isEliminated ? ' • Éliminé' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-base font-bold text-white">
                      {p.score.toLocaleString('fr-FR')}
                    </p>
                    <p className="text-[11px] text-slate-400">pts</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/"
              className="btn-tactile flex h-13 items-center justify-center rounded-2xl border border-white/10 border-b-4 border-b-[#080B10] bg-[#1C2431] font-display text-base font-bold text-slate-200"
            >
              Accueil
            </Link>
            <button
              type="button"
              onClick={handleReplay}
              className="btn-tactile flex h-13 items-center justify-center gap-2 rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-base font-bold text-white"
            >
              <RotateCcw className="h-4 w-4" />
              {match.mode === 'daily' ? 'Leaderboard' : 'Rejouer'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ÉCRAN 3 : MANCHE EN COURS (TEMPS RÉEL)
  // =========================================================================
  if (!activeRound) return null;

  const catMeta = CATEGORY_MAP[activeRound.categoryId];
  const mechMeta = QUESTION_TYPE_META[activeRound.type];
  const timerPct = Math.max(0, Math.min(100, (timeLeftMs / (activeRound.durationSec * 1000)) * 100));
  const timerSec = Math.ceil(timeLeftMs / 1000);
  const aliveCount = match.players.filter((p) => !p.isEliminated).length;

  return (
    <div className="flex min-h-[100dvh] flex-col px-4 pb-5 pt-safe">
      {/* Top HUD */}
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
              {activeRound.roundIndex + 1}/{activeRound.totalRounds}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {match.mode === 'battle_royale' && me && (
              <div className="flex items-center gap-0.5 rounded-xl bg-red-500/15 px-2 py-1">
                {[0, 1].map((i) => (
                  <Heart
                    key={i}
                    className={`h-3.5 w-3.5 ${
                      i < me.lives ? 'fill-red-500 text-red-500' : 'text-slate-600'
                    }`}
                  />
                ))}
              </div>
            )}
            {me && me.streak >= 2 && (
              <span className="inline-flex items-center gap-0.5 rounded-xl bg-orange-500/20 px-2 py-1 font-display text-xs font-bold text-orange-300">
                <Flame className="h-3.5 w-3.5" /> ×{me.streak}
              </span>
            )}
            <span className="font-display text-sm font-bold text-white">
              {(me?.score ?? 0).toLocaleString('fr-FR')}
            </span>
          </div>
        </div>

        {/* Barre de chrono ultra-lisible */}
        <div className="flex items-center gap-2.5">
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#1C2431]">
            <div
              className={`h-full rounded-full transition-[width] duration-100 ${
                activeRound.revealed
                  ? 'bg-emerald-500'
                  : timerSec <= 4
                  ? 'bg-red-500'
                  : 'bg-[#FF5A36]'
              }`}
              style={{ width: activeRound.revealed ? '100%' : `${timerPct}%` }}
            />
          </div>
          <span
            className={`font-display w-8 text-right text-sm font-bold ${
              timerSec <= 4 && !activeRound.revealed ? 'text-red-400' : 'text-slate-300'
            }`}
          >
            {activeRound.revealed ? 'FIN' : `${timerSec}s`}
          </span>
        </div>

        {/* Bandeau info multijoueur */}
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
          <span>
            {mechMeta.emoji} {mechMeta.label}
          </span>
          {match.players.length > 1 && (
            <span>
              {match.mode === 'battle_royale' ? `${aliveCount} survivants • ` : ''}
              {activeRound.answeredCount}/{activeRound.activePlayersCount} ont répondu
            </span>
          )}
        </div>
      </header>

      {/* Bandeau spectateur si éliminé en Battle Royale */}
      {me?.isEliminated && (
        <div className="mb-3 flex items-center gap-2 rounded-2xl border border-red-500/30 bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-200">
          <Skull className="h-4 w-4 shrink-0" />
          Vous êtes éliminé — mode spectateur jusqu&apos;au sacre du survivant !
        </div>
      )}

      {/* Moteur polymorphe des 7 mécaniques */}
      <main className="flex flex-1 flex-col">
        <QuestionRenderer
          round={activeRound}
          disabled={Boolean(mySubmission) || Boolean(me?.isEliminated)}
          submittedAnswer={mySubmission}
          onSubmit={handleSubmitAnswer}
        />

        {/* Panneau de révélation, explication & classement intermédiaire */}
        {activeRound.revealed && (
          <div className="mt-4 space-y-3">
            {/* Résultat personnel + Explication */}
            <div
              className={`rounded-2xl border p-3.5 ${
                myEvaluation?.isCorrect
                  ? 'border-emerald-400/40 bg-emerald-500/15'
                  : 'border-white/10 bg-[#151B24]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-white">
                  {myEvaluation?.isCorrect
                    ? `Bravo ! +${myEvaluation.pointsAwarded} pts`
                    : mySubmission
                    ? myEvaluation && myEvaluation.pointsAwarded > 0
                      ? `Presque ! +${myEvaluation.pointsAwarded} pts`
                      : 'Raté pour cette manche'
                    : 'Temps écoulé !'}
                </span>
                <Sparkles className="h-4 w-4 text-amber-400" />
              </div>
              {activeRound.explanation && (
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {activeRound.explanation}
                </p>
              )}
            </div>

            {/* Mini top 3 multijoueur + réactions */}
            {match.players.length > 1 && (
              <div className="rounded-2xl border border-white/10 bg-[#151B24] p-3">
                <div className="flex items-center justify-between gap-2 pb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Top en direct
                  </span>
                  <div className="flex gap-1.5">
                    {REACTION_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          sound.tap();
                          gameService.sendReaction(match.id, profile, em);
                        }}
                        className="rounded-lg bg-white/5 px-2 py-0.5 text-sm hover:bg-white/15"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  {match.players.slice(0, 3).map((p, idx) => (
                    <div
                      key={p.playerId}
                      className="flex items-center justify-between rounded-xl bg-[#1C2431]/80 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-400">#{idx + 1}</span>
                        <span>{p.avatarEmoji}</span>
                        <span className={`font-bold ${p.isEliminated ? 'text-slate-500 line-through' : 'text-white'}`}>
                          {p.username}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {p.lastPoints !== undefined && p.lastPoints > 0 && (
                          <span className="font-bold text-emerald-400">+{p.lastPoints}</span>
                        )}
                        <span className="font-display font-bold text-slate-200">
                          {p.score.toLocaleString('fr-FR')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                {match.reactions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {match.reactions.slice(-4).map((r) => (
                      <span
                        key={r.id}
                        className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-slate-200"
                      >
                        {r.username} {r.emoji}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleNextRound}
              className="btn-tactile flex h-13 w-full items-center justify-center rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-base font-bold text-white"
            >
              {activeRound.roundIndex + 1 >= activeRound.totalRounds ||
              (match.mode === 'battle_royale' && aliveCount <= 1)
                ? 'Voir le podium final'
                : 'Manche suivante →'}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default function PlayMatchPage({ params }: { params: Promise<{ matchId: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 p-6">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#FF5A36] border-t-transparent" />
          <p className="text-sm font-semibold text-slate-400">Chargement de la partie...</p>
        </div>
      }
    >
      <PlayMatchInner params={params} />
    </Suspense>
  );
}

