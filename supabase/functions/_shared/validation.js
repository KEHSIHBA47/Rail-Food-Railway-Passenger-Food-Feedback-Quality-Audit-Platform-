// Input validation helpers shared by Edge Functions.
import { HttpError } from './cors.js';

export const COMPLAINT_CATEGORIES = [
  'poor_quality',
  'contamination',
  'unhygienic_packaging',
  'foreign_object',
  'spoiled_expired',
  'taste_smell',
  'incorrect_item',
  'other',
];

export const CATEGORY_LABELS = {
  poor_quality: 'Poor food quality',
  contamination: 'Food contamination',
  unhygienic_packaging: 'Unhygienic packaging',
  foreign_object: 'Foreign object found in food',
  spoiled_expired: 'Spoiled or expired food',
  taste_smell: 'Poor taste or smell',
  incorrect_item: 'Incorrect food item',
  other: 'Other',
};

export const IMAGE_BUCKET = 'complaint-images';
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGES = 5;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+]?[0-9\s-]{7,20}$/;

export function cleanString(value, { field, min = 0, max = 255, required = false }) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new HttpError(400, `${field} is required.`);
    return null;
  }
  if (typeof value !== 'string') throw new HttpError(400, `${field} must be text.`);
  // Remove control characters and trim.
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (required && cleaned.length === 0) throw new HttpError(400, `${field} is required.`);
  if (cleaned.length && cleaned.length < min) throw new HttpError(400, `${field} must be at least ${min} characters.`);
  if (cleaned.length > max) throw new HttpError(400, `${field} must be at most ${max} characters.`);
  return cleaned.length ? cleaned : null;
}

export function requireUuid(value, field = 'ID') {
  if (typeof value !== 'string' || !UUID_RE.test(value)) {
    throw new HttpError(400, `${field} is invalid.`);
  }
  return value;
}

export function validateEmail(value) {
  const email = cleanString(value, { field: 'Email address', max: 254, required: true }).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  return email;
}

export function validatePhone(value) {
  const phone = cleanString(value, { field: 'Contact number', max: 20 });
  if (phone && !PHONE_RE.test(phone)) throw new HttpError(400, 'Please enter a valid contact number.');
  return phone;
}

export function validatePackageToken(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{12,64}$/.test(value.trim())) {
    throw new HttpError(400, 'The food package QR code is invalid.');
  }
  return value.trim();
}

// Make an uploaded file name safe for storage paths.
export function safeFileName(name) {
  const base = String(name || 'image')
    .split(/[\\/]/)
    .pop()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(-80);
  return base || 'image';
}

// Check the real file content ("magic bytes"), not just the declared type.
export function detectImageType(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  ) return 'image/png';
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) return 'image/webp';
  return null;
}

export async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// 32 random bytes, URL-safe base64 (about 43 characters). Unguessable.
export function generateSecureToken(byteLength = 32) {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
