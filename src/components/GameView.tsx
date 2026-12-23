import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  Dices,
  Edit3,
  Eye,
  Heart,
  HeartHandshake,
  Lightbulb,
  Lock,
  MapPin,
  Pause,
  Plus,
  RefreshCw,
  Shuffle,
  Sparkles,
  Video,
  Volume2,
  VolumeX,
  WifiOff,
  Wind,
} from 'lucide-react';
import { type GameCard } from '../game/deck';
import { POINT_VALUES } from '../game/loyalty';
import { personalizeCardText } from '../game/personalize';
import {
  getRevealPhase,
  MAX_ANSWER_LENGTH,
  type PartnerRole,
  type PartnerSubmission,
  type SessionMode,
} from '../game/rules';
import {
  invertQuestionPerspective,
  type CardBackStyle,
  type TacticalJokerKind,
} from '../game/studio';
import {
  FREE_PASSES_PER_PLAYER,
  getCouple100BadgeLabel,
  isCouple100CardId,
  pickRandomCardIndex,
} from '../game/couple100';
import { MOOD_CHECKINS, REPAIR_TIPS } from '../game/tracks';
import { type PersonalPreferences } from '../lib/featuresService';
import { type RoomParticipant } from '../lib/roomsService';
import { playSoftChime, triggerHaptic } from '../lib/sound';
import { PlayerAvatar } from './AvatarPicker';
import { VoiceNoteRecorder } from './VoiceNoteRecorder';

interface GameViewProps {
  mode: SessionMode;
  deck: GameCard[];
  currentIndex: number;
  hostName: string;
  guestName: string;
  participants?: RoomParticipant[];
  targetPlayers?: number;
  allSubmissions?: Record<string, PartnerSubmission>;
  isRevealedRoomCard?: boolean;
  myUid?: string;
  myRole: PartnerRole;
  activeLocalRole: PartnerRole;
  localHandoffPending: boolean;
  hostSubmission?: PartnerSubmission;
  guestSubmission?: PartnerSubmission;
  hostDoneFlag: boolean;
  guestDoneFlag: boolean;
  soundEnabled: boolean;
  hapticsEnabled?: boolean;
  busy: boolean;
  errorMsg: string | null;
  personalPrefs: PersonalPreferences;
  offlineSavedForCard?: boolean;
  queuedOfflineCount?: number;
  cardBackStyle?: CardBackStyle;
  pinnedCardIds?: string[];
  onToggleSound: () => void;
  onOpenConnect: () => void;
  onOpenStressRelief: () => void;
  onOpenBoardGames?: () => void;
  onOpenMap?: () => void;
  onOpenRepairMode?: () => void;
  onOpenCustomCard?: () => void;
  onPinMemory?: (card: GameCard, hostText: string, guestText: string) => void;
  onRecordCardHealth?: (card: GameCard, event: 'reveal' | 'skip' | 'positive' | 'deep_dive') => void;
  onBonusPoints?: (points: number, label: string) => void;
  onSelectMood?: (moodId: string) => void;
  onSubmitAnswer: (role: PartnerRole, text: string, passed: boolean, skipPenalty?: boolean) => void;
  onConfirmLocalHandoff: () => void;
  onPrev: () => void;
  onNext: () => void;
  onJumpToIndex?: (index: number) => void;
  onPause: () => void;
  onFinish: () => void;
}

const LISTENING_THERMOMETER: Array<{
  id: string;
  label: string;
  healthEvent: 'positive' | 'deep_dive';
}> = [
  { id: 'compris', label: 'Je me sens compris·e', healthEvent: 'positive' },
  { id: 'calin', label: 'J’ai besoin d’un câlin', healthEvent: 'positive' },
  { id: 'approfondir', label: 'À approfondir', healthEvent: 'deep_dive' },
  { id: 'merci', label: 'Merci pour ta franchise', healthEvent: 'positive' },
];

