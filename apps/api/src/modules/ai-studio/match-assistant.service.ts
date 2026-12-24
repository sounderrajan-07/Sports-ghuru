import { prisma } from '../../utils/prisma.js';
import { AiLanguage, runAiTask } from './ai-gateway.service.js';
import { draftEventCommentary } from './match-narrative.service.js';

interface RuleGuidance {
  title: { en: string; ta: string; tanglish: string };
  explanation: { en: string; ta: string; tanglish: string };
  nextSteps: { en: string[]; ta: string[]; tanglish: string[] };
}

const RULE_GUIDANCE: Record<string, RuleGuidance> = {
  NO_VACANT_CREASE: {
    title: {
      en: 'Both creases are already occupied',
      ta: 'இரண்டு கிரீஸ்களிலும் பேட்டர்கள் உள்ளனர்',
      tanglish: 'Rendu crease-um already full-aa irukku',
    },
    explanation: {
      en: 'A new batter can only enter after a wicket or retired-hurt/out creates an empty crease. The rule engine blocked this change to protect batting integrity.',
      ta: 'விக்கெட் அல்லது Retired Hurt/Out நிகழ்ந்த பின்னரே புதிய பேட்டரை களமிறக்க முடியும். விதி அமைப்பு இதைத் தடுத்துள்ளது.',
      tanglish: 'Wicket alladhu Retired Hurt/Out aagi oru crease kaali aana piragu dhaan pudhu batter vara mudiyum. Rule engine idhai block panniduchu.',
    },
    nextSteps: {
      en: ['Record the Wicket or Retired Hurt/Out event first.', 'Then choose an eligible incoming batter from the batting XI.', 'If a previous event was entered by mistake, use Undo first.'],
      ta: ['முதலில் Wicket அல்லது Retired Hurt/Out பதிவை செய்யவும்.', 'பின்னர் தகுதியுள்ள புதிய பேட்டரை தேர்வு செய்யவும்.', 'தவறாகப் பதிவிட்டால் Undo பயன்படுத்தவும்.'],
      tanglish: ['First Wicket illa Retired Hurt/Out event podunga.', 'Adhukku apparam eligible incoming batter select pannunga.', 'Thappaa entry pannirundhaa Undo button use pannunga.'],
    },
  },
  INVALID_INCOMING_BATTER: {
    title: {
      en: 'Incoming batter change blocked',
      ta: 'புதிய பேட்டர் மாற்றம் தடுக்கப்பட்டது',
      tanglish: 'New batter change block aagiduchu',
    },
    explanation: {
      en: 'The selected player cannot enter as incoming batter right now (already batting, dismissed, retired out, or not in the playing XI).',
      ta: 'தேர்வு செய்த வீரர் இப்போது பேட்டிங் செய்ய முடியாது (ஏற்கனவே அவுட், கிரீஸில் இருப்பவர் அல்லது Playing XI-ல் இல்லாதவர்).',
      tanglish: 'Select panna player ippo batting panna mudiyadhu (already out, crease-la irukkaar, illa Playing XI-la illa).',
    },
    nextSteps: {
      en: ['Confirm a valid wicket/retirement event is already recorded.', 'Pick a player from the eligible batting XI who has not batted or is marked Retired Hurt.', 'Check team lineup eligibility if the player is missing.'],
      ta: ['சரியான விக்கெட்/ஓய்வு நிகழ்வு பதிவானதை உறுதி செய்யவும்.', 'இன்னும் பேட்டிங் செய்யாத Playing XI வீரரை தேர்வு செய்யவும்.', 'வீரர் பட்டியலில் இல்லையெனில் Lineup-ஐ சரிபார்க்கவும்.'],
      tanglish: ['Valid wicket/retirement record aagiduchaa nu check pannunga.', 'Yet-to-bat Playing XI player-ai choose pannunga.', 'Player list-la illana Lineup eligibility check pannunga.'],
    },
  },
  DISMISSED_BATTER_RETURN: {
    title: {
      en: 'Dismissed batter cannot return',
      ta: 'ஆட்டமிழந்த பேட்டர் மீண்டும் வர முடியாது',
      tanglish: 'Out aana batter thirumba vara mudiyadhu',
    },
    explanation: {
      en: 'In Cricket, once a batter is dismissed in an innings they cannot bat again in the same innings.',
      ta: 'கிரிக்கெட்டில் ஒரு இன்னிங்ஸில் ஆட்டமிழந்த பேட்டர் அதே இன்னிங்ஸில் மீண்டும் பேட்டிங் செய்ய முடியாது.',
      tanglish: 'Cricket-la oru innings-la out aana batter adhe innings-la thirumba bat panna mudiyadhu.',
    },
    nextSteps: {
      en: ['Select an undefeated/yet-to-bat player from the Playing XI.', 'If the dismissal was recorded in error, use Undo/Correct Event with a reason.'],
      ta: ['ஆட்டமிழக்காத Playing XI வீரரை தேர்வு செய்யவும்.', 'தவறாக அவுட் கொடுத்திருந்தால் காரணத்துடன் Undo/Correct Event செய்யவும்.'],
      tanglish: ['Not-out / yet-to-bat Playing XI player select pannunga.', 'Thappaa out pottirundhaa reason kuduthu Undo/Correct Event pannunga.'],
    },
  },
  RETIRED_OUT_RETURN: {
    title: {
      en: 'Retired Out batter cannot return',
      ta: 'Retired Out வீரர் மீண்டும் வர முடியாது',
      tanglish: 'Retired Out batter thirumba vara mudiyadhu',
    },
    explanation: {
      en: 'Unlike Retired Hurt, a Retired Out batter is treated as dismissed and cannot resume the innings without opposition consent.',
      ta: 'Retired Hurt போல அல்லாமல், Retired Out என்பது ஆட்டமிழப்பாகக் கருதப்படும்.',
      tanglish: 'Retired Hurt madhiri illama, Retired Out-na out madhiri dhaan; thirumba bat panna mudiyadhu.',
    },
    nextSteps: {
      en: ['Choose an eligible batter who has not been dismissed.', 'If the player actually left due to injury, use Correct Event to mark Retired Hurt.'],
      ta: ['தகுதியுள்ள மற்றொரு பேட்டரை தேர்வு செய்யவும்.', 'காயத்தால் வெளியேறியிருந்தால் Correct Event மூலம் Retired Hurt என மாற்றவும்.'],
      tanglish: ['Eligible vere batter select pannunga.', 'Injury-naala veliya ponaar-na Correct Event use panni Retired Hurt nu maathunga.'],
    },
  },
  WICKETKEEPER_BOWL_RESTRICTED: {
    title: {
      en: 'Designated wicketkeeper cannot bowl',
      ta: 'விக்கெட் கீப்பர் பந்து வீச முடியாது',
      tanglish: 'Designated wicketkeeper bowl panna mudiyadhu',
    },
    explanation: {
      en: 'The player marked as Wicketkeeper in the confirmed lineup cannot be assigned to bowl unless the keeper role is changed.',
      ta: 'Lineup-ல் விக்கெட் கீப்பராக குறிக்கப்பட்டவர் பந்து வீச அனுமதி இல்லை.',
      tanglish: 'Confirmed lineup-la wicketkeeper-aa mark panna player bowl panna mudiyadhu.',
    },
    nextSteps: {
      en: ['Select another eligible bowler from the bowling XI.', 'To let this player bowl, update the designated wicketkeeper in Lineup first.'],
      ta: ['பந்துவீச்சு XI-ல் இருந்து வேறொரு தகுதியுள்ள பந்துவீச்சாளரை தேர்வு செய்யவும்.', 'இவர் வீச வேண்டுமெனில் Lineup-ல் கீப்பர் பொறுப்பை மாற்றவும்.'],
      tanglish: ['Bowling XI-la irundhu vere bowler select pannunga.', 'Ivar bowl panna vendum-na first Lineup-la wicketkeeper role maathunga.'],
    },
  },
  TOSS_REQUIRED: {
    title: {
      en: 'Record toss before scoring',
      ta: 'ஸ்கோர் செய்வதற்கு முன் டாஸ் பதிவு செய்யவும்',
      tanglish: 'Scoring start panradhukku munnadi toss podunga',
    },
    explanation: {
      en: 'Cricket requires the toss winner and bat/bowl decision before the first ball is bowled.',
      ta: 'முதல் பந்து வீசுவதற்கு முன் டாஸ் முடிவு அவசியம்.',
      tanglish: 'First ball poduradhukku munnadi toss winner & decision venum.',
    },
    nextSteps: {
      en: ['Open the Toss panel and record the winner and decision (Bat/Bowl).', 'Confirm opening batters and bowler, then start scoring.'],
      ta: ['Toss பேனலை திறந்து வெற்றியாளர் மற்றும் முடிவைப் பதிவு செய்யவும்.', 'தொடக்க பேட்டர்கள் மற்றும் பந்துவீச்சாளரை உறுதி செய்யவும்.'],
      tanglish: ['Toss panel open panni winner & Bat/Bowl decision podunga.', 'Openers & bowler confirm pannittu start pannunga.'],
    },
  },
  SUB_LIMIT_REACHED: {
    title: {
      en: 'Substitution limit reached',
      ta: 'மாற்றீட்டு வீரர் (Sub) வரம்பு முடிந்தது',
      tanglish: 'Substitution limit mudinjiduchu',
    },
    explanation: {
      en: 'This team has already used the maximum substitutions allowed by the match rules.',
      ta: 'போட்டி விதிகளின்படி அனுமதிக்கப்பட்ட அதிகபட்ச மாற்றீடுகள் பயன்படுத்தப்பட்டு விட்டன.',
      tanglish: 'Match rules padi allowed max substitutions already use pannitaanga.',
    },
    nextSteps: {
      en: ['Review the substitution log if an entry was mistaken.', 'Use Undo/Correct Event if the wrong player was swapped.'],
      ta: ['தவறாகப் பதிவிட்டால் மாற்றீட்டுப் பட்டியலைச் சரிபார்க்கவும்.', 'Undo/Correct Event மூலம் திருத்தவும்.'],
      tanglish: ['Sub log-ai check pannunga.', 'Thappana sub pottirundhaa Undo/Correct Event pannunga.'],
    },
  },
  PLAYER_SENT_OFF: {
    title: {
      en: 'Player has been sent off',
      ta: 'வீரர் வெளியேற்றப்பட்டுள்ளார் (Red Card)',
      tanglish: 'Player Red Card vaangi veliya poyittaar',
    },
    explanation: {
      en: 'A player who received a Red Card (or second yellow) cannot participate in further events or be substituted back in.',
      ta: 'ரெட் கார்டு பெற்ற வீரர் தொடர்ந்து விளையாடவோ மாற்றீடாகவோ வர முடியாது.',
      tanglish: 'Red card vaangina player play panna illa thirumba ulla vara mudiyadhu.',
    },
    nextSteps: {
      en: ['Select an active player currently on the pitch.', 'If the card was issued to the wrong player, use Correct Event with a reason.'],
      ta: ['மைதானத்தில் உள்ள செயலில் உள்ள வீரரைத் தேர்வு செய்யவும்.', 'தவறாக கார்டு வழங்கியிருந்தால் காரணத்துடன் திருத்தவும்.'],
      tanglish: ['Pitch-la active-aa irukkura vere player select pannunga.', 'Wrong player-ku card kuduthirundhaa Correct Event pannunga.'],
    },
  },
  PLAYER_FOULED_OUT: {
    title: {
      en: 'Player fouled out',
      ta: 'வீரர் Foul Out ஆகிவிட்டார்',
      tanglish: 'Player foul out aagittaar',
    },
    explanation: {
      en: 'This Basketball player reached the personal foul limit and is disqualified for the remainder of the game.',
      ta: 'இந்த கூடைப்பந்து வீரர் அதிகபட்ச ஃபவுல் வரம்பை அடைந்துவிட்டார்.',
      tanglish: 'Indha basketball player personal foul limit reach pannittaar — disqualifed.',
    },
    nextSteps: {
      en: ['Substitute in an eligible bench player.', 'Verify foul count in the box score if a foul was misattributed.'],
      ta: ['தகுதியுள்ள Bench வீரரை உள்ளே அனுப்பவும்.', 'ஃபவுல் தவறாகப் பதிவானால் சரிபார்க்கவும்.'],
      tanglish: ['Bench-la irundhu eligible player-ai substitute pannunga.', 'Foul count thappaa irundhaa check pannunga.'],
    },
  },
  LIBERO_FRONT_ROW_ILLEGAL: {
    title: {
      en: 'Libero cannot play in the front row',
      ta: 'லிபரோ முன் வரிசையில் விளையாட முடியாது',
      tanglish: 'Libero front row-la aada mudiyadhu',
    },
    explanation: {
      en: 'Volleyball rules restrict the Libero to back-row positions (Z1, Z5, Z6) only.',
      ta: 'வாலிபால் விதிகளின்படி லிபரோ பின் வரிசையில் (Z1, Z5, Z6) மட்டுமே ஆட முடியும்.',
      tanglish: 'Volleyball rules padi Libero back-row (Z1, Z5, Z6) mattum dhaan.',
    },
    nextSteps: {
      en: ['Rotate the Libero out when reaching Z4.', 'Place the Libero in a valid back-row zone (Z1, Z5, or Z6).'],
      ta: ['Z4 வரும்போது லிபரோவை மாற்றவும்.', 'Z1, Z5 அல்லது Z6 நிலையில் நிறுத்தவும்.'],
      tanglish: ['Z4 varumbodhu Libero-vai veliya edunga.', 'Z1, Z5, or Z6 back-row zone-la vaiyunga.'],
    },
  },
  INVALID_SERVER_ROTATION: {
    title: {
      en: 'Wrong server according to rotation',
      ta: 'சுழற்சி (Rotation) அடிப்படையில் தவறான சர்வர்',
      tanglish: 'Rotation padi thappana server',
    },
    explanation: {
      en: 'Only the player in Zone 1 (Z1) of the serving team may serve next.',
      ta: 'சர்வீஸ் செய்யும் அணியின் Zone 1 (Z1) வீரர் மட்டுமே சர்வீஸ் செய்ய வேண்டும்.',
      tanglish: 'Serving team-la Zone 1 (Z1) player dhaan serve panna mudiyum.',
    },
    nextSteps: {
      en: ['Check the Z1–Z6 rotation chart on screen.', 'Select the player currently standing in Z1.'],
      ta: ['திரையில் உள்ள Z1–Z6 சுழற்சி வரைபடத்தை பார்க்கவும்.', 'தற்போது Z1-ல் உள்ள வீரரைத் தேர்வு செய்யவும்.'],
      tanglish: ['Screen-la irukkura Z1–Z6 rotation diagram paarunga.', 'Ippo Z1-la irukkura player-ai select pannunga.'],
    },
  },
  BADMINTON_NO_MID_MATCH_SUB: {
    title: {
      en: 'No mid-match substitutions in Badminton',
      ta: 'பேட்மிண்டனில் போட்டி இடையே மாற்றீடு இல்லை',
      tanglish: 'Badminton-la match naduvula sub kidaiyaadhu',
    },
    explanation: {
      en: 'Badminton matches do not allow player substitutions once play has started.',
      ta: 'பேட்மிண்டன் தொடங்கிய பின் வீரர் மாற்றம் அனுமதிக்கப்படாது.',
      tanglish: 'Badminton match start aana apparam player swap panna mudiyadhu.',
    },
    nextSteps: {
      en: ['Continue scoring the active players.', 'If a player cannot continue, end the match as a retirement/walkover.'],
      ta: ['செயலில் உள்ள வீரர்களுக்கு ஸ்கோர் தொடரவும்.', 'ஆட முடியாத நிலையில் Walkover/Retired என முடிக்கவும்.'],
      tanglish: ['Current players-ku scoring continue pannunga.', 'Continue panna mudiyala-na retirement/walkover kudunga.'],
    },
  },
  TENNIS_NO_SUBSTITUTION: {
    title: {
      en: 'No substitutions in Tennis',
      ta: 'டென்னிஸில் வீரர் மாற்றம் அனுமதியில்லை',
      tanglish: 'Tennis-la substitution allow illa',
    },
    explanation: {
      en: 'Tennis rules prohibit substituting players during an active match.',
      ta: 'நடந்து கொண்டிருக்கும் டென்னிஸ் போட்டியில் வீரர் மாற்றம் முடியாது.',
      tanglish: 'Live tennis match-la player swap panna mudiyadhu.',
    },
    nextSteps: {
      en: ['Record points for the listed player(s).', 'If injured, close the match as retired.'],
      ta: ['பட்டியலிடப்பட்ட வீரர்களுக்கான புள்ளிகளைப் பதிவு செய்யவும்.', 'காயம் ஏற்பட்டால் Retired என முடிக்கவும்.'],
      tanglish: ['Listed players-ku points podunga.', 'Injury-na retired-nu match close pannunga.'],
    },
  },
};

