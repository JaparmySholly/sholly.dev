import { useRef, useState } from 'react';
import { Upload, Image as ImageIcon, Trash2, RefreshCw, Loader2 } from 'lucide-react';
import { adminUploadBlogImage, resolveAssetUrl } from '../lib/api';

interface BlogCoverUploadProps {
  csrfToken: string;
  value: string;
  onChange: (url: string) => void;
}

export default function BlogCoverUpload({ csrfToken, value, onChange }: BlogCoverUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError('');
    setUploading(true);
    setProgress(5);
    try {
      const res = await adminUploadBlogImage(csrfToken, file, setProgress);
      onChange(res.url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Cover image upload failed.');
    } finally {
      setUploading(false);
      setTimeout(() => setProgress(0), 600);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-zinc-300">
          Featured Cover Image <span className="text-zinc-500">(JPG, PNG, WebP, GIF — max 5 MB)</span>
        </span>
        {value && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] text-zinc-200 border border-white/15 hover:bg-white/10"
            >
              <RefreshCw className="w-3 h-3" />
              Replace
            </button>
            <button
              type="button"
              onClick={() => onChange('')}
              disabled={uploading}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] text-red-400 border border-red-500/30 hover:bg-red-500/10"
            >
              <Trash2 className="w-3 h-3" />
              Remove
            </button>
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(e) => handleFile(e.target.files?.[0])}
        className="hidden"
      />

      {value ? (
        <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-obsidian-900">
          <img
            src={resolveAssetUrl(value) || ''}
            alt="Featured cover preview"
            className="w-full max-h-56 object-cover"
          />
          <div className="px-3.5 py-2 bg-obsidian-950/90 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
            <span className="truncate">{value}</span>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => !uploading && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
          }}
          className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-all ${
            dragging
              ? 'border-brand-violet bg-brand-purple/15'
              : 'border-white/15 bg-obsidian-900/70 hover:border-brand-violet/60 hover:bg-obsidian-900'
          }`}
        >
          <div className="w-10 h-10 mx-auto mb-2.5 rounded-xl bg-brand-purple/15 border border-brand-purple/30 flex items-center justify-center text-brand-violet">
            {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
          </div>
          <p className="text-xs sm:text-sm font-medium text-white">
            {uploading ? `Uploading cover image... ${progress}%` : 'Click to upload or drag and drop cover image'}
          </p>
          <p className="text-[11px] text-zinc-500 mt-1">
            JPG, JPEG, PNG, WebP, or GIF up to 5 MB
          </p>
        </div>
      )}

      {uploading && (
        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-cta-gradient transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {uploadError && (
        <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
          {uploadError}
        </p>
      )}

      {/* Optional manual URL fallback */}
      <div className="flex items-center gap-2">
        <ImageIcon className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Or paste an existing image URL /uploads/blog/... (optional)"
          className="w-full px-3 py-1.5 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-zinc-300 placeholder:text-zinc-500 focus:outline-none focus:border-brand-violet"
        />
      </div>
    </div>
  );
}
