import React from 'react';
import { Flame, Shield, Sparkles, Target, Zap } from 'lucide-react';
import { InteractiveFormationBuilder } from './InteractiveFormationBuilder.js';

interface SportTacticalBoardProps {
  sport: string;
  sportDetails: Record<string, any>;
  onChange: (next: Record<string, any>) => void;
  accentHex?: string;
  players?: any[];
  onReorderPlayers?: (nextPlayers: any[]) => void;
  readOnly?: boolean;
}

const PillGroup: React.FC<{
  label: string;
  options: string[];
  value: string;
  onSelect: (val: string) => void;
}> = ({ label, options, value, onSelect }) => (
  <div>
    <label className="block text-[13px] font-bold text-slate-100 mb-2">
      {label}
    </label>
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onSelect(opt)}
            className={`min-h-[40px] px-3 py-2 rounded-xl text-[13px] font-bold border transition-all ${
              active
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm shadow-emerald-500/30'
                : 'bg-slate-900 text-slate-100 border-slate-700 hover:border-slate-500'
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  </div>
);

const FootballPitchVisual: React.FC<{ formation: string }> = ({ formation }) => {
  const rowsMap: Record<string, number[]> = {
    '4-3-3': [1, 4, 3, 3],
    '4-4-2': [1, 4, 4, 2],
    '3-5-2': [1, 3, 5, 2],
    '4-2-3-1': [1, 4, 2, 3, 1],
    '3-4-3': [1, 3, 4, 3],
    '5-3-2': [1, 5, 3, 2],
  };
  const rows = rowsMap[formation] || [1, 4, 3, 3];

  return (
    <div className="relative rounded-2xl border border-emerald-500/30 bg-gradient-to-b from-emerald-950/90 via-emerald-900/50 to-emerald-950/90 p-3 overflow-hidden">
      <div className="flex items-center justify-between text-xs font-black text-emerald-300 uppercase tracking-wider mb-2">
        <span>Live Formation Board</span>
        <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/30">{formation}</span>
      </div>
      <div className="relative h-44 rounded-xl border border-emerald-400/30 flex flex-col justify-between py-2.5 px-3">
        {/* Halfway line & center circle */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-emerald-400/25" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border border-emerald-400/25" />
        {[...rows].reverse().map((count, rIdx) => (
          <div key={rIdx} className="relative z-10 flex items-center justify-around">
            {Array.from({ length: count }).map((_, pIdx) => {
              const isGK = rIdx === rows.length - 1;
              return (
                <div
                  key={pIdx}
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-black border shadow ${
                    isGK
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-white text-slate-950 border-emerald-300'
                  }`}
                >
                  {isGK ? 'GK' : ''}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

const CricketFieldVisual: React.FC<{ format: string; pitch: string }> = ({ format, pitch }) => (
  <div className="relative rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/90 via-slate-900 to-emerald-950/80 p-3">
    <div className="flex items-center justify-between text-xs font-black text-emerald-300 uppercase tracking-wider mb-2">
      <span>Ground &amp; Pitch Blueprint</span>
      <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/30">{format}</span>
    </div>
    <div className="relative h-44 flex items-center justify-center">
      <div className="w-40 h-40 rounded-full border-2 border-emerald-400/40 bg-emerald-900/30 flex items-center justify-center relative">
        <div className="w-24 h-24 rounded-full border border-dashed border-white/30 flex items-center justify-center">
          <div className="w-4 h-12 rounded bg-amber-200/80 border border-amber-400/60 shadow-inner" title={pitch} />
        </div>
        {/* 9 Outfield/Circle markers + 2 Pitch */}
        {[
          'top-2 left-1/2 -translate-x-1/2',
          'bottom-2 left-1/2 -translate-x-1/2',
          'left-2 top-1/2 -translate-y-1/2',
          'right-2 top-1/2 -translate-y-1/2',
          'top-6 left-7',
          'top-6 right-7',
          'bottom-6 left-7',
          'bottom-6 right-7',
          'top-12 left-1/2 -translate-x-1/2',
        ].map((pos, i) => (
          <span key={i} className={`absolute ${pos} w-2.5 h-2.5 rounded-full bg-white border border-emerald-400 shadow`} />
        ))}
      </div>
    </div>
    <div className="text-center text-xs text-slate-300 font-bold mt-1">
      30-Yard Powerplay Circle • {pitch}
    </div>
  </div>
);

