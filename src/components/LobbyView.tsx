import React, { useState } from 'react';
import {
  Check,
  Copy,
  Dices,
  ExternalLink,
  Link2,
  MapPin,
  MessageCircle,
  Send,
  Share2,
  Users,
  Video,
} from 'lucide-react';
import { buildInviteUrl, buildWhatsAppInviteUrl, type PartnerRole } from '../game/rules';
import { getThemeLabel } from '../game/tracks';
import { type CloudRoom } from '../lib/roomsService';
import { PlayerAvatar } from './AvatarPicker';

interface LobbyViewProps {
  room: CloudRoom;
  role: PartnerRole;
  busy: boolean;
  errorMsg: string | null;
  onStart: () => void;
  onLeave: () => void;
  onOpenConnect?: () => void;
  onOpenBoardGames?: () => void;
  onOpenMap?: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  room,
  role,
  busy,
  errorMsg,
  onStart,
  onLeave,
  onOpenConnect,
  onOpenBoardGames,
  onOpenMap,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [waContact, setWaContact] = useState('');

  const targetPlayers = Math.max(2, room.targetPlayers || 2);
  const participants =
    room.participants && room.participants.length > 0
      ? room.participants
      : [
          {
            uid: room.hostUid,
            name: room.hostName,
            role: 'host' as PartnerRole,
            seatIndex: 0,
            avatarDataUrl: null,
            whatsappPhone: '',
            mood: null,
            joinedAtMs: room.createdAtMs,
            online: true,
          },
          ...(room.guestUid && room.guestName
            ? [
                {
                  uid: room.guestUid,
                  name: room.guestName,
                  role: 'guest' as PartnerRole,
                  seatIndex: 1,
                  avatarDataUrl: null,
                  whatsappPhone: '',
                  mood: null,
                  joinedAtMs: room.updatedAtMs,
                  online: true,
                },
              ]
            : []),
        ];