function buildGenericFallback(sport: string, ruleCode: string, message: string): RuleGuidance {
  const cleanCode = ruleCode || 'RULE_BLOCKED';
  const cleanMsg = message || `This action was blocked by the ${sport} rule engine.`;
  return {
    title: {
      en: `${sport} Rule Check Blocked (${cleanCode})`,
      ta: `${sport} விதிச் சரிபார்ப்பு தடுக்கப்பட்டது (${cleanCode})`,
      tanglish: `${sport} rule check block panniduchu (${cleanCode})`,
    },
    explanation: {
      en: `${cleanMsg} The deterministic rule engine enforces official ${sport} rules and cannot be overridden by AI.`,
      ta: `${cleanMsg} அதிகாரப்பூர்வ ${sport} விதிகளை விதி அமைப்பு பாதுகாக்கிறது; AI இதை மீற முடியாது.`,
      tanglish: `${cleanMsg} Official ${sport} rules-ai rule engine enforce pannudhu — AI override panna mudiyadhu.`,
    },
    nextSteps: {
      en: [
        'Read the specific rule message above and fix the missing prerequisite event or player role.',
        'If the previous event was recorded incorrectly, use Undo or Correct Event.',
      ],
      ta: [
        'மேலே உள்ள விதிச் செய்தியைப் படித்து தேவையான முந்தைய நிகழ்வு அல்லது வீரர் பொறுப்பைச் சரிசெய்யவும்.',
        'முந்தைய பதிவு தவறெனில் Undo அல்லது Correct Event பயன்படுத்தவும்.',
      ],
      tanglish: [
        'Mela irukkura rule message padichu prerequisite event / player role sari pannunga.',
        'Munnaadi thappaa enter pannirundhaa Undo alladhu Correct Event use pannunga.',
      ],
    },
  };
}

