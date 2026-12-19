import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QrCard({ code }: { code: string }) {
  const [src, setSrc] = useState("");
  const url = `https://rentadock.org/?ref=${code}`;

  useEffect(() => {
    let cancel = false;
    QRCode.toDataURL(url, {
      margin: 1,
      width: 640,
      color: { dark: "#0A2540", light: "#FFFDF8" },
    })
      .then((next) => {
        if (!cancel) setSrc(next);
      })
      .catch(() => {
        if (!cancel) setSrc("");
      });
    return () => {
      cancel = true;
    };
  }, [url]);

  return (
    <div className="card mx-auto max-w-sm p-6 text-center">
      <p className="eyebrow">Business card</p>
      <p className="mt-2 font-display text-3xl tracking-wide">{code}</p>
      <p className="mt-1 text-sm text-muted">rentadock.org</p>
      {src ? <img src={src} alt={`QR code for ${code}`} className="mx-auto mt-4 w-56" /> : <div className="mx-auto mt-4 h-56 w-56 animate-pulse rounded-2xl bg-paper" />}
      <p className="mt-4 text-sm text-muted">{url}</p>
    </div>
  );
}
