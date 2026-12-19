export interface DnaDimension {
  key: string;
  label: string;
  score: number;
  rawValue: string;
  explanation: string;
}

export interface PlayerDnaResult {
  available: boolean;
  sport: string;
  reason?: string;
  sampleSize: number;
  confidence: 'HIGH' | 'MODERATE' | 'LOW';
  dataSource: 'VERIFIED' | 'SELF_REPORTED';
  calculationMethod: string;
  dimensions: DnaDimension[];
}

export interface FormSignal {
  signal: string;
  value: string;
  detail: string;
}

export interface FormMomentumResult {
  available: boolean;
  confidence: string;
  sampleSize: number;
  signals: FormSignal[];
}

const clamp = (n: number, min = 10, max = 99) => Math.max(min, Math.min(max, Math.round(n)));

export function computePlayerDna(
  sport: string,
  stats: Record<string, any>,
  experienceYears: number,
  isVerified: boolean
): PlayerDnaResult {
  const matches = Number(stats?.matches || 0);
  const confidence: 'HIGH' | 'MODERATE' | 'LOW' =
    isVerified && matches >= 20 ? 'HIGH' : matches >= 10 ? 'MODERATE' : 'LOW';

  if (matches < 5) {
    return {
      available: false,
      sport,
      reason: 'Not enough verified data yet (minimum 5 recorded matches required).',
      sampleSize: matches,
      confidence,
      dataSource: isVerified ? 'VERIFIED' : 'SELF_REPORTED',
      calculationMethod: 'Requires >= 5 matches with sport-specific performance metrics.',
      dimensions: [],
    };
  }

  let dimensions: DnaDimension[] = [];

  if (sport === 'Cricket') {
    const runs = Number(stats.runs || 0);
    const avg = Number(stats.average || (matches > 0 ? runs / matches : 0));
    const sr = Number(stats.strikeRate || 100);
    const wickets = Number(stats.wickets || 0);
    const econ = Number(stats.economy || 7.5);
    const hs = Number(stats.highestScore || 0);

    dimensions = [
      {
        key: 'battingImpact',
        label: 'Batting Impact',
        score: clamp((avg / 45) * 85 + (hs / 100) * 15),
        rawValue: `Avg ${avg.toFixed(1)} • HS ${hs}`,
        explanation: 'Derived from batting average and highest individual score.',
      },
      {
        key: 'strikeTempo',
        label: 'Strike Tempo',
        score: clamp((sr / 155) * 90),
        rawValue: `SR ${sr.toFixed(1)}`,
        explanation: 'Normalized scoring rate per 100 balls faced.',
      },
      {
        key: 'consistency',
        label: 'Consistency',
        score: clamp((matches / 50) * 65 + ((stats.fifties || 0) * 4)),
        rawValue: `${matches} matches • ${stats.fifties || 0} 50s`,
        explanation: 'Based on match volume and 50+/100+ milestone frequency.',
      },
      {
        key: 'bowlingThreat',
        label: 'Bowling Threat',
        score: clamp(wickets > 0 ? (wickets / matches) * 65 + 25 : 20),
        rawValue: `${wickets} wkts`,
        explanation: 'Wickets taken per match across recorded appearances.',
      },
      {
        key: 'economyControl',
        label: 'Economy Control',
        score: clamp(wickets > 0 ? Math.max(20, 100 - (econ - 4) * 12) : 30),
        rawValue: `Econ ${econ.toFixed(2)}`,
        explanation: 'Runs conceded per over relative to white-ball par.',
      },
      {
        key: 'experience',
        label: 'Experience',
        score: clamp(experienceYears * 11 + 20),
        rawValue: `${experienceYears} yrs`,
        explanation: 'Years of competitive club/district/state participation.',
      },
    ];
  } else if (sport === 'Badminton' || sport === 'Tennis') {
    const wins = Number(stats.wins || 0);
    const winPct = Number(stats.winPercentage || (matches > 0 ? (wins / matches) * 100 : 0));
    dimensions = [
      {
        key: 'winRate',
        label: 'Win Efficiency',
        score: clamp(winPct),
        rawValue: `${winPct.toFixed(1)}% (${wins}W)`,
        explanation: 'Percentage of matches won out of total matches played.',
      },
      {
        key: 'matchVolume',
        label: 'Match Volume',
        score: clamp((matches / 60) * 90),
        rawValue: `${matches} matches`,
        explanation: 'Total competitive singles/doubles fixtures completed.',
      },
      {
        key: 'dominance',
        label: 'Court Dominance',
        score: clamp(winPct * 0.8 + (wins / 50) * 20),
        rawValue: `${wins} career wins`,
        explanation: 'Combined win volume and win ratio indicator.',
      },
      {
        key: 'consistency',
        label: 'Consistency',
        score: clamp(winPct * 0.7 + Math.min(30, experienceYears * 4)),
        rawValue: `${matches - wins}L / ${wins}W`,
        explanation: 'Stability across tournament rounds.',
      },
      {
        key: 'experience',
        label: 'Experience',
        score: clamp(experienceYears * 12 + 20),
        rawValue: `${experienceYears} yrs`,
        explanation: 'Competitive circuit experience in years.',
      },
      {
        key: 'adaptability',
        label: 'Adaptability',
        score: clamp(65 + Math.min(30, matches * 0.5)),
        rawValue: `${sport} Circuit`,
        explanation: 'Participation across multi-round bracket formats.',
      },
    ];
  } else if (sport === 'Football') {
    const goals = Number(stats.goals || 0);
    const assists = Number(stats.assists || 0);
    const passAcc = Number(stats.passingAccuracy || 75);
    dimensions = [
      {
        key: 'goalThreat',
        label: 'Goal Threat',
        score: clamp((goals / matches) * 110 + 25),
        rawValue: `${goals} goals`,
        explanation: 'Goals scored per match across recorded appearances.',
      },
      {
        key: 'playmaking',
        label: 'Playmaking',
        score: clamp((assists / matches) * 100 + 25),
        rawValue: `${assists} assists`,
        explanation: 'Assists contributed per match.',
      },
      {
        key: 'passing',
        label: 'Passing Accuracy',
        score: clamp(passAcc),
        rawValue: `${passAcc.toFixed(1)}%`,
        explanation: 'Recorded pass completion percentage.',
      },
      {
        key: 'impact',
        label: 'Match Impact',
        score: clamp(((goals + assists) / matches) * 75 + 20),
        rawValue: `${goals + assists} G+A`,
        explanation: 'Direct goal involvements per match.',
      },
      {
        key: 'consistency',
        label: 'Consistency',
        score: clamp((matches / 40) * 85),
        rawValue: `${matches} apps`,
        explanation: 'Regularity of squad appearances.',
      },
      {
        key: 'experience',
        label: 'Experience',
        score: clamp(experienceYears * 10 + 20),
        rawValue: `${experienceYears} yrs`,
        explanation: 'Years of competitive division play.',
      },
    ];
  } else if (sport === 'Basketball') {
    const pts = Number(stats.points || 0);
    const rebs = Number(stats.rebounds || 0);
    const asts = Number(stats.assists || 0);
    const stlBlk = Number(stats.steals || 0) + Number(stats.blocks || 0);
    const fouls = Number(stats.fouls || 0);
    dimensions = [
      {
        key: 'scoring',
        label: 'Scoring Efficiency',
        score: clamp((pts / matches) * 4.5 + 20),
        rawValue: `${(pts / matches).toFixed(1)} PPG`,
        explanation: 'Points per game averaged across recorded court appearances.',
      },
      {
        key: 'playmaking',
        label: 'Playmaking',
        score: clamp((asts / matches) * 11 + 22),
        rawValue: `${(asts / matches).toFixed(1)} APG`,
        explanation: 'Assists generated per match.',
      },
      {
        key: 'rebounding',
        label: 'Rebounding',
        score: clamp((rebs / matches) * 8 + 20),
        rawValue: `${(rebs / matches).toFixed(1)} RPG`,
        explanation: 'Total rebounds secured per game.',
      },
      {
        key: 'defense',
        label: 'Rim & Perimeter D',
        score: clamp((stlBlk / matches) * 18 + 25),
        rawValue: `${stlBlk} STL+BLK`,
        explanation: 'Combined steals and blocks impact.',
      },
      {
        key: 'discipline',
        label: 'Foul Discipline',
        score: clamp(Math.max(25, 95 - (fouls / matches) * 15)),
        rawValue: `${(fouls / matches).toFixed(1)} FPG`,
        explanation: 'Ability to defend without fouling out.',
      },
      {
        key: 'experience',
        label: 'Experience',
        score: clamp(experienceYears * 11 + 20),
        rawValue: `${experienceYears} yrs`,
        explanation: 'Competitive court experience.',
      },
    ];
  } else if (sport === 'Volleyball') {
    const attacks = Number(stats.attackPoints || stats.kills || stats.points || 0);
    const aces = Number(stats.aces || stats.serviceAces || 0);
    const blocks = Number(stats.blocks || stats.blockPoints || 0);
    const winPct = Number(stats.winPercentage || (matches > 0 ? ((stats.wins || 0) / matches) * 100 : 60));
    dimensions = [
      {
        key: 'attack',
        label: 'Attacking Power',
        score: clamp((attacks / matches) * 8 + 25),
        rawValue: `${attacks} att pts`,
        explanation: 'Kills and spike points per match.',
      },
      {
        key: 'serve',
        label: 'Service Pressure',
        score: clamp((aces / matches) * 18 + 25),
        rawValue: `${aces} aces`,
        explanation: 'Direct service aces scored per fixture.',
      },
      {
        key: 'blocking',
        label: 'Net Blocking',
        score: clamp((blocks / matches) * 18 + 25),
        rawValue: `${blocks} blocks`,
        explanation: 'Stuff blocks and net presence.',
      },
      {
        key: 'winRate',
        label: 'Set Impact',
        score: clamp(winPct),
        rawValue: `${winPct.toFixed(0)}% Win`,
        explanation: 'Match win ratio across completed sets.',
      },
      {
        key: 'consistency',
        label: 'Consistency',
        score: clamp((matches / 30) * 85),
        rawValue: `${matches} matches`,
        explanation: 'Rotation participation across fixtures.',
      },
      {
        key: 'experience',
        label: 'Experience',
        score: clamp(experienceYears * 12 + 20),
        rawValue: `${experienceYears} yrs`,
        explanation: 'Competitive court seasons.',
      },
    ];
  } else {
    // Kabaddi / Other
    const raidPts = Number(stats.raidPoints || 0);
    const tacklePts = Number(stats.tacklePoints || 0);
    const superRaids = Number(stats.superRaids || 0);
    dimensions = [
      {
        key: 'attackingOutput',
        label: 'Attacking Output',
        score: clamp((raidPts / matches) * 11 + 25),
        rawValue: `${raidPts} raid pts`,
        explanation: 'Primary scoring output per match.',
      },
      {
        key: 'bigPlayImpact',
        label: 'Big-Play Impact',
        score: clamp(superRaids * 9 + 30),
        rawValue: `${superRaids} super raids`,
        explanation: 'High-value multi-point moments.',
      },
      {
        key: 'defense',
        label: 'Defensive Contribution',
        score: clamp((tacklePts / matches) * 25 + 30),
        rawValue: `${tacklePts} tackle pts`,
        explanation: 'Defensive stops and tackles per match.',
      },
      {
        key: 'consistency',
        label: 'Consistency',
        score: clamp((matches / 35) * 85),
        rawValue: `${matches} matches`,
        explanation: 'Sustained match participation.',
      },
      {
        key: 'experience',
        label: 'Experience',
        score: clamp(experienceYears * 12 + 20),
        rawValue: `${experienceYears} yrs`,
        explanation: 'Years of competitive training and leagues.',
      },
    ];
  }

  return {
    available: true,
    sport,
    sampleSize: matches,
    confidence,
    dataSource: isVerified ? 'VERIFIED' : 'SELF_REPORTED',
    calculationMethod: `Normalized 0–99 role-aware ${sport} model computed from ${matches} recorded matches.`,
    dimensions,
  };
}

