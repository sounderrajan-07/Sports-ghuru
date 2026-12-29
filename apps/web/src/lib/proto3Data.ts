/* Auto-extracted from Sports Ghuru Celebration Prototype (3).html (excluding 10MB base64 photos) */

export interface MegaSignatureSpec {
  id: string;
  cat: 'cricket' | 'kabaddi' | 'football' | 'racket' | 'court' | 'speed' | 'mind' | 'fans';
  word: string;
  ta: string;
  hero: string;
  tamil: string;
  sub: string;
  pill: string;
  chip: string;
  a: string;
  a2: string;
  ink?: string;
  icon: string;
  mode: 'count' | 'orbit' | 'slam' | 'clash' | 'rain' | 'rise' | 'spin' | 'avatar';
  main?: string;
  orbit?: number;
  orbitIcon?: string;
  row?: [number, string];
  side?: [string, string];
  num?: [number, number] | [number, number, string];
  numFormat?: 'countdown';
  avatar?: string;
  badge?: string;
  countPill?: [number, number, string];
}

export interface CoreSignatureMeta {
  id: string;
  word: string;
  ta: string;
  cat: string;
  accent: string;
  accent2: string;
  hero: string;
  sub: string;
  pill: string;
  chip: string;
  icon: string;
  mode: MegaSignatureSpec['mode'];
  num?: [number, number];
  row?: [number, string];
  orbit?: number;
  orbitIcon?: string;
  side?: [string, string];
}

export const CORE_SIGNATURE_IDS = [
  {
    "id": "sig-intro",
    "word": "Cricket Ball Intro",
    "ta": "லோகோ வருகை"
  },
  {
    "id": "sig-fire",
    "word": "On Fire Streak",
    "ta": "தீ பிடிச்சிருக்கு"
  },
  {
    "id": "sig-level",
    "word": "Level Up",
    "ta": "பேட்ஜ் அன்லாக்"
  },
  {
    "id": "sig-crown",
    "word": "MVP Crown",
    "ta": "கிரீடம் வருகை"
  },
  {
    "id": "sig-follow",
    "word": "Follow Burst",
    "ta": "ரசிகர் அன்பு"
  },
  {
    "id": "sig-trophy",
    "word": "Trophy Lift",
    "ta": "சாம்பியன் தருணம்"
  },
  {
    "id": "sig-century",
    "word": "Century",
    "ta": "நூறு ரன்கள்"
  },
  {
    "id": "sig-hattrick",
    "word": "Hat-trick",
    "ta": "மூன்று விக்கெட்"
  },
  {
    "id": "sig-golden",
    "word": "Golden Boot",
    "ta": "டாப் ஸ்கோரர்"
  },
  {
    "id": "sig-superover",
    "word": "Super Over",
    "ta": "முடிவு தருணம்"
  },
  {
    "id": "sig-matchpoint",
    "word": "Match Point",
    "ta": "வெற்றி புள்ளி"
  },
  {
    "id": "sig-comeback",
    "word": "Comeback",
    "ta": "மீண்டு வருகை"
  },
  {
    "id": "sig-five",
    "word": "5-Wicket Haul",
    "ta": "ஐந்து விக்கெட்"
  },
  {
    "id": "sig-three",
    "word": "3-Wicket Haul",
    "ta": "மூன்று விக்கெட் ஹால்"
  },
  {
    "id": "sig-super10",
    "word": "Super 10",
    "ta": "சூப்பர் 10"
  },
  {
    "id": "sig-high5",
    "word": "High 5",
    "ta": "ஹை 5"
  },
  {
    "id": "sig-orangecap",
    "word": "Orange Cap",
    "ta": "ஆரஞ்சு தொப்பி"
  },
  {
    "id": "sig-purplecap",
    "word": "Purple Cap",
    "ta": "பர்பிள் தொப்பி"
  },
  {
    "id": "sig-allout",
    "word": "All Out",
    "ta": "ஆல் அவுட்"
  },
  {
    "id": "sig-clean",
    "word": "Clean Sheet",
    "ta": "கிளீன் ஷீட்"
  }
] as const;

