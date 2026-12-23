import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bookmark,
  Calendar,
  Dices,
  Flame,
  HeartHandshake,
  KeyRound,
  Lock,
  LogIn,
  MapPin,
  MessageCircle,
  Plus,
  Send,
  Smartphone,
  Sparkles,
  Sun,
  Users,
  Video,
  Wind,
} from 'lucide-react';
import { type ChapterId } from '../game/deck';
import { getLoyaltyLevel, type LoyaltyState } from '../game/loyalty';
import { type DailyCapsule, type SeasonalPack } from '../game/studio';
import {
  COUPLE_PROFILES,
  getDefaultPlaceholders,
  type CoupleProfile,
} from '../game/personalize';
import {
  EVEN_PLAYER_COUNTS,
  isValidRoomCode,
  normalizeRoomCode,
  type EvenPlayerCount,
} from '../game/rules';
import {
  isClassicChapterId,
  RELATIONSHIP_TRACKS,
  resolveDeckFromThemes,
  type ThemeId,
  type TrackMode,
} from '../game/tracks';
import { type PersonalPreferences, type PublicAppConfig } from '../lib/featuresService';
import { formatFestiveEndDateFr, isFestiveActive } from '../lib/festive';
import { AvatarPicker } from './AvatarPicker';
import { PWAInstallButton } from './PWAInstallButton';

export type SetupTab = 'create_cloud' | 'join_cloud';

export interface CreateRoomPayload {
  hostName: string;
  chapters: ChapterId[];
  themes: ThemeId[];
  targetPlayers: EvenPlayerCount;
  avatarDataUrl: string | null;
  whatsappPhone: string;
}

export interface JoinRoomPayload {
  code: string;
  guestName: string;
  avatarDataUrl: string | null;
  whatsappPhone: string;
}

interface HomeViewProps {
  authReady: boolean;
  userDisplayName: string | null;
  userEmail: string | null;
  isSignedIn: boolean;
  authBusy: boolean;
  initialJoinCode: string | null;
  initialTab?: SetupTab;
  busy: boolean;
  errorMsg: string | null;
  personalPrefs: PersonalPreferences;
  loyalty: LoyaltyState;
  publicConfig: PublicAppConfig;
  activePlayerPseudo?: string | null;
  activePlayerAvatar?: string | null;
  activePlayerWhatsApp?: string;
  onChangePersonalPrefs: (next: PersonalPreferences) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onCreateCloudRoom: (payload: CreateRoomPayload) => void;
  onJoinCloudRoom: (payload: JoinRoomPayload) => void;
  onOpenHistory: () => void;
  onOpenCalendar: () => void;
  onOpenRewards: () => void;
  onOpenStressRelief: () => void;
  onOpenPlayerSpace: () => void;
  onOpenMap: () => void;
  onOpenStudioTab?: (tab: 'capsule' | 'memories' | 'custom_cards' | 'repairs') => void;
  onOpenRepairMode?: () => void;
  dailyCapsule?: DailyCapsule;
  capsuleAnsweredToday?: boolean;
  memoriesCount?: number;
  customCardsCount?: number;
  seasonalPacks?: SeasonalPack[];
  savedCount: number;
}