export function computeFormAndMomentum(
  sport: string,
  stats: Record<string, any>,
  isVerified: boolean
): FormMomentumResult {
  const matches = Number(stats?.matches || 0);
  const trend: any[] = Array.isArray(stats?.monthlyTrend) ? stats.monthlyTrend : [];

  if (matches < 3) {
    return {
      available: false,
      confidence: 'LOW (Insufficient Data)',
      sampleSize: matches,
      signals: [],
    };
  }

  let momentumText = 'Steady';
  if (trend.length >= 2) {
    const last = trend[trend.length - 1];
    const prev = trend[trend.length - 2];
    const key = Object.keys(last).find((k) => k !== 'month') || '';
    if (key && Number(last[key]) > Number(prev[key])) momentumText = 'Upward (+Improving)';
    else if (key && Number(last[key]) < Number(prev[key])) momentumText = 'Dipping (-Needs Focus)';
  }

  const signals: FormSignal[] = [
    {
      signal: 'Recent Performance',
      value: trend.length > 0 ? `${trend.length}-Month Window` : `${matches} Matches`,
      detail: trend.length > 0 ? `Latest period: ${JSON.stringify(trend[trend.length - 1]).replace(/["{}]/g, '').replace(/,/g, ', ')}` : `Active across ${matches} recorded matches.`,
    },
    {
      signal: 'Efficiency',
      value:
        sport === 'Cricket'
          ? `SR ${stats.strikeRate || 0}`
          : sport === 'Football'
          ? `${stats.passingAccuracy || 0}% Pass`
          : `${stats.winPercentage || 0}% Win`,
      detail: 'Outcome relative to opportunities in the selected sport.',
    },
    {
      signal: 'Momentum',
      value: momentumText,
      detail: 'Direction of change across comparable recent periods.',
    },
    {
      signal: 'Confidence',
      value: isVerified ? `HIGH (${matches} Verified)` : `MODERATE (${matches} Self-Reported)`,
      detail: 'Reflects sample size and verification status.',
    },
  ];

  return {
    available: true,
    confidence: isVerified ? 'Verified Source' : 'Self-Reported',
    sampleSize: matches,
    signals,
  };
}

