import assert from 'node:assert/strict';
import test from 'node:test';
import { EmailQuotaEngine, escapeHtml, isValidEmailAddress } from './emailService.ts';

function makeMockFetch() {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  const fn: typeof fetch = async (input, init) => {
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    calls.push({ url: String(input), body });
    return new Response(JSON.stringify({ id: `msg_${calls.length}` }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  return { fn, calls };
}

test('validation d’adresse e-mail et échappement HTML', () => {
  assert.equal(isValidEmailAddress('camille@example.com'), true);
  assert.equal(isValidEmailAddress('pas-un-email'), false);
  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
});

test('non configuré sans clé Resend : aucun faux envoi et message honnête', async () => {
  const engine = new EmailQuotaEngine({
    apiKey: '',
    fromAddress: '',
    domainVerified: true,
    stateFilePath: null,
  });
  const res = await engine.sendPlayerConfirmationEmail({
    email: 'joueur@example.com',
    pseudo: 'Camille',
    playerId: 'p1',
    appOrigin: 'https://retrouvons.app',
  });
  assert.equal(res.sent, false);
  assert.equal(res.configured, false);
  assert.equal(res.reason, 'not_configured');
  assert.equal(res.quota.totalSent, 0);
});

test('lien unique de confirmation : anti-doublon 6h et usage unique', async () => {
  const { fn, calls } = makeMockFetch();
  let now = Date.UTC(2026, 11, 23, 12, 0, 0);
  const engine = new EmailQuotaEngine({
    apiKey: 're_test_key',
    fromAddress: 'Retrouvons-nous <noreply@example.com>',
    domainVerified: true,
    stateFilePath: null,
    fetchImpl: fn,
    nowFn: () => now,
  });

  const first = await engine.sendPlayerConfirmationEmail({
    email: 'camille@example.com',
    pseudo: 'Camille',
    playerId: 'p1',
    appOrigin: 'https://retrouvons.app',
  });
  assert.equal(first.sent, true);
  assert.equal(calls.length, 1);

  const html = String(calls[0].body.html || '');
  const match = html.match(/confirm_email=([A-Za-z0-9_-]+)/);
  assert.ok(match && match[1]);
  const token = match[1];

  const dup = await engine.sendPlayerConfirmationEmail({
    email: 'camille@example.com',
    pseudo: 'Camille',
    playerId: 'p1',
    appOrigin: 'https://retrouvons.app',
  });
  assert.equal(dup.sent, false);
  assert.equal(dup.reason, 'cooldown_active');

  const ok1 = engine.verifyPlayerConfirmationToken(token);
  assert.equal(ok1.ok, true);
  assert.equal(ok1.email, 'camille@example.com');
  assert.equal(engine.isEmailConfirmed('camille@example.com'), true);

  const ok2 = engine.verifyPlayerConfirmationToken(token);
  assert.equal(ok2.ok, false);
});

test('quota 100/jour strict avec réserve de 20 e-mails sécurité Pro', async () => {
  const { fn } = makeMockFetch();
  const engine = new EmailQuotaEngine({
    apiKey: 're_test_key',
    fromAddress: 'Retrouvons-nous <noreply@example.com>',
    domainVerified: true,
    dailyLimit: 25,
    securityReserve: 5,
    recipientDailyLimit: 3,
    stateFilePath: null,
    fetchImpl: fn,
  });

  // 20 player emails allowed (25 - 5 reserve)
  for (let i = 0; i < 20; i++) {
    const res = await engine.sendOfflineAnswerAlert({
      toEmail: `u${i}@example.com`,
      recipientName: `U${i}`,
      senderName: 'Hôte',
      roomCode: 'AB12CD',
      appOrigin: 'https://retrouvons.app',
      isPaused: true,
    });
    assert.equal(res.sent, true);
  }

  // 21st player email must be blocked to preserve Pro security reserve
  const blocked = await engine.sendOfflineAnswerAlert({
    toEmail: 'overflow@example.com',
    recipientName: 'Over',
    senderName: 'Hôte',
    roomCode: 'AB12CD',
    appOrigin: 'https://retrouvons.app',
    isPaused: true,
  });
  assert.equal(blocked.sent, false);
  assert.equal(blocked.reason, 'player_budget_reserved');

  // Security OTP email MUST still go through using reserved share!
  const secRes = await engine.sendAdminCodeChangeOtp({ email: 'admin@example.com' });
  assert.equal(secRes.sent, true);
  assert.equal(secRes.quota.securitySent, 1);
  assert.equal(secRes.quota.playerSent, 20);
});

test('OTP espace Pro : vérification temps constant, expiration et consommation unique', async () => {
  const { fn, calls } = makeMockFetch();
  let now = Date.UTC(2026, 11, 23, 12, 0, 0);
  const engine = new EmailQuotaEngine({
    apiKey: 're_test_key',
    fromAddress: 'Retrouvons-nous <noreply@example.com>',
    domainVerified: true,
    stateFilePath: null,
    fetchImpl: fn,
    nowFn: () => now,
  });

  const sent = await engine.sendAdminCodeChangeOtp({ email: 'admin@example.com' });
  assert.equal(sent.sent, true);
  const html = String(calls[0].body.html || '');
  const codeMatch = html.match(/\b(\d{6})\b/);
  assert.ok(codeMatch && codeMatch[1]);
  const otp = codeMatch[1];

  assert.equal(engine.verifyAdminCodeChangeOtp('000000').ok, false);
  const verified = engine.verifyAdminCodeChangeOtp(otp);
  assert.equal(verified.ok, true);
  assert.ok(verified.approvalToken);

  assert.equal(engine.consumeAdminCodeChangeApproval(verified.approvalToken!), true);
  assert.equal(engine.consumeAdminCodeChangeApproval(verified.approvalToken!), false);
});

test('mode gelé par défaut sans domaine payant : aucun appel Resend et zéro erreur', async () => {
  const { fn, calls } = makeMockFetch();
  const engine = new EmailQuotaEngine({
    apiKey: 're_test_key',
    fromAddress: 'Retrouvons-nous <onboarding@resend.dev>',
    stateFilePath: null,
    fetchImpl: fn,
  });

  assert.equal(engine.isFrozen(), true);
  assert.equal(engine.isActive(), false);
  const res = await engine.sendPlayerConfirmationEmail({
    email: 'ami@example.com',
    pseudo: 'Lucas',
    playerId: 'p2',
    appOrigin: 'https://retrouvons.app',
  });
  assert.equal(res.sent, false);
  assert.equal(res.frozen, true);
  assert.equal(res.reason, 'frozen_no_domain');
  assert.equal(calls.length, 0);
  assert.equal(res.quota.totalSent, 0);
});
