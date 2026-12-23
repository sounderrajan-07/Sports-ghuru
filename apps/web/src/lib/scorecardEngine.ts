import QRCode from 'qrcode';
import { resolveTeamLogo } from '../components/ui/TeamBadge.js';

export type PosterFormatSize = '1080x1350' | '1080x1920' | '1080x1080' | '1200x630';
export type PosterTemplateType =
  | 'LIVE'
  | 'RESULT'
  | 'MVP'
  | 'TOP_PERFORMERS'
  | 'CHAMPION'
  | 'FIXTURE'
  | 'POINTS_TABLE'
  | 'CAP_LEADERS';

export interface ScorecardRenderOptions {
  size?: PosterFormatSize;
  template?: PosterTemplateType;
  language?: 'en' | 'ta';
  matchUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  sponsorName?: string;
  standings?: any[];
}

const SIZE_DIMENSIONS: Record<PosterFormatSize, { width: number; height: number }> = {
  '1080x1350': { width: 1080, height: 1350 },
  '1080x1920': { width: 1080, height: 1920 },
  '1080x1080': { width: 1080, height: 1080 },
  '1200x630': { width: 1200, height: 630 },
};

const LABELS = {
  en: {
    LIVE: 'LIVE',
    PAUSED: 'PAUSED',
    RESULT: 'RESULT',
    FIXTURE: 'FIXTURE',
    MVP: 'PLAYER OF THE MATCH',
    TOP_PERFORMERS: 'TOP PERFORMERS',
    CHAMPION: 'CHAMPIONS',
    POINTS_TABLE: 'POINTS TABLE',
    CAP_LEADERS: 'TOURNAMENT LEADERS',
    MATCH_STORY: 'MATCH STORY',
    VERIFIED: '✓ VERIFIED OFFICIAL SCORECARD',
    OFFICIAL: 'OFFICIAL MATCH CENTER • SPORTS GHURU',
  },
  ta: {
    LIVE: 'நேரலை',
    PAUSED: 'இடைவேளை',
    RESULT: 'முடிவு',
    FIXTURE: 'அட்டவணை',
    MVP: 'ஆட்டநாயகன் (MVP)',
    TOP_PERFORMERS: 'சிறந்த வீரர்கள்',
    CHAMPION: 'சாம்பியன்',
    POINTS_TABLE: 'புள்ளிப் பட்டியல்',
    CAP_LEADERS: 'முன்னணி வீரர்கள்',
    MATCH_STORY: 'போட்டி சுருக்கம்',
    VERIFIED: '✓ சரிபார்க்கப்பட்ட ஸ்கோர்கார்டு',
    OFFICIAL: 'அதிகாரப்பூர்வ போட்டி மையம் • SPORTS GHURU',
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawConceptCSpeedBall(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 40;
  ctx.scale(s, s);

  drawRoundedRect(ctx, 2, 2, 36, 36, 10);
  ctx.fillStyle = '#064E3B';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
  ctx.stroke();

  ctx.strokeStyle = '#A3E635';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(7, 13); ctx.lineTo(15, 13); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5.5, 20); ctx.lineTo(13, 20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, 27); ctx.lineTo(15, 27); ctx.stroke();

  ctx.beginPath();
  ctx.arc(24, 20, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = '#10B981';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#A3E635';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(24, 20, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#060B19';
  ctx.fill();
  ctx.restore();
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 2500);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.src = url;
  });
}

function drawAutoFitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  initialFontSize: number,
  minFontSize: number,
  lineHeightMultiplier = 1.2,
  maxLines = 2,
  weight = '800'
): number {
  let fontSize = initialFontSize;
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return startY;

  let lines: string[] = [];
  while (fontSize >= minFontSize) {
    ctx.font = `${weight} ${fontSize}px Inter, system-ui, -apple-system, sans-serif`;
    lines = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (lines.length <= maxLines && widest <= maxWidth) break;
    fontSize -= 2;
  }

  const lineH = fontSize * lineHeightMultiplier;
  lines.slice(0, maxLines).forEach((line, idx) => {
    ctx.fillText(line, centerX, startY + idx * lineH);
  });
  return startY + Math.min(lines.length, maxLines) * lineH;
}

