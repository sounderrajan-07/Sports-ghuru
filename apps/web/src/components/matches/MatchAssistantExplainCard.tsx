import React, { useEffect, useState } from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import { api } from '../../lib/api.js';

interface Props {
  matchId?: string;
  sport: string;
  ruleCode?: string;
  message: string;
}

export const MatchAssistantExplainCard: React.FC<Props> = ({ matchId, sport, ruleCode, message }) => {
  const [lang, setLang] = useState<'en' | 'ta' | 'tanglish'>('en');
  const [env, setEnv] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .post('/ai-studio/match-assistant/explain', { matchId, sport, ruleCode, message, lang })
      .then((res) => {
        if (active && res.data?.success) setEnv(res.data.data);
      })
      .catch(() => {
        if (active) setEnv(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [matchId, sport, ruleCode, message, lang]);

  return (
    <div className="mt-2 pt-2 border-t border-rose-500/30 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1">
          <Sparkles className="w-3 h-3" /> Match Assistant Guide
          {env?.label && <span className="text-slate-400 font-semibold normal-case">· {env.label}</span>}
        </span>
        <div className="flex items-center gap-1">
          {(['en', 'ta', 'tanglish'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLang(l)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                lang === l ? 'bg-amber-400 text-slate-950' : 'bg-slate-900/70 text-rose-200 hover:text-white'
              }`}
            >
              {l === 'ta' ? 'தமிழ்' : l}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-[11px] text-rose-200/80">Preparing rule guidance...</p>
      ) : env?.data ? (
        <div className="space-y-1.5 text-[11px] text-rose-50">
          <p className="font-bold text-amber-200">{env.data.title}</p>
          <p className="leading-relaxed text-rose-100/90">{env.data.explanation}</p>
          {Array.isArray(env.data.nextSteps) && env.data.nextSteps.length > 0 && (
            <ul className="space-y-1 pt-0.5">
              {env.data.nextSteps.map((step: string, i: number) => (
                <li key={i} className="flex items-start gap-1.5 text-emerald-200">
                  <ArrowRight className="w-3 h-3 shrink-0 mt-0.5" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
};
