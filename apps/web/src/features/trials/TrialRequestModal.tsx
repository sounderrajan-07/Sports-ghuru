import React, { useState } from 'react';
import { Modal } from '../../components/common/Modal.js';
import { api } from '../../lib/api.js';
import { CheckCircle2, AlertCircle, Calendar, Clock, User, Phone, Mail, QrCode } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { VerificationPassModal } from '../../components/common/VerificationPassModal.js';

interface TrialRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  academyId: string;
  academyName: string;
  sports: string[];
}

export const TrialRequestModal: React.FC<TrialRequestModalProps> = ({
  isOpen,
  onClose,
  academyId,
  academyName,
  sports,
}) => {
  const { user } = useAuth();

  const [sport, setSport] = useState<string>(sports[0] || 'Cricket');
  const [guardianName, setGuardianName] = useState<string>(user?.fullName || '');
  const [guardianPhone, setGuardianPhone] = useState<string>(user?.phone || '');
  const [guardianEmail, setGuardianEmail] = useState<string>(user?.email || '');
  const [participantName, setParticipantName] = useState<string>('');
  const [participantAge, setParticipantAge] = useState<string>('10');
  const [preferredDate, setPreferredDate] = useState<string>(
    new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [preferredTimeSlot, setPreferredTimeSlot] = useState<string>('06:30 AM - 08:00 AM (Morning)');
  const [message, setMessage] = useState<string>('');
  const [consent, setConsent] = useState<boolean>(false);
  const [showQrPass, setShowQrPass] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!guardianPhone || guardianPhone.length < 10) {
      setError('Please provide a valid 10-digit mobile number for trial confirmation');
      return;
    }

    if (!participantName.trim()) {
      setError('Participant name is required');
      return;
    }

    if (!consent) {
      setError('Guardian consent is required');
      return;
    }

    setLoading(true);

    try {
      const res = await api.post('/trials/request', {
        academyId,
        sport,
        guardianName,
        guardianPhone,
        guardianEmail,
        participantName,
        participantAge: parseInt(participantAge, 10),
        preferredDate,
        preferredTimeSlot,
        message,
        guardianConsent: consent,
      });

      if (res.data.success) {
        setSuccess(true);
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to submit trial request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetAndClose = () => {
    setSuccess(false);
    setError(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleResetAndClose}
      title="Book a Free Trial Session"
      subtitle={`Experience training firsthand at ${academyName}`}
      maxWidth="lg"
    >
      {success ? (
        <div className="py-6 text-center space-y-4">
          <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto ring-8 ring-emerald-500/10">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <div>
            <h4 className="text-xl font-bold text-white">Trial Request Submitted!</h4>
            <p className="text-sm text-slate-300 mt-2 max-w-sm mx-auto">
              We have forwarded your trial booking to <strong className="text-white">{academyName}</strong>. Their head coach will reach out to confirm your slot time.
            </p>
          </div>

          <div className="bg-slate-800/80 rounded-xl p-4 text-left border border-slate-700/80 space-y-2 text-xs text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">Participant:</span>
              <span className="font-semibold text-white">{participantName} ({participantAge} yrs)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Sport:</span>
              <span className="font-semibold text-white">{sport}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Target Date:</span>
              <span className="font-semibold text-white">{preferredDate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Preferred Slot:</span>
              <span className="font-semibold text-white">{preferredTimeSlot}</span>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowQrPass(true)}
              className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl transition-colors flex items-center justify-center gap-1.5 text-xs"
            >
              <QrCode className="w-4 h-4" /> View QR Trial Pass
            </button>
            <button
              onClick={handleResetAndClose}
              className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl transition-colors text-xs"
            >
              Done
            </button>
          </div>

          <VerificationPassModal
            isOpen={showQrPass}
            onClose={() => setShowQrPass(false)}
            passType="TRIAL"
            title={`${participantName} (${sport})`}
            subtitle={`${academyName} • ${preferredDate} • ${preferredTimeSlot}`}
            codeValue={`SG-TRIAL|${academyId}|${participantName}|${sport}|${preferredDate}`}
            badgeText="FREE TRIAL PASS"
          />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Sport selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Select Sport</label>
            <select
              value={sport}
              onChange={(e) => setSport(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {sports.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Participant Details */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-1">Participant / Child Name</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="e.g. Aarav"
                  value={participantName}
                  onChange={(e) => setParticipantName(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Age</label>
              <input
                type="number"
                min="4"
                max="80"
                required
                value={participantAge}
                onChange={(e) => setParticipantAge(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Guardian / Contact Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Parent / Guardian Name</label>
              <input
                type="text"
                required
                placeholder="Parent's Full Name"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Mobile (WhatsApp for slot confirmation)</label>
              <input
                type="tel"
                required
                placeholder="10-digit Mobile"
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Email</label>
            <input
              type="email"
              required
              placeholder="parent@example.com"
              value={guardianEmail}
              onChange={(e) => setGuardianEmail(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Date & Slot selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Preferred Date</label>
              <input
                type="date"
                required
                min={new Date().toISOString().split('T')[0]}
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Preferred Batch Timing</label>
              <select
                value={preferredTimeSlot}
                onChange={(e) => setPreferredTimeSlot(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="06:30 AM - 08:00 AM (Morning)">06:30 AM - 08:00 AM (Morning)</option>
                <option value="08:00 AM - 09:30 AM (Morning)">08:00 AM - 09:30 AM (Morning)</option>
                <option value="04:30 PM - 06:00 PM (Evening)">04:30 PM - 06:00 PM (Evening)</option>
                <option value="06:00 PM - 07:30 PM (Evening)">06:00 PM - 07:30 PM (Evening)</option>
                <option value="Weekend Special Batch">Weekend Special Batch</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Optional Message / Skill Level</label>
            <textarea
              rows={2}
              placeholder="e.g. Beginner level, looking for competitive coaching"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* Child safety and guardian consent */}
          <div className="pt-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-1 rounded bg-slate-800 border-slate-700 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-xs text-slate-400 leading-snug">
                I authorize this free trial request. Contact details are solely shared with {academyName} for trial scheduling in compliance with Child Safety Guidelines.
              </span>
            </label>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-gradient-to-r from-blue-600 to-emerald-500 hover:from-blue-500 hover:to-emerald-400 text-white font-bold rounded-xl transition-all shadow-lg shadow-blue-500/25 disabled:opacity-50"
            >
              {loading ? 'Submitting Request...' : 'Confirm Free Trial Request'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

