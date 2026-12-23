import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Copy,
  EyeOff,
  HelpCircle,
  KeyRound,
  LogOut,
  Mail,
  Play,
  RefreshCw,
  Shield,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  fetchPublicEmailStatus,
  formatEmailReasonFr,
  requestPlayerEmailConfirmation,
} from '../lib/emailClientService';
import { getLoyaltyLevel, type LoyaltyState } from '../game/loyalty';
import {
  clearPrivacyPin,
  hasPrivacyPin,
  setPrivacyPin,
} from '../lib/studioService';
import {
  createPlayerSpace,
  loadLocalResetRequests,
  loginPlayerSpace,
  logoutPlayerSpace,
  submitCodeResetRequest,
  updateOwnPlayerCode,
  updatePlayerProfileFields,
  type CodeResetRequest,
  type PlayerSpaceRecord,
} from '../lib/playerService';
import { AvatarPicker } from './AvatarPicker';

interface PlayerSpaceViewProps {
  activePlayer: PlayerSpaceRecord | null;
  loyalty: LoyaltyState;
  googleEmail?: string | null;
  onGoogleSignIn?: () => void;
  onPlayerChanged: (player: PlayerSpaceRecord | null) => void;
  onQuickPlayDuo: (playerPseudo: string) => void;
  onOpenCalendar: () => void;
  onOpenRewards: () => void;
  onOpenDiscovery?: () => void;
  onOpenMap?: () => void;
  onEnablePrivacy?: () => void;
  onBackHome: () => void;
}

type PlayerTab = 'create' | 'login' | 'assist';

