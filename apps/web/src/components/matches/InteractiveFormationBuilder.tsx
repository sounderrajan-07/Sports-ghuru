import React, { useState } from 'react';
import { ArrowLeftRight, GripVertical, Sparkles, Users } from 'lucide-react';

interface Props {
  sport: string;
  formation?: string;
  players: any[];
  readOnly?: boolean;
  onChangeOrder: (nextPlayers: any[]) => void;
}

function getSlotLabels(sport: string, formation = '4-3-3'): string[] {
  if (sport === 'Football') {
    if (formation === '4-4-2') return ['GK', 'LB', 'LCB', 'RCB', 'RB', 'LM', 'LCM', 'RCM', 'RM', 'ST-L', 'ST-R'];
    if (formation === '3-5-2') return ['GK', 'LCB', 'CB', 'RCB', 'LWB', 'LCM', 'CDM', 'RCM', 'RWB', 'ST-L', 'ST-R'];
    if (formation === '4-2-3-1') return ['GK', 'LB', 'LCB', 'RCB', 'RB', 'LDM', 'RDM', 'LAM', 'CAM', 'RAM', 'ST'];
    return ['GK', 'LB', 'LCB', 'RCB', 'RB', 'LCM', 'CDM', 'RCM', 'LW', 'ST', 'RW'];
  }
  if (sport === 'Basketball') return ['PG • Point', 'SG • Guard', 'SF • Wing', 'PF • Forward', 'C • Center'];
  if (sport === 'Volleyball') return ['Z1 Server/RB', 'Z2 Right-F', 'Z3 Mid-F', 'Z4 Left-F', 'Z5 Left-B', 'Z6 Mid-B'];
  if (sport === 'Kabaddi') return ['Left Corner', 'Left In', 'Left Cover', 'Center Raider', 'Right Cover', 'Right In', 'Right Corner'];
  if (sport === 'Badminton' || sport === 'Tennis') return ['Court Slot 1', 'Court Slot 2'];
  return [
    '#1 Opener',
    '#2 Opener',
    '#3 Top-Order',
    '#4 Top-Order',
    '#5 Middle',
    '#6 All-Rounder',
    '#7 Keeper/Finisher',
    '#8 Bowler',
    '#9 Bowler',
    '#10 Bowler',
    '#11 Bowler',
  ];
}

