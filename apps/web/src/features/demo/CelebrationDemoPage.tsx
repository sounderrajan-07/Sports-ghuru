import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  detectDeviceMotionTier,
  TEAM_COLOR_PRESETS,
  type CelebrationIntensity,
  type CelebrationVariant,
  type DeviceMotionTier,
  type TeamColorPresetKey,
} from '../../lib/motionTokens.js';
import { SixPrototypeStage, type SixMomentSample } from '../../components/animation/SixPrototypeStage.js';
import { ChevronLeft, Play } from 'lucide-react';

const SAMPLE_PLAYERS: Record<string, { label: string; name: string; photoUrl?: string }> = {
  initials: {
    label: 'Initials (Virat Kohli)',
    name: 'Virat Kohli',
  },
  photo: {
    label: 'Photo (Soundhar)',
    name: 'Soundhar',
    photoUrl: 'data:image/svg+xml;utf8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#064e3b"/><circle cx="60" cy="44" r="22" fill="#a3e635"/><path d="M20 112c4-24 22-36 40-36s36 12 40 36" fill="#10b981"/></svg>`
    ),
  },
  longEn: {
    label: 'Long EN Name',
    name: 'Venkateswaran Subramaniyam Iyer',
  },
  longTa: {
    label: 'Long Tamil Name',
    name: 'முத்துக்குமரன் சுப்பிரமணியன்',
  },
};

