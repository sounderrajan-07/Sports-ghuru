import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { buildAttributedShareUrl } from '@sports-ghuru/shared';
import { BottomSheet } from '../ui/BottomSheet.js';
import { Check, Copy, MessageCircle, QrCode, Share2, UserPlus } from 'lucide-react';

interface ShareKitSheetProps {
  isOpen: boolean;
  onClose: () => void;
  match: any;
  onOpenInvite?: () => void;
}

const ANALYTICS_KEY = 'sg_share_counts_v1';

function bumpShareCount(matchId: string, source: string) {
  try {
    const raw = JSON.parse(localStorage.getItem(ANALYTICS_KEY) || '{}');
    const cur = raw[matchId] || { total: 0, whatsapp: 0, copy: 0, qr: 0 };
    cur.total += 1;
    if (source === 'whatsapp') cur.whatsapp += 1;
    if (source === 'copy') cur.copy += 1;
    if (source === 'qr') cur.qr += 1;
    raw[matchId] = cur;
    localStorage.setItem(ANALYTICS_KEY, JSON.stringify(raw));
  } catch {}
}

/**
 * Organiser Share Kit (Phase 7): Match poster + invite link + QR in one sheet.
 * Zero private mobile numbers or contacts tracked.
 */
export const ShareKitSheet: React.FC<ShareKitSheetProps> = ({ isOpen, onClose, match, onOpenInvite }) => {
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const matchUrl =
    typeof window !== 'undefined'
      ? buildAttributedShareUrl(`${window.location.origin}/matches/${match?.id}`, 'qr')
      : '';

  useEffect(() => {
    if (!isOpen || !matchUrl) return;
    QRCode.toDataURL(matchUrl, { width: 200, margin: 1 })
      .then((u) => setQrUrl(u))
      .catch(() => setQrUrl(''));
  }, [isOpen, matchUrl]);

  if (!match) return null;

  const waText =
    lang === 'ta'
      ? `🏏 ${match.team1Name} vs ${match.team2Name}\n${match.team1ScoreDisplay || ''} | ${match.team2ScoreDisplay || ''}\nLive scorecard & MVP:\n${buildAttributedShareUrl(`${window.location.origin}/matches/${match.id}`, 'whatsapp')}`
      : `🏏 ${match.team1Name} vs ${match.team2Name}\n${match.team1ScoreDisplay || ''} | ${match.team2ScoreDisplay || ''}\n${match.resultSummary || 'Live scorecard & MVP points'}\n${buildAttributedShareUrl(`${window.location.origin}/matches/${match.id}`, 'whatsapp')}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(buildAttributedShareUrl(`${window.location.origin}/matches/${match.id}`, 'poster'));
      bumpShareCount(match.id, 'copy');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Organiser Share Kit"
      subtitle="Poster link, QR code & invite in one tap"
    >
      <div className="space-y-3 text-xs pb-2">
        <div className="flex justify-end">
          <div className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-0.5">
            {(['en', 'ta'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                  lang === l ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                {l === 'en' ? 'EN' : 'தமிழ்'}
              </button>
            ))}
          </div>
        </div>

        <a
          href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => bumpShareCount(match.id, 'whatsapp')}
          className="w-full min-h-[46px] rounded-xl bg-green-600 hover:bg-green-500 text-white font-black flex items-center justify-center gap-2"
        >
          <MessageCircle className="w-4 h-4" />
          {lang === 'ta' ? 'WhatsApp-la share pannu' : 'Share match on WhatsApp'}
        </a>

        <button
          type="button"
          onClick={copyLink}
          className="w-full min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center gap-2 border border-slate-700"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Copied match link!' : 'Copy match link'}
        </button>

        {onOpenInvite && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenInvite();
            }}
            className="w-full min-h-[44px] rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-black flex items-center justify-center gap-2"
          >
            <UserPlus className="w-4 h-4" /> Invite your team by mobile
          </button>
        )}

        {qrUrl && (
          <div className="rounded-2xl bg-white p-3 flex flex-col items-center gap-1 mx-auto w-fit">
            <img src={qrUrl} alt="Match QR code" className="w-36 h-36" />
            <span className="text-[11px] font-bold text-slate-900 flex items-center gap-1">
              <QrCode className="w-3.5 h-3.5" /> Scan for live scorecard
            </span>
          </div>
        )}

        <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1">
          <Share2 className="w-3 h-3" /> Private phone numbers are never included in share links or QR codes.
        </p>
      </div>
    </BottomSheet>
  );
};
