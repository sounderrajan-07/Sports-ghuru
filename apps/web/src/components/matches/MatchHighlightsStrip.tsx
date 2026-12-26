import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { Share2, Copy, Check, Clapperboard, Volume2, Square, Play } from 'lucide-react';

/**
 * Clean key-moment highlights derived from scored events.
 * Placed below the scorecard; stacks full-width on mobile (no cut-off horizontal strip).
 */
export const MatchHighlightsStrip: React.FC<{ matchId: string }> = ({ matchId }) => {
  const [data, setData] = useState<any | null>(null);
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [copiedSeq, setCopiedSeq] = useState<number | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | number | null>(null);

  useEffect(() => {
    return () => {
      try {
        window.speechSynthesis?.cancel();
      } catch {}
    };
  }, []);

  const speak = (text: string, key: string | number) => {
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      if (speakingKey === key) {
        synth.cancel();
        setSpeakingKey(null);
        return;
      }
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
      const voice = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith(utterance.lang.slice(0, 2)));
      if (voice) utterance.voice = voice;
      utterance.rate = 1;
      utterance.onend = () => setSpeakingKey(null);
      utterance.onerror = () => setSpeakingKey(null);
      setSpeakingKey(key);
      synth.speak(utterance);
    } catch {
      setSpeakingKey(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get(`/matches/${matchId}/highlights`);
        if (!cancelled && res.data?.success) setData(res.data.data);
      } catch {
        // Highlights are optional; never break the scoreboard.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [matchId]);

  if (!data || !Array.isArray(data.highlights) || data.highlights.length === 0) return null;

  const copyText = async (text: string, seq: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSeq(seq);
      setTimeout(() => setCopiedSeq(null), 1500);
    } catch {}
  };

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-black text-white flex items-center gap-2">
            <Clapperboard className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{lang === 'ta' ? 'சிறப்பு தருணங்கள்' : 'Key moments'}</span>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[11px] font-bold">
              {data.highlights.length}
            </span>
          </h2>
          {data.sourceNote && (
            <p className="text-[11px] text-slate-400 mt-0.5">{data.sourceNote}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              speak(
                data.highlights
                  .slice(0, 8)
                  .map((h: any) => (lang === 'ta' ? h.captionTa : h.captionEn))
                  .join('. '),
                'all'
              )
            }
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-200 hover:border-amber-500/50"
            aria-pressed={speakingKey === 'all'}
          >
            {speakingKey === 'all' ? <Square className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            {speakingKey === 'all' ? 'Stop' : 'Listen'}
          </button>
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-200 hover:border-amber-500/50"
          >
            {lang === 'en' ? 'தமிழ்' : 'English'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {data.highlights.map((h: any) => {
          const line = lang === 'ta' ? h.captionTa || h.captionEn : h.captionEn || h.commentary;
          return (
            <article
              key={`${h.sequenceNo}-${h.kind}`}
              className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[11px] font-bold">
                  {lang === 'ta' ? h.labelTa : h.labelEn}
                </span>
                <div className="flex items-center gap-1">
                  {h.watchUrl && (
                    <a
                      href={h.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white"
                      aria-label="Watch clip"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => speak(line, h.sequenceNo)}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:text-white"
                    aria-label="Listen"
                  >
                    {speakingKey === h.sequenceNo ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText(line, h.sequenceNo)}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:text-white"
                    aria-label="Copy caption"
                  >
                    {copiedSeq === h.sequenceNo ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(h.shareText || line)}`}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
                    aria-label="Share on WhatsApp"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-white leading-snug">{line}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
};
