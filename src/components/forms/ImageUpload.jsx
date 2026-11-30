import { useEffect, useRef } from 'react';
import { ImagePlus, X, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { validateImageFile } from '../../utils/validators.js';
import { MAX_IMAGES, MAX_IMAGE_SIZE_MB } from '../../utils/constants.js';
import { formatFileSize } from '../../utils/formatters.js';

/**
 * Image picker with preview, removal, validation and per-file upload progress.
 * `items` is an array of { id, file, preview }. `progress` maps index -> percent.
 */
export default function ImageUpload({ items, onChange, progress = {}, disabled = false }) {
  const inputRef = useRef(null);

  // Free preview URLs when the component unmounts.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.preview)), []);

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    const next = [...items];
    for (const file of incoming) {
      if (next.length >= MAX_IMAGES) {
        toast.error(`You can attach up to ${MAX_IMAGES} images.`);
        break;
      }
      const error = validateImageFile(file);
      if (error) {
        toast.error(error);
        continue;
      }
      if (next.some((i) => i.file.name === file.name && i.file.size === file.size)) continue;
      next.push({ id: `${file.name}-${file.size}-${Date.now()}`, file, preview: URL.createObjectURL(file) });
    }
    onChange(next);
    if (inputRef.current) inputRef.current.value = '';
  };

  const remove = (id) => {
    const item = items.find((i) => i.id === id);
    if (item) URL.revokeObjectURL(item.preview);
    onChange(items.filter((i) => i.id !== id));
  };

  return (
    <div>
      <div
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
          disabled ? 'border-slate-200 bg-slate-50' : 'cursor-pointer border-slate-300 bg-white hover:border-navy-400 hover:bg-navy-50/40'
        }`}
        onClick={() => !disabled && inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!disabled) addFiles(e.dataTransfer.files);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !disabled && inputRef.current?.click()}
        aria-label="Add food images"
      >
        <ImagePlus className="h-8 w-8 text-navy-500" aria-hidden="true" />
        <p className="mt-2 text-sm font-medium text-navy-800">Tap to take or choose photos</p>
        <p className="mt-1 text-xs text-slate-500">
          JPG, PNG or WEBP · up to {MAX_IMAGE_SIZE_MB} MB each · max {MAX_IMAGES} images
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          disabled={disabled}
          onChange={(e) => addFiles(e.target.files)}
        />
      </div>

      {items.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((item, index) => {
            const pct = progress[index];
            return (
              <li key={item.id} className="relative overflow-hidden rounded-lg border border-slate-200 bg-white">
                <img src={item.preview} alt={`Selected food image ${index + 1}`} className="h-28 w-full object-cover" />
                <div className="px-2 py-1.5">
                  <p className="truncate text-xs font-medium text-slate-700">{item.file.name}</p>
                  <p className="text-[11px] text-slate-500">{formatFileSize(item.file.size)}</p>
                  {pct !== undefined && (
                    <div className="mt-1 h-1.5 w-full rounded-full bg-slate-200" aria-label={`Upload ${pct}%`}>
                      <div className="h-1.5 rounded-full bg-navy-600 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>
                {pct === 100 && <CheckCircle2 className="absolute left-1.5 top-1.5 h-5 w-5 rounded-full bg-white text-rail-green" />}
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-slate-700 shadow hover:bg-white"
                    aria-label={`Remove ${item.file.name}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
