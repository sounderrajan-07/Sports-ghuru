import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Scissors,
  Sliders,
} from 'lucide-react';
import {
  TournamentSport,
  TournamentStageKey,
  draftTamilText,
  getTournamentSportConfig,
} from '@sports-ghuru/shared';
import {
  FormField,
  NumberStepper,
  OptionCard,
  RescueCard,
  RescueSection,
  SelectField,
  SwitchToggle,
  TextField,
} from '../ui/RescuePrimitives.js';
import { ConfirmationDialog } from '../ui/States.js';

export type RegistrationModeType = 'FIXED_TEAMS' | 'OPEN_LIVE';
export type TournamentFormatType = 'KNOCKOUT' | 'LEAGUE' | 'GROUP_PLUS_KNOCKOUT';
export type DrawModeType = 'RANDOM' | 'SEEDED' | 'MANUAL';
export type CommitteeEntryStageType = 'NONE' | 'QUARTER_FINAL' | 'SEMI_FINAL';

export interface StageDraftConfig {
  orderIndex: number;
  stageKey: TournamentStageKey;
  name: string;
  nameTa: string;
  matchLength: Record<string, any>;
  tieBreaker: string;
  committeeDirectEntry: boolean;
  reEntryAllowed: boolean;
}

export interface FormatBuilderConfig {
  presetId?: string;
  registrationMode: RegistrationModeType;
  fixedTeamCount: number;
  formatType: TournamentFormatType;
  drawMode: DrawModeType;
  groupCount: number;
  topAdvancePerGroup: number;
  committeeDirectEntryStage: CommitteeEntryStageType;
  committeeTeamName: string;
  reEntryEnabled: boolean;
  reEntryFeeInr: number;
  reEntryMaxPerTeam: number;
  reEntryCutoffStage: 'ELIMINATOR' | 'QUARTER_FINAL' | 'SEMI_FINAL';
  stages: StageDraftConfig[];
}

export interface SportFormatPreset {
  id: string;
  title: string;
  description: string;
  formatType: TournamentFormatType;
  fixedTeamCount: number;
  groupCount?: number;
  topAdvancePerGroup?: number;
  stageMatchLength: (stageKey: TournamentStageKey, base: Record<string, any>) => Record<string, any>;
}

