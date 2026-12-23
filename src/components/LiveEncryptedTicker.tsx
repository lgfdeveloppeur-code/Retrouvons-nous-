import React from 'react';
import { Lock } from 'lucide-react';
import { type PublicTickerSnapshot } from '../lib/presenceService';

interface LiveEncryptedTickerProps {
  enabled: boolean;
  label?: string;
  snapshot: PublicTickerSnapshot | null;
}

export const LiveEncryptedTicker: React.FC<LiveEncryptedTickerProps> = ({
  enabled,
  label = 'Bande passante cryptée',
  snapshot,
}) => {
  if (!enabled || !snapshot) return null;

  const items = snapshot.items || [];
  const onlineCount = Math.max(0, snapshot.onlineCount || 0);
  const registeredTotal = Math.max(0, snapshot.totalRegistered || 0);

  return (
    <div
      aria-label="Flux crypté des visiteurs et joueurs actifs"
      className="border-b border-[#E6DFD5] bg-[#FAF8F5]/95 text-[11px] text-[#6A5F69]"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-8 flex items-center gap-3 overflow-hidden">
        <span className="inline-flex items-center gap-1.5 font-medium text-[#1E1821] shrink-0">
          <Lock className="w-3 h-3 text-[#2E5A46]" aria-hidden="true" />
          <span className="hidden sm:inline">{label}</span>
          <span className="sm:hidden">Crypté</span>
        </span>

        <span className="text-[#2E5A46] font-medium shrink-0 tabular-nums">
          {onlineCount} actif{onlineCount > 1 ? 's' : ''}
        </span>

        {registeredTotal > 0 && (
          <span className="hidden md:inline text-[#6A5F69] shrink-0 tabular-nums">
            · {registeredTotal} inscrit{registeredTotal > 1 ? 's' : ''}
          </span>
        )}

        <div className="flex-1 min-w-0 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-3 whitespace-nowrap font-mono text-[10px]">
            {items.length > 0 ? (
              items.map((item) => (
                <span key={item.ref} className="inline-flex items-center gap-1.5 text-[#6A5F69]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      item.status === 'en_partie'
                        ? 'bg-[#7C223D]'
                        : item.status === 'en_salon'
                          ? 'bg-[#8E6524]'
                          : 'bg-[#2E5A46]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-[#1E1821]">{item.ref}</span>
                  <span className="font-sans text-[10px]">
                    {item.roleLabel} · {item.statusLabel}
                  </span>
                </span>
              ))
            ) : (
              <span className="font-sans text-[10px] text-[#6A5F69]">
                Espaces isolés &amp; chiffrés — aucun identifiant exposé publiquement
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
