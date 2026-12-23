import React, { useEffect, useState } from 'react';
import { Check, Play, RefreshCw, Sparkles, Square, Wind, X } from 'lucide-react';
import { STRESS_RELIEF_CHALLENGES } from '../game/loyalty';

interface StressReliefModalProps {
  open: boolean;
  onClose: () => void;
  onComplete: () => void;
}

type BreathPhase = 'inhale' | 'hold' | 'exhale';

const PHASE_CONFIG: Record<BreathPhase, { label: string; seconds: number; scale: string; hint: string }> = {
  inhale: {
    label: 'Inspire doucement',
    seconds: 4,
    scale: 'scale-110',
    hint: 'Par le nez, laisse les épaules redescendre.',
  },
  hold: {
    label: 'Retiens en paix',
    seconds: 4,
    scale: 'scale-110',
    hint: 'Reste immobile, sans forcer.',
  },
  exhale: {
    label: 'Expire lentement',
    seconds: 6,
    scale: 'scale-85',
    hint: 'Relâche la tension du jour ensemble.',
  },
};

const PHASE_ORDER: BreathPhase[] = ['inhale', 'hold', 'exhale'];

export const StressReliefModal: React.FC<StressReliefModalProps> = ({
  open,
  onClose,
  onComplete,
}) => {
  const [tab, setTab] = useState<'breath' | 'challenge'>('breath');

  // Breathing 4-4-6 state
  const [breathRunning, setBreathRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [phaseSec, setPhaseSec] = useState(PHASE_CONFIG.inhale.seconds);
  const [cyclesDone, setCyclesDone] = useState(0);
  const [rewarded, setRewarded] = useState(false);

  // Mini-challenge state
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [challengeSec, setChallengeSec] = useState<number | null>(null);
  const [challengeDone, setChallengeDone] = useState(false);

  useEffect(() => {
    if (!open) {
      setBreathRunning(false);
      setPhaseIdx(0);
      setPhaseSec(PHASE_CONFIG.inhale.seconds);
      setCyclesDone(0);
      setRewarded(false);
      setChallengeSec(null);
      setChallengeDone(false);
    }
  }, [open]);

  // Breathing timer tick
  useEffect(() => {
    if (!open || !breathRunning) return;
    const timer = window.setInterval(() => {
      setPhaseSec((prev) => {
        if (prev > 1) return prev - 1;
        const nextIdx = (phaseIdx + 1) % PHASE_ORDER.length;
        setPhaseIdx(nextIdx);
        if (nextIdx === 0) {
          setCyclesDone((c) => {
            const nextCount = c + 1;
            if (nextCount >= 2 && !rewarded) {
              setRewarded(true);
              onComplete();
            }
            return nextCount;
          });
        }
        return PHASE_CONFIG[PHASE_ORDER[nextIdx]].seconds;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, breathRunning, phaseIdx, rewarded, onComplete]);

  // Challenge countdown tick
  useEffect(() => {
    if (!open || challengeSec === null || challengeSec <= 0) return;
    const timer = window.setInterval(() => {
      setChallengeSec((prev) => {
        if (prev === null || prev <= 1) {
          setChallengeDone(true);
          if (!rewarded) {
            setRewarded(true);
            onComplete();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, challengeSec, rewarded, onComplete]);

  if (!open) return null;

  const phaseKey = PHASE_ORDER[phaseIdx];
  const phase = PHASE_CONFIG[phaseKey];
  const challenge = STRESS_RELIEF_CHALLENGES[challengeIdx];

  const handleNextChallenge = () => {
    setChallengeIdx((i) => (i + 1) % STRESS_RELIEF_CHALLENGES.length);
    setChallengeSec(null);
    setChallengeDone(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1821]/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pause détente et anti-stress"
    >
      <div className="w-full max-w-lg bg-[#FAF8F5] border border-[#E6DFD5] rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="bg-white border-b border-[#E6DFD5] px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#1E1821] leading-none">
              Détente &amp; souffle
            </h2>
            <p className="text-xs text-[#6A5F69] mt-1">
              Évacuer le stress avant de continuer en équipe
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la pause détente"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#6A5F69] hover:text-[#1E1821] hover:bg-[#FAF8F5]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="bg-white border-b border-[#E6DFD5] px-6 py-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('breath')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
              tab === 'breath' ? 'bg-[#F7F1E3] text-[#8E6524]' : 'text-[#6A5F69] hover:text-[#1E1821]'
            }`}
          >
            <Wind className="w-4 h-4" aria-hidden="true" />
            <span>Respiration 4-4-6</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('challenge')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
              tab === 'challenge' ? 'bg-[#F7F1E3] text-[#8E6524]' : 'text-[#6A5F69] hover:text-[#1E1821]'
            }`}
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Défi éclair</span>
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {tab === 'breath' ? (
            <div className="flex flex-col items-center text-center space-y-6">
              <div className="relative h-48 w-48 flex items-center justify-center">
                <div
                  className={`absolute inset-4 rounded-full bg-[#F7F1E3] border border-[#B88A44]/40 transition-transform duration-1000 ease-in-out ${
                    breathRunning ? phase.scale : 'scale-95'
                  }`}
                />
                <div
                  className={`absolute inset-9 rounded-full bg-white border border-[#B88A44]/60 shadow-sm transition-transform duration-1000 ease-in-out flex flex-col items-center justify-center ${
                    breathRunning ? phase.scale : 'scale-95'
                  }`}
                >
                  <span className="font-serif text-4xl font-medium text-[#1E1821] lining-nums tabular-nums">
                    {breathRunning ? phaseSec : '4·4·6'}
                  </span>
                  <span className="text-[11px] text-[#6A5F69] mt-1">
                    {breathRunning ? 'secondes' : 'rythme calme'}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-serif text-2xl font-medium text-[#1E1821]">
                  {breathRunning ? phase.label : 'Prêts à souffler ensemble ?'}
                </h3>
                <p className="text-sm text-[#6A5F69] max-w-xs mx-auto">
                  {breathRunning
                    ? phase.hint
                    : 'Deux cycles complets (28 s) suffisent pour faire baisser la pression et gagner +10 points de fidélité.'}
                </p>
              </div>

              <div className="text-xs font-mono tabular-nums text-[#6A5F69]">
                Cycles effectués : {cyclesDone} / 2
              </div>

              <div className="flex items-center gap-3">
                {breathRunning ? (
                  <button
                    type="button"
                    onClick={() => setBreathRunning(false)}
                    className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl border border-[#E6DFD5] bg-white text-[#1E1821] text-sm font-medium hover:border-[#7C223D]/40"
                  >
                    <Square className="w-4 h-4" aria-hidden="true" />
                    <span>Arrêter</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPhaseIdx(0);
                      setPhaseSec(PHASE_CONFIG.inhale.seconds);
                      setBreathRunning(true);
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31]"
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Commencer le cycle</span>
                  </button>
                )}
              </div>

              {rewarded && (
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[#2E5A46] bg-[#ECF3EF] px-4 py-2 rounded-xl">
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>+10 points de fidélité ajoutés à votre duo</span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center space-y-6">
              <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-3">
                <p className="text-xs font-medium text-[#B88A44]">
                  Défi {challengeIdx + 1} sur {STRESS_RELIEF_CHALLENGES.length} · {challenge.seconds} s
                </p>
                <h3 className="font-serif text-3xl font-medium text-[#1E1821]">
                  {challenge.title}
                </h3>
                <p className="text-sm sm:text-base text-[#6A5F69] leading-relaxed">
                  {challenge.prompt}
                </p>
                {challengeSec !== null && (
                  <div className="pt-2 font-serif text-4xl font-medium text-[#7C223D] lining-nums tabular-nums">
                    {challengeSec > 0 ? `${challengeSec} s` : 'Bravo !'}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                {challengeSec === null && (
                  <button
                    type="button"
                    onClick={() => {
                      setChallengeDone(false);
                      setChallengeSec(challenge.seconds);
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31]"
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Lancer le chrono</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleNextChallenge}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl border border-[#E6DFD5] bg-white text-[#1E1821] text-sm font-medium hover:border-[#7C223D]/40"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>Autre défi</span>
                </button>
              </div>

              {(challengeDone || rewarded) && (
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[#2E5A46] bg-[#ECF3EF] px-4 py-2 rounded-xl">
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Beau moment d’équipe · +10 points gagnés</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