function getPresetsForSport(sportName: string): SportFormatPreset[] {
  const s = sportName.toLowerCase();
  if (s === 'cricket') {
    return [
      {
        id: 'cricket-local-6',
        title: 'Local Eliminator — 6 overs',
        description: 'Knockout · 16 teams · Quick 6-over innings',
        formatType: 'KNOCKOUT',
        fixedTeamCount: 16,
        stageMatchLength: (_key, base) => ({
          ...base,
          oversPerInnings: 6,
          ballsPerOver: 6,
          maxOversPerBowler: 2,
          playersPerSide: 11,
        }),
      },
      {
        id: 'cricket-league-10',
        title: 'League — 10 overs',
        description: 'Round-robin points table + Final · 10 overs',
        formatType: 'LEAGUE',
        fixedTeamCount: 8,
        stageMatchLength: (_key, base) => ({
          ...base,
          oversPerInnings: 10,
          ballsPerOver: 6,
          maxOversPerBowler: 2,
          playersPerSide: 11,
        }),
      },
      {
        id: 'cricket-big-8-10-12',
        title: 'Big Tournament — 8/10/12 overs by stage',
        description: 'Eliminators & QF 8 ov · Semi 10 ov · Final 12 ov',
        formatType: 'KNOCKOUT',
        fixedTeamCount: 16,
        stageMatchLength: (key, base) => {
          const overs = key === 'FINAL' ? 12 : key === 'SEMI_FINAL' ? 10 : 8;
          return {
            ...base,
            oversPerInnings: overs,
            ballsPerOver: 6,
            maxOversPerBowler: key === 'FINAL' ? 3 : 2,
            playersPerSide: 11,
          };
        },
      },
    ];
  }

  if (s === 'kabaddi') {
    return [
      {
        id: 'kabaddi-local-15',
        title: 'Local — 2 × 15 min',
        description: 'Knockout · 16 teams · 7 on mat · 30s raid',
        formatType: 'KNOCKOUT',
        fixedTeamCount: 16,
        stageMatchLength: (_key, base) => ({
          ...base,
          halves: 2,
          minutesPerHalf: 15,
          playersPerSide: 7,
          raidTimeSeconds: 30,
        }),
      },
      {
        id: 'kabaddi-pro-20',
        title: 'Pro Style — 2 × 20 min',
        description: 'Groups + Knockout · 12 teams · 20-min halves',
        formatType: 'GROUP_PLUS_KNOCKOUT',
        fixedTeamCount: 12,
        groupCount: 2,
        topAdvancePerGroup: 2,
        stageMatchLength: (_key, base) => ({
          ...base,
          halves: 2,
          minutesPerHalf: 20,
          playersPerSide: 7,
          raidTimeSeconds: 30,
        }),
      },
    ];
  }

  if (s === 'football') {
    return [
      {
        id: 'football-7s-20',
        title: '7-a-side — 2 × 20 min',
        description: 'Turf knockout · 16 teams · Rolling subs',
        formatType: 'KNOCKOUT',
        fixedTeamCount: 16,
        stageMatchLength: (_key, base) => ({
          ...base,
          halves: 2,
          minutesPerHalf: 20,
          playersPerSide: 7,
          rollingSubstitutes: true,
        }),
      },
      {
        id: 'football-11s-35',
        title: '11-a-side — 2 × 35 min',
        description: 'Full ground League + Final · 8 teams',
        formatType: 'LEAGUE',
        fixedTeamCount: 8,
        stageMatchLength: (_key, base) => ({
          ...base,
          halves: 2,
          minutesPerHalf: 35,
          playersPerSide: 11,
          rollingSubstitutes: false,
        }),
      },
      {
        id: 'football-futsal-15',
        title: 'Futsal 5-a-side — 2 × 15',
        description: 'Fast 5v5 court knockout · 16 teams',
        formatType: 'KNOCKOUT',
        fixedTeamCount: 16,
        stageMatchLength: (_key, base) => ({
          ...base,
          halves: 2,
          minutesPerHalf: 15,
          playersPerSide: 5,
          rollingSubstitutes: true,
        }),
      },
    ];
  }

  if (s === 'badminton') {
    return [
      {
        id: 'badminton-bo3-21',
        title: 'Singles/Doubles — Best of 3 to 21',
        description: 'Standard BWF 21-point rally scoring',
        formatType: 'KNOCKOUT',
        fixedTeamCount: 16,
        stageMatchLength: (_key, base) => ({
          ...base,
          gamesCount: 3,
          pointsPerGame: 21,
          pointCap: 30,
          winBy: 2,
          category: 'Singles & Doubles',
          playersPerSide: 2,
        }),
      },
      {
        id: 'badminton-fast-1x21',
        title: 'Fast Eliminator — 1 game to 21',
        description: 'Quick 1-game knockout for large draws',
        formatType: 'KNOCKOUT',
        fixedTeamCount: 32,
        stageMatchLength: (_key, base) => ({
          ...base,
          gamesCount: 1,
          pointsPerGame: 21,
          pointCap: 30,
          winBy: 2,
          category: 'Singles & Doubles',
          playersPerSide: 2,
        }),
      },
    ];
  }

  if (s === 'volleyball') {
    return [
      {
        id: 'volleyball-bo3-25',
        title: 'Best of 3 to 25',
        description: 'Knockout · Sets to 25 pts (decider 15 pts)',
        formatType: 'KNOCKOUT',
        fixedTeamCount: 16,
        stageMatchLength: (_key, base) => ({
          ...base,
          setsCount: 3,
          pointsPerSet: 25,
          decidingSetPoints: 15,
          playersPerSide: 6,
        }),
      },
      {
        id: 'volleyball-bo5-25',
        title: 'Best of 5 to 25',
        description: 'Championship format · 8 teams',
        formatType: 'KNOCKOUT',
        fixedTeamCount: 8,
        stageMatchLength: (_key, base) => ({
          ...base,
          setsCount: 5,
          pointsPerSet: 25,
          decidingSetPoints: 15,
          playersPerSide: 6,
        }),
      },
    ];
  }

  if (s === 'basketball') {
    return [
      {
        id: 'basketball-4x8',
        title: '4 × 8 min',
        description: 'School & local club knockout · 24s shot clock',
        formatType: 'KNOCKOUT',
        fixedTeamCount: 8,
        stageMatchLength: (_key, base) => ({
          ...base,
          quarters: 4,
          minutesPerQuarter: 8,
          shotClockSeconds: 24,
          playersPerSide: 5,
        }),
      },
      {
        id: 'basketball-4x10',
        title: '4 × 10 min',
        description: 'FIBA full-length · Groups + Knockout',
        formatType: 'GROUP_PLUS_KNOCKOUT',
        fixedTeamCount: 12,
        groupCount: 2,
        topAdvancePerGroup: 2,
        stageMatchLength: (_key, base) => ({
          ...base,
          quarters: 4,
          minutesPerQuarter: 10,
          shotClockSeconds: 24,
          playersPerSide: 5,
        }),
      },
    ];
  }

  return [
    {
      id: 'generic-knockout',
      title: 'Knockout — Standard Rounds',
      description: 'Progressive heats / knockout rounds to Final',
      formatType: 'KNOCKOUT',
      fixedTeamCount: 16,
      stageMatchLength: (_key, base) => ({
        ...base,
        playersPerSide: base.playersPerSide ?? 1,
      }),
    },
    {
      id: 'generic-league',
      title: 'League / Points Table',
      description: 'Group / points ranking followed by Final',
      formatType: 'LEAGUE',
      fixedTeamCount: 8,
      stageMatchLength: (_key, base) => ({
        ...base,
        playersPerSide: base.playersPerSide ?? 1,
      }),
    },
  ];
}

