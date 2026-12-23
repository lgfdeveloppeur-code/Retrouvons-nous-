import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Send,
  ShieldCheck,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { buildWhatsAppUrl, isValidWhatsAppPhone, sanitizeWhatsAppDigits } from '../game/calendar';
import { parseTimestampMs, type PartnerRole, type SessionMode } from '../game/rules';
import { compressImageToDataUrl, decryptContactPayload } from '../lib/crypto';
import {
  buildMessagesQuery,
  createEncryptedWhatsAppRequest,
  loadLocalChat,
  loadLocalWhatsAppRequests,
  loadRoomWhatsAppRequests,
  saveLocalChat,
  sendCloudChatMessage,
  type ChatMessage,
  type PublicAppConfig,
  type WhatsAppRequest,
} from '../lib/featuresService';
import { db } from '../lib/firebase';

import { pollRelaySignals, sendRelaySignal } from '../lib/guestRoomsService';

export type ConnectTab = 'chat' | 'video' | 'whatsapp';

interface ConnectDrawerProps {
  open: boolean;
  initialTab?: ConnectTab;
  mode: SessionMode;
  roomTransport?: 'firestore' | 'relay';
  roomCode: string;
  myUid: string;
  myName: string;
  myRole: PartnerRole;
  publicConfig: PublicAppConfig;
  onClose: () => void;
  onEarnedPoints: (kind: 'photo' | 'video') => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const QUICK_REPLIES = [
  'Je t’écoute avec douceur',
  'Merci pour ta sincérité',
  'On fait une petite pause ?',
  'Je suis heureux qu’on avance ensemble',
];

export const ConnectDrawer: React.FC<ConnectDrawerProps> = ({
  open,
  initialTab = 'chat',
  mode,
  roomTransport = 'firestore',
  roomCode,
  myUid,
  myName,
  myRole,
  publicConfig,
  onClose,
  onEarnedPoints,
}) => {
  const [tab, setTab] = useState<ConnectTab>(initialTab);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draftMsg, setDraftMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // WhatsApp encrypted state
  const [waPhone, setWaPhone] = useState('');
  const [waRequests, setWaRequests] = useState<WhatsAppRequest[]>([]);
  const [decryptedPhones, setDecryptedPhones] = useState<Record<string, string>>({});
  const [waBusy, setWaBusy] = useState(false);
  const [waMessage, setWaMessage] = useState<string | null>(null);

  // HD WebRTC state
  const [callStatus, setCallStatus] = useState<'idle' | 'calling' | 'incoming' | 'connected' | 'error'>('idle');
  const [callError, setCallError] = useState<string | null>(null);
  const [incomingCallerName, setIncomingCallerName] = useState<string>('');
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [videoQuality, setVideoQuality] = useState<'hd' | 'eco'>('hd');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const lastSignalTsRef = useRef<number>(0);
  const pendingOfferRef = useRef<RTCSessionDescriptionInit | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  // Real-time chat sync
  useEffect(() => {
    if (!open) return;
    if (mode === 'local') {
      setMessages(loadLocalChat(roomCode));
      return;
    }
    if (!publicConfig.chatEnabled) return;
    const q = buildMessagesQuery(roomCode);
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ChatMessage[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              roomCode: String(data.roomCode || roomCode),
              authorUid: String(data.authorUid || ''),
              authorName: String(data.authorName || 'Partenaire'),
              role: (data.role as PartnerRole) || 'host',
              kind: (data.kind as 'text' | 'photo') || 'text',
              text: String(data.text || ''),
              photoDataUrl: String(data.photoDataUrl || ''),
              createdAtMs: parseTimestampMs(data.createdAt),
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs);
        setMessages(list);
      },
      (err) => {
        console.error('Chat listener error:', err);
        setChatError('Impossible de charger le chat pour le moment.');
      },
    );
    return unsub;
  }, [open, mode, roomCode, publicConfig.chatEnabled]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, tab]);

  // Load WhatsApp requests
  useEffect(() => {
    if (!open || tab !== 'whatsapp') return;
    if (mode === 'local') {
      setWaRequests(loadLocalWhatsAppRequests(roomCode));
      return;
    }
    void loadRoomWhatsAppRequests(roomCode)
      .then(setWaRequests)
      .catch(() => setWaMessage('Impossible de charger les demandes WhatsApp.'));
  }, [open, tab, mode, roomCode]);

  // Listen for incoming WebRTC calls in cloud mode
  useEffect(() => {
    if (!open || mode !== 'cloud' || !publicConfig.videoEnabled) return;
    const callRef = doc(db, 'rooms', roomCode, 'calls', 'active');
    const unsub = onSnapshot(
      callRef,
      (snap) => {
        if (!snap.exists()) {
          if (callStatus === 'incoming' || callStatus === 'calling') {
            setCallStatus('idle');
          }
          return;
        }
        const d = snap.data();
        if (d.status === 'calling' && d.callerUid !== myUid && callStatus === 'idle') {
          setIncomingCallerName(String(d.callerName || 'Votre partenaire'));
          setCallStatus('incoming');
        } else if (d.status === 'ended' && callStatus !== 'idle') {
          cleanupWebRTC();
          setCallStatus('idle');
        }
      },
      () => {
        // Ignore transient signaling listen errors.
      },
    );
    return unsub;
  }, [open, mode, roomCode, myUid, callStatus, publicConfig.videoEnabled]);

  // Poll relay signaling for no-Google rooms (HD WebRTC calls)
  useEffect(() => {
    if (!open || roomTransport !== 'relay' || !publicConfig.videoEnabled) return;
    let cancelled = false;
    const poll = async () => {
      const { signals, myUid: serverUid } = await pollRelaySignals(roomCode, lastSignalTsRef.current);
      if (cancelled || signals.length === 0) return;
      const callerId = serverUid || myUid;
      for (const sig of signals) {
        if (sig.ts > lastSignalTsRef.current) lastSignalTsRef.current = sig.ts;
        if (sig.fromUid === callerId) continue;
        if (sig.kind === 'offer' && callStatus === 'idle') {
          pendingOfferRef.current = sig.payload as RTCSessionDescriptionInit;
          setIncomingCallerName(sig.fromName || 'Votre partenaire');
          setCallStatus('incoming');
        } else if (sig.kind === 'answer' && pcRef.current && pcRef.current.currentRemoteDescription === null) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit));
          setCallStatus('connected');
          onEarnedPoints('video');
        } else if (sig.kind === 'ice' && pcRef.current && sig.payload) {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(sig.payload as RTCIceCandidateInit));
          } catch {
            // ignore stale candidate
          }
        } else if (sig.kind === 'hangup') {
          cleanupWebRTC();
          setCallStatus('idle');
        }
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 1200);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [open, roomTransport, roomCode, myUid, callStatus, publicConfig.videoEnabled, onEarnedPoints]);

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      cleanupWebRTC();
    };
  }, []);

  const cleanupWebRTC = () => {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setMicMuted(false);
    setCamOff(false);
  };

  const startMediaAndPC = async (overrideFacing?: 'user' | 'environment'): Promise<RTCPeerConnection> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('La caméra ou le micro ne sont pas disponibles sur ce navigateur.');
    }
    const videoConstraints: MediaTrackConstraints =
      videoQuality === 'hd'
        ? {
            width: { ideal: 1280, max: 1920 },
            height: { ideal: 720, max: 1080 },
            frameRate: { ideal: 30 },
            facingMode: overrideFacing || facingMode,
          }
        : {
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 24 },
            facingMode: overrideFacing || facingMode,
          };

    const stream = await navigator.mediaDevices.getUserMedia({
      video: videoConstraints,
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }
    const pc = new RTCPeerConnection(RTC_CONFIG);
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    const remoteStream = new MediaStream();
    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => remoteStream.addTrack(track));
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
      setCallStatus('connected');
    };
    pcRef.current = pc;
    return pc;
  };

  const handleStartCall = async () => {
    setCallError(null);
    if (roomTransport === 'relay') {
      try {
        setCallStatus('calling');
        const pc = await startMediaAndPC();
        pc.onicecandidate = (e) => {
          if (e.candidate) void sendRelaySignal(roomCode, 'ice', e.candidate.toJSON());
        };
        const offerDesc = await pc.createOffer();
        await pc.setLocalDescription(offerDesc);
        await sendRelaySignal(roomCode, 'offer', { type: offerDesc.type, sdp: offerDesc.sdp });
      } catch (err) {
        cleanupWebRTC();
        setCallStatus('error');
        setCallError(err instanceof Error ? err.message : 'Autorisez caméra et micro pour lancer l’appel HD.');
      }
      return;
    }
    if (mode !== 'cloud') {
      setCallError('Rejoignez un salon synchronisé pour lancer un appel vidéo HD.');
      return;
    }
    try {
      setCallStatus('calling');
      const pc = await startMediaAndPC();
      const callDocRef = doc(db, 'rooms', roomCode, 'calls', 'active');
      const callerCandidatesCol = collection(db, 'rooms', roomCode, 'calls', 'active', 'callerCandidates');
      const calleeCandidatesCol = collection(db, 'rooms', roomCode, 'calls', 'active', 'calleeCandidates');

      // Clear stale ICE candidates
      const oldCaller = await getDocs(callerCandidatesCol);
      await Promise.all(oldCaller.docs.map((d) => deleteDoc(d.ref)));
      const oldCallee = await getDocs(calleeCandidatesCol);
      await Promise.all(oldCallee.docs.map((d) => deleteDoc(d.ref)));

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          void addDoc(callerCandidatesCol, e.candidate.toJSON());
        }
      };

      const offerDesc = await pc.createOffer();
      await pc.setLocalDescription(offerDesc);
      await setDoc(callDocRef, {
        callerUid: myUid,
        callerName: myName,
        status: 'calling',
        offer: { type: offerDesc.type, sdp: offerDesc.sdp },
        answer: null,
        updatedAt: serverTimestamp(),
      });

      onSnapshot(callDocRef, async (snap) => {
        const data = snap.data();
        if (data?.answer && pc.currentRemoteDescription === null && pcRef.current) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(data.answer));
          setCallStatus('connected');
          onEarnedPoints('video');
        }
      });

      onSnapshot(calleeCandidatesCol, (snap) => {
        snap.docChanges().forEach((change) => {
          if (change.type === 'added' && pcRef.current) {
            void pcRef.current.addIceCandidate(new RTCIceCandidate(change.doc.data()));
          }
        });
      });
    } catch (err) {
      cleanupWebRTC();
      setCallStatus('error');
      setCallError(
        err instanceof Error
          ? err.message
          : 'Autorisez l’accès à la caméra et au micro pour démarrer l’appel vidéo.',
      );
    }
  };

  const handleAnswerCall = async () => {
    setCallError(null);
    if (roomTransport === 'relay') {
      try {
        const offer = pendingOfferRef.current;
        if (!offer) throw new Error('Appel expiré ou introuvable.');
        const pc = await startMediaAndPC();
        pc.onicecandidate = (e) => {
          if (e.candidate) void sendRelaySignal(roomCode, 'ice', e.candidate.toJSON());
        };
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answerDesc = await pc.createAnswer();
        await pc.setLocalDescription(answerDesc);
        await sendRelaySignal(roomCode, 'answer', { type: answerDesc.type, sdp: answerDesc.sdp });
        setCallStatus('connected');
        onEarnedPoints('video');
      } catch (err) {
        cleanupWebRTC();
        setCallStatus('error');
        setCallError(err instanceof Error ? err.message : 'Impossible de répondre à l’appel HD.');
      }
      return;
    }
    try {
      const pc = await startMediaAndPC();
      const callDocRef = doc(db, 'rooms', roomCode, 'calls', 'active');
      const callerCandidatesCol = collection(db, 'rooms', roomCode, 'calls', 'active', 'callerCandidates');
      const calleeCandidatesCol = collection(db, 'rooms', roomCode, 'calls', 'active', 'calleeCandidates');

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          void addDoc(calleeCandidatesCol, e.candidate.toJSON());
        }
      };

      const snap = await getDoc(callDocRef);
      const offer = snap.data()?.offer;
      if (!offer) throw new Error('Appel introuvable ou expiré.');

      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answerDesc = await pc.createAnswer();
      await pc.setLocalDescription(answerDesc);
      await updateDoc(callDocRef, {
        status: 'connected',
        answer: { type: answerDesc.type, sdp: answerDesc.sdp },
        updatedAt: serverTimestamp(),
      });
      setCallStatus('connected');
      onEarnedPoints('video');

      onSnapshot(callerCandidatesCol, (candSnap) => {
        candSnap.docChanges().forEach((change) => {
          if (change.type === 'added' && pcRef.current) {
            void pcRef.current.addIceCandidate(new RTCIceCandidate(change.doc.data()));
          }
        });
      });
    } catch (err) {
      cleanupWebRTC();
      setCallStatus('error');
      setCallError(err instanceof Error ? err.message : 'Impossible de répondre à l’appel.');
    }
  };

  const handleHangup = async () => {
    cleanupWebRTC();
    setCallStatus('idle');
    if (roomTransport === 'relay') {
      try {
        await sendRelaySignal(roomCode, 'hangup', { by: myUid });
      } catch {
        // ignore
      }
      return;
    }
    if (mode === 'cloud') {
      try {
        await updateDoc(doc(db, 'rooms', roomCode, 'calls', 'active'), {
          status: 'ended',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if call doc was already cleaned up.
      }
    }
  };

  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = micMuted;
    });
    setMicMuted(!micMuted);
  };

  const toggleCam = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = camOff;
    });
    setCamOff(!camOff);
  };

  // Chat sending
  const handleSendText = async (overrideText?: string) => {
    const text = (overrideText ?? draftMsg).trim();
    if (!text) return;
    setChatError(null);

    if (mode === 'local') {
      const localMsg: ChatMessage = {
        id: `m_${Date.now()}`,
        roomCode,
        authorUid: myUid,
        authorName: myName,
        role: myRole,
        kind: 'text',
        text,
        photoDataUrl: '',
        createdAtMs: Date.now(),
      };
      const next = [...messages, localMsg];
      setMessages(next);
      saveLocalChat(roomCode, next);
      if (!overrideText) setDraftMsg('');
      return;
    }

    setSending(true);
    try {
      await sendCloudChatMessage({
        roomCode,
        uid: myUid,
        authorName: myName,
        role: myRole,
        kind: 'text',
        text,
        photoDataUrl: '',
      });
      if (!overrideText) setDraftMsg('');
    } catch {
      setChatError('Impossible d’envoyer le message. Vérifiez votre connexion.');
    } finally {
      setSending(false);
    }
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setChatError(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoPreview(compressed);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Erreur lors du traitement de la photo.');
    }
  };

  const handleSendPhoto = async () => {
    if (!photoPreview) return;
    setChatError(null);
    const caption = draftMsg.trim();

    if (mode === 'local') {
      const localMsg: ChatMessage = {
        id: `m_${Date.now()}`,
        roomCode,
        authorUid: myUid,
        authorName: myName,
        role: myRole,
        kind: 'photo',
        text: caption,
        photoDataUrl: photoPreview,
        createdAtMs: Date.now(),
      };
      const next = [...messages, localMsg];
      setMessages(next);
      saveLocalChat(roomCode, next);
      setPhotoPreview(null);
      setDraftMsg('');
      onEarnedPoints('photo');
      return;
    }

    setSending(true);
    try {
      await sendCloudChatMessage({
        roomCode,
        uid: myUid,
        authorName: myName,
        role: myRole,
        kind: 'photo',
        text: caption,
        photoDataUrl: photoPreview,
      });
      setPhotoPreview(null);
      setDraftMsg('');
      onEarnedPoints('photo');
    } catch {
      setChatError('Envoi de la photo impossible. Essayez une image plus légère.');
    } finally {
      setSending(false);
    }
  };

  // WhatsApp Encrypted Exchange
  const handleSendWhatsAppRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setWaMessage(null);
    if (!isValidWhatsAppPhone(waPhone)) {
      setWaMessage('Indique un numéro WhatsApp valide avec indicatif (ex. +33 6 12 34 56 78).');
      return;
    }
    setWaBusy(true);
    try {
      const req = await createEncryptedWhatsAppRequest({
        roomCode,
        uid: myUid,
        requesterName: myName,
        phoneNumber: waPhone.trim(),
        isCloud: mode === 'cloud',
      });
      setWaRequests((prev) => [req, ...prev]);
      setWaPhone('');
      setWaMessage('Demande envoyée sous chiffrement AES-256. Elle sera débloquée dès autorisation dans l’espace Pro / Admin.');
    } catch {
      setWaMessage('Impossible d’enregistrer la demande cryptée.');
    } finally {
      setWaBusy(false);
    }
  };

  const handleDecryptWhatsApp = async (req: WhatsAppRequest) => {
    try {
      const plain = await decryptContactPayload(
        { ciphertext: req.ciphertext, iv: req.iv, salt: req.salt },
        roomCode,
      );
      setDecryptedPhones((prev) => ({ ...prev, [req.id]: plain }));
    } catch {
      setWaMessage('Déchiffrement impossible pour cette demande.');
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1E1821]/45 backdrop-blur-xs" role="dialog" aria-modal="true" aria-label="Espace de communication à deux">
      <div className="w-full max-w-lg bg-[#FAF8F5] h-full flex flex-col border-l border-[#E6DFD5] shadow-2xl">
        {/* Drawer Header */}
        <div className="bg-white border-b border-[#E6DFD5] px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#1E1821] leading-none">
              En direct à deux
            </h2>
            <p className="text-xs text-[#6A5F69] mt-1 font-mono tabular-nums">
              Salon {roomCode}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le panneau en direct"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#6A5F69] hover:text-[#1E1821] hover:bg-[#FAF8F5]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="bg-white border-b border-[#E6DFD5] px-4 py-2 flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
              tab === 'chat' ? 'bg-[#F5ECEF] text-[#7C223D]' : 'text-[#6A5F69] hover:text-[#1E1821]'
            }`}
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>Chat &amp; Photos</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('video')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
              tab === 'video' ? 'bg-[#F5ECEF] text-[#7C223D]' : 'text-[#6A5F69] hover:text-[#1E1821]'
            }`}
          >
            <Video className="w-4 h-4" aria-hidden="true" />
            <span>Appel vidéo</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('whatsapp')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
              tab === 'whatsapp' ? 'bg-[#F5ECEF] text-[#7C223D]' : 'text-[#6A5F69] hover:text-[#1E1821]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>WhatsApp crypté</span>
          </button>
        </div>

        {/* CHAT & PHOTOS TAB */}
        {tab === 'chat' && (
          <div className="flex-1 flex flex-col min-h-0">
            {!publicConfig.chatEnabled && mode === 'cloud' ? (
              <div className="p-8 text-center text-sm text-[#6A5F69]">
                Le chat est momentanément désactivé par l’administrateur.
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {messages.length === 0 ? (
                    <div className="py-10 text-center space-y-3">
                      <p className="font-serif text-xl text-[#1E1821]">
                        Écrivez un mot ou partagez une photo
                      </p>
                      <p className="text-xs text-[#6A5F69] max-w-xs mx-auto">
                        Commentez vos découvertes en direct sans quitter la partie.
                      </p>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.authorUid === myUid;
                      return (
                        <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                          <span className="text-[11px] text-[#6A5F69] mb-1 px-1">
                            {msg.authorName}
                          </span>
                          <div
                            className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                              isMine
                                ? 'bg-[#7C223D] text-white'
                                : 'bg-white border border-[#E6DFD5] text-[#1E1821]'
                            }`}
                          >
                            {msg.kind === 'photo' && msg.photoDataUrl && (
                              <button
                                type="button"
                                onClick={() => setLightboxPhoto(msg.photoDataUrl)}
                                className="block mb-2 overflow-hidden rounded-xl"
                              >
                                <img
                                  src={msg.photoDataUrl}
                                  alt={msg.text || 'Photo partagée'}
                                  className="max-h-56 w-auto object-cover rounded-xl"
                                />
                              </button>
                            )}
                            {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                {/* Quick Reply Chips */}
                <div className="px-4 py-2 flex items-center gap-2 overflow-x-auto border-t border-[#E6DFD5] bg-[#FAF8F5]">
                  {QUICK_REPLIES.map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      onClick={() => void handleSendText(qr)}
                      className="text-xs px-3 py-1.5 rounded-lg bg-white border border-[#E6DFD5] text-[#6A5F69] hover:text-[#7C223D] hover:border-[#7C223D]/40 whitespace-nowrap shrink-0 transition-colors"
                    >
                      {qr}
                    </button>
                  ))}
                </div>

                {/* Photo Preview before send */}
                {photoPreview && (
                  <div className="px-4 py-3 bg-white border-t border-[#E6DFD5] flex items-center gap-3">
                    <img src={photoPreview} alt="Aperçu avant envoi" className="w-14 h-14 object-cover rounded-xl border border-[#E6DFD5]" />
                    <div className="flex-1 text-xs text-[#6A5F69]">
                      Photo prête à être partagée (+5 pts)
                    </div>
                    <button
                      type="button"
                      onClick={() => setPhotoPreview(null)}
                      aria-label="Annuler la photo"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#6A5F69] hover:text-[#8E1C2E]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {chatError && (
                  <div className="px-4 py-2 bg-[#FDF2F2] text-xs text-[#8E1C2E]">
                    {chatError}
                  </div>
                )}

                {/* Composer */}
                <div className="p-3 bg-white border-t border-[#E6DFD5] flex items-center gap-2 pb-safe">
                  {publicConfig.photosEnabled && (
                    <>
                      <input
                        ref={fileRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoSelected}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        aria-label="Envoyer une photo"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-[#6A5F69] hover:text-[#7C223D] transition-colors shrink-0"
                      >
                        <ImageIcon className="w-5 h-5" />
                      </button>
                    </>
                  )}
                  <input
                    type="text"
                    maxLength={800}
                    value={draftMsg}
                    onChange={(e) => setDraftMsg(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        if (photoPreview) void handleSendPhoto();
                        else void handleSendText();
                      }
                    }}
                    placeholder={photoPreview ? 'Ajouter une légende…' : 'Écrire un message…'}
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={sending || (!draftMsg.trim() && !photoPreview)}
                    onClick={() => (photoPreview ? void handleSendPhoto() : void handleSendText())}
                    aria-label="Envoyer"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#7C223D] text-white hover:bg-[#641B31] disabled:opacity-40 transition-colors shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* VIDEO CALL TAB */}
        {tab === 'video' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {!publicConfig.videoEnabled ? (
              <p className="text-sm text-[#6A5F69] text-center py-10">
                L’appel vidéo est momentanément désactivé dans la configuration.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3">
                  <div className="relative aspect-video rounded-2xl overflow-hidden bg-[#1E1821] border border-[#E6DFD5]">
                    <video
                      ref={remoteVideoRef}
                      autoPlay
                      playsInline
                      className="w-full h-full object-cover"
                    />
                    {callStatus !== 'connected' && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 text-[#FAF8F5]/85 space-y-2">
                        <Camera className="w-8 h-8 opacity-70" aria-hidden="true" />
                        <p className="text-sm font-medium">
                          {callStatus === 'calling'
                            ? 'Appel en cours… En attente de réponse.'
                            : callStatus === 'incoming'
                              ? `${incomingCallerName} vous appelle en vidéo`
                              : 'Voyez vos réactions en direct pendant la partie'}
                        </p>
                      </div>
                    )}
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="absolute bottom-3 right-3 w-28 aspect-video object-cover rounded-xl border-2 border-white/80 bg-[#2C2431]"
                    />
                  </div>
                </div>

                {/* HD Quality & Camera Flip Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="inline-flex rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setVideoQuality('hd')}
                      className={`px-3 py-1 rounded-lg font-medium ${
                        videoQuality === 'hd' ? 'bg-[#7C223D] text-white' : 'text-[#6A5F69]'
                      }`}
                    >
                      HD 720p/1080p
                    </button>
                    <button
                      type="button"
                      onClick={() => setVideoQuality('eco')}
                      className={`px-3 py-1 rounded-lg font-medium ${
                        videoQuality === 'eco' ? 'bg-[#1E1821] text-white' : 'text-[#6A5F69]'
                      }`}
                    >
                      Éco 480p
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                    className="px-3 py-1.5 rounded-xl border border-[#E6DFD5] bg-white text-[#1E1821] font-medium"
                  >
                    Caméra : {facingMode === 'user' ? 'Avant' : 'Arrière'}
                  </button>
                </div>

                {callError && (
                  <div className="rounded-xl bg-[#FDF2F2] border border-[#EBCBCB] px-4 py-3 text-xs text-[#8E1C2E]">
                    {callError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3">
                  {callStatus === 'incoming' && (
                    <button
                      type="button"
                      onClick={() => void handleAnswerCall()}
                      className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-[#2E5A46] text-white text-sm font-medium hover:opacity-95"
                    >
                      <Phone className="w-4 h-4" />
                      <span>Répondre</span>
                    </button>
                  )}

                  {(callStatus === 'idle' || callStatus === 'error') && (
                    <button
                      type="button"
                      onClick={() => void handleStartCall()}
                      className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31]"
                    >
                      <Video className="w-4 h-4" />
                      <span>Lancer l’appel vidéo (+20 pts)</span>
                    </button>
                  )}

                  {(callStatus === 'calling' || callStatus === 'connected') && (
                    <>
                      <button
                        type="button"
                        onClick={toggleMic}
                        aria-label={micMuted ? 'Activer le micro' : 'Couper le micro'}
                        className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-[#E6DFD5] bg-white text-[#1E1821]"
                      >
                        {micMuted ? <MicOff className="w-5 h-5 text-[#8E1C2E]" /> : <Mic className="w-5 h-5" />}
                      </button>
                      <button
                        type="button"
                        onClick={toggleCam}
                        aria-label={camOff ? 'Activer la caméra' : 'Couper la caméra'}
                        className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-[#E6DFD5] bg-white text-[#1E1821]"
                      >
                        {camOff ? <VideoOff className="w-5 h-5 text-[#8E1C2E]" /> : <Video className="w-5 h-5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleHangup()}
                        className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-[#8E1C2E] text-white text-sm font-medium"
                      >
                        <PhoneOff className="w-4 h-4" />
                        <span>Raccrocher</span>
                      </button>
                    </>
                  )}
                </div>

                <p className="text-xs text-[#6A5F69] text-center leading-relaxed">
                  L’appel vidéo utilise une connexion directe chiffrée pair-à-pair (WebRTC) entre vos deux téléphones. Vos flux vidéo ne sont jamais enregistrés.
                </p>
              </>
            )}
          </div>
        )}

        {/* ENCRYPTED WHATSAPP TAB */}
        {tab === 'whatsapp' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {!publicConfig.whatsappEnabled ? (
              <p className="text-sm text-[#6A5F69] text-center py-10">
                L’échange de contact WhatsApp est désactivé pour le moment.
              </p>
            ) : (
              <>
                <div className="bg-white border border-[#E6DFD5] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#1E1821]">
                    <Lock className="w-4 h-4 text-[#7C223D]" aria-hidden="true" />
                    <span>Partager un contact WhatsApp chiffré</span>
                  </div>
                  <p className="text-xs text-[#6A5F69] leading-relaxed">
                    Votre numéro est chiffré dans votre navigateur (AES-256) avant l’enregistrement. Il reste verrouillé jusqu’à validation manuelle dans l’espace Pro / Admin.
                  </p>
                  <form onSubmit={handleSendWhatsAppRequest} className="space-y-3 pt-1">
                    <label htmlFor="wa-phone" className="sr-only">Numéro WhatsApp</label>
                    <input
                      id="wa-phone"
                      type="tel"
                      value={waPhone}
                      onChange={(e) => setWaPhone(e.target.value)}
                      placeholder="+33 6 12 34 56 78"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={waBusy}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] disabled:opacity-50"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{waBusy ? 'Chiffrement…' : 'Envoyer la demande cryptée'}</span>
                    </button>
                  </form>
                  {waMessage && (
                    <p className="text-xs text-[#2E5A46] bg-[#ECF3EF] rounded-xl px-3 py-2 leading-relaxed">
                      {waMessage}
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="font-serif text-xl font-medium text-[#1E1821]">
                    Demandes de ce salon
                  </h3>
                  {waRequests.length === 0 ? (
                    <p className="text-xs text-[#6A5F69]">
                      Aucune demande de contact WhatsApp envoyée pour le moment.
                    </p>
                  ) : (
                    waRequests.map((req) => {
                      const plain = decryptedPhones[req.id];
                      const waUrl = plain
                        ? buildWhatsAppUrl(plain, `Bonjour ! C’est ${myName} depuis notre salon Retrouvons-nous (${roomCode}).`)
                        : null;
                      return (
                        <div key={req.id} className="bg-white border border-[#E6DFD5] rounded-2xl p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-[#1E1821]">
                              {req.requesterName}
                            </span>
                            <span
                              className={`text-xs font-medium ${
                                req.status === 'approved'
                                  ? 'text-[#2E5A46]'
                                  : req.status === 'rejected' || req.status === 'revoked'
                                    ? 'text-[#8E1C2E]'
                                    : 'text-[#B88A44]'
                              }`}
                            >
                              {req.status === 'approved'
                                ? 'Autorisé'
                                : req.status === 'rejected'
                                  ? 'Refusé'
                                  : req.status === 'revoked'
                                    ? 'Révoqué'
                                    : 'En attente Pro/Admin'}
                            </span>
                          </div>

                          <div className="font-mono text-[11px] text-[#6A5F69] truncate">
                            Chiffré : {req.ciphertext.slice(0, 28)}…
                          </div>

                          {req.adminNote && (
                            <p className="text-xs text-[#6A5F69] italic">
                              Note Admin : {req.adminNote}
                            </p>
                          )}

                          {req.status === 'approved' && (
                            <div className="pt-1 flex flex-wrap gap-2">
                              {!plain ? (
                                <button
                                  type="button"
                                  onClick={() => void handleDecryptWhatsApp(req)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#ECF3EF] text-[#2E5A46] text-xs font-medium"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Déchiffrer et afficher le contact</span>
                                </button>
                              ) : (
                                <>
                                  {waUrl && (
                                    <a
                                      href={waUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#2E5A46] text-white text-xs font-medium"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" />
                                      <span>Ouvrir WhatsApp</span>
                                    </a>
                                  )}
                                  <a
                                    href={`tel:+${sanitizeWhatsAppDigits(plain)}`}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-[#1E1821] text-xs font-medium"
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                    <span>Appeler ({plain})</span>
                                  </a>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Lightbox Photo Preview */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <img
            src={lightboxPhoto}
            alt="Photo agrandie"
            className="max-w-full max-h-full rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
