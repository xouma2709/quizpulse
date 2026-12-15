'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface FriendEntry {
  id: string;
  username: string;
  friendCode: string;
  avatarEmoji: string;
  avatarColor: string;
  eloRating: number;
  status: 'online' | 'in_game' | 'offline';
  addedAt: number;
}

export interface FriendRequest {
  id: string;
  username: string;
  friendCode: string;
  avatarEmoji: string;
  avatarColor: string;
  eloRating: number;
  direction: 'incoming' | 'outgoing';
  createdAt: number;
}

interface FriendsState {
  myFriendCode: string;
  friends: FriendEntry[];
  requests: FriendRequest[];
  addFriendByQuery: (query: string) => { ok: boolean; message: string };
  acceptRequest: (id: string) => void;
  declineRequest: (id: string) => void;
  removeFriend: (id: string) => void;
}

function generateFriendCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `QP-${code}`;
}

const DEMO_EMOJIS = ['🦊', '🐙', '🐸', '🐼', '🦁', '🐨', '🐯', '🦄'];
const DEMO_COLORS = ['#FF5263', '#33A8FF', '#1FD18B', '#FFC83D', '#F97316', '#EC4899'];

const INITIAL_FRIENDS: FriendEntry[] = [
  {
    id: 'friend-chloe',
    username: 'Chloé_Pop',
    friendCode: 'QP-7K2M',
    avatarEmoji: '🐙',
    avatarColor: '#FF5263',
    eloRating: 1480,
    status: 'online',
    addedAt: Date.now() - 86400000 * 5,
  },
  {
    id: 'friend-lucas',
    username: 'Lucas_GG',
    friendCode: 'QP-9R4P',
    avatarEmoji: '🐸',
    avatarColor: '#1FD18B',
    eloRating: 1290,
    status: 'in_game',
    addedAt: Date.now() - 86400000 * 12,
  },
  {
    id: 'friend-sara',
    username: 'Sara_Quiz',
    friendCode: 'QP-3X8N',
    avatarEmoji: '🐼',
    avatarColor: '#33A8FF',
    eloRating: 1560,
    status: 'offline',
    addedAt: Date.now() - 86400000 * 20,
  },
];

const INITIAL_REQUESTS: FriendRequest[] = [
  {
    id: 'req-maxime',
    username: 'Maxime_92',
    friendCode: 'QP-5T2W',
    avatarEmoji: '🦁',
    avatarColor: '#FFC83D',
    eloRating: 1340,
    direction: 'incoming',
    createdAt: Date.now() - 3600000 * 3,
  },
];

export const useFriendsStore = create<FriendsState>()(
  persist(
    (set, get) => ({
      myFriendCode: generateFriendCode(),
      friends: INITIAL_FRIENDS,
      requests: INITIAL_REQUESTS,

      addFriendByQuery: (rawQuery: string) => {
        const cleaned = rawQuery.trim();
        if (cleaned.length < 3) {
          return { ok: false, message: 'Entrez un pseudo ou un code ami (ex: QP-7K2M).' };
        }

        const state = get();
        const lower = cleaned.toLowerCase();

        if (cleaned.toUpperCase() === state.myFriendCode) {
          return { ok: false, message: 'C’est votre propre code ami !' };
        }

        const alreadyFriend = state.friends.some(
          (f) => f.username.toLowerCase() === lower || f.friendCode.toLowerCase() === lower
        );
        if (alreadyFriend) {
          return { ok: false, message: 'Ce joueur est déjà dans vos amis.' };
        }

        const alreadyRequested = state.requests.some(
          (r) => r.username.toLowerCase() === lower || r.friendCode.toLowerCase() === lower
        );
        if (alreadyRequested) {
          return { ok: false, message: 'Une demande est déjà en attente pour ce joueur.' };
        }

        const isCode = /^qp-[a-z0-9]{4}$/i.test(cleaned);
        const displayName = isCode ? `Joueur_${cleaned.slice(-4).toUpperCase()}` : cleaned.slice(0, 18);
        const code = isCode ? cleaned.toUpperCase() : generateFriendCode();
        const emoji = DEMO_EMOJIS[Math.floor(Math.random() * DEMO_EMOJIS.length)];
        const color = DEMO_COLORS[Math.floor(Math.random() * DEMO_COLORS.length)];

        const newReq: FriendRequest = {
          id: `req-${Date.now()}`,
          username: displayName,
          friendCode: code,
          avatarEmoji: emoji,
          avatarColor: color,
          eloRating: 1150 + Math.floor(Math.random() * 450),
          direction: 'outgoing',
          createdAt: Date.now(),
        };

        set({ requests: [newReq, ...state.requests] });
        return { ok: true, message: `Demande d'ami envoyée à ${displayName} !` };
      },

      acceptRequest: (id: string) => {
        const state = get();
        const req = state.requests.find((r) => r.id === id);
        if (!req) return;

        const newFriend: FriendEntry = {
          id: `friend-${Date.now()}`,
          username: req.username,
          friendCode: req.friendCode,
          avatarEmoji: req.avatarEmoji,
          avatarColor: req.avatarColor,
          eloRating: req.eloRating,
          status: 'online',
          addedAt: Date.now(),
        };

        set({
          friends: [newFriend, ...state.friends],
          requests: state.requests.filter((r) => r.id !== id),
        });
      },

      declineRequest: (id: string) => {
        set((state) => ({
          requests: state.requests.filter((r) => r.id !== id),
        }));
      },

      removeFriend: (id: string) => {
        set((state) => ({
          friends: state.friends.filter((f) => f.id !== id),
        }));
      },
    }),
    {
      name: 'quizpulse-friends-v1',
    }
  )
);
