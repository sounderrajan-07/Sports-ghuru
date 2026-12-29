/**
 * Sports Ghuru — 102 Full-3D Star Player Avatars (extracted from Prototype 3 into /public/avatars/*.jpg).
 * Zero base64 embedded in JS bundles; images load lazily on demand.
 * Note: Giannis Antetokounmpo is flagged provisional pending a corrected reference photo from owner.
 */
export interface StarAvatarItem {
  id: string;
  name: string;
  sport: string;
  roleTeam: string;
  jersey: string;
  primaryColor: string;
  secondaryColor: string;
  url: string;
  provisional?: boolean;
  provisionalReason?: string;
}

export const CHOSEN_AVATAR_STORAGE_KEY = 'sg_chosen_star_avatar_v1';

export const STAR_AVATARS: StarAvatarItem[] = [
  {
    "id": "ms-dhoni",
    "name": "MS Dhoni",
    "sport": "Cricket",
    "roleTeam": "Wicketkeeper • CSK",
    "jersey": "7",
    "primaryColor": "#f7b500",
    "secondaryColor": "#123a8f",
    "url": "/avatars/ms-dhoni.jpg"
  },
  {
    "id": "virat-kohli",
    "name": "Virat Kohli",
    "sport": "Cricket",
    "roleTeam": "Batter • RCB",
    "jersey": "18",
    "primaryColor": "#c8102e",
    "secondaryColor": "#f7b500",
    "url": "/avatars/virat-kohli.jpg"
  },
  {
    "id": "rohit-sharma",
    "name": "Rohit Sharma",
    "sport": "Cricket",
    "roleTeam": "Opener • MI",
    "jersey": "45",
    "primaryColor": "#004ba0",
    "secondaryColor": "#d1ab3e",
    "url": "/avatars/rohit-sharma.jpg"
  },
  {
    "id": "sachin-tendulkar",
    "name": "Sachin Tendulkar",
    "sport": "Cricket",
    "roleTeam": "Batter • India",
    "jersey": "10",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/sachin-tendulkar.jpg"
  },
  {
    "id": "ravindra-jadeja",
    "name": "Ravindra Jadeja",
    "sport": "Cricket",
    "roleTeam": "All-rounder • CSK",
    "jersey": "8",
    "primaryColor": "#f7b500",
    "secondaryColor": "#123a8f",
    "url": "/avatars/ravindra-jadeja.jpg"
  },
  {
    "id": "jasprit-bumrah",
    "name": "Jasprit Bumrah",
    "sport": "Cricket",
    "roleTeam": "Fast bowler • MI",
    "jersey": "93",
    "primaryColor": "#004ba0",
    "secondaryColor": "#d1ab3e",
    "url": "/avatars/jasprit-bumrah.jpg"
  },
  {
    "id": "hardik-pandya",
    "name": "Hardik Pandya",
    "sport": "Cricket",
    "roleTeam": "All-rounder • MI",
    "jersey": "33",
    "primaryColor": "#004ba0",
    "secondaryColor": "#d1ab3e",
    "url": "/avatars/hardik-pandya.jpg"
  },
  {
    "id": "rishabh-pant",
    "name": "Rishabh Pant",
    "sport": "Cricket",
    "roleTeam": "Wicketkeeper • LSG",
    "jersey": "17",
    "primaryColor": "#17449b",
    "secondaryColor": "#ef3e42",
    "url": "/avatars/rishabh-pant.jpg"
  },
  {
    "id": "shubman-gill",
    "name": "Shubman Gill",
    "sport": "Cricket",
    "roleTeam": "Opener • GT",
    "jersey": "77",
    "primaryColor": "#232a3d",
    "secondaryColor": "#b4975a",
    "url": "/avatars/shubman-gill.jpg"
  },
  {
    "id": "suryakumar-yadav",
    "name": "Suryakumar Yadav",
    "sport": "Cricket",
    "roleTeam": "Batter • MI",
    "jersey": "63",
    "primaryColor": "#004ba0",
    "secondaryColor": "#d1ab3e",
    "url": "/avatars/suryakumar-yadav.jpg"
  },
  {
    "id": "kl-rahul",
    "name": "KL Rahul",
    "sport": "Cricket",
    "roleTeam": "Batter • DC",
    "jersey": "1",
    "primaryColor": "#17449b",
    "secondaryColor": "#ef3e42",
    "url": "/avatars/kl-rahul.jpg"
  },
  {
    "id": "yuvraj-singh",
    "name": "Yuvraj Singh",
    "sport": "Cricket",
    "roleTeam": "All-rounder • India",
    "jersey": "12",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/yuvraj-singh.jpg"
  },
  {
    "id": "sourav-ganguly",
    "name": "Sourav Ganguly",
    "sport": "Cricket",
    "roleTeam": "Captain • India",
    "jersey": "99",
    "primaryColor": "#5b9bd5",
    "secondaryColor": "#123a8f",
    "url": "/avatars/sourav-ganguly.jpg"
  },
  {
    "id": "rahul-dravid",
    "name": "Rahul Dravid",
    "sport": "Cricket",
    "roleTeam": "Batter • India",
    "jersey": "19",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/rahul-dravid.jpg"
  },
  {
    "id": "virender-sehwag",
    "name": "Virender Sehwag",
    "sport": "Cricket",
    "roleTeam": "Opener • India",
    "jersey": "44",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/virender-sehwag.jpg"
  },
  {
    "id": "harbhajan-singh",
    "name": "Harbhajan Singh",
    "sport": "Cricket",
    "roleTeam": "Spinner • India",
    "jersey": "3",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/harbhajan-singh.jpg"
  },
  {
    "id": "mohammed-shami",
    "name": "Mohammed Shami",
    "sport": "Cricket",
    "roleTeam": "Fast bowler • India",
    "jersey": "11",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/mohammed-shami.jpg"
  },
  {
    "id": "ravichandran-ashwin",
    "name": "Ravichandran Ashwin",
    "sport": "Cricket",
    "roleTeam": "Spinner • CSK",
    "jersey": "99",
    "primaryColor": "#f7b500",
    "secondaryColor": "#123a8f",
    "url": "/avatars/ravichandran-ashwin.jpg"
  },
  {
    "id": "harmanpreet-kaur",
    "name": "Harmanpreet Kaur",
    "sport": "Cricket",
    "roleTeam": "Captain • India",
    "jersey": "7",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/harmanpreet-kaur.jpg"
  },
  {
    "id": "smriti-mandhana",
    "name": "Smriti Mandhana",
    "sport": "Cricket",
    "roleTeam": "Opener • India",
    "jersey": "18",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/smriti-mandhana.jpg"
  },
  {
    "id": "mithali-raj",
    "name": "Mithali Raj",
    "sport": "Cricket",
    "roleTeam": "Captain • India",
    "jersey": "3",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/mithali-raj.jpg"
  },
  {
    "id": "ab-de-villiers",
    "name": "AB de Villiers",
    "sport": "Cricket",
    "roleTeam": "Batter • RCB",
    "jersey": "17",
    "primaryColor": "#c8102e",
    "secondaryColor": "#f7b500",
    "url": "/avatars/ab-de-villiers.jpg"
  },
  {
    "id": "chris-gayle",
    "name": "Chris Gayle",
    "sport": "Cricket",
    "roleTeam": "Opener • RCB",
    "jersey": "333",
    "primaryColor": "#c8102e",
    "secondaryColor": "#f7b500",
    "url": "/avatars/chris-gayle.jpg"
  },
  {
    "id": "lasith-malinga",
    "name": "Lasith Malinga",
    "sport": "Cricket",
    "roleTeam": "Fast bowler • MI",
    "jersey": "99",
    "primaryColor": "#004ba0",
    "secondaryColor": "#d1ab3e",
    "url": "/avatars/lasith-malinga.jpg"
  },
  {
    "id": "ben-stokes",
    "name": "Ben Stokes",
    "sport": "Cricket",
    "roleTeam": "All-rounder • England",
    "jersey": "55",
    "primaryColor": "#1b2a6b",
    "secondaryColor": "#7ec8e3",
    "url": "/avatars/ben-stokes.jpg"
  },
  {
    "id": "kane-williamson",
    "name": "Kane Williamson",
    "sport": "Cricket",
    "roleTeam": "Captain • New Zealand",
    "jersey": "22",
    "primaryColor": "#16181d",
    "secondaryColor": "#ffffff",
    "url": "/avatars/kane-williamson.jpg"
  },
  {
    "id": "ellyse-perry",
    "name": "Ellyse Perry",
    "sport": "Cricket",
    "roleTeam": "All-rounder • Australia",
    "jersey": "8",
    "primaryColor": "#f7d117",
    "secondaryColor": "#006644",
    "url": "/avatars/ellyse-perry.jpg"
  },
  {
    "id": "rashid-khan",
    "name": "Rashid Khan",
    "sport": "Cricket",
    "roleTeam": "Spinner • Afghanistan",
    "jersey": "19",
    "primaryColor": "#1a6fb5",
    "secondaryColor": "#d32011",
    "url": "/avatars/rashid-khan.jpg"
  },
  {
    "id": "pat-cummins",
    "name": "Pat Cummins",
    "sport": "Cricket",
    "roleTeam": "Captain • Australia",
    "jersey": "30",
    "primaryColor": "#f7d117",
    "secondaryColor": "#006644",
    "url": "/avatars/pat-cummins.jpg"
  },
  {
    "id": "pardeep-narwal",
    "name": "Pardeep Narwal",
    "sport": "Kabaddi",
    "roleTeam": "Raider • Patna Pirates",
    "jersey": "9",
    "primaryColor": "#0a7a42",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/pardeep-narwal.jpg"
  },
  {
    "id": "pawan-sehrawat",
    "name": "Pawan Sehrawat",
    "sport": "Kabaddi",
    "roleTeam": "Raider • Bengaluru Bulls",
    "jersey": "17",
    "primaryColor": "#d81f26",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/pawan-sehrawat.jpg"
  },
  {
    "id": "rahul-chaudhari",
    "name": "Rahul Chaudhari",
    "sport": "Kabaddi",
    "roleTeam": "Raider • Jaipur Pink Panthers",
    "jersey": "7",
    "primaryColor": "#ec008c",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/rahul-chaudhari.jpg"
  },
  {
    "id": "ajay-thakur",
    "name": "Ajay Thakur",
    "sport": "Kabaddi",
    "roleTeam": "Raider • Tamil Thalaivas",
    "jersey": "7",
    "primaryColor": "#7ec8e3",
    "secondaryColor": "#123a8f",
    "url": "/avatars/ajay-thakur.jpg"
  },
  {
    "id": "naveen-kumar",
    "name": "Naveen Kumar",
    "sport": "Kabaddi",
    "roleTeam": "Raider • Dabang Delhi",
    "jersey": "10",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ef3e42",
    "url": "/avatars/naveen-kumar.jpg"
  },
  {
    "id": "maninder-singh",
    "name": "Maninder Singh",
    "sport": "Kabaddi",
    "roleTeam": "Raider • Bengal Warriors",
    "jersey": "9",
    "primaryColor": "#f26522",
    "secondaryColor": "#123a8f",
    "url": "/avatars/maninder-singh.jpg"
  },
  {
    "id": "arjun-deshwal",
    "name": "Arjun Deshwal",
    "sport": "Kabaddi",
    "roleTeam": "Raider • Jaipur Pink Panthers",
    "jersey": "10",
    "primaryColor": "#ec008c",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/arjun-deshwal.jpg"
  },
  {
    "id": "aslam-inamdar",
    "name": "Aslam Inamdar",
    "sport": "Kabaddi",
    "roleTeam": "Raider • Puneri Paltan",
    "jersey": "13",
    "primaryColor": "#f26522",
    "secondaryColor": "#16181d",
    "url": "/avatars/aslam-inamdar.jpg"
  },
  {
    "id": "sachin-tanwar",
    "name": "Sachin Tanwar",
    "sport": "Kabaddi",
    "roleTeam": "Raider • Patna Pirates",
    "jersey": "11",
    "primaryColor": "#0a7a42",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/sachin-tanwar.jpg"
  },
  {
    "id": "fazel-atrachali",
    "name": "Fazel Atrachali",
    "sport": "Kabaddi",
    "roleTeam": "Defender • Gujarat Giants",
    "jersey": "5",
    "primaryColor": "#f26522",
    "secondaryColor": "#16181d",
    "url": "/avatars/fazel-atrachali.jpg"
  },
  {
    "id": "surjeet-singh",
    "name": "Surjeet Singh",
    "sport": "Kabaddi",
    "roleTeam": "Defender • Bengaluru Bulls",
    "jersey": "4",
    "primaryColor": "#d81f26",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/surjeet-singh.jpg"
  },
  {
    "id": "deepak-niwas-hooda",
    "name": "Deepak Niwas Hooda",
    "sport": "Kabaddi",
    "roleTeam": "All-rounder • Jaipur",
    "jersey": "8",
    "primaryColor": "#ec008c",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/deepak-niwas-hooda.jpg"
  },
  {
    "id": "sunil-chhetri",
    "name": "Sunil Chhetri",
    "sport": "Football",
    "roleTeam": "Striker • India",
    "jersey": "11",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/sunil-chhetri.jpg"
  },
  {
    "id": "lionel-messi",
    "name": "Lionel Messi",
    "sport": "Football",
    "roleTeam": "Forward • Argentina",
    "jersey": "10",
    "primaryColor": "#ffffff",
    "secondaryColor": "#75aadb",
    "url": "/avatars/lionel-messi.jpg"
  },
  {
    "id": "cristiano-ronaldo",
    "name": "Cristiano Ronaldo",
    "sport": "Football",
    "roleTeam": "Forward • Portugal",
    "jersey": "7",
    "primaryColor": "#c8102e",
    "secondaryColor": "#006644",
    "url": "/avatars/cristiano-ronaldo.jpg"
  },
  {
    "id": "neymar-jr",
    "name": "Neymar Jr",
    "sport": "Football",
    "roleTeam": "Forward • Brazil",
    "jersey": "10",
    "primaryColor": "#f7d117",
    "secondaryColor": "#006644",
    "url": "/avatars/neymar-jr.jpg"
  },
  {
    "id": "kylian-mbappe",
    "name": "Kylian Mbappe",
    "sport": "Football",
    "roleTeam": "Forward • France",
    "jersey": "9",
    "primaryColor": "#1b2a6b",
    "secondaryColor": "#ffffff",
    "url": "/avatars/kylian-mbappe.jpg"
  },
  {
    "id": "erling-haaland",
    "name": "Erling Haaland",
    "sport": "Football",
    "roleTeam": "Striker • Man City",
    "jersey": "9",
    "primaryColor": "#6cabdd",
    "secondaryColor": "#ffffff",
    "url": "/avatars/erling-haaland.jpg"
  },
  {
    "id": "mohamed-salah",
    "name": "Mohamed Salah",
    "sport": "Football",
    "roleTeam": "Forward • Liverpool",
    "jersey": "11",
    "primaryColor": "#c8102e",
    "secondaryColor": "#ffffff",
    "url": "/avatars/mohamed-salah.jpg"
  },
  {
    "id": "kevin-de-bruyne",
    "name": "Kevin De Bruyne",
    "sport": "Football",
    "roleTeam": "Midfielder • Man City",
    "jersey": "17",
    "primaryColor": "#6cabdd",
    "secondaryColor": "#ffffff",
    "url": "/avatars/kevin-de-bruyne.jpg"
  },
  {
    "id": "luka-modric",
    "name": "Luka Modric",
    "sport": "Football",
    "roleTeam": "Midfielder • Croatia",
    "jersey": "10",
    "primaryColor": "#ffffff",
    "secondaryColor": "#d81f26",
    "url": "/avatars/luka-modric.jpg"
  },
  {
    "id": "jude-bellingham",
    "name": "Jude Bellingham",
    "sport": "Football",
    "roleTeam": "Midfielder • Real Madrid",
    "jersey": "5",
    "primaryColor": "#ffffff",
    "secondaryColor": "#d1ab3e",
    "url": "/avatars/jude-bellingham.jpg"
  },
  {
    "id": "vinicius-jr",
    "name": "Vinicius Jr",
    "sport": "Football",
    "roleTeam": "Forward • Real Madrid",
    "jersey": "7",
    "primaryColor": "#ffffff",
    "secondaryColor": "#d1ab3e",
    "url": "/avatars/vinicius-jr.jpg"
  },
  {
    "id": "lamine-yamal",
    "name": "Lamine Yamal",
    "sport": "Football",
    "roleTeam": "Forward • Barcelona",
    "jersey": "19",
    "primaryColor": "#a50044",
    "secondaryColor": "#004d98",
    "url": "/avatars/lamine-yamal.jpg"
  },
  {
    "id": "robert-lewandowski",
    "name": "Robert Lewandowski",
    "sport": "Football",
    "roleTeam": "Striker • Barcelona",
    "jersey": "9",
    "primaryColor": "#a50044",
    "secondaryColor": "#004d98",
    "url": "/avatars/robert-lewandowski.jpg"
  },
  {
    "id": "harry-kane",
    "name": "Harry Kane",
    "sport": "Football",
    "roleTeam": "Striker • Bayern Munich",
    "jersey": "9",
    "primaryColor": "#dc052d",
    "secondaryColor": "#ffffff",
    "url": "/avatars/harry-kane.jpg"
  },
  {
    "id": "son-heung-min",
    "name": "Son Heung-min",
    "sport": "Football",
    "roleTeam": "Forward • Tottenham",
    "jersey": "7",
    "primaryColor": "#ffffff",
    "secondaryColor": "#132257",
    "url": "/avatars/son-heung-min.jpg"
  },
  {
    "id": "bhaichung-bhutia",
    "name": "Bhaichung Bhutia",
    "sport": "Football",
    "roleTeam": "Striker • India",
    "jersey": "15",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/bhaichung-bhutia.jpg"
  },
  {
    "id": "pv-sindhu",
    "name": "PV Sindhu",
    "sport": "Badminton",
    "roleTeam": "Singles • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/pv-sindhu.jpg"
  },
  {
    "id": "saina-nehwal",
    "name": "Saina Nehwal",
    "sport": "Badminton",
    "roleTeam": "Singles • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/saina-nehwal.jpg"
  },
  {
    "id": "lakshya-sen",
    "name": "Lakshya Sen",
    "sport": "Badminton",
    "roleTeam": "Singles • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/lakshya-sen.jpg"
  },
  {
    "id": "hs-prannoy",
    "name": "HS Prannoy",
    "sport": "Badminton",
    "roleTeam": "Singles • India",
    "jersey": "",
    "primaryColor": "#232a3d",
    "secondaryColor": "#22d3ee",
    "url": "/avatars/hs-prannoy.jpg"
  },
  {
    "id": "viktor-axelsen",
    "name": "Viktor Axelsen",
    "sport": "Badminton",
    "roleTeam": "Singles • Denmark",
    "jersey": "",
    "primaryColor": "#c8102e",
    "secondaryColor": "#ffffff",
    "url": "/avatars/viktor-axelsen.jpg"
  },
  {
    "id": "wilfredo-leon",
    "name": "Wilfredo Leon",
    "sport": "Volleyball",
    "roleTeam": "Outside hitter • Poland",
    "jersey": "9",
    "primaryColor": "#ffffff",
    "secondaryColor": "#d81f26",
    "url": "/avatars/wilfredo-leon.jpg"
  },
  {
    "id": "earvin-ngapeth",
    "name": "Earvin Ngapeth",
    "sport": "Volleyball",
    "roleTeam": "Outside hitter • France",
    "jersey": "9",
    "primaryColor": "#1b2a6b",
    "secondaryColor": "#ffffff",
    "url": "/avatars/earvin-ngapeth.jpg"
  },
  {
    "id": "paola-egonu",
    "name": "Paola Egonu",
    "sport": "Volleyball",
    "roleTeam": "Opposite • Italy",
    "jersey": "18",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ffffff",
    "url": "/avatars/paola-egonu.jpg"
  },
  {
    "id": "zhu-ting",
    "name": "Zhu Ting",
    "sport": "Volleyball",
    "roleTeam": "Outside hitter • China",
    "jersey": "2",
    "primaryColor": "#d81f26",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/zhu-ting.jpg"
  },
  {
    "id": "matt-anderson",
    "name": "Matt Anderson",
    "sport": "Volleyball",
    "roleTeam": "Opposite • USA",
    "jersey": "1",
    "primaryColor": "#132257",
    "secondaryColor": "#d81f26",
    "url": "/avatars/matt-anderson.jpg"
  },
  {
    "id": "lebron-james",
    "name": "LeBron James",
    "sport": "Basketball",
    "roleTeam": "Forward • LA Lakers",
    "jersey": "23",
    "primaryColor": "#552583",
    "secondaryColor": "#fdb927",
    "url": "/avatars/lebron-james.jpg"
  },
  {
    "id": "stephen-curry",
    "name": "Stephen Curry",
    "sport": "Basketball",
    "roleTeam": "Guard • Golden State",
    "jersey": "30",
    "primaryColor": "#1d428a",
    "secondaryColor": "#ffc72c",
    "url": "/avatars/stephen-curry.jpg"
  },
  {
    "id": "michael-jordan",
    "name": "Michael Jordan",
    "sport": "Basketball",
    "roleTeam": "Guard • Chicago Bulls",
    "jersey": "23",
    "primaryColor": "#ce1148",
    "secondaryColor": "#16181d",
    "url": "/avatars/michael-jordan.jpg"
  },
  {
    "id": "kobe-bryant",
    "name": "Kobe Bryant",
    "sport": "Basketball",
    "roleTeam": "Guard • LA Lakers",
    "jersey": "24",
    "primaryColor": "#552583",
    "secondaryColor": "#fdb927",
    "url": "/avatars/kobe-bryant.jpg"
  },
  {
    "id": "giannis-antetokounmpo",
    "name": "Giannis Antetokounmpo",
    "sport": "Basketball",
    "roleTeam": "Forward • Milwaukee",
    "jersey": "34",
    "primaryColor": "#00471b",
    "secondaryColor": "#eee1c6",
    "url": "/avatars/giannis-antetokounmpo.jpg",
    "provisional": true,
    "provisionalReason": "Supplied reference photo showed a Miami Heat player; awaiting corrected Giannis photo from owner."
  },
  {
    "id": "roger-federer",
    "name": "Roger Federer",
    "sport": "Tennis",
    "roleTeam": "Singles • Switzerland",
    "jersey": "",
    "primaryColor": "#d81f26",
    "secondaryColor": "#ffffff",
    "url": "/avatars/roger-federer.jpg"
  },
  {
    "id": "rafael-nadal",
    "name": "Rafael Nadal",
    "sport": "Tennis",
    "roleTeam": "Singles • Spain",
    "jersey": "",
    "primaryColor": "#f26522",
    "secondaryColor": "#16181d",
    "url": "/avatars/rafael-nadal.jpg"
  },
  {
    "id": "novak-djokovic",
    "name": "Novak Djokovic",
    "sport": "Tennis",
    "roleTeam": "Singles • Serbia",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ffffff",
    "url": "/avatars/novak-djokovic.jpg"
  },
  {
    "id": "serena-williams",
    "name": "Serena Williams",
    "sport": "Tennis",
    "roleTeam": "Singles • USA",
    "jersey": "",
    "primaryColor": "#552583",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/serena-williams.jpg"
  },
  {
    "id": "sania-mirza",
    "name": "Sania Mirza",
    "sport": "Tennis",
    "roleTeam": "Doubles • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/sania-mirza.jpg"
  },
  {
    "id": "ma-long",
    "name": "Ma Long",
    "sport": "Table Tennis",
    "roleTeam": "Singles • China",
    "jersey": "",
    "primaryColor": "#d81f26",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/ma-long.jpg"
  },
  {
    "id": "manika-batra",
    "name": "Manika Batra",
    "sport": "Table Tennis",
    "roleTeam": "Singles • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/manika-batra.jpg"
  },
  {
    "id": "sharath-kamal",
    "name": "Sharath Kamal",
    "sport": "Table Tennis",
    "roleTeam": "Singles • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/sharath-kamal.jpg"
  },
  {
    "id": "fan-zhendong",
    "name": "Fan Zhendong",
    "sport": "Table Tennis",
    "roleTeam": "Singles • China",
    "jersey": "",
    "primaryColor": "#d81f26",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/fan-zhendong.jpg"
  },
  {
    "id": "mima-ito",
    "name": "Mima Ito",
    "sport": "Table Tennis",
    "roleTeam": "Singles • Japan",
    "jersey": "",
    "primaryColor": "#ffffff",
    "secondaryColor": "#e60012",
    "url": "/avatars/mima-ito.jpg"
  },
  {
    "id": "dhyan-chand",
    "name": "Dhyan Chand",
    "sport": "Hockey",
    "roleTeam": "Forward • India",
    "jersey": "",
    "primaryColor": "#7ec8e3",
    "secondaryColor": "#123a8f",
    "url": "/avatars/dhyan-chand.jpg"
  },
  {
    "id": "manpreet-singh",
    "name": "Manpreet Singh",
    "sport": "Hockey",
    "roleTeam": "Midfielder • India",
    "jersey": "7",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/manpreet-singh.jpg"
  },
  {
    "id": "harmanpreet-singh",
    "name": "Harmanpreet Singh",
    "sport": "Hockey",
    "roleTeam": "Defender • India",
    "jersey": "13",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/harmanpreet-singh.jpg"
  },
  {
    "id": "rani-rampal",
    "name": "Rani Rampal",
    "sport": "Hockey",
    "roleTeam": "Forward • India",
    "jersey": "28",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/rani-rampal.jpg"
  },
  {
    "id": "pr-sreejesh",
    "name": "PR Sreejesh",
    "sport": "Hockey",
    "roleTeam": "Goalkeeper • India",
    "jersey": "16",
    "primaryColor": "#f26522",
    "secondaryColor": "#123a8f",
    "url": "/avatars/pr-sreejesh.jpg"
  },
  {
    "id": "neeraj-chopra",
    "name": "Neeraj Chopra",
    "sport": "Athletics",
    "roleTeam": "Javelin • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/neeraj-chopra.jpg"
  },
  {
    "id": "usain-bolt",
    "name": "Usain Bolt",
    "sport": "Athletics",
    "roleTeam": "Sprinter • Jamaica",
    "jersey": "",
    "primaryColor": "#f7d117",
    "secondaryColor": "#006644",
    "url": "/avatars/usain-bolt.jpg"
  },
  {
    "id": "milkha-singh",
    "name": "Milkha Singh",
    "sport": "Athletics",
    "roleTeam": "Sprinter • India",
    "jersey": "",
    "primaryColor": "#7ec8e3",
    "secondaryColor": "#123a8f",
    "url": "/avatars/milkha-singh.jpg"
  },
  {
    "id": "pt-usha",
    "name": "PT Usha",
    "sport": "Athletics",
    "roleTeam": "Sprinter • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/pt-usha.jpg"
  },
  {
    "id": "hima-das",
    "name": "Hima Das",
    "sport": "Athletics",
    "roleTeam": "Sprinter • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/hima-das.jpg"
  },
  {
    "id": "michael-phelps",
    "name": "Michael Phelps",
    "sport": "Swimming",
    "roleTeam": "Freestyle • USA",
    "jersey": "",
    "primaryColor": "#132257",
    "secondaryColor": "#d81f26",
    "url": "/avatars/michael-phelps.jpg"
  },
  {
    "id": "katie-ledecky",
    "name": "Katie Ledecky",
    "sport": "Swimming",
    "roleTeam": "Freestyle • USA",
    "jersey": "",
    "primaryColor": "#132257",
    "secondaryColor": "#d81f26",
    "url": "/avatars/katie-ledecky.jpg"
  },
  {
    "id": "sajan-prakash",
    "name": "Sajan Prakash",
    "sport": "Swimming",
    "roleTeam": "Butterfly • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/sajan-prakash.jpg"
  },
  {
    "id": "srihari-nataraj",
    "name": "Srihari Nataraj",
    "sport": "Swimming",
    "roleTeam": "Backstroke • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/srihari-nataraj.jpg"
  },
  {
    "id": "virdhawal-khade",
    "name": "Virdhawal Khade",
    "sport": "Swimming",
    "roleTeam": "Freestyle • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/virdhawal-khade.jpg"
  },
  {
    "id": "viswanathan-anand",
    "name": "Viswanathan Anand",
    "sport": "Chess",
    "roleTeam": "Grandmaster • India",
    "jersey": "",
    "primaryColor": "#1b2a6b",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/viswanathan-anand.jpg"
  },
  {
    "id": "gukesh-d",
    "name": "Gukesh D",
    "sport": "Chess",
    "roleTeam": "Grandmaster • India",
    "jersey": "",
    "primaryColor": "#1b4fa0",
    "secondaryColor": "#ff8a00",
    "url": "/avatars/gukesh-d.jpg"
  },
  {
    "id": "r-praggnanandhaa",
    "name": "R Praggnanandhaa",
    "sport": "Chess",
    "roleTeam": "Grandmaster • India",
    "jersey": "",
    "primaryColor": "#232a3d",
    "secondaryColor": "#22d3ee",
    "url": "/avatars/r-praggnanandhaa.jpg"
  },
  {
    "id": "magnus-carlsen",
    "name": "Magnus Carlsen",
    "sport": "Chess",
    "roleTeam": "Grandmaster • Norway",
    "jersey": "",
    "primaryColor": "#16181d",
    "secondaryColor": "#ffffff",
    "url": "/avatars/magnus-carlsen.jpg"
  },
  {
    "id": "koneru-humpy",
    "name": "Koneru Humpy",
    "sport": "Chess",
    "roleTeam": "Grandmaster • India",
    "jersey": "",
    "primaryColor": "#7a1e5e",
    "secondaryColor": "#ffd60a",
    "url": "/avatars/koneru-humpy.jpg"
  }
];

