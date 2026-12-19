import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { PosterTemplate } from './TournamentPosterStudio.js';
import {
  Award,
  Camera,
  CheckCircle2,
  Crown,
  Download,
  ExternalLink,
  EyeOff,
  ImagePlus,
  Medal,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';

interface TournamentCelebrationAndMemoriesProps {
  tournament: any;
  isTournamentManager: boolean;
  canUploadMedia?: boolean;
  language: 'en' | 'ta';
  onOpenPoster: (tpl: PosterTemplate) => void;
  onRefresh: () => void;
}

export const TournamentCelebrationAndMemories: React.FC<
  TournamentCelebrationAndMemoriesProps
> = ({
  tournament,
  isTournamentManager,
  canUploadMedia = false,
  language,
  onOpenPoster,
  onRefresh,
}) => {
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadUrl, setUploadUrl] = useState('');
  const [uploadKind, setUploadKind] = useState<'GALLERY' | 'POSTER'>('GALLERY');
  const [uploading, setUploading] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const celebration = tournament?.celebration || tournament?.prizes?.celebration || null;
  const fixtures = Array.isArray(tournament?.fixtures) ? tournament.fixtures : [];
  const finalFixture =
    (celebration?.finalFixtureId && fixtures.find((f: any) => f.id === celebration.finalFixtureId)) ||
    fixtures.find((f: any) => /^final$/i.test(String(f.roundName || '')) && f.status === 'COMPLETED') ||
    fixtures.filter((f: any) => f.status === 'COMPLETED' && !f.isBye).slice(-1)[0] ||
    null;

  const mediaList: any[] = Array.isArray(tournament?.media) ? tournament.media : [];
  const hasCelebration = Boolean(celebration || tournament?.status === 'COMPLETED' || finalFixture?.winnerName);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setUploadFeedback({ kind: 'err', text: 'Photo must be under 4 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1280;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setUploadUrl(canvas.toDataURL('image/jpeg', 0.85));
          if (!uploadTitle) setUploadTitle(file.name.replace(/\.[^.]+$/, ''));
          setUploadFeedback(null);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleAddMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadUrl.trim()) {
      setUploadFeedback({ kind: 'err', text: 'Choose a photo file or paste a valid image URL.' });
      return;
    }
    setUploading(true);
    setUploadFeedback(null);
    try {
      const res = await api.post(`/tournament-os/${tournament.id}/media`, {
        kind: uploadKind,
        title: uploadTitle.trim() || null,
        url: uploadUrl.trim(),
      });
      const status = res.data?.data?.moderationStatus;
      setUploadTitle('');
      setUploadUrl('');
      setUploadFeedback({
        kind: 'ok',
        text:
          status === 'PENDING'
            ? 'Photo uploaded! Pending organiser moderation before public gallery display.'
            : 'Memory photo published to the tournament gallery!',
      });
      onRefresh();
    } catch (err: any) {
      setUploadFeedback({
        kind: 'err',
        text: err?.response?.data?.error?.message || 'Failed to upload photo.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleModerate = async (mediaId: string, moderationStatus: 'APPROVED' | 'HIDDEN') => {
    setBusyId(mediaId);
    try {
      await api.patch(`/tournament-os/${tournament.id}/media/${mediaId}/moderate`, {
        moderationStatus,
      });
      onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (mediaId: string) => {
    setBusyId(mediaId);
    try {
      await api.delete(`/tournament-os/${tournament.id}/media/${mediaId}`);
      onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadFinalScorecardPng = () => {
    if (!finalFixture) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 720);
    grad.addColorStop(0, '#020617');
    grad.addColorStop(1, '#064e3b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 720);

    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 28px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFFICIAL FINAL MATCH SCORECARD', 540, 84);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px Inter, system-ui, sans-serif';
    ctx.fillText(tournament.title || 'Tournament Final', 540, 140);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 24px Inter, system-ui, sans-serif';
    ctx.fillText(
      `${finalFixture.roundName || 'Final'} • Match #${finalFixture.matchNumber} • ${tournament.sport}`,
      540,
      188
    );

    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(90, 235, 900, 310);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 36px Inter, system-ui, sans-serif';
    ctx.fillText(finalFixture.team1Name, 310, 330);
    ctx.fillStyle = '#34d399';
    ctx.font = '900 44px Inter, system-ui, sans-serif';
    ctx.fillText(finalFixture.team1Score || '—', 310, 395);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '900 26px Inter, system-ui, sans-serif';
    ctx.fillText('VS', 540, 360);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 36px Inter, system-ui, sans-serif';
    ctx.fillText(finalFixture.team2Name, 770, 330);
    ctx.fillStyle = '#34d399';
    ctx.font = '900 44px Inter, system-ui, sans-serif';
    ctx.fillText(finalFixture.team2Score || '—', 770, 395);

    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 30px Inter, system-ui, sans-serif';
    ctx.fillText(
      `🏆 Champion: ${celebration?.championTeamName || finalFixture.winnerName || 'Winner'}${finalFixture.resultSummary ? ` • ${finalFixture.resultSummary}` : ''}`,
      540,
      490
    );

    if (celebration?.finalMvpName || finalFixture.mvpPlayerName) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 24px Inter, system-ui, sans-serif';
      ctx.fillText(
        `⭐ Final MVP: ${celebration?.finalMvpName || finalFixture.mvpPlayerName}`,
        540,
        618
      );
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px Inter, system-ui, sans-serif';
    ctx.fillText('Sports Ghuru • Verified Tournament Record', 540, 672);

    const a = document.createElement('a');
    a.download = `${tournament.slug || 'tournament'}-final-scorecard.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* CHAMPION CELEBRATION HERO CARD */}
      {hasCelebration && (
        <div className="relative overflow-hidden rounded-3xl border border-amber-400/40 bg-gradient-to-br from-slate-950 via-[#047857]/25 to-slate-950 p-6 sm:p-8 shadow-2xl">
          {/* Confetti accents */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-60">
            <span className="absolute top-4 left-10 w-2.5 h-2.5 rounded-full bg-amber-400 animate-bounce" />
            <span className="absolute top-8 right-16 w-2 h-4 rotate-45 bg-emerald-400 animate-pulse" />
            <span className="absolute bottom-8 left-1/4 w-3 h-2 -rotate-12 bg-cyan-400 animate-pulse" />
            <span className="absolute top-1/3 right-1/3 w-2 h-2 rounded-full bg-rose-400 animate-ping" />
            <span className="absolute bottom-6 right-12 w-2.5 h-2.5 rounded-full bg-amber-300 animate-bounce" />
          </div>

          <div className="relative z-10 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black tracking-wide">
                <Crown className="w-4 h-4" />
                {language === 'ta' ? 'சாம்பியன் கொண்டாட்டம்' : 'TOURNAMENT CHAMPIONS'}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onOpenPoster('CHAMPION')}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1.5"
                >
                  <Trophy className="w-3.5 h-3.5" /> Champion Poster
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPoster('AWARDS')}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-emerald-400 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Award className="w-3.5 h-3.5 text-amber-400" /> Awards Poster
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <h3 className="text-2xl sm:text-4xl font-black text-white">
                {celebration?.championTeamName || finalFixture?.winnerName || 'Champion Team'}
              </h3>
              {celebration?.championTeamNameTa && (
                <p className="text-lg font-extrabold text-emerald-300">
                  {celebration.championTeamNameTa}
                </p>
              )}
              <p className="text-xs sm:text-sm text-slate-200 max-w-2xl pt-1">
                {language === 'ta'
                  ? celebration?.wishesTa || celebration?.wishesEn
                  : celebration?.wishesEn || 'Congratulations to the champions and all participating squads!'}
              </p>
            </div>

            {/* Key Honours Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(celebration?.runnerUpTeamName || finalFixture) && (
                <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1">
                    <Medal className="w-3.5 h-3.5 text-slate-300" /> Runner-Up
                  </div>
                  <div className="text-sm font-black text-white mt-1">
                    {celebration?.runnerUpTeamName ||
                      (finalFixture?.winnerName === finalFixture?.team1Name
                        ? finalFixture?.team2Name
                        : finalFixture?.team1Name) ||
                      '—'}
                  </div>
                </div>
              )}
              {(celebration?.finalMvpName || finalFixture?.mvpPlayerName) && (
                <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Final MVP
                  </div>
                  <div className="text-sm font-black text-cyan-300 mt-1">
                    {celebration?.finalMvpName || finalFixture?.mvpPlayerName}
                  </div>
                </div>
              )}
              {celebration?.playerOfTournament && (
                <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-amber-400" /> Player of the Tournament
                  </div>
                  <div className="text-sm font-black text-amber-300 mt-1">
                    {celebration.playerOfTournament}
                  </div>
                </div>
              )}
            </div>

            {/* Custom / Stat Awards */}
            {Array.isArray(celebration?.awards) && celebration.awards.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {celebration.awards.map((aw: any, idx: number) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-slate-950/80 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="text-[10px] font-bold uppercase text-amber-300">{aw.label}</div>
                      <div className="font-black text-white">{aw.winnerName}</div>
                    </div>
                    {aw.prize && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-bold text-[10px]">
                        {aw.prize}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Final Match Scorecard Link & Download */}
            {finalFixture && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-950/85 border border-slate-800 p-4">
                <div className="text-xs">
                  <div className="text-emerald-400 font-black uppercase">
                    Final Scorecard Summary
                  </div>
                  <div className="font-black text-white mt-0.5">
                    {finalFixture.team1Name} ({finalFixture.team1Score || '—'}) vs{' '}
                    {finalFixture.team2Name} ({finalFixture.team2Score || '—'})
                  </div>
                  {finalFixture.resultSummary && (
                    <div className="text-slate-400 mt-0.5">{finalFixture.resultSummary}</div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadFinalScorecardPng}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Final Scorecard PNG
                  </button>
                  {finalFixture.scoringMatchId && (
                    <Link
                      to={`/matches/${finalFixture.scoringMatchId}`}
                      className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 hover:border-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      Full Scorecard <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* UPLOAD MEMORY PHOTO FORM (Creator / Admin / Assigned Scorer) */}
      {(isTournamentManager || canUploadMedia) && (
        <form
          onSubmit={handleAddMedia}
          className="bg-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <ImagePlus className="w-4 h-4" /> Upload Match Memory Photo or Poster
            </h4>
            {!isTournamentManager && (
              <span className="text-[11px] font-bold text-amber-300">
                Scorer uploads enter creator moderation before public display
              </span>
            )}
          </div>

          {uploadFeedback && (
            <div
              className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                uploadFeedback.kind === 'ok'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
              }`}
            >
              {uploadFeedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
            <input
              type="text"
              placeholder="Caption / moment title (e.g., Trophy Presentation)"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              className="sm:col-span-5 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white"
            />
            <input
              type="text"
              placeholder="Image URL (or choose file →)"
              value={uploadUrl}
              onChange={(e) => setUploadUrl(e.target.value)}
              className="sm:col-span-4 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white"
            />
            <select
              value={uploadKind}
              onChange={(e) => setUploadKind(e.target.value as any)}
              className="sm:col-span-3 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white font-bold"
            >
              <option value="GALLERY">Gallery Photo</option>
              <option value="POSTER">Poster</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 hover:border-emerald-500 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-emerald-400" /> Choose Image File
              <input
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
              />
            </label>
            <button
              type="submit"
              disabled={uploading}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black disabled:opacity-50"
            >
              {uploading ? 'Uploading...' : 'Add to Gallery'}
            </button>
          </div>
        </form>
      )}

      {/* PHOTO GALLERY GRID */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
            <Camera className="w-4 h-4" /> Tournament Memories &amp; Gallery ({mediaList.length})
          </h3>
        </div>

        {mediaList.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {mediaList.map((m: any) => {
              const src = m.url || m.mediaUrl;
              const caption = m.title || m.caption || tournament.title;
              const modStatus = m.moderationStatus || 'APPROVED';
              return (
                <div
                  key={m.id}
                  className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 flex flex-col"
                >
                  <div className="relative h-48 bg-slate-900">
                    <img
                      src={src}
                      alt={caption}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-950/80 border border-slate-700 text-[10px] font-black text-slate-200">
                      {m.kind || 'GALLERY'}
                    </span>
                    {modStatus !== 'APPROVED' && (
                      <span
                        className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-black ${
                          modStatus === 'PENDING'
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {modStatus}
                      </span>
                    )}
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-200">{caption}</p>
                    {isTournamentManager && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800">
                        {modStatus !== 'APPROVED' && (
                          <button
                            type="button"
                            disabled={busyId === m.id}
                            onClick={() => handleModerate(m.id, 'APPROVED')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 text-[11px] font-black inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Approve
                          </button>
                        )}
                        {modStatus !== 'HIDDEN' && (
                          <button
                            type="button"
                            disabled={busyId === m.id}
                            onClick={() => handleModerate(m.id, 'HIDDEN')}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <EyeOff className="w-3 h-3" /> Hide
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === m.id}
                          onClick={() => handleDelete(m.id)}
                          className="ml-auto px-2 py-1 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 text-center text-xs text-slate-400">
            Match photos, champion posters &amp; award memories will appear here during and after the Finale.
          </div>
        )}
      </div>
    </div>
  );
};
