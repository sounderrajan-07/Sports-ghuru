import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function restoreDatabase() {
  const backupPath = process.argv[2]
    ? path.resolve(process.argv[2])
    : path.resolve(process.cwd(), 'backups', 'latest-backup.json');

  if (!fs.existsSync(backupPath)) {
    throw new Error(`Backup file not found: ${backupPath}`);
  }

  console.log(`🔄 Restoring complete backup from: ${backupPath}`);
  const raw = fs.readFileSync(backupPath, 'utf-8');
  const { tables } = JSON.parse(raw);

  // Clean existing records in reverse dependency order
  await prisma.matchEvent.deleteMany();
  await prisma.scoringMatch.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.athleteClaimOrReport.deleteMany();
  await prisma.athleteGoal.deleteMany();
  await prisma.athleteMedia.deleteMany();
  await prisma.athleteAchievement.deleteMany();
  await prisma.athleteCareerEntry.deleteMany();
  await prisma.athleteSportProfile.deleteMany();
  await prisma.athleteProfile.deleteMany();
  await prisma.sportsEvent.deleteMany();
  await prisma.liveMatch.deleteMany();
  await prisma.newsArticle.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.tournamentRegistration.deleteMany();
  await prisma.tournament.deleteMany();
  await prisma.camp.deleteMany();
  await prisma.sportsFacility.deleteMany();
  await prisma.coachProfile.deleteMany();
  await prisma.paymentTransaction.deleteMany();
  await prisma.academySubscription.deleteMany();
  await prisma.subscriptionPlan.deleteMany();
  await prisma.trialAudit.deleteMany();
  await prisma.trialRequest.deleteMany();
  await prisma.academyCoach.deleteMany();
  await prisma.academyLocation.deleteMany();
  await prisma.academy.deleteMany();
  await prisma.user.deleteMany();

  // Insert in foreign-key dependency order
  const insertOrder: Array<[string, (data: any[]) => Promise<any>]> = [
    ['user', (d) => prisma.user.createMany({ data: d })],
    ['academy', (d) => prisma.academy.createMany({ data: d })],
    ['academyLocation', (d) => prisma.academyLocation.createMany({ data: d })],
    ['academyCoach', (d) => prisma.academyCoach.createMany({ data: d })],
    ['trialRequest', (d) => prisma.trialRequest.createMany({ data: d })],
    ['trialAudit', (d) => prisma.trialAudit.createMany({ data: d })],
    ['subscriptionPlan', (d) => prisma.subscriptionPlan.createMany({ data: d })],
    ['academySubscription', (d) => prisma.academySubscription.createMany({ data: d })],
    ['paymentTransaction', (d) => prisma.paymentTransaction.createMany({ data: d })],
    ['coachProfile', (d) => prisma.coachProfile.createMany({ data: d })],
    ['sportsFacility', (d) => prisma.sportsFacility.createMany({ data: d })],
    ['camp', (d) => prisma.camp.createMany({ data: d })],
    ['tournament', (d) => prisma.tournament.createMany({ data: d })],
    ['tournamentRegistration', (d) => prisma.tournamentRegistration.createMany({ data: d })],
    ['auditLog', (d) => prisma.auditLog.createMany({ data: d })],
    ['newsArticle', (d) => prisma.newsArticle.createMany({ data: d })],
    ['liveMatch', (d) => prisma.liveMatch.createMany({ data: d })],
    ['sportsEvent', (d) => prisma.sportsEvent.createMany({ data: d })],
    ['athleteProfile', (d) => prisma.athleteProfile.createMany({ data: d })],
    ['athleteSportProfile', (d) => prisma.athleteSportProfile.createMany({ data: d })],
    ['athleteCareerEntry', (d) => prisma.athleteCareerEntry.createMany({ data: d })],
    ['athleteAchievement', (d) => prisma.athleteAchievement.createMany({ data: d })],
    ['athleteMedia', (d) => prisma.athleteMedia.createMany({ data: d })],
    ['athleteGoal', (d) => prisma.athleteGoal.createMany({ data: d })],
    ['athleteClaimOrReport', (d) => prisma.athleteClaimOrReport.createMany({ data: d })],
    ['team', (d) => prisma.team.createMany({ data: d })],
    ['teamMember', (d) => prisma.teamMember.createMany({ data: d })],
    ['scoringMatch', (d) => prisma.scoringMatch.createMany({ data: d })],
    ['matchEvent', (d) => prisma.matchEvent.createMany({ data: d })],
  ];

  let totalRestored = 0;
  for (const [name, inserter] of insertOrder) {
    const rows = tables[name] || [];
    if (rows.length > 0) {
      await inserter(rows);
      totalRestored += rows.length;
    }
    console.log(`   ✓ Restored ${name}: ${rows.length} rows`);
  }

  console.log(`\n✅ Database restore completed (${totalRestored} total rows)!`);
}

restoreDatabase()
  .catch((err) => {
    console.error('❌ Restore failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
