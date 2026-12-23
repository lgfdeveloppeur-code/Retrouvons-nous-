import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-50 flex items-center gap-2.5 rounded-xl bg-[#1E1821] text-[#FAF8F5] px-4 py-3 text-xs font-medium shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-[#E5B3C2]" aria-hidden="true" />
      <span>Hors ligne — vos actions se synchroniseront au retour du réseau.</span>
    </div>
  );
};
