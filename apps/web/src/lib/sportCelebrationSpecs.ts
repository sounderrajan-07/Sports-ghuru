export interface SportMomentConfig {
  kind: string;
  accent: string;
  accent2: string;
  hero: string;
  tamil: string;
  player: string;
  stats: string;
  chipBefore: string;
  chipAfter: string;
  from: number;
  to: number;
  share: string;
  confetti: string[];
  confettiCount: number;
  vibrate: number[];
  piece?: string;
}

export interface SportButtonSpec {
  kind: string;
  word: string;
  tamil: string;
  tag: string;
  cls?: string;
  bg?: string;
  color?: string;
  border?: string;
  coin?: boolean;
}

export interface SportDemoSpec {
  key: string;
  label: string;
  dot: string;
  scorerA: string;
  scorerVs: string;
  scorerB: string;
  scorerOv: string;
  buttons: SportButtonSpec[];
}

export const SPORT_MOMENT_CONFIGS: Record<string, SportMomentConfig> = {
  // Cricket
  six: {
    kind: 'six', accent: '#ffd60a', accent2: '#ff8a00', hero: 'Six!', tamil: 'ஆறு!',
    player: 'R. Gaikwad', stats: '34* (18) • 2 fours • 1 six',
    chipBefore: 'CSK ', chipAfter: '/1', from: 53, to: 59,
    share: 'Share this moment', confetti: ['#ffd60a', '#ffffff', '#22d3ee', '#ff8a00'], confettiCount: 72,
    vibrate: [30, 40, 70],
  },
  four: {
    kind: 'four', accent: '#00e5a0', accent2: '#22d3ee', hero: 'Four!', tamil: 'நான்கு!',
    player: 'R. Gaikwad', stats: '30* (17) • 3 fours • 1 six',
    chipBefore: 'CSK ', chipAfter: '/1', from: 53, to: 57,
    share: 'Share this moment', confetti: ['#00e5a0', '#22d3ee', '#ffffff'], confettiCount: 40,
    vibrate: [25],
  },
  wicket: {
    kind: 'wicket', accent: '#ff5a2e', accent2: '#ff8a00', hero: 'Wicket!', tamil: 'விக்கெட்!',
    player: 'M. Siraj strikes!', stats: '2/14 (2.3 ov) • RCB innings',
    chipBefore: 'RCB 35/', chipAfter: '', from: 5, to: 6,
    share: 'Share this moment', confetti: ['#ff5a2e', '#ff8a00', '#ffffff'], confettiCount: 34,
    vibrate: [55, 35, 85],
  },
  fifty: {
    kind: 'fifty', accent: '#ffc21c', accent2: '#ffe45c', hero: 'Fifty!', tamil: 'ஐம்பது!',
    player: 'R. Gaikwad', stats: '50* (32) • 6 fours • 2 sixes',
    chipBefore: 'CSK ', chipAfter: '/1', from: 87, to: 87,
    share: 'Download milestone poster', confetti: ['#ffc21c', '#ffe45c', '#ffffff', '#ff8a00'], confettiCount: 110,
    vibrate: [40, 50, 40, 50, 90],
  },
  hundred: {
    kind: 'fifty', accent: '#ffc21c', accent2: '#ffe45c', hero: 'Hundred!', tamil: 'சதம்!',
    player: 'R. Gaikwad', stats: '100* (58) • Century',
    chipBefore: 'CSK ', chipAfter: '/1', from: 140, to: 140,
    share: 'Download century poster', confetti: ['#ffc21c', '#ffe45c', '#ffffff', '#00e5a0', '#22d3ee'], confettiCount: 120,
    vibrate: [40, 50, 40, 50, 100],
  },
  // Kabaddi
  raid: {
    kind: 'raid', accent: '#ffb300', accent2: '#ff8a00', hero: 'Super Raid!', tamil: 'சூப்பர் ரெய்டு!',
    player: 'A. Karthik — Raider', stats: '4 points in one raid • 9 raid pts',
    chipBefore: 'CHE ', chipAfter: ' — 24 PAT', from: 28, to: 32,
    share: 'Share this moment', confetti: ['#ffb300', '#ffd60a', '#ffffff', '#ff8a00'], confettiCount: 72,
    vibrate: [30, 40, 70],
  },
  tackle: {
    kind: 'tackle', accent: '#ff5a2e', accent2: '#ff8a00', hero: 'Super Tackle!', tamil: 'சூப்பர் டேக்கிள்!',
    player: 'M. Deepak — Defender', stats: 'Super tackle • +2 points',
    chipBefore: 'CHE ', chipAfter: ' — 26 PAT', from: 30, to: 32,
    share: 'Share this moment', confetti: ['#ff5a2e', '#ff8a00', '#ffffff'], confettiCount: 48,
    vibrate: [55, 35, 85],
  },
  allout: {
    kind: 'allout', accent: '#ffd60a', accent2: '#00e5a0', hero: 'All Out!', tamil: 'ஆல் அவுட்!',
    player: 'CHE take the all out', stats: '+3 bonus • PAT wiped out',
    chipBefore: 'CHE ', chipAfter: ' — 24 PAT', from: 32, to: 35,
    share: 'Download match poster', confetti: ['#ffd60a', '#00e5a0', '#ffffff', '#22d3ee'], confettiCount: 110,
    vibrate: [40, 50, 40, 50, 90],
  },
  // Football
  goal: {
    kind: 'goal', accent: '#00e5a0', accent2: '#22d3ee', hero: 'Goal!', tamil: 'கோல்!',
    player: 'V. Rahul scores!', stats: "78' • Chennaiyin lead",
    chipBefore: 'CFC ', chipAfter: ' — 1 KBFC', from: 1, to: 2,
    share: 'Share this moment', confetti: ['#00e5a0', '#22d3ee', '#ffffff', '#ffd60a'], confettiCount: 72,
    vibrate: [30, 40, 80],
  },
  hattrick: {
    kind: 'hattrick', accent: '#ffc21c', accent2: '#ffe45c', hero: 'Hat-trick!', tamil: 'ஹாட்ரிக்!',
    player: 'V. Rahul', stats: "3 goals • 23' 56' 78'",
    chipBefore: 'CFC ', chipAfter: ' — 1 KBFC', from: 2, to: 3,
    share: 'Download milestone poster', confetti: ['#ffc21c', '#ffe45c', '#ffffff', '#ff8a00'], confettiCount: 110,
    vibrate: [40, 50, 40, 50, 90],
  },
  saved: {
    kind: 'saved', accent: '#22d3ee', accent2: '#2563eb', hero: 'Saved!', tamil: 'சேவ்!',
    player: 'S. Vishal — Goalkeeper', stats: "Penalty saved • 89'",
    chipBefore: 'CFC 2 — ', chipAfter: ' KBFC', from: 1, to: 1,
    share: 'Share this moment', confetti: ['#22d3ee', '#ffffff', '#00e5a0'], confettiCount: 44,
    vibrate: [55, 35, 70],
  },
  // Badminton
  smash: {
    kind: 'smash', accent: '#22d3ee', accent2: '#00e5a0', hero: 'Smash!', tamil: 'ஸ்மாஷ்!',
    player: 'K. Arjun', stats: 'Smash 312 km/h • Game 2',
    chipBefore: 'ARJ ', chipAfter: ' — 12', from: 14, to: 15,
    share: 'Share this moment', confetti: ['#22d3ee', '#ffffff', '#00e5a0'], confettiCount: 48,
    vibrate: [45, 30, 70],
  },
  matchpoint: {
    kind: 'matchpoint', accent: '#ffc21c', accent2: '#ff8a00', hero: 'Match Point!', tamil: 'மேட்ச் பாயிண்ட்!',
    player: 'K. Arjun', stats: 'Game 2 • One point away',
    chipBefore: 'ARJ ', chipAfter: ' — 19', from: 19, to: 20,
    share: 'Share this moment', confetti: ['#ffc21c', '#ffffff', '#22d3ee'], confettiCount: 64,
    vibrate: [35, 45, 35, 45, 80],
  },
  comeback: {
    kind: 'comeback', accent: '#00e5a0', accent2: '#ffd60a', hero: 'Comeback!', tamil: 'கம்பேக்!',
    player: 'K. Arjun', stats: 'From 14–19 down • Game won',
    chipBefore: 'ARJ ', chipAfter: ' — 19', from: 20, to: 21,
    share: 'Download milestone poster', confetti: ['#00e5a0', '#ffd60a', '#ffffff', '#22d3ee'], confettiCount: 110,
    vibrate: [40, 50, 40, 50, 90],
  },
  // Volleyball
  spike: {
    kind: 'spike', accent: '#a78bfa', accent2: '#22d3ee', hero: 'Super Spike!', tamil: 'சூப்பர் ஸ்பைக்!',
    player: 'R. Naveen', stats: 'Spike • Set 3',
    chipBefore: 'CHE ', chipAfter: ' — 16', from: 18, to: 19,
    share: 'Share this moment', confetti: ['#a78bfa', '#22d3ee', '#ffffff'], confettiCount: 56,
    vibrate: [45, 30, 70],
  },
  ace: {
    kind: 'ace', accent: '#22d3ee', accent2: '#a78bfa', hero: 'Ace!', tamil: 'ஏஸ்!',
    player: 'R. Naveen', stats: 'Service ace • Set 3',
    chipBefore: 'CHE ', chipAfter: ' — 16', from: 19, to: 20,
    share: 'Share this moment', confetti: ['#22d3ee', '#a78bfa', '#ffffff'], confettiCount: 56,
    vibrate: [30, 40, 70],
  },
  block: {
    kind: 'block', accent: '#ff8a00', accent2: '#a78bfa', hero: 'Block!', tamil: 'பிளாக்!',
    player: 'D. Surya — Blocker', stats: 'Monster block • Set 3',
    chipBefore: 'CHE ', chipAfter: ' — 18', from: 20, to: 21,
    share: 'Share this moment', confetti: ['#ff8a00', '#a78bfa', '#ffffff'], confettiCount: 48,
    vibrate: [55, 35, 85],
  },
  // Basketball
  dunk: {
    kind: 'dunk', accent: '#ff8a00', accent2: '#ff5a2e', hero: 'Slam Dunk!', tamil: 'ஸ்லாம் டங்க்!',
    player: 'J. Prince', stats: 'Poster dunk • Q3',
    chipBefore: 'CHE ', chipAfter: ' — 58', from: 64, to: 66,
    share: 'Share this moment', confetti: ['#ff8a00', '#ff5a2e', '#ffffff', '#ffd60a'], confettiCount: 72,
    vibrate: [50, 35, 90],
  },
  three: {
    kind: 'three', accent: '#ffd60a', accent2: '#ff8a00', hero: '3-Pointer!', tamil: 'மூன்று புள்ளி!',
    player: 'J. Prince', stats: 'From downtown • Q4',
    chipBefore: 'CHE ', chipAfter: ' — 61', from: 66, to: 69,
    share: 'Share this moment', confetti: ['#ffd60a', '#ffffff', '#ff8a00'], confettiCount: 56,
    vibrate: [30, 40, 70],
  },
  buzzer: {
    kind: 'buzzer', accent: '#ff5a2e', accent2: '#ffc21c', hero: 'Buzzer Beater!', tamil: 'பஸர் பீட்டர்!',
    player: 'J. Prince wins it!', stats: 'At the buzzer • Q4',
    chipBefore: 'CHE ', chipAfter: ' — 71', from: 70, to: 72,
    share: 'Download match poster', confetti: ['#ff5a2e', '#ffc21c', '#ffffff', '#22d3ee'], confettiCount: 120,
    vibrate: [40, 50, 40, 50, 110],
  },
  // Tennis
  tennisace: {
    kind: 'tennisace', accent: '#a3e635', accent2: '#00e5a0', hero: 'Ace!', tamil: 'ஏஸ்!',
    player: 'A. Priya', stats: 'Ace down the T • Set 2',
    chipBefore: 'PRI ', chipAfter: ' — 4', from: 5, to: 6,
    share: 'Share this moment', confetti: ['#a3e635', '#ffffff', '#00e5a0'], confettiCount: 56,
    vibrate: [30, 40, 70],
  },
  tennisbreak: {
    kind: 'tennisbreak', accent: '#00e5a0', accent2: '#a3e635', hero: 'Break Point!', tamil: 'பிரேக் பாயிண்ட்!',
    player: 'A. Priya breaks!', stats: 'Break of serve • Set 2',
    chipBefore: 'PRI ', chipAfter: ' — 4', from: 4, to: 5,
    share: 'Share this moment', confetti: ['#00e5a0', '#a3e635', '#ffffff'], confettiCount: 56,
    vibrate: [35, 45, 70],
  },
  tennismatch: {
    kind: 'tennismatch', accent: '#ffc21c', accent2: '#a3e635', hero: 'Match Point!', tamil: 'மேட்ச் பாயிண்ட்!',
    player: 'A. Priya', stats: 'Championship point',
    chipBefore: 'PRI ', chipAfter: ' — 4', from: 5, to: 6,
    share: 'Download match poster', confetti: ['#ffc21c', '#a3e635', '#ffffff'], confettiCount: 110,
    vibrate: [40, 50, 40, 50, 90],
  },
  // Table Tennis
  ttsmash: {
    kind: 'ttsmash', accent: '#f472b6', accent2: '#a78bfa', hero: 'Smash!', tamil: 'ஸ்மாஷ்!',
    player: 'K. Sathya', stats: 'Forehand smash • Game 4',
    chipBefore: 'SAT ', chipAfter: ' — 8', from: 9, to: 10,
    share: 'Share this moment', confetti: ['#f472b6', '#ffffff', '#a78bfa'], confettiCount: 56,
    vibrate: [45, 30, 70],
  },
  ttdeuce: {
    kind: 'ttdeuce', accent: '#22d3ee', accent2: '#f472b6', hero: 'Deuce!', tamil: 'டியூஸ்!',
    player: 'K. Sathya levels it', stats: '10–10 • Game 4',
    chipBefore: 'SAT ', chipAfter: ' — 10', from: 9, to: 10,
    share: 'Share this moment', confetti: ['#22d3ee', '#f472b6', '#ffffff'], confettiCount: 64,
    vibrate: [35, 45, 35, 45, 80],
  },
  ttmatch: {
    kind: 'ttmatch', accent: '#ffc21c', accent2: '#f472b6', hero: 'Match Point!', tamil: 'மேட்ச் பாயிண்ட்!',
    player: 'K. Sathya', stats: 'One point from the title',
    chipBefore: 'SAT ', chipAfter: ' — 9', from: 10, to: 11,
    share: 'Download match poster', confetti: ['#ffc21c', '#f472b6', '#ffffff'], confettiCount: 110,
    vibrate: [40, 50, 40, 50, 90],
  },
  // Hockey
  hockeygoal: {
    kind: 'hockeygoal', accent: '#38bdf8', accent2: '#00e5a0', hero: 'Goal!', tamil: 'கோல்!',
    player: 'R. Manpreet scores!', stats: 'Q3 • Chennai lead',
    chipBefore: 'CHE ', chipAfter: ' — 1 MUM', from: 1, to: 2,
    share: 'Share this moment', confetti: ['#38bdf8', '#00e5a0', '#ffffff'], confettiCount: 72,
    vibrate: [30, 40, 80],
  },
  hockeyhat: {
    kind: 'hockeyhat', accent: '#ffc21c', accent2: '#38bdf8', hero: 'Hat-trick!', tamil: 'ஹாட்ரிக்!',
    player: 'R. Manpreet', stats: '3 goals • Penalty corner king',
    chipBefore: 'CHE ', chipAfter: ' — 1 MUM', from: 2, to: 3,
    share: 'Download milestone poster', confetti: ['#ffc21c', '#38bdf8', '#ffffff'], confettiCount: 110,
    vibrate: [40, 50, 40, 50, 90],
  },
  hockeysaved: {
    kind: 'hockeysaved', accent: '#00e5a0', accent2: '#38bdf8', hero: 'Saved!', tamil: 'சேவ்!',
    player: 'P. Sreejesh — Keeper', stats: 'Penalty stroke saved • Q4',
    chipBefore: 'CHE 2 — ', chipAfter: ' MUM', from: 1, to: 1,
    share: 'Share this moment', confetti: ['#00e5a0', '#38bdf8', '#ffffff'], confettiCount: 44,
    vibrate: [55, 35, 70],
  },
  // Athletics
  athgold: {
    kind: 'athgold', accent: '#facc15', accent2: '#ff8a00', hero: 'Gold!', tamil: 'தங்கம்!',
    player: 'M. Anitha — 100m', stats: 'Gold medal • Lane 4',
    chipBefore: 'Position ', chipAfter: ' • 100m final', from: 2, to: 1,
    share: 'Download medal poster', confetti: ['#facc15', '#ffffff', '#ff8a00', '#00e5a0'], confettiCount: 110,
    vibrate: [40, 50, 40, 50, 100],
  },
  athrecord: {
    kind: 'athrecord', accent: '#ff5a2e', accent2: '#facc15', hero: 'New Record!', tamil: 'புதிய சாதனை!',
    player: 'M. Anitha — 100m', stats: 'National record broken',
    chipBefore: 'Position ', chipAfter: ' • 100m final', from: 2, to: 1,
    share: 'Download record poster', confetti: ['#ff5a2e', '#facc15', '#ffffff'], confettiCount: 110,
    vibrate: [40, 50, 40, 50, 100],
  },
  athphoto: {
    kind: 'athphoto', accent: '#22d3ee', accent2: '#facc15', hero: 'Photo Finish!', tamil: 'போட்டோ பினிஷ்!',
    player: 'M. Anitha by a whisker', stats: 'Won by 0.01 seconds',
    chipBefore: 'Position ', chipAfter: ' • 100m final', from: 2, to: 1,
    share: 'Share this moment', confetti: ['#22d3ee', '#facc15', '#ffffff'], confettiCount: 72,
    vibrate: [35, 45, 35, 45, 90],
  },
  // Swimming
  swimgold: {
    kind: 'swimgold', accent: '#22d3ee', accent2: '#2563eb', hero: 'Gold!', tamil: 'தங்கம்!',
    player: 'D. Srihari — 100m free', stats: 'Gold medal • Lane 5',
    chipBefore: 'Position ', chipAfter: ' • 100m free', from: 2, to: 1,
    share: 'Download medal poster', confetti: ['#22d3ee', '#ffffff', '#2563eb', '#ffd60a'], confettiCount: 110,
    vibrate: [40, 50, 40, 50, 100],
  },
  swimrecord: {
    kind: 'swimrecord', accent: '#00e5a0', accent2: '#22d3ee', hero: 'New Record!', tamil: 'புதிய சாதனை!',
    player: 'D. Srihari — 100m free', stats: 'National record broken',
    chipBefore: 'Position ', chipAfter: ' • 100m free', from: 2, to: 1,
    share: 'Download record poster', confetti: ['#00e5a0', '#22d3ee', '#ffffff'], confettiCount: 110,
    vibrate: [40, 50, 40, 50, 100],
  },
  swimtouch: {
    kind: 'swimtouch', accent: '#38bdf8', accent2: '#a78bfa', hero: 'Final Touch!', tamil: 'இறுதி டச்!',
    player: 'D. Srihari touches first', stats: 'Won on the final stroke',
    chipBefore: 'Position ', chipAfter: ' • 100m free', from: 2, to: 1,
    share: 'Share this moment', confetti: ['#38bdf8', '#a78bfa', '#ffffff'], confettiCount: 72,
    vibrate: [35, 45, 35, 45, 90],
  },
  // Chess
  checkmate: {
    kind: 'checkmate', accent: '#ffd60a', accent2: '#e7e5e4', hero: 'Checkmate!', tamil: 'செக்மேட்!', piece: '♞',
    player: 'G. Aravind wins!', stats: 'Checkmate in 34 moves',
    chipBefore: 'Score ', chipAfter: ' — 0', from: 0, to: 1,
    share: 'Download match poster', confetti: ['#ffd60a', '#ffffff', '#e7e5e4'], confettiCount: 64,
    vibrate: [45, 40, 90],
  },
  check: {
    kind: 'check', accent: '#ff5a2e', accent2: '#ffd60a', hero: 'Check!', tamil: 'செக்!', piece: '♜',
    player: 'G. Aravind attacks', stats: 'King under fire • Move 28',
    chipBefore: 'Move ', chipAfter: ' • Round 6', from: 27, to: 28,
    share: 'Share this moment', confetti: ['#ff5a2e', '#ffd60a', '#ffffff'], confettiCount: 48,
    vibrate: [50, 35, 70],
  },
  brilliant: {
    kind: 'brilliant', accent: '#a78bfa', accent2: '#ffd60a', hero: 'Brilliant Move!', tamil: 'அபார நகர்வு!', piece: '♛',
    player: 'G. Aravind', stats: 'Queen sacrifice • !!',
    chipBefore: 'Move ', chipAfter: ' • Round 6', from: 30, to: 31,
    share: 'Share this moment', confetti: ['#a78bfa', '#ffd60a', '#ffffff'], confettiCount: 64,
    vibrate: [35, 45, 35, 45, 90],
  },
  // Generic / Cricket extras
  fivewicket: {
    kind: 'wicket', accent: '#ffc21c', accent2: '#ff5a2e', hero: 'Five-for!', tamil: '5 விக்கெட்!',
    player: 'Bowler', stats: '5-wicket haul',
    chipBefore: 'Wickets ', chipAfter: '', from: 4, to: 5,
    share: 'Download 5-for poster', confetti: ['#ffc21c', '#ff5a2e', '#ffffff', '#ff8a00'], confettiCount: 90,
    vibrate: [55, 35, 55, 35, 90],
  },
  victory: {
    kind: 'six', accent: '#00e5a0', accent2: '#ffc21c', hero: 'Victory!', tamil: 'வெற்றி!',
    player: 'Winner', stats: 'Match completed',
    chipBefore: '', chipAfter: '', from: 0, to: 0,
    share: 'Share victory poster', confetti: ['#ffc21c', '#00e5a0', '#22d3ee', '#ffffff'], confettiCount: 115,
    vibrate: [40, 40, 60, 40, 100],
  },
  serieswin: {
    kind: 'six', accent: '#ffc21c', accent2: '#00e5a0', hero: 'Series Won!', tamil: 'தொடர் வெற்றி!',
    player: 'Champion', stats: 'Series winner',
    chipBefore: '', chipAfter: '', from: 0, to: 0,
    share: 'Share series poster', confetti: ['#ffc21c', '#ffe45c', '#00e5a0', '#22d3ee', '#ffffff'], confettiCount: 120,
    vibrate: [50, 40, 50, 40, 110],
  },
  mvp: {
    kind: 'six', accent: '#ffc21c', accent2: '#22d3ee', hero: 'MVP!', tamil: 'ஆட்டநாயகன்!',
    player: 'Player of the Match', stats: 'Top performer',
    chipBefore: '', chipAfter: '', from: 0, to: 0,
    share: 'Share MVP card', confetti: ['#ffc21c', '#22d3ee', '#00e5a0', '#ffffff'], confettiCount: 96,
    vibrate: [40, 40, 80],
  },
  maiden: {
    kind: 'maiden', accent: '#00e5a0', accent2: '#22d3ee', hero: 'Maiden!', tamil: 'மெய்டன்!',
    player: 'Bowler', stats: 'Maiden over',
    chipBefore: '', chipAfter: '', from: 0, to: 0,
    share: 'Share this moment', confetti: [], confettiCount: 0, vibrate: [],
  },
};

