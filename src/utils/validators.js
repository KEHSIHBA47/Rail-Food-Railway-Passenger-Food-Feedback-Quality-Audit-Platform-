// Form validation schemas (zod) used with react-hook-form.
// The server (Edge Functions + database constraints) validates again.
import { z } from 'zod';
import { COMPLAINT_CATEGORIES, ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_IMAGE_SIZE_MB } from './constants.js';

const categoryValues = COMPLAINT_CATEGORIES.map((c) => c.value);
const phoneRegex = /^[+]?[0-9\s-]{7,20}$/;

const optionalPhone = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || phoneRegex.test(v), 'Enter a valid contact number (digits, spaces, + or -)');

export const complaintSchema = z.object({
  passenger_name: z.string().trim().min(2, 'Please enter your full name').max(100, 'Name is too long'),
  passenger_email: z.string().trim().email('Please enter a valid email address').max(254),
  passenger_phone: optionalPhone,
  category: z.string().refine((v) => categoryValues.includes(v), 'Please choose a complaint category'),
  rating: z.coerce.number().int().min(1, 'Please rate the food').max(5),
  description: z
    .string()
    .trim()
    .min(10, 'Please describe the problem (at least 10 characters)')
    .max(2000, 'Description must be under 2000 characters'),
  train_number: z
    .string()
    .trim()
    .max(20, 'Train number is too long')
    .optional()
    .refine((v) => !v || /^[0-9A-Za-z -]+$/.test(v), 'Train number can contain letters and numbers only'),
  station_name: z.string().trim().max(120, 'Station name is too long').optional(),
  website: z.string().optional(), // honeypot (hidden field)
});

export const trackSchema = z
  .object({
    reference: z
      .string()
      .trim()
      .min(5, 'Enter your complaint reference (e.g. RF-2026-000001)')
      .regex(/^RF-\d{4}-\d{6}$/i, 'Reference looks like RF-2026-000001'),
    method: z.enum(['token', 'email']),
    token: z.string().trim().optional(),
    email: z.string().trim().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.method === 'token' && (!val.token || val.token.length < 20)) {
      ctx.addIssue({ code: 'custom', path: ['token'], message: 'Enter the tracking code shown after you submitted' });
    }
    if (val.method === 'email' && !z.string().email().safeParse(val.email || '').success) {
      ctx.addIssue({ code: 'custom', path: ['email'], message: 'Enter the email you used for the complaint' });
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

export const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Enter your full name').max(100),
    email: z.string().trim().email('Enter a valid email address'),
    phone: optionalPhone,
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Password must contain a letter')
      .regex(/[0-9]/, 'Password must contain a number'),
    confirm_password: z.string(),
  })
  .refine((v) => v.password === v.confirm_password, {
    path: ['confirm_password'],
    message: 'Passwords do not match',
  });

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter your full name').max(100),
  phone: optionalPhone,
});

export const foodPackageSchema = z
  .object({
    product_name: z.string().trim().min(2, 'Enter the product name').max(120),
    vendor_name: z.string().trim().min(2, 'Enter the vendor name').max(120),
    station_name: z.string().trim().max(120).optional(),
    train_number: z.string().trim().max(20).optional(),
    batch_number: z.string().trim().min(1, 'Enter the batch number').max(60),
    manufacturing_date: z.string().optional(),
    expiry_date: z.string().optional(),
    is_active: z.boolean().default(true),
  })
  .refine((v) => !v.manufacturing_date || !v.expiry_date || v.expiry_date >= v.manufacturing_date, {
    path: ['expiry_date'],
    message: 'Expiry date cannot be before manufacturing date',
  });

const score = z.coerce.number().int().min(0, 'Min 0').max(10, 'Max 10');

export const auditSchema = z.object({
  vendor_name: z.string().trim().min(2, 'Enter the vendor name').max(120),
  station_name: z.string().trim().max(120).optional(),
  product_name: z.string().trim().max(120).optional(),
  audit_date: z.string().min(1, 'Choose the audit date'),
  hygiene_score: score,
  packaging_score: score,
  quality_score: score,
  remarks: z.string().trim().max(2000).optional(),
  corrective_action: z.string().trim().max(2000).optional(),
  audit_status: z.enum(['scheduled', 'completed', 'corrective_action_required', 'corrective_action_completed']),
});

export const resolveSchema = z.object({
  resolution_summary: z.string().trim().min(10, 'Write at least 10 characters').max(2000),
  corrective_action: z.string().trim().max(2000).optional(),
});

// Validate a single image File before upload. Returns an error string or null.
export function validateImageFile(file) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return `"${file.name}" is not supported. Please use JPG, PNG or WEBP images.`;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `"${file.name}" is larger than ${MAX_IMAGE_SIZE_MB} MB.`;
  }
  if (file.size === 0) {
    return `"${file.name}" is empty.`;
  }
  return null;
}

// Convert empty strings to null before sending to the database.
export function emptyToNull(obj) {
  return Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [k, typeof v === 'string' && v.trim() === '' ? null : v]),
  );
}
