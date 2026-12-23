import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type EmailKind =
  | 'player_confirm'
  | 'offline_answer_alert'
  | 'admin_code_change_otp'
  | 'admin_code_changed_alert'
  | 'admin_lockout_alert';

export type EmailCategory = 'player' | 'security';

export interface EmailSendResult {
  sent: boolean;
  configured: boolean;
  frozen?: boolean;
  reason?:
    | 'frozen_no_domain'
    | 'not_configured'
    | 'invalid_email'
    | 'daily_limit_reached'
    | 'player_budget_reserved'
    | 'recipient_daily_limit'
    | 'cooldown_active'
    | 'provider_error';
  messageId?: string;
  quota: EmailQuotaSnapshot;
}

export interface EmailQuotaSnapshot {
  day: string;
  configured: boolean;
  active: boolean;
  frozen: boolean;
  dailyLimit: number;
  securityReserve: number;
  playerBudget: number;
  totalSent: number;
  securitySent: number;
  playerSent: number;
  remainingTotal: number;
  remainingPlayer: number;
  remainingSecurity: number;
  blockedCount: number;
  byKind: Record<EmailKind, number>;
  recentEvents: Array<{
    ts: number;
    kind: EmailKind;
    status: 'sent' | 'blocked' | 'not_configured';
    note: string;
  }>;
}

interface PendingConfirmToken {
  tokenHash: string;
  email: string;
  pseudo: string;
  playerId: string | null;
  expiresAtMs: number;
  used: boolean;
}

interface PendingAdminOtp {
  codeHash: string;
  email: string;
  expiresAtMs: number;
  attempts: number;
  verifiedTokenHash: string | null;
  verifiedExpiresAtMs: number;
}

interface PersistedQuotaState {
  day: string;
  totalSent: number;
  securitySent: number;
  playerSent: number;
  blockedCount: number;
  byKind: Record<EmailKind, number>;
  cooldowns: Record<string, number>;
  recipientDailyCounts: Record<string, number>;
  confirmedEmails: Record<string, number>;
  recentEvents: EmailQuotaSnapshot['recentEvents'];
  emailsActive?: boolean;
}

export interface EmailEngineOptions {
  dailyLimit?: number;
  securityReserve?: number;
  recipientDailyLimit?: number;
  apiKey?: string;
  fromAddress?: string;
  adminAlertEmail?: string;
  domainVerified?: boolean;
  stateFilePath?: string | null;
  fetchImpl?: typeof fetch;
  nowFn?: () => number;
}

const DEFAULT_DAILY_LIMIT = 100;
const DEFAULT_SECURITY_RESERVE = 20;
const DEFAULT_RECIPIENT_DAILY_LIMIT = 3;
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const TEN_MINUTES_MS = 10 * 60 * 1000;
const ONE_MINUTE_MS = 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmailAddress(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 160) return false;
  return EMAIL_RE.test(trimmed);
}

export function normalizeEmailAddress(raw: unknown): string {
  return String(raw || '').trim().toLowerCase().slice(0, 160);
}

