import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Flame, Sparkles } from 'lucide-react';
import { api } from '../../lib/api.js';

interface Props {
  matchId: string;
  tournamentId?: string | null;
  tournamentFixtureId?: string | null;
  canManageMvp?: boolean;
  language?: 'en' | 'ta';
}

export const MatchMvpAndHighlightsCard: React.FC<Props> = ({
  matchId,
  tournamentId,
  tournamentFixtureId,
  canManageMvp = false,
  language = 'en',
}) => {
  const [mvpData, setMvpData] = useState<any | null>(null);
  const [highlightsData, setHighlightsData] = useState<any | null>(null);
  const [narrative, setNarrative] = useState<any | null>(null);
  const [submittingStory, setSubmittingStory] = useState(false);
  const [overridePlayer, setOverridePlayer] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [showOverride, setShowOverride] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const loadData = async () => {
    const [mRes, hRes, nRes] = await Promise.all([
      api.get(`/matches/${matchId}/mvp`).catch(() => null),
      api.get(`/matches/${matchId}/highlights`).catch(() => null),
      api.get(`/ai-studio/matches/${matchId}/narrative`).catch(() => null),
    ]);
    if (mRes?.data?.success) setMvpData(mRes.data.data);
    if (hRes?.data?.success) setHighlightsData(hRes.data.data);
    if (nRes?.data?.success) setNarrative(nRes.data.data);
  };

  useEffect(() => {
    if (matchId) void loadData();
  }, [matchId]);

  const submitMvp = async (playerName: string, athleteProfileId: string | null, isOverride: boolean, reason: string) => {
    if (!tournamentId || !tournamentFixtureId) return;
    setStatusMsg('');
    try {
      const res = await api.post(`/tournament-os/${tournamentId}/fixtures/${tournamentFixtureId}/mvp`, {
        mvpPlayerName: playerName,
        mvpAthleteProfileId: athleteProfileId,
        isOverride,
        reason,
      });
      if (res.data?.success) {
        setShowOverride(false);
        setOverrideReason('');
        setStatusMsg(`Official Player of the Match confirmed: ${playerName}!`);
        await loadData();
      }
    } catch (err: any) {
      setStatusMsg(err?.response?.data?.error?.message || 'Could not confirm MVP');
    }
  };

  const suggested = mvpData?.suggestedMvp;
  const confirmed = mvpData?.confirmedMvp;
  const highlights: any[] = highlightsData?.highlights || [];

  return (
    <div className="space-y-4">
      {/* Transparent Formula MVP Box */}
      {(suggested || confirmed) && (
        <div className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-500/12 to-slate-950 p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Award className="w-4 h-4" /> Player of the Match (MVP)
            </span>
            {confirmed && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Official Confirmed
              </span>
            )}
          </div>

          {confirmed ? (
            <div className="p-3 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-1">
              <div className="text-base font-black text-white">{confirmed.mvpPlayerName}</div>
              {confirmed.mvpReason && <p className="text-[11px] text-slate-400">Note: {confirmed.mvpReason}</p>}
            </div>
          ) : null}

          {suggested && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 block">Formula-Suggested MVP:</span>
                  <span className="text-sm font-black text-white">
                    {suggested.playerName} ({suggested.teamName})
                  </span>
                </div>
                <span className="text-lg font-black text-amber-300 tabular-nums">{suggested.mvpScore} pts</span>
              </div>

              {Array.isArray(suggested.breakdown) && suggested.breakdown.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {suggested.breakdown.map((b: any, i: number) => (
                    <span key={i} className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-200">
                      {b.label}: <strong>{b.value}</strong> ({b.points >= 0 ? `+${b.points}` : b.points} pts)
                    </span>
                  ))}
                </div>
              )}

              {canManageMvp && tournamentId && tournamentFixtureId && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      void submitMvp(
                        suggested.playerName,
                        suggested.athleteProfileId || null,
                        false,
                        `Confirmed formula top scorer (${suggested.mvpScore} pts)`
                      )
                    }
                    className="px-3 py-1.5 rounded-xl bg-[#047857] hover:bg-[#064E3B] text-white font-black"
                  >
                    Confirm Suggested MVP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowOverride((v) => !v);
                      setOverridePlayer(mvpData?.candidates?.[1]?.playerName || suggested.playerName);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-bold"
                  >
                    {showOverride ? 'Cancel Override' : 'Override MVP'}
                  </button>
                </div>
              )}

              {showOverride && (
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 space-y-2">
                  <select
                    value={overridePlayer}
                    onChange={(e) => setOverridePlayer(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    {(mvpData?.candidates || []).map((c: any) => (
                      <option key={`${c.teamName}-${c.playerName}`} value={c.playerName}>
                        {c.playerName} ({c.teamName}) — {c.mvpScore} pts
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Required override reason (e.g. Match-winning spell in death overs)"
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                  />
                  <button
                    type="button"
                    disabled={overrideReason.trim().length < 4 || !overridePlayer}
                    onClick={() => {
                      const picked = (mvpData?.candidates || []).find((c: any) => c.playerName === overridePlayer);
                      void submitMvp(overridePlayer, picked?.athleteProfileId || null, true, overrideReason.trim());
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-black disabled:opacity-50"
                  >
                    Save MVP Override
                  </button>
                </div>
              )}
              {statusMsg && <p className="text-[11px] font-bold text-emerald-300">{statusMsg}</p>}
            </div>
          )}
        </div>
      )}

      {/* Auto-Drafted EN/TA Match Story & Editorial Gate */}
      {narrative?.story && (
        <div className="rounded-2xl border border-emerald-500/30 bg-slate-950 p-4 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Match Story ({language === 'ta' ? 'தமிழ்' : 'EN'})
            </span>
            {narrative.mvp?.formulaText && (
              <span className="text-[10px] text-slate-400">Formula: {narrative.mvp.formulaText}</span>
            )}
          </div>
          <p className="text-slate-200 leading-relaxed">
            {language === 'ta' ? narrative.story.ta : narrative.story.en}
          </p>
          {canManageMvp && (
            <button
              type="button"
              disabled={submittingStory}
              onClick={async () => {
                setSubmittingStory(true);
                try {
                  await api.post(`/ai-studio/matches/${matchId}/story-draft`, {});
                  setStatusMsg('Match report draft sent to Editorial Queue (IN_REVIEW) for human approval.');
                } catch (err: any) {
                  setStatusMsg(err?.response?.data?.error?.message || 'Could not submit draft');
                } finally {
                  setSubmittingStory(false);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold"
            >
              {submittingStory ? 'Submitting...' : 'Send Match Story to Editorial Review'}
            </button>
          )}
        </div>
      )}

      {/* Auto-Built Highlights Timeline */}
      {highlights.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-2.5 text-xs">
          <div className="font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Flame className="w-4 h-4" /> Key Match Moments &amp; Highlights ({highlights.length})
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {highlights.map((h, idx) => (
              <div key={idx} className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-start justify-between gap-2">
                <div>
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-black mr-2">
                    {language === 'ta' && h.labelTa ? h.labelTa : h.labelEn}
                  </span>
                  <span className="font-bold text-white">{language === 'ta' && h.captionTa ? h.captionTa : h.captionEn}</span>
                </div>
                <span className="text-[10px] text-slate-500 shrink-0">#{h.sequenceNo}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
