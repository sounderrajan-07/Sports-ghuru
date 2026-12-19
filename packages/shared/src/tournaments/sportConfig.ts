export const TOURNAMENT_SPORTS = [
  'Cricket',
  'Kabaddi',
  'Football',
  'Badminton',
  'Volleyball',
  'Basketball',
] as const;

export type TournamentSport = (typeof TOURNAMENT_SPORTS)[number];

export type TournamentStageKey =
  | 'LEAGUE'
  | 'GROUP'
  | 'ELIMINATOR'
  | 'QUARTER_FINAL'
  | 'SEMI_FINAL'
  | 'FINAL';

export type StandingsTieBreakerMode =
  | 'CRICKET_NRR'
  | 'FOOTBALL_GD'
  | 'RACKET_RATIO'
  | 'POINTS_DIFF';

export interface SportStageLengthConfig {
  unit:
    | 'overs'
    | 'minutes_per_half'
    | 'games_points'
    | 'sets_points'
    | 'minutes_per_quarter';
  unitLabel: string;
  unitLabelTa: string;
  oversPerInnings?: number;
  ballsPerOver?: number;
  maxOversPerBowler?: number;
  halves?: number;
  minutesPerHalf?: number;
  raidTimeSeconds?: number;
  rollingSubstitutes?: boolean;
  gamesCount?: number;
  pointsPerGame?: number;
  pointCap?: number;
  winBy?: number;
  setsCount?: number;
  pointsPerSet?: number;
  decidingSetPoints?: number;
  quarters?: number;
  minutesPerQuarter?: number;
  shotClockSeconds?: number | null;
  playersPerSide: number;
}

export interface SportRuleChecklistItem {
  key: string;
  textEn: string;
  textTa: string;
  defaultChecked: boolean;
}

export interface SportStatMetricDef {
  key: string;
  label: string;
  labelTa: string;
  sortOrder: 'desc' | 'asc';
  minQualificationField?: string;
  minQualificationValue?: number;
  qualificationLabel?: string;
  featuredBadge?: string;
}

export interface MvpWeightRule {
  statKey: string;
  label: string;
  pointsPerUnit: number;
}

export interface TournamentSportDefinition {
  sport: TournamentSport;
  icon: string;
  accentHex: string;
  shortDescEn: string;
  shortDescTa: string;
  categories: string[];
  squadLimits: {
    startersDefault: number;
    minSquad: number;
    maxSquad: number;
    playersPerSideOptions?: number[];
  };
  standingsTieBreaker: StandingsTieBreakerMode;
  stageTieBreakers: Array<{ key: string; label: string; labelTa: string }>;
  defaultTieBreaker: string;
  defaultStages: Record<TournamentStageKey, SportStageLengthConfig>;
  baselineRules: SportRuleChecklistItem[];
  statsDefinitions: SportStatMetricDef[];
  mvpFormula: MvpWeightRule[];
  commentaryUnitEn: string;
}

const COMMON_CATEGORIES = [
  'Open',
  'School',
  'College',
  'Academy',
  'Corporate',
  'Women',
  'Men',
  'Mixed',
  'U-14',
  'U-16',
  'U-19',
  'Senior',
];

function sharedAdminRules(sport: string, squadHintEn: string, squadHintTa: string): SportRuleChecklistItem[] {
  return [
    {
      key: 'squad_size',
      textEn: squadHintEn,
      textTa: squadHintTa,
      defaultChecked: true,
    },
    {
      key: 'reporting_time',
      textEn: 'All teams must report at the ground 30 minutes before scheduled match time.',
      textTa: 'போட்டி தொடங்குவதற்கு 30 நிமிடங்களுக்கு முன் அணிகள் மைதானத்தில் ஆஜராக வேண்டும்.',
      defaultChecked: true,
    },
    {
      key: 'walkover_grace',
      textEn: '15-minute grace period after scheduled start; absent team concedes a walkover.',
      textTa: 'போட்டி நேரத்திற்குப் பிறகு 15 நிமிடம் தாமத சலுகை; வராத அணிக்கு வாக்ஓவர் வழங்கப்படும்.',
      defaultChecked: true,
    },
    {
      key: 'official_decision_final',
      textEn: `Match referee / umpire and official scorer decisions are final in all ${sport} fixtures.`,
      textTa: `அனைத்து ${sport} போட்டிகளிலும் நடுவர் மற்றும் அதிகாரப்பூர்வ ஸ்கோரர் முடிவே இறுதியானது.`,
      defaultChecked: true,
    },
    {
      key: 'eligibility_id',
      textEn: 'Valid Government/School ID & Sports Ghuru Athlete profile verification required if protested.',
      textTa: 'விண்ணப்பித்த பிரிவிற்கு ஏற்ப அரசு/பள்ளி அடையாள அட்டை கட்டாயம் வைத்திருக்க வேண்டும்.',
      defaultChecked: true,
    },
    {
      key: 'jersey_discipline',
      textEn: 'Matching team jerseys required; unsporting conduct leads to suspension by committee.',
      textTa: 'அனைத்து வீரர்களும் ஒரே மாதிரியான ஜெர்சி அணிய வேண்டும்; ஒழுங்கீனத்திற்கு தடை விதிக்கப்படும்.',
      defaultChecked: true,
    },
    {
      key: 'protest_process',
      textEn: 'Formal team protests must be submitted in writing to the committee within 30 minutes of match end.',
      textTa: 'அணியின் புகார்கள் போட்டி முடிந்த 30 நிமிடங்களுக்குள் கமிட்டியிடம் எழுத்துப்பூர்வமாக வழங்கப்பட வேண்டும்.',
      defaultChecked: false,
    },
    {
      key: 'prize_distribution',
      textEn: 'Prizes & MVP trophies are awarded at the closing ceremony using official verified stats.',
      textTa: 'பரிசுகள் மற்றும் சிறந்த வீரர் விருதுகள் இறுதிப் போட்டிக்குப் பிறகு வழங்கப்படும்.',
      defaultChecked: true,
    },
  ];
}

