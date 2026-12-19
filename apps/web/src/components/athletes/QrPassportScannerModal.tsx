import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, QrCode, Search, ShieldCheck } from 'lucide-react';
import { Modal } from '../common/Modal.js';
import { api } from '../../lib/api.js';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const QrPassportScannerModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [codeInput, setCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraNote, setCameraNote] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) stopCamera();
    return () => stopCamera();
  }, [isOpen]);

  const resolveCode = async (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.get(`/athletes/scan/${encodeURIComponent(cleaned)}`);
      if (res.data.success && res.data.data?.shareSlug) {
        stopCamera();
        onClose();
        navigate(`/athletes/${res.data.data.shareSlug}`);
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Could not find matching athlete passport.');
    } finally {
      setBusy(false);
    }
  };

  const startCameraScan = async () => {
    setError(null);
    setCameraNote(null);
    const Detector = (window as any).BarcodeDetector;
    if (!navigator.mediaDevices?.getUserMedia || !Detector) {
      setCameraNote(
        'Live camera QR detection is not supported in this browser context. Enter any Athlete ID (e.g. SG-ATH-9516) or passport URL below.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
      const detector = new Detector({ formats: ['qr_code'] });
      timerRef.current = window.setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const hits = await detector.detect(videoRef.current);
          if (hits?.[0]?.rawValue) {
            setCodeInput(hits[0].rawValue);
            await resolveCode(hits[0].rawValue);
          }
        } catch {
          // Ignore frame detection error
        }
      }, 500);
    } catch {
      setCameraNote('Camera permission unavailable. Enter any Athlete ID (SG-ATH-XXXX) or passport slug below.');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Scan or Lookup Athlete Passport QR">
      <div className="space-y-4 text-xs">
        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-black text-emerald-300 flex items-center gap-1.5">
              <QrCode className="w-4 h-4" /> Verify Sports Ghuru Athlete Passport
            </span>
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCameraScan}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-black inline-flex items-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5" /> Start Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 font-black"
              >
                Stop Camera
              </button>
            )}
          </div>

          {cameraActive && (
            <div className="rounded-xl overflow-hidden border border-emerald-500/40 bg-black aspect-video flex items-center justify-center">
              <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
            </div>
          )}

          {cameraNote && <p className="text-xs text-amber-300">{cameraNote}</p>}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            resolveCode(codeInput);
          }}
          className="space-y-2.5"
        >
          <label className="block font-bold text-slate-300">
            Athlete ID, Profile Slug, or Pasted QR URL
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="e.g. SG-ATH-9516 or /athletes/..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !codeInput.trim()}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black inline-flex items-center gap-1"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> {busy ? 'Checking...' : 'Open'}
            </button>
          </div>
          {error && <p className="text-rose-400 font-semibold">{error}</p>}
        </form>
      </div>
    </Modal>
  );
};
