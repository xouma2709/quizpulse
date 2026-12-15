'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  Swords,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useFriendsStore } from '@/lib/store/friends-store';
import { getLeagueForElo } from '@/lib/game-engine/categories';
import { AvatarBadge } from '@/components/AvatarBadge';
import { BottomNav } from '@/components/BottomNav';
import { Mascot } from '@/components/Mascot';
import { sound } from '@/lib/sound';

const STATUS_META = {
  online: { label: 'En ligne', dot: 'bg-[#1FD18B]', text: 'text-[#1FD18B]' },
  in_game: { label: 'En partie', dot: 'bg-[#FFC83D]', text: 'text-[#FFC83D]' },
  offline: { label: 'Hors ligne', dot: 'bg-slate-500', text: 'text-slate-400' },
} as const;

export default function FriendsPage() {
  const myFriendCode = useFriendsStore((s) => s.myFriendCode);
  const friends = useFriendsStore((s) => s.friends);
  const requests = useFriendsStore((s) => s.requests);
  const addFriendByQuery = useFriendsStore((s) => s.addFriendByQuery);
  const acceptRequest = useFriendsStore((s) => s.acceptRequest);
  const declineRequest = useFriendsStore((s) => s.declineRequest);
  const removeFriend = useFriendsStore((s) => s.removeFriend);

  const [tab, setTab] = useState<'list' | 'requests' | 'add'>('list');
  const [query, setQuery] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const incomingCount = requests.filter((r) => r.direction === 'incoming').length;
  const onlineCount = friends.filter((f) => f.status !== 'offline').length;

  const copyMyCode = async () => {
    sound.tap();
    try {
      await navigator.clipboard.writeText(myFriendCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    sound.tap();
    const res = addFriendByQuery(query);
    setFeedback(res);
    if (res.ok) setQuery('');
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="pt-safe flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Mes Amis</h1>
          <p className="text-xs text-slate-300">
            {onlineCount} en ligne • {friends.length} ami{friends.length > 1 ? 's' : ''}
          </p>
        </div>
        <Mascot mood="party" size="sm" />
      </header>

      <main className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-6">
        {/* Mon Code Ami */}
        <div className="surface-card flex items-center justify-between rounded-2xl px-4 py-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Mon code ami
            </p>
            <p className="font-display text-lg font-black tracking-widest text-[#FFC83D]">
              {myFriendCode}
            </p>
          </div>
          <button
            type="button"
            onClick={copyMyCode}
            className="btn-tactile flex items-center gap-1.5 rounded-xl bg-[#1B2744] px-3 py-2 text-xs font-bold text-white shadow-[0_3px_0_#0B1120]"
          >
            {copied ? <Check className="h-4 w-4 text-[#1FD18B]" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Copié' : 'Copier'}</span>
          </button>
        </div>

        {/* Onglets : Amis / Demandes / Ajouter */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-[#1B2744] p-1.5">
          <button
            type="button"
            onClick={() => {
              sound.tap();
              setTab('list');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 font-display text-xs font-extrabold transition-colors ${
              tab === 'list' ? 'bg-[#FFC83D] text-[#1F1500]' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" /> Amis ({friends.length})
          </button>
          <button
            type="button"
            onClick={() => {
              sound.tap();
              setTab('requests');
            }}
            className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2 font-display text-xs font-extrabold transition-colors ${
              tab === 'requests' ? 'bg-[#FFC83D] text-[#1F1500]' : 'text-slate-300 hover:text-white'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" /> Demandes
            {incomingCount > 0 && (
              <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF5263] px-1 text-[10px] font-black text-white">
                {incomingCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              sound.tap();
              setTab('add');
              setFeedback(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 font-display text-xs font-extrabold transition-colors ${
              tab === 'add' ? 'bg-[#FFC83D] text-[#1F1500]' : 'text-slate-300 hover:text-white'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" /> Ajouter
          </button>
        </div>

        {/* Contenu : Liste d'amis */}
        {tab === 'list' && (
          <section className="space-y-2.5">
            {friends.length === 0 ? (
              <div className="surface-card rounded-3xl p-6 text-center">
                <p className="font-display text-base font-bold text-white">
                  Aucun ami pour le moment
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Ajoutez des amis avec leur pseudo ou leur code ami !
                </p>
              </div>
            ) : (
              friends.map((friend) => {
                const league = getLeagueForElo(friend.eloRating);
                const st = STATUS_META[friend.status];
                return (
                  <div
                    key={friend.id}
                    className="surface-card flex items-center justify-between gap-3 rounded-2xl p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative shrink-0">
                        <AvatarBadge
                          emoji={friend.avatarEmoji}
                          color={friend.avatarColor}
                          size="md"
                        />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#1B2744] ${st.dot}`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-extrabold text-white">
                          {friend.username}
                        </p>
                        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                          <span className={st.text}>{st.label}</span>
                          <span>•</span>
                          <span style={{ color: league.color }}>{league.name}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Link
                        href="/room/new"
                        onClick={() => sound.tap()}
                        className="btn-tactile btn-mint flex items-center gap-1 rounded-xl px-3 py-2 font-display text-xs font-extrabold"
                      >
                        <Swords className="h-3.5 w-3.5" /> Défier
                      </Link>
                      <button
                        type="button"
                        aria-label={`Retirer ${friend.username}`}
                        onClick={() => {
                          sound.tap();
                          removeFriend(friend.id);
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/5 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        )}

        {/* Contenu : Demandes d'amis */}
        {tab === 'requests' && (
          <section className="space-y-2.5">
            {requests.length === 0 ? (
              <div className="surface-card rounded-3xl p-6 text-center">
                <p className="font-display text-base font-bold text-white">
                  Aucune demande en attente
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Vos invitations reçues et envoyées apparaîtront ici.
                </p>
              </div>
            ) : (
              requests.map((req) => (
                <div
                  key={req.id}
                  className="surface-card flex items-center justify-between gap-3 rounded-2xl p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <AvatarBadge emoji={req.avatarEmoji} color={req.avatarColor} size="md" />
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-extrabold text-white">
                        {req.username}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-400">
                        {req.direction === 'incoming'
                          ? 'Souhaite vous ajouter'
                          : 'Demande envoyée • En attente'}
                      </p>
                    </div>
                  </div>

                  {req.direction === 'incoming' ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          sound.tap();
                          acceptRequest(req.id);
                        }}
                        className="btn-tactile btn-mint flex h-9 w-9 items-center justify-center rounded-xl"
                        aria-label="Accepter"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sound.tap();
                          declineRequest(req.id);
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-slate-300 hover:bg-red-500/20 hover:text-red-300"
                        aria-label="Refuser"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        sound.tap();
                        declineRequest(req.id);
                      }}
                      className="rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white"
                    >
                      Annuler
                    </button>
                  )}
                </div>
              ))
            )}
          </section>
        )}

        {/* Contenu : Ajouter un ami */}
        {tab === 'add' && (
          <form onSubmit={handleAdd} className="surface-card space-y-4 rounded-3xl p-4">
            <div>
              <label
                htmlFor="friend-query"
                className="font-display text-sm font-extrabold text-white"
              >
                Ajouter par pseudo ou code ami
              </label>
              <p className="mt-0.5 text-xs text-slate-400">
                Exemple : <span className="font-bold text-slate-200">QP-7K2M</span> ou le pseudo
                d&apos;un ami.
              </p>
            </div>

            <input
              id="friend-query"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pseudo ou QP-XXXX..."
              className="w-full rounded-2xl border border-white/15 bg-[#11192E] px-4 py-3 text-sm font-bold text-white placeholder:text-slate-500 focus:border-[#FFC83D] focus:outline-none"
            />

            {feedback && (
              <p
                className={`rounded-xl px-3 py-2 text-xs font-bold ${
                  feedback.ok
                    ? 'bg-[#1FD18B]/15 text-[#1FD18B]'
                    : 'bg-[#FF5263]/15 text-[#FF5263]'
                }`}
              >
                {feedback.message}
              </p>
            )}

            <button
              type="submit"
              className="btn-tactile btn-gold flex h-12 w-full items-center justify-center gap-2 rounded-2xl font-display text-base font-black"
            >
              <UserPlus className="h-5 w-5" /> Envoyer une demande
            </button>
          </form>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
