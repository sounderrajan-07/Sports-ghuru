import { CricketRuleEngine } from './cricket.engine.js';
import { FootballRuleEngine } from './football.engine.js';
import { BasketballRuleEngine } from './basketball.engine.js';
import { VolleyballRuleEngine } from './volleyball.engine.js';
import { KabaddiRuleEngine } from './kabaddi.engine.js';
import { BadmintonRuleEngine } from './badminton.engine.js';
import { TennisRuleEngine } from './tennis.engine.js';
import { SportRuleEngine } from './types.js';

const ENGINES: Record<string, SportRuleEngine> = {
  Cricket: new CricketRuleEngine(),
  Football: new FootballRuleEngine(),
  Basketball: new BasketballRuleEngine(),
  Volleyball: new VolleyballRuleEngine(),
  Kabaddi: new KabaddiRuleEngine(),
  Badminton: new BadmintonRuleEngine(),
  Tennis: new TennisRuleEngine(),
};

export function getSportEngine(sport: string): SportRuleEngine | null {
  if (ENGINES[sport]) return ENGINES[sport];
  const normalized = Object.keys(ENGINES).find((k) => k.toLowerCase() === (sport || '').trim().toLowerCase());
  return normalized ? ENGINES[normalized] : null;
}

export function listSportEngines(): SportRuleEngine[] {
  return Object.values(ENGINES);
}
