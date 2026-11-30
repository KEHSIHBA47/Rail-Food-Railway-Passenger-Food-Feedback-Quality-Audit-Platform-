// Image uploads (with progress) and secure image retrieval.
// The bucket is PRIVATE. Guests upload through short-lived signed upload
// URLs issued by the submit-guest-complaint Edge Function. Admins view
// images through short-lived signed download URLs.
import { supabase, SUPABASE_PUBLISHABLE_KEY } from '../lib/supabaseClient.js';
import { IMAGE_BUCKET } from '../utils/constants.js';
import { validateImageFile } from '../utils/validators.js';

export { validateImageFile };

/**
 * Upload one file to a signed upload URL, reporting progress (0-100).
 * Uses XMLHttpRequest because fetch() cannot report upload progress.
 */
export function uploadToSignedUrl(signedUrl, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl);
    if (SUPABASE_PUBLISHABLE_KEY) {
      xhr.setRequestHeader('apikey', SUPABASE_PUBLISHABLE_KEY);
      xhr.setRequestHeader('Authorization', `Bearer ${SUPABASE_PUBLISHABLE_KEY}`);
    }
    xhr.setRequestHeader('x-upsert', 'false');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`Upload of "${file.name}" failed (HTTP ${xhr.status}).`));
      }
    };
    xhr.onerror = () => reject(new Error(`Upload of "${file.name}" failed. Check your internet connection.`));

    const form = new FormData();
    form.append('cacheControl', '3600');
    form.append('', file);
    xhr.send(form);
  });
}

// Signed URLs for admins to view private complaint images (valid 1 hour).
export async function getSignedImageUrls(paths, expiresInSeconds = 3600) {
  if (!paths?.length) return {};
  const { data, error } = await supabase.storage.from(IMAGE_BUCKET).createSignedUrls(paths, expiresInSeconds);
  if (error) throw error;
  return Object.fromEntries((data || []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
}
