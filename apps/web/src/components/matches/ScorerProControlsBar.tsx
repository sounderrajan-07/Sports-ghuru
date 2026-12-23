import React, { useState } from 'react';
import { Mic, MicOff, UserCheck, Send, CheckCircle2 } from 'lucide-react';
import { api } from '../../lib/api.js';

interface Props {
  matchId: string;
  sport: string;
  onVoiceTrigger?: (spokenCommand: { label: string; payload: any }) => void;
  onHandoverComplete?: (info: any) => void;
}

const VOICE_MAP: Array<{ pattern: RegExp; label: string; build: (sport: string) => any }> = [
  {
    pattern: /\b(six|6|ஆறு)\b/i,
    label: '6 Runs',
    build: () => ({ eventType: 'BALL', payload: { runs: 6 } }),
  },
  {
    pattern: /\b(four|4|boundary|நான்கு)\b/i,
    label: '4 Runs',
    build: () => ({ eventType: 'BALL', payload: { runs: 4 } }),
  },
  {
    pattern: /\b(single|one|1|ஒரு)\b/i,
    label: '1 Run',
    build: () => ({ eventType: 'BALL', payload: { runs: 1 } }),
  },
  {
    pattern: /\b(dot|zero|0|டாட்)\b/i,
    label: '0 Runs (Dot)',
    build: () => ({ eventType: 'BALL', payload: { runs: 0 } }),
  },
  {
    pattern: /\b(wide|வைடு)\b/i,
    label: 'Wide',
    build: () => ({ eventType: 'BALL', payload: { runs: 1, extraType: 'WIDE' } }),
  },
  {
    pattern: /\b(goal|கோல்)\b/i,
    label: 'Goal (+1)',
    build: (s) =>
      s.toLowerCase() === 'football'
        ? { eventType: 'GOAL', payload: { team: 'HOME' } }
        : { eventType: 'POINT', payload: { side: 'A', points: 1 } },
  },
  {
    pattern: /\b(point|பாயிண்ட்)\b/i,
    label: 'Point (+1)',
    build: () => ({ eventType: 'POINT', payload: { side: 'A', points: 1 } }),
  },
];

export const ScorerProControlsBar: React.FC<Props> = ({
  matchId,
  sport,
  onVoiceTrigger,
  onHandoverComplete,
}) => {
  const [voiceLang, setVoiceLang] = useState<'en-IN' | 'ta-IN'>('en-IN');
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [voiceNote, setVoiceNote] = useState('');

  const [showHandover, setShowHandover] = useState(false);
  const [toEmailOrPhone, setToEmailOrPhone] = useState('');
  const [reason, setReason] = useState('');
  const [handoverBusy, setHandoverBusy] = useState(false);
  const [handoverStatus, setHandoverStatus] = useState('');

  const SpeechRec =
    typeof window !== 'undefined'
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;

  const startVoice = () => {
    if (!SpeechRec) {
      setVoiceNote('Voice input not supported in this browser — tap scoring buttons below.');
      return;
    }
    setVoiceNote('');
    const rec = new SpeechRec();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (event: any) => {
      const text = String(event?.results?.[0]?.[0]?.transcript || '').trim();
      setTranscript(text);
      const hit = VOICE_MAP.find((m) => m.pattern.test(text));
      if (hit && onVoiceTrigger) {
        onVoiceTrigger({ label: hit.label, payload: hit.build(sport) });
        setVoiceNote(`Matched "${text}" → ${hit.label}`);
      } else {
        setVoiceNote(`Heard "${text}" — no quick command matched; use scoring buttons.`);
      }
      setListening(false);
    };
    rec.onerror = () => {
      setListening(false);
      setVoiceNote('Could not capture voice — use scoring buttons below.');
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  const submitHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toEmailOrPhone.trim()) return;
    setHandoverBusy(true);
    setHandoverStatus('');
    try {
      const res = await api.post(`/matches/${matchId}/handover`, {
        toEmailOrPhone: toEmailOrPhone.trim(),
        reason: reason.trim() || 'Mid-match scorer handover',
      });
      if (res.data?.success) {
        setHandoverStatus(
          `Handed over to ${res.data.data.toUserName} (${res.data.data.eventsCountAtHandover} events preserved).`
        );
        setToEmailOrPhone('');
        setReason('');
        onHandoverComplete?.(res.data.data);
      }
    } catch (err: any) {
      setHandoverStatus(err?.response?.data?.error?.message || 'Handover failed.');
    } finally {
      setHandoverBusy(false);
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Voice language"
            value={voiceLang}
            onChange={(e) => setVoiceLang(e.target.value as 'en-IN' | 'ta-IN')}
            className="min-h-[38px] px-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-bold"
          >
            <option value="en-IN">Voice: EN</option>
            <option value="ta-IN">Voice: தமிழ் (TA)</option>
          </select>
          <button
            type="button"
            onClick={startVoice}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 ${
              listening
                ? 'bg-rose-500 text-white animate-pulse'
                : 'bg-slate-800 hover:bg-slate-700 text-emerald-300'
            }`}
          >
            {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {listening ? 'Listening...' : 'Voice Score'}
          </button>
          {transcript && <span className="text-[11px] text-slate-400">“{transcript}”</span>}
        </div>

        <button
          type="button"
          onClick={() => setShowHandover((s) => !s)}
          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-black text-amber-300 flex items-center gap-1.5"
        >
          <UserCheck className="w-3.5 h-3.5" /> Mid-Match Handover
        </button>
      </div>

      {voiceNote && <p className="text-[11px] text-amber-300 font-semibold">{voiceNote}</p>}

      {showHandover && (
        <form onSubmit={submitHandover} className="pt-2 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            value={toEmailOrPhone}
            onChange={(e) => setToEmailOrPhone(e.target.value)}
            placeholder="Incoming scorer email or phone"
            className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            required
          />
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason (e.g. Shift change)"
            className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          />
          <button
            type="submit"
            disabled={handoverBusy}
            className="min-h-[38px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> {handoverBusy ? 'Transferring...' : 'Confirm Handover'}
          </button>
          {handoverStatus && (
            <p className="sm:col-span-3 text-xs text-emerald-300 font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {handoverStatus}
            </p>
          )}
        </form>
      )}
    </div>
  );
};