export function escapeHtml(raw: unknown): string {
  return String(raw || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function getEmailCategory(kind: EmailKind): EmailCategory {
  if (
    kind === 'admin_code_change_otp' ||
    kind === 'admin_code_changed_alert' ||
    kind === 'admin_lockout_alert'
  ) {
    return 'security';
  }
  return 'player';
}

export function utcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function emptyByKind(): Record<EmailKind, number> {
  return {
    player_confirm: 0,
    offline_answer_alert: 0,
    admin_code_change_otp: 0,
    admin_code_changed_alert: 0,
    admin_lockout_alert: 0,
  };
}

function createFreshState(day: string): PersistedQuotaState {
  return {
    day,
    totalSent: 0,
    securitySent: 0,
    playerSent: 0,
    blockedCount: 0,
    byKind: emptyByKind(),
    cooldowns: {},
    recipientDailyCounts: {},
    confirmedEmails: {},
    recentEvents: [],
  };
}

export function maskEmail(email: string): string {
  const clean = normalizeEmailAddress(email);
  const at = clean.indexOf('@');
  if (at <= 1) return '***';
  return `${clean.slice(0, 2)}***${clean.slice(at)}`;
}

export function buildEmailFrame(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:24px;background:#FAF8F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1E1821;">
    <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E6DFD5;border-radius:16px;overflow:hidden;">
      <div style="background:#7C223D;color:#FFFFFF;padding:18px 24px;">
        <div style="font-family:Georgia,serif;font-size:20px;letter-spacing:0.01em;">Retrouvons-nous</div>
      </div>
      <div style="padding:24px;line-height:1.55;font-size:14px;color:#1E1821;">
        <h1 style="margin:0 0 12px 0;font-family:Georgia,serif;font-size:22px;font-weight:600;color:#1E1821;">${escapeHtml(title)}</h1>
        ${bodyHtml}
      </div>
      <div style="padding:14px 24px;border-top:1px solid #E6DFD5;font-size:12px;color:#6A5F69;background:#FAF8F5;">
        Message automatique envoyé uniquement pour vos actions essentielles (quota protégé à 100/jour).
      </div>
    </div>
  </body>
</html>`;
}

export class EmailQuotaEngine {
  private readonly dailyLimit: number;
  private readonly securityReserve: number;
  private readonly recipientDailyLimit: number;
  private readonly apiKey: string;
  private readonly fromAddress: string;
  private readonly adminAlertEmail: string;
  private readonly stateFilePath: string | null;
  private readonly fetchImpl: typeof fetch;
  private readonly nowFn: () => number;
  private domainVerified: boolean;

  private state: PersistedQuotaState;
  private readonly confirmTokens = new Map<string, PendingConfirmToken>();
  private pendingAdminOtp: PendingAdminOtp | null = null;

  constructor(options: EmailEngineOptions = {}) {
    const rawDaily = Number(options.dailyLimit ?? process.env.EMAIL_DAILY_LIMIT ?? DEFAULT_DAILY_LIMIT);
    this.dailyLimit = Number.isFinite(rawDaily) ? Math.max(10, Math.min(1000, Math.floor(rawDaily))) : DEFAULT_DAILY_LIMIT;
    const rawReserve = Number(options.securityReserve ?? DEFAULT_SECURITY_RESERVE);
    this.securityReserve = Math.max(0, Math.min(this.dailyLimit, Math.floor(rawReserve)));
    this.recipientDailyLimit = Math.max(1, Math.min(20, Math.floor(options.recipientDailyLimit ?? DEFAULT_RECIPIENT_DAILY_LIMIT)));
    this.apiKey = String(options.apiKey ?? process.env.RESEND_API_KEY ?? '').trim();
    this.fromAddress = String(options.fromAddress ?? process.env.EMAIL_FROM ?? '').trim();
    this.adminAlertEmail = normalizeEmailAddress(
      options.adminAlertEmail ?? process.env.ADMIN_ALERT_EMAIL ?? 'lgfdeveloppeur@gmail.com',
    );
    this.stateFilePath =
      options.stateFilePath === undefined
        ? path.resolve(process.cwd(), '.data', 'email-quota.json')
        : options.stateFilePath;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.nowFn = options.nowFn ?? Date.now;

    this.state = this.loadState();
    this.domainVerified =
      options.domainVerified ??
      (typeof this.state.emailsActive === 'boolean'
        ? this.state.emailsActive
        : String(process.env.EMAIL_DOMAIN_VERIFIED || '').toLowerCase() === 'true');
    this.rollDayIfNeeded();
  }

  public isConfigured(): boolean {
    return Boolean(this.apiKey && this.fromAddress);
  }

  public isActive(): boolean {
    return this.isConfigured() && this.domainVerified;
  }

  public isFrozen(): boolean {
    return !this.domainVerified;
  }

  public setDomainVerified(active: boolean): EmailQuotaSnapshot {
    this.domainVerified = Boolean(active);
    this.state.emailsActive = this.domainVerified;
    this.recordEvent(
      'admin_code_changed_alert',
      this.domainVerified ? 'sent' : 'not_configured',
      this.domainVerified
        ? 'Envoi d’e-mails automatiques activé.'
        : 'Envoi d’e-mails automatiques gelé (mode sans domaine payant).',
    );
    this.persistState();
    return this.getQuotaSnapshot();
  }

  public getAdminAlertEmail(): string {
    return this.adminAlertEmail;
  }

  public isEmailConfirmed(email: string): boolean {
    const clean = normalizeEmailAddress(email);
    return Boolean(clean && this.state.confirmedEmails[clean]);
  }

  public getQuotaSnapshot(): EmailQuotaSnapshot {
    this.rollDayIfNeeded();
    const playerBudget = Math.max(0, this.dailyLimit - this.securityReserve);
    return {
      day: this.state.day,
      configured: this.isConfigured(),
      active: this.isActive(),
      frozen: this.isFrozen(),
      dailyLimit: this.dailyLimit,
      securityReserve: this.securityReserve,
      playerBudget,
      totalSent: this.state.totalSent,
      securitySent: this.state.securitySent,
      playerSent: this.state.playerSent,
      remainingTotal: Math.max(0, this.dailyLimit - this.state.totalSent),
      remainingPlayer: Math.max(
        0,
        Math.min(playerBudget - this.state.playerSent, this.dailyLimit - this.state.totalSent),
      ),
      remainingSecurity: Math.max(0, this.dailyLimit - this.state.totalSent),
      blockedCount: this.state.blockedCount,
      byKind: { ...this.state.byKind },
      recentEvents: this.state.recentEvents.slice(0, 20),
    };
  }

  private rollDayIfNeeded(): void {
    const today = utcDayKey(this.nowFn());
    if (this.state.day === today) return;
    const preservedConfirmed = { ...this.state.confirmedEmails };
    const preservedEmailsActive = this.state.emailsActive;
    const preservedCooldowns: Record<string, number> = {};
    const now = this.nowFn();
    for (const [k, exp] of Object.entries(this.state.cooldowns)) {
      if (exp > now) preservedCooldowns[k] = exp;
    }
    this.state = createFreshState(today);
    this.state.confirmedEmails = preservedConfirmed;
    this.state.emailsActive = preservedEmailsActive;
    this.state.cooldowns = preservedCooldowns;
    this.persistState();
  }

  private loadState(): PersistedQuotaState {
    const today = utcDayKey(this.nowFn());
    if (!this.stateFilePath) return createFreshState(today);
    try {
      if (!fs.existsSync(this.stateFilePath)) return createFreshState(today);
      const raw = fs.readFileSync(this.stateFilePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedQuotaState>;
      if (!parsed || typeof parsed !== 'object') return createFreshState(today);
      return {
        day: typeof parsed.day === 'string' ? parsed.day : today,
        totalSent: Number(parsed.totalSent) || 0,
        securitySent: Number(parsed.securitySent) || 0,
        playerSent: Number(parsed.playerSent) || 0,
        blockedCount: Number(parsed.blockedCount) || 0,
        byKind: { ...emptyByKind(), ...(parsed.byKind || {}) },
        cooldowns: parsed.cooldowns && typeof parsed.cooldowns === 'object' ? parsed.cooldowns : {},
        recipientDailyCounts:
          parsed.recipientDailyCounts && typeof parsed.recipientDailyCounts === 'object'
            ? parsed.recipientDailyCounts
            : {},
        confirmedEmails:
          parsed.confirmedEmails && typeof parsed.confirmedEmails === 'object'
            ? parsed.confirmedEmails
            : {},
        recentEvents: Array.isArray(parsed.recentEvents) ? parsed.recentEvents.slice(0, 30) : [],
        ...(typeof parsed.emailsActive === 'boolean' ? { emailsActive: parsed.emailsActive } : {}),
      };
    } catch {
      return createFreshState(today);
    }
  }

  private persistState(): void {
    if (!this.stateFilePath) return;
    try {
      const dir = path.dirname(this.stateFilePath);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(this.stateFilePath, JSON.stringify(this.state, null, 2), 'utf8');
    } catch {
      // ignore disk write issues in read-only runtimes
    }
  }

  private recordEvent(kind: EmailKind, status: 'sent' | 'blocked' | 'not_configured', note: string): void {
    this.state.recentEvents.unshift({
      ts: this.nowFn(),
      kind,
      status,
      note: note.slice(0, 120),
    });
    if (this.state.recentEvents.length > 30) {
      this.state.recentEvents.length = 30;
    }
  }

  public canSend(params: {
    kind: EmailKind;
    to: string;
    cooldownKey: string;
  }): { ok: true } | { ok: false; reason: NonNullable<EmailSendResult['reason']>; note: string } {
    this.rollDayIfNeeded();
    const to = normalizeEmailAddress(params.to);
    if (!isValidEmailAddress(to)) {
      return { ok: false, reason: 'invalid_email', note: 'Adresse e-mail invalide.' };
    }
    const now = this.nowFn();
    const category = getEmailCategory(params.kind);

    if (this.state.totalSent >= this.dailyLimit) {
      return {
        ok: false,
        reason: 'daily_limit_reached',
        note: `Plafond quotidien atteint (${this.dailyLimit}/jour).`,
      };
    }

    const playerBudget = Math.max(0, this.dailyLimit - this.securityReserve);
    if (category === 'player' && this.state.playerSent >= playerBudget) {
      return {
        ok: false,
        reason: 'player_budget_reserved',
        note: `Budget joueurs atteint (${playerBudget}/jour — ${this.securityReserve} réservés à la sécurité Pro).`,
      };
    }

    const cooldownUntil = this.state.cooldowns[params.cooldownKey] || 0;
    if (cooldownUntil > now) {
      return {
        ok: false,
        reason: 'cooldown_active',
        note: `Envoi temporairement limité (anti-doublon) pour ${maskEmail(to)}.`,
      };
    }

    if (category === 'player') {
      const recipientKey = sha256Hex(to).slice(0, 16);
      const sentToRecipient = this.state.recipientDailyCounts[recipientKey] || 0;
      if (sentToRecipient >= this.recipientDailyLimit) {
        return {
          ok: false,
          reason: 'recipient_daily_limit',
          note: `Plafond quotidien atteint pour ${maskEmail(to)} (${this.recipientDailyLimit}/jour).`,
        };
      }
    }

    return { ok: true };
  }

  private async dispatchEmail(params: {
    kind: EmailKind;
    to: string;
    subject: string;
    html: string;
    cooldownKey: string;
    cooldownMs: number;
  }): Promise<EmailSendResult> {
    const check = this.canSend({
      kind: params.kind,
      to: params.to,
      cooldownKey: params.cooldownKey,
    });
    if (!check.ok) {
      this.state.blockedCount += 1;
      this.recordEvent(params.kind, 'blocked', check.note);
      this.persistState();
      return {
        sent: false,
        configured: this.isConfigured(),
        reason: check.reason,
        quota: this.getQuotaSnapshot(),
      };
    }

    if (this.isFrozen()) {
      this.recordEvent(
        params.kind,
        'not_configured',
        'Envoi gelé (optionnel tant qu’aucun domaine payant n’est vérifié).',
      );
      this.persistState();
      return {
        sent: false,
        configured: this.isConfigured(),
        frozen: true,
        reason: 'frozen_no_domain',
        quota: this.getQuotaSnapshot(),
      };
    }

    if (!this.isConfigured()) {
      this.recordEvent(params.kind, 'not_configured', 'RESEND_API_KEY ou EMAIL_FROM non configuré.');
      this.persistState();
      return {
        sent: false,
        configured: false,
        frozen: false,
        reason: 'not_configured',
        quota: this.getQuotaSnapshot(),
      };
    }

    const to = normalizeEmailAddress(params.to);
    try {
      const resp = await this.fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.fromAddress,
          to: [to],
          subject: params.subject,
          html: params.html,
        }),
      });
      if (!resp.ok) {
        this.state.blockedCount += 1;
        this.recordEvent(params.kind, 'blocked', `Erreur fournisseur e-mail (HTTP ${resp.status}).`);
        this.persistState();
        return {
          sent: false,
          configured: true,
          reason: 'provider_error',
          quota: this.getQuotaSnapshot(),
        };
      }
      const data = (await resp.json().catch(() => ({}))) as { id?: string };
      const category = getEmailCategory(params.kind);
      this.state.totalSent += 1;
      if (category === 'security') this.state.securitySent += 1;
      else this.state.playerSent += 1;
      this.state.byKind[params.kind] += 1;
      this.state.cooldowns[params.cooldownKey] = this.nowFn() + params.cooldownMs;
      if (category === 'player') {
        const recipientKey = sha256Hex(to).slice(0, 16);
        this.state.recipientDailyCounts[recipientKey] =
          (this.state.recipientDailyCounts[recipientKey] || 0) + 1;
      }
      this.recordEvent(params.kind, 'sent', `Envoyé à ${maskEmail(to)}.`);
      this.persistState();
      return {
        sent: true,
        configured: true,
        messageId: typeof data.id === 'string' ? data.id : undefined,
        quota: this.getQuotaSnapshot(),
      };
    } catch {
      this.state.blockedCount += 1;
      this.recordEvent(params.kind, 'blocked', 'Erreur réseau vers le service e-mail.');
      this.persistState();
      return {
        sent: false,
        configured: true,
        reason: 'provider_error',
        quota: this.getQuotaSnapshot(),
      };
    }
  }

  public async sendPlayerConfirmationEmail(params: {
    email: string;
    pseudo: string;
    playerId: string | null;
    appOrigin: string;
  }): Promise<EmailSendResult> {
    const cleanEmail = normalizeEmailAddress(params.email);
    const cleanPseudo = String(params.pseudo || 'Joueur').trim().slice(0, 40) || 'Joueur';
    const rawToken = crypto.randomBytes(24).toString('base64url');
    const tokenHash = sha256Hex(rawToken);
    const confirmUrl = `${params.appOrigin.replace(/\/$/, '')}/?confirm_email=${encodeURIComponent(rawToken)}`;

    const html = buildEmailFrame(
      'Confirmez votre adresse e-mail',
      `<p>Bonjour <strong>${escapeHtml(cleanPseudo)}</strong>,</p>
       <p>Cliquez sur le bouton ci-dessous pour confirmer votre adresse sur <strong>Retrouvons-nous</strong>. Ce lien unique expire dans 24 heures.</p>
       <p style="margin:22px 0;">
         <a href="${escapeHtml(confirmUrl)}" style="display:inline-block;padding:12px 22px;background:#7C223D;color:#FFFFFF;text-decoration:none;border-radius:10px;font-weight:600;">
           Confirmer mon inscription
         </a>
       </p>
       <p style="font-size:12px;color:#6A5F69;">Si vous n’êtes pas à l’origine de cette demande, ignorez simplement ce message.</p>`,
    );

    const result = await this.dispatchEmail({
      kind: 'player_confirm',
      to: cleanEmail,
      subject: 'Retrouvons-nous — Confirmez votre inscription',
      html,
      cooldownKey: `confirm:${sha256Hex(cleanEmail).slice(0, 16)}`,
      cooldownMs: SIX_HOURS_MS,
    });

    if (result.sent) {
      this.confirmTokens.set(tokenHash, {
        tokenHash,
        email: cleanEmail,
        pseudo: cleanPseudo,
        playerId: params.playerId,
        expiresAtMs: this.nowFn() + ONE_DAY_MS,
        used: false,
      });
    }
    return result;
  }

  public verifyPlayerConfirmationToken(rawToken: string): {
    ok: boolean;
    email?: string;
    pseudo?: string;
    playerId?: string | null;
    error?: string;
  } {
    const clean = String(rawToken || '').trim();
    if (clean.length < 16 || clean.length > 128) {
      return { ok: false, error: 'Lien de confirmation invalide.' };
    }
    const tokenHash = sha256Hex(clean);
    const entry = this.confirmTokens.get(tokenHash);
    if (!entry) {
      return { ok: false, error: 'Lien de confirmation introuvable ou expiré.' };
    }
    if (entry.used) {
      return { ok: false, error: 'Ce lien unique a déjà été utilisé.' };
    }
    if (entry.expiresAtMs < this.nowFn()) {
      this.confirmTokens.delete(tokenHash);
      return { ok: false, error: 'Ce lien de confirmation a expiré.' };
    }
    entry.used = true;
    this.state.confirmedEmails[entry.email] = this.nowFn();
    this.persistState();
    return {
      ok: true,
      email: entry.email,
      pseudo: entry.pseudo,
      playerId: entry.playerId,
    };
  }

  public async sendOfflineAnswerAlert(params: {
    toEmail: string;
    recipientName: string;
    senderName: string;
    roomCode: string;
    appOrigin: string;
    isPaused: boolean;
  }): Promise<EmailSendResult> {
    const cleanEmail = normalizeEmailAddress(params.toEmail);
    const roomUrl = `${params.appOrigin.replace(/\/$/, '')}/?room=${encodeURIComponent(params.roomCode)}`;
    const html = buildEmailFrame(
      'Une réponse vous attend',
      `<p>Bonjour <strong>${escapeHtml(params.recipientName)}</strong>,</p>
       <p><strong>${escapeHtml(params.senderName)}</strong> a scellé une nouvelle réponse dans le salon privé <strong>${escapeHtml(params.roomCode)}</strong>${
         params.isPaused ? ' (partie en pause)' : ''
       }.</p>
       <p>Pour préserver le mystère, la réponse reste secrète jusqu’à votre tour.</p>
       <p style="margin:22px 0;">
         <a href="${escapeHtml(roomUrl)}" style="display:inline-block;padding:12px 22px;background:#2E5A46;color:#FFFFFF;text-decoration:none;border-radius:10px;font-weight:600;">
           Reprendre le salon ${escapeHtml(params.roomCode)}
         </a>
       </p>
       <p style="font-size:12px;color:#6A5F69;">Vous recevez au maximum une alerte par salon toutes les 6 heures lorsque vous êtes hors ligne.</p>`,
    );

    return this.dispatchEmail({
      kind: 'offline_answer_alert',
      to: cleanEmail,
      subject: `Retrouvons-nous — ${params.senderName} a répondu (salon ${params.roomCode})`,
      html,
      cooldownKey: `offline:${params.roomCode}:${sha256Hex(cleanEmail).slice(0, 16)}`,
      cooldownMs: SIX_HOURS_MS,
    });
  }

  public async sendAdminCodeChangeOtp(params: {
    email?: string;
  }): Promise<EmailSendResult> {
    const targetEmail = normalizeEmailAddress(params.email || this.adminAlertEmail);
    const otp = String(crypto.randomInt(100000, 1000000));
    const codeHash = sha256Hex(otp);

    const html = buildEmailFrame(
      'Code unique de sécurité Pro',
      `<p>Une demande de <strong>modification du code d’accès Espace Pro</strong> vient d’être initiée.</p>
       <p style="margin:20px 0;text-align:center;">
         <span style="display:inline-block;padding:14px 26px;background:#FAF8F5;border:1px solid #E6DFD5;border-radius:12px;font-family:monospace;font-size:28px;font-weight:700;letter-spacing:0.25em;color:#7C223D;">
           ${otp}
         </span>
       </p>
       <p>Ce code unique est valable <strong>10 minutes</strong> et ne peut être utilisé qu’une seule fois.</p>
       <p style="font-size:12px;color:#8E1C2E;">Si vous n’êtes pas à l’origine de cette demande, ne partagez jamais ce code et vérifiez l’accès à votre compte Google.</p>`,
    );

    const result = await this.dispatchEmail({
      kind: 'admin_code_change_otp',
      to: targetEmail,
      subject: 'Retrouvons-nous Pro — Code unique de vérification',
      html,
      cooldownKey: `admin_otp:${sha256Hex(targetEmail).slice(0, 16)}`,
      cooldownMs: ONE_MINUTE_MS,
    });

    if (result.sent) {
      this.pendingAdminOtp = {
        codeHash,
        email: targetEmail,
        expiresAtMs: this.nowFn() + TEN_MINUTES_MS,
        attempts: 0,
        verifiedTokenHash: null,
        verifiedExpiresAtMs: 0,
      };
    }
    return result;
  }

  public verifyAdminCodeChangeOtp(rawCode: string): {
    ok: boolean;
    error?: string;
    approvalToken?: string;
  } {
    const clean = String(rawCode || '').replace(/\D/g, '').slice(0, 6);
    if (!this.pendingAdminOtp) {
      return { ok: false, error: 'Demandez d’abord un code de vérification par e-mail.' };
    }
    const now = this.nowFn();
    if (this.pendingAdminOtp.expiresAtMs < now) {
      this.pendingAdminOtp = null;
      return { ok: false, error: 'Le code de vérification a expiré. Demandez un nouveau code.' };
    }
    if (this.pendingAdminOtp.attempts >= 5) {
      this.pendingAdminOtp = null;
      return { ok: false, error: 'Trop de tentatives incorrectes. Demandez un nouveau code.' };
    }
    this.pendingAdminOtp.attempts += 1;
    const expected = Buffer.from(this.pendingAdminOtp.codeHash, 'hex');
    const actual = Buffer.from(sha256Hex(clean), 'hex');
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
      return { ok: false, error: 'Code de vérification incorrect.' };
    }
    const approvalToken = crypto.randomBytes(24).toString('base64url');
    this.pendingAdminOtp.verifiedTokenHash = sha256Hex(approvalToken);
    this.pendingAdminOtp.verifiedExpiresAtMs = now + TEN_MINUTES_MS;
    return { ok: true, approvalToken };
  }

  public consumeAdminCodeChangeApproval(approvalToken: string): boolean {
    if (!this.pendingAdminOtp || !this.pendingAdminOtp.verifiedTokenHash) return false;
    if (this.pendingAdminOtp.verifiedExpiresAtMs < this.nowFn()) {
      this.pendingAdminOtp = null;
      return false;
    }
    const expected = Buffer.from(this.pendingAdminOtp.verifiedTokenHash, 'hex');
    const actual = Buffer.from(sha256Hex(String(approvalToken || '')), 'hex');
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
      return false;
    }
    this.pendingAdminOtp = null;
    return true;
  }

  public async sendAdminCodeChangedAlert(params: { email?: string } = {}): Promise<EmailSendResult> {
    const targetEmail = normalizeEmailAddress(params.email || this.adminAlertEmail);
    const when = new Date(this.nowFn()).toLocaleString('fr-FR', { timeZone: 'UTC' });
    const html = buildEmailFrame(
      'Code Espace Pro modifié',
      `<p>Le code d’accès unique de votre <strong>Espace Pro Retrouvons-nous</strong> a été modifié avec succès le <strong>${escapeHtml(when)} (UTC)</strong>.</p>
       <p style="font-size:12px;color:#8E1C2E;">Si vous n’avez pas effectué cette modification, verrouillez immédiatement votre console et changez votre mot de passe Google.</p>`,
    );
    return this.dispatchEmail({
      kind: 'admin_code_changed_alert',
      to: targetEmail,
      subject: 'Retrouvons-nous Pro — Alerte : code d’accès modifié',
      html,
      cooldownKey: `admin_changed:${sha256Hex(targetEmail).slice(0, 16)}`,
      cooldownMs: ONE_MINUTE_MS,
    });
  }

  public async sendAdminLockoutAlert(params: { failedAttempts: number; email?: string }): Promise<EmailSendResult> {
    const targetEmail = normalizeEmailAddress(params.email || this.adminAlertEmail);
    const when = new Date(this.nowFn()).toLocaleString('fr-FR', { timeZone: 'UTC' });
    const html = buildEmailFrame(
      'Alerte sécurité : verrouillage Espace Pro',
      `<p>Votre <strong>Espace Pro Retrouvons-nous</strong> a été temporairement verrouillé après <strong>${params.failedAttempts} tentatives échouées</strong> le ${escapeHtml(when)} (UTC).</p>
       <p style="font-size:12px;color:#6A5F69;">Par sécurité, cette alerte est limitée à une notification toutes les 6 heures.</p>`,
    );
    return this.dispatchEmail({
      kind: 'admin_lockout_alert',
      to: targetEmail,
      subject: 'Retrouvons-nous Pro — Alerte de verrouillage sécurité',
      html,
      cooldownKey: `admin_lockout:${sha256Hex(targetEmail).slice(0, 16)}`,
      cooldownMs: SIX_HOURS_MS,
    });
  }
}