export const GameView: React.FC<GameViewProps> = ({
  mode,
  deck,
  currentIndex,
  hostName,
  guestName,
  participants = [],
  targetPlayers = 2,
  allSubmissions = {},
  isRevealedRoomCard = false,
  myUid,
  myRole,
  activeLocalRole,
  localHandoffPending,
  hostSubmission,
  guestSubmission,
  hostDoneFlag,
  guestDoneFlag,
  soundEnabled,
  hapticsEnabled = true,
  busy,
  errorMsg,
  personalPrefs,
  offlineSavedForCard = false,
  queuedOfflineCount = 0,
  cardBackStyle,
  pinnedCardIds = [],
  onToggleSound,
  onOpenConnect,
  onOpenStressRelief,
  onOpenBoardGames,
  onOpenMap,
  onOpenRepairMode,
  onOpenCustomCard,
  onPinMemory,
  onRecordCardHealth,
  onBonusPoints,
  onSelectMood,
  onSubmitAnswer,
  onConfirmLocalHandoff,
  onPrev,
  onNext,
  onJumpToIndex,
  onPause,
  onFinish,
}) => {
  const card = deck[currentIndex] || deck[0];
  const actingRole: PartnerRole = mode === 'local' ? activeLocalRole : myRole;
  const actingName = actingRole === 'host' ? hostName : guestName;
  const partnerName = actingRole === 'host' ? guestName : hostName;
  const mySubmission =
    (myUid && allSubmissions[`${card.id}_${myUid}`]) ||
    (actingRole === 'host' ? hostSubmission : guestSubmission);

  const isGroup = participants.length > 2 || targetPlayers > 2;
  const phase = isGroup
    ? isRevealedRoomCard
      ? 'revealed'
      : mySubmission
        ? 'waiting_partner'
        : 'idle'
    : getRevealPhase(hostDoneFlag || isRevealedRoomCard, guestDoneFlag || isRevealedRoomCard, actingRole);

  const progressPct = Math.round(((currentIndex + 1) / deck.length) * 100);
  const isLastCard = currentIndex >= deck.length - 1;

  const [draft, setDraft] = useState('');
  const [editingSealed, setEditingSealed] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [reactions, setReactions] = useState<Record<string, string[]>>({});
  const [showPassConfirm, setShowPassConfirm] = useState(false);
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [showRepairTip, setShowRepairTip] = useState(false);

  // Tactical Jokers (2 per session, zero loyalty loss)
  const [jokersLeft, setJokersLeft] = useState(2);
  const [invertedCards, setInvertedCards] = useState<Record<string, boolean>>({});
  const [exampleCards, setExampleCards] = useState<Record<string, boolean>>({});
  const [laterDeadlineMs, setLaterDeadlineMs] = useState<number | null>(null);
  const [laterRemainingLabel, setLaterRemainingLabel] = useState<string | null>(null);

  // Voice Note attachment metadata for current card
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [voiceDurationSec, setVoiceDurationSec] = useState(0);
  const [voiceMarker, setVoiceMarker] = useState<string | null>(null);

  // Blind Match ("Devine la réponse de l’autre")
  const [showBlindInput, setShowBlindInput] = useState(false);
  const [blindPredictions, setBlindPredictions] = useState<Record<string, string>>({});
  const [blindClaimed, setBlindClaimed] = useState<Record<string, boolean>>({});
  // Bonus rule for 100 Questions & Défis: 2 free "Passe" per player
  const [freePassesUsed, setFreePassesUsed] = useState(0);
  const isCouple100Card = isCouple100CardId(card.id);
  const couple100Badge = getCouple100BadgeLabel(card);
  const hasCouple100Deck = deck.some((c) => isCouple100CardId(c.id));
  const freePassesLeft = Math.max(0, FREE_PASSES_PER_PLAYER - freePassesUsed);

  useEffect(() => {
    setDraft(mySubmission?.passed ? '' : mySubmission?.text || '');
    setEditingSealed(false);
    setLocalError(null);
    setShowPassConfirm(false);
    setVoiceUrl(null);
    setVoiceDurationSec(0);
    setVoiceMarker(null);
    setShowBlindInput(false);
  }, [card.id, actingRole, mySubmission?.text, mySubmission?.passed]);

  useEffect(() => {
    if (!laterDeadlineMs) {
      setLaterRemainingLabel(null);
      return;
    }
    const tick = () => {
      const diff = laterDeadlineMs - Date.now();
      if (diff <= 0) {
        setLaterDeadlineMs(null);
        setLaterRemainingLabel(null);
        return;
      }
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setLaterRemainingLabel(`${mins}:${String(secs).padStart(2, '0')}`);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [laterDeadlineMs]);

  const handleUseJoker = (kind: TacticalJokerKind) => {
    if (jokersLeft <= 0) return;
    if (kind === 'example') {
      if (exampleCards[card.id]) return;
      setExampleCards((p) => ({ ...p, [card.id]: true }));
    } else if (kind === 'reverse') {
      if (invertedCards[card.id]) return;
      setInvertedCards((p) => ({ ...p, [card.id]: true }));
    } else if (kind === 'later_15m') {
      setLaterDeadlineMs(Date.now() + 15 * 60 * 1000);
    }
    setJokersLeft((prev) => Math.max(0, prev - 1));
    if (soundEnabled) playSoftChime('turn');
    triggerHaptic('flip', hapticsEnabled);
  };

  const handleSend = () => {
    const trimmed = draft.trim();
    const composed = voiceMarker
      ? trimmed
        ? `${trimmed}\n${voiceMarker}`
        : voiceMarker
      : trimmed;
    if (!composed) {
      setLocalError('Écris quelques mots (ou enregistre une note vocale) avant d’envoyer, ou choisis « Passer ».');
      return;
    }
    setLocalError(null);
    triggerHaptic('seal', hapticsEnabled);
    onSubmitAnswer(actingRole, composed, false);
    setEditingSealed(false);
  };

  const handleConfirmPass = () => {
    setLocalError(null);
    setShowPassConfirm(false);
    triggerHaptic('tap', hapticsEnabled);
    if (onRecordCardHealth) onRecordCardHealth(card, 'skip');
    const useFreePass = hasCouple100Deck && freePassesLeft > 0;
    if (useFreePass) {
      setFreePassesUsed((prev) => prev + 1);
    }
    onSubmitAnswer(actingRole, '', true, useFreePass);
    setEditingSealed(false);
  };

  const toggleReaction = (item: (typeof LISTENING_THERMOMETER)[number]) => {
    setReactions((prev) => {
      const current = prev[card.id] || [];
      const exists = current.includes(item.id);
      if (!exists && onRecordCardHealth) {
        onRecordCardHealth(card, item.healthEvent);
      }
      if (!exists) triggerHaptic('tap', hapticsEnabled);
      return {
        ...prev,
        [card.id]: exists ? current.filter((r) => r !== item.id) : [...current, item.id],
      };
    });
  };

  const handleClaimBlindMatch = () => {
    if (blindClaimed[card.id]) return;
    setBlindClaimed((p) => ({ ...p, [card.id]: true }));
    if (soundEnabled) playSoftChime('match');
    triggerHaptic('success', hapticsEnabled);
    if (onBonusPoints) onBonusPoints(10, 'Devine-réponse réussie');
  };

  const rawPromptText = personalizeCardText(card.prompt, personalPrefs);
  const promptText = invertedCards[card.id] ? invertQuestionPerspective(rawPromptText) : rawPromptText;
  const hintText = personalizeCardText(card.hint, personalPrefs);
  const activeReactions = reactions[card.id] || [];
  const repairTip = REPAIR_TIPS[currentIndex % REPAIR_TIPS.length];
  const isPinned = pinnedCardIds.includes(card.id);
  const myBlindGuess = blindPredictions[card.id] || '';
  const cardBorderClass = cardBackStyle?.borderClass || 'border-[#E6DFD5]';
  const cardHeaderClass = cardBackStyle?.headerTextClass || 'text-[#7C223D]';

  const revealedEntries =
    isGroup && participants.length > 0
      ? participants.map((p) => ({
          uid: p.uid,
          name: p.name,
          avatarDataUrl: p.avatarDataUrl,
          sub: allSubmissions[`${card.id}_${p.uid}`],
        }))
      : [
          {
            uid: 'host',
            name: hostName,
            avatarDataUrl: participants[0]?.avatarDataUrl || null,
            sub: hostSubmission,
          },
          {
            uid: 'guest',
            name: guestName,
            avatarDataUrl: participants[1]?.avatarDataUrl || null,
            sub: guestSubmission,
          },
        ];

  if (mode === 'local' && localHandoffPending) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-8 space-y-5">
          <Lock className="w-8 h-8 text-[#7C223D] mx-auto" aria-hidden="true" />
          <h2 className="font-serif text-3xl font-medium text-[#1E1821]">
            À {actingName} de répondre
          </h2>
          <p className="text-sm text-[#6A5F69]">
            La réponse précédente est scellée. Cliquez ci-dessous lorsque vous êtes prêt(e).
          </p>
          <button
            type="button"
            onClick={onConfirmLocalHandoff}
            className="px-6 py-3 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium"
          >
            Je suis {actingName}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-24 space-y-5">
      {/* Top Bar: Progress, Avatars & Action Tools */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {participants.length > 0 && (
            <div className="flex items-center gap-1.5 shrink-0">
              {participants.slice(0, 6).map((p) => (
                <PlayerAvatar
                  key={p.uid}
                  name={p.name}
                  src={p.avatarDataUrl}
                  size="xs"
                  online={Boolean(p.online ?? true)}
                />
              ))}
            </div>
          )}
          <div className="text-xs text-[#6A5F69] lining-nums tabular-nums">
            <span className="font-medium text-[#1E1821]">
              Carte {currentIndex + 1} / {deck.length}
            </span>
            <span className="mx-1.5">·</span>
            <span>{card.chapterTitle}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
          {hasCouple100Deck && onJumpToIndex && deck.length > 1 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const nextIdx = pickRandomCardIndex(deck.length, currentIndex);
                triggerHaptic('flip', hapticsEnabled);
                onJumpToIndex(nextIdx);
              }}
              title="Tirer un numéro au hasard"
              className="inline-flex items-center justify-center gap-1.5 px-2.5 h-8 sm:px-3 sm:py-2 sm:min-h-[38px] rounded-xl bg-[#F5ECEF] border border-[#E6CFD7] text-[#7C223D] text-xs font-medium disabled:opacity-50"
            >
              <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Numéro surprise</span>
            </button>
          )}
          {onOpenRepairMode && (
            <button
              type="button"
              onClick={onOpenRepairMode}
              title="Mode Réparation rapide"
              className="inline-flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-2 sm:min-h-[38px] rounded-xl bg-[#ECF3EF] border border-[#B8D2C3] text-[#2E5A46] text-xs font-medium"
            >
              <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Réparation</span>
            </button>
          )}
          {onOpenCustomCard && (
            <button
              type="button"
              onClick={onOpenCustomCard}
              title="Ajouter une carte personnelle"
              className="inline-flex items-center justify-center gap-1 w-8 h-8 sm:w-auto sm:h-auto sm:px-2.5 sm:py-2 sm:min-h-[38px] rounded-xl border border-[#E6DFD5] bg-white text-[#6A5F69] hover:text-[#1E1821] text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Carte</span>
            </button>
          )}
          {onOpenBoardGames && (
            <button
              type="button"
              onClick={onOpenBoardGames}
              title="Jeux de société"
              className="inline-flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-2 sm:min-h-[38px] rounded-xl bg-[#F7F1E3] border border-[#E1D2B4] text-[#8E6524] text-xs font-medium"
            >
              <Dices className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Jeux</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenConnect}
            title="Appel vidéo HD"
            className="inline-flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-2 sm:min-h-[38px] rounded-xl bg-[#F5ECEF] text-[#7C223D] text-xs font-medium"
          >
            <Video className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Vidéo HD</span>
          </button>
          {onOpenMap && (
            <button
              type="button"
              onClick={onOpenMap}
              title="Carte en direct"
              className="inline-flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-2 sm:min-h-[38px] rounded-xl bg-[#ECF3EF] text-[#2E5A46] text-xs font-medium"
            >
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Carte</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenStressRelief}
            aria-label="Pause détente et respiration"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-[#E6DFD5] bg-white flex items-center justify-center text-[#6A5F69] hover:text-[#1E1821]"
          >
            <Wind className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Couper le son' : 'Activer le son'}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-[#E6DFD5] bg-white flex items-center justify-center text-[#6A5F69] hover:text-[#1E1821]"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" /> : <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Mettre la partie en pause"
            className="inline-flex items-center justify-center gap-1 px-2.5 h-8 sm:px-3 sm:py-2 sm:min-h-[38px] rounded-xl border border-[#E6DFD5] bg-white text-xs font-medium text-[#1E1821]"
          >
            <Pause className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Pause</span>
          </button>
        </div>
      </div>

      {/* Progress Line */}
      <div className="h-1.5 rounded-full bg-[#ECE6DD] overflow-hidden">
        <div
          className="h-full bg-[#7C223D] transition-all duration-500"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Offline Queue Notice (strictly for already-started/paused games) */}
      {(offlineSavedForCard || queuedOfflineCount > 0) && (
        <div className="rounded-xl bg-[#F7F1E3] border border-[#E1D2B4] px-4 py-2.5 text-xs text-[#8E6524] flex items-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {offlineSavedForCard
              ? 'Votre réponse est scellée localement hors ligne. Elle sera envoyée automatiquement dès le retour de la connexion.'
              : `${queuedOfflineCount} réponse(s) hors ligne en attente de synchronisation.`}
          </span>
        </div>
      )}

      {/* Calm Weather / Météo du duo check-in */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[#6A5F69] mr-1">Météo du moment :</span>
          {MOOD_CHECKINS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedMood(m.id);
                triggerHaptic('tap', hapticsEnabled);
                if (onSelectMood) onSelectMood(m.id);
              }}
              className={`px-2.5 py-1 min-h-[30px] rounded-lg border transition-colors ${
                selectedMood === m.id
                  ? 'bg-[#1E1821] text-white border-[#1E1821]'
                  : 'bg-white text-[#6A5F69] border-[#E6DFD5] hover:text-[#1E1821]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShowRepairTip((v) => !v)}
          className="text-[11px] font-medium text-[#2E5A46] hover:underline"
        >
          {showRepairTip ? 'Masquer le conseil' : 'Conseil d’écoute'}
        </button>
      </div>

      {showRepairTip && (
        <div className="rounded-xl bg-[#ECF3EF] border border-[#B8D2C3] px-4 py-3 text-xs text-[#2E5A46] flex items-start gap-2">
          <Sparkles className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{repairTip}</span>
        </div>
      )}

      {/* Tactical Jokers Row (2 per session, zero loyalty loss) */}
      {phase !== 'revealed' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FAF8F5] border border-[#E6DFD5] px-4 py-2.5 text-xs">
          <span className="font-medium text-[#6A5F69]">
            Jokers tactiques (<strong className="text-[#1E1821]">{jokersLeft}</strong> restant{jokersLeft > 1 ? 's' : ''}) :
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={jokersLeft <= 0 || Boolean(exampleCards[card.id])}
              onClick={() => handleUseJoker('example')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E6DFD5] bg-white text-[#1E1821] font-medium disabled:opacity-40"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#8E6524]" aria-hidden="true" />
              <span>Demander un exemple</span>
            </button>
            <button
              type="button"
              disabled={jokersLeft <= 0}
              onClick={() => handleUseJoker('later_15m')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E6DFD5] bg-white text-[#1E1821] font-medium disabled:opacity-40"
            >
              <Clock className="w-3.5 h-3.5 text-[#2E5A46]" aria-hidden="true" />
              <span>{laterRemainingLabel ? `Pause (${laterRemainingLabel})` : 'Plus tard (15 min)'}</span>
            </button>
            <button
              type="button"
              disabled={jokersLeft <= 0 || Boolean(invertedCards[card.id])}
              onClick={() => handleUseJoker('reverse')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E6DFD5] bg-white text-[#1E1821] font-medium disabled:opacity-40"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#7C223D]" aria-hidden="true" />
              <span>Inverser la question</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Question Card */}
      <article className={`bg-white border-2 ${cardBorderClass} rounded-3xl p-6 sm:p-10 shadow-xs space-y-6`}>
        <div className="space-y-3 text-center max-w-2xl mx-auto">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className={`font-medium ${cardHeaderClass}`}>
              {card.chapterTitle} · {phase === 'revealed' ? 'Révélée ensemble' : 'Réponses scellées'}
            </span>
            {couple100Badge && (
              <span
                className={`px-2 py-0.5 rounded-md font-medium ${
                  card.type === 'DEFI'
                    ? 'bg-[#F7F1E3] text-[#8E6524]'
                    : 'bg-[#F5ECEF] text-[#7C223D]'
                }`}
              >
                {couple100Badge}
              </span>
            )}
            {isCouple100Card && freePassesLeft > 0 && (
              <span className="text-[11px] text-[#2E5A46] font-medium">
                · {freePassesLeft} Passe gratuit{freePassesLeft > 1 ? 's' : ''}
              </span>
            )}
            {cardBackStyle && cardBackStyle.id !== 'lin' && (
              <span className="text-[11px] text-[#6A5F69]">· {cardBackStyle.label}</span>
            )}
          </div>
          <h1 className="font-serif text-2xl sm:text-4xl font-medium text-[#1E1821] leading-snug">
            {promptText}
          </h1>
          {hintText && (
            <p className="text-xs sm:text-sm text-[#6A5F69] italic leading-relaxed">
              {hintText}
            </p>
          )}
          {exampleCards[card.id] && (
            <div className="rounded-xl bg-[#F7F1E3] border border-[#E1D2B4] px-4 py-2.5 text-xs text-[#8E6524] text-left">
              <strong>Joker « Exemple » actif :</strong> vous pouvez partager une scène récente précise (un moment, une phrase, un ressenti) pour aider l’autre à mieux comprendre.
            </div>
          )}
          {laterRemainingLabel && (
            <div className="rounded-xl bg-[#ECF3EF] border border-[#B8D2C3] px-4 py-2 text-xs text-[#2E5A46]">
              Pause douce sans pénalité : vous avez encore <strong>{laterRemainingLabel}</strong> pour répondre à tête reposée.
            </div>
          )}
        </div>

        {(localError || errorMsg) && (
          <div role="alert" className="rounded-xl bg-[#FDF2F2] border border-[#EBCBCB] px-4 py-3 text-sm text-[#8E1C2E]">
            {localError || errorMsg}
          </div>
        )}

        {/* Phase: Answer Input or Edit Sealed */}
        {phase !== 'revealed' && (!mySubmission || editingSealed) ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[#6A5F69]">
              <span>
                Réponse secrète de <strong className="text-[#1E1821]">{actingName}</strong>
              </span>
              <span className="tabular-nums">
                {draft.length} / {MAX_ANSWER_LENGTH}
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={MAX_ANSWER_LENGTH}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Écrivez librement avec sincérité. Personne ne pourra lire tant que tout le monde n’a pas répondu…"
              className="w-full p-4 rounded-2xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm sm:text-base text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none resize-y"
            />

            {/* Optional Voice Note & Blind Match */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <VoiceNoteRecorder
                valueUrl={voiceUrl}
                durationSec={voiceDurationSec}
                onChange={(dataUrl, duration) => {
                  setVoiceUrl(dataUrl);
                  setVoiceDurationSec(duration);
                  setVoiceMarker(duration > 0 ? `[Note vocale scellée · ${duration}s]` : null);
                }}
              />
              <button
                type="button"
                onClick={() => setShowBlindInput((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg border text-xs font-medium transition-colors ${
                  showBlindInput || myBlindGuess
                    ? 'bg-[#F7F1E3] border-[#E1D2B4] text-[#8E6524]'
                    : 'bg-white border-[#E6DFD5] text-[#6A5F69] hover:text-[#1E1821]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{myBlindGuess ? 'Prédiction prête (+10 pts)' : 'Deviner sa réponse (+10 pts)'}</span>
              </button>
            </div>

            {showBlindInput && (
              <div className="rounded-2xl bg-[#F7F1E3] border border-[#E1D2B4] p-4 space-y-2">
                <label htmlFor="blind-guess" className="block text-xs font-medium text-[#8E6524]">
                  Selon vous, que va répondre {partnerName} ? (Mode Devine-réponse)
                </label>
                <input
                  id="blind-guess"
                  type="text"
                  maxLength={140}
                  value={myBlindGuess}
                  onChange={(e) => setBlindPredictions((p) => ({ ...p, [card.id]: e.target.value }))}
                  placeholder="Écrivez votre intuition avant la révélation…"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E1D2B4] bg-white text-sm text-[#1E1821] focus:outline-none"
                />
              </div>
            )}

            {showPassConfirm ? (
              <div className="rounded-2xl bg-[#FDF2F2] border border-[#EBCBCB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
                <span className="text-[#8E1C2E]">
                  {hasCouple100Deck && freePassesLeft > 0 ? (
                    <>
                      Règle bonus 100 Questions : utiliser un <strong>Passe gratuit</strong> ({freePassesLeft} restant{freePassesLeft > 1 ? 's' : ''}, 0 pt retiré) ?
                    </>
                  ) : (
                    <>
                      Passer cette question retirera <strong>{POINT_VALUES.PASS_PENALTY} points de fidélité</strong>. Confirmer ?
                    </>
                  )}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowPassConfirm(false)}
                    className="px-3.5 py-2 min-h-[38px] rounded-xl bg-white border border-[#E6DFD5] text-xs font-medium text-[#6A5F69]"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleConfirmPass}
                    className="px-4 py-2 min-h-[38px] rounded-xl bg-[#8E1C2E] text-white text-xs font-medium"
                  >
                    {hasCouple100Deck && freePassesLeft > 0
                      ? 'Utiliser 1 Passe gratuit'
                      : `Passer (−${POINT_VALUES.PASS_PENALTY} pts)`}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSend}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>{busy ? 'Envoi…' : 'Sceller ma réponse'}</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowPassConfirm(true)}
                  className="px-5 py-3.5 min-h-[48px] rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs sm:text-sm font-medium text-[#8E1C2E] hover:bg-[#FDF2F2]"
                >
                  {hasCouple100Deck && freePassesLeft > 0
                    ? `Passe gratuit (${freePassesLeft})`
                    : `Passer (−${POINT_VALUES.PASS_PENALTY} pts)`}
                </button>
              </div>
            )}
          </div>
        ) : phase !== 'revealed' ? (
          /* Waiting for partner(s) after sealing */
          <div className="rounded-2xl bg-[#FAF8F5] border border-[#E6DFD5] p-6 space-y-4 text-center">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-[#2E5A46]">
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Votre réponse est scellée et protégée</span>
            </div>
            <p className="text-xs sm:text-sm text-[#6A5F69]">
              En attente de {isGroup ? 'tous les joueurs du groupe' : partnerName} pour révéler les réponses ensemble en temps réel.
            </p>
            {mySubmission && !mySubmission.passed && (
              <div className="rounded-xl bg-white border border-[#E6DFD5] p-4 text-left text-sm text-[#1E1821] max-w-lg mx-auto">
                <div className="text-[11px] text-[#6A5F69] mb-1">Votre texte scellé :</div>
                <p className="whitespace-pre-wrap">{mySubmission.text}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setEditingSealed(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C223D] hover:underline"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Modifier ma réponse avant la révélation</span>
            </button>
          </div>
        ) : (
          /* Revealed Answers Grid (2, 4, 6, 8 players!) */
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#2E5A46] mx-auto w-full justify-center">
              <Eye className="w-4 h-4" aria-hidden="true" />
              <span>Toutes les réponses sont révélées</span>
            </div>
            <div className={`grid grid-cols-1 ${revealedEntries.length >= 2 ? 'sm:grid-cols-2' : ''} gap-4`}>
              {revealedEntries.map((entry) => (
                <div
                  key={entry.uid}
                  className="rounded-2xl bg-[#FAF8F5] border border-[#E6DFD5] p-5 space-y-3"
                >
                  <div className="flex items-center gap-2.5">
                    <PlayerAvatar name={entry.name} src={entry.avatarDataUrl} size="sm" />
                    <span className="font-serif text-lg font-medium text-[#1E1821]">{entry.name}</span>
                  </div>
                  <p className="text-sm text-[#1E1821] leading-relaxed whitespace-pre-wrap">
                    {entry.sub?.passed ? (
                      <span className="italic text-[#6A5F69]">(Question passée)</span>
                    ) : (
                      entry.sub?.text || '—'
                    )}
                  </p>
                </div>
              ))}
            </div>

            {/* Blind Match verification banner */}
            {myBlindGuess && (
              <div className="rounded-2xl bg-[#F7F1E3] border border-[#E1D2B4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-medium text-[#8E6524]">Votre prédiction (Devine-réponse) :</span>{' '}
                  <span className="text-[#1E1821] italic">« {myBlindGuess} »</span>
                </div>
                {blindClaimed[card.id] ? (
                  <span className="inline-flex items-center gap-1 font-medium text-[#2E5A46] shrink-0">
                    <Check className="w-4 h-4" aria-hidden="true" />
                    +10 pts attribués !
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleClaimBlindMatch}
                    className="px-3.5 py-2 min-h-[36px] rounded-xl bg-[#7C223D] text-white text-xs font-medium shrink-0"
                  >
                    J’avais deviné ! (+10 pts)
                  </button>
                )}
              </div>
            )}

            {/* Thermomètre d'écoute Reactions */}
            <div className="space-y-2.5 pt-2">
              <p className="text-center text-[11px] font-medium text-[#6A5F69]">
                Thermomètre d’écoute — comment vous sentez-vous après cette lecture ?
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {LISTENING_THERMOMETER.map((r) => {
                  const active = activeReactions.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => toggleReaction(r)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-[#F5ECEF] border-[#7C223D] text-[#7C223D]'
                          : 'bg-white border-[#E6DFD5] text-[#6A5F69] hover:text-[#1E1821]'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${active ? 'fill-[#7C223D]' : ''}`} aria-hidden="true" />
                      <span>{r.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pin to Sealed Memories Journal */}
            {onPinMemory && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  disabled={isPinned}
                  onClick={() => {
                    onPinMemory(
                      card,
                      hostSubmission?.passed ? '(Question passée)' : hostSubmission?.text || '',
                      guestSubmission?.passed ? '(Question passée)' : guestSubmission?.text || '',
                    );
                    triggerHaptic('success', hapticsEnabled);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl border text-xs font-medium transition-colors ${
                    isPinned
                      ? 'bg-[#ECF3EF] border-[#B8D2C3] text-[#2E5A46]'
                      : 'bg-[#FAF8F5] border-[#E6DFD5] text-[#1E1821] hover:border-[#7C223D]'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${isPinned ? 'fill-[#2E5A46]' : ''}`} aria-hidden="true" />
                  <span>{isPinned ? 'Épinglé dans le journal des souvenirs' : 'Épingler en souvenir'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </article>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={currentIndex === 0 || busy}
          onClick={onPrev}
          className="inline-flex items-center gap-1.5 px-5 py-3 min-h-[46px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#1E1821] disabled:opacity-40"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Précédente</span>
        </button>

        {isLastCard ? (
          <button
            type="button"
            disabled={busy}
            onClick={onFinish}
            className="inline-flex items-center gap-1.5 px-6 py-3 min-h-[46px] rounded-xl bg-[#2E5A46] text-white text-sm font-medium"
          >
            <span>Terminer &amp; voir le bilan</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={onNext}
            className="inline-flex items-center gap-1.5 px-6 py-3 min-h-[46px] rounded-xl bg-[#1E1821] text-white text-sm font-medium"
          >
            <span>Carte suivante</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};
