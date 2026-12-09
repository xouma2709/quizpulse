'use client';

import { useState } from 'react';
import { CheckCircle2, Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePwaInstall } from '@/lib/use-pwa-install';
import { sound } from '@/lib/sound';

interface Props {
  variant?: 'banner' | 'button';
}

export function InstallAppButton({ variant = 'banner' }: Props) {
  const { platform, isInstalled, isIos, installing, triggerInstall } = usePwaInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (isInstalled) {
    if (variant === 'banner') return null;
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-300">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        QuizPulse est installé sur votre appareil !
      </div>
    );
  }

  if (variant === 'banner' && dismissed) return null;

  const handleClick = async () => {
    sound.tap();
    const result = await triggerInstall();
    if (result === 'guide') {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'banner' ? (
        <div className="surface-card flex items-center justify-between gap-3 rounded-2xl border border-sky-400/20 px-3.5 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-white">Installer QuizPulse</p>
              <p className="text-[11px] text-slate-400">
                Plein écran sur votre téléphone, accès en 1 tap
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={installing}
              onClick={handleClick}
              className="btn-tactile flex items-center gap-1.5 rounded-xl border-b-2 border-sky-700 bg-sky-500 px-3 py-2 font-display text-xs font-bold text-slate-950"
            >
              <Download className="h-3.5 w-3.5" />
              {installing ? '...' : 'Installer'}
            </button>
            <button
              type="button"
              aria-label="Masquer"
              onClick={() => setDismissed(true)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={installing}
          onClick={handleClick}
          className="btn-tactile flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 font-display text-sm font-bold text-slate-950"
        >
          <Download className="h-4 w-4" />
          {platform === 'native'
            ? installing
              ? 'Installation...'
              : "Installer l'application maintenant"
            : "Installer l'application sur mon téléphone"}
        </button>
      )}

      {/* Modale d'instructions iOS Safari / installation manuelle */}
      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Installer QuizPulse"
        >
          <div className="surface-card w-full max-w-[420px] space-y-4 rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                Installer QuizPulse sur votre écran d&apos;accueil
              </h3>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setShowGuide(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIos ? (
              <ol className="space-y-3 text-sm text-slate-300">
                <li className="flex items-start gap-3 rounded-2xl bg-[#121822] p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 font-display text-xs font-bold text-sky-300">
                    1
                  </span>
                  <span>
                    Dans <strong>Safari</strong>, appuyez sur le bouton{' '}
                    <strong className="inline-flex items-center gap-1 text-white">
                      Partager <Share className="h-3.5 w-3.5 text-sky-400" />
                    </strong>{' '}
                    en bas de l&apos;écran.
                  </span>
                </li>
                <li className="flex items-start gap-3 rounded-2xl bg-[#121822] p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 font-display text-xs font-bold text-sky-300">
                    2
                  </span>
                  <span>
                    Faites défiler et touchez{' '}
                    <strong className="inline-flex items-center gap-1 text-white">
                      Sur l&apos;écran d&apos;accueil <PlusSquare className="h-3.5 w-3.5 text-emerald-400" />
                    </strong>
                    , puis <strong>Ajouter</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-slate-300">
                <li className="flex items-start gap-3 rounded-2xl bg-[#121822] p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 font-display text-xs font-bold text-sky-300">
                    1
                  </span>
                  <span>
                    Ouvrez le menu de votre navigateur (icône <strong>⋮</strong> en haut à droite sur Chrome Android ou l&apos;icône d&apos;installation dans la barre d&apos;adresse sur ordinateur).
                  </span>
                </li>
                <li className="flex items-start gap-3 rounded-2xl bg-[#121822] p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 font-display text-xs font-bold text-sky-300">
                    2
                  </span>
                  <span>
                    Sélectionnez <strong>« Installer l&apos;application »</strong> ou{' '}
                    <strong>« Ajouter à l&apos;écran d&apos;accueil »</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="btn-tactile flex h-12 w-full items-center justify-center rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-sm font-bold text-white"
            >
              Compris !
            </button>
          </div>
        </div>
      )}
    </>
  );
}