export const TOURNAMENT_SPORT_CONFIGS: Record<TournamentSport, TournamentSportDefinition> = {
  Cricket: {
    sport: 'Cricket',
    icon: '🏏',
    accentHex: '#047857',
    shortDescEn: 'Overs per innings, Super Over tie-breakers, NRR table & wagon stats',
    shortDescTa: 'ஓவர் முறை, சூப்பர் ஓவர் மற்றும் NRR புள்ளிப் பட்டியல்',
    categories: COMMON_CATEGORIES,
    squadLimits: { startersDefault: 11, minSquad: 7, maxSquad: 18, playersPerSideOptions: [7, 8, 9, 10, 11] },
    standingsTieBreaker: 'CRICKET_NRR',
    stageTieBreakers: [
      { key: 'SUPER_OVER', label: 'Super Over', labelTa: 'சூப்பர் ஓவர்' },
      { key: 'BOWL_OUT', label: 'Bowl-Out', labelTa: 'பவுல் அவுட்' },
      { key: 'MOST_BOUNDARIES', label: 'Most Boundaries (4s+6s)', labelTa: 'அதிக பவுண்டரிகள்' },
      { key: 'COIN_TOSS', label: 'Coin Toss (Committee Fallback)', labelTa: 'நாணயம் சுண்டுதல்' },
    ],
    defaultTieBreaker: 'SUPER_OVER',
    defaultStages: {
      LEAGUE: { unit: 'overs', unitLabel: 'Overs / innings', unitLabelTa: 'ஓவர்கள்', oversPerInnings: 8, ballsPerOver: 6, maxOversPerBowler: 2, playersPerSide: 11 },
      GROUP: { unit: 'overs', unitLabel: 'Overs / innings', unitLabelTa: 'ஓவர்கள்', oversPerInnings: 8, ballsPerOver: 6, maxOversPerBowler: 2, playersPerSide: 11 },
      ELIMINATOR: { unit: 'overs', unitLabel: 'Overs / innings', unitLabelTa: 'ஓவர்கள்', oversPerInnings: 6, ballsPerOver: 6, maxOversPerBowler: 2, playersPerSide: 11 },
      QUARTER_FINAL: { unit: 'overs', unitLabel: 'Overs / innings', unitLabelTa: 'ஓவர்கள்', oversPerInnings: 8, ballsPerOver: 6, maxOversPerBowler: 2, playersPerSide: 11 },
      SEMI_FINAL: { unit: 'overs', unitLabel: 'Overs / innings', unitLabelTa: 'ஓவர்கள்', oversPerInnings: 8, ballsPerOver: 6, maxOversPerBowler: 2, playersPerSide: 11 },
      FINAL: { unit: 'overs', unitLabel: 'Overs / innings', unitLabelTa: 'ஓவர்கள்', oversPerInnings: 10, ballsPerOver: 6, maxOversPerBowler: 3, playersPerSide: 11 },
    },
    baselineRules: [
      ...sharedAdminRules(
        'Cricket',
        'Playing XI per side (11 players + optional substitutes; 1 designated wicketkeeper).',
        'ஒரு அணியில் 11 வீரர்கள் மற்றும் விக்கெட் கீப்பர் கட்டாயம்.'
      ),
      {
        key: 'bowling_quota',
        textEn: 'Maximum overs per bowler strictly follows stage limit; no bowler may bowl consecutive overs.',
        textTa: 'ஒரு பந்துவீச்சாளர் தொடர்ந்து இரண்டு ஓவர்கள் வீசக்கூடாது; நிலை வரம்பு பொருந்தும்.',
        defaultChecked: true,
      },
    ],
    statsDefinitions: [
      { key: 'runs', label: 'Most Runs', labelTa: 'அதிக ரன்கள்', sortOrder: 'desc', featuredBadge: 'Orange Cap' },
      { key: 'wickets', label: 'Most Wickets', labelTa: 'அதிக விக்கெட்டுகள்', sortOrder: 'desc', featuredBadge: 'Purple Cap' },
      { key: 'highestScore', label: 'Highest Score', labelTa: 'அதிகபட்ச தனிநபர் ரன்', sortOrder: 'desc' },
      { key: 'hundreds', label: 'Most Hundreds (100s)', labelTa: 'சதங்கள்', sortOrder: 'desc' },
      { key: 'fifties', label: 'Most Fifties (50s)', labelTa: 'அரைசதங்கள்', sortOrder: 'desc' },
      { key: 'fiveWicketHauls', label: 'Most 5-Wicket Hauls', labelTa: '5 விக்கெட் சாதனைகள்', sortOrder: 'desc' },
      { key: 'sixes', label: 'Most Sixes', labelTa: 'அதிக சிக்ஸர்கள்', sortOrder: 'desc' },
      { key: 'fours', label: 'Most Fours', labelTa: 'அதிக பவுண்டரிகள்', sortOrder: 'desc' },
      { key: 'battingAverage', label: 'Best Batting Average', labelTa: 'சிறந்த பேட்டிங் சராசரி', sortOrder: 'desc', minQualificationField: 'inningsBatted', minQualificationValue: 2, qualificationLabel: 'Min 2 innings' },
      { key: 'bowlingAverage', label: 'Best Bowling Average', labelTa: 'சிறந்த பந்துவீச்சு சராசரி', sortOrder: 'asc', minQualificationField: 'wickets', minQualificationValue: 2, qualificationLabel: 'Min 2 wkts' },
      { key: 'strikeRate', label: 'Best Strike Rate', labelTa: 'சிறந்த ஸ்ட்ரைக் ரேட்', sortOrder: 'desc', minQualificationField: 'balls', minQualificationValue: 20, qualificationLabel: 'Min 20 balls' },
      { key: 'economy', label: 'Best Economy', labelTa: 'சிறந்த எக்கானமி', sortOrder: 'asc', minQualificationField: 'overs', minQualificationValue: 2, qualificationLabel: 'Min 2 overs' },
      { key: 'catches', label: 'Most Catches', labelTa: 'அதிக கேட்சுகள்', sortOrder: 'desc' },
      { key: 'wkDismissals', label: 'Most WK Dismissals', labelTa: 'விக்கெட் கீப்பர் ஆட்டமிழப்புகள்', sortOrder: 'desc' },
      { key: 'mvpCount', label: 'Most MVP Awards', labelTa: 'அதிக ஆட்டநாயகன் விருதுகள்', sortOrder: 'desc' },
    ],
    mvpFormula: [
      { statKey: 'runs', label: 'Runs scored', pointsPerUnit: 1 },
      { statKey: 'fours', label: 'Boundary 4 bonus', pointsPerUnit: 1 },
      { statKey: 'sixes', label: 'Maximum 6 bonus', pointsPerUnit: 2 },
      { statKey: 'wickets', label: 'Wickets taken', pointsPerUnit: 20 },
      { statKey: 'maidens', label: 'Maiden overs', pointsPerUnit: 6 },
      { statKey: 'catches', label: 'Catches / Stumpings / Run-outs', pointsPerUnit: 8 },
    ],
    commentaryUnitEn: 'Every ball',
  },

  Kabaddi: {
    sport: 'Kabaddi',
    icon: '🤼',
    accentHex: '#B45309',
    shortDescEn: 'Two halves, raid clock, Super Tackles, All-Outs & Golden Raid',
    shortDescTa: 'இரு பாதி நேரங்கள், சூப்பர் டாக்கிள் மற்றும் கோல்டன் ரெய்டு',
    categories: COMMON_CATEGORIES,
    squadLimits: { startersDefault: 7, minSquad: 7, maxSquad: 14, playersPerSideOptions: [7] },
    standingsTieBreaker: 'POINTS_DIFF',
    stageTieBreakers: [
      { key: 'GOLDEN_RAID', label: 'Golden Raid (5-Raid Tie-Break + Coin)', labelTa: 'கோல்டன் ரெய்டு' },
      { key: 'FIVE_RAID_SHOOTOUT', label: '5-Raid Shootout', labelTa: '5 ரெய்டு ஷூட்அவுட்' },
    ],
    defaultTieBreaker: 'GOLDEN_RAID',
    defaultStages: {
      LEAGUE: { unit: 'minutes_per_half', unitLabel: 'Minutes / half', unitLabelTa: 'நிமிடங்கள் / பாதி', halves: 2, minutesPerHalf: 15, raidTimeSeconds: 30, playersPerSide: 7 },
      GROUP: { unit: 'minutes_per_half', unitLabel: 'Minutes / half', unitLabelTa: 'நிமிடங்கள் / பாதி', halves: 2, minutesPerHalf: 15, raidTimeSeconds: 30, playersPerSide: 7 },
      ELIMINATOR: { unit: 'minutes_per_half', unitLabel: 'Minutes / half', unitLabelTa: 'நிமிடங்கள் / பாதி', halves: 2, minutesPerHalf: 15, raidTimeSeconds: 30, playersPerSide: 7 },
      QUARTER_FINAL: { unit: 'minutes_per_half', unitLabel: 'Minutes / half', unitLabelTa: 'நிமிடங்கள் / பாதி', halves: 2, minutesPerHalf: 15, raidTimeSeconds: 30, playersPerSide: 7 },
      SEMI_FINAL: { unit: 'minutes_per_half', unitLabel: 'Minutes / half', unitLabelTa: 'நிமிடங்கள் / பாதி', halves: 2, minutesPerHalf: 15, raidTimeSeconds: 30, playersPerSide: 7 },
      FINAL: { unit: 'minutes_per_half', unitLabel: 'Minutes / half', unitLabelTa: 'நிமிடங்கள் / பாதி', halves: 2, minutesPerHalf: 20, raidTimeSeconds: 30, playersPerSide: 7 },
    },
    baselineRules: [
      ...sharedAdminRules(
        'Kabaddi',
        '7 active players on the mat + up to 5 rolling substitutes per team.',
        'களத்தில் 7 வீரர்கள் மற்றும் 5 மாற்று வீரர்கள்.'
      ),
      {
        key: 'super_tackle_bonus',
        textEn: 'Bonus line active when 6+ defenders are on mat; Super Tackle (+1 bonus) when 3 or fewer defenders remain.',
        textTa: '6+ தடுப்பாளர்கள் இருந்தால் போனஸ்; 3 அல்லது குறைவான தடுப்பாளர்கள் இருந்தால் சூப்பர் டாக்கிள்.',
        defaultChecked: true,
      },
    ],
    statsDefinitions: [
      { key: 'raidPoints', label: 'Most Raid Points', labelTa: 'அதிக ரெய்டு புள்ளிகள்', sortOrder: 'desc' },
      { key: 'tacklePoints', label: 'Most Tackle Points', labelTa: 'அதிக டாக்கிள் புள்ளிகள்', sortOrder: 'desc' },
      { key: 'totalPoints', label: 'Most Total Points', labelTa: 'மொத்த புள்ளிகள்', sortOrder: 'desc' },
      { key: 'superRaids', label: 'Most Super Raids', labelTa: 'சூப்பர் ரெய்டுகள்', sortOrder: 'desc' },
      { key: 'superTackles', label: 'Most Super Tackles', labelTa: 'சூப்பர் டாக்கிள்கள்', sortOrder: 'desc' },
      { key: 'allOutsInflicted', label: 'Most All-Outs Inflicted', labelTa: 'ஆல்-அவுட்கள்', sortOrder: 'desc' },
      { key: 'raidStrikeRate', label: 'Best Raid Strike Rate', labelTa: 'ரெய்டு வெற்றி விகிதம்', sortOrder: 'desc', minQualificationField: 'raids', minQualificationValue: 5, qualificationLabel: 'Min 5 raids' },
      { key: 'tackleSuccessPct', label: 'Best Tackle Success %', labelTa: 'டாக்கிள் வெற்றி %', sortOrder: 'desc', minQualificationField: 'tackles', minQualificationValue: 4, qualificationLabel: 'Min 4 tackles' },
      { key: 'doOrDiePoints', label: 'Most Do-or-Die Raid Points', labelTa: 'செய் அல்லது செத்து மடி புள்ளிகள்', sortOrder: 'desc' },
      { key: 'mvpCount', label: 'Most MVP Awards', labelTa: 'அதிக ஆட்டநாயகன் விருதுகள்', sortOrder: 'desc' },
    ],
    mvpFormula: [
      { statKey: 'raidPoints', label: 'Raid points', pointsPerUnit: 2 },
      { statKey: 'tacklePoints', label: 'Tackle points', pointsPerUnit: 2.5 },
      { statKey: 'bonusPoints', label: 'Bonus points', pointsPerUnit: 1 },
      { statKey: 'superRaids', label: 'Super raids', pointsPerUnit: 5 },
      { statKey: 'superTackles', label: 'Super tackles', pointsPerUnit: 5 },
    ],
    commentaryUnitEn: 'Every raid/tackle',
  },

  Football: {
    sport: 'Football',
    icon: '⚽',
    accentHex: '#2563EB',
    shortDescEn: 'Two halves, rolling subs option, goal difference & penalty shootouts',
    shortDescTa: 'இரு பாதி நேரங்கள், கோல் வித்தியாசம் மற்றும் பெனால்டி ஷூட்அவுட்',
    categories: COMMON_CATEGORIES,
    squadLimits: { startersDefault: 11, minSquad: 5, maxSquad: 18, playersPerSideOptions: [5, 7, 9, 11] },
    standingsTieBreaker: 'FOOTBALL_GD',
    stageTieBreakers: [
      { key: 'PENALTY_SHOOTOUT', label: 'Penalty Shootout + Sudden Death', labelTa: 'பெனால்டி ஷூட்அவுட்' },
      { key: 'EXTRA_TIME_AND_PENALTIES', label: 'Extra Time + Penalties', labelTa: 'கூடுதல் நேரம் + பெனால்டி' },
    ],
    defaultTieBreaker: 'PENALTY_SHOOTOUT',
    defaultStages: {
      LEAGUE: { unit: 'minutes_per_half', unitLabel: 'Minutes / half', unitLabelTa: 'நிமிடங்கள் / பாதி', halves: 2, minutesPerHalf: 25, rollingSubstitutes: true, playersPerSide: 11 },
      GROUP: { unit: 'minutes_per_half', unitLabel: 'Minutes / half', unitLabelTa: 'நிமிடங்கள் / பாதி', halves: 2, minutesPerHalf: 25, rollingSubstitutes: true, playersPerSide: 11 },
      ELIMINATOR: { unit: 'minutes_per_half', unitLabel: 'Minutes / half', unitLabelTa: 'நிமிடங்கள் / பாதி', halves: 2, minutesPerHalf: 20, rollingSubstitutes: true, playersPerSide: 11 },
      QUARTER_FINAL: { unit: 'minutes_per_half', unitLabel: 'Minutes / half', unitLabelTa: 'நிமிடங்கள் / பாதி', halves: 2, minutesPerHalf: 25, rollingSubstitutes: true, playersPerSide: 11 },
      SEMI_FINAL: { unit: 'minutes_per_half', unitLabel: 'Minutes / half', unitLabelTa: 'நிமிடங்கள் / பாதி', halves: 2, minutesPerHalf: 25, rollingSubstitutes: true, playersPerSide: 11 },
      FINAL: { unit: 'minutes_per_half', unitLabel: 'Minutes / half', unitLabelTa: 'நிமிடங்கள் / பாதி', halves: 2, minutesPerHalf: 30, rollingSubstitutes: false, playersPerSide: 11 },
    },
    baselineRules: [
      ...sharedAdminRules(
        'Football',
        'Configured side format (5v5/7v7/9v9/11v11) with a mandatory named Goalkeeper.',
        'அனுமதிக்கப்பட்ட எண்ணிக்கையில் வீரர்கள் மற்றும் கோல்கீப்பர் கட்டாயம்.'
      ),
      {
        key: 'cards_discipline',
        textEn: 'Two yellow cards equal a red card send-off; straight red suspends the player from the next match.',
        textTa: 'இரண்டு மஞ்சள் அட்டை = சிவப்பு அட்டை வெளியேற்றம்; அடுத்த போட்டியிலும் தடை.',
        defaultChecked: true,
      },
    ],
    statsDefinitions: [
      { key: 'goals', label: 'Top Scorer (Golden Boot)', labelTa: 'அதிக கோல்கள் (கோல்டன் பூட்)', sortOrder: 'desc', featuredBadge: 'Golden Boot' },
      { key: 'assists', label: 'Most Assists', labelTa: 'அதிக அசிஸ்ட்கள்', sortOrder: 'desc' },
      { key: 'goalInvolvements', label: 'Most Goal Involvements', labelTa: 'கோல் பங்களிப்புகள்', sortOrder: 'desc' },
      { key: 'cleanSheets', label: 'Most Clean Sheets', labelTa: 'க்ளீன் ஷீட்கள்', sortOrder: 'desc' },
      { key: 'saves', label: 'Most Saves', labelTa: 'அதிக கோல் தடுப்புகள்', sortOrder: 'desc' },
      { key: 'yellowCards', label: 'Yellow Cards (Discipline)', labelTa: 'மஞ்சள் அட்டைகள்', sortOrder: 'desc' },
      { key: 'redCards', label: 'Red Cards (Discipline)', labelTa: 'சிவப்பு அட்டைகள்', sortOrder: 'desc' },
      { key: 'fastestGoalMinute', label: 'Fastest Goal (Minute)', labelTa: 'அதிவேக கோல்', sortOrder: 'asc' },
      { key: 'hatTricks', label: 'Most Hat-Tricks', labelTa: 'ஹாட்ரிக் கோல்கள்', sortOrder: 'desc' },
      { key: 'mvpCount', label: 'Most MVP Awards', labelTa: 'அதிக ஆட்டநாயகன் விருதுகள்', sortOrder: 'desc' },
    ],
    mvpFormula: [
      { statKey: 'goals', label: 'Goals', pointsPerUnit: 10 },
      { statKey: 'assists', label: 'Assists', pointsPerUnit: 6 },
      { statKey: 'saves', label: 'Goalkeeper saves', pointsPerUnit: 2 },
      { statKey: 'shotsOnTarget', label: 'Shots on target', pointsPerUnit: 1 },
      { statKey: 'yellowCards', label: 'Yellow cards', pointsPerUnit: -3 },
      { statKey: 'redCards', label: 'Red cards', pointsPerUnit: -8 },
    ],
    commentaryUnitEn: 'Every key event',
  },

  Badminton: {
    sport: 'Badminton',
    icon: '🏸',
    accentHex: '#0D9488',
    shortDescEn: 'Best of 3 / single-game to 21/30, BWF Singles/Doubles/Mixed draws',
    shortDescTa: '21 புள்ளி ஆட்டங்கள், ஒற்றையர் / இரட்டையர் பிரிவுகள்',
    categories: ['Open', 'School', 'College', 'Academy', 'Corporate', 'Singles', 'Doubles', 'Mixed Doubles', 'U-14', 'U-16', 'U-19'],
    squadLimits: { startersDefault: 2, minSquad: 1, maxSquad: 6, playersPerSideOptions: [1, 2] },
    standingsTieBreaker: 'RACKET_RATIO',
    stageTieBreakers: [
      { key: 'WIN_BY_2_CAP_30', label: 'Deuce Win by 2 (Cap at 30)', labelTa: '2 புள்ளி வித்தியாசம் (அதிகபட்சம் 30)' },
      { key: 'SUDDEN_DEATH_AT_29', label: 'Sudden Death at 29-all', labelTa: '29-29 சமநிலையில் அடுத்த புள்ளி வெற்றி' },
    ],
    defaultTieBreaker: 'WIN_BY_2_CAP_30',
    defaultStages: {
      LEAGUE: { unit: 'games_points', unitLabel: 'Games / Points', unitLabelTa: 'ஆட்டங்கள் / புள்ளிகள்', gamesCount: 3, pointsPerGame: 21, winBy: 2, pointCap: 30, playersPerSide: 2 },
      GROUP: { unit: 'games_points', unitLabel: 'Games / Points', unitLabelTa: 'ஆட்டங்கள் / புள்ளிகள்', gamesCount: 3, pointsPerGame: 21, winBy: 2, pointCap: 30, playersPerSide: 2 },
      ELIMINATOR: { unit: 'games_points', unitLabel: 'Games / Points', unitLabelTa: 'ஆட்டங்கள் / புள்ளிகள்', gamesCount: 1, pointsPerGame: 21, winBy: 2, pointCap: 30, playersPerSide: 2 },
      QUARTER_FINAL: { unit: 'games_points', unitLabel: 'Games / Points', unitLabelTa: 'ஆட்டங்கள் / புள்ளிகள்', gamesCount: 3, pointsPerGame: 21, winBy: 2, pointCap: 30, playersPerSide: 2 },
      SEMI_FINAL: { unit: 'games_points', unitLabel: 'Games / Points', unitLabelTa: 'ஆட்டங்கள் / புள்ளிகள்', gamesCount: 3, pointsPerGame: 21, winBy: 2, pointCap: 30, playersPerSide: 2 },
      FINAL: { unit: 'games_points', unitLabel: 'Games / Points', unitLabelTa: 'ஆட்டங்கள் / புள்ளிகள்', gamesCount: 3, pointsPerGame: 21, winBy: 2, pointCap: 30, playersPerSide: 2 },
    },
    baselineRules: [
      ...sharedAdminRules(
        'Badminton',
        'Valid category entries (Singles = 1 player, Doubles / Mixed = 2 players per side).',
        'ஒற்றையர் பிரிவிற்கு 1 வீரர், இரட்டையர் பிரிவிற்கு 2 வீரர்கள்.'
      ),
      {
        key: 'shuttles_rule',
        textEn: 'BWF service court rules apply; feather or approved nylon shuttles designated by committee.',
        textTa: 'BWF சர்வீஸ் விதிகள் பொருந்தும்; கமிட்டி வழங்கும் ஷட்டில் மட்டுமே அனுமதிக்கப்படும்.',
        defaultChecked: true,
      },
    ],
    statsDefinitions: [
      { key: 'wins', label: 'Most Wins', labelTa: 'அதிக வெற்றிகள்', sortOrder: 'desc' },
      { key: 'winPct', label: 'Best Win %', labelTa: 'வெற்றி சதவீதம்', sortOrder: 'desc', minQualificationField: 'matchesPlayed', minQualificationValue: 2, qualificationLabel: 'Min 2 matches' },
      { key: 'pointsWon', label: 'Most Points Won', labelTa: 'வென்ற புள்ளிகள்', sortOrder: 'desc' },
      { key: 'pointDiff', label: 'Best Point Difference', labelTa: 'சிறந்த புள்ளி வித்தியாசம்', sortOrder: 'desc' },
      { key: 'straightGameWins', label: 'Most Straight-Game Wins', labelTa: 'நேரடி 2-0 வெற்றிகள்', sortOrder: 'desc' },
      { key: 'biggestComebackWins', label: 'Biggest Comeback Wins', labelTa: 'சிறந்த மீள் வெற்றிகள்', sortOrder: 'desc' },
      { key: 'smashWinners', label: 'Most Smash Winners', labelTa: 'ஸ்மாஷ் வின்னர்கள்', sortOrder: 'desc' },
      { key: 'mvpCount', label: 'Most MVP Awards', labelTa: 'அதிக ஆட்டநாயகன் விருதுகள்', sortOrder: 'desc' },
    ],
    mvpFormula: [
      { statKey: 'pointsWon', label: 'Rally points won', pointsPerUnit: 1 },
      { statKey: 'aces', label: 'Service aces', pointsPerUnit: 3 },
      { statKey: 'winners', label: 'Smash / net winners', pointsPerUnit: 2 },
      { statKey: 'matchesWon', label: 'Match victory bonus', pointsPerUnit: 10 },
    ],
    commentaryUnitEn: 'Every rally',
  },

  Volleyball: {
    sport: 'Volleyball',
    icon: '🏐',
    accentHex: '#7C3AED',
    shortDescEn: 'Best of 3 / 5 sets to 25 (decider 15), rotations, Libero & set ratio',
    shortDescTa: '25 புள்ளி செட் முறை, லிபரோ மற்றும் செட் விகிதம்',
    categories: COMMON_CATEGORIES,
    squadLimits: { startersDefault: 6, minSquad: 6, maxSquad: 12, playersPerSideOptions: [2, 4, 6] },
    standingsTieBreaker: 'RACKET_RATIO',
    stageTieBreakers: [
      { key: 'WIN_BY_2_DECIDER_15', label: 'Win by 2 (Deciding Set to 15)', labelTa: '2 புள்ளி வித்தியாசம் (இறுதி செட் 15)' },
    ],
    defaultTieBreaker: 'WIN_BY_2_DECIDER_15',
    defaultStages: {
      LEAGUE: { unit: 'sets_points', unitLabel: 'Sets / Points', unitLabelTa: 'செட்கள் / புள்ளிகள்', setsCount: 3, pointsPerSet: 25, decidingSetPoints: 15, winBy: 2, playersPerSide: 6 },
      GROUP: { unit: 'sets_points', unitLabel: 'Sets / Points', unitLabelTa: 'செட்கள் / புள்ளிகள்', setsCount: 3, pointsPerSet: 25, decidingSetPoints: 15, winBy: 2, playersPerSide: 6 },
      ELIMINATOR: { unit: 'sets_points', unitLabel: 'Sets / Points', unitLabelTa: 'செட்கள் / புள்ளிகள்', setsCount: 3, pointsPerSet: 25, decidingSetPoints: 15, winBy: 2, playersPerSide: 6 },
      QUARTER_FINAL: { unit: 'sets_points', unitLabel: 'Sets / Points', unitLabelTa: 'செட்கள் / புள்ளிகள்', setsCount: 3, pointsPerSet: 25, decidingSetPoints: 15, winBy: 2, playersPerSide: 6 },
      SEMI_FINAL: { unit: 'sets_points', unitLabel: 'Sets / Points', unitLabelTa: 'செட்கள் / புள்ளிகள்', setsCount: 3, pointsPerSet: 25, decidingSetPoints: 15, winBy: 2, playersPerSide: 6 },
      FINAL: { unit: 'sets_points', unitLabel: 'Sets / Points', unitLabelTa: 'செட்கள் / புள்ளிகள்', setsCount: 5, pointsPerSet: 25, decidingSetPoints: 15, winBy: 2, playersPerSide: 6 },
    },
    baselineRules: [
      ...sharedAdminRules(
        'Volleyball',
        '6 starting rotation players on court (Z1–Z6) + optional Libero in contrasting jersey.',
        'களத்தில் 6 வீரர்கள் (Z1–Z6 சுழற்சி) மற்றும் விருப்ப லிபரோ வீரர்.'
      ),
      {
        key: 'rotation_net_touch',
        textEn: 'Clockwise rotation order Z1→Z6 enforced; net touch or foot fault awards point + serve.',
        textTa: 'சுழற்சி வரிசை மற்றும் நெட் டச் விதிகள் கண்டிப்பாக பின்பற்றப்படும்.',
        defaultChecked: true,
      },
    ],
    statsDefinitions: [
      { key: 'kills', label: 'Most Spike Points', labelTa: 'அதிக ஸ்பைக் புள்ளிகள்', sortOrder: 'desc' },
      { key: 'blocks', label: 'Most Block Points', labelTa: 'அதிக பிளாக் புள்ளிகள்', sortOrder: 'desc' },
      { key: 'aces', label: 'Most Aces', labelTa: 'அதிக ஏஸ் சர்வ்', sortOrder: 'desc' },
      { key: 'points', label: 'Most Total Points', labelTa: 'மொத்த புள்ளிகள்', sortOrder: 'desc' },
      { key: 'attackSuccessPct', label: 'Best Attack Success %', labelTa: 'சிறந்த அட்டாக் %', sortOrder: 'desc', minQualificationField: 'attempts', minQualificationValue: 8, qualificationLabel: 'Min 8 attempts' },
      { key: 'digs', label: 'Most Digs', labelTa: 'அதிக டிக்ஸ்', sortOrder: 'desc' },
      { key: 'assists', label: 'Most Setter Assists', labelTa: 'சிறந்த செட்டர் அசிஸ்ட்', sortOrder: 'desc' },
      { key: 'mvpCount', label: 'Most MVP Awards', labelTa: 'அதிக ஆட்டநாயகன் விருதுகள்', sortOrder: 'desc' },
    ],
    mvpFormula: [
      { statKey: 'kills', label: 'Spike kills', pointsPerUnit: 2 },
      { statKey: 'blocks', label: 'Kill blocks', pointsPerUnit: 3 },
      { statKey: 'aces', label: 'Service aces', pointsPerUnit: 3 },
      { statKey: 'digs', label: 'Saves / Digs', pointsPerUnit: 1.5 },
      { statKey: 'assists', label: 'Setter assists', pointsPerUnit: 1 },
    ],
    commentaryUnitEn: 'Every rally point',
  },

  Basketball: {
    sport: 'Basketball',
    icon: '🏀',
    accentHex: '#DC2626',
    shortDescEn: '4 quarters, shot clock, 5-foul limit, box score & overtime tie-breakers',
    shortDescTa: '4 கால்பகுதிகள், 5 பவுல் வரம்பு மற்றும் ஓவர் டைம்',
    categories: COMMON_CATEGORIES,
    squadLimits: { startersDefault: 5, minSquad: 3, maxSquad: 12, playersPerSideOptions: [3, 5] },
    standingsTieBreaker: 'POINTS_DIFF',
    stageTieBreakers: [
      { key: 'OVERTIME_5MIN', label: 'Overtime Period(s) (5 min)', labelTa: 'ஓவர் டைம் (5 நிமிடம்)' },
      { key: 'SUDDEN_DEATH_FT', label: 'Free-Throw Tiebreak (Local Rule)', labelTa: 'ஃப்ரீ த்ரோ டை-பிரேக்' },
    ],
    defaultTieBreaker: 'OVERTIME_5MIN',
    defaultStages: {
      LEAGUE: { unit: 'minutes_per_quarter', unitLabel: 'Minutes / quarter', unitLabelTa: 'நிமிடங்கள் / கால்பகுதி', quarters: 4, minutesPerQuarter: 8, shotClockSeconds: 24, playersPerSide: 5 },
      GROUP: { unit: 'minutes_per_quarter', unitLabel: 'Minutes / quarter', unitLabelTa: 'நிமிடங்கள் / கால்பகுதி', quarters: 4, minutesPerQuarter: 8, shotClockSeconds: 24, playersPerSide: 5 },
      ELIMINATOR: { unit: 'minutes_per_quarter', unitLabel: 'Minutes / quarter', unitLabelTa: 'நிமிடங்கள் / கால்பகுதி', quarters: 4, minutesPerQuarter: 8, shotClockSeconds: 24, playersPerSide: 5 },
      QUARTER_FINAL: { unit: 'minutes_per_quarter', unitLabel: 'Minutes / quarter', unitLabelTa: 'நிமிடங்கள் / கால்பகுதி', quarters: 4, minutesPerQuarter: 8, shotClockSeconds: 24, playersPerSide: 5 },
      SEMI_FINAL: { unit: 'minutes_per_quarter', unitLabel: 'Minutes / quarter', unitLabelTa: 'நிமிடங்கள் / கால்பகுதி', quarters: 4, minutesPerQuarter: 8, shotClockSeconds: 24, playersPerSide: 5 },
      FINAL: { unit: 'minutes_per_quarter', unitLabel: 'Minutes / quarter', unitLabelTa: 'நிமிடங்கள் / கால்பகுதி', quarters: 4, minutesPerQuarter: 10, shotClockSeconds: 24, playersPerSide: 5 },
    },
    baselineRules: [
      ...sharedAdminRules(
        'Basketball',
        '5 active court players (3 for 3x3) + up to 7 rolling bench substitutes.',
        'களத்தில் 5 வீரர்கள் மற்றும் 7 மாற்று வீரர்கள்.'
      ),
      {
        key: 'foul_out_rule',
        textEn: '5 personal fouls (or 2 technical fouls) disqualifies a player from the rest of the match.',
        textTa: '5 தனிநபர் பவுல் அல்லது 2 டெக்னிக்கல் பவுல் பெற்றால் போட்டியிலிருந்து வெளியேற்றப்படுவார்.',
        defaultChecked: true,
      },
    ],
    statsDefinitions: [
      { key: 'pts', label: 'Most Points', labelTa: 'அதிக புள்ளிகள்', sortOrder: 'desc' },
      { key: 'reb', label: 'Most Rebounds', labelTa: 'அதிக ரீபவுண்ட்கள்', sortOrder: 'desc' },
      { key: 'ast', label: 'Most Assists', labelTa: 'அதிக அசிஸ்ட்கள்', sortOrder: 'desc' },
      { key: 'stl', label: 'Most Steals', labelTa: 'அதிக ஸ்டீல்கள்', sortOrder: 'desc' },
      { key: 'blk', label: 'Most Blocks', labelTa: 'அதிக பிளாக்குகள்', sortOrder: 'desc' },
      { key: 'fg3m', label: 'Most 3-Pointers', labelTa: 'அதிக 3-புள்ளிகள்', sortOrder: 'desc' },
      { key: 'fgPct', label: 'Best FG%', labelTa: 'சிறந்த FG%', sortOrder: 'desc', minQualificationField: 'fga', minQualificationValue: 10, qualificationLabel: 'Min 10 FGA' },
      { key: 'fg3Pct', label: 'Best 3P%', labelTa: 'சிறந்த 3P%', sortOrder: 'desc', minQualificationField: 'fg3a', minQualificationValue: 5, qualificationLabel: 'Min 5 3PA' },
      { key: 'ftPct', label: 'Best FT%', labelTa: 'சிறந்த FT%', sortOrder: 'desc', minQualificationField: 'fta', minQualificationValue: 5, qualificationLabel: 'Min 5 FTA' },
      { key: 'doubleDoubles', label: 'Most Double-Doubles', labelTa: 'டபுள்-டபுள் சாதனைகள்', sortOrder: 'desc' },
      { key: 'highestGameScore', label: 'Highest Single-Game Score', labelTa: 'அதிகபட்ச தனிநபர் ஆட்ட புள்ளிகள்', sortOrder: 'desc' },
      { key: 'mvpCount', label: 'Most MVP Awards', labelTa: 'அதிக ஆட்டநாயகன் விருதுகள்', sortOrder: 'desc' },
    ],
    mvpFormula: [
      { statKey: 'pts', label: 'Points scored', pointsPerUnit: 1 },
      { statKey: 'reb', label: 'Rebounds', pointsPerUnit: 1.2 },
      { statKey: 'ast', label: 'Assists', pointsPerUnit: 1.5 },
      { statKey: 'stl', label: 'Steals', pointsPerUnit: 2.5 },
      { statKey: 'blk', label: 'Blocks', pointsPerUnit: 2.5 },
      { statKey: 'tov', label: 'Turnovers', pointsPerUnit: -1.5 },
    ],
    commentaryUnitEn: 'Every basket/foul',
  },
};

