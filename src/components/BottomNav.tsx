'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Grid2x2, Home, Play, User, Users } from 'lucide-react';
import { sound } from '@/lib/sound';

const LEFT_ITEMS = [
  { href: '/', label: 'Accueil', icon: Home },
  { href: '/friends', label: 'Amis', icon: Users },
];

const RIGHT_ITEMS = [
  { href: '/solo', label: 'Thèmes', icon: Grid2x2 },
  { href: '/profile', label: 'Profil', icon: User },
];

export function BottomNav() {
  const pathname = usePathname();
  const playActive =
    pathname.startsWith('/matchmaking') ||
    pathname.startsWith('/room') ||
    pathname.startsWith('/play');

  return (
    <nav
      aria-label="Navigation principale"
      className="pb-safe relative z-30 mt-auto shrink-0 border-t border-white/[0.08] bg-[#0B1120]/95 backdrop-blur-md"
    >
      <div className="grid grid-cols-5 items-end px-2 pt-2">
        {LEFT_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => sound.tap()}
              className={`flex flex-col items-center gap-1 rounded-2xl py-1.5 font-display text-[11px] font-bold transition-colors ${
                active ? 'text-[#FFC83D]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'stroke-[2.5]' : 'stroke-[1.9]'}`} />
              <span>{label}</span>
            </Link>
          );
        })}

        {/* Bouton central JOUER mis en évidence */}
        <div className="flex flex-col items-center">
          <Link
            href="/matchmaking"
            onClick={() => sound.tap()}
            aria-label="Jouer"
            className={`btn-tactile btn-gold -mt-6 flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#0B1120] ${
              playActive ? 'ring-2 ring-[#FFC83D]/70' : ''
            }`}
          >
            <Play className="ml-0.5 h-6 w-6 fill-current" />
          </Link>
          <span className="mt-1 font-display text-[11px] font-extrabold text-[#FFC83D]">
            Jouer
          </span>
        </div>

        {RIGHT_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => sound.tap()}
              className={`flex flex-col items-center gap-1 rounded-2xl py-1.5 font-display text-[11px] font-bold transition-colors ${
                active ? 'text-[#FFC83D]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'stroke-[2.5]' : 'stroke-[1.9]'}`} />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
