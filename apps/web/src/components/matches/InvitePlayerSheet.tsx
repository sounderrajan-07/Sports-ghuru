import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  COUNTRY_CODES,
  humanInviteRole,
  validateInviteMobile,
  type InviteRole,
  type InviteTargetType,
} from '@sports-ghuru/shared';
import { BottomSheet } from '../ui/BottomSheet.js';
import { api } from '../../lib/api.js';
import { Check, Copy, MessageCircle, QrCode, Send, Smartphone } from 'lucide-react';

interface InvitePlayerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: InviteTargetType;
  targetId: string;
  targetTitle: string;
  teamSide?: 'TEAM1' | 'TEAM2';
  teamId?: string | null;
  teamName?: string;
  team1Name?: string;
  team2Name?: string;
  venue?: string;
  dateDMY?: string;
  slotIndex?: number;
  initialNameHint?: string;
  initialRole?: InviteRole;
  onInvited?: (created: any) => void;
}

export const InvitePlayerSheet: React.FC<InvitePlayerSheetProps> = ({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetTitle,
  teamSide,
  teamId,
  teamName,
  team1Name,
  team2Name,
  venue,
  dateDMY,
  slotIndex,
  initialNameHint = '',
  initialRole = 'PLAYER',
  onInvited,
}) => {
  const [countryCode, setCountryCode] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [nameHint, setNameHint] = useState(initialNameHint);
  const [role, setRole] = useState<InviteRole>(initialRole);
  const [isMinor, setIsMinor] = useState(false);
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any | null>(null);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNameHint(initialNameHint);
      setRole(initialRole);
      setError(null);
      setResult(null);
      setQrUrl('');
      setCopied(false);
    }
  }, [isOpen, initialNameHint, initialRole]);

  useEffect(() => {
    if (!result?.acceptUrl) return;
    QRCode.toDataURL(result.acceptUrl, { width: 220, margin: 1 })
      .then((url) => setQrUrl(url))
      .catch(() => setQrUrl(''));
  }, [result?.acceptUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const check = validateInviteMobile(countryCode, mobile);
    if (!check.valid) {
      setError(lang === 'ta' ? check.errorTa || check.errorEn || 'Invalid number' : check.errorEn || 'Invalid number');
      return;
    }

    setBusy(true);
    try {
      const res = await api.post('/invites', {
        targetType,
        targetId,
        teamSide,
        teamId: teamId || undefined,
        slotIndex,
        role,
        displayNameHint: nameHint.trim() || undefined,
        countryCode,
        mobileNumber: check.nationalNumber,
        isMinor,
        targetTitle,
        team1Name,
        team2Name,
        teamName,
        venue,
        dateDMY,
      });
      if (res.data?.success) {
        setResult(res.data.data);
        onInvited?.(res.data.data);
      }
    } catch (err: any) {
      const data = err?.response?.data?.error || err?.response?.data;
      setError(
        (lang === 'ta' ? data?.messageTa : data?.message) ||
          data?.message ||
          'Could not create invite right now. Try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const copyAcceptLink = async () => {
    if (!result?.acceptUrl) return;
    try {
      await navigator.clipboard.writeText(result.acceptUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={teamName ? `Invite to ${teamName}` : `Invite ${humanInviteRole(role)}`}
      subtitle="Number stays private — never shown on posters or URLs"
    >
      <div className="space-y-3.5 text-xs pb-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400 font-semibold truncate">{targetTitle}</span>
          <div className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-0.5 shrink-0">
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

        {!result ? (
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <div className="px-3 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 font-bold space-y-2">
                <div>{error}</div>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`🏏 You're invited to join ${teamName || targetTitle} on Sports Ghuru (${humanInviteRole(role)})!\n${venue ? '📍 ' + venue + '\n' : ''}${typeof window !== 'undefined' ? window.location.origin : 'https://sports-ghuru.vercel.app'}/register?name=${encodeURIComponent(nameHint || '')}&team=${encodeURIComponent(teamName || '')}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-500 text-white font-black text-[11px]"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Send direct WhatsApp invite
                </a>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-200 mb-1">
                {lang === 'ta' ? 'Mobile number *' : 'Mobile number *'}
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-28 min-h-[46px] bg-slate-950 border border-slate-700 rounded-xl px-2 text-white font-bold shrink-0"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="9876543210"
                  value={mobile}
                  onChange={(e) => {
                    setMobile(e.target.value.replace(/[^\d]/g, '').slice(0, 15));
                    setError(null);
                  }}
                  className="flex-1 min-w-0 min-h-[46px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white text-sm font-bold tracking-wider"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-200 mb-1">
                {lang === 'ta' ? 'Player peyar (optional)' : 'Player name hint (optional)'}
              </label>
              <input
                type="text"
                value={nameHint}
                onChange={(e) => setNameHint(e.target.value)}
                placeholder="e.g. Karthik R"
                className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-200 mb-1">Role</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(['PLAYER', 'CAPTAIN', 'SCORER', 'UMPIRE'] as InviteRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`min-h-[40px] rounded-xl border font-bold text-xs ${
                      role === r
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-950 text-slate-300 border-slate-700'
                    }`}
                  >
                    {humanInviteRole(r)}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
              <span className="text-slate-200 font-semibold">
                {lang === 'ta' ? 'Under-18 player (guardian consent venum)' : 'Under-18 player (guardian consent required)'}
              </span>
              <input
                type="checkbox"
                checked={isMinor}
                onChange={(e) => setIsMinor(e.target.checked)}
                className="w-4 h-4 accent-emerald-500"
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {busy ? 'Creating invite…' : lang === 'ta' ? 'Invite link uruvakku' : 'Create invite link'}
            </button>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 space-y-1">
              <div className="font-black text-emerald-300 text-sm">
                {result.invite?.alreadyRegistered
                  ? `Already on Sports Ghuru (${result.invite.existingDisplayName || 'Player'})`
                  : 'Invite link ready!'}
              </div>
              <div className="text-slate-200">
                Sent to: <strong>{result.invite?.maskedMobile}</strong> · Expires in 72 hrs
              </div>
              {result.invite?.guestMatch && (
                <div className="text-amber-300 font-semibold">
                  Matches an existing guest slot — history will merge on accept.
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              <a
                href={lang === 'ta' ? result.messages?.whatsappUrlTa : result.messages?.whatsappUrlEn}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-4 rounded-xl bg-green-600 hover:bg-green-500 text-white font-black flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                {lang === 'ta' ? 'WhatsApp-la anuppu (தமிழ்)' : 'Send on WhatsApp'}
              </a>

              <a
                href={lang === 'ta' ? result.messages?.smsUrlTa : result.messages?.smsUrlEn}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center gap-2 border border-slate-700"
              >
                <Smartphone className="w-4 h-4" />
                {lang === 'ta' ? 'SMS fallback anuppu' : 'Send via SMS'}
              </a>

              <button
                type="button"
                onClick={copyAcceptLink}
                className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-300 font-bold flex items-center justify-center gap-2 border border-slate-700"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy invite link'}
              </button>
            </div>

            {qrUrl && (
              <div className="rounded-2xl bg-white p-3 flex flex-col items-center gap-1.5 mx-auto w-fit">
                <img src={qrUrl} alt="Invite QR code" className="w-40 h-40" />
                <span className="text-[11px] font-bold text-slate-900 flex items-center gap-1">
                  <QrCode className="w-3.5 h-3.5" /> Scan at ground to join
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setResult(null);
                setMobile('');
                setNameHint('');
              }}
              className="w-full min-h-[40px] rounded-xl bg-slate-950 border border-slate-800 text-slate-300 font-bold"
            >
              Invite another player
            </button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