function buildGenericSportConfig(rawSport: string): TournamentSportDefinition {
  const cleanSport = rawSport.trim();
  const low = cleanSport.toLowerCase();
  const iconMap: Record<string, string> = {
    swimming: '🏊',
    aquatics: '🏊',
    athletics: '🏃',
    chess: '♟️',
    boxing: '🥊',
    hockey: '🏑',
    skating: '🛼',
    tennis: '🎾',
    silambam: '🥢',
    archery: '🏹',
  };
  const icon =
    Object.entries(iconMap).find(([k]) => low.includes(k))?.[1] || '🏅';

  const isAquaticsOrTrack = low.includes('swim') || low.includes('aquatic') || low.includes('athlet') || low.includes('skat');

  return {
    sport: cleanSport as TournamentSport,
    icon,
    accentHex: '#0284c7',
    shortDescEn: isAquaticsOrTrack
      ? `Heats, time trials, finals & podium standings for ${cleanSport}.`
      : `Official tournament brackets, match scores & stats for ${cleanSport}.`,
    shortDescTa: `${draftTamilText(cleanSport)} போட்டி சுற்றுகள், புள்ளிகள் & தரவரிசை.`,
    categories: COMMON_CATEGORIES,
    squadLimits: {
      startersDefault: isAquaticsOrTrack ? 1 : 5,
      minSquad: 1,
      maxSquad: 20,
    },
    standingsTieBreaker: 'POINTS_DIFF',
    stageTieBreakers: [
      { key: 'TIME_DECIDER', label: 'Head-to-Head / Photo Finish', labelTa: 'நேரடி முடிவு / டை பிரேக்கர்' },
      { key: 'PLAYOFF_ROUND', label: 'Decider Heat / Tie-Breaker Round', labelTa: 'தீர்வு சுற்று' },
    ],
    defaultTieBreaker: 'TIME_DECIDER',
    defaultStages: {
      LEAGUE: { unit: 'sets_points', unitLabel: 'Heats / Rounds', unitLabelTa: 'சுற்றுகள்', setsCount: 1, playersPerSide: isAquaticsOrTrack ? 1 : 5 },
      GROUP: { unit: 'sets_points', unitLabel: 'Heats / Rounds', unitLabelTa: 'சுற்றுகள்', setsCount: 1, playersPerSide: isAquaticsOrTrack ? 1 : 5 },
      ELIMINATOR: { unit: 'sets_points', unitLabel: 'Eliminator Heats', unitLabelTa: 'தகுதிச் சுற்று', setsCount: 1, playersPerSide: isAquaticsOrTrack ? 1 : 5 },
      QUARTER_FINAL: { unit: 'sets_points', unitLabel: 'Quarter-Final Rounds', unitLabelTa: 'காலிறுதி', setsCount: 1, playersPerSide: isAquaticsOrTrack ? 1 : 5 },
      SEMI_FINAL: { unit: 'sets_points', unitLabel: 'Semi-Final Rounds', unitLabelTa: 'அரையிறுதி', setsCount: 1, playersPerSide: isAquaticsOrTrack ? 1 : 5 },
      FINAL: { unit: 'sets_points', unitLabel: 'Championship Final', unitLabelTa: 'இறுதிப் போட்டி', setsCount: 1, playersPerSide: isAquaticsOrTrack ? 1 : 5 },
    },
    baselineRules: [
      {
        key: 'reporting_time',
        textEn: `All ${cleanSport} athletes/teams must report 20 minutes before scheduled start.`,
        textTa: `அனைத்து ${draftTamilText(cleanSport)} போட்டியாளர்களும் 20 நிமிடம் முன் ஆஜராக வேண்டும்.`,
        defaultChecked: true,
      },
      {
        key: 'age_id_proof',
        textEn: 'Valid school/athlete ID proof is mandatory for age-group events.',
        textTa: 'வயது பிரிவு போட்டிகளுக்கு அடையாள அட்டை கட்டாயம்.',
        defaultChecked: true,
      },
      {
        key: 'referee_final',
        textEn: 'Chief Referee / Judge official timing & result decision is final.',
        textTa: 'தலைமை நடுவரின் நேரம் மற்றும் தீர்ப்பே இறுதியானது.',
        defaultChecked: true,
      },
    ],
    statsDefinitions: isAquaticsOrTrack
      ? [
          { key: 'wins', label: 'Heat / Event Wins', labelTa: 'வெற்றிகள்', sortOrder: 'desc', featuredBadge: 'Gold Leader' },
          { key: 'points', label: 'Meet Championship Points', labelTa: 'சாம்பியன்ஷிப் புள்ளிகள்', sortOrder: 'desc' },
          { key: 'mvpCount', label: 'Most Best-Swimmer / MVP Awards', labelTa: 'சிறந்த வீரர் விருதுகள்', sortOrder: 'desc' },
        ]
      : [
          { key: 'wins', label: 'Match / Bout Wins', labelTa: 'வெற்றிகள்', sortOrder: 'desc', featuredBadge: 'Top Winner' },
          { key: 'points', label: 'Total Points Scored', labelTa: 'மொத்த புள்ளிகள்', sortOrder: 'desc' },
          { key: 'mvpCount', label: 'Most MVP Awards', labelTa: 'சிறந்த வீரர் விருதுகள்', sortOrder: 'desc' },
        ],
    mvpFormula: [
      { statKey: 'points', label: 'Points Earned', pointsPerUnit: 1 },
      { statKey: 'wins', label: 'Heat / Match Wins', pointsPerUnit: 10 },
    ],
    commentaryUnitEn: `Every ${cleanSport} round/result`,
  };
}

