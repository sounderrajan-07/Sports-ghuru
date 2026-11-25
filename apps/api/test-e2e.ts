import { createApp } from './src/app.js';
import http from 'http';

async function runE2ETests() {
  console.log('🧪 Starting Sports Ghuru End-to-End Integration Verification Suite...\n');

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(5099, resolve));
  const baseUrl = 'http://localhost:5099/api/v1';

  let testsPassed = 0;
  let testsFailed = 0;

  async function testStep(name: string, fn: () => Promise<void>) {
    try {
      process.stdout.write(`  ▶ Running: ${name}... `);
      await fn();
      console.log('✅ PASSED');
      testsPassed++;
    } catch (err: any) {
      console.log('❌ FAILED');
      console.error(`    Error: ${err.message}`);
      testsFailed++;
    }
  }

  try {
    // 1. Healthcheck
    await testStep('API Server Healthcheck (GET /health)', async () => {
      const res = await fetch(`${baseUrl}/health`);
      const data: any = await res.json();
      if (res.status !== 200 || data.status !== 'UP') {
        throw new Error(`Healthcheck failed: ${JSON.stringify(data)}`);
      }
    });

    // 2. Public Academy Discovery
    let testAcademySlug = '';
    let testAcademyId = '';
    await testStep('Public Academy Directory & Filters (GET /academies)', async () => {
      const res = await fetch(`${baseUrl}/academies?sport=Cricket&locality=Anna+Nagar`);
      const data: any = await res.json();
      if (!data.success || !Array.isArray(data.data) || data.data.length === 0) {
        throw new Error(`Failed to retrieve cricket academies in Anna Nagar: ${JSON.stringify(data)}`);
      }
      testAcademySlug = data.data[0].slug;
      testAcademyId = data.data[0].id;
    });

    await testStep('Public Academy Detail by Slug (GET /academies/:slug)', async () => {
      const res = await fetch(`${baseUrl}/academies/${testAcademySlug}`);
      const data: any = await res.json();
      if (!data.success || !data.data || data.data.id !== testAcademyId) {
        throw new Error(`Failed to retrieve academy detail: ${JSON.stringify(data)}`);
      }
    });

    // 3. Authentication: Login Super Admin
    let adminToken = '';
    await testStep('Admin Authentication (POST /auth/login)', async () => {
      const res = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@sportsghuru.in', password: 'Admin@123' }),
      });
      const data: any = await res.json();
      if (!data.success || !data.data?.token) {
        throw new Error(`Admin login failed: ${JSON.stringify(data)}`);
      }
      adminToken = data.data.token;
    });

    // 4. Authentication: Login Academy Owner
    let ownerToken = '';
    let ownerAcademyId = '';
    await testStep('Academy Owner Authentication (POST /auth/login)', async () => {
      const res = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'owner@chennaicricket.com', password: 'Password@123' }),
      });
      const data: any = await res.json();
      if (!data.success || !data.data?.token) {
        throw new Error(`Owner login failed: ${JSON.stringify(data)}`);
      }
      ownerToken = data.data.token;
      ownerAcademyId = data.data.user.academyId;
    });

    // 5. Free Trial Booking Workflow
    let createdTrialId = '';
    await testStep('Customer Free Trial Request (POST /trials/request)', async () => {
      const res = await fetch(`${baseUrl}/trials/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          academyId: testAcademyId,
          sport: 'Cricket',
          guardianName: 'Muthuvel Karunanidhi',
          guardianPhone: '9840999888',
          guardianEmail: 'muthu@gmail.com',
          participantName: 'Iniyan Muthu',
          participantAge: 11,
          preferredDate: '2026-11-20',
          preferredTimeSlot: '06:30 AM - 08:00 AM (Morning)',
          message: 'Interested in batting masterclasses',
          guardianConsent: true,
        }),
      });
      const data: any = await res.json();
      if (!data.success || !data.data?.id) {
        throw new Error(`Trial request creation failed: ${JSON.stringify(data)}`);
      }
      createdTrialId = data.data.id;
    });

    // 6. Academy Owner Status Update
    await testStep('Academy Trial Lifecycle: Confirm Slot (PATCH /trials/:id/status)', async () => {
      const res = await fetch(`${baseUrl}/trials/${createdTrialId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          status: 'CONFIRMED',
          notes: 'Slot confirmed for Tuesday morning net practice',
        }),
      });
      const data: any = await res.json();
      if (!data.success || data.data?.status !== 'CONFIRMED') {
        throw new Error(`Trial confirmation failed: ${JSON.stringify(data)}`);
      }
    });

    // 7. Enrolment Conversion Outcome
    await testStep('Academy Student Admission: Enrol Outcome (POST /trials/:id/enrol)', async () => {
      const res = await fetch(`${baseUrl}/trials/${createdTrialId}/enrol`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          enrolmentOutcome: 'ENROLLED',
          enrolledBatch: 'Junior Under-12 Elite Batch',
          feedbackNotes: 'Paid admission fee for quarterly season',
        }),
      });
      const data: any = await res.json();
      if (!data.success || data.data?.status !== 'ENROLLED') {
        throw new Error(`Enrolment logging failed: ${JSON.stringify(data)}`);
      }
    });

    // 8. Subscription Checkout & Verification
    await testStep('Subscription Checkout Order & Test Verification (POST /subscriptions)', async () => {
      const orderRes = await fetch(`${baseUrl}/subscriptions/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          tier: 'GROWTH',
          academyId: ownerAcademyId,
        }),
      });
      const orderData: any = await orderRes.json();
      if (!orderData.success || !orderData.data?.orderId) {
        throw new Error(`Subscription checkout creation failed: ${JSON.stringify(orderData)}`);
      }

      const verifyRes = await fetch(`${baseUrl}/subscriptions/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          academyId: ownerAcademyId,
          razorpayOrderId: orderData.data.orderId,
          razorpayPaymentId: `pay_test_suite_${Date.now()}`,
          tier: 'GROWTH',
        }),
      });
      const verifyData: any = await verifyRes.json();
      if (!verifyData.success || !verifyData.data?.subscription) {
        throw new Error(`Subscription activation failed: ${JSON.stringify(verifyData)}`);
      }
    });

    // 9. Admin Verification Queue
    let pendingAcademyId = '';
    await testStep('Admin Verification Queue Inspection (GET /admin/academies/pending)', async () => {
      const existing = await prisma.academy.findFirst({
        where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW'] } },
      });
      if (!existing) {
        const anyAcademy = await prisma.academy.findFirst();
        if (anyAcademy) {
          await prisma.academy.update({
            where: { id: anyAcademy.id },
            data: { verificationStatus: 'SUBMITTED' },
          });
        }
      }

      const res = await fetch(`${baseUrl}/admin/academies/pending`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data: any = await res.json();
      if (!data.success || !Array.isArray(data.data) || data.data.length === 0) {
        throw new Error(`No pending academies found in admin queue: ${JSON.stringify(data)}`);
      }
      pendingAcademyId = data.data[0].id;
    });

    await testStep('Admin Approve Academy Listing (POST /admin/academies/:id/verify)', async () => {
      const res = await fetch(`${baseUrl}/admin/academies/${pendingAcademyId}/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data: any = await res.json();
      if (!data.success || data.data?.verificationStatus !== 'APPROVED') {
        throw new Error(`Admin verification failed: ${JSON.stringify(data)}`);
      }
    });

    // 10. Tournaments Directory & Registration
    await testStep('Tournaments Directory & Entry Registration (GET & POST /tournaments)', async () => {
      const listRes = await fetch(`${baseUrl}/tournaments`);
      const listData: any = await listRes.json();
      if (!listData.success || listData.data.length === 0) {
        throw new Error(`Tournaments listing failed: ${JSON.stringify(listData)}`);
      }

      const tournament = listData.data.find((t: any) => t.registeredCount < t.maxParticipants) || listData.data[0];
      if (tournament.registeredCount >= tournament.maxParticipants) {
        await prisma.tournament.update({
          where: { id: tournament.id },
          data: { registeredCount: 0 },
        });
      }
      const regRes = await fetch(`${baseUrl}/tournaments/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tournamentId: tournament.id,
          teamOrParticipantName: 'Chennai Thunderbolts U-14',
          category: tournament.categories[0] || 'Under-14',
          contactPhone: '9840112299',
          contactEmail: 'thunderbolts@chennai.org',
        }),
      });
      const regData: any = await regRes.json();
      if (!regData.success) {
        throw new Error(`Tournament registration failed: ${JSON.stringify(regData)}`);
      }
    });

    // 13. Dedicated High-Privacy Admin Login
    await testStep('Dedicated Admin Gateway Login (POST /auth/admin-login)', async () => {
      const res = await fetch(`${baseUrl}/auth/admin-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@sportsghuru.in', password: 'Admin@123' }),
      });
      const data: any = await res.json();
      if (!data.success || !data.data?.token) {
        throw new Error(`Admin Gateway login failed: ${JSON.stringify(data)}`);
      }
    });

    // 14. Unauthorized Rejection on Admin Gateway (Non-Admin 403 Forbidden)
    await testStep('Unauthorized Non-Admin Rejection on Admin Gateway (403 Forbidden)', async () => {
      const res = await fetch(`${baseUrl}/auth/admin-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'owner@chennaicricket.com', password: 'Password@123' }),
      });
      if (res.status !== 403) {
        throw new Error(`Expected 403 Forbidden on non-admin login, received: ${res.status}`);
      }
    });

    // 15. Admin Central Management (News, Scores, Events)
    await testStep('Admin Central Management Inspection (GET /admin/news, scores, events)', async () => {
      const [newsRes, scoresRes, eventsRes] = await Promise.all([
        fetch(`${baseUrl}/admin/news`, { headers: { Authorization: `Bearer ${adminToken}` } }),
        fetch(`${baseUrl}/admin/scores`, { headers: { Authorization: `Bearer ${adminToken}` } }),
        fetch(`${baseUrl}/admin/events`, { headers: { Authorization: `Bearer ${adminToken}` } }),
      ]);
      const [newsData, scoresData, eventsData]: any = await Promise.all([
        newsRes.json(),
        scoresRes.json(),
        eventsRes.json(),
      ]);
      if (!newsData.success || !scoresData.success || !eventsData.success) {
        throw new Error(`Admin management retrieval failed`);
      }
    });

    // 16. Public Athletes Directory & Minor Privacy Enforcement
    await testStep('Athletes Directory & Minor Privacy Enforcement (GET /athletes)', async () => {
      const res = await fetch(`${baseUrl}/athletes`);
      const data: any = await res.json();
      if (!data.success || !Array.isArray(data.data) || data.data.length === 0) {
        throw new Error('Failed to fetch public athletes');
      }
      const minorRes = await fetch(`${baseUrl}/athletes/aarav-narayanan-u14`);
      if (minorRes.status !== 403) {
        throw new Error(`Expected 403 for private minor profile, got ${minorRes.status}`);
      }
    });

    // 17. Multi-Sport Match Creation, Cricket Ball-by-Ball Scoring & Undo Audit
    let createdMatchId = '';
    await testStep('Cricket Match Creation & Ball-by-Ball Scoring + Undo (POST /matches)', async () => {
      const createRes = await fetch(`${baseUrl}/matches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          title: 'E2E Test Cricket T20',
          sport: 'Cricket',
          format: 'T20',
          venue: 'Chepauk Test Turf',
          city: 'Chennai',
          scheduledAt: '2026-11-26T16:00',
          team1Name: 'Test Strikers',
          team2Name: 'Test Royals',
          rulesConfig: { overs: 20 },
        }),
      });
      const createData: any = await createRes.json();
      if (!createData.success || !createData.data?.id) {
        throw new Error(`Match creation failed: ${JSON.stringify(createData)}`);
      }
      createdMatchId = createData.data.id;

      const ballRes = await fetch(`${baseUrl}/matches/${createdMatchId}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          eventType: 'BALL',
          actorName: 'S. Kavin Kumar',
          secondaryActorName: 'K. Deepak',
          value: 6,
          payload: { runsOffBat: 6, striker: 'S. Kavin Kumar', bowler: 'K. Deepak' },
          commentary: 'SIX!',
        }),
      });
      const ballData: any = await ballRes.json();
      if (!ballData.success || !ballData.data.team1ScoreDisplay.startsWith('6/0')) {
        throw new Error(`Cricket scoring calculation mismatch: ${JSON.stringify(ballData.data?.team1ScoreDisplay)}`);
      }

      const undoRes = await fetch(`${baseUrl}/matches/${createdMatchId}/undo`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const undoData: any = await undoRes.json();
      if (!undoData.success || !undoData.data.team1ScoreDisplay.startsWith('0/0')) {
        throw new Error(`Undo failed to revert score: ${JSON.stringify(undoData.data?.team1ScoreDisplay)}`);
      }
    });

    // 18. Match Completion & Official Verification
    await testStep('Match Completion & Official Verification (PATCH /status & POST /verify)', async () => {
      const compRes = await fetch(`${baseUrl}/matches/${createdMatchId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ status: 'COMPLETED' }),
      });
      const compData: any = await compRes.json();
      if (!compData.success || compData.data.status !== 'COMPLETED') {
        throw new Error('Failed to complete match');
      }

      const verRes = await fetch(`${baseUrl}/matches/${createdMatchId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ isVerified: true }),
      });
      const verData: any = await verRes.json();
      if (!verData.success || !verData.data.isVerified) {
        throw new Error('Failed to verify match');
      }
    });

    // 19. Leaderboards & Player of the Week
    await testStep('Leaderboards & Milestone Badges (GET /athletes/leaderboard)', async () => {
      const res = await fetch(`${baseUrl}/athletes/leaderboard`);
      const data: any = await res.json();
      if (!data.success || !data.data?.playerOfTheWeek || !Array.isArray(data.data?.leaders)) {
        throw new Error(`Leaderboard response invalid: ${JSON.stringify(data)}`);
      }
    });

  } finally {
    server.close();
  }

  console.log('\n======================================================');
  console.log(`🏁 Integration Tests Completed: ${testsPassed} Passed, ${testsFailed} Failed.`);
  console.log('======================================================\n');

  if (testsFailed > 0) {
    process.exit(1);
  }
}

runE2ETests().catch((e) => {
  console.error('Fatal test error:', e);
  process.exit(1);
});

