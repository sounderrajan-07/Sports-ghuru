import { createApp } from './src/app.js';
import { prisma } from './src/utils/prisma.js';
import { resetRateLimitStores } from './src/middleware/rateLimit.js';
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

      const todayIso = new Date().toISOString().slice(0, 10);
      let tournament = listData.data.find(
        (t: any) =>
          t.registeredCount < t.maxParticipants &&
          (!t.registrationDeadline || t.registrationDeadline >= todayIso)
      );
      let scratchTourId = '';
      if (!tournament) {
        const tc = await fetch(`${baseUrl}/tournaments/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({
            title: `E2E Open Registration Cup ${Date.now()}`,
            sport: 'Cricket',
            venue: 'Marina Ground',
            city: 'Chennai',
            startDate: '2026-12-28',
            endDate: '2026-12-30',
            registrationDeadline: '2026-12-27',
            entryFeeInr: 0,
            maxParticipants: 16,
            categories: ['Under-14'],
            rules: 'Standard rules',
            description: 'E2E Open Registration Tournament Validation',
          }),
        });
        const tcData: any = await tc.json();
        tournament = tcData.data;
        scratchTourId = tournament?.id || '';
      }
      try {
        const regRes = await fetch(`${baseUrl}/tournaments/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tournamentId: tournament.id,
            teamOrParticipantName: `Chennai Thunderbolts ${Date.now()}`,
            category: tournament.categories?.[0] || 'Under-14',
            contactPhone: '9840112299',
            contactEmail: 'thunderbolts@chennai.org',
          }),
        });
        const regData: any = await regRes.json();
        if (!regData.success) {
          throw new Error(`Tournament registration failed: ${JSON.stringify(regData)}`);
        }
      } finally {
        if (scratchTourId) {
          await prisma.tournamentRegistration.deleteMany({ where: { tournamentId: scratchTourId } }).catch(() => {});
          await prisma.tournament.delete({ where: { id: scratchTourId } }).catch(() => {});
        }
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

    // 20. Athlete Universe Profile & Player Comparison Studio
    await testStep('Athlete Universe DNA & Comparison Studio (GET /athletes/:slug & /compare)', async () => {
      const profRes = await fetch(`${baseUrl}/athletes/s-kavin-kumar-cricket`);
      const profData: any = await profRes.json();
      if (
        !profData.success ||
        !profData.data?.sportProfiles?.[0]?.playerDna?.available ||
        !Array.isArray(profData.data?.careerEntries) ||
        !Array.isArray(profData.data?.achievements)
      ) {
        throw new Error(`Athlete Universe profile missing DNA/career/achievements`);
      }

      const listRes = await fetch(`${baseUrl}/athletes?sport=Cricket`);
      const listData: any = await listRes.json();
      const ids = (listData.data || []).slice(0, 2).map((a: any) => a.id);
      if (ids.length < 2) throw new Error('Expected at least 2 Cricket athletes for comparison');

      const cmpRes = await fetch(`${baseUrl}/athletes/compare?ids=${ids.join(',')}&sport=Cricket`);
      const cmpData: any = await cmpRes.json();
      if (!cmpData.success || cmpData.data?.athletes?.length !== 2) {
        throw new Error(`Comparison failed: ${JSON.stringify(cmpData)}`);
      }
    });

    // 21. Rule Engine API, Concurrency, Idempotency & Rejection Enforcement
    await testStep('Rule Engine API, Idempotency & Concurrency Control (GET /rules & Kabaddi Rule Rejection)', async () => {
      const rulesRes = await fetch(`${baseUrl}/matches/rules/Cricket?format=T20&profileType=OFFICIAL`);
      const rulesData: any = await rulesRes.json();
      if (!rulesData.success || rulesData.data?.rules?.overs !== 20 || rulesData.data?.rules?.playersPerSide !== 11) {
        throw new Error(`Rule endpoint mismatch: ${JSON.stringify(rulesData)}`);
      }

      const createKabRes = await fetch(`${baseUrl}/matches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          title: 'E2E Kabaddi Rule Verification',
          sport: 'Kabaddi',
          format: 'Standard 40 Min',
          ruleProfileType: 'OFFICIAL',
          venue: 'SDAT Indoor',
          city: 'Chennai',
          scheduledAt: '2026-11-27T18:00',
          team1Name: 'Kovai Raiders',
          team2Name: 'Madurai Titans',
        }),
      });
      const kabData: any = await createKabRes.json();
      if (!kabData.success || !kabData.data?.id) {
        throw new Error(`Kabaddi creation failed: ${JSON.stringify(kabData)}`);
      }
      const kabId = kabData.data.id;

      // Live Toss update check prior to scoring events
      const tossRes = await fetch(`${baseUrl}/matches/${kabId}/toss`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ tossWinner: 'Kovai Raiders', tossDecision: 'Raid First' }),
      });
      const tossJson: any = await tossRes.json();
      if (!tossJson.success || tossJson.data?.tossWinner !== 'Kovai Raiders') {
        throw new Error(`Toss update failed: ${JSON.stringify(tossJson)}`);
      }

      // Reject illegal ALL_OUT when opponent has 7 players on mat
      const badAllOut = await fetch(`${baseUrl}/matches/${kabId}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ eventType: 'ALL_OUT', teamName: 'Kovai Raiders', value: 2 }),
      });
      const badAllOutData: any = await badAllOut.json();
      if (badAllOut.ok || !badAllOutData.error?.code) {
        throw new Error(`Expected ALL_OUT to be rejected by backend rule engine, got: ${JSON.stringify(badAllOutData)}`);
      }

      // Idempotent RAID_POINT + stale version 409 check
      const idemKey = `e2e-idem-${Date.now()}`;
      const raidRes1 = await fetch(`${baseUrl}/matches/${kabId}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          eventType: 'RAID_POINT',
          teamName: 'Kovai Raiders',
          actorName: 'Raider A',
          value: 1,
          idempotencyKey: idemKey,
          expectedStateVersion: tossJson.data.stateVersion,
        }),
      });
      const raid1: any = await raidRes1.json();
      if (!raid1.success || raid1.data.team1ScoreDisplay !== '1') {
        throw new Error(`Valid raid failed: ${JSON.stringify(raid1)}`);
      }

      const raidResDup = await fetch(`${baseUrl}/matches/${kabId}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          eventType: 'RAID_POINT',
          teamName: 'Kovai Raiders',
          actorName: 'Raider A',
          value: 1,
          idempotencyKey: idemKey,
        }),
      });
      const raidDup: any = await raidResDup.json();
      if (!raidDup.success || raidDup.data.team1ScoreDisplay !== '1') {
        throw new Error(`Idempotency check failed (score doubled or rejected): ${JSON.stringify(raidDup)}`);
      }

      const staleRes = await fetch(`${baseUrl}/matches/${kabId}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          eventType: 'RAID_POINT',
          teamName: 'Kovai Raiders',
          value: 1,
          expectedStateVersion: 0,
        }),
      });
      const staleData: any = await staleRes.json();
      if (staleRes.status !== 409 || staleData.error?.code !== 'STATE_VERSION_CONFLICT') {
        throw new Error(`Expected 409 STATE_VERSION_CONFLICT, got ${staleRes.status}: ${JSON.stringify(staleData)}`);
      }

      // Verify Lineup Confirmation rejects <7 starters for Kabaddi & accepts valid 7-player lineup
      const mkKabRoster = (prefix: string, count: number) =>
        Array.from({ length: count }).map((_, i) => ({
          playerName: `${prefix} Player ${i + 1}`,
          role: 'Raider',
          isCaptain: i === 0,
          isViceCaptain: i === 1,
          lineupStatus: 'STARTING',
          positionOrder: i,
        }));

      const badLineupRes = await fetch(`${baseUrl}/matches/${kabId}/lineup/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          team1Lineup: mkKabRoster('Kovai', 5),
          team2Lineup: mkKabRoster('Madurai', 7),
        }),
      });
      if (badLineupRes.ok) {
        throw new Error('Expected confirmLineup to reject 5 Kabaddi starters');
      }

      const goodLineupRes = await fetch(`${baseUrl}/matches/${kabId}/lineup/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          team1Lineup: [
            ...mkKabRoster('Kovai', 7),
            { playerName: 'Kovai Sub 1', role: 'Defender', isCaptain: false, isViceCaptain: false, lineupStatus: 'SUBSTITUTE', positionOrder: 7 },
          ],
          team2Lineup: mkKabRoster('Madurai', 7),
        }),
      });
      const goodLineupData: any = await goodLineupRes.json();
      if (!goodLineupData.success || !goodLineupData.data?.lineupConfirmed) {
        throw new Error(`Valid Kabaddi lineup confirmation failed: ${JSON.stringify(goodLineupData)}`);
      }

      // Verify Official Event Correction & MatchCorrection audit creation
      const origEventId = raid1.data.events?.find((e: any) => !e.isReverted)?.id;
      const corrRes = await fetch(`${baseUrl}/matches/${kabId}/events/correct`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          originalEventId: origEventId,
          reason: 'Referee awarded 3-point Super Raid instead of 1',
          replacementEvent: {
            eventType: 'SUPER_RAID',
            teamName: 'Kovai Raiders',
            actorName: 'Kovai Player 1',
            value: 3,
            payload: {},
            commentary: 'Corrected to Super Raid (+3)!',
          },
        }),
      });
      const corrData: any = await corrRes.json();
      if (!corrData.success || corrData.data?.team1ScoreDisplay !== '3' || (corrData.data?.corrections?.length || 0) < 1) {
        throw new Error(`Event correction failed: ${JSON.stringify(corrData)}`);
      }

      await fetch(`${baseUrl}/matches/${kabId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ status: 'COMPLETED' }),
      });
    });

    // 22. Workflow H: Training Courses & Sport-Specific Tournament Formats (Stage 6)
    await testStep('Training Courses Lifecycle & Sport-Specific Tournament Draws (POST /courses & GROUP_STAGE)', async () => {
      const courseRes = await fetch(`${baseUrl}/courses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          title: `Pace Clinic Stage 6 ${Date.now()}`,
          sport: 'Cricket',
          academyId: ownerAcademyId || undefined,
          level: 'Intermediate',
          durationWeeks: 4,
          sessionsCount: 12,
          feeInr: 2500,
          maxSeats: 15,
          curriculum: ['Week 1: Run-up', 'Week 2: Seam Release'],
          status: 'PUBLISHED',
        }),
      });
      const courseData: any = await courseRes.json();
      if (!courseRes.ok || !courseData.success || !courseData.data?.id) {
        throw new Error(`Course creation failed: ${JSON.stringify(courseData)}`);
      }
      const courseId = courseData.data.id;

      const listRes = await fetch(`${baseUrl}/courses?sport=Cricket`);
      const listData: any = await listRes.json();
      if (!listData.success || !listData.data.some((c: any) => c.id === courseId)) {
        throw new Error('Published course missing from public catalog');
      }

      const enrolRes = await fetch(`${baseUrl}/courses/${courseId}/enrol`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const enrolData: any = await enrolRes.json();
      if (!enrolRes.ok || !enrolData.success || !enrolData.data?.id) {
        throw new Error(`Course enrolment failed: ${JSON.stringify(enrolData)}`);
      }
      const enrolId = enrolData.data.id;

      const dupEnrolRes = await fetch(`${baseUrl}/courses/${courseId}/enrol`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (dupEnrolRes.status !== 409) {
        throw new Error(`Expected 409 for duplicate enrolment, got ${dupEnrolRes.status}`);
      }

      const progRes = await fetch(`${baseUrl}/courses/enrolments/${enrolId}/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({ progressPct: 100 }),
      });
      const progData: any = await progRes.json();
      if (!progRes.ok || progData.data?.status !== 'COMPLETED') {
        throw new Error(`Course completion failed: ${JSON.stringify(progData)}`);
      }

      await fetch(`${baseUrl}/courses/${courseId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({ status: 'ARCHIVED' }),
      });

      // Verify sport-specific GROUP_STAGE & TWO_LEG_AGGREGATE fixture generation
      const tRes = await fetch(`${baseUrl}/tournaments`);
      const tList: any = await tRes.json();
      const tId = tList.data?.[0]?.id;
      if (tId) {
        const fxRes = await fetch(`${baseUrl}/tournament-os/${tId}/fixtures/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({
            format: 'TWO_LEG_AGGREGATE',
            forceRegenerate: true,
            customTeams: ['Chennai FC', 'Madurai United'],
          }),
        });
        const fxData: any = await fxRes.json();
        if (!fxRes.ok || !fxData.success || fxData.data?.length !== 2) {
          throw new Error(`Two-leg fixture generation failed: ${JSON.stringify(fxData)}`);
        }
      }
    });

    // 23. Stage 7: Notification Triggers & Verified Leaderboard Methodology
    await testStep('Notifications Trigger Delivery & Leaderboard Verified Methodology (GET /notifications & /leaderboard)', async () => {
      const notifOwnerRes = await fetch(`${baseUrl}/notifications`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      const notifOwnerData: any = await notifOwnerRes.json();
      if (!notifOwnerRes.ok || !notifOwnerData.success || (notifOwnerData.data?.notifications?.length || 0) < 1) {
        throw new Error(`Expected owner notifications to be created after trial/course events: ${JSON.stringify(notifOwnerData)}`);
      }

      const notifAdminRes = await fetch(`${baseUrl}/notifications`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const notifAdminData: any = await notifAdminRes.json();
      if (!notifAdminRes.ok || !notifAdminData.success || (notifAdminData.data?.notifications?.length || 0) < 1) {
        throw new Error(`Expected admin/athlete notifications after course completion/match verification: ${JSON.stringify(notifAdminData)}`);
      }

      const lbRes = await fetch(`${baseUrl}/athletes/leaderboard?verifiedOnly=true`);
      const lbData: any = await lbRes.json();
      if (!lbRes.ok || !lbData.success || !lbData.data?.methodology?.formula) {
        throw new Error(`Expected leaderboard methodology metadata: ${JSON.stringify(lbData)}`);
      }
      const unverifiedLeak = (lbData.data?.leaders || []).some((a: any) => !a.isVerified);
      if (unverifiedLeak) {
        throw new Error('verifiedOnly=true returned unverified athlete(s)');
      }
    });

    // 24. Phase 1A: Team Leadership Validation, Eligibility Enforcement & Unique Athlete Codes
    const createdTempAthleteIds: string[] = [];
    const createdTempUserIds: string[] = [];
    const createdTempTeamIds: string[] = [];
    let phase1MatchId = '';

    await testStep('Phase 1A: Team Leadership, Unique Athlete Codes & Lineup Eligibility Enforcement', async () => {
      const ts = Date.now();
      // Create scratch athletes cleanly via Prisma without altering any pre-existing athlete
      const team1Roster: any[] = [];
      const team2Roster: any[] = [];

      for (let i = 1; i <= 12; i++) {
        const u = await prisma.user.create({
          data: {
            fullName: `P1T1 Player ${i}`,
            email: `p1t1_${ts}_${i}@test.sg`,
            phone: `91${String(ts).slice(-4)}${String(i).padStart(4, '0')}`,
            passwordHash: 'test-hash',
            role: 'ATHLETE',
          },
        });
        createdTempUserIds.push(u.id);
        const ap = await prisma.athleteProfile.create({
          data: {
            userId: u.id,
            shareSlug: `p1t1-${ts}-${i}`,
            athleteCode: `SG-ATH-T1${String(ts).slice(-3)}${i}`,
            displayName: u.fullName,
            ageCategory: 'Open',
            sportProfiles: { create: { sport: 'Cricket', playingRole: i === 1 ? 'Wicketkeeper-Batter' : 'Batter', statsJson: JSON.stringify({}) } },
          },
        });
        createdTempAthleteIds.push(ap.id);
        team1Roster.push({
          playerName: u.fullName,
          role: i === 1 ? 'Wicketkeeper-Batter' : i <= 6 ? 'Batter' : 'Fast Bowler',
          jerseyNumber: i,
          athleteProfileId: ap.id,
          userId: u.id,
          isCaptain: i === 1,
          isViceCaptain: i === 2,
          isWicketkeeper: i === 1,
          lineupStatus: i <= 11 ? 'STARTING' : 'SUBSTITUTE',
        });
      }

      for (let i = 1; i <= 11; i++) {
        const u = await prisma.user.create({
          data: {
            fullName: `P1T2 Player ${i}`,
            email: `p1t2_${ts}_${i}@test.sg`,
            phone: `92${String(ts).slice(-4)}${String(i).padStart(4, '0')}`,
            passwordHash: 'test-hash',
            role: 'ATHLETE',
          },
        });
        createdTempUserIds.push(u.id);
        const ap = await prisma.athleteProfile.create({
          data: {
            userId: u.id,
            shareSlug: `p1t2-${ts}-${i}`,
            athleteCode: `SG-ATH-T2${String(ts).slice(-3)}${i}`,
            displayName: u.fullName,
            ageCategory: 'Open',
            sportProfiles: { create: { sport: 'Cricket', playingRole: i === 1 ? 'Wicketkeeper-Batter' : 'Batter', statsJson: JSON.stringify({}) } },
          },
        });
        createdTempAthleteIds.push(ap.id);
        team2Roster.push({
          playerName: u.fullName,
          role: i === 1 ? 'Wicketkeeper-Batter' : i <= 6 ? 'Batter' : 'Fast Bowler',
          jerseyNumber: i + 20,
          athleteProfileId: ap.id,
          userId: u.id,
          isCaptain: i === 1,
          isViceCaptain: i === 2,
          isWicketkeeper: i === 1,
          lineupStatus: 'STARTING',
        });
      }

      // Assert DB-level athleteCode uniqueness
      const codes = await prisma.athleteProfile.findMany({
        where: { id: { in: createdTempAthleteIds } },
        select: { athleteCode: true },
      });
      if (new Set(codes.map((c) => c.athleteCode)).size !== createdTempAthleteIds.length) {
        throw new Error('Duplicate athleteCode detected');
      }

      // Reject Captain == Vice-Captain on team creation
      const badLeadRes = await fetch(`${baseUrl}/matches/teams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          name: `P1 Invalid Lead ${ts}`,
          shortCode: 'PIL',
          sport: 'Cricket',
          city: 'Chennai',
          captainName: team1Roster[0].playerName,
          viceCaptainName: team1Roster[0].playerName,
          coachName: 'Coach Test',
          roster: team1Roster,
        }),
      });
      const badLeadData: any = await badLeadRes.json();
      if (badLeadRes.status !== 400 || badLeadData.error?.code !== 'SAME_CAPTAIN_AND_VC') {
        throw new Error(`Expected 400 SAME_CAPTAIN_AND_VC, got ${badLeadRes.status}: ${JSON.stringify(badLeadData)}`);
      }

      // Valid Team 1 + Team 2 creation persisting captain, vice-captain & coach
      const t1Res = await fetch(`${baseUrl}/matches/teams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          name: `P1 Alpha XI ${ts}`,
          shortCode: 'PAX',
          sport: 'Cricket',
          city: 'Chennai',
          captainName: team1Roster[0].playerName,
          viceCaptainName: team1Roster[1].playerName,
          coachName: 'Coach Kumar',
          roster: team1Roster,
        }),
      });
      const t1Data: any = await t1Res.json();
      if (!t1Res.ok || !t1Data.data?.id || t1Data.data.coachName !== 'Coach Kumar' || t1Data.data.viceCaptainName !== team1Roster[1].playerName) {
        throw new Error(`Team 1 creation leadership mismatch: ${JSON.stringify(t1Data)}`);
      }
      createdTempTeamIds.push(t1Data.data.id);

      const t2Res = await fetch(`${baseUrl}/matches/teams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          name: `P1 Beta XI ${ts}`,
          shortCode: 'PBX',
          sport: 'Cricket',
          city: 'Chennai',
          captainName: team2Roster[0].playerName,
          viceCaptainName: team2Roster[1].playerName,
          coachName: 'Coach Shankar',
          roster: team2Roster,
        }),
      });
      const t2Data: any = await t2Res.json();
      if (!t2Res.ok || !t2Data.data?.id) {
        throw new Error(`Team 2 creation failed: ${JSON.stringify(t2Data)}`);
      }
      createdTempTeamIds.push(t2Data.data.id);

      // Mark player 11 of Team 1 INJURED in TeamMember table
      await prisma.teamMember.updateMany({
        where: { teamId: t1Data.data.id, athleteProfileId: team1Roster[10].athleteProfileId },
        data: { eligibilityStatus: 'INJURED' },
      });

      // Host match (created by ownerToken)
      const mRes = await fetch(`${baseUrl}/matches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          title: `Phase 1 Cricket Integrity ${ts}`,
          sport: 'Cricket',
          format: 'T20',
          ruleProfileType: 'OFFICIAL',
          venue: 'Chepauk Test Turf',
          city: 'Chennai',
          scheduledAt: '2026-12-15T15:00',
          team1Id: t1Data.data.id,
          team2Id: t2Data.data.id,
          team1Name: t1Data.data.name,
          team2Name: t2Data.data.name,
          rulesConfig: { overs: 20 },
        }),
      });
      const mData: any = await mRes.json();
      if (!mRes.ok || !mData.data?.id) {
        throw new Error(`Phase 1 match creation failed: ${JSON.stringify(mData)}`);
      }
      phase1MatchId = mData.data.id;

      // Cross-team duplicate player check
      const dupLineupRes = await fetch(`${baseUrl}/matches/${phase1MatchId}/lineup/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          team1Lineup: team1Roster.slice(0, 11),
          team2Lineup: [team1Roster[0], ...team2Roster.slice(1, 11)],
        }),
      });
      const dupLineupData: any = await dupLineupRes.json();
      if (dupLineupRes.status !== 400 || dupLineupData.error?.code !== 'DUPLICATE_CROSS_TEAM_PLAYER') {
        throw new Error(`Expected DUPLICATE_CROSS_TEAM_PLAYER, got ${dupLineupRes.status}: ${JSON.stringify(dupLineupData)}`);
      }

      // Injured TeamMember rejection check (using player 11 who is INJURED)
      const injuredRes = await fetch(`${baseUrl}/matches/${phase1MatchId}/lineup/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          team1Lineup: team1Roster.slice(0, 11),
          team2Lineup: team2Roster,
        }),
      });
      const injuredData: any = await injuredRes.json();
      if (injuredRes.status !== 400 || injuredData.error?.code !== 'INELIGIBLE_PLAYER') {
        throw new Error(`Expected INELIGIBLE_PLAYER for INJURED TeamMember, got ${injuredRes.status}: ${JSON.stringify(injuredData)}`);
      }

      // Replace injured player 11 with fit bench player 12 -> confirms cleanly
      const fitT1XI = [...team1Roster.slice(0, 10), { ...team1Roster[11], lineupStatus: 'STARTING' }];
      const validLineupRes = await fetch(`${baseUrl}/matches/${phase1MatchId}/lineup/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          team1Lineup: fitT1XI,
          team2Lineup: team2Roster,
          tossWinner: t1Data.data.name,
          tossDecision: 'Bat First',
        }),
      });
      if (!validLineupRes.ok) {
        throw new Error(`Valid lineup confirmation failed: ${await validLineupRes.text()}`);
      }
    });

    // 25. Phase 1B & Career Sync: Stats Sync, Correction Recalculation, Verification Queue, Reject/Approve & Lock
    await testStep('Phase 1B: Career Sync, Idempotent Corrections, Verification Queue & Verified Lock', async () => {
      try {
        // Fetch confirmed lineup players
        const detailRes = await fetch(`${baseUrl}/matches/${phase1MatchId}`);
        const detailData: any = await detailRes.json();
        const t1Lineup = detailData.data.lineups.filter((l: any) => l.teamSide === 'TEAM1');
        const t2Lineup = detailData.data.lineups.filter((l: any) => l.teamSide === 'TEAM2');
        const striker = t1Lineup[0];
        const nonStriker = t1Lineup[1];
        const nextBat = t1Lineup[2];
        const bowler = t2Lineup[6];
        const fielder = t2Lineup[2];

        await fetch(`${baseUrl}/matches/${phase1MatchId}/toss`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            tossWinner: detailData.data.team1Name,
            tossDecision: 'Bat First',
            striker: striker.playerName,
            nonStriker: nonStriker.playerName,
            bowler: bowler.playerName,
          }),
        });

        await fetch(`${baseUrl}/matches/${phase1MatchId}/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            eventType: 'BALL',
            actorName: striker.playerName,
            secondaryActorName: bowler.playerName,
            value: 6,
            payload: { runsOffBat: 6, striker: striker.playerName, nonStriker: nonStriker.playerName, bowler: bowler.playerName },
            commentary: 'Massive six!',
          }),
        });

        const secondEvRes = await fetch(`${baseUrl}/matches/${phase1MatchId}/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            eventType: 'BALL',
            actorName: striker.playerName,
            secondaryActorName: bowler.playerName,
            value: 4,
            payload: { runsOffBat: 4, striker: striker.playerName, nonStriker: nonStriker.playerName, bowler: bowler.playerName },
            commentary: 'Crisp cover drive!',
          }),
        });
        const secondEvData: any = await secondEvRes.json();
        const ball2Id = secondEvData.data.events.find((e: any) => e.value === 4 && !e.isReverted)?.id;

        await fetch(`${baseUrl}/matches/${phase1MatchId}/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            eventType: 'BALL',
            actorName: striker.playerName,
            secondaryActorName: bowler.playerName,
            value: 0,
            payload: {
              runsOffBat: 0,
              isWicket: true,
              wicketType: 'Caught',
              dismissedBatter: striker.playerName,
              fielderName: fielder.playerName,
              nextBatter: nextBat.playerName,
              striker: striker.playerName,
              nonStriker: nonStriker.playerName,
              bowler: bowler.playerName,
            },
            commentary: 'Caught at mid-off!',
          }),
        });

        // Submit result for official approval
        const subRes = await fetch(`${baseUrl}/matches/${phase1MatchId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ status: 'RESULT_PENDING_APPROVAL', notes: 'Scorer finished innings entry' }),
        });
        const subData: any = await subRes.json();
        if (!subRes.ok || subData.data.status !== 'RESULT_PENDING_APPROVAL') {
          throw new Error(`Expected RESULT_PENDING_APPROVAL, got ${JSON.stringify(subData)}`);
        }

        // Verify PlayerMatchStat + AthleteSportProfile synced cleanly (striker runs = 10, bowler wickets = 1, fielder catches = 1)
        const spStriker = await prisma.athleteSportProfile.findFirst({ where: { athleteProfileId: striker.athleteProfileId } });
        const strikerCareer = JSON.parse(spStriker!.statsJson);
        if (strikerCareer.runs !== 10 || strikerCareer.sixes !== 1 || strikerCareer.fours !== 1) {
          throw new Error(`Striker career stats mismatch after sync: ${JSON.stringify(strikerCareer)}`);
        }
        const spFielder = await prisma.athleteSportProfile.findFirst({ where: { athleteProfileId: fielder.athleteProfileId } });
        if (JSON.parse(spFielder!.statsJson).catches !== 1) {
          throw new Error(`Fielder catch stat missing: ${spFielder!.statsJson}`);
        }

        // Check verification queue contains match
        const qRes = await fetch(`${baseUrl}/matches/verification/queue?status=RESULT_PENDING_APPROVAL`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        const qData: any = await qRes.json();
        if (!qRes.ok || !qData.data?.some((m: any) => m.id === phase1MatchId)) {
          throw new Error('Submitted match missing from verification queue');
        }

        // Reject without reason must return 400
        const badRejectRes = await fetch(`${baseUrl}/matches/${phase1MatchId}/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ action: 'REJECT', reason: '' }),
        });
        if (badRejectRes.status !== 400) {
          throw new Error(`Expected 400 when rejecting without reason, got ${badRejectRes.status}`);
        }

        // Reject WITH reason returns match to LIVE
        const rejRes = await fetch(`${baseUrl}/matches/${phase1MatchId}/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ action: 'REJECT', reason: 'Boundary 4 was actually a single' }),
        });
        const rejData: any = await rejRes.json();
        if (!rejRes.ok || rejData.data.status !== 'LIVE') {
          throw new Error(`Reject should return match to LIVE, got ${JSON.stringify(rejData)}`);
        }

        // Reject should cleanly roll back tentative stats while match is back in LIVE
        const spRolledBack = await prisma.athleteSportProfile.findFirst({ where: { athleteProfileId: striker.athleteProfileId } });
        const rbStats = JSON.parse(spRolledBack!.statsJson);
        if ((rbStats.runs || 0) !== 0 || (rbStats.matches || 0) !== 0) {
          throw new Error(`Expected stats rollback when returned to LIVE, got ${JSON.stringify(rbStats)}`);
        }

        // Correct ball 2 from 4 -> 1 run while LIVE
        const corrRes = await fetch(`${baseUrl}/matches/${phase1MatchId}/events/correct`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            originalEventId: ball2Id,
            reason: 'Umpire signalled 1 run instead of 4',
            replacementEvent: {
              eventType: 'BALL',
              actorName: striker.playerName,
              secondaryActorName: bowler.playerName,
              value: 1,
              payload: { runsOffBat: 1, striker: striker.playerName, nonStriker: nonStriker.playerName, bowler: bowler.playerName },
              commentary: 'Corrected to 1 run',
            },
          }),
        });
        if (!corrRes.ok) {
          throw new Error(`Event correction failed: ${await corrRes.text()}`);
        }

        // Approve & verify match -> asserts idempotent recalculation (7 runs, 0 fours, 1 match, NO double counting)
        const appRes = await fetch(`${baseUrl}/matches/${phase1MatchId}/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ action: 'APPROVE', notes: 'Confirmed after umpires check' }),
        });
        const appData: any = await appRes.json();
        if (!appRes.ok || !appData.data.isVerified || appData.data.status !== 'VERIFIED') {
          throw new Error(`Match verification approval failed: ${JSON.stringify(appData)}`);
        }

        const spAfterCorr = await prisma.athleteSportProfile.findFirst({ where: { athleteProfileId: striker.athleteProfileId } });
        const correctedStats = JSON.parse(spAfterCorr!.statsJson);
        if (correctedStats.runs !== 7 || correctedStats.fours !== 0 || correctedStats.matches !== 1) {
          throw new Error(`Idempotent correction failed (possible double count): ${JSON.stringify(correctedStats)}`);
        }

        // Non-admin scorer attempting silent edit on VERIFIED match must fail with 403 VERIFIED_MATCH_LOCKED
        const lockedRes = await fetch(`${baseUrl}/matches/${phase1MatchId}/events/correct`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            originalEventId: ball2Id,
            reason: 'Unauthorized edit attempt on verified match',
            replacementEvent: {
              eventType: 'BALL',
              actorName: striker.playerName,
              secondaryActorName: bowler.playerName,
              value: 2,
              payload: { runsOffBat: 2 },
              commentary: 'Attempted unauthorized edit on verified match',
            },
          }),
        });
        const lockedData: any = await lockedRes.json();
        if (lockedRes.status !== 403 || lockedData.error?.code !== 'VERIFIED_MATCH_LOCKED') {
          throw new Error(`Expected 403 VERIFIED_MATCH_LOCKED, got ${lockedRes.status}: ${JSON.stringify(lockedData)}`);
        }
      } finally {
        // Clean up ONLY temporary Phase 1 E2E rows created in step 24/25
        if (phase1MatchId) {
          await prisma.playerMatchStat.deleteMany({ where: { matchId: phase1MatchId } }).catch(() => {});
          await prisma.matchCorrection.deleteMany({ where: { matchId: phase1MatchId } }).catch(() => {});
          await prisma.matchEvent.deleteMany({ where: { matchId: phase1MatchId } }).catch(() => {});
          await prisma.matchLineupPlayer.deleteMany({ where: { matchId: phase1MatchId } }).catch(() => {});
          await prisma.scoringMatch.delete({ where: { id: phase1MatchId } }).catch(() => {});
        }
        if (createdTempTeamIds.length > 0) {
          await prisma.teamMember.deleteMany({ where: { teamId: { in: createdTempTeamIds } } }).catch(() => {});
          await prisma.team.deleteMany({ where: { id: { in: createdTempTeamIds } } }).catch(() => {});
        }
        if (createdTempAthleteIds.length > 0) {
          await prisma.athleteSportProfile.deleteMany({ where: { athleteProfileId: { in: createdTempAthleteIds } } }).catch(() => {});
          await prisma.athleteProfile.deleteMany({ where: { id: { in: createdTempAthleteIds } } }).catch(() => {});
        }
        if (createdTempUserIds.length > 0) {
          await prisma.notification.deleteMany({ where: { userId: { in: createdTempUserIds } } }).catch(() => {});
          await prisma.user.deleteMany({ where: { id: { in: createdTempUserIds } } }).catch(() => {});
        }
      }
    });

    // 25b. Match Integrity: sport/team mismatch, LIVE lineup gate, scorer access, team leaderboard
    await testStep('Match Integrity: Sport-Team Mismatch, LIVE Lineup Gate, Scorer Access & Team Leaderboard', async () => {
      const ts = Date.now();
      const parentUser = await prisma.user.findUnique({ where: { email: 'parent@gmail.com' } });
      if (!parentUser) throw new Error('Seeded parent user not found');
      const parentLogin: any = await (
        await fetch(`${baseUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'parent@gmail.com', password: 'Password@123' }),
        })
      ).json();
      const parentToken = parentLogin?.data?.token;
      if (!parentToken) throw new Error(`Parent login failed: ${JSON.stringify(parentLogin)}`);

      const createdIds: string[] = [];
      const createdTeamIds: string[] = [];
      try {
        // Kabaddi team must be rejected in a Cricket match
        const kabTeamRes = await fetch(`${baseUrl}/matches/teams`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ name: `Mismatch Kabaddi ${ts}`, shortCode: 'MMK', sport: 'Kabaddi', city: 'Chennai', roster: [] }),
        });
        const kabTeam: any = await kabTeamRes.json();
        if (!kabTeamRes.ok || !kabTeam.data?.id) throw new Error(`Kabaddi team creation failed: ${JSON.stringify(kabTeam)}`);
        createdTeamIds.push(kabTeam.data.id);

        const mismatchRes = await fetch(`${baseUrl}/matches`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            title: `Mismatch Check ${ts}`,
            sport: 'Cricket',
            format: 'T20',
            venue: 'Chepauk Test Turf',
            city: 'Chennai',
            scheduledAt: '2026-12-20T16:00',
            team1Id: kabTeam.data.id,
            team2Id: kabTeam.data.id,
            team1Name: kabTeam.data.name,
            team2Name: kabTeam.data.name,
            rulesConfig: { overs: 20 },
          }),
        });
        const mismatchData: any = await mismatchRes.json();
        if (mismatchRes.status !== 400 || mismatchData.error?.code !== 'SPORT_TEAM_MISMATCH') {
          throw new Error(`Expected 400 SPORT_TEAM_MISMATCH, got ${mismatchRes.status}: ${JSON.stringify(mismatchData)}`);
        }

        // Explicit Start (LIVE) without confirmed lineups must be rejected
        const mkRes = await fetch(`${baseUrl}/matches`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            title: `Integrity Quick Match ${ts}`,
            sport: 'Cricket',
            format: 'T20',
            venue: 'Chepauk Test Turf',
            city: 'Chennai',
            scheduledAt: '2026-12-20T18:00',
            team1Name: 'Integrity A',
            team2Name: 'Integrity B',
            rulesConfig: { overs: 20 },
          }),
        });
        const mkData: any = await mkRes.json();
        if (!mkRes.ok || !mkData.data?.id) throw new Error(`Integrity match creation failed: ${JSON.stringify(mkData)}`);
        const integrityMatchId = mkData.data.id;
        createdIds.push(integrityMatchId);

        const liveRes = await fetch(`${baseUrl}/matches/${integrityMatchId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ status: 'LIVE' }),
        });
        const liveData: any = await liveRes.json();
        if (liveRes.status !== 400 || liveData.error?.code !== 'LINEUP_NOT_CONFIRMED') {
          throw new Error(`Expected 400 LINEUP_NOT_CONFIRMED on LIVE start, got ${liveRes.status}: ${JSON.stringify(liveData)}`);
        }

        // Non-creator/non-scorer cannot score; after creator grants access, they can
        const ballPayload = {
          eventType: 'BALL',
          actorName: 'S. Kavin Kumar',
          secondaryActorName: 'K. Deepak',
          value: 1,
          payload: { runsOffBat: 1, striker: 'S. Kavin Kumar', bowler: 'K. Deepak' },
          commentary: 'Integrity check ball',
        };
        const deniedRes = await fetch(`${baseUrl}/matches/${integrityMatchId}/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${parentToken}` },
          body: JSON.stringify(ballPayload),
        });
        const deniedData: any = await deniedRes.json();
        if (deniedRes.status !== 403 || deniedData.error?.code !== 'SCORER_ACCESS_DENIED') {
          throw new Error(`Expected 403 SCORER_ACCESS_DENIED for non-scorer, got ${deniedRes.status}: ${JSON.stringify(deniedData)}`);
        }

        const grantRes = await fetch(`${baseUrl}/matches/${integrityMatchId}/scorers`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ additionalScorerUserIds: [parentUser.id] }),
        });
        const grantData: any = await grantRes.json();
        if (!grantRes.ok || !(grantData.data?.rulesConfig?.additionalScorerUserIds || []).includes(parentUser.id)) {
          throw new Error(`Scorer access grant failed: ${JSON.stringify(grantData)}`);
        }

        const allowedRes = await fetch(`${baseUrl}/matches/${integrityMatchId}/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${parentToken}` },
          body: JSON.stringify(ballPayload),
        });
        const allowedData: any = await allowedRes.json();
        if (!allowedRes.ok || !allowedData.data?.team1ScoreDisplay?.startsWith('1/0')) {
          throw new Error(`Granted scorer ball failed: ${JSON.stringify(allowedData)}`);
        }

        // Kabaddi toss accepts legacy label and canonicalizes to 'court'
        const kabMatchRes = await fetch(`${baseUrl}/matches`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            title: `Integrity Kabaddi Toss ${ts}`,
            sport: 'Kabaddi',
            format: 'Standard 40 Min',
            venue: 'SDAT Indoor',
            city: 'Chennai',
            scheduledAt: '2026-12-21T18:00',
            team1Name: 'Integrity Kovai',
            team2Name: 'Integrity Madurai',
          }),
        });
        const kabMatch: any = await kabMatchRes.json();
        if (!kabMatchRes.ok || !kabMatch.data?.id) throw new Error(`Kabaddi integrity match failed: ${JSON.stringify(kabMatch)}`);
        createdIds.push(kabMatch.data.id);
        const tossRes = await fetch(`${baseUrl}/matches/${kabMatch.data.id}/toss`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ tossWinner: 'Integrity Kovai', tossDecision: 'Defend First' }),
        });
        const tossData: any = await tossRes.json();
        if (!tossRes.ok || tossData.data?.tossDecision !== 'court') {
          throw new Error(`Kabaddi toss canonicalization failed: ${JSON.stringify(tossData)}`);
        }

        // Team leaderboard: points arithmetic + ordering invariant
        const lbRes = await fetch(`${baseUrl}/matches/teams/leaderboard`);
        const lbData: any = await lbRes.json();
        if (!lbRes.ok || !Array.isArray(lbData.data?.leaders) || lbData.data?.pointsSystem?.win !== 3) {
          throw new Error(`Team leaderboard invalid: ${JSON.stringify(lbData)}`);
        }
        for (let i = 0; i < lbData.data.leaders.length; i++) {
          const row = lbData.data.leaders[i];
          if (row.points !== row.won * 3 + row.drawn * 1) throw new Error(`Team points arithmetic wrong for ${row.name}: ${JSON.stringify(row)}`);
          if (i > 0 && lbData.data.leaders[i - 1].points < row.points) throw new Error('Team leaderboard not sorted by points desc');
        }
      } finally {
        for (const mid of createdIds) {
          await prisma.matchEvent.deleteMany({ where: { matchId: mid } }).catch(() => {});
          await prisma.matchLineupPlayer.deleteMany({ where: { matchId: mid } }).catch(() => {});
          await prisma.scoringMatch.delete({ where: { id: mid } }).catch(() => {});
        }
        if (createdTeamIds.length > 0) {
          await prisma.teamMember.deleteMany({ where: { teamId: { in: createdTeamIds } } }).catch(() => {});
          await prisma.team.deleteMany({ where: { id: { in: createdTeamIds } } }).catch(() => {});
        }
      }
    });

    // 25c. Detailed Sport Leaderboards: cricket batting/bowling, kabaddi defence, team facets
    await testStep('Detailed Leaderboards: Cricket Batting/Bowling, Kabaddi Defence & Team Facets', async () => {
      const batRes = await fetch(`${baseUrl}/athletes/detailed-leaderboard?sport=Cricket&category=batting`);
      const batData: any = await batRes.json();
      if (!batRes.ok || !batData.success || batData.data?.sport !== 'Cricket' || batData.data?.category !== 'batting') {
        throw new Error(`Cricket batting detailed leaderboard failed: ${JSON.stringify(batData)}`);
      }
      if (!Array.isArray(batData.data.categories) || !batData.data.categories.some((c: any) => c.id === 'bowling')) {
        throw new Error(`Cricket categories missing bowling: ${JSON.stringify(batData.data.categories)}`);
      }
      const batLeaders: any[] = batData.data.leaders || [];
      for (let i = 1; i < batLeaders.length; i++) {
        if ((batLeaders[i - 1].metrics?.runs || 0) < (batLeaders[i].metrics?.runs || 0)) {
          throw new Error('Cricket batting leaderboard not sorted by runs desc');
        }
      }
      for (const row of batLeaders) {
        if (row.metrics?.strikeRate === undefined) throw new Error(`Batting metrics missing strikeRate: ${JSON.stringify(row)}`);
      }

      const bowlRes = await fetch(`${baseUrl}/athletes/detailed-leaderboard?sport=Cricket&category=bowling&format=T20`);
      const bowlData: any = await bowlRes.json();
      if (!bowlRes.ok || bowlData.data?.category !== 'bowling' || !Array.isArray(bowlData.data.leaders)) {
        throw new Error(`Cricket bowling detailed leaderboard failed: ${JSON.stringify(bowlData)}`);
      }
      for (const row of bowlData.data.leaders) {
        if (row.metrics?.fiveWicketHauls === undefined || row.metrics?.bowlingAverage === undefined) {
          throw new Error(`Bowling metrics incomplete: ${JSON.stringify(row)}`);
        }
      }

      const kabRes = await fetch(`${baseUrl}/athletes/detailed-leaderboard?sport=Kabaddi&category=defence`);
      const kabData: any = await kabRes.json();
      if (!kabRes.ok || kabData.data?.category !== 'defence') {
        throw new Error(`Kabaddi defence detailed leaderboard failed: ${JSON.stringify(kabData)}`);
      }
      const kabLeaders: any[] = kabData.data.leaders || [];
      for (let i = 1; i < kabLeaders.length; i++) {
        if ((kabLeaders[i - 1].metrics?.tacklePoints || 0) < (kabLeaders[i].metrics?.tacklePoints || 0)) {
          throw new Error('Kabaddi defence leaderboard not sorted by tacklePoints desc');
        }
      }
      for (const row of kabLeaders) {
        if (row.metrics?.high5s === undefined) throw new Error(`Kabaddi metrics missing high5s: ${JSON.stringify(row)}`);
      }

      const teamRes = await fetch(`${baseUrl}/matches/teams/leaderboard?sport=Cricket&format=T20`);
      const teamData: any = await teamRes.json();
      if (!teamRes.ok || !teamData.data?.facets || !Array.isArray(teamData.data.facets.formats)) {
        throw new Error(`Team leaderboard facets missing: ${JSON.stringify(teamData)}`);
      }
      if ((teamData.data.leaders || []).length > 0 && !teamData.data.facets.formats.includes('T20')) {
        throw new Error(`Team leaderboard facets should include T20 when leaders exist: ${JSON.stringify(teamData.data.facets)}`);
      }
    });

    // 26. Phase 2A: QR Passport Scan, Duplicate Contact Guard & Soft-Deactivation Team History
    await testStep('Phase 2A: QR Passport Scan, Duplicate Contact Guard & Team History', async () => {
      const scanRes = await fetch(`${baseUrl}/athletes/scan/s-kavin-kumar-cricket`);
      const scanData: any = await scanRes.json();
      if (!scanRes.ok || !scanData.data?.athleteCode || scanData.data.shareSlug !== 's-kavin-kumar-cricket') {
        throw new Error(`Passport QR scan resolver failed: ${JSON.stringify(scanData)}`);
      }
      const scanByCodeRes = await fetch(`${baseUrl}/athletes/scan/${encodeURIComponent(scanData.data.athleteCode)}`);
      const scanByCodeData: any = await scanByCodeRes.json();
      if (!scanByCodeRes.ok || scanByCodeData.data?.shareSlug !== 's-kavin-kumar-cricket') {
        throw new Error(`Passport QR scan by SG-ATH code failed: ${JSON.stringify(scanByCodeData)}`);
      }

      // Duplicate contact check: ownerToken trying to claim s-kavin-kumar's contact phone/email fails with 409
      const profileRes = await fetch(`${baseUrl}/athletes/s-kavin-kumar-cricket`);
      const profileData: any = await profileRes.json();
      const kavinEmail = profileData.data?.contactEmail;
      if (kavinEmail) {
        const dupRes = await fetch(`${baseUrl}/athletes/me`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            displayName: 'Duplicate Check Owner',
            contactEmail: kavinEmail,
          }),
        });
        const dupData: any = await dupRes.json();
        if (dupRes.status !== 409 || dupData.error?.code !== 'DUPLICATE_ATHLETE_CONTACT') {
          throw new Error(`Expected 409 DUPLICATE_ATHLETE_CONTACT, got ${dupRes.status}: ${JSON.stringify(dupData)}`);
        }
      }

      // Team soft-deactivation preserves joinedAt/leftAt history
      const ts = Date.now();
      const u1 = await prisma.user.create({
        data: {
          fullName: `P2 History Athlete ${ts}`,
          email: `p2hist_${ts}@test.sg`,
          phone: `93${String(ts).slice(-8)}`,
          passwordHash: 'test-hash',
          role: 'ATHLETE',
        },
      });
      const ap1 = await prisma.athleteProfile.create({
        data: {
          userId: u1.id,
          shareSlug: `p2hist-${ts}`,
          athleteCode: `SG-ATH-P2${String(ts).slice(-4)}`,
          displayName: u1.fullName,
          ageCategory: 'Open',
          isPublic: true,
        },
      });
      const tmRes = await fetch(`${baseUrl}/matches/teams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          name: `P2 History FC ${ts}`,
          shortCode: 'P2H',
          sport: 'Football',
          city: 'Chennai',
          captainName: u1.fullName,
          roster: [{ playerName: u1.fullName, athleteProfileId: ap1.id, userId: u1.id, role: 'Forward', jerseyNumber: 9 }],
        }),
      });
      const tmData: any = await tmRes.json();
      const teamId = tmData.data?.id;
      try {
        // Replace roster with another player -> soft-deactivates u1 with leftAt set
        await fetch(`${baseUrl}/matches/teams/${teamId}/roster`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            captainName: 'Replacement Cap',
            roster: [{ playerName: 'Replacement Cap', role: 'Defender', jerseyNumber: 4 }],
          }),
        });
        const slugRes = await fetch(`${baseUrl}/athletes/${ap1.shareSlug}`);
        const slugData: any = await slugRes.json();
        const pastEntry = slugData.data?.teamHistory?.find((h: any) => h.teamId === teamId);
        if (!pastEntry || pastEntry.isActive !== false || !pastEntry.leftAt) {
          throw new Error(`Expected inactive teamHistory with leftAt preserved, got ${JSON.stringify(slugData.data?.teamHistory)}`);
        }
      } finally {
        if (teamId) {
          await prisma.teamMember.deleteMany({ where: { teamId } }).catch(() => {});
          await prisma.team.delete({ where: { id: teamId } }).catch(() => {});
        }
        await prisma.athleteProfile.delete({ where: { id: ap1.id } }).catch(() => {});
        await prisma.user.delete({ where: { id: u1.id } }).catch(() => {});
      }
    });

    // 27. Phase 2B: Tournament Fixture Launch -> Scoring Sync -> Knockout Auto-Advance & Course Certification Lock
    await testStep('Phase 2B: Tournament Fixture Bridge, Auto-Standings/Advance & Course Certificate Lock', async () => {
      const ts = Date.now();
      let tourId = '';
      let launchedMatchId = '';
      let courseId = '';
      let tempStudentId = '';
      try {
        const tCreate = await fetch(`${baseUrl}/tournaments/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({
            title: `P2 Knockout Cup ${ts}`,
            sport: 'Badminton',
            venue: 'Nehru Indoor',
            city: 'Chennai',
            startDate: '2026-12-20',
            endDate: '2026-12-22',
            registrationDeadline: '2026-12-19',
            entryFeeInr: 0,
            maxParticipants: 8,
            categories: ['Singles Open'],
            rules: 'BWF Standard',
            description: 'E2E Phase 2 Tournament Sync',
          }),
        });
        const tData: any = await tCreate.json();
        tourId = tData.data?.id || '';
        if (!tCreate.ok || !tourId) {
          throw new Error(`Tournament creation failed: ${JSON.stringify(tData)}`);
        }

        // Register a participant & assert duplicate registration blocked (409)
        const reg1 = await fetch(`${baseUrl}/tournaments/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({
            tournamentId: tourId,
            teamOrParticipantName: 'Shuttle Stars',
            category: 'Singles Open',
            contactPhone: '9840001122',
            contactEmail: 'shuttle@test.sg',
          }),
        });
        if (!reg1.ok) throw new Error(`Tournament registration failed: ${await reg1.text()}`);

        const dupReg = await fetch(`${baseUrl}/tournaments/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({
            tournamentId: tourId,
            teamOrParticipantName: 'Shuttle Stars',
            category: 'Singles Open',
            contactPhone: '9840001122',
            contactEmail: 'shuttle@test.sg',
          }),
        });
        if (dupReg.status !== 409) {
          throw new Error(`Expected 409 duplicate tournament registration, got ${dupReg.status}`);
        }

        // Generate 4-team KNOCKOUT draw (Round 1 has 2 matches)
        const genRes = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({
            format: 'KNOCKOUT',
            customTeams: ['Team One', 'Team Two', 'Team Three', 'Team Four'],
          }),
        });
        const genData: any = await genRes.json();
        if (!genRes.ok || genData.data?.length !== 2) {
          throw new Error(`Expected 2 Round 1 fixtures, got ${JSON.stringify(genData)}`);
        }
        const fx1 = genData.data[0];
        const fx2 = genData.data[1];

        // Launch live ScoringMatch from fixture 1
        const launchRes = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/${fx1.id}/launch-match`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ format: 'Singles Best of 3' }),
        });
        const launchData: any = await launchRes.json();
        launchedMatchId = launchData.data?.scoringMatch?.id || '';
        if (!launchRes.ok || !launchedMatchId) {
          throw new Error(`Launch match from fixture failed: ${JSON.stringify(launchData)}`);
        }

        // Transition match SCHEDULED -> LIVE -> COMPLETED & complete fixture 2 -> triggers Final auto-advance!
        await fetch(`${baseUrl}/matches/${launchedMatchId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: 'LIVE' }),
        });
        await fetch(`${baseUrl}/matches/${launchedMatchId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: 'COMPLETED' }),
        });
        await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/${fx1.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: 'COMPLETED', winnerName: fx1.team1Name, team1Score: '2', team2Score: '0' }),
        });
        await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/${fx2.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: 'COMPLETED', winnerName: fx2.team1Name, team1Score: '2', team2Score: '1' }),
        });

        const pubRes = await fetch(`${baseUrl}/tournaments/${tData.data.slug}`);
        const pubData: any = await pubRes.json();
        const finalFx = pubData.data?.fixtures?.find((f: any) => f.roundName === 'Final');
        if (!finalFx || finalFx.team1Name !== fx1.team1Name || finalFx.team2Name !== fx2.team1Name) {
          throw new Error(`Expected auto-advanced Final fixture (${fx1.team1Name} vs ${fx2.team1Name}), got ${JSON.stringify(pubData.data?.fixtures)}`);
        }

        // Course owner certification lock, attendance, payment & certificate issuance
        const cCreate = await fetch(`${baseUrl}/courses`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            title: `P2 Course Cert Test ${ts}`,
            sport: 'Badminton',
            level: 'Elite',
            durationWeeks: 4,
            sessionsCount: 4,
            feeInr: 1500,
            maxSeats: 10,
            curriculum: ['Footwork', 'Smash'],
          }),
        });
        const cData: any = await cCreate.json();
        courseId = cData.data?.id || '';

        // Register a temp athlete user to test self-completion lock (403 OWNER_COMPLETION_REQUIRED)
        const sRegRes = await fetch(`${baseUrl}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: `P2 Course Student ${ts}`,
            email: `p2student_${ts}@test.sg`,
            phone: `94${String(ts).slice(-8)}`,
            password: 'Password@123',
            role: 'ATHLETE',
          }),
        });
        const sRegData: any = await sRegRes.json();
        const studentToken = sRegData.data?.token || '';
        tempStudentId = sRegData.data?.user?.id || '';

        const enRes = await fetch(`${baseUrl}/courses/${courseId}/enrol`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${studentToken}` },
        });
        const enData: any = await enRes.json();
        const enId = enData.data?.id;

        const selfCompleteRes = await fetch(`${baseUrl}/courses/enrolments/${enId}/progress`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
          body: JSON.stringify({ progressPct: 100 }),
        });
        const selfCompleteData: any = await selfCompleteRes.json();
        if (selfCompleteRes.status !== 403 || selfCompleteData.error?.code !== 'OWNER_COMPLETION_REQUIRED') {
          throw new Error(`Expected 403 OWNER_COMPLETION_REQUIRED on student 100%, got ${selfCompleteRes.status}: ${JSON.stringify(selfCompleteData)}`);
        }

        // Attendance + Payment + Owner certification (issues certificateCode)
        const attRes = await fetch(`${baseUrl}/courses/enrolments/${enId}/attendance`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ sessionsAttendedDelta: 2 }),
        });
        const attData: any = await attRes.json();
        if (!attRes.ok || attData.data?.attendanceCount !== 2 || attData.data?.progressPct !== 50) {
          throw new Error(`Attendance update mismatch: ${JSON.stringify(attData)}`);
        }

        const payRes = await fetch(`${baseUrl}/courses/enrolments/${enId}/pay`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ amountPaidInr: 1500 }),
        });
        const payData: any = await payRes.json();
        if (!payRes.ok || payData.data?.paymentStatus !== 'PAID') {
          throw new Error(`Payment tracking mismatch: ${JSON.stringify(payData)}`);
        }

        const certRes = await fetch(`${baseUrl}/courses/enrolments/${enId}/progress`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ progressPct: 100 }),
        });
        const certData: any = await certRes.json();
        if (!certRes.ok || !certData.data?.certificateCode || certData.data?.status !== 'COMPLETED') {
          throw new Error(`Expected certificateCode on owner 100% completion: ${JSON.stringify(certData)}`);
        }
      } finally {
        if (launchedMatchId) {
          await prisma.scoringMatch.delete({ where: { id: launchedMatchId } }).catch(() => {});
        }
        if (tourId) {
          await prisma.tournamentFixture.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentStanding.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentRegistration.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournament.delete({ where: { id: tourId } }).catch(() => {});
        }
        if (courseId) {
          await prisma.courseEnrolment.deleteMany({ where: { courseId } }).catch(() => {});
          await prisma.trainingCourse.delete({ where: { id: courseId } }).catch(() => {});
        }
        if (tempStudentId) {
          await prisma.notification.deleteMany({ where: { userId: tempStudentId } }).catch(() => {});
          await prisma.user.delete({ where: { id: tempStudentId } }).catch(() => {});
        }
      }
    });

    // 28. Phase 3: Standalone Officials Registry, Match Reports & Basketball/Volleyball DNA
    await testStep('Phase 3: Officials Registry, Match Disputes & Basketball/Volleyball DNA', async () => {
      const ts = Date.now();
      let offId = '';
      let repMatchId = '';
      let athBballId = '';
      try {
        const upOffRes = await fetch(`${baseUrl}/officials/me`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            fullName: `Panel Umpire ${ts}`,
            primaryRole: 'UMPIRE',
            sports: ['Cricket', 'Basketball'],
            city: 'Chennai',
            certification: 'TNCA Panel-A',
            experienceYears: 7,
          }),
        });
        const upOffData: any = await upOffRes.json();
        offId = upOffData.data?.id || '';
        if (!upOffRes.ok || !offId) {
          throw new Error(`Official profile upsert failed: ${JSON.stringify(upOffData)}`);
        }

        const verOffRes = await fetch(`${baseUrl}/officials/${offId}/verify`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ isVerified: true }),
        });
        if (!verOffRes.ok) throw new Error('Official verify failed');

        const dirRes = await fetch(`${baseUrl}/officials?sport=Basketball&verifiedOnly=true`);
        const dirData: any = await dirRes.json();
        if (!dirRes.ok || !dirData.data?.some((o: any) => o.id === offId)) {
          throw new Error('Verified official missing from public officials directory');
        }

        // Match official assignment + MatchReport filing & resolution
        const mRes = await fetch(`${baseUrl}/matches`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            title: `P3 Report Match ${ts}`,
            sport: 'Basketball',
            format: 'FIBA 4x10',
            venue: 'SDAT Court',
            city: 'Chennai',
            scheduledAt: '2026-12-21T17:00',
            team1Name: 'North Ballers',
            team2Name: 'South Hoops',
          }),
        });
        const mData: any = await mRes.json();
        repMatchId = mData.data?.id || '';

        const assignRes = await fetch(`${baseUrl}/matches/${repMatchId}/officials`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ refereeName: `Panel Umpire ${ts}`, scorerName: 'Court Scorer A' }),
        });
        const assignData: any = await assignRes.json();
        if (!assignRes.ok || assignData.data?.refereeName !== `Panel Umpire ${ts}`) {
          throw new Error(`Assign officials failed: ${JSON.stringify(assignData)}`);
        }

        const repRes = await fetch(`${baseUrl}/matches/${repMatchId}/reports`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({ reportType: 'OFFICIAL_REPORT', summary: 'Shot clock calibrated before Q3' }),
        });
        const repData: any = await repRes.json();
        const repId = repData.data?.id;
        if (!repRes.ok || !repId) throw new Error(`Submit match report failed: ${JSON.stringify(repData)}`);

        const resRepRes = await fetch(`${baseUrl}/matches/reports/${repId}/resolve`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: 'RESOLVED', resolutionNotes: 'Logged cleanly' }),
        });
        const resRepData: any = await resRepRes.json();
        if (!resRepRes.ok || resRepData.data?.status !== 'RESOLVED') {
          throw new Error(`Resolve match report failed: ${JSON.stringify(resRepData)}`);
        }

        // Verify Basketball & Volleyball Player DNA calculations directly via athlete profile slug
        const ap = await prisma.athleteProfile.create({
          data: {
            shareSlug: `p3-bball-vball-${ts}`,
            athleteCode: `SG-ATH-P3${String(ts).slice(-4)}`,
            displayName: `P3 Multi Athlete ${ts}`,
            ageCategory: 'Open',
            isPublic: true,
            isVerified: true,
            sportProfiles: {
              create: [
                {
                  sport: 'Basketball',
                  playingRole: 'Point Guard',
                  experienceYears: 5,
                  isVerified: true,
                  statsJson: JSON.stringify({ matches: 10, points: 180, assists: 60, rebounds: 40, steals: 18, blocks: 4, fouls: 12 }),
                },
                {
                  sport: 'Volleyball',
                  playingRole: 'Outside Hitter',
                  experienceYears: 4,
                  isVerified: true,
                  statsJson: JSON.stringify({ matches: 8, attackPoints: 72, aces: 16, blocks: 14, wins: 6 }),
                },
              ],
            },
          },
        });
        athBballId = ap.id;

        const athRes = await fetch(`${baseUrl}/athletes/${ap.shareSlug}`);
        const athData: any = await athRes.json();
        const bballSp = athData.data?.sportProfiles?.find((s: any) => s.sport === 'Basketball');
        const vballSp = athData.data?.sportProfiles?.find((s: any) => s.sport === 'Volleyball');
        if (
          !bballSp?.playerDna?.dimensions?.some((d: any) => d.key === 'rebounding') ||
          !vballSp?.playerDna?.dimensions?.some((d: any) => d.key === 'blocking')
        ) {
          throw new Error(`Expected Basketball rebounding & Volleyball blocking DNA dimensions: ${JSON.stringify(athData.data?.sportProfiles)}`);
        }
      } finally {
        if (repMatchId) {
          await prisma.matchReport.deleteMany({ where: { matchId: repMatchId } }).catch(() => {});
          await prisma.scoringMatch.delete({ where: { id: repMatchId } }).catch(() => {});
        }
        if (offId) {
          await prisma.officialProfile.delete({ where: { id: offId } }).catch(() => {});
        }
        if (athBballId) {
          await prisma.athleteSportProfile.deleteMany({ where: { athleteProfileId: athBballId } }).catch(() => {});
          await prisma.athleteProfile.delete({ where: { id: athBballId } }).catch(() => {});
        }
      }
    });

    // 31. Security Hardening: headers, JWT pinning, suspension, privilege guards,
    // payment integrity and credential rate limiting.
    await testStep('Security: Headers, JWT Pinning, Suspension, Privilege Guards & Payment Integrity', async () => {
      const b64url = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString('base64url');

      // A. Security headers
      const healthRes = await fetch(`${baseUrl}/health`);
      if (!healthRes.ok) throw new Error('Health endpoint failed during security checks');
      const headers = healthRes.headers;
      if (headers.get('x-powered-by')) throw new Error('X-Powered-By header must be removed');
      if ((headers.get('x-content-type-options') || '') !== 'nosniff') {
        throw new Error('Missing X-Content-Type-Options: nosniff');
      }
      if (!headers.get('content-security-policy')) throw new Error('Missing Content-Security-Policy');
      if ((headers.get('referrer-policy') || '') !== 'no-referrer') throw new Error('Missing Referrer-Policy');
      if (!/default-src 'none'/.test(headers.get('content-security-policy') || '')) {
        throw new Error(`CSP is not locked down: ${headers.get('content-security-policy')}`);
      }

      // B. Algorithm-confusion token must be rejected
      const forged = `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url({
        userId: 'forged-user',
        email: 'forged@example.com',
        role: 'SUPER_ADMIN',
        fullName: 'Forged Admin',
        iss: 'sports-ghuru-api',
        aud: 'sports-ghuru-web',
      })}.`;
      const forgedRes = await fetch(`${baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${forged}` } });
      if (forgedRes.status !== 401) {
        throw new Error(`Unsigned (alg=none) token must be rejected, got ${forgedRes.status}`);
      }

      // C. Malformed JSON returns a JSON 400 (no HTML stack page)
      const badJsonRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"email": "broken",',
      });
      const badJsonData: any = await badJsonRes.json().catch(() => ({}));
      if (badJsonRes.status !== 400 || badJsonData.error?.code !== 'MALFORMED_JSON') {
        throw new Error(`Expected JSON 400 MALFORMED_JSON, got ${badJsonRes.status}: ${JSON.stringify(badJsonData)}`);
      }

      // D. Oversized bodies are refused before parsing
      const hugeRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'x@example.com', password: 'a'.repeat(1_200_000) }),
      });
      if (hugeRes.status !== 413) {
        throw new Error(`Expected 413 for oversized body, got ${hugeRes.status}`);
      }

      // E. A suspended account loses access immediately (not after token expiry)
      const ts = Date.now();
      const tempEmail = `sec_${ts}@test.sg`;
      const tempPhone = `9${String(ts).slice(-9)}`;
      const regRes = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Security Test Athlete',
          email: tempEmail,
          phone: tempPhone,
          password: 'Security@123',
          role: 'ATHLETE',
        }),
      });
      const regData: any = await regRes.json();
      if (!regRes.ok || !regData.data?.token || !regData.data?.user?.id) {
        throw new Error(`Security test registration failed: ${JSON.stringify(regData)}`);
      }
      const tempUserId = regData.data.user.id;
      const tempToken = regData.data.token;

      try {
        const warmRes = await fetch(`${baseUrl}/athletes/me/dashboard`, {
          headers: { Authorization: `Bearer ${tempToken}` },
        });
        if (!warmRes.ok) throw new Error(`Fresh token should access own dashboard, got ${warmRes.status}`);

        const suspendRes = await fetch(`${baseUrl}/admin/users/${tempUserId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: 'SUSPENDED' }),
        });
        if (!suspendRes.ok) throw new Error(`Admin suspend failed: ${await suspendRes.text()}`);

        const afterSuspend = await fetch(`${baseUrl}/athletes/me/dashboard`, {
          headers: { Authorization: `Bearer ${tempToken}` },
        });
        if (afterSuspend.status !== 401) {
          throw new Error(`Suspended user kept access (expected 401, got ${afterSuspend.status})`);
        }

        // F. Invalid status values are rejected, not written to the DB
        const badStatus = await fetch(`${baseUrl}/admin/users/${tempUserId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: 'HACKED' }),
        });
        if (badStatus.status !== 400) throw new Error(`Invalid status must be 400, got ${badStatus.status}`);

        // G. SPORTS_ADMIN cannot grant administrator roles
        const moderatorLogin = await fetch(`${baseUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'moderator@sportsghuru.in', password: 'Password@123' }),
        });
        const moderatorData: any = await moderatorLogin.json();
        if (!moderatorLogin.ok || !moderatorData.data?.token) {
          throw new Error(`Sports admin login failed: ${JSON.stringify(moderatorData)}`);
        }
        const escalate = await fetch(`${baseUrl}/admin/users/${tempUserId}/role`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${moderatorData.data.token}` },
          body: JSON.stringify({ role: 'SUPER_ADMIN' }),
        });
        if (escalate.status !== 403) {
          throw new Error(`Sports admin must not grant SUPER_ADMIN (expected 403, got ${escalate.status})`);
        }

        // H. Non-admin cannot reach admin surfaces
        const ownerAdminAttempt = await fetch(`${baseUrl}/admin/stats`, {
          headers: { Authorization: `Bearer ${ownerToken}` },
        });
        if (ownerAdminAttempt.status !== 403) {
          throw new Error(`Academy owner must not reach /admin/stats (got ${ownerAdminAttempt.status})`);
        }

        // I. Payment integrity: verification requires a real, matching order
        const fakeOrder = await fetch(`${baseUrl}/subscriptions/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
          body: JSON.stringify({
            academyId: ownerAcademyId,
            razorpayOrderId: 'order_does_not_exist_123',
            razorpayPaymentId: 'pay_fake_123',
            tier: 'GROWTH',
          }),
        });
        const fakeOrderData: any = await fakeOrder.json();
        if (fakeOrder.status !== 404 || fakeOrderData.error?.code !== 'PAYMENT_ORDER_NOT_FOUND') {
          throw new Error(
            `Free-activation attempt must fail with PAYMENT_ORDER_NOT_FOUND, got ${fakeOrder.status}: ${JSON.stringify(fakeOrderData)}`
          );
        }
      } finally {
        await prisma.user.delete({ where: { id: tempUserId } }).catch(() => {});
      }

      // J. Credential brute force is throttled
      const rlEmail = `bruteforce_${Date.now()}@example.com`;
      let sawThrottle = false;
      for (let i = 0; i < 14; i++) {
        const res = await fetch(`${baseUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: rlEmail, password: `WrongPass${i}` }),
        });
        if (res.status === 429) {
          sawThrottle = true;
          break;
        }
      }
      if (!sawThrottle) throw new Error('Repeated failed logins were not rate limited (no 429)');

      // Clear counters so this verification run does not lock out the next one.
      resetRateLimitStores();

      const postReset = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@sportsghuru.in', password: 'Admin@123' }),
      });
      if (!postReset.ok) throw new Error(`Login should work after limiter reset, got ${postReset.status}`);
    });

    // 32. Verified Stats Trust Levels, Pathway Report, Academy ROI & Highlights
    await testStep('Verified Stats, Pathway Report, Academy ROI & Auto Highlights', async () => {
      // A. Athlete profile carries canonical trust summary
      const slugRes = await fetch(`${baseUrl}/athletes/s-kavin-kumar-cricket`);
      const slugData: any = await slugRes.json();
      const trust = slugData.data?.trust;
      if (!trust || typeof trust.counts !== 'object' || typeof trust.verifiedShare !== 'number') {
        throw new Error(`Athlete trust summary missing: ${JSON.stringify(trust)}`);
      }
      for (const lvl of ['TOURNAMENT_VERIFIED', 'ACADEMY_VERIFIED', 'OFFICIAL_SCORED', 'SELF_SCORED']) {
        if (typeof trust.counts[lvl] !== 'number') throw new Error(`Trust counts missing ${lvl}`);
      }
      if (slugData.data?.statsProvenance?.trust?.highestLevel !== trust.highestLevel) {
        throw new Error('statsProvenance.trust must mirror top-level trust');
      }

      // B. Detailed leaderboard rows carry trust badges data
      const lbRes = await fetch(`${baseUrl}/athletes/detailed-leaderboard?sport=Cricket&limit=5`);
      const lbData: any = await lbRes.json();
      const leaders = lbData.data?.leaders || [];
      if (leaders.length > 0 && !leaders[0].trust?.counts) {
        throw new Error(`Leaderboard row missing trust: ${JSON.stringify(leaders[0]?.trust)}`);
      }

      // C. Fresh athlete can fetch a pathway report (free, explainable)
      const ts = Date.now() + 7;
      const pEmail = `path_${ts}@test.sg`;
      const pPhone = `9${String(ts).slice(-9)}`;
      const regRes = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: 'Pathway Test Athlete', email: pEmail, phone: pPhone, password: 'Pathway@123', role: 'ATHLETE' }),
      });
      const regData: any = await regRes.json();
      if (!regRes.ok || !regData.data?.token) throw new Error(`Pathway athlete registration failed: ${JSON.stringify(regData)}`);
      const pToken = regData.data.token;
      const pUserId = regData.data.user.id;

      try {
        const pathRes = await fetch(`${baseUrl}/athletes/me/pathway`, { headers: { Authorization: `Bearer ${pToken}` } });
        const pathData: any = await pathRes.json();
        if (!pathRes.ok || typeof pathData.data?.trialReadiness !== 'number') {
          throw new Error(`Pathway report malformed: ${JSON.stringify(pathData)}`);
        }
        if (pathData.data.trialReadiness < 0 || pathData.data.trialReadiness > 100) throw new Error('Trial readiness out of range');
        if (!Array.isArray(pathData.data.readinessFactors) || pathData.data.readinessFactors.length !== 4) {
          throw new Error('Pathway readiness must expose 4 explainable factors');
        }
        if (!pathData.data.summaryEn || !pathData.data.summaryTa) throw new Error('Pathway summaries (EN/TA) missing');

        // D. Academy ROI: owner sees the headline; unrelated athlete is denied
        const roiRes = await fetch(`${baseUrl}/academy-os/${ownerAcademyId}/roi`, { headers: { Authorization: `Bearer ${ownerToken}` } });
        const roiData: any = await roiRes.json();
        if (!roiRes.ok || !String(roiData.data?.headline || '').includes('Sports Ghuru brought you')) {
          throw new Error(`Academy ROI headline missing: ${JSON.stringify(roiData)}`);
        }
        if (!roiData.data.trials || !roiData.data.fees || !roiData.data.batches || !roiData.data.attendance) {
          throw new Error('Academy ROI payload incomplete');
        }
        const roiDenied = await fetch(`${baseUrl}/academy-os/${ownerAcademyId}/roi`, { headers: { Authorization: `Bearer ${pToken}` } });
        if (roiDenied.status !== 403) throw new Error(`Unrelated athlete must be denied ROI (got ${roiDenied.status})`);
      } finally {
        await prisma.user.delete({ where: { id: pUserId } }).catch(() => {});
      }

      // E. Highlights endpoint returns moments + trust for a real match
      const matchesRes = await fetch(`${baseUrl}/matches`);
      const matchesData: any = await matchesRes.json();
      const anyMatch = (matchesData.data || []).find((m: any) => m.id) || (matchesData.data || [])[0];
      if (anyMatch?.id) {
        const hlRes = await fetch(`${baseUrl}/matches/${anyMatch.id}/highlights`);
        const hlData: any = await hlRes.json();
        if (!hlRes.ok || !Array.isArray(hlData.data?.highlights)) {
          throw new Error(`Highlights malformed: ${JSON.stringify(hlData).slice(0, 400)}`);
        }
        if (!['TOURNAMENT_VERIFIED', 'ACADEMY_VERIFIED', 'OFFICIAL_SCORED', 'SELF_SCORED'].includes(hlData.data.trustLevel)) {
          throw new Error(`Highlights trustLevel invalid: ${hlData.data.trustLevel}`);
        }
        if (!String(hlData.data.sourceNote || '').includes('scorecard')) {
          throw new Error('Highlights must disclose scorecard-derived source');
        }
        for (const h of hlData.data.highlights.slice(0, 3)) {
          if (!h.captionEn || !h.captionTa || !h.shareText) throw new Error(`Highlight missing captions/share text: ${JSON.stringify(h)}`);
        }
      }

      resetRateLimitStores();
    });

    // 33. UI Fix Checklist P0 data hygiene: test/E2E matches hidden publicly,
    // duplicate fixtures collapsed in scores + matches lists (SG-UI-03/04).
    await testStep('UI Fix P0: Test Data Hidden & Duplicates Collapsed', async () => {
      const isTestLike = (t: any) =>
        /\be2e\b/i.test(String(t.title || t.tournamentName || '')) ||
        /^test[\s_-]/i.test(String(t.team1Name || '')) ||
        /^test[\s_-]/i.test(String(t.team2Name || ''));

      const scoresRes = await fetch(`${baseUrl}/scores/live`);
      const scoresData: any = await scoresRes.json();
      const scores = scoresData.data || [];
      const leaked = scores.filter(isTestLike);
      if (leaked.length > 0) {
        throw new Error(`Test/E2E matches leaked into /scores/live: ${leaked.map((m: any) => m.title || m.tournamentName).join(', ')}`);
      }
      const scoreKeys = scores.map(
        (m: any) => `${String(m.sport || '').toLowerCase()}|${String(m.team1Name || '').toLowerCase()}|${String(m.team2Name || '').toLowerCase()}|${String(m.matchTime || '').slice(0, 10)}`
      );
      if (new Set(scoreKeys).size !== scoreKeys.length) {
        throw new Error('Duplicate fixtures present in /scores/live');
      }

      const matchesRes = await fetch(`${baseUrl}/matches`);
      const matchesData: any = await matchesRes.json();
      const matches = matchesData.data || [];
      const leakedM = matches.filter((m: any) => /\be2e\b/i.test(String(m.title || '')) || /^test[\s_-]/i.test(String(m.team1Name || '')) || /^test[\s_-]/i.test(String(m.team2Name || '')));
      if (leakedM.length > 0) {
        throw new Error(`Test/E2E matches leaked into /matches: ${leakedM.map((m: any) => m.title).join(', ')}`);
      }
      const matchKeys = matches.map(
        (m: any) => `${String(m.sport || '').toLowerCase()}|${String(m.team1Name || '').toLowerCase()}|${String(m.team2Name || '').toLowerCase()}|${String(m.scheduledAt || '').slice(0, 10)}`
      );
      if (new Set(matchKeys).size !== matchKeys.length) {
        throw new Error('Duplicate fixtures present in /matches');
      }

      // Staging/QA opt-in still returns test records.
      const qaRes = await fetch(`${baseUrl}/matches?includeTest=1`);
      const qaData: any = await qaRes.json();
      if (!qaRes.ok || !Array.isArray(qaData.data)) throw new Error('includeTest=1 opt-in broken');
    });

    // 34. Phase 2: Tournament-in-a-box (eligibility, entry fees, QR check-in,
    // certificates) + locality leaderboards + academy trust score.
    await testStep('Phase 2: Entry Fees, QR Check-In, Certificates, Locality & Academy Trust', async () => {
      const ts = Date.now() + 99;
      const tcRes = await fetch(`${baseUrl}/tournaments/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          title: `E2E Phase2 Cup ${ts}`,
          sport: 'Cricket',
          venue: 'Phase2 Ground',
          city: 'Chennai',
          startDate: '2027-01-15',
          endDate: '2027-01-17',
          registrationDeadline: '2027-01-10',
          entryFeeInr: 500,
          maxParticipants: 32,
          categories: ['Under-14', 'Under-16'],
          rules: 'Standard rules',
          description: 'Phase 2 tournament-in-a-box validation',
        }),
      });
      const tcData: any = await tcRes.json();
      const tour = tcData.data;
      if (!tcRes.ok || !tour?.id || !tour?.slug) throw new Error(`Phase2 tournament create failed: ${JSON.stringify(tcData)}`);

      try {
        // A. Mismatched category is flagged, entry starts UNPAID, token issued
        const reg1Res = await fetch(`${baseUrl}/tournaments/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tournamentId: tour.id,
            teamOrParticipantName: `Phase2 Colts ${ts}`,
            category: 'Under-19',
            contactPhone: '9840112001',
            contactEmail: `phase2_${ts}@test.sg`,
          }),
        });
        const reg1: any = await reg1Res.json();
        const r1 = reg1.data;
        if (!reg1Res.ok || !r1?.id) throw new Error(`Phase2 registration 1 failed: ${JSON.stringify(reg1)}`);
        if (r1.eligibilityStatus !== 'FLAGGED') throw new Error(`Expected FLAGGED eligibility, got ${r1.eligibilityStatus}`);
        if (r1.paymentStatus !== 'UNPAID') throw new Error(`Expected UNPAID entry fee, got ${r1.paymentStatus}`);
        if (!r1.checkInToken) throw new Error('Check-in token missing on registration');

        // B. Matching category is ELIGIBLE
        const reg2Res = await fetch(`${baseUrl}/tournaments/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tournamentId: tour.id,
            teamOrParticipantName: `Phase2 Cubs ${ts}`,
            category: 'Under-14',
            contactPhone: '9840112002',
            contactEmail: `phase2b_${ts}@test.sg`,
          }),
        });
        const reg2: any = await reg2Res.json();
        if (reg2.data?.eligibilityStatus !== 'ELIGIBLE') {
          throw new Error(`Expected ELIGIBLE, got ${JSON.stringify(reg2.data)}`);
        }

        // C. Entry-fee order + verify (mock mode in test env), idempotent repeat
        const orderRes = await fetch(`${baseUrl}/tournaments/registrations/${r1.id}/entry-fee/order`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        });
        const orderData: any = await orderRes.json();
        if (!orderRes.ok || !orderData.data?.orderId || orderData.data.amountInr !== 500) {
          throw new Error(`Entry-fee order failed: ${JSON.stringify(orderData)}`);
        }
        const payId = `pay_phase2_${ts}`;
        const verifyRes = await fetch(`${baseUrl}/tournaments/registrations/${r1.id}/entry-fee/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ razorpayOrderId: orderData.data.orderId, razorpayPaymentId: payId }),
        });
        const verifyData: any = await verifyRes.json();
        if (!verifyRes.ok || verifyData.data?.registration?.paymentStatus !== 'PAID') {
          throw new Error(`Entry-fee verify failed: ${JSON.stringify(verifyData)}`);
        }
        const verifyAgain = await fetch(`${baseUrl}/tournaments/registrations/${r1.id}/entry-fee/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ razorpayOrderId: orderData.data.orderId, razorpayPaymentId: payId }),
        });
        const verifyAgainData: any = await verifyAgain.json();
        if (!verifyAgain.ok || verifyAgainData.data?.alreadyPaid !== true) {
          throw new Error(`Entry-fee re-verify must be idempotent: ${JSON.stringify(verifyAgainData)}`);
        }

        // D. Check-in by token (admin organiser), idempotent repeat
        const ciRes = await fetch(`${baseUrl}/tournaments/${tour.id}/check-in`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ token: r1.checkInToken }),
        });
        const ciData: any = await ciRes.json();
        if (!ciRes.ok || !ciData.data?.registration?.checkedInAt) {
          throw new Error(`Check-in by token failed: ${JSON.stringify(ciData)}`);
        }
        const ciAgain = await fetch(`${baseUrl}/tournaments/${tour.id}/check-in`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ token: r1.checkInToken }),
        });
        const ciAgainData: any = await ciAgain.json();
        if (!ciAgain.ok || ciAgainData.data?.alreadyCheckedIn !== true) {
          throw new Error(`Repeat check-in must be idempotent: ${JSON.stringify(ciAgainData)}`);
        }

        // E. A random athlete cannot check others in
        const pEmail = `phase2athlete_${ts}@test.sg`;
        const pPhone = `9${String(ts).slice(-9)}`;
        const regAthleteRes = await fetch(`${baseUrl}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fullName: 'Phase2 Gatecrasher', email: pEmail, phone: pPhone, password: 'Phase2@123', role: 'ATHLETE' }),
        });
        const regAthlete: any = await regAthleteRes.json();
        const athleteToken = regAthlete.data?.token;
        const athleteId = regAthlete.data?.user?.id;
        try {
          if (athleteToken) {
            const denied = await fetch(`${baseUrl}/tournaments/${tour.id}/check-in`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${athleteToken}` },
              body: JSON.stringify({ token: reg2.data.checkInToken }),
            });
            if (denied.status !== 403) throw new Error(`Non-organiser check-in must be 403, got ${denied.status}`);
          }
        } finally {
          if (athleteId) await prisma.user.delete({ where: { id: athleteId } }).catch(() => {});
        }

        // F. Certificate + public verification
        const certRes = await fetch(`${baseUrl}/tournaments/${tour.slug}/certificate/${r1.id}`);
        const certData: any = await certRes.json();
        if (!certRes.ok || !String(certData.data?.certCode || '').startsWith('SGCERT-')) {
          throw new Error(`Certificate fetch failed: ${JSON.stringify(certData)}`);
        }
        const verifyCertRes = await fetch(`${baseUrl}/tournaments/certificates/verify?code=${encodeURIComponent(certData.data.certCode)}`);
        const verifyCertData: any = await verifyCertRes.json();
        if (!verifyCertRes.ok || verifyCertData.data?.valid !== true) {
          throw new Error(`Certificate verification failed: ${JSON.stringify(verifyCertData)}`);
        }
        const badCertRes = await fetch(`${baseUrl}/tournaments/certificates/verify?code=SGCERT-DEADBEEF-000000`);
        const badCertData: any = await badCertRes.json();
        if (badCertData.data?.valid !== false) throw new Error('Bogus certificate code must not verify');

        // G. Locality leaderboard filter narrows results
        const locRes = await fetch(`${baseUrl}/athletes/detailed-leaderboard?sport=Cricket&locality=Velachery&limit=5`);
        const locData: any = await locRes.json();
        if (!locRes.ok || !Array.isArray(locData.data?.leaders)) {
          throw new Error(`Locality leaderboard failed: ${JSON.stringify(locData).slice(0, 300)}`);
        }
        const noLocRes = await fetch(`${baseUrl}/athletes/detailed-leaderboard?sport=Cricket&locality=ZzzNoSuchLocality&limit=5`);
        const noLocData: any = await noLocRes.json();
        if ((noLocData.data?.leaders || []).length !== 0) {
          throw new Error('Locality filter must exclude non-matching athletes');
        }

        // H. Academy trust summary present on public profile payload
        const acRes = await fetch(`${baseUrl}/academies?limit=1`);
        const acData: any = await acRes.json();
        const slug = acData.data?.[0]?.slug;
        if (slug) {
          const detailRes = await fetch(`${baseUrl}/academies/${slug}`);
          const detailData: any = await detailRes.json();
          const ts2 = detailData.data?.trustSummary;
          if (!ts2 || typeof ts2.verifiedShare !== 'number' || typeof ts2.counts?.SELF_SCORED !== 'number') {
            throw new Error(`Academy trustSummary missing: ${JSON.stringify(ts2)}`);
          }
        }
      } finally {
        await prisma.tournament.delete({ where: { id: tour.id } }).catch(() => {});
      }
      resetRateLimitStores();
    });

    // 35. Phase 3: Player auction, sponsors, highlight video, scorer marketplace.
    await testStep('Phase 3: Auction, Sponsors, Highlight Video & Scorer Marketplace', async () => {
      const ts = Date.now() + 4242;
      const tcRes = await fetch(`${baseUrl}/tournaments/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          title: `E2E Phase3 Cup ${ts}`,
          sport: 'Cricket',
          venue: 'Phase3 Ground',
          city: 'Chennai',
          startDate: '2027-03-01',
          endDate: '2027-03-03',
          registrationDeadline: '2027-02-20',
          entryFeeInr: 0,
          maxParticipants: 32,
          categories: ['Under-14'],
          rules: 'Standard rules',
          description: 'Phase 3 auction sponsors and marketplace validation',
        }),
      });
      const tcData: any = await tcRes.json();
      const tour = tcData.data;
      if (!tcRes.ok || !tour?.id) throw new Error(`Phase3 tournament create failed: ${JSON.stringify(tcData)}`);

      try {
        // A. Auction lifecycle with purse enforcement
        const aucRes = await fetch(`${baseUrl}/tournaments/${tour.id}/auction`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ title: 'Phase3 Players Auction', pursePerTeamInr: 100000 }),
        });
        const aucData: any = await aucRes.json();
        if (!aucRes.ok || !aucData.data?.id) throw new Error(`Auction create failed: ${JSON.stringify(aucData)}`);

        const mkTeam = async (name: string) => {
          const r = await fetch(`${baseUrl}/tournaments/${tour.id}/auction/teams`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ name }),
          });
          return r.json();
        };
        const alpha: any = await mkTeam('Phase3 Alpha');
        const bravo: any = await mkTeam('Phase3 Bravo');
        if (!alpha.data?.id || !bravo.data?.id) throw new Error(`Auction teams failed: ${JSON.stringify([alpha, bravo])}`);
        const dupTeam = await mkTeam('Phase3 Alpha');
        if (dupTeam.success !== false) throw new Error('Duplicate auction team must be rejected');

        const mkPlayer = async (name: string, basePriceInr: number) => {
          const r = await fetch(`${baseUrl}/tournaments/${tour.id}/auction/players`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ name, category: 'Under-14', role: 'Batter', basePriceInr }),
          });
          return r.json();
        };
        const p1: any = await mkPlayer(`Phase3 Star ${ts}`, 10000);
        const p2: any = await mkPlayer(`Phase3 Prospect ${ts}`, 5000);
        if (!p1.data?.id || !p2.data?.id) throw new Error(`Auction players failed: ${JSON.stringify([p1, p2])}`);

        const sell = async (playerId: string, teamId: string, amountInr: number) =>
          fetch(`${baseUrl}/tournaments/${tour.id}/auction/players/${playerId}/sell`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ teamId, amountInr }),
          });
        const belowBase = await sell(p1.data.id, alpha.data.id, 5000);
        if (belowBase.status !== 400) throw new Error(`Below-base bid must be 400, got ${belowBase.status}`);
        const overPurse = await sell(p1.data.id, alpha.data.id, 150000);
        if (overPurse.status !== 400) throw new Error(`Over-purse bid must be 400, got ${overPurse.status}`);
        const soldRes = await sell(p1.data.id, alpha.data.id, 40000);
        const soldData: any = await soldRes.json();
        if (!soldRes.ok || soldData.data?.player?.status !== 'SOLD' || soldData.data?.team?.purseRemainingInr !== 60000) {
          throw new Error(`Auction sale failed: ${JSON.stringify(soldData)}`);
        }
        const resell = await sell(p1.data.id, bravo.data.id, 45000);
        if (resell.status !== 409) throw new Error(`Re-selling a sold player must be 409, got ${resell.status}`);
        const passRes = await fetch(`${baseUrl}/tournaments/${tour.id}/auction/players/${p2.data.id}/pass`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: '{}',
        });
        if (!passRes.ok) throw new Error('Passing a lot failed');

        const boardRes = await fetch(`${baseUrl}/tournaments/${tour.id}/auction`);
        const boardData: any = await boardRes.json();
        const alphaRow = (boardData.data?.teams || []).find((t: any) => t.name === 'Phase3 Alpha');
        if (!boardRes.ok || alphaRow?.purseRemainingInr !== 60000 || alphaRow?.squad?.length !== 1) {
          throw new Error(`Auction board mismatch: ${JSON.stringify(boardData.data?.teams)}`);
        }

        // B. Sponsors: set, read publicly, reject unsafe URL
        const spRes = await fetch(`${baseUrl}/tournaments/${tour.id}/sponsors`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ sponsors: [{ name: 'Acme Sports', tier: 'TITLE', url: 'https://example.com' }] }),
        });
        if (!spRes.ok) throw new Error(`Sponsor save failed: ${spRes.status}`);
        const badSp = await fetch(`${baseUrl}/tournaments/${tour.id}/sponsors`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ sponsors: [{ name: 'Bad Co', tier: 'GOLD', url: 'javascript:alert(1)' }] }),
        });
        if (badSp.status !== 400) throw new Error(`Unsafe sponsor URL must be 400, got ${badSp.status}`);
        const detailRes = await fetch(`${baseUrl}/tournaments/${tour.slug}`);
        const detailData: any = await detailRes.json();
        if (detailData.data?.sponsors?.[0]?.name !== 'Acme Sports') {
          throw new Error(`Sponsors missing on public detail: ${JSON.stringify(detailData.data?.sponsors)}`);
        }

        // C. Scorer marketplace: listing -> booking -> confirm -> rate
        const listingRes = await fetch(`${baseUrl}/scorers/listings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ sport: 'Cricket', city: 'Chennai', rateInrPerMatch: 700, experienceYears: 6, bio: 'Phase3 test scorer' }),
        });
        const listingData: any = await listingRes.json();
        const listing = listingData.data;
        if (!listingRes.ok || !listing?.id) throw new Error(`Scorer listing failed: ${JSON.stringify(listingData)}`);

        const selfBook = await fetch(`${baseUrl}/scorers/listings/${listing.id}/bookings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ eventDate: '2027-03-02', venue: 'Phase3 Ground' }),
        });
        if (selfBook.status !== 400) throw new Error(`Self-booking must be 400, got ${selfBook.status}`);

        const rEmail = `phase3booker_${ts}@test.sg`;
        const rPhone = `9${String(ts).slice(-9)}`;
        const regBookerRes = await fetch(`${baseUrl}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fullName: 'Phase3 Booker', email: rEmail, phone: rPhone, password: 'Phase3@123', role: 'ATHLETE' }),
        });
        const regBooker: any = await regBookerRes.json();
        const bookerToken = regBooker.data?.token;
        const bookerId = regBooker.data?.user?.id;
        try {
          if (!bookerToken) throw new Error('Booker registration failed');
          const bookRes = await fetch(`${baseUrl}/scorers/listings/${listing.id}/bookings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bookerToken}` },
            body: JSON.stringify({ eventDate: '2027-03-02', venue: 'Phase3 Ground', requesterPhone: rPhone }),
          });
          const bookData: any = await bookRes.json();
          const booking = bookData.data;
          if (!bookRes.ok || booking?.status !== 'REQUESTED') throw new Error(`Booking failed: ${JSON.stringify(bookData)}`);

          const confirmRes = await fetch(`${baseUrl}/scorers/bookings/${booking.id}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ status: 'CONFIRMED' }),
          });
          if (!confirmRes.ok) throw new Error('Scorer could not confirm booking');

          const rateRes = await fetch(`${baseUrl}/scorers/listings/${listing.id}/ratings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bookerToken}` },
            body: JSON.stringify({ stars: 5, comment: 'Phase3 accurate scorer' }),
          });
          const rateData: any = await rateRes.json();
          if (!rateRes.ok || rateData.data?.listing?.ratingCount < 1) {
            throw new Error(`Rating failed: ${JSON.stringify(rateData)}`);
          }
        } finally {
          if (bookerId) {
            await prisma.scorerBooking.deleteMany({ where: { requesterUserId: bookerId } }).catch(() => {});
            await prisma.scorerRating.deleteMany({ where: { ratedByUserId: bookerId } }).catch(() => {});
            await prisma.user.delete({ where: { id: bookerId } }).catch(() => {});
          }
        }

        // D. Highlight video attach + moment deep links (on any real match)
        const listRes = await fetch(`${baseUrl}/matches?status=COMPLETED`);
        const listData: any = await listRes.json();
        const anyMatch = (listData.data || [])[0];
        if (anyMatch?.id) {
          const badVideo = await fetch(`${baseUrl}/matches/${anyMatch.id}/highlight-video`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ url: 'javascript:alert(1)' }),
          });
          if (badVideo.status !== 400) throw new Error(`Unsafe highlight URL must be 400, got ${badVideo.status}`);
          const hvRes = await fetch(`${baseUrl}/matches/${anyMatch.id}/highlight-video`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ url: 'https://example.com/highlights/phase3.mp4' }),
          });
          const hvData: any = await hvRes.json();
          if (!hvRes.ok || hvData.data?.highlightVideoUrl !== 'https://example.com/highlights/phase3.mp4') {
            throw new Error(`Highlight video attach failed: ${JSON.stringify(hvData)}`);
          }
          const hlRes = await fetch(`${baseUrl}/matches/${anyMatch.id}/highlights`);
          const hlData: any = await hlRes.json();
          if (hlData.data?.highlightVideoUrl !== 'https://example.com/highlights/phase3.mp4') {
            throw new Error('Highlights payload missing highlightVideoUrl');
          }
          const withWatch = (hlData.data.highlights || []).filter((h: any) => h.watchUrl);
          for (const h of withWatch) {
            if (!String(h.watchUrl).includes('#t=')) throw new Error(`Moment watchUrl missing timestamp: ${h.watchUrl}`);
          }
          await fetch(`${baseUrl}/matches/${anyMatch.id}/highlight-video`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ url: null }),
          }).catch(() => {});
        }
      } finally {
        await prisma.tournament.delete({ where: { id: tour.id } }).catch(() => {});
      }
      resetRateLimitStores();
    });

    // 36. Tournament Engine Phase 1: 6-Sport Config, Creator-Only Teams, Scorer Scope & Public PII Protection
    await testStep('Tournament Engine Phase 1: 6-Sport Config, Creator-Only Teams, Scorer Scope & PII Protection', async () => {
      resetRateLimitStores();
      const ts = Date.now();
      const bcryptMod = await import('bcryptjs');
      const pwHash = await bcryptMod.default.hash('Phase1@123', 10);

      // Verify public 6-sport configuration endpoints without login
      for (const sp of ['Cricket', 'Kabaddi', 'Football', 'Badminton', 'Volleyball', 'Basketball']) {
        const cfgRes = await fetch(`${baseUrl}/tournament-os/config/${sp}`);
        const cfgJson: any = await cfgRes.json();
        if (!cfgRes.ok || cfgJson.data?.sport !== sp) {
          throw new Error(`Sport config failed for ${sp}: ${JSON.stringify(cfgJson)}`);
        }
      }

      const [creatorUser, scorerUser, outsiderScorer] = await Promise.all([
        prisma.user.create({
          data: {
            email: `p1org_${ts}@test.sg`,
            passwordHash: pwHash,
            fullName: 'Phase1 Organiser',
            phone: `91${String(ts).slice(-8)}`,
            role: 'TOURNAMENT_ORGANISER',
          },
        }),
        prisma.user.create({
          data: {
            email: `p1scorer1_${ts}@test.sg`,
            passwordHash: pwHash,
            fullName: 'Assigned Scorer One',
            phone: `92${String(ts).slice(-8)}`,
            role: 'SCORER',
          },
        }),
        prisma.user.create({
          data: {
            email: `p1scorer2_${ts}@test.sg`,
            passwordHash: pwHash,
            fullName: 'Unassigned Scorer Two',
            phone: `93${String(ts).slice(-8)}`,
            role: 'SCORER',
          },
        }),
      ]);

      let tourId = '';
      let launchedMatchId = '';
      try {
        const loginHelper = async (email: string) => {
          const r = await fetch(`${baseUrl}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: 'Phase1@123' }),
          });
          const j: any = await r.json();
          if (!r.ok || !j.data?.token) throw new Error(`Login failed for ${email}: ${JSON.stringify(j)}`);
          return j.data.token as string;
        };

        const [creatorToken, scorerToken, outsiderToken] = await Promise.all([
          loginHelper(creatorUser.email),
          loginHelper(scorerUser.email),
          loginHelper(outsiderScorer.email),
        ]);

        // Creator hosts a Fixed-Team Cricket tournament with private phone & payment note
        const tCreateRes = await fetch(`${baseUrl}/tournaments/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${creatorToken}` },
          body: JSON.stringify({
            title: `Phase1 Shield Cup ${ts}`,
            sport: 'Cricket',
            venue: 'Marina Ground',
            city: 'Chennai',
            startDate: '2027-04-01',
            endDate: '2027-04-03',
            registrationDeadline: '2027-03-25',
            registrationMode: 'FIXED_TEAMS',
            entryFeeInr: 1500,
            reEntryFeeInr: 750,
            maxParticipants: 16,
            organiserPhone: '9840111222',
            showContactToRegistered: false,
            paymentMethodNote: 'UPI: creator@okaxis',
            committeeDirectEntryStage: 'SEMI_FINAL',
            reEntryEnabled: true,
            reEntryCutoffStage: 'QUARTER_FINAL',
            categories: ['Open'],
            description: 'Phase 1 creator-controlled cricket knockout championship.',
          }),
        });
        const tCreated: any = await tCreateRes.json();
        tourId = tCreated.data?.id || '';
        const slug = tCreated.data?.slug || '';
        if (!tCreateRes.ok || !tourId || !tCreated.data?.nameTa) {
          throw new Error(`Phase 1 tournament creation failed: ${JSON.stringify(tCreated)}`);
        }

        // Configure per-stage match length
        const stRes = await fetch(`${baseUrl}/tournament-os/${tourId}/stages`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${creatorToken}` },
          body: JSON.stringify({
            stages: [
              { orderIndex: 1, stageKey: 'ELIMINATOR', name: 'Eliminators', matchLength: { oversPerInnings: 6 }, tieBreaker: 'SUPER_OVER', committeeDirectEntry: false, reEntryAllowed: true },
              { orderIndex: 2, stageKey: 'SEMI_FINAL', name: 'Semi-finals', matchLength: { oversPerInnings: 8 }, tieBreaker: 'SUPER_OVER', committeeDirectEntry: true, reEntryAllowed: false },
              { orderIndex: 3, stageKey: 'FINAL', name: 'Final', matchLength: { oversPerInnings: 10 }, tieBreaker: 'SUPER_OVER', committeeDirectEntry: false, reEntryAllowed: false },
            ],
          }),
        });
        if (!stRes.ok) throw new Error(`Stages update failed: ${stRes.status}`);

        // Scorer CANNOT add teams, edit stages, or save rules (403 enforced on API)
        const scorerAddTeam = await fetch(`${baseUrl}/tournament-os/${tourId}/teams`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${scorerToken}` },
          body: JSON.stringify({ nameEn: 'Illicit Scorer XI', captainPhone: '9840999888' }),
        });
        if (scorerAddTeam.status !== 403) {
          throw new Error(`Expected 403 when SCORER attempts to add team, got ${scorerAddTeam.status}`);
        }
        const scorerEditStages = await fetch(`${baseUrl}/tournament-os/${tourId}/stages`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${scorerToken}` },
          body: JSON.stringify({ stages: [{ orderIndex: 1, stageKey: 'FINAL', name: 'Final', matchLength: { oversPerInnings: 2 } }] }),
        });
        if (scorerEditStages.status !== 403) {
          throw new Error(`Expected 403 when SCORER attempts to edit stages, got ${scorerEditStages.status}`);
        }

        // Creator adds two teams with private captainPhone
        for (const [nameEn, captainPhone] of [['Anna Nagar Royals', '9840100001'], ['Mylapore Super Kings', '9840100002']]) {
          const addTm = await fetch(`${baseUrl}/tournament-os/${tourId}/teams`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${creatorToken}` },
            body: JSON.stringify({ nameEn, captainName: `${nameEn} Cap`, captainPhone, paymentStatus: 'PAID' }),
          });
          if (!addTm.ok) throw new Error(`Creator team add failed: ${addTm.status}`);
        }

        // Save approved checklist rule + unapproved NOTICE rule draft
        const rulesSaveRes = await fetch(`${baseUrl}/tournament-os/${tourId}/rules`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${creatorToken}` },
          body: JSON.stringify({
            rules: [
              { source: 'CHECKLIST', ruleKey: 'reporting_time', textEn: 'Report 30 mins before match', isApproved: true, sortOrder: 1 },
              { source: 'NOTICE', textEn: 'Unapproved OCR Notice Draft', isApproved: true, sortOrder: 2 },
            ],
          }),
        });
        const rulesSaveData: any = await rulesSaveRes.json();
        const noticeDraft = (rulesSaveData.data?.rules || []).find((r: any) => r.source === 'NOTICE');
        if (!rulesSaveRes.ok || noticeDraft?.isApproved !== false) {
          throw new Error(`Notice rules must start unapproved (isApproved=false): ${JSON.stringify(rulesSaveData)}`);
        }

        // Assign scorer1 with private phone, then verify anonymous public endpoints strip ALL phones + unapproved notices
        const scAssignRes = await fetch(`${baseUrl}/tournament-os/${tourId}/scorers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${creatorToken}` },
          body: JSON.stringify({ userId: scorerUser.id, scorerName: scorerUser.fullName, invitedPhone: '9840777111' }),
        });
        if (!scAssignRes.ok) throw new Error(`Scorer assign failed: ${scAssignRes.status}`);

        const pubDetail = await (await fetch(`${baseUrl}/tournaments/${slug}`)).json();
        const pubTeams = await (await fetch(`${baseUrl}/tournament-os/${tourId}/teams`)).json();
        const pubScorers = await (await fetch(`${baseUrl}/tournament-os/${tourId}/scorers`)).json();
        const pubRulesBefore = await (await fetch(`${baseUrl}/tournament-os/${tourId}/rules`)).json();

        if (pubDetail.data?.organiserPhone || pubDetail.data?.paymentMethodNote) {
          throw new Error(`Public tournament leaked private organiser phone or UPI note: ${JSON.stringify(pubDetail.data)}`);
        }
        if ((pubDetail.data?.teams || []).some((t: any) => t.captainPhone) || (pubTeams.data || []).some((t: any) => t.captainPhone)) {
          throw new Error('Public API leaked captainPhone');
        }
        if ((pubScorers.data || []).some((s: any) => s.invitedPhone)) {
          throw new Error('Public API leaked scorer invitedPhone');
        }
        if ((pubRulesBefore.data || []).some((r: any) => r.source === 'NOTICE')) {
          throw new Error('Public API leaked unapproved notice draft rule');
        }

        // Approve notice rule and confirm it becomes publicly visible
        const appNoticeRes = await fetch(`${baseUrl}/tournament-os/${tourId}/rules/approve-notice`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${creatorToken}` },
          body: JSON.stringify({}),
        });
        if (!appNoticeRes.ok) throw new Error('Notice rule approval failed');
        const pubRulesAfter = await (await fetch(`${baseUrl}/tournament-os/${tourId}/rules`)).json();
        if (!(pubRulesAfter.data || []).some((r: any) => r.source === 'NOTICE')) {
          throw new Error('Approved notice rule did not become visible publicly');
        }

        // Generate fixture, launch match, verify assigned scorer can score while unassigned scorer is blocked (403)
        const genFxRes = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${creatorToken}` },
          body: JSON.stringify({ format: 'KNOCKOUT', customTeams: ['Anna Nagar Royals', 'Mylapore Super Kings'] }),
        });
        const genFxData: any = await genFxRes.json();
        const fx = genFxData.data?.[0];
        if (!genFxRes.ok || !fx?.id) throw new Error(`Fixture gen failed: ${JSON.stringify(genFxData)}`);

        const launchFxRes = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/${fx.id}/launch-match`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${creatorToken}` },
          body: JSON.stringify({ format: 'T10' }),
        });
        const launchFxData: any = await launchFxRes.json();
        launchedMatchId = launchFxData.data?.scoringMatch?.id || '';
        if (!launchFxRes.ok || !launchedMatchId) throw new Error(`Fixture match launch failed: ${JSON.stringify(launchFxData)}`);

        const outsiderScoreRes = await fetch(`${baseUrl}/matches/${launchedMatchId}/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${outsiderToken}` },
          body: JSON.stringify({ eventType: 'BALL', value: 1, payload: { runsOffBat: 1, striker: 'Batter A', bowler: 'Bowler B' }, commentary: 'Unauthorized scorer' }),
        });
        if (outsiderScoreRes.status !== 403) {
          throw new Error(`Unassigned SCORER must get 403 SCORER_ACCESS_DENIED, got ${outsiderScoreRes.status}`);
        }

        const assignedScoreRes = await fetch(`${baseUrl}/matches/${launchedMatchId}/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${scorerToken}` },
          body: JSON.stringify({ eventType: 'BALL', value: 4, payload: { runsOffBat: 4, striker: 'Batter A', bowler: 'Bowler B' }, commentary: 'Four by Batter A' }),
        });
        if (!assignedScoreRes.ok) {
          throw new Error(`Assigned SCORER could not score fixture: ${assignedScoreRes.status}`);
        }

        // Main admin verifies organiser & features tournament
        const verRes = await fetch(`${baseUrl}/admin/users/${creatorUser.id}/verify-roles`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ isOrganiserVerified: true }),
        });
        const modRes = await fetch(`${baseUrl}/admin/tournaments/${tourId}/moderate`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ isFeatured: true, featuredOrder: 1 }),
        });
        if (!verRes.ok || !modRes.ok) throw new Error('Admin verification or moderation failed');
      } finally {
        if (launchedMatchId) await prisma.scoringMatch.delete({ where: { id: launchedMatchId } }).catch(() => {});
        if (tourId) {
          await prisma.tournamentFixture.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentStanding.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournament.delete({ where: { id: tourId } }).catch(() => {});
        }
        await prisma.user.deleteMany({
          where: { id: { in: [creatorUser.id, scorerUser.id, outsiderScorer.id] } },
        }).catch(() => {});
      }
      resetRateLimitStores();
    });

    // 37. Tournament Engine Phase 2: Draft Save/Resume, Manual Tamil Lock, Logo & Prizes Privacy
    await testStep('Tournament Engine Phase 2: Draft Auto-Save/Resume, Tamil Field, Logo Config & Fees/Prizes', async () => {
      resetRateLimitStores();
      const ts = Date.now();
      const bcryptMod = await import('bcryptjs');
      const pwHash = await bcryptMod.default.hash('Phase2@123', 10);
      const draftUser = await prisma.user.create({
        data: {
          email: `p2draft_${ts}@test.sg`,
          passwordHash: pwHash,
          fullName: 'Phase2 Wizard Host',
          phone: `94${String(ts).slice(-8)}`,
          role: 'TOURNAMENT_ORGANISER',
        },
      });
      let draftId = '';
      try {
        const loginRes = await fetch(`${baseUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: draftUser.email, password: 'Phase2@123' }),
        });
        const tok = ((await loginRes.json()) as any).data?.token;
        if (!tok) throw new Error('Draft organiser login failed');

        const customTamil = `சிறப்பு சென்னை கோப்பை ${ts}`;
        const saveDraftRes = await fetch(`${baseUrl}/tournaments/draft`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
          body: JSON.stringify({
            title: `Phase2 Wizard Shield ${ts}`,
            nameTa: customTamil,
            sport: 'Kabaddi',
            venue: 'SDAT Mat',
            locality: 'Velachery',
            organiserPhone: '9840556677',
            entryFeeInr: 1500,
            feeIncludes: ['Ground / Turf Hire', 'Official Umpire / Referee'],
            paymentMethodNote: 'UPI: secret@okhdfcbank',
            prizes: { winnerPrize: '₹20,000', runnerUpPrize: '₹10,000', mvpPrize: '₹2,500', otherAwards: [{ label: 'Best Raider', amount: '₹1,500' }] },
            logoConfig: { shape: 'shield', icon: 'sport', primaryHex: '#047857', secondaryHex: '#A3E635', fontStyle: 'BLACK', initials: 'PWS', sport: 'Kabaddi', locality: 'VELACHERY', year: '2027' },
            draftStep: 3,
            draftData: { tamilTitleLocked: true },
          }),
        });
        const savedJson: any = await saveDraftRes.json();
        draftId = savedJson.data?.id || '';
        if (!saveDraftRes.ok || !draftId || savedJson.data?.status !== 'DRAFT') {
          throw new Error(`Draft create failed: ${JSON.stringify(savedJson)}`);
        }

        // Update draft and verify /my hydrates parsed draft fields
        const patchDraftRes = await fetch(`${baseUrl}/tournaments/${draftId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
          body: JSON.stringify({
            title: `Phase2 Wizard Shield ${ts} Updated`,
            nameTa: customTamil,
            description: 'Complete multi-stage youth kabaddi championship with official mat scoring.',
            startDate: '2027-05-01',
            endDate: '2027-05-03',
            registrationDeadline: '2027-04-28',
            status: 'UPCOMING',
          }),
        });
        const patchJson: any = await patchDraftRes.json();
        if (!patchDraftRes.ok || patchJson.data?.nameTa !== customTamil || patchJson.data?.status !== 'UPCOMING') {
          throw new Error(`Draft publish failed or overwrote manual Tamil: ${JSON.stringify(patchJson)}`);
        }

        const myRes = await fetch(`${baseUrl}/tournaments/my`, {
          headers: { Authorization: `Bearer ${tok}` },
        });
        const myJson: any = await myRes.json();
        const mine = (myJson.data || []).find((x: any) => x.id === draftId);
        if (!myRes.ok || !mine || !Array.isArray(mine.feeIncludes) || mine.prizes?.winnerPrize !== '₹20,000') {
          throw new Error(`GET /tournaments/my failed to hydrate wizard fields: ${JSON.stringify(mine)}`);
        }

        // Public detail shows prizes & Tamil title, never paymentMethodNote or organiserPhone
        const pubRes = await fetch(`${baseUrl}/tournaments/${patchJson.data.slug}`);
        const pubJson: any = await pubRes.json();
        if (!pubRes.ok || pubJson.data?.nameTa !== customTamil || pubJson.data?.prizes?.winnerPrize !== '₹20,000') {
          throw new Error(`Public detail missing Tamil/prizes: ${JSON.stringify(pubJson.data)}`);
        }
        if (pubJson.data?.paymentMethodNote || pubJson.data?.organiserPhone) {
          throw new Error('Public detail leaked paymentMethodNote or organiserPhone');
        }
      } finally {
        if (draftId) await prisma.tournament.delete({ where: { id: draftId } }).catch(() => {});
        await prisma.user.delete({ where: { id: draftUser.id } }).catch(() => {});
      }
      resetRateLimitStores();
    });

    // STEP 38: Phase 3 — Format Builder, 16-Team + Committee Direct SF Draw, Swap, Auto-Schedule + Conflicts, Mid-Tournament Shorten, Re-entry & Notice Draft Gate
    await testStep('38. Phase 3 Format Builder, 16-team Committee SF Draw, Swap, Shorten, Re-entry & Notice Gate', async () => {
      resetRateLimitStores();
      const ts = Date.now();
      const bcryptMod = await import('bcryptjs');
      const pwHash = await bcryptMod.default.hash('Phase3@123', 10);
      const orgUser = await prisma.user.create({
        data: {
          email: `phase3_org_${ts}@sportsghuru.test`,
          passwordHash: pwHash,
          fullName: 'Phase3 Organiser',
          phone: `95${String(ts).slice(-8)}`,
          role: 'TOURNAMENT_ORGANISER',
          status: 'ACTIVE',
        },
      });
      const capUser = await prisma.user.create({
        data: {
          email: `phase3_cap_${ts}@sportsghuru.test`,
          passwordHash: pwHash,
          fullName: 'Phase3 Captain',
          phone: `96${String(ts).slice(-8)}`,
          role: 'ATHLETE',
          status: 'ACTIVE',
        },
      });
      let tourId = '';
      try {
        const orgTok = ((await (await fetch(`${baseUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: orgUser.email, password: 'Phase3@123' }),
        })).json()) as any).data?.token;
        const capTok = ((await (await fetch(`${baseUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: capUser.email, password: 'Phase3@123' }),
        })).json()) as any).data?.token;

        const crRes = await fetch(`${baseUrl}/tournaments/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            title: `Phase3 16-Team Cup ${ts}`,
            sport: 'Cricket',
            venue: 'Marina Ground',
            city: 'Chennai',
            startDate: '2027-06-01',
            endDate: '2027-06-04',
            registrationDeadline: '2027-05-30',
            registrationMode: 'FIXED_TEAMS',
            maxParticipants: 16,
            entryFeeInr: 1500,
            reEntryEnabled: true,
            reEntryFeeInr: 750,
            reEntryCutoffStage: 'QUARTER_FINAL',
            committeeDirectEntryStage: 'SEMI_FINAL',
            categories: ['Open'],
            description: '16 fixed teams with committee direct semi-final, staged overs & re-entry.',
          }),
        });
        const crJson: any = await crRes.json();
        tourId = crJson.data?.id || '';
        if (!crRes.ok || !tourId) throw new Error(`Phase3 tournament create failed: ${JSON.stringify(crJson)}`);

        // Add 16 confirmed fixed teams
        const teamIds: string[] = [];
        for (let i = 1; i <= 16; i++) {
          const tmRes = await fetch(`${baseUrl}/tournament-os/${tourId}/teams`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
            body: JSON.stringify({ nameEn: `Village Star ${i}`, seedNumber: i, paymentStatus: 'PAID' }),
          });
          const tmJson: any = await tmRes.json();
          if (!tmRes.ok) throw new Error(`Failed adding team ${i}: ${JSON.stringify(tmJson)}`);
          teamIds.push(tmJson.data.id);
        }

        // Generate 16-team bracket + 6/6/8/10 over stages + Committee Direct Semi-final
        const genRes = await fetch(`${baseUrl}/tournament-os/${tourId}/format/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            formatType: 'KNOCKOUT',
            registrationMode: 'FIXED_TEAMS',
            fixedTeamCount: 16,
            drawMode: 'SEEDED',
            committeeDirectEntryStage: 'SEMI_FINAL',
            committeeTeamName: 'Organising Committee XI',
            reEntryEnabled: true,
            reEntryFeeInr: 750,
            reEntryMaxPerTeam: 1,
            reEntryCutoffStage: 'QUARTER_FINAL',
            stages: [
              { orderIndex: 1, stageKey: 'ELIMINATOR', name: 'Eliminators', matchLength: { oversPerInnings: 6, ballsPerOver: 6, maxOversPerBowler: 2, playersPerSide: 11 }, tieBreaker: 'SUPER_OVER', committeeDirectEntry: false, reEntryAllowed: true },
              { orderIndex: 2, stageKey: 'QUARTER_FINAL', name: 'Quarter-finals', matchLength: { oversPerInnings: 6, ballsPerOver: 6, maxOversPerBowler: 2, playersPerSide: 11 }, tieBreaker: 'SUPER_OVER', committeeDirectEntry: false, reEntryAllowed: false },
              { orderIndex: 3, stageKey: 'SEMI_FINAL', name: 'Semi-finals', matchLength: { oversPerInnings: 8, ballsPerOver: 6, maxOversPerBowler: 2, playersPerSide: 11 }, tieBreaker: 'SUPER_OVER', committeeDirectEntry: true, reEntryAllowed: false },
              { orderIndex: 4, stageKey: 'FINAL', name: 'Final', matchLength: { oversPerInnings: 10, ballsPerOver: 6, maxOversPerBowler: 2, playersPerSide: 11 }, tieBreaker: 'SUPER_OVER', committeeDirectEntry: false, reEntryAllowed: false },
            ],
          }),
        });
        const genJson: any = await genRes.json();
        if (!genRes.ok) throw new Error(`Format generate failed: ${JSON.stringify(genJson)}`);
        const fixtures = genJson.data?.fixtures || [];
        const committeeSlots = fixtures.filter((f: any) => f.isCommitteeSlot);
        if (committeeSlots.length !== 1 || !genJson.data?.summary?.summaryEn.includes('committee team enters here')) {
          throw new Error(`Expected 1 committee semi slot and EN summary disclosure: ${JSON.stringify(genJson.data?.summary)}`);
        }

        // Test manual swap of two unstarted Eliminator fixtures
        const schedElims = fixtures.filter((f: any) => f.status === 'SCHEDULED' && f.team2Name !== 'BYE');
        if (schedElims.length < 2) throw new Error('Expected at least 2 unstarted scheduled fixtures for swap test');
        const swapRes = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/swap`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            sourceFixtureId: schedElims[0].id,
            sourceSlot: 'home',
            targetFixtureId: schedElims[1].id,
            targetSlot: 'home',
          }),
        });
        if (!swapRes.ok) throw new Error(`Fixture swap failed: ${swapRes.status}`);

        // Mark 1st fixture LIVE to verify started match protection on swap AND shorten
        await prisma.tournamentFixture.update({ where: { id: schedElims[0].id }, data: { status: 'LIVE' } });
        const lockedSwap = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/swap`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            sourceFixtureId: schedElims[0].id,
            sourceSlot: 'home',
            targetFixtureId: schedElims[1].id,
            targetSlot: 'home',
          }),
        });
        if (lockedSwap.status !== 409) throw new Error(`Expected 409 swapping LIVE match, got ${lockedSwap.status}`);

        // Shorten Eliminator length due to rain — must apply ONLY to SCHEDULED fixtures, never LIVE!
        const shortenRes = await fetch(`${baseUrl}/tournament-os/${tourId}/stages/shorten`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            stageKey: 'ELIMINATOR',
            matchLength: { oversPerInnings: 4 },
            reason: 'Rain interruption before round 1b',
          }),
        });
        const shortenJson: any = await shortenRes.json();
        if (!shortenRes.ok || !shortenJson.data?.affectedScheduledFixtures) {
          throw new Error(`Shorten stage failed: ${JSON.stringify(shortenJson)}`);
        }
        const liveFxAfter = await prisma.tournamentFixture.findUnique({ where: { id: schedElims[0].id } });
        if (liveFxAfter?.shortenedReason) {
          throw new Error('Shorten must NEVER modify already LIVE fixtures');
        }
        // Revert LIVE back to SCHEDULED so bulk auto-scheduler schedules cleanly
        await prisma.tournamentFixture.update({ where: { id: schedElims[0].id }, data: { status: 'SCHEDULED' } });

        // Schedule conflict detection: overlap on same ground & team
        const conflictRes = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/schedule`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            assignments: [
              { fixtureId: schedElims[0].id, scheduledDate: '2027-06-01', timeSlot: '09:00', groundName: 'Pitch 1' },
              { fixtureId: schedElims[1].id, scheduledDate: '2027-06-01', timeSlot: '09:15', groundName: 'Pitch 1' },
            ],
          }),
        });
        const conflictJson: any = await conflictRes.json();
        if (!conflictRes.ok || !(conflictJson.data?.conflicts || []).some((c: any) => c.type === 'GROUND_OVERLAP')) {
          throw new Error(`Expected GROUND_OVERLAP conflict detection: ${JSON.stringify(conflictJson.data?.conflicts)}`);
        }

        // Auto-schedule clears ground conflicts cleanly across 2 grounds
        const autoRes = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/schedule`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            autoSchedule: { startDate: '2027-06-01', startTime: '08:00', matchDurationMin: 45, gapMin: 15, grounds: ['Pitch 1', 'Pitch 2'] },
          }),
        });
        const autoJson: any = await autoRes.json();
        if (!autoRes.ok || (autoJson.data?.conflicts || []).length > 0) {
          throw new Error(`Auto-schedule produced unexpected conflicts: ${JSON.stringify(autoJson.data?.conflicts)}`);
        }

        // Re-entry approval (1 allowed max)
        const re1 = await fetch(`${baseUrl}/tournament-os/${tourId}/re-entry`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({ tournamentTeamId: teamIds[0], paymentStatus: 'PAID' }),
        });
        const re1Json: any = await re1.json();
        if (!re1.ok || !re1Json.data?.fixture?.isReEntrySlot || re1Json.data?.team?.reEntryCount !== 1) {
          throw new Error(`Re-entry approval failed: ${JSON.stringify(re1Json)}`);
        }
        const re2 = await fetch(`${baseUrl}/tournament-os/${tourId}/re-entry`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({ tournamentTeamId: teamIds[0], paymentStatus: 'PAID' }),
        });
        if (re2.status !== 409) throw new Error(`Expected 409 exceeding re-entry limit, got ${re2.status}`);

        // Notice extraction: strictly pending (isApproved: false) until creator approves
        const extRes = await fetch(`${baseUrl}/tournament-os/${tourId}/rules/extract-notice`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({ noticeText: '1. Original Aadhaar mandatory at toss.\n2. Tennis hard ball strictly provided by committee.' }),
        });
        const extJson: any = await extRes.json();
        if (!extRes.ok || (extJson.data?.drafts || []).some((d: any) => d.isApproved !== false)) {
          throw new Error(`Notice extraction must store rules unapproved: ${JSON.stringify(extJson)}`);
        }
        const pubRulesHidden = await (await fetch(`${baseUrl}/tournament-os/${tourId}/rules`)).json();
        if ((pubRulesHidden.data || []).some((r: any) => r.source === 'NOTICE')) {
          throw new Error('Public endpoint MUST NOT expose unapproved notice rules!');
        }
        const appRes = await fetch(`${baseUrl}/tournament-os/${tourId}/rules/approve-notice`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({}),
        });
        if (!appRes.ok) throw new Error(`Notice rule approval failed: ${appRes.status}`);
        const pubRulesShown = await (await fetch(`${baseUrl}/tournament-os/${tourId}/rules`)).json();
        if (!(pubRulesShown.data || []).some((r: any) => r.source === 'NOTICE')) {
          throw new Error('Approved notice rules must appear publicly after creator approval');
        }

        // Captain rules acknowledgement
        const ackRes = await fetch(`${baseUrl}/tournament-os/${tourId}/rules/ack`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${capTok}` },
          body: JSON.stringify({}),
        });
        if (!ackRes.ok) throw new Error(`Rule ack failed: ${ackRes.status}`);
      } finally {
        if (tourId) {
          await prisma.tournamentFixture.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentStanding.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentRuleAck.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournament.delete({ where: { id: tourId } }).catch(() => {});
        }
        await prisma.user.deleteMany({ where: { id: { in: [orgUser.id, capUser.id] } } }).catch(() => {});
      }
      resetRateLimitStores();
    });

    // STEP 39: Phase 4 — Creator-Only Teams (Existing + Newly Created + Duplicate/Lock), Scorer Scope, Mid-Match Handover Losslessness & Verification Badges
    await testStep('39. Phase 4 Teams, Duplicate Guard, Squad Lock, Scorer Handover Losslessness & Verification', async () => {
      resetRateLimitStores();
      const ts = Date.now();
      const bcryptMod = await import('bcryptjs');
      const pwHash = await bcryptMod.default.hash('Phase4@123', 10);

      const adminUser = await prisma.user.create({
        data: {
          email: `p4_admin_${ts}@sportsghuru.test`,
          passwordHash: pwHash,
          fullName: 'Phase4 Admin',
          phone: `91${String(ts).slice(-8)}`,
          role: 'SPORTS_ADMIN',
          status: 'ACTIVE',
        },
      });
      const creatorUser = await prisma.user.create({
        data: {
          email: `p4_creator_${ts}@sportsghuru.test`,
          passwordHash: pwHash,
          fullName: 'Phase4 Unverified Organiser',
          phone: `92${String(ts).slice(-8)}`,
          role: 'TOURNAMENT_ORGANISER',
          status: 'ACTIVE',
          isOrganiserVerified: false,
        },
      });
      const scorerA = await prisma.user.create({
        data: {
          email: `p4_sca_${ts}@sportsghuru.test`,
          passwordHash: pwHash,
          fullName: 'Scorer Alpha',
          phone: `93${String(ts).slice(-8)}`,
          role: 'SCORER',
          status: 'ACTIVE',
        },
      });
      const scorerB = await prisma.user.create({
        data: {
          email: `p4_scb_${ts}@sportsghuru.test`,
          passwordHash: pwHash,
          fullName: 'Scorer Bravo',
          phone: `97${String(ts).slice(-8)}`,
          role: 'SCORER',
          status: 'ACTIVE',
        },
      });

      let tourId = '';
      let createdTeamId = '';
      let scoringMatchId = '';
      try {
        const loginTok = async (email: string) =>
          ((await (await fetch(`${baseUrl}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: 'Phase4@123' }),
          })).json()) as any).data?.token;

        const adminTok = await loginTok(adminUser.email);
        const orgTok = await loginTok(creatorUser.email);
        const scATok = await loginTok(scorerA.email);
        const scBTok = await loginTok(scorerB.email);

        // 1. Create tournament from unverified organiser -> verify creatorVerified = false
        const tRes = await fetch(`${baseUrl}/tournaments/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            title: `Phase4 Kabaddi League ${ts}`,
            sport: 'Kabaddi',
            venue: 'Madurai Mat',
            city: 'Madurai',
            startDate: '2027-07-01',
            endDate: '2027-07-02',
            registrationDeadline: '2027-06-29',
            registrationMode: 'FIXED_TEAMS',
            maxParticipants: 8,
            categories: ['Open'],
            description: 'Phase 4 creator-only team + scorer handover test tournament.',
          }),
        });
        const tJson: any = await tRes.json();
        tourId = tJson.data?.id || '';
        const slug = tJson.data?.slug || '';
        if (!tRes.ok || !tourId) throw new Error(`Create failed: ${JSON.stringify(tJson)}`);

        const pubBeforeVerify = await (await fetch(`${baseUrl}/tournaments/${slug}`)).json();
        if (pubBeforeVerify.data?.creatorVerified !== false) {
          throw new Error('Unverified organiser must expose creatorVerified=false publicly');
        }

        // Main admin verifies creator & scorerB -> immediately reflects
        const verRes = await fetch(`${baseUrl}/admin/users/${creatorUser.id}/verify-roles`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminTok}` },
          body: JSON.stringify({ isOrganiserVerified: true }),
        });
        if (!verRes.ok) throw new Error(`Admin verify organiser failed: ${verRes.status}`);
        await fetch(`${baseUrl}/admin/users/${scorerB.id}/verify-roles`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminTok}` },
          body: JSON.stringify({ isScorerVerified: true }),
        });

        const pubAfterVerify = await (await fetch(`${baseUrl}/tournaments/${slug}`)).json();
        if (pubAfterVerify.data?.creatorVerified !== true) {
          throw new Error('Admin verified organiser must show creatorVerified=true');
        }

        // 2. Creator adds newly created Sports Ghuru team (default team-creation flow) + local team
        const newTeamRes = await fetch(`${baseUrl}/matches/teams`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            name: `Madurai Raiders ${ts}`,
            shortCode: 'MR',
            sport: 'Kabaddi',
            city: 'Madurai',
            captainName: 'Karthik K',
            viceCaptainName: 'Siva R',
            roster: [
              { playerName: 'Karthik K', role: 'Raider', jerseyNumber: 7 },
              { playerName: 'Siva R', role: 'Defender', jerseyNumber: 4 },
            ],
          }),
        });
        const newTeamJson: any = await newTeamRes.json();
        createdTeamId = newTeamJson.data?.id || '';
        if (!newTeamRes.ok || !createdTeamId) throw new Error(`Default team creation failed: ${JSON.stringify(newTeamJson)}`);

        const addExistingRes = await fetch(`${baseUrl}/tournament-os/${tourId}/teams`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            teamId: createdTeamId,
            nameEn: `Madurai Raiders ${ts}`,
            captainName: 'Karthik K',
            captainPhone: '9840123123',
            paymentStatus: 'PAID',
          }),
        });
        const addExistingJson: any = await addExistingRes.json();
        if (!addExistingRes.ok || addExistingJson.data?.squad?.length !== 2) {
          throw new Error(`Add existing team failed: ${JSON.stringify(addExistingJson)}`);
        }
        const teamEntry1Id = addExistingJson.data.id;

        // Duplicate player across two teams without override -> 409, with override -> 201
        const dupTeamTry = await fetch(`${baseUrl}/tournament-os/${tourId}/teams`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            nameEn: `Theni Bulls ${ts}`,
            squad: [{ playerName: 'Karthik K', role: 'Raider', jerseyNumber: 9 }],
          }),
        });
        if (dupTeamTry.status !== 409) {
          throw new Error(`Expected 409 duplicate player across teams, got ${dupTeamTry.status}`);
        }
        const dupTeamOverride = await fetch(`${baseUrl}/tournament-os/${tourId}/teams`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            nameEn: `Theni Bulls ${ts}`,
            captainPhone: '9840321321',
            paymentStatus: 'PENDING',
            squad: [{ playerName: 'Bala M', role: 'Defender', jerseyNumber: 12 }],
          }),
        });
        if (!dupTeamOverride.ok) throw new Error(`Second team add failed: ${dupTeamOverride.status}`);

        // Anonymous public view hides captainPhone AND paymentStatus
        const anonTeams = await (await fetch(`${baseUrl}/tournament-os/${tourId}/teams`)).json();
        if (anonTeams.data?.[0]?.captainPhone || anonTeams.data?.[0]?.paymentStatus) {
          throw new Error('Public teams endpoint leaked captainPhone or paymentStatus');
        }

        // Scorer A CANNOT add teams or change format/rules (403 strictly enforced)
        const scAddTeam = await fetch(`${baseUrl}/tournament-os/${tourId}/teams`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${scATok}` },
          body: JSON.stringify({ nameEn: 'Unauthorized XI' }),
        });
        const scSaveRules = await fetch(`${baseUrl}/tournament-os/${tourId}/rules`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${scATok}` },
          body: JSON.stringify({ rules: [{ source: 'CUSTOM', textEn: 'Scorer hack', sortOrder: 1 }] }),
        });
        if (scAddTeam.status !== 403 || scSaveRules.status !== 403) {
          throw new Error(`Expected 403 for scorer mutations, got ${scAddTeam.status}/${scSaveRules.status}`);
        }

        // Creator searches registered scorers & allocates Scorer A to match #1
        const searchRes = await (await fetch(`${baseUrl}/tournament-os/users/search?q=Scorer`, {
          headers: { Authorization: `Bearer ${orgTok}` },
        })).json();
        if (!(searchRes.data || []).some((u: any) => u.id === scorerB.id && u.isScorerVerified === true)) {
          throw new Error(`Expected verified Scorer Bravo in search results: ${JSON.stringify(searchRes.data)}`);
        }

        const fxRes = await fetch(`${baseUrl}/tournament-os/${tourId}/format/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({ formatType: 'KNOCKOUT', forceRegenerate: true }),
        });
        const fxJson: any = await fxRes.json();
        const fx1 = (fxJson.data?.fixtures || []).find((f: any) => f.team2Name !== 'BYE');
        if (!fx1) throw new Error('Expected launched knockout fixture');

        const assignARes = await fetch(`${baseUrl}/tournament-os/${tourId}/scorers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({ userId: scorerA.id, scorerName: scorerA.fullName, fixtureId: fx1.id }),
        });
        const assignAId = ((await assignARes.json()) as any).data?.id;
        if (!assignARes.ok || !assignAId) throw new Error('Assign Scorer A failed');

        // Scorer A sees ONLY their assigned fixture
        const myScA = await (await fetch(`${baseUrl}/tournament-os/my/assigned-matches`, {
          headers: { Authorization: `Bearer ${scATok}` },
        })).json();
        if (!(myScA.data || []).some((f: any) => f.id === fx1.id)) {
          throw new Error('Scorer A should see assigned fixture');
        }
        const myScBBefore = await (await fetch(`${baseUrl}/tournament-os/my/assigned-matches`, {
          headers: { Authorization: `Bearer ${scBTok}` },
        })).json();
        if ((myScBBefore.data || []).length !== 0) {
          throw new Error('Unassigned Scorer B must see 0 assigned fixtures');
        }

        // Launch match, Scorer A marks a scoring event -> handover to Scorer B mid-match loses 0 events
        const launchRes = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/${fx1.id}/launch-match`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({}),
        });
        const launchJson: any = await launchRes.json();
        scoringMatchId = launchJson.data?.scoringMatch?.id || '';
        if (!launchRes.ok || !scoringMatchId) throw new Error(`Fixture launch failed: ${JSON.stringify(launchJson)}`);

        // Simulate in-progress match + 1 scored event + test squad lock after match starts
        await prisma.tournamentFixture.update({ where: { id: fx1.id }, data: { status: 'LIVE' } });
        await prisma.scoringMatch.update({ where: { id: scoringMatchId }, data: { status: 'LIVE' } });
        await prisma.matchEvent.create({
          data: {
            matchId: scoringMatchId,
            sequenceNo: 1,
            sport: 'Kabaddi',
            eventType: 'RAID_POINT',
            teamName: `Madurai Raiders ${ts}`,
            value: 1,
            commentary: 'Quick touch point scored by Madurai Raiders',
            payloadJson: JSON.stringify({ points: 1, scorer: 'Scorer Alpha' }),
            recordedByUserId: scorerA.id,
          },
        });

        // Squad locked after match starts unless reason is given
        const lockSquadTry = await fetch(`${baseUrl}/tournament-os/${tourId}/teams/${teamEntry1Id}/squad`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({ squad: [{ playerName: 'Karthik K', role: 'Raider', jerseyNumber: 7 }] }),
        });
        if (lockSquadTry.status !== 409) throw new Error(`Expected 409 locked squad without reason, got ${lockSquadTry.status}`);
        const repSquadOk = await fetch(`${baseUrl}/tournament-os/${tourId}/teams/${teamEntry1Id}/squad`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({
            squad: [
              { playerName: 'Karthik K', role: 'Raider', jerseyNumber: 7 },
              { playerName: 'Praveen InjurySub', role: 'Defender', jerseyNumber: 15 },
            ],
            reason: 'Player Siva R injured during warm-up, emergency sub approved',
          }),
        });
        if (!repSquadOk.ok) throw new Error(`Expected 200 squad replacement with reason, got ${repSquadOk.status}`);

        // Revoke Scorer A & assign Scorer B mid-match -> 0 MatchEvent lost & Scorer A loses access
        await fetch(`${baseUrl}/tournament-os/${tourId}/scorers/${assignAId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${orgTok}` },
        });
        const assignBRes = await fetch(`${baseUrl}/tournament-os/${tourId}/scorers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgTok}` },
          body: JSON.stringify({ userId: scorerB.id, scorerName: scorerB.fullName, fixtureId: fx1.id }),
        });
        if (!assignBRes.ok) throw new Error('Assign Scorer B handover failed');

        const eventsAfterHandover = await prisma.matchEvent.count({ where: { matchId: scoringMatchId } });
        if (eventsAfterHandover !== 1) {
          throw new Error(`Expected 1 preserved event after scorer handover, found ${eventsAfterHandover}`);
        }
        const matchAfterHandover = await prisma.scoringMatch.findUnique({ where: { id: scoringMatchId } });
        if (matchAfterHandover?.scorerUserId !== scorerB.id) {
          throw new Error('Expected live ScoringMatch scorerUserId to switch seamlessly to Scorer Bravo');
        }

        // Verify Audit Logs API exposes events to creator
        const auditRes = await (await fetch(`${baseUrl}/tournament-os/${tourId}/audit-logs`, {
          headers: { Authorization: `Bearer ${orgTok}` },
        })).json();
        if (!(auditRes.data?.auditLogs || []).some((l: any) => l.action === 'TOURNAMENT_TEAM_SQUAD_UPDATED')) {
          throw new Error('Expected squad replacement audit entry in tournament audit logs');
        }
      } finally {
        if (scoringMatchId) {
          await prisma.matchEvent.deleteMany({ where: { matchId: scoringMatchId } }).catch(() => {});
          await prisma.matchCorrection.deleteMany({ where: { matchId: scoringMatchId } }).catch(() => {});
          await prisma.scoringMatch.delete({ where: { id: scoringMatchId } }).catch(() => {});
        }
        if (tourId) {
          await prisma.tournamentFixture.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentStanding.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournament.delete({ where: { id: tourId } }).catch(() => {});
        }
        if (createdTeamId) {
          await prisma.teamMember.deleteMany({ where: { teamId: createdTeamId } }).catch(() => {});
          await prisma.team.delete({ where: { id: createdTeamId } }).catch(() => {});
        }
        await prisma.user.deleteMany({
          where: { id: { in: [adminUser.id, creatorUser.id, scorerA.id, scorerB.id] } },
        }).catch(() => {});
      }
      resetRateLimitStores();
    });

    // STEP 40: Phase 5 — Public Listing LIVE Fixtures, Bilingual EN/TA Commentary, Manual Commentary Edit & Tournament SSE
    await testStep('40. Phase 5 Bilingual EN/TA Commentary, Manual Commentary Edit, Public LIVE Scores & Tournament SSE', async () => {
      resetRateLimitStores();
      const ts = Date.now();
      const bcryptMod = await import('bcryptjs');
      const pwHash = await bcryptMod.default.hash('Phase5@123', 10);

      const hostUser = await prisma.user.create({
        data: {
          email: `p5_host_${ts}@sportsghuru.test`,
          passwordHash: pwHash,
          fullName: 'Phase5 Host',
          phone: `94${String(ts).slice(-8)}`,
          role: 'TOURNAMENT_ORGANISER',
          status: 'ACTIVE',
          isOrganiserVerified: true,
        },
      });
      const outsiderUser = await prisma.user.create({
        data: {
          email: `p5_out_${ts}@sportsghuru.test`,
          passwordHash: pwHash,
          fullName: 'Phase5 Outsider',
          phone: `98${String(ts).slice(-8)}`,
          role: 'ATHLETE',
          status: 'ACTIVE',
        },
      });

      let tourId = '';
      let matchId = '';
      try {
        const loginTok = async (email: string) =>
          ((await (await fetch(`${baseUrl}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: 'Phase5@123' }),
          })).json()) as any).data?.token;

        const hostTok = await loginTok(hostUser.email);
        const outTok = await loginTok(outsiderUser.email);

        // 1. Create tournament + 2 teams + fixture + launch match
        const trRes = await fetch(`${baseUrl}/tournaments/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            title: `Phase5 Badminton Smash ${ts}`,
            sport: 'Badminton',
            venue: 'Anna Nagar Indoor',
            city: 'Chennai',
            startDate: '2027-08-01',
            endDate: '2027-08-02',
            registrationDeadline: '2027-07-30',
            categories: ['Open'],
            description: 'Phase 5 public live tournament + bilingual commentary integration test.',
          }),
        });
        const trJson: any = await trRes.json();
        tourId = trJson.data?.id || '';
        const slug = trJson.data?.slug || '';
        if (!trRes.ok || !tourId) throw new Error(`Create failed: ${JSON.stringify(trJson)}`);

        for (const n of ['Anna Nagar Smashers', 'Adyar Shutters']) {
          await fetch(`${baseUrl}/tournament-os/${tourId}/teams`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
            body: JSON.stringify({ nameEn: n }),
          });
        }
        const drawRes = await fetch(`${baseUrl}/tournament-os/${tourId}/format/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ formatType: 'KNOCKOUT', forceRegenerate: true }),
        });
        const fx = ((await drawRes.json()) as any).data?.fixtures?.[0];
        if (!fx) throw new Error('Expected generated Badminton fixture');

        const launchRes = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/${fx.id}/launch-match`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ format: 'Singles' }),
        });
        const launchJson: any = await launchRes.json();
        matchId = launchJson.data?.scoringMatch?.id || '';
        if (!launchRes.ok || !matchId) throw new Error('Expected launched scoringMatch');

        // Confirm valid Badminton Singles lineups & score 1 POINT (SMASH)
        const lineupRes = await fetch(`${baseUrl}/matches/${matchId}/lineup/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            team1Lineup: [
              { playerName: 'Karthik B', role: 'Singles', lineupStatus: 'STARTING', isCaptain: true, positionOrder: 0 },
            ],
            team2Lineup: [
              { playerName: 'Surya N', role: 'Singles', lineupStatus: 'STARTING', isCaptain: true, positionOrder: 0 },
            ],
          }),
        });
        if (!lineupRes.ok) throw new Error(`Badminton lineup confirm failed: ${await lineupRes.text()}`);

        const evRes = await fetch(`${baseUrl}/matches/${matchId}/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            eventType: 'POINT',
            actorName: 'Karthik B',
            teamName: 'Anna Nagar Smashers',
            value: 1,
            payload: { shotType: 'SMASH' },
          }),
        });
        const evJson: any = await evRes.json();
        if (!evRes.ok) throw new Error(`Event failed: ${JSON.stringify(evJson)}`);
        const createdEv = evJson.data?.events?.[0];
        if (!createdEv?.commentary || !createdEv?.commentaryTa) {
          throw new Error(`Expected both EN and Tamil auto-commentary: ${JSON.stringify(createdEv)}`);
        }

        // 2. Outsider cannot edit commentary (403); host edits commentary + adds manualNote cleanly
        const badEdit = await fetch(`${baseUrl}/matches/${matchId}/events/${createdEv.id}/commentary`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${outTok}` },
          body: JSON.stringify({ commentary: 'Hacked line' }),
        });
        if (badEdit.status !== 403) throw new Error(`Expected 403 for outsider commentary edit, got ${badEdit.status}`);

        const goodEdit = await fetch(`${baseUrl}/matches/${matchId}/events/${createdEv.id}/commentary`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            commentary: 'Karthik fires an unstoppable cross-court smash!',
            commentaryTa: 'கார்த்திக் அடித்த மின்னல் வேக கிராஸ்-கோர்ட் ஸ்மாஷ்!',
            manualNote: 'Replay checked — shuttle landed cleanly inside line.',
          }),
        });
        const goodEditJson: any = await goodEdit.json();
        const editedEv = goodEditJson.data?.events?.[0];
        if (!goodEdit.ok || editedEv?.manualNote !== 'Replay checked — shuttle landed cleanly inside line.') {
          throw new Error(`Commentary edit failed: ${JSON.stringify(goodEditJson)}`);
        }

        // 3. Public listing & detail WITHOUT login expose liveFixtures & hasLiveMatches cleanly
        const listRes = await (await fetch(`${baseUrl}/tournaments?search=${encodeURIComponent(`Phase5 Badminton Smash ${ts}`)}`)).json();
        const card = (listRes.data || []).find((item: any) => item.id === tourId);
        if (!card?.hasLiveMatches || !(card.liveFixtures || []).length) {
          throw new Error(`Expected liveFixtures & hasLiveMatches on public listing: ${JSON.stringify(card)}`);
        }
        const detRes = await (await fetch(`${baseUrl}/tournaments/${slug}`)).json();
        if (!detRes.data?.fixtures?.some((f: any) => f.status === 'LIVE')) {
          throw new Error('Expected LIVE fixture on anonymous public tournament detail');
        }

        // 4. Anonymous Tournament SSE stream opens cleanly with text/event-stream
        const sseCtrl = new AbortController();
        const sseRes = await fetch(`${baseUrl}/tournament-os/${tourId}/stream`, { signal: sseCtrl.signal });
        const contentType = sseRes.headers.get('content-type') || '';
        sseCtrl.abort();
        if (sseRes.status !== 200 || !contentType.includes('text/event-stream')) {
          throw new Error(`Expected 200 text/event-stream from tournament SSE, got ${sseRes.status} (${contentType})`);
        }
      } finally {
        if (matchId) {
          await prisma.matchEvent.deleteMany({ where: { matchId } }).catch(() => {});
          await prisma.matchLineupPlayer.deleteMany({ where: { matchId } }).catch(() => {});
          await prisma.scoringMatch.delete({ where: { id: matchId } }).catch(() => {});
        }
        if (tourId) {
          await prisma.tournamentFixture.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentStanding.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournament.delete({ where: { id: tourId } }).catch(() => {});
        }
        await prisma.user.deleteMany({ where: { id: { in: [hostUser.id, outsiderUser.id] } } }).catch(() => {});
      }
      resetRateLimitStores();
    });

    // STEP 41: Phase 6 — Event-Derived Multi-Sport Stats, Undo Reconciliation, Highlights & Formula MVP Confirmation/Override
    await testStep('41. Phase 6 Event-Derived Stats, Undo Recalculation, Highlights & Formula MVP Confirm/Override', async () => {
      resetRateLimitStores();
      const ts = Date.now();
      const bcryptMod = await import('bcryptjs');
      const pwHash = await bcryptMod.default.hash('Phase6@123', 10);

      const hostUser = await prisma.user.create({
        data: {
          email: `p6_host_${ts}@sportsghuru.test`,
          passwordHash: pwHash,
          fullName: 'Phase6 Host',
          phone: `99${String(ts).slice(-8)}`,
          role: 'TOURNAMENT_ORGANISER',
          status: 'ACTIVE',
          isOrganiserVerified: true,
        },
      });
      let tourId = '';
      let matchId = '';
      try {
        const hostTok = ((await (await fetch(`${baseUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: hostUser.email, password: 'Phase6@123' }),
        })).json()) as any).data?.token;

        // 1. Basketball tournament -> 2 teams -> 1 fixture -> launch match
        const trRes = await fetch(`${baseUrl}/tournaments/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            title: `Phase6 Hoops Cup ${ts}`,
            sport: 'Basketball',
            venue: 'Nehru Indoor Court',
            city: 'Chennai',
            startDate: '2027-09-01',
            endDate: '2027-09-02',
            registrationDeadline: '2027-08-30',
            categories: ['Open'],
            description: 'Phase 6 event-derived basketball stats and transparent MVP check.',
          }),
        });
        const trJson: any = await trRes.json();
        tourId = trJson.data?.id || '';
        if (!trRes.ok || !tourId) throw new Error(`Tournament create failed: ${JSON.stringify(trJson)}`);

        for (const n of ['Marina Dunkers', 'Adyar Cagers']) {
          await fetch(`${baseUrl}/tournament-os/${tourId}/teams`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
            body: JSON.stringify({ nameEn: n }),
          });
        }
        const drawRes = await fetch(`${baseUrl}/tournament-os/${tourId}/format/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ formatType: 'KNOCKOUT', forceRegenerate: true }),
        });
        const fx = ((await drawRes.json()) as any).data?.fixtures?.[0];
        if (!fx) throw new Error('Expected Basketball fixture');

        const launchRes = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/${fx.id}/launch-match`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ format: '5v5' }),
        });
        const launchJson: any = await launchRes.json();
        matchId = launchJson.data?.scoringMatch?.id || '';
        if (!launchRes.ok || !matchId) throw new Error('Expected launched scoringMatch');

        const mkFive = (prefix: string) =>
          Array.from({ length: 5 }, (_, i) => ({
            playerName: `${prefix} P${i + 1}`,
            role: 'Guard',
            lineupStatus: 'STARTING',
            isCaptain: i === 0,
            positionOrder: i,
          }));

        const isMarinaTeam1 = fx.team1Name === 'Marina Dunkers';
        const lineupRes = await fetch(`${baseUrl}/matches/${matchId}/lineup/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            team1Lineup: mkFive(isMarinaTeam1 ? 'Marina' : 'Adyar'),
            team2Lineup: mkFive(isMarinaTeam1 ? 'Adyar' : 'Marina'),
          }),
        });
        if (!lineupRes.ok) throw new Error(`Basketball lineup confirm failed: ${await lineupRes.text()}`);

        // Score two 3-pointers (Marina P1 = 6 pts) and one rebound (Adyar P1)
        const postEv = async (body: any) => {
          const r = await fetch(`${baseUrl}/matches/${matchId}/events`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
            body: JSON.stringify(body),
          });
          if (!r.ok) throw new Error(`Event post failed: ${await r.text()}`);
        };
        await postEv({ eventType: 'THREE_POINTER', actorName: 'Marina P1', teamName: 'Marina Dunkers', value: 3 });
        await postEv({ eventType: 'THREE_POINTER', actorName: 'Marina P1', teamName: 'Marina Dunkers', value: 3 });
        await postEv({ eventType: 'REBOUND', actorName: 'Adyar P1', teamName: 'Adyar Cagers', value: 0 });

        // Stats API reflects 6 pts & two 3PM for Marina P1 automatically (no login needed!)
        const stats1 = await (await fetch(`${baseUrl}/tournament-os/${tourId}/stats?metricKey=pts`)).json();
        const topScorer = (stats1.data?.leaders || [])[0];
        if (!topScorer || topScorer.playerName !== 'Marina P1' || topScorer.metricValue !== 6 || topScorer.stats?.fg3m !== 2) {
          throw new Error(`Expected Marina P1 with 6 pts / 2 3PM, got: ${JSON.stringify(topScorer)}`);
        }

        // Undo last REBOUND & then undo second THREE_POINTER -> stats rebuild cleanly to 3 pts / 1 3PM!
        await fetch(`${baseUrl}/matches/${matchId}/events/undo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ reason: 'Wrong player attributed' }),
        });
        await fetch(`${baseUrl}/matches/${matchId}/events/undo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ reason: 'Foot on three-point line correction' }),
        });
        const statsAfterUndo = await (await fetch(`${baseUrl}/tournament-os/${tourId}/stats?metricKey=pts`)).json();
        const afterLeader = (statsAfterUndo.data?.leaders || []).find((x: any) => x.playerName === 'Marina P1');
        if (!afterLeader || afterLeader.metricValue !== 3 || afterLeader.stats?.fg3m !== 1) {
          throw new Error(`Stats did not rebuild accurately after undo: ${JSON.stringify(afterLeader)}`);
        }

        // Highlights + MVP formula endpoint check
        const hl = await (await fetch(`${baseUrl}/matches/${matchId}/highlights`)).json();
        if (!(hl.data?.highlights || []).some((h: any) => h.kind === 'THREE')) {
          throw new Error(`Expected THREE highlight in timeline: ${JSON.stringify(hl.data)}`);
        }
        const mvpRes = await (await fetch(`${baseUrl}/matches/${matchId}/mvp`)).json();
        if (mvpRes.data?.suggestedMvp?.playerName !== 'Marina P1' || !(mvpRes.data?.formula || []).length) {
          throw new Error(`Expected Marina P1 formula MVP: ${JSON.stringify(mvpRes.data)}`);
        }

        // Override MVP without reason rejected (400), with reason updates mvpCount in stats cleanly!
        const badMvp = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/${fx.id}/mvp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ mvpPlayerName: 'Marina P2', isOverride: true, reason: 'No' }),
        });
        if (badMvp.status !== 400) throw new Error(`Expected 400 short override reason, got ${badMvp.status}`);

        const okMvp = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/${fx.id}/mvp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            mvpPlayerName: 'Marina P1',
            isOverride: false,
            reason: 'Confirmed formula MVP (clutch 3-pointer)',
          }),
        });
        if (!okMvp.ok) throw new Error(`Confirm MVP failed: ${okMvp.status}`);

        const statsWithMvp = await (await fetch(`${baseUrl}/tournament-os/${tourId}/stats?metricKey=mvpCount`)).json();
        const mvpLeader = (statsWithMvp.data?.leaders || []).find((x: any) => x.playerName === 'Marina P1');
        if (!mvpLeader || mvpLeader.mvpCount !== 1) {
          throw new Error(`Expected mvpCount=1 after MVP confirm: ${JSON.stringify(mvpLeader)}`);
        }
      } finally {
        if (matchId) {
          await prisma.matchEvent.deleteMany({ where: { matchId } }).catch(() => {});
          await prisma.matchLineupPlayer.deleteMany({ where: { matchId } }).catch(() => {});
          await prisma.matchCorrection.deleteMany({ where: { matchId } }).catch(() => {});
          await prisma.scoringMatch.delete({ where: { id: matchId } }).catch(() => {});
        }
        if (tourId) {
          await prisma.tournamentFixture.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentStanding.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournament.delete({ where: { id: tourId } }).catch(() => {});
        }
        await prisma.user.delete({ where: { id: hostUser.id } }).catch(() => {});
      }
      resetRateLimitStores();
    });

    // 42. Phase 7: Public Archive, Main Admin Moderation/Verification, Gallery Moderation & Champion Completion Ceremony
    await testStep('Phase 7: Public Share Access, Admin Moderation, Media Queue & Champion Completion', async () => {
      const ts = Date.now();
      const bcrypt = await import('bcryptjs');
      const pwHash = await bcrypt.default.hash('Password@123', 10);
      const [hostUser, scorerUser, outsiderUser] = await Promise.all([
        prisma.user.create({
          data: {
            fullName: `Phase7 Host ${ts}`,
            email: `p7host_${ts}@test.sg`,
            phone: `9170${String(ts).slice(-6)}`,
            passwordHash: pwHash,
            role: 'TOURNAMENT_ORGANISER',
          },
        }),
        prisma.user.create({
          data: {
            fullName: `Phase7 Scorer ${ts}`,
            email: `p7scorer_${ts}@test.sg`,
            phone: `9270${String(ts).slice(-6)}`,
            passwordHash: pwHash,
            role: 'ATHLETE',
          },
        }),
        prisma.user.create({
          data: {
            fullName: `Phase7 Outsider ${ts}`,
            email: `p7out_${ts}@test.sg`,
            phone: `9370${String(ts).slice(-6)}`,
            passwordHash: pwHash,
            role: 'ATHLETE',
          },
        }),
      ]);

      let tourId = '';
      let tourSlug = '';
      try {
        const loginUser = async (email: string) => {
          const r = await fetch(`${baseUrl}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: 'Password@123' }),
          });
          const j: any = await r.json();
          if (!j.data?.token) throw new Error(`Login failed for ${email}: ${JSON.stringify(j)}`);
          return j.data.token as string;
        };
        const [hostTok, scorerTok, outsiderTok] = await Promise.all([
          loginUser(hostUser.email),
          loginUser(scorerUser.email),
          loginUser(outsiderUser.email),
        ]);

        // 1. Host creates and publishes a tournament
        const cr = await fetch(`${baseUrl}/tournaments/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            title: `Phase7 Archive Cup ${ts}`,
            nameTa: 'கட்டம் 7 கோப்பை',
            sport: 'Kabaddi',
            venue: 'Nehru Indoor Stadium',
            city: 'Chennai',
            startDate: '2026-12-20',
            endDate: '2026-12-21',
            registrationDeadline: '2026-12-19',
            entryFeeInr: 1000,
            maxParticipants: 8,
            organizerName: hostUser.fullName,
            organiserPhone: '9840112233',
            categories: ['Senior Men'],
            description: 'Phase 7 public archive, admin moderation, gallery & champion ceremony test.',
          }),
        });
        const cData: any = await cr.json();
        if (!cr.ok) throw new Error(`Create tournament failed: ${JSON.stringify(cData)}`);
        tourId = cData.data.id;
        tourSlug = cData.data.slug;

        // 2. Public logged-out view succeeds cleanly
        const pubRes = await fetch(`${baseUrl}/tournaments/${tourSlug}`);
        const pubJson: any = await pubRes.json();
        if (!pubRes.ok || pubJson.data?.title !== `Phase7 Archive Cup ${ts}`) {
          throw new Error(`Logged-out tournament view failed: ${pubRes.status} ${JSON.stringify(pubJson)}`);
        }

        // 3. Main Admin verifies host as organiser + verifies scorer + features & orders tournament
        const vrHost = await fetch(`${baseUrl}/admin/users/${hostUser.id}/verify-roles`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ isOrganiserVerified: true }),
        });
        if (!vrHost.ok) throw new Error(`Verify organiser failed: ${vrHost.status}`);

        const vrScorer = await fetch(`${baseUrl}/admin/users/${scorerUser.id}/verify-roles`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ isScorerVerified: true }),
        });
        if (!vrScorer.ok) throw new Error(`Verify scorer failed: ${vrScorer.status}`);

        const featRes = await fetch(`${baseUrl}/admin/tournaments/${tourId}/moderate`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ isFeatured: true, featuredOrder: 1 }),
        });
        if (!featRes.ok) throw new Error(`Feature tournament failed: ${featRes.status}`);

        // Admin hides tournament -> logged-out GET returns 404, while creator still accesses it
        await fetch(`${baseUrl}/admin/tournaments/${tourId}/moderate`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ isHidden: true }),
        });
        const hiddenPub = await fetch(`${baseUrl}/tournaments/${tourSlug}`);
        if (hiddenPub.status !== 404) {
          throw new Error(`Expected 404 for hidden tournament publicly, got ${hiddenPub.status}`);
        }
        const hiddenHost = await fetch(`${baseUrl}/tournaments/${tourSlug}`, {
          headers: { Authorization: `Bearer ${hostTok}` },
        });
        if (!hiddenHost.ok) throw new Error(`Creator should still inspect hidden tournament`);

        // Unhide + Suspend with reason -> host sees suspendedReason, then restore
        await fetch(`${baseUrl}/admin/tournaments/${tourId}/moderate`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({
            isHidden: false,
            status: 'SUSPENDED',
            suspendedReason: 'Document verification pending',
          }),
        });
        const suspHost = await (
          await fetch(`${baseUrl}/tournaments/${tourSlug}`, {
            headers: { Authorization: `Bearer ${hostTok}` },
          })
        ).json();
        if (suspHost.data?.suspendedReason !== 'Document verification pending' || suspHost.data?.status !== 'SUSPENDED') {
          throw new Error(`Expected host suspendedReason, got: ${JSON.stringify(suspHost.data)}`);
        }
        const suspPub = await (await fetch(`${baseUrl}/tournaments/${tourSlug}`)).json();
        if (suspPub.data?.suspendedReason) {
          throw new Error('suspendedReason leaked to unauthenticated viewer');
        }
        await fetch(`${baseUrl}/admin/tournaments/${tourId}/moderate`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: 'UPCOMING', suspendedReason: null }),
        });

        // 4. Assign scorer -> outsider blocked (403), scorer upload is PENDING, creator approves -> visible publicly
        const asgnRes = await fetch(`${baseUrl}/tournament-os/${tourId}/scorers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ userId: scorerUser.id, scorerName: scorerUser.fullName }),
        });
        if (!asgnRes.ok) throw new Error(`Scorer assign failed: ${await asgnRes.text()}`);

        const outUpload = await fetch(`${baseUrl}/tournament-os/${tourId}/media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${outsiderTok}` },
          body: JSON.stringify({ kind: 'GALLERY', title: 'Unauthorized', url: 'https://example.com/a.jpg' }),
        });
        if (outUpload.status !== 403) {
          throw new Error(`Expected 403 outsider media upload, got ${outUpload.status}`);
        }

        const scUpload = await fetch(`${baseUrl}/tournament-os/${tourId}/media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${scorerTok}` },
          body: JSON.stringify({
            kind: 'GALLERY',
            title: 'Winning Super Tackle Photo',
            url: 'https://example.com/tackle.jpg',
          }),
        });
        const scMedia: any = await scUpload.json();
        if (!scUpload.ok || scMedia.data?.moderationStatus !== 'PENDING') {
          throw new Error(`Expected PENDING scorer media upload, got: ${JSON.stringify(scMedia)}`);
        }

        const pubMediaBefore = await (await fetch(`${baseUrl}/tournament-os/${tourId}/media`)).json();
        if ((pubMediaBefore.data || []).length !== 0) {
          throw new Error('PENDING media leaked to public before approval');
        }

        const modRes = await fetch(`${baseUrl}/tournament-os/${tourId}/media/${scMedia.data.id}/moderate`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ moderationStatus: 'APPROVED' }),
        });
        if (!modRes.ok) throw new Error(`Media approve failed: ${modRes.status}`);

        const pubMediaAfter = await (await fetch(`${baseUrl}/tournament-os/${tourId}/media`)).json();
        if ((pubMediaAfter.data || []).length !== 1) {
          throw new Error('Approved media missing from public gallery');
        }

        // 5. Creator completes tournament -> Celebration card, EN/TA Thank-you, permanent public archive
        const compRes = await fetch(`${baseUrl}/tournament-os/${tourId}/complete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            championTeamName: 'Mylapore Bulls',
            runnerUpTeamName: 'Tondiarpet Titans',
            finalMvpName: 'Karthik Raja',
            playerOfTournament: 'Vignesh Kumar',
            awards: [{ label: 'Best Raider', winnerName: 'Karthik Raja', prize: '₹5,000 + Trophy' }],
            checklist: {
              finalResultConfirmed: true,
              awardsConfirmed: true,
              photosUploaded: true,
              thankYouPrepared: true,
            },
          }),
        });
        const compData: any = await compRes.json();
        if (
          !compRes.ok ||
          compData.data?.tournament?.status !== 'COMPLETED' ||
          compData.data?.celebration?.championTeamName !== 'Mylapore Bulls' ||
          !compData.data?.celebration?.thankYouWhatsappTa?.includes('சாம்பியன்')
        ) {
          throw new Error(`Complete ceremony mismatch: ${JSON.stringify(compData)}`);
        }

        // Archive remains accessible logged-out AND in includeCompleted listing
        const archSlugRes = await (await fetch(`${baseUrl}/tournaments/${tourSlug}`)).json();
        if (
          archSlugRes.data?.status !== 'COMPLETED' ||
          archSlugRes.data?.celebration?.championTeamName !== 'Mylapore Bulls'
        ) {
          throw new Error(`Completed archive page missing celebration: ${JSON.stringify(archSlugRes.data)}`);
        }
        const archListRes = await (await fetch(`${baseUrl}/tournaments?includeCompleted=true`)).json();
        if (!(archListRes.data || []).some((x: any) => x.id === tourId)) {
          throw new Error('Completed tournament missing from includeCompleted public archive listing');
        }
      } finally {
        if (tourId) {
          await prisma.tournamentMedia.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentScorer.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentFixture.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentStanding.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournament.delete({ where: { id: tourId } }).catch(() => {});
        }
        await prisma.user.deleteMany({ where: { id: { in: [hostUser.id, scorerUser.id, outsiderUser.id] } } }).catch(() => {});
      }
      resetRateLimitStores();
    });

    // 43. Phase 8 QA: Cricket Sample Scenario (16 teams + Committee SF + Re-entry + Walkover/Abandoned/DQ/Offline Idempotency)
    await testStep('Phase 8 QA: Cricket Sample Scenario, All Edge Cases & Offline Idempotent Sync', async () => {
      const ts = Date.now();
      const bcrypt = await import('bcryptjs');
      const pwHash = await bcrypt.default.hash('Password@123', 10);
      const hostUser = await prisma.user.create({
        data: {
          fullName: `Phase8 Cricket Host ${ts}`,
          email: `p8cricket_${ts}@test.sg`,
          phone: `9470${String(ts).slice(-6)}`,
          passwordHash: pwHash,
          role: 'TOURNAMENT_ORGANISER',
        },
      });
      let tourId = '';
      const cleanupMatchIds: string[] = [];
      try {
        const loginRes: any = await (
          await fetch(`${baseUrl}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: hostUser.email, password: 'Password@123' }),
          })
        ).json();
        const hostTok = loginRes.data?.token;
        if (!hostTok) throw new Error('Host login failed');

        // Create WITHOUT nameTa and WITHOUT logoUrl/logoConfig -> backend must auto-generate Tamil name & default logoConfigJson!
        const crRes = await fetch(`${baseUrl}/tournaments/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            title: `Chennai Super Knockouts ${ts}`,
            sport: 'Cricket',
            venue: 'Marina Turf Ground',
            city: 'Chennai',
            startDate: '2026-12-26',
            endDate: '2026-12-28',
            registrationDeadline: '2026-12-25',
            entryFeeInr: 1500,
            reEntryFeeInr: 750,
            maxParticipants: 16,
            organizerName: hostUser.fullName,
            categories: ['Open'],
            description: '16 team cricket knockout sample scenario',
          }),
        });
        const crJson: any = await crRes.json();
        tourId = crJson.data?.id || '';
        if (!crRes.ok || !tourId || !crJson.data?.nameTa || !crJson.data?.logoConfigJson) {
          throw new Error(`Expected auto Tamil name + auto logoConfigJson on publish: ${JSON.stringify(crJson)}`);
        }

        // Add 15 regular teams + 1 Committee XI direct to Semi-Final + test duplicate player override
        for (let i = 1; i <= 15; i++) {
          const squad = i <= 2 ? [{ playerName: 'Shared Star Player', role: 'Batter', jerseyNumber: 18 }] : [];
          const tRes = await fetch(`${baseUrl}/tournament-os/${tourId}/teams`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
            body: JSON.stringify({
              nameEn: `Chennai Squad ${i}`,
              paymentStatus: 'PAID',
              seedNumber: i,
              squad,
            }),
          });
          if (i === 2 && tRes.status !== 409) {
            throw new Error(`Expected 409 duplicate player block across teams, got ${tRes.status}`);
          }
          if (i === 2) {
            const ovRes = await fetch(`${baseUrl}/tournament-os/${tourId}/teams`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
              body: JSON.stringify({
                nameEn: `Chennai Squad ${i}`,
                paymentStatus: 'PAID',
                seedNumber: i,
                squad,
                overrideDuplicatePlayerReason: 'Pool guest opener permitted by committee',
              }),
            });
            if (!ovRes.ok) throw new Error(`Duplicate player override failed: ${await ovRes.text()}`);
          }
        }

        const commRes = await fetch(`${baseUrl}/tournament-os/${tourId}/teams`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            nameEn: 'Committee XI',
            isCommitteeTeam: true,
            paymentStatus: 'WAIVED',
            seedNumber: 16,
          }),
        });
        if (!commRes.ok) throw new Error(`Committee team create failed: ${await commRes.text()}`);

        // Generate 16-team sample scenario bracket: 6-over eliminators, 8-over SF, 10-over Final, re-entry once before QF
        const fmtRes = await fetch(`${baseUrl}/tournament-os/${tourId}/format/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            registrationMode: 'FIXED_TEAMS',
            maxParticipants: 16,
            formatType: 'KNOCKOUT',
            committeeDirectEntryStage: 'SEMI_FINAL',
            reEntryEnabled: true,
            reEntryFeeInr: 750,
            maxReEntriesPerTeam: 1,
            reEntryCutoffStage: 'QUARTER_FINAL',
            drawMode: 'SEEDED',
            forceRegenerate: true,
            stages: [
              { stageKey: 'ELIMINATOR', name: 'Eliminators', orderIndex: 1, matchLength: { overs: 6, ballsPerOver: 6, maxOversPerBowler: 2 }, tieBreaker: 'SUPER_OVER' },
              { stageKey: 'QUARTER_FINAL', name: 'Quarter-Finals', orderIndex: 2, matchLength: { overs: 6, ballsPerOver: 6, maxOversPerBowler: 2 }, tieBreaker: 'SUPER_OVER' },
              { stageKey: 'SEMI_FINAL', name: 'Semi-Finals', orderIndex: 3, matchLength: { overs: 8, ballsPerOver: 6, maxOversPerBowler: 2 }, tieBreaker: 'SUPER_OVER', committeeDirectEntry: true },
              { stageKey: 'FINAL', name: 'Final', orderIndex: 4, matchLength: { overs: 10, ballsPerOver: 6, maxOversPerBowler: 3 }, tieBreaker: 'SUPER_OVER' },
            ],
          }),
        });
        const fmtData: any = await fmtRes.json();
        if (!fmtRes.ok || !Array.isArray(fmtData.data?.fixtures)) {
          throw new Error(`Sample scenario format generate failed: ${JSON.stringify(fmtData)}`);
        }
        const fixtures: any[] = fmtData.data.fixtures;
        const sfWithCommittee = fixtures.find((f) => f.roundName?.toLowerCase().includes('semi') && f.isCommitteeSlot);
        if (!sfWithCommittee) throw new Error('Committee team Semi-Final slot missing from bracket');

        // Edge case: Mid-tournament shorten Eliminators from 6 to 5 overs (rain delay)
        const shRes = await fetch(`${baseUrl}/tournament-os/${tourId}/stages/shorten`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ stageKey: 'ELIMINATOR', matchLength: { overs: 5, ballsPerOver: 6 }, reason: 'Rain delayed morning session' }),
        });
        if (!shRes.ok) throw new Error(`Mid-stage shorten failed: ${await shRes.text()}`);

        // Edge case: Walkover + Re-entry before QF + Disqualified team RESULTS_VOID + Committee team loses Semi-Final
        const firstElim = fixtures.find((f) => f.team2Name !== 'BYE' && f.status === 'SCHEDULED' && !f.isCommitteeSlot);
        if (!firstElim) throw new Error('Expected playable first eliminator');

        const woRes = await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/${firstElim.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ status: 'WALKOVER', winnerName: firstElim.team1Name }),
        });
        if (!woRes.ok) throw new Error(`Walkover update failed: ${await woRes.text()}`);

        const loserTeam = (await prisma.tournamentTeam.findFirst({ where: { tournamentId: tourId, nameEn: firstElim.team2Name } }));
        if (loserTeam) {
          const reRes = await fetch(`${baseUrl}/tournament-os/${tourId}/re-entry`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
            body: JSON.stringify({ tournamentTeamId: loserTeam.id, paymentStatus: 'PAID' }),
          });
          if (!reRes.ok) throw new Error(`Re-entry approval failed: ${await reRes.text()}`);

          const dqRes = await fetch(`${baseUrl}/tournament-os/${tourId}/teams/${loserTeam.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
            body: JSON.stringify({ registrationStatus: 'DISQUALIFIED', disqualificationPolicy: 'RESULTS_VOID' }),
          });
          if (!dqRes.ok) throw new Error(`Disqualification RESULTS_VOID failed: ${await dqRes.text()}`);
        }

        // Edge case: Committee team loses its Semi-Final -> opponent progresses to Final instead of Committee XI
        const commWinnerOpp = sfWithCommittee.team1Name.includes('Committee') ? sfWithCommittee.team2Name : sfWithCommittee.team1Name;
        const resolvedOppName = /^Winner M/i.test(commWinnerOpp) ? 'Chennai Squad 1' : commWinnerOpp;
        await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/${sfWithCommittee.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            status: 'COMPLETED',
            team1Score: '92/4 (8.0)',
            team2Score: '85/8 (8.0)',
            winnerName: resolvedOppName,
          }),
        });
        const postSfFixtures = await prisma.tournamentFixture.findMany({ where: { tournamentId: tourId } });
        const finalFx = postSfFixtures.find((f) => /^final$/i.test(f.roundName));
        const fedIntoFinal =
          finalFx &&
          (finalFx.team1Name === resolvedOppName || finalFx.team2Name === resolvedOppName);
        if (!fedIntoFinal) {
          throw new Error(`Expected committee-beating team "${resolvedOppName}" to advance into Final, got: ${JSON.stringify(finalFx)}`);
        }

        // Edge case: Launch live Cricket match -> Offline queued ball events sync sequentially with idempotencyKey dedupe (no duplicate runs)
        const testFx = fixtures.find((f) => f.id !== firstElim.id && f.status === 'SCHEDULED' && f.team2Name !== 'BYE' && !f.team1Name.startsWith('Winner'));
        if (!testFx) throw new Error('Expected second scheduled fixture for Cricket scoring test');
        const launchJson: any = await (
          await fetch(`${baseUrl}/tournament-os/${tourId}/fixtures/${testFx.id}/launch-match`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
            body: JSON.stringify({ format: '6 Overs' }),
          })
        ).json();
        const matchId = launchJson.data?.scoringMatch?.id;
        if (!matchId) throw new Error('Failed to launch Cricket fixture match');
        cleanupMatchIds.push(matchId);

        const mkXI = (pfx: string) =>
          Array.from({ length: 11 }, (_, idx) => ({
            playerName: `${pfx} XI_${idx + 1}`,
            role: idx === 1 ? 'Wicketkeeper-Batter' : idx > 6 ? 'Fast Bowler' : 'Batter',
            lineupStatus: 'STARTING',
            isCaptain: idx === 0,
            isViceCaptain: idx === 2,
            isWicketkeeper: idx === 1,
            positionOrder: idx,
          }));

        const lnRes = await fetch(`${baseUrl}/matches/${matchId}/lineup/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ team1Lineup: mkXI('Home'), team2Lineup: mkXI('Away') }),
        });
        if (!lnRes.ok) throw new Error(`Cricket lineup confirm failed: ${await lnRes.text()}`);

        const tossRes = await fetch(`${baseUrl}/matches/${matchId}/toss`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({
            tossWinner: testFx.team1Name,
            tossDecision: 'BAT',
            striker: 'Home XI_1',
            nonStriker: 'Home XI_2',
            bowler: 'Away XI_11',
          }),
        });
        if (!tossRes.ok) throw new Error(`Cricket toss failed: ${await tossRes.text()}`);
        const liveRes = await fetch(`${baseUrl}/matches/${matchId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ status: 'LIVE' }),
        });
        if (!liveRes.ok) throw new Error(`Cricket status LIVE failed: ${await liveRes.text()}`);

        const matchInitial: any = await (await fetch(`${baseUrl}/matches/${matchId}`)).json();
        let ver = matchInitial.data?.stateVersion ?? 0;

        const ballKey1 = `offline-ball-1-${ts}`;
        const ballKey2 = `offline-ball-2-${ts}`;
        const postBall = (runs: number, key: string, expectedVer: number) =>
          fetch(`${baseUrl}/matches/${matchId}/events`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
            body: JSON.stringify({
              eventType: 'BALL',
              actorName: 'Home XI_1',
              secondaryActorName: 'Away XI_11',
              teamName: testFx.team1Name,
              value: runs,
              idempotencyKey: key,
              expectedStateVersion: expectedVer,
              payload: {
                runsOffBat: runs,
                striker: 'Home XI_1',
                nonStriker: 'Home XI_2',
                bowler: 'Away XI_11',
                isWide: false,
                isNoBall: false,
              },
            }),
          });

        const b1 = await (await postBall(4, ballKey1, ver)).json();
        if (!b1.success) throw new Error(`Offline sync ball 1 failed: ${JSON.stringify(b1)}`);
        ver = b1.data.stateVersion;

        const b2 = await (await postBall(6, ballKey2, ver)).json();
        if (!b2.success) throw new Error(`Offline sync ball 2 failed: ${JSON.stringify(b2)}`);
        ver = b2.data.stateVersion;

        // Replay exact same idempotencyKey -> must NOT credit a duplicate 6!
        const dupReplay = await (await postBall(6, ballKey2, ver)).json();
        const totalRuns = dupReplay.data?.state?.innings?.[0]?.runs;
        if (totalRuns !== 10) {
          throw new Error(`Expected 10 runs after idempotent replay (no duplicate credit), got: ${totalRuns}`);
        }

        // Stale state version with new key rejects 409 conflict
        const staleRes = await postBall(1, `stale-key-${ts}`, 0);
        if (staleRes.status !== 409) {
          throw new Error(`Expected 409 STATE_VERSION_CONFLICT on stale version, got ${staleRes.status}`);
        }

        // Abandon edge case propagates ABANDONED to fixture
        const abRes = await fetch(`${baseUrl}/matches/${matchId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
          body: JSON.stringify({ status: 'ABANDONED', verificationNotes: 'Wet outfield' }),
        });
        if (!abRes.ok) throw new Error(`Match abandon failed: ${await abRes.text()}`);
        const abFx = await prisma.tournamentFixture.findUnique({ where: { id: testFx.id } });
        if (abFx?.status !== 'ABANDONED') {
          throw new Error(`Expected fixture status ABANDONED, got ${abFx?.status}`);
        }
      } finally {
        for (const mid of cleanupMatchIds) {
          await prisma.matchEvent.deleteMany({ where: { matchId: mid } }).catch(() => {});
          await prisma.matchLineupPlayer.deleteMany({ where: { matchId: mid } }).catch(() => {});
          await prisma.scoringMatch.delete({ where: { id: mid } }).catch(() => {});
        }
        if (tourId) {
          await prisma.tournamentFixture.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentStage.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentTeam.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournamentStanding.deleteMany({ where: { tournamentId: tourId } }).catch(() => {});
          await prisma.tournament.delete({ where: { id: tourId } }).catch(() => {});
        }
        await prisma.user.delete({ where: { id: hostUser.id } }).catch(() => {});
      }
      resetRateLimitStores();
    });

    // 44. Phase 8 QA: Equivalent End-to-End Flows for Kabaddi, Football, Badminton, Volleyball & Basketball
    await testStep('Phase 8 QA: Multi-Sport Tournament Matrix (Kabaddi, Football, Badminton, Volleyball, Basketball)', async () => {
      const ts = Date.now();
      const bcrypt = await import('bcryptjs');
      const pwHash = await bcrypt.default.hash('Password@123', 10);
      const hostUser = await prisma.user.create({
        data: {
          fullName: `Phase8 Matrix Host ${ts}`,
          email: `p8matrix_${ts}@test.sg`,
          phone: `9570${String(ts).slice(-6)}`,
          passwordHash: pwHash,
          role: 'TOURNAMENT_ORGANISER',
        },
      });

      const specs = [
        {
          sport: 'Kabaddi',
          format: 'Standard',
          teamSize: 7,
          tossDecision: 'raid',
          roleAt: () => 'Raider',
          event: (teamA: string) => ({ eventType: 'RAID_POINT', actorName: 'Alpha P1', teamName: teamA, value: 2 }),
        },
        {
          sport: 'Football',
          format: '11-a-side',
          teamSize: 11,
          tossDecision: 'kickoff',
          roleAt: (i: number) => (i === 0 ? 'Goalkeeper' : 'Midfielder'),
          event: (teamA: string) => ({ eventType: 'GOAL', actorName: 'Alpha P2', teamName: teamA, value: 1 }),
        },
        {
          sport: 'Badminton',
          format: 'Singles',
          teamSize: 1,
          tossDecision: 'serve',
          roleAt: () => 'Singles',
          event: (teamA: string) => ({ eventType: 'POINT', actorName: 'Alpha P1', teamName: teamA, value: 1, payload: { shotType: 'SMASH_WINNER' } }),
        },
        {
          sport: 'Volleyball',
          format: 'Best of 3 Sets',
          teamSize: 6,
          tossDecision: 'serve',
          roleAt: (i: number) => (i === 0 ? 'Setter' : 'Hitter'),
          event: (teamA: string) => ({ eventType: 'SPIKE_POINT', actorName: 'Alpha P2', teamName: teamA, value: 1 }),
        },
        {
          sport: 'Basketball',
          format: '5v5',
          teamSize: 5,
          tossDecision: 'possession',
          roleAt: () => 'Guard',
          event: (teamA: string) => ({ eventType: 'THREE_POINTER', actorName: 'Alpha P1', teamName: teamA, value: 3 }),
        },
      ];

      const createdTours: string[] = [];
      const createdMatches: string[] = [];
      try {
        const loginRes: any = await (
          await fetch(`${baseUrl}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: hostUser.email, password: 'Password@123' }),
          })
        ).json();
        const hostTok = loginRes.data?.token;
        if (!hostTok) throw new Error('Matrix host login failed');

        for (const sp of specs) {
          const cfgRes: any = await (await fetch(`${baseUrl}/tournament-os/config/${sp.sport}`)).json();
          if (!cfgRes.success || !cfgRes.data?.defaultStages?.ELIMINATOR?.unit || !Array.isArray(cfgRes.data?.mvpFormula)) {
            throw new Error(`Missing tournament sport config for ${sp.sport}: ${JSON.stringify(cfgRes)}`);
          }

          const crJson: any = await (
            await fetch(`${baseUrl}/tournaments/create`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
              body: JSON.stringify({
                title: `${sp.sport} Classic ${ts}`,
                sport: sp.sport,
                venue: `${sp.sport} Arena`,
                city: 'Chennai',
                startDate: '2026-12-27',
                endDate: '2026-12-28',
                registrationDeadline: '2026-12-26',
                entryFeeInr: 500,
                maxParticipants: 4,
                organizerName: hostUser.fullName,
                categories: ['Open'],
                description: `${sp.sport} full lifecycle QA verification`,
              }),
            })
          ).json();
          const tId = crJson.data?.id;
          if (!tId) throw new Error(`Create ${sp.sport} tournament failed: ${JSON.stringify(crJson)}`);
          createdTours.push(tId);

          for (const tName of [`${sp.sport} Alpha`, `${sp.sport} Beta`]) {
            await fetch(`${baseUrl}/tournament-os/${tId}/teams`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
              body: JSON.stringify({ nameEn: tName }),
            });
          }

          const genJson: any = await (
            await fetch(`${baseUrl}/tournament-os/${tId}/format/generate`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
              body: JSON.stringify({ formatType: 'KNOCKOUT', forceRegenerate: true }),
            })
          ).json();
          const fx = genJson.data?.fixtures?.[0];
          if (!fx) throw new Error(`Expected ${sp.sport} fixture`);

          const lnchJson: any = await (
            await fetch(`${baseUrl}/tournament-os/${tId}/fixtures/${fx.id}/launch-match`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
              body: JSON.stringify({ format: sp.format }),
            })
          ).json();
          const mId = lnchJson.data?.scoringMatch?.id;
          if (!mId) throw new Error(`Launch ${sp.sport} match failed`);
          createdMatches.push(mId);

          const mkSide = (pfx: string) =>
            Array.from({ length: sp.teamSize }, (_, idx) => ({
              playerName: `${pfx} P${idx + 1}`,
              role: sp.roleAt(idx),
              lineupStatus: 'STARTING',
              isCaptain: idx === 0,
              positionOrder: idx,
            }));

          const alphaFirst = fx.team1Name === `${sp.sport} Alpha`;
          const cfRes = await fetch(`${baseUrl}/matches/${mId}/lineup/confirm`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
            body: JSON.stringify({
              team1Lineup: mkSide(alphaFirst ? 'Alpha' : 'Beta'),
              team2Lineup: mkSide(alphaFirst ? 'Beta' : 'Alpha'),
            }),
          });
          if (!cfRes.ok) throw new Error(`${sp.sport} lineup confirm failed: ${await cfRes.text()}`);

          await fetch(`${baseUrl}/matches/${mId}/toss`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
            body: JSON.stringify({ tossWinner: fx.team1Name, tossDecision: sp.tossDecision }),
          });
          await fetch(`${baseUrl}/matches/${mId}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
            body: JSON.stringify({ status: 'LIVE' }),
          });

          const evPayload = sp.event(`${sp.sport} Alpha`);
          const evRes: any = await (
            await fetch(`${baseUrl}/matches/${mId}/events`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
              body: JSON.stringify({ ...evPayload, idempotencyKey: `p8-${sp.sport}-${ts}` }),
            })
          ).json();
          if (!evRes.success) throw new Error(`${sp.sport} event failed: ${JSON.stringify(evRes)}`);
          const lastEv = (evRes.data?.events || [])[0];
          if (!lastEv?.commentary || !lastEv?.commentaryTa) {
            throw new Error(`Missing EN/TA auto-commentary for ${sp.sport}: ${JSON.stringify(lastEv)}`);
          }

          const [stJson, mvpJson] = await Promise.all([
            fetch(`${baseUrl}/tournament-os/${tId}/stats`).then((r) => r.json()) as Promise<any>,
            fetch(`${baseUrl}/matches/${mId}/mvp`).then((r) => r.json()) as Promise<any>,
          ]);
          if (!(stJson.data?.leaders || []).length || !(mvpJson.data?.formula || []).length) {
            throw new Error(`Missing stats or formula MVP for ${sp.sport}`);
          }

          const cmpJson: any = await (
            await fetch(`${baseUrl}/tournament-os/${tId}/complete`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hostTok}` },
              body: JSON.stringify({
                championTeamName: `${sp.sport} Alpha`,
                runnerUpTeamName: `${sp.sport} Beta`,
              }),
            })
          ).json();
          if (cmpJson.data?.tournament?.status !== 'COMPLETED') {
            throw new Error(`${sp.sport} complete failed: ${JSON.stringify(cmpJson)}`);
          }
        }
      } finally {
        for (const mid of createdMatches) {
          await prisma.matchEvent.deleteMany({ where: { matchId: mid } }).catch(() => {});
          await prisma.matchLineupPlayer.deleteMany({ where: { matchId: mid } }).catch(() => {});
          await prisma.scoringMatch.delete({ where: { id: mid } }).catch(() => {});
        }
        for (const tid of createdTours) {
          await prisma.tournamentFixture.deleteMany({ where: { tournamentId: tid } }).catch(() => {});
          await prisma.tournamentTeam.deleteMany({ where: { tournamentId: tid } }).catch(() => {});
          await prisma.tournamentStanding.deleteMany({ where: { tournamentId: tid } }).catch(() => {});
          await prisma.playerTournamentStat.deleteMany({ where: { tournamentId: tid } }).catch(() => {});
          await prisma.tournament.delete({ where: { id: tid } }).catch(() => {});
        }
        await prisma.user.delete({ where: { id: hostUser.id } }).catch(() => {});
      }
      resetRateLimitStores();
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