export function getTournamentSportConfig(sport?: string | null): TournamentSportDefinition {
  const raw = String(sport || '').trim();
  if (!raw) return TOURNAMENT_SPORT_CONFIGS['Cricket'];
  const key = TOURNAMENT_SPORTS.find(
    (s) => s.toLowerCase() === raw.toLowerCase()
  );
  if (key) return TOURNAMENT_SPORT_CONFIGS[key];
  return buildGenericSportConfig(raw);
}

export function computeMvpScore(
  sport: string,
  playerStats: Record<string, any>
): { score: number; breakdown: Array<{ label: string; value: number; weight: number; points: number }> } {
  const cfg = getTournamentSportConfig(sport);
  const breakdown: Array<{ label: string; value: number; weight: number; points: number }> = [];
  let total = 0;

  for (const rule of cfg.mvpFormula) {
    const rawVal = Number(playerStats?.[rule.statKey] ?? 0);
    if (!Number.isFinite(rawVal) || rawVal === 0) continue;
    const pts = Math.round(rawVal * rule.pointsPerUnit * 10) / 10;
    total += pts;
    breakdown.push({
      label: rule.label,
      value: rawVal,
      weight: rule.pointsPerUnit,
      points: pts,
    });
  }

  return {
    score: Math.round(total * 10) / 10,
    breakdown,
  };
}