export function buildStagesForFormat(
  sport: TournamentSport | string,
  formatType: TournamentFormatType,
  committeeStage: CommitteeEntryStageType,
  reEntryEnabled: boolean
): StageDraftConfig[] {
  const cfg = getTournamentSportConfig(sport);
  const template: Array<{ key: TournamentStageKey; name: string }> =
    formatType === 'LEAGUE'
      ? [
          { key: 'LEAGUE', name: 'League Stage' },
          { key: 'FINAL', name: 'Final' },
        ]
      : formatType === 'GROUP_PLUS_KNOCKOUT'
        ? [
            { key: 'GROUP', name: 'Group Stage' },
            { key: 'SEMI_FINAL', name: 'Semi-finals' },
            { key: 'FINAL', name: 'Final' },
          ]
        : [
            { key: 'ELIMINATOR', name: 'Eliminators' },
            { key: 'QUARTER_FINAL', name: 'Quarter-finals' },
            { key: 'SEMI_FINAL', name: 'Semi-finals' },
            { key: 'FINAL', name: 'Final' },
          ];

  return template.map((t, idx) => ({
    orderIndex: idx + 1,
    stageKey: t.key,
    name: t.name,
    nameTa: draftTamilText(t.name),
    matchLength: { ...(cfg.defaultStages[t.key] || cfg.defaultStages.ELIMINATOR) },
    tieBreaker: cfg.defaultTieBreaker,
    committeeDirectEntry: committeeStage === t.key,
    reEntryAllowed: reEntryEnabled && t.key === 'ELIMINATOR',
  }));
}

function buildPresetConfig(
  sport: TournamentSport | string,
  preset: SportFormatPreset,
  prev?: Partial<FormatBuilderConfig>
): FormatBuilderConfig {
  const committeeDirectEntryStage = prev?.committeeDirectEntryStage ?? 'NONE';
  const reEntryEnabled = prev?.reEntryEnabled ?? false;
  const rawStages = buildStagesForFormat(
    sport,
    preset.formatType,
    committeeDirectEntryStage,
    reEntryEnabled
  );
  const stages = rawStages.map((st) => ({
    ...st,
    matchLength: preset.stageMatchLength(st.stageKey, st.matchLength),
  }));

  return {
    presetId: preset.id,
    registrationMode: prev?.registrationMode ?? 'FIXED_TEAMS',
    fixedTeamCount: preset.fixedTeamCount,
    formatType: preset.formatType,
    drawMode: prev?.drawMode ?? 'RANDOM',
    groupCount: preset.groupCount ?? 2,
    topAdvancePerGroup: preset.topAdvancePerGroup ?? 2,
    committeeDirectEntryStage,
    committeeTeamName: prev?.committeeTeamName ?? 'Committee Team XI',
    reEntryEnabled,
    reEntryFeeInr: prev?.reEntryFeeInr ?? 750,
    reEntryMaxPerTeam: prev?.reEntryMaxPerTeam ?? 1,
    reEntryCutoffStage: prev?.reEntryCutoffStage ?? 'QUARTER_FINAL',
    stages,
  };
}

export function createDefaultFormatConfig(sport: TournamentSport | string): FormatBuilderConfig {
  const presets = getPresetsForSport(String(sport));
  return buildPresetConfig(sport, presets[0]);
}

function shortStageLabel(stageKey: TournamentStageKey, name: string): { en: string; ta: string } {
  if (stageKey === 'ELIMINATOR') return { en: 'Eliminators', ta: 'தகுதி' };
  if (stageKey === 'QUARTER_FINAL') return { en: 'QF', ta: 'காலிறுதி' };
  if (stageKey === 'SEMI_FINAL') return { en: 'Semi', ta: 'அரையிறுதி' };
  if (stageKey === 'FINAL') return { en: 'Final', ta: 'இறுதி' };
  if (stageKey === 'GROUP') return { en: 'Groups', ta: 'குழு' };
  if (stageKey === 'LEAGUE') return { en: 'League', ta: 'லீக்' };
  return { en: name, ta: draftTamilText(name) };
}

export function computeLiveFormatSummary(sport: string, value: FormatBuilderConfig) {
  const cfg = getTournamentSportConfig(sport);
  const sportLower = cfg.sport.toLowerCase();

  const segmentsEn: string[] = [
    value.registrationMode === 'FIXED_TEAMS'
      ? `${value.fixedTeamCount || 16} teams`
      : 'Open entries (auto-BYE)',
  ];
  const segmentsTa: string[] = [
    value.registrationMode === 'FIXED_TEAMS'
      ? `${value.fixedTeamCount || 16} அணிகள்`
      : 'திறந்த பதிவு',
  ];

  for (const st of value.stages) {
    const ml = st.matchLength || {};
    const label = shortStageLabel(st.stageKey, st.name);
    let lenEn = '';
    let lenTa = '';

    if (sportLower === 'cricket') {
      const ov = ml.oversPerInnings ?? 6;
      lenEn = `${label.en} ${ov} ${ov === 1 ? 'over' : 'overs'}`;
      lenTa = `${label.ta} ${ov} ஓவர்`;
    } else if (sportLower === 'kabaddi' || sportLower === 'football') {
      const h = ml.halves || 2;
      const m = ml.minutesPerHalf ?? 15;
      lenEn = `${label.en} ${h}×${m} min`;
      lenTa = `${label.ta} ${h}×${m} நிமி`;
    } else if (sportLower === 'badminton') {
      const g = ml.gamesCount || 3;
      const pts = ml.pointsPerGame || 21;
      lenEn = `${label.en} ${g === 1 ? '1 game' : `Bo${g}`} to ${pts}`;
      lenTa = `${label.ta} ${g} ஆட்டம் (${pts} புள்ளி)`;
    } else if (sportLower === 'volleyball') {
      const sets = ml.setsCount || 3;
      const pts = ml.pointsPerSet || 25;
      lenEn = `${label.en} Bo${sets} to ${pts}`;
      lenTa = `${label.ta} ${sets} செட் (${pts} புள்ளி)`;
    } else if (sportLower === 'basketball') {
      const q = ml.quarters || 4;
      const m = ml.minutesPerQuarter || 8;
      lenEn = `${label.en} ${q}×${m} min`;
      lenTa = `${label.ta} ${q}×${m} நிமி`;
    } else {
      lenEn = label.en;
      lenTa = label.ta;
    }

    segmentsEn.push(lenEn);
    segmentsTa.push(lenTa);
  }

  if (value.committeeDirectEntryStage === 'SEMI_FINAL') {
    segmentsEn.push('Committee team direct semi');
    segmentsTa.push('கமிட்டி அணி நேரடி அரையிறுதி');
  } else if (value.committeeDirectEntryStage === 'QUARTER_FINAL') {
    segmentsEn.push('Committee team direct QF');
    segmentsTa.push('கமிட்டி அணி நேரடி காலிறுதி');
  }

  if (value.reEntryEnabled) {
    const feeTxt = value.reEntryFeeInr ? `₹${value.reEntryFeeInr}` : 'enabled';
    segmentsEn.push(`Re-entry ${feeTxt}`);
    segmentsTa.push(`மறுநுழைவு ${feeTxt}`);
  }

  return {
    summaryEn: segmentsEn.join(' · '),
    summaryTa: segmentsTa.join(' · '),
  };
}

