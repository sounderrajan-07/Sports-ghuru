import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { AlertTriangle, Edit3, Trash2, X } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  matchId: string;
  event: any | null;
  teamNames: string[];
  onCorrected: (updatedMatch: any) => void;
}

export const EventCorrectionModal: React.FC<Props> = ({
  isOpen,
  onClose,
  matchId,
  event,
  teamNames,
  onCorrected,
}) => {
  const [mode, setMode] = useState<'REPLACE' | 'REVERT'>('REPLACE');
  const [reason, setReason] = useState('');
  const [value, setValue] = useState<number>(0);
  const [actorName, setActorName] = useState('');
  const [teamName, setTeamName] = useState('');
  const [commentary, setCommentary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !event) return;
    setMode('REPLACE');
    setReason('');
    setValue(Number(event.value || 0));
    setActorName(event.actorName || '');
    setTeamName(event.teamName || '');
    setCommentary(event.commentary || '');
    setError(null);
  }, [isOpen, event?.id]);

  if (!isOpen || !event) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError('Please enter an official correction reason (at least 3 characters).');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const parsedPayload = event.payloadJson ? JSON.parse(event.payloadJson) : {};
      if (mode === 'REPLACE' && event.eventType === 'BALL') {
        parsedPayload.runsOffBat = Number(value);
      }

      const body: any = {
        originalEventId: event.id,
        reason: reason.trim(),
      };

      if (mode === 'REPLACE') {
        body.replacementEvent = {
          eventType: event.eventType,
          actorName: actorName.trim() || null,
          secondaryActorName: event.secondaryActorName || null,
          teamName: teamName.trim() || null,
          value: Number(value) || 0,
          payload: parsedPayload,
          commentary: commentary.trim() || `${event.eventType} corrected (${reason.trim()})`,
        };
      }

      const res = await api.post(`/matches/${matchId}/events/correct`, body);
      if (res.data.success) {
        onCorrected(res.data.data);
        onClose();
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to apply official correction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden text-xs">
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Edit3 className="w-4 h-4 text-amber-400" /> Official Event Correction (#{event.sequenceNo})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Immutable audit trail: original event stays logged as reverted and scorecard recalculates.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="bg-rose-950/75 border border-rose-500/60 rounded-xl px-3.5 py-2.5 flex items-start gap-2 text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('REPLACE')}
              className={`py-2 px-3 rounded-xl font-black border ${
                mode === 'REPLACE'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              Edit / Replace Event
            </button>
            <button
              type="button"
              onClick={() => setMode('REVERT')}
              className={`py-2 px-3 rounded-xl font-black border inline-flex items-center justify-center gap-1.5 ${
                mode === 'REVERT'
                  ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" /> Revert / Void Event
            </button>
          </div>

          {mode === 'REPLACE' && (
            <div className="space-y-3 bg-slate-950 border border-slate-800 rounded-2xl p-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Team</label>
                  <select
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white"
                  >
                    <option value="">-- Optional --</option>
                    {teamNames.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Runs / Points Value</label>
                  <input
                    type="number"
                    value={value}
                    onChange={(e) => setValue(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Player / Actor Name</label>
                <input
                  type="text"
                  value={actorName}
                  onChange={(e) => setActorName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Updated Commentary</label>
                <input
                  type="text"
                  value={commentary}
                  onChange={(e) => setCommentary(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-slate-300 font-bold mb-1">Official Audit Reason *</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Umpire signaled 4 runs instead of 2; scorer correction"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black disabled:opacity-50"
            >
              {submitting ? 'Applying...' : 'Save Audit Correction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
