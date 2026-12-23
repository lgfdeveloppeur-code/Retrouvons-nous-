import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  Copy,
  HelpCircle,
  KeyRound,
  Lock,
  LogIn,
  MapPin,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { type SeasonalPack } from '../game/studio';
import { DEFAULT_FESTIVE_END_DATE, DEFAULT_FESTIVE_MESSAGE, isFestiveActive } from '../lib/festive';
import {
  fetchAdminRegistry,
  saveAdminRegistryNote,
  saveRuntimeConfig,
  type AdminRegistryEntry,
  type AdminRegistrySnapshot,
} from '../lib/presenceService';
import {
  loadCardHealthStats,
  loadSeasonalPacks,
  resetCardHealthStats,
  saveSeasonalPacks,
  type CardHealthEntry,
} from '../lib/studioService';
import {
  fetchAdminEmailQuota,
  formatEmailReasonFr,
  notifyAdminCodeChanged,
  notifyAdminLockoutAlert,
  requestAdminCodeChangeOtp,
  toggleAdminEmails,
  verifyAdminCodeChangeOtp,
  type EmailQuotaSummary,
} from '../lib/emailClientService';
import {
  ADMIN_EMAIL,
  adminListAllRooms,
  adminListAllWhatsAppRequests,
  adminUpdateRoomStatus,
  adminUpdateWhatsAppStatus,
  appendAdminAuditLog,
  checkAdminSecretExists,
  loadAdminAuditLog,
  loadAdminLockState,
  recordAdminFailedAttempt,
  resetAdminLockState,
  savePublicConfig,
  setAdminPasscode,
  verifyStoredAdminPasscode,
  type AdminAuditEntry,
  type AdminLockState,
  type PublicAppConfig,
  type WhatsAppRequest,
  type WhatsAppStatus,
} from '../lib/featuresService';
import { probeFirestoreConnection } from '../lib/firebase';
import { fetchAdminRelayOverview } from '../lib/guestRoomsService';
import {
  fetchAuthorizedLocations,
  setLocationAuthorization,
  type LivePlayerLocation,
} from '../lib/locationService';
import {
  adminDeletePlayerSpace,
  adminLoadAllPlayerSpaces,
  adminLoadAllResetRequests,
  adminResetPlayerCode,
  adminUpdateResetRequestStatus,
  createPlayerSpace,
  type CodeResetRequest,
  type PlayerSpaceRecord,
} from '../lib/playerService';
import { deleteCloudRoom, type CloudRoom } from '../lib/roomsService';
import { MapView } from './MapView';

interface AdminViewProps {
  userEmail: string | null;
  isSignedIn: boolean;
  authBusy: boolean;
  publicConfig: PublicAppConfig;
  onSignIn: () => void;
  onPublicConfigUpdated: (cfg: PublicAppConfig) => void;
  onSeasonalPacksUpdated?: (packs: SeasonalPack[]) => void;
  onBackHome: () => void;
}

type AdminTab = 'rooms' | 'registry' | 'map' | 'players' | 'whatsapp' | 'studio' | 'config' | 'diag';

