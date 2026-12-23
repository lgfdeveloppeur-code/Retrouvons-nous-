import React, { useState } from 'react';
import { Award, Check, Flame, Gift, Shield, Sparkles, Vibrate } from 'lucide-react';
import {
  getLoyaltyLevel,
  LOYALTY_LEVELS,
  LOYALTY_REWARDS,
  POINT_VALUES,
  type LoyaltyState,
} from '../game/loyalty';
import {
  CARD_BACK_STYLES,
  COMPLICITY_BADGES,
  type CardBackStyle,
} from '../game/studio';

interface RewardsViewProps {
  loyalty: LoyaltyState;
  multiplier: number;
  onRedeem: (rewardId: string) => { ok: true } | { ok: false; reason: string };
  onOpenStressRelief: () => void;
  onOpenCalendar: () => void;
  onOpenDiscovery?: () => void;
  onBackHome: () => void;
  jokerAvailable?: boolean;
  selectedCardBackId?: CardBackStyle['id'];
  onSelectCardBack?: (id: CardBackStyle['id']) => void;
  hapticsEnabled?: boolean;
  onToggleHaptics?: () => void;
  memoriesCount?: number;
  repairsCount?: number;
}

export const RewardsView: React.FC<RewardsViewProps> = ({
  loyalty,
  multiplier,
  onRedeem,
  onOpenStressRelief,
  onOpenCalendar,
  onOpenDiscovery,
  onBackHome,
  jokerAvailable = true,
  selectedCardBackId = 'lin',
  onSelectCardBack,
  hapticsEnabled = true,
  onToggleHaptics,
  memoriesCount = 0,
  repairsCount = 0,
}) => {
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const lvlInfo = getLoyaltyLevel(loyalty.points);

  const handleRedeemClick = (id: string, title: string) => {
    const res = onRedeem(id);
    if (res.ok) {
      setFeedback({
        kind: 'ok',
        text: `Bon « ${title} » débloqué ! Offrez-le ou planifiez-le dès ce soir.`,
      });
    } else {
      setFeedback({ kind: 'err', text: res.reason });
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 pb-24 space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div>
          <p className="text-xs font-medium text-[#B88A44] mb-2">
            Programme de fidélité · Multiplicateur actif ×{multiplier}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#1E1821]">
            Points &amp; récompenses
          </h1>
          <p className="text-sm text-[#6A5F69] mt-2 max-w-xl leading-relaxed">
            Chaque conversation sincère, chaque pause respiration et chaque rituel accompli nourrissent votre complicité et débloquent des bons d’attention réels.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackHome}
          className="px-4 py-2.5 min-h-[44px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#6A5F69] hover:text-[#1E1821] self-start sm:self-auto"
        >
          Accueil
        </button>
      </div>

      {/* Main Champagne-Gold Level Hero */}
      <section className="bg-[#F7F1E3] border border-[#E1D2B4] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#8E6524]">
              <Award className="w-4 h-4" aria-hidden="true" />
              <span>Niveau {lvlInfo.current.level} · {lvlInfo.current.title}</span>
            </div>
            <div className="font-serif text-5xl sm:text-6xl font-medium text-[#1E1821] lining-nums tabular-nums">
              {loyalty.points}{' '}
              <span className="text-2xl text-[#6A5F69] font-normal">pts</span>
            </div>
            <p className="text-sm text-[#6A5F69]">{lvlInfo.current.tagline}</p>
          </div>

          <div className="flex items-center gap-6 md:border-l md:border-[#DFCFB0] md:pl-8">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C223D] mb-1">
                <Flame className="w-4 h-4" aria-hidden="true" />
                <span>Série active</span>
              </div>
              <div className="font-serif text-3xl sm:text-4xl font-medium text-[#1E1821] lining-nums tabular-nums">
                {loyalty.streakDays} {loyalty.streakDays > 1 ? 'jours' : 'jour'}
              </div>
              <div className="inline-flex items-center gap-1 text-[11px] text-[#2E5A46] mt-1">
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{jokerAvailable ? 'Joker mensuel disponible' : 'Joker mensuel utilisé'}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[#6A5F69] tabular-nums">
            <span>Progression vers le niveau suivant</span>
            <span>
              {lvlInfo.current.nextPoints === null
                ? 'Niveau maximum atteint'
                : `${lvlInfo.pointsToNext} pts restants`}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/80 overflow-hidden">
            <div
              className="h-full bg-[#B88A44] transition-transform duration-500 origin-left"
              style={{ transform: `scaleX(${lvlInfo.progressPct / 100})` }}
            />
          </div>
        </div>
      </section>

      {/* Activity Counters */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-6 border-t border-b border-[#E6DFD5]">
        <div>
          <div className="font-serif text-3xl sm:text-4xl font-medium text-[#1E1821] lining-nums tabular-nums">
            {loyalty.revealedCardsTotal}
          </div>
          <div className="text-xs text-[#6A5F69] mt-1">
            Cartes révélées (+{POINT_VALUES.REVEAL_CARD} pts)
          </div>
        </div>
        <div>
          <div className="font-serif text-3xl sm:text-4xl font-medium text-[#1E1821] lining-nums tabular-nums">
            {loyalty.completedRituals}
          </div>
          <div className="text-xs text-[#6A5F69] mt-1">
            Rituels accomplis (+{POINT_VALUES.CALENDAR_RITUAL} pts)
          </div>
        </div>
        <div>
          <div className="font-serif text-3xl sm:text-4xl font-medium text-[#1E1821] lining-nums tabular-nums">
            {loyalty.breathingSessions}
          </div>
          <div className="text-xs text-[#6A5F69] mt-1">
            Pauses détente (+{POINT_VALUES.BREATHING_SESSION} pts)
          </div>
        </div>
        <div>
          <div className="font-serif text-3xl sm:text-4xl font-medium text-[#1E1821] lining-nums tabular-nums">
            {loyalty.missionsSaved}
          </div>
          <div className="text-xs text-[#6A5F69] mt-1">
            Missions 7 jours (+{POINT_VALUES.SAVE_MISSION} pts)
          </div>
        </div>
      </div>

      {/* Quick Earn Actions */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onOpenStressRelief}
          className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31]"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>Faire une pause détente (+10 pts)</span>
        </button>
        <button
          type="button"
          onClick={onOpenCalendar}
          className="px-5 py-2.5 min-h-[44px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#1E1821] hover:border-[#7C223D]/40"
        >
          Valider un rituel du calendrier (+20 pts)
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl px-4 py-3 text-sm border ${
            feedback.kind === 'ok'
              ? 'bg-[#ECF3EF] border-[#B8D2C3] text-[#2E5A46]'
              : 'bg-[#FDF2F2] border-[#EBCBCB] text-[#8E1C2E]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Redeemable Couple Coupons */}
      <section className="space-y-5">
        <h2 className="font-serif text-3xl font-medium text-[#1E1821]">
          Bons complices à débloquer
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {LOYALTY_REWARDS.map((reward) => {
            const canAfford = loyalty.points >= reward.cost;
            return (
              <div
                key={reward.id}
                className="bg-white border border-[#E6DFD5] rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-serif text-2xl font-medium text-[#1E1821]">
                      {reward.title}
                    </h3>
                    <span className="font-mono text-sm font-medium text-[#B88A44] tabular-nums shrink-0">
                      {reward.cost} pts
                    </span>
                  </div>
                  <p className="text-sm text-[#6A5F69] leading-relaxed">
                    {reward.description}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => handleRedeemClick(reward.id, reward.title)}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
                    canAfford
                      ? 'bg-[#1E1821] text-white hover:bg-[#332B37]'
                      : 'bg-[#FAF8F5] text-[#968A94] border border-[#E6DFD5] cursor-not-allowed'
                  }`}
                >
                  <Gift className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {canAfford
                      ? 'Débloquer ce bon'
                      : `Encore ${reward.cost - loyalty.points} pts`}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Badges de complicité */}
      <section className="space-y-4">
        <h2 className="font-serif text-3xl font-medium text-[#1E1821]">
          Badges de complicité
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {COMPLICITY_BADGES.map((badge) => {
            const unlocked = badge.check({
              points: loyalty.points,
              streakDays: loyalty.streakDays,
              revealedCardsTotal: loyalty.revealedCardsTotal,
              completedRituals: loyalty.completedRituals,
              memoriesCount,
              repairsCount,
            });
            return (
              <div
                key={badge.id}
                className={`rounded-2xl border p-4 space-y-1.5 ${
                  unlocked
                    ? 'bg-[#ECF3EF] border-[#B8D2C3]'
                    : 'bg-white border-[#E6DFD5] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif text-xl font-medium text-[#1E1821]">{badge.title}</span>
                  <span className={`text-[11px] font-medium ${unlocked ? 'text-[#2E5A46]' : 'text-[#6A5F69]'}`}>
                    {unlocked ? 'Débloqué' : badge.thresholdLabel}
                  </span>
                </div>
                <p className="text-xs text-[#6A5F69] leading-relaxed">{badge.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Dos de cartes débloquables & Vibrations */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
            Habillage des cartes
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CARD_BACK_STYLES.map((style) => {
              const unlocked = loyalty.points >= style.minPoints;
              const selected = selectedCardBackId === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  disabled={!unlocked || !onSelectCardBack}
                  onClick={() => onSelectCardBack?.(style.id)}
                  className={`text-left rounded-2xl bg-white border-2 p-4 space-y-1 transition-colors disabled:opacity-55 ${
                    selected ? 'border-[#7C223D]' : style.borderClass
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm text-[#1E1821]">{style.label}</span>
                    <span className="text-[11px] font-medium text-[#6A5F69]">
                      {selected ? 'Actif' : unlocked ? 'Choisir' : `${style.minPoints} pts`}
                    </span>
                  </div>
                  <p className="text-xs text-[#6A5F69]">{style.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        {onToggleHaptics && (
          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-5 space-y-3 self-start">
            <div className="flex items-center gap-2 text-[#1E1821]">
              <Vibrate className="w-5 h-5 text-[#7C223D]" aria-hidden="true" />
              <h2 className="font-serif text-2xl font-medium">Vibrations</h2>
            </div>
            <p className="text-xs text-[#6A5F69] leading-relaxed">
              De légers retours haptiques accompagnent les lancers de dés, le scellement et la révélation des réponses.
            </p>
            <button
              type="button"
              onClick={onToggleHaptics}
              className={`w-full px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-medium border ${
                hapticsEnabled
                  ? 'bg-[#2E5A46] text-white border-[#2E5A46]'
                  : 'bg-[#FAF8F5] text-[#6A5F69] border-[#E6DFD5]'
              }`}
            >
              {hapticsEnabled ? 'Vibrations activées' : 'Vibrations désactivées'}
            </button>
          </div>
        )}
      </section>

      {/* Level Roadmap */}
      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
          Paliers du parcours
        </h2>
        <div className="divide-y divide-[#E6DFD5] border-t border-b border-[#E6DFD5]">
          {LOYALTY_LEVELS.map((lvl) => {
            const reached = loyalty.points >= lvl.minPoints;
            const unlocksDiscovery = lvl.level === 2;
            return (
              <div key={lvl.level} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 text-sm">
                <div className="flex items-center gap-3">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono shrink-0 ${
                      reached ? 'bg-[#B88A44] text-white' : 'bg-[#FAF8F5] text-[#6A5F69]'
                    }`}
                  >
                    {reached ? <Check className="w-3.5 h-3.5" /> : lvl.level}
                  </span>
                  <div className="flex flex-wrap items-center gap-x-2">
                    <span className="font-medium text-[#1E1821]">{lvl.title}</span>
                    <span className="hidden sm:inline text-[#6A5F69]">— {lvl.tagline}</span>
                    {unlocksDiscovery && onOpenDiscovery && (
                      <button
                        type="button"
                        onClick={onOpenDiscovery}
                        className="text-xs font-medium text-[#2E5A46] underline underline-offset-4 hover:text-[#1E1821]"
                      >
                        {reached ? 'Ouvrir les rencontres' : 'Débloque les rencontres'}
                      </button>
                    )}
                  </div>
                </div>
                <span className="font-mono text-xs tabular-nums text-[#6A5F69] shrink-0 pl-9 sm:pl-0">
                  {lvl.minPoints} pts
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Redeemed Coupons History */}
      {loyalty.redeemedRewardIds.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
            Bons déjà débloqués
          </h2>
          <div className="space-y-2">
            {loyalty.redeemedRewardIds
              .slice()
              .reverse()
              .map((entry, idx) => {
                const [rid, date] = entry.split(':');
                const found = LOYALTY_REWARDS.find((r) => r.id === rid);
                return (
                  <div
                    key={`${entry}-${idx}`}
                    className="bg-white border border-[#E6DFD5] rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="text-[#1E1821] font-medium">
                      {found?.title || rid}
                    </span>
                    <span className="font-mono text-xs text-[#6A5F69]">{date || ''}</span>
                  </div>
                );
              })}
          </div>
        </section>
      )}
    </div>
  );
};
