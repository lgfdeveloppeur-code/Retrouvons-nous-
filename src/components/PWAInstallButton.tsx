import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'subtle';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'subtle' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const btnClass =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] transition-colors whitespace-nowrap shrink-0 min-h-[44px]'
      : 'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#E6DFD5] bg-white text-[#1E1821] text-sm font-medium hover:border-[#7C223D]/40 hover:text-[#7C223D] transition-colors whitespace-nowrap shrink-0 min-h-[44px]';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={btnClass}>
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Installer l’application</span>
      </button>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setShowGuide(true)} className={btnClass}>
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{isIOS ? 'Installer sur iPhone' : 'Ajouter sur mobile'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1821]/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md bg-white border border-[#E6DFD5] rounded-2xl p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <h3 id="pwa-guide-title" className="font-serif text-2xl text-[#1E1821]">
                Installer Retrouvons-nous
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fermer le guide d’installation"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#6A5F69] hover:text-[#1E1821] hover:bg-[#FAF8F5]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-[#6A5F69] leading-relaxed">
                <li>
                  1. Ouvrez ce lien dans <strong className="text-[#1E1821]">Safari</strong>.
                </li>
                <li className="flex items-start gap-2">
                  <span>2. Touchez le bouton</span>
                  <span className="inline-flex items-center gap-1 text-[#1E1821] font-medium">
                    <Share className="w-4 h-4 text-[#7C223D]" aria-hidden="true" /> Partager
                  </span>
                  <span>en bas de l’écran.</span>
                </li>
                <li>
                  3. Choisissez <strong className="text-[#1E1821]">Sur l’écran d’accueil</strong>.
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-[#6A5F69] leading-relaxed">
                <li>
                  1. Sur <strong className="text-[#1E1821]">Android (Chrome)</strong>, ouvrez le menu en haut à droite.
                </li>
                <li>
                  2. Appuyez sur <strong className="text-[#1E1821]">Installer l’application</strong> ou{' '}
                  <strong className="text-[#1E1821]">Ajouter à l’écran d’accueil</strong>.
                </li>
                <li>
                  3. Sur <strong className="text-[#1E1821]">iPhone (Safari)</strong>, utilisez{' '}
                  <strong className="text-[#1E1821]">Partager → Sur l’écran d’accueil</strong>.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] transition-colors"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </>
  );
};
