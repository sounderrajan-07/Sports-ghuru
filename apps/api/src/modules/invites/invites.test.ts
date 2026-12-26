import assert from 'assert';
import {
  buildInviteShareMessages,
  buildMatchIcsContent,
  canResendInvite,
  formatInviteCountSummary,
  humanInviteRole,
  humanInviteStatus,
  isInviteExpired,
  maskInviteMobile,
  validateInviteMobile,
} from '@sports-ghuru/shared';
import {
  decryptInviteMobile,
  encryptInviteMobile,
  generateSignedInviteToken,
  hashInviteMobile,
  hashInviteToken,
  verifySignedInviteTokenFormat,
} from '../../utils/inviteCrypto.js';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('📨 Running Phase 2 — Mobile Invitation QA Suite...');

test('1. Indian +91 mobile validation (EN/TA errors + pasted prefix)', () => {
  const ok1 = validateInviteMobile('+91', '9876543210');
  assert.strictEqual(ok1.valid, true);
  assert.strictEqual(ok1.e164, '+919876543210');

  const pasted = validateInviteMobile('+91', '+91 98765 43210');
  assert.strictEqual(pasted.valid, true);
  assert.strictEqual(pasted.nationalNumber, '9876543210');

  const badStart = validateInviteMobile('+91', '5123456789');
  assert.strictEqual(badStart.valid, false);
  assert.ok(badStart.errorEn && badStart.errorEn.includes('6–9'));
  assert.ok(badStart.errorTa && badStart.errorTa.includes('6–9'));

  const badLen = validateInviteMobile('+91', '98765');
  assert.strictEqual(badLen.valid, false);

  const intl = validateInviteMobile('+65', '91234567');
  assert.strictEqual(intl.valid, true);
  assert.strictEqual(intl.e164, '+6591234567');
});

test('2. Privacy: phone encrypted at rest, deterministic HMAC hash, masked display', () => {
  const e164 = '+919876543210';
  const h1 = hashInviteMobile(e164);
  const h2 = hashInviteMobile(e164);
  assert.strictEqual(h1, h2);
  assert.ok(!h1.includes('9876543210'), 'Hash must never contain plaintext phone');

  const enc = encryptInviteMobile(e164);
  assert.ok(!enc.includes('9876543210'), 'Ciphertext must never contain plaintext phone');
  assert.strictEqual(decryptInviteMobile(enc), e164);

  const masked = maskInviteMobile('+91', '9876543210');
  assert.strictEqual(masked, '+91 ••••••3210');
  assert.ok(!masked.includes('987654'));
});

test('3. Signed single-purpose token verification rejects tampering', () => {
  const { rawToken, tokenHash } = generateSignedInviteToken();
  assert.strictEqual(verifySignedInviteTokenFormat(rawToken), true);
  assert.strictEqual(hashInviteToken(rawToken), tokenHash);
  assert.strictEqual(verifySignedInviteTokenFormat(`${rawToken}x`), false);
  assert.strictEqual(verifySignedInviteTokenFormat('tampered.token'), false);
  assert.ok(!rawToken.includes('9876543210'));
});

test('4. EN/TA WhatsApp & SMS share messages never leak mobile numbers', () => {
  const acceptUrl = 'https://sportsghuru.app/invite/abc.def';
  const msgs = buildInviteShareMessages({
    targetTitle: 'RCB vs CSK • T20',
    team1Name: 'RCB',
    team2Name: 'CSK',
    teamName: 'CSK',
    role: 'PLAYER',
    venue: 'Chepauk, Chennai',
    dateDMY: '26/12/2026',
    acceptUrl,
  });
  assert.ok(msgs.whatsappEn.includes('RCB vs CSK') && msgs.whatsappEn.includes(acceptUrl));
  assert.ok(msgs.whatsappTa.includes('RCB vs CSK') && msgs.whatsappTa.includes(acceptUrl));
  assert.ok(msgs.smsEn.includes(acceptUrl));
  assert.ok(msgs.whatsappUrlEn.startsWith('https://wa.me/?text='));
  assert.ok(!msgs.whatsappEn.includes('9876543210'));
});

test('5. State lifecycle helpers: resend limit, expiry, status labels, summary', () => {
  assert.strictEqual(humanInviteStatus('INVITED'), 'Pending');
  assert.strictEqual(humanInviteStatus('ACCEPTED'), 'Accepted');
  assert.strictEqual(humanInviteStatus('REVOKED'), 'Cancelled');
  assert.strictEqual(humanInviteRole('UMPIRE'), 'Umpire / Referee');
  assert.strictEqual(formatInviteCountSummary(9, 11), '9/11 confirmed');

  assert.strictEqual(canResendInvite({ state: 'INVITED', resendCount: 0, maxResends: 3 }), true);
  assert.strictEqual(canResendInvite({ state: 'INVITED', resendCount: 3, maxResends: 3 }), false);
  assert.strictEqual(canResendInvite({ state: 'ACCEPTED', resendCount: 0, maxResends: 3 }), false);
  assert.strictEqual(canResendInvite({ state: 'REVOKED', resendCount: 0, maxResends: 3 }), false);

  assert.strictEqual(isInviteExpired(new Date(Date.now() - 1000)), true);
  assert.strictEqual(isInviteExpired(new Date(Date.now() + 60_000)), false);
});

test('6. Calendar .ics generation produces valid VCALENDAR', () => {
  const ics = buildMatchIcsContent({
    title: 'RCB vs CSK T20',
    venue: 'Chepauk, Chennai',
    startIso: '2026-12-27T10:30:00Z',
    url: 'https://sportsghuru.app/matches/123',
  });
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('SUMMARY:RCB vs CSK T20'));
  assert.ok(ics.includes('LOCATION:Chepauk, Chennai'));
  assert.ok(ics.includes('END:VCALENDAR'));
});

console.log(`🎉 Phase 2 Invite QA PASSED: ${passed}/6 checks!`);
