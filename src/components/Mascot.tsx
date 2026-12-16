'use client';

import { useState } from 'react';
import { sound } from '@/lib/sound';

export type MascotMood = 'idle' | 'happy' | 'party' | 'thinking' | 'celebrate';
export type MascotSize = 'sm' | 'md' | 'lg' | 'hero';

interface MascotProps {
  mood?: MascotMood;
  size?: MascotSize;
  withPodium?: boolean;
  speech?: string;
  interactive?: boolean;
  className?: string;
}

const SIZE_MAP: Record<MascotSize, { box: string; podium: string }> = {
  sm: { box: 'h-16 w-16', podium: 'h-3 w-16 -mt-2' },
  md: { box: 'h-24 w-24', podium: 'h-4 w-24 -mt-3' },
  lg: { box: 'h-36 w-36', podium: 'h-5 w-36 -mt-3.5' },
  hero: {
    box: 'h-[36dvh] w-[36dvh] min-h-[200px] min-w-[200px] max-h-[340px] max-w-[340px]',
    podium: 'h-8 w-52 -mt-5',
  },
};

/**
 * Composant Mascotte réutilisable dans toute l'application.
 *
 * Pour intégrer la mascotte 3D définitive sans toucher au code :
 * - Déposez `public/images/mascot.png` (utilisé partout par défaut)
 * - Optionnel : `public/images/mascot-happy.png`, `mascot-party.png`, `mascot-thinking.png`, `mascot-celebrate.png`
 *
 * Tant que l'image 3D n'est pas encore déposée, un rendu vectoriel du chien noir & feu sert de fallback propre.
 */
export function Mascot({
  mood = 'idle',
  size = 'md',
  withPodium = false,
  speech,
  interactive = true,
  className = '',
}: MascotProps) {
  const [imgStep, setImgStep] = useState<'mood' | 'default' | 'fallback'>(
    mood === 'idle' ? 'default' : 'mood',
  );
  const [bouncing, setBouncing] = useState(false);

  const dims = SIZE_MAP[size];
  const imgSrc =
    imgStep === 'mood' ? `/images/mascot-${mood}.png` : '/images/mascot.png';

  const handleTap = () => {
    if (!interactive) return;
    sound.tap();
    setBouncing(true);
    setTimeout(() => setBouncing(false), 260);
  };

  return (
    <div className={`relative flex flex-col items-center ${className}`}>
      {speech && (
        <div className="mb-2 max-w-[240px] rounded-2xl border border-white/15 bg-[#1B2744] px-3.5 py-1.5 text-center text-xs font-bold text-slate-100 shadow-lg">
          {speech}
        </div>
      )}

      <button
        type="button"
        onClick={handleTap}
        aria-label="Mascotte QuizPulse"
        className={`relative flex flex-col items-center focus:outline-none ${
          interactive ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        <div
          className={`relative z-10 flex items-center justify-center transition-transform duration-200 ${
            dims.box
          } ${bouncing ? 'scale-110 -rotate-3' : 'animate-mascot'}`}
        >
          {imgStep !== 'fallback' ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imgSrc}
              alt="Mascotte QuizPulse"
              className="h-full w-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.45)]"
              onError={() => {
                if (imgStep === 'mood') setImgStep('default');
                else setImgStep('fallback');
              }}
            />
          ) : (
            <FallbackDogSvg mood={mood} />
          )}
        </div>

        {withPodium && <div className={`arena-podium z-0 ${dims.podium}`} />}
      </button>
    </div>
  );
}

/** Fallback vectoriel fidèle au chien noir & feu à oreilles tombantes dorées */
function FallbackDogSvg({ mood }: { mood: MascotMood }) {
  const showCrown = mood === 'idle' || mood === 'celebrate' || mood === 'party';

  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full drop-shadow-[0_10px_14px_rgba(0,0,0,0.4)]"
    >
      {/* Arceau casque gaming */}
      <path
        d="M46 96C46 56 70 34 100 34C130 34 154 56 154 96"
        stroke="#33A8FF"
        strokeWidth="11"
        strokeLinecap="round"
      />
      {/* Corps noir & poitrail feu */}
      <rect x="64" y="134" width="72" height="46" rx="22" fill="#1C1F26" />
      <path d="M84 136C84 154 91 168 100 168C109 168 116 154 116 136H84Z" fill="#E39B47" />
      {/* Oreilles tombantes dorées */}
      <path d="M56 74C40 82 36 106 46 122C54 132 66 124 68 108L56 74Z" fill="#C97E2E" />
      <path d="M144 74C160 82 164 106 154 122C146 132 134 124 132 108L144 74Z" fill="#C97E2E" />
      {/* Tête dorée */}
      <ellipse cx="100" cy="102" rx="46" ry="40" fill="#E39B47" />
      {/* Museau plus clair */}
      <ellipse cx="100" cy="116" rx="24" ry="18" fill="#F4C178" />
      {/* Écouteurs */}
      <rect x="36" y="84" width="16" height="30" rx="8" fill="#1E293B" />
      <rect x="40" y="90" width="7" height="18" rx="3.5" fill="#FFC83D" />
      <rect x="148" y="84" width="16" height="30" rx="8" fill="#1E293B" />
      <rect x="153" y="90" width="7" height="18" rx="3.5" fill="#FFC83D" />
      {/* Grands yeux marron expressifs */}
      <g className="animate-blink">
        <circle cx="82" cy="96" r="9.5" fill="#3B2314" />
        <circle cx="82" cy="96" r="6" fill="#140C07" />
        <circle cx="79" cy="92.5" r="2.8" fill="#FFFFFF" />
        <circle cx="118" cy="96" r="9.5" fill="#3B2314" />
        <circle cx="118" cy="96" r="6" fill="#140C07" />
        <circle cx="115" cy="92.5" r="2.8" fill="#FFFFFF" />
      </g>
      {/* Truffe & sourire */}
      <ellipse cx="100" cy="112" rx="8" ry="5.5" fill="#18181B" />
      <ellipse cx="98" cy="110.5" rx="2.2" ry="1.2" fill="#FFFFFF" opacity="0.4" />
      <path
        d={
          mood === 'thinking'
            ? 'M92 124H108'
            : 'M89 121C93 128 107 128 111 121'
        }
        stroke="#18181B"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      {/* Petite couronne dorée */}
      {showCrown && (
        <path
          d="M84 52L88 64H112L116 52L106 58L100 46L94 58L84 52Z"
          fill="#FFC83D"
        />
      )}
    </svg>
  );
}