const BasketballCourtVisual: React.FC<{ offense: string; defense: string }> = ({ offense, defense }) => (
  <div className="relative rounded-2xl border border-orange-500/30 bg-gradient-to-b from-amber-950/70 via-slate-900 to-slate-950 p-3">
    <div className="flex items-center justify-between text-xs font-black text-orange-300 uppercase tracking-wider mb-2">
      <span>Half-Court Tactical Set</span>
      <span className="px-2 py-0.5 rounded bg-orange-500/20 border border-orange-400/30">{defense}</span>
    </div>
    <div className="relative h-44 rounded-xl border border-orange-400/40 bg-amber-900/20 overflow-hidden flex flex-col justify-between p-3">
      <div className="mx-auto w-20 h-16 border-x border-b border-orange-400/40 rounded-b-lg bg-orange-500/10 flex items-start justify-center pt-1">
        <div className="w-6 h-1 bg-orange-300 rounded-full" />
      </div>
      <div className="flex justify-around items-center text-xs font-black">
        {['SF', 'PF', 'C', 'SG', 'PG'].map((pos) => (
          <span key={pos} className="w-6 h-6 rounded-full bg-orange-400 text-slate-950 flex items-center justify-center shadow">
            {pos}
          </span>
        ))}
      </div>
    </div>
    <div className="text-center text-xs text-orange-200 font-bold mt-1.5">{offense}</div>
  </div>
);

const VolleyballCourtVisual: React.FC<{ rotation: string }> = ({ rotation }) => (
  <div className="relative rounded-2xl border border-cyan-500/30 bg-gradient-to-b from-cyan-950/70 via-slate-900 to-slate-950 p-3">
    <div className="flex items-center justify-between text-xs font-black text-cyan-300 uppercase tracking-wider mb-2">
      <span>6-Zone Rotation Court</span>
      <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/30">{rotation}</span>
    </div>
    <div className="rounded-xl border-2 border-cyan-400/40 overflow-hidden">
      <div className="bg-cyan-400/20 text-center text-xs font-black text-cyan-200 py-1 border-b-2 border-dashed border-white/50">
        NET LINE
      </div>
      <div className="grid grid-cols-3 gap-2 p-2.5 bg-cyan-950/40">
        {['Z4 (OH)', 'Z3 (MB)', 'Z2 (OPP)', 'Z5 (OH)', 'Z6 (L)', 'Z1 (S)'].map((z) => (
          <div key={z} className="py-3 rounded-lg bg-slate-900/90 border border-cyan-500/30 text-center text-xs font-black text-white">
            {z}
          </div>
        ))}
      </div>
    </div>
  </div>
);

const KabaddiMatVisual: React.FC<{ defenseSetup: string }> = ({ defenseSetup }) => (
  <div className="relative rounded-2xl border border-amber-500/30 bg-gradient-to-b from-amber-950/60 via-slate-900 to-slate-950 p-3">
    <div className="flex items-center justify-between text-xs font-black text-amber-300 uppercase tracking-wider mb-2">
      <span>7-Player Mat Formation</span>
      <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/30">{defenseSetup}</span>
    </div>
    <div className="rounded-xl border border-amber-400/40 bg-amber-950/30 p-3 space-y-3">
      <div className="border-b border-dashed border-amber-300/40 pb-1 text-center text-xs font-bold text-amber-200">
        MIDLINE / BAULK LINE
      </div>
      <div className="flex justify-between items-center gap-1">
        {['LC', 'LI', 'L-Cv', 'C', 'R-Cv', 'RI', 'RC'].map((pos) => (
          <div
            key={pos}
            className="w-8 h-8 rounded-full bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center shadow"
          >
            {pos}
          </div>
        ))}
      </div>
      <div className="border-t border-amber-400/50 pt-1 text-center text-xs font-bold text-rose-300">
        BONUS LINE
      </div>
    </div>
  </div>
);

