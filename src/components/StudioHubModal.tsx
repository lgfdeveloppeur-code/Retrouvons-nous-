import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  HeartHandshake,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getTodayIsoDate } from '../game/loyalty';
import {
  getDailyCapsule,
  getMemoriesFlashbacks,
  type CoupleMemory,
  type CustomCardDraft,
  type RepairEntry,
} from '../game/studio';
import {
  addCustomCard,
  deleteCoupleMemory,
  deleteCustomCard,
  saveCapsuleAnswer,
  type DailyCapsuleAnswer,
} from '../lib/studioService';
import { triggerHaptic } from '../lib/sound';

export type StudioTab = 'capsule' | 'memories' | 'custom_cards' | 'repairs';

interface StudioHubModalProps {
  open: boolean;
  initialTab?: StudioTab;
  memories: CoupleMemory[];
  capsuleAnswers: DailyCapsuleAnswer[];
  customCards: CustomCardDraft[];
  repairs: RepairEntry[];
  playerName: string;
  onMemoriesChange: (next: CoupleMemory[]) => void;
  onCapsuleAnswersChange: (next: DailyCapsuleAnswer[]) => void;
  onCustomCardsChange: (next: CustomCardDraft[]) => void;
  onOpenRepairMode: () => void;
  onCapsuleReward: () => void;
  onClose: () => void;
}