export const AdminView: React.FC<AdminViewProps> = ({
  userEmail,
  isSignedIn,
  authBusy,
  publicConfig,
  onSignIn,
  onPublicConfigUpdated,
  onSeasonalPacksUpdated,
  onBackHome,
}) => {
  const isAdminAccount =
    isSignedIn && userEmail?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const [gateLoading, setGateLoading] = useState(false);
  const [hasSecret, setHasSecret] = useState<boolean | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  // Setup / Login code inputs
  const [codeInput, setCodeInput] = useState('');
  const [codeConfirm, setCodeConfirm] = useState('');
  const [gateError, setGateError] = useState<string | null>(null);

  // Console state
  const [tab, setTab] = useState<AdminTab>('rooms');
  const [rooms, setRooms] = useState<CloudRoom[]>([]);
  const [roomSearch, setRoomSearch] = useState('');
  const [waRequests, setWaRequests] = useState<WhatsAppRequest[]>([]);
  const [waNotes, setWaNotes] = useState<Record<string, string>>({});
  const [players, setPlayers] = useState<PlayerSpaceRecord[]>([]);
  const [resetRequests, setResetRequests] = useState<CodeResetRequest[]>([]);
  const [resetNotes, setResetNotes] = useState<Record<string, string>>({});
  const [customResetCodes, setCustomResetCodes] = useState<Record<string, string>>({});
  const [revealedNewCode, setRevealedNewCode] = useState<{ pseudo: string; code: string } | null>(null);
  const [newPlayerPseudo, setNewPlayerPseudo] = useState('');
  const [newPlayerContact, setNewPlayerContact] = useState('');
  const [dataBusy, setDataBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Config draft
  const [cfgDraft, setCfgDraft] = useState<PublicAppConfig>(publicConfig);
  const [newCode, setNewCode] = useState('');
  const [newCodeConfirm, setNewCodeConfirm] = useState('');
  const [diagResult, setDiagResult] = useState<string | null>(null);

  // Hardened lock, audit log & live map state
  const [lockState, setLockState] = useState<AdminLockState>(() => loadAdminLockState());
  const [auditLog, setAuditLog] = useState<AdminAuditEntry[]>(() => loadAdminAuditLog());
  const [liveLocations, setLiveLocations] = useState<LivePlayerLocation[]>([]);
  const [authorizedRooms, setAuthorizedRooms] = useState<string[]>([]);
  const [lastActivityMs, setLastActivityMs] = useState<number>(Date.now());
  const [emailQuota, setEmailQuota] = useState<EmailQuotaSummary | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [otpSent, setOtpSent] = useState(false);

  // Studio Analytics & Editable Seasonal Packs
  const [cardHealth, setCardHealth] = useState<Record<string, CardHealthEntry>>(() => loadCardHealthStats());
  const [seasonalPacks, setSeasonalPacks] = useState<SeasonalPack[]>(() => loadSeasonalPacks());
  const [packCardDrafts, setPackCardDrafts] = useState<Record<string, { prompt: string; hint: string }>>({});

  // Live Visitors & Registered Players Registry (with editable Pro notes)
  const [registry, setRegistry] = useState<AdminRegistrySnapshot | null>(null);
  const [registrySearch, setRegistrySearch] = useState('');
  const [registryFilter, setRegistryFilter] = useState<'all' | 'online' | 'registered' | 'visitor'>('all');
  const [registryNotes, setRegistryNotes] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  const refreshStudioData = () => {
    setCardHealth(loadCardHealthStats());
    setSeasonalPacks(loadSeasonalPacks());
  };

  const handleTogglePack = (packId: string) => {
    const next = seasonalPacks.map((p) => (p.id === packId ? { ...p, enabled: !p.enabled } : p));
    setSeasonalPacks(next);
    saveSeasonalPacks(next);
    onSeasonalPacksUpdated?.(next);
    showNotice('Bibliothèque de paquets mise à jour.');
  };

  const handleAddPackCard = (packId: string) => {
    const draft = packCardDrafts[packId];
    const prompt = draft?.prompt?.trim() || '';
    if (prompt.length < 8) {
      showNotice('Écrivez une question d’au moins 8 caractères.');
      return;
    }
    const next = seasonalPacks.map((p) =>
      p.id === packId
        ? {
            ...p,
            cards: [
              ...p.cards,
              {
                id: `${packId}_${Date.now().toString(36)}`,
                prompt: prompt.slice(0, 240),
                hint: (draft?.hint || '').trim().slice(0, 140),
              },
            ],
          }
        : p,
    );
    setSeasonalPacks(next);
    saveSeasonalPacks(next);
    onSeasonalPacksUpdated?.(next);
    setPackCardDrafts((prev) => ({ ...prev, [packId]: { prompt: '', hint: '' } }));
    showNotice('Carte ajoutée au paquet saisonnier.');
  };

  const handleDeletePackCard = (packId: string, cardId: string) => {
    const next = seasonalPacks.map((p) =>
      p.id === packId ? { ...p, cards: p.cards.filter((c) => c.id !== cardId) } : p,
    );
    setSeasonalPacks(next);
    saveSeasonalPacks(next);
    onSeasonalPacksUpdated?.(next);
    showNotice('Carte retirée du paquet.');
  };

  const handleExportHealthJson = () => {
    const blob = new Blob([JSON.stringify(cardHealth, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sante-parcours-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    setCfgDraft(publicConfig);
  }, [publicConfig]);

  useEffect(() => {
    if (!isAdminAccount) {
      setHasSecret(null);
      setUnlocked(false);
      return;
    }
    setGateLoading(true);
    setGateError(null);
    void checkAdminSecretExists()
      .then((exists) => setHasSecret(exists))
      .catch(() =>
        setGateError('Impossible de vérifier la configuration de sécurité administrateur.'),
      )
      .finally(() => setGateLoading(false));
  }, [isAdminAccount]);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadAdminData = async () => {
    setDataBusy(true);
    try {
      const [roomList, relayOverview, waList, playerList, resetList, locRes, quotaSnap, registrySnap] =
        await Promise.all([
          adminListAllRooms().catch(() => [] as CloudRoom[]),
          fetchAdminRelayOverview(),
          adminListAllWhatsAppRequests().catch(() => [] as WhatsAppRequest[]),
          adminLoadAllPlayerSpaces().catch(() => [] as PlayerSpaceRecord[]),
          adminLoadAllResetRequests().catch(() => [] as CodeResetRequest[]),
          fetchAuthorizedLocations({ viewerId: 'admin', scope: 'admin' }),
          fetchAdminEmailQuota(),
          fetchAdminRegistry(),
        ]);
      const merged = new Map<string, CloudRoom>();
      for (const r of relayOverview.rooms) merged.set(r.code, r);
      for (const r of roomList) merged.set(r.code, r);
      setRooms(Array.from(merged.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs));
      setWaRequests(waList);
      setPlayers(playerList);
      setResetRequests(resetList);
      setLiveLocations(locRes.players);
      setAuthorizedRooms(locRes.authorizedRoomCodes);
      setEmailQuota(quotaSnap);
      if (registrySnap) setRegistry(registrySnap);
    } catch {
      showNotice('Erreur lors du chargement des données de suivi.');
    } finally {
      setDataBusy(false);
    }
  };

  useEffect(() => {
    if (!unlocked) return;
    void loadAdminData();
    const pollMap = window.setInterval(() => {
      void fetchAuthorizedLocations({ viewerId: 'admin', scope: 'admin' }).then((res) => {
        setLiveLocations(res.players);
        setAuthorizedRooms(res.authorizedRoomCodes);
      });
      void fetchAdminRegistry().then((snap) => {
        if (snap) setRegistry(snap);
      });
    }, 6000);
    return () => window.clearInterval(pollMap);
  }, [unlocked]);

  // 15-minute inactivity auto-lock for Pro/Admin console
  useEffect(() => {
    if (!unlocked) return;
    const touch = () => setLastActivityMs(Date.now());
    window.addEventListener('pointerdown', touch);
    window.addEventListener('keydown', touch);
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivityMs > 15 * 60 * 1000) {
        setUnlocked(false);
        setAuditLog(appendAdminAuditLog(userEmail || 'admin', 'Verrouillage automatique après 15 min d’inactivité'));
      }
    }, 15000);
    return () => {
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
      window.clearInterval(timer);
    };
  }, [unlocked, lastActivityMs, userEmail]);

  const handleFirstSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    if (codeInput.trim().length < 6) {
      setGateError('Le code unique doit contenir au moins 6 caractères.');
      return;
    }
    if (codeInput.trim() !== codeConfirm.trim()) {
      setGateError('Les deux saisies du code unique ne correspondent pas.');
      return;
    }
    setGateLoading(true);
    try {
      await setAdminPasscode(codeInput.trim());
      setHasSecret(true);
      setUnlocked(true);
      setCodeInput('');
      setCodeConfirm('');
      showNotice('Code unique administrateur créé et enregistré.');
    } catch (err) {
      setGateError(err instanceof Error ? err.message : 'Erreur lors de la création du code.');
    } finally {
      setGateLoading(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    const curLock = loadAdminLockState();
    setLockState(curLock);
    if (curLock.lockedUntilMs > Date.now()) {
      const mins = Math.ceil((curLock.lockedUntilMs - Date.now()) / 60000);
      setGateError(`Accès temporairement verrouillé après plusieurs échecs. Réessayez dans ${mins} min.`);
      return;
    }
    if (!codeInput.trim()) {
      setGateError('Saisissez votre code unique administrateur.');
      return;
    }
    setGateLoading(true);
    try {
      const ok = await verifyStoredAdminPasscode(codeInput.trim());
      if (!ok) {
        const nextLock = recordAdminFailedAttempt();
        setLockState(nextLock);
        setAuditLog(appendAdminAuditLog(userEmail || 'inconnu', `Tentative de code Admin échouée (${nextLock.failedAttempts}/5)`));
        const remaining = Math.max(0, 5 - nextLock.failedAttempts);
        if (nextLock.lockedUntilMs > Date.now()) {
          void notifyAdminLockoutAlert(nextLock.failedAttempts);
        }
        setGateError(
          nextLock.lockedUntilMs > Date.now()
            ? 'Trop de tentatives. Console Pro verrouillée temporairement par sécurité.'
            : `Code unique incorrect. ${remaining} tentative(s) restante(s) avant verrouillage.`,
        );
        return;
      }
      resetAdminLockState();
      setLockState({ failedAttempts: 0, lockedUntilMs: 0 });
      setLastActivityMs(Date.now());
      setAuditLog(appendAdminAuditLog(userEmail || 'admin', 'Console Pro déverrouillée'));
      setUnlocked(true);
      setCodeInput('');
    } catch {
      setGateError('Vérification impossible pour le moment.');
    } finally {
      setGateLoading(false);
    }
  };

  const handleRequestAdminOtp = async () => {
    setOtpBusy(true);
    setOtpNotice(null);
    try {
      const res = await requestAdminCodeChangeOtp();
      if (res.quota) setEmailQuota(res.quota);
      if (res.sent) {
        setOtpSent(true);
        setOtpNotice('Code unique à 6 chiffres envoyé sur votre boîte Gmail (valable 10 min).');
      } else {
        setOtpNotice(formatEmailReasonFr(res.reason || res.error));
      }
    } catch {
      setOtpNotice('Impossible d’envoyer le code de vérification.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleChangeAdminCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpNotice(null);
    if (newCode.trim().length < 6) {
      showNotice('Le nouveau code doit contenir au moins 6 caractères.');
      return;
    }
    if (newCode.trim() !== newCodeConfirm.trim()) {
      showNotice('Les deux nouveaux codes ne correspondent pas.');
      return;
    }
    try {
      let approvalToken: string | undefined;
      if (emailQuota?.active) {
        if (otpInput.replace(/\D/g, '').length !== 6) {
          setOtpNotice('Saisissez le code unique à 6 chiffres reçu par e-mail avant de valider.');
          return;
        }
        const verified = await verifyAdminCodeChangeOtp(otpInput);
        if (!verified.ok || !verified.approvalToken) {
          setOtpNotice(verified.error || 'Code de vérification invalide.');
          return;
        }
        approvalToken = verified.approvalToken;
        const alertRes = await notifyAdminCodeChanged(approvalToken);
        if (!alertRes.ok) {
          setOtpNotice(alertRes.error || 'Validation e-mail requise.');
          return;
        }
      }
      await setAdminPasscode(newCode.trim());
      setNewCode('');
      setNewCodeConfirm('');
      setOtpInput('');
      setOtpSent(false);
      setAuditLog(appendAdminAuditLog(userEmail || 'admin', 'Code unique Espace Pro modifié'));
      void fetchAdminEmailQuota().then((q) => q && setEmailQuota(q));
      showNotice(
        emailQuota?.active
          ? 'Code unique modifié et alerte de confirmation envoyée par e-mail.'
          : 'Code unique modifié avec succès pour toutes les prochaines connexions.',
      );
    } catch {
      showNotice('Impossible de modifier le code unique.');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    let runtimeOk = false;
    let firestoreOk = false;
    try {
      runtimeOk = await saveRuntimeConfig(cfgDraft);
    } catch {
      runtimeOk = false;
    }
    try {
      await savePublicConfig(cfgDraft);
      firestoreOk = true;
    } catch {
      firestoreOk = false;
    }
    onPublicConfigUpdated(cfgDraft);
    setAuditLog(appendAdminAuditLog(userEmail || 'admin', 'Mise à jour de la configuration Pro'));
    if (runtimeOk || firestoreOk) {
      showNotice('Configuration enregistrée et appliquée à la plateforme.');
    } else {
      showNotice('Configuration mise en cache localement (vérifiez la connexion serveur).');
    }
  };

  const handleSaveRegistryNote = async (entry: AdminRegistryEntry) => {
    const note = registryNotes[entry.id] ?? entry.adminNote;
    setSavingNoteId(entry.id);
    try {
      const ok = await saveAdminRegistryNote(entry.id, note);
      if (ok) {
        setRegistry((prev) =>
          prev
            ? {
                ...prev,
                entries: prev.entries.map((item) =>
                  item.id === entry.id ? { ...item, adminNote: note } : item,
                ),
              }
            : prev,
        );
        showNotice(`Note enregistrée pour ${entry.pseudo || entry.maskedRef}.`);
      } else {
        showNotice('Impossible d’enregistrer la note (session Pro requise).');
      }
    } finally {
      setSavingNoteId(null);
    }
  };

  const handleRoomStatus = async (
    roomCode: string,
    status: 'waiting' | 'playing' | 'paused' | 'finished',
  ) => {
    try {
      await adminUpdateRoomStatus(roomCode, status);
      setRooms((prev) => prev.map((r) => (r.code === roomCode ? { ...r, status } : r)));
      showNotice(`Salon ${roomCode} passé en mode « ${status} ».`);
    } catch {
      showNotice('Impossible de modifier l’état de ce salon.');
    }
  };

  const handleDeleteRoom = async (roomCode: string) => {
    try {
      await deleteCloudRoom(roomCode);
      setRooms((prev) => prev.filter((r) => r.code !== roomCode));
      showNotice(`Salon ${roomCode} supprimé.`);
    } catch {
      showNotice('Erreur lors de la suppression du salon.');
    }
  };

  const handleWaAction = async (req: WhatsAppRequest, status: WhatsAppStatus) => {
    const note = waNotes[req.id] ?? req.adminNote;
    try {
      await adminUpdateWhatsAppStatus({
        roomCode: req.roomCode,
        reqId: req.id,
        status,
        adminNote: note,
      });
      setWaRequests((prev) =>
        prev.map((item) => (item.id === req.id ? { ...item, status, adminNote: note } : item)),
      );
      showNotice(`Demande WhatsApp (${req.roomCode}) mise à jour : ${status}.`);
    } catch {
      showNotice('Impossible de mettre à jour cette autorisation.');
    }
  };

  const handleResetPlayerCode = async (player: PlayerSpaceRecord, requestId?: string) => {
    try {
      const code = await adminResetPlayerCode({
        playerId: player.id,
        customCode: customResetCodes[player.id] || undefined,
        requestId,
        adminNote: resetNotes[requestId || ''] || 'Nouveau code attribué par l’assistance.',
      });
      setRevealedNewCode({ pseudo: player.pseudo, code });
      setCustomResetCodes((p) => ({ ...p, [player.id]: '' }));
      await loadAdminData();
      showNotice(`Nouveau code unique généré pour ${player.pseudo}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Erreur lors de la réinitialisation.');
    }
  };

  const handleCreatePlayerByAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { record, plainCode } = await createPlayerSpace({
        pseudo: newPlayerPseudo,
        contactHint: newPlayerContact,
      });
      setRevealedNewCode({ pseudo: record.pseudo, code: plainCode });
      setNewPlayerPseudo('');
      setNewPlayerContact('');
      await loadAdminData();
      showNotice(`Espace joueur créé pour ${record.pseudo}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Création impossible.');
    }
  };

  const handleRejectReset = async (req: CodeResetRequest) => {
    try {
      await adminUpdateResetRequestStatus({
        reqId: req.id,
        status: 'rejected',
        adminNote: resetNotes[req.id] || 'Demande refusée.',
      });
      await loadAdminData();
      showNotice('Demande marquée comme refusée.');
    } catch {
      showNotice('Impossible de mettre à jour la demande.');
    }
  };

  const handleDeletePlayer = async (playerId: string) => {
    try {
      await adminDeletePlayerSpace(playerId);
      setPlayers((prev) => prev.filter((p) => p.id !== playerId));
      showNotice('Espace joueur supprimé.');
    } catch {
      showNotice('Suppression impossible.');
    }
  };

  const handleRunDiagnostics = async () => {
    const swActive =
      typeof navigator !== 'undefined' && 'serviceWorker' in navigator
        ? Boolean(navigator.serviceWorker.controller)
        : false;
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const firestoreOk = await probeFirestoreConnection();
    setDiagResult(
      `Réseau : ${online ? 'En ligne' : 'Hors ligne'} · Service Worker hors-ligne : ${
        swActive ? 'Actif' : 'Actif en build production'
      } · Base cloud : ${firestoreOk ? 'Opérationnelle' : 'Indisponible'}`,
    );
  };

  const handleExportSnapshot = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      roomsCount: rooms.length,
      whatsappRequestsCount: waRequests.length,
      config: cfgDraft,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `retrouvons-nous-diagnostic.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // Gate 1: Sign-in with Admin Google Account
  if (!isAdminAccount) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-8 space-y-6 text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-[#F5ECEF] flex items-center justify-center text-[#7C223D]">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-serif text-3xl font-medium text-[#1E1821]">
              Espace Pro / Admin
            </h1>
            <p className="text-sm text-[#6A5F69] leading-relaxed">
              Cet espace est strictement réservé à l’administrateur autorisé pour le suivi des salons, la maintenance et les autorisations WhatsApp.
            </p>
          </div>
          {!isSignedIn ? (
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignIn}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-[#1E1821] text-white text-sm font-medium hover:bg-[#332B37]"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{authBusy ? 'Connexion…' : 'Se connecter avec Google'}</span>
            </button>
          ) : (
            <div className="rounded-xl bg-[#FDF2F2] border border-[#EBCBCB] p-4 text-xs text-[#8E1C2E]">
              Le compte connecté ({userEmail}) ne dispose pas des droits d’administration.
            </div>
          )}
          <button
            type="button"
            onClick={onBackHome}
            className="text-sm font-medium text-[#6A5F69] hover:text-[#1E1821] underline underline-offset-4"
          >
            Retour à l’accueil
          </button>
        </div>
      </div>
    );
  }

  // Gate 2: Unique modifiable admin passcode (salted SHA-256)
  if (!unlocked) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto w-12 h-12 rounded-full bg-[#F7F1E3] flex items-center justify-center text-[#B88A44]">
              <KeyRound className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="font-serif text-3xl font-medium text-[#1E1821]">
              {hasSecret === false
                ? 'Créer votre code unique Pro'
                : 'Authentification par code unique'}
            </h1>
            <p className="text-sm text-[#6A5F69] leading-relaxed">
              {hasSecret === false
                ? 'Définissez le code unique qui protégera toutes vos connexions à l’espace Pro / Admin. Il est haché (SHA-256 salé) et modifiable à tout moment.'
                : 'Saisissez votre code unique administrateur pour déverrouiller la manette de configuration.'}
            </p>
          </div>

          {gateError && (
            <div role="alert" className="rounded-xl bg-[#FDF2F2] border border-[#EBCBCB] px-4 py-3 text-xs text-[#8E1C2E]">
              {gateError}
            </div>
          )}

          {gateLoading || hasSecret === null ? (
            <p className="text-center text-sm text-[#6A5F69] py-4">Vérification sécurisée…</p>
          ) : hasSecret === false ? (
            <form onSubmit={handleFirstSetup} className="space-y-4">
              <div>
                <label htmlFor="admin-code-new" className="block text-xs font-medium text-[#1E1821] mb-1.5">
                  Nouveau code unique (min. 6 caractères)
                </label>
                <input
                  id="admin-code-new"
                  type="password"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="admin-code-confirm" className="block text-xs font-medium text-[#1E1821] mb-1.5">
                  Confirmer le code unique
                </label>
                <input
                  id="admin-code-confirm"
                  type="password"
                  value={codeConfirm}
                  onChange={(e) => setCodeConfirm(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full px-5 py-3 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31]"
              >
                Activer mon code unique
              </button>
            </form>
          ) : (
            <form onSubmit={handleUnlock} className="space-y-4">
              <div>
                <label htmlFor="admin-code-login" className="block text-xs font-medium text-[#1E1821] mb-1.5">
                  Code unique administrateur
                </label>
                <input
                  id="admin-code-login"
                  type="password"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full px-5 py-3 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31]"
              >
                Déverrouiller la console
              </button>
            </form>
          )}

          <div className="text-center">
            <button
              type="button"
              onClick={onBackHome}
              className="text-xs text-[#6A5F69] hover:text-[#1E1821] underline underline-offset-4"
            >
              Retour à l’accueil
            </button>
          </div>
        </div>
      </div>
    );
  }

  const filteredRooms = rooms.filter((r) => {
    const q = roomSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.code.toLowerCase().includes(q) ||
      r.hostName.toLowerCase().includes(q) ||
      (r.guestName || '').toLowerCase().includes(q)
    );
  });

  const pendingWaCount = waRequests.filter((r) => r.status === 'pending').length;
  const pendingResetCount = resetRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 pb-24 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2E5A46] mb-1">
            Session Pro sécurisée · {userEmail}
          </p>
          <h1 className="font-serif text-4xl font-medium text-[#1E1821]">
            Manette de configuration
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadAdminData()}
            disabled={dataBusy}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-xl border border-[#E6DFD5] bg-white text-xs sm:text-sm font-medium text-[#1E1821]"
          >
            <RefreshCw className={`w-4 h-4 ${dataBusy ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setUnlocked(false);
              onBackHome();
            }}
            className="px-4 py-2.5 min-h-[40px] rounded-xl bg-[#1E1821] text-white text-xs sm:text-sm font-medium"
          >
            Verrouiller
          </button>
        </div>
      </div>

      {toast && (
        <div role="status" className="rounded-xl bg-[#ECF3EF] border border-[#B8D2C3] px-4 py-3 text-sm text-[#2E5A46]">
          {toast}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1.5 border-b border-[#E6DFD5] overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => setTab('rooms')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap ${
            tab === 'rooms' ? 'bg-[#F5ECEF] text-[#7C223D]' : 'text-[#6A5F69] hover:text-[#1E1821]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Salons &amp; Joueurs ({rooms.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('registry')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap ${
            tab === 'registry' ? 'bg-[#ECF3EF] text-[#2E5A46]' : 'text-[#6A5F69] hover:text-[#1E1821]'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Visiteurs &amp; Statuts ({registry?.summary.total ?? 0})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('map')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap ${
            tab === 'map' ? 'bg-[#ECF3EF] text-[#2E5A46]' : 'text-[#6A5F69] hover:text-[#1E1821]'
          }`}
        >
          <MapPin className="w-4 h-4" />
          <span>Carte &amp; Positions ({liveLocations.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('players')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap ${
            tab === 'players' ? 'bg-[#F5ECEF] text-[#7C223D]' : 'text-[#6A5F69] hover:text-[#1E1821]'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Joueurs &amp; Assistance ({pendingResetCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('whatsapp')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap ${
            tab === 'whatsapp' ? 'bg-[#F5ECEF] text-[#7C223D]' : 'text-[#6A5F69] hover:text-[#1E1821]'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>WhatsApp ({pendingWaCount} en attente)</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('studio');
            refreshStudioData();
          }}
          className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap ${
            tab === 'studio' ? 'bg-[#F7F1E3] text-[#8E6524]' : 'text-[#6A5F69] hover:text-[#1E1821]'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Santé &amp; Packs</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('config')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap ${
            tab === 'config' ? 'bg-[#F5ECEF] text-[#7C223D]' : 'text-[#6A5F69] hover:text-[#1E1821]'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Configuration &amp; Sécurité</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('diag')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap ${
            tab === 'diag' ? 'bg-[#F5ECEF] text-[#7C223D]' : 'text-[#6A5F69] hover:text-[#1E1821]'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Diagnostic</span>
        </button>
      </div>

      {/* TAB REGISTRY: ALL VISITORS & REGISTERED PLAYERS WITH STATUS & PRO NOTES */}
      {tab === 'registry' && (
        <section className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white border border-[#E6DFD5] rounded-2xl p-4">
              <div className="font-serif text-2xl font-medium text-[#1E1821] tabular-nums">
                {registry?.summary.total ?? 0}
              </div>
              <div className="text-xs text-[#6A5F69]">Total suivis</div>
            </div>
            <div className="bg-white border border-[#E6DFD5] rounded-2xl p-4">
              <div className="font-serif text-2xl font-medium text-[#2E5A46] tabular-nums">
                {registry?.summary.onlineCount ?? 0}
              </div>
              <div className="text-xs text-[#6A5F69]">Actifs maintenant</div>
            </div>
            <div className="bg-white border border-[#E6DFD5] rounded-2xl p-4">
              <div className="font-serif text-2xl font-medium text-[#7C223D] tabular-nums">
                {registry?.summary.registeredCount ?? 0}
              </div>
              <div className="text-xs text-[#6A5F69]">Inscrits / Joueurs</div>
            </div>
            <div className="bg-white border border-[#E6DFD5] rounded-2xl p-4">
              <div className="font-serif text-2xl font-medium text-[#8E6524] tabular-nums">
                {registry?.summary.inGameCount ?? 0}
              </div>
              <div className="text-xs text-[#6A5F69]">En salon / partie</div>
            </div>
          </div>

          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
                  Registre des visiteurs &amp; joueurs
                </h2>
                <p className="text-xs text-[#6A5F69]">
                  Visibilité réservée à l’espace Pro. Le bandeau public n’affiche que le code crypté (ex. J-8F3A).
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadAdminData()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs font-medium text-[#1E1821] self-start"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${dataBusy ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="search"
                value={registrySearch}
                onChange={(e) => setRegistrySearch(e.target.value)}
                placeholder="Rechercher par pseudo, réf. cryptée, salon ou note…"
                className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm"
              />
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Tous' },
                    { id: 'online', label: 'En ligne' },
                    { id: 'registered', label: 'Inscrits' },
                    { id: 'visitor', label: 'Visiteurs' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setRegistryFilter(f.id)}
                    className={`px-3 py-2 min-h-[42px] rounded-xl text-xs font-medium border ${
                      registryFilter === f.id
                        ? 'bg-[#1E1821] text-white border-[#1E1821]'
                        : 'bg-[#FAF8F5] text-[#6A5F69] border-[#E6DFD5]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {(() => {
                const q = registrySearch.trim().toLowerCase();
                const list = (registry?.entries || []).filter((entry) => {
                  if (registryFilter === 'online' && entry.status === 'hors_ligne') return false;
                  if (registryFilter === 'registered' && entry.type === 'visitor') return false;
                  if (registryFilter === 'visitor' && entry.type !== 'visitor') return false;
                  if (!q) return true;
                  return (
                    entry.maskedRef.toLowerCase().includes(q) ||
                    entry.pseudo.toLowerCase().includes(q) ||
                    entry.email.toLowerCase().includes(q) ||
                    (entry.roomCode || '').toLowerCase().includes(q) ||
                    entry.adminNote.toLowerCase().includes(q)
                  );
                });
                if (list.length === 0) {
                  return (
                    <p className="text-sm text-[#6A5F69] bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl p-5 text-center">
                      Aucun visiteur ou joueur ne correspond à ce filtre pour le moment.
                    </p>
                  );
                }
                return list.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-[#1E1821]">{entry.maskedRef}</span>
                        <span className="font-medium text-[#1E1821]">
                          {entry.pseudo || (entry.type === 'visitor' ? 'Visiteur anonyme' : 'Joueur inscrit')}
                        </span>
                        <span className="text-[11px] text-[#6A5F69]">
                          ({entry.type === 'google' ? 'Google' : entry.type === 'player' ? 'Code unique' : 'Visiteur'})
                        </span>
                        {entry.roomCode && (
                          <span className="font-mono text-[11px] text-[#7C223D]">
                            Salon {entry.roomCode}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="tabular-nums text-[#6A5F69]">{entry.points} pts</span>
                        <span
                          className={`px-2 py-0.5 rounded-md font-medium ${
                            entry.status === 'en_partie'
                              ? 'bg-[#F5ECEF] text-[#7C223D]'
                              : entry.status === 'en_salon'
                                ? 'bg-[#F7F1E3] text-[#8E6524]'
                                : entry.status === 'hors_ligne'
                                  ? 'bg-[#ECE6DD] text-[#6A5F69]'
                                  : 'bg-[#ECF3EF] text-[#2E5A46]'
                          }`}
                        >
                          {entry.statusLabel}
                        </span>
                        <span className="text-[11px] text-[#6A5F69] tabular-nums">
                          {new Date(entry.lastSeenMs).toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                    {entry.email && (
                      <div className="text-[11px] text-[#6A5F69]">E-mail : {entry.email}</div>
                    )}
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        maxLength={260}
                        value={registryNotes[entry.id] ?? entry.adminNote}
                        onChange={(e) =>
                          setRegistryNotes((prev) => ({ ...prev, [entry.id]: e.target.value }))
                        }
                        placeholder="Ajouter une note privée Pro (suivi, autorisation, remarque)…"
                        className="flex-1 min-h-[38px] px-3 rounded-lg border border-[#E6DFD5] bg-white text-xs text-[#1E1821]"
                      />
                      <button
                        type="button"
                        disabled={savingNoteId === entry.id}
                        onClick={() => void handleSaveRegistryNote(entry)}
                        className="px-3.5 py-2 min-h-[38px] rounded-lg bg-[#2E5A46] text-white text-xs font-medium disabled:opacity-50 shrink-0"
                      >
                        {savingNoteId === entry.id ? 'Enregistrement…' : 'Noter'}
                      </button>
                    </div>
                  </div>
                ));
              })()}
            </div>
          </div>
        </section>
      )}

      {/* TAB MAP: LIVE PLAYER POSITIONS & AUTHORIZATIONS */}
      {tab === 'map' && (
        <section className="space-y-5">
          <MapView
            players={liveLocations}
            viewerId="admin"
            isAdminMode
            geoStatus="watching"
            authorizedRoomCodes={authorizedRooms}
            onRequestLocation={() => void loadAdminData()}
            onToggleAuthorizePlayer={async (playerId, enabled) => {
              await setLocationAuthorization({ targetType: 'player', targetId: playerId, enabled });
              setAuditLog(appendAdminAuditLog(userEmail || 'admin', `${enabled ? 'Autorisation' : 'Révocation'} carte pour ${playerId}`));
              await loadAdminData();
              showNotice(enabled ? 'Visibilité carte autorisée pour ce joueur.' : 'Visibilité carte révoquée.');
            }}
            onToggleAuthorizeRoom={async (code, enabled) => {
              await setLocationAuthorization({ targetType: 'room', targetId: code, enabled });
              setAuditLog(appendAdminAuditLog(userEmail || 'admin', `${enabled ? 'Autorisation' : 'Révocation'} carte pour le salon ${code}`));
              await loadAdminData();
              showNotice(enabled ? `Partage carte activé pour le salon ${code}.` : `Partage carte coupé pour ${code}.`);
            }}
          />
          {rooms.length > 0 && (
            <div className="rounded-2xl bg-white border border-[#E6DFD5] p-5 space-y-3">
              <h3 className="font-serif text-xl font-medium text-[#1E1821]">
                Autoriser la carte par salon
              </h3>
              <div className="flex flex-wrap gap-2">
                {rooms.map((r) => {
                  const isAuth = authorizedRooms.includes(r.code);
                  return (
                    <button
                      key={r.code}
                      type="button"
                      onClick={async () => {
                        await setLocationAuthorization({ targetType: 'room', targetId: r.code, enabled: !isAuth });
                        setAuditLog(appendAdminAuditLog(userEmail || 'admin', `${!isAuth ? 'Autorisé' : 'Révoqué'} carte salon ${r.code}`));
                        await loadAdminData();
                      }}
                      className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-medium border ${
                        isAuth
                          ? 'bg-[#ECF3EF] border-[#B8D2C3] text-[#2E5A46]'
                          : 'bg-[#FAF8F5] border-[#E6DFD5] text-[#6A5F69]'
                      }`}
                    >
                      Salon {r.code} · {isAuth ? 'Carte autorisée' : 'Autoriser la carte'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 1: ROOMS */}
      {tab === 'rooms' && (
        <section className="space-y-4">
          <input
            type="search"
            value={roomSearch}
            onChange={(e) => setRoomSearch(e.target.value)}
            placeholder="Rechercher par code ou prénom…"
            className="w-full max-w-sm min-h-[44px] px-4 rounded-xl border border-[#E6DFD5] bg-white text-sm text-[#1E1821] focus:border-[#7C223D] focus:outline-none"
          />
          <div className="space-y-3">
            {filteredRooms.length === 0 ? (
              <p className="text-sm text-[#6A5F69] py-6">Aucun salon trouvé.</p>
            ) : (
              filteredRooms.map((r) => (
                <div
                  key={r.code}
                  className="bg-white border border-[#E6DFD5] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5 text-sm">
                      <span className="font-mono font-semibold text-[#1E1821]">{r.code}</span>
                      <span className="text-[#6A5F69]">·</span>
                      <span className="text-[#1E1821]">
                        {r.hostName} &amp; {r.guestName || 'En attente'}
                      </span>
                      <span className="text-[#6A5F69]">·</span>
                      <span className="text-xs font-medium text-[#7C223D]">{r.status}</span>
                    </div>
                    <p className="text-xs text-[#6A5F69] tabular-nums">
                      Carte {r.currentIndex + 1} · {r.revealedCardIds.length} révélées
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleRoomStatus(r.code, 'playing')}
                      className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#E6DFD5] bg-[#FAF8F5] text-xs font-medium text-[#1E1821]"
                    >
                      Reprendre
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRoomStatus(r.code, 'paused')}
                      className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#E6DFD5] bg-[#FAF8F5] text-xs font-medium text-[#1E1821]"
                    >
                      Pause
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteRoom(r.code)}
                      aria-label={`Supprimer salon ${r.code}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-[#EBCBCB] bg-[#FDF2F2] text-[#8E1C2E]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* TAB 1B: PLAYERS & ASSISTANCE RESET REQUESTS */}
      {tab === 'players' && (
        <section className="space-y-6">
          {revealedNewCode && (
            <div className="bg-[#F7F1E3] border border-[#E1D2B4] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#8E6524]">
                  Nouveau code unique à transmettre à {revealedNewCode.pseudo} (affiché une fois)
                </p>
                <div className="font-mono text-2xl font-semibold tracking-[0.14em] text-[#1E1821] mt-1 select-all">
                  {revealedNewCode.code}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(revealedNewCode.code);
                  showNotice('Code copié dans le presse-papiers.');
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl bg-[#1E1821] text-white text-xs font-medium"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copier</span>
              </button>
            </div>
          )}

          {/* Admin Create Player Space */}
          <form
            onSubmit={handleCreatePlayerByAdmin}
            className="bg-white border border-[#E6DFD5] rounded-2xl p-5 flex flex-col md:flex-row gap-3 items-stretch md:items-end"
          >
            <div className="flex-1">
              <label htmlFor="adm-new-plr" className="block text-xs font-medium text-[#1E1821] mb-1">
                Créer un espace joueur (pseudo)
              </label>
              <input
                id="adm-new-plr"
                type="text"
                value={newPlayerPseudo}
                onChange={(e) => setNewPlayerPseudo(e.target.value)}
                placeholder="Ex. Nadia"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm"
              />
            </div>
            <div className="flex-1">
              <label htmlFor="adm-new-cnt" className="block text-xs font-medium text-[#1E1821] mb-1">
                Contact / repère (optionnel)
              </label>
              <input
                id="adm-new-cnt"
                type="text"
                value={newPlayerContact}
                onChange={(e) => setNewPlayerContact(e.target.value)}
                placeholder="Email ou téléphone"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#7C223D] text-white text-xs sm:text-sm font-medium whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Créer &amp; générer code</span>
            </button>
          </form>

          {/* Forgotten Code Assistance Requests */}
          <div className="space-y-3">
            <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
              Demandes d’assistance (code oublié)
            </h2>
            {resetRequests.length === 0 ? (
              <p className="text-sm text-[#6A5F69]">Aucune demande d’assistance en cours.</p>
            ) : (
              resetRequests.map((req) => {
                const matchedPlayer = players.find((p) => p.id === req.playerId);
                return (
                  <div key={req.id} className="bg-white border border-[#E6DFD5] rounded-2xl p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm">
                        <span className="font-medium text-[#1E1821]">{req.pseudo}</span>
                        {req.contactHint && (
                          <span className="ml-2 text-xs text-[#6A5F69]">· {req.contactHint}</span>
                        )}
                      </div>
                      <span
                        className={`text-xs font-medium ${
                          req.status === 'resolved'
                            ? 'text-[#2E5A46]'
                            : req.status === 'rejected'
                              ? 'text-[#8E1C2E]'
                              : 'text-[#B88A44]'
                        }`}
                      >
                        {req.status === 'resolved'
                          ? 'Résolue'
                          : req.status === 'rejected'
                            ? 'Refusée'
                            : 'En attente'}
                      </span>
                    </div>
                    <p className="text-xs text-[#6A5F69]">{req.message}</p>
                    <input
                      type="text"
                      value={resetNotes[req.id] ?? req.adminNote}
                      onChange={(e) => setResetNotes((p) => ({ ...p, [req.id]: e.target.value }))}
                      placeholder="Réponse visible par le joueur…"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {matchedPlayer && (
                        <button
                          type="button"
                          onClick={() => void handleResetPlayerCode(matchedPlayer, req.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-[#2E5A46] text-white text-xs font-medium"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Générer nouveau code</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleRejectReset(req)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl border border-[#EBCBCB] bg-[#FDF2F2] text-[#8E1C2E] text-xs font-medium"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Refuser</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* All Player Spaces */}
          <div className="space-y-3">
            <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
              Espaces joueurs enregistrés ({players.length})
            </h2>
            {players.length === 0 ? (
              <p className="text-sm text-[#6A5F69]">Aucun espace joueur enregistré pour le moment.</p>
            ) : (
              players.map((p) => (
                <div
                  key={p.id}
                  className="bg-white border border-[#E6DFD5] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium text-[#1E1821]">{p.pseudo}</span>
                      <span className="text-[#6A5F69]">·</span>
                      <span
                        className={`text-xs font-medium ${
                          p.status === 'reset_pending' ? 'text-[#B88A44]' : 'text-[#2E5A46]'
                        }`}
                      >
                        {p.status === 'reset_pending' ? 'Code demandé' : 'Actif'}
                      </span>
                    </div>
                    {p.contactHint && (
                      <p className="text-xs text-[#6A5F69]">{p.contactHint}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={customResetCodes[p.id] || ''}
                      onChange={(e) => setCustomResetCodes((prev) => ({ ...prev, [p.id]: e.target.value }))}
                      placeholder="Code perso (opt.)"
                      className="w-36 min-h-[38px] px-3 rounded-lg border border-[#E6DFD5] bg-[#FAF8F5] text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => void handleResetPlayerCode(p)}
                      className="px-3 py-1.5 min-h-[38px] rounded-lg bg-[#1E1821] text-white text-xs font-medium"
                    >
                      Réinitialiser code
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeletePlayer(p.id)}
                      aria-label={`Supprimer ${p.pseudo}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[#EBCBCB] bg-[#FDF2F2] text-[#8E1C2E]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* TAB 2: WHATSAPP AUTHORIZATIONS */}
      {tab === 'whatsapp' && (
        <section className="space-y-4">
          <p className="text-sm text-[#6A5F69]">
            Les numéros restent chiffrés (AES-256) en base. Autoriser une demande permet aux deux partenaires de déchiffrer le contact et d’ouvrir WhatsApp ou l’appel.
          </p>
          {waRequests.length === 0 ? (
            <p className="text-sm text-[#6A5F69] py-6">Aucune demande WhatsApp enregistrée.</p>
          ) : (
            <div className="space-y-3">
              {waRequests.map((req) => (
                <div key={req.id} className="bg-white border border-[#E6DFD5] rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm">
                      <span className="font-medium text-[#1E1821]">{req.requesterName}</span>
                      <span className="mx-2 text-[#6A5F69]">·</span>
                      <span className="font-mono text-xs text-[#6A5F69]">Salon {req.roomCode}</span>
                    </div>
                    <span
                      className={`text-xs font-medium ${
                        req.status === 'approved'
                          ? 'text-[#2E5A46]'
                          : req.status === 'rejected' || req.status === 'revoked'
                            ? 'text-[#8E1C2E]'
                            : 'text-[#B88A44]'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={waNotes[req.id] ?? req.adminNote}
                    onChange={(e) => setWaNotes((p) => ({ ...p, [req.id]: e.target.value }))}
                    placeholder="Note facultative visible par les joueurs…"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs text-[#1E1821]"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleWaAction(req, 'approved')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-[#2E5A46] text-white text-xs font-medium"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Autoriser</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleWaAction(req, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl border border-[#EBCBCB] bg-[#FDF2F2] text-[#8E1C2E] text-xs font-medium"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Refuser</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleWaAction(req, 'revoked')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl border border-[#E6DFD5] bg-white text-[#6A5F69] text-xs font-medium"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Révoquer</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: CONFIGURATION & CODE CHANGE */}
      {/* TAB STUDIO: CARD HEALTH ANALYTICS & EDITABLE SEASONAL PACKS */}
      {tab === 'studio' && (
        <div className="space-y-8">
          {/* Card Health Stats */}
          <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
                  Statistiques de santé des parcours
                </h2>
                <p className="text-xs text-[#6A5F69] mt-1">
                  Compteurs réels issus des révélations, questions passées et réactions du Thermomètre d’écoute.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportHealthJson}
                  className="px-3.5 py-2 min-h-[38px] rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs font-medium text-[#1E1821]"
                >
                  Exporter (.json)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetCardHealthStats();
                    setCardHealth({});
                    showNotice('Compteurs de santé réinitialisés.');
                  }}
                  className="px-3.5 py-2 min-h-[38px] rounded-xl border border-[#E6DFD5] bg-white text-xs font-medium text-[#8E1C2E]"
                >
                  Réinitialiser
                </button>
              </div>
            </div>

            {Object.values(cardHealth).length === 0 ? (
              <p className="text-sm text-[#6A5F69] rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] p-5 text-center">
                Aucune donnée enregistrée pour l’instant. Les statistiques se remplissent automatiquement à mesure que les cartes sont révélées, passées ou commentées.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E6DFD5] text-[#6A5F69]">
                      <th className="py-2.5 pr-4 font-medium">Question</th>
                      <th className="py-2.5 px-2 font-medium text-right">Révélées</th>
                      <th className="py-2.5 px-2 font-medium text-right">Passées</th>
                      <th className="py-2.5 px-2 font-medium text-right">Positives</th>
                      <th className="py-2.5 pl-2 font-medium text-right">À approfondir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DFD5]">
                    {Object.values(cardHealth)
                      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
                      .slice(0, 30)
                      .map((entry) => (
                        <tr key={entry.cardId}>
                          <td className="py-3 pr-4">
                            <div className="text-[#1E1821] font-medium line-clamp-1">{entry.prompt}</div>
                            <div className="text-[11px] text-[#6A5F69]">{entry.chapterTitle}</div>
                          </td>
                          <td className="py-3 px-2 text-right font-mono tabular-nums">{entry.reveals}</td>
                          <td className="py-3 px-2 text-right font-mono tabular-nums text-[#8E1C2E]">{entry.skips}</td>
                          <td className="py-3 px-2 text-right font-mono tabular-nums text-[#2E5A46]">{entry.positiveReactions}</td>
                          <td className="py-3 pl-2 text-right font-mono tabular-nums text-[#8E6524]">{entry.deepDiveReactions}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Editable Seasonal Packs Library */}
          <section className="space-y-4">
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
                Bibliothèque de paquets saisonniers
              </h2>
              <p className="text-xs text-[#6A5F69] mt-1">
                Activez ou désactivez les paquets additionnels proposés aux couples dès l’écran d’accueil, et ajoutez vos propres cartes.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-5">
              {seasonalPacks.map((pack) => {
                const draft = packCardDrafts[pack.id] || { prompt: '', hint: '' };
                return (
                  <div key={pack.id} className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-serif text-2xl font-medium text-[#1E1821]">{pack.title}</h3>
                          <span className="text-[11px] font-medium text-[#8E6524]">{pack.season}</span>
                        </div>
                        <p className="text-xs text-[#6A5F69]">{pack.subtitle}</p>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1E1821]">
                        <span>{pack.enabled ? 'Activé' : 'Désactivé'}</span>
                        <input
                          type="checkbox"
                          checked={pack.enabled}
                          onChange={() => handleTogglePack(pack.id)}
                          className="h-5 w-5 accent-[#2E5A46]"
                        />
                      </label>
                    </div>

                    <div className="space-y-2">
                      {pack.cards.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] px-4 py-2.5 flex items-start justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="text-[#1E1821] font-medium">{c.prompt}</div>
                            {c.hint && <div className="text-[#6A5F69] italic mt-0.5">{c.hint}</div>}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeletePackCard(pack.id, c.id)}
                            aria-label="Supprimer cette carte"
                            className="p-1.5 text-[#8E1C2E] hover:bg-[#FDF2F2] rounded-lg shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-[#E6DFD5]">
                      <input
                        type="text"
                        value={draft.prompt}
                        onChange={(e) =>
                          setPackCardDrafts((prev) => ({
                            ...prev,
                            [pack.id]: { ...draft, prompt: e.target.value },
                          }))
                        }
                        placeholder="Nouvelle question pour ce paquet…"
                        className="sm:col-span-6 min-h-[40px] px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs"
                      />
                      <input
                        type="text"
                        value={draft.hint}
                        onChange={(e) =>
                          setPackCardDrafts((prev) => ({
                            ...prev,
                            [pack.id]: { ...draft, hint: e.target.value },
                          }))
                        }
                        placeholder="Indice doux (optionnel)"
                        className="sm:col-span-4 min-h-[40px] px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddPackCard(pack.id)}
                        className="sm:col-span-2 inline-flex items-center justify-center gap-1 min-h-[40px] px-3 rounded-xl bg-[#7C223D] text-white text-xs font-medium"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Ajouter</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {tab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSaveConfig}
            className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-5"
          >
            <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
              Paramètres du site &amp; modules
            </h2>

            <label className="flex items-center justify-between gap-4 text-sm">
              <span>Mode maintenance (bandeau public)</span>
              <input
                type="checkbox"
                checked={cfgDraft.maintenanceMode}
                onChange={(e) => setCfgDraft({ ...cfgDraft, maintenanceMode: e.target.checked })}
                className="h-5 w-5 accent-[#7C223D]"
              />
            </label>

            <div>
              <label htmlFor="cfg-ann" className="block text-xs font-medium text-[#1E1821] mb-1.5">
                Message d’annonce d’accueil
              </label>
              <input
                id="cfg-ann"
                type="text"
                maxLength={240}
                value={cfgDraft.announcement}
                onChange={(e) => setCfgDraft({ ...cfgDraft, announcement: e.target.value })}
                placeholder="Ex. Week-end spécial : points fidélité doublés !"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm"
              />
            </div>

            <div>
              <label htmlFor="cfg-mult" className="block text-xs font-medium text-[#1E1821] mb-1.5">
                Multiplicateur points de fidélité (1 à 5)
              </label>
              <input
                id="cfg-mult"
                type="number"
                min={1}
                max={5}
                value={cfgDraft.loyaltyMultiplier}
                onChange={(e) =>
                  setCfgDraft({ ...cfgDraft, loyaltyMultiplier: Number(e.target.value) || 1 })
                }
                className="w-28 min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm font-mono"
              />
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#E6DFD5] text-sm">
              <label className="flex items-center justify-between gap-4">
                <span>Chat temps réel</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.chatEnabled}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, chatEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#7C223D]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Partage de photos</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.photosEnabled}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, photosEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#7C223D]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Appel vidéo WebRTC</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.videoEnabled}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, videoEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#7C223D]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Demande WhatsApp cryptée</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.whatsappEnabled}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, whatsappEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#7C223D]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Jeux de société (Ludo Royal, Action/Vérité)</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.boardGamesEnabled !== false}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, boardGamesEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#7C223D]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Partage de localisation (carte OpenStreetMap)</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.locationEnabled !== false}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, locationEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#7C223D]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Bande passante cryptée (flux anonymisé)</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.tickerEnabled !== false}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, tickerEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#2E5A46]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Parcours « 100 Questions &amp; Défis »</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.couple100Enabled !== false}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, couple100Enabled: e.target.checked })}
                  className="h-5 w-5 accent-[#7C223D]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Capsule du jour</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.capsuleEnabled !== false}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, capsuleEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#7C223D]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Réparation rapide (3 étapes)</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.repairEnabled !== false}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, repairEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#7C223D]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Cartes personnelles</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.customCardsEnabled !== false}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, customCardsEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#7C223D]"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Mode discret / verrouillage PIN</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.privacyEnabled !== false}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, privacyEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#7C223D]"
                />
              </label>
            </div>

            <div className="space-y-3 pt-3 border-t border-[#E6DFD5]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-lg font-medium text-[#1E1821]">
                  Animations de fête (fin auto le 05/01)
                </h3>
                <span className="text-[11px] font-medium text-[#2E5A46]">
                  {isFestiveActive(cfgDraft) ? 'Actives' : 'Inactives'}
                </span>
              </div>
              <label className="flex items-center justify-between gap-4 text-sm">
                <span>Activer flocons &amp; éclats dorés</span>
                <input
                  type="checkbox"
                  checked={cfgDraft.festiveEnabled !== false}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, festiveEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#8E6524]"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cfg-fest-end" className="block text-xs font-medium text-[#1E1821] mb-1">
                    Date de disparition auto
                  </label>
                  <input
                    id="cfg-fest-end"
                    type="date"
                    value={cfgDraft.festiveEndDate || DEFAULT_FESTIVE_END_DATE}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, festiveEndDate: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-fest-int" className="block text-xs font-medium text-[#1E1821] mb-1">
                    Intensité visuelle
                  </label>
                  <select
                    id="cfg-fest-int"
                    value={cfgDraft.festiveIntensity || 'doux'}
                    onChange={(e) =>
                      setCfgDraft({
                        ...cfgDraft,
                        festiveIntensity: e.target.value === 'enchante' ? 'enchante' : 'doux',
                      })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs"
                  >
                    <option value="doux">Doux &amp; discret</option>
                    <option value="enchante">Enchanté (plus d’éclats)</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="cfg-fest-msg" className="block text-xs font-medium text-[#1E1821] mb-1">
                  Message de fête (bannière d’accueil)
                </label>
                <input
                  id="cfg-fest-msg"
                  type="text"
                  maxLength={180}
                  value={cfgDraft.festiveMessage ?? DEFAULT_FESTIVE_MESSAGE}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, festiveMessage: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs"
                />
              </div>
              <div>
                <label htmlFor="cfg-ticker-lbl" className="block text-xs font-medium text-[#1E1821] mb-1">
                  Libellé du bandeau crypté
                </label>
                <input
                  id="cfg-ticker-lbl"
                  type="text"
                  maxLength={60}
                  value={cfgDraft.tickerLabel || 'Bande passante cryptée'}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, tickerLabel: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full px-5 py-3 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31]"
            >
              Enregistrer la configuration
            </button>
          </form>

          <form
            onSubmit={handleChangeAdminCode}
            className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-5 self-start"
          >
            <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
              Modifier le code unique Admin
            </h2>
            <p className="text-xs text-[#6A5F69] leading-relaxed">
              Ce nouveau code remplacera immédiatement l’ancien pour toutes vos futures connexions à la manette Pro.
            </p>
            <div>
              <label htmlFor="chg-code" className="block text-xs font-medium text-[#1E1821] mb-1.5">
                Nouveau code unique (min. 6 caractères)
              </label>
              <input
                id="chg-code"
                type="password"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm"
              />
            </div>
            <div>
              <label htmlFor="chg-code2" className="block text-xs font-medium text-[#1E1821] mb-1.5">
                Confirmer le nouveau code
              </label>
              <input
                id="chg-code2"
                type="password"
                value={newCodeConfirm}
                onChange={(e) => setNewCodeConfirm(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm"
              />
            </div>
            {emailQuota?.active ? (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-medium text-[#1E1821]">
                    Validation par code unique e-mail (obligatoire)
                  </span>
                  <button
                    type="button"
                    disabled={otpBusy}
                    onClick={() => void handleRequestAdminOtp()}
                    className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#7C223D] text-white text-xs font-medium disabled:opacity-50"
                  >
                    {otpBusy ? 'Envoi…' : otpSent ? 'Renvoyer un code' : 'Envoyer le code par e-mail'}
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Code reçu par Gmail (6 chiffres)"
                  className="w-full min-h-[42px] px-3.5 rounded-lg border border-[#E6DFD5] bg-white font-mono text-sm tracking-[0.2em]"
                />
              </div>
            ) : (
              <p className="rounded-xl bg-[#F7F1E3] border border-[#E1D2B4] px-3.5 py-2.5 text-[11px] text-[#8E6524] leading-relaxed">
                Mode gratuit actif : le code unique par e-mail est en pause (optionnel sans domaine vérifié). La sécurité reste assurée par votre compte Google Admin, le verrouillage après 5 échecs et la mise en veille auto (15 min).
              </p>
            )}
            {otpNotice && (
              <p className="text-xs text-[#1E1821] bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl px-3.5 py-2.5">
                {otpNotice}
              </p>
            )}
            <button
              type="submit"
              className="w-full px-5 py-3 min-h-[48px] rounded-xl bg-[#1E1821] text-white text-sm font-medium hover:bg-[#332B37]"
            >
              Mettre à jour le code unique
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: DIAGNOSTICS */}
      {tab === 'diag' && (
        <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-5 max-w-2xl">
          <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
            Diagnostic &amp; maintenance rapide
          </h2>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleRunDiagnostics()}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#7C223D] text-white text-sm font-medium"
            >
              Tester la santé du site
            </button>
            <button
              type="button"
              onClick={handleExportSnapshot}
              className="px-5 py-2.5 min-h-[44px] rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm font-medium text-[#1E1821]"
            >
              Exporter rapport (.json)
            </button>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('rn_public_cfg_cache_v1');
                showNotice('Cache public local vidé.');
              }}
              className="px-5 py-2.5 min-h-[44px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#6A5F69]"
            >
              Vider cache config local
            </button>
          </div>
          {diagResult && (
            <p className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] px-4 py-3 text-sm text-[#1E1821]">
              {diagResult}
            </p>
          )}
          <div className="pt-4 border-t border-[#E6DFD5] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-serif text-lg font-medium text-[#1E1821]">
                E-mails automatiques (optionnel — 100/jour)
              </h3>
              <span
                className={`text-[11px] font-medium ${
                  emailQuota?.active ? 'text-[#2E5A46]' : 'text-[#8E6524]'
                }`}
              >
                {emailQuota?.active
                  ? 'Actif (domaine vérifié)'
                  : 'En pause (mode sans domaine payant)'}
              </span>
            </div>
            {emailQuota && (
              <label className="flex items-center justify-between gap-4 rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] px-3.5 py-3 text-xs">
                <span className="text-[#1E1821]">
                  Activer l’envoi Resend (à cocher uniquement après vérification d’un domaine dans Resend)
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(!emailQuota.frozen)}
                  onChange={(e) => {
                    const nextActive = e.target.checked;
                    void toggleAdminEmails(nextActive).then((q) => {
                      if (q) {
                        setEmailQuota(q);
                        showNotice(
                          nextActive
                            ? 'E-mails automatiques activés (quota 100/jour).'
                            : 'E-mails automatiques mis en pause (mode gratuit sans domaine).',
                        );
                      }
                    });
                  }}
                  className="h-5 w-5 accent-[#7C223D] shrink-0"
                />
              </label>
            )}
            {emailQuota ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] p-3">
                    <div className="font-serif text-xl font-medium text-[#1E1821] lining-nums tabular-nums">
                      {emailQuota.totalSent} / {emailQuota.dailyLimit}
                    </div>
                    <div className="text-[11px] text-[#6A5F69]">Total du jour</div>
                  </div>
                  <div className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] p-3">
                    <div className="font-serif text-xl font-medium text-[#1E1821] lining-nums tabular-nums">
                      {emailQuota.playerSent} / {emailQuota.playerBudget}
                    </div>
                    <div className="text-[11px] text-[#6A5F69]">Budget joueurs</div>
                  </div>
                  <div className="rounded-xl bg-[#F5ECEF] border border-[#E6CFD7] p-3">
                    <div className="font-serif text-xl font-medium text-[#7C223D] lining-nums tabular-nums">
                      {emailQuota.securitySent} / {emailQuota.securityReserve}
                    </div>
                    <div className="text-[11px] text-[#7C223D]">Réserve Pro</div>
                  </div>
                </div>
                <p className="text-[11px] text-[#6A5F69] leading-relaxed">
                  {emailQuota.active
                    ? `Limites actives : confirmation (1 / 6h), alerte hors ligne (1 / salon / 6h, 3 e-mails/jour max), 20 réservés Pro. Bloqués : ${emailQuota.blockedCount}.`
                    : 'Aucune requête Resend n’est envoyée tant que l’option est en pause : la plateforme fonctionne entièrement via la cloche, les notifications navigateur et WhatsApp.'}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#6A5F69]">
                E-mails en veille (optionnels sans domaine payant).
              </p>
            )}
          </div>
          <div className="pt-4 border-t border-[#E6DFD5] space-y-2.5">
            <h3 className="font-serif text-lg font-medium text-[#1E1821]">
              Journal de sécurité Pro ({lockState.failedAttempts}/5 échecs)
            </h3>
            <p className="text-[11px] text-[#6A5F69]">
              Verrouillage automatique après 5 codes incorrects et après 15 minutes d’inactivité.
            </p>
            {auditLog.length === 0 ? (
              <p className="text-xs text-[#6A5F69]">Aucun événement enregistré.</p>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-1.5">
                {auditLog.slice(0, 15).map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-lg bg-[#FAF8F5] border border-[#E6DFD5] px-3 py-2 text-[11px] flex items-center justify-between gap-3"
                  >
                    <span className="text-[#1E1821]">{entry.action}</span>
                    <span className="text-[#6A5F69] shrink-0 tabular-nums">
                      {new Date(entry.ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
