import { finaleTotal, type FinaleData } from './finaleData.js';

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
 * Draws a 1080x1350 social-ready PNG Match Scorecard Poster matching the Sports Ghuru prototype.
 */
export function drawScorecardPoster(d: FinaleData): HTMLCanvasElement {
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
  const avGrad = ctx.createRadialGradient(avX - 22, avY - 26, 8, avX, avY, 66);
  avGrad.addColorStop(0, '#fff3b0');
  avGrad.addColorStop(0.6, '#ffd60a');
  avGrad.addColorStop(1, '#d99a00');
  ctx.fillStyle = avGrad;
  ctx.beginPath();
  ctx.arc(avX, avY, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a2f00';
  ctx.font = '700 46px Oswald, sans-serif';
  ctx.fillText(d.initials, avX, avY + 17);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffc21c';
  ctx.font = '800 27px Manrope, sans-serif';
  ctx.fillText(`MVP  •  ${d.mvpMeta.toUpperCase()}`, cardX + 182, y + 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 54px Oswald, sans-serif';
  ctx.fillText(d.mvpName.toUpperCase().slice(0, 20), cardX + 180, y + 120);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 28px Manrope, sans-serif';
  ctx.fillText(d.mvpHeadline.slice(0, 42), cardX + 182, y + 160);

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

export async function scorecardPosterBlob(d: FinaleData): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try { await document.fonts.ready; } catch {}
  }
  const canvas = drawScorecardPoster(d);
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
  filename: string
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = await scorecardPosterBlob(d);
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
