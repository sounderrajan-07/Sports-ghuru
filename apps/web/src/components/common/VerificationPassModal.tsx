import React from 'react';
import { Modal } from './Modal.js';
import { ShieldCheck, Printer } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  passType: 'ATHLETE' | 'TRIAL';
  title: string;
  subtitle: string;
  codeValue: string;
  badgeText?: string;
}

function buildQrMatrix(seed: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || inner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (inFinder) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash & 1) === 1;
    }
  }
  return grid;
}

export const VerificationPassModal: React.FC<Props> = ({
  isOpen,
  onClose,
  passType,
  title,
  subtitle,
  codeValue,
  badgeText,
}) => {
  const matrix = buildQrMatrix(codeValue);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={passType === 'ATHLETE' ? 'Verified Athlete QR Pass' : 'Free Trial Entry QR Pass'}
    >
      <div className="flex flex-col items-center text-center space-y-4">
        <div className="bg-white p-4 rounded-2xl shadow-xl">
          <svg width="168" height="168" viewBox="0 0 21 21" shapeRendering="crispEdges">
            <rect width="21" height="21" fill="#ffffff" />
            {matrix.map((row, r) =>
              row.map((cell, c) =>
                cell ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#020617" /> : null
              )
            )}
          </svg>
        </div>

        <div>
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-black mb-1">
            <ShieldCheck className="w-3.5 h-3.5" /> {badgeText || 'SPORTS GHURU VERIFIED PASS'}
          </div>
          <h3 className="text-lg font-black text-white">{title}</h3>
          <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
          <p className="text-[10px] text-slate-500 mt-2 break-all bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
            {codeValue}
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl border border-slate-700"
        >
          <Printer className="w-4 h-4" /> Print / Save Pass
        </button>
      </div>
    </Modal>
  );
};