const TAMIL_SPORTS_WORDS: Record<string, string> = {
  cricket: 'கிரிக்கெட்',
  kabaddi: 'கபடி',
  football: 'கால்பந்து',
  badminton: 'பேட்மிண்டன்',
  volleyball: 'வாலிபால்',
  basketball: 'கூடைப்பந்து',
  cup: 'கோப்பை',
  trophy: 'வெற்றிக் கோப்பை',
  championship: 'சாம்பியன்ஷிப்',
  tournament: 'போட்டித் தொடர்',
  league: 'லீக்',
  memorial: 'நினைவு',
  premier: 'பிரீமியர்',
  state: 'மாநில',
  district: 'மாவட்ட',
  chennai: 'சென்னை',
  madurai: 'மதுரை',
  coimbatore: 'கோயம்புத்தூர்',
  trichy: 'திருச்சி',
  salem: 'சேலம்',
  academy: 'அகாடமி',
  club: 'கிளப்',
  youth: 'இளையோர்',
  junior: 'ஜூனியர்',
  open: 'திறந்த நிலை',
  women: 'மகளிர்',
  girls: 'மகளிர்',
  school: 'பள்ளி',
  college: 'கல்லூரி',
  under: 'வயதுக்குட்பட்ட',
  overs: 'ஓவர்கள்',
  eliminator: 'எலிமினேட்டர்',
  eliminators: 'எலிமினேட்டர்கள்',
  quarter: 'கால் இறுதி',
  semi: 'அரை இறுதி',
  final: 'இறுதிப் போட்டி',
  finals: 'இறுதிப் போட்டி',
  teams: 'அணிகள்',
  team: 'அணி',
  entry: 'நுழைவு',
  winner: 'வெற்றியாளர்',
  winners: 'வெற்றியாளர்கள்',
  rising: 'எழுச்சி',
  super: 'சூப்பர்',
  kings: 'மன்னர்கள்',
  warriors: 'வீரர்கள்',
  stars: 'நட்சத்திரங்கள்',
  lions: 'சிங்கங்கள்',
  tigers: 'புலிகள்',
  royals: 'ராயல்ஸ்',
  pongal: 'பொங்கல்',
  summer: 'கோடைக்கால',
  winter: 'குளிர்கால',
  night: 'இரவு நேர',
  floodlight: 'மின்ஒளி',
};

