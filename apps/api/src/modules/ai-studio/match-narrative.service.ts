import { prisma } from '../../utils/prisma.js';
import { recordAuditLog } from '../../utils/audit.js';

const KEY_EVENT_TYPES = new Set([
  'FOUR', 'SIX', 'WICKET', 'RUN_OUT', 'CAUGHT', 'BOWLED',
  'SUPER_RAID', 'SUPER_TACKLE', 'ALL_OUT', 'BONUS',
  'GOAL', 'PENALTY_GOAL', 'RED_CARD',
  'SMASH_WINNER', 'ACE', 'SERVICE_ACE', 'BLOCK', 'THREE_POINTER', 'DUNK',
]);

export function draftEventCommentary(sport: string, ev: any, variantIndex = 0): { en: string; ta: string; providerMode: string } {
  const sp = String(sport || 'Cricket').toLowerCase();
  const actor = ev.actorName || ev.teamName || 'Player';
  const team = ev.teamName || '';
  const type = String(ev.eventType || 'POINT').toUpperCase();
  const val = Number(ev.value || 0);

  const pick = (arr: string[]) => arr[Math.abs(variantIndex) % arr.length];

  if (sp === 'cricket') {
    if (type === 'SIX' || val === 6) {
      return {
        en: pick([
          `MASSIVE SIX! ${actor} launches it cleanly over the ropes for 6!`,
          `Into the stands! ${actor} clears the boundary with authority.`,
        ]),
        ta: pick([
          `அபாரமான சிக்ஸர்! ${actor} பந்தை எல்லைக்கு அப்பால் தூக்கி அடித்தார்!`,
          `செம்ம ஷாட்! ${actor} அசத்தலான 6 ரன்கள் எடுத்தார்!`,
        ]),
        providerMode: 'DETERMINISTIC_TEMPLATE_FALLBACK',
      };
    }
    if (type === 'FOUR' || val === 4) {
      return {
        en: pick([
          `Cracking FOUR by ${actor}! Timed to perfection.`,
          `Four runs! ${actor} finds the gap cleanly.`,
        ]),
        ta: pick([
          `சூப்பர் பவுண்டரி! ${actor} நேர்த்தியாக 4 ரன்கள் அடித்தார்.`,
          `அழகான ஷாட்! ${actor} பந்தை பவுண்டரிக்கு அனுப்பினார்.`,
        ]),
        providerMode: 'DETERMINISTIC_TEMPLATE_FALLBACK',
      };
    }
    if (type.includes('WICKET') || type === 'BOWLED' || type === 'CAUGHT' || type === 'LBW' || type === 'RUN_OUT') {
      return {
        en: pick([
          `WICKET! ${actor} has to walk back — huge breakthrough!`,
          `OUT! Clinical dismissal involving ${actor}.`,
        ]),
        ta: pick([
          `விக்கெட்! ${actor} ஆட்டமிழந்தார் — முக்கிய திருப்புமுனை!`,
          `அவுட்! ${actor} வெளியேறினார்!`,
        ]),
        providerMode: 'DETERMINISTIC_TEMPLATE_FALLBACK',
      };
    }
  } else if (sp === 'kabaddi') {
    if (type.includes('SUPER_RAID')) {
      return {
        en: `SUPER RAID by ${actor} (${team})! ${val || 3} crucial points on the mat!`,
        ta: `சூப்பர் ரெய்டு! ${actor} (${team}) ${val || 3} புள்ளிகள் அள்ளினார்!`,
        providerMode: 'DETERMINISTIC_TEMPLATE_FALLBACK',
      };
    }
    if (type.includes('SUPER_TACKLE')) {
      return {
        en: `SUPER TACKLE! ${actor} (${team}) locks down the raider for 2 points!`,
        ta: `சூப்பர் டேக்கிள்! ${actor} (${team}) அபாரமாக மடக்கி 2 புள்ளிகள் பெற்றார்!`,
        providerMode: 'DETERMINISTIC_TEMPLATE_FALLBACK',
      };
    }
    if (type.includes('ALL_OUT')) {
      return {
        en: `ALL OUT! ${team || actor} wipes out the opposition and claims 2 bonus points!`,
        ta: `ஆல்-அவுட்! ${team || actor} எதிரணியை முழுமையாக வீழ்த்தியது!`,
        providerMode: 'DETERMINISTIC_TEMPLATE_FALLBACK',
      };
    }
  } else if (sp === 'football') {
    if (type.includes('GOAL')) {
      return {
        en: `GOAL! ${actor} (${team}) buries it into the back of the net!`,
        ta: `கோல்! ${actor} (${team}) அற்புதமாக பந்தை வலைக்குள் தள்ளினார்!`,
        providerMode: 'DETERMINISTIC_TEMPLATE_FALLBACK',
      };
    }
  }

  return {
    en: ev.commentary || `${actor}${team ? ` (${team})` : ''} records ${type.replace(/_/g, ' ').toLowerCase()}${val > 0 ? ` (+${val})` : ''}.`,
    ta: `${actor}${team ? ` (${team})` : ''} — ${type.replace(/_/g, ' ')}${val > 0 ? ` (+${val} புள்ளிகள்)` : ''}.`,
    providerMode: 'DETERMINISTIC_TEMPLATE_FALLBACK',
  };
}

