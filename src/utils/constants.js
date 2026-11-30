// Application-wide constants: categories, statuses, priorities, limits.
// Values must match the CHECK constraints in supabase/migrations.

export const APP_NAME = 'RailFood';
const LOCAL_HOST_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i;
const configuredUrl = (import.meta.env.VITE_APP_URL || '').trim().replace(/\/+$/, '');

// Address put inside QR codes. If VITE_APP_URL is empty or "localhost" but you
// opened the site through your Wi-Fi IP / real domain, that address is used,
// because a phone can never open "localhost" of your PC.
export const APP_URL =
  configuredUrl && !(LOCAL_HOST_RE.test(configuredUrl) && !LOCAL_HOST_RE.test(window.location.origin))
    ? configuredUrl
    : window.location.origin;

// True when QR codes would point to localhost (phones cannot open that).
export const QR_POINTS_TO_LOCALHOST = LOCAL_HOST_RE.test(APP_URL);

export const COMPLAINT_CATEGORIES = [
  { value: 'poor_quality', label: 'Poor food quality' },
  { value: 'contamination', label: 'Food contamination' },
  { value: 'unhygienic_packaging', label: 'Unhygienic packaging' },
  { value: 'foreign_object', label: 'Foreign object found in food' },
  { value: 'spoiled_expired', label: 'Spoiled or expired food' },
  { value: 'taste_smell', label: 'Poor taste or smell' },
  { value: 'incorrect_item', label: 'Incorrect food item' },
  { value: 'other', label: 'Other' },
];

export const COMPLAINT_STATUSES = [
  { value: 'submitted', label: 'Submitted', color: 'blue' },
  { value: 'under_review', label: 'Under Review', color: 'indigo' },
  { value: 'assigned', label: 'Assigned', color: 'purple' },
  { value: 'investigation_in_progress', label: 'Investigation in Progress', color: 'amber' },
  { value: 'resolved', label: 'Resolved', color: 'green' },
  { value: 'rejected', label: 'Rejected', color: 'red' },
  { value: 'closed', label: 'Closed', color: 'slate' },
];

// "Open" means still being worked on.
export const OPEN_STATUSES = ['submitted', 'under_review', 'assigned', 'investigation_in_progress'];

export const PRIORITIES = [
  { value: 'low', label: 'Low', color: 'slate' },
  { value: 'medium', label: 'Medium', color: 'blue' },
  { value: 'high', label: 'High', color: 'amber' },
  { value: 'critical', label: 'Critical', color: 'red' },
];

export const HYGIENE_CATEGORIES = ['contamination', 'foreign_object', 'spoiled_expired', 'unhygienic_packaging'];

export const ASSIGNMENT_TEAMS = [
  'Food Safety Inspection Team',
  'Hygiene & Sanitation Team',
  'Vendor Compliance Team',
  'Catering Quality Team',
  'Station Catering Manager',
];

export const AUDIT_STATUSES = [
  { value: 'scheduled', label: 'Scheduled', color: 'blue' },
  { value: 'completed', label: 'Completed', color: 'green' },
  { value: 'corrective_action_required', label: 'Corrective Action Required', color: 'amber' },
  { value: 'corrective_action_completed', label: 'Corrective Action Completed', color: 'green' },
];

export const EMAIL_STATUSES = [
  { value: 'pending', label: 'Pending', color: 'amber' },
  { value: 'sent', label: 'Sent', color: 'green' },
  { value: 'failed', label: 'Failed', color: 'red' },
];

export const IMAGE_BUCKET = 'complaint-images';
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_SIZE_MB = 5;
export const MAX_IMAGE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;
export const MAX_IMAGES = 5;

export const PAGE_SIZE = 10;

export const EDGE_FUNCTIONS = {
  SUBMIT_COMPLAINT: 'submit-guest-complaint',
  RESOLVE_COMPLAINT: 'resolve-complaint',
  SEND_RESOLUTION_EMAIL: 'send-resolution-email',
  RETRY_RESOLUTION_EMAIL: 'retry-resolution-email',
};

const toMap = (list) => Object.fromEntries(list.map((i) => [i.value, i]));
export const CATEGORY_MAP = toMap(COMPLAINT_CATEGORIES);
export const STATUS_MAP = toMap(COMPLAINT_STATUSES);
export const PRIORITY_MAP = toMap(PRIORITIES);
export const AUDIT_STATUS_MAP = toMap(AUDIT_STATUSES);
export const EMAIL_STATUS_MAP = toMap(EMAIL_STATUSES);

export const categoryLabel = (v) => CATEGORY_MAP[v]?.label ?? v ?? '—';
export const statusLabel = (v) => STATUS_MAP[v]?.label ?? v ?? '—';
export const priorityLabel = (v) => PRIORITY_MAP[v]?.label ?? v ?? '—';

// sessionStorage key for the last submitted complaint (confirmation page refresh)
export const LAST_CONFIRMATION_KEY = 'railfood:last-confirmation';
