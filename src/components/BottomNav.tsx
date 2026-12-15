'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, Home, Swords, User, Users } from 'lucide-react';
import { sound } from '@/lib/sound';

const NAV_ITEMS = [
  { href: '/', label: 'Accueil', icon: Home },
  { href: '/matchmaking', label: 'Arène', icon: Swords },
  { href: '/room/new', label: 'Amis', icon: Users },
  { href: '/daily', label: 'Défi', icon: CalendarDays },
  { href: '/profile', label: 'Profil', icon: User },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigation principale"
      className="pb-safe sticky bottom-0 z-30 mt-auto border-t border-white/[0.08] bg-[#0B1120]/95 backdrop-blur-md"
    >
      <div className="grid grid-cols-5 px-2 pt-2">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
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
      </div>
    </nav>
  );
}
