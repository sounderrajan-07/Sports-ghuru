import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function backupDatabase() {
  console.log('📦 Starting complete database backup...');

  const data = {
    exportedAt: new Date().toISOString(),
    tables: {
      user: await prisma.user.findMany(),
      academy: await prisma.academy.findMany(),
      academyLocation: await prisma.academyLocation.findMany(),
      academyCoach: await prisma.academyCoach.findMany(),
      trialRequest: await prisma.trialRequest.findMany(),
      trialAudit: await prisma.trialAudit.findMany(),
      subscriptionPlan: await prisma.subscriptionPlan.findMany(),
      academySubscription: await prisma.academySubscription.findMany(),
      paymentTransaction: await prisma.paymentTransaction.findMany(),
      coachProfile: await prisma.coachProfile.findMany(),
      sportsFacility: await prisma.sportsFacility.findMany(),
      camp: await prisma.camp.findMany(),
      tournament: await prisma.tournament.findMany(),
      tournamentRegistration: await prisma.tournamentRegistration.findMany(),
      auditLog: await prisma.auditLog.findMany(),
      newsArticle: await prisma.newsArticle.findMany(),
      liveMatch: await prisma.liveMatch.findMany(),
      sportsEvent: await prisma.sportsEvent.findMany(),
      athleteProfile: await prisma.athleteProfile.findMany(),
      athleteSportProfile: await prisma.athleteSportProfile.findMany(),
      athleteCareerEntry: await prisma.athleteCareerEntry.findMany(),
      athleteAchievement: await prisma.athleteAchievement.findMany(),
      athleteMedia: await prisma.athleteMedia.findMany(),
      athleteGoal: await prisma.athleteGoal.findMany(),
      athleteClaimOrReport: await prisma.athleteClaimOrReport.findMany(),
      team: await prisma.team.findMany(),
      teamMember: await prisma.teamMember.findMany(),
      scoringMatch: await prisma.scoringMatch.findMany(),
      matchEvent: await prisma.matchEvent.findMany(),
    },
  };

  const backupsDir = path.resolve(process.cwd(), 'backups');
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const datedFile = path.join(backupsDir, `backup-${stamp}.json`);
  const latestFile = path.join(backupsDir, 'latest-backup.json');

  const json = JSON.stringify(data, null, 2);
  fs.writeFileSync(datedFile, json, 'utf-8');
  fs.writeFileSync(latestFile, json, 'utf-8');

  let totalRows = 0;
  console.log('\n📊 Backup Table Summary:');
  for (const [table, rows] of Object.entries(data.tables)) {
    totalRows += rows.length;
    console.log(`   - ${table}: ${rows.length} rows`);
  }

  console.log(`\n✅ Complete backup saved (${totalRows} total rows across ${Object.keys(data.tables).length} tables):`);
  console.log(`   ${datedFile}`);
  console.log(`   ${latestFile}`);
}

backupDatabase()
  .catch((err) => {
    console.error('❌ Backup failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
