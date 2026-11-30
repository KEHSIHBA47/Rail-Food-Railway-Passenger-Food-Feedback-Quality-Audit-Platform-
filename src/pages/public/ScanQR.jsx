import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QrCode, KeyRound } from 'lucide-react';
import QRScanner from '../../components/qr/QRScanner.jsx';
import Button from '../../components/common/Button.jsx';
import { extractTokenFromScan } from '../../utils/qrUtils.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

// Most passengers scan with their phone's own camera app, which opens
// /feedback?token=... directly. This page is an in-app alternative.
export default function ScanQR() {
  useDocumentTitle('Scan QR Code');
  const navigate = useNavigate();
  const [manual, setManual] = useState('');
  const [error, setError] = useState('');

  const goToForm = (token) => navigate(`/feedback?token=${encodeURIComponent(token)}`);

  const submitManual = (e) => {
    e.preventDefault();
    const token = extractTokenFromScan(manual);
    if (!token) {
      setError('Enter the full link or the package code printed under the QR code.');
      return;
    }
    goToForm(token);
  };

  return (
    <div className="page-container max-w-2xl py-8 sm:py-12">
      <div className="text-center">
        <QrCode className="mx-auto h-10 w-10 text-navy-700" />
        <h1 className="mt-3 text-2xl font-bold text-navy-900 sm:text-3xl">Scan the food package QR code</h1>
        <p className="mt-2 text-slate-600">
          Point your camera at the RailFood QR code printed on the food package. You do not need an account.
        </p>
      </div>

      <div className="card mt-6 p-4 sm:p-6">
        <QRScanner onToken={goToForm} />
      </div>

      <div className="card mt-6 p-4 sm:p-6">
        <h2 className="flex items-center gap-2 font-semibold text-navy-900">
          <KeyRound className="h-4 w-4" /> Can't scan? Enter the code instead
        </h2>
        <form onSubmit={submitManual} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            className="field"
            placeholder="Paste link or package code"
            value={manual}
            onChange={(e) => {
              setManual(e.target.value);
              setError('');
            }}
            aria-label="Package code or link"
          />
          <Button type="submit">Continue</Button>
        </form>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
}
