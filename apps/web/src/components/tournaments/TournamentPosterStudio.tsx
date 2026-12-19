import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Award,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  MessageCircle,
  QrCode,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';

export type PosterTemplate =
  | 'ANNOUNCEMENT'
  | 'TODAYS_FIXTURES'
  | 'LIVE_MATCH'
  | 'MATCH_RESULT'
  | 'CHAMPION'
  | 'AWARDS';

export type PosterAspect = 'STORY' | 'SQUARE';

interface TournamentPosterStudioProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: any;
  defaultTemplate?: PosterTemplate;
  leaderboardStats?: any[];
}

const TEMPLATE_OPTIONS: Array<{ id: PosterTemplate; label: string; badge: string }> = [
  { id: 'ANNOUNCEMENT', label: 'Announcement', badge: 'Entry Open' },
  { id: 'TODAYS_FIXTURES', label: "Today's Fixtures", badge: 'Schedule' },
  { id: 'LIVE_MATCH', label: 'Live Match', badge: 'Live Score' },
  { id: 'MATCH_RESULT', label: 'Match Result', badge: 'Full Time' },
  { id: 'CHAMPION', label: 'Champion', badge: 'Trophy' },
  { id: 'AWARDS', label: 'Awards & Stars', badge: 'Leaders' },
];

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const TournamentPosterStudio: React.FC<TournamentPosterStudioProps> = ({
  isOpen,
  onClose,
  tournament,
  defaultTemplate,
  leaderboardStats = [],
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [template, setTemplate] = useState<PosterTemplate>(
    defaultTemplate || (tournament?.celebration ? 'CHAMPION' : 'ANNOUNCEMENT')
  );
  const [aspect, setAspect] = useState<PosterAspect>('STORY');
  const [shareLang, setShareLang] = useState<'en' | 'ta'>('en');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [renderError, setRenderError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setTemplate(defaultTemplate || (tournament?.celebration ? 'CHAMPION' : 'ANNOUNCEMENT'));
  }, [isOpen, defaultTemplate, tournament?.id]);

  const publicUrl = useMemo(() => {
    if (typeof window === 'undefined' || !tournament?.slug) return '';
    return `${window.location.origin}/tournaments/${tournament.slug}`;
  }, [tournament?.slug]);

  useEffect(() => {
    if (!isOpen || !publicUrl) return;
    let cancelled = false;
    QRCode.toDataURL(publicUrl, {
      margin: 1,
      width: 320,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((u) => {
        if (!cancelled) setQrUrl(u);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, publicUrl]);

  const fixtures = Array.isArray(tournament?.fixtures) ? tournament.fixtures : [];
  const celebration = tournament?.celebration || tournament?.prizes?.celebration || null;
  const liveFixture = fixtures.find((f: any) => f.status === 'LIVE') || fixtures[0] || null;
  const completedFixtures = fixtures.filter((f: any) => f.status === 'COMPLETED' && !f.isBye);
  const latestResult = completedFixtures[completedFixtures.length - 1] || fixtures[0] || null;
  const upcomingFixtures = fixtures
    .filter((f: any) => f.status !== 'COMPLETED' && f.status !== 'CANCELLED' && !f.isBye)
    .slice(0, 5);

  // Render high-res canvas poster (1080x1920 or 1080x1080)
  useEffect(() => {
    if (!isOpen || !canvasRef.current || !tournament) return;
    let cancelled = false;

    const renderPoster = async () => {
      try {
        setRenderError('');
        const canvas = canvasRef.current!;
        const width = 1080;
        const height = aspect === 'STORY' ? 1920 : 1080;
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Parse logo colors safely
        let primaryColor = '#047857';
        let secondaryColor = '#f59e0b';
        let emblemInitials = (tournament.title || 'SG')
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 3)
          .map((w: string) => w[0]?.toUpperCase() || '')
          .join('') || 'SG';
        try {
          const parsedLogo = tournament.logoConfigJson ? JSON.parse(tournament.logoConfigJson) : null;
          if (parsedLogo?.primaryHex && /^#[0-9a-f]{3,8}$/i.test(parsedLogo.primaryHex)) primaryColor = parsedLogo.primaryHex;
          else if (parsedLogo?.primaryColor && /^#[0-9a-f]{3,8}$/i.test(parsedLogo.primaryColor)) primaryColor = parsedLogo.primaryColor;
          if (parsedLogo?.secondaryHex && /^#[0-9a-f]{3,8}$/i.test(parsedLogo.secondaryHex)) secondaryColor = parsedLogo.secondaryHex;
          else if (parsedLogo?.secondaryColor && /^#[0-9a-f]{3,8}$/i.test(parsedLogo.secondaryColor)) secondaryColor = parsedLogo.secondaryColor;
          if (parsedLogo?.initials) emblemInitials = String(parsedLogo.initials).slice(0, 4).toUpperCase();
        } catch {}

        // Background gradient + diagonal broadcast stripes
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, '#04120E');
        grad.addColorStop(0.45, '#071B26');
        grad.addColorStop(1, '#020617');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        ctx.arc(width * 0.85, height * 0.12, 360, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = secondaryColor;
        ctx.globalAlpha = 0.12;
        ctx.beginPath();
        ctx.arc(width * 0.12, height * 0.85, 300, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Outer metallic frame
        ctx.strokeStyle = secondaryColor;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 4;
        drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 36);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Top Header Bar
        ctx.fillStyle = primaryColor;
        drawRoundedRect(ctx, 64, 64, 240, 50, 25);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 22px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SPORTS GHURU', 184, 97);

        const templateLabel = TEMPLATE_OPTIONS.find((t) => t.id === template)?.label || 'Tournament';
        const pillText = `${String(tournament.sport || '').toUpperCase()} · ${templateLabel.toUpperCase()}`;
        ctx.font = '800 20px Inter, system-ui, sans-serif';
        const pillW = Math.min(width - 360, Math.max(280, ctx.measureText(pillText).width + 52));
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        drawRoundedRect(ctx, width - 64 - pillW, 64, pillW, 50, 25);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#6ee7b7';
        ctx.fillText(pillText, width - 64 - pillW / 2, 97);

        // Shield / Uploaded Crest Emblem
        let cursorY = aspect === 'STORY' ? 156 : 140;
        let drewImageLogo = false;
        if (tournament.logoUrl) {
          try {
            const img = await new Promise<HTMLImageElement>((resolve, reject) => {
              const im = new Image();
              im.crossOrigin = 'anonymous';
              im.onload = () => resolve(im);
              im.onerror = reject;
              im.src = tournament.logoUrl;
            });
            if (!cancelled) {
              ctx.save();
              ctx.beginPath();
              ctx.arc(width / 2, cursorY + 68, 68, 0, Math.PI * 2);
              ctx.clip();
              ctx.drawImage(img, width / 2 - 68, cursorY, 136, 136);
              ctx.restore();
              ctx.strokeStyle = secondaryColor;
              ctx.lineWidth = 5;
              ctx.beginPath();
              ctx.arc(width / 2, cursorY + 68, 70, 0, Math.PI * 2);
              ctx.stroke();
              cursorY += 164;
              drewImageLogo = true;
            }
          } catch {}
        }

        if (!drewImageLogo) {
          // Draw crisp vector crest shield on canvas
          const cx = width / 2;
          const cy = cursorY;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + 66, cy + 20);
          ctx.lineTo(cx + 66, cy + 74);
          ctx.quadraticCurveTo(cx + 66, cy + 124, cx, cy + 144);
          ctx.quadraticCurveTo(cx - 66, cy + 124, cx - 66, cy + 74);
          ctx.lineTo(cx - 66, cy + 20);
          ctx.closePath();
          ctx.fillStyle = primaryColor;
          ctx.fill();
          ctx.lineWidth = 5;
          ctx.strokeStyle = secondaryColor;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 40px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(emblemInitials, cx, cy + 86);
          cursorY += 166;
        }

        // Tournament Title EN + Tamil
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 50px Inter, system-ui, sans-serif';
        const titleLines = wrapCanvasLines(ctx, tournament.title || 'Sports Ghuru Cup', width - 140).slice(0, 2);
        for (const line of titleLines) {
          ctx.fillText(line, width / 2, cursorY + 42);
          cursorY += 58;
        }
        if (tournament.nameTa) {
          ctx.fillStyle = '#6ee7b7';
          ctx.font = 'bold 28px "Noto Sans Tamil", Inter, system-ui, sans-serif';
          ctx.fillText(tournament.nameTa.slice(0, 44), width / 2, cursorY + 24);
          cursorY += 42;
        }
        if (tournament.organizerName) {
          ctx.fillStyle = '#94a3b8';
          ctx.font = '700 22px Inter, system-ui, sans-serif';
          ctx.fillText(`Hosted by ${tournament.organizerName}`, width / 2, cursorY + 20);
          cursorY += 38;
        } else {
          cursorY += 14;
        }

        // Main Template Card sized cleanly above QR footer
        const footerH = 190;
        const footerY = height - footerH - 36;
        const availH = Math.max(300, footerY - cursorY - 24);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        drawRoundedRect(ctx, 64, cursorY, width - 128, availH, 32);
        ctx.fill();
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();

        const boxTop = cursorY + 52;
        ctx.textAlign = 'center';

        if (template === 'ANNOUNCEMENT') {
          // Top Ribbon
          ctx.fillStyle = secondaryColor;
          drawRoundedRect(ctx, width / 2 - 220, cursorY + 28, 440, 46, 23);
          ctx.fill();
          ctx.fillStyle = '#020617';
          ctx.font = '900 22px Inter, system-ui, sans-serif';
          ctx.fillText('OFFICIAL TOURNAMENT INVITATION', width / 2, cursorY + 58);

          const rowY = cursorY + 104;
          const tileW = (width - 200) / 2;
          const tileH = aspect === 'STORY' ? 148 : 112;
          // Left tile: Dates
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          drawRoundedRect(ctx, 92, rowY, tileW, tileH, 22);
          ctx.fill();
          ctx.fillStyle = '#34d399';
          ctx.font = '800 18px Inter, system-ui, sans-serif';
          ctx.fillText('DATES (ASIA/KOLKATA)', 92 + tileW / 2, rowY + 38);
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 26px Inter, system-ui, sans-serif';
          ctx.fillText(`${tournament.startDate} → ${tournament.endDate}`, 92 + tileW / 2, rowY + 80);

          // Right tile: Venue
          const rightX = 108 + tileW;
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          drawRoundedRect(ctx, rightX, rowY, tileW, tileH, 22);
          ctx.fill();
          ctx.fillStyle = '#38bdf8';
          ctx.font = '800 18px Inter, system-ui, sans-serif';
          ctx.fillText('VENUE / GROUND', rightX + tileW / 2, rowY + 38);
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 24px Inter, system-ui, sans-serif';
          const venueLines = wrapCanvasLines(ctx, `${tournament.venue || 'Venue'}${tournament.city ? `, ${tournament.city}` : ''}`, tileW - 28).slice(0, 2);
          venueLines.forEach((vl, vi) => {
            ctx.fillText(vl, rightX + tileW / 2, rowY + 74 + vi * 30);
          });

          // Highlight Entry Fee + Categories strip
          const feeY = rowY + tileH + 26;
          const feeH = aspect === 'STORY' ? 142 : 114;
          const feeGrad = ctx.createLinearGradient(92, feeY, width - 92, feeY);
          feeGrad.addColorStop(0, primaryColor);
          feeGrad.addColorStop(1, '#065f46');
          ctx.fillStyle = feeGrad;
          drawRoundedRect(ctx, 92, feeY, width - 184, feeH, 24);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 40px Inter, system-ui, sans-serif';
          ctx.fillText(
            tournament.entryFeeInr === 0 ? 'FREE ENTRY FOR ALL TEAMS' : `ENTRY FEE: ₹${tournament.entryFeeInr}`,
            width / 2,
            feeY + (aspect === 'STORY' ? 60 : 48)
          );
          const cats = Array.isArray(tournament.categories) && tournament.categories.length
            ? tournament.categories.slice(0, 4).join('  •  ')
            : 'Open Tournament';
          ctx.fillStyle = '#d1fae5';
          ctx.font = '700 22px Inter, system-ui, sans-serif';
          ctx.fillText(
            `Categories: ${cats}  |  Slots: ${tournament.registeredCount || 0}/${tournament.maxParticipants || '∞'}`,
            width / 2,
            feeY + (aspect === 'STORY' ? 104 : 86)
          );

          // Prizes / Format Highlights Section (fills Story cleanly)
          const secY = feeY + feeH + 28;
          const winnerPrize = tournament.prizes?.winnerPrize || tournament.prizes?.first || 'Championship Trophy & Certificates';
          const runnerPrize = tournament.prizes?.runnerUpPrize || tournament.prizes?.second || 'Runner-Up Trophy & Medals';
          const mvpPrize = tournament.prizes?.mvpPrize || 'Player of the Tournament Award';

          if (secY + 150 < cursorY + availH) {
            const pW = (width - 212) / 3;
            const pH = aspect === 'STORY' ? 148 : 108;
            [
              { badge: '🥇 WINNER PRIZE', text: winnerPrize, col: '#fbbf24' },
              { badge: '🥈 RUNNER-UP', text: runnerPrize, col: '#e2e8f0' },
              { badge: '⭐ BEST PLAYER / MVP', text: mvpPrize, col: '#38bdf8' },
            ].forEach((pr, idx) => {
              const px = 92 + idx * (pW + 14);
              ctx.fillStyle = 'rgba(255,255,255,0.05)';
              drawRoundedRect(ctx, px, secY, pW, pH, 20);
              ctx.fill();
              ctx.fillStyle = pr.col;
              ctx.font = '900 17px Inter, system-ui, sans-serif';
              ctx.fillText(pr.badge, px + pW / 2, secY + 34);
              ctx.fillStyle = '#ffffff';
              ctx.font = '700 21px Inter, system-ui, sans-serif';
              wrapCanvasLines(ctx, String(pr.text), pW - 24).slice(0, 2).forEach((pl, li) => {
                ctx.fillText(pl, px + pW / 2, secY + 72 + li * 28);
              });
            });

            // Fee includes pills or Format Summary in Story mode
            const extraY = secY + pH + 28;
            const includes: string[] = Array.isArray(tournament.feeIncludes) ? tournament.feeIncludes : [];
            if (aspect === 'STORY' && extraY + 110 < cursorY + availH) {
              ctx.fillStyle = 'rgba(255,255,255,0.04)';
              drawRoundedRect(ctx, 92, extraY, width - 184, Math.min(180, cursorY + availH - extraY - 24), 20);
              ctx.fill();
              ctx.fillStyle = '#94a3b8';
              ctx.font = '800 18px Inter, system-ui, sans-serif';
              ctx.fillText(
                includes.length ? "WHAT'S INCLUDED WITH ENTRY" : 'TOURNAMENT HIGHLIGHTS',
                width / 2,
                extraY + 38
              );
              const detailStr = includes.length
                ? includes.slice(0, 6).join('  ✓  ')
                : `${tournament.competitionFormat || 'OFFICIAL'} FORMAT  •  LIVE SCORECARD & STATS  •  INSTANT PUBLIC BRACKETS`;
              ctx.fillStyle = '#e2e8f0';
              ctx.font = '700 22px Inter, system-ui, sans-serif';
              wrapCanvasLines(ctx, detailStr, width - 240).slice(0, 2).forEach((dl, di) => {
                ctx.fillText(dl, width / 2, extraY + 84 + di * 32);
              });
            }
          }
        } else if (template === 'TODAYS_FIXTURES') {
          ctx.fillStyle = '#38bdf8';
          ctx.font = '900 28px Inter, system-ui, sans-serif';
          ctx.fillText("TODAY'S SCHEDULE & FIXTURES", width / 2, boxTop);
          if (upcomingFixtures.length === 0) {
            ctx.fillStyle = '#94a3b8';
            ctx.font = '600 28px Inter, system-ui, sans-serif';
            ctx.fillText('Match fixtures will update here once drawn.', width / 2, boxTop + 130);
          } else {
            upcomingFixtures.slice(0, aspect === 'STORY' ? 5 : 3).forEach((fx: any, idx: number) => {
              const y = boxTop + 74 + idx * 116;
              ctx.fillStyle = 'rgba(255,255,255,0.06)';
              drawRoundedRect(ctx, 100, y - 36, width - 200, 96, 20);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 28px Inter, system-ui, sans-serif';
              ctx.fillText(`M${fx.matchNumber}: ${fx.team1Name} vs ${fx.team2Name}`, width / 2, y + 6);
              ctx.fillStyle = '#94a3b8';
              ctx.font = '600 20px Inter, system-ui, sans-serif';
              ctx.fillText(
                `${fx.roundName || 'Match'} • ${fx.scheduledTime || 'TBD'}${fx.groundOrCourt ? ` • ${fx.groundOrCourt}` : ''}`,
                width / 2,
                y + 38
              );
            });
          }
        } else if (template === 'LIVE_MATCH' || template === 'MATCH_RESULT') {
          const targetFx = template === 'LIVE_MATCH' ? liveFixture : latestResult;
          const isLive = template === 'LIVE_MATCH';
          ctx.fillStyle = isLive ? '#f87171' : '#34d399';
          ctx.font = '900 30px Inter, system-ui, sans-serif';
          ctx.fillText(
            isLive ? '● LIVE MATCH UPDATE' : 'OFFICIAL MATCH RESULT',
            width / 2,
            boxTop
          );
          if (!targetFx) {
            ctx.fillStyle = '#94a3b8';
            ctx.font = '600 28px Inter, system-ui, sans-serif';
            ctx.fillText('No match recorded yet.', width / 2, boxTop + 130);
          } else {
            ctx.fillStyle = '#cbd5e1';
            ctx.font = '700 24px Inter, system-ui, sans-serif';
            ctx.fillText(`${targetFx.roundName} • Match #${targetFx.matchNumber}`, width / 2, boxTop + 56);
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 40px Inter, system-ui, sans-serif';
            ctx.fillText(targetFx.team1Name || 'Team A', width / 2, boxTop + 132);
            ctx.fillStyle = '#34d399';
            ctx.font = '900 42px Inter, system-ui, sans-serif';
            ctx.fillText(targetFx.team1Score || '—', width / 2, boxTop + 186);
            ctx.fillStyle = '#64748b';
            ctx.font = '800 24px Inter, system-ui, sans-serif';
            ctx.fillText('VS', width / 2, boxTop + 232);
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 40px Inter, system-ui, sans-serif';
            ctx.fillText(targetFx.team2Name || 'Team B', width / 2, boxTop + 284);
            ctx.fillStyle = '#34d399';
            ctx.font = '900 42px Inter, system-ui, sans-serif';
            ctx.fillText(targetFx.team2Score || '—', width / 2, boxTop + 338);

            if (targetFx.winnerName) {
              ctx.fillStyle = '#fbbf24';
              ctx.font = '900 32px Inter, system-ui, sans-serif';
              ctx.fillText(
                `🏆 Winner: ${targetFx.winnerName}${targetFx.resultSummary ? ` (${targetFx.resultSummary})` : ''}`,
                width / 2,
                boxTop + 408
              );
            }
          }
        } else if (template === 'CHAMPION') {
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 34px Inter, system-ui, sans-serif';
          ctx.fillText('🏆 TOURNAMENT CHAMPIONS 🏆', width / 2, boxTop + 8);
          const champName =
            celebration?.championTeamName || latestResult?.winnerName || 'Champion Team';
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 56px Inter, system-ui, sans-serif';
          const cLines = wrapCanvasLines(ctx, champName, width - 220).slice(0, 2);
          let cy = boxTop + 98;
          for (const cl of cLines) {
            ctx.fillText(cl, width / 2, cy);
            cy += 64;
          }
          if (celebration?.championTeamNameTa) {
            ctx.fillStyle = '#6ee7b7';
            ctx.font = 'bold 34px "Noto Sans Tamil", Inter, system-ui, sans-serif';
            ctx.fillText(celebration.championTeamNameTa, width / 2, cy + 14);
            cy += 58;
          }
          if (celebration?.runnerUpTeamName) {
            ctx.fillStyle = '#cbd5e1';
            ctx.font = 'bold 28px Inter, system-ui, sans-serif';
            ctx.fillText(`🥈 Runner-Up: ${celebration.runnerUpTeamName}`, width / 2, cy + 28);
            cy += 48;
          }
          if (celebration?.finalMvpName) {
            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 28px Inter, system-ui, sans-serif';
            ctx.fillText(`⭐ Final MVP: ${celebration.finalMvpName}`, width / 2, cy + 28);
            cy += 48;
          }
          if (celebration?.wishesEn) {
            ctx.fillStyle = '#94a3b8';
            ctx.font = '600 24px Inter, system-ui, sans-serif';
            const wishLines = wrapCanvasLines(ctx, celebration.wishesEn, width - 240).slice(0, 2);
            wishLines.forEach((wl, idx) => {
              ctx.fillText(wl, width / 2, cy + 44 + idx * 34);
            });
          }
        } else if (template === 'AWARDS') {
          ctx.fillStyle = '#c084fc';
          ctx.font = '900 32px Inter, system-ui, sans-serif';
          ctx.fillText('🎖️ TOURNAMENT AWARDS & LEADERS', width / 2, boxTop);
          const items: Array<{ label: string; winner: string }> = [];
          if (celebration?.playerOfTournament) {
            items.push({ label: 'Player of the Tournament', winner: celebration.playerOfTournament });
          }
          if (celebration?.finalMvpName) {
            items.push({ label: 'Final MVP', winner: celebration.finalMvpName });
          }
          if (Array.isArray(celebration?.awards)) {
            for (const a of celebration.awards) {
              items.push({ label: a.label, winner: `${a.winnerName}${a.prize ? ` • ${a.prize}` : ''}` });
            }
          }
          if (items.length === 0 && Array.isArray(leaderboardStats)) {
            leaderboardStats.slice(0, 4).forEach((s: any, i: number) => {
              items.push({
                label: `#${i + 1} Performer (${s.teamName})`,
                winner: `${s.playerName} • ${s.primaryMetricLabel || ''} ${s.primaryMetricValue ?? s.mvpPoints}`,
              });
            });
          }
          if (items.length === 0) {
            ctx.fillStyle = '#94a3b8';
            ctx.font = '600 28px Inter, system-ui, sans-serif';
            ctx.fillText('Tournament award recipients will appear here.', width / 2, boxTop + 130);
          } else {
            items.slice(0, aspect === 'STORY' ? 5 : 3).forEach((aw, idx) => {
              const y = boxTop + 78 + idx * 96;
              ctx.fillStyle = 'rgba(255,255,255,0.06)';
              drawRoundedRect(ctx, 110, y - 30, width - 220, 78, 18);
              ctx.fill();
              ctx.fillStyle = '#fbbf24';
              ctx.font = 'bold 20px Inter, system-ui, sans-serif';
              ctx.fillText(aw.label.toUpperCase(), width / 2, y + 4);
              ctx.fillStyle = '#ffffff';
              ctx.font = '800 28px Inter, system-ui, sans-serif';
              ctx.fillText(aw.winner, width / 2, y + 36);
            });
          }
        }

        // Clean Bottom Footer Strip with Scannable QR Box
        ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
        drawRoundedRect(ctx, 64, footerY, width - 128, footerH, 28);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 25px Inter, system-ui, sans-serif';
        ctx.fillText('Scan QR for Live Scores & Entry', 96, footerY + 56);
        ctx.fillStyle = '#34d399';
        ctx.font = '700 19px Inter, system-ui, sans-serif';
        const shortUrl = publicUrl.replace(/^https?:\/\//, '');
        wrapCanvasLines(ctx, shortUrl, width - 360).slice(0, 2).forEach((uLine, uIdx) => {
          ctx.fillText(uLine, 96, footerY + 94 + uIdx * 26);
        });
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 17px Inter, system-ui, sans-serif';
        ctx.fillText('Sports Ghuru · Official Multi-Sport Tournament Hub', 96, footerY + 158);

        if (qrUrl) {
          const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
            const im = new Image();
            im.onload = () => resolve(im);
            im.onerror = reject;
            im.src = qrUrl;
          });
          if (!cancelled) {
            ctx.fillStyle = '#ffffff';
            drawRoundedRect(ctx, width - 242, footerY + 21, 148, 148, 18);
            ctx.fill();
            ctx.drawImage(qrImg, width - 234, footerY + 29, 132, 132);
          }
        }
      } catch (err: any) {
        if (!cancelled) setRenderError(err?.message || 'Poster preview failed to render.');
      }
    };

    renderPoster();
    return () => {
      cancelled = true;
    };
  }, [isOpen, template, aspect, tournament, qrUrl, celebration, upcomingFixtures, liveFixture, latestResult, leaderboardStats, publicUrl]);

  if (!isOpen || !tournament) return null;

  const whatsappTextEn =
    template === 'CHAMPION' && celebration?.thankYouWhatsappEn
      ? `${celebration.thankYouWhatsappEn}\n\n🔗 Archive & Full Scorecards: ${publicUrl}`
      : `🏆 *${tournament.title}* (${tournament.sport})\n📍 ${tournament.venue}, ${tournament.city}\n📅 ${tournament.startDate} → ${tournament.endDate}\n\nFollow Live Scores, Brackets, Stats & Scorecard:\n${publicUrl}`;

  const whatsappTextTa =
    template === 'CHAMPION' && celebration?.thankYouWhatsappTa
      ? `${celebration.thankYouWhatsappTa}\n\n🔗 முழு விவரம் & ஸ்கோர்கார்டு: ${publicUrl}`
      : `🏆 *${tournament.nameTa || tournament.title}* (${tournament.sport})\n📍 ${tournament.venue}, ${tournament.city}\n\nநேரலை ஸ்கோர், அட்டவணை & புள்ளி விவரங்களை பார்க்க:\n${publicUrl}`;

  const activeShareMessage = shareLang === 'ta' ? whatsappTextTa : whatsappTextEn;

  const handleDownloadPoster = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `${tournament.slug || 'tournament'}-${template.toLowerCase()}-${aspect.toLowerCase()}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const handleDownloadQr = () => {
    if (!qrUrl) return;
    const link = document.createElement('a');
    link.download = `${tournament.slug || 'tournament'}-qr.png`;
    link.href = qrUrl;
    link.click();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white">
                Poster Studio, QR &amp; Bilingual WhatsApp Share
              </h3>
              <p className="text-xs text-slate-400">
                Download high-res WhatsApp Status (1080×1920) &amp; Instagram (1080×1080) posters
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Poster Studio"
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Controls & Bilingual Share Copy */}
          <div className="lg:col-span-6 space-y-5">
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">
                1. Choose Poster Template
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {TEMPLATE_OPTIONS.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplate(tpl.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      template === tpl.id
                        ? 'bg-emerald-500/15 border-emerald-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-black">{tpl.label}</div>
                    <div className="text-[10px] text-emerald-400 font-semibold">{tpl.badge}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">
                2. Poster Canvas Size
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAspect('STORY')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-black ${
                    aspect === 'STORY'
                      ? 'bg-[#047857] text-white border-[#047857]'
                      : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  WhatsApp Status (1080×1920)
                </button>
                <button
                  type="button"
                  onClick={() => setAspect('SQUARE')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-black ${
                    aspect === 'SQUARE'
                      ? 'bg-[#047857] text-white border-[#047857]'
                      : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  Square Post (1080×1080)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadPoster}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs inline-flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" /> Download Poster PNG
              </button>
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={!qrUrl}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 hover:border-emerald-500/50 text-white font-bold text-xs inline-flex items-center gap-2 disabled:opacity-50"
              >
                <QrCode className="w-4 h-4 text-emerald-400" /> QR PNG
              </button>
            </div>

            {/* Bilingual WhatsApp / Copy Link Box */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-emerald-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Pre-Written Share Message
                </span>
                <div className="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setShareLang('en')}
                    className={`px-2.5 py-1 rounded-md ${
                      shareLang === 'en' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareLang('ta')}
                    className={`px-2.5 py-1 rounded-md ${
                      shareLang === 'ta' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    தமிழ்
                  </button>
                </div>
              </div>

              <textarea
                readOnly
                rows={5}
                value={activeShareMessage}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 leading-relaxed resize-none"
              />

              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(activeShareMessage)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black inline-flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" /> Share on WhatsApp ({shareLang === 'ta' ? 'தமிழ்' : 'EN'})
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(activeShareMessage).catch(() => {});
                    setCopiedMsg(true);
                    setTimeout(() => setCopiedMsg(false), 2000);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {copiedMsg ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedMsg ? 'Copied' : 'Copy Text'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(publicUrl).catch(() => {});
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  {copiedLink ? 'URL Copied ✓' : 'Copy URL'}
                </button>
              </div>
            </div>

            {qrUrl && (
              <div className="flex items-center gap-3 bg-slate-950 border border-slate-800 rounded-2xl p-3">
                <img src={qrUrl} alt="Tournament Public QR" className="w-16 h-16 rounded-lg bg-white p-1" />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="font-bold text-white flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-amber-400" /> Public Tournament QR Code
                  </div>
                  <div className="text-slate-400 truncate mt-0.5">{publicUrl}</div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Live High-Res Canvas Preview */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center bg-slate-950 border border-slate-800 rounded-2xl p-4">
            {renderError && (
              <div className="text-xs text-rose-400 font-bold mb-2">{renderError}</div>
            )}
            <canvas
              ref={canvasRef}
              className={`rounded-2xl border border-slate-700 shadow-2xl bg-slate-950 ${
                aspect === 'STORY' ? 'max-h-[540px] w-auto' : 'max-h-[460px] w-auto'
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
