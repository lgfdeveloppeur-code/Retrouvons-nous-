import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  EyeOff,
  Lock,
  Mail,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  DISCOVERY_MIN_LEVEL_DEFAULT,
  filterDiscoveryProfiles,
  getDiscoveryProgress,
  MAX_DISCOVERY_BIO_LENGTH,
  MAX_INVITE_MESSAGE_LENGTH,
  type DiscoveryInvite,
  type DiscoveryProfile,
} from '../game/discovery';
import { type LoyaltyState } from '../game/loyalty';
import { COUPLE_PROFILES, type CoupleProfile } from '../game/personalize';
import { type PartnerRole } from '../game/rules';
import {
  blockDiscoveryProfile,
  listDiscoveryProfiles,
  listMyDiscoveryInvites,
  loadBlockedDiscoveryIds,
  loadMyDiscoveryProfile,
  removeMyDiscoveryProfile,
  respondToDiscoveryInvite,
  sendDiscoveryInvite,
  upsertDiscoveryProfile,
} from '../lib/discoveryService';
import { type PersonalPreferences } from '../lib/featuresService';
import { getOrCreateGuestUid } from '../lib/guestRoomsService';
import { type PlayerSpaceRecord } from '../lib/playerService';
import { type CloudRoom } from '../lib/roomsService';

interface DiscoveryViewProps {
  loyalty: LoyaltyState;
  personalPrefs: PersonalPreferences;
  activePlayer: PlayerSpaceRecord | null;
  onOpenMatchedRoom: (room: CloudRoom, role: PartnerRole, token: string) => void;
  onOpenPlayerSpace: () => void;
  onOpenRewards: () => void;
  onOpenStressRelief: () => void;
  onOpenCalendar: () => void;
  onBackHome: () => void;
}

const PROFILE_SHORT_LABELS: Record<CoupleProfile, string> = {
  mf: 'H & F',
  ff: 'F & F',
  mm: 'H & H',
  inclusive: 'Libre',
};

