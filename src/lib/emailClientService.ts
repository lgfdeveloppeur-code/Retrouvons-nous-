import { auth } from './firebase';

export interface EmailQuotaSummary {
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
  byKind: {
    player_confirm: number;
    offline_answer_alert: number;
    admin_code_change_otp: number;
    admin_code_changed_alert: number;
    admin_lockout_alert: number;
  };
  recentEvents: Array<{
    ts: number;
    kind: string;
    status: 'sent' | 'blocked' | 'not_configured';
    note: string;
  }>;
}

export interface EmailActionResult {
  sent?: boolean;
  ok?: boolean;
  configured?: boolean;
  reason?: string;
  error?: string;
  approvalToken?: string;
  email?: string;
  pseudo?: string;
  playerId?: string | null;
  quota?: EmailQuotaSummary;
}

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function fetchPublicEmailStatus(): Promise<{
  configured: boolean;
  active: boolean;
  frozen: boolean;
  dailyLimit: number;
  securityReserve: number;
  playerBudget: number;
}> {
  try {
    const resp = await fetch('/api/email/status');
    if (!resp.ok) {
      return { configured: false, active: false, frozen: true, dailyLimit: 100, securityReserve: 20, playerBudget: 80 };
    }
    return (await resp.json()) as {
      configured: boolean;
      active: boolean;
      frozen: boolean;
      dailyLimit: number;
      securityReserve: number;
      playerBudget: number;
    };
  } catch {
    return { configured: false, active: false, frozen: true, dailyLimit: 100, securityReserve: 20, playerBudget: 80 };
  }
}

export async function requestPlayerEmailConfirmation(params: {
  email: string;
  pseudo: string;
  playerId?: string | null;
}): Promise<EmailActionResult> {
  const resp = await fetch('/api/email/request-confirmation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: params.email,
      pseudo: params.pseudo,
      playerId: params.playerId || null,
    }),
  });
  return (await resp.json().catch(() => ({ ok: false, error: 'Réponse invalide.' }))) as EmailActionResult;
}

export async function confirmPlayerEmailToken(token: string): Promise<EmailActionResult> {
  const resp = await fetch('/api/email/confirm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  return (await resp.json().catch(() => ({ ok: false, error: 'Réponse invalide.' }))) as EmailActionResult;
}

export async function fetchAdminEmailQuota(): Promise<EmailQuotaSummary | null> {
  try {
    const headers = await getAdminAuthHeaders();
    if (!headers.Authorization) return null;
    const resp = await fetch('/api/email/admin/quota', { headers });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { quota?: EmailQuotaSummary };
    return data.quota || null;
  } catch {
    return null;
  }
}

export async function requestAdminCodeChangeOtp(): Promise<EmailActionResult> {
  const headers = await getAdminAuthHeaders();
  const resp = await fetch('/api/email/admin/code-otp', {
    method: 'POST',
    headers,
  });
  return (await resp.json().catch(() => ({ sent: false, error: 'Erreur réseau.' }))) as EmailActionResult;
}

export async function verifyAdminCodeChangeOtp(code: string): Promise<EmailActionResult> {
  const headers = await getAdminAuthHeaders();
  const resp = await fetch('/api/email/admin/code-otp/verify', {
    method: 'POST',
    headers,
    body: JSON.stringify({ code }),
  });
  return (await resp.json().catch(() => ({ ok: false, error: 'Erreur réseau.' }))) as EmailActionResult;
}

export async function notifyAdminCodeChanged(approvalToken?: string | null): Promise<EmailActionResult> {
  const headers = await getAdminAuthHeaders();
  const resp = await fetch('/api/email/admin/code-changed', {
    method: 'POST',
    headers,
    body: JSON.stringify({ approvalToken: approvalToken || '' }),
  });
  return (await resp.json().catch(() => ({ ok: false, error: 'Erreur réseau.' }))) as EmailActionResult;
}

export async function notifyAdminLockoutAlert(failedAttempts: number): Promise<void> {
  try {
    const headers = await getAdminAuthHeaders();
    if (!headers.Authorization) return;
    await fetch('/api/email/admin/lockout-alert', {
      method: 'POST',
      headers,
      body: JSON.stringify({ failedAttempts }),
    });
  } catch {
    // non-blocking best-effort alert
  }
}

export async function toggleAdminEmails(active: boolean): Promise<EmailQuotaSummary | null> {
  try {
    const headers = await getAdminAuthHeaders();
    if (!headers.Authorization) return null;
    const resp = await fetch('/api/email/admin/toggle', {
      method: 'POST',
      headers,
      body: JSON.stringify({ active }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { quota?: EmailQuotaSummary };
    return data.quota || null;
  } catch {
    return null;
  }
}

export function formatEmailReasonFr(reason?: string): string {
  switch (reason) {
    case 'frozen_no_domain':
      return 'E-mails automatiques mis en pause (optionnels sans nom de domaine payant). Vos alertes passent par la cloche, le navigateur et WhatsApp.';
    case 'not_configured':
      return 'Envoi e-mail serveur pas encore activé (ajoutez RESEND_API_KEY et EMAIL_FROM dans les Secrets).';
    case 'invalid_email':
      return 'Adresse e-mail invalide.';
    case 'daily_limit_reached':
      return 'Quota quotidien global atteint (100/jour). Réessaie demain.';
    case 'player_budget_reserved':
      return 'Budget e-mail joueurs du jour atteint (les 20 derniers envois sont réservés à la sécurité Pro).';
    case 'recipient_daily_limit':
      return 'Plafond quotidien atteint pour cette adresse (3 e-mails/jour max).';
    case 'cooldown_active':
      return 'Un e-mail a déjà été envoyé récemment (protection anti-doublon du quota).';
    case 'provider_error':
      return 'Le fournisseur d’e-mail a refusé l’envoi. Vérifiez votre domaine expéditeur Resend.';
    default:
      return 'Impossible d’envoyer l’e-mail pour le moment.';
  }
}