export const ALL_SPORTS_DEMO: SportDemoSpec[] = [
  {
    key: 'cricket', label: 'Cricket', dot: '#ffd60a',
    scorerA: 'CSK 53/1', scorerVs: 'vs', scorerB: 'RCB 35/5', scorerOv: '6.2 ov',
    buttons: [
      { kind: 'six', word: 'Six!', tamil: 'ஆறு!', tag: 'Hero moment', cls: 'sg-proto-six' },
      { kind: 'four', word: 'Four', tamil: 'நான்கு!', tag: 'Boundary', cls: 'sg-proto-four' },
      { kind: 'wicket', word: 'Wicket', tamil: 'விக்கெட்!', tag: 'Stumps fly', cls: 'sg-proto-wicket' },
      { kind: 'fifty', word: 'Fifty', tamil: 'ஐம்பது!', tag: 'Golden milestone', cls: 'sg-proto-fifty' },
      { kind: 'coin', word: 'Coin toss', tamil: 'டாஸ்', tag: 'Call & flip', cls: 'sg-proto-coin-btn', coin: true },
    ],
  },
  {
    key: 'kabaddi', label: 'Kabaddi', dot: '#ff8a00',
    scorerA: 'CHE 28', scorerVs: 'vs', scorerB: 'PAT 24', scorerOv: '2nd half',
    buttons: [
      { kind: 'raid', word: 'Super Raid!', tamil: 'சூப்பர் ரெய்டு!', tag: '4-point raid', bg: 'linear-gradient(120deg,#ffe45c,#ffb300 55%,#ff8a00)' },
      { kind: 'tackle', word: 'Super Tackle!', tamil: 'சூப்பர் டேக்கிள்!', tag: 'Defence roars', bg: 'linear-gradient(125deg,#ffb03a,#ff8a00 45%,#ff4d2e)', color: '#fff7ed' },
      { kind: 'allout', word: 'All Out!', tamil: 'ஆல் அவுட்!', tag: 'Wipeout +3', bg: 'linear-gradient(125deg,#5cffd0,#00e5a0 55%,#00b8d9)' },
    ],
  },
  {
    key: 'football', label: 'Football', dot: '#00e5a0',
    scorerA: 'CFC 1', scorerVs: 'vs', scorerB: 'KBFC 1', scorerOv: "78'",
    buttons: [
      { kind: 'goal', word: 'Goal!', tamil: 'கோல்!', tag: 'Net bulges', bg: 'linear-gradient(120deg,#5cffd0,#00e5a0 55%,#00b8d9)' },
      { kind: 'hattrick', word: 'Hat-trick!', tamil: 'ஹாட்ரிக்!', tag: '3 goals', bg: 'linear-gradient(120deg,#2a1c00,#4a3200 60%,#2a1c00)', color: '#ffc21c', border: '1.5px solid rgba(255,194,28,.65)' },
      { kind: 'saved', word: 'Saved!', tamil: 'சேவ்!', tag: 'Penalty hero', bg: 'linear-gradient(125deg,#7df0ff,#22d3ee 55%,#2563eb)', color: '#04122e' },
    ],
  },
  {
    key: 'badminton', label: 'Badminton', dot: '#22d3ee',
    scorerA: 'ARJ 14', scorerVs: 'vs', scorerB: 'VIK 12', scorerOv: 'Game 2',
    buttons: [
      { kind: 'smash', word: 'Smash!', tamil: 'ஸ்மாஷ்!', tag: '312 km/h', bg: 'linear-gradient(120deg,#7df0ff,#22d3ee 55%,#2563eb)', color: '#04122e' },
      { kind: 'matchpoint', word: 'Match Point!', tamil: 'மேட்ச் பாயிண்ட்!', tag: 'One away', bg: 'linear-gradient(125deg,#ffe45c,#ffc21c 55%,#ff8a00)' },
      { kind: 'comeback', word: 'Comeback!', tamil: 'கம்பேக்!', tag: '14–19 down', bg: 'linear-gradient(125deg,#5cffd0,#00e5a0 55%,#00b8d9)' },
    ],
  },
  {
    key: 'volleyball', label: 'Volleyball', dot: '#a78bfa',
    scorerA: 'CHE 18', scorerVs: 'vs', scorerB: 'HYD 16', scorerOv: 'Set 3',
    buttons: [
      { kind: 'spike', word: 'Super Spike!', tamil: 'சூப்பர் ஸ்பைக்!', tag: 'Floor shaker', bg: 'linear-gradient(120deg,#c4b5fd,#a78bfa 55%,#7c3aed)', color: '#1b0f3d' },
      { kind: 'ace', word: 'Ace!', tamil: 'ஏஸ்!', tag: 'No touch', bg: 'linear-gradient(125deg,#7df0ff,#22d3ee 55%,#2563eb)', color: '#04122e' },
      { kind: 'block', word: 'Block!', tamil: 'பிளாக்!', tag: 'Monster block', bg: 'linear-gradient(125deg,#ffb03a,#ff8a00 45%,#ff4d2e)', color: '#fff7ed' },
    ],
  },
  {
    key: 'basketball', label: 'Basketball', dot: '#ff5a2e',
    scorerA: 'CHE 64', scorerVs: 'vs', scorerB: 'MUM 58', scorerOv: 'Q3',
    buttons: [
      { kind: 'dunk', word: 'Slam Dunk!', tamil: 'ஸ்லாம் டங்க்!', tag: 'Poster moment', bg: 'linear-gradient(120deg,#ffb03a,#ff8a00 55%,#ff4d2e)', color: '#2a0e00' },
      { kind: 'three', word: '3-Pointer!', tamil: 'மூன்று புள்ளி!', tag: 'Downtown', bg: 'linear-gradient(125deg,#ffe45c,#ffd60a 55%,#ffb300)' },
      { kind: 'buzzer', word: 'Buzzer Beater!', tamil: 'பஸர் பீட்டர்!', tag: 'Wins the game', bg: 'linear-gradient(120deg,#2a1c00,#4a3200 60%,#2a1c00)', color: '#ffc21c', border: '1.5px solid rgba(255,194,28,.65)' },
    ],
  },
  {
    key: 'tennis', label: 'Tennis', dot: '#a3e635',
    scorerA: 'PRI 5', scorerVs: 'vs', scorerB: 'ANK 4', scorerOv: 'Set 2',
    buttons: [
      { kind: 'tennisace', word: 'Ace!', tamil: 'ஏஸ்!', tag: 'Down the T', bg: 'linear-gradient(120deg,#d9f99d,#a3e635 55%,#65a30d)' },
      { kind: 'tennisbreak', word: 'Break Point!', tamil: 'பிரேக் பாயிண்ட்!', tag: 'Break of serve', bg: 'linear-gradient(125deg,#5cffd0,#00e5a0 55%,#00b8d9)' },
      { kind: 'tennismatch', word: 'Match Point!', tamil: 'மேட்ச் பாயிண்ட்!', tag: 'Championship pt', bg: 'linear-gradient(120deg,#2a1c00,#4a3200 60%,#2a1c00)', color: '#ffc21c', border: '1.5px solid rgba(255,194,28,.65)' },
    ],
  },
  {
    key: 'tabletennis', label: 'Table Tennis', dot: '#f472b6',
    scorerA: 'SAT 9', scorerVs: 'vs', scorerB: 'HAR 8', scorerOv: 'Game 4',
    buttons: [
      { kind: 'ttsmash', word: 'Smash!', tamil: 'ஸ்மாஷ்!', tag: 'Forehand kill', bg: 'linear-gradient(120deg,#f9a8d4,#f472b6 55%,#db2777)', color: '#3d0a24' },
      { kind: 'ttdeuce', word: 'Deuce!', tamil: 'டியூஸ்!', tag: '10–10 thriller', bg: 'linear-gradient(125deg,#7df0ff,#22d3ee 55%,#2563eb)', color: '#04122e' },
      { kind: 'ttmatch', word: 'Match Point!', tamil: 'மேட்ச் பாயிண்ட்!', tag: 'Title point', bg: 'linear-gradient(120deg,#2a1c00,#4a3200 60%,#2a1c00)', color: '#ffc21c', border: '1.5px solid rgba(255,194,28,.65)' },
    ],
  },
  {
    key: 'hockey', label: 'Hockey', dot: '#38bdf8',
    scorerA: 'CHE 1', scorerVs: 'vs', scorerB: 'MUM 1', scorerOv: 'Q3',
    buttons: [
      { kind: 'hockeygoal', word: 'Goal!', tamil: 'கோல்!', tag: 'Drag flick', bg: 'linear-gradient(120deg,#7dd3fc,#38bdf8 55%,#2563eb)', color: '#04122e' },
      { kind: 'hockeyhat', word: 'Hat-trick!', tamil: 'ஹாட்ரிக்!', tag: '3 goals', bg: 'linear-gradient(120deg,#2a1c00,#4a3200 60%,#2a1c00)', color: '#ffc21c', border: '1.5px solid rgba(255,194,28,.65)' },
      { kind: 'hockeysaved', word: 'Saved!', tamil: 'சேவ்!', tag: 'Keeper hero', bg: 'linear-gradient(125deg,#5cffd0,#00e5a0 55%,#00b8d9)' },
    ],
  },
  {
    key: 'athletics', label: 'Athletics', dot: '#facc15',
    scorerA: '100m FINAL', scorerVs: '•', scorerB: 'Lane 4', scorerOv: 'Live',
    buttons: [
      { kind: 'athgold', word: 'Gold!', tamil: 'தங்கம்!', tag: '100m champion', bg: 'linear-gradient(120deg,#ffe45c,#facc15 55%,#ff8a00)' },
      { kind: 'athrecord', word: 'New Record!', tamil: 'புதிய சாதனை!', tag: 'National record', bg: 'linear-gradient(125deg,#ffb03a,#ff8a00 45%,#ff4d2e)', color: '#fff7ed' },
      { kind: 'athphoto', word: 'Photo Finish!', tamil: 'போட்டோ பினிஷ்!', tag: '0.01 seconds', bg: 'linear-gradient(125deg,#7df0ff,#22d3ee 55%,#2563eb)', color: '#04122e' },
    ],
  },
  {
    key: 'swimming', label: 'Swimming', dot: '#22d3ee',
    scorerA: '100m FREE', scorerVs: '•', scorerB: 'Lane 5', scorerOv: 'Final',
    buttons: [
      { kind: 'swimgold', word: 'Gold!', tamil: 'தங்கம்!', tag: '100m champion', bg: 'linear-gradient(120deg,#7df0ff,#22d3ee 55%,#2563eb)', color: '#04122e' },
      { kind: 'swimrecord', word: 'New Record!', tamil: 'புதிய சாதனை!', tag: 'National record', bg: 'linear-gradient(125deg,#5cffd0,#00e5a0 55%,#00b8d9)' },
      { kind: 'swimtouch', word: 'Final Touch!', tamil: 'இறுதி டச்!', tag: 'Last stroke win', bg: 'linear-gradient(125deg,#c4b5fd,#a78bfa 55%,#7c3aed)', color: '#1b0f3d' },
    ],
  },
  {
    key: 'chess', label: 'Chess', dot: '#e7e5e4',
    scorerA: 'ARA', scorerVs: 'vs', scorerB: 'PRA', scorerOv: 'Round 6',
    buttons: [
      { kind: 'checkmate', word: 'Checkmate!', tamil: 'செக்மேட்!', tag: 'Game over', bg: 'linear-gradient(120deg,#ffe45c,#ffd60a 55%,#ffb300)' },
      { kind: 'check', word: 'Check!', tamil: 'செக்!', tag: 'King under fire', bg: 'linear-gradient(125deg,#ffb03a,#ff8a00 45%,#ff4d2e)', color: '#fff7ed' },
      { kind: 'brilliant', word: 'Brilliant Move!', tamil: 'அபார நகர்வு!', tag: 'Queen sacrifice', bg: 'linear-gradient(125deg,#c4b5fd,#a78bfa 55%,#7c3aed)', color: '#1b0f3d' },
    ],
  },
];

