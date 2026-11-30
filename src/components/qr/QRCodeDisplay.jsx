import { useEffect, useState } from 'react';
import { Download, Copy, ExternalLink, Printer, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../common/Button.jsx';
import { Skeleton } from '../common/Loading.jsx';
import { QR_POINTS_TO_LOCALHOST } from '../../utils/constants.js';
import { buildFeedbackUrl, generateQrDataUrl, downloadDataUrl, qrFileName } from '../../utils/qrUtils.js';

// Shows the QR code for a food package and lets the admin download it as PNG.
// The QR contains ONLY the app URL + package token (no passenger data).
export default function QRCodeDisplay({ pkg, size = 220 }) {
  const [dataUrl, setDataUrl] = useState('');
  const url = buildFeedbackUrl(pkg.package_token);

  useEffect(() => {
    let active = true;
    generateQrDataUrl(url, 1024)
      .then((d) => active && setDataUrl(d))
      .catch(() => toast.error('Could not generate QR code'));
    return () => {
      active = false;
    };
  }, [url]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied');
    } catch {
      toast.error('Copy failed');
    }
  };

  // Opens a print-friendly label with the QR code (for sticking on a package).
  const printLabel = () => {
    const w = window.open('', '_blank', 'width=420,height=600');
    if (!w) return toast.error('Allow pop-ups to print the label');
    const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    w.document.write(`<html><head><title>RailFood QR</title></head><body style="font-family:Arial;text-align:center;padding:24px">
      <h2 style="margin:0">RailFood</h2><p style="margin:4px 0 12px">Scan to report a food quality problem</p>
      <img src="${dataUrl}" style="width:260px;height:260px"/>
      <p style="margin:12px 0 0"><b>${esc(pkg.product_name)}</b><br/>${esc(pkg.vendor_name)} · Batch ${esc(pkg.batch_number)}</p>
      <script>window.onload=()=>{window.print()}<\/script></body></html>`);
    w.document.close();
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {QR_POINTS_TO_LOCALHOST && (
        <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            This QR code points to <b>localhost</b>, which a phone cannot open. Set <code>VITE_APP_URL</code> in <code>.env</code> to your
            PC&apos;s Wi-Fi address (run <code>npm run lan-ip</code>) or your deployed website, restart <code>npm run dev</code>, then download the QR again.
          </span>
        </p>
      )}
      {dataUrl ? (
        <img src={dataUrl} alt={`QR code for ${pkg.product_name}`} width={size} height={size} className="rounded-lg border border-slate-200" />
      ) : (
        <Skeleton className="rounded-lg" style={{ width: size, height: size }} />
      )}
      <p className="max-w-full break-all text-center text-xs text-slate-500">{url}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" icon={Download} disabled={!dataUrl} onClick={() => downloadDataUrl(dataUrl, qrFileName(pkg))}>
          Download PNG
        </Button>
        <Button size="sm" variant="secondary" icon={Printer} disabled={!dataUrl} onClick={printLabel}>
          Print label
        </Button>
        <Button size="sm" variant="secondary" icon={Copy} onClick={copy}>
          Copy link
        </Button>
        <Button size="sm" variant="ghost" icon={ExternalLink} href={url} target="_blank" rel="noreferrer">
          Open form
        </Button>
      </div>
    </div>
  );
}
