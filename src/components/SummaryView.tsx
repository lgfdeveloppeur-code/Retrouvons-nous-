import React, { useEffect, useState } from 'react';
import { Award, Bookmark, Calendar, CalendarPlus, Check, Copy, Download, Save } from 'lucide-react';
import { MISSION_SUGGESTIONS, type GameCard } from '../game/deck';
import { personalizeCardText } from '../game/personalize';
import {
  computeSessionSummary,
  formatRecapText,
  getRevealedPairs,
  MAX_MISSION_LENGTH,
  type PartnerSubmission,
} from '../game/rules';
import { type PersonalPreferences } from '../lib/featuresService';

interface SummaryViewProps {
  roomCode: string;
  hostName: string;
  guestName: string;
  deck: GameCard[];
  submissions: Record<string, PartnerSubmission>;
  missionText: string;
  onSaveMission: (text: string) => Promise<void>;
  onClose: () => void;
  savingMission: boolean;
  personalPrefs?: PersonalPreferences;
  onOpenRewards?: () => void;
  onOpenCalendar?: () => void;
  onAddToCalendar?: (title: string, note: string) => void;
  onPinMemory?: (card: GameCard, hostText: string, guestText: string) => void;
  pinnedCardIds?: string[];
}

export const SummaryView: React.FC<SummaryViewProps> = ({
  roomCode,
  hostName,
  guestName,
  deck,
  submissions,
  missionText,
  onSaveMission,
  onClose,
  savingMission,
  personalPrefs,
  onOpenRewards,
  onOpenCalendar,
  onAddToCalendar,
  onPinMemory,
  pinnedCardIds = [],
}) => {
  const [draftMission, setDraftMission] = useState(missionText);
  const [missionSaved, setMissionSaved] = useState(false);
  const [copiedRecap, setCopiedRecap] = useState(false);
  const [addedMissionCal, setAddedMissionCal] = useState(false);

  useEffect(() => {
    setDraftMission(missionText);
  }, [missionText]);

  const summary = computeSessionSummary(deck, submissions);
  const pairs = getRevealedPairs(deck, submissions);
  const dateLabel = new Date().toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const handleSave = async () => {
    await onSaveMission(draftMission);
    setMissionSaved(true);
    setTimeout(() => setMissionSaved(false), 2000);
  };

  const handleCopyRecap = async () => {
    const content = formatRecapText({
      hostName,
      guestName,
      roomCode,
      missionText: draftMission,
      pairs,
      dateLabel,
    });
    try {
      await navigator.clipboard.writeText(content);
      setCopiedRecap(true);
      setTimeout(() => setCopiedRecap(false), 2000);
    } catch {
      // Ignore copy failure quietly.
    }
  };

  const handleDownloadRecap = () => {
    const content = formatRecapText({
      hostName,
      guestName,
      roomCode,
      missionText: draftMission,
      pairs,
      dateLabel,
    });
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `retrouvons-nous-${roomCode.toLowerCase()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16 pb-24 space-y-10">
      <div className="text-center space-y-3">
        <p className="text-xs font-medium text-[#6A5F69]">
          {hostName} &amp; {guestName} · Partie {roomCode}
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#1E1821]">
          Votre nouveau chapitre
        </h1>
        <p className="text-sm sm:text-base text-[#6A5F69] max-w-lg mx-auto leading-relaxed">
          Le plus précieux n’est pas le nombre de cartes parcourues, mais les conversations apaisées qui continueront après le jeu.
        </p>
      </div>

      {/* 4-column unboxed metrics strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-7 border-t border-b border-[#E6DFD5]">
        <div>
          <div className="font-serif text-4xl sm:text-5xl font-medium text-[#1E1821] lining-nums tabular-nums">
            {summary.revealedCards}
          </div>
          <div className="text-xs text-[#6A5F69] mt-1.5">
            Cartes révélées sur {summary.totalDeckCards}
          </div>
        </div>
        <div>
          <div className="font-serif text-4xl sm:text-5xl font-medium text-[#1E1821] lining-nums tabular-nums">
            {summary.answeredEntries}
          </div>
          <div className="text-xs text-[#6A5F69] mt-1.5">
            Réponses écrites
          </div>
        </div>
        <div>
          <div className="font-serif text-4xl sm:text-5xl font-medium text-[#1E1821] lining-nums tabular-nums">
            {summary.passedEntries}
          </div>
          <div className="text-xs text-[#6A5F69] mt-1.5">
            Cartes passées
          </div>
        </div>
        <div>
          <div className="font-serif text-4xl sm:text-5xl font-medium text-[#1E1821] lining-nums tabular-nums">
            {summary.byChapter.length}
          </div>
          <div className="text-xs text-[#6A5F69] mt-1.5">
            Chapitres sélectionnés
          </div>
        </div>
      </div>

      {/* 7-day mission commitment */}
      <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#1E1821] mb-1.5">
            Votre mission des 7 prochains jours
          </h2>
          <p className="text-sm text-[#6A5F69] leading-relaxed">
            Choisissez une seule action concrète et réaliste née de vos échanges cette semaine.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {MISSION_SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => setDraftMission(suggestion)}
              className={`text-left text-xs sm:text-sm p-3.5 rounded-xl border transition-colors min-h-[44px] ${
                draftMission === suggestion
                  ? 'bg-[#F5ECEF] border-[#7C223D] text-[#1E1821]'
                  : 'bg-[#FAF8F5] border-[#E6DFD5] text-[#6A5F69] hover:border-[#7C223D]/40'
              }`}
            >
              {suggestion}
            </button>
          ))}
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-4 mb-2">
            <label htmlFor="mission-input" className="text-sm font-medium text-[#1E1821]">
              Notre engagement écrit
            </label>
            <span className="text-xs text-[#6A5F69] tabular-nums">
              {draftMission.length} / {MAX_MISSION_LENGTH}
            </span>
          </div>
          <textarea
            id="mission-input"
            rows={3}
            maxLength={MAX_MISSION_LENGTH}
            value={draftMission}
            onChange={(e) => setDraftMission(e.target.value)}
            placeholder="Ex. Vendredi soir, un dîner calme sans téléphone pour reparler de ce que nous voulons protéger…"
            className="w-full rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] p-4 text-sm text-[#1E1821] placeholder:text-[#968A94] focus:bg-white focus:border-[#7C223D] focus:outline-none transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={savingMission}
            onClick={handleSave}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] transition-colors disabled:opacity-50"
          >
            {missionSaved ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Mission enregistrée</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{savingMission ? 'Enregistrement…' : 'Enregistrer notre mission'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyRecap}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#1E1821] hover:border-[#7C223D]/40 transition-colors"
          >
            {copiedRecap ? (
              <>
                <Check className="w-4 h-4 text-[#2E5A46]" aria-hidden="true" />
                <span>Souvenir copié</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Copier le souvenir</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadRecap}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#1E1821] hover:border-[#7C223D]/40 transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Télécharger (.txt)</span>
          </button>

          {onAddToCalendar && (
            <button
              type="button"
              onClick={() => {
                const text = draftMission.trim() || 'Prendre 15 minutes au calme à deux cette semaine.';
                onAddToCalendar('Défi post-partie', text);
                setAddedMissionCal(true);
                window.setTimeout(() => setAddedMissionCal(false), 2500);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#ECF3EF] border border-[#B8D2C3] text-sm font-medium text-[#2E5A46] transition-colors"
            >
              {addedMissionCal ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Ajouté à l’Agenda</span>
                </>
              ) : (
                <>
                  <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                  <span>Ajouter à l’Agenda</span>
                </>
              )}
            </button>
          )}
        </div>
      </section>

      {/* Revealed Answers Archive */}
      <section className="space-y-6">
        <h2 className="font-serif text-3xl font-medium text-[#1E1821]">
          Historique des réponses révélées
        </h2>

        {pairs.length === 0 ? (
          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-8 text-center text-sm text-[#6A5F69]">
            Aucune carte n’a encore reçu les deux réponses simultanément dans cette partie.
          </div>
        ) : (
          <div className="divide-y divide-[#E6DFD5] border-t border-b border-[#E6DFD5]">
            {pairs.map((pair) => (
              <div key={pair.card.id} className="py-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#7C223D] mb-1">
                      Chapitre {pair.card.chapterNumber} · {pair.card.chapterTitle}
                    </div>
                    <h3 className="font-serif text-2xl font-medium text-[#1E1821]">
                      {personalPrefs
                        ? personalizeCardText(pair.card.prompt, {
                            profile: personalPrefs.profile,
                            includeChildrenPrompts: personalPrefs.includeChildrenPrompts,
                            readerGender: personalPrefs.readerGender,
                          })
                        : pair.card.prompt}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {onPinMemory && (
                      <button
                        type="button"
                        disabled={pinnedCardIds.includes(pair.card.id)}
                        onClick={() =>
                          onPinMemory(
                            pair.card,
                            pair.host?.passed ? '(Carte passée)' : pair.host?.text || '',
                            pair.guest?.passed ? '(Carte passée)' : pair.guest?.text || '',
                          )
                        }
                        className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-lg border text-xs font-medium ${
                          pinnedCardIds.includes(pair.card.id)
                            ? 'bg-[#ECF3EF] border-[#B8D2C3] text-[#2E5A46]'
                            : 'bg-white border-[#E6DFD5] text-[#6A5F69] hover:text-[#1E1821]'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{pinnedCardIds.includes(pair.card.id) ? 'Épinglé' : 'Épingler'}</span>
                      </button>
                    )}
                    {onAddToCalendar && (
                      <button
                        type="button"
                        onClick={() =>
                          onAddToCalendar(
                            `Reparler : ${pair.card.chapterTitle}`,
                            pair.card.prompt.slice(0, 140),
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-lg border border-[#E6DFD5] bg-[#FAF8F5] text-xs font-medium text-[#2E5A46]"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Agenda</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <div className="text-xs font-medium text-[#6A5F69] mb-1">
                      {hostName}
                    </div>
                    <p
                      className={`text-sm leading-relaxed whitespace-pre-wrap ${
                        pair.host?.passed ? 'italic text-[#6A5F69]' : 'text-[#1E1821]'
                      }`}
                    >
                      {pair.host?.passed ? '(Carte passée)' : pair.host?.text}
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-[#6A5F69] mb-1">
                      {guestName}
                    </div>
                    <p
                      className={`text-sm leading-relaxed whitespace-pre-wrap ${
                        pair.guest?.passed ? 'italic text-[#6A5F69]' : 'text-[#1E1821]'
                      }`}
                    >
                      {pair.guest?.passed ? '(Carte passée)' : pair.guest?.text}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
        {onOpenRewards && (
          <button
            type="button"
            onClick={onOpenRewards}
            className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-[#F7F1E3] border border-[#E1D2B4] text-[#8E6524] text-sm font-medium hover:border-[#B88A44]"
          >
            <Award className="w-4 h-4" aria-hidden="true" />
            <span>Voir mes points &amp; bons</span>
          </button>
        )}
        {onOpenCalendar && (
          <button
            type="button"
            onClick={onOpenCalendar}
            className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl border border-[#E6DFD5] bg-white text-[#1E1821] text-sm font-medium hover:border-[#7C223D]/40"
          >
            <Calendar className="w-4 h-4" aria-hidden="true" />
            <span>Planifier le prochain moment</span>
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="px-8 py-3 min-h-[48px] rounded-xl bg-[#1E1821] text-white text-sm font-medium hover:bg-[#332B37] transition-colors"
        >
          Retour à l’accueil
        </button>
      </div>
    </div>
  );
};