const RacketCourtVisual: React.FC<{ sport: string; surface: string; tieFormat: string }> = ({
  sport,
  surface,
  tieFormat,
}) => (
  <div className="relative rounded-2xl border border-indigo-500/30 bg-gradient-to-b from-indigo-950/80 via-slate-900 to-slate-950 p-3">
    <div className="flex items-center justify-between text-xs font-black text-indigo-300 uppercase tracking-wider mb-2">
      <span>{sport} Court Setup</span>
      <span className="px-2 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/30">{surface}</span>
    </div>
    <div className="h-36 rounded-xl border-2 border-indigo-300/50 bg-indigo-900/30 grid grid-cols-2 grid-rows-2 relative p-2 gap-1">
      <div className="border border-white/25 rounded-sm flex items-center justify-center text-xs font-black text-indigo-200">L-BOX</div>
      <div className="border border-white/25 rounded-sm flex items-center justify-center text-xs font-black text-indigo-200">R-BOX</div>
      <div className="border border-white/25 rounded-sm flex items-center justify-center text-xs font-black text-indigo-200">AD</div>
      <div className="border border-white/25 rounded-sm flex items-center justify-center text-xs font-black text-indigo-200">DEUCE</div>
      <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t-2 border-dashed border-white/70" />
    </div>
    <div className="text-center text-xs text-indigo-200 font-bold mt-1.5">{tieFormat}</div>
  </div>
);