export const MEGA_SIGNATURES: MegaSignatureSpec[] = [
  {
    "id": "sig-x-fastest50",
    "cat": "cricket",
    "word": "Fastest Fifty",
    "ta": "வேகமான ஐம்பது",
    "hero": "Fastest Fifty!",
    "tamil": "வேகமான ஐம்பது!",
    "sub": "<b>50 runs • 17 balls</b> — powerplay-la storm. Bat speed, crowd shock, bowler silent.",
    "pill": "17 BALLS • STORM INNINGS",
    "chip": "17 ball storm!",
    "a": "#ffd60a",
    "a2": "#ff8a00",
    "icon": "bolt",
    "mode": "count",
    "num": [
      0,
      50
    ],
    "side": [
      "bat",
      "ball"
    ]
  },
  {
    "id": "sig-x-sixsixes",
    "cat": "cricket",
    "word": "Six Sixes",
    "ta": "ஆறு சிக்ஸர்",
    "hero": "6 Sixes!",
    "tamil": "ஆறு சிக்ஸர்!",
    "sub": "<b>6 balls • 6 sixes • 36 runs</b> — orey over, full stadium standing ovation.",
    "pill": "36 RUNS • ONE OVER",
    "chip": "Orey over, 36 runs!",
    "a": "#ff5a2e",
    "a2": "#d81f26",
    "ink": "#fff7ed",
    "icon": "ball",
    "mode": "orbit",
    "main": "cball",
    "orbit": 6,
    "orbitIcon": "ballW"
  },
  {
    "id": "sig-x-maiden",
    "cat": "cricket",
    "word": "Maiden Over",
    "ta": "ரன் இல்லை",
    "hero": "Maiden Over!",
    "tamil": "ரன் இல்லை!",
    "sub": "<b>6 balls • 0 runs</b> — bowler pressure lock. Batter-ku oru run kooda illa.",
    "pill": "0 RUNS • FULL CONTROL",
    "chip": "Pressure lock!",
    "a": "#22d3ee",
    "a2": "#2563eb",
    "icon": "stumps",
    "mode": "slam",
    "row": [
      6,
      "ballW"
    ]
  },
  {
    "id": "sig-x-supercatch",
    "cat": "cricket",
    "word": "Super Catch",
    "ta": "சூப்பர் கேட்ச்",
    "hero": "Super Catch!",
    "tamil": "சூப்பர் கேட்ச்!",
    "sub": "<b>One-handed stunner</b> — boundary-la parandhu pudichaan. Catch of the match!",
    "pill": "CATCH OF THE MATCH",
    "chip": "Parandhu pudichaan!",
    "a": "#00e5a0",
    "a2": "#00b8d9",
    "icon": "glove",
    "mode": "clash",
    "main": "star",
    "side": [
      "glove",
      "ball"
    ]
  },
  {
    "id": "sig-x-directhit",
    "cat": "cricket",
    "word": "Direct Hit",
    "ta": "நேரடி தாக்கம்",
    "hero": "Direct Hit!",
    "tamil": "நேரடி தாக்கம்!",
    "sub": "<b>One stump • one throw</b> — run out confirm. Fielder aim semma sharp.",
    "pill": "RUN OUT • DIRECT HIT",
    "chip": "Aim semma sharp!",
    "a": "#f43f5e",
    "a2": "#881337",
    "ink": "#fff1f5",
    "icon": "target",
    "mode": "slam",
    "side": [
      "bolt",
      "stumps"
    ]
  },
  {
    "id": "sig-x-yorker",
    "cat": "cricket",
    "word": "Yorker King",
    "ta": "யார்க்கர்",
    "hero": "Yorker!",
    "tamil": "யார்க்கர்!",
    "sub": "<b>Toe-crushing yorker</b> — stumps parakkum, batter-ku answer illa.",
    "pill": "STUMPS FLYING",
    "chip": "Stumps parakkum!",
    "a": "#a78bfa",
    "a2": "#7c3aed",
    "ink": "#1e0a4a",
    "icon": "bolt",
    "mode": "rain",
    "main": "stumps",
    "row": [
      3,
      "ball"
    ]
  },
  {
    "id": "sig-x-partnership",
    "cat": "cricket",
    "word": "100 Partnership",
    "ta": "நூறு கூட்டணி",
    "hero": "100 Partnership!",
    "tamil": "நூறு கூட்டணி!",
    "sub": "<b>100-run stand</b> — rendu perum match-a build pannanga. Partnership dhaan backbone.",
    "pill": "100 RUNS TOGETHER",
    "chip": "Kootani semma!",
    "a": "#ffb300",
    "a2": "#e65100",
    "icon": "bat",
    "mode": "count",
    "num": [
      0,
      100
    ],
    "side": [
      "bat",
      "bat"
    ]
  },
  {
    "id": "sig-x-debut",
    "cat": "cricket",
    "word": "Debut Cap",
    "ta": "முதல் போட்டி",
    "hero": "Debut Cap!",
    "tamil": "முதல் போட்டி!",
    "sub": "<b>First match • cap presentation</b> — kanavu start aagudhu. Welcome to the team!",
    "pill": "DEBUT • CAP NO. 1",
    "chip": "Kanavu start!",
    "a": "#38bdf8",
    "a2": "#2563eb",
    "icon": "cap",
    "mode": "rise",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-fairplay",
    "cat": "cricket",
    "word": "Fair Play",
    "ta": "நேர்மையான ஆட்டம்",
    "hero": "Fair Play!",
    "tamil": "நேர்மையான ஆட்டம்!",
    "sub": "<b>Spirit of cricket</b> — respect dhaan periya win. Ellarukumey salute.",
    "pill": "SPIRIT OF THE GAME",
    "chip": "Respect dhaan win!",
    "a": "#34d399",
    "a2": "#059669",
    "ink": "#04231a",
    "icon": "shield",
    "mode": "slam",
    "row": [
      5,
      "heart"
    ]
  },
  {
    "id": "sig-x-iceman",
    "cat": "cricket",
    "word": "Ice Finisher",
    "ta": "குளிர் முடிவு",
    "hero": "Ice Finisher!",
    "tamil": "குளிர் முடிவு!",
    "sub": "<b>Last over • cool head</b> — pressure-la calm, match finish. Ice in the veins.",
    "pill": "FINISHED IN STYLE",
    "chip": "Cool head finish!",
    "a": "#7dd3fc",
    "a2": "#0284c7",
    "icon": "diamond",
    "mode": "avatar",
    "avatar": "jadeja",
    "badge": "diamond"
  },
  {
    "id": "sig-x-supertackle",
    "cat": "kabaddi",
    "word": "Super Tackle",
    "ta": "சூப்பர் டேக்கிள்",
    "hero": "Super Tackle!",
    "tamil": "சூப்பர் டேக்கிள்!",
    "sub": "<b>3 defenders • +2 points</b> — raider lock aayitaan. Defence wall semma.",
    "pill": "+2 POINTS • RAIDER LOCKED",
    "chip": "Defence wall!",
    "a": "#ff8a00",
    "a2": "#d81f26",
    "ink": "#3a1c00",
    "icon": "shield",
    "mode": "clash",
    "main": "star",
    "side": [
      "people",
      "bolt"
    ]
  },
  {
    "id": "sig-x-dod",
    "cat": "kabaddi",
    "word": "Do-or-Die Raid",
    "ta": "முடிவு ரெய்டு",
    "hero": "Do-or-Die!",
    "tamil": "முடிவு ரெய்டு!",
    "sub": "<b>Do-or-die raid</b> — point illa-na out. Raider risk eduthaan, point-um eduthaan.",
    "pill": "POINT TAKEN • SAFE",
    "chip": "Risk eduthaan!",
    "a": "#e11d48",
    "a2": "#881337",
    "ink": "#fff1f5",
    "icon": "bolt",
    "mode": "avatar",
    "avatar": "karthik",
    "badge": "bolt"
  },
  {
    "id": "sig-x-bonus",
    "cat": "kabaddi",
    "word": "Bonus Point",
    "ta": "போனஸ் புள்ளி",
    "hero": "Bonus Point!",
    "tamil": "போனஸ் புள்ளி!",
    "sub": "<b>Bonus line cross</b> — oru point smart-ya. Raider brain semma sharp.",
    "pill": "BONUS LINE CROSSED",
    "chip": "Smart point!",
    "a": "#ffd60a",
    "a2": "#ff8a00",
    "icon": "star",
    "mode": "slam",
    "row": [
      4,
      "people"
    ]
  },
  {
    "id": "sig-x-ankle",
    "cat": "kabaddi",
    "word": "Ankle Hold",
    "ta": "கணுக்கால் பிடி",
    "hero": "Ankle Hold!",
    "tamil": "கணுக்கால் பிடி!",
    "sub": "<b>Ankle hold lock</b> — raider escape illa. Defender grip semma strong.",
    "pill": "RAIDER LOCKED",
    "chip": "Grip semma strong!",
    "a": "#f59e0b",
    "a2": "#b45309",
    "ink": "#3a2400",
    "icon": "glove",
    "mode": "clash",
    "main": "star",
    "side": [
      "glove",
      "bolt"
    ]
  },
  {
    "id": "sig-x-raidmaster",
    "cat": "kabaddi",
    "word": "Raid Master",
    "ta": "ரெய்டு ராஜா",
    "hero": "Raid Master!",
    "tamil": "ரெய்டு ராஜா!",
    "sub": "<b>100 raid points • season</b> — raider thaniya team-a thookinaan.",
    "pill": "SEASON • 0 RAID PTS",
    "chip": "Raid raja!",
    "a": "#ffb300",
    "a2": "#ff5a2e",
    "icon": "crown",
    "mode": "avatar",
    "avatar": "karthik",
    "badge": "crown",
    "countPill": [
      0,
      100,
      "SEASON • {v} RAID PTS"
    ]
  },
  {
    "id": "sig-x-defwall",
    "cat": "kabaddi",
    "word": "Defence Wall",
    "ta": "பாதுகாப்பு சுவர்",
    "hero": "Defence Wall!",
    "tamil": "பாதுகாப்பு சுவர்!",
    "sub": "<b>7 defenders • one wall</b> — raider-ku vazhi illa, return dhaan.",
    "pill": "NO WAY THROUGH",
    "chip": "Vazhi illa!",
    "a": "#2563eb",
    "a2": "#1e3a8a",
    "ink": "#eff6ff",
    "icon": "shield",
    "mode": "rain",
    "main": "shield",
    "row": [
      7,
      "people"
    ]
  },
  {
    "id": "sig-x-bicycle",
    "cat": "football",
    "word": "Bicycle Kick",
    "ta": "சைக்கிள் கிக்",
    "hero": "Bicycle Kick!",
    "tamil": "சைக்கிள் கிக்!",
    "sub": "<b>Overhead stunner</b> — goal of the season candidate. Crowd shock!",
    "pill": "GOAL OF THE SEASON",
    "chip": "Crowd shock!",
    "a": "#00e5a0",
    "a2": "#059669",
    "ink": "#04231a",
    "icon": "football",
    "mode": "spin",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-penalty",
    "cat": "football",
    "word": "Penalty Hero",
    "ta": "பெனால்டி ஹீரோ",
    "hero": "Penalty Hero!",
    "tamil": "பெனால்டி ஹீரோ!",
    "sub": "<b>Penalty saved</b> — keeper dive, stadium blast. Hero moment!",
    "pill": "SAVED • 90TH MINUTE",
    "chip": "Keeper hero!",
    "a": "#22d3ee",
    "a2": "#0284c7",
    "icon": "glove",
    "mode": "clash",
    "main": "star",
    "side": [
      "glove",
      "football"
    ]
  },
  {
    "id": "sig-x-freekick",
    "cat": "football",
    "word": "Free Kick",
    "ta": "ஃப்ரீ கிக்",
    "hero": "Free Kick!",
    "tamil": "ஃப்ரீ கிக்!",
    "sub": "<b>Top corner bend</b> — wall mela curve, net-kulla direct.",
    "pill": "TOP CORNER • BEND IT",
    "chip": "Curve semma!",
    "a": "#a3e635",
    "a2": "#65a30d",
    "ink": "#1c2b00",
    "icon": "football",
    "mode": "orbit",
    "orbit": 5,
    "orbitIcon": "star"
  },
  {
    "id": "sig-x-assist",
    "cat": "football",
    "word": "Assist King",
    "ta": "அசிஸ்ட் ராஜா",
    "hero": "Assist King!",
    "tamil": "அசிஸ்ட் ராஜா!",
    "sub": "<b>15 assists • season</b> — goal adikuravan vida, create pandravan dhaan king.",
    "pill": "0 ASSISTS • SEASON",
    "chip": "Create pandra king!",
    "a": "#38bdf8",
    "a2": "#2563eb",
    "icon": "chart",
    "mode": "avatar",
    "avatar": "rahul",
    "badge": "chart",
    "countPill": [
      0,
      15,
      "{v} ASSISTS • SEASON"
    ]
  },
  {
    "id": "sig-x-lastmin",
    "cat": "football",
    "word": "90+ Winner",
    "ta": "கடைசி நிமிடம்",
    "hero": "90+ Winner!",
    "tamil": "கடைசி நிமிடம்!",
    "sub": "<b>90+4 winner</b> — kadaisi second goal. Fans joy vera level.",
    "pill": "WINNER AT THE DEATH",
    "chip": "Kadaisi second!",
    "a": "#ff5a2e",
    "a2": "#d81f26",
    "ink": "#fff7ed",
    "icon": "timer",
    "mode": "count",
    "num": [
      0,
      90,
      "+"
    ],
    "side": [
      "football",
      "flag"
    ]
  },
  {
    "id": "sig-x-derby",
    "cat": "football",
    "word": "Derby Day",
    "ta": "டெர்பி நாள்",
    "hero": "Derby Day!",
    "tamil": "டெர்பி நாள்!",
    "sub": "<b>City derby win</b> — oor perumai nammadhu. Derby kings!",
    "pill": "CITY IS OURS",
    "chip": "Oor perumai!",
    "a": "#7c3aed",
    "a2": "#4c1d95",
    "ink": "#f3efff",
    "icon": "flag",
    "mode": "clash",
    "main": "trophy",
    "side": [
      "shield",
      "flag"
    ]
  },
  {
    "id": "sig-x-goldenglove",
    "cat": "football",
    "word": "Golden Glove",
    "ta": "தங்க கையுறை",
    "hero": "Golden Glove!",
    "tamil": "தங்க கையுறை!",
    "sub": "<b>12 clean sheets</b> — keeper wall, goal-ku vazhi illa.",
    "pill": "0 CLEAN SHEETS",
    "chip": "Keeper wall!",
    "a": "#f9a825",
    "a2": "#b26a00",
    "ink": "#2e1f00",
    "icon": "glove",
    "mode": "rise",
    "row": [
      5,
      "star"
    ],
    "countPill": [
      0,
      12,
      "{v} CLEAN SHEETS"
    ]
  },
  {
    "id": "sig-x-smashking",
    "cat": "racket",
    "word": "Smash King",
    "ta": "மின்னல் ஸ்மாஷ்",
    "hero": "400 km/h!",
    "tamil": "மின்னல் ஸ்மாஷ்!",
    "sub": "<b>Smash speed 400 km/h</b> — shuttle theriyave illa, point mudinjudhu.",
    "pill": "FASTEST SMASH",
    "chip": "Shuttle theriyala!",
    "a": "#22d3ee",
    "a2": "#2563eb",
    "icon": "shuttle",
    "mode": "count",
    "num": [
      0,
      400
    ],
    "side": [
      "shuttle",
      "bolt"
    ]
  },
  {
    "id": "sig-x-rally",
    "cat": "racket",
    "word": "Rally Master",
    "ta": "ரேலி மாஸ்டர்",
    "hero": "Rally Master!",
    "tamil": "ரேலி மாஸ்டர்!",
    "sub": "<b>87-shot rally</b> — rendu perum vidala, kadaisila point nammadhu.",
    "pill": "0 SHOTS • ONE POINT",
    "chip": "Vidama pudichaan!",
    "a": "#00e5a0",
    "a2": "#00b8d9",
    "ink": "#04231a",
    "icon": "shuttle",
    "mode": "orbit",
    "orbit": 6,
    "orbitIcon": "shuttle",
    "countPill": [
      0,
      87,
      "{v} SHOTS • ONE POINT"
    ]
  },
  {
    "id": "sig-x-gamepoint",
    "cat": "racket",
    "word": "Game Point",
    "ta": "கேம் பாயிண்ட்",
    "hero": "Game Point!",
    "tamil": "கேம் பாயிண்ட்!",
    "sub": "<b>20–19 • game point</b> — oru point dhaan, game nammadhu.",
    "pill": "20–19 • GAME POINT",
    "chip": "Oru point dhaan!",
    "a": "#ffc21c",
    "a2": "#ff8a00",
    "ink": "#3a2400",
    "icon": "racket",
    "mode": "slam",
    "main": "shuttle",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-monsterblock",
    "cat": "court",
    "word": "Monster Block",
    "ta": "மான்ஸ்டர் பிளாக்",
    "hero": "Monster Block!",
    "tamil": "மான்ஸ்டர் பிளாக்!",
    "sub": "<b>Wall at the net</b> — spike return poachu. Blocker monster!",
    "pill": "BLOCKED AT NET",
    "chip": "Spike return!",
    "a": "#a78bfa",
    "a2": "#7c3aed",
    "ink": "#1e0a4a",
    "icon": "volleyball",
    "mode": "clash",
    "main": "star",
    "side": [
      "glove",
      "volleyball"
    ]
  },
  {
    "id": "sig-x-acestreak",
    "cat": "court",
    "word": "Ace Streak",
    "ta": "ஏஸ் தொடர்",
    "hero": "Ace Streak!",
    "tamil": "ஏஸ் தொடர்!",
    "sub": "<b>4 aces in a row</b> — serve dhaan weapon, return illa.",
    "pill": "4 ACES STRAIGHT",
    "chip": "Serve weapon!",
    "a": "#38bdf8",
    "a2": "#2563eb",
    "icon": "volleyball",
    "mode": "rain",
    "row": [
      4,
      "bolt"
    ]
  },
  {
    "id": "sig-x-setpoint",
    "cat": "court",
    "word": "Set Point",
    "ta": "செட் பாயிண்ட்",
    "hero": "Set Point!",
    "tamil": "செட் பாயிண்ட்!",
    "sub": "<b>24–23 • set point</b> — oru point, set nammadhu.",
    "pill": "24–23 • SET POINT",
    "chip": "Set nammadhu!",
    "a": "#f472b6",
    "a2": "#db2777",
    "ink": "#4a0e2a",
    "icon": "volleyball",
    "mode": "slam",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-triple",
    "cat": "court",
    "word": "Triple Double",
    "ta": "டிரிபிள் டபுள்",
    "hero": "Triple Double!",
    "tamil": "டிரிபிள் டபுள்!",
    "sub": "<b>24 pts • 11 reb • 10 ast</b> — ella department-layum king.",
    "pill": "24 • 11 • 10",
    "chip": "Ella department king!",
    "a": "#ff8a00",
    "a2": "#c2410c",
    "ink": "#3a1c00",
    "icon": "basketball",
    "mode": "orbit",
    "orbit": 3,
    "orbitIcon": "star"
  },
  {
    "id": "sig-x-clutch",
    "cat": "court",
    "word": "Clutch Shot",
    "ta": "கிளட்ச் ஷாட்",
    "hero": "Clutch Shot!",
    "tamil": "கிளட்ச் ஷாட்!",
    "sub": "<b>Last 3 seconds</b> — pressure shot, net swish. Ice cold!",
    "pill": "0.0 ON THE CLOCK",
    "chip": "Ice cold shot!",
    "a": "#ff5a2e",
    "a2": "#d81f26",
    "ink": "#fff7ed",
    "icon": "basketball",
    "mode": "count",
    "num": [
      0,
      3
    ],
    "side": [
      "basketball",
      "timer"
    ]
  },
  {
    "id": "sig-x-alley",
    "cat": "court",
    "word": "Alley-Oop",
    "ta": "அலி-ஊப்",
    "hero": "Alley-Oop!",
    "tamil": "அலி-ஊப்!",
    "sub": "<b>Pass + dunk combo</b> — teamwork poster moment.",
    "pill": "POSTER MOMENT",
    "chip": "Poster moment!",
    "a": "#ffd60a",
    "a2": "#ff8a00",
    "icon": "basketball",
    "mode": "spin",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-seasonmvp",
    "cat": "court",
    "word": "Season MVP",
    "ta": "சீசன் MVP",
    "hero": "Season MVP!",
    "tamil": "சீசன் MVP!",
    "sub": "<b>28 points per game</b> — season full dominance. MVP crown nammadhu.",
    "pill": "0 PPG • SEASON",
    "chip": "Full dominance!",
    "a": "#f9a825",
    "a2": "#b26a00",
    "ink": "#2e1f00",
    "icon": "medal",
    "mode": "rise",
    "row": [
      5,
      "star"
    ],
    "countPill": [
      0,
      28,
      "{v} PPG • SEASON"
    ]
  },
  {
    "id": "sig-x-acemachine",
    "cat": "racket",
    "word": "Ace Machine",
    "ta": "ஏஸ் மெஷின்",
    "hero": "Ace Machine!",
    "tamil": "ஏஸ் மெஷின்!",
    "sub": "<b>18 aces • one match</b> — serve return pandradhey kashtam.",
    "pill": "0 ACES • ONE MATCH",
    "chip": "Return kashtam!",
    "a": "#a3e635",
    "a2": "#65a30d",
    "ink": "#1c2b00",
    "icon": "tennis",
    "mode": "avatar",
    "avatar": "priya",
    "badge": "tennis",
    "countPill": [
      0,
      18,
      "{v} ACES • ONE MATCH"
    ]
  },
  {
    "id": "sig-x-breakback",
    "cat": "racket",
    "word": "Break Back",
    "ta": "பிரேக் பேக்",
    "hero": "Break Back!",
    "tamil": "பிரேக் பேக்!",
    "sub": "<b>Broken, then broke back</b> — momentum thirumbiduchu.",
    "pill": "MOMENTUM SHIFT",
    "chip": "Momentum thirumbiduchu!",
    "a": "#00e5a0",
    "a2": "#059669",
    "ink": "#04231a",
    "icon": "tennis",
    "mode": "clash",
    "main": "star",
    "side": [
      "tennis",
      "bolt"
    ]
  },
  {
    "id": "sig-x-tiebreak",
    "cat": "racket",
    "word": "Tiebreak King",
    "ta": "டைபிரேக்",
    "hero": "Tiebreak!",
    "tamil": "டைபிரேக்!",
    "sub": "<b>7–5 tiebreak</b> — nerve control semma, set nammadhu.",
    "pill": "7–5 • TIEBREAK WON",
    "chip": "Nerve control!",
    "a": "#eab308",
    "a2": "#a16207",
    "ink": "#332500",
    "icon": "tennis",
    "mode": "slam",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-spin",
    "cat": "racket",
    "word": "Spin Master",
    "ta": "ஸ்பின் மாஸ்டர்",
    "hero": "Spin Master!",
    "tamil": "ஸ்பின் மாஸ்டர்!",
    "sub": "<b>Heavy topspin</b> — ball curve aagi table-la vizhum. Return illa!",
    "pill": "UNRETURNABLE SPIN",
    "chip": "Curve semma!",
    "a": "#f472b6",
    "a2": "#db2777",
    "ink": "#4a0e2a",
    "icon": "ttbat",
    "mode": "spin",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-deuceking",
    "cat": "racket",
    "word": "Deuce King",
    "ta": "டியூஸ் ராஜா",
    "hero": "Deuce King!",
    "tamil": "டியூஸ் ராஜா!",
    "sub": "<b>12–10 deuce battle</b> — vidama pudichaan, game nammadhu.",
    "pill": "12–10 • GAME WON",
    "chip": "Vidama pudichaan!",
    "a": "#22d3ee",
    "a2": "#0284c7",
    "icon": "ttbat",
    "mode": "slam",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-pcorner",
    "cat": "court",
    "word": "Penalty Corner",
    "ta": "பெனால்டி கார்னர்",
    "hero": "Penalty Corner!",
    "tamil": "பெனால்டி கார்னர்!",
    "sub": "<b>Drag flick goal</b> — speed + accuracy, keeper-ku chance illa.",
    "pill": "DRAG FLICK GOAL",
    "chip": "Speed + accuracy!",
    "a": "#34d399",
    "a2": "#059669",
    "ink": "#04231a",
    "icon": "hockey",
    "mode": "orbit",
    "orbit": 5,
    "orbitIcon": "star"
  },
  {
    "id": "sig-x-stick",
    "cat": "court",
    "word": "Stick Wizard",
    "ta": "ஸ்டிக் மந்திரம்",
    "hero": "Stick Wizard!",
    "tamil": "ஸ்டிக் மந்திரம்!",
    "sub": "<b>Dribble magic</b> — defenders ellarum statue aayitanga.",
    "pill": "DRIBBLE MAGIC",
    "chip": "Defenders statue!",
    "a": "#38bdf8",
    "a2": "#2563eb",
    "icon": "hockey",
    "mode": "spin",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-wallkeeper",
    "cat": "court",
    "word": "Wall Keeper",
    "ta": "சுவர் கீப்பர்",
    "hero": "Wall Keeper!",
    "tamil": "சுவர் கீப்பர்!",
    "sub": "<b>Penalty stroke saved</b> — keeper wall dhaan, goal illa.",
    "pill": "STROKE SAVED",
    "chip": "Keeper wall!",
    "a": "#2563eb",
    "a2": "#1e3a8a",
    "ink": "#eff6ff",
    "icon": "glove",
    "mode": "clash",
    "main": "star",
    "side": [
      "glove",
      "hockey"
    ]
  },
  {
    "id": "sig-x-goldrush",
    "cat": "speed",
    "word": "Gold Rush",
    "ta": "தங்க வேட்டை",
    "hero": "Gold Rush!",
    "tamil": "தங்க வேட்டை!",
    "sub": "<b>100m gold</b> — finish line first. Medal nammadhu!",
    "pill": "100M • GOLD",
    "chip": "Medal nammadhu!",
    "a": "#ffc21c",
    "a2": "#d99a00",
    "ink": "#3a2400",
    "icon": "medal",
    "mode": "rise",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-pb",
    "cat": "speed",
    "word": "Personal Best",
    "ta": "சொந்த சாதனை",
    "hero": "Personal Best!",
    "tamil": "சொந்த சாதனை!",
    "sub": "<b>9.98 seconds</b> — sondha record-a odachaan. PB moment!",
    "pill": "9.98s • NEW PB",
    "chip": "Record odachaan!",
    "a": "#ff8a00",
    "a2": "#d81f26",
    "ink": "#3a1c00",
    "icon": "shoe",
    "mode": "slam",
    "row": [
      4,
      "bolt"
    ]
  },
  {
    "id": "sig-x-javelin",
    "cat": "speed",
    "word": "Javelin King",
    "ta": "ஈட்டி ராஜா",
    "hero": "Javelin King!",
    "tamil": "ஈட்டி ராஜா!",
    "sub": "<b>89m gold throw</b> — eetti parandhu poachu, gold nammadhu.",
    "pill": "0m • GOLD THROW",
    "chip": "Gold throw!",
    "a": "#f43f5e",
    "a2": "#881337",
    "ink": "#fff1f5",
    "icon": "javelin",
    "mode": "orbit",
    "orbit": 5,
    "orbitIcon": "star",
    "countPill": [
      0,
      89,
      "{v}m • GOLD THROW"
    ]
  },
  {
    "id": "sig-x-splash",
    "cat": "speed",
    "word": "Splash Gold",
    "ta": "நீச்சல் தங்கம்",
    "hero": "Splash Gold!",
    "tamil": "நீச்சல் தங்கம்!",
    "sub": "<b>Freestyle gold</b> — wall touch first, medal confirm.",
    "pill": "FREESTYLE • GOLD",
    "chip": "Wall touch first!",
    "a": "#22d3ee",
    "a2": "#0284c7",
    "icon": "wave",
    "mode": "rise",
    "main": "medal",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-butterfly",
    "cat": "speed",
    "word": "Butterfly King",
    "ta": "பட்டாம்பூச்சி நீச்சல்",
    "hero": "Butterfly!",
    "tamil": "பட்டாம்பூச்சி நீச்சல்!",
    "sub": "<b>Butterfly final win</b> — power + rhythm, gold nammadhu.",
    "pill": "BUTTERFLY • GOLD",
    "chip": "Power + rhythm!",
    "a": "#2563eb",
    "a2": "#1e3a8a",
    "ink": "#eff6ff",
    "icon": "wave",
    "mode": "spin",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-checkmate",
    "cat": "mind",
    "word": "Checkmate",
    "ta": "செக்மேட்",
    "hero": "Checkmate!",
    "tamil": "செக்மேட்!",
    "sub": "<b>King falls</b> — game mudinjudhu. Mind dhaan weapon.",
    "pill": "KING DOWN • GAME OVER",
    "chip": "Mind dhaan weapon!",
    "a": "#e7e5e4",
    "a2": "#a78bfa",
    "ink": "#1c1917",
    "icon": "king",
    "mode": "slam",
    "row": [
      5,
      "star"
    ]
  },
  {
    "id": "sig-x-brilliant",
    "cat": "mind",
    "word": "Brilliant Move",
    "ta": "அற்புத நகர்வு",
    "hero": "Brilliant!!",
    "tamil": "அற்புத நகர்வு!",
    "sub": "<b>!! brilliant move</b> — engine kooda shock aagum move.",
    "pill": "!! ENGINE APPROVED",
    "chip": "Engine shock!",
    "a": "#a78bfa",
    "a2": "#7c3aed",
    "ink": "#1e0a4a",
    "icon": "knight",
    "mode": "orbit",
    "orbit": 6,
    "orbitIcon": "star"
  },
  {
    "id": "sig-x-blitz",
    "cat": "mind",
    "word": "Blitz King",
    "ta": "பிளிட்ஸ் ராஜா",
    "hero": "Blitz King!",
    "tamil": "பிளிட்ஸ் ராஜா!",
    "sub": "<b>42 moves • 3 minutes</b> — speed chess, mind lightning.",
    "pill": "3 MIN • BLITZ WIN",
    "chip": "Mind lightning!",
    "a": "#ffd60a",
    "a2": "#ff8a00",
    "icon": "timer",
    "mode": "count",
    "num": [
      0,
      42
    ],
    "side": [
      "timer",
      "king"
    ]
  },
  {
    "id": "sig-x-fanwave",
    "cat": "fans",
    "word": "Fan Wave",
    "ta": "ரசிகர் அலை",
    "hero": "Fan Wave!",
    "tamil": "ரசிகர் அலை!",
    "sub": "<b>Stadium wave</b> — full crowd onnu serndha energy vera level.",
    "pill": "FULL STADIUM WAVE",
    "chip": "Energy vera level!",
    "a": "#38bdf8",
    "a2": "#2563eb",
    "icon": "people",
    "mode": "rain",
    "row": [
      6,
      "heart"
    ]
  },
  {
    "id": "sig-x-record",
    "cat": "fans",
    "word": "Record Broken",
    "ta": "சாதனை முறிவு",
    "hero": "Record Broken!",
    "tamil": "சாதனை முறிவு!",
    "sub": "<b>New record</b> — pazhaya record odanjudhu, pudhu history start.",
    "pill": "NEW RECORD SET",
    "chip": "Pudhu history!",
    "a": "#f43f5e",
    "a2": "#881337",
    "ink": "#fff1f5",
    "icon": "chart",
    "mode": "slam",
    "row": [
      6,
      "star"
    ]
  },
  {
    "id": "sig-x-countdown",
    "cat": "fans",
    "word": "Countdown",
    "ta": "தயாரா",
    "hero": "3-2-1 GO!",
    "tamil": "தயாரா?",
    "sub": "<b>Match countdown</b> — 3, 2, 1... GO! Stadium ready, fans ready.",
    "pill": "MATCH STARTS NOW",
    "chip": "Stadium ready!",
    "a": "#00e5a0",
    "a2": "#00b8d9",
    "ink": "#04231a",
    "icon": "timer",
    "mode": "count",
    "num": [
      3,
      0
    ],
    "side": [
      "timer",
      "flag"
    ],
    "numFormat": "countdown"
  },
  {
    "id": "sig-x-streak10",
    "cat": "fans",
    "word": "10-Win Streak",
    "ta": "10 வெற்றி தொடர்",
    "hero": "10-Win Streak!",
    "tamil": "10 வெற்றி தொடர்!",
    "sub": "<b>10 wins straight</b> — tholvi marandhu poachu. Unbeaten run!",
    "pill": "UNBEATEN RUN",
    "chip": "Tholvi marandhu poachu!",
    "a": "#ff5a2e",
    "a2": "#d81f26",
    "ink": "#fff7ed",
    "icon": "flame",
    "mode": "count",
    "num": [
      0,
      10
    ],
    "side": [
      "flame",
      "trophy"
    ]
  },
  {
    "id": "sig-x-dreamteam",
    "cat": "fans",
    "word": "Dream Team",
    "ta": "கனவு அணி",
    "hero": "Dream Team!",
    "tamil": "கனவு அணி!",
    "sub": "<b>Dream XI selected</b> — unga team, unga pride. Lock panniyachu!",
    "pill": "DREAM XI LOCKED",
    "chip": "Unga pride!",
    "a": "#7c3aed",
    "a2": "#4c1d95",
    "ink": "#f3efff",
    "icon": "people",
    "mode": "rise",
    "row": [
      5,
      "star"
    ]
  }
];