export const CelebrationDemoPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const [lang, setLang] = useState<'en' | 'ta'>((params.get('lang') as 'en' | 'ta') || 'en');
  const [intensity, setIntensity] = useState<CelebrationIntensity>((params.get('intensity') as CelebrationIntensity) || 'Full');
  const [variant, setVariant] = useState<CelebrationVariant>((params.get('variant') as CelebrationVariant) || 'public');
  const [reduced, setReduced] = useState<boolean>(params.get('reduced') === '1');
  const [tier, setTier] = useState<DeviceMotionTier>((params.get('tier') as DeviceMotionTier) || detectDeviceMotionTier());
  const [teamColorKey, setTeamColorKey] = useState<TeamColorPresetKey>((params.get('team') as TeamColorPresetKey) || 'yellow');
  const [playerKey, setPlayerKey] = useState<string>(params.get('player') || 'initials');
  const [playing, setPlaying] = useState(false);
  const [lastSkipMs, setLastSkipMs] = useState<number | null>(null);

  const player = SAMPLE_PLAYERS[playerKey] || SAMPLE_PLAYERS.initials;

  const moment: SixMomentSample = useMemo(
    () => ({
      playerName: player.name,
      photoUrl: player.photoUrl,
      teamName: teamColorKey === 'yellow' ? 'CSK' : teamColorKey === 'red' ? 'RCB' : teamColorKey === 'blue' ? 'MI' : 'KKR',
      teamShort: teamColorKey === 'yellow' ? 'CSK' : teamColorKey === 'red' ? 'RCB' : teamColorKey === 'blue' ? 'MI' : 'KKR',
      teamColorKey,
      playerScore: '34* (11)',
      teamScoreBefore: 47,
      teamScoreAfter: 53,
      wickets: 1,
      oversDisplay: '3.0',
      runRateAfter: '17.7',
    }),
    [player, teamColorKey]
  );

  const triggerPlay = () => {
    setParams({
      event: 'SIX',
      lang,
      intensity,
      variant,
      reduced: reduced ? '1' : '0',
      tier,
      team: teamColorKey,
      player: playerKey,
    });
    setPlaying(true);
  };

  return (
    <div className="min-h-screen bg-[#060b19] text-slate-100 pb-28">
      <div className="max-w-lg mx-auto px-4 pt-6 space-y-4">
        <Link to="/matches" className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white">
          <ChevronLeft className="w-4 h-4" /> Back to Matches
        </Link>

        <div className="space-y-1">
          <span className="inline-flex px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-black uppercase">
            Phase 1 Gate · SIX Prototype Only
          </span>
          <h1 className="text-xl font-black text-white">SIX Celebration Prototype</h1>
          <p className="text-xs text-slate-400">
            Standalone demo using sample CSK vs RCB data (zero real match writes). Test EN/TA, team colours, long names, reduced motion, and device tiers.
          </p>
        </div>

        <button
          type="button"
          onClick={triggerPlay}
          className="w-full min-h-[52px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-[#060b19] font-black text-sm flex items-center justify-center gap-2 shadow-xl"
        >
          <Play className="w-5 h-5" /> Play SIX Takeover ({variant === 'scorer' ? '1,800ms' : '2,400ms'})
        </button>

        {lastSkipMs !== null && (
          <div className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-emerald-300 font-bold tabular-nums">
            Last exit / skip response: {lastSkipMs} ms (target &lt; 300ms)
          </div>
        )}

        <div className="rounded-2xl bg-[#0f172a] border border-slate-800 p-4 space-y-3.5 text-xs">
          <div>
            <div className="font-bold text-slate-300 mb-1.5">Language</div>
            <div className="grid grid-cols-2 gap-2">
              {(['en', 'ta'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLang(l)}
                  className={`min-h-[40px] rounded-xl font-bold border ${
                    lang === l ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-950 text-slate-300 border-slate-700'
                  }`}
                >
                  {l === 'en' ? 'English (SIX!)' : 'தமிழ் (ஆறு!)'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="font-bold text-slate-300 mb-1.5">Team colour sample</div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(TEAM_COLOR_PRESETS) as TeamColorPresetKey[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTeamColorKey(k)}
                  className={`min-h-[40px] px-2.5 rounded-xl font-bold border flex items-center gap-2 ${
                    teamColorKey === k ? 'border-white text-white bg-slate-800' : 'border-slate-700 text-slate-300 bg-slate-950'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: TEAM_COLOR_PRESETS[k].primary }} />
                  {TEAM_COLOR_PRESETS[k].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="font-bold text-slate-300 mb-1.5">Sample player (no truncation test)</div>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(SAMPLE_PLAYERS).map(([k, p]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPlayerKey(k)}
                  className={`min-h-[40px] px-2.5 rounded-xl font-bold border text-left truncate ${
                    playerKey === k ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-950 border-slate-700 text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="font-bold text-slate-300 mb-1">Intensity</div>
              <select
                value={intensity}
                onChange={(e) => setIntensity(e.target.value as CelebrationIntensity)}
                className="w-full min-h-[40px] bg-slate-950 border border-slate-700 rounded-xl px-2.5 text-white font-bold"
              >
                <option value="Full">Full</option>
                <option value="Subtle">Subtle (banner)</option>
                <option value="Off">Off</option>
              </select>
            </div>
            <div>
              <div className="font-bold text-slate-300 mb-1">Variant</div>
              <select
                value={variant}
                onChange={(e) => setVariant(e.target.value as CelebrationVariant)}
                className="w-full min-h-[40px] bg-slate-950 border border-slate-700 rounded-xl px-2.5 text-white font-bold"
              >
                <option value="public">Public (2,400ms)</option>
                <option value="scorer">Scorer (1,800ms)</option>
                <option value="broadcast">Broadcast (transparent)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="font-bold text-slate-300 mb-1">Particle tier</div>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as DeviceMotionTier)}
                className="w-full min-h-[40px] bg-slate-950 border border-slate-700 rounded-xl px-2.5 text-white font-bold"
              >
                <option value="high">High (120 particles)</option>
                <option value="mid">Mid (70 particles)</option>
                <option value="low">Low (0 particles)</option>
              </select>
            </div>
            <label className="flex items-center justify-between px-3 mt-5 min-h-[40px] rounded-xl bg-slate-950 border border-slate-700 cursor-pointer">
              <span className="font-bold text-slate-200">Reduced motion</span>
              <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} className="w-4 h-4 accent-emerald-500" />
            </label>
          </div>
        </div>
      </div>

      <SixPrototypeStage
        active={playing}
        moment={moment}
        lang={lang}
        intensity={intensity}
        variant={variant}
        reducedMotion={reduced}
        tier={tier}
        showDevReadout
        onExit={(ms) => {
          setPlaying(false);
          if (typeof ms === 'number') setLastSkipMs(ms);
        }}
      />
    </div>
  );
};

export default CelebrationDemoPage;
