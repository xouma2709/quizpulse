'use client';

import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  ChevronRight,
  Cloud,
  CloudOff,
  Crown,
  Flame,
  Mail,
  Save,
  Trophy,
  UserPen,
} from 'lucide-react';
import { useProfileStore } from '@/lib/store/profile-store';
import {
  AVATAR_COLORS,
  AVATAR_EMOJIS,
  CATEGORIES,
  getLeagueForElo,
} from '@/lib/game-engine/categories';
import { AvatarBadge } from '@/components/AvatarBadge';
import { BottomNav } from '@/components/BottomNav';
import { InstallAppButton } from '@/components/InstallAppButton';
import { Mascot } from '@/components/Mascot';
import { sound } from '@/lib/sound';

type ProfileView = 'hub' | 'identity' | 'cloud' | 'stats';

export default function ProfilePage() {
  const profile = useProfileStore((s) => s.profile);
  const supabaseReady = useProfileStore((s) => s.supabaseReady);
  const updateIdentity = useProfileStore((s) => s.updateIdentity);
  const sendMagicLink = useProfileStore((s) => s.sendMagicLink);

  const [view, setView] = useState<ProfileView>('hub');
  const [username, setUsername] = useState(profile.username);
  const [emoji, setEmoji] = useState(profile.avatarEmoji);
  const [color, setColor] = useState(profile.avatarColor);
  const [saved, setSaved] = useState(false);

  const [email, setEmail] = useState('');
  const [authMsg, setAuthMsg] = useState<string | null>(null);

  useEffect(() => {
    setUsername(profile.username);
    setEmoji(profile.avatarEmoji);
    setColor(profile.avatarColor);
  }, [profile.id, profile.username, profile.avatarEmoji, profile.avatarColor]);

  const league = getLeagueForElo(profile.eloRating);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = username.trim().slice(0, 18) || profile.username;
    sound.tap();
    await updateIdentity({ username: cleaned, avatarEmoji: emoji, avatarColor: color });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    sound.tap();
    const res = await sendMagicLink(email.trim());
    setAuthMsg(res.message);
  };

  const openView = (next: ProfileView) => {
    sound.tap();
    setView(next);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header adaptatif : Hub ou Sous-vue avec bouton Retour */}
      <header className="pt-safe flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-2">
        {view === 'hub' ? (
          <>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-white">Mon Profil</h1>
              <p className="text-xs text-slate-300">
                {profile.username} • {league.name}
              </p>
            </div>
            <Mascot mood="happy" size="sm" />
          </>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => openView('hub')}
              className="btn-tactile flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B2744] text-white shadow-[0_3px_0_#0B1120]"
              aria-label="Retour au profil"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="font-display text-xl font-extrabold text-white">
              {view === 'identity' && 'Modifier mon profil'}
              {view === 'cloud' && 'Synchronisation Cloud'}
              {view === 'stats' && 'Statistiques par thème'}
            </h1>
          </div>
        )}
      </header>

      {/* HUB PRINCIPAL (zéro scroll) */}
      {view === 'hub' && (
        <main className="flex min-h-0 flex-1 flex-col justify-between gap-3 overflow-hidden px-4 pb-6 pt-1">
          {/* Carte joueur + KPIs */}
          <section className="space-y-2.5">
            <div className="surface-card flex items-center gap-3.5 rounded-2xl p-3.5">
              <AvatarBadge emoji={profile.avatarEmoji} color={profile.avatarColor} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-lg font-extrabold text-white">
                  {profile.username}
                </p>
                <p className="text-xs font-bold" style={{ color: league.color }}>
                  {league.emoji} {league.name} • {profile.eloRating} ELO
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="surface-card rounded-2xl p-2.5 text-center">
                <Trophy className="mx-auto h-4 w-4 text-[#33A8FF]" />
                <p className="mt-0.5 font-display text-base font-extrabold text-white">
                  {profile.eloRating}
                </p>
                <p className="text-[10px] font-bold text-slate-400">ELO</p>
              </div>
              <div className="surface-card rounded-2xl p-2.5 text-center">
                <Crown className="mx-auto h-4 w-4 text-[#FFC83D]" />
                <p className="mt-0.5 font-display text-base font-extrabold text-white">
                  {profile.crowns}
                </p>
                <p className="text-[10px] font-bold text-slate-400">Couronnes</p>
              </div>
              <div className="surface-card rounded-2xl p-2.5 text-center">
                <Flame className="mx-auto h-4 w-4 text-orange-400" />
                <p className="mt-0.5 font-display text-base font-extrabold text-white">
                  {profile.dailyStreak}j
                </p>
                <p className="text-[10px] font-bold text-slate-400">Série Défi</p>
              </div>
            </div>
          </section>

          {/* Boutons vers les sous-écrans */}
          <section className="space-y-2.5">
            <button
              type="button"
              onClick={() => openView('identity')}
              className="btn-tactile surface-card flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFC83D]/20 text-[#FFC83D]">
                  <UserPen className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-sm font-extrabold text-white">
                    Modifier mon profil
                  </p>
                  <p className="text-[11px] font-semibold text-slate-400">
                    Pseudo, avatar et couleur
                  </p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => openView('stats')}
              className="btn-tactile surface-card flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#33A8FF]/20 text-[#33A8FF]">
                  <BarChart3 className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-sm font-extrabold text-white">
                    Statistiques par thème
                  </p>
                  <p className="text-[11px] font-semibold text-slate-400">
                    Progression sur les 12 univers
                  </p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => openView('cloud')}
              className="btn-tactile surface-card flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1FD18B]/20 text-[#1FD18B]">
                  {supabaseReady ? <Cloud className="h-5 w-5" /> : <CloudOff className="h-5 w-5" />}
                </div>
                <div>
                  <p className="font-display text-sm font-extrabold text-white">
                    Synchronisation Cloud
                  </p>
                  <p className="text-[11px] font-semibold text-slate-400">
                    {supabaseReady ? 'Sauvegarde par email' : 'Mode local actif'}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400" />
            </button>

            <InstallAppButton variant="banner" />
          </section>
        </main>
      )}

      {/* SOUS-VUE 1 : MODIFIER MON PROFIL */}
      {view === 'identity' && (
        <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-2">
          <form onSubmit={handleSave} className="surface-card space-y-4 rounded-3xl p-4">
            <div className="flex items-center gap-3.5">
              <AvatarBadge emoji={emoji} color={color} size="lg" />
              <div className="flex-1">
                <label htmlFor="username-input" className="text-xs font-bold text-slate-300">
                  Pseudo
                </label>
                <input
                  id="username-input"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={18}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-[#11192E] px-3 py-2 text-sm font-bold text-white focus:border-[#FFC83D] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold text-slate-300">Avatar</p>
              <div className="grid grid-cols-6 gap-2">
                {AVATAR_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      sound.tap();
                      setEmoji(em);
                    }}
                    className={`flex h-10 items-center justify-center rounded-xl border text-lg ${
                      emoji === em
                        ? 'border-[#FFC83D] bg-[#FFC83D]/20'
                        : 'border-white/10 bg-[#11192E]'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold text-slate-300">Couleur</p>
              <div className="flex flex-wrap gap-2">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Couleur ${c}`}
                    onClick={() => {
                      sound.tap();
                      setColor(c);
                    }}
                    className={`h-8 w-8 rounded-full border-2 ${
                      color === c ? 'scale-110 border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="btn-tactile btn-gold flex h-12 w-full items-center justify-center gap-2 rounded-2xl font-display text-base font-black"
            >
              {saved ? <Check className="h-5 w-5" /> : <Save className="h-5 w-5" />}
              {saved ? 'Profil enregistré !' : 'Enregistrer'}
            </button>
          </form>
        </main>
      )}

      {/* SOUS-VUE 2 : STATISTIQUES PAR THÈME */}
      {view === 'stats' && (
        <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-2">
          <div className="grid grid-cols-2 gap-2.5">
            {CATEGORIES.map((cat) => {
              const stat = profile.categoryStats[cat.id];
              const played = stat?.played ?? 0;
              const correct = stat?.correct ?? 0;
              const rate = played > 0 ? Math.round((correct / played) * 100) : 0;
              return (
                <div key={cat.id} className="surface-card rounded-2xl p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xl">{cat.emoji}</span>
                    <span className="font-display text-xs font-extrabold text-[#FFC83D]">
                      {played > 0 ? `${rate}%` : '—'}
                    </span>
                  </div>
                  <p className="mt-1.5 truncate font-display text-xs font-extrabold text-white">
                    {cat.shortName}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-400">
                    {played > 0 ? `${correct}/${played} bonnes` : 'Pas encore joué'}
                  </p>
                </div>
              );
            })}
          </div>
        </main>
      )}

      {/* SOUS-VUE 3 : SYNCHRONISATION CLOUD */}
      {view === 'cloud' && (
        <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-2">
          <form onSubmit={handleMagicLink} className="surface-card space-y-4 rounded-3xl p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1FD18B]/20 text-[#1FD18B]">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-extrabold text-white">
                  Sauvegarder mon compte
                </h2>
                <p className="text-xs text-slate-400">
                  Recevez un lien magique pour retrouver votre progression sur tous vos appareils.
                </p>
              </div>
            </div>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="votre@email.com"
              className="w-full rounded-xl border border-white/15 bg-[#11192E] px-3.5 py-3 text-sm font-bold text-white placeholder:text-slate-500 focus:border-[#FFC83D] focus:outline-none"
            />

            {authMsg && (
              <p className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-slate-200">
                {authMsg}
              </p>
            )}

            <button
              type="submit"
              className="btn-tactile btn-mint flex h-12 w-full items-center justify-center gap-2 rounded-2xl font-display text-base font-black"
            >
              Envoyer le lien de connexion
            </button>
          </form>
        </main>
      )}

      <BottomNav />
    </div>
  );
}