export interface RecordTimingEntry {
  event: string;
  holder: string;
  time: string;
  chase?: number;
  label?: string;
}

export const RECORD_TIMINGS: Record<'world' | 'india' | 'swimming', RecordTimingEntry[]> = {
  "world": [
    {
      "event": "100m",
      "holder": "Usain Bolt • Jamaica • 2009",
      "time": "9.58s",
      "chase": 9.58,
      "label": "WR 9.58 • Bolt"
    },
    {
      "event": "200m",
      "holder": "Usain Bolt • Jamaica • 2009",
      "time": "19.19s",
      "chase": 19.19,
      "label": "WR 19.19 • Bolt"
    },
    {
      "event": "400m",
      "holder": "Wayde van Niekerk • South Africa • 2016",
      "time": "43.03s",
      "chase": 43.03,
      "label": "WR 43.03 • van Niekerk"
    },
    {
      "event": "800m",
      "holder": "David Rudisha • Kenya • 2012",
      "time": "1:40.91",
      "chase": 100.91,
      "label": "WR 1:40.91 • Rudisha"
    },
    {
      "event": "1500m",
      "holder": "Hicham El Guerrouj • Morocco • 1998",
      "time": "3:26.00",
      "chase": 206,
      "label": "WR 3:26.00 • El Guerrouj"
    },
    {
      "event": "100m Women",
      "holder": "Florence Griffith-Joyner • USA • 1988",
      "time": "10.49s",
      "chase": 10.49,
      "label": "WR 10.49 • Flo-Jo"
    },
    {
      "event": "400m Women",
      "holder": "Marita Koch • East Germany • 1985",
      "time": "47.60s",
      "chase": 47.6,
      "label": "WR 47.60 • Koch"
    },
    {
      "event": "Marathon",
      "holder": "Kelvin Kiptum • Kenya • 2023",
      "time": "2:00:35"
    },
    {
      "event": "Javelin",
      "holder": "Jan Zelezny • Czechia • 1996",
      "time": "98.48m"
    },
    {
      "event": "High Jump",
      "holder": "Javier Sotomayor • Cuba • 1993",
      "time": "2.45m"
    }
  ],
  "india": [
    {
      "event": "100m Women",
      "holder": "Dutee Chand • India record • 2021",
      "time": "11.17s",
      "chase": 11.17,
      "label": "India 11.17 • Dutee"
    },
    {
      "event": "200m",
      "holder": "Amiya Mallick • India record • 2016",
      "time": "20.63s",
      "chase": 20.63,
      "label": "India 20.63 • Mallick"
    },
    {
      "event": "400m Women",
      "holder": "Hima Das • India record • 2018",
      "time": "50.79s",
      "chase": 50.79,
      "label": "India 50.79 • Hima Das"
    },
    {
      "event": "800m Women",
      "holder": "Tintu Luka • India record • 2010",
      "time": "1:59.17",
      "chase": 119.17,
      "label": "India 1:59.17 • Tintu"
    },
    {
      "event": "3000m Steeplechase",
      "holder": "Avinash Sable • India record • 2024",
      "time": "8:09.91"
    },
    {
      "event": "Javelin",
      "holder": "Neeraj Chopra • India record • 2022",
      "time": "89.94m"
    },
    {
      "event": "Long Jump",
      "holder": "Jeswin Aldrin • India record • 2023",
      "time": "8.42m"
    },
    {
      "event": "Shot Put",
      "holder": "Tajinderpal Singh Toor • India record • 2023",
      "time": "21.77m"
    }
  ],
  "swimming": [
    {
      "event": "50m Freestyle",
      "holder": "Cesar Cielo • Brazil • 2009",
      "time": "20.91s",
      "chase": 20.91,
      "label": "WR 20.91 • Cielo"
    },
    {
      "event": "100m Freestyle",
      "holder": "Pan Zhanle • China • 2024",
      "time": "46.40s",
      "chase": 46.4,
      "label": "WR 46.40 • Pan"
    },
    {
      "event": "100m Butterfly",
      "holder": "Caeleb Dressel • USA • 2021",
      "time": "49.45s",
      "chase": 49.45,
      "label": "WR 49.45 • Dressel"
    },
    {
      "event": "200m Butterfly",
      "holder": "Kristof Milak • Hungary • 2022",
      "time": "1:50.34",
      "chase": 110.34,
      "label": "WR 1:50.34 • Milak"
    },
    {
      "event": "50m Freestyle Women",
      "holder": "Sarah Sjostrom • Sweden • 2023",
      "time": "23.61s",
      "chase": 23.61,
      "label": "WR 23.61 • Sjostrom"
    },
    {
      "event": "100m Freestyle Women",
      "holder": "Sarah Sjostrom • Sweden • 2017",
      "time": "51.71s",
      "chase": 51.71,
      "label": "WR 51.71 • Sjostrom"
    }
  ]
};