function parseNumericScore(display?: string | null): number {
  const m = String(display || '').match(/\d+/);
  return m ? Number(m[0]) : 0;
}

export function extractSportStats(match: any): Array<{ label: string; value: string }> {
  const sport = String(match.sport || 'Cricket').toLowerCase();
  const state = match.state || {};
  const events: any[] = Array.isArray(match.events) ? match.events.filter((e: any) => !e.isReverted) : [];
  const stats: Array<{ label: string; value: string }> = [];

  if (sport === 'cricket') {
    const inn = state.innings?.[state.currentInningsIndex || 0] || state.innings?.[0];
    if (inn?.oversDisplay) stats.push({ label: 'OVERS', value: String(inn.oversDisplay) });
    if (inn?.runRate) stats.push({ label: 'CRR', value: String(inn.runRate) });
    if (inn?.target) stats.push({ label: 'TARGET', value: String(inn.target) });
    if (inn?.requiredRunRate) stats.push({ label: 'RRR', value: String(inn.requiredRunRate) });
    if (inn?.last10Balls && Array.isArray(inn.last10Balls) && inn.last10Balls.length > 0) {
      stats.push({ label: 'LAST BALLS', value: inn.last10Balls.slice(-6).join(' ') });
    }
  } else if (sport === 'kabaddi') {
    const t1 = state.team1 || {};
    const t2 = state.team2 || {};
    if (t1.onMat !== undefined || t2.onMat !== undefined) {
      stats.push({ label: 'ON MAT', value: `${t1.onMat ?? 7} vs ${t2.onMat ?? 7}` });
    }
    if (t1.raidPoints !== undefined || t2.raidPoints !== undefined) {
      stats.push({ label: 'RAID PTS', value: `${t1.raidPoints ?? 0} - ${t2.raidPoints ?? 0}` });
    }
    if (t1.tacklePoints !== undefined || t2.tacklePoints !== undefined) {
      stats.push({ label: 'TACKLE PTS', value: `${t1.tacklePoints ?? 0} - ${t2.tacklePoints ?? 0}` });
    }
    if (t1.allOuts !== undefined || t2.allOuts !== undefined) {
      stats.push({ label: 'ALL-OUTS', value: `${t1.allOuts ?? 0} - ${t2.allOuts ?? 0}` });
    }
    if (state.doOrDieRaid) stats.push({ label: 'STATUS', value: 'DO-OR-DIE' });
  } else if (sport === 'football') {
    if (state.period) stats.push({ label: 'PERIOD', value: String(state.period) });
    if (state.minute !== undefined) stats.push({ label: 'MINUTE', value: `${state.minute}'` });
    const goals = events.filter((e) => e.eventType === 'GOAL' || e.eventType === 'PENALTY_GOAL');
    if (goals.length > 0) stats.push({ label: 'GOALS', value: String(goals.length) });
    const cards = events.filter((e) => e.eventType === 'YELLOW_CARD' || e.eventType === 'RED_CARD');
    if (cards.length > 0) stats.push({ label: 'CARDS', value: String(cards.length) });
    const t1 = state.team1Stats || {};
    const t2 = state.team2Stats || {};
    if (t1.shots !== undefined || t2.shots !== undefined) {
      stats.push({ label: 'SHOTS', value: `${t1.shots ?? 0} - ${t2.shots ?? 0}` });
    }
  } else if (sport === 'badminton') {
    if (state.currentGame) stats.push({ label: 'GAME', value: `G${state.currentGame}` });
    if (Array.isArray(state.games) && state.games.length > 0) {
      stats.push({ label: 'GAME SCORES', value: state.games.map((g: any) => `${g.team1}-${g.team2}`).join(' · ') });
    }
    const smashes = events.filter((e) => e.eventType === 'SMASH_WINNER' || e.payload?.shotType === 'SMASH');
    if (smashes.length > 0) stats.push({ label: 'SMASHES', value: String(smashes.length) });
    if (state.longestRally) stats.push({ label: 'LONGEST RALLY', value: `${state.longestRally} shots` });
  } else if (sport === 'volleyball') {
    if (state.currentSet) stats.push({ label: 'SET', value: `S${state.currentSet}` });
    if (Array.isArray(state.sets) && state.sets.length > 0) {
      stats.push({ label: 'SET SCORES', value: state.sets.map((s: any) => `${s.team1}-${s.team2}`).join(' · ') });
    }
    const aces = events.filter((e) => e.eventType === 'ACE' || e.eventType === 'SERVICE_ACE');
    if (aces.length > 0) stats.push({ label: 'ACES', value: String(aces.length) });
    const blocks = events.filter((e) => e.eventType === 'BLOCK');
    if (blocks.length > 0) stats.push({ label: 'BLOCKS', value: String(blocks.length) });
  } else if (sport === 'basketball') {
    if (state.quarter) stats.push({ label: 'QUARTER', value: `Q${state.quarter}` });
    if (Array.isArray(state.quarterScores) && state.quarterScores.length > 0) {
      stats.push({ label: 'QUARTERS', value: state.quarterScores.map((q: any) => `${q.team1}-${q.team2}`).join(' · ') });
    }
    const threes = events.filter((e) => Number(e.value) === 3 || e.eventType === 'THREE_POINTER');
    if (threes.length > 0) stats.push({ label: '3-POINTERS', value: String(threes.length) });
    const reb = events.filter((e) => e.eventType === 'REBOUND');
    if (reb.length > 0) stats.push({ label: 'REBOUNDS', value: String(reb.length) });
  }

  return stats.slice(0, 4);
}