export const DiscoveryView: React.FC<DiscoveryViewProps> = ({
  loyalty,
  personalPrefs,
  activePlayer,
  onOpenMatchedRoom,
  onOpenPlayerSpace,
  onOpenRewards,
  onOpenStressRelief,
  onOpenCalendar,
  onBackHome,
}) => {
  const progress = useMemo(
    () => getDiscoveryProgress(loyalty.points, DISCOVERY_MIN_LEVEL_DEFAULT),
    [loyalty.points],
  );

  const profileId = useMemo(
    () => getOrCreateGuestUid(activePlayer?.id || null),
    [activePlayer?.id],
  );

  const [myProfile, setMyProfile] = useState<DiscoveryProfile | null>(() => loadMyDiscoveryProfile());
  const [pseudo, setPseudo] = useState(
    () => loadMyDiscoveryProfile()?.pseudo || activePlayer?.pseudo || '',
  );
  const [profileType, setProfileType] = useState<CoupleProfile>(
    () => loadMyDiscoveryProfile()?.profile || personalPrefs.profile,
  );
  const [bio, setBio] = useState(() => loadMyDiscoveryProfile()?.bio || '');
  const [consentChecked, setConsentChecked] = useState(
    () => Boolean(loadMyDiscoveryProfile()?.visible),
  );

  const [filter, setFilter] = useState<'all' | CoupleProfile>('all');
  const [blockedIds, setBlockedIds] = useState<string[]>(() => loadBlockedDiscoveryIds());
  const [profiles, setProfiles] = useState<DiscoveryProfile[]>([]);
  const [incoming, setIncoming] = useState<DiscoveryInvite[]>([]);
  const [outgoing, setOutgoing] = useState<DiscoveryInvite[]>([]);
  const [matchedRooms, setMatchedRooms] = useState<
    Record<string, { room: CloudRoom; role: PartnerRole; token: string }>
  >({});

  const [loading, setLoading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inviteTargetId, setInviteTargetId] = useState<string | null>(null);
  const [inviteDraft, setInviteDraft] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Sync pseudo when user switches active player space
  useEffect(() => {
    if (activePlayer?.pseudo && !pseudo) {
      setPseudo(activePlayer.pseudo);
    }
  }, [activePlayer?.pseudo, pseudo]);

  const refreshDirectory = useCallback(async () => {
    if (!progress.unlocked) return;
    setLoading(true);
    try {
      const [list, invites] = await Promise.all([
        listDiscoveryProfiles('all', myProfile?.id || profileId),
        myProfile ? listMyDiscoveryInvites(myProfile.id) : Promise.resolve({ incoming: [], outgoing: [], matchedRooms: {} }),
      ]);
      setProfiles(list);
      setIncoming(invites.incoming);
      setOutgoing(invites.outgoing);
      setMatchedRooms(invites.matchedRooms);
    } catch {
      // Keep previous list if a transient poll fails
    } finally {
      setLoading(false);
    }
  }, [progress.unlocked, myProfile, profileId]);

  useEffect(() => {
    if (!progress.unlocked) return;
    void refreshDirectory();
    const timer = window.setInterval(() => void refreshDirectory(), 5000);
    return () => window.clearInterval(timer);
  }, [progress.unlocked, refreshDirectory]);

  const visibleProfiles = useMemo(
    () =>
      filterDiscoveryProfiles(
        profiles,
        filter,
        blockedIds,
        myProfile?.id || profileId,
      ),
    [profiles, filter, blockedIds, myProfile?.id, profileId],
  );

  const pendingOutgoingTargets = useMemo(() => {
    const map = new Map<string, DiscoveryInvite>();
    for (const inv of outgoing) {
      if (!map.has(inv.toId)) map.set(inv.toId, inv);
    }
    return map;
  }, [outgoing]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const trimmedPseudo = pseudo.trim();
    if (!trimmedPseudo) {
      setStatusMsg({ kind: 'err', text: 'Choisissez un prénom ou un pseudo public avant de publier.' });
      return;
    }
    if (!consentChecked) {
      setStatusMsg({
        kind: 'err',
        text: 'Cochez la case de consentement explicite pour apparaître dans les rencontres.',
      });
      return;
    }
    setSavingProfile(true);
    try {
      const saved = await upsertDiscoveryProfile({
        id: myProfile?.id || profileId,
        pseudo: trimmedPseudo,
        profile: profileType,
        level: progress.currentLevel,
        points: loyalty.points,
        bio,
        visible: true,
        consent: true,
      });
      setMyProfile(saved);
      setStatusMsg({
        kind: 'ok',
        text: 'Votre profil est maintenant visible des joueurs volontaires. Aucun contact privé n’est affiché.',
      });
      void refreshDirectory();
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Impossible d’enregistrer votre profil.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleHideProfile = async () => {
    if (!myProfile) return;
    setSavingProfile(true);
    setStatusMsg(null);
    try {
      await removeMyDiscoveryProfile(myProfile.id);
      setMyProfile(null);
      setConsentChecked(false);
      setIncoming([]);
      setOutgoing([]);
      setMatchedRooms({});
      setStatusMsg({
        kind: 'ok',
        text: 'Votre profil a été retiré des rencontres immédiatement.',
      });
      void refreshDirectory();
    } catch {
      setStatusMsg({ kind: 'err', text: 'Impossible de masquer le profil pour le moment.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSendInvite = async (target: DiscoveryProfile) => {
    if (!myProfile || !myProfile.visible) {
      setStatusMsg({
        kind: 'err',
        text: 'Publiez d’abord votre profil ci-dessus pour inviter un autre joueur.',
      });
      return;
    }
    setBusyId(target.id);
    setStatusMsg(null);
    try {
      const inv = await sendDiscoveryInvite({
        fromProfileId: myProfile.id,
        toProfileId: target.id,
        message: inviteDraft,
      });
      setOutgoing((prev) => [inv, ...prev.filter((x) => x.id !== inv.id)]);
      setInviteTargetId(null);
      setInviteDraft('');
      setStatusMsg({
        kind: 'ok',
        text: `Invitation bienveillante envoyée à ${target.pseudo}.`,
      });
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Impossible d’envoyer l’invitation.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRespondInvite = async (inv: DiscoveryInvite, accept: boolean) => {
    setBusyId(inv.id);
    setStatusMsg(null);
    try {
      const res = await respondToDiscoveryInvite({ inviteId: inv.id, accept });
      setIncoming((prev) => prev.map((item) => (item.id === inv.id ? res.invite : item)));
      if (accept && res.matchedRoom) {
        onOpenMatchedRoom(res.matchedRoom.room, res.matchedRoom.role, res.matchedRoom.token);
      } else if (!accept) {
        setStatusMsg({ kind: 'ok', text: `Invitation de ${inv.fromPseudo} refusée discrètement.` });
      }
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Réponse impossible hors ligne. Reconnectez-vous pour rejoindre le salon.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleBlock = (targetId: string, targetPseudo: string) => {
    const next = blockDiscoveryProfile(targetId);
    setBlockedIds(next);
    setStatusMsg({
      kind: 'ok',
      text: `${targetPseudo} a été masqué de votre liste.`,
    });
  };

  // Locked state for players under Level 2 (100 pts)
  if (!progress.unlocked) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 pb-24 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#B88A44] mb-2">
              Accès progressif · Niveau {progress.minLevel} requis
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#1E1821]">
              Rencontres entre joueurs
            </h1>
            <p className="text-sm text-[#6A5F69] mt-2 max-w-xl leading-relaxed">
              À partir du niveau {progress.minLevel} (« {progress.requiredTitle} »), vous pouvez choisir d’apparaître et de retrouver d’autres joueurs volontaires pour partager une partie privée.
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

        <section className="bg-[#F7F1E3] border border-[#E1D2B4] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#8E6524]">
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Débloqué à {progress.minPoints} pts · Niveau {progress.minLevel}</span>
              </div>
              <div className="font-serif text-4xl sm:text-5xl font-medium text-[#1E1821] lining-nums tabular-nums">
                {loyalty.points}{' '}
                <span className="text-xl text-[#6A5F69] font-normal">/ {progress.minPoints} pts</span>
              </div>
              <p className="text-sm text-[#6A5F69]">
                Encore <strong className="text-[#1E1821]">{progress.pointsRemaining} points</strong> pour ouvrir cet espace bienveillant.
              </p>
            </div>
            <Award className="w-8 h-8 text-[#B88A44] shrink-0 hidden sm:block" aria-hidden="true" />
          </div>

          <div className="h-2.5 w-full rounded-full bg-white/80 overflow-hidden">
            <div
              className="h-full bg-[#B88A44] transition-transform duration-500 origin-left"
              style={{ transform: `scaleX(${progress.progressPct / 100})` }}
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenStressRelief}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31]"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Pause détente (+10 pts)</span>
            </button>
            <button
              type="button"
              onClick={onOpenCalendar}
              className="px-5 py-2.5 min-h-[44px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#1E1821] hover:border-[#7C223D]/40"
            >
              Valider un rituel (+20 pts)
            </button>
            <button
              type="button"
              onClick={onOpenRewards}
              className="px-5 py-2.5 min-h-[44px] rounded-xl border border-[#DFCFB0] bg-white/60 text-sm font-medium text-[#6A5F69] hover:text-[#1E1821]"
            >
              Voir mes points
            </button>
          </div>
        </section>

        <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-3">
          <div className="inline-flex items-center gap-2 text-sm font-medium text-[#2E5A46]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Respect et vie privée garantis</span>
          </div>
          <ul className="space-y-2 text-sm text-[#6A5F69] leading-relaxed">
            <li>— La visibilité est toujours désactivée par défaut : seul votre consentement explicite vous rend visible.</li>
            <li>— Aucun numéro de téléphone, email ou WhatsApp n’est jamais affiché aux autres joueurs.</li>
            <li>— Lorsqu’une invitation est acceptée, un salon privé verrouillé à deux s’ouvre sans compte Google.</li>
          </ul>
        </section>
      </div>
    );
  }

  // Unlocked Discovery Screen
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 pb-24 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2E5A46] mb-2 inline-flex items-center gap-1.5">
            <Users className="w-4 h-4" aria-hidden="true" />
            <span>Niveau {progress.currentLevel} débloqué · Sur consentement uniquement</span>
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#1E1821]">
            Rencontres entre joueurs
          </h1>
          <p className="text-sm text-[#6A5F69] mt-2 max-w-xl leading-relaxed">
            Retrouvez d’autres joueurs et couples qui souhaitent partager une partie bienveillante. Rien n’est public sans votre accord explicite.
          </p>
        </div>
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void refreshDirectory()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#6A5F69] hover:text-[#1E1821]"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Actualiser</span>
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="px-4 py-2.5 min-h-[44px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#6A5F69] hover:text-[#1E1821]"
          >
            Accueil
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`rounded-xl px-4 py-3 text-sm border ${
            statusMsg.kind === 'ok'
              ? 'bg-[#ECF3EF] border-[#B8D2C3] text-[#2E5A46]'
              : 'bg-[#FDF2F2] border-[#EBCBCB] text-[#8E1C2E]'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Opt-in Profile Card */}
      <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#1E1821]">
              Mon profil de rencontre
            </h2>
            <p className="text-xs sm:text-sm text-[#6A5F69] mt-1">
              {myProfile?.visible
                ? 'Actuellement visible des autres joueurs volontaires. Vous pouvez vous masquer à tout moment.'
                : 'Actuellement masqué. Activez votre profil uniquement si vous souhaitez recevoir des invitations.'}
            </p>
          </div>
          {!activePlayer && (
            <button
              type="button"
              onClick={onOpenPlayerSpace}
              className="text-xs font-medium text-[#7C223D] underline underline-offset-4 self-start sm:self-auto"
            >
              Utiliser mon code unique
            </button>
          )}
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="disc-pseudo" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                Pseudo affiché
              </label>
              <input
                id="disc-pseudo"
                type="text"
                maxLength={40}
                value={pseudo}
                onChange={(e) => setPseudo(e.target.value)}
                placeholder="Ex. Camille & Thomas"
                className="w-full min-h-[46px] px-4 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-sm font-medium text-[#1E1821] mb-1.5">
                Type de profil
              </span>
              <div className="grid grid-cols-4 gap-2">
                {COUPLE_PROFILES.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setProfileType(opt.id)}
                    className={`min-h-[46px] px-2 rounded-xl border text-xs font-medium transition-colors ${
                      profileType === opt.id
                        ? 'border-[#7C223D] bg-[#FAF2F4] text-[#7C223D]'
                        : 'border-[#E6DFD5] bg-[#FAF8F5] text-[#6A5F69] hover:text-[#1E1821]'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="disc-bio" className="text-sm font-medium text-[#1E1821]">
                Courte présentation (optionnelle)
              </label>
              <span className="text-xs font-mono text-[#6A5F69] tabular-nums">
                {bio.length}/{MAX_DISCOVERY_BIO_LENGTH}
              </span>
            </div>
            <textarea
              id="disc-bio"
              rows={2}
              maxLength={MAX_DISCOVERY_BIO_LENGTH}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Ex. Nous cherchons des échanges respectueux autour du jeu et de la complicité."
              className="w-full p-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] resize-none focus:bg-white focus:border-[#7C223D] focus:outline-none"
            />
          </div>

          <label className="flex items-start gap-3 p-4 rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#7C223D] shrink-0"
            />
            <span className="text-xs sm:text-sm text-[#1E1821] leading-relaxed">
              J’accepte d’afficher mon pseudo, mon niveau et cette présentation aux autres joueurs volontaires. Aucun contact privé (téléphone, email, WhatsApp) ne sera partagé.
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[46px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] disabled:opacity-50"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>
                {savingProfile
                  ? 'Enregistrement…'
                  : myProfile?.visible
                    ? 'Mettre à jour mon profil'
                    : 'Rendre mon profil visible'}
              </span>
            </button>
            {myProfile?.visible && (
              <button
                type="button"
                disabled={savingProfile}
                onClick={() => void handleHideProfile()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[46px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#8E1C2E] hover:bg-[#FDF2F2]"
              >
                <EyeOff className="w-4 h-4" aria-hidden="true" />
                <span>Me masquer</span>
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Invitations Inbox & Outbox */}
      {(incoming.length > 0 || outgoing.length > 0) && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h2 className="font-serif text-2xl font-medium text-[#1E1821] flex items-center gap-2">
              <Mail className="w-5 h-5 text-[#7C223D]" aria-hidden="true" />
              <span>Invitations reçues</span>
            </h2>
            {incoming.length === 0 ? (
              <p className="text-sm text-[#6A5F69] bg-white border border-[#E6DFD5] rounded-2xl p-5">
                Aucune invitation reçue pour le moment.
              </p>
            ) : (
              incoming.map((inv) => {
                const matched = inv.roomCode ? matchedRooms[inv.roomCode] : undefined;
                return (
                  <div
                    key={inv.id}
                    className="bg-white border border-[#E6DFD5] rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-serif text-xl font-medium text-[#1E1821]">
                          {inv.fromPseudo}
                        </div>
                        <div className="text-xs text-[#6A5F69]">
                          {PROFILE_SHORT_LABELS[inv.fromProfile]} · Niveau {inv.fromLevel}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-medium ${
                          inv.status === 'accepted'
                            ? 'text-[#2E5A46]'
                            : inv.status === 'declined'
                              ? 'text-[#8E1C2E]'
                              : 'text-[#B88A44]'
                        }`}
                      >
                        {inv.status === 'accepted'
                          ? 'Acceptée'
                          : inv.status === 'declined'
                            ? 'Refusée'
                            : 'En attente'}
                      </span>
                    </div>
                    <p className="text-sm text-[#1E1821] leading-relaxed">{inv.message}</p>
                    {inv.status === 'pending' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          disabled={busyId === inv.id}
                          onClick={() => void handleRespondInvite(inv, true)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl bg-[#2E5A46] text-white text-xs sm:text-sm font-medium hover:bg-[#244837] disabled:opacity-50"
                        >
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Accepter et jouer</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === inv.id}
                          onClick={() => void handleRespondInvite(inv, false)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs sm:text-sm font-medium text-[#6A5F69] hover:text-[#8E1C2E]"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Refuser</span>
                        </button>
                      </div>
                    )}
                    {inv.status === 'accepted' && matched && (
                      <button
                        type="button"
                        onClick={() => onOpenMatchedRoom(matched.room, matched.role, matched.token)}
                        className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31]"
                      >
                        <Play className="w-4 h-4" aria-hidden="true" />
                        <span>Rejoindre le salon ({matched.room.code})</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-3">
            <h2 className="font-serif text-2xl font-medium text-[#1E1821] flex items-center gap-2">
              <Send className="w-5 h-5 text-[#B88A44]" aria-hidden="true" />
              <span>Invitations envoyées</span>
            </h2>
            {outgoing.length === 0 ? (
              <p className="text-sm text-[#6A5F69] bg-white border border-[#E6DFD5] rounded-2xl p-5">
                Aucune invitation envoyée pour l’instant.
              </p>
            ) : (
              outgoing.map((inv) => {
                const matched = inv.roomCode ? matchedRooms[inv.roomCode] : undefined;
                return (
                  <div
                    key={inv.id}
                    className="bg-white border border-[#E6DFD5] rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif text-xl font-medium text-[#1E1821]">
                        {inv.toPseudo}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          inv.status === 'accepted'
                            ? 'text-[#2E5A46]'
                            : inv.status === 'declined'
                              ? 'text-[#8E1C2E]'
                              : 'text-[#B88A44]'
                        }`}
                      >
                        {inv.status === 'accepted'
                          ? 'Acceptée'
                          : inv.status === 'declined'
                            ? 'Refusée'
                            : 'En attente'}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#6A5F69]">{inv.message}</p>
                    {inv.status === 'accepted' && matched && (
                      <button
                        type="button"
                        onClick={() => onOpenMatchedRoom(matched.room, matched.role, matched.token)}
                        className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31]"
                      >
                        <Play className="w-4 h-4" aria-hidden="true" />
                        <span>Rejoindre le salon ({matched.room.code})</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Opted-in Players Directory */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-serif text-3xl font-medium text-[#1E1821]">
            Joueurs disponibles
          </h2>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: 'Tous' },
                ...COUPLE_PROFILES.map((p) => ({ id: p.id, label: p.shortLabel })),
              ] as Array<{ id: 'all' | CoupleProfile; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`px-3.5 py-2 min-h-[38px] rounded-xl border text-xs font-medium transition-colors ${
                  filter === item.id
                    ? 'border-[#1E1821] bg-[#1E1821] text-white'
                    : 'border-[#E6DFD5] bg-white text-[#6A5F69] hover:text-[#1E1821]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {visibleProfiles.length === 0 ? (
          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-8 sm:p-10 text-center space-y-2.5">
            <Users className="w-7 h-7 text-[#B88A44] mx-auto" aria-hidden="true" />
            <h3 className="font-serif text-2xl font-medium text-[#1E1821]">
              Aucun autre profil visible pour le moment
            </h3>
            <p className="text-sm text-[#6A5F69] max-w-md mx-auto leading-relaxed">
              Seuls les joueurs ayant atteint le niveau {DISCOVERY_MIN_LEVEL_DEFAULT} et donné leur accord explicite apparaissent ici. Revenez bientôt ou actualisez la liste.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleProfiles.map((p) => {
              const existingInv = pendingOutgoingTargets.get(p.id);
              const isInviting = inviteTargetId === p.id;
              return (
                <article
                  key={p.id}
                  className="bg-white border border-[#E6DFD5] rounded-2xl p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-serif text-2xl font-medium text-[#1E1821]">
                          {p.pseudo}
                        </h3>
                        <p className="text-xs text-[#6A5F69] tabular-nums mt-0.5">
                          {PROFILE_SHORT_LABELS[p.profile]} · Niveau {p.level} · {p.points} pts
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleBlock(p.id, p.pseudo)}
                        aria-label={`Masquer ${p.pseudo}`}
                        className="p-2 rounded-lg text-[#968A94] hover:text-[#8E1C2E] hover:bg-[#FDF2F2]"
                      >
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    {p.bio && (
                      <p className="text-sm text-[#1E1821]/85 leading-relaxed">{p.bio}</p>
                    )}
                  </div>

                  {isInviting ? (
                    <div className="space-y-2.5 pt-2 border-t border-[#E6DFD5]">
                      <textarea
                        rows={2}
                        maxLength={MAX_INVITE_MESSAGE_LENGTH}
                        value={inviteDraft}
                        onChange={(e) => setInviteDraft(e.target.value)}
                        placeholder="Écrire un petit mot respectueux (optionnel)…"
                        className="w-full p-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs sm:text-sm text-[#1E1821] resize-none focus:bg-white focus:border-[#7C223D] focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => void handleSendInvite(p)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl bg-[#7C223D] text-white text-xs sm:text-sm font-medium hover:bg-[#641B31] disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Envoyer</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setInviteTargetId(null);
                            setInviteDraft('');
                          }}
                          className="px-4 py-2 min-h-[42px] rounded-xl border border-[#E6DFD5] bg-white text-xs sm:text-sm font-medium text-[#6A5F69]"
                        >
                          Annuler
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-1">
                      {existingInv ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E5A46]">
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {existingInv.status === 'accepted'
                              ? 'Invitation acceptée'
                              : existingInv.status === 'declined'
                                ? 'Invitation déclinée'
                                : 'Invitation envoyée'}
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setInviteTargetId(p.id);
                            setInviteDraft('');
                          }}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#1E1821] text-white text-sm font-medium hover:bg-[#332B37] w-full sm:w-auto"
                        >
                          <Send className="w-4 h-4" aria-hidden="true" />
                          <span>Inviter à jouer</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
