// =====================================================================
// Edge Function: submit-guest-complaint
// Public (no login needed). Two actions:
//
//  1) { action: "prepare_uploads", package_token, files: [{name,type,size}] }
//     -> validates the package + files and returns short-lived signed upload
//        URLs (private bucket, pending/<upload_id>/...).
//
//  2) { action: "submit", package_token, passenger_name, passenger_email,
//       passenger_phone, category, rating, description, train_number,
//       station_name, upload_id, image_paths, website, form_started_at }
//     -> validates EVERYTHING again on the server, verifies uploaded images
//        (real content type + size), creates the complaint, moves images to
//        complaints/<complaint_id>/, and returns safe confirmation data.
//
// Anti-spam: per-IP rate limiting, honeypot field, minimum fill time,
// duplicate-submission detection.
// =====================================================================
import { serveHandler, jsonResponse, HttpError } from '../_shared/cors.js';
import { createAdminClient } from '../_shared/supabaseClients.js';
import { getOptionalUser } from '../_shared/auth.js';
import { enforceRateLimit } from '../_shared/rateLimit.js';
import {
  COMPLAINT_CATEGORIES,
  CATEGORY_LABELS,
  IMAGE_BUCKET,
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_IMAGES,
  cleanString,
  validateEmail,
  validatePhone,
  validatePackageToken,
  safeFileName,
  detectImageType,
  sha256Hex,
  generateSecureToken,
  requireUuid,
} from '../_shared/validation.js';

async function loadActivePackage(admin, rawToken) {
  const token = validatePackageToken(rawToken);
  const { data, error } = await admin
    .from('food_packages')
    .select('id, product_name, vendor_name, station_name, train_number, batch_number, is_active')
    .eq('package_token', token)
    .maybeSingle();
  if (error) throw new Error(`Package lookup failed: ${error.message}`);
  if (!data) throw new HttpError(404, 'This food package QR code is not recognised. It may not be an authorized RailFood package.');
  if (!data.is_active) throw new HttpError(410, 'This food package has been deactivated. Complaints can no longer be submitted for it.');
  return data;
}

// ----------------------------------------------------------------------
// Action 1: prepare signed upload URLs
// ----------------------------------------------------------------------
async function prepareUploads(admin, req, body) {
  await enforceRateLimit(admin, req, { kind: 'upload', limit: 30 });
  await loadActivePackage(admin, body.package_token);

  const files = Array.isArray(body.files) ? body.files : [];
  if (files.length === 0) return jsonResponse({ upload_id: null, uploads: [] });
  if (files.length > MAX_IMAGES) throw new HttpError(400, `You can upload at most ${MAX_IMAGES} images.`);

  const uploadId = crypto.randomUUID();
  const uploads = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i] || {};
    if (!ALLOWED_IMAGE_TYPES.includes(f.type)) {
      throw new HttpError(400, `"${safeFileName(f.name)}" is not a supported image. Use JPG, PNG or WEBP.`);
    }
    const size = Number(f.size);
    if (!Number.isFinite(size) || size <= 0 || size > MAX_IMAGE_BYTES) {
      throw new HttpError(400, `"${safeFileName(f.name)}" is larger than 5 MB.`);
    }
    const path = `pending/${uploadId}/${i}-${safeFileName(f.name)}`;
    const { data, error } = await admin.storage.from(IMAGE_BUCKET).createSignedUploadUrl(path);
    if (error) throw new Error(`Could not create upload URL: ${error.message}`);
    uploads.push({ path: data.path ?? path, signed_url: data.signedUrl, token: data.token });
  }
  return jsonResponse({ upload_id: uploadId, uploads });
}

// Verifies that every referenced image really was uploaded through
// prepare_uploads and is a real JPG/PNG/WEBP under 5 MB.
async function verifyUploadedImages(admin, uploadId, imagePaths) {
  if (!imagePaths.length) return [];
  requireUuid(uploadId, 'Upload ID');
  if (imagePaths.length > MAX_IMAGES) throw new HttpError(400, `You can upload at most ${MAX_IMAGES} images.`);

  const prefix = `pending/${uploadId}/`;
  const pathRe = /^pending\/[0-9a-f-]{36}\/[0-9]-[A-Za-z0-9._-]{1,80}$/i;
  const unique = [...new Set(imagePaths)];
  for (const p of unique) {
    if (typeof p !== 'string' || !p.startsWith(prefix) || !pathRe.test(p)) {
      throw new HttpError(400, 'One of the uploaded images is invalid. Please upload it again.');
    }
  }

  const { data: listed, error } = await admin.storage.from(IMAGE_BUCKET).list(`pending/${uploadId}`, { limit: 20 });
  if (error) throw new Error(`Could not verify uploads: ${error.message}`);
  const byName = new Map((listed || []).map((o) => [o.name, o]));

  const verified = [];
  for (const path of unique) {
    const name = path.slice(prefix.length);
    const obj = byName.get(name);
    if (!obj) throw new HttpError(400, 'An image upload did not finish. Please remove it and try again.');
    const size = obj.metadata?.size ?? 0;
    if (size <= 0 || size > MAX_IMAGE_BYTES) throw new HttpError(400, 'An uploaded image is empty or larger than 5 MB.');

    // Download and check the real file signature (magic bytes).
    const { data: blob, error: dlError } = await admin.storage.from(IMAGE_BUCKET).download(path);
    if (dlError || !blob) throw new Error(`Could not read uploaded image: ${dlError?.message}`);
    const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
    const realType = detectImageType(head);
    if (!realType) {
      await admin.storage.from(IMAGE_BUCKET).remove([path]);
      throw new HttpError(400, 'An uploaded file is not a valid image. Please upload JPG, PNG or WEBP photos only.');
    }
    verified.push({ path, name: name.replace(/^[0-9]-/, ''), contentType: realType, size });
  }
  return verified;
}