export interface LivingAthleteProfile {
  id: string;
  name: string;
  short?: string;
  sport: string;
  role: string;
  team: string;
  accent: string;
  accent2: string;
  tagline: string;
  stats: Array<{ label: string; value: string | number; suffix?: string; key?: string }>;
  form: number[];
  badges: string[];
  followers: number;
  verified: boolean;
}

export const LIVING_ATHLETES: LivingAthleteProfile[] = [
  {
    "id": "jadeja",
    "name": "R. Jadeja",
    "sport": "Cricket",
    "role": "All-rounder",
    "team": "CSK",
    "accent": "#ffd60a",
    "accent2": "#ff8a00",
    "tagline": "Bat, ball, field — ellame namma area",
    "stats": [
      {
        "label": "Matches",
        "value": 142,
        "suffix": ""
      },
      {
        "label": "MVP points",
        "value": 986,
        "suffix": ""
      },
      {
        "label": "Followers",
        "value": 45210,
        "suffix": "",
        "key": "followers"
      }
    ],
    "form": [
      72,
      88,
      64,
      95,
      100
    ],
    "badges": [
      "MVP × 9",
      "Hat-trick Hero",
      "Captain",
      "100 Matches",
      "Fan Favourite"
    ],
    "followers": 45210,
    "verified": false
  },
  {
    "id": "karthik",
    "name": "A. Karthik",
    "sport": "Kabaddi",
    "role": "Raider",
    "team": "CHE",
    "accent": "#ff8a00",
    "accent2": "#ffd60a",
    "tagline": "Midline cross panna, points guarantee",
    "stats": [
      {
        "label": "Matches",
        "value": 98,
        "suffix": ""
      },
      {
        "label": "Raid points",
        "value": 612,
        "suffix": ""
      },
      {
        "label": "Followers",
        "value": 28740,
        "suffix": "",
        "key": "followers"
      }
    ],
    "form": [
      58,
      76,
      92,
      70,
      98
    ],
    "badges": [
      "Super Raid × 12",
      "Do-or-Die King",
      "All Out Hero",
      "MVP × 6"
    ],
    "followers": 28740,
    "verified": false
  },
  {
    "id": "rahul",
    "name": "V. Rahul",
    "sport": "Football",
    "role": "Striker",
    "team": "CFC",
    "accent": "#00e5a0",
    "accent2": "#22d3ee",
    "tagline": "Box-kulla vandha, goal dhaan",
    "stats": [
      {
        "label": "Matches",
        "value": 87,
        "suffix": ""
      },
      {
        "label": "Goals",
        "value": 64,
        "suffix": ""
      },
      {
        "label": "Followers",
        "value": 39180,
        "suffix": "",
        "key": "followers"
      }
    ],
    "form": [
      66,
      54,
      84,
      90,
      100
    ],
    "badges": [
      "Hat-trick × 4",
      "Golden Boot",
      "Penalty Hero",
      "MVP × 7"
    ],
    "followers": 39180,
    "verified": false
  },
  {
    "id": "priya",
    "name": "A. Priya",
    "sport": "Tennis",
    "role": "Singles Champion",
    "team": "IND",
    "accent": "#a3e635",
    "accent2": "#00e5a0",
    "tagline": "Ace adicha, crowd silent aagidum",
    "stats": [
      {
        "label": "Matches",
        "value": 76,
        "suffix": ""
      },
      {
        "label": "Titles",
        "value": 11,
        "suffix": ""
      },
      {
        "label": "Followers",
        "value": 24560,
        "suffix": "",
        "key": "followers"
      }
    ],
    "form": [
      80,
      92,
      74,
      88,
      96
    ],
    "badges": [
      "Champion × 11",
      "Ace Queen",
      "Comeback Star",
      "MVP × 8"
    ],
    "followers": 24560,
    "verified": false
  }
];