export async function explainRuleViolation(input: {
  userId?: string | null;
  userRole?: string;
  matchId?: string | null;
  sport: string;
  ruleCode?: string;
  message?: string;
  lang?: AiLanguage;
}) {
  const sport = String(input.sport || 'Cricket').trim();
  const rawCode = String(input.ruleCode || '').trim().toUpperCase();
  const rawMsg = String(input.message || '').trim();
  const lang: AiLanguage = input.lang || 'en';

  return runAiTask({
    userId: input.userId,
    userRole: input.userRole,
    persona: 'MATCH_ASSISTANT',
    lang,
    cacheKeySeed: `${sport}:${rawCode}:${rawMsg.slice(0, 120)}`,
    resourceType: 'ScoringMatch',
    resourceId: input.matchId || null,
    sources: [
      { type: 'RULE_ENGINE', id: `${sport.toUpperCase()}_ENGINE`, label: `${sport} deterministic rule engine` },
      ...(input.matchId ? [{ type: 'ScoringMatch', id: input.matchId }] : []),
    ],
    deterministicFn: () => {
      // Exact code match first, then intelligent keyword fallback for custom engine messages
      let g = RULE_GUIDANCE[rawCode];
      if (!g) {
        const lower = rawMsg.toLowerCase();
        if (lower.includes('bowled the previous over')) {
          g = {
            title: {
              en: 'Consecutive over by same bowler blocked',
              ta: 'ஒரே பந்துவீச்சாளர் தொடர்ந்து வீச முடியாது',
              tanglish: 'Adhe bowler consecutive over bowl panna mudiyadhu',
            },
            explanation: {
              en: `${rawMsg} Official Cricket rules prohibit a bowler from bowling two consecutive overs.`,
              ta: `${rawMsg} கிரிக்கெட் விதிகளின்படி ஒருவர் தொடர்ந்து இரண்டு ஓவர்கள் வீச முடியாது.`,
              tanglish: `${rawMsg} Cricket rules padi oru bowler back-to-back 2 overs poda mudiyadhu.`,
            },
            nextSteps: {
              en: ['Choose a different eligible bowler from the bowling XI.', 'Check remaining overs per bowler before assigning.'],
              ta: ['வேறொரு தகுதியுள்ள பந்துவீச்சாளரைத் தேர்வு செய்யவும்.', 'மீதமுள்ள ஓவர்களைச் சரிபார்க்கவும்.'],
              tanglish: ['Vere eligible bowler select pannunga.', 'Over quota remaining check pannunga.'],
            },
          };
        } else if (lower.includes('crease') || lower.includes('incoming batter')) {
          g = RULE_GUIDANCE.NO_VACANT_CREASE;
        } else if (lower.includes('wicketkeeper')) {
          g = RULE_GUIDANCE.WICKETKEEPER_BOWL_RESTRICTED;
        } else if (lower.includes('retired out')) {
          g = RULE_GUIDANCE.RETIRED_OUT_RETURN;
        } else if (lower.includes('dismissed')) {
          g = RULE_GUIDANCE.DISMISSED_BATTER_RETURN;
        } else if (lower.includes('toss')) {
          g = RULE_GUIDANCE.TOSS_REQUIRED;
        } else if (lower.includes('libero')) {
          g = RULE_GUIDANCE.LIBERO_FRONT_ROW_ILLEGAL;
        } else if (lower.includes('foul')) {
          g = RULE_GUIDANCE.PLAYER_FOULED_OUT;
        } else if (lower.includes('sent off') || lower.includes('red card')) {
          g = RULE_GUIDANCE.PLAYER_SENT_OFF;
        } else {
          g = buildGenericFallback(sport, rawCode, rawMsg);
        }
      }

      return {
        sport,
        ruleCode: rawCode || 'RULE_BLOCKED',
        canOverride: false,
        groundedRuleEngine: true,
        title: g.title[lang],
        explanation: g.explanation[lang],
        nextSteps: g.nextSteps[lang],
        allLanguages: {
          en: { title: g.title.en, explanation: g.explanation.en, nextSteps: g.nextSteps.en },
          ta: { title: g.title.ta, explanation: g.explanation.ta, nextSteps: g.nextSteps.ta },
          tanglish: { title: g.title.tanglish, explanation: g.explanation.tanglish, nextSteps: g.nextSteps.tanglish },
        },
      };
    },
  });
}

