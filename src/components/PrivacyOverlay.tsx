import React, { useState } from 'react';
import { Eye, Lock } from 'lucide-react';
import { hasPrivacyPin, verifyPrivacyPin } from '../lib/studioService';
import { triggerHaptic } from '../lib/sound';

interface PrivacyOverlayProps {
  active: boolean;
  onUnlock: () => void;
}

export const PrivacyOverlay: React.FC<PrivacyOverlayProps> = ({ active, onUnlock }) => {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const pinRequired = hasPrivacyPin();

  if (!active) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinRequired) {
      triggerHaptic('tap');
      onUnlock();
      return;
    }
    const ok = await verifyPrivacyPin(pin);
    if (!ok) {
      setErr('Code PIN incorrect.');
      setPin('');
      return;
    }
    setErr(null);
    setPin('');
    triggerHaptic('success');
    onUnlock();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mode discret actif"
      className="fixed inset-0 z-[80] bg-[#161318]/92 backdrop-blur-xl flex items-center justify-center p-6 text-center"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-xs rounded-3xl bg-[#221D26] border border-[#39313F] p-7 space-y-5 text-[#F2ECF0] shadow-2xl"
      >
        <div className="mx-auto w-12 h-12 rounded-2xl bg-[#362029] flex items-center justify-center text-[#E2BE78]">
          {pinRequired ? <Lock className="w-5 h-5" aria-hidden="true" /> : <Eye className="w-5 h-5" aria-hidden="true" />}
        </div>
        <div className="space-y-1.5">
          <h2 className="font-serif text-2xl font-medium">Mode discret actif</h2>
          <p className="text-xs text-[#B6A9B2] leading-relaxed">
            {pinRequired
              ? 'Saisissez votre code PIN à 4 chiffres pour reprendre la session privée.'
              : 'L’écran est temporairement masqué pour préserver votre intimité.'}
          </p>
        </div>

        {pinRequired && (
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="••••"
            aria-label="Code PIN discret"
            className="w-full min-h-[48px] rounded-xl bg-[#161318] border border-[#39313F] text-center font-mono text-2xl tracking-[0.45em] text-[#F2ECF0] focus:border-[#E2BE78] focus:outline-none"
          />
        )}

        {err && <p role="alert" className="text-xs text-[#F29BA8]">{err}</p>}

        <button
          type="submit"
          className="w-full min-h-[46px] rounded-xl bg-[#A83B58] text-white text-sm font-medium hover:bg-[#8F2F49] transition-colors"
        >
          Reprendre la session
        </button>
      </form>
    </div>
  );
};