  const allConnected = participants.length >= targetPlayers;
  const inviteUrl =
    typeof window !== 'undefined' ? buildInviteUrl(window.location.origin, room.code) : '';
  const waMessage = `Rejoins-moi dans notre salon privé Retrouvons-nous (${targetPlayers} joueurs) avec le code ${room.code} : ${inviteUrl}`;
  const waUrl = buildWhatsAppInviteUrl({ phone: waContact, message: waMessage });

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'code') {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      // ignore restricted clipboard
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Retrouvons-nous',
          text: waMessage,
          url: inviteUrl,
        });
        return;
      } catch {
        // fallback to copy link
      }
    }
    await copyText(inviteUrl, 'link');
  };

  const themeLabels = (room.selectedThemeIds || room.selectedChapterIds).map(getThemeLabel);
  const seats = Array.from({ length: targetPlayers }, (_, idx) => participants[idx] || null);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 pb-24">
      <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-10 space-y-7">
        <div className="text-center space-y-2.5">
          <p className="text-xs font-medium text-[#6A5F69] lining-nums tabular-nums">
            Salon privé en temps réel · {participants.length}/{targetPlayers} joueurs connectés
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1E1821] lining-nums tabular-nums">
            {allConnected
              ? 'Tout le monde est réuni !'
              : `En attente de ${targetPlayers - participants.length} joueur${
                  targetPlayers - participants.length > 1 ? 's' : ''
                }`}
          </h1>
          <p className="text-sm text-[#6A5F69] max-w-lg mx-auto leading-relaxed">
            {allConnected
              ? `Le salon est verrouillé à ${targetPlayers} participants. Lancez la première question dès que vous êtes prêts.`
              : 'Envoyez l’invitation par copier-coller ou directement sur WhatsApp. La partie démarre uniquement lorsque tous les joueurs invités sont connectés.'}
          </p>
        </div>

        {/* Code + Share + Direct WhatsApp Block */}
        <div className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="text-center">
            <div className="text-[11px] font-medium text-[#6A5F69] mb-1">Code du salon</div>
            <div className="font-mono text-4xl sm:text-5xl font-semibold tracking-[0.22em] text-[#1E1821] tabular-nums select-all">
              {room.code}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => void copyText(room.code, 'code')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white border border-[#E6DFD5] text-sm font-medium text-[#1E1821] hover:border-[#7C223D]/40"
            >
              {copiedCode ? <Check className="w-4 h-4 text-[#2E5A46]" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
              <span>{copiedCode ? 'Code copié' : 'Copier le code'}</span>
            </button>
            <button
              type="button"
              onClick={() => void copyText(inviteUrl, 'link')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white border border-[#E6DFD5] text-sm font-medium text-[#1E1821] hover:border-[#7C223D]/40"
            >
              {copiedLink ? <Check className="w-4 h-4 text-[#2E5A46]" aria-hidden="true" /> : <Link2 className="w-4 h-4" aria-hidden="true" />}
              <span>{copiedLink ? 'Lien copié' : 'Copier le lien'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#F5ECEF] text-sm font-medium text-[#7C223D] hover:bg-[#ECDCE2]"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              <span>Partager</span>
            </button>
          </div>

          {/* Direct WhatsApp Send Row */}
          <div className="pt-3 border-t border-[#E6DFD5] flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <input
              type="tel"
              value={waContact}
              onChange={(e) => setWaContact(e.target.value)}
              placeholder="N° WhatsApp (ex. +33612345678)"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-white text-xs sm:text-sm text-[#1E1821] focus:border-[#2E5A46] focus:outline-none"
            />
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2E5A46] text-white text-sm font-medium hover:bg-[#234737] whitespace-nowrap"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Envoyer sur WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* All Even-Count Player Slots with Avatars */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[#6A5F69]">
            <span className="font-medium text-[#1E1821]">
              Participants ({participants.length}/{targetPlayers})
            </span>
            <span>Format pair · {targetPlayers} téléphones</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {seats.map((p, idx) => (
              <div
                key={p ? p.uid : `empty_${idx}`}
                className={`rounded-2xl border p-4 flex items-center gap-3 ${
                  p ? 'bg-white border-[#E6DFD5]' : 'bg-[#FAF8F5] border-dashed border-[#D6CEC2]'
                }`}
              >
                <PlayerAvatar
                  name={p ? p.name : `J${idx + 1}`}
                  src={p?.avatarDataUrl || null}
                  size="md"
                  online={p ? Boolean(p.online ?? true) : false}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-[#6A5F69]">
                    {idx === 0 ? 'Hôte' : `Joueur ${idx + 1}`}
                  </div>
                  <div className="font-serif text-lg font-medium text-[#1E1821] truncate">
                    {p ? p.name : 'Place en attente'}
                  </div>
                </div>
                <span
                  className={`text-[11px] font-medium whitespace-nowrap ${
                    p ? 'text-[#2E5A46]' : 'text-[#6A5F69]'
                  }`}
                >
                  {p ? 'Prêt' : 'Attente'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Selected Themes Summary */}
        <div className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] p-4 space-y-2">
          <div className="text-xs font-medium text-[#1E1821]">
            Thèmes sélectionnés ({room.totalCards} cartes)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {themeLabels.map((lbl) => (
              <span
                key={lbl}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#E6DFD5] text-xs text-[#6A5F69]"
              >
                {lbl}
              </span>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div role="alert" className="rounded-xl bg-[#FDF2F2] border border-[#EBCBCB] px-4 py-3 text-sm text-[#8E1C2E]">
            {errorMsg}
          </div>
        )}

        {/* Quick Live Tools while Waiting */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E6DFD5]">
          {onOpenConnect && (
            <button
              type="button"
              onClick={onOpenConnect}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#F5ECEF] text-[#7C223D] text-xs sm:text-sm font-medium hover:bg-[#ECDCE2]"
            >
              <Video className="w-4 h-4" aria-hidden="true" />
              <span>Appel vidéo HD / Chat</span>
            </button>
          )}
          {onOpenBoardGames && (
            <button
              type="button"
              onClick={onOpenBoardGames}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#F7F1E3] border border-[#E1D2B4] text-[#8E6524] text-xs sm:text-sm font-medium"
            >
              <Dices className="w-4 h-4" aria-hidden="true" />
              <span>Jeux de société</span>
            </button>
          )}
          {onOpenMap && (
            <button
              type="button"
              onClick={onOpenMap}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#ECF3EF] text-[#2E5A46] text-xs sm:text-sm font-medium"
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
              <span>Carte</span>
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
          {role === 'host' ? (
            <button
              type="button"
              disabled={!allConnected || busy}
              onClick={onStart}
              className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>
                {busy
                  ? 'Lancement…'
                  : allConnected
                    ? 'Commencer en temps réel'
                    : `Attendre (${participants.length}/${targetPlayers})`}
              </span>
            </button>
          ) : (
            <div className="flex-1 inline-flex items-center justify-center gap-2 text-sm text-[#6A5F69] py-3">
              <MessageCircle className="w-4 h-4 text-[#2E5A46]" aria-hidden="true" />
              <span>En attente que {room.hostName} lance la partie…</span>
            </div>
          )}

          <button
            type="button"
            onClick={onLeave}
            className="px-5 py-3 min-h-[48px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#6A5F69] hover:text-[#1E1821] whitespace-nowrap"
          >
            Quitter
          </button>
        </div>
      </div>
    </div>
  );
};
