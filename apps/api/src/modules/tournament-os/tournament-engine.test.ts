import assert from 'assert';
import {
  TOURNAMENT_SPORTS,
  getTournamentSportConfig,
  computeMvpScore,
  draftTamilText,
  generateBilingualEventCommentary,
} from '@sports-ghuru/shared';
import {
  buildBracketPlan,
  buildFormatSummary,
  detectScheduleConflicts,
  parseNoticeClauses,
  sanitizeTournamentPublicPayload,
} from './tournament-engine.js';
import { extractSingleMatchStats } from './tournament-stats.js';

function runTournamentEngineUnitTests() {
  console.log('🏆 Running Tournament Engine & Per-Sport Config Unit Tests...');

  // 1. All 6 required sports have independent complete configurations
  assert.strictEqual(TOURNAMENT_SPORTS.length, 6, 'Expected 6 configured tournament sports');
  for (const sport of TOURNAMENT_SPORTS) {
    const cfg = getTournamentSportConfig(sport);
    assert.strictEqual(cfg.sport, sport);
    assert(cfg.defaultStages.ELIMINATOR, `${sport} missing ELIMINATOR stage config`);
    assert(cfg.defaultStages.FINAL, `${sport} missing FINAL stage config`);
    assert(cfg.baselineRules.length >= 8, `${sport} must have >= 8 baseline rules`);
    assert(cfg.statsDefinitions.length >= 8, `${sport} must have >= 8 stats definitions`);
    assert(cfg.mvpFormula.length >= 4, `${sport} must have >= 4 MVP formula rules`);
    assert(cfg.stageTieBreakers.length >= 1, `${sport} must have tie-breakers`);
    for (const rule of cfg.baselineRules) {
      assert(rule.textEn.length > 5 && rule.textTa.length > 5, `${sport} rule ${rule.key} needs EN + TA text`);
    }
  }
  console.log('  ✅ 1. All 6 sports verified (Cricket, Kabaddi, Football, Badminton, Volleyball, Basketball)');

  // 2. Sport-specific match units & stage defaults
  assert.strictEqual(getTournamentSportConfig('Cricket').defaultStages.ELIMINATOR.oversPerInnings, 6);
  assert.strictEqual(getTournamentSportConfig('Kabaddi').defaultStages.ELIMINATOR.minutesPerHalf, 15);
  assert.strictEqual(getTournamentSportConfig('Football').defaultStages.ELIMINATOR.minutesPerHalf, 20);
  assert.strictEqual(getTournamentSportConfig('Badminton').defaultStages.ELIMINATOR.pointsPerGame, 21);
  assert.strictEqual(getTournamentSportConfig('Volleyball').defaultStages.FINAL.setsCount, 5);
  assert.strictEqual(getTournamentSportConfig('Basketball').defaultStages.FINAL.minutesPerQuarter, 10);
  console.log('  ✅ 2. Per-sport stage defaults & match-length units verified');

  // 3. MVP formula transparency across sports
  const cricketMvp = computeMvpScore('Cricket', { runs: 42, fours: 4, sixes: 3, wickets: 2, catches: 1 });
  assert.strictEqual(cricketMvp.score, 42 + 4 + 6 + 40 + 8);
  assert(cricketMvp.breakdown.length === 5);

  const kabaddiMvp = computeMvpScore('Kabaddi', { raidPoints: 8, tacklePoints: 4, superRaids: 1 });
  assert.strictEqual(kabaddiMvp.score, 8 * 2 + 4 * 2.5 + 5);
  console.log('  ✅ 3. Per-sport MVP formula & transparent breakdown verified');

  // 4. Tamil transliteration / dictionary fallback + Format Summary EN/TA
  const taTitle = draftTamilText('Chennai Super Cricket Cup 2026');
  assert(taTitle.includes('சென்னை') && taTitle.includes('கிரிக்கெட்'), `Unexpected Tamil draft: ${taTitle}`);

  const summary = buildFormatSummary(
    {
      sport: 'Cricket',
      maxParticipants: 16,
      registrationMode: 'FIXED_TEAMS',
      committeeDirectEntryStage: 'SEMI_FINAL',
      reEntryEnabled: true,
      reEntryFeeInr: 750,
      reEntryCutoffStage: 'Quarter-finals',
    },
    [
      { stageKey: 'ELIMINATOR', name: 'Eliminators', matchLengthJson: JSON.stringify({ oversPerInnings: 6 }) },
      { stageKey: 'QUARTER_FINAL', name: 'Quarter-finals', matchLengthJson: JSON.stringify({ oversPerInnings: 8 }) },
      { stageKey: 'SEMI_FINAL', name: 'Semi-finals', matchLengthJson: JSON.stringify({ oversPerInnings: 8 }), committeeDirectEntry: true },
      { stageKey: 'FINAL', name: 'Final', matchLengthJson: JSON.stringify({ oversPerInnings: 10 }) },
    ]
  );
  assert(summary.summaryEn.includes('16 teams') && summary.summaryEn.includes('committee team enters here') && summary.summaryEn.includes('₹750'));
  assert(summary.summaryTa.includes('கமிட்டி அணி') && summary.summaryTa.includes('₹750'));
  console.log('  ✅ 4. EN + TA live format summary & transliteration verified');

  // 5. Public PII sanitization & unapproved notice filtering
  const rawPrivatePayload = {
    id: 't-1',
    title: 'Sample Cup',
    organiserPhone: '9840123456',
    paymentMethodNote: 'UPI: secret@okicici',
    draftJson: '{"secret":true}',
    showContactToRegistered: true,
    teams: [{ id: 'tm-1', nameEn: 'Royals', captainName: 'Arun', captainPhone: '9840998877' }],
    scorers: [{ id: 'sc-1', scorerName: 'Mani', invitedPhone: '9840776655' }],
    officials: [{ id: 'of-1', fullName: 'Suresh', contactPhone: '9840665544' }],
    rulesList: [
      { id: 'r-1', source: 'CHECKLIST', textEn: 'Report 30 mins early', isApproved: true },
      { id: 'r-2', source: 'NOTICE', textEn: 'Unreviewed OCR draft', isApproved: false },
    ],
  };

  const anon = sanitizeTournamentPublicPayload(rawPrivatePayload);
  assert.strictEqual(anon.organiserPhone, undefined, 'Anonymous public view must hide organiserPhone');
  assert.strictEqual(anon.paymentMethodNote, undefined, 'Public view must hide paymentMethodNote');
  assert.strictEqual(anon.draftJson, undefined, 'Public view must hide draftJson');
  assert.strictEqual(anon.teams[0].captainPhone, undefined, 'Public view must hide captainPhone');
  assert.strictEqual(anon.scorers[0].invitedPhone, undefined, 'Public view must hide invitedPhone');
  assert.strictEqual(anon.officials[0].contactPhone, undefined, 'Public view must hide official contactPhone');
  assert.strictEqual(anon.rulesList.length, 1, 'Public view must hide unapproved extracted notice drafts');

  const registeredViewer = sanitizeTournamentPublicPayload(rawPrivatePayload, { isRegisteredParticipant: true });
  assert.strictEqual(registeredViewer.organiserPhone, '9840123456', 'Registered team may view organiser phone when toggled on');
  assert.strictEqual(registeredViewer.teams[0].captainPhone, undefined, 'Even registered viewers must not see another team captain phone');

  const creator = sanitizeTournamentPublicPayload(rawPrivatePayload, { isCreatorOrAdmin: true });
  assert.strictEqual(creator.teams[0].captainPhone, '9840998877');
  assert.strictEqual(creator.rulesList.length, 2);
  console.log('  ✅ 5. Public PII redaction & notice-approval gate verified');

  // 6. Phase 3 Sample Scenario Bracket Math: 16 fixed teams + committee direct Semi-final
  const teams16 = Array.from({ length: 16 }, (_, i) => ({
    id: `t-${i + 1}`,
    name: `Village XI ${i + 1}`,
    seedNumber: i + 1,
    isCommitteeTeam: false,
  }));
  const sampleBracket = buildBracketPlan({
    formatType: 'KNOCKOUT',
    drawMode: 'SEEDED',
    participants: teams16,
    committeeDirectEntryStage: 'SEMI_FINAL',
    committeeTeamName: 'Organising Committee XI',
  });
  const round1CompletedByes = sampleBracket.fixtures.filter((f) => f.status === 'COMPLETED' && f.team2Name === 'BYE');
  const round1Scheduled = sampleBracket.fixtures.filter((f) => f.stageKey === 'ELIMINATOR' && f.status === 'SCHEDULED' && !f.roundName.includes('Pre-Quarter'));
  const qfMatches = sampleBracket.fixtures.filter((f) => f.stageKey === 'QUARTER_FINAL');
  const sfMatches = sampleBracket.fixtures.filter((f) => f.stageKey === 'SEMI_FINAL');
  const finalMatches = sampleBracket.fixtures.filter((f) => f.stageKey === 'FINAL');
  assert.strictEqual(qfMatches.length, 3, 'With committee direct semi-final, exactly 3 Quarter-finals must feed SF1 (2) and SF2 (1 + Committee)');
  assert.strictEqual(sfMatches.length, 2, 'Exactly 2 Semi-finals must exist');
  assert.strictEqual(sfMatches.filter((s) => s.isCommitteeSlot).length, 1, 'Committee team must occupy 1 Semi-final direct slot');
  assert.strictEqual(finalMatches.length, 1, 'Exactly 1 Final match must exist');
  assert.strictEqual(sampleBracket.meta.byesCount, 8, '16 feeders into 24-leaf tree must issue exactly 8 BYEs');
  assert.strictEqual(round1CompletedByes.length, 8, '8 BYE slots must auto-complete cleanly');
  assert(round1Scheduled.length === 4, '4 live Eliminators settle 16 -> 12 Pre-QF cleanly');
  console.log('  ✅ 6. Sample scenario bracket math (16 teams + Committee Direct SF + BYEs) verified');

  // 7. Arbitrary team counts & Group+Knockout + League across all other sports
  const grpPlan = buildBracketPlan({
    formatType: 'GROUP_PLUS_KNOCKOUT',
    drawMode: 'SEEDED',
    participants: Array.from({ length: 8 }, (_, i) => ({ id: `k-${i}`, name: `Kabaddi ${i + 1}`, seedNumber: i + 1 })),
    committeeDirectEntryStage: 'NONE',
    groupCount: 2,
    topAdvancePerGroup: 2,
  });
  assert.strictEqual(grpPlan.standingsGroups.length, 8);
  assert.strictEqual(grpPlan.fixtures.filter((f) => f.stageKey === 'SEMI_FINAL').length, 2);
  assert.strictEqual(grpPlan.fixtures.filter((f) => f.stageKey === 'FINAL').length, 1);

  const leaguePlan = buildBracketPlan({
    formatType: 'LEAGUE',
    drawMode: 'MANUAL',
    participants: Array.from({ length: 6 }, (_, i) => ({ id: `v-${i}`, name: `Volley ${i + 1}` })),
    committeeDirectEntryStage: 'NONE',
  });
  assert.strictEqual(leaguePlan.fixtures.length, 15, '6-team single round robin must produce 6*5/2 = 15 fixtures');
  console.log('  ✅ 7. League & Group+Knockout bracket builds verified across multi-sport counts');

  // 8. Schedule overlap conflict detection & Notice clause parser
  const conflicts = detectScheduleConflicts(
    [
      { id: 'f1', matchNumber: 1, roundName: 'Eliminator', team1Name: 'Royals', team2Name: 'Kings', scheduledDate: '2026-12-20', scheduledTime: '09:00', groundOrCourt: 'Ground A', status: 'SCHEDULED' },
      { id: 'f2', matchNumber: 2, roundName: 'Eliminator', team1Name: 'Titans', team2Name: 'Royals', scheduledDate: '2026-12-20', scheduledTime: '09:30', groundOrCourt: 'Ground A', status: 'SCHEDULED' },
    ],
    60
  );
  assert.strictEqual(conflicts.length, 2, 'Should flag both GROUND_OVERLAP and TEAM_OVERLAP');
  const clauses = parseNoticeClauses('1. Bring Aadhaar card.\n- Reporting 30 mins prior to toss.\n2. Leather ball prohibited.');
  assert.strictEqual(clauses.length, 3);
  console.log('  ✅ 8. Schedule conflict detector & Notice clause parser verified');

  // 9. Phase 5 Bilingual EN + Tamil commentary generator across all 6 sports
  const commentaryCases = [
    { sport: 'Cricket', eventType: 'SIX', value: 6, actorName: 'Surya', secondaryActorName: 'Bowler R', teamName: 'Marina XI' },
    { sport: 'Kabaddi', eventType: 'SUPER_RAID', value: 3, actorName: 'Pardeep', teamName: 'Madurai Bulls' },
    { sport: 'Football', eventType: 'GOAL', value: 1, actorName: 'Sunil', secondaryActorName: 'Brandon', teamName: 'Chennai FC' },
    { sport: 'Badminton', eventType: 'SMASH_WINNER', value: 1, actorName: 'Lakshya', teamName: 'SDAT' },
    { sport: 'Volleyball', eventType: 'SPIKE_POINT', value: 1, actorName: 'Jerome', teamName: 'Kovai Spikers' },
    { sport: 'Basketball', eventType: 'THREE_POINTER', value: 3, actorName: 'Vishesh', teamName: 'Chennai Hoopsters' },
  ];
  for (const c of commentaryCases) {
    const out = generateBilingualEventCommentary(c);
    assert(out.commentaryEn.length > 10 && out.commentaryTa.length > 10, `${c.sport} must generate rich EN + TA commentary`);
    assert.strictEqual(out.isHighlightWorthy, true, `${c.sport} ${c.eventType} must flag highlight worthy`);
  }
  console.log('  ✅ 9. Bilingual EN + Tamil/Tanglish commentary verified across all 6 sports');

  // 10. Phase 6 Event-derived Per-Match Stats Extractor across all 6 sports
  const cricketStats = extractSingleMatchStats(
    'Cricket',
    { id: 'c1', status: 'COMPLETED', team1Name: 'Royals', team2Name: 'Kings' },
    [
      { sequenceNo: 1, eventType: 'BALL', teamName: 'Royals', value: 6, payloadJson: JSON.stringify({ striker: 'Arun', bowler: 'Bala', runsOffBat: 6, isLegal: true }) },
      { sequenceNo: 2, eventType: 'BALL', teamName: 'Royals', value: 4, payloadJson: JSON.stringify({ striker: 'Arun', bowler: 'Bala', runsOffBat: 4, isLegal: true }) },
      { sequenceNo: 3, eventType: 'BALL', teamName: 'Royals', value: 0, payloadJson: JSON.stringify({ striker: 'Arun', bowler: 'Bala', runsOffBat: 0, isLegal: true, isWicket: true, wicketType: 'CAUGHT', dismissedBatter: 'Arun', catcher: 'Surya' }) },
    ],
    [{ playerName: 'Surya', teamName: 'Kings', role: 'Wicketkeeper', lineupStatus: 'STARTING' }]
  );
  const arunStat = cricketStats.find((s) => s.playerName === 'Arun')!;
  const balaStat = cricketStats.find((s) => s.playerName === 'Bala')!;
  const suryaStat = cricketStats.find((s) => s.playerName === 'Surya')!;
  assert.strictEqual(arunStat.metrics.runs, 10);
  assert.strictEqual(arunStat.metrics.sixes, 1);
  assert.strictEqual(arunStat.metrics.fours, 1);
  assert.strictEqual(balaStat.metrics.wickets, 1);
  assert.strictEqual(suryaStat.metrics.catches, 1);

  const kabStats = extractSingleMatchStats(
    'Kabaddi',
    { id: 'k1', status: 'LIVE', team1Name: 'Tigers', team2Name: 'Bulls' },
    [
      { sequenceNo: 1, eventType: 'SUPER_RAID', actorName: 'Mani', teamName: 'Tigers', value: 3, payloadJson: '{}' },
      { sequenceNo: 2, eventType: 'SUPER_TACKLE', actorName: 'Karthik', teamName: 'Bulls', value: 2, payloadJson: '{}' },
    ],
    []
  );
  assert.strictEqual(kabStats.find((s) => s.playerName === 'Mani')!.metrics.superRaids, 1);
  assert.strictEqual(kabStats.find((s) => s.playerName === 'Karthik')!.metrics.superTackles, 1);

  const fbStats = extractSingleMatchStats(
    'Football',
    { id: 'f1', status: 'COMPLETED', team1Name: 'City', team2Name: 'United', team1ScoreDisplay: '2', team2ScoreDisplay: '0' },
    [
      { sequenceNo: 1, eventType: 'GOAL', actorName: 'Vimal', secondaryActorName: 'Raja', teamName: 'City', value: 1, payloadJson: JSON.stringify({ minute: 12 }) },
    ],
    [{ playerName: 'GK Kumar', teamName: 'City', role: 'Goalkeeper', lineupStatus: 'STARTING' }]
  );
  assert.strictEqual(fbStats.find((s) => s.playerName === 'Vimal')!.metrics.goals, 1);
  assert.strictEqual(fbStats.find((s) => s.playerName === 'Raja')!.metrics.assists, 1);
  assert.strictEqual(fbStats.find((s) => s.playerName === 'GK Kumar')!.metrics.cleanSheets, 1);

  const bbStats = extractSingleMatchStats(
    'Basketball',
    { id: 'b1', status: 'LIVE', team1Name: 'Hoops', team2Name: 'Dunkers' },
    [
      { sequenceNo: 1, eventType: 'THREE_POINTER', actorName: 'Naveen', teamName: 'Hoops', value: 3, payloadJson: '{}' },
      { sequenceNo: 2, eventType: 'REBOUND', actorName: 'Naveen', teamName: 'Hoops', value: 0, payloadJson: '{}' },
    ],
    []
  );
  assert.strictEqual(bbStats.find((s) => s.playerName === 'Naveen')!.metrics.pts, 3);
  assert.strictEqual(bbStats.find((s) => s.playerName === 'Naveen')!.metrics.reb, 1);

  const vbStats = extractSingleMatchStats(
    'Volleyball',
    { id: 'v1', status: 'LIVE', team1Name: 'Spikers', team2Name: 'Blockers' },
    [{ sequenceNo: 1, eventType: 'SPIKE', actorName: 'Ashok', teamName: 'Spikers', value: 1, payloadJson: '{}' }],
    []
  );
  assert.strictEqual(vbStats.find((s) => s.playerName === 'Ashok')!.metrics.kills, 1);

  const badStats = extractSingleMatchStats(
    'Badminton',
    { id: 'bd1', status: 'COMPLETED', team1Name: 'P1', team2Name: 'P2', winnerName: 'P1' },
    [{ sequenceNo: 1, eventType: 'POINT', actorName: 'Sindhu', teamName: 'P1', value: 1, payloadJson: JSON.stringify({ shotType: 'SMASH' }) }],
    []
  );
  assert.strictEqual(badStats.find((s) => s.playerName === 'Sindhu')!.metrics.smashWinners, 1);
  assert.strictEqual(badStats.find((s) => s.playerName === 'Sindhu')!.metrics.wins, 1);
  console.log('  ✅ 10. Event-derived stats extraction verified across all 6 sports');

  // 11. Non-standard sports (e.g. Swimming, Athletics) must NEVER fall back to Cricket stats/rules
  const swimCfg = getTournamentSportConfig('Swimming');
  assert.strictEqual(swimCfg.sport, 'Swimming');
  assert(!swimCfg.statsDefinitions.some((m) => m.key === 'runs' || m.label.toLowerCase().includes('orange cap')));
  assert(swimCfg.baselineRules.some((r) => r.textEn.toLowerCase().includes('swimming')));
  console.log('  ✅ 11. Swimming & other non-Cricket sport isolation verified\n');
}

runTournamentEngineUnitTests();