export async function inspectMatchAssistant(matchId: string, lang: AiLanguage, actor?: { userId?: string | null; role?: string }) {
  const match = await prisma.scoringMatch.findUnique({
    where: { id: matchId },
    include: {
      events: { where: { isReverted: false }, orderBy: { sequenceNo: 'asc' }, take: 200 },
      lineups: { select: { id: true, teamSide: true, playerName: true } },
    },
  });
  if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });

  return runAiTask({
    userId: actor?.userId || null,
    userRole: actor?.role || 'USER',
    persona: 'MATCH_ASSISTANT',
    lang,
    cacheKeySeed: `inspect:${match.id}:v${match.stateVersion}:${match.events.length}`,
    resourceType: 'ScoringMatch',
    resourceId: match.id,
    sources: [
      { type: 'ScoringMatch', id: match.id, label: `${match.team1Name} vs ${match.team2Name}` },
      ...match.events.slice(-5).map((e) => ({ type: 'MatchEvent', id: e.id, label: e.eventType })),
    ],
    deterministicFn: () => {
      const checks: Array<{ severity: 'WARN' | 'INFO' | 'OK'; code: string; message: string }> = [];
      let st: any = {};
      try { st = JSON.parse(match.stateJson || '{}'); } catch { st = {}; }

      if (match.events.length === 0) {
        checks.push({
          severity: 'WARN',
          code: 'NO_EVENTS_RECORDED',
          message: match.status === 'COMPLETED'
            ? 'Match is marked COMPLETED but has 0 recorded scoring events.'
            : 'No scoring events recorded yet.',
        });
      }
      if (match.status === 'COMPLETED' && !match.winnerName) {
        checks.push({
          severity: 'WARN',
          code: 'MISSING_WINNER',
          message: 'Completed match has no winnerName / result label recorded.',
        });
      }
      if (match.lineups.length === 0) {
        checks.push({
          severity: 'INFO',
          code: 'NO_LINEUP_LOCKED',
          message: 'No confirmed lineup rows linked yet — verify player identities before finalising scorecard.',
        });
      }

      const runs = Number(st?.runs ?? st?.homeScore ?? 0);
      const away = Number(st?.awayScore ?? 0);
      if (runs < 0 || away < 0) {
        checks.push({ severity: 'WARN', code: 'NEGATIVE_SCORE', message: 'Negative score value detected in match state.' });
      }
      if (match.sport.toLowerCase() === 'cricket' && runs > 450) {
        checks.push({ severity: 'WARN', code: 'EXTREME_CRICKET_TOTAL', message: `Total runs (${runs}) is unusually high — review scorecard before verification.` });
      }
      if (match.sport.toLowerCase() === 'football' && (runs > 25 || away > 25)) {
        checks.push({ severity: 'WARN', code: 'EXTREME_FOOTBALL_SCORE', message: `Goal count (${runs}-${away}) is unusually high — review event ledger.` });
      }

      if (checks.length === 0) {
        checks.push({ severity: 'OK', code: 'LEDGER_HEALTHY', message: `All checks passed across ${match.events.length} verified event(s).` });
      }

      const summaryEn = `${match.team1Name} vs ${match.team2Name} (${match.sport}) — Status: ${match.status}, ${match.events.length} active event(s), state v${match.stateVersion}.${match.winnerName ? ` Winner: ${match.winnerName}.` : ''}`;
      const summaryTa = `${match.team1Name} vs ${match.team2Name} (${match.sport}) — நிலை: ${match.status}, ${match.events.length} நிகழ்வுகள்.`;
      const summaryTanglish = `${match.team1Name} vs ${match.team2Name} (${match.sport}) — status: ${match.status}, ${match.events.length} events record aagirukku.`;

      return {
        matchId: match.id,
        status: match.status,
        eventsCount: match.events.length,
        lineupsCount: match.lineups.length,
        isVerified: match.isVerified,
        summary: lang === 'ta' ? summaryTa : lang === 'tanglish' ? summaryTanglish : summaryEn,
        checks,
      };
    },
  });
}

