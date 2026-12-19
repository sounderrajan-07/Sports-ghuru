import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { Sparkles, Share2, Copy, Check, Clapperboard, Volume2, Square, Play } from 'lucide-react';

/**
 * Auto-generated highlight moments from the scorecard (all 7 sports).
 * Each moment has English + Tamil captions designed for vertical reels and
 * WhatsApp/Instagram sharing. Moments are derived from verified scoring
 * events — this is narration over scorecard data, not video footage.
 */
export const MatchHighlightsStrip: React.FC<{ matchId: string }> = ({ matchId }) => {
  const [data, setData] = useState<any | null>(null);
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [copiedSeq, setCopiedSeq] = useState<number | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | number | null>(null);

  // Stop any narration when the strip unmounts.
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
        // Highlights are an enhancement; never break the scoreboard for them.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [matchId]);

  if (!data || !data.highlights?.length) return null;

  const copyText = async (text: string, seq: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSeq(seq);
      setTimeout(() => setCopiedSeq(null), 1500);
    } catch {}
  };

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-black text-white flex items-center gap-2">
            <Clapperboard className="w-5 h-5 text-amber-400" />
            {lang === 'ta' ? 'சிறப்பு தருணங்கள்' : 'Auto Highlights'}
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-black">
              {data.totalMoments} moments
            </span>
          </h2>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            {data.sourceNote} Trust: {data.trustLabel}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              speak(
                data.highlights
                  .slice(0, 10)
                  .map((h: any) => (lang === 'ta' ? h.captionTa : h.captionEn))
                  .join('. '),
                'all'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-[11px] font-black text-amber-200 hover:bg-amber-500/25"
            aria-pressed={speakingKey === 'all'}
          >
            {speakingKey === 'all' ? <Square className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            {speakingKey === 'all' ? 'Stop' : lang === 'ta' ? 'கேட்கவும்' : 'Listen highlights'}
          </button>
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
            className="px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-200 hover:border-amber-500/50"
          >
            {lang === 'en' ? 'தமிழ் captions' : 'English captions'}
          </button>
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 snap-x">
        {data.highlights.map((h: any) => (
          <article
            key={`${h.sequenceNo}-${h.kind}`}
            className="snap-start shrink-0 w-60 rounded-2xl bg-gradient-to-b from-slate-950 to-slate-900 border border-slate-700/70 p-4 flex flex-col gap-2"
          >
            <span className="inline-flex w-fit px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase tracking-wide">
              {lang === 'ta' ? h.labelTa : h.labelEn}
            </span>
            <p className="text-sm font-bold text-white leading-snug">
              {lang === 'ta' ? h.captionTa : h.captionEn}
            </p>
            <p className="text-[11px] text-slate-400 line-clamp-2">{h.commentary}</p>
            <div className="mt-auto pt-2 flex flex-wrap items-center gap-2">
              {h.watchUrl && (
                <a
                  href={h.watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-black"
                >
                  <Play className="w-3.5 h-3.5" /> Watch{h.seekOffsetSec != null ? ` ${Math.floor(h.seekOffsetSec / 60)}:${String(h.seekOffsetSec % 60).padStart(2, '0')}` : ''}
                </a>
              )}
              <button
                type="button"
                onClick={() => speak(lang === 'ta' ? h.captionTa : h.captionEn, h.sequenceNo)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-bold hover:border-amber-500/50"
                aria-pressed={speakingKey === h.sequenceNo}
                aria-label={`Listen to this highlight ${lang === 'ta' ? 'in Tamil' : 'in English'}`}
              >
                {speakingKey === h.sequenceNo ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                {speakingKey === h.sequenceNo ? 'Stop' : 'Listen'}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(h.shareText)}`}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black"
              >
                <Share2 className="w-3.5 h-3.5" /> WhatsApp
              </a>
              <button
                type="button"
                onClick={() => void copyText(lang === 'ta' ? h.captionTa : h.captionEn, h.sequenceNo)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-bold hover:border-amber-500/50"
              >
                {copiedSeq === h.sequenceNo ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedSeq === h.sequenceNo ? 'Copied' : 'Caption'}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
