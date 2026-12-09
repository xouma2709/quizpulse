'use client';

import { useRef, useState } from 'react';
import type { AnswerPayload, GeoPinPrompt, GeoPinSolution } from '@/types/game';
import { haversineKm } from '@/lib/game-engine/scoring';
import { MapPin } from 'lucide-react';
import { sound } from '@/lib/sound';

interface Props {
  prompt: GeoPinPrompt;
  solution?: GeoPinSolution;
  revealed: boolean;
  disabled: boolean;
  submittedAnswer?: AnswerPayload;
  onSubmit: (answer: AnswerPayload) => void;
}

/** Projection équirectangulaire directe : lng [-180..180] -> x [0..360], lat [90..-90] -> y [0..180] */
function latLngToSvg(lat: number, lng: number) {
  return { x: lng + 180, y: 90 - lat };
}

export function GeoPinMapQuestion({ prompt, solution, revealed, disabled, submittedAnswer, onSubmit }: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);

  const submittedPin =
    submittedAnswer && submittedAnswer.type === 'geo_pin'
      ? { lat: submittedAnswer.lat, lng: submittedAnswer.lng }
      : null;

  const activePin = submittedPin ?? pin;
  const locked = disabled || revealed || submittedPin !== null;

  const handlePointer = (e: React.MouseEvent<SVGSVGElement>) => {
    if (locked || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const lng = Math.max(-180, Math.min(180, relX * 360 - 180));
    const lat = Math.max(-85, Math.min(85, 90 - relY * 180));
    sound.tap();
    setPin({ lat: Number(lat.toFixed(2)), lng: Number(lng.toFixed(2)) });
  };

  const userSvg = activePin ? latLngToSvg(activePin.lat, activePin.lng) : null;
  const targetSvg = revealed && solution ? latLngToSvg(solution.lat, solution.lng) : null;
  const distKm =
    revealed && solution && activePin
      ? Math.round(haversineKm(activePin.lat, activePin.lng, solution.lat, solution.lng))
      : null;

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="surface-card rounded-3xl p-4">
        <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
          <MapPin className="h-3.5 w-3.5" /> Carte Interactive
        </span>
        <h2 className="font-display text-xl font-bold leading-snug text-slate-50">
          {prompt.question}
        </h2>
        {prompt.hint && <p className="mt-1 text-xs text-slate-400">Indice : {prompt.hint}</p>}
      </div>

      <div className="surface-card overflow-hidden rounded-3xl p-2.5">
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0B192C]">
          <svg
            ref={svgRef}
            viewBox="0 0 360 180"
            onClick={handlePointer}
            className={`block w-full select-none ${locked ? 'cursor-default' : 'cursor-crosshair'}`}
            role="img"
            aria-label="Carte du monde interactive"
          >
            {/* Océan & méridiens légers */}
            <rect width="360" height="180" fill="#0A1D33" />
            <line x1="0" y1="90" x2="360" y2="90" stroke="rgba(148,163,184,0.16)" strokeWidth="0.6" strokeDasharray="3 3" />
            <line x1="180" y1="0" x2="180" y2="180" stroke="rgba(148,163,184,0.14)" strokeWidth="0.6" strokeDasharray="3 3" />
            <line x1="0" y1="45" x2="360" y2="45" stroke="rgba(148,163,184,0.08)" strokeWidth="0.4" />
            <line x1="0" y1="135" x2="360" y2="135" stroke="rgba(148,163,184,0.08)" strokeWidth="0.4" />

            {/* Continents stylisés en projection équirectangulaire précise */}
            <g fill="#223A52" stroke="#3B5B78" strokeWidth="0.7" strokeLinejoin="round">
              {/* Amérique du Nord */}
              <path d="M 22,22 L 54,18 L 95,20 L 122,30 L 116,44 L 106,52 L 98,64 L 88,70 L 82,76 L 96,82 L 94,85 L 78,79 L 68,66 L 56,55 L 48,40 L 28,36 Z" />
              {/* Groenland */}
              <path d="M 128,10 L 154,10 L 158,24 L 140,32 L 130,24 Z" />
              {/* Islande */}
              <path d="M 155,24 L 164,24 L 164,28 L 156,28 Z" />
              {/* Amérique du Sud */}
              <path d="M 98,84 L 116,84 L 134,94 L 146,104 L 142,120 L 126,138 L 114,148 L 106,144 L 108,125 L 100,104 Z" />
              {/* Europe */}
              <path d="M 171,52 L 176,40 L 185,36 L 194,24 L 210,22 L 222,30 L 220,44 L 206,50 L 194,52 L 184,48 L 176,54 Z" />
              {/* Royaume-Uni */}
              <path d="M 173,34 L 179,34 L 179,41 L 174,41 Z" />
              {/* Afrique */}
              <path d="M 168,56 L 192,55 L 212,60 L 224,74 L 232,82 L 220,104 L 212,122 L 200,126 L 192,114 L 188,92 L 172,82 L 164,70 Z" />
              {/* Madagascar */}
              <path d="M 225,104 L 230,104 L 228,116 L 224,115 Z" />
              {/* Asie */}
              <path d="M 214,22 L 260,18 L 312,22 L 336,30 L 320,44 L 308,58 L 298,74 L 284,82 L 274,72 L 260,78 L 250,68 L 234,74 L 222,62 L 218,46 Z" />
              {/* Japon */}
              <path d="M 314,48 L 322,46 L 324,56 L 316,59 Z" />
              {/* Indonésie */}
              <path d="M 284,88 L 302,90 L 306,96 L 288,95 Z" />
              {/* Australie */}
              <path d="M 294,106 L 322,104 L 334,116 L 330,132 L 312,134 L 296,124 Z" />
              {/* Nouvelle-Zélande */}
              <path d="M 344,126 L 351,126 L 348,138 L 342,136 Z" />
            </g>

            {/* Ligne de distance à la révélation */}
            {revealed && userSvg && targetSvg && (
              <line
                x1={userSvg.x}
                y1={userSvg.y}
                x2={targetSvg.x}
                y2={targetSvg.y}
                stroke="#F59E0B"
                strokeWidth="1.4"
                strokeDasharray="3 2"
              />
            )}

            {/* Pin cible (révélation) */}
            {revealed && targetSvg && (
              <g transform={`translate(${targetSvg.x}, ${targetSvg.y})`}>
                <circle r="7" fill="rgba(16,185,129,0.28)" />
                <circle r="3.4" fill="#10B981" stroke="#ECFDF5" strokeWidth="1.2" />
              </g>
            )}

            {/* Pin joueur */}
            {userSvg && (
              <g transform={`translate(${userSvg.x}, ${userSvg.y})`}>
                <circle r="6" fill="rgba(255,90,54,0.28)" />
                <circle r="3.2" fill="#FF5A36" stroke="#FFFFFF" strokeWidth="1.2" />
              </g>
            )}
          </svg>
        </div>

        <div className="mt-2.5 flex items-center justify-between px-1.5 text-xs">
          {revealed && solution ? (
            <>
              <span className="font-semibold text-emerald-300">📍 {solution.placeName}</span>
              <span className="font-display font-bold text-amber-300">
                {distKm !== null ? `Écart : ${distKm.toLocaleString('fr-FR')} km` : 'Aucun pin placé'}
              </span>
            </>
          ) : activePin ? (
            <span className="text-slate-300">
              Pin posé : {activePin.lat.toFixed(1)}°, {activePin.lng.toFixed(1)}°
            </span>
          ) : (
            <span className="text-slate-400">Touchez n&apos;importe où sur la carte pour poser votre pin</span>
          )}
        </div>
      </div>

      <button
        type="button"
        disabled={locked || !pin}
        onClick={() => {
          if (!pin) return;
          sound.tap();
          onSubmit({ type: 'geo_pin', lat: pin.lat, lng: pin.lng });
        }}
        className="btn-tactile flex h-13 w-full items-center justify-center rounded-2xl border-b-4 border-[#C73717] bg-[#FF5A36] font-display text-base font-bold text-white disabled:opacity-40"
      >
        {submittedPin ? 'Position verrouillée !' : pin ? 'Confirmer cette position' : 'Touchez la carte d\'abord'}
      </button>
    </div>
  );
}