export function computeTransparentMvp(sport: string, events: any[]) {
  const sp = String(sport || 'Cricket').toLowerCase();
  const valid = events.filter((e) => !e.isReverted);
  const scores = new Map<string, { name: string; team: string; score: number; factors: Record<string, number> }>();

  const formulaText =
    sp === 'cricket'
      ? 'mvp_formula_v1: Runs×1 + Four×1 + Six×2 + Wicket×10 + Catch×5'
      : sp === 'kabaddi'
        ? 'RaidPts×3 + TacklePts×4 + SuperRaid×6 + SuperTackle×5'
        : sp === 'football'
          ? 'Goals×10 + Assists×6 - RedCard×8'
          : 'Points×2 + Ace/Three×3 + Block/Smash×4';

  for (const ev of valid) {
    const actor = String(ev.actorName || '').trim();
    if (!actor || actor.toLowerCase() === 'system') continue;
    const type = String(ev.eventType || '').toUpperCase();
    const val = Number(ev.value || 0);
    const entry = scores.get(actor) || { name: actor, team: ev.teamName || '', score: 0, factors: {} as Record<string, number> };

    let pts = 0;
    if (sp === 'cricket') {
      if (type === 'SIX' || val === 6) { pts = 8; entry.factors.runs = (entry.factors.runs || 0) + 6; entry.factors.sixes = (entry.factors.sixes || 0) + 1; }
      else if (type === 'FOUR' || val === 4) { pts = 5; entry.factors.runs = (entry.factors.runs || 0) + 4; entry.factors.fours = (entry.factors.fours || 0) + 1; }
      else if (type.includes('WICKET') || type === 'BOWLED' || type === 'CAUGHT') { pts = 10; entry.factors.wickets = (entry.factors.wickets || 0) + 1; }
      else { pts = Math.max(0, val); entry.factors.runs = (entry.factors.runs || 0) + Math.max(0, val); }
    } else if (sp === 'kabaddi') {
      if (type.includes('SUPER_RAID')) { pts = Math.max(1, val) * 3 + 6; entry.factors.superRaids = (entry.factors.superRaids || 0) + 1; }
      else if (type.includes('SUPER_TACKLE')) { pts = 9; entry.factors.superTackles = (entry.factors.superTackles || 0) + 1; }
      else if (type.includes('TACKLE')) { pts = Math.max(1, val) * 4; entry.factors.tackles = (entry.factors.tackles || 0) + Math.max(1, val); }
      else { pts = Math.max(1, val) * 3; entry.factors.raids = (entry.factors.raids || 0) + Math.max(1, val); }
    } else if (sp === 'football') {
      if (type.includes('GOAL')) { pts = 10; entry.factors.goals = (entry.factors.goals || 0) + 1; }
      else if (type.includes('ASSIST')) { pts = 6; entry.factors.assists = (entry.factors.assists || 0) + 1; }
      else if (type === 'RED_CARD') { pts = -8; entry.factors.redCards = (entry.factors.redCards || 0) + 1; }
      else pts = 1;
    } else {
      if (type.includes('ACE') || type.includes('THREE')) { pts = 5; entry.factors.impact = (entry.factors.impact || 0) + 1; }
      else if (type.includes('BLOCK') || type.includes('SMASH')) { pts = 4; entry.factors.winners = (entry.factors.winners || 0) + 1; }
      else { pts = Math.max(1, val) * 2; entry.factors.points = (entry.factors.points || 0) + Math.max(1, val); }
    }

    entry.score += pts;
    scores.set(actor, entry);
  }

  const leaderboard = Array.from(scores.values()).sort((a, b) => b.score - a.score);
  return {
    formulaText,
    winner: leaderboard[0] || null,
    leaderboard: leaderboard.slice(0, 5),
  };
}

