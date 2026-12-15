import type { Metadata, Viewport } from 'next';
import { Outfit, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AppBootstrap } from '@/components/AppBootstrap';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['500', '600', '700', '800'],
});

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['600', '700', '800', '900'],
});

export const metadata: Metadata = {
  title: 'QuizPulse — Quiz Multijoueur Temps Réel',
  description:
    'Affrontez vos amis ou le monde entier en temps réel : logique, maths, culture G, géographie interactive, cinéma, people et 7 mécaniques de jeu.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'QuizPulse',
  },
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#11192E',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${plusJakarta.variable} ${outfit.variable}`}>
      <body className="h-[100dvh] overflow-hidden bg-[#090E1A] text-slate-50 antialiased selection:bg-[#FFC83D]/30">
        <AppBootstrap />
        <div className="relative mx-auto flex h-[100dvh] w-full max-w-[480px] flex-col overflow-hidden bg-[#11192E] shadow-2xl md:border-x md:border-white/[0.08]">
          {children}
        </div>
      </body>
    </html>
  );
}