export function extractTopPerformers(match: any): Array<{ name: string; role: string; stat: string; team?: string }> {
  const events: any[] = Array.isArray(match.events) ? match.events.filter((e: any) => !e.isReverted) : [];
  const tally = new Map<string, { name: string; pts: number; team?: string; role: string; detail: string }>();

  for (const ev of events) {
    const actor = String(ev.actorName || '').trim();
    if (!actor || actor.toLowerCase() === 'system') continue;
    const prev = tally.get(actor) || { name: actor, pts: 0, team: ev.teamName, role: ev.eventType || 'PERFORMER', detail: '' };
    const val = Number(ev.value || 1);
    prev.pts += Number.isFinite(val) ? Math.max(1, val) : 1;
    tally.set(actor, prev);
  }

  const sport = String(match.sport || 'Cricket').toLowerCase();
  const unit =
    sport === 'cricket'
      ? 'runs'
      : sport === 'kabaddi'
        ? 'pts'
        : sport === 'football'
          ? 'involvements'
          : 'pts';

  return Array.from(tally.values())
    .sort((a, b) => b.pts - a.pts)
    .slice(0, 3)
    .map((p, idx) => ({
      name: p.name,
      team: p.team,
      role: idx === 0 ? 'MVP / TOP PERFORMER' : `#${idx + 1} PERFORMER`,
      stat: `${p.pts} ${unit}`,
    }));
}

function buildLeadLine(match: any, language: 'en' | 'ta'): string {
  if (match.resultSummary) return String(match.resultSummary);
  if (match.winnerName) {
    return language === 'ta' ? `${match.winnerName} வெற்றி பெற்றது` : `${match.winnerName} won`;
  }
  const s1 = parseNumericScore(match.team1ScoreDisplay);
  const s2 = parseNumericScore(match.team2ScoreDisplay);
  if (s1 === s2) return language === 'ta' ? 'சமநிலை' : 'Scores level';
  const leader = s1 > s2 ? match.team1Name : match.team2Name;
  const diff = Math.abs(s1 - s2);
  return language === 'ta' ? `${leader} ${diff} புள்ளிகள் முன்னிலை` : `${leader} lead by ${diff}`;
}

export function buildMatchStory(match: any): string {
  if (match.resultSummary) return String(match.resultSummary);
  const latest = Array.isArray(match.events) ? match.events.find((e: any) => e.commentary && !e.isReverted) : null;
  if (latest?.commentary) return String(latest.commentary);
  return `${match.sport} • ${match.format || 'Official'} match at ${match.venue || match.city || 'Chennai'}`;
}