// ----------------------------------------------------------------------
// Action 2: submit the complaint
// ----------------------------------------------------------------------
async function submitComplaint(admin, req, body) {
  // Honeypot: real people never fill the hidden "website" field.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    throw new HttpError(400, 'Submission rejected.');
  }
  // Bots submit instantly; people need at least a few seconds.
  const startedAt = Number(body.form_started_at);
  if (Number.isFinite(startedAt) && Date.now() - startedAt < 3000) {
    throw new HttpError(400, 'Please take a moment to review your complaint before submitting.');
  }

  await enforceRateLimit(admin, req, { kind: 'complaint', limit: 10 });

  const pkg = await loadActivePackage(admin, body.package_token);

  const passengerName = cleanString(body.passenger_name, { field: 'Full name', min: 2, max: 100, required: true });
  const passengerEmail = validateEmail(body.passenger_email);
  const passengerPhone = validatePhone(body.passenger_phone);
  const description = cleanString(body.description, { field: 'Complaint description', min: 10, max: 2000, required: true });
  const trainNumber = cleanString(body.train_number, { field: 'Train number', max: 20 });
  const stationName = cleanString(body.station_name, { field: 'Station', max: 120 });

  if (!COMPLAINT_CATEGORIES.includes(body.category)) {
    throw new HttpError(400, 'Please choose a valid complaint category.');
  }
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new HttpError(400, 'Rating must be a whole number from 1 to 5.');
  }
  if (trainNumber && !/^[0-9A-Za-z -]{1,20}$/.test(trainNumber)) {
    throw new HttpError(400, 'Train number contains invalid characters.');
  }

  // Duplicate protection: same email + package + description in the last 10 minutes.
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: dup } = await admin
    .from('complaints')
    .select('complaint_reference')
    .eq('food_package_id', pkg.id)
    .eq('passenger_email', passengerEmail)
    .eq('description', description)
    .gte('created_at', tenMinutesAgo)
    .limit(1)
    .maybeSingle();
  if (dup) {
    throw new HttpError(409, `This complaint was already submitted (reference ${dup.complaint_reference}). Please check your confirmation.`);
  }

  const imagePaths = Array.isArray(body.image_paths) ? body.image_paths : [];
  const images = await verifyUploadedImages(admin, body.upload_id, imagePaths);

  // Optional: link the complaint to a logged-in passenger account.
  const user = await getOptionalUser(admin, req);

  const trackingToken = generateSecureToken(32);
  const trackingTokenHash = await sha256Hex(trackingToken);

  const { data: complaint, error } = await admin
    .from('complaints')
    .insert({
      user_id: user?.id ?? null,
      food_package_id: pkg.id, // taken from the VERIFIED package, never from the browser
      passenger_name: passengerName,
      passenger_email: passengerEmail,
      passenger_phone: passengerPhone,
      category: body.category,
      description,
      rating,
      train_number: trainNumber || pkg.train_number,
      station_name: stationName || pkg.station_name,
      tracking_token_hash: trackingTokenHash,
    })
    .select('id, complaint_reference, category, created_at, status')
    .single();

  if (error) throw new Error(`Complaint insert failed: ${error.message}`);

  // Move verified images into the complaint's own folder and save metadata.
  let imagesSaved = 0;
  for (const img of images) {
    const finalPath = `complaints/${complaint.id}/${crypto.randomUUID()}-${img.name}`;
    const { error: moveError } = await admin.storage.from(IMAGE_BUCKET).move(img.path, finalPath);
    if (moveError) {
      console.error('[submit] image move failed', moveError.message);
      continue;
    }
    const { error: imgError } = await admin.from('complaint_images').insert({
      complaint_id: complaint.id,
      storage_path: finalPath,
      file_name: img.name,
      content_type: img.contentType,
      file_size: img.size,
      uploaded_by: user?.id ?? null,
    });
    if (imgError) console.error('[submit] image metadata insert failed', imgError.message);
    else imagesSaved++;
  }

  console.log(`[submit] complaint ${complaint.complaint_reference} created (${imagesSaved} images)`);

  // Only SAFE information is returned. The tracking token is shown once to
  // the passenger; the database stores only its SHA-256 hash.
  return jsonResponse({
    complaint_reference: complaint.complaint_reference,
    tracking_token: trackingToken,
    category: complaint.category,
    category_label: CATEGORY_LABELS[complaint.category],
    food_product: pkg.product_name,
    status: complaint.status,
    created_at: complaint.created_at,
    images_saved: imagesSaved,
    images_failed: images.length - imagesSaved,
  }, 201);
}

Deno.serve(
  serveHandler('submit-guest-complaint', async (req, body) => {
    const admin = createAdminClient();
    if (body.action === 'prepare_uploads') return prepareUploads(admin, req, body);
    if (body.action === 'submit') return submitComplaint(admin, req, body);
    throw new HttpError(400, 'Unknown action.');
  }),
);