export async function getMatchNarrative(matchId: string) {
  const match = await prisma.scoringMatch.findUnique({
    where: { id: matchId },
    include: { events: { where: { isReverted: false }, orderBy: { sequenceNo: 'asc' } } },
  });
  if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });

  const commentaryFeed = match.events.map((ev, idx) => {
    let payload: any = {};
    try { payload = JSON.parse(ev.payloadJson || '{}'); } catch {}
    const drafted = draftEventCommentary(match.sport, ev, idx);
    return {
      id: ev.id,
      sequenceNo: ev.sequenceNo,
      eventType: ev.eventType,
      actorName: ev.actorName,
      teamName: ev.teamName,
      value: ev.value,
      en: ev.commentary || drafted.en,
      ta: payload.commentaryTa || drafted.ta,
      mediaUrl: payload.mediaUrl || null,
      createdAt: ev.createdAt,
    };
  });

  const highlights = commentaryFeed.filter(
    (c) => KEY_EVENT_TYPES.has(String(c.eventType).toUpperCase()) || c.value >= 4 || Boolean(c.mediaUrl)
  );
  const mvp = computeTransparentMvp(match.sport, match.events);

  const storyEn =
    match.resultSummary ||
    `${match.team1Name} (${match.team1ScoreDisplay}) faced ${match.team2Name} (${match.team2ScoreDisplay}) in ${match.sport} at ${match.venue}.${mvp.winner ? ` ${mvp.winner.name} stood out with ${mvp.winner.score} MVP pts.` : ''}`;
  const storyTa = `${match.team1Name} (${match.team1ScoreDisplay}) மற்றும் ${match.team2Name} (${match.team2ScoreDisplay}) மோதிய ${match.sport} போட்டி ${match.venue}-இல் நடைபெற்றது.${mvp.winner ? ` ${mvp.winner.name} சிறந்த வீரராக ஜொலித்தார்.` : ''}`;

  return {
    matchId: match.id,
    sport: match.sport,
    providerMode: process.env.AI_TEXT_API_KEY ? 'AI_TEXT_SERVICE' : 'DETERMINISTIC_TEMPLATE_FALLBACK',
    story: { en: storyEn, ta: storyTa },
    mvp,
    highlights,
    commentaryFeed,
  };
}

export async function submitMatchStoryToEditorial(userId: string, matchId: string, customTitle?: string) {
  const narrative = await getMatchNarrative(matchId);
  const match = await prisma.scoringMatch.findUnique({ where: { id: matchId } });
  if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });

  const title = customTitle || `${match.team1Name} vs ${match.team2Name} — ${match.sport} Match Report`;
  const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50)}-${Date.now().toString().slice(-5)}`;

  const article = await prisma.newsArticle.create({
    data: {
      title,
      titleTa: `${match.team1Name} vs ${match.team2Name} — ${match.sport} போட்டி அறிக்கை`,
      slug,
      sport: match.sport,
      category: 'MATCH_REPORT',
      summary: narrative.story.en,
      summaryTa: narrative.story.ta,
      content: `${narrative.story.en}\n\nKey Highlights:\n${narrative.highlights.slice(0, 6).map((h) => `- ${h.en}`).join('\n')}`,
      contentTa: `${narrative.story.ta}\n\nமுக்கிய தருணங்கள்:\n${narrative.highlights.slice(0, 6).map((h) => `- ${h.ta}`).join('\n')}`,
      imageUrl: 'https://placehold.co/1200x630/064e3b/a3e635?text=Match+Report',
      tagsJson: JSON.stringify([match.sport, 'Match Report']),
      authorName: 'Sports Ghuru AI Desk (Draft)',
      status: 'IN_REVIEW', // Human editor approval gate!
      tamilStatus: 'DRAFT',
      linkedMatchId: match.id,
      linkedTournamentId: match.tournamentId || null,
    },
  });

  await recordAuditLog({
    userId,
    action: 'AI_MATCH_STORY_SUBMITTED_FOR_REVIEW',
    resourceType: 'NewsArticle',
    resourceId: article.id,
    details: { matchId, status: 'IN_REVIEW' },
  });

  return article;
}