export const STAR_AVATAR_SPORT_COUNTS: Record<string, number> = {
  "Cricket": 29,
  "Kabaddi": 12,
  "Football": 16,
  "Badminton": 5,
  "Volleyball": 5,
  "Basketball": 5,
  "Tennis": 5,
  "Table Tennis": 5,
  "Hockey": 5,
  "Athletics": 5,
  "Swimming": 5,
  "Chess": 5
};

export const STAR_AVATAR_BY_ID: Record<string, StarAvatarItem> = Object.fromEntries(
  STAR_AVATARS.map((a) => [a.id, a])
);

export function findStarAvatar(idOrName?: string | null): StarAvatarItem | null {
  if (!idOrName) return null;
  const raw = String(idOrName).trim();
  if (STAR_AVATAR_BY_ID[raw]) return STAR_AVATAR_BY_ID[raw];
  const low = raw.toLowerCase();
  return (
    STAR_AVATARS.find((a) => a.id === low || a.name.toLowerCase() === low) || null
  );
}

export function getChosenAvatarId(): string | null {
  try {
    return localStorage.getItem(CHOSEN_AVATAR_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setChosenAvatarId(id: string | null) {
  try {
    if (id) localStorage.setItem(CHOSEN_AVATAR_STORAGE_KEY, id);
    else localStorage.removeItem(CHOSEN_AVATAR_STORAGE_KEY);
  } catch {}
}
