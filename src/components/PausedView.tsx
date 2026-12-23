import React from 'react';
import { Dices, ExternalLink, MapPin, Play, Send, Wind } from 'lucide-react';
import { buildInviteUrl, buildWhatsAppInviteUrl } from '../game/rules';

interface PausedViewProps {
  roomCode?: string;
  partnerName?: string | null;
  partnerWhatsApp?: string;
  onResume: () => void;
  onFinish: () => void;
  onOpenStressRelief: () => void;
  onOpenBoardGames?: () => void;
  onOpenMap?: () => void;
  busy: boolean;
}

export const PausedView: React.FC<PausedViewProps> = ({
  roomCode,
  partnerName,
  partnerWhatsApp,
  onResume,
  onFinish,
  onOpenStressRelief,
  onOpenBoardGames,
  onOpenMap,
  busy,
}) => {
  const resumeUrl =
    typeof window !== 'undefined' && roomCode
      ? buildInviteUrl(window.location.origin, roomCode)
      : '';
  const waMessage = roomCode
    ? `Coucou${partnerName ? ` ${partnerName}` : ''} ! Quand tu es prêt(e), on reprend notre partie Retrouvons-nous (code ${roomCode}) : ${resumeUrl}`
    : '';
  const waUrl = roomCode
    ? buildWhatsAppInviteUrl({ phone: partnerWhatsApp, message: waMessage })
    : '';

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-20 pb-24">
      <div className="bg-white border border-[#E6DFD5] rounded-2xl p-8 sm:p-12 text-center space-y-6">
        <p className="text-xs font-medium text-[#6A5F69]">
          Respirez un instant {roomCode ? `· Salon ${roomCode}` : ''}
        </p>
        <h1 className="font-serif text-4xl font-medium text-[#1E1821]">
          Partie en pause
        </h1>
        <p className="text-sm sm:text-base text-[#6A5F69] leading-relaxed max-w-md mx-auto">
          Votre progression et vos réponses scellées sont sauvegardées. Faites une pause détente, jouez à un jeu de société ensemble ou envoyez un rappel direct à votre partenaire.
        </p>

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onResume}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] transition-colors"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Reprendre la partie</span>
          </button>

          {onOpenBoardGames && (
            <button
              type="button"
              onClick={onOpenBoardGames}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-[#1E1821] text-white text-sm font-medium hover:bg-[#332B37] transition-colors"
            >
              <Dices className="w-4 h-4" aria-hidden="true" />
              <span>Pause jeu de société</span>
            </button>
          )}

          {roomCode && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-[#2E5A46] text-white text-sm font-medium hover:bg-[#234737] transition-colors"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>
                {partnerWhatsApp ? `Rappel WhatsApp (${partnerName || 'Partenaire'})` : 'Envoyer sur WhatsApp'}
              </span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
            </a>
          )}

          <button
            type="button"
            onClick={onOpenStressRelief}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-[#F7F1E3] border border-[#E1D2B4] text-[#8E6524] text-sm font-medium hover:border-[#B88A44] transition-colors"
          >
            <Wind className="w-4 h-4" aria-hidden="true" />
            <span>Respiration 4-4-6</span>
          </button>

          {onOpenMap && (
            <button
              type="button"
              onClick={onOpenMap}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#2E5A46]"
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
              <span>Carte</span>
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={onFinish}
            className="px-5 py-3 min-h-[48px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#6A5F69] hover:text-[#1E1821] transition-colors"
          >
            Voir le bilan
          </button>
        </div>
      </div>
    </div>
  );
};
