import React, { useEffect, useMemo, useState } from 'react';
import { type FestiveIntensity } from '../lib/festive';

interface FestiveOverlayProps {
  active: boolean;
  intensity?: FestiveIntensity;
}

interface FlakeSpec {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  driftPx: number;
  kind: 'snow' | 'gold';
}

export const FestiveOverlay: React.FC<FestiveOverlayProps> = ({
  active,
  intensity = 'doux',
}) => {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const count = intensity === 'enchante' ? 28 : 14;

  const flakes = useMemo<FlakeSpec[]>(() => {
    return Array.from({ length: count }, (_, i) => {
      const seed = (i * 37 + 13) % 100;
      const isGold = i % 3 === 0;
      return {
        id: i,
        leftPct: (seed * 0.96 + (i % 5) * 1.1) % 98,
        sizePx: isGold ? 4 + (i % 3) * 1.5 : 5 + (i % 4) * 1.8,
        durationSec: 11 + (i % 7) * 2.1,
        delaySec: -(i * 1.7),
        driftPx: ((i % 2 === 0 ? 1 : -1) * (12 + (i % 5) * 6)),
        kind: isGold ? 'gold' : 'snow',
      };
    });
  }, [count]);

  if (!active || reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-20 pointer-events-none overflow-hidden select-none"
    >
      <style>{`
        @keyframes rn-festive-fall {
          0% {
            transform: translate3d(0, -24px, 0);
            opacity: 0;
          }
          12% {
            opacity: 0.72;
          }
          85% {
            opacity: 0.52;
          }
          100% {
            transform: translate3d(var(--rn-drift, 18px), 104vh, 0);
            opacity: 0;
          }
        }
      `}</style>
      {flakes.map((flake) => (
        <span
          key={flake.id}
          style={{
            position: 'absolute',
            top: 0,
            left: `${flake.leftPct}%`,
            width: `${flake.sizePx}px`,
            height: `${flake.sizePx}px`,
            borderRadius: '9999px',
            backgroundColor: flake.kind === 'gold' ? 'rgba(212, 175, 102, 0.75)' : 'rgba(255, 255, 255, 0.85)',
            boxShadow:
              flake.kind === 'gold'
                ? '0 0 8px rgba(212, 175, 102, 0.55)'
                : '0 0 6px rgba(124, 34, 61, 0.16)',
            animation: `rn-festive-fall ${flake.durationSec}s linear ${flake.delaySec}s infinite`,
            // @ts-expect-error custom CSS var for subtle sway
            '--rn-drift': `${flake.driftPx}px`,
          }}
        />
      ))}
    </div>
  );
};
