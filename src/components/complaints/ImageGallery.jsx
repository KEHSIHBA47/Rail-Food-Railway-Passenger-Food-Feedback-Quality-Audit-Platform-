import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { Skeleton } from '../common/Loading.jsx';
import { getSignedImageUrls } from '../../services/storageService.js';
import { formatFileSize } from '../../utils/formatters.js';

// Shows private complaint images using short-lived signed URLs (admins only).
export default function ImageGallery({ images = [] }) {
  const [urls, setUrls] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getSignedImageUrls(images.map((i) => i.storage_path))
      .then((u) => active && setUrls(u))
      .catch(() => active && setError('Could not load images. Check the storage policy for administrators.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [images]);

  if (!images.length) {
    return (
      <p className="flex items-center gap-2 text-sm text-slate-500">
        <ImageOff className="h-4 w-4" /> The passenger did not attach any images.
      </p>
    );
  }
  if (error) return <p className="text-sm text-red-600">{error}</p>;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map((img) =>
          loading ? (
            <Skeleton key={img.id} className="h-32" />
          ) : (
            <button key={img.id} onClick={() => setPreview(img)} className="overflow-hidden rounded-lg border border-slate-200 text-left">
              {urls[img.storage_path] ? (
                <img src={urls[img.storage_path]} alt={img.file_name} className="h-32 w-full object-cover" />
              ) : (
                <div className="flex h-32 items-center justify-center bg-slate-100 text-xs text-slate-500">Unavailable</div>
              )}
              <p className="truncate px-2 py-1 text-xs text-slate-600">
                {img.file_name} {img.file_size ? `· ${formatFileSize(img.file_size)}` : ''}
              </p>
            </button>
          ),
        )}
      </div>
      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.file_name || 'Image'} size="xl">
        {preview && urls[preview.storage_path] && (
          <img src={urls[preview.storage_path]} alt={preview.file_name} className="mx-auto max-h-[75vh] rounded-lg" />
        )}
      </Modal>
    </>
  );
}