export const InteractiveFormationBuilder: React.FC<Props> = ({
  sport,
  formation = '4-3-3',
  players,
  readOnly = false,
  onChangeOrder,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const slots = getSlotLabels(sport, formation);
  const starterCap = slots.length;

  const swapOrPlace = (fromIdx: number, toIdx: number) => {
    if (readOnly || fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= players.length) return;
    const next = [...players];

    if (toIdx < next.length) {
      const a = { ...next[fromIdx] };
      const b = { ...next[toIdx] };
      next[fromIdx] = b;
      next[toIdx] = a;
    } else {
      const [moved] = next.splice(fromIdx, 1);
      next.push(moved);
    }

    const normalized = next.map((p, idx) => ({
      ...p,
      positionOrder: idx,
      lineupStatus:
        p.lineupStatus === 'INELIGIBLE'
          ? 'INELIGIBLE'
          : idx < starterCap
            ? 'STARTING'
            : 'SUBSTITUTE',
    }));

    setSelectedIdx(null);
    setDragIdx(null);
    onChangeOrder(normalized);
  };

  const handleSlotTap = (idx: number) => {
    if (readOnly) return;
    if (selectedIdx === null) {
      if (idx < players.length) setSelectedIdx(idx);
      return;
    }
    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }
    swapOrPlace(selectedIdx, idx);
  };

  const starters = players.slice(0, starterCap);
  const bench = players.slice(starterCap);

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-black text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-400" /> Drag &amp; Drop {sport} Formation Slots
          </div>
          <p className="text-xs text-slate-400">
            {readOnly
              ? 'Locked match formation slots.'
              : 'Drag a player chip onto any slot (or tap two players/slots on mobile) to reorder starting positions & bench.'}
          </p>
        </div>
        {selectedIdx !== null && !readOnly && (
          <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-black inline-flex items-center gap-1">
            <ArrowLeftRight className="w-3 h-3" /> Tap destination slot to swap "{players[selectedIdx]?.playerName}"
          </span>
        )}
      </div>

      {/* Starting Formation Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {slots.map((slotLabel, sIdx) => {
          const p = starters[sIdx];
          const isSelected = selectedIdx === sIdx;
          return (
            <div
              key={`${slotLabel}-${sIdx}`}
              draggable={!readOnly && Boolean(p)}
              onDragStart={() => p && setDragIdx(sIdx)}
              onDragOver={(e) => {
                if (!readOnly) e.preventDefault();
              }}
              onDrop={() => {
                if (dragIdx !== null) swapOrPlace(dragIdx, sIdx);
              }}
              onClick={() => handleSlotTap(sIdx)}
              className={`rounded-xl p-2.5 border transition-all flex items-center justify-between gap-2 ${
                readOnly ? '' : 'cursor-pointer'
              } ${
                isSelected
                  ? 'bg-amber-500/15 border-amber-400 shadow'
                  : p
                    ? 'bg-slate-900 border-emerald-500/35 hover:border-emerald-400/70'
                    : 'bg-slate-900/40 border-dashed border-slate-700'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-black uppercase text-emerald-400">{slotLabel}</div>
                {p ? (
                  <div className="font-bold text-white truncate mt-0.5 flex items-center gap-1">
                    {p.jerseyNumber ? <span className="text-cyan-400">#{p.jerseyNumber}</span> : null}
                    <span className="truncate">{p.playerName}</span>
                    {p.isCaptain && <span className="px-1 rounded bg-amber-400 text-slate-950 text-xs font-black">C</span>}
                    {p.isViceCaptain && <span className="px-1 rounded bg-cyan-400 text-slate-950 text-xs font-black">VC</span>}
                    {p.isWicketkeeper && <span className="px-1 rounded bg-purple-500 text-white text-xs font-black">WK</span>}
                    {p.isLibero && <span className="px-1 rounded bg-amber-500 text-slate-950 text-xs font-black">L</span>}
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 italic mt-0.5">Empty starter slot</div>
                )}
              </div>
              {!readOnly && p && <GripVertical className="w-4 h-4 text-slate-500 shrink-0" />}
            </div>
          );
        })}
      </div>

      {/* Substitutes / Bench Tray */}
      <div className="pt-3 border-t border-slate-800 space-y-2">
        <div className="text-xs font-black uppercase text-slate-400 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-cyan-400" /> Substitutes / Reserves ({bench.length})
        </div>
        {bench.length === 0 ? (
          <p className="text-xs text-slate-500">All roster players are placed in starting formation slots.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {bench.map((bp, bIdx) => {
              const absIdx = starterCap + bIdx;
              const isSelected = selectedIdx === absIdx;
              return (
                <div
                  key={`${bp.playerName}-${absIdx}`}
                  draggable={!readOnly}
                  onDragStart={() => setDragIdx(absIdx)}
                  onDragOver={(e) => {
                    if (!readOnly) e.preventDefault();
                  }}
                  onDrop={() => {
                    if (dragIdx !== null) swapOrPlace(dragIdx, absIdx);
                  }}
                  onClick={() => handleSlotTap(absIdx)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                    readOnly ? '' : 'cursor-pointer'
                  } ${
                    isSelected
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-cyan-400/50'
                  }`}
                >
                  {!readOnly && <GripVertical className="w-3 h-3 text-slate-500" />}
                  <span>{bp.playerName}</span>
                  <span className="text-xs text-slate-400">({bp.role || 'Sub'})</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
