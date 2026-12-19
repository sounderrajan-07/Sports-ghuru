export interface TossOption {
  /** Canonical value stored by the API (validated server-side per sport). */
  value: string;
  label: string;
}

/** Sport-specific toss decisions for all 7 scoring sports. */
export const TOSS_OPTIONS: Record<string, TossOption[]> = {
  Cricket: [
    { value: 'bat', label: 'Bat First' },
    { value: 'bowl', label: 'Bowl First' },
  ],
  Football: [
    { value: 'kickoff', label: 'Take Kick-Off' },
    { value: 'ends', label: 'Choose Ends' },
  ],
  Basketball: [
    { value: 'possession', label: 'First Possession' },
    { value: 'defer', label: 'Defer' },
  ],
  Volleyball: [
    { value: 'serve', label: 'Serve First' },
    { value: 'receive', label: 'Receive First' },
  ],
  Kabaddi: [
    { value: 'raid', label: 'Raid First' },
    { value: 'court', label: 'Defend First (Court Choice)' },
  ],
  Badminton: [
    { value: 'serve', label: 'Serve First' },
    { value: 'ends', label: 'Choose Ends' },
  ],
  Tennis: [
    { value: 'serve', label: 'Serve First' },
    { value: 'receive', label: 'Receive First' },
  ],
};

export function tossOptionsForSport(sport?: string | null): TossOption[] {
  if (!sport) return TOSS_OPTIONS.Cricket;
  const key = Object.keys(TOSS_OPTIONS).find((k) => k.toLowerCase() === sport.trim().toLowerCase());
  return key ? TOSS_OPTIONS[key] : TOSS_OPTIONS.Cricket;
}

export function defaultTossDecision(sport?: string | null): string {
  return tossOptionsForSport(sport)[0].value;
}

export function tossDecisionLabel(sport: string | null | undefined, decision?: string | null): string {
  if (!decision) return '';
  const opt = tossOptionsForSport(sport).find((o) => o.value === decision.toLowerCase());
  if (opt) return opt.label;
  // Legacy free-text values stored before canonicalization ("Bat First", "Raid First"…)
  return decision;
}
