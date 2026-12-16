import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export const publicBatchUrl = (id) => `${window.location.origin}/p/${id}`;

// QR code image for any text/link
export default function QrCode({ value, size = 140, className = '' }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    QRCode.toDataURL(value, { width: size * 2, margin: 1, color: { dark: '#000000', light: '#ffffff' } }).then(setSrc).catch(() => setSrc(''));
  }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt="QR code" className={className} /> : <div style={{ width: size, height: size }} className={className} />;
}
