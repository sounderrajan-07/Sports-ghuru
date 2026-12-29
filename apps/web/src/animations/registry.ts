import type { AnimationBeat, AnimationCategory, AnimationEntry } from './types.js';
import {
  EXPECTED_CATEGORY_COUNTS,
  EXPECTED_REGISTRY_TOTAL,
  EXPECTED_SIGNATURE_SUBCOUNTS,
} from './types.js';

const STD_BEATS = (total: number): AnimationBeat[] => [
  { name: 'anticipation', startMs: 0, endMs: 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
  { name: 'impact', startMs: 320, endMs: 560, easing: 'cubic-bezier(0.2, 1.4, 0.3, 1)' },
  { name: 'settle', startMs: 560, endMs: Math.max(900, total - 350), easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
  { name: 'share', startMs: Math.max(900, total - 350), endMs: total, easing: 'ease-out' },
];

const CORE_SETTINGS = ['intensity', 'sound', 'haptics', 'reducedMotion', 'frequency', 'language'];

const mk = (
  partial: Omit<
    AnimationEntry,
    | 'beats'
    | 'settingsKeys'
    | 'skipBehaviour'
    | 'reducedMotionVariant'
    | 'hapticPattern'
    | 'sound'
    | 'sharePoster'
  > &
    Partial<
      Pick<
        AnimationEntry,
        | 'beats'
        | 'settingsKeys'
        | 'skipBehaviour'
        | 'reducedMotionVariant'
        | 'hapticPattern'
        | 'sound'
        | 'sharePoster'
      >
    >
): AnimationEntry => ({
  beats: partial.beats ?? STD_BEATS(partial.durationMs),
  settingsKeys: partial.settingsKeys ?? CORE_SETTINGS,
  sound: partial.sound ?? 'none',
  hapticPattern: partial.hapticPattern ?? [30],
  skipBehaviour: partial.skipBehaviour ?? 'tap-to-skip <300ms (scorer -> settle, public -> exit)',
  reducedMotionVariant: partial.reducedMotionVariant ?? 'Calm fade + static hero card, no shake/particles',
  sharePoster: partial.sharePoster ?? true,
  ...partial,
});

// ==================== 1. core.cricket (5) ====================
const CORE_CRICKET: AnimationEntry[] = [
  mk({ id: 'core.cricket.six', nameEN: 'Six', nameTA: 'ஆறு!', category: 'core.cricket', sport: 'Cricket', triggerEvent: 'BALL_RUNS_6', durationMs: 2400, heroObject: 'red leather cricket ball with seam stitching & launch arc', colours: ['#ffd60a', '#ff8a00'], sound: 'sting', hapticPattern: [30, 40, 70], priority: 'core', queuePolicy: 'replace', posterTemplate: 'moment-six', status: 'verified', acceptanceProof: 'recording' }),
  mk({ id: 'core.cricket.four', nameEN: 'Four', nameTA: 'நான்கு!', category: 'core.cricket', sport: 'Cricket', triggerEvent: 'BALL_RUNS_4', durationMs: 1900, heroObject: 'cricket ball racing across turf to boundary rope', colours: ['#00e5a0', '#22d3ee'], sound: 'sting', hapticPattern: [25], priority: 'major', queuePolicy: 'queue', posterTemplate: 'moment-four', status: 'wired', acceptanceProof: 'recording' }),
  mk({ id: 'core.cricket.wicket', nameEN: 'Wicket', nameTA: 'விக்கெட்!', category: 'core.cricket', sport: 'Cricket', triggerEvent: 'BALL_WICKET', durationMs: 2400, heroObject: 'wooden stumps shatter & bails fly', colours: ['#ff5a2e', '#ff8a00'], sound: 'sting', hapticPattern: [55, 35, 85], priority: 'core', queuePolicy: 'replace', posterTemplate: 'moment-wicket', status: 'wired', acceptanceProof: 'recording' }),
  mk({ id: 'core.cricket.fifty', nameEN: 'Fifty', nameTA: 'அரைசதம்!', category: 'core.cricket', sport: 'Cricket', triggerEvent: 'BATTER_CROSSES_50', durationMs: 2600, heroObject: 'gold milestone bat raise & stat count-up', colours: ['#ffc21c', '#ffe45c'], sound: 'sting', hapticPattern: [40, 50, 90], priority: 'core', queuePolicy: 'merge', posterTemplate: 'milestone-50', status: 'wired', acceptanceProof: 'recording' }),
  mk({ id: 'core.cricket.coin-toss', nameEN: 'Coin Toss Ceremony', nameTA: 'டாஸ் சடங்கு', category: 'core.cricket', sport: 'Cricket', triggerEvent: 'TOSS_FLIP', durationMs: 4800, heroObject: '3D gold crown / navy ball metallic toss coin', colours: ['#ffd60a', '#07122b'], sound: 'sting', hapticPattern: [25, 40, 25], priority: 'core', queuePolicy: 'replace', posterTemplate: 'toss-result', status: 'verified', acceptanceProof: 'poster-file' }),
];

// ==================== 2. sport.moment (33 = 11 × 3) ====================
const SPORT_MOMENTS: AnimationEntry[] = (
  [
    ['kabaddi', 'Kabaddi', 'super-raid', 'Super Raid', 'சூப்பர் ரெய்டு!', 'SUPER_RAID', 'raider dash across midline', '#ffb300', '#ff8a00', 'wired'],
    ['kabaddi', 'Kabaddi', 'super-tackle', 'Super Tackle', 'சூப்பர் டேக்கிள்!', 'SUPER_TACKLE', 'defenders swarm tackle', '#ff5a2e', '#ff8a00', 'wired'],
    ['kabaddi', 'Kabaddi', 'all-out', 'All Out', 'ஆல் அவுட்!', 'ALL_OUT', 'kabaddi mat team wipe & return', '#ffd60a', '#00e5a0', 'wired'],
    ['football', 'Football', 'goal', 'Goal', 'கோல்!', 'GOAL', 'football net bulge & strike', '#00e5a0', '#22d3ee', 'wired'],
    ['football', 'Football', 'hat-trick', 'Hat-trick', 'ஹாட்-ட்ரிக்!', 'HATTRICK', 'three shaded footballs dropping', '#ffc21c', '#00e5a0', 'wired'],
    ['football', 'Football', 'saved', 'Saved', 'தடுப்பு!', 'SAVE', 'keeper full-stretch glove block', '#22d3ee', '#38bdf8', 'wired'],
    ['badminton', 'Badminton', 'smash', 'Smash', 'ஸ்மாஷ்!', 'SMASH', 'feathered shuttle streak & floor ring', '#22d3ee', '#34d399', 'wired'],
    ['badminton', 'Badminton', 'match-point', 'Match Point', 'மேட்ச் பாயிண்ட்!', 'MATCH_POINT', 'tension court pulse', '#ffd60a', '#22d3ee', 'wired'],
    ['badminton', 'Badminton', 'comeback', 'Comeback', 'மீண்டு வருகை!', 'COMEBACK_WIN', 'deficit bars flip arc', '#00e5a0', '#ffd60a', 'wired'],
    ['volleyball', 'Volleyball', 'super-spike', 'Super Spike', 'சூப்பர் ஸ்பைக்!', 'ATTACK_KILL', 'volleyball crater impact', '#a78bfa', '#22d3ee', 'wired'],
    ['volleyball', 'Volleyball', 'ace', 'Ace', 'ஏஸ்!', 'ACE', 'untouched serve streak', '#ffd60a', '#a78bfa', 'wired'],
    ['volleyball', 'Volleyball', 'block', 'Block', 'பிளாக்!', 'BLOCK', 'wall of hands net rebound', '#ff5a2e', '#a78bfa', 'wired'],
    ['basketball', 'Basketball', 'slam-dunk', 'Slam Dunk', 'ஸ்லாம் டங்க்!', 'SLAM_DUNK', 'basketball rim shake & glass glow', '#ff5a2e', '#ffd60a', 'built'],
    ['basketball', 'Basketball', 'three-pointer', '3-Pointer', '3-பாயிண்டர்!', 'THREE_POINTER', 'high arc trail & net swish', '#22d3ee', '#ff5a2e', 'wired'],
    ['basketball', 'Basketball', 'buzzer-beater', 'Buzzer Beater', 'பஸர் பீட்டர்!', 'BUZZER_BEATER', '3-2-1 game clock buzzer release', '#ffd60a', '#ff5a2e', 'wired'],
    ['tennis', 'Tennis', 'ace', 'Ace', 'ஏஸ்!', 'ACE', 'optic tennis ball serve streak', '#a3e635', '#ffd60a', 'wired'],
    ['tennis', 'Tennis', 'break', 'Break', 'பிரேக்!', 'BREAK', 'momentum flip bar', '#00e5a0', '#a3e635', 'wired'],
    ['tennis', 'Tennis', 'match-point', 'Match Point', 'மேட்ச் பாயிண்ட்!', 'MATCH_POINT', 'championship tension pulse', '#ffd60a', '#a3e635', 'wired'],
    ['tabletennis', 'Table Tennis', 'smash', 'Smash', 'ஸ்மாஷ்!', 'SMASH', 'paddle blur & table bounce ring', '#f472b6', '#22d3ee', 'wired'],
    ['tabletennis', 'Table Tennis', 'deuce', 'Deuce', 'டியூஸ்!', 'DEUCE', 'seesaw scoreboard tension', '#ffd60a', '#f472b6', 'wired'],
    ['tabletennis', 'Table Tennis', 'match-point', 'Match Point', 'மேட்ச் பாயிண்ட்!', 'MATCH_POINT', 'paddle raise final slam', '#f472b6', '#ffd60a', 'wired'],
    ['hockey', 'Hockey', 'goal', 'Goal', 'கோல்!', 'FIELD_GOAL', 'hockey stick strike & net ripple', '#38bdf8', '#00e5a0', 'wired'],
    ['hockey', 'Hockey', 'hat-trick', 'Hat-trick', 'ஹாட்-ட்ரிக்!', 'HATTRICK', 'three hockey balls gold third', '#ffc21c', '#38bdf8', 'wired'],
    ['hockey', 'Hockey', 'saved', 'Saved', 'தடுப்பு!', 'SAVE', 'keeper pads deflection', '#38bdf8', '#22d3ee', 'wired'],
    ['athletics', 'Athletics', 'gold', 'Gold', 'தங்கம்!', 'TRACK_RESULT', 'finish tape break & gold medal drop', '#facc15', '#ff8a00', 'wired'],
    ['athletics', 'Athletics', 'new-record', 'New Record', 'புதிய சாதனை!', 'MEET_RECORD', 'timing board shatter & time slam', '#ffd60a', '#22d3ee', 'wired'],
    ['athletics', 'Athletics', 'photo-finish', 'Photo Finish', 'போட்டோ ஃபினிஷ்!', 'preview-only', 'split-screen freeze margin bar', '#22d3ee', '#facc15', 'built'],
    ['swimming', 'Swimming', 'gold', 'Gold', 'தங்கம்!', 'SWIM_RESULT', 'wall touch & lane lights burst', '#22d3ee', '#ffd60a', 'wired'],
    ['swimming', 'Swimming', 'new-record', 'New Record', 'புதிய சாதனை!', 'CLAIM_RECORD', 'record pace line crossed', '#00e5a0', '#22d3ee', 'wired'],
    ['swimming', 'Swimming', 'final-touch', 'Final Touch', 'இறுதித் தொடுகை!', 'preview-only', 'fingertip pad 0.01s margin', '#22d3ee', '#38bdf8', 'built'],
    ['chess', 'Chess', 'checkmate', 'Checkmate', 'செக்மேட்!', 'CHECKMATE', 'carved king topples on glowing board', '#e7e5e4', '#ffd60a', 'wired'],
    ['chess', 'Chess', 'check', 'Check', 'செக்!', 'CHECK', 'king ring pulse & attacker spotlight', '#ff5a2e', '#e7e5e4', 'wired'],
    ['chess', 'Chess', 'brilliant-move', 'Brilliant Move', 'அற்புத நகர்வு!', 'preview-only', 'chess knight hop arc & spark trail', '#22d3ee', '#ffd60a', 'built'],
  ] as const
).map(([spKey, sport, slug, nameEN, nameTA, triggerEvent, heroObject, c1, c2, status]) =>
  mk({
    id: `sport.moment.${spKey}.${slug}`,
    nameEN,
    nameTA,
    category: 'sport.moment',
    sport,
    triggerEvent,
    durationMs: 2200,
    heroObject,
    colours: [c1, c2],
    priority: slug === 'all-out' || slug === 'hat-trick' || slug === 'checkmate' ? 'core' : 'major',
    queuePolicy: 'queue',
    posterTemplate: `moment-${spKey}-${slug}`,
    status,
    acceptanceProof: 'recording',
  })
);

// ==================== 3. after.match (3) ====================
const AFTER_MATCH: AnimationEntry[] = [
  mk({ id: 'after.match.match-win', nameEN: 'Match Win Trophy', nameTA: 'வெற்றி!', category: 'after.match', sport: 'All', triggerEvent: 'MATCH_COMPLETED', durationMs: 3200, heroObject: 'trophy drop & winner team slam', colours: ['#ffd60a', '#10b981'], sound: 'sting', hapticPattern: [40, 60, 100], priority: 'core', queuePolicy: 'replace', posterTemplate: 'scorecard-result', status: 'wired', acceptanceProof: 'recording' }),
  mk({ id: 'after.match.mvp-reveal', nameEN: 'MVP Reveal', nameTA: 'சிறந்த வீரர்!', category: 'after.match', sport: 'All', triggerEvent: 'MVP_ANNOUNCED', durationMs: 3000, heroObject: 'gold crown drop & line-by-line MVP points', colours: ['#ffc21c', '#060b19'], sound: 'sting', priority: 'core', queuePolicy: 'queue', posterTemplate: 'mvp-card', status: 'built', acceptanceProof: 'poster-file' }),
  mk({ id: 'after.match.scorecard-poster', nameEN: 'Scorecard Poster Reveal', nameTA: 'ஸ்கோர்கார்டு போஸ்டர்', category: 'after.match', sport: 'All', triggerEvent: 'POSTER_GENERATED', durationMs: 2000, heroObject: 'full-canvas 1080×1350 scorecard sheet', colours: ['#2563eb', '#ffd60a'], priority: 'major', queuePolicy: 'queue', posterTemplate: 'scorecard-portrait', status: 'built', acceptanceProof: 'poster-file' }),
];

// ==================== 4. signature (74: Cricket 18, Kabaddi 9, Football 9, Racket 9, Court 10, Speed 5, Chess 3, Fans 11) ====================
type SigTuple = [string, AnimationEntry['signatureSubcategory'], string, string, string, string, 'wired' | 'built'];
const SIG_TUPLES: SigTuple[] = [
  // Cricket (18)
  ['speed-ball-intro', 'Cricket', 'Speed Ball Intro', 'லோகோ வருகை', 'MATCH_INTRO_START', 'red leather cricket ball with seam & crown badge', 'wired'],
  ['century', 'Cricket', 'Century', 'சதம்!', 'HUNDRED', 'gold century crest & bat raise', 'wired'],
  ['hat-trick', 'Cricket', 'Hat-trick', 'ஹாட்-ட்ரிக்!', 'HAT_TRICK', 'three seamed cricket balls (never baseballs)', 'wired'],
  ['super-over', 'Cricket', 'Super Over', 'சூப்பர் ஓவர்!', 'SUPER_OVER_START', 'electric super over banner slam', 'wired'],
  ['five-wicket-haul', 'Cricket', '5-Wicket Haul', '5 விக்கெட் ஹால்!', 'FIVE_WICKET', '5 stumps & bowling figures burst', 'wired'],
  ['three-wicket-haul', 'Cricket', '3-Wicket Haul', '3 விக்கெட் ஹால்!', 'WICKETS_REACH_3', '3 flying bails crest', 'wired'],
  ['orange-cap', 'Cricket', 'Orange Cap', 'ஆரஞ்சு கேப்', 'ORANGE_CAP_LEAD_CHANGE', '3D orange cap drop & runs lead', 'wired'],
  ['purple-cap', 'Cricket', 'Purple Cap', 'பர்பிள் கேப்', 'PURPLE_CAP_LEAD_CHANGE', '3D purple cap drop & wickets lead', 'wired'],
  ['fastest-fifty', 'Cricket', 'Fastest Fifty', 'வேகமான அரைசதம்', 'preview-only', 'stopwatch lightning bat streak', 'built'],
  ['six-sixes', 'Cricket', 'Six Sixes', '6 சிக்ஸர்கள்!', 'SIX_SIXES_IN_OVER', '6 glowing ball orbit ring', 'wired'],
  ['maiden-over', 'Cricket', 'Maiden Over', 'மெய்டன் ஓவர்', 'MAIDEN_OVER', '6 zero-dot shield ring', 'wired'],
  ['super-catch', 'Cricket', 'Super Catch', 'சூப்பர் கேட்ச்', 'preview-only', 'diving glove arc catch', 'built'],
  ['direct-hit', 'Cricket', 'Direct Hit', 'டைரக்ட் ஹிட்!', 'preview-only', 'single-stump pinpoint shatter', 'built'],
  ['yorker', 'Cricket', 'Yorker', 'யார்க்கர்!', 'preview-only', 'toe-crushing base-of-stumps strike', 'built'],
  ['100-partnership', 'Cricket', '100 Partnership', '100 ரன் கூட்டணி', 'PARTNERSHIP_100', 'dual-batter clash badge', 'wired'],
  ['debut-cap', 'Cricket', 'Debut Cap', 'அறிமுக தொப்பி', 'FIRST_RECORDED_MATCH', 'ceremonial cap drop', 'wired'],
  ['fair-play', 'Cricket', 'Fair Play', 'நியாயமான ஆட்டம்', 'ORGANISER_FAIR_PLAY', 'emerald handshake crest', 'wired'],
  ['ice-finisher', 'Cricket', 'Ice Finisher', 'கூல் ஃபினிஷர்', 'preview-only', 'frost aura final-over finisher', 'built'],
  // Kabaddi (9)
  ['super-10', 'Kabaddi', 'Super 10', 'சூப்பர் 10', 'KABADDI_RAID_PTS_10', '10-point raid crown badge', 'wired'],
  ['high-5', 'Kabaddi', 'High 5', 'ஹை 5', 'KABADDI_TACKLE_PTS_5', '5-tackle defender shield', 'wired'],
  ['all-out', 'Kabaddi', 'All Out', 'ஆல் அவுட்!', 'ALL_OUT', 'team wipe & +2 bonus slam', 'wired'],
  ['super-tackle', 'Kabaddi', 'Super Tackle', 'சூப்பர் டேக்கிள்!', 'SUPER_TACKLE', 'defender lock +2 slam', 'wired'],
  ['do-or-die', 'Kabaddi', 'Do-or-Die', 'டூ ஆர் டை!', 'DO_OR_DIE_RAID', 'crimson pulse pressure ring', 'wired'],
  ['bonus-point', 'Kabaddi', 'Bonus Point', 'போனஸ் புள்ளி', 'BONUS_POINT', 'bonus line foot-touch spark', 'wired'],
  ['ankle-hold', 'Kabaddi', 'Ankle Hold', 'ஆங்கிள் ஹோல்ட்', 'preview-only', 'defender grip shockwave', 'built'],
  ['raid-master', 'Kabaddi', 'Raid Master', 'ரெய்டு மாஸ்டர்', 'preview-only', 'raider streak badge', 'built'],
  ['defence-wall', 'Kabaddi', 'Defence Wall', 'பாதுகாப்பு சுவர்', 'preview-only', 'iron wall shield', 'built'],
  // Football (9)
  ['golden-boot', 'Football', 'Golden Boot', 'கோல்டன் பூட்', 'TOP_SCORER_LEAD_CHANGE', 'metallic golden boot drop', 'wired'],
  ['clean-sheet', 'Football', 'Clean Sheet', 'க்ளீன் ஷீட்', 'CLEAN_SHEET_FULL_TIME', 'zero-conceded emerald shield', 'wired'],
  ['bicycle-kick', 'Football', 'Bicycle Kick', 'பைசைக்கிள் கிக்', 'preview-only', 'overhead arc strike', 'built'],
  ['penalty-hero', 'Football', 'Penalty Hero', 'பெனால்டி ஹீரோ', 'preview-only', 'keeper spot-kick dive', 'built'],
  ['free-kick', 'Football', 'Free Kick', 'ஃப்ரீ கிக்', 'preview-only', 'curling wall-beater arc', 'built'],
  ['assist-king', 'Football', 'Assist King', 'அசிஸ்ட் கிங்', 'preview-only', 'passing lane spark trail', 'built'],
  ['90-plus-winner', 'Football', '90+ Winner', '90+ வெற்றி கோல்', 'preview-only', 'stoppage-time clock shatter', 'built'],
  ['derby-day', 'Football', 'Derby Day', 'டெர்பி டே', 'preview-only', 'rivalry fire-vs-ice clash', 'built'],
  ['golden-glove', 'Football', 'Golden Glove', 'கோல்டன் கிளவ்', 'preview-only', 'metallic golden glove crest', 'built'],
  // Racket (9)
  ['match-point', 'Racket', 'Match Point', 'மேட்ச் பாயிண்ட்', 'MATCH_POINT', 'championship pulse slam', 'wired'],
  ['smash-king', 'Racket', 'Smash King', 'ஸ்மாஷ் கிங்', 'preview-only', '400 km/h shuttle streak', 'built'],
  ['rally-master', 'Racket', 'Rally Master', 'ரேலி மாஸ்டர்', 'preview-only', 'endless rally arc ring', 'built'],
  ['game-point', 'Racket', 'Game Point', 'கேம் பாயிண்ட்', 'preview-only', 'scoreboard pulse', 'built'],
  ['ace-machine', 'Racket', 'Ace Machine', 'ஏஸ் மெஷின்', 'preview-only', 'serve streak burst', 'built'],
  ['break-back', 'Racket', 'Break Back', 'பிரேக் பேக்', 'preview-only', 'momentum reversal sweep', 'built'],
  ['tiebreak', 'Racket', 'Tiebreak', 'டைபிரேக்', 'preview-only', 'split tension frame', 'built'],
  ['spin-master', 'Racket', 'Spin Master', 'ஸ்பின் மாஸ்டர்', 'preview-only', 'curved top-spin trail', 'built'],
  ['deuce-king', 'Racket', 'Deuce King', 'டியூஸ் கிங்', 'preview-only', 'advantage seesaw ring', 'built'],
  // Court (10)
  ['monster-block', 'Court', 'Monster Block', 'மான்ஸ்டர் பிளாக்', 'preview-only', 'hand-wall net rebound', 'built'],
  ['ace-streak', 'Court', 'Ace Streak', 'ஏஸ் ஸ்ட்ரீக்', 'preview-only', 'triple serve streak', 'built'],
  ['set-point', 'Court', 'Set Point', 'செட் பாயிண்ட்', 'preview-only', 'set-closing glow pulse', 'built'],
  ['triple-double', 'Court', 'Triple Double', 'டிரிபிள் டபுள்', 'BASKETBALL_TRIPLE_DOUBLE', '3-ring stat count-up', 'wired'],
  ['clutch-shot', 'Court', 'Clutch Shot', 'கிளட்ச் ஷாட்', 'preview-only', 'ice-veins late jumper', 'built'],
  ['alley-oop', 'Court', 'Alley-Oop', 'ஆலி-ஊப்', 'preview-only', 'lob arc rim slam', 'built'],
  ['season-mvp', 'Court', 'Season MVP', 'சீசன் MVP', 'preview-only', 'trophy & gold crown orbit', 'built'],
  ['penalty-corner', 'Court', 'Penalty Corner', 'பெனால்டி கார்னர்', 'preview-only', 'drag-flick hockey strike', 'built'],
  ['stick-wizard', 'Court', 'Stick Wizard', 'ஸ்டிக் விசார்ட்', 'preview-only', 'dribble stick spark arc', 'built'],
  ['wall-keeper', 'Court', 'Wall Keeper', 'வால் கீப்பர்', 'preview-only', 'pad-wall save shield', 'built'],
  // Speed (5)
  ['gold-rush', 'Speed', 'Gold Rush', 'தங்க வேட்டை', 'preview-only', 'podium medal rain', 'built'],
  ['personal-best', 'Speed', 'Personal Best', 'சொந்த சாதனை', 'PB_UPDATED', 'PB split shatter badge', 'wired'],
  ['javelin-king', 'Speed', 'Javelin King', 'ஈட்டி எறிதல் மன்னன்', 'preview-only', 'javelin parabolic flight arc', 'built'],
  ['splash-gold', 'Speed', 'Splash Gold', 'தங்க நீச்சல்', 'preview-only', 'lane splash gold wall-touch', 'built'],
  ['butterfly', 'Speed', 'Butterfly', 'பட்டர்ஃப்ளை', 'preview-only', 'twin-wave water burst', 'built'],
  // Chess (3)
  ['checkmate', 'Chess', 'Checkmate', 'செக்மேட்!', 'CHECKMATE', 'toppling king board glow', 'wired'],
  ['brilliant-move', 'Chess', 'Brilliant Move', 'அற்புத நகர்வு', 'preview-only', 'knight hop spark trail', 'built'],
  ['blitz-king', 'Chess', 'Blitz King', 'பிளிட்ஸ் கிங்', 'preview-only', 'dual-clock speed slam', 'built'],
  // Fans (11)
  ['on-fire', 'Fans', 'On Fire', 'தீ பிடிச்சிருக்கு!', 'HOT_STREAK_3', 'energy flames AROUND avatar (face clear)', 'wired'],
  ['level-up', 'Fans', 'Level Up', 'நிலை உயர்வு!', 'XP_LEVEL_UP', 'XP bar burst & badge unlock', 'wired'],
  ['mvp-crown', 'Fans', 'MVP Crown', 'கிரீடம் வருகை', 'MVP_ANNOUNCED', 'gold crown drop on hero', 'wired'],
  ['follow-burst', 'Fans', 'Follow Burst', 'ரசிகர் அன்பு', 'FOLLOWER_MILESTONE', 'heart & star burst', 'wired'],
  ['trophy-lift', 'Fans', 'Trophy Lift', 'சாம்பியன் தருணம்', 'MATCH_WIN', 'raised championship trophy', 'wired'],
  ['comeback', 'Fans', 'Comeback', 'மீண்டு வருகை!', 'COMEBACK_WIN', 'rising comeback arc', 'wired'],
  ['fan-wave', 'Fans', 'Fan Wave', 'ரசிகர் அலை', 'preview-only', 'stadium wave sweep', 'built'],
  ['record-broken', 'Fans', 'Record Broken', 'சாதனை முறியடிப்பு', 'OFFICIAL_RECORD_BROKEN', 'record glass shatter', 'wired'],
  ['countdown-go', 'Fans', 'Countdown 3-2-1 GO', 'கவுண்ட்டவுன் 3-2-1', 'ORGANISER_COUNTDOWN', 'big numeral slam sequence', 'wired'],
  ['10-win-streak', 'Fans', '10-Win Streak', '10 தொடர் வெற்றிகள்', 'WIN_STREAK_10', 'gold 10-shield chain', 'wired'],
  ['dream-team', 'Fans', 'Dream Team', 'கனவு அணி', 'ORGANISER_DREAM_TEAM', 'XI formation card fan-out', 'wired'],
];

const SIGNATURES: AnimationEntry[] = SIG_TUPLES.map(([slug, sub, nameEN, nameTA, triggerEvent, heroObject, status]) =>
  mk({
    id: `signature.${sub!.toLowerCase()}.${slug}`,
    nameEN,
    nameTA,
    category: 'signature',
    signatureSubcategory: sub,
    sport: sub!,
    triggerEvent,
    durationMs: 2100,
    heroObject,
    colours: ['#ffd60a', '#22d3ee'],
    priority: 'minor',
    queuePolicy: 'drop-if-busy',
    status,
    acceptanceProof: 'recording',
  })
);

// ==================== 5. clock (7) ====================
const CLOCKS: AnimationEntry[] = [
  mk({ id: 'clock.kabaddi-raid', nameEN: 'Kabaddi Raider Clock', nameTA: 'கபடி ரெய்டு கடிகாரம்', category: 'clock', sport: 'Kabaddi', triggerEvent: 'CLOCK_RAID_START', durationMs: 30000, heroObject: '30s circular raid ring + last-5s pulse', colours: ['#ff8a00', '#ef4444'], sound: 'buzzer', priority: 'core', queuePolicy: 'replace', sharePoster: false, status: 'wired', acceptanceProof: 'recording' }),
  mk({ id: 'clock.football', nameEN: 'Football Match Clock', nameTA: 'கால்பந்து கடிகாரம்', category: 'clock', sport: 'Football', triggerEvent: 'CLOCK_MATCH_START', durationMs: 2700000, heroObject: 'halves + added-time board', colours: ['#00e5a0', '#0b152b'], sound: 'whistle', priority: 'core', queuePolicy: 'replace', sharePoster: false, status: 'wired', acceptanceProof: 'recording' }),
  mk({ id: 'clock.athletics', nameEN: 'Athletics Start Clock', nameTA: 'தடகள கடிகாரம்', category: 'clock', sport: 'Athletics', triggerEvent: 'preview-only', durationMs: 12000, heroObject: 'on-your-marks/set/gun + record ghost', colours: ['#facc15', '#22d3ee'], sound: 'gun', priority: 'major', queuePolicy: 'replace', sharePoster: false, status: 'built', acceptanceProof: 'recording' }),
  mk({ id: 'clock.basketball-shot', nameEN: 'Basketball Shot Clock', nameTA: 'கூடைப்பந்து 24s கடிகாரம்', category: 'clock', sport: 'Basketball', triggerEvent: 'CLOCK_SHOT_START', durationMs: 24000, heroObject: '24s/14s reset ring & buzzer', colours: ['#ff5a2e', '#ffd60a'], sound: 'buzzer', priority: 'core', queuePolicy: 'replace', sharePoster: false, status: 'wired', acceptanceProof: 'recording' }),
  mk({ id: 'clock.chess', nameEN: 'Chess Dual Clock', nameTA: 'செஸ் கடிகாரம்', category: 'clock', sport: 'Chess', triggerEvent: 'preview-only', durationMs: 300000, heroObject: 'two tap pads + increment + flag fall', colours: ['#e7e5e4', '#0b152b'], sound: 'none', priority: 'core', queuePolicy: 'replace', sharePoster: false, status: 'built', acceptanceProof: 'recording' }),
  mk({ id: 'clock.cricket-chase', nameEN: 'Cricket Chase & DRS Clock', nameTA: 'கிரிக்கெட் சேஸ் & DRS', category: 'clock', sport: 'Cricket', triggerEvent: 'preview-only', durationMs: 15000, heroObject: 'CRR/RRR/projected + 15s DRS ring', colours: ['#ffd60a', '#10b981'], sound: 'buzzer', priority: 'major', queuePolicy: 'replace', sharePoster: false, status: 'built', acceptanceProof: 'recording' }),
  mk({ id: 'clock.tennis-plus', nameEN: 'Tennis+ Serve & Interval', nameTA: 'டென்னிஸ்+ கடிகாரம்', category: 'clock', sport: 'Tennis', triggerEvent: 'preview-only', durationMs: 25000, heroObject: '25s serve + 60s badminton + 15m hockey', colours: ['#a3e635', '#22d3ee'], sound: 'whistle', priority: 'major', queuePolicy: 'replace', sharePoster: false, status: 'built', acceptanceProof: 'recording' }),
];

// ==================== 6. attention (10) ====================
const ATTENTION: AnimationEntry[] = [
  mk({ id: 'attention.walkout-entrance', nameEN: 'Walkout Entrance', nameTA: 'நாயகன் வருகை', category: 'attention', sport: 'All', triggerEvent: 'preview-only', durationMs: 3000, heroObject: 'smoke, light beams, star avatar reveal', colours: ['#ffd60a', '#22d3ee'], priority: 'major', queuePolicy: 'replace', status: 'built', acceptanceProof: 'recording' }),
  mk({ id: 'attention.whatsapp-status-maker', nameEN: 'WhatsApp Status Maker', nameTA: 'ஸ்டேட்டஸ் போஸ்டர்', category: 'attention', sport: 'All', triggerEvent: 'preview-only', durationMs: 1800, heroObject: '9:16 status preview & PNG export', colours: ['#10b981', '#ffd60a'], priority: 'minor', queuePolicy: 'queue', posterTemplate: 'status-9x16', status: 'built', acceptanceProof: 'poster-file' }),
  mk({ id: 'attention.birthday-wish', nameEN: 'Birthday Wish', nameTA: 'பிறந்தநாள் வாழ்த்து', category: 'attention', sport: 'All', triggerEvent: 'preview-only', durationMs: 2600, heroObject: 'balloons, cake & star icon wish', colours: ['#f472b6', '#ffd60a'], priority: 'minor', queuePolicy: 'queue', posterTemplate: 'birthday-poster', status: 'built', acceptanceProof: 'poster-file' }),
  mk({ id: 'attention.jersey-reveal', nameEN: 'Jersey Reveal', nameTA: 'ஜெர்சி வெளியீடு', category: 'attention', sport: 'All', triggerEvent: 'preview-only', durationMs: 2600, heroObject: 'locker doors open & jersey flip', colours: ['#2563eb', '#ffd60a'], priority: 'major', queuePolicy: 'queue', status: 'built', acceptanceProof: 'recording' }),
  mk({ id: 'attention.auction-hammer', nameEN: 'Auction Hammer', nameTA: 'ஏலம் விற்கப்பட்டது!', category: 'attention', sport: 'All', triggerEvent: 'preview-only', durationMs: 2800, heroObject: 'wooden gavel stamp & points count-up', colours: ['#ffc21c', '#ff5a2e'], sound: 'sting', priority: 'major', queuePolicy: 'queue', status: 'built', acceptanceProof: 'recording' }),
  mk({ id: 'attention.last-ball-thriller', nameEN: 'Last Ball Thriller', nameTA: 'கடைசி பந்து கணிப்பு', category: 'attention', sport: 'Cricket', triggerEvent: 'preview-only', durationMs: 2400, heroObject: 'fan poll card & result reveal', colours: ['#ffd60a', '#ef4444'], priority: 'minor', queuePolicy: 'queue', status: 'built', acceptanceProof: 'toggle-test' }),
  mk({ id: 'attention.scratch-card', nameEN: 'Scratch Card', nameTA: 'ஸ்கிராட்ச் கார்டு', category: 'attention', sport: 'All', triggerEvent: 'preview-only', durationMs: 2000, heroObject: 'interactive canvas scratch foil', colours: ['#ffd60a', '#10b981'], priority: 'minor', queuePolicy: 'queue', status: 'built', acceptanceProof: 'recording' }),
  mk({ id: 'attention.spin-wheel', nameEN: 'Spin Wheel', nameTA: 'ஸ்பின் வீல்', category: 'attention', sport: 'All', triggerEvent: 'preview-only', durationMs: 3600, heroObject: '8-segment prize wheel spin', colours: ['#22d3ee', '#ffd60a'], priority: 'minor', queuePolicy: 'queue', status: 'built', acceptanceProof: 'toggle-test' }),
  mk({ id: 'attention.fan-cam-meter', nameEN: 'Fan Cam Meter', nameTA: 'ரசிகர் ஆரவாரம்', category: 'attention', sport: 'All', triggerEvent: 'preview-only', durationMs: 2200, heroObject: 'crowd dB eruption meter', colours: ['#ff5a2e', '#ffd60a'], priority: 'minor', queuePolicy: 'drop-if-busy', status: 'built', acceptanceProof: 'toggle-test' }),
  mk({ id: 'attention.derby-day', nameEN: 'Derby Day', nameTA: 'டெர்பி டே மோதல்', category: 'attention', sport: 'All', triggerEvent: 'preview-only', durationMs: 2600, heroObject: 'fire-vs-lightning rivalry split VS slam', colours: ['#ff5a2e', '#22d3ee'], priority: 'major', queuePolicy: 'queue', status: 'built', acceptanceProof: 'toggle-test' }),
];

// ==================== 7. profile.avatar (4) ====================
const PROFILE_AVATAR: AnimationEntry[] = [
  mk({ id: 'profile.avatar.profile-visit', nameEN: 'Profile Visit Entrance', nameTA: 'வீரர் அறிமுகம்', category: 'profile.avatar', sport: 'All', triggerEvent: 'PROFILE_OPEN', durationMs: 1800, heroObject: '200px avatar rise, XP fill & form bars', colours: ['#10b981', '#ffd60a'], priority: 'minor', queuePolicy: 'replace', posterTemplate: 'passport-1080x1350', status: 'built', acceptanceProof: 'recording' }),
  mk({ id: 'profile.avatar.wave', nameEN: 'Avatar Wave', nameTA: 'வணக்கம்!', category: 'profile.avatar', sport: 'All', triggerEvent: 'AVATAR_REACTION_WAVE', durationMs: 1600, heroObject: '3D avatar wave tilt, sparkle trail & greeting', colours: ['#34d399', '#22d3ee'], priority: 'minor', queuePolicy: 'replace', sharePoster: false, status: 'built', acceptanceProof: 'recording' }),
  mk({ id: 'profile.avatar.celebrate', nameEN: 'Avatar Celebrate', nameTA: 'கொண்டாட்டம்!', category: 'profile.avatar', sport: 'All', triggerEvent: 'AVATAR_REACTION_CELEBRATE', durationMs: 2000, heroObject: '3D avatar jump & 60-piece confetti burst', colours: ['#ffd60a', '#ff8a00'], priority: 'minor', queuePolicy: 'replace', sharePoster: false, status: 'built', acceptanceProof: 'recording' }),
  mk({ id: 'profile.avatar.power-up', nameEN: 'Avatar Power Up / Aura', nameTA: 'சக்தி அலை!', category: 'profile.avatar', sport: 'All', triggerEvent: 'AVATAR_REACTION_POWERUP', durationMs: 2000, heroObject: 'glowing aura ring behind avatar + rising embers', colours: ['#22d3ee', '#ffd60a'], priority: 'minor', queuePolicy: 'replace', sharePoster: false, status: 'built', acceptanceProof: 'recording' }),
];

/** Single source of truth: EXACT 136 Animation Registry entries. */
export const ANIMATION_REGISTRY: AnimationEntry[] = [
  ...CORE_CRICKET,
  ...SPORT_MOMENTS,
  ...AFTER_MATCH,
  ...SIGNATURES,
  ...CLOCKS,
  ...ATTENTION,
  ...PROFILE_AVATAR,
];

export function getRegistryCounts() {
  const byCategory: Record<AnimationCategory, number> = {
    'core.cricket': 0,
    'sport.moment': 0,
    'after.match': 0,
    signature: 0,
    clock: 0,
    attention: 0,
    'profile.avatar': 0,
  };
  const byStatus = { planned: 0, built: 0, wired: 0, verified: 0 };
  const signatureBySub: Record<string, number> = {};

  for (const e of ANIMATION_REGISTRY) {
    byCategory[e.category] += 1;
    byStatus[e.status] += 1;
    if (e.category === 'signature' && e.signatureSubcategory) {
      signatureBySub[e.signatureSubcategory] = (signatureBySub[e.signatureSubcategory] || 0) + 1;
    }
  }

  return {
    total: ANIMATION_REGISTRY.length,
    expectedTotal: EXPECTED_REGISTRY_TOTAL,
    byCategory,
    expectedByCategory: EXPECTED_CATEGORY_COUNTS,
    signatureBySub,
    expectedSignatureBySub: EXPECTED_SIGNATURE_SUBCOUNTS,
    byStatus,
  };
}