export const PlayerSpaceView: React.FC<PlayerSpaceViewProps> = ({
  activePlayer,
  loyalty,
  googleEmail = null,
  onGoogleSignIn,
  onPlayerChanged,
  onQuickPlayDuo,
  onOpenCalendar,
  onOpenRewards,
  onOpenDiscovery,
  onOpenMap,
  onEnablePrivacy,
  onBackHome,
}) => {
  const [tab, setTab] = useState<PlayerTab>('create');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Create form
  const [createPseudo, setCreatePseudo] = useState('');
  const [createContact, setCreateContact] = useState('');
  const [createCustomCode, setCreateCustomCode] = useState('');

  // Login form
  const [loginPseudo, setLoginPseudo] = useState('');
  const [loginCode, setLoginCode] = useState('');

  // Assistance / Reset form
  const [assistPseudo, setAssistPseudo] = useState('');
  const [assistContact, setAssistContact] = useState('');
  const [assistMessage, setAssistMessage] = useState('');
  const [localRequests, setLocalRequests] = useState<CodeResetRequest[]>(() =>
    loadLocalResetRequests(),
  );

  // One-time revealed code after creation or regeneration
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [newCustomCode, setNewCustomCode] = useState('');
  const [emailInput, setEmailInput] = useState(activePlayer?.email || googleEmail || '');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailNotice, setEmailNotice] = useState<string | null>(null);
  const [emailsActive, setEmailsActive] = useState<boolean>(false);
  const [pinEnabled, setPinEnabled] = useState<boolean>(() => hasPrivacyPin());
  const [pinDraft, setPinDraft] = useState('');
  const [pinNotice, setPinNotice] = useState<string | null>(null);

  useEffect(() => {
    void fetchPublicEmailStatus().then((st) => setEmailsActive(Boolean(st.active)));
  }, []);

  const handleSavePrivacyPin = async () => {
    setPinNotice(null);
    const clean = pinDraft.replace(/\D/g, '');
    if (clean.length !== 4) {
      setPinNotice('Entrez exactement 4 chiffres.');
      return;
    }
    try {
      await setPrivacyPin(clean);
      setPinEnabled(true);
      setPinDraft('');
      setPinNotice('Code PIN discret enregistré localement (chiffré SHA-256).');
    } catch (err) {
      setPinNotice(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.');
    }
  };

  const handleClearPrivacyPin = () => {
    clearPrivacyPin();
    setPinEnabled(false);
    setPinDraft('');
    setPinNotice('Code PIN discret désactivé.');
  };

  const handleSendEmailConfirm = async () => {
    if (!activePlayer) return;
    const clean = emailInput.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setEmailNotice('Entrez une adresse e-mail valide.');
      return;
    }
    setEmailBusy(true);
    setEmailNotice(null);
    try {
      const updated = updatePlayerProfileFields(activePlayer.id, { email: clean });
      if (updated) onPlayerChanged(updated);
      const res = await requestPlayerEmailConfirmation({
        email: clean,
        pseudo: activePlayer.pseudo,
        playerId: activePlayer.id,
      });
      if (res.sent) {
        setEmailNotice('Lien unique envoyé ! Vérifiez votre boîte Gmail (valable 24h).');
      } else {
        setEmailNotice(formatEmailReasonFr(res.reason));
      }
    } catch {
      setEmailNotice('Impossible de contacter le service d’e-mail.');
    } finally {
      setEmailBusy(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore copy failure in restricted iframe contexts
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const { record, plainCode } = await createPlayerSpace({
        pseudo: createPseudo,
        contactHint: createContact,
        customCode: createCustomCode || undefined,
      });
      setIssuedCode(plainCode);
      onPlayerChanged(record);
      setCreatePseudo('');
      setCreateContact('');
      setCreateCustomCode('');
      setSuccessMsg('Votre espace joueur est prêt sans compte Google. Notez bien votre code unique ci-dessous.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible de créer l’espace joueur.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const record = await loginPlayerSpace(loginPseudo, loginCode);
      onPlayerChanged(record);
      setIssuedCode(null);
      setLoginPseudo('');
      setLoginCode('');
      setSuccessMsg(`Bon retour, ${record.pseudo} !`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Connexion impossible.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const req = await submitCodeResetRequest({
        pseudo: assistPseudo,
        contactHint: assistContact,
        message: assistMessage,
      });
      setLocalRequests((prev) => [req, ...prev]);
      setAssistPseudo('');
      setAssistContact('');
      setAssistMessage('');
      setSuccessMsg(
        'Votre demande de modification de code a bien été transmise à l’assistance.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible d’envoyer la demande.');
    } finally {
      setBusy(false);
    }
  };

  const handleRotateCode = async (useCustom: boolean) => {
    if (!activePlayer) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const { record, plainCode } = await updateOwnPlayerCode(
        activePlayer.id,
        useCustom ? newCustomCode : undefined,
      );
      setIssuedCode(plainCode);
      setNewCustomCode('');
      onPlayerChanged(record);
      setSuccessMsg('Votre nouveau code unique est actif. Conservez-le précieusement.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible de modifier le code.');
    } finally {
      setBusy(false);
    }
  };

  const lvl = getLoyaltyLevel(loyalty.points);

  // Unlocked Player Space Dashboard
  if (activePlayer) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 pb-24 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#2E5A46] mb-1.5 inline-flex items-center gap-1.5">
              <UserCheck className="w-4 h-4" aria-hidden="true" />
              <span>Espace joueur actif · Sans compte Google</span>
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#1E1821]">
              Bienvenue, {activePlayer.pseudo}
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackHome}
              className="px-4 py-2.5 min-h-[40px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#6A5F69] hover:text-[#1E1821]"
            >
              Accueil
            </button>
            <button
              type="button"
              onClick={() => {
                logoutPlayerSpace();
                setIssuedCode(null);
                onPlayerChanged(null);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-xl border border-[#E6DFD5] bg-white text-sm font-medium text-[#8E1C2E]"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Déconnexion</span>
            </button>
          </div>
        </div>

        {/* One-time Code Reveal Card */}
        {issuedCode && (
          <section className="bg-[#F7F1E3] border border-[#E1D2B4] rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#8E6524]">
                  Votre code unique (affiché une seule fois)
                </p>
                <div className="font-mono text-2xl sm:text-3xl font-semibold tracking-[0.14em] text-[#1E1821] select-all">
                  {issuedCode}
                </div>
                <p className="text-xs text-[#6A5F69]">
                  Notez-le pour vous reconnecter plus tard. En cas d’oubli, l’assistance pourra le modifier.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyCode(issuedCode)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#1E1821] text-white text-sm font-medium shrink-0"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-4 h-4 text-[#A7E0C2]" aria-hidden="true" />
                    <span>Code copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>Copier le code</span>
                  </>
                )}
              </button>
            </div>
          </section>
        )}

        {successMsg && (
          <div role="status" className="rounded-xl bg-[#ECF3EF] border border-[#B8D2C3] px-4 py-3 text-sm text-[#2E5A46]">
            {successMsg}
          </div>
        )}
        {errorMsg && (
          <div role="alert" className="rounded-xl bg-[#FDF2F2] border border-[#EBCBCB] px-4 py-3 text-sm text-[#8E1C2E]">
            {errorMsg}
          </div>
        )}

        {/* Quick Actions & Loyalty Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onQuickPlayDuo(activePlayer.pseudo)}
            className="text-left bg-[#7C223D] text-white rounded-2xl p-6 hover:bg-[#641B31] transition-colors space-y-2"
          >
            <Play className="w-5 h-5" aria-hidden="true" />
            <div className="font-serif text-2xl font-medium">Jouer maintenant</div>
            <p className="text-xs text-white/85">
              Lancer une partie immédiate en mode duo avec vos préférences.
            </p>
          </button>

          <button
            type="button"
            onClick={onOpenRewards}
            className="text-left bg-white border border-[#E6DFD5] rounded-2xl p-6 hover:border-[#B88A44] transition-colors space-y-2"
          >
            <Award className="w-5 h-5 text-[#B88A44]" aria-hidden="true" />
            <div className="font-serif text-2xl font-medium text-[#1E1821] lining-nums tabular-nums">
              {loyalty.points} pts
            </div>
            <p className="text-xs text-[#6A5F69]">
              Niveau {lvl.current.level} · {lvl.current.title}
            </p>
          </button>

          <button
            type="button"
            onClick={onOpenCalendar}
            className="text-left bg-white border border-[#E6DFD5] rounded-2xl p-6 hover:border-[#7C223D]/40 transition-colors space-y-2"
          >
            <Calendar className="w-5 h-5 text-[#7C223D]" aria-hidden="true" />
            <div className="font-serif text-2xl font-medium text-[#1E1821]">
              Calendrier à deux
            </div>
            <p className="text-xs text-[#6A5F69]">
              Planifier vos rendez-vous et suivre vos rituels.
            </p>
          </button>

          {onOpenDiscovery && (
            <button
              type="button"
              onClick={onOpenDiscovery}
              className="text-left bg-[#ECF3EF] border border-[#B8D2C3] rounded-2xl p-6 hover:border-[#2E5A46] transition-colors space-y-2 md:col-span-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Users className="w-5 h-5 text-[#2E5A46] shrink-0" aria-hidden="true" />
                  <div className="font-serif text-2xl font-medium text-[#1E1821]">
                    Rencontres entre joueurs
                  </div>
                </div>
                <span className="text-xs font-medium text-[#2E5A46]">
                  {lvl.current.level >= 2 ? 'Disponible · Sur consentement' : 'Niveau 2 requis (100 pts)'}
                </span>
              </div>
              <p className="text-xs text-[#2E5A46]/90">
                Retrouvez d’autres joueurs volontaires pour partager une partie privée verrouillée à deux, sans exposer vos contacts personnels.
              </p>
            </button>
          )}
        </div>

        {/* Profile Photo, WhatsApp & Real Google Email Sync */}
        <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
              Personnalisation & compte Google
            </h2>
            <p className="text-sm text-[#6A5F69]">
              Ajoutez votre photo de profil et votre numéro WhatsApp pour recevoir vos rappels de partie en pause.
            </p>
          </div>
          <AvatarPicker
            name={activePlayer.pseudo}
            value={activePlayer.avatarDataUrl || null}
            onChange={(nextAvatar) => {
              const updated = updatePlayerProfileFields(activePlayer.id, { avatarDataUrl: nextAvatar });
              if (updated) onPlayerChanged(updated);
              setSuccessMsg(nextAvatar ? 'Photo de profil enregistrée.' : 'Photo de profil retirée.');
            }}
            size="lg"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E6DFD5]">
            <input
              type="tel"
              defaultValue={activePlayer.whatsappPhone || ''}
              onBlur={(e) => {
                const updated = updatePlayerProfileFields(activePlayer.id, { whatsappPhone: e.target.value.trim() });
                if (updated) onPlayerChanged(updated);
              }}
              placeholder="N° WhatsApp (ex. +33612345678)"
              className="min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821]"
            />
            {onGoogleSignIn && (
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="min-h-[44px] px-4 rounded-xl border border-[#E6DFD5] bg-white text-xs sm:text-sm font-medium text-[#1E1821] hover:border-[#7C223D]"
              >
                {googleEmail ? `Google lié : ${googleEmail}` : 'Lier une adresse Google réelle (optionnel)'}
              </button>
            )}
          </div>
          <div className="pt-3 border-t border-[#E6DFD5] space-y-2.5">
            {emailsActive ? (
              <>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Votre e-mail (confirmation & alertes hors ligne)"
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821]"
                  />
                  <button
                    type="button"
                    disabled={emailBusy}
                    onClick={() => void handleSendEmailConfirm()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#7C223D] text-white text-xs sm:text-sm font-medium disabled:opacity-50 whitespace-nowrap"
                  >
                    <Mail className="w-4 h-4" aria-hidden="true" />
                    <span>{emailBusy ? 'Envoi…' : 'Envoyer le lien unique'}</span>
                  </button>
                </div>
                {emailNotice && (
                  <p className="text-xs text-[#1E1821] bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl px-3.5 py-2.5">
                    {emailNotice}
                  </p>
                )}
                <p className="text-[11px] text-[#6A5F69]">
                  Quota protégé (100/jour) : 1 lien unique par adresse toutes les 6h, et au maximum 1 alerte hors ligne (toutes les 6h par salon).
                </p>
              </>
            ) : (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] px-4 py-3 text-xs text-[#6A5F69] leading-relaxed">
                <strong className="text-[#1E1821]">Alertes par e-mail en pause (optionnelles).</strong>{' '}
                La plateforme fonctionne intégralement sans nom de domaine payant : vos rappels et réponses en attente passent instantanément par la cloche intégrée, les notifications navigateur et WhatsApp.
              </div>
            )}
          </div>
          {onOpenMap && (
            <button
              type="button"
              onClick={onOpenMap}
              className="text-xs font-medium text-[#2E5A46] hover:underline"
            >
              Ouvrir la carte de localisation en direct →
            </button>
          )}
        </section>

        {/* Change Own Code Card */}
        <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl font-medium text-[#1E1821]">
              Gérer mon code unique
            </h2>
            <p className="text-sm text-[#6A5F69]">
              Votre code est stocké sous forme d’empreinte sécurisée (SHA-256). Vous pouvez le renouveler à tout moment.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={newCustomCode}
              onChange={(e) => setNewCustomCode(e.target.value)}
              placeholder="Nouveau code personnalisé (optionnel, min. 6 car.)"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
            />
            <button
              type="button"
              disabled={busy || !newCustomCode.trim()}
              onClick={() => void handleRotateCode(true)}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#1E1821] text-white text-sm font-medium disabled:opacity-40 whitespace-nowrap"
            >
              Enregistrer ce code
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRotateCode(false)}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 min-h-[44px] rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm font-medium text-[#1E1821] whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Générer un nouveau</span>
            </button>
          </div>
        </section>

        {/* Discreet Intimate Mode & Optional 4-digit Privacy PIN */}
        <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#1E1821]">
                <Shield className="w-5 h-5 text-[#7C223D]" aria-hidden="true" />
                <h2 className="font-serif text-2xl font-medium">Mode Soirée intime &amp; PIN discret</h2>
              </div>
              <p className="text-sm text-[#6A5F69]">
                Protégez vos conversations avec un floutage instantané et un code PIN local optionnel à 4 chiffres.
              </p>
            </div>
            {onEnablePrivacy && (
              <button
                type="button"
                onClick={onEnablePrivacy}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-xs font-medium text-[#1E1821] hover:border-[#7C223D]"
              >
                <EyeOff className="w-4 h-4 text-[#7C223D]" aria-hidden="true" />
                <span>Tester le flou discret</span>
              </button>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder={pinEnabled ? 'Nouveau PIN (4 chiffres)' : 'Créer un PIN discret (4 chiffres)'}
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] font-mono text-sm tracking-[0.25em] text-[#1E1821]"
            />
            <button
              type="button"
              onClick={() => void handleSavePrivacyPin()}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#7C223D] text-white text-sm font-medium whitespace-nowrap"
            >
              {pinEnabled ? 'Mettre à jour le PIN' : 'Activer le PIN'}
            </button>
            {pinEnabled && (
              <button
                type="button"
                onClick={handleClearPrivacyPin}
                className="px-4 py-2.5 min-h-[44px] rounded-xl border border-[#E6DFD5] bg-white text-xs sm:text-sm font-medium text-[#8E1C2E] whitespace-nowrap"
              >
                Désactiver
              </button>
            )}
          </div>
          {pinNotice && (
            <p className="text-xs text-[#2E5A46] bg-[#ECF3EF] border border-[#B8D2C3] rounded-xl px-3.5 py-2.5">
              {pinNotice}
            </p>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-14 pb-24 space-y-8">
      <div className="text-center space-y-2.5">
        <p className="text-xs font-medium text-[#7C223D]">
          Accès libre · Aucun compte Google requis
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#1E1821]">
          Espace joueur
        </h1>
        <p className="text-sm sm:text-base text-[#6A5F69] max-w-lg mx-auto leading-relaxed">
          Créez votre accès personnel avec un code unique en quelques secondes. En cas d’oubli, demandez facilement un nouveau code à l’assistance.
        </p>
      </div>

      {/* Tabs */}
      <div className="bg-white border border-[#E6DFD5] rounded-2xl overflow-hidden">
        <div className="grid grid-cols-3 border-b border-[#E6DFD5] bg-[#FAF8F5] p-1.5 gap-1">
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl text-xs sm:text-sm font-medium transition-colors ${
              tab === 'create'
                ? 'bg-white text-[#1E1821] shadow-xs'
                : 'text-[#6A5F69] hover:text-[#1E1821]'
            }`}
          >
            <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Créer</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl text-xs sm:text-sm font-medium transition-colors ${
              tab === 'login'
                ? 'bg-white text-[#1E1821] shadow-xs'
                : 'text-[#6A5F69] hover:text-[#1E1821]'
            }`}
          >
            <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Connexion</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('assist');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl text-xs sm:text-sm font-medium transition-colors ${
              tab === 'assist'
                ? 'bg-white text-[#1E1821] shadow-xs'
                : 'text-[#6A5F69] hover:text-[#1E1821]'
            }`}
          >
            <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Code oublié</span>
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          {errorMsg && (
            <div role="alert" className="rounded-xl bg-[#FDF2F2] border border-[#EBCBCB] px-4 py-3 text-sm text-[#8E1C2E]">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div role="status" className="rounded-xl bg-[#ECF3EF] border border-[#B8D2C3] px-4 py-3 text-sm text-[#2E5A46]">
              {successMsg}
            </div>
          )}

          {tab === 'create' && (
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label htmlFor="plr-pseudo" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                  Votre prénom ou pseudo
                </label>
                <input
                  id="plr-pseudo"
                  type="text"
                  maxLength={40}
                  value={createPseudo}
                  onChange={(e) => setCreatePseudo(e.target.value)}
                  placeholder="Ex. Camille & Thomas"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="plr-contact" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                  Contact ou repère de récupération (optionnel)
                </label>
                <input
                  id="plr-contact"
                  type="text"
                  maxLength={120}
                  value={createContact}
                  onChange={(e) => setCreateContact(e.target.value)}
                  placeholder="Ex. email, WhatsApp ou indice utile pour l’assistance"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="plr-custom-code" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                  Code personnalisé (optionnel)
                </label>
                <input
                  id="plr-custom-code"
                  type="text"
                  maxLength={24}
                  value={createCustomCode}
                  onChange={(e) => setCreateCustomCode(e.target.value)}
                  placeholder="Laissez vide pour générer un code unique automatique"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full px-6 py-3 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] disabled:opacity-50"
              >
                {busy ? 'Création…' : 'Créer mon espace avec code unique'}
              </button>
            </form>
          )}

          {tab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-pseudo" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                  Votre prénom ou pseudo
                </label>
                <input
                  id="login-pseudo"
                  type="text"
                  value={loginPseudo}
                  onChange={(e) => setLoginPseudo(e.target.value)}
                  placeholder="Ex. Camille"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="login-code" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                  Votre code unique
                </label>
                <input
                  id="login-code"
                  type="password"
                  value={loginCode}
                  onChange={(e) => setLoginCode(e.target.value)}
                  placeholder="Ex. RN-7K4P-9M2X"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] font-mono text-[#1E1821] focus:bg-white focus:border-[#7C223D] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full px-6 py-3 min-h-[48px] rounded-xl bg-[#7C223D] text-white text-sm font-medium hover:bg-[#641B31] disabled:opacity-50"
              >
                {busy ? 'Vérification…' : 'Entrer dans mon espace'}
              </button>
              <button
                type="button"
                onClick={() => setTab('assist')}
                className="w-full text-xs text-[#6A5F69] hover:text-[#1E1821] underline underline-offset-4 py-1"
              >
                Code oublié ? Demander une modification à l’assistance
              </button>
            </form>
          )}

          {tab === 'assist' && (
            <div className="space-y-6">
              <form onSubmit={handleRequestReset} className="space-y-4">
                <p className="text-xs text-[#6A5F69] leading-relaxed">
                  Envoyez une demande à l’assistance. Un nouveau code unique vous sera attribué depuis la console de gestion.
                </p>
                <div>
                  <label htmlFor="ast-pseudo" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                    Pseudo concerné
                  </label>
                  <input
                    id="ast-pseudo"
                    type="text"
                    maxLength={40}
                    value={assistPseudo}
                    onChange={(e) => setAssistPseudo(e.target.value)}
                    placeholder="Ex. Camille"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="ast-contact" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                    Contact pour recevoir le nouveau code
                  </label>
                  <input
                    id="ast-contact"
                    type="text"
                    maxLength={120}
                    value={assistContact}
                    onChange={(e) => setAssistContact(e.target.value)}
                    placeholder="Ex. WhatsApp, SMS ou email"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="ast-msg" className="block text-sm font-medium text-[#1E1821] mb-1.5">
                    Précision pour l’assistance (optionnel)
                  </label>
                  <textarea
                    id="ast-msg"
                    rows={3}
                    maxLength={400}
                    value={assistMessage}
                    onChange={(e) => setAssistMessage(e.target.value)}
                    placeholder="Ex. J’ai oublié mon code unique."
                    className="w-full p-3.5 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] text-sm resize-y"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full px-6 py-3 min-h-[48px] rounded-xl bg-[#1E1821] text-white text-sm font-medium hover:bg-[#332B37] disabled:opacity-50"
                >
                  {busy ? 'Envoi…' : 'Envoyer la demande à l’assistance'}
                </button>
              </form>

              {localRequests.length > 0 && (
                <div className="pt-4 border-t border-[#E6DFD5] space-y-2.5">
                  <h3 className="text-xs font-medium text-[#6A5F69]">
                    Vos demandes enregistrées
                  </h3>
                  {localRequests.slice(0, 5).map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl bg-[#FAF8F5] border border-[#E6DFD5] p-3.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#1E1821]">{r.pseudo}</span>
                        <span
                          className={`font-medium ${
                            r.status === 'resolved'
                              ? 'text-[#2E5A46]'
                              : r.status === 'rejected'
                                ? 'text-[#8E1C2E]'
                                : 'text-[#B88A44]'
                          }`}
                        >
                          {r.status === 'resolved'
                            ? 'Code modifié'
                            : r.status === 'rejected'
                              ? 'Refusée'
                              : 'En attente'}
                        </span>
                      </div>
                      {r.adminNote && (
                        <p className="text-[#6A5F69] italic">Réponse assistance : {r.adminNote}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={onBackHome}
          className="text-sm text-[#6A5F69] hover:text-[#1E1821] underline underline-offset-4"
        >
          Retour à l’accueil
        </button>
      </div>
    </div>
  );
};