export const StudioHubModal: React.FC<StudioHubModalProps> = ({
  open,
  initialTab = 'capsule',
  memories,
  capsuleAnswers,
  customCards,
  repairs,
  playerName,
  onMemoriesChange,
  onCapsuleAnswersChange,
  onCustomCardsChange,
  onOpenRepairMode,
  onCapsuleReward,
  onClose,
}) => {
  const [tab, setTab] = useState<StudioTab>(initialTab);
  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);
  const todayIso = getTodayIsoDate();
  const todayCapsule = getDailyCapsule();
  const existingToday = capsuleAnswers.find((a) => a.dateIso === todayIso);

  const [capsuleDraft, setCapsuleDraft] = useState(existingToday?.answer || '');
  const [capsuleSavedNotice, setCapsuleSavedNotice] = useState(false);

  const [cardPrompt, setCardPrompt] = useState('');
  const [cardHint, setCardHint] = useState('');
  const [cardSurprise, setCardSurprise] = useState(true);
  const [cardNotice, setCardNotice] = useState<string | null>(null);

  if (!open) return null;

  const flashbacks = getMemoriesFlashbacks(memories);

  const handleSaveCapsule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!capsuleDraft.trim()) return;
    const isFirstToday = !existingToday;
    const next = saveCapsuleAnswer({
      capsuleId: todayCapsule.id,
      dateIso: todayIso,
      prompt: todayCapsule.prompt,
      answer: capsuleDraft.trim(),
      answeredAtMs: Date.now(),
    });
    onCapsuleAnswersChange(next);
    triggerHaptic('success');
    setCapsuleSavedNotice(true);
    setTimeout(() => setCapsuleSavedNotice(false), 2200);
    if (isFirstToday) onCapsuleReward();
  };

  const handleAddCustomCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (cardPrompt.trim().length < 6) {
      setCardNotice('Écris une question d’au moins 6 caractères.');
      return;
    }
    const next = addCustomCard({
      prompt: cardPrompt,
      hint: cardHint,
      chapterTitle: cardSurprise ? 'Carte surprise' : 'Question personnelle',
      createdBy: playerName || 'Vous',
      isSurprise: cardSurprise,
    });
    onCustomCardsChange(next);
    setCardPrompt('');
    setCardHint('');
    setCardNotice('Carte ajoutée ! Elle sera glissée dans votre prochain salon.');
    triggerHaptic('success');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Studio de couple"
      className="fixed inset-0 z-50 bg-[#1E1821]/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#FAF8F5] border border-[#E6DFD5] rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#E6DFD5] flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-[#7C223D]">Espace complicité</p>
            <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
              Capsule, souvenirs &amp; cartes
            </h2>
          </div>
          <button
            type="button"
            aria-label="Fermer l’espace complicité"
            onClick={onClose}
            className="w-9 h-9 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] flex items-center justify-center text-[#6A5F69] hover:text-[#1E1821]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 pt-4 flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#E6DFD5]">
          <button
            type="button"
            onClick={() => setTab('capsule')}
            className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium whitespace-nowrap ${
              tab === 'capsule' ? 'bg-[#F5ECEF] text-[#7C223D]' : 'text-[#6A5F69] hover:text-[#1E1821]'
            }`}
          >
            Capsule du jour
          </button>
          <button
            type="button"
            onClick={() => setTab('memories')}
            className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium whitespace-nowrap ${
              tab === 'memories' ? 'bg-[#F7F1E3] text-[#8E6524]' : 'text-[#6A5F69] hover:text-[#1E1821]'
            }`}
          >
            Souvenirs ({memories.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('custom_cards')}
            className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium whitespace-nowrap ${
              tab === 'custom_cards' ? 'bg-[#ECF3EF] text-[#2E5A46]' : 'text-[#6A5F69] hover:text-[#1E1821]'
            }`}
          >
            Cartes perso ({customCards.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('repairs')}
            className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium whitespace-nowrap ${
              tab === 'repairs' ? 'bg-[#ECF3EF] text-[#2E5A46]' : 'text-[#6A5F69] hover:text-[#1E1821]'
            }`}
          >
            Réparations ({repairs.length})
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {tab === 'capsule' && (
            <form onSubmit={handleSaveCapsule} className="space-y-4">
              <div className="rounded-2xl bg-white border border-[#E6DFD5] p-5 space-y-2">
                <p className="text-xs font-medium text-[#7C223D]">
                  {todayCapsule.theme} · Question flash 60s
                </p>
                <p className="font-serif text-2xl font-medium text-[#1E1821] leading-snug">
                  « {todayCapsule.prompt} »
                </p>
              </div>
              <textarea
                rows={3}
                maxLength={320}
                value={capsuleDraft}
                onChange={(e) => setCapsuleDraft(e.target.value)}
                placeholder="Écris ta réponse du jour en une minute…"
                className="w-full p-4 rounded-2xl border border-[#E6DFD5] bg-white text-sm text-[#1E1821] focus:border-[#7C223D] focus:outline-none"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31]"
              >
                {capsuleSavedNotice ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Capsule enregistrée</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>{existingToday ? 'Mettre à jour ma capsule' : 'Enregistrer ma capsule (+10 pts)'}</span>
                  </>
                )}
              </button>

              {capsuleAnswers.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-[#E6DFD5]">
                  <p className="text-xs font-medium text-[#6A5F69]">Vos dernières capsules</p>
                  {capsuleAnswers.slice(0, 5).map((entry) => (
                    <div key={entry.dateIso} className="rounded-xl bg-white border border-[#E6DFD5] p-3.5 text-xs space-y-1">
                      <div className="text-[11px] text-[#6A5F69] tabular-nums">{entry.dateIso}</div>
                      <div className="font-medium text-[#1E1821]">{entry.prompt}</div>
                      <p className="text-[#6A5F69] whitespace-pre-wrap">{entry.answer}</p>
                    </div>
                  ))}
                </div>
              )}
            </form>
          )}

          {tab === 'memories' && (
            <div className="space-y-3">
              {flashbacks.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#E6DFD5] p-8 text-center space-y-2">
                  <Bookmark className="w-6 h-6 text-[#B88A44] mx-auto" aria-hidden="true" />
                  <p className="text-sm text-[#6A5F69]">
                    Aucun souvenir épinglé pour l’instant. Pendant une partie ou dans le bilan, cliquez sur « Épingler » sur une révélation marquante.
                  </p>
                </div>
              ) : (
                flashbacks.map(({ memory, label }) => (
                  <div key={memory.id} className="rounded-2xl bg-white border border-[#E6DFD5] p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-[#B88A44] font-medium">
                          {label} · {memory.chapterTitle}
                        </p>
                        <h3 className="font-serif text-lg font-medium text-[#1E1821]">
                          {memory.prompt}
                        </h3>
                      </div>
                      <button
                        type="button"
                        aria-label="Retirer ce souvenir"
                        onClick={() => onMemoriesChange(deleteCoupleMemory(memory.id))}
                        className="w-8 h-8 rounded-lg border border-[#E6DFD5] flex items-center justify-center text-[#6A5F69] hover:text-[#8E1C2E]"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-xl bg-[#FAF8F5] p-3">
                        <div className="font-medium text-[#6A5F69] mb-1">{memory.hostName}</div>
                        <p className="text-[#1E1821] whitespace-pre-wrap">{memory.hostText}</p>
                      </div>
                      <div className="rounded-xl bg-[#FAF8F5] p-3">
                        <div className="font-medium text-[#6A5F69] mb-1">{memory.guestName}</div>
                        <p className="text-[#1E1821] whitespace-pre-wrap">{memory.guestText}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'custom_cards' && (
            <div className="space-y-4">
              <form onSubmit={handleAddCustomCard} className="rounded-2xl bg-white border border-[#E6DFD5] p-4 space-y-3">
                <p className="text-xs font-medium text-[#1E1821]">
                  Glisser une question personnelle ou surprise
                </p>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={cardPrompt}
                  onChange={(e) => setCardPrompt(e.target.value)}
                  placeholder="Ex. Quel est le rêve un peu fou que tu n’as jamais osé me partager ?"
                  className="w-full p-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:border-[#2E5A46] focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={140}
                  value={cardHint}
                  onChange={(e) => setCardHint(e.target.value)}
                  placeholder="Indice optionnel pour guider la réponse…"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs text-[#1E1821]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs text-[#6A5F69]">
                    <input
                      type="checkbox"
                      checked={cardSurprise}
                      onChange={(e) => setCardSurprise(e.target.checked)}
                      className="accent-[#7C223D]"
                    />
                    <span>Marquer comme carte surprise</span>
                  </label>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-[#2E5A46] text-white text-xs font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ajouter la carte</span>
                  </button>
                </div>
                {cardNotice && <p className="text-xs text-[#2E5A46]">{cardNotice}</p>}
              </form>

              {customCards.length > 0 && (
                <div className="space-y-2">
                  {customCards.map((c) => (
                    <div key={c.id} className="rounded-xl bg-white border border-[#E6DFD5] p-3.5 flex items-start justify-between gap-3">
                      <div className="space-y-0.5 text-xs">
                        <div className="font-medium text-[#7C223D]">
                          {c.chapterTitle} · par {c.createdBy}
                        </div>
                        <p className="text-sm text-[#1E1821]">{c.prompt}</p>
                        {c.hint && <p className="text-[#6A5F69] italic">{c.hint}</p>}
                      </div>
                      <button
                        type="button"
                        aria-label="Supprimer cette carte personnelle"
                        onClick={() => onCustomCardsChange(deleteCustomCard(c.id))}
                        className="w-8 h-8 rounded-lg border border-[#E6DFD5] flex items-center justify-center text-[#6A5F69] hover:text-[#8E1C2E] shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'repairs' && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRepairMode();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl bg-[#2E5A46] text-white text-sm font-medium"
              >
                <HeartHandshake className="w-4 h-4" aria-hidden="true" />
                <span>Lancer une réparation rapide (3 étapes)</span>
              </button>
              {repairs.length === 0 ? (
                <p className="text-xs text-[#6A5F69] text-center py-4">
                  Vos notes d’apaisement apparaîtront ici en toute confidentialité.
                </p>
              ) : (
                repairs.map((r) => (
                  <div key={r.id} className="rounded-2xl bg-white border border-[#E6DFD5] p-4 space-y-2 text-xs">
                    <div className="text-[11px] text-[#2E5A46] font-medium tabular-nums">
                      {new Date(r.createdAtMs).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </div>
                    <div><strong className="text-[#1E1821]">Ressenti :</strong> {r.felt}</div>
                    <div><strong className="text-[#1E1821]">Compris :</strong> {r.understood}</div>
                    <div><strong className="text-[#1E1821]">Geste concret :</strong> {r.gesture}</div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