export const SPIN_PRIZES = [
  { label: '100 XP', color: '#f97316' },
  { label: 'Badge', color: '#8b5cf6' },
  { label: '500 MVP', color: '#10b981' },
  { label: 'Avatar', color: '#ec4899' },
  { label: 'Free Entry', color: '#06b6d4' },
  { label: '50 XP', color: '#eab308' },
  { label: 'Jackpot', color: '#ef4444' },
  { label: 'Try Again', color: '#475569' },
];

export const STATUS_POSTER_KINDS = {
  mvp: { head: 'MVP of the Match', line: '186 pts • CSK win by 18 runs', file: 'mvp' },
  six: { head: 'Six! Last Over', line: 'Need 6 off 1 — done in style', file: 'six' },
  century: { head: 'Century! 100*', line: '100 off 58 balls • 9 fours, 4 sixes', file: 'century' },
} as const;

export function getMegaIconSvg(name: string, accent = '#ffd60a', accent2 = '#ff8a00'): string {
  const vb = name === 'glove' ? '0 0 120 140' : name === 'cap' ? '0 0 200 140' : '0 0 100 100';
  const P: Record<string, string> = {
            ball: '<circle cx="50" cy="50" r="40" fill="#d81f26" stroke="#7a0d12" stroke-width="3"/><path d="M34 18 Q50 50 34 82M66 18 Q50 50 66 82" fill="none" stroke="#ffe9d6" stroke-width="4" stroke-dasharray="5 4.5" stroke-linecap="round"/><ellipse cx="36" cy="30" rx="13" ry="7" fill="rgba(255,255,255,.8)" transform="rotate(-28 36 30)"/>',
            ballW: '<circle cx="50" cy="50" r="40" fill="#ffffff" stroke="#9db4dd" stroke-width="3"/><path d="M34 18 Q50 50 34 82M66 18 Q50 50 66 82" fill="none" stroke="#d81f26" stroke-width="4" stroke-dasharray="5 4.5" stroke-linecap="round"/><ellipse cx="36" cy="30" rx="13" ry="7" fill="rgba(255,255,255,.9)" transform="rotate(-28 36 30)"/>',
            bat: '<rect x="45" y="2" width="10" height="34" rx="5" fill="#07122b"/><path d="M34 34 h32 l4 54 a8 8 0 0 1 -8 8 H38 a8 8 0 0 1 -8 -8 Z" fill="#f2c877" stroke="#8a5a00" stroke-width="3"/><path d="M32 56 h36" stroke="#d81f26" stroke-width="7"/><path d="M50 42 v46" stroke="rgba(138,90,0,.5)" stroke-width="3"/>',
            stumps: '<g fill="#ffb300" stroke="#b45309" stroke-width="2.5"><rect x="20" y="24" width="13" height="66" rx="5"/><rect x="43.5" y="24" width="13" height="66" rx="5"/><rect x="67" y="24" width="13" height="66" rx="5"/></g><rect x="24" y="12" width="22" height="8" rx="4" fill="#ffe45c"/><rect x="54" y="12" width="22" height="8" rx="4" fill="#ffe45c"/>',
            glove: '<g fill="' + accent + '" stroke="#ffffff" stroke-width="3"><rect x="20" y="10" width="15" height="50" rx="7.5"/><rect x="41" y="3" width="15" height="57" rx="7.5"/><rect x="62" y="7" width="15" height="53" rx="7.5"/><rect x="83" y="17" width="15" height="43" rx="7.5"/><path d="M16 52h86v42c0 25-17 39-43 39S16 119 16 94Z"/><ellipse cx="12" cy="86" rx="11" ry="24" transform="rotate(-28 12 86)"/></g>',
            shield: '<path d="M50 5 L85 17 V47 C85 72 68 89 50 97 C32 89 15 72 15 47 V17 Z" fill="' + accent + '" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round"/><path d="M33 50 l12 12 l23 -26" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>',
            star: '<path d="M50 5 L62 37 L96 38 L69 59 L79 93 L50 72 L21 93 L31 59 L4 38 L38 37 Z" fill="#ffd60a" stroke="#fff3b0" stroke-width="3.5" stroke-linejoin="round"/>',
            bolt: '<path d="M57 3 L20 57 H43 L37 97 L79 41 H54 Z" fill="#ffd60a" stroke="#fff3b0" stroke-width="3.5" stroke-linejoin="round"/>',
            heart: '<path d="M50 88 C18 65 6 48 6 31 a22 22 0 0 1 44-7 a22 22 0 0 1 44 7 c0 17-12 34-44 57Z" fill="#ec4899" stroke="#ffd9e6" stroke-width="3.5"/><ellipse cx="32" cy="30" rx="11" ry="7" fill="rgba(255,255,255,.6)" transform="rotate(-24 32 30)"/>',
            crown: '<path d="M9 72 L17 29 L38 52 L50 20 L62 52 L83 29 L91 72 Z" fill="#ffc21c" stroke="#ffec9e" stroke-width="4" stroke-linejoin="round"/><rect x="9" y="72" width="82" height="13" rx="5" fill="#b45309"/><circle cx="50" cy="60" r="7" fill="#ec4899"/><circle cx="28" cy="64" r="5" fill="#22d3ee"/><circle cx="72" cy="64" r="5" fill="#22d3ee"/>',
            trophy: '<path d="M28 8h44v8h14v8a18 18 0 0 1-18 18h-2.4A22 22 0 0 1 54 54.6V68h12v10H34V68h12V54.6A22 22 0 0 1 34.4 42H32A18 18 0 0 1 14 24v-8h14V8Zm0 16H22v2a10 10 0 0 0 6 9.2V24Zm44 0v11.2A10 10 0 0 0 78 26v-2h-6Z" fill="#ffc21c" stroke="#ffec9e" stroke-width="3" stroke-linejoin="round"/><path d="M50 22l3.4 7 7.6.8-5.6 5.2 1.5 7.5L50 38.6l-6.9 3.9 1.5-7.5L39 29.8l7.6-.8Z" fill="#b45309"/><rect x="28" y="78" width="44" height="10" rx="4" fill="#2a1c00"/>',
            medal: '<path d="M34 4 L50 36 L66 4 L82 4 L63 46 H37 L18 4 Z" fill="' + accent + '" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="68" r="27" fill="#ffc21c" stroke="#ffec9e" stroke-width="4"/><path d="M50 52 l4.6 9.6 10.6 1.2-7.8 7.2 2.1 10.4-9.5-5.3-9.5 5.3 2.1-10.4-7.8-7.2 10.6-1.2Z" fill="#b45309"/>',
            target: '<circle cx="50" cy="50" r="43" fill="#ffffff"/><circle cx="50" cy="50" r="32" fill="' + accent + '"/><circle cx="50" cy="50" r="20" fill="#ffffff"/><circle cx="50" cy="50" r="9" fill="#d81f26"/><path d="M50 50 L84 16" stroke="#07122b" stroke-width="6" stroke-linecap="round"/><path d="M84 16 l-14 1 M84 16 l-1 14" stroke="#ffd60a" stroke-width="7" stroke-linecap="round"/>',
            football: '<circle cx="50" cy="50" r="42" fill="#ffffff" stroke="#9db4dd" stroke-width="3"/><path d="M50 34 L65 45 L59 63 L41 63 L35 45 Z" fill="#101828"/><g fill="#101828"><path d="M50 8 L62 16 L56 28 L44 28 L38 16 Z"/><path d="M88 36 L92 52 L78 58 L68 47 L74 34 Z"/><path d="M12 36 L26 34 L32 47 L22 58 L8 52 Z"/><path d="M34 88 L40 72 L54 76 L52 92 Z"/><path d="M66 88 L48 92 L46 76 L60 72 Z" opacity=".85"/></g><ellipse cx="34" cy="28" rx="14" ry="8" fill="rgba(255,255,255,.75)" transform="rotate(-28 34 28)"/>',
            boot: '<path d="M22 12h27v35l35 14c8 3 12 8 12 14v7H22v-9c6-2 10-6 10-13V33c0-8-4-14-10-21Z" fill="#f9a825" stroke="#ffec9e" stroke-width="4" stroke-linejoin="round"/><path d="M17 82h83v9H17Z" fill="#6d4c00"/><path d="M37 40l19 8M37 54l19 8" stroke="#8a5a00" stroke-width="5" stroke-linecap="round"/>',
            shuttle: '<path d="M18 8 h64 l-14 44 H32 Z" fill="#ffffff" stroke="' + accent + '" stroke-width="3.5" stroke-linejoin="round"/><path d="M34 10 l6 40M50 10 v40M66 10 l-6 40" stroke="' + accent + '" stroke-width="3.5"/><path d="M30 52 h40 a20 20 0 0 1 -40 0Z" fill="#ffd60a" stroke="#d99a00" stroke-width="3" transform="translate(0 14)"/><path d="M24 58 h52" stroke="' + accent2 + '" stroke-width="6" stroke-linecap="round"/>',
            racket: '<ellipse cx="40" cy="38" rx="30" ry="35" fill="rgba(255,255,255,.16)" stroke="' + accent + '" stroke-width="7"/><path d="M24 14 v48M40 6 v64M56 14 v48M14 26 h52M12 42 h56M16 58 h48" stroke="rgba(255,255,255,.75)" stroke-width="3"/><path d="M60 66 L86 94" stroke="#07122b" stroke-width="11" stroke-linecap="round"/><path d="M74 80 L86 94" stroke="' + accent2 + '" stroke-width="11" stroke-linecap="round"/>',
            volleyball: '<circle cx="50" cy="50" r="42" fill="#ffffff" stroke="#9db4dd" stroke-width="3"/><path d="M14 30 Q50 52 86 30 L86 44 Q50 66 14 44 Z" fill="' + accent + '"/><path d="M20 84 Q42 56 34 16 M80 84 Q58 56 66 16" fill="none" stroke="' + accent2 + '" stroke-width="6"/><ellipse cx="34" cy="26" rx="13" ry="7" fill="rgba(255,255,255,.8)" transform="rotate(-28 34 26)"/>',
            basketball: '<circle cx="50" cy="50" r="42" fill="#f97316" stroke="#7c2d12" stroke-width="3.5"/><path d="M8 50 h84M50 8 v84M22 20 Q50 50 22 80M78 20 Q50 50 78 80" fill="none" stroke="#431407" stroke-width="4"/><ellipse cx="34" cy="28" rx="13" ry="7" fill="rgba(255,255,255,.55)" transform="rotate(-28 34 28)"/>',
            tennis: '<circle cx="50" cy="50" r="42" fill="#aeea00" stroke="#5c8a00" stroke-width="3.5"/><path d="M18 20 Q50 50 18 80M82 20 Q50 50 82 80" fill="none" stroke="#ffffff" stroke-width="7"/><ellipse cx="35" cy="29" rx="13" ry="7" fill="rgba(255,255,255,.65)" transform="rotate(-28 35 29)"/>',
            ttbat: '<circle cx="42" cy="42" r="33" fill="#d81f26" stroke="#ffffff" stroke-width="3.5"/><circle cx="42" cy="42" r="24" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="3"/><rect x="60" y="60" width="15" height="36" rx="7" fill="#f2c877" stroke="#8a5a00" stroke-width="3" transform="rotate(-45 67 78)"/><circle cx="80" cy="22" r="11" fill="#ffffff" stroke="#9db4dd" stroke-width="2.5"/>',
            hockey: '<path d="M72 4 L47 72 q-2 15 -17 15 H16" fill="none" stroke="' + accent + '" stroke-width="12" stroke-linecap="round"/><path d="M72 4 L64 28" stroke="#ffffff" stroke-width="12" stroke-linecap="round"/><circle cx="78" cy="84" r="12" fill="#ffffff" stroke="#9db4dd" stroke-width="3"/>',
            king: '<text x="50" y="84" text-anchor="middle" font-size="90" fill="#f8fafc" stroke="' + accent2 + '" stroke-width="1.5">♚</text>',
            knight: '<text x="50" y="84" text-anchor="middle" font-size="90" fill="#f8fafc" stroke="' + accent2 + '" stroke-width="1.5">♞</text>',
            wave: '<circle cx="76" cy="22" r="12" fill="#ffd60a"/><path d="M6 44 q11 -12 22 0 t22 0 t22 0 t22 0" fill="none" stroke="#22d3ee" stroke-width="8" stroke-linecap="round"/><path d="M6 66 q11 -12 22 0 t22 0 t22 0 t22 0" fill="none" stroke="' + accent + '" stroke-width="8" stroke-linecap="round"/><path d="M6 88 q11 -12 22 0 t22 0 t22 0 t22 0" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity=".8"/>',
            shoe: '<path d="M8 68 q26 -4 40 -22 l11 -13 q4 15 17 19 l13 5 q7 3 7 11 v5 H8 Z" fill="' + accent + '" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round"/><rect x="6" y="76" width="92" height="11" rx="5" fill="#ffffff"/><path d="M30 62 q20 -2 34 -16" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/><path d="M52 40 l8 7M62 46 l8 6" stroke="#07122b" stroke-width="4.5" stroke-linecap="round"/>',
            javelin: '<path d="M12 88 L80 20" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/><path d="M80 20 L92 6 L88 24 Z" fill="#ffd60a" stroke="#d99a00" stroke-width="2.5" stroke-linejoin="round"/><path d="M38 62 L52 48" stroke="' + accent + '" stroke-width="11" stroke-linecap="round"/><path d="M14 92 Q50 60 90 88" fill="none" stroke="' + accent + '" stroke-width="4" stroke-dasharray="7 7" stroke-linecap="round"/>',
            podium: '<path d="M50 4 l3.4 7 7.6.8-5.6 5.2 1.5 7.5L50 20.6l-6.9 3.9 1.5-7.5L39 11.8l7.6-.8Z" fill="#ffd60a"/><rect x="6" y="54" width="27" height="40" rx="4" fill="#38bdf8"/><rect x="36.5" y="34" width="27" height="60" rx="4" fill="#ffc21c"/><rect x="67" y="64" width="27" height="30" rx="4" fill="#f472b6"/><g font-family="Oswald, sans-serif" font-weight="700" font-size="20" fill="#07122b" text-anchor="middle"><text x="19.5" y="82">2</text><text x="50" y="68">1</text><text x="80.5" y="88">3</text></g>',
            cap: '<path d="M24 96C24 44 58 18 100 18s76 26 76 78Z" fill="' + accent + '" stroke="rgba(255,255,255,.8)" stroke-width="4"/><path d="M100 18v78M56 30c12 20 18 42 18 66M144 30c-12 20-18 42-18 66" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="5"/><ellipse cx="100" cy="106" rx="96" ry="18" fill="' + accent2 + '"/><ellipse cx="100" cy="101" rx="96" ry="15" fill="' + accent + '"/><circle cx="100" cy="18" r="10" fill="#ffffff"/><path d="M100 50l5 10.4 11.4 1.3-8.4 7.8 2.3 11.2-10.3-5.7-10.3 5.7 2.3-11.2-8.4-7.8L95 60.4Z" fill="#ffffff"/>',
            flame: '<path d="M50 3 C59 27 83 40 83 66 a33 33 0 1 1 -66 0 C17 45 34 34 41 19 C45 30 49 35 53 37 C49 24 47 13 50 3Z" fill="#ff5a2e" stroke="#ffb03a" stroke-width="3" stroke-linejoin="round"/><path d="M50 45 C57 57 67 62 67 74 a17 17 0 1 1 -34 0 C33 61 44 55 50 45Z" fill="#ffd60a"/>',
            rocket: '<path d="M50 3 q23 21 23 54 H27 q0 -33 23 -54Z" fill="#ffffff" stroke="' + accent + '" stroke-width="3.5" stroke-linejoin="round"/><circle cx="50" cy="34" r="10" fill="' + accent + '" stroke="#07122b" stroke-width="3"/><path d="M27 48 q-16 8 -18 26 l18 -6ZM73 48 q16 8 18 26 l-18 -6Z" fill="' + accent2 + '"/><path d="M40 62 q10 22 10 34 q0 -12 10 -34 q-10 6 -20 0Z" fill="#ffb03a"/><path d="M45 64 q5 12 5 20 q0 -8 5 -20 q-5 4 -10 0Z" fill="#ffd60a"/>',
            chart: '<rect x="12" y="58" width="16" height="32" rx="4" fill="' + accent2 + '"/><rect x="36" y="42" width="16" height="48" rx="4" fill="' + accent + '"/><rect x="60" y="26" width="16" height="64" rx="4" fill="#ffd60a"/><path d="M12 52 L40 36 L58 42 L86 14" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M68 12 h20 v20" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
            timer: '<rect x="40" y="3" width="20" height="10" rx="4" fill="' + accent2 + '"/><path d="M50 13 v9" stroke="' + accent2 + '" stroke-width="7"/><circle cx="50" cy="58" r="37" fill="#ffffff" stroke="' + accent + '" stroke-width="6"/><path d="M50 58 L50 36 M50 58 L66 66" stroke="#07122b" stroke-width="6.5" stroke-linecap="round"/><circle cx="50" cy="58" r="5" fill="#d81f26"/>',
            flag: '<rect x="24" y="6" width="7" height="90" rx="3.5" fill="#07122b"/><path d="M31 10 q20 -9 40 0 q14 6 22 1 v30 q-20 9 -40 0 q-14 -6 -22 -1 Z" fill="' + accent + '" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"/><path d="M57 15 l3.2 6.6 7.3.8-5.4 5 1.5 7.2-6.6-3.7-6.6 3.7 1.5-7.2-5.4-5 7.3-.8Z" fill="#ffffff"/>',
            people: '<circle cx="50" cy="30" r="15" fill="#ffd60a" stroke="#fff3b0" stroke-width="3"/><path d="M24 88 q0 -28 26 -28 t26 28 Z" fill="' + accent + '" stroke="#ffffff" stroke-width="3"/><circle cx="18" cy="40" r="11" fill="#ffffff"/><path d="M0 84 q2 -22 20 -24 l6 24 Z" fill="' + accent2 + '"/><circle cx="82" cy="40" r="11" fill="#ffffff"/><path d="M100 84 q-2 -22 -20 -24 l-6 24 Z" fill="' + accent2 + '"/>',
            mega: '<path d="M14 42 v18 h12 l44 22 V20 L26 42 Z" fill="' + accent + '" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round"/><path d="M26 60 l6 26 h14 l-6 -24" fill="' + accent2 + '"/><path d="M80 34 q10 16 0 34M88 26 q16 24 0 50" fill="none" stroke="#ffd60a" stroke-width="6" stroke-linecap="round"/>',
            camera: '<rect x="8" y="28" width="84" height="58" rx="12" fill="' + accent + '" stroke="#ffffff" stroke-width="3.5"/><path d="M34 28 l8 -12 h16 l8 12" fill="' + accent2 + '"/><circle cx="50" cy="57" r="19" fill="#07122b" stroke="#ffffff" stroke-width="4"/><circle cx="50" cy="57" r="9" fill="#38bdf8"/><circle cx="80" cy="40" r="4.5" fill="#ffd60a"/>',
            ticket: '<rect x="6" y="26" width="88" height="48" rx="10" fill="#ffffff" stroke="' + accent + '" stroke-width="4"/><path d="M66 28 v44" stroke="' + accent + '" stroke-width="4" stroke-dasharray="6 6"/><path d="M36 36 l4.4 9.2 10.1 1.2-7.4 6.9 2 10-9.1-5-9.1 5 2-10-7.4-6.9 10.1-1.2Z" fill="#ffc21c"/><circle cx="80" cy="50" r="7" fill="' + accent + '"/>',
            drum: '<path d="M22 34 v40 q0 12 28 12 t28 -12 V34" fill="' + accent + '" stroke="#ffffff" stroke-width="3.5"/><ellipse cx="50" cy="34" rx="28" ry="11" fill="#ffffff" stroke="' + accent2 + '" stroke-width="3.5"/><path d="M24 52 l13 12 l13 -12 l13 12 l13 -12" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linejoin="round"/><path d="M26 6 L46 28M74 6 L54 28" stroke="#f2c877" stroke-width="6" stroke-linecap="round"/><circle cx="24" cy="5" r="6" fill="#ffd60a"/><circle cx="76" cy="5" r="6" fill="#ffd60a"/>',
            bell: '<path d="M50 10 a30 30 0 0 1 30 30 c0 20 6 26 10 30 H10 c4 -4 10 -10 10 -30 a30 30 0 0 1 30 -30Z" fill="#ffc21c" stroke="#ffec9e" stroke-width="3.5" stroke-linejoin="round"/><circle cx="50" cy="82" r="9" fill="' + accent2 + '"/><path d="M14 22 q-8 14 -4 28M86 22 q8 14 4 28" fill="none" stroke="' + accent + '" stroke-width="6" stroke-linecap="round"/>',
            diamond: '<path d="M28 14 h44 l18 24 L50 92 L10 38 Z" fill="#7dd3fc" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round"/><path d="M10 38 h80M28 14 l14 24 L50 92 M72 14 L58 38 L50 92 M42 38 h16" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round"/><path d="M28 14 l14 24 h16 l14 -24" fill="rgba(255,255,255,.45)"/>',
            pin: '<path d="M50 96 C50 96 14 62 14 38 a36 36 0 1 1 72 0 C86 62 50 96 50 96Z" fill="' + accent + '" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round"/><circle cx="50" cy="38" r="17" fill="#ffffff"/><path d="M50 26 l3.7 7.7 8.5 1-6.3 5.8 1.7 8.4-7.6-4.2-7.6 4.2 1.7-8.4-6.3-5.8 8.5-1Z" fill="#ffc21c"/>',
            gift: '<rect x="16" y="42" width="68" height="50" rx="7" fill="' + accent + '" stroke="#ffffff" stroke-width="3.5"/><rect x="10" y="28" width="80" height="18" rx="7" fill="' + accent2 + '" stroke="#ffffff" stroke-width="3.5"/><rect x="44" y="28" width="12" height="64" fill="#ffd60a"/><circle cx="36" cy="18" r="11" fill="none" stroke="#ffd60a" stroke-width="6"/><circle cx="64" cy="18" r="11" fill="none" stroke="#ffd60a" stroke-width="6"/>',
            check: '<circle cx="50" cy="50" r="43" fill="' + accent + '" stroke="#ffffff" stroke-width="4"/><path d="M30 52 l14 14 l27 -31" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>',
            whistle: '<path d="M18 34 h44 l26 14 q6 4 2 12 q-8 18 -32 18 a26 26 0 0 1 -26 -26 v-6 H18 Z" fill="' + accent + '" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round"/><circle cx="56" cy="56" r="11" fill="#07122b" stroke="#ffffff" stroke-width="3.5"/><path d="M30 34 q-14 -18 4 -26" fill="none" stroke="#ffd60a" stroke-width="6" stroke-linecap="round"/>',
            infinity: '<path d="M50 50 C36 27 12 27 12 50 C12 73 36 73 50 50 C64 27 88 27 88 50 C88 73 64 73 50 50Z" fill="none" stroke="#ffd60a" stroke-width="10" stroke-linecap="round"/>'
          };
          
  const inner = P[name] || P.star;
  return `<svg viewBox="${vb}" class="w-full h-full" aria-hidden="true">${inner}</svg>`;
}
