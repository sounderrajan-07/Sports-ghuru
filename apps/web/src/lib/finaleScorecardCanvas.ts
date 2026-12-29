import { finaleTotal, type FinaleData } from './finaleData.js';

export type PosterFormat = 'portrait' | 'square' | 'story';

export const POSTER_DIMENSIONS: Record<PosterFormat, { width: number; height: number }> = {
  portrait: { width: 1080, height: 1350 },
  square: { width: 1080, height: 1080 },
  story: { width: 1080, height: 1920 },
};

/** Strips accidental phone numbers / email addresses from any poster copy. */
export function scrubPosterText(input: string): string {
  return String(input || '')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted]')
    .replace(/\b(?:\+?\d{1,3}[\s-]?)?[6-9]\d{9}\b/g, '[redacted]');
}

function loadImageSafe(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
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

/**
 * Draws a social-ready PNG Match Scorecard Poster (1080×1350 primary, 1080×1080 square, 1080×1920 story).
 * Renders the player's real 3D icon/avatar image when available, with a visibly marked FALLBACK chip if missing.
 */
export function drawScorecardPoster(d: FinaleData, avatarImg: HTMLImageElement | null = null): HTMLCanvasElement {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, W * 0.3, H);
  bg.addColorStop(0, '#0c2150');
  bg.addColorStop(0.52, '#07122b');
  bg.addColorStop(1, '#040c20');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W / 2, 250, 40, W / 2, 250, 560);
  glow.addColorStop(0, `${d.accent}55`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 760);

  ctx.save();
  ctx.strokeStyle = 'rgba(140,190,255,.09)';
  ctx.lineWidth = 3;
  for (let x = -H; x < W + H; x += 92) {
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + H * 0.62, 0);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,214,10,.65)';
  ctx.lineWidth = 4;
  rr(ctx, 26, 26, W - 52, H - 52, 44);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffc21c';
  ctx.font = '800 34px Manrope, sans-serif';
  ctx.fillText('S P O R T S   G H U R U', W / 2, 104);
  ctx.fillStyle = '#a9bce0';
  ctx.font = '700 27px Manrope, sans-serif';
  ctx.fillText(`${d.kicker.toUpperCase()}  •  MATCH SCORECARD`, W / 2, 148);

  let winnerSize = 118;
  ctx.font = `700 ${winnerSize}px Oswald, sans-serif`;
  while (ctx.measureText(d.winner).width > W - 170 && winnerSize > 56) {
    winnerSize -= 6;
    ctx.font = `700 ${winnerSize}px Oswald, sans-serif`;
  }
  ctx.fillStyle = d.accent;
  ctx.shadowColor = d.accent;
  ctx.shadowBlur = 42;
  ctx.fillText(d.winner, W / 2, 272);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#ffffff';
  ctx.font = "700 44px 'Noto Sans Tamil', Manrope, sans-serif";
  ctx.fillText(d.tamil, W / 2, 332);

  ctx.font = '800 38px Manrope, sans-serif';
  const resultLines = wrapLines(ctx, d.result, W - 190);
  let y = 392;
  for (const line of resultLines) {
    ctx.fillText(line, W / 2, y);
    y += 48;
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 32px Manrope, sans-serif';
  ctx.fillText(d.margin, W / 2, y + 2);
  y += 44;

  // MVP card with transparent points calculation
  const cardX = 78;
  const cardW = W - 156;
  const breakdownH = 58 + d.points.length * 46 + 58;
  const cardH = 176 + breakdownH;
  ctx.fillStyle = 'rgba(8,22,52,.92)';
  rr(ctx, cardX, y, cardW, cardH, 34);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,10,.7)';
  ctx.lineWidth = 3;
  rr(ctx, cardX, y, cardW, cardH, 34);
  ctx.stroke();

  const avX = cardX + 92;
  const avY = y + 92;
  const avR = 60;
  if (avatarImg && avatarImg.naturalWidth > 0) {
    // Real 3D icon / avatar image: cover-fit circular crop + gold ring + ICON badge
    ctx.save();
    ctx.beginPath();
    ctx.arc(avX, avY, avR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    const scale = Math.max((avR * 2) / avatarImg.naturalWidth, (avR * 2) / avatarImg.naturalHeight);
    const dw = avatarImg.naturalWidth * scale;
    const dh = avatarImg.naturalHeight * scale;
    ctx.drawImage(avatarImg, avX - dw / 2, avY - dh / 2, dw, dh);
    ctx.restore();
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(avX, avY, avR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd60a';
    rr(ctx, avX - 28, avY + avR - 14, 56, 22, 11);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#060b19';
    ctx.font = '800 14px Manrope, sans-serif';
    ctx.fillText('ICON', avX, avY + avR + 2);
  } else {
    // Visibly marked load-failure / missing-avatar fallback (never pretends to be a 3D icon)
    const avGrad = ctx.createRadialGradient(avX - 22, avY - 26, 8, avX, avY, 66);
    avGrad.addColorStop(0, '#334155');
    avGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = avGrad;
    ctx.beginPath();
    ctx.arc(avX, avY, avR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,10,.6)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 42px Oswald, sans-serif';
    ctx.fillText(d.initials, avX, avY + 14);
    ctx.fillStyle = '#475569';
    rr(ctx, avX - 42, avY + avR - 14, 84, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 12px Manrope, sans-serif';
    ctx.fillText('NO ICON', avX, avY + avR + 2);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffc21c';
  ctx.font = '800 27px Manrope, sans-serif';
  ctx.fillText(scrubPosterText(`MVP  •  ${d.mvpMeta.toUpperCase()}`), cardX + 182, y + 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 54px Oswald, sans-serif';
  ctx.fillText(scrubPosterText(d.mvpName.toUpperCase().slice(0, 22)), cardX + 180, y + 120);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 28px Manrope, sans-serif';
  ctx.fillText(scrubPosterText(d.mvpHeadline.slice(0, 46)), cardX + 182, y + 160);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffc21c';
  ctx.font = '700 84px Oswald, sans-serif';
  ctx.fillText(String(finaleTotal(d)), cardX + cardW - 44, y + 112);
  ctx.fillStyle = '#a9bce0';
  ctx.font = '800 24px Manrope, sans-serif';
  ctx.fillText('MVP PTS', cardX + cardW - 44, y + 148);

  let rowY = y + 176 + 52;
  ctx.strokeStyle = 'rgba(140,190,255,.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 40, rowY - 38);
  ctx.lineTo(cardX + cardW - 40, rowY - 38);
  ctx.stroke();

  for (const p of d.points) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 32px Manrope, sans-serif';
    ctx.fillText(p.label, cardX + 42, rowY);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a9bce0';
    ctx.font = '700 30px Manrope, sans-serif';
    ctx.fillText(p.calc, W / 2 + 60, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffc21c';
    ctx.font = '800 32px Manrope, sans-serif';
    ctx.fillText(`= ${p.pts} pts`, cardX + cardW - 42, rowY);
    rowY += 46;
  }

  ctx.strokeStyle = 'rgba(255,214,10,.6)';
  ctx.beginPath();
  ctx.moveTo(cardX + 40, rowY - 34);
  ctx.lineTo(cardX + cardW - 40, rowY - 34);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffc21c';
  ctx.font = '800 33px Manrope, sans-serif';
  ctx.fillText('TOTAL', cardX + 42, rowY + 12);
  ctx.textAlign = 'right';
  ctx.fillText(`${finaleTotal(d)} pts`, cardX + cardW - 42, rowY + 12);
  y += cardH + 46;

  // Scorecard sections
  const totalRows = d.sections.reduce((s, sec) => s + sec.rows.length, 0);
  const avail = H - 118 - y;
  const rowH = Math.min(48, Math.max(36, (avail - d.sections.length * 58) / Math.max(1, totalRows)));

  for (const sec of d.sections) {
    if (y > H - 120) break;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 36px Oswald, sans-serif';
    ctx.fillText(sec.title.toUpperCase(), cardX + 6, y);
    ctx.strokeStyle = 'rgba(140,190,255,.4)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cardX + 6, y + 14);
    ctx.lineTo(cardX + cardW - 6, y + 14);
    ctx.stroke();
    y += 58;
    for (const r of sec.rows) {
      if (y > H - 96) break;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#eaf2ff';
      ctx.font = '700 31px Manrope, sans-serif';
      ctx.fillText(r[0], cardX + 6, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#a9bce0';
      ctx.font = '800 30px Manrope, sans-serif';
      ctx.fillText(r[1], cardX + cardW - 6, y);
      y += rowH;
    }
    y += 16;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd60a';
  ctx.font = '800 29px Manrope, sans-serif';
  ctx.fillText('SPORTS GHURU  •  SHARE YOUR MOMENT', W / 2, H - 64);

  return canvas;
}

/** Scales the portrait master cleanly onto square (1080×1080) or story (1080×1920) canvas without distortion. */
export async function drawScorecardPosterAsync(
  d: FinaleData,
  format: PosterFormat = 'portrait'
): Promise<HTMLCanvasElement> {
  const img = await loadImageSafe(d.mvpPhotoUrl);
  const base = drawScorecardPoster(d, img);
  if (format === 'portrait') return base;
  const { width, height } = POSTER_DIMENSIONS[format];
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0c2150');
  bg.addColorStop(0.55, '#07122b');
  bg.addColorStop(1, '#040c20');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const scale = Math.min(width / base.width, height / base.height);
  const dw = base.width * scale;
  const dh = base.height * scale;
  ctx.drawImage(base, (width - dw) / 2, (height - dh) / 2, dw, dh);
  return out;
}

export async function scorecardPosterBlob(
  d: FinaleData,
  format: PosterFormat = 'portrait'
): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try { await document.fonts.ready; } catch {}
  }
  const canvas = await drawScorecardPosterAsync(d, format);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not render PNG'));
    }, 'image/png');
  });
}

export function saveScorecardBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function shareScorecardPoster(
  d: FinaleData,
  filename: string,
  format: PosterFormat = 'portrait'
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = await scorecardPosterBlob(d, format);
  let file: File | null = null;
  try {
    file = new File([blob], filename, { type: 'image/png' });
  } catch {
    file = null;
  }
  if (
    file &&
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] }) &&
    typeof navigator.share === 'function'
  ) {
    try {
      await navigator.share({
        files: [file],
        title: `${d.winner} — Sports Ghuru scorecard`,
        text: `${d.result} • MVP: ${d.mvpName} (${finaleTotal(d)} pts)`,
      });
      return 'shared';
    } catch (err: any) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }
  saveScorecardBlob(blob, filename);
  return 'downloaded';
}
