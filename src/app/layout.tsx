import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Space_Grotesk } from 'next/font/google';
import './globals.css';
import { AppBootstrap } from '@/components/AppBootstrap';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['400', '500', '600', '700', '800'],
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['600', '700'],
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
  themeColor: '#0D1117',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${plusJakarta.variable} ${spaceGrotesk.variable}`}>
      <body className="min-h-[100dvh] bg-[#0D1117] text-slate-50 antialiased selection:bg-[#FF5A36]/30">
        <AppBootstrap />
        <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col bg-[#0D1117] shadow-2xl md:border-x md:border-white/[0.06]">
          {children}
        </div>
      </body>
    </html>
  );
}
