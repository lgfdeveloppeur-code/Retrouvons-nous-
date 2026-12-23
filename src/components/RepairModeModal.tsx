import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, HeartHandshake, X } from 'lucide-react';
import { type RepairEntry } from '../game/studio';
import { playSoftChime, triggerHaptic } from '../lib/sound';

interface RepairModeModalProps {
  open: boolean;
  soundEnabled: boolean;
  onClose: () => void;
  onComplete: (entry: RepairEntry) => void;
}

const STEPS = [
  {
    key: 'felt' as const,
    kicker: 'Étape 1 sur 3',
    title: 'Ce que j’ai ressenti',
    description: 'Décrivez votre émotion en « je », sans accusation ni reproche.',
    placeholder: 'Ex. Quand la conversation s’est tendue, je me suis senti·e dépassé·e et j’ai eu peur qu’on s’éloigne…',
  },
  {
    key: 'understood' as const,
    kicker: 'Étape 2 sur 3',
    title: 'Ce que j’ai compris de toi',
    description: 'Essayez de résumer avec bienveillance ce qui a pu compter ou blesser l’autre.',
    placeholder: 'Ex. J’ai compris que tu avais besoin d’être écouté·e jusqu’au bout avant que je propose une solution…',
  },
  {
    key: 'gesture' as const,
    kicker: 'Étape 3 sur 3',
    title: 'Un petit geste concret',
    description: 'Choisissez une action simple et apaisante à faire dès ce soir ou demain.',
    placeholder: 'Ex. On respire ensemble, puis on se prépare une boisson chaude sans téléphone pendant 15 minutes.',
  },
];

export const RepairModeModal: React.FC<RepairModeModalProps> = ({
  open,
  soundEnabled,
  onClose,
  onComplete,
}) => {
  const [step, setStep] = useState(0);
  const [felt, setFelt] = useState('');
  const [understood, setUnderstood] = useState('');
  const [gesture, setGesture] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const current = STEPS[step];
  const value = step === 0 ? felt : step === 1 ? understood : gesture;
  const setValue = (v: string) => {
    setError(null);
    if (step === 0) setFelt(v);
    else if (step === 1) setUnderstood(v);
    else setGesture(v);
  };

  const handleNext = () => {
    if (value.trim().length < 5) {
      setError('Écris au moins quelques mots sincères pour avancer.');
      return;
    }
    triggerHaptic('tap');
    if (step < 2) {
      setStep(step + 1);
      if (soundEnabled) playSoftChime('turn');
      return;
    }
    const entry: RepairEntry = {
      id: `rep_${Date.now().toString(36)}`,
      felt: felt.trim(),
      understood: understood.trim(),
      gesture: gesture.trim(),
      createdAtMs: Date.now(),
    };
    if (soundEnabled) playSoftChime('calm');
    triggerHaptic('success');
    onComplete(entry);
    setStep(0);
    setFelt('');
    setUnderstood('');
    setGesture('');
    setError(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mode Réparation rapide"
      className="fixed inset-0 z-50 bg-[#1E1821]/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg bg-[#FAF8F5] border border-[#E6DFD5] rounded-3xl shadow-2xl overflow-hidden animate-gentle-reveal">
        <div className="px-6 py-4 bg-white border-b border-[#E6DFD5] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HeartHandshake className="w-5 h-5 text-[#2E5A46]" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-medium text-[#2E5A46]">{current.kicker}</p>
              <h2 className="font-serif text-xl font-medium text-[#1E1821]">
                Réparation rapide
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fermer la réparation rapide"
            onClick={onClose}
            className="w-9 h-9 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] flex items-center justify-center text-[#6A5F69] hover:text-[#1E1821]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex gap-1.5">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  idx <= step ? 'bg-[#2E5A46]' : 'bg-[#E6DFD5]'
                }`}
              />
            ))}
          </div>

          <div className="space-y-1.5">
            <h3 className="font-serif text-2xl font-medium text-[#1E1821]">
              {current.title}
            </h3>
            <p className="text-xs sm:text-sm text-[#6A5F69] leading-relaxed">
              {current.description}
            </p>
          </div>

          <textarea
            rows={4}
            maxLength={400}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={current.placeholder}
            className="w-full p-4 rounded-2xl border border-[#E6DFD5] bg-white text-sm text-[#1E1821] focus:border-[#2E5A46] focus:outline-none resize-y"
          />

          {error && (
            <p role="alert" className="text-xs text-[#8E1C2E]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl border border-[#E6DFD5] bg-white text-xs sm:text-sm font-medium text-[#6A5F69] disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Retour</span>
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#2E5A46] text-white text-xs sm:text-sm font-medium hover:bg-[#234737]"
            >
              {step < 2 ? (
                <>
                  <span>Étape suivante</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Sceller l’apaisement (+15 pts)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
