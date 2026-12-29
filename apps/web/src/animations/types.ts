export type AnimationCategory =
  | 'core.cricket'
  | 'sport.moment'
  | 'after.match'
  | 'signature'
  | 'clock'
  | 'attention'
  | 'profile.avatar';

export type AnimationStatus = 'planned' | 'built' | 'wired' | 'verified';
export type AnimationPriority = 'core' | 'major' | 'minor';
export type AnimationQueuePolicy = 'queue' | 'merge' | 'replace' | 'drop-if-busy';
export type AnimationSound = 'none' | 'sting' | 'whistle' | 'buzzer' | 'gun';
export type AnimationProofType = 'recording' | 'poster-file' | 'toggle-test' | 'count';

export interface AnimationBeat {
  name: 'anticipation' | 'impact' | 'settle' | 'share';
  startMs: number;
  endMs: number;
  easing: string;
}

export interface AnimationEntry {
  id: string;
  nameEN: string;
  nameTA: string;
  category: AnimationCategory;
  signatureSubcategory?:
    | 'Cricket'
    | 'Kabaddi'
    | 'Football'
    | 'Racket'
    | 'Court'
    | 'Speed'
    | 'Chess'
    | 'Fans';
  sport: string;
  triggerEvent: string;
  durationMs: number;
  beats: AnimationBeat[];
  heroObject: string;
  colours: string[];
  sound: AnimationSound;
  hapticPattern: number[];
  settingsKeys: string[];
  priority: AnimationPriority;
  queuePolicy: AnimationQueuePolicy;
  skipBehaviour: string;
  reducedMotionVariant: string;
  sharePoster: boolean;
  posterTemplate?: string;
  aliasOf?: string;
  status: AnimationStatus;
  acceptanceProof: AnimationProofType;
}

export const EXPECTED_REGISTRY_TOTAL = 136;

export const EXPECTED_CATEGORY_COUNTS: Record<AnimationCategory, number> = {
  'core.cricket': 5,
  'sport.moment': 33,
  'after.match': 3,
  signature: 74,
  clock: 7,
  attention: 10,
  'profile.avatar': 4,
};

export const EXPECTED_SIGNATURE_SUBCOUNTS = {
  Cricket: 18,
  Kabaddi: 9,
  Football: 9,
  Racket: 9,
  Court: 10,
  Speed: 5,
  Chess: 3,
  Fans: 11,
} as const;
