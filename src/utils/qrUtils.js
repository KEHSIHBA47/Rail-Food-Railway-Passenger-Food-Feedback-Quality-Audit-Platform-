// QR code + package-token helpers.
import QRCode from 'qrcode';
import { APP_URL } from './constants.js';

const TOKEN_RE = /^[A-Za-z0-9_-]{12,64}$/;

export function isValidPackageToken(token) {
  return typeof token === 'string' && TOKEN_RE.test(token.trim());
}

// The URL printed inside the QR code on the food package.
export function buildFeedbackUrl(packageToken) {
  return `${APP_URL}/feedback?token=${encodeURIComponent(packageToken)}`;
}

/**
 * Extract a package token from whatever the scanner read:
 * a full URL (https://site/feedback?token=XYZ) or just the token itself.
 * Returns null when nothing valid was found.
 */
export function extractTokenFromScan(text) {
  if (!text) return null;
  const value = String(text).trim();
  try {
    const url = new URL(value);
    const token = url.searchParams.get('token');
    return isValidPackageToken(token) ? token : null;
  } catch {
    return isValidPackageToken(value) ? value : null;
  }
}

export async function generateQrDataUrl(text, size = 512) {
  return QRCode.toDataURL(text, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#0f1d3d', light: '#ffffff' },
  });
}

export function downloadDataUrl(dataUrl, fileName) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function qrFileName(pkg) {
  const safe = `${pkg.product_name}-${pkg.batch_number}`.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  return `railfood-qr-${safe || 'package'}.png`;
}