async function drawTeamBadgeOnCanvas(
  ctx: CanvasRenderingContext2D,
  name: string,
  shortCode: string | null | undefined,
  logoUrl: string | null | undefined,
  themeColor: string | null | undefined,
  cx: number,
  cy: number,
  radius: number
) {
  const resolved = resolveTeamLogo({ name, shortCode, logoUrl, themeColor });
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = resolved.bgColor;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.stroke();

  let drewImg = false;
  if (resolved.mode === 'image' && resolved.imageUrl) {
    const img = await loadCorsImage(resolved.imageUrl);
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, cx - radius + 4, cy - radius + 4, (radius - 4) * 2, (radius - 4) * 2);
      ctx.restore();
      drewImg = true;
    }
  }

  if (!drewImg) {
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(radius * 0.72)}px Inter, system-ui, sans-serif`;
    ctx.fillText(resolved.initials, cx, cy + 2);
  }
  ctx.restore();
}

export async function renderScorecardCanvas(
  match: any,
  options: ScorecardRenderOptions = {}
): Promise<HTMLCanvasElement> {
  const size = options.size || '1080x1350';
  const template = options.template || (String(match.status).toUpperCase() === 'LIVE' ? 'LIVE' : 'RESULT');
  const lang = options.language || 'en';
  const t = LABELS[lang];
  const { width, height } = SIZE_DIMENSIONS[size];
  const isCompact = size === '1200x630';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const primary = options.primaryColor || '#10B981';
  const secondary = options.secondaryColor || '#A3E635';

  // Background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#060B19');
  bg.addColorStop(0.45, '#081C24');
  bg.addColorStop(1, '#060B19');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width / 2, height * 0.36, 30, width / 2, height * 0.36, width * 0.58);
  glow.addColorStop(0, 'rgba(16, 185, 129, 0.16)');
  glow.addColorStop(1, 'rgba(6, 11, 25, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const pad = isCompact ? 48 : 64;

  // Header
  drawConceptCSpeedBall(ctx, pad, isCompact ? 28 : 48, isCompact ? 44 : 56);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 ${isCompact ? 24 : 28}px Inter, system-ui, sans-serif`;
  ctx.fillText('SPORTS GHURU', pad + (isCompact ? 56 : 70), isCompact ? 46 : 70);
  ctx.fillStyle = '#94A3B8';
  ctx.font = `700 ${isCompact ? 13 : 15}px Inter, system-ui, sans-serif`;
  ctx.fillText(
    `${String(match.sport || 'SPORT').toUpperCase()} • ${String(match.format || 'OFFICIAL').toUpperCase()}`,
    pad + (isCompact ? 56 : 70),
    isCompact ? 68 : 96
  );

  // Status / Template Pill
  const st = String(match.status || 'LIVE').toUpperCase();
  const statusColor =
    template === 'MVP' || template === 'CHAMPION'
      ? '#F59E0B'
      : st === 'LIVE'
        ? '#EF4444'
        : st === 'PAUSED'
          ? '#F59E0B'
          : primary;
  const statusText =
    template === 'MVP'
      ? t.MVP
      : template === 'CHAMPION'
        ? t.CHAMPION
        : template === 'TOP_PERFORMERS'
          ? t.TOP_PERFORMERS
          : template === 'POINTS_TABLE'
            ? t.POINTS_TABLE
            : template === 'CAP_LEADERS'
              ? t.CAP_LEADERS
              : template === 'FIXTURE'
                ? t.FIXTURE
                : st === 'LIVE'
                  ? `● ${t.LIVE}`
                  : st === 'PAUSED'
                    ? t.PAUSED
                    : t.RESULT;

  const pillW = Math.min(280, Math.max(150, statusText.length * 14 + 44));
  const pillH = 42;
  const pillX = width - pad - pillW;
  const pillY = isCompact ? 30 : 54;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 21);
  ctx.fillStyle = statusColor;
  ctx.fill();
  ctx.fillStyle = st === 'PAUSED' || template === 'MVP' || template === 'CHAMPION' ? '#060B19' : '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '900 15px Inter, system-ui, sans-serif';
  ctx.fillText(statusText, pillX + pillW / 2, pillY + pillH / 2 + 1);

  // Tournament & Venue
  let curY = isCompact ? 112 : 154;
  ctx.textAlign = 'center';
  if (match.tournament?.title || match.tournamentName) {
    ctx.fillStyle = secondary;
    ctx.font = '800 20px Inter, system-ui, sans-serif';
    ctx.fillText(String(match.tournament?.title || match.tournamentName).toUpperCase(), width / 2, curY);
    curY += 32;
  }
  const dateStr = match.scheduledAt
    ? new Date(match.scheduledAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 18px Inter, system-ui, sans-serif';
  ctx.fillText([match.venue, match.city, dateStr].filter(Boolean).join(' • '), width / 2, curY);

  // Main Score Card
  const cardY = curY + (isCompact ? 24 : 38);
  const cardH = isCompact ? 270 : size === '1080x1920' ? 490 : 410;
  drawRoundedRect(ctx, pad, cardY, width - pad * 2, cardH, 32);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
  ctx.stroke();

  const leftX = pad + (width - pad * 2) * 0.22;
  const rightX = pad + (width - pad * 2) * 0.78;
  const badgeY = cardY + (isCompact ? 76 : 108);
  const badgeR = isCompact ? 42 : 56;

  await Promise.all([
    drawTeamBadgeOnCanvas(
      ctx,
      match.team1Name,
      match.team1Short || match.team1Meta?.shortCode,
      match.team1Logo || match.team1Meta?.logoUrl,
      match.team1Color || match.team1Meta?.themeColor,
      leftX,
      badgeY,
      badgeR
    ),
    drawTeamBadgeOnCanvas(
      ctx,
      match.team2Name,
      match.team2Short || match.team2Meta?.shortCode,
      match.team2Logo || match.team2Meta?.logoUrl,
      match.team2Color || match.team2Meta?.themeColor,
      rightX,
      badgeY,
      badgeR
    ),
  ]);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  const nameStartY = badgeY + badgeR + (isCompact ? 26 : 34);
  const colMaxW = (width - pad * 2) * 0.34;
  drawAutoFitText(ctx, match.team1Name || 'Team 1', leftX, nameStartY, colMaxW, isCompact ? 22 : 27, 16, 1.2, 2, '800');
  drawAutoFitText(ctx, match.team2Name || 'Team 2', rightX, nameStartY, colMaxW, isCompact ? 22 : 27, 16, 1.2, 2, '800');

  // Centre Score
  const scoreY = cardY + (isCompact ? 95 : 148);
  const s1 = template === 'FIXTURE' ? 'VS' : String(match.team1ScoreDisplay || '0');
  const s2 = template === 'FIXTURE' ? '' : String(match.team2ScoreDisplay || '0');
  const scoreLabel = template === 'FIXTURE' ? 'VS' : `${s1}  –  ${s2}`;
  const scoreFont = scoreLabel.length > 14 ? (isCompact ? 42 : 54) : (isCompact ? 60 : 80);
  ctx.fillStyle = secondary;
  ctx.font = `900 ${scoreFont}px Inter, system-ui, sans-serif`;
  ctx.fillText(scoreLabel, width / 2, scoreY);

  // Lead Line
  const leadY = cardY + cardH - (isCompact ? 76 : 114);
  ctx.fillStyle = '#38BDF8';
  drawAutoFitText(ctx, buildLeadLine(match, lang), width / 2, leadY, width - pad * 2 - 80, isCompact ? 20 : 24, 16, 1.2, 2, '800');

  // Momentum Bar (hidden on FIXTURE)
  if (template !== 'FIXTURE') {
    const n1 = parseNumericScore(s1);
    const n2 = parseNumericScore(s2);
    const tot = n1 + n2;
    const ratio1 = tot > 0 ? Math.max(0.12, Math.min(0.88, n1 / tot)) : 0.5;
    const barW = width - pad * 2 - 120;
    const barX = pad + 60;
    const barY = cardY + cardH - (isCompact ? 34 : 50);
    drawRoundedRect(ctx, barX, barY, barW, 14, 7);
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
    drawRoundedRect(ctx, barX, barY, barW * ratio1, 14, 7);
    ctx.fillStyle = primary;
    ctx.fill();
  }

  let nextY = cardY + cardH + (isCompact ? 18 : 28);

  // Template-specific section: Top Performers / MVP / Points Table / Stat Strip
  const performers = extractTopPerformers(match);
  const stats = extractSportStats(match);

  if (!isCompact && (template === 'MVP' || template === 'TOP_PERFORMERS' || template === 'CAP_LEADERS') && performers.length > 0) {
    const showList = template === 'MVP' ? performers.slice(0, 1) : performers;
    const gap = 16;
    const boxW = (width - pad * 2 - gap * (showList.length - 1)) / showList.length;
    showList.forEach((p, idx) => {
      const bx = pad + idx * (boxW + gap);
      drawRoundedRect(ctx, bx, nextY, boxW, 108, 18);
      ctx.fillStyle = idx === 0 ? 'rgba(245, 158, 11, 0.14)' : 'rgba(15, 23, 42, 0.9)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = idx === 0 ? 'rgba(245, 158, 11, 0.5)' : 'rgba(148, 163, 184, 0.25)';
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FBBF24';
      ctx.font = '800 13px Inter, system-ui, sans-serif';
      ctx.fillText(p.role, bx + boxW / 2, nextY + 26);
      ctx.fillStyle = '#FFFFFF';
      drawAutoFitText(ctx, p.name, bx + boxW / 2, nextY + 54, boxW - 24, 22, 15, 1.15, 1, '900');
      ctx.fillStyle = secondary;
      ctx.font = '800 18px Inter, system-ui, sans-serif';
      ctx.fillText(p.stat, bx + boxW / 2, nextY + 86);
    });
    nextY += 126;
  } else if (!isCompact && template === 'POINTS_TABLE' && Array.isArray(options.standings) && options.standings.length > 0) {
    const rows = options.standings.slice(0, 4);
    drawRoundedRect(ctx, pad, nextY, width - pad * 2, rows.length * 42 + 44, 18);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = secondary;
    ctx.font = '800 14px Inter, system-ui, sans-serif';
    ctx.fillText(t.POINTS_TABLE, pad + 24, nextY + 26);
    rows.forEach((r: any, i: number) => {
      const ry = nextY + 56 + i * 40;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 17px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}. ${r.teamName}`, pad + 24, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#38BDF8';
      ctx.fillText(`${r.won}W · ${r.points} pts`, width - pad - 24, ry);
    });
    nextY += rows.length * 42 + 60;
  } else if (!isCompact && stats.length > 0) {
    const gap = 16;
    const boxW = (width - pad * 2 - gap * (stats.length - 1)) / stats.length;
    stats.forEach((stItem, i) => {
      const bx = pad + i * (boxW + gap);
      drawRoundedRect(ctx, bx, nextY, boxW, 96, 18);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#94A3B8';
      ctx.font = '800 13px Inter, system-ui, sans-serif';
      ctx.fillText(stItem.label, bx + boxW / 2, nextY + 30);
      ctx.fillStyle = '#FFFFFF';
      drawAutoFitText(ctx, stItem.value, bx + boxW / 2, nextY + 66, boxW - 18, 24, 15, 1.15, 1, '900');
    });
    nextY += 116;
  }

  // Match Story Box
  if (!isCompact) {
    const storyH = size === '1080x1920' ? 160 : 114;
    drawRoundedRect(ctx, pad, nextY, width - pad * 2, storyH, 20);
    ctx.fillStyle = 'rgba(6, 78, 59, 0.28)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = secondary;
    ctx.font = '800 14px Inter, system-ui, sans-serif';
    ctx.fillText(t.MATCH_STORY, width / 2, nextY + 28);
    ctx.fillStyle = '#E2E8F0';
    drawAutoFitText(ctx, buildMatchStory(match), width / 2, nextY + 60, width - pad * 2 - 64, 20, 15, 1.3, 2, '600');
  }

  // Sponsor strip (optional)
  if (!isCompact && options.sponsorName) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 14px Inter, system-ui, sans-serif';
    ctx.fillText(`PRESENTED BY ${options.sponsorName.toUpperCase()}`, width / 2, height - 188);
  }

  // Verified Footer + QR Code
  const footerH = isCompact ? 94 : 132;
  const footerY = height - footerH - (isCompact ? 18 : 36);
  drawRoundedRect(ctx, pad, footerY, width - pad * 2, footerH, 22);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = match.isVerified ? primary : '#38BDF8';
  ctx.font = '900 17px Inter, system-ui, sans-serif';
  ctx.fillText(match.isVerified ? t.VERIFIED : t.OFFICIAL, pad + 28, footerY + footerH * 0.36);

  const shareUrl =
    options.matchUrl ||
    (typeof window !== 'undefined' ? window.location.href : `https://sports-ghuru.vercel.app/matches/${match.id}`);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 15px Inter, system-ui, sans-serif';
  ctx.fillText(shareUrl.replace(/^https?:\/\//, '').slice(0, 56), pad + 28, footerY + footerH * 0.68);

  try {
    const qrSize = footerH - 24;
    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, shareUrl, {
      width: qrSize,
      margin: 1,
      color: { dark: '#060B19', light: '#FFFFFF' },
    });
    const qx = width - pad - qrSize - 14;
    const qy = footerY + 12;
    drawRoundedRect(ctx, qx - 4, qy - 4, qrSize + 8, qrSize + 8, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.drawImage(qrCanvas, qx, qy, qrSize, qrSize);
  } catch {
    // non-fatal QR fallback
  }

  return canvas;
}

export async function renderMilestonePosterCanvas(milestone: {
  title: string;
  metricLabel: string;
  metricValue: string;
  sport: string;
  matchTitle: string;
  venue?: string;
  athleteName: string;
  athleteCode?: string | null;
  isVerified?: boolean;
}): Promise<HTMLCanvasElement> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#060B19');
  bg.addColorStop(0.5, '#064E3B');
  bg.addColorStop(1, '#060B19');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  drawConceptCSpeedBall(ctx, 64, 52, 56);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 28px Inter, system-ui, sans-serif';
  ctx.fillText('SPORTS GHURU', 134, 72);
  ctx.fillStyle = '#A3E635';
  ctx.font = '800 15px Inter, system-ui, sans-serif';
  ctx.fillText(`${String(milestone.sport || 'SPORT').toUpperCase()} MILESTONE POSTER`, 134, 98);

  drawRoundedRect(ctx, 64, 180, width - 128, 860, 36);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(163, 230, 53, 0.5)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FBBF24';
  ctx.font = '900 28px Inter, system-ui, sans-serif';
  ctx.fillText(milestone.title.toUpperCase(), width / 2, 270);

  ctx.fillStyle = '#FFFFFF';
  drawAutoFitText(ctx, milestone.athleteName, width / 2, 360, width - 200, 52, 30, 1.2, 2, '900');

  ctx.fillStyle = '#A3E635';
  ctx.font = '900 156px Inter, system-ui, sans-serif';
  ctx.fillText(milestone.metricValue, width / 2, 620);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '800 22px Inter, system-ui, sans-serif';
  ctx.fillText(milestone.metricLabel, width / 2, 710);

  ctx.fillStyle = '#38BDF8';
  drawAutoFitText(ctx, milestone.matchTitle, width / 2, 820, width - 220, 28, 18, 1.25, 2, '700');
  if (milestone.venue) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 20px Inter, system-ui, sans-serif';
    ctx.fillText(milestone.venue, width / 2, 920);
  }

  // Verified Passport Footer + QR
  const footerY = 1130;
  drawRoundedRect(ctx, 64, footerY, width - 128, 140, 24);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = milestone.isVerified ? '#10B981' : '#38BDF8';
  ctx.font = '900 20px Inter, system-ui, sans-serif';
  ctx.fillText(milestone.isVerified ? '✓ VERIFIED ATHLETE PASSPORT' : 'SPORTS GHURU ATHLETE PASSPORT', 96, footerY + 52);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 18px monospace';
  ctx.fillText(milestone.athleteCode || 'SG-ATH', 96, footerY + 94);

  try {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : 'https://sports-ghuru.vercel.app/athletes';
    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, shareUrl, { width: 110, margin: 1, color: { dark: '#060B19', light: '#FFFFFF' } });
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(width - 64 - 126, footerY + 15, 110, 110);
    ctx.drawImage(qrCanvas, width - 64 - 126, footerY + 15, 110, 110);
  } catch {}

  return canvas;
}
