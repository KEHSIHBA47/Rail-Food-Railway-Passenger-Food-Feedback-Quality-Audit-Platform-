import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, ImageUp } from 'lucide-react';
import Button from '../common/Button.jsx';
import { extractTokenFromScan } from '../../utils/qrUtils.js';

const REGION_ID = 'railfood-qr-region';

/**
 * Camera QR scanner (html5-qrcode). Calls onToken(token) when a valid
 * RailFood package QR code is read. Also supports scanning a photo of a QR code.
 */
export default function QRScanner({ onToken }) {
  const scannerRef = useRef(null);
  const handledRef = useRef(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const handleText = (text) => {
    if (handledRef.current) return;
    const token = extractTokenFromScan(text);
    if (token) {
      handledRef.current = true;
      stop();
      onToken(token);
    } else {
      setError('This QR code is not a RailFood food package code.');
    }
  };

  const start = async () => {
    setError('');
    handledRef.current = false;
    try {
      if (!scannerRef.current) scannerRef.current = new Html5Qrcode(REGION_ID);
      await scannerRef.current.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        handleText,
        () => {},
      );
      setRunning(true);
    } catch (err) {
      console.error(err);
      setError(
        'Could not open the camera. Allow camera permission, or use "Scan from photo". Camera access needs HTTPS or localhost.',
      );
    }
  };

  const stop = async () => {
    try {
      if (scannerRef.current?.isScanning) await scannerRef.current.stop();
    } catch {
      /* ignore */
    }
    setRunning(false);
  };

  const scanFile = async (file) => {
    if (!file) return;
    setError('');
    handledRef.current = false;
    try {
      if (running) await stop();
      if (!scannerRef.current) scannerRef.current = new Html5Qrcode(REGION_ID);
      const text = await scannerRef.current.scanFile(file, false);
      handleText(text);
    } catch {
      setError('No QR code found in that photo. Try a clearer, closer picture.');
    }
  };

  useEffect(() => () => {
    if (scannerRef.current?.isScanning) scannerRef.current.stop().catch(() => {});
  }, []);

  return (
    <div className="space-y-3">
      <div
        id={REGION_ID}
        className={`mx-auto w-full max-w-sm overflow-hidden rounded-xl bg-navy-950 ${running ? '' : 'flex aspect-square items-center justify-center'}`}
      >
        {!running && (
          <div className="p-6 text-center text-navy-200">
            <Camera className="mx-auto h-10 w-10" />
            <p className="mt-2 text-sm">Camera preview appears here</p>
          </div>
        )}
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        {running ? (
          <Button variant="secondary" icon={CameraOff} onClick={stop}>
            Stop camera
          </Button>
        ) : (
          <Button icon={Camera} onClick={start}>
            Start camera scan
          </Button>
        )}
        <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-800 hover:bg-slate-50">
          <ImageUp className="h-4 w-4" /> Scan from photo
          <input type="file" accept="image/*" className="hidden" onChange={(e) => scanFile(e.target.files?.[0])} />
        </label>
      </div>
    </div>
  );
}
