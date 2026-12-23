/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Award, Calendar, Clock, Home, Sparkles, User as UserIcon } from 'lucide-react';
import { AdminView } from './components/AdminView';
import { BoardGamesModal } from './components/BoardGamesModal';
import { CalendarView } from './components/CalendarView';
import { ConnectDrawer } from './components/ConnectDrawer';
import { DiscoveryView } from './components/DiscoveryView';
import { FestiveOverlay } from './components/FestiveOverlay';
import { GameView } from './components/GameView';
import { Header, type AppScreen } from './components/Header';
import { HistoryView } from './components/HistoryView';
import { LiveEncryptedTicker } from './components/LiveEncryptedTicker';
import {
  HomeView,
  type CreateRoomPayload,
  type JoinRoomPayload,
  type SetupTab,
} from './components/HomeView';
import { LobbyView } from './components/LobbyView';
import { MapView } from './components/MapView';
import { OfflineBanner } from './components/OfflineBanner';
import { PausedView } from './components/PausedView';
import { PlayerSpaceView } from './components/PlayerSpaceView';
import { PrivacyOverlay } from './components/PrivacyOverlay';
import { RepairModeModal } from './components/RepairModeModal';
import { RewardsView } from './components/RewardsView';
import { StressReliefModal } from './components/StressReliefModal';
import { StudioHubModal, type StudioTab } from './components/StudioHubModal';
import { SummaryView } from './components/SummaryView';
import { type BoardGameKind } from './game/boardGames';
import { type CoupleCalendarEvent } from './game/calendar';
import { type GameCard } from './game/deck';
import {
  awardLoyaltyPoints,
  deductLoyaltyPoints,
  getTodayIsoDate,
  POINT_VALUES,
  redeemLoyaltyReward,
  type LoyaltyState,
} from './game/loyalty';
import {
  evaluateStreakWithJoker,
  getCardBackById,
  getDailyCapsule,
  type CardBackStyle,
  type CoupleMemory,
  type CustomCardDraft,
  type RepairEntry,
  type SeasonalPack,
} from './game/studio';
import {
  buildDeckFromChapters,
  makeSubmissionId,
  nextCardIndex,
  parseRoomCodeFromSearch,
  prevCardIndex,
  type PartnerRole,
  type PartnerSubmission,
  type SessionMode,
} from './game/rules';
import { resolveDeckFromThemes } from './game/tracks';
import {
  deleteCloudCalendarEvent,
  fetchPublicConfig,
  loadCachedPublicConfig,
  loadCloudCalendar,
  loadCloudLoyalty,
  loadLocalCalendar,
  loadLocalLoyalty,
  loadPersonalPrefs,
  saveCloudLoyalty,
  saveLocalCalendar,
  saveLocalLoyalty,
  savePersonalPrefs,
  upsertCloudCalendarEvent,
  type PersonalPreferences,
  type PublicAppConfig,
} from './lib/featuresService';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  parseFriendlyFirestoreError,
} from './lib/firebase';
import {
  createLocalSession,
  deleteLocalSession,
  loadLocalSessions,
  upsertLocalSession,
  type LocalSession,
} from './lib/localStore';
import {
  createRelayRoom,
  deleteRelayRoom,
  getOrCreateGuestUid,
  getStoredRoomToken,
  joinRelayRoom,
  listMyRelayRooms,
  patchRelayRoom,
  pollRelayRoomState,
  saveRelayMission,
  saveStoredRoomToken,
  sendMinigameAction,
  submitRelayAnswer,
  subscribeRelayBroadcast,
} from './lib/guestRoomsService';
import {
  fetchAuthorizedLocations,
  pushPlayerLocation,
  type LivePlayerLocation,
} from './lib/locationService';
import {
  fetchNotifications,
  markAllNotificationsRead,
  triggerBrowserNotification,
  type AppNotificationItem,
} from './lib/notificationsService';
import {
  enqueueOfflineAnswer,
  loadOfflineQueue,
  removeOfflineAnswer,
} from './lib/offlineQueueService';
import { confirmPlayerEmailToken } from './lib/emailClientService';
import { isFestiveActive } from './lib/festive';
import { getActivePlayerSpace, updatePlayerProfileFields, type PlayerSpaceRecord } from './lib/playerService';
import {
  fetchPublicTicker,
  fetchRuntimeConfig,
  sendPresenceHeartbeat,
  type PresenceStatus,
  type PresenceType,
  type PublicTickerSnapshot,
} from './lib/presenceService';
import { computePlayerScopeId, setStorageScope } from './lib/storageScope';
import { applyAppTheme, loadSavedTheme, type AppThemeId } from './lib/themeService';
import {
  deleteCloudRoom,
  getMissionNote,
  listMyCloudRooms,
  loadMySubmissions,
  loadPartnerSubmissionForCard,
  mapRoomDoc,
  navigateCloudCard,
  saveMissionNote,
  setCloudRoomStatus,
  startCloudRoom,
  submitCloudCardAnswer,
  type CloudRoom,
  type MissionNoteData,
} from './lib/roomsService';
import {
  loadHapticsEnabled,
  playSoftChime,
  saveHapticsEnabled,
  triggerHaptic,
} from './lib/sound';
import {
  loadCapsuleAnswers,
  loadCoupleMemories,
  loadCustomCards,
  loadRepairEntries,
  loadSeasonalPacks,
  loadStudioMeta,
  recordCardHealthEvent,
  saveCoupleMemory,
  saveRepairEntry,
  saveStudioMeta,
  type DailyCapsuleAnswer,
  type StudioMetaState,
} from './lib/studioService';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [screen, setScreen] = useState<AppScreen>('home');
  const [homeTab, setHomeTab] = useState<SetupTab>('create_cloud');
  const [mode, setMode] = useState<SessionMode>('cloud');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [busy, setBusy] = useState(false);
  const [savingMission, setSavingMission] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [emailConfirmBanner, setEmailConfirmBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [themeId, setThemeId] = useState<AppThemeId>(() => loadSavedTheme());

  useEffect(() => {
    applyAppTheme(themeId);
  }, [themeId]);

  // Overlays
  const [connectOpen, setConnectOpen] = useState(false);
  const [stressOpen, setStressOpen] = useState(false);
  const [boardGamesOpen, setBoardGamesOpen] = useState(false);
  const [pointsToast, setPointsToast] = useState<string | null>(null);
  const [privacyActive, setPrivacyActive] = useState(false);
  const [repairOpen, setRepairOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTab>('capsule');
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(() => loadHapticsEnabled());

  // New Turn 2+ feature states (strictly scoped per player)
  const [activePlayer, setActivePlayer] = useState<PlayerSpaceRecord | null>(() => getActivePlayerSpace());
  const initialGuestId = useMemo(() => getOrCreateGuestUid(null), []);
  const currentScopeId = useMemo(
    () =>
      computePlayerScopeId({
        activePlayerId: activePlayer?.id || null,
        googleUid: user?.uid || null,
        guestUid: initialGuestId,
      }),
    [activePlayer?.id, user?.uid, initialGuestId],
  );
  // Ensure scope is set synchronously before initial state loaders run
  useMemo(() => {
    setStorageScope(currentScopeId);
  }, [currentScopeId]);

  const [personalPrefs, setPersonalPrefs] = useState<PersonalPreferences>(() => loadPersonalPrefs());
  const [loyalty, setLoyalty] = useState<LoyaltyState>(() => loadLocalLoyalty());
  const [calendarEvents, setCalendarEvents] = useState<CoupleCalendarEvent[]>(() => loadLocalCalendar());
  const [publicConfig, setPublicConfig] = useState<PublicAppConfig>(() => loadCachedPublicConfig());
  const [tickerSnapshot, setTickerSnapshot] = useState<PublicTickerSnapshot | null>(null);

  // Studio feature states
  const [memories, setMemories] = useState<CoupleMemory[]>(() => loadCoupleMemories());
  const [repairs, setRepairs] = useState<RepairEntry[]>(() => loadRepairEntries());
  const [capsuleAnswers, setCapsuleAnswers] = useState<DailyCapsuleAnswer[]>(() => loadCapsuleAnswers());
  const [studioMeta, setStudioMeta] = useState<StudioMetaState>(() => loadStudioMeta());
  const [customCards, setCustomCards] = useState<CustomCardDraft[]>(() => loadCustomCards());
  const [seasonalPacks, setSeasonalPacks] = useState<SeasonalPack[]>(() => loadSeasonalPacks());

  // Cloud / Relay multi-device state
  const [roomTransport, setRoomTransport] = useState<'firestore' | 'relay'>('relay');
  const [relayRole, setRelayRole] = useState<PartnerRole>('host');
  const [relayMyUid, setRelayMyUid] = useState<string>('');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<CloudRoom | null>(null);
  const [cloudSubmissions, setCloudSubmissions] = useState<Record<string, PartnerSubmission>>({});
  const [cloudMission, setCloudMission] = useState<MissionNoteData | null>(null);
  const [cloudRooms, setCloudRooms] = useState<CloudRoom[]>([]);
  const [loadingCloudRooms, setLoadingCloudRooms] = useState(false);

  // Notifications, Offline Queue & Live Map state
  const [appNotifications, setAppNotifications] = useState<AppNotificationItem[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [queuedOfflineCount, setQueuedOfflineCount] = useState(() => loadOfflineQueue().length);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'watching' | 'denied' | 'unsupported'>('idle');
  const [mapPlayers, setMapPlayers] = useState<LivePlayerLocation[]>([]);
  const [viewerMapAuthorized, setViewerMapAuthorized] = useState(false);

  // Saved legacy local sessions (history only)
  const [localSessions, setLocalSessions] = useState<LocalSession[]>(() => loadLocalSessions());
  const [activeLocal, setActiveLocal] = useState<LocalSession | null>(null);
  const [localActiveRole, setLocalActiveRole] = useState<PartnerRole>('host');
  const [localHandoffPending, setLocalHandoffPending] = useState(false);

  // Strict per-player isolation: immediately swap all displayed personal state when account changes
  const prevScopeRef = useRef<string>(currentScopeId);
  useEffect(() => {
    setStorageScope(currentScopeId);
    if (prevScopeRef.current !== currentScopeId) {
      prevScopeRef.current = currentScopeId;
      setPersonalPrefs(loadPersonalPrefs());
      setLoyalty(loadLocalLoyalty());
      setCalendarEvents(loadLocalCalendar());
      setLocalSessions(loadLocalSessions());
      setMemories(loadCoupleMemories());
      setRepairs(loadRepairEntries());
      setCapsuleAnswers(loadCapsuleAnswers());
      setStudioMeta(loadStudioMeta());
      setCustomCards(loadCustomCards());
      setActiveLocal(null);
      setActiveRoom(null);
      setActiveRoomCode(null);
      setCloudSubmissions({});
      setCloudMission(null);
      setCloudRooms(listMyRelayRooms());
    }
  }, [currentScopeId]);

  const initialJoinCode = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return parseRoomCodeFromSearch(window.location.search);
  }, []);

  const prevRevealKeyRef = useRef<string>('');
  const notifiedIdsRef = useRef<Set<string>>(new Set());
  const footerTapRef = useRef<{ count: number; lastMs: number }>({ count: 0, lastMs: 0 });

  const showPointsToast = useCallback((label: string) => {
    setPointsToast(label);
    window.setTimeout(() => {
      setPointsToast((cur) => (cur === label ? null : cur));
    }, 2800);
  }, []);

  const grantPoints = useCallback(
    (
      basePoints: number,
      reasonLabel: string,
      statKey?: 'completedRituals' | 'revealedCardsTotal' | 'breathingSessions' | 'missionsSaved',
    ) => {
      const todayIso = getTodayIsoDate();
      setLoyalty((prev) => {
        const streakEval = evaluateStreakWithJoker({
          lastActiveDate: prev.lastActiveDate,
          currentStreak: prev.streakDays,
          todayIso,
          jokerUsedMonth: studioMeta.jokerUsedMonth,
        });
        const { next, gained } = awardLoyaltyPoints(
          prev,
          basePoints,
          publicConfig.loyaltyMultiplier,
          statKey,
        );
        const adjusted: LoyaltyState = streakEval.jokerConsumed
          ? { ...next, streakDays: streakEval.streakDays }
          : next;
        if (streakEval.jokerConsumed) {
          setStudioMeta((m) => {
            const updatedMeta: StudioMetaState = { ...m, jokerUsedMonth: streakEval.jokerUsedMonth };
            saveStudioMeta(updatedMeta);
            return updatedMeta;
          });
        }
        saveLocalLoyalty(adjusted);
        if (user) {
          void saveCloudLoyalty(user.uid, adjusted).catch(() => {});
        }
        showPointsToast(
          streakEval.jokerConsumed
            ? `+${gained} pts · ${reasonLabel} (Joker série utilisé !)`
            : `+${gained} pts · ${reasonLabel}`,
        );
        return adjusted;
      });
    },
    [publicConfig.loyaltyMultiplier, studioMeta.jokerUsedMonth, user, showPointsToast],
  );

  const deductPassPoints = useCallback(() => {
    setLoyalty((prev) => {
      const { next, deducted } = deductLoyaltyPoints(prev, POINT_VALUES.PASS_PENALTY);
      saveLocalLoyalty(next);
      if (user) {
        void saveCloudLoyalty(user.uid, next).catch(() => {});
      }
      showPointsToast(
        deducted > 0
          ? `−${deducted} pts · Question passée`
          : 'Question passée (0 pt minimum)',
      );
      return next;
    });
  }, [user, showPointsToast]);

  const effectiveUid = relayMyUid || user?.uid || getOrCreateGuestUid(activePlayer?.id || null);
  const effectiveName = activePlayer?.pseudo || user?.displayName || 'Joueur';

  // Polite automatic geolocation tracking (starts right when using the app)
  const startLocationWatch = useCallback(() => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setGeoStatus('unsupported');
      return;
    }
    if (publicConfig.locationEnabled === false) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus('watching');
        void pushPlayerLocation({
          id: effectiveUid,
          name: effectiveName,
          avatarDataUrl: activePlayer?.avatarDataUrl || null,
          roomCode: activeRoomCode,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
        });
      },
      () => {
        setGeoStatus('denied');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 },
    );
  }, [effectiveUid, effectiveName, activePlayer?.avatarDataUrl, activeRoomCode, publicConfig.locationEnabled]);

  useEffect(() => {
    if (publicConfig.locationEnabled === false) return;
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setGeoStatus('unsupported');
      return;
    }
    let lastSentMs = 0;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setGeoStatus('watching');
        const now = Date.now();
        if (now - lastSentMs < 5000) return;
        lastSentMs = now;
        void pushPlayerLocation({
          id: effectiveUid,
          name: effectiveName,
          avatarDataUrl: activePlayer?.avatarDataUrl || null,
          roomCode: activeRoomCode,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
        });
      },
      () => {
        setGeoStatus('denied');
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [effectiveUid, effectiveName, activePlayer?.avatarDataUrl, activeRoomCode, publicConfig.locationEnabled]);

  // Poll live authorized map players when viewing Map screen
  useEffect(() => {
    if (screen !== 'map') return;
    const loadMap = () => {
      void fetchAuthorizedLocations({
        viewerId: effectiveUid,
        roomCode: activeRoomCode,
        scope: 'player',
      }).then((res) => {
        setMapPlayers(res.players);
        setViewerMapAuthorized(res.viewerAuthorized);
      });
    };
    loadMap();
    const timer = window.setInterval(loadMap, 4000);
    return () => window.clearInterval(timer);
  }, [screen, effectiveUid, activeRoomCode]);

  // Real-time notifications polling (in-app bell + browser alerts)
  useEffect(() => {
    const loadNotifs = () => {
      void fetchNotifications(effectiveUid).then((res) => {
        setAppNotifications(res.notifications);
        setUnreadNotifications(res.unreadCount);
        for (const n of res.notifications) {
          if (!n.read && !notifiedIdsRef.current.has(n.id)) {
            notifiedIdsRef.current.add(n.id);
            triggerBrowserNotification(n.title, n.body);
          }
        }
      });
    };
    loadNotifs();
    const timer = window.setInterval(loadNotifs, 4500);
    return () => window.clearInterval(timer);
  }, [effectiveUid]);

  // Encrypted live presence heartbeat & anonymized bandwidth ticker polling
  useEffect(() => {
    const presenceType: PresenceType = user
      ? 'google'
      : activePlayer
        ? 'player'
        : 'visitor';
    const presenceStatus: PresenceStatus =
      screen === 'game'
        ? 'en_partie'
        : screen === 'lobby'
          ? 'en_salon'
          : screen === 'paused'
            ? 'en_pause'
            : 'en_ligne';

    const beat = () => {
      void sendPresenceHeartbeat({
        id: effectiveUid,
        type: presenceType,
        pseudo: activePlayer?.pseudo || user?.displayName || '',
        email: user?.email || null,
        status: presenceStatus,
        roomCode: activeRoomCode,
        points: loyalty.points,
      });
    };
    const refreshTicker = () => {
      void fetchPublicTicker().then((snap) => {
        if (snap) setTickerSnapshot(snap);
      });
    };

    beat();
    refreshTicker();
    const timer = window.setInterval(() => {
      beat();
      refreshTicker();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [effectiveUid, user, activePlayer, screen, activeRoomCode, loyalty.points]);

  // Auto-flush offline answer queue (only for already-started/paused games) when back online
  useEffect(() => {
    const flushQueue = async () => {
      const queue = loadOfflineQueue();
      if (queue.length === 0) return;
      for (const item of queue) {
        try {
          const res = await submitRelayAnswer({
            roomCode: item.roomCode,
            cardId: item.cardId,
            text: item.text,
            passed: item.passed,
          });
          removeOfflineAnswer(item.id);
          if (activeRoomCode === item.roomCode) {
            setActiveRoom(res.room);
            setCloudSubmissions(res.submissions);
          }
          showPointsToast('Réponse hors ligne synchronisée !');
        } catch {
          // Keep in queue until connectivity returns
        }
      }
      setQueuedOfflineCount(loadOfflineQueue().length);
    };
    window.addEventListener('online', () => void flushQueue());
    void flushQueue();
    return () => window.removeEventListener('online', () => void flushQueue());
  }, [activeRoomCode, showPointsToast]);

  // Startup public config (Firestore REST + server runtime config for festive/ticker/modules)
  useEffect(() => {
    void fetchPublicConfig().then((fbCfg) => {
      setPublicConfig(fbCfg);
      void fetchRuntimeConfig().then((rt) => {
        if (rt) {
          setPublicConfig((prev) => ({ ...prev, ...rt }));
        }
      });
    });
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load cloud loyalty & calendar when signed in
  useEffect(() => {
    if (!authReady || !user) return;
    void loadCloudLoyalty(user.uid)
      .then((cloudL) => {
        const localL = loadLocalLoyalty();
        const merged = cloudL.points >= localL.points ? cloudL : localL;
        setLoyalty(merged);
        saveLocalLoyalty(merged);
      })
      .catch(() => {});
    void loadCloudCalendar(user.uid)
      .then((events) => {
        if (events.length > 0) {
          setCalendarEvents(events);
          saveLocalCalendar(events);
        }
      })
      .catch(() => {});
  }, [authReady, user]);

  // Browser notification reminder loop (every 30s)
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const checkReminders = () => {
      if (Notification.permission !== 'granted') return;
      const nowMs = Date.now();
      for (const ev of calendarEvents) {
        if (ev.completed || notifiedIdsRef.current.has(ev.id)) continue;
        const targetMs = new Date(`${ev.date}T${ev.time || '20:00'}:00`).getTime();
        const triggerMs = targetMs - ev.reminderMinutes * 60000;
        if (nowMs >= triggerMs && nowMs <= targetMs + 15 * 60000) {
          notifiedIdsRef.current.add(ev.id);
          try {
            new Notification(ev.title, {
              body: ev.note || `Votre moment à deux est prévu à ${ev.time}.`,
              icon: '/pwa-192x192.png',
            });
          } catch {
            // Ignore notification errors in restricted contexts
          }
        }
      }
    };
    const timer = window.setInterval(checkReminders, 30000);
    checkReminders();
    return () => window.clearInterval(timer);
  }, [calendarEvents]);

  // Reset scroll position when switching top-level views
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [screen]);

  // Optional ?autostart=1 jumps directly to a clean local duo table for quick exploration
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const demo = createLocalSession({
        hostName: 'Camille',
        guestName: 'Thomas',
        selectedChapterIds: ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'],
      });
      setActiveLocal(demo);
      setMode('local');
      setLocalActiveRole('host');
      setLocalHandoffPending(false);
      setScreen('game');
    }
    const confirmToken = params.get('confirm_email');
    if (confirmToken) {
      window.history.replaceState({}, '', window.location.pathname);
      void confirmPlayerEmailToken(confirmToken)
        .then((res) => {
          if (res.ok && res.email) {
            if (activePlayer?.id && res.playerId === activePlayer.id) {
              const updated = updatePlayerProfileFields(activePlayer.id, { email: res.email });
              if (updated) setActivePlayer(updated);
            }
            setEmailConfirmBanner({
              ok: true,
              text: `Adresse e-mail confirmée (${res.email}). Vous recevrez les alertes si vous êtes hors ligne.`,
            });
          } else {
            setEmailConfirmBanner({
              ok: false,
              text: res.error || 'Lien de confirmation invalide ou expiré.',
            });
          }
        })
        .catch(() => {
          setEmailConfirmBanner({
            ok: false,
            text: 'Impossible de vérifier le lien de confirmation pour le moment.',
          });
        });
    }
  }, []);

  // Refresh saved cloud + relay rooms
  const refreshCloudRooms = useCallback(async (uid: string | null) => {
    const relayRooms = listMyRelayRooms();
    if (!uid) {
      setCloudRooms(relayRooms);
      return;
    }
    setLoadingCloudRooms(true);
    try {
      const list = await listMyCloudRooms(uid);
      const merged = new Map<string, CloudRoom>();
      for (const r of relayRooms) merged.set(r.code, r);
      for (const r of list) merged.set(r.code, r);
      setCloudRooms(Array.from(merged.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs));
    } catch {
      setCloudRooms(relayRooms);
    } finally {
      setLoadingCloudRooms(false);
    }
  }, []);

  useEffect(() => {
    if (authReady) {
      void refreshCloudRooms(user?.uid || null);
    }
  }, [authReady, user, refreshCloudRooms]);

  // Real-time listener for active Firestore cloud room
  useEffect(() => {
    if (!authReady || !user || mode !== 'cloud' || roomTransport !== 'firestore' || !activeRoomCode) return;

    const path = `rooms/${activeRoomCode}`;
    const unsubscribe = onSnapshot(
      doc(db, 'rooms', activeRoomCode),
      (snap) => {
        if (!snap.exists()) {
          setActiveRoom(null);
          setActiveRoomCode(null);
          setScreen('home');
          setErrorMsg('Cette partie a été supprimée.');
          return;
        }
        const room = mapRoomDoc(snap.id, snap.data());
        setActiveRoom(room);

        if (room.status === 'waiting') setScreen('lobby');
        else if (room.status === 'playing') setScreen('game');
        else if (room.status === 'paused') setScreen('paused');
        else if (room.status === 'finished') setScreen('summary');
      },
      (err) => {
        setErrorMsg(parseFriendlyFirestoreError(err));
        handleFirestoreError(err, OperationType.GET, path);
      },
    );

    return unsubscribe;
  }, [authReady, user, mode, roomTransport, activeRoomCode]);

  // Real-time polling + BroadcastChannel sync for active no-Google relay room
  useEffect(() => {
    if (mode !== 'cloud' || roomTransport !== 'relay' || !activeRoomCode) return;
    let cancelled = false;

    const syncOnce = async () => {
      const state = await pollRelayRoomState(activeRoomCode);
      if (cancelled || !state) return;
      setActiveRoom(state.room);
      setRelayRole(state.role);
      if (state.myUid) setRelayMyUid(state.myUid);
      setCloudSubmissions(state.submissions);
      setCloudMission(state.mission);
      if (screen !== 'map') {
        if (state.room.status === 'waiting') setScreen('lobby');
        else if (state.room.status === 'playing') setScreen('game');
        else if (state.room.status === 'paused') setScreen('paused');
        else if (state.room.status === 'finished') setScreen('summary');
      }
    };

    void syncOnce();
    const unsubBroadcast = subscribeRelayBroadcast(activeRoomCode, () => void syncOnce());
    const timer = window.setInterval(() => void syncOnce(), 1800);
    return () => {
      cancelled = true;
      unsubBroadcast();
      window.clearInterval(timer);
    };
  }, [mode, roomTransport, activeRoomCode, screen]);

  const myCloudRole: PartnerRole = useMemo(() => {
    if (roomTransport === 'relay') return relayRole;
    if (!activeRoom || !user) return 'host';
    return activeRoom.hostUid === user.uid ? 'host' : 'guest';
  }, [roomTransport, relayRole, activeRoom, user]);

  const extraStudioCards: GameCard[] = useMemo(() => {
    const seasonal: GameCard[] = seasonalPacks
      .filter((p) => p.enabled)
      .flatMap((p) =>
        p.cards.map((c, idx) => ({
          id: c.id,
          index: 100 + idx,
          chapterId: 'ch1' as const,
          chapterNumber: 6,
          chapterTitle: p.title,
          type: 'QUESTION' as const,
          prompt: c.prompt,
          hint: c.hint,
        })),
      );
    const customs: GameCard[] = customCards.map((c, idx) => ({
      id: c.id,
      index: 200 + idx,
      chapterId: 'ch1' as const,
      chapterNumber: 7,
      chapterTitle: c.isSurprise ? 'Carte surprise' : c.chapterTitle,
      type: 'QUESTION' as const,
      prompt: c.prompt,
      hint: c.hint,
    }));
    return [...seasonal, ...customs];
  }, [seasonalPacks, customCards]);

  const activeCloudDeck = useMemo(() => {
    if (!activeRoom) return [];
    const themeList =
      activeRoom.selectedThemeIds && activeRoom.selectedThemeIds.length > 0
        ? activeRoom.selectedThemeIds
        : activeRoom.selectedChapterIds;
    return [...resolveDeckFromThemes(themeList), ...extraStudioCards];
  }, [activeRoom, extraStudioCards]);

  const activeLocalDeck = useMemo(() => {
    if (!activeLocal) return [];
    return [...buildDeckFromChapters(activeLocal.selectedChapterIds), ...extraStudioCards];
  }, [activeLocal, extraStudioCards]);

  // Load caller's own submissions & mission note when entering a Firestore cloud room
  useEffect(() => {
    if (!user || mode !== 'cloud' || roomTransport !== 'firestore' || !activeRoomCode) return;
    let cancelled = false;

    const loadInitial = async () => {
      try {
        const [mine, mission] = await Promise.all([
          loadMySubmissions(activeRoomCode, user.uid),
          getMissionNote(activeRoomCode),
        ]);
        if (!cancelled) {
          setCloudSubmissions((prev) => ({ ...prev, ...mine }));
          setCloudMission(mission);
        }
      } catch {
        // Handled cleanly inside service error wrappers.
      }
    };
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [user, mode, roomTransport, activeRoomCode]);

  // Load partner's submission as soon as BOTH partners have submitted (Firestore only)
  useEffect(() => {
    if (!user || mode !== 'cloud' || roomTransport !== 'firestore' || !activeRoom) return;
    const partnerRole: PartnerRole = myCloudRole === 'host' ? 'guest' : 'host';
    const currentCard = activeCloudDeck[activeRoom.currentIndex];
    const shouldLoadIds = new Set<string>(activeRoom.revealedCardIds);

    if (currentCard && activeRoom.currentCardHostDone && activeRoom.currentCardGuestDone) {
      shouldLoadIds.add(currentCard.id);
    }

    const missingIds = Array.from(shouldLoadIds).filter(
      (cid) => !cloudSubmissions[makeSubmissionId(cid, partnerRole)],
    );
    if (missingIds.length === 0) return;

    let cancelled = false;
    const fetchMissing = async () => {
      const updates: Record<string, PartnerSubmission> = {};
      await Promise.all(
        missingIds.map(async (cid) => {
          try {
            const sub = await loadPartnerSubmissionForCard(activeRoom.code, cid, partnerRole);
            if (sub) {
              updates[makeSubmissionId(cid, partnerRole)] = sub;
            }
          } catch {
            // Partner doc may still be propagating.
          }
        }),
      );
      if (!cancelled && Object.keys(updates).length > 0) {
        setCloudSubmissions((prev) => ({ ...prev, ...updates }));
      }
    };
    void fetchMissing();
    return () => {
      cancelled = true;
    };
  }, [user, mode, activeRoom, activeCloudDeck, myCloudRole, cloudSubmissions]);

  // Play soft chime + award loyalty points + record health on simultaneous reveal
  useEffect(() => {
    if (screen !== 'game') return;
    if (mode === 'cloud' && activeRoom) {
      const card = activeCloudDeck[activeRoom.currentIndex];
      if (!card) return;
      const key = `cloud_${activeRoom.code}_${card.id}`;
      if (activeRoom.currentCardHostDone && activeRoom.currentCardGuestDone && prevRevealKeyRef.current !== key) {
        prevRevealKeyRef.current = key;
        if (soundEnabled) playSoftChime('reveal');
        triggerHaptic('flip', hapticsEnabled);
        recordCardHealthEvent({
          cardId: card.id,
          prompt: card.prompt,
          chapterTitle: card.chapterTitle,
          event: 'reveal',
        });
        grantPoints(POINT_VALUES.REVEAL_CARD, 'Carte révélée ensemble', 'revealedCardsTotal');
      }
    } else if (mode === 'local' && activeLocal) {
      const card = activeLocalDeck[activeLocal.currentIndex];
      if (!card) return;
      const both =
        Boolean(activeLocal.submissions[makeSubmissionId(card.id, 'host')]) &&
        Boolean(activeLocal.submissions[makeSubmissionId(card.id, 'guest')]);
      const key = `local_${activeLocal.id}_${card.id}`;
      if (both && prevRevealKeyRef.current !== key) {
        prevRevealKeyRef.current = key;
        if (soundEnabled) playSoftChime('reveal');
        triggerHaptic('flip', hapticsEnabled);
        recordCardHealthEvent({
          cardId: card.id,
          prompt: card.prompt,
          chapterTitle: card.chapterTitle,
          event: 'reveal',
        });
        grantPoints(POINT_VALUES.REVEAL_CARD, 'Carte révélée ensemble', 'revealedCardsTotal');
      }
    }
  }, [soundEnabled, hapticsEnabled, screen, mode, activeRoom, activeCloudDeck, activeLocal, activeLocalDeck, grantPoints]);

  // Personalization handler
  const handleChangePersonalPrefs = (next: PersonalPreferences) => {
    setPersonalPrefs(next);
    savePersonalPrefs(next);
  };

  // Calendar handlers
  const handleAddCalendarEvent = (
    draft: Omit<CoupleCalendarEvent, 'id' | 'completed' | 'createdAtMs'>,
  ) => {
    const ev: CoupleCalendarEvent = {
      ...draft,
      id: `ev_${Date.now()}`,
      completed: false,
      createdAtMs: Date.now(),
    };
    const next = [...calendarEvents, ev];
    setCalendarEvents(next);
    saveLocalCalendar(next);
    if (user) {
      void upsertCloudCalendarEvent(user.uid, ev, true).catch(() => {});
    }
    showPointsToast('Moment ajouté au calendrier');
  };

  const handleToggleCalendarComplete = (id: string) => {
    let targetEv: CoupleCalendarEvent | null = null;
    let newlyCompleted = false;
    const next = calendarEvents.map((ev) => {
      if (ev.id !== id) return ev;
      newlyCompleted = !ev.completed;
      targetEv = { ...ev, completed: !ev.completed };
      return targetEv;
    });
    setCalendarEvents(next);
    saveLocalCalendar(next);
    if (user && targetEv) {
      void upsertCloudCalendarEvent(user.uid, targetEv, false).catch(() => {});
    }
    if (newlyCompleted) {
      grantPoints(POINT_VALUES.CALENDAR_RITUAL, 'Rituel accompli', 'completedRituals');
    }
  };

  const handleDeleteCalendarEvent = (id: string) => {
    const next = calendarEvents.filter((ev) => ev.id !== id);
    setCalendarEvents(next);
    saveLocalCalendar(next);
    if (user) {
      void deleteCloudCalendarEvent(user.uid, id).catch(() => {});
    }
  };

  // Rewards redemption
  const handleRedeemReward = (rewardId: string): { ok: true } | { ok: false; reason: string } => {
    const res = redeemLoyaltyReward(loyalty, rewardId);
    if (!res.ok) return { ok: false, reason: res.reason };
    setLoyalty(res.next);
    saveLocalLoyalty(res.next);
    if (user) {
      void saveCloudLoyalty(user.uid, res.next).catch(() => {});
    }
    return { ok: true };
  };

  // Auth handlers
  const handleSignIn = async () => {
    setErrorMsg(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorMsg('Connexion Google interrompue. Veuillez réessayer.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    await signOut(auth);
    setActiveRoom(null);
    setActiveRoomCode(null);
    setCloudSubmissions({});
    setCloudMission(null);
    setScreen('home');
  };

  // Create real-time multiplayer room (2, 4, 6, or 8 even players via relay)
  const handleCreateCloudRoom = async (payload: CreateRoomPayload) => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const playerUid = user?.uid || getOrCreateGuestUid(activePlayer?.id || null);
      const created = await createRelayRoom({
        uid: playerUid,
        hostName: payload.hostName,
        selectedChapterIds: payload.chapters,
        selectedThemeIds: payload.themes,
        targetPlayers: payload.targetPlayers,
        avatarDataUrl: payload.avatarDataUrl,
        whatsappPhone: payload.whatsappPhone,
        email: activePlayer?.email || user?.email || '',
      });
      setRoomTransport('relay');
      setRelayRole('host');
      setRelayMyUid(playerUid);
      setMode('cloud');
      setCloudSubmissions({});
      setCloudMission(null);
      setActiveRoom(created.room);
      setActiveRoomCode(created.room.code);
      setScreen('lobby');
      void refreshCloudRooms(user?.uid || null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? parseFriendlyFirestoreError(err) : 'Impossible de créer le salon.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinCloudRoom = async (payload: JoinRoomPayload) => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const playerUid = user?.uid || getOrCreateGuestUid(activePlayer?.id || null);
      const joined = await joinRelayRoom({
        rawCode: payload.code,
        uid: playerUid,
        guestName: payload.guestName,
        avatarDataUrl: payload.avatarDataUrl,
        whatsappPhone: payload.whatsappPhone,
        email: activePlayer?.email || user?.email || '',
      });
      setRoomTransport('relay');
      setRelayRole(joined.role);
      setRelayMyUid(playerUid);
      setMode('cloud');
      setCloudSubmissions({});
      setCloudMission(null);
      setActiveRoom(joined.room);
      setActiveRoomCode(joined.room.code);
      setScreen(
        joined.room.status === 'waiting'
          ? 'lobby'
          : joined.room.status === 'paused'
            ? 'paused'
            : joined.room.status === 'finished'
              ? 'summary'
              : 'game',
      );
      if (window.location.search.includes('room=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      void refreshCloudRooms(user?.uid || null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : parseFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleStartCloudRoom = async () => {
    if (!activeRoom || myCloudRole !== 'host') return;
    setErrorMsg(null);
    setBusy(true);
    try {
      if (roomTransport === 'relay') {
        const res = await patchRelayRoom(activeRoom.code, {
          action: 'start',
          selectedChapterIds: activeRoom.selectedChapterIds,
          selectedThemeIds: activeRoom.selectedThemeIds,
        });
        setActiveRoom(res.room);
        setScreen('game');
      } else {
        await startCloudRoom(activeRoom.code, activeRoom.selectedChapterIds);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : parseFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAnswer = async (
    role: PartnerRole,
    text: string,
    passed: boolean,
    skipPenalty = false,
  ) => {
    setErrorMsg(null);
    if (mode === 'local' && activeLocal) {
      const card = activeLocalDeck[activeLocal.currentIndex];
      if (!card) return;
      const subId = makeSubmissionId(card.id, role);
      const nextSub: PartnerSubmission = {
        cardId: card.id,
        role,
        authorUid: role === 'host' ? 'local_host' : 'local_guest',
        text,
        passed,
        updatedAtMs: Date.now(),
      };
      const nextSubs = { ...activeLocal.submissions, [subId]: nextSub };
      const updatedSession: LocalSession = {
        ...activeLocal,
        submissions: nextSubs,
        updatedAtMs: Date.now(),
      };
      setActiveLocal(updatedSession);
      setLocalSessions(upsertLocalSession(updatedSession));

      const otherRole: PartnerRole = role === 'host' ? 'guest' : 'host';
      const bothDone = Boolean(nextSubs[makeSubmissionId(card.id, otherRole)]);
      if (!bothDone) {
        if (soundEnabled) playSoftChime('send');
        setLocalActiveRole(otherRole);
        setLocalHandoffPending(true);
      }
      return;
    }

    if (!activeRoom) return;
    if (passed) {
      if (skipPenalty) {
        showPointsToast('Passe gratuit utilisé (règle bonus 100 Questions)');
      } else {
        deductPassPoints();
      }
    }
    if (roomTransport === 'relay') {
      const card = activeCloudDeck[activeRoom.currentIndex];
      if (!card) return;
      setBusy(true);
      try {
        const res = await submitRelayAnswer({
          roomCode: activeRoom.code,
          cardId: card.id,
          text,
          passed,
        });
        setActiveRoom(res.room);
        setCloudSubmissions(res.submissions);
        if (soundEnabled) {
          const partnerDone = role === 'host' ? activeRoom.currentCardGuestDone : activeRoom.currentCardHostDone;
          if (!partnerDone) playSoftChime('send');
        }
      } catch (err) {
        // Offline queue strictly for already-started or paused games!
        if (activeRoom.status === 'playing' || activeRoom.status === 'paused') {
          try {
            enqueueOfflineAnswer({
              roomCode: activeRoom.code,
              cardId: card.id,
              text,
              passed,
              roomStatus: activeRoom.status,
            });
            setQueuedOfflineCount(loadOfflineQueue().length);
            const subId = makeSubmissionId(card.id, role);
            setCloudSubmissions((prev) => ({
              ...prev,
              [subId]: {
                cardId: card.id,
                role,
                authorUid: effectiveUid,
                text,
                passed,
                updatedAtMs: Date.now(),
              },
            }));
            showPointsToast('Réponse scellée hors ligne (sync au retour en ligne)');
          } catch {
            setErrorMsg(err instanceof Error ? err.message : 'Erreur d’envoi.');
          }
        } else {
          setErrorMsg(err instanceof Error ? err.message : 'Erreur d’envoi.');
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!user) return;
    const card = activeCloudDeck[activeRoom.currentIndex];
    if (!card) return;
    const subId = makeSubmissionId(card.id, role);
    const isNewSubmission = !cloudSubmissions[subId];

    setBusy(true);
    try {
      await submitCloudCardAnswer({
        room: activeRoom,
        role,
        uid: user.uid,
        cardId: card.id,
        rawText: text,
        passed,
        isNewSubmission,
      });
      setCloudSubmissions((prev) => ({
        ...prev,
        [subId]: {
          cardId: card.id,
          role,
          authorUid: user.uid,
          text,
          passed,
          updatedAtMs: Date.now(),
        },
      }));
      if (soundEnabled) {
        const partnerDone = role === 'host' ? activeRoom.currentCardGuestDone : activeRoom.currentCardHostDone;
        if (!partnerDone) playSoftChime('send');
      }
    } catch (err) {
      setErrorMsg(parseFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleJumpToCardIndex = async (target: number) => {
    setErrorMsg(null);
    if (mode === 'local' && activeLocal) {
      if (target < 0 || target >= activeLocalDeck.length) return;
      const updated: LocalSession = { ...activeLocal, currentIndex: target };
      setActiveLocal(updated);
      setLocalSessions(upsertLocalSession(updated));
      if (soundEnabled) playSoftChime('turn');
      return;
    }
    if (!activeRoom || target < 0 || target >= activeCloudDeck.length) return;
    if (roomTransport === 'relay') {
      setBusy(true);
      try {
        const res = await patchRelayRoom(activeRoom.code, {
          action: 'navigate',
          targetIndex: target,
        });
        setActiveRoom(res.room);
        setCloudSubmissions(res.submissions);
        if (soundEnabled) playSoftChime('turn');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Erreur de navigation.');
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!user) return;
    const targetCard = activeCloudDeck[target];
    if (!targetCard) return;
    try {
      await navigateCloudCard({
        roomCode: activeRoom.code,
        targetIndex: target,
        targetCardId: targetCard.id,
        hasHostSub: Boolean(cloudSubmissions[makeSubmissionId(targetCard.id, 'host')]),
        hasGuestSub: Boolean(cloudSubmissions[makeSubmissionId(targetCard.id, 'guest')]),
      });
      if (soundEnabled) playSoftChime('turn');
    } catch (err) {
      setErrorMsg(parseFriendlyFirestoreError(err));
    }
  };

  const handleNavigateCard = async (direction: 'prev' | 'next') => {
    setErrorMsg(null);
    if (mode === 'local' && activeLocal) {
      const target =
        direction === 'next'
          ? nextCardIndex(activeLocal.currentIndex, activeLocalDeck.length)
          : prevCardIndex(activeLocal.currentIndex);
      if (target === null) return;
      const updated: LocalSession = { ...activeLocal, currentIndex: target };
      setActiveLocal(updated);
      setLocalSessions(upsertLocalSession(updated));
      const nextCard = activeLocalDeck[target];
      const hostHas = Boolean(updated.submissions[makeSubmissionId(nextCard.id, 'host')]);
      const guestHas = Boolean(updated.submissions[makeSubmissionId(nextCard.id, 'guest')]);
      setLocalActiveRole(hostHas && !guestHas ? 'guest' : 'host');
      setLocalHandoffPending(false);
      if (soundEnabled) playSoftChime('turn');
      return;
    }

    if (!activeRoom) return;
    const target =
      direction === 'next'
        ? nextCardIndex(activeRoom.currentIndex, activeCloudDeck.length)
        : prevCardIndex(activeRoom.currentIndex);
    if (target === null) return;

    if (roomTransport === 'relay') {
      setBusy(true);
      try {
        const res = await patchRelayRoom(activeRoom.code, {
          action: 'navigate',
          targetIndex: target,
        });
        setActiveRoom(res.room);
        setCloudSubmissions(res.submissions);
        if (soundEnabled) playSoftChime('turn');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Erreur de navigation.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!user) return;
    const targetCard = activeCloudDeck[target];
    if (!targetCard) return;

    const myHas = Boolean(cloudSubmissions[makeSubmissionId(targetCard.id, myCloudRole)]);
    const partnerRole: PartnerRole = myCloudRole === 'host' ? 'guest' : 'host';
    const isRevealed = activeRoom.revealedCardIds.includes(targetCard.id);
    const partnerHas = isRevealed || Boolean(cloudSubmissions[makeSubmissionId(targetCard.id, partnerRole)]);

    setBusy(true);
    try {
      await navigateCloudCard({
        roomCode: activeRoom.code,
        targetIndex: target,
        targetCardId: targetCard.id,
        hasHostSub: myCloudRole === 'host' ? myHas : partnerHas,
        hasGuestSub: myCloudRole === 'guest' ? myHas : partnerHas,
      });
      if (soundEnabled) playSoftChime('turn');
    } catch (err) {
      setErrorMsg(parseFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSetStatus = async (status: 'playing' | 'paused' | 'finished') => {
    setErrorMsg(null);
    if (mode === 'local' && activeLocal) {
      const updated: LocalSession = { ...activeLocal, status };
      setActiveLocal(updated);
      setLocalSessions(upsertLocalSession(updated));
      setScreen(status === 'paused' ? 'paused' : status === 'finished' ? 'summary' : 'game');
      return;
    }
    if (!activeRoom) return;
    setBusy(true);
    try {
      if (roomTransport === 'relay') {
        const res = await patchRelayRoom(activeRoom.code, { action: 'status', status });
        setActiveRoom(res.room);
        setScreen(status === 'paused' ? 'paused' : status === 'finished' ? 'summary' : 'game');
        void refreshCloudRooms(user?.uid || null);
      } else {
        await setCloudRoomStatus(activeRoom.code, status);
        if (user) void refreshCloudRooms(user.uid);
      }
    } catch (err) {
      setErrorMsg(parseFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMission = async (text: string) => {
    if (mode === 'local' && activeLocal) {
      const updated: LocalSession = { ...activeLocal, missionText: text };
      setActiveLocal(updated);
      setLocalSessions(upsertLocalSession(updated));
      grantPoints(POINT_VALUES.SAVE_MISSION, 'Mission 7 jours enregistrée', 'missionsSaved');
      return;
    }
    if (!activeRoom) return;
    setSavingMission(true);
    try {
      const authorName = myCloudRole === 'host' ? activeRoom.hostName : activeRoom.guestName || 'Partenaire';
      if (roomTransport === 'relay') {
        const playerUid = getOrCreateGuestUid(activePlayer?.id || null);
        const saved = await saveRelayMission({
          roomCode: activeRoom.code,
          text,
          authorUid: playerUid,
          authorName,
        });
        setCloudMission(saved);
        grantPoints(POINT_VALUES.SAVE_MISSION, 'Mission 7 jours enregistrée', 'missionsSaved');
      } else if (user) {
        const saved = await saveMissionNote({
          roomCode: activeRoom.code,
          text,
          authorUid: user.uid,
          authorName,
          exists: Boolean(cloudMission),
        });
        setCloudMission(saved);
        grantPoints(POINT_VALUES.SAVE_MISSION, 'Mission 7 jours enregistrée', 'missionsSaved');
      }
    } catch (err) {
      setErrorMsg(parseFriendlyFirestoreError(err));
    } finally {
      setSavingMission(false);
    }
  };

  // Legacy local helper removed from primary launch — directs cleanly to creating a multiplayer room
  const handleRedirectToCreateRoom = () => {
    setHomeTab('create_cloud');
    setScreen('home');
    setTimeout(() => {
      document.getElementById('demarrer')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  // History actions
  const handleOpenCloudRoom = (room: CloudRoom) => {
    const relayEntry = getStoredRoomToken(room.code);
    setRoomTransport(relayEntry ? 'relay' : 'firestore');
    if (relayEntry) setRelayRole(relayEntry.role);
    setMode('cloud');
    setCloudSubmissions({});
    setCloudMission(null);
    setActiveRoom(room);
    setActiveRoomCode(room.code);
    setErrorMsg(null);
    setScreen(
      room.status === 'waiting'
        ? 'lobby'
        : room.status === 'paused'
          ? 'paused'
          : room.status === 'finished'
            ? 'summary'
            : 'game',
    );
  };

  const handleDeleteCloudRoom = async (code: string) => {
    try {
      const relayEntry = getStoredRoomToken(code);
      if (relayEntry) {
        await deleteRelayRoom(code);
      } else if (user) {
        await deleteCloudRoom(code);
      }
      if (activeRoomCode === code) {
        setActiveRoom(null);
        setActiveRoomCode(null);
      }
      void refreshCloudRooms(user?.uid || null);
    } catch (err) {
      setErrorMsg(parseFriendlyFirestoreError(err));
    }
  };

  const handleOpenLocalSession = (session: LocalSession) => {
    setMode('local');
    setActiveLocal(session);
    setLocalActiveRole('host');
    setLocalHandoffPending(false);
    setErrorMsg(null);
    setScreen(session.status === 'finished' ? 'summary' : session.status === 'paused' ? 'paused' : 'game');
  };

  const handleDeleteLocalSession = (id: string) => {
    setLocalSessions(deleteLocalSession(id));
    if (activeLocal?.id === id) {
      setActiveLocal(null);
    }
  };

  // Navigation helpers
  const goHome = () => {
    setErrorMsg(null);
    setConnectOpen(false);
    setActiveRoomCode(null);
    setActiveRoom(null);
    setActivePlayer(getActivePlayerSpace());
    setScreen('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goPlayer = () => {
    setErrorMsg(null);
    setActivePlayer(getActivePlayerSpace());
    setScreen('player');
  };

  const goDiscovery = () => {
    setErrorMsg(null);
    setActivePlayer(getActivePlayerSpace());
    setScreen('discovery');
  };

  const handleOpenMatchedRoom = (room: CloudRoom, role: PartnerRole, token: string) => {
    saveStoredRoomToken(room.code, { token, role, room });
    setRoomTransport('relay');
    setRelayRole(role);
    setMode('cloud');
    setCloudSubmissions({});
    setCloudMission(null);
    setActiveRoom(room);
    setActiveRoomCode(room.code);
    setErrorMsg(null);
    setScreen(
      room.status === 'waiting'
        ? 'lobby'
        : room.status === 'paused'
          ? 'paused'
          : room.status === 'finished'
            ? 'summary'
            : 'game',
    );
    void refreshCloudRooms(user?.uid || null);
  };

  const goCalendar = () => {
    setErrorMsg(null);
    setScreen('calendar');
  };

  const goRewards = () => {
    setErrorMsg(null);
    setScreen('rewards');
  };

  const goHistory = () => {
    setErrorMsg(null);
    if (user) void refreshCloudRooms(user.uid);
    setScreen('history');
  };

  const handleFooterCopyrightClick = () => {
    const now = Date.now();
    if (now - footerTapRef.current.lastMs > 1500) {
      footerTapRef.current = { count: 1, lastMs: now };
    } else {
      const nextCount = footerTapRef.current.count + 1;
      if (nextCount >= 3) {
        footerTapRef.current = { count: 0, lastMs: 0 };
        setErrorMsg(null);
        setScreen('admin');
      } else {
        footerTapRef.current = { count: nextCount, lastMs: now };
      }
    }
  };

  const goMap = () => {
    setErrorMsg(null);
    setScreen('map');
    startLocationWatch();
  };

  const handleMinigameAction = async (
    payload:
      | { action: 'open'; kind: BoardGameKind }
      | { action: 'close' }
      | { action: 'ludo_reset' }
      | { action: 'ludo_roll' }
      | { action: 'ludo_move'; tokenIndex: number }
      | { action: 'tod_intensity'; intensity: 'doux' | 'complice' | 'intense_18' }
      | { action: 'tod_draw'; kind?: 'truth' | 'dare' }
      | { action: 'quiz_next' }
      | { action: 'quiz_vote'; option: string },
  ) => {
    if (!activeRoom || roomTransport !== 'relay') return;
    if (payload.action === 'close') setBoardGamesOpen(false);
    try {
      const updated = await sendMinigameAction(activeRoom.code, payload);
      setActiveRoom(updated);
    } catch {
      // ignore transient poll race
    }
  };

  const handleOpenNotificationRoom = (roomCode: string) => {
    const found = cloudRooms.find((r) => r.code === roomCode);
    if (found) {
      handleOpenCloudRoom(found);
    }
  };

  const handlePrimaryHeaderAction = () => {
    if (screen === 'game' || screen === 'lobby' || screen === 'paused') {
      goHome();
    } else {
      handleRedirectToCreateRoom();
    }
  };

  const savedTotalCount = cloudRooms.length + localSessions.length;

  const activeCard =
    mode === 'local'
      ? activeLocalDeck[activeLocal?.currentIndex || 0]
      : activeCloudDeck[activeRoom?.currentIndex || 0];

  const activeHostSub = activeCard
    ? mode === 'local'
      ? activeLocal?.submissions[makeSubmissionId(activeCard.id, 'host')]
      : cloudSubmissions[makeSubmissionId(activeCard.id, 'host')]
    : undefined;

  const activeGuestSub = activeCard
    ? mode === 'local'
      ? activeLocal?.submissions[makeSubmissionId(activeCard.id, 'guest')]
      : cloudSubmissions[makeSubmissionId(activeCard.id, 'guest')]
    : undefined;

  const currentRoomCode = mode === 'local' ? activeLocal?.code || 'LOCAL' : activeRoom?.code || '';
  const currentMyName =
    mode === 'local'
      ? localActiveRole === 'host'
        ? activeLocal?.hostName || 'Partenaire 1'
        : activeLocal?.guestName || 'Partenaire 2'
      : myCloudRole === 'host'
        ? activeRoom?.hostName || 'Partenaire 1'
        : activeRoom?.guestName || 'Partenaire 2';
  const currentMyUid = user?.uid || (mode === 'local' ? `local_${localActiveRole}` : 'guest');

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1E1821]">
      <Header
        screen={screen}
        onNavigateHome={goHome}
        onNavigatePlayer={goPlayer}
        onNavigateDiscovery={goDiscovery}
        onNavigateMap={goMap}
        onNavigateCalendar={goCalendar}
        onNavigateRewards={goRewards}
        onNavigateHistory={goHistory}
        onPrimaryAction={handlePrimaryHeaderAction}
        primaryLabel={screen === 'game' || screen === 'lobby' || screen === 'paused' ? 'Quitter' : 'Inviter'}
        historyCount={savedTotalCount}
        loyaltyPoints={loyalty.points}
        activePlayerPseudo={activePlayer?.pseudo || null}
        notifications={appNotifications}
        unreadNotifications={unreadNotifications}
        onMarkNotificationsRead={() => {
          setUnreadNotifications(0);
          setAppNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
          void markAllNotificationsRead(effectiveUid);
        }}
        onOpenNotificationRoom={handleOpenNotificationRoom}
        themeId={themeId}
        onChangeTheme={(next) => {
          setThemeId(next);
          applyAppTheme(next);
        }}
        onEnablePrivacy={
          publicConfig.privacyEnabled !== false ? () => setPrivacyActive(true) : undefined
        }
      />

      <LiveEncryptedTicker
        enabled={publicConfig.tickerEnabled !== false}
        label={publicConfig.tickerLabel}
        snapshot={tickerSnapshot}
      />

      <FestiveOverlay
        active={isFestiveActive(publicConfig)}
        intensity={publicConfig.festiveIntensity}
      />

      <main className="flex-1">
        {emailConfirmBanner && (
          <div className="max-w-3xl mx-auto px-4 pt-4">
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-3 border ${
                emailConfirmBanner.ok
                  ? 'bg-[#EAF3EE] border-[#C5DBD0] text-[#2E5A46]'
                  : 'bg-[#FDF2F2] border-[#EBCBCB] text-[#8E1C2E]'
              }`}
            >
              <span>{emailConfirmBanner.text}</span>
              <button
                type="button"
                onClick={() => setEmailConfirmBanner(null)}
                className="text-xs font-medium underline shrink-0"
              >
                Fermer
              </button>
            </div>
          </div>
        )}
        {screen === 'home' && (
          <HomeView
            authReady={authReady}
            userDisplayName={user?.displayName || null}
            userEmail={user?.email || null}
            isSignedIn={Boolean(user)}
            authBusy={authBusy}
            initialJoinCode={initialJoinCode}
            initialTab={homeTab}
            busy={busy}
            errorMsg={errorMsg}
            personalPrefs={personalPrefs}
            loyalty={loyalty}
            publicConfig={publicConfig}
            activePlayerPseudo={activePlayer?.pseudo || null}
            activePlayerAvatar={activePlayer?.avatarDataUrl || null}
            activePlayerWhatsApp={activePlayer?.whatsappPhone || ''}
            onChangePersonalPrefs={handleChangePersonalPrefs}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onCreateCloudRoom={handleCreateCloudRoom}
            onJoinCloudRoom={handleJoinCloudRoom}
            onOpenHistory={goHistory}
            onOpenCalendar={goCalendar}
            onOpenRewards={goRewards}
            onOpenStressRelief={() => setStressOpen(true)}
            onOpenPlayerSpace={goPlayer}
            onOpenMap={goMap}
            onOpenStudioTab={(tab) => {
              setStudioTab(tab);
              setStudioOpen(true);
            }}
            onOpenRepairMode={() => setRepairOpen(true)}
            dailyCapsule={getDailyCapsule()}
            capsuleAnsweredToday={capsuleAnswers.some((a) => a.dateIso === getTodayIsoDate())}
            memoriesCount={memories.length}
            customCardsCount={customCards.length}
            seasonalPacks={seasonalPacks}
            savedCount={savedTotalCount}
          />
        )}

        {screen === 'map' && (
          <MapView
            players={mapPlayers}
            viewerId={effectiveUid}
            viewerAuthorized={viewerMapAuthorized}
            geoStatus={geoStatus}
            roomCode={activeRoomCode}
            onRequestLocation={startLocationWatch}
            onBackHome={activeRoom ? () => setScreen(activeRoom.status === 'waiting' ? 'lobby' : activeRoom.status === 'paused' ? 'paused' : 'game') : goHome}
          />
        )}

        {screen === 'player' && (
          <PlayerSpaceView
            activePlayer={activePlayer}
            loyalty={loyalty}
            googleEmail={user?.email || null}
            onGoogleSignIn={handleSignIn}
            onPlayerChanged={setActivePlayer}
            onQuickPlayDuo={handleRedirectToCreateRoom}
            onOpenCalendar={goCalendar}
            onOpenRewards={goRewards}
            onOpenDiscovery={goDiscovery}
            onOpenMap={goMap}
            onEnablePrivacy={() => setPrivacyActive(true)}
            onBackHome={goHome}
          />
        )}

        {screen === 'discovery' && (
          <DiscoveryView
            loyalty={loyalty}
            personalPrefs={personalPrefs}
            activePlayer={activePlayer}
            onOpenMatchedRoom={handleOpenMatchedRoom}
            onOpenPlayerSpace={goPlayer}
            onOpenRewards={goRewards}
            onOpenStressRelief={() => setStressOpen(true)}
            onOpenCalendar={goCalendar}
            onBackHome={goHome}
          />
        )}

        {screen === 'history' && (
          <HistoryView
            isSignedIn={Boolean(user) || cloudRooms.length > 0}
            cloudRooms={cloudRooms}
            localSessions={localSessions}
            loadingCloud={loadingCloudRooms}
            onOpenCloudRoom={handleOpenCloudRoom}
            onDeleteCloudRoom={handleDeleteCloudRoom}
            onOpenLocalSession={handleOpenLocalSession}
            onDeleteLocalSession={handleDeleteLocalSession}
            onBackHome={goHome}
          />
        )}

        {screen === 'calendar' && (
          <CalendarView
            events={calendarEvents}
            onAddEvent={handleAddCalendarEvent}
            onToggleComplete={handleToggleCalendarComplete}
            onDeleteEvent={handleDeleteCalendarEvent}
            onBackHome={goHome}
          />
        )}

        {screen === 'rewards' && (
          <RewardsView
            loyalty={loyalty}
            multiplier={publicConfig.loyaltyMultiplier}
            onRedeem={handleRedeemReward}
            onOpenStressRelief={() => setStressOpen(true)}
            onOpenCalendar={goCalendar}
            onOpenDiscovery={goDiscovery}
            onBackHome={goHome}
            jokerAvailable={studioMeta.jokerUsedMonth !== getTodayIsoDate().slice(0, 7)}
            selectedCardBackId={studioMeta.selectedCardBackId}
            onSelectCardBack={(id: CardBackStyle['id']) => {
              const nextMeta: StudioMetaState = { ...studioMeta, selectedCardBackId: id };
              setStudioMeta(nextMeta);
              saveStudioMeta(nextMeta);
              showPointsToast('Habillage des cartes mis à jour');
            }}
            hapticsEnabled={hapticsEnabled}
            onToggleHaptics={() => {
              const next = !hapticsEnabled;
              setHapticsEnabled(next);
              saveHapticsEnabled(next);
              if (next) triggerHaptic('tap', true);
            }}
            memoriesCount={memories.length}
            repairsCount={repairs.length}
          />
        )}

        {screen === 'admin' && (
          <AdminView
            userEmail={user?.email || null}
            isSignedIn={Boolean(user)}
            authBusy={authBusy}
            publicConfig={publicConfig}
            onSignIn={handleSignIn}
            onPublicConfigUpdated={setPublicConfig}
            onSeasonalPacksUpdated={setSeasonalPacks}
            onBackHome={goHome}
          />
        )}

        {screen === 'lobby' && activeRoom && (
          <LobbyView
            room={activeRoom}
            role={myCloudRole}
            busy={busy}
            errorMsg={errorMsg}
            onStart={handleStartCloudRoom}
            onLeave={goHome}
            onOpenConnect={() => setConnectOpen(true)}
            onOpenBoardGames={publicConfig.boardGamesEnabled !== false ? () => {
              setBoardGamesOpen(true);
              void handleMinigameAction({ action: 'open', kind: 'ludo' });
            } : undefined}
            onOpenMap={goMap}
          />
        )}

        {screen === 'game' && (mode === 'local' ? activeLocal : activeRoom) && (
          <GameView
            mode={mode}
            deck={mode === 'local' ? activeLocalDeck : activeCloudDeck}
            currentIndex={mode === 'local' ? activeLocal!.currentIndex : activeRoom!.currentIndex}
            hostName={mode === 'local' ? activeLocal!.hostName : activeRoom!.hostName}
            guestName={
              mode === 'local'
                ? activeLocal!.guestName
                : activeRoom!.guestName || 'Partenaire 2'
            }
            participants={mode === 'cloud' ? activeRoom?.participants || [] : []}
            targetPlayers={mode === 'cloud' ? activeRoom?.targetPlayers || 2 : 2}
            allSubmissions={mode === 'cloud' ? cloudSubmissions : activeLocal?.submissions || {}}
            isRevealedRoomCard={Boolean(activeRoom && activeCard && activeRoom.revealedCardIds.includes(activeCard.id))}
            myUid={effectiveUid}
            myRole={myCloudRole}
            activeLocalRole={localActiveRole}
            localHandoffPending={localHandoffPending}
            hostSubmission={activeHostSub}
            guestSubmission={activeGuestSub}
            hostDoneFlag={
              mode === 'local' ? Boolean(activeHostSub) : activeRoom!.currentCardHostDone
            }
            guestDoneFlag={
              mode === 'local' ? Boolean(activeGuestSub) : activeRoom!.currentCardGuestDone
            }
            soundEnabled={soundEnabled}
            hapticsEnabled={hapticsEnabled}
            busy={busy}
            errorMsg={errorMsg}
            personalPrefs={personalPrefs}
            offlineSavedForCard={Boolean(activeRoom && activeCard && loadOfflineQueue().some((q) => q.roomCode === activeRoom.code && q.cardId === activeCard.id))}
            queuedOfflineCount={queuedOfflineCount}
            cardBackStyle={getCardBackById(studioMeta.selectedCardBackId, loyalty.points)}
            pinnedCardIds={memories.map((m) => m.cardId)}
            onToggleSound={() => setSoundEnabled((prev) => !prev)}
            onOpenConnect={() => setConnectOpen(true)}
            onOpenStressRelief={() => setStressOpen(true)}
            onOpenRepairMode={() => setRepairOpen(true)}
            onOpenCustomCard={() => {
              setStudioTab('custom_cards');
              setStudioOpen(true);
            }}
            onPinMemory={(card, hostText, guestText) => {
              const next = saveCoupleMemory({
                id: `mem_${Date.now().toString(36)}`,
                cardId: card.id,
                prompt: card.prompt,
                chapterTitle: card.chapterTitle,
                hostName: mode === 'local' ? activeLocal?.hostName || 'Partenaire 1' : activeRoom?.hostName || 'Partenaire 1',
                guestName: mode === 'local' ? activeLocal?.guestName || 'Partenaire 2' : activeRoom?.guestName || 'Partenaire 2',
                hostText,
                guestText,
                pinnedAtMs: Date.now(),
              });
              setMemories(next);
              showPointsToast('Souvenir épinglé dans votre journal');
            }}
            onRecordCardHealth={(card, event) => {
              recordCardHealthEvent({
                cardId: card.id,
                prompt: card.prompt,
                chapterTitle: card.chapterTitle,
                event,
              });
            }}
            onBonusPoints={(pts, label) => grantPoints(pts, label)}
            onOpenBoardGames={publicConfig.boardGamesEnabled !== false ? () => {
              setBoardGamesOpen(true);
              void handleMinigameAction({ action: 'open', kind: 'ludo' });
            } : undefined}
            onOpenMap={goMap}
            onSelectMood={(moodId) => {
              if (activeRoom && roomTransport === 'relay') {
                void patchRelayRoom(activeRoom.code, { action: 'update_profile', mood: moodId });
              }
            }}
            onSubmitAnswer={handleSubmitAnswer}
            onConfirmLocalHandoff={() => setLocalHandoffPending(false)}
            onPrev={() => handleNavigateCard('prev')}
            onNext={() => handleNavigateCard('next')}
            onJumpToIndex={(idx) => void handleJumpToCardIndex(idx)}
            onPause={() => handleSetStatus('paused')}
            onFinish={() => handleSetStatus('finished')}
          />
        )}

        {screen === 'paused' && (
          <PausedView
            roomCode={activeRoom?.code}
            partnerName={
              activeRoom
                ? activeRoom.participants?.find((p) => p.uid !== effectiveUid)?.name ||
                  (myCloudRole === 'host' ? activeRoom.guestName : activeRoom.hostName)
                : null
            }
            partnerWhatsApp={
              activeRoom?.participants?.find((p) => p.uid !== effectiveUid)?.whatsappPhone || ''
            }
            busy={busy}
            onResume={() => handleSetStatus('playing')}
            onFinish={() => handleSetStatus('finished')}
            onOpenStressRelief={() => setStressOpen(true)}
            onOpenBoardGames={publicConfig.boardGamesEnabled !== false ? () => {
              setBoardGamesOpen(true);
              void handleMinigameAction({ action: 'open', kind: 'ludo' });
            } : undefined}
            onOpenMap={goMap}
          />
        )}

        {screen === 'summary' && (mode === 'local' ? activeLocal : activeRoom) && (
          <SummaryView
            roomCode={mode === 'local' ? activeLocal!.code : activeRoom!.code}
            hostName={mode === 'local' ? activeLocal!.hostName : activeRoom!.hostName}
            guestName={
              mode === 'local'
                ? activeLocal!.guestName
                : activeRoom!.guestName || 'Partenaire 2'
            }
            deck={mode === 'local' ? activeLocalDeck : activeCloudDeck}
            submissions={mode === 'local' ? activeLocal!.submissions : cloudSubmissions}
            missionText={mode === 'local' ? activeLocal!.missionText : cloudMission?.text || ''}
            onSaveMission={handleSaveMission}
            onClose={goHome}
            savingMission={savingMission}
            personalPrefs={personalPrefs}
            onOpenRewards={goRewards}
            onOpenCalendar={goCalendar}
            pinnedCardIds={memories.map((m) => m.cardId)}
            onPinMemory={(card, hostText, guestText) => {
              const next = saveCoupleMemory({
                id: `mem_${Date.now().toString(36)}`,
                cardId: card.id,
                prompt: card.prompt,
                chapterTitle: card.chapterTitle,
                hostName: mode === 'local' ? activeLocal?.hostName || 'Partenaire 1' : activeRoom?.hostName || 'Partenaire 1',
                guestName: mode === 'local' ? activeLocal?.guestName || 'Partenaire 2' : activeRoom?.guestName || 'Partenaire 2',
                hostText,
                guestText,
                pinnedAtMs: Date.now(),
              });
              setMemories(next);
              showPointsToast('Souvenir épinglé dans votre journal');
            }}
            onAddToCalendar={(title, note) => {
              handleAddCalendarEvent({
                title,
                date: getTodayIsoDate(),
                time: '20:30',
                category: 'defi',
                note,
                reminderMinutes: 30,
              });
            }}
          />
        )}
      </main>

      <footer className="border-t border-[#E6DFD5] bg-[#FAF8F5] pb-16 md:pb-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6A5F69]">
          <span className="font-serif text-base text-[#1E1821]">Retrouvons-nous</span>
          <span>
            Espace privé pour tous les couples ·{' '}
            <span
              onClick={handleFooterCopyrightClick}
              className="cursor-default select-none"
            >
              © {new Date().getFullYear()}
            </span>
          </span>
        </div>
      </footer>

      {/* Mobile Bottom Nav (compact, <= 60px) */}
      {screen !== 'game' && (
        <nav
          aria-label="Navigation mobile"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-sm border-t border-[#E6DFD5] h-[58px] grid grid-cols-5 pb-safe"
        >
          <button
            type="button"
            onClick={goHome}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              screen === 'home' ? 'text-[#7C223D]' : 'text-[#6A5F69]'
            }`}
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>Accueil</span>
          </button>
          <button
            type="button"
            onClick={goPlayer}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              screen === 'player' ? 'text-[#7C223D]' : 'text-[#6A5F69]'
            }`}
          >
            <UserIcon className="w-4 h-4" aria-hidden="true" />
            <span>Joueur</span>
          </button>
          <button
            type="button"
            onClick={goCalendar}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              screen === 'calendar' ? 'text-[#7C223D]' : 'text-[#6A5F69]'
            }`}
          >
            <Calendar className="w-4 h-4" aria-hidden="true" />
            <span>Calendrier</span>
          </button>
          <button
            type="button"
            onClick={goRewards}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              screen === 'rewards' ? 'text-[#B88A44]' : 'text-[#6A5F69]'
            }`}
          >
            <Award className="w-4 h-4" aria-hidden="true" />
            <span>Fidélité</span>
          </button>
          <button
            type="button"
            onClick={goHistory}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              screen === 'history' ? 'text-[#7C223D]' : 'text-[#6A5F69]'
            }`}
          >
            <Clock className="w-4 h-4" aria-hidden="true" />
            <span>Historique</span>
          </button>
        </nav>
      )}

      {/* Real-time Connect Drawer (Chat / Photos / HD Video / Encrypted WhatsApp) */}
      {(screen === 'game' || screen === 'lobby' || screen === 'paused') && currentRoomCode && (
        <ConnectDrawer
          open={connectOpen}
          mode={mode === 'cloud' && roomTransport === 'firestore' ? 'cloud' : 'local'}
          roomTransport={roomTransport}
          roomCode={currentRoomCode}
          myUid={effectiveUid}
          myName={currentMyName}
          myRole={mode === 'local' ? localActiveRole : myCloudRole}
          publicConfig={publicConfig}
          onClose={() => setConnectOpen(false)}
          onEarnedPoints={(kind) => {
            if (kind === 'photo') {
              grantPoints(POINT_VALUES.CHAT_PHOTO, 'Photo partagée');
            } else {
              grantPoints(POINT_VALUES.VIDEO_CALL, 'Appel vidéo HD complice');
            }
          }}
        />
      )}

      {/* Board Games Pause Arcade (Ludo Royal, Action ou Vérité, Découverte Express) */}
      {activeRoom && (
        <BoardGamesModal
          open={boardGamesOpen}
          roomCode={activeRoom.code}
          myUid={effectiveUid}
          participants={
            activeRoom.participants && activeRoom.participants.length > 0
              ? activeRoom.participants.map((p) => ({ uid: p.uid, name: p.name }))
              : [
                  { uid: activeRoom.hostUid, name: activeRoom.hostName },
                  ...(activeRoom.guestUid && activeRoom.guestName
                    ? [{ uid: activeRoom.guestUid, name: activeRoom.guestName }]
                    : []),
                ]
          }
          boardGame={activeRoom.minigame}
          soundEnabled={soundEnabled}
          onBonusPoints={(label) => grantPoints(10, label)}
          onAction={(payload) => void handleMinigameAction(payload)}
          onResumeQuestions={() => {
            setBoardGamesOpen(false);
            if (activeRoom.status === 'paused') void handleSetStatus('playing');
          }}
        />
      )}

      {/* Guided Anti-Stress Breathing & Mini-Challenge Modal */}
      <StressReliefModal
        open={stressOpen}
        onClose={() => setStressOpen(false)}
        onComplete={() => grantPoints(POINT_VALUES.BREATHING_SESSION, 'Pause détente', 'breathingSessions')}
      />

      {/* Quick 3-Step Conflict Repair Modal */}
      <RepairModeModal
        open={repairOpen}
        soundEnabled={soundEnabled}
        onClose={() => setRepairOpen(false)}
        onComplete={(entry) => {
          const next = saveRepairEntry(entry);
          setRepairs(next);
          grantPoints(15, 'Réparation apaisée');
        }}
      />

      {/* Studio Hub Modal (Capsule du jour, Souvenirs scellés, Cartes perso, Journal Réparation) */}
      <StudioHubModal
        open={studioOpen}
        initialTab={studioTab}
        memories={memories}
        capsuleAnswers={capsuleAnswers}
        customCards={customCards}
        repairs={repairs}
        playerName={effectiveName}
        onMemoriesChange={setMemories}
        onCapsuleAnswersChange={setCapsuleAnswers}
        onCustomCardsChange={setCustomCards}
        onOpenRepairMode={() => {
          setStudioOpen(false);
          setRepairOpen(true);
        }}
        onCapsuleReward={() => grantPoints(10, 'Capsule du jour')}
        onClose={() => setStudioOpen(false)}
      />

      {/* Discreet Intimate Mode Blur & Optional 4-digit PIN Overlay */}
      <PrivacyOverlay
        active={privacyActive}
        onUnlock={() => setPrivacyActive(false)}
      />

      {/* Loyalty Points Toast */}
      {pointsToast && (
        <div
          role="status"
          className="fixed bottom-16 md:bottom-6 right-4 z-40 inline-flex items-center gap-2 rounded-xl bg-[#1E1821] text-[#FAF8F5] px-4 py-2.5 text-xs sm:text-sm font-medium shadow-lg"
        >
          <Sparkles className="w-4 h-4 text-[#E3BE7A]" aria-hidden="true" />
          <span>{pointsToast}</span>
        </div>
      )}

      <OfflineBanner />
    </div>
  );
}