function transliterateWordToTamil(word: string): string {
  const lower = word.toLowerCase();
  if (TAMIL_SPORTS_WORDS[lower]) return TAMIL_SPORTS_WORDS[lower];
  if (/^\d+$/.test(word)) return word;

  const vowelsInit: Record<string, string> = {
    aa: 'ஆ', a: 'அ', ii: 'ஈ', ee: 'ஈ', i: 'இ', uu: 'ஊ', oo: 'ஊ', u: 'உ',
    e: 'எ', ae: 'ஏ', ai: 'ஐ', o: 'ஒ', oa: 'ஓ', au: 'ஔ',
  };
  const vowelSigns: Record<string, string> = {
    aa: 'ா', a: '', ii: 'ீ', ee: 'ீ', i: 'ி', uu: 'ூ', oo: 'ூ', u: 'ு',
    e: 'ெ', ae: 'ே', ai: 'ை', o: 'ொ', oa: 'ோ', au: 'ௌ',
  };
  const consonants: Array<[string, string]> = [
    ['nth', 'ந்த'], ['ndh', 'ந்த'], ['ng', 'ங'], ['nj', 'ஞ'], ['sh', 'ஷ'], ['ch', 'ச'],
    ['th', 'த'], ['dh', 'த'], ['bh', 'ப'], ['gh', 'க'], ['kh', 'க'], ['ph', 'ப'],
    ['k', 'க'], ['g', 'க'], ['s', 'ச'], ['c', 'க'], ['j', 'ஜ'], ['t', 'ட'], ['d', 'ட'],
    ['n', 'ன'], ['p', 'ப'], ['b', 'ப'], ['m', 'ம'], ['y', 'ய'], ['r', 'ர'], ['l', 'ல'],
    ['v', 'வ'], ['w', 'வ'], ['z', 'ஸ'], ['h', 'ஹ'], ['f', 'ப'],
  ];

  let i = 0;
  let out = '';
  while (i < lower.length) {
    if (out.length === 0) {
      const vKey = Object.keys(vowelsInit).find((k) => lower.startsWith(k, i));
      if (vKey) {
        out += vowelsInit[vKey];
        i += vKey.length;
        continue;
      }
    }
    const cEntry = consonants.find(([lat]) => lower.startsWith(lat, i));
    if (cEntry) {
      const [lat, tam] = cEntry;
      i += lat.length;
      if (tam.length > 1) {
        out += tam;
        continue;
      }
      const vSignKey = Object.keys(vowelSigns).find((k) => lower.startsWith(k, i));
      if (vSignKey) {
        out += tam + vowelSigns[vSignKey];
        i += vSignKey.length;
      } else if (i < lower.length && /[bcdfghjklmnpqrstvwxyz]/.test(lower[i])) {
        out += `${tam}்`;
      } else {
        out += i >= lower.length ? `${tam}்` : tam;
      }
      continue;
    }
    const vKey = Object.keys(vowelsInit).find((k) => lower.startsWith(k, i));
    if (vKey) {
      out += vowelsInit[vKey];
      i += vKey.length;
      continue;
    }
    out += word[i];
    i += 1;
  }
  return out;
}

/**
 * Deterministic English -> Tamil translator/transliteration fallback for
 * tournament titles, team names, and format summaries (editable by creator).
 */
export function draftTamilText(englishText: string): string {
  const clean = String(englishText || '').trim();
  if (!clean) return '';
  return clean
    .split(/(\s+|[–—,:()/-]+)/)
    .map((token) => (/^[A-Za-z0-9]+$/.test(token) ? transliterateWordToTamil(token) : token))
    .join('');
}
