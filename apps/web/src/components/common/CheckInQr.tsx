import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/**
 * Tournament check-in QR. Encodes a small JSON payload the organiser
 * check-in endpoint understands: { checkInToken, tournamentId }.
 * The token itself is also shown as text under the QR for manual entry.
 */
export const CheckInQr: React.FC<{ token: string; tournamentId: string; size?: number }> = ({
  token,
  tournamentId,
  size = 180,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(JSON.stringify({ checkInToken: token, tournamentId }), {
      margin: 1,
      width: size * 2,
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token, tournamentId, size]);

  if (!dataUrl) return null;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <img
        src={dataUrl}
        alt={`Check-in QR code ${token}`}
        width={size}
        height={size}
        className="rounded-xl border border-slate-700 bg-white p-1.5"
        loading="lazy"
      />
      <span className="text-[11px] font-bold tracking-widest text-slate-300 select-all">{token}</span>
    </div>
  );
};