export const SportTacticalBoard: React.FC<SportTacticalBoardProps> = ({
  sport,
  sportDetails,
  onChange,
  players,
  onReorderPlayers,
  readOnly = false,
}) => {
  const update = (key: string, val: any) => onChange({ ...sportDetails, [key]: val });

  return (
    <div className="space-y-4">
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-black text-white text-sm sm:text-base flex items-center gap-1.5">
              <Target className="w-4 h-4 text-emerald-400 shrink-0" /> {sport} Tactical DNA &amp; Match Settings
            </h3>
            <p className="text-[13px] text-slate-300 mt-0.5">
              Configure authentic {sport} formations, match rules, and playing philosophy.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-black uppercase shrink-0">
            {sport} Pro
          </span>
        </div>

        {sport === 'Cricket' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-3.5">
              <PillGroup
                label="Preferred Match Format"
                options={['T10', 'T20', 'ODI (50 Ov)', 'Test / Multi-Day', 'Box / Turf (8 Ov)']}
                value={sportDetails.formatPreference || 'T20'}
                onSelect={(v) => update('formatPreference', v)}
              />
              <PillGroup
                label="Match Ball Type"
                options={['White Leather', 'Red Leather', 'Pink Ball', 'Hard Tennis', 'Soft Tennis']}
                value={sportDetails.ballType || 'White Leather'}
                onSelect={(v) => update('ballType', v)}
              />
              <PillGroup
                label="Home Pitch Conditions"
                options={['Balanced Track', 'Batting Deck', 'Spin Friendly', 'Pace & Bounce', 'Astro Turf']}
                value={sportDetails.pitchPreference || 'Balanced Track'}
                onSelect={(v) => update('pitchPreference', v)}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 mb-1">
                    Batting Identity
                  </label>
                  <select
                    value={sportDetails.battingApproach || 'Powerplay Blitz'}
                    onChange={(e) => update('battingApproach', e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="Powerplay Blitz">Powerplay Blitz</option>
                    <option value="Anchor & Accelerate">Anchor &amp; Accelerate</option>
                    <option value="Deep All-Rounders">Deep All-Rounders</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 mb-1">
                    Bowling Spearhead
                  </label>
                  <select
                    value={sportDetails.bowlingSpearhead || 'Pace Battery'}
                    onChange={(e) => update('bowlingSpearhead', e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="Pace Battery">Pace Battery</option>
                    <option value="Spin Choke">Spin Choke</option>
                    <option value="Death Specialists">Death Specialists</option>
                  </select>
                </div>
              </div>
              <PillGroup
                label="Toss Preference"
                options={['Bat First', 'Bowl First', 'Condition Based']}
                value={sportDetails.tossPreference || 'Condition Based'}
                onSelect={(v) => update('tossPreference', v)}
              />
            </div>
            <div className="lg:col-span-5">
              <CricketFieldVisual
                format={sportDetails.formatPreference || 'T20'}
                pitch={sportDetails.pitchPreference || 'Balanced Track'}
              />
            </div>
          </div>
        )}

        {sport === 'Football' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-3.5">
              <PillGroup
                label="Match Format"
                options={['11v11 Full Pitch', '7v7 Turf', '5v5 Futsal', '9v9 Youth']}
                value={sportDetails.matchFormat || '11v11 Full Pitch'}
                onSelect={(v) => update('matchFormat', v)}
              />
              <PillGroup
                label="Tactical Formation"
                options={['4-3-3', '4-4-2', '3-5-2', '4-2-3-1', '3-4-3', '5-3-2']}
                value={sportDetails.formation || '4-3-3'}
                onSelect={(v) => update('formation', v)}
              />
              <PillGroup
                label="Playing Philosophy"
                options={['High Press', 'Tiki-Taka Possession', 'Counter Attack', 'Wing Play']}
                value={sportDetails.playingStyle || 'High Press'}
                onSelect={(v) => update('playingStyle', v)}
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 mb-1">
                    Marking System
                  </label>
                  <select
                    value={sportDetails.markingSystem || 'Zonal Marking'}
                    onChange={(e) => update('markingSystem', e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="Zonal Marking">Zonal Marking</option>
                    <option value="Man-to-Man">Man-to-Man</option>
                    <option value="Hybrid Box">Hybrid Box</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 mb-1">
                    Defensive Line
                  </label>
                  <select
                    value={sportDetails.defensiveLine || 'High Line'}
                    onChange={(e) => update('defensiveLine', e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="High Line">High Line + Offside Trap</option>
                    <option value="Mid Block">Balanced Mid Block</option>
                    <option value="Low Block">Compact Low Block</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="lg:col-span-5">
              <FootballPitchVisual formation={sportDetails.formation || '4-3-3'} />
            </div>
          </div>
        )}

        {sport === 'Basketball' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-3.5">
              <PillGroup
                label="Court Format"
                options={['5v5 Full Court', '3x3 Streetball']}
                value={sportDetails.courtFormat || '5v5 Full Court'}
                onSelect={(v) => update('courtFormat', v)}
              />
              <PillGroup
                label="Offensive System"
                options={['Pace & Space', 'Pick & Roll', 'Triangle Offense', 'Run & Gun']}
                value={sportDetails.playSystem || 'Pace & Space'}
                onSelect={(v) => update('playSystem', v)}
              />
              <PillGroup
                label="Defensive Scheme"
                options={['Man-to-Man', '2-3 Zone', '3-2 Zone', 'Full-Court Press']}
                value={sportDetails.defensiveScheme || 'Man-to-Man'}
                onSelect={(v) => update('defensiveScheme', v)}
              />
              <PillGroup
                label="Quarter Timing"
                options={['4x10m FIBA', '4x12m NBA', '2x10m Street']}
                value={sportDetails.quarterRules || '4x10m FIBA'}
                onSelect={(v) => update('quarterRules', v)}
              />
            </div>
            <div className="lg:col-span-5">
              <BasketballCourtVisual
                offense={sportDetails.playSystem || 'Pace & Space'}
                defense={sportDetails.defensiveScheme || 'Man-to-Man'}
              />
            </div>
          </div>
        )}

        {sport === 'Volleyball' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-3.5">
              <PillGroup
                label="Format"
                options={['6v6 Indoor', '4v4 Turf', '2v2 Beach']}
                value={sportDetails.courtFormat || '6v6 Indoor'}
                onSelect={(v) => update('courtFormat', v)}
              />
              <PillGroup
                label="Rotation System"
                options={['5-1 (Single Setter)', '6-2 (Dual Setter)', '4-2 Classic']}
                value={sportDetails.rotationSystem || '5-1 (Single Setter)'}
                onSelect={(v) => update('rotationSystem', v)}
              />
              <PillGroup
                label="Serve Strategy"
                options={['Jump Float', 'Topspin Power', 'Hybrid Tactical']}
                value={sportDetails.serveStrategy || 'Jump Float'}
                onSelect={(v) => update('serveStrategy', v)}
              />
              <PillGroup
                label="Libero Specialist"
                options={['Active Libero', 'No Libero']}
                value={sportDetails.liberoRule || 'Active Libero'}
                onSelect={(v) => update('liberoRule', v)}
              />
            </div>
            <div className="lg:col-span-5">
              <VolleyballCourtVisual rotation={sportDetails.rotationSystem || '5-1 (Single Setter)'} />
            </div>
          </div>
        )}

        {sport === 'Kabaddi' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-3.5">
              <PillGroup
                label="Mat / Surface"
                options={['Synthetic Mat', 'Clay / Mud']}
                value={sportDetails.matType || 'Synthetic Mat'}
                onSelect={(v) => update('matType', v)}
              />
              <PillGroup
                label="Weight Category"
                options={['Open', 'Sub-Junior (U-55kg)', 'Junior (U-70kg)', 'Senior (U-85kg)']}
                value={sportDetails.weightCategory || 'Open'}
                onSelect={(v) => update('weightCategory', v)}
              />
              <PillGroup
                label="Raid Philosophy"
                options={['Do-or-Die Specialists', 'Bonus Hunters', 'Fast Hand-Touch', 'Dubki & Escape']}
                value={sportDetails.raidStrategy || 'Do-or-Die Specialists'}
                onSelect={(v) => update('raidStrategy', v)}
              />
              <PillGroup
                label="Defense Setup"
                options={['Ankle-Hold Corners', 'Chain Tackle Covers', 'Super Tackle Trap']}
                value={sportDetails.defenseSetup || 'Ankle-Hold Corners'}
                onSelect={(v) => update('defenseSetup', v)}
              />
            </div>
            <div className="lg:col-span-5">
              <KabaddiMatVisual defenseSetup={sportDetails.defenseSetup || 'Ankle-Hold Corners'} />
            </div>
          </div>
        )}

        {(sport === 'Badminton' || sport === 'Tennis') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-3.5">
              <PillGroup
                label="Tie Structure"
                options={['Singles + Doubles', 'Doubles Only', 'Mixed Team Tie', 'Best of 5 Rubbers']}
                value={sportDetails.tieFormat || 'Singles + Doubles'}
                onSelect={(v) => update('tieFormat', v)}
              />
              <PillGroup
                label="Court Surface"
                options={
                  sport === 'Badminton'
                    ? ['Synthetic Mat', 'Wooden Indoor', 'Acrylic']
                    : ['Hard Court', 'Clay Court', 'Grass Court', 'Carpet']
                }
                value={sportDetails.courtSurface || (sport === 'Badminton' ? 'Synthetic Mat' : 'Hard Court')}
                onSelect={(v) => update('courtSurface', v)}
              />
              <PillGroup
                label="Scoring Format"
                options={
                  sport === 'Badminton'
                    ? ['21-pt Rally (Best of 3)', '15-pt Club', '11-pt Best of 5']
                    : ['Best of 3 Sets (Tiebreak)', 'Pro Set (8 Games)', 'Fast4 Format']
                }
                value={
                  sportDetails.scoringFormat ||
                  (sport === 'Badminton' ? '21-pt Rally (Best of 3)' : 'Best of 3 Sets (Tiebreak)')
                }
                onSelect={(v) => update('scoringFormat', v)}
              />
              <PillGroup
                label="Play Style"
                options={['Net & Smash Aggression', 'Baseline Rally', 'Serve & Volley', 'All-Court Tactical']}
                value={sportDetails.playStyle || 'All-Court Tactical'}
                onSelect={(v) => update('playStyle', v)}
              />
            </div>
            <div className="lg:col-span-5">
              <RacketCourtVisual
                sport={sport}
                surface={sportDetails.courtSurface || (sport === 'Badminton' ? 'Synthetic Mat' : 'Hard Court')}
                tieFormat={sportDetails.tieFormat || 'Singles + Doubles'}
              />
            </div>
          </div>
        )}
      </div>

      {Array.isArray(players) && players.length > 0 && onReorderPlayers && (
        <InteractiveFormationBuilder
          sport={sport}
          formation={sportDetails.formation || '4-3-3'}
          players={players}
          readOnly={readOnly}
          onChangeOrder={onReorderPlayers}
        />
      )}
    </div>
  );
};
