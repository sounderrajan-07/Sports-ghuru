import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Modal } from './Modal.js';
import { ShieldCheck, Printer, Download } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  passType: 'ATHLETE' | 'TRIAL';
  title: string;
  subtitle: string;
  codeValue: string;
  badgeText?: string;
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
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (!isOpen || !codeValue) return;
    let active = true;
    QRCode.toDataURL(codeValue, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#020617', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, codeValue]);

  const downloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${title.replace(/\s+/g, '-').toLowerCase()}-qr-pass.png`;
    link.click();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={passType === 'ATHLETE' ? 'Verified Athlete QR Pass' : 'Free Trial Entry QR Pass'}
    >
      <div className="flex flex-col items-center text-center space-y-4">
        <div className="bg-white p-3.5 rounded-2xl shadow-xl min-h-[196px] min-w-[196px] flex items-center justify-center">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`Scannable QR Pass for ${title}`}
              className="w-44 h-44 object-contain" loading="lazy" decoding="async" />
          ) : (
            <span className="text-xs font-bold text-slate-500">Generating QR...</span>
          )}
        </div>

        <div>
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-black mb-1">
            <ShieldCheck className="w-3.5 h-3.5" /> {badgeText || 'SPORTS GHURU VERIFIED PASS'}
          </div>
          <h3 className="text-lg font-black text-white">{title}</h3>
          <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
          <p className="text-xs text-slate-400 mt-2 break-all bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
            {codeValue}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={!qrDataUrl}
            onClick={downloadQr}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-xs rounded-xl"
          >
            <Download className="w-4 h-4" /> Download QR PNG
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl border border-slate-700"
          >
            <Printer className="w-4 h-4" /> Print Pass
          </button>
        </div>
      </div>
    </Modal>
  );
};
