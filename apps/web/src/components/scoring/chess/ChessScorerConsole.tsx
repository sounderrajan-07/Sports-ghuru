import React, { useState } from 'react';
import { HelpCircle, LifeBuoy, ShieldAlert } from 'lucide-react';
import { api } from '../../../lib/api.js';

interface ChessScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  onSendEvent: (payload: any) => void;
}

export const ChessScorerConsole: React.FC<ChessScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  onSendEvent,
}) => {
  const [reason, setReason] = useState('CHECKMATE');
  const [selectedSide, setSelectedSide] = useState<string>(match.team1Name);
  const [insufficientMat, setInsufficientMat] = useState(false);
  const [moveNo, setMoveNo] = useState('30');
  const [pgn, setPgn] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [helpLang, setHelpLang] = useState<'en' | 'ta'>('en');
  const [issueMsg, setIssueMsg] = useState('');

  const state = match?.state || {};

  const handleReportIssue = async () => {
    try {
      await api.post(`/matches/${match.id}/support-issue`, {
        category: 'SCORING_DISPUTE',
        description: `Chess arbiter help requested (${match.team1Name} vs ${match.team2Name}).`,
      });
      setIssueMsg('Support ticket sent with board snapshot.');
    } catch {
      setIssueMsg('Could not reach support — retry when online.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-amber-300 font-black">
              {state.presetKey || 'FIDE_CLASSICAL_SWISS'}
            </span>
            {state.isArmageddon && (
              <span className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 font-black">
                Armageddon (Draw = Black Wins)
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" aria-label="Chess rules help" onClick={() => setShowHelp((s) => !s)} className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-950 border border-slate-700 text-cyan-300 inline-flex items-center justify-center">
              <HelpCircle className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => void handleReportIssue()} className="min-h-[38px] px-2.5 rounded-xl bg-slate-950 border border-slate-700 text-amber-300 font-bold inline-flex items-center gap-1">
              <LifeBuoy className="w-3.5 h-3.5" /> Help
            </button>
          </div>
        </div>

        {issueMsg && <div className="font-bold text-amber-300">{issueMsg}</div>}
        {showHelp && (
          <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-2">
            <div className="flex items-center justify-between">
              <strong className="text-cyan-300">FIDE Arbiter Quick Rules</strong>
              <div className="flex gap-1">
                <button type="button" onClick={() => setHelpLang('en')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'en' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>EN</button>
                <button type="button" onClick={() => setHelpLang('ta')} className={`px-2 py-0.5 rounded font-bold ${helpLang === 'ta' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>தமிழ்</button>
              </div>
            </div>
            {helpLang === 'en' ? (
              <p className="text-slate-300">Flag fall = loss unless opponent lacks mating material (draw). Illegal move: Classical +2m then loss; Rapid/Blitz +1m then loss. Armageddon: draw gives Black the win.</p>
            ) : (
              <p className="text-slate-300">நேரம் முடிந்தால் தோல்வி (எதிரணியிடம் செக்மேட் காய்கள் இல்லையெனில் டிரா). தவறான நகர்வு: கிளாசிக்கல் +2நி → தோல்வி; ரேபிட்/பிளிட்ஸ் +1நி → தோல்வி.</p>
            )}
          </div>
        )}

        {/* White vs Black Display */}
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={() => setSelectedSide(match.team1Name)} className={`p-3 rounded-xl border text-left ${selectedSide === match.team1Name ? 'bg-slate-900 border-emerald-500' : 'bg-slate-950 border-slate-800'}`}>
            <div className="text-[10px] font-bold uppercase text-slate-400">♔ White</div>
            <div className="font-black text-white text-sm truncate">{match.team1Name}</div>
          </button>
          <button type="button" onClick={() => setSelectedSide(match.team2Name)} className={`p-3 rounded-xl border text-left ${selectedSide === match.team2Name ? 'bg-slate-900 border-emerald-500' : 'bg-slate-950 border-slate-800'}`}>
            <div className="text-[10px] font-bold uppercase text-slate-400">♚ Black</div>
            <div className="font-black text-white text-sm truncate">{match.team2Name}</div>
          </button>
        </div>

        {/* Result Reason + Big 1-0 / Draw / 0-1 */}
        <div className="space-y-2 pt-2 border-t border-slate-800">
          <select value={reason} onChange={(e) => setReason(e.target.value)} className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold">
            <option value="CHECKMATE">Checkmate</option>
            <option value="RESIGNATION">Resignation</option>
            <option value="TIME_FORFEIT">Time Forfeit</option>
            <option value="DRAW_AGREEMENT">Draw Agreement</option>
            <option value="STALEMATE">Stalemate</option>
            <option value="THREEFOLD_REPETITION">Threefold Repetition</option>
            <option value="FIFTY_MOVE_RULE">50-Move Rule</option>
            <option value="DEFAULT">Walkover / Default</option>
          </select>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'RESULT', teamName: match.team1Name, payload: { result: '1-0', reason }, commentary: `Result: 1-0 (${reason}) — ${match.team1Name} wins!` })} className="min-h-[44px] rounded-xl bg-emerald-500 text-slate-950 font-black text-sm disabled:opacity-40">
              1 – 0
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'DRAW_CLAIM', teamName: selectedSide, payload: { claimType: reason, moveNumber: Number(moveNo) }, commentary: `Result: ½-½ (${reason}).` })} className="min-h-[44px] rounded-xl bg-amber-500 text-slate-950 font-black text-sm disabled:opacity-40">
              ½ – ½
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'RESULT', teamName: match.team2Name, payload: { result: '0-1', reason }, commentary: `Result: 0-1 (${reason}) — ${match.team2Name} wins!` })} className="min-h-[44px] rounded-xl bg-cyan-500 text-slate-950 font-black text-sm disabled:opacity-40">
              0 – 1
            </button>
          </div>
        </div>

        {/* Arbiter Claims: Flag Fall & Illegal Move */}
        <div className="space-y-2 pt-2 border-t border-slate-800">
          <div className="flex items-center gap-2 text-amber-300 font-black uppercase">
            <ShieldAlert className="w-3.5 h-3.5" /> Arbiter Claims ({selectedSide})
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-slate-300 font-bold">
              <input type="checkbox" checked={insufficientMat} onChange={(e) => setInsufficientMat(e.target.checked)} />
              Insufficient mating material
            </label>
            <input type="number" min={1} value={moveNo} onChange={(e) => setMoveNo(e.target.value)} className="w-20 min-h-[34px] bg-slate-950 border border-slate-700 rounded-lg px-2 text-white" aria-label="Move number" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'FLAG_FALL', teamName: selectedSide, payload: { insufficientMaterial: insufficientMat }, commentary: `Flag fall against ${selectedSide}.` })} className="min-h-[38px] rounded-xl bg-rose-600 text-white font-black disabled:opacity-40">
              Flag Fall
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'ILLEGAL_MOVE', teamName: selectedSide, payload: { insufficientMaterial: insufficientMat }, commentary: `Illegal move by ${selectedSide}.` })} className="min-h-[38px] rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 font-black disabled:opacity-40">
              Illegal Move
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => onSendEvent({ eventType: 'ARBITER_PENALTY', teamName: selectedSide, payload: { penalty: 'WARNING', reason: 'Phone / Delay' }, commentary: `Arbiter warning to ${selectedSide}.` })} className="col-span-2 sm:col-span-1 min-h-[38px] rounded-xl bg-slate-800 border border-slate-600 text-slate-200 font-bold disabled:opacity-40">
              Warning
            </button>
          </div>
        </div>

        {/* PGN Import */}
        <div className="space-y-2 pt-2 border-t border-slate-800">
          <textarea value={pgn} onChange={(e) => setPgn(e.target.value)} rows={2} placeholder="Paste PGN notation (e.g. 1. e4 e5 2. Nf3 Nc6 ...)" className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-white font-mono text-[11px]" />
          <button type="button" disabled={busy || !pgn.trim()} onClick={() => { onSendEvent({ eventType: 'PGN_IMPORT', teamName: match.team1Name, payload: { pgn }, commentary: 'PGN notation attached.' }); setPgn(''); }} className="min-h-[36px] px-4 rounded-xl bg-blue-600 text-white font-black disabled:opacity-40">
            Attach PGN
          </button>
        </div>
      </div>
    </div>
  );
};