export function computeProfileCompleteness(athlete: any) {
  const hasInterestedSports =
    (Array.isArray(athlete.interestedSports) && athlete.interestedSports.length > 0) ||
    (typeof athlete.interestedSportsJson === 'string' &&
      athlete.interestedSportsJson.trim() !== '' &&
      athlete.interestedSportsJson.trim() !== '[]');

  const checks = [
    {
      key: 'identity',
      label: 'Basic Identity, Region & Bio',
      done: Boolean(athlete.displayName && (athlete.playerRegion || athlete.city) && athlete.bio),
    },
    {
      key: 'mediaHero',
      label: 'Portrait Photo or Legend Avatar',
      done: Boolean(athlete.photoUrl || athlete.avatarPreset),
    },
    {
      key: 'interests',
      label: 'Sports Interested & Theme',
      done: Boolean(hasInterestedSports && athlete.profileTheme),
    },
    {
      key: 'sport',
      label: 'Sport Profile & Role',
      done: (athlete.sportProfiles?.length || 0) > 0,
    },
    {
      key: 'career',
      label: 'Career Timeline Entry',
      done: (athlete.careerEntries?.length || 0) > 0,
    },
    {
      key: 'achievements',
      label: 'Achievement Vault Entry',
      done: (athlete.achievements?.length || 0) > 0,
    },
    {
      key: 'media',
      label: 'Media Moment Uploaded',
      done: (athlete.mediaMoments?.length || 0) > 0,
    },
  ];

  const completed = checks.filter((c) => c.done).length;
  const score = Math.round((completed / checks.length) * 100);
  const nextActions = checks.filter((c) => !c.done).map((c) => `Add ${c.label}`);

  return { score, completed, total: checks.length, checks, nextActions };
}