const EVENT_TO_KIND: Record<string, string> = {
  SIX: 'six',
  FOUR: 'four',
  WICKET: 'wicket',
  FIFTY: 'fifty',
  HUNDRED: 'hundred',
  FIVE_WICKET: 'fivewicket',
  HAT_TRICK: 'hattrick',
  MAIDEN: 'maiden',
  MATCH_WIN: 'victory',
  SERIES_WIN: 'serieswin',
  MVP_ANNOUNCED: 'mvp',
  SUPER_RAID: 'raid',
  SUPER_TACKLE: 'tackle',
  ALL_OUT: 'allout',
  GOAL: 'goal',
  SAVED: 'saved',
  HOCKEY_GOAL: 'hockeygoal',
  HOCKEY_HAT_TRICK: 'hockeyhat',
  HOCKEY_SAVED: 'hockeysaved',
  SMASH: 'smash',
  MATCH_POINT: 'matchpoint',
  COMEBACK: 'comeback',
  SUPER_SPIKE: 'spike',
  ACE: 'ace',
  BLOCK: 'block',
  TENNIS_ACE: 'tennisace',
  BREAK_POINT: 'tennisbreak',
  TENNIS_MATCH_POINT: 'tennismatch',
  TT_SMASH: 'ttsmash',
  DEUCE: 'ttdeuce',
  TT_MATCH_POINT: 'ttmatch',
  SLAM_DUNK: 'dunk',
  THREE_POINTER: 'three',
  BUZZER_BEATER: 'buzzer',
  GOLD: 'athgold',
  NEW_RECORD: 'athrecord',
  PHOTO_FINISH: 'athphoto',
  SWIM_GOLD: 'swimgold',
  SWIM_RECORD: 'swimrecord',
  FINAL_TOUCH: 'swimtouch',
  CHECKMATE: 'checkmate',
  CHECK: 'check',
  BRILLIANT_MOVE: 'brilliant',
};

export function resolveKindForEvent(eventType: string, sport?: string): string {
  const sp = String(sport || '').toLowerCase();
  if (eventType === 'HAT_TRICK' && sp.includes('hockey')) return 'hockeyhat';
  if (eventType === 'HAT_TRICK' && sp.includes('cricket')) return 'wicket';
  return EVENT_TO_KIND[eventType] || 'six';
}

export function heroFontSizeFor(text: string, isWicket = false): string | undefined {
  if (isWicket) return 'clamp(64px, 20.5cqw, 96px)';
  if (text.length > 8) {
    return `clamp(44px, ${Math.min(19, 172 / text.length).toFixed(1)}cqw, 88px)`;
  }
  return undefined;
}
