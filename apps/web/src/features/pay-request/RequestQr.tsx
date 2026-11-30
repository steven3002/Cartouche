import QRCode from "qrcode";
import { useEffect, useState } from "react";

/** A QR code of the short pay link; the link holds only the request number, so it fits easily. */
export function RequestQr({ link }: { link: string }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(link, { margin: 2, width: 240, errorCorrectionLevel: "M" }).then((url) => live && setSrc(url));
    return () => {
      live = false;
    };
  }, [link]);
  return src ? <img src={src} width={240} height={240} alt={`QR code for ${link}`} /> : null;
}