export async function getMatchCommentaryWithTanglish(matchId: string, lang: AiLanguage) {
  const match = await prisma.scoringMatch.findUnique({
    where: { id: matchId },
    include: { events: { where: { isReverted: false }, orderBy: { sequenceNo: 'desc' }, take: 30 } },
  });
  if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });

  const feed = match.events.map((ev, idx) => {
    let payload: any = {};
    try { payload = JSON.parse(ev.payloadJson || '{}'); } catch { payload = {}; }
    const base = draftEventCommentary(
      match.sport,
      {
        eventType: ev.eventType,
        actorName: ev.actorName || payload.batterName || payload.playerName,
        teamName: ev.teamName || match.team1Name,
        value: ev.value ?? payload.runs ?? payload.points ?? payload.value,
      },
      idx
    );
    const tanglish = `${ev.actorName || ev.teamName || match.team1Name} — ${ev.eventType.replace(/_/g, ' ')}! Semma moment in ${match.sport}.`;
    return {
      eventId: ev.id,
      sequenceNo: ev.sequenceNo,
      eventType: ev.eventType,
      text: lang === 'ta' ? base.ta : lang === 'tanglish' ? tanglish : base.en,
      en: base.en,
      ta: base.ta,
      tanglish,
      providerMode: base.providerMode,
    };
  });

  return {
    matchId: match.id,
    sport: match.sport,
    lang,
    providerMode: 'DETERMINISTIC_TEMPLATE_FALLBACK',
    label: 'Deterministic template (no AI provider configured)',
    commentaryFeed: feed,
  };
}