export const HomeView: React.FC<HomeViewProps> = ({
  userDisplayName,
  userEmail,
  isSignedIn,
  authBusy,
  initialJoinCode,
  initialTab,
  busy,
  errorMsg,
  personalPrefs,
  loyalty,
  publicConfig,
  activePlayerPseudo,
  activePlayerAvatar = null,
  activePlayerWhatsApp = '',
  onChangePersonalPrefs,
  onSignIn,
  onSignOut,
  onCreateCloudRoom,
  onJoinCloudRoom,
  onOpenHistory,
  onOpenCalendar,
  onOpenRewards,
  onOpenStressRelief,
  onOpenPlayerSpace,
  onOpenMap,
  onOpenStudioTab,
  onOpenRepairMode,
  dailyCapsule,
  capsuleAnsweredToday = false,
  memoriesCount = 0,
  customCardsCount = 0,
  seasonalPacks = [],
  savedCount,
}) => {
  const [tab, setTab] = useState<SetupTab>(initialJoinCode ? 'join_cloud' : initialTab || 'create_cloud');
  const [hostName, setHostName] = useState(activePlayerPseudo || userDisplayName || '');
  const [guestName, setGuestName] = useState(activePlayerPseudo || userDisplayName || '');
  const [joinCode, setJoinCode] = useState(initialJoinCode || '');
  const [targetPlayers, setTargetPlayers] = useState<EvenPlayerCount>(2);
  const [trackMode, setTrackMode] = useState<TrackMode>('married');
  const [selectedThemes, setSelectedThemes] = useState<ThemeId[]>([
    'married_children',
    'married_home',
    'married_desire',
    'married_faith',
  ]);
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(activePlayerAvatar);
  const [whatsappPhone, setWhatsappPhone] = useState(activePlayerWhatsApp);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCode(initialJoinCode);
      setTab('join_cloud');
    } else if (initialTab) {
      setTab(initialTab);
    }
  }, [initialJoinCode, initialTab]);

  useEffect(() => {
    if (activePlayerPseudo && !hostName) setHostName(activePlayerPseudo);
    if (activePlayerPseudo && !guestName) setGuestName(activePlayerPseudo);
    if (activePlayerAvatar && !avatarDataUrl) setAvatarDataUrl(activePlayerAvatar);
    if (activePlayerWhatsApp && !whatsappPhone) setWhatsappPhone(activePlayerWhatsApp);
  }, [activePlayerPseudo, activePlayerAvatar, activePlayerWhatsApp, hostName, guestName, avatarDataUrl, whatsappPhone]);

  const visibleTracks = RELATIONSHIP_TRACKS.filter((t) =>
    t.id === 'couple100' ? publicConfig.couple100Enabled !== false : true,
  );
  const activeTrack = visibleTracks.find((t) => t.id === trackMode) || visibleTracks[0];
  const festiveActive = isFestiveActive(publicConfig);
  const previewDeckCount = resolveDeckFromThemes(selectedThemes).length;
  const lvl = getLoyaltyLevel(loyalty.points);
  const placeholders = getDefaultPlaceholders(personalPrefs.profile);

  const handleSelectTrack = (nextTrack: TrackMode) => {
    setTrackMode(nextTrack);
    const def = RELATIONSHIP_TRACKS.find((t) => t.id === nextTrack);
    if (def) {
      setSelectedThemes(def.themes.map((t) => t.id));
    }
  };

  const toggleTheme = (id: ThemeId) => {
    setSelectedThemes((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanName = hostName.trim() || activePlayerPseudo || userDisplayName || placeholders.p1;
    const classicChapters = selectedThemes.filter(isClassicChapterId);
    onCreateCloudRoom({
      hostName: cleanName,
      chapters: classicChapters.length > 0 ? classicChapters : ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'],
      themes: selectedThemes,
      targetPlayers,
      avatarDataUrl,
      whatsappPhone,
    });
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanCode = normalizeRoomCode(joinCode);
    if (!isValidRoomCode(cleanCode)) {
      setLocalError('Entre un code de salon valide (6 caractères).');
      return;
    }
    const cleanName = guestName.trim() || activePlayerPseudo || userDisplayName || placeholders.p2;
    onJoinCloudRoom({
      code: cleanCode,
      guestName: cleanName,
      avatarDataUrl,
      whatsappPhone,
    });
  };

  const scrollToSetup = (nextTab: SetupTab) => {
    setTab(nextTab);
    document.getElementById('demarrer')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-24 space-y-16 sm:space-y-24">
      {/* Admin Maintenance / Announcement / Festive Banner */}
      {(publicConfig.maintenanceMode || publicConfig.announcement || festiveActive) && (
        <div className="pt-6 space-y-3">
          {publicConfig.maintenanceMode && (
            <div className="rounded-2xl bg-[#FDF2F2] border border-[#EBCBCB] px-5 py-3.5 text-sm text-[#8E1C2E] flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Maintenance en cours — les salons déjà lancés restent accessibles.</span>
            </div>
          )}
          {publicConfig.announcement && (
            <div className="rounded-2xl bg-[#F7F1E3] border border-[#E1D2B4] px-5 py-3.5 text-sm text-[#8E6524] flex items-center gap-3">
              <Sparkles className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{publicConfig.announcement}</span>
            </div>
          )}
          {festiveActive && (
            <div className="rounded-2xl bg-[#F5ECEF] border border-[#E6CFD7] px-5 py-3 text-xs sm:text-sm text-[#7C223D] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 shrink-0 text-[#8E6524]" aria-hidden="true" />
                <span>
                  {publicConfig.festiveMessage ||
                    'Belles fêtes de fin d’année — prenez soin de votre complicité'}
                </span>
              </div>
              <span className="text-[11px] text-[#6A5F69] shrink-0">
                Jusqu’au {formatFestiveEndDateFr(publicConfig.festiveEndDate)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Editorial Hero */}
      <section className="pt-10 sm:pt-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="inline-flex items-center gap-2 text-xs font-medium text-[#7C223D]">
            <Smartphone className="w-4 h-4" aria-hidden="true" />
            <span>Multijoueur temps réel · 2, 4, 6 ou 8 téléphones connectés</span>
          </p>
          <h1 className="font-serif text-5xl sm:text-6xl lg:text-[64px] font-medium leading-[1.06] tracking-tight text-[#1E1821]">
            Briser la distance, une question sincère à la fois.
          </h1>
          <p className="text-base sm:text-lg text-[#6A5F69] leading-relaxed max-w-xl">
            Chacun répond depuis son propre téléphone : réponses scellées jusqu’à la révélation commune, appel vidéo HD intégré, pauses jeux de société (Ludo Royal, Action ou Vérité) et envoi direct par WhatsApp.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => scrollToSetup('create_cloud')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] transition-colors"
            >
              <span>Créer une invitation</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollToSetup('join_cloud')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl bg-white border border-[#E6DFD5] text-[#1E1821] text-sm font-medium hover:border-[#7C223D]/50 transition-colors"
            >
              <span>Rejoindre un salon</span>
            </button>
            <PWAInstallButton />
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#6A5F69] pt-2">
            <span className="inline-flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5 text-[#2E5A46]" aria-hidden="true" />
              Partage WhatsApp direct
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5 text-[#7C223D]" aria-hidden="true" />
              Vidéo HD 720p/1080p
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Dices className="w-3.5 h-3.5 text-[#B88A44]" aria-hidden="true" />
              Ludo Royal & Action/Vérité
            </span>
          </div>
        </div>

        {/* Hero Feature Preview Card */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-[#E6DFD5] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6 relative overflow-hidden">
            <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-[#F5ECEF] pointer-events-none" />
            <div className="relative space-y-3">
              <div className="flex items-center justify-between text-xs text-[#6A5F69]">
                <span className="font-medium text-[#7C223D]">Exemple · Désir & Intimité</span>
                <span className="lining-nums tabular-nums">Salon 2–8 joueurs</span>
              </div>
              <p className="font-serif text-2xl sm:text-[26px] font-medium text-[#1E1821] leading-snug">
                « Qu’est-ce qui te met le plus naturellement dans un état de désir envers moi en dehors de la chambre ? »
              </p>
              <p className="text-xs text-[#6A5F69] leading-relaxed">
                Les réponses restent secrètes tant que tous les joueurs connectés n’ont pas scellé la leur — et vous pouvez reprendre hors ligne une partie déjà commencée.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-[#E6DFD5]">
              <button
                type="button"
                onClick={onOpenRewards}
                className="text-left rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] p-3 hover:border-[#B88A44]"
              >
                <Award className="w-4 h-4 text-[#B88A44] mb-1" aria-hidden="true" />
                <div className="font-serif text-lg font-medium text-[#1E1821] lining-nums tabular-nums">
                  {loyalty.points} pts
                </div>
                <div className="text-[11px] text-[#6A5F69]">Niv. {lvl.current.level}</div>
              </button>
              <button
                type="button"
                onClick={onOpenMap}
                className="text-left rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] p-3 hover:border-[#2E5A46]"
              >
                <MapPin className="w-4 h-4 text-[#2E5A46] mb-1" aria-hidden="true" />
                <div className="font-serif text-lg font-medium text-[#1E1821]">Carte</div>
                <div className="text-[11px] text-[#6A5F69]">En direct</div>
              </button>
              <button
                type="button"
                onClick={onOpenStressRelief}
                className="text-left rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] p-3 hover:border-[#7C223D]"
              >
                <Wind className="w-4 h-4 text-[#7C223D] mb-1" aria-hidden="true" />
                <div className="font-serif text-lg font-medium text-[#1E1821]">Calme</div>
                <div className="text-[11px] text-[#6A5F69]">4-4-6</div>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Multiplayer Room Setup Card */}
      <section id="demarrer" className="scroll-mt-24 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#7C223D]">Jouer en temps réel à distance</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#1E1821]">
              Lancer ou rejoindre un salon
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={onOpenPlayerSpace}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-[#F7F1E3] border border-[#E1D2B4] text-[#8E6524] font-medium"
            >
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{activePlayerPseudo ? `Espace : ${activePlayerPseudo}` : 'Espace code unique'}</span>
            </button>
            {savedCount > 0 && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="px-3.5 py-2 min-h-[38px] rounded-xl bg-white border border-[#E6DFD5] text-[#6A5F69] hover:text-[#1E1821] font-medium"
              >
                Parties ({savedCount})
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E6DFD5] rounded-3xl overflow-hidden shadow-xs">
          {/* Two clean tabs: Create / Join (NO single-phone mode!) */}
          <div className="grid grid-cols-2 border-b border-[#E6DFD5] bg-[#FAF8F5] p-1.5 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setTab('create_cloud');
                setLocalError(null);
              }}
              className={`inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[46px] rounded-2xl text-sm font-medium transition-colors ${
                tab === 'create_cloud'
                  ? 'bg-white text-[#1E1821] shadow-xs'
                  : 'text-[#6A5F69] hover:text-[#1E1821]'
              }`}
            >
              <Users className="w-4 h-4 text-[#7C223D]" aria-hidden="true" />
              <span>Créer une invitation (2–8 joueurs)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('join_cloud');
                setLocalError(null);
              }}
              className={`inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[46px] rounded-2xl text-sm font-medium transition-colors ${
                tab === 'join_cloud'
                  ? 'bg-white text-[#1E1821] shadow-xs'
                  : 'text-[#6A5F69] hover:text-[#1E1821]'
              }`}
            >
              <MessageCircle className="w-4 h-4 text-[#2E5A46]" aria-hidden="true" />
              <span>Rejoindre avec un code</span>
            </button>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Compact Account Hint (Code unique recommended + real Google Sign-In optional) */}
            <div className="rounded-2xl bg-[#FAF8F5] border border-[#E6DFD5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="text-[#6A5F69]">
                {isSignedIn ? (
                  <span>
                    Compte Google connecté : <strong className="text-[#1E1821]">{userEmail}</strong>
                  </span>
                ) : activePlayerPseudo ? (
                  <span>
                    Connecté sans Google via code unique : <strong className="text-[#1E1821]">{activePlayerPseudo}</strong>
                  </span>
                ) : (
                  <span>
                    <strong className="text-[#1E1821]">Aucune connexion Google obligatoire</strong> — jouez librement via invitation, code unique, ou connectez votre compte Google réel pour synchroniser vos données.
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isSignedIn ? (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="px-3 py-1.5 min-h-[34px] rounded-lg border border-[#E6DFD5] bg-white text-[#6A5F69] font-medium"
                  >
                    Déconnexion Google
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onSignIn}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg border border-[#E6DFD5] bg-white text-[#1E1821] font-medium hover:border-[#7C223D]"
                  >
                    <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{authBusy ? 'Connexion…' : 'Continuer avec Google'}</span>
                  </button>
                )}
              </div>
            </div>

            {(localError || errorMsg) && (
              <div role="alert" className="rounded-xl bg-[#FDF2F2] border border-[#EBCBCB] px-4 py-3 text-sm text-[#8E1C2E]">
                {localError || errorMsg}
              </div>
            )}

            {tab === 'create_cloud' ? (
              <form onSubmit={handleCreateSubmit} className="space-y-6">
                {/* Identity + Avatar + Optional WhatsApp Contact */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="host-name" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                        Votre prénom ou pseudo
                      </label>
                      <input
                        id="host-name"
                        type="text"
                        maxLength={40}
                        value={hostName}
                        onChange={(e) => setHostName(e.target.value)}
                        placeholder={placeholders.p1}
                        className="w-full min-h-[48px] px-4 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="host-wa" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                        Votre n° WhatsApp (optionnel, pour reprendre après une pause)
                      </label>
                      <input
                        id="host-wa"
                        type="tel"
                        value={whatsappPhone}
                        onChange={(e) => setWhatsappPhone(e.target.value)}
                        placeholder="Ex. +33 6 12 34 56 78"
                        className="w-full min-h-[48px] px-4 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#2E5A46] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#FAF8F5] border border-[#E6DFD5] p-4 space-y-3">
                    <div className="text-xs font-medium text-[#1E1821]">Photo de profil (personnalisation)</div>
                    <AvatarPicker
                      name={hostName || placeholders.p1}
                      value={avatarDataUrl}
                      onChange={setAvatarDataUrl}
                      size="md"
                    />
                  </div>
                </div>

                {/* Even Player Count Selector (2, 4, 6, 8) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[#1E1821]">
                      Nombre de joueurs (toujours pair, un téléphone par joueur)
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2.5">
                    {EVEN_PLAYER_COUNTS.map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setTargetPlayers(cnt)}
                        className={`py-3 min-h-[48px] rounded-xl border text-sm font-medium transition-colors lining-nums tabular-nums ${
                          targetPlayers === cnt
                            ? 'bg-[#1E1821] text-white border-[#1E1821]'
                            : 'bg-[#FAF8F5] text-[#1E1821] border-[#E6DFD5] hover:border-[#7C223D]'
                        }`}
                      >
                        {cnt} joueurs
                      </button>
                    ))}
                  </div>
                </div>

                {/* Relationship Track Selector (Parcours) */}
                <div className="space-y-4 pt-2 border-t border-[#E6DFD5]">
                  <div className="space-y-1">
                    <span className="text-sm font-medium text-[#1E1821]">
                      Choisir votre parcours relationnel
                    </span>
                    <p className="text-xs text-[#6A5F69]">
                      Sélectionnez un parcours puis cochez les thèmes que vous souhaitez aborder ensemble.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {visibleTracks.map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => handleSelectTrack(tr.id)}
                        className={`text-left p-4 rounded-2xl border transition-colors ${
                          trackMode === tr.id
                            ? 'bg-[#F5ECEF] border-[#7C223D]'
                            : 'bg-[#FAF8F5] border-[#E6DFD5] hover:border-[#7C223D]/40'
                        }`}
                      >
                        <div className="font-serif text-lg font-medium text-[#1E1821]">{tr.title}</div>
                        <p className="text-[11px] text-[#6A5F69] mt-1 leading-snug">{tr.subtitle}</p>
                      </button>
                    ))}
                  </div>

                  {/* Themes Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeTrack.themes.map((th, idx) => {
                      const active = selectedThemes.includes(th.id);
                      const isTrailingOdd =
                        activeTrack.themes.length > 2 &&
                        activeTrack.themes.length % 2 === 1 &&
                        idx === activeTrack.themes.length - 1;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => toggleTheme(th.id)}
                          className={`text-left rounded-xl border p-4 transition-colors ${
                            isTrailingOdd ? 'sm:col-span-2' : ''
                          } ${
                            active
                              ? 'bg-white border-[#7C223D] shadow-xs'
                              : 'bg-[#FAF8F5] border-[#E6DFD5] opacity-75 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-[#1E1821]">{th.label}</span>
                            {th.adultOnly && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#7C223D]">
                                <Flame className="w-3 h-3" aria-hidden="true" />
                                18+
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#6A5F69] mt-1 leading-snug">{th.subtitle}</p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active seasonal packs + custom cards summary */}
                  {(seasonalPacks.some((p) => p.enabled) || onOpenStudioTab) && (
                    <div className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#6A5F69]">
                        <span className="font-medium text-[#1E1821]">Inclus dans votre partie :</span>
                        {seasonalPacks
                          .filter((p) => p.enabled)
                          .map((p) => (
                            <span key={p.id} className="text-[#2E5A46] font-medium">
                              {p.title} ({p.cards.length})
                            </span>
                          ))}
                        {customCardsCount > 0 && (
                          <span className="text-[#7C223D] font-medium">
                            {customCardsCount} carte{customCardsCount > 1 ? 's' : ''} perso
                          </span>
                        )}
                      </div>
                      {onOpenStudioTab && publicConfig.customCardsEnabled !== false && (
                        <button
                          type="button"
                          onClick={() => onOpenStudioTab('custom_cards')}
                          className="inline-flex items-center gap-1 font-medium text-[#7C223D] hover:underline shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ajouter une carte</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Couple Grammar Personalization */}
                <div className="pt-2 border-t border-[#E6DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#6A5F69]">Accord des textes</span>
                  <div className="flex flex-wrap gap-1.5">
                    {COUPLE_PROFILES.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          onChangePersonalPrefs({ ...personalPrefs, profile: p.id as CoupleProfile })
                        }
                        className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-medium border ${
                          personalPrefs.profile === p.id
                            ? 'bg-[#2E5A46] text-white border-[#2E5A46]'
                            : 'bg-[#FAF8F5] text-[#6A5F69] border-[#E6DFD5]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 min-h-[52px] rounded-xl bg-[#7C223D] text-white text-sm sm:text-base font-medium hover:bg-[#641B31] transition-colors disabled:opacity-50"
                >
                  <span>
                    {busy
                      ? 'Création du salon…'
                      : `Créer l’invitation (${targetPlayers} joueurs · ${previewDeckCount} cartes)`}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <p className="text-center text-xs text-[#6A5F69] flex items-center justify-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Un code unique et un bouton WhatsApp direct vous attendent dans le salon d’attente.</span>
                </p>
              </form>
            ) : (
              <form onSubmit={handleJoinSubmit} className="space-y-5 max-w-xl mx-auto">
                <div>
                  <label htmlFor="join-code" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                    Code du salon reçu (6 caractères)
                  </label>
                  <input
                    id="join-code"
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                    placeholder="EX. AB12CD"
                    className="w-full min-h-[56px] px-4 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] font-mono text-2xl text-center tracking-[0.25em] uppercase text-[#1E1821] focus:bg-white focus:border-[#2E5A46] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="join-name" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                    Votre prénom ou pseudo
                  </label>
                  <input
                    id="join-name"
                    type="text"
                    maxLength={40}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder={placeholders.p2}
                    className="w-full min-h-[48px] px-4 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-[#1E1821] focus:bg-white focus:border-[#2E5A46] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="join-wa" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                    Votre n° WhatsApp (optionnel)
                  </label>
                  <input
                    id="join-wa"
                    type="tel"
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    placeholder="Ex. +33 6 12 34 56 78"
                    className="w-full min-h-[44px] px-4 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#2E5A46] focus:outline-none"
                  />
                </div>
                <div className="rounded-2xl bg-[#FAF8F5] border border-[#E6DFD5] p-4">
                  <AvatarPicker
                    name={guestName || placeholders.p2}
                    value={avatarDataUrl}
                    onChange={setAvatarDataUrl}
                    size="sm"
                    compact
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 min-h-[52px] rounded-xl bg-[#2E5A46] text-white text-sm sm:text-base font-medium hover:bg-[#234737] transition-colors disabled:opacity-50"
                >
                  <span>{busy ? 'Connexion…' : 'Rejoindre le salon en temps réel'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Secondary Pillars */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={onOpenCalendar}
          className="text-left bg-white border border-[#E6DFD5] rounded-2xl p-6 hover:border-[#7C223D]/40 transition-colors space-y-2"
        >
          <Calendar className="w-5 h-5 text-[#7C223D]" aria-hidden="true" />
          <div className="font-serif text-2xl font-medium text-[#1E1821]">Agenda & Rituels</div>
          <p className="text-xs text-[#6A5F69] leading-relaxed">
            Planifiez vos rendez-vous à deux avec rappels et export calendrier.
          </p>
        </button>
        <button
          type="button"
          onClick={onOpenRewards}
          className="text-left bg-white border border-[#E6DFD5] rounded-2xl p-6 hover:border-[#B88A44] transition-colors space-y-2"
        >
          <Award className="w-5 h-5 text-[#B88A44]" aria-hidden="true" />
          <div className="font-serif text-2xl font-medium text-[#1E1821]">Points de Fidélité</div>
          <p className="text-xs text-[#6A5F69] leading-relaxed">
            Gagnez des points à chaque carte révélée. Passer une question retire 5 pts.
          </p>
        </button>
        <button
          type="button"
          onClick={onOpenMap}
          className="text-left bg-white border border-[#E6DFD5] rounded-2xl p-6 hover:border-[#2E5A46] transition-colors space-y-2"
        >
          <MapPin className="w-5 h-5 text-[#2E5A46]" aria-hidden="true" />
          <div className="font-serif text-2xl font-medium text-[#1E1821]">Carte en direct</div>
          <p className="text-xs text-[#6A5F69] leading-relaxed">
            Partage de position dynamique sur carte publique OpenStreetMap, autorisé par l’espace pro.
          </p>
        </button>
      </section>

      {/* Espace complicité (Capsule du jour, Souvenirs scellés, Réparation rapide) */}
      {(onOpenStudioTab || onOpenRepairMode) && (
        <section className="space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#7C223D]">Rituels rapides entre deux parties</p>
            <h2 className="font-serif text-3xl font-medium text-[#1E1821]">Espace complicité</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {onOpenStudioTab && publicConfig.capsuleEnabled !== false && (
              <button
                type="button"
                onClick={() => onOpenStudioTab('capsule')}
                className="text-left bg-white border border-[#E6DFD5] rounded-2xl p-6 hover:border-[#B88A44] transition-colors space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <Sun className="w-5 h-5 text-[#8E6524]" aria-hidden="true" />
                  <span className="text-[11px] font-medium text-[#8E6524]">
                    {capsuleAnsweredToday ? 'Complétée' : '60 sec'}
                  </span>
                </div>
                <div className="font-serif text-2xl font-medium text-[#1E1821]">Capsule du jour</div>
                <p className="text-xs text-[#6A5F69] leading-relaxed line-clamp-2">
                  {dailyCapsule?.prompt || 'Une question flash chaque jour pour garder le lien.'}
                </p>
              </button>
            )}
            {onOpenStudioTab && (
              <button
                type="button"
                onClick={() => onOpenStudioTab('memories')}
                className="text-left bg-white border border-[#E6DFD5] rounded-2xl p-6 hover:border-[#7C223D]/40 transition-colors space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <Bookmark className="w-5 h-5 text-[#7C223D]" aria-hidden="true" />
                  <span className="text-[11px] font-medium text-[#6A5F69] lining-nums tabular-nums">
                    {memoriesCount} épinglé{memoriesCount > 1 ? 's' : ''}
                  </span>
                </div>
                <div className="font-serif text-2xl font-medium text-[#1E1821]">Souvenirs scellés</div>
                <p className="text-xs text-[#6A5F69] leading-relaxed">
                  Votre journal intime avec flashbacks à 30 et 90 jours pour relire ce qui vous a rapprochés.
                </p>
              </button>
            )}
            {onOpenRepairMode && publicConfig.repairEnabled !== false && (
              <button
                type="button"
                onClick={onOpenRepairMode}
                className="text-left bg-[#ECF3EF] border border-[#B8D2C3] rounded-2xl p-6 hover:border-[#2E5A46] transition-colors space-y-2"
              >
                <HeartHandshake className="w-5 h-5 text-[#2E5A46]" aria-hidden="true" />
                <div className="font-serif text-2xl font-medium text-[#1E1821]">Réparation rapide</div>
                <p className="text-xs text-[#2E5A46] leading-relaxed">
                  3 étapes guidées pour apaiser une tension en douceur et trouver un petit geste concret.
                </p>
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
