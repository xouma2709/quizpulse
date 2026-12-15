'use client';

import { useEffect, useState } from 'react';
import { Check, Cloud, CloudOff, Crown, Flame, Mail, Save, Trophy } from 'lucide-react';
import { useProfileStore } from '@/lib/store/profile-store';
import { AVATAR_COLORS, AVATAR_EMOJIS, CATEGORIES, getLeagueForElo } from '@/lib/game-engine/categories';
import { AvatarBadge } from '@/components/AvatarBadge';
import { BottomNav } from '@/components/BottomNav';
import { InstallAppButton } from '@/components/InstallAppButton';
import { Mascot } from '@/components/Mascot';
import { sound } from '@/lib/sound';

export default function ProfilePage() {
  const profile = useProfileStore((s) => s.profile);
  const supabaseReady = useProfileStore((s) => s.supabaseReady);
  const updateIdentity = useProfileStore((s) => s.updateIdentity);
  const sendMagicLink = useProfileStore((s) => s.sendMagicLink);

  const [username, setUsername] = useState(profile.username);
  const [emoji, setEmoji] = useState(profile.avatarEmoji);
  const [color, setColor] = useState(profile.avatarColor);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setUsername(profile.username);
    setEmoji(profile.avatarEmoji);
    setColor(profile.avatarColor);
  }, [profile.id, profile.username, profile.avatarEmoji, profile.avatarColor]);

  const [email, setEmail] = useState('');
  const [authMsg, setAuthMsg] = useState<string | null>(null);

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

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="pt-safe flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Profil & Statistiques</h1>
          <p className="text-xs text-slate-300">Personnalisez votre identité et suivez votre progression.</p>
        </div>
        <Mascot mood="happy" size="sm" />
      </header>

      <main className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-6">
        {/* Résumé KPIs */}
        <section className="grid grid-cols-3 gap-2.5">
          <div className="surface-card rounded-2xl p-3 text-center">
            <Trophy className="mx-auto h-4 w-4 text-sky-400" />
            <p className="mt-1 font-display text-lg font-bold text-white">{profile.eloRating}</p>
            <p className="text-[11px] font-semibold" style={{ color: league.color }}>
              {league.emoji} {league.name}
            </p>
          </div>
          <div className="surface-card rounded-2xl p-3 text-center">
            <Crown className="mx-auto h-4 w-4 text-amber-400" />
            <p className="mt-1 font-display text-lg font-bold text-white">{profile.crowns}</p>
            <p className="text-[11px] text-slate-400">Couronnes</p>
          </div>
          <div className="surface-card rounded-2xl p-3 text-center">
            <Flame className="mx-auto h-4 w-4 text-orange-400" />
            <p className="mt-1 font-display text-lg font-bold text-white">{profile.dailyStreak}j</p>
            <p className="text-[11px] text-slate-400">Série Défi</p>
          </div>
        </section>

        {/* Éditeur Avatar & Pseudo */}
        <form onSubmit={handleSave} className="surface-card space-y-4 rounded-3xl p-4">
          <div className="flex items-center gap-3.5">
            <AvatarBadge emoji={emoji} color={color} size="lg" />
            <div className="flex-1">
              <label htmlFor="username-input" className="text-xs font-semibold text-slate-400">
                Pseudo affiché en partie
              </label>
              <input
                id="username-input"
                type="text"
                maxLength={18}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-[#0D1117] px-3 py-2 font-display text-base font-bold text-white focus:border-[#FF5A36] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-400">Avatar</p>
            <div className="grid grid-cols-8 gap-1.5">
              {AVATAR_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    sound.tap();
                    setEmoji(em);
                  }}
                  className={`flex h-9 items-center justify-center rounded-xl text-lg ${
                    emoji === em ? 'bg-[#FF5A36]/30 ring-2 ring-[#FF5A36]' : 'bg-[#121822]'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-400">Couleur</p>
            <div className="flex flex-wrap gap-2">
              {AVATAR_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  aria-label={`Couleur ${col}`}
                  onClick={() => {
                    sound.tap();
                    setColor(col);
                  }}
                  className={`h-8 w-8 rounded-full border-2 ${
                    color === col ? 'scale-110 border-white' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="btn-tactile flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-sm font-bold text-white"
          >
            {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            {saved ? 'Profil sauvegardé !' : 'Enregistrer mon profil'}
          </button>
        </form>

        {/* Précision par catégorie */}
        <section className="surface-card space-y-3 rounded-3xl p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-white">Maîtrise par catégorie</h2>
            <span className="text-xs text-slate-400">
              {profile.gamesPlayed} partie{profile.gamesPlayed > 1 ? 's' : ''}
            </span>
          </div>
          <div className="space-y-2.5">
            {CATEGORIES.map((cat) => {
              const stat = profile.categoryStats[cat.id];
              const pct = stat && stat.played > 0 ? Math.round((stat.correct / stat.played) * 100) : 0;
              return (
                <div key={cat.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">
                      {cat.emoji} {cat.name}
                    </span>
                    <span className="font-display font-bold text-slate-400">
                      {stat && stat.played > 0 ? `${pct}% (${stat.correct}/${stat.played})` : '—'}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#111722]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Installation PWA */}
        <section className="surface-card space-y-2.5 rounded-3xl p-4">
          <h2 className="font-display text-sm font-bold text-white">Application Mobile (PWA)</h2>
          <p className="text-xs text-slate-400">
            Ajoutez QuizPulse sur votre écran d&apos;accueil pour jouer en plein écran sans barre d&apos;adresse.
          </p>
          <InstallAppButton variant="button" />
        </section>

        {/* Statut Supabase Cloud & Sauvegarde Compte */}
        <section className="surface-card space-y-3 rounded-3xl p-4">
          <div className="flex items-center gap-2.5">
            {supabaseReady ? (
              <Cloud className="h-5 w-5 text-emerald-400" />
            ) : (
              <CloudOff className="h-5 w-5 text-amber-400" />
            )}
            <div>
              <h2 className="font-display text-sm font-bold text-white">
                {supabaseReady ? 'Cloud Supabase connecté' : 'Mode Démo Local actif'}
              </h2>
              <p className="text-xs text-slate-400">
                {supabaseReady
                  ? 'Vos scores et parties temps réel sont synchronisés sur Supabase.'
                  : 'Connectez votre projet Supabase dans Vercel pour activer le multijoueur en ligne mondial.'}
              </p>
            </div>
          </div>

          {supabaseReady && (
            <form onSubmit={handleMagicLink} className="flex gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@exemple.com"
                className="flex-1 rounded-xl border border-white/15 bg-[#0D1117] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                className="btn-tactile flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950"
              >
                <Mail className="h-3.5 w-3.5" /> Lier
              </button>
            </form>
          )}
          {authMsg && <p className="text-xs font-medium text-emerald-300">{authMsg}</p>}
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