interface Props {
  sport: TournamentSport | string;
  value: FormatBuilderConfig;
  onChange: (next: FormatBuilderConfig) => void;
  language?: 'en' | 'ta';
}

export const TournamentFormatBuilderStep: React.FC<Props> = ({
  sport,
  value,
  onChange,
}) => {
  const cfg = getTournamentSportConfig(sport);
  const sportLower = cfg.sport.toLowerCase();
  const presets = useMemo(() => getPresetsForSport(String(sport)), [sport]);
  const summary = useMemo(() => computeLiveFormatSummary(String(sport), value), [sport, value]);

  const [hasManualEdits, setHasManualEdits] = useState(false);
  const [pendingPreset, setPendingPreset] = useState<SportFormatPreset | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const activePresetId = value.presetId || presets[0]?.id;

  const commitChange = (next: FormatBuilderConfig) => {
    setHasManualEdits(true);
    onChange(next);
  };

  const applyPresetImmediately = (preset: SportFormatPreset) => {
    setHasManualEdits(false);
    setPendingPreset(null);
    onChange(buildPresetConfig(String(sport), preset, value));
  };

  const handleSelectPreset = (preset: SportFormatPreset) => {
    if (hasManualEdits && preset.id !== activePresetId) {
      setPendingPreset(preset);
      return;
    }
    applyPresetImmediately(preset);
  };

  const setFormatType = (formatType: TournamentFormatType) => {
    const nextStages = buildStagesForFormat(
      String(sport),
      formatType,
      value.committeeDirectEntryStage,
      value.reEntryEnabled
    );
    commitChange({ ...value, formatType, stages: nextStages });
  };

  const setCommitteeStage = (committeeDirectEntryStage: CommitteeEntryStageType) => {
    const nextStages = value.stages.map((st) => ({
      ...st,
      committeeDirectEntry: committeeDirectEntryStage === st.stageKey,
    }));
    commitChange({ ...value, committeeDirectEntryStage, stages: nextStages });
  };

  const updateStageLength = (idx: number, patch: Record<string, any>) => {
    const next = value.stages.map((st, i) =>
      i === idx ? { ...st, matchLength: { ...st.matchLength, ...patch } } : st
    );
    commitChange({ ...value, stages: next });
  };

  const updateAllStagesLength = (patch: Record<string, any>) => {
    const next = value.stages.map((st) => ({
      ...st,
      matchLength: { ...st.matchLength, ...patch },
    }));
    commitChange({ ...value, stages: next });
  };

  const updateStageField = (idx: number, patch: Partial<StageDraftConfig>) => {
    const next = value.stages.map((st, i) => (i === idx ? { ...st, ...patch } : st));
    commitChange({ ...value, stages: next });
  };

  const firstMl = value.stages[0]?.matchLength || {};

  return (
    <div className="space-y-8 w-full min-w-0">
      {/* Live One-Sentence Summary (EN + Tamil) */}
      <RescueCard>
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-[#047857] dark:text-emerald-400">
            <Sliders className="w-4 h-4 shrink-0" />
            <span>Format Summary</span>
          </div>
          <p className="text-[15px] font-bold leading-snug" style={{ color: 'var(--ink)' }}>
            {summary.summaryEn}
          </p>
          <p className="text-[13px] leading-snug" style={{ color: 'var(--muted)' }}>
            {summary.summaryTa}
          </p>
        </div>
      </RescueCard>

      {/* 1. One-Tap Presets First */}
      <RescueSection
        title={`1. ${cfg.sport} Presets`}
        helper="Pick a preset to fill every stage automatically."
      >
        <div className="space-y-2.5">
          {presets.map((preset) => (
            <OptionCard
              key={preset.id}
              selected={activePresetId === preset.id}
              title={preset.title}
              description={preset.description}
              accentHex={cfg.accentHex || '#047857'}
              onSelect={() => handleSelectPreset(preset)}
            />
          ))}
        </div>
      </RescueSection>

      {/* 2. Essential Controls Only (3–5 Controls with Steppers & Toggles) */}
      <RescueSection title="2. Essential Match Rules">
        {/* Registration Mode: 2 Large Option Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <OptionCard
            selected={value.registrationMode === 'FIXED_TEAMS'}
            title="Fixed Teams"
            description="Set a capped draw size (e.g. 8 / 16)"
            onSelect={() => commitChange({ ...value, registrationMode: 'FIXED_TEAMS' })}
          />
          <OptionCard
            selected={value.registrationMode === 'OPEN_LIVE'}
            title="Open Live Entry"
            description="Unlimited teams until draw; BYEs auto-added"
            onSelect={() => commitChange({ ...value, registrationMode: 'OPEN_LIVE' })}
          />
        </div>

        {/* Team Count Stepper (only when Fixed Teams selected) */}
        {value.registrationMode === 'FIXED_TEAMS' && (
          <NumberStepper
            label="Teams in Tournament"
            helper="Bracket scales automatically with BYEs if needed"
            value={value.fixedTeamCount}
            min={2}
            max={128}
            step={2}
            unit="teams"
            onChange={(cnt) => commitChange({ ...value, fixedTeamCount: cnt })}
          />
        )}

        {/* Sport-Specific Essential Match Length Steppers */}
        {sportLower === 'cricket' && (
          <div className="space-y-1 pt-1">
            {value.stages.map((st, idx) => (
              <NumberStepper
                key={`${st.stageKey}-${idx}`}
                label={`${st.name} Overs`}
                helper={idx === 0 ? 'Overs per innings for this stage' : undefined}
                value={st.matchLength?.oversPerInnings ?? 6}
                min={1}
                max={50}
                step={1}
                unit="ov"
                onChange={(ov) => updateStageLength(idx, { oversPerInnings: ov })}
              />
            ))}
          </div>
        )}

        {sportLower === 'kabaddi' && (
          <NumberStepper
            label="Half Duration"
            helper="Applies to both halves across all stages"
            value={firstMl.minutesPerHalf ?? 15}
            min={5}
            max={45}
            step={5}
            unit="min"
            onChange={(mins) => updateAllStagesLength({ halves: 2, minutesPerHalf: mins })}
          />
        )}

        {sportLower === 'football' && (
          <div className="space-y-1">
            <NumberStepper
              label="Half Duration"
              helper="Applies to both halves across matches"
              value={firstMl.minutesPerHalf ?? 20}
              min={10}
              max={45}
              step={5}
              unit="min"
              onChange={(mins) => updateAllStagesLength({ halves: 2, minutesPerHalf: mins })}
            />
            <NumberStepper
              label="Players per Side"
              value={firstMl.playersPerSide ?? 7}
              min={5}
              max={11}
              step={1}
              unit="players"
              onChange={(p) => updateAllStagesLength({ playersPerSide: p })}
            />
          </div>
        )}

        {sportLower === 'badminton' && (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <OptionCard
                layout="tile"
                selected={(firstMl.gamesCount ?? 3) === 3}
                title="Best of 3 Games"
                description="Standard match format"
                onSelect={() => updateAllStagesLength({ gamesCount: 3 })}
              />
              <OptionCard
                layout="tile"
                selected={(firstMl.gamesCount ?? 3) === 1}
                title="1 Game Decider"
                description="Fast eliminator tie"
                onSelect={() => updateAllStagesLength({ gamesCount: 1 })}
              />
            </div>
            <NumberStepper
              label="Points per Game"
              value={firstMl.pointsPerGame ?? 21}
              min={11}
              max={30}
              step={1}
              unit="pts"
              onChange={(pts) => updateAllStagesLength({ pointsPerGame: pts })}
            />
          </div>
        )}

        {sportLower === 'volleyball' && (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <OptionCard
                layout="tile"
                selected={(firstMl.setsCount ?? 3) === 3}
                title="Best of 3 Sets"
                description="25 pts + 15-pt decider"
                onSelect={() => updateAllStagesLength({ setsCount: 3 })}
              />
              <OptionCard
                layout="tile"
                selected={(firstMl.setsCount ?? 3) === 5}
                title="Best of 5 Sets"
                description="Extended championship"
                onSelect={() => updateAllStagesLength({ setsCount: 5 })}
              />
            </div>
            <NumberStepper
              label="Points per Set"
              value={firstMl.pointsPerSet ?? 25}
              min={15}
              max={30}
              step={5}
              unit="pts"
              onChange={(pts) => updateAllStagesLength({ pointsPerSet: pts })}
            />
          </div>
        )}

        {sportLower === 'basketball' && (
          <NumberStepper
            label="Minutes per Quarter"
            helper="Standard 4 quarters per match"
            value={firstMl.minutesPerQuarter ?? 8}
            min={5}
            max={12}
            step={1}
            unit="min"
            onChange={(mins) => updateAllStagesLength({ quarters: 4, minutesPerQuarter: mins })}
          />
        )}

        {/* Committee Team Direct Entry Toggle */}
        <div className="pt-2 space-y-3">
          <SwitchToggle
            label="Committee team direct Semi-final"
            description="Reserve 1 direct semi-final spot for the host committee team and disclose it in public rules."
            checked={value.committeeDirectEntryStage !== 'NONE'}
            onChange={(checked) => setCommitteeStage(checked ? 'SEMI_FINAL' : 'NONE')}
          />
          {value.committeeDirectEntryStage !== 'NONE' && (
            <FormField label="Committee Team Name" htmlFor="fmt-committee-name">
              <TextField
                id="fmt-committee-name"
                value={value.committeeTeamName}
                onChange={(e) => commitChange({ ...value, committeeTeamName: e.target.value })}
                placeholder="e.g. Organising Committee XI"
              />
            </FormField>
          )}

          {/* Re-Entry Toggle + Fee Stepper */}
          <SwitchToggle
            label="Allow team re-entry"
            description="Let defeated teams re-enter once before the cutoff stage for a re-entry fee."
            checked={value.reEntryEnabled}
            onChange={(checked) =>
              commitChange({
                ...value,
                reEntryEnabled: checked,
                reEntryFeeInr: checked && !value.reEntryFeeInr ? 750 : value.reEntryFeeInr,
              })
            }
          />
          {value.reEntryEnabled && (
            <NumberStepper
              label="Re-Entry Fee"
              value={value.reEntryFeeInr}
              min={0}
              max={25000}
              step={250}
              unit="₹"
              onChange={(fee) => commitChange({ ...value, reEntryFeeInr: fee })}
            />
          )}
        </div>
      </RescueSection>

      {/* 3. Collapsed Advanced Section (100% collapsed by default) */}
      <div>
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full min-h-[48px] flex items-center justify-between py-2 text-[15px] font-bold text-[#047857] dark:text-emerald-400"
        >
          <span>Advanced settings (Structure, Draw, Quotas &amp; Tie-breakers)</span>
          {showAdvanced ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </button>

        {showAdvanced && (
          <div className="space-y-6 pt-3">
            {/* Structure Override */}
            <FormField label="Format Structure" htmlFor="fmt-structure">
              <SelectField
                id="fmt-structure"
                value={value.formatType}
                onChange={(e) => setFormatType(e.target.value as TournamentFormatType)}
              >
                <option value="KNOCKOUT">Knockout / Eliminator Bracket</option>
                <option value="LEAGUE">League / Round Robin + Final</option>
                <option value="GROUP_PLUS_KNOCKOUT">Groups + Knockout</option>
              </SelectField>
            </FormField>

            {value.formatType === 'GROUP_PLUS_KNOCKOUT' && (
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Groups" htmlFor="fmt-groups">
                  <SelectField
                    id="fmt-groups"
                    value={value.groupCount}
                    onChange={(e) =>
                      commitChange({ ...value, groupCount: Number(e.target.value) })
                    }
                  >
                    {[2, 4, 6, 8].map((g) => (
                      <option key={g} value={g}>
                        {g} Groups
                      </option>
                    ))}
                  </SelectField>
                </FormField>
                <FormField label="Advance per Group" htmlFor="fmt-advance">
                  <SelectField
                    id="fmt-advance"
                    value={value.topAdvancePerGroup}
                    onChange={(e) =>
                      commitChange({ ...value, topAdvancePerGroup: Number(e.target.value) })
                    }
                  >
                    {[1, 2, 3, 4].map((q) => (
                      <option key={q} value={q}>
                        Top {q}
                      </option>
                    ))}
                  </SelectField>
                </FormField>
              </div>
            )}

            {/* Draw Mode */}
            <FormField label="Draw Generation Mode" htmlFor="fmt-draw">
              <SelectField
                id="fmt-draw"
                value={value.drawMode}
                onChange={(e) => commitChange({ ...value, drawMode: e.target.value as DrawModeType })}
              >
                <option value="RANDOM">Random Draw</option>
                <option value="SEEDED">Seeded Draw</option>
                <option value="MANUAL">Manual Bracket Assignment</option>
              </SelectField>
            </FormField>

            {value.committeeDirectEntryStage !== 'NONE' && (
              <FormField label="Committee Direct Entry Stage" htmlFor="fmt-committee-stage">
                <SelectField
                  id="fmt-committee-stage"
                  value={value.committeeDirectEntryStage}
                  onChange={(e) =>
                    setCommitteeStage(e.target.value as CommitteeEntryStageType)
                  }
                >
                  <option value="SEMI_FINAL">Direct to Semi-finals</option>
                  <option value="QUARTER_FINAL">Direct to Quarter-finals</option>
                </SelectField>
              </FormField>
            )}

            {value.reEntryEnabled && (
              <div className="space-y-4">
                <NumberStepper
                  label="Max Re-Entries per Team"
                  value={value.reEntryMaxPerTeam}
                  min={1}
                  max={3}
                  onChange={(m) => commitChange({ ...value, reEntryMaxPerTeam: m })}
                />
                <FormField label="Re-Entry Cutoff Stage" htmlFor="fmt-reentry-cutoff">
                  <SelectField
                    id="fmt-reentry-cutoff"
                    value={value.reEntryCutoffStage}
                    onChange={(e) =>
                      commitChange({
                        ...value,
                        reEntryCutoffStage: e.target.value as
                          | 'ELIMINATOR'
                          | 'QUARTER_FINAL'
                          | 'SEMI_FINAL',
                      })
                    }
                  >
                    <option value="ELIMINATOR">Before Eliminator End</option>
                    <option value="QUARTER_FINAL">Before Quarter-finals</option>
                    <option value="SEMI_FINAL">Before Semi-finals</option>
                  </SelectField>
                </FormField>
              </div>
            )}

            {/* Sport Fine-Tuning & Per-Stage Tie-Breakers */}
            {sportLower === 'cricket' && (
              <div className="space-y-2">
                <NumberStepper
                  label="Balls per Over"
                  value={firstMl.ballsPerOver ?? 6}
                  min={4}
                  max={8}
                  onChange={(b) => updateAllStagesLength({ ballsPerOver: b })}
                />
                <NumberStepper
                  label="Max Overs per Bowler"
                  value={firstMl.maxOversPerBowler ?? 2}
                  min={1}
                  max={20}
                  onChange={(m) => updateAllStagesLength({ maxOversPerBowler: m })}
                />
                <NumberStepper
                  label="Players per Side"
                  value={firstMl.playersPerSide ?? 11}
                  min={5}
                  max={11}
                  onChange={(p) => updateAllStagesLength({ playersPerSide: p })}
                />
              </div>
            )}

            {sportLower === 'kabaddi' && (
              <div className="space-y-2">
                <NumberStepper
                  label="Raid Timer"
                  value={firstMl.raidTimeSeconds ?? 30}
                  min={15}
                  max={45}
                  step={5}
                  unit="sec"
                  onChange={(sec) => updateAllStagesLength({ raidTimeSeconds: sec })}
                />
                <NumberStepper
                  label="Players on Mat"
                  value={firstMl.playersPerSide ?? 7}
                  min={5}
                  max={7}
                  onChange={(p) => updateAllStagesLength({ playersPerSide: p })}
                />
              </div>
            )}

            {sportLower === 'football' && (
              <SwitchToggle
                label="Allow rolling substitutions"
                description="Turn off for standard limited FIFA substitutions."
                checked={firstMl.rollingSubstitutes !== false}
                onChange={(checked) => updateAllStagesLength({ rollingSubstitutes: checked })}
              />
            )}

            {sportLower === 'badminton' && (
              <div className="space-y-3">
                <FormField label="Category Scope" htmlFor="fmt-badminton-cat">
                  <SelectField
                    id="fmt-badminton-cat"
                    value={firstMl.category ?? 'Singles & Doubles'}
                    onChange={(e) =>
                      updateAllStagesLength({
                        category: e.target.value,
                        playersPerSide: e.target.value === 'Singles' ? 1 : 2,
                      })
                    }
                  >
                    <option value="Singles & Doubles">Open Singles &amp; Doubles</option>
                    <option value="Singles">Singles (1 per side)</option>
                    <option value="Doubles">Doubles (2 per side)</option>
                    <option value="Mixed Doubles">Mixed Doubles (2 per side)</option>
                  </SelectField>
                </FormField>
                <NumberStepper
                  label="Deuce Point Cap"
                  value={firstMl.pointCap ?? 30}
                  min={21}
                  max={35}
                  unit="pts"
                  onChange={(cap) => updateAllStagesLength({ pointCap: cap })}
                />
              </div>
            )}

            {sportLower === 'volleyball' && (
              <div className="space-y-2">
                <NumberStepper
                  label="Deciding Final Set Points"
                  value={firstMl.decidingSetPoints ?? 15}
                  min={11}
                  max={25}
                  unit="pts"
                  onChange={(d) => updateAllStagesLength({ decidingSetPoints: d })}
                />
                <NumberStepper
                  label="Players on Court"
                  value={firstMl.playersPerSide ?? 6}
                  min={4}
                  max={6}
                  onChange={(p) => updateAllStagesLength({ playersPerSide: p })}
                />
              </div>
            )}

            {sportLower === 'basketball' && (
              <div className="space-y-3">
                <FormField label="Shot Clock" htmlFor="fmt-shotclock">
                  <SelectField
                    id="fmt-shotclock"
                    value={
                      firstMl.shotClockSeconds === null
                        ? 'off'
                        : String(firstMl.shotClockSeconds ?? 24)
                    }
                    onChange={(e) =>
                      updateAllStagesLength({
                        shotClockSeconds: e.target.value === 'off' ? null : Number(e.target.value),
                      })
                    }
                  >
                    <option value="24">24 seconds</option>
                    <option value="14">14 seconds</option>
                    <option value="off">No shot clock (local)</option>
                  </SelectField>
                </FormField>
                <NumberStepper
                  label="Quarters per Match"
                  value={firstMl.quarters ?? 4}
                  min={2}
                  max={4}
                  onChange={(q) => updateAllStagesLength({ quarters: q })}
                />
                <NumberStepper
                  label="Players on Court"
                  value={firstMl.playersPerSide ?? 5}
                  min={3}
                  max={5}
                  onChange={(p) => updateAllStagesLength({ playersPerSide: p })}
                />
              </div>
            )}

            {/* Tie-Breaker per Stage */}
            <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              <p className="text-[14px] font-bold" style={{ color: 'var(--ink)' }}>
                Tie-Breaker by Stage
              </p>
              {value.stages.map((st, idx) => (
                <FormField key={`${st.stageKey}-${idx}`} label={st.name}>
                  <SelectField
                    value={st.tieBreaker}
                    onChange={(e) => updateStageField(idx, { tieBreaker: e.target.value })}
                  >
                    {cfg.stageTieBreakers.map((tb) => (
                      <option key={tb.key} value={tb.key}>
                        {tb.label}
                      </option>
                    ))}
                  </SelectField>
                </FormField>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Confirm before overwriting manual edits */}
      <ConfirmationDialog
        isOpen={Boolean(pendingPreset)}
        title={`Switch to "${pendingPreset?.title || ''}"?`}
        message="You changed stage settings manually. Applying this preset will replace your custom stage values with the preset defaults."
        confirmLabel="Apply Preset"
        onCancel={() => setPendingPreset(null)}
        onConfirm={() => pendingPreset && applyPresetImmediately(pendingPreset)}
      />
    </div>
  );
};

/* ---------- Active Tournament Mid-Tournament Shortening & Conflict Alert ---------- */

export const MidTournamentShortenPanel: React.FC<{
  sport: string;
  stages: Array<{
    id: string;
    stageKey: string;
    name: string;
    matchLengthJson?: string;
    shortenedReason?: string | null;
  }>;
  onShorten: (payload: {
    stageId: string;
    matchLength: Record<string, any>;
    reason: string;
  }) => Promise<void>;
}> = ({ sport, stages, onShorten }) => {
  const cfg = getTournamentSportConfig(sport);
  const [selectedStageId, setSelectedStageId] = useState(stages[0]?.id || '');
  const [newLengthValue, setNewLengthValue] = useState<number>(
    cfg.sport === 'Cricket' ? 5 : cfg.sport === 'Badminton' ? 15 : 15
  );
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const selectedStage = stages.find((s) => s.id === selectedStageId) || stages[0];
  if (!stages.length) return null;

  const lengthFieldKey =
    cfg.sport === 'Cricket'
      ? 'oversPerInnings'
      : cfg.sport === 'Kabaddi' || cfg.sport === 'Football'
        ? 'minutesPerHalf'
        : cfg.sport === 'Badminton'
          ? 'pointsPerGame'
          : cfg.sport === 'Volleyball'
            ? 'pointsPerSet'
            : 'minutesPerQuarter';

  const lengthLabel =
    cfg.sport === 'Cricket'
      ? 'New Overs / Innings'
      : cfg.sport === 'Kabaddi' || cfg.sport === 'Football'
        ? 'New Mins / Half'
        : cfg.sport === 'Badminton'
          ? 'New Points / Game'
          : cfg.sport === 'Volleyball'
            ? 'New Points / Set'
            : 'New Mins / Quarter';

  return (
    <RescueCard>
      <div className="space-y-4">
        <div className="flex items-start gap-2.5">
          <Scissors className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <h4 className="sg-title-section">Mid-Tournament Shorten Match Length</h4>
            <p className="sg-helper mt-0.5">
              Applies only to unstarted matches in this stage. Live &amp; finished games remain untouched.
            </p>
          </div>
        </div>

        <FormField label="Stage">
          <SelectField
            value={selectedStage?.id || ''}
            onChange={(e) => setSelectedStageId(e.target.value)}
          >
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </SelectField>
        </FormField>

        <NumberStepper
          label={lengthLabel}
          value={newLengthValue}
          min={1}
          max={90}
          onChange={setNewLengthValue}
        />

        <FormField label="Public Reason" required>
          <TextField
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Rain delay after round 1"
          />
        </FormField>

        <button
          type="button"
          disabled={busy || !selectedStage || reason.trim().length < 4}
          onClick={async () => {
            if (!selectedStage) return;
            setBusy(true);
            try {
              await onShorten({
                stageId: selectedStage.id,
                matchLength: { [lengthFieldKey]: newLengthValue },
                reason: reason.trim(),
              });
              setReason('');
            } finally {
              setBusy(false);
            }
          }}
          className="w-full min-h-[52px] px-4 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-[15px] hover:bg-amber-400 disabled:opacity-50"
        >
          {busy ? 'Applying...' : `Shorten "${selectedStage?.name}" Matches`}
        </button>
      </div>
    </RescueCard>
  );
};

export const ScheduleConflictAlert: React.FC<{
  conflicts: Array<{ type: string; detail: string }>;
}> = ({ conflicts }) => {
  if (!conflicts.length) {
    return (
      <div className="rounded-2xl p-3.5 bg-[#047857]/10 text-[14px] font-bold text-[#047857] dark:text-emerald-400 flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 shrink-0" /> No ground or team scheduling conflicts detected.
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 space-y-2">
      <div className="flex items-center gap-2 text-[14px] font-extrabold text-rose-500">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        {conflicts.length} Schedule Conflict(s) Detected
      </div>
      <ul className="space-y-1 text-[13px] list-disc pl-5" style={{ color: 'var(--ink)' }}>
        {conflicts.map((c, i) => (
          <li key={i}>{c.detail}</li>
        ))}
      </ul>
    </div>
  );
};
